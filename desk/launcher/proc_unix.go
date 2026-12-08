//go:build !windows

package main

import (
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"time"
)

const unitName = "wharnex-desk.service"

func hidden(c *exec.Cmd) { c.SysProcAttr = &syscall.SysProcAttr{Setpgid: true} }

// hiddenChild: mantém o filho no grupo do pai para o killTree o apanhar.
func hiddenChild(*exec.Cmd) {}

func detachedGUI(c *exec.Cmd) { c.SysProcAttr = &syscall.SysProcAttr{Setpgid: true} }

// killTree pede o fim ordenado (SIGTERM ao grupo; o supervisor repassa SIGINT aos serviços) e só
// depois de 20s força SIGKILL.
func killTree(pid int) error {
	if err := syscall.Kill(-pid, syscall.SIGTERM); err != nil {
		p, ferr := os.FindProcess(pid)
		if ferr != nil {
			return ferr
		}
		return p.Kill()
	}
	for i := 0; i < 80; i++ {
		if syscall.Kill(-pid, 0) != nil {
			return nil
		}
		time.Sleep(250 * time.Millisecond)
	}
	return syscall.Kill(-pid, syscall.SIGKILL)
}

func exists(path string) bool { _, err := os.Stat(path); return err == nil }

// userUnitInstalled: a unidade systemd --user foi instalada pelo install.sh.
func userUnitInstalled() bool {
	cfg := os.Getenv("XDG_CONFIG_HOME")
	if cfg == "" {
		home, _ := os.UserHomeDir()
		cfg = filepath.Join(home, ".config")
	}
	return exists(filepath.Join(cfg, "systemd", "user", unitName))
}

func systemctl(args ...string) *exec.Cmd {
	return exec.Command("systemctl", append([]string{"--user"}, args...)...)
}

// startManaged arranca a unidade systemd instalada pelo install.sh. handled=false quando não há
// unidade (então o launcher lança `main --services` diretamente).
func startManaged() (handled bool, err error) {
	if !userUnitInstalled() {
		return false, nil
	}
	return true, systemctl("start", unitName).Run()
}

// stopManaged pára a unidade systemd, se existir; devolve true se o pedido de paragem foi feito.
// (Com Restart=on-failure, matar o processo à mão faria o systemd reiniciá-lo.)
func stopManaged() bool {
	if !userUnitInstalled() {
		return false
	}
	return systemctl("stop", unitName).Run() == nil
}

// runElevated: sem UAC; como root corre diretamente, caso contrário pede elevação ao polkit (pkexec).
func runElevated(exe, args string) error {
	if os.Geteuid() == 0 {
		return exec.Command(exe, args).Run()
	}
	if _, err := exec.LookPath("pkexec"); err != nil {
		return exec.Command(exe, args).Run()
	}
	return exec.Command("pkexec", exe, args).Run()
}

// reexecSelf substitui este processo pelo launcher (já atualizado em disco), com o marcador definido.
func reexecSelf(marker string) {
	if err := syscall.Exec(exePath(), os.Args, append(os.Environ(), marker+"=1")); err != nil {
		log.Printf("não foi possível reiniciar o launcher atualizado (a continuar com este): %v", err)
	}
}
