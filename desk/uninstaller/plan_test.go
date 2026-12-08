package main

import (
	"os"
	"path/filepath"
	"testing"
)

func fixture(t *testing.T) Env {
	home := t.TempDir()
	root := filepath.Join(home, ".local", "opt", "wharnex-desk")
	data := filepath.Join(home, ".local", "share", "wharnex-desk")
	for _, d := range []string{root, filepath.Join(data, "config")} {
		os.MkdirAll(d, 0o755)
	}
	os.WriteFile(filepath.Join(root, "wharnex-desk"), []byte("x"), 0o755)
	return Env{Home: home, Root: root, Exe: filepath.Join(root, "wharnex-uninstall")}
}

func TestAppModeKeepsData(t *testing.T) {
	e := fixture(t)
	p, err := buildPlan(e, ModeApp)
	if err != nil || len(p.RemoveFS) != 1 || p.RemoveFS[0] != e.Root {
		t.Fatalf("plano --app inesperado: %+v %v", p, err)
	}
}

func TestAllModeIncludesData(t *testing.T) {
	e := fixture(t)
	p, err := buildPlan(e, ModeAll)
	if err != nil || len(p.RemoveFS) != 2 || p.RemoveFS[1] != p.Data {
		t.Fatalf("plano --all inesperado: %+v %v", p, err)
	}
}

func TestRefusesNonInstallRoot(t *testing.T) {
	e := fixture(t)
	os.Remove(filepath.Join(e.Root, "wharnex-desk"))
	if _, err := buildPlan(e, ModeApp); err == nil {
		t.Fatal("devia recusar pasta sem launcher")
	}
}

func TestRefusesSourceTree(t *testing.T) {
	e := fixture(t)
	os.MkdirAll(filepath.Join(e.Home, ".local", "opt", ".git"), 0o755)
	if _, err := buildPlan(e, ModeApp); err == nil {
		t.Fatal("devia recusar árvore dentro de repositório git")
	}
}

func TestRefusesUnknownData(t *testing.T) {
	e := fixture(t)
	e.Data = filepath.Join(e.Home, "Documentos")
	os.MkdirAll(e.Data, 0o755)
	if _, err := buildPlan(e, ModeAll); err == nil {
		t.Fatal("devia recusar pasta de dados desconhecida")
	}
	e.Data = e.Home
	if _, err := buildPlan(e, ModeAll); err == nil {
		t.Fatal("devia recusar a home")
	}
}
