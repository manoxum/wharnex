package main

import (
	"bufio"
	"context"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"os/exec"
	"strings"
	"sync"
	"time"
)

// running representa um processo de longa duração em execução (ou à espera de reinício).
type running struct {
	p       Proc
	cmd     *exec.Cmd
	gone    chan struct{} // fechado quando a instância atual do processo terminou
	exit    chan error    // uma entrada por saída da instância (lida por supervise)
	stopped bool
	mu      sync.Mutex
}

type manager struct {
	cfg    *Config
	expand func(string) string
	// fatal recebe o motivo quando um processo não opcional falha de vez.
	fatal    chan error
	mu       sync.Mutex
	started  []*running
	shutdown bool
	wg       sync.WaitGroup
}

func newManager(cfg *Config) *manager {
	return &manager{cfg: cfg, expand: expander(cfg.Root, cfg.Data), fatal: make(chan error, 8)}
}

func (m *manager) command(p Proc) *exec.Cmd {
	args := make([]string, len(p.Args))
	for i, a := range p.Args {
		args[i] = m.expand(a)
	}
	c := exec.Command(m.expand(p.Cmd), args...)
	c.Dir = m.expand(p.Dir)
	c.Env = os.Environ()
	for k, v := range p.Env {
		c.Env = append(c.Env, k+"="+m.expand(v))
	}
	prepare(c)
	return c
}

// pipeLogs copia a saída do processo para o log do supervisor com o prefixo [nome].
func pipeLogs(name string, r io.Reader, wg *sync.WaitGroup) {
	defer wg.Done()
	sc := bufio.NewScanner(r)
	sc.Buffer(make([]byte, 64*1024), 1024*1024)
	for sc.Scan() {
		fmt.Printf("[%s] %s\n", name, sc.Text())
	}
}

func (m *manager) start(p Proc) (*exec.Cmd, <-chan error, error) {
	c := m.command(p)
	out, err := c.StdoutPipe()
	if err != nil {
		return nil, nil, err
	}
	errp, err := c.StderrPipe()
	if err != nil {
		return nil, nil, err
	}
	if err := c.Start(); err != nil {
		return nil, nil, err
	}
	var pw sync.WaitGroup
	pw.Add(2)
	go pipeLogs(p.Name, out, &pw)
	go pipeLogs(p.Name, errp, &pw)
	done := make(chan error, 1)
	go func() { pw.Wait(); done <- c.Wait() }()
	return c, done, nil
}

// runAll arranca os processos pela ordem do ficheiro. Devolve quando todos estão prontos.
func (m *manager) runAll(ctx context.Context) error {
	for _, p := range m.cfg.Procs {
		if ctx.Err() != nil {
			return ctx.Err()
		}
		log.Printf("[%s] a iniciar", p.Name)
		if p.OneShot {
			err := m.runOneShot(ctx, p)
			if err != nil && !p.IgnoreExit && !p.Optional {
				return fmt.Errorf("[%s] falhou: %w", p.Name, err)
			}
			if err != nil {
				log.Printf("[%s] ignorado: %v", p.Name, err)
			}
			continue
		}
		r := &running{p: p, exit: make(chan error, 4)}
		if err := m.launch(r); err != nil {
			if p.Optional {
				log.Printf("[%s] opcional, não iniciado: %v", p.Name, err)
				continue
			}
			return fmt.Errorf("[%s] %w", p.Name, err)
		}
		m.mu.Lock()
		m.started = append(m.started, r)
		m.mu.Unlock()
		m.wg.Add(1)
		go m.supervise(r)
		if err := m.waitReady(ctx, p); err != nil {
			if p.Optional {
				log.Printf("[%s] opcional, não ficou pronto: %v", p.Name, err)
				continue
			}
			return fmt.Errorf("[%s] %w", p.Name, err)
		}
	}
	return nil
}

func (m *manager) runOneShot(ctx context.Context, p Proc) error {
	c, done, err := m.start(p)
	if err != nil {
		return err
	}
	select {
	case err := <-done:
		return err
	case <-ctx.Done():
		terminate(c)
		<-done
		return ctx.Err()
	}
}

func (m *manager) launch(r *running) error {
	c, done, err := m.start(r.p)
	if err != nil {
		return err
	}
	gone := make(chan struct{})
	r.mu.Lock()
	r.cmd, r.gone = c, gone
	r.mu.Unlock()
	go func() { err := <-done; close(gone); r.exit <- err }()
	return nil
}

// supervise reinicia (se configurado) ou propaga a falha de um processo de longa duração.
func (m *manager) supervise(r *running) {
	defer m.wg.Done()
	var recent []time.Time
	for {
		err := <-r.exit
		r.mu.Lock()
		stopped := r.stopped
		r.mu.Unlock()
		if stopped || m.isShutdown() {
			return
		}
		log.Printf("[%s] terminou: %v", r.p.Name, err)
		if r.p.Restart == "on-failure" {
			now := time.Now()
			recent = append(recent, now)
			for len(recent) > 0 && now.Sub(recent[0]) > 2*time.Minute {
				recent = recent[1:]
			}
			if len(recent) <= 5 {
				delay := time.Duration(len(recent)) * 2 * time.Second
				log.Printf("[%s] a reiniciar dentro de %s", r.p.Name, delay)
				time.Sleep(delay)
				if m.isShutdown() {
					return
				}
				if lerr := m.launch(r); lerr != nil {
					log.Printf("[%s] reinício falhou: %v", r.p.Name, lerr)
					continue
				}
				continue
			}
			log.Printf("[%s] demasiados reinícios; a desistir", r.p.Name)
		}
		if !r.p.Optional {
			m.fatal <- fmt.Errorf("[%s] terminou inesperadamente: %v", r.p.Name, err)
		}
		return
	}
}

func (m *manager) isShutdown() bool {
	m.mu.Lock()
	defer m.mu.Unlock()
	return m.shutdown
}

func (m *manager) waitReady(ctx context.Context, p Proc) error {
	limit := 90 * time.Second
	if p.WaitTimout > 0 {
		limit = time.Duration(p.WaitTimout) * time.Second
	}
	deadline := time.Now().Add(limit)
	for time.Now().Before(deadline) {
		if ctx.Err() != nil {
			return ctx.Err()
		}
		if m.ready(p) {
			return nil
		}
		time.Sleep(400 * time.Millisecond)
	}
	return fmt.Errorf("timeout a aguardar %s%s", p.WaitTCP, p.WaitHTTP)
}

func (m *manager) ready(p Proc) bool {
	if p.WaitTCP == "" && p.WaitHTTP == "" {
		return true
	}
	if p.WaitTCP != "" {
		c, err := net.DialTimeout("tcp", m.expand(p.WaitTCP), time.Second)
		if err != nil {
			return false
		}
		c.Close()
	}
	if p.WaitHTTP != "" {
		cl := http.Client{Timeout: 2 * time.Second}
		resp, err := cl.Get(m.expand(p.WaitHTTP))
		if err != nil {
			return false
		}
		resp.Body.Close()
		if resp.StatusCode < 200 || resp.StatusCode >= 300 {
			return false
		}
	}
	return true
}

// stopAll pára os processos por ordem inversa; cada um tem 20s para terminar antes de ser morto.
func (m *manager) stopAll() {
	m.mu.Lock()
	m.shutdown = true
	list := append([]*running(nil), m.started...)
	m.mu.Unlock()
	for i := len(list) - 1; i >= 0; i-- {
		r := list[i]
		r.mu.Lock()
		r.stopped = true
		c, gone := r.cmd, r.gone
		r.mu.Unlock()
		if c == nil || c.Process == nil || gone == nil {
			continue
		}
		select {
		case <-gone: // já terminou
			continue
		default:
		}
		log.Printf("[%s] a parar", r.p.Name)
		if r.p.Stop != nil {
			args := make([]string, len(r.p.Stop.Args))
			for j, a := range r.p.Stop.Args {
				args[j] = m.expand(a)
			}
			sc := exec.Command(m.expand(r.p.Stop.Cmd), args...)
			sc.Env = append(os.Environ(), envList(r.p.Env, m.expand)...)
			prepare(sc)
			if out, err := sc.CombinedOutput(); err != nil {
				log.Printf("[%s] comando de paragem falhou: %v %s", r.p.Name, err, strings.TrimSpace(string(out)))
			}
		} else {
			terminate(c)
		}
		select {
		case <-gone:
		case <-time.After(20 * time.Second):
			log.Printf("[%s] não terminou a tempo; a forçar", r.p.Name)
			kill(c)
			<-gone
		}
	}
}

func envList(env map[string]string, expand func(string) string) []string {
	out := make([]string, 0, len(env))
	for k, v := range env {
		out = append(out, k+"="+expand(v))
	}
	return out
}
