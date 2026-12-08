// wharnex-supervisor: arranca, vigia e para os processos nativos do Wharnex Desk (sem Docker)
// e serve o frontend estático + proxy reverso em 127.0.0.1 (substitui o nginx do compose).
package main

import (
	"context"
	"errors"
	"flag"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strings"
	"syscall"
	"time"
)

func requireLoopback(listen string) error {
	host, _, err := net.SplitHostPort(listen)
	if err != nil {
		return err
	}
	if host == "localhost" {
		return nil
	}
	if ip := net.ParseIP(host); ip != nil && ip.IsLoopback() {
		return nil
	}
	return errors.New("o gateway só pode ouvir em loopback (127.0.0.1): " + listen)
}

func main() {
	cfgPath := flag.String("config", "config/supervisor.json", "ficheiro de configuração")
	flag.Parse()
	log.SetFlags(log.LstdFlags)
	log.SetOutput(os.Stdout)
	cfg, err := loadConfig(*cfgPath)
	if err != nil {
		log.Fatal(err)
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	m := newManager(cfg)

	// Valida e prepara os gateways antes de arrancar qualquer processo (falha cedo).
	var servers []*http.Server
	for _, g := range cfg.Gateways {
		srv, err := buildGateway(g, m.expand)
		if err != nil {
			log.Fatal(err)
		}
		if err := requireLoopback(srv.Addr); err != nil {
			log.Fatal(err)
		}
		servers = append(servers, srv)
	}

	code := 0
	if err := m.runAll(ctx); err != nil {
		log.Printf("arranque falhou: %v", err)
		code = 1
	} else {
		for i, srv := range servers {
			ln, err := net.Listen("tcp", srv.Addr)
			if err != nil {
				log.Printf("gateway %s: %v", srv.Addr, err)
				code = 1
				break
			}
			log.Printf("gateway %s em %s", cfg.Gateways[i].Name, srv.Addr)
			go srv.Serve(ln)
		}
		if code == 0 {
			select {
			case <-ctx.Done():
			case err := <-m.fatal:
				log.Printf("%v", err)
				code = 1
			}
		}
	}
	log.Print("a parar…")
	sctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	for _, srv := range servers {
		srv.Shutdown(sctx)
	}
	cancel()
	m.stopAll()
	m.wg.Wait()
	if strings.TrimSpace(os.Getenv("WHARNEX_SUPERVISOR_QUIET")) == "" {
		log.Print("terminado")
	}
	os.Exit(code)
}
