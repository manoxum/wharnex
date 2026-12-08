//go:build windows

package main

import (
	"os"
	"path/filepath"
)

const (
	exeExt      = ".exe"
	desktopName = "Wharnex Desk.exe"
	launcherExe = "wharnex-desk.exe"
)

// defaultData: %LOCALAPPDATA%\WharnexDesk (por utilizador; o perfil já é privado ao próprio).
func defaultData(root string) string {
	if d := os.Getenv("LOCALAPPDATA"); d != "" {
		return filepath.Join(d, "WharnexDesk")
	}
	if h, err := os.UserHomeDir(); err == nil {
		return filepath.Join(h, "AppData", "Local", "WharnexDesk")
	}
	return filepath.Join(root, "state")
}

func desktopArgs(Paths) []string { return nil }
