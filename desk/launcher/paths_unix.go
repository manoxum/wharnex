//go:build !windows

package main

import (
	"os"
	"path/filepath"
	"syscall"
)

const (
	exeExt      = ""
	desktopName = "wharnex-desk-app"
	launcherExe = "wharnex-desk"
)

// defaultData: $XDG_DATA_HOME/wharnex-desk (omissão ~/.local/share/wharnex-desk).
func defaultData(root string) string {
	return dataFor(os.Getenv("XDG_DATA_HOME"), mustHome(root))
}

func mustHome(fallback string) string {
	if h, err := os.UserHomeDir(); err == nil && h != "" {
		return h
	}
	return fallback
}

func dataFor(xdg, home string) string {
	if xdg == "" {
		xdg = filepath.Join(home, ".local", "share")
	}
	return filepath.Join(xdg, "wharnex-desk")
}

// desktopArgs: o Chromium aborta se o helper chrome-sandbox existir mas não for root:4755 (o caso das instalações
// por utilizador), e isto acontece antes do JavaScript correr. Sem helper configurado usa-se --no-sandbox; o
// Desktop só carrega o gateway local (127.0.0.1) e o ecrã de setup empacotado. WHARNEX_DESK_SANDBOX=1 força o sandbox.
func desktopArgs(p Paths) []string {
	if os.Getenv("WHARNEX_DESK_SANDBOX") == "1" {
		return nil
	}
	st, err := os.Stat(filepath.Join(filepath.Dir(p.Desktop), "chrome-sandbox"))
	if err == nil && suidRoot(st) {
		return nil
	}
	return []string{"--no-sandbox"}
}

func suidRoot(st os.FileInfo) bool {
	sys, ok := st.Sys().(*syscall.Stat_t)
	return ok && sys.Uid == 0 && st.Mode()&os.ModeSetuid != 0
}
