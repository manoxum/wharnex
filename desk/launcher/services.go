package main

import (
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"os/exec"
	"os/signal"
	"regexp"
	"strconv"
	"strings"
	"syscall"
	"time"
)

func gatewayURL(p Paths) string {
	if v := os.Getenv("WHARNEX_DESK_URL"); v != "" {
		return v
	}
	return "http://127.0.0.1:" + strconv.Itoa(gatewayPort(p))
}

func healthy(p Paths) bool {
	c := http.Client{Timeout: 2 * time.Second}
	r, err := c.Get("http://" + gatewayAddr(p) + "/gateway-health")
	if err != nil {
		return false
	}
	defer r.Body.Close()
	io.Copy(io.Discard, r.Body)
	return r.StatusCode == 200
}

// runServices (modo --services) corre em primeiro plano: carrega o ambiente e executa o supervisor.
// É também o comando da tarefa agendada de arranque do Windows.
func runServices(p Paths) int {
	if healthy(p) {
		return 0 // já está a correr
	}
	if _, err := os.Stat(p.Supervisor); err != nil {
		fmt.Fprintln(os.Stderr, "supervisor não encontrado:", p.Supervisor)
		return 2
	}
	if err := bootstrap(p, func(m string) { log.Print(m) }); err != nil {
		log.Printf("preparação falhou: %v", err)
		fmt.Fprintln(os.Stderr, err)
		return 2
	}
	logf, err := os.OpenFile(p.ServicesLog, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		return 2
	}
	defer logf.Close()
	os.WriteFile(p.PidFile, []byte(strconv.Itoa(os.Getpid())), 0o600)
	defer os.Remove(p.PidFile)
	c := exec.Command(p.Supervisor, "-config", p.SupervisorCfg)
	c.Dir = p.Root
	c.Env = servicesEnv(p)
	c.Stdout, c.Stderr = logf, logf
	hiddenChild(c)
	if err := c.Start(); err != nil {
		fmt.Fprintln(logf, "supervisor não arrancou:", err)
		return 1
	}
	// Repassa pedidos de paragem (systemd/launcher) ao supervisor para o fim ordenado dos serviços.
	sig := make(chan os.Signal, 1)
	signal.Notify(sig, os.Interrupt, syscall.SIGTERM)
	go func() {
		for range sig {
			c.Process.Signal(os.Interrupt) // no Windows devolve erro (usa-se o killTree)
		}
	}()
	if err := c.Wait(); err != nil {
		fmt.Fprintln(logf, "supervisor terminou:", err)
		return 1
	}
	return 0
}

// startServices lança `wharnex-desk --services` desligado do launcher e devolve um canal
// que fecha se o processo terminar (arranque falhado).
func startServices(p Paths) (<-chan error, error) {
	if handled, err := startManaged(); handled {
		if err != nil {
			return nil, fmt.Errorf("não foi possível iniciar a unidade systemd: %w", err)
		}
		return nil, nil // o systemd é o dono do processo; waitHealthy só espera pelo gateway
	}
	exe, err := os.Executable()
	if err != nil {
		return nil, err
	}
	c := exec.Command(exe, "--services")
	c.Env = append(hermeticEnv(os.Environ()), "WHARNEX_DESK_ROOT="+p.Root, "WHARNEX_DESK_DATA="+p.Data)
	hidden(c)
	if err := c.Start(); err != nil {
		return nil, err
	}
	done := make(chan error, 1)
	go func() { done <- c.Wait() }()
	return done, nil
}

// stopServices termina o supervisor (e os serviços) registado no pidfile e espera que o gateway caia.
func stopServices(p Paths) error {
	// Tarefa agendada (Windows) ou unidade systemd (Linux) podem ser donas do processo.
	if !stopManaged() {
		if b, err := os.ReadFile(p.PidFile); err == nil {
			if pid, err := strconv.Atoi(strings.TrimSpace(string(b))); err == nil {
				killTree(pid)
			}
		}
	}
	for i := 0; i < 60; i++ {
		if !healthy(p) {
			return nil
		}
		time.Sleep(500 * time.Millisecond)
	}
	return errors.New("não foi possível parar os serviços (veja " + p.ServicesLog + ")")
}

var startingRe = regexp.MustCompile(`\[([\w.-]+)\] a iniciar`)

// progress devolve uma mensagem amigável com base na última linha "[serviço] a iniciar" do log.
func progress(p Paths) string {
	f, err := os.Open(p.ServicesLog)
	if err != nil {
		return ""
	}
	defer f.Close()
	st, _ := f.Stat()
	const tail = 8192
	off := st.Size() - tail
	if off < 0 {
		off = 0
	}
	buf := make([]byte, st.Size()-off)
	f.ReadAt(buf, off)
	m := startingRe.FindAllSubmatch(buf, -1)
	if len(m) == 0 {
		return ""
	}
	return "A iniciar " + string(m[len(m)-1][1]) + "…"
}

// waitHealthy espera pelo gateway; falha cedo se o processo de serviços terminar.
func waitHealthy(p Paths, exited <-chan error, timeout time.Duration, onProgress func(string)) error {
	end := time.Now().Add(timeout)
	last := ""
	for time.Now().Before(end) {
		if healthy(p) {
			return nil
		}
		select {
		case err := <-exited:
			if healthy(p) { // outra instância assumiu
				return nil
			}
			return fmt.Errorf("os serviços terminaram durante o arranque (%v); veja %s", err, p.ServicesLog)
		case <-time.After(700 * time.Millisecond):
		}
		if m := progress(p); m != "" && m != last {
			last = m
			onProgress(m)
		}
	}
	return fmt.Errorf("tempo esgotado a aguardar os serviços; veja %s", p.ServicesLog)
}
