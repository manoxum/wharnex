// wharnex-desk — ponto de entrada do Wharnex Desk (Linux e Windows, sem Docker).
//
//	wharnex-desk             launcher: splash → preparação → serviços → Electron desktop
//	wharnex-desk --services  corre os serviços em primeiro plano (unidade systemd --user / arranque)
//	wharnex-desk --bootstrap prepara dependências, segredos e base de dados (sem arrancar serviços)
//	wharnex-desk --restart   reinicia os serviços (usado pelo desktop depois do setup inicial)
//	wharnex-desk --update    aplica a atualização de binários disponível
//	wharnex-desk --stop      pára os serviços
//	wharnex-desk --no-desktop  como o launcher, mas não abre o desktop
package main

import (
	"flag"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"time"

	"github.com/manoxum/wharnex/desk/launcher/runtimeenv"
)

// version é injetada no build (-X main.version=…).
var version = "dev"

const startTimeout = 240 * time.Second

func desktopEnv(p Paths) []string {
	return runtimeenv.Enhance(append(hermeticEnv(os.Environ()), "WHARNEX_DESK_ROOT="+p.Root, "WHARNEX_DESK_DATA="+p.Data, "WHARNEX_DESK_LAUNCHER="+exePath()), mergedEnv(p))
}

func exePath() string {
	exe, _ := os.Executable()
	return exe
}

func main() {
	services := flag.Bool("services", false, "executa os serviços em primeiro plano")
	restart := flag.Bool("restart", false, "reinicia os serviços")
	update := flag.Bool("update", false, "aplica a atualização disponível (requer permissão de escrita)")
	stop := flag.Bool("stop", false, "pára os serviços")
	noDesktop := flag.Bool("no-desktop", false, "não abre o desktop")
	boot := flag.Bool("bootstrap", false, "prepara dependências, segredos e base de dados e termina")
	showVersion := flag.Bool("version", false, "mostra a versão")
	flag.Parse()
	if *showVersion {
		fmt.Println(version)
		return
	}

	p := resolvePaths()
	if err := p.ensure(); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(2)
	}
	if lf, err := os.OpenFile(p.LauncherLog, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644); err == nil {
		defer lf.Close()
		log.SetOutput(lf)
	}

	switch {
	case *services:
		os.Exit(runServices(p))
	case *boot:
		exitOn(bootstrap(p, func(m string) { fmt.Println(m); log.Print(m) }))
	case *update:
		exitOn(runUpdate(p))
	case *stop:
		exitOn(stopServices(p))
	case *restart:
		exitOn(restartServices(p))
	}
	os.Exit(launch(p, !*noDesktop))
}

func exitOn(err error) {
	if err != nil {
		log.Print(err)
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	os.Exit(0)
}

func restartServices(p Paths) error {
	if err := stopServices(p); err != nil {
		return err
	}
	exited, err := startServices(p)
	if err != nil {
		return err
	}
	return waitHealthy(p, exited, startTimeout, func(string) {})
}

// launch: splash → valida instalação → serviços → desktop.
func launch(p Paths, withDesktop bool) int {
	sp := openSplash(p)
	fail := func(msg string, err error) int {
		log.Printf("%s: %v", msg, err)
		sp.fail(fmt.Sprintf("%s\n%v", msg, err))
		return 1
	}

	sp.update("A verificar a instalação…")
	for _, f := range []string{p.Supervisor, p.Template, p.DepsManifest} {
		if _, err := os.Stat(f); err != nil {
			return fail("Instalação incompleta.", fmt.Errorf("em falta: %s", f))
		}
	}

	// Depois de atualizar, o launcher reinicia-se com os ficheiros novos: o arranque (dependências, serviços,
	// Desktop) corre com a lógica da versão instalada e não com a que estava em memória. O marcador evita ciclos.
	if updateBeforeStart(p, sp) && os.Getenv("WHARNEX_DESK_UPDATED") == "" {
		sp.close()
		reexecSelf("WHARNEX_DESK_UPDATED")
	}

	if !healthy(p) {
		sp.update("A preparar o primeiro arranque…")
		if err := bootstrap(p, sp.update); err != nil {
			return fail("Não foi possível preparar o Wharnex Desk.", err)
		}
	}

	if healthy(p) {
		log.Print("serviços já em execução")
	} else {
		sp.update("A iniciar os serviços…")
		exited, err := startServices(p)
		if err != nil {
			return fail("Não foi possível iniciar os serviços.", err)
		}
		if err := waitHealthy(p, exited, startTimeout, sp.update); err != nil {
			return fail("Os serviços não ficaram disponíveis.", err)
		}
	}

	if !withDesktop {
		sp.close()
		return 0
	}
	sp.update("A abrir o Wharnex Desk…")
	readyFile := filepath.Join(p.Run, "desktop.ready")
	os.Remove(readyFile)
	c := exec.Command(p.Desktop, desktopArgs(p)...)
	c.Env = append(desktopEnv(p), "WHARNEX_DESK_DESKTOP_READY_FILE="+readyFile, "WHARNEX_DESK_URL="+gatewayURL(p))
	detachedGUI(c)
	if err := c.Start(); err != nil {
		return fail("Não foi possível abrir o desktop.", err)
	}
	go c.Wait()
	// O splash fecha quando a janela do desktop já está visível (ou após 30s).
	waitFile(readyFile, 30*time.Second)
	sp.close()
	return 0
}
