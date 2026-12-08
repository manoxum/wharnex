// wharnex-uninstall: desinstala o Wharnex Desk (por utilizador).
//
//	wharnex-uninstall --app    remove a aplicação e os atalhos; MANTÉM os dados (bases de dados, segredos, projetos do Desk)
//	wharnex-uninstall --all    remove tudo, incluindo os dados do utilizador (irreversível)
//	sem opção                  pergunta interativamente
//
// Opções: --yes (sem confirmação), --dry-run (só mostra o que removeria). No Windows use o desinstalador do Windows.
package main

import (
	"bufio"
	"flag"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
)

func main() { os.Exit(run(os.Args[1:], os.Stdin, os.Stdout, os.Stderr)) }

func run(args []string, in *os.File, out, errOut *os.File) int {
	fs := flag.NewFlagSet("wharnex-uninstall", flag.ContinueOnError)
	fs.SetOutput(errOut)
	app := fs.Bool("app", false, "remove só a aplicação (mantém os dados)")
	all := fs.Bool("all", false, "remove a aplicação e todos os dados")
	yes := fs.Bool("yes", false, "não pede confirmação")
	dry := fs.Bool("dry-run", false, "mostra o que seria removido")
	if err := fs.Parse(args); err != nil {
		return 2
	}
	if runtime.GOOS == "windows" {
		fmt.Fprintln(errOut, "No Windows desinstale pelo painel «Aplicações» (desinstalador do instalador).")
		return 2
	}
	if os.Geteuid() == 0 {
		fmt.Fprintln(errOut, "Não execute como root: a instalação é por utilizador.")
		return 1
	}
	if *app && *all {
		fmt.Fprintln(errOut, "--app e --all são exclusivos.")
		return 2
	}
	r := bufio.NewReader(in)
	mode := ModeApp
	switch {
	case *all:
		mode = ModeAll
	case *app:
	default:
		fmt.Fprintln(out, "Desinstalar o Wharnex Desk:\n  1) Só a aplicação (mantém os dados)\n  2) Tudo, incluindo os dados do utilizador\n  3) Cancelar")
		fmt.Fprint(out, "Escolha [1-3]: ")
		switch ask(r) {
		case "1":
		case "2":
			mode = ModeAll
		default:
			fmt.Fprintln(out, "Cancelado.")
			return 0
		}
	}
	p, err := buildPlan(envFromOS(), mode)
	if err != nil {
		fmt.Fprintln(errOut, "Erro:", err)
		return 1
	}
	fmt.Fprintln(out, "Será removido:")
	for _, f := range p.Entries {
		fmt.Fprintln(out, "  ", f)
	}
	for _, d := range p.RemoveFS {
		fmt.Fprintln(out, "  ", d)
	}
	if mode == ModeApp {
		fmt.Fprintf(out, "Ficam os dados em %s (volte a instalar para os reutilizar).\n", p.Data)
	} else {
		fmt.Fprintln(out, "ATENÇÃO: os dados do utilizador são apagados e não podem ser recuperados.")
	}
	if *dry {
		return 0
	}
	if !*yes {
		if mode == ModeAll {
			fmt.Fprint(out, "Escreva APAGAR para confirmar: ")
			if ask(r) != "APAGAR" {
				fmt.Fprintln(out, "Cancelado.")
				return 0
			}
		} else {
			fmt.Fprint(out, "Continuar? [s/N]: ")
			if a := strings.ToLower(ask(r)); a != "s" && a != "sim" {
				fmt.Fprintln(out, "Cancelado.")
				return 0
			}
		}
	}
	return execute(p, mode, out, errOut)
}

func ask(r *bufio.Reader) string {
	s, _ := r.ReadString('\n')
	return strings.TrimSpace(s)
}

func execute(p Plan, mode Mode, out, errOut *os.File) int {
	fmt.Fprintln(out, "A parar os serviços…")
	stopServices(p)
	rc := 0
	for _, f := range p.Entries {
		if err := os.Remove(f); err != nil && !os.IsNotExist(err) {
			fmt.Fprintln(errOut, "Aviso:", err)
			rc = 1
		}
	}
	_ = exec.Command("systemctl", "--user", "daemon-reload").Run()
	_ = exec.Command("update-desktop-database", filepath.Dir(p.Entries[1])).Run()
	_ = exec.Command("gtk-update-icon-cache", "-f", "-t", filepath.Dir(filepath.Dir(filepath.Dir(p.Entries[2])))).Run()
	for _, d := range p.RemoveFS {
		if err := os.RemoveAll(d); err != nil {
			fmt.Fprintln(errOut, "Erro ao remover", d+":", err)
			rc = 1
		}
	}
	if rc == 0 {
		fmt.Fprintln(out, "Wharnex Desk desinstalado.")
	}
	return rc
}

// stopServices pára os serviços do Desk (melhor esforço): launcher --stop e unidade systemd --user.
func stopServices(p Plan) {
	_ = exec.Command("systemctl", "--user", "disable", "--now", "wharnex-desk.service").Run()
	launcher := filepath.Join(p.Root, "wharnex-desk")
	if exists(launcher) {
		c := exec.Command(launcher, "--stop")
		c.Env = append(os.Environ(), "WHARNEX_DESK_ROOT="+p.Root, "WHARNEX_DESK_DATA="+p.Data)
		_ = c.Run()
	}
}
