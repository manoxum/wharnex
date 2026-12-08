package main

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
)

// Mode escolhe o que se remove.
type Mode int

const (
	ModeApp Mode = iota // aplicação e atalhos; os dados do utilizador ficam
	ModeAll             // aplicação, atalhos e TODOS os dados do utilizador
)

// Plan lista o que será removido, calculado sem tocar no disco.
type Plan struct {
	Root     string   // pasta da aplicação
	Data     string   // pasta de dados (só removida em ModeAll)
	Entries  []string // ficheiros avulsos (atalho, ícone, unidade systemd, ligação em ~/.local/bin)
	RemoveFS []string // pastas removidas recursivamente, por esta ordem
}

// Env reúne o ambiente de que o plano depende (injetável nos testes).
type Env struct {
	Home, XDGData, XDGConfig string
	Root, Data               string // WHARNEX_DESK_ROOT / WHARNEX_DESK_DATA (vazios = omissão)
	Exe                      string // caminho deste executável
}

func envFromOS() Env {
	exe, _ := os.Executable()
	if r, err := filepath.EvalSymlinks(exe); err == nil {
		exe = r
	}
	home, _ := os.UserHomeDir()
	return Env{
		Home: home, XDGData: os.Getenv("XDG_DATA_HOME"), XDGConfig: os.Getenv("XDG_CONFIG_HOME"),
		Root: os.Getenv("WHARNEX_DESK_ROOT"), Data: os.Getenv("WHARNEX_DESK_DATA"), Exe: exe,
	}
}

func orDefault(v, base, rel string) string {
	if v != "" {
		return v
	}
	return filepath.Join(base, rel)
}

// buildPlan resolve caminhos e aplica as guardas de segurança antes de qualquer remoção.
func buildPlan(e Env, mode Mode) (Plan, error) {
	if e.Home == "" {
		return Plan{}, errors.New("pasta pessoal desconhecida")
	}
	root := e.Root
	if root == "" {
		root = filepath.Dir(e.Exe)
	}
	root = filepath.Clean(root)
	xdgData := orDefault(e.XDGData, e.Home, ".local/share")
	xdgCfg := orDefault(e.XDGConfig, e.Home, ".config")
	data := e.Data
	if data == "" {
		data = filepath.Join(xdgData, "wharnex-desk")
	}
	data = filepath.Clean(data)

	if err := guardRoot(root, e.Home); err != nil {
		return Plan{}, err
	}
	if mode == ModeAll {
		if err := guardData(data, root, e.Home); err != nil {
			return Plan{}, err
		}
	}
	p := Plan{Root: root, Data: data}
	p.Entries = []string{
		filepath.Join(xdgCfg, "systemd", "user", "wharnex-desk.service"),
		filepath.Join(xdgData, "applications", "wharnex-desk.desktop"),
		filepath.Join(xdgData, "icons", "hicolor", "scalable", "apps", "wharnex-desk.svg"),
		filepath.Join(e.Home, ".local", "bin", "wharnex-desk"),
	}
	p.RemoveFS = []string{root}
	if mode == ModeAll {
		p.RemoveFS = append(p.RemoveFS, data)
	}
	return p, nil
}

func exists(path string) bool { _, err := os.Stat(path); return err == nil }

// guardRoot recusa pastas que não pareçam uma instalação do Desk ou que sejam uma árvore de código-fonte.
func guardRoot(root, home string) error {
	if !filepath.IsAbs(root) || root == string(filepath.Separator) || root == filepath.Clean(home) {
		return errors.New("pasta da aplicação inválida: " + root)
	}
	if !exists(filepath.Join(root, "wharnex-desk")) && !exists(filepath.Join(root, "wharnex-desk.exe")) {
		return errors.New("não parece uma instalação do Wharnex Desk (falta o launcher em " + root + ")")
	}
	for d, i := root, 0; i < 6 && d != filepath.Dir(d); d, i = filepath.Dir(d), i+1 {
		if exists(filepath.Join(d, ".git")) {
			return errors.New("recusado: " + root + " está dentro de um repositório de código-fonte")
		}
	}
	return nil
}

// guardData só aceita uma pasta de dados do Desk reconhecível e nunca uma que contenha a aplicação ou a home.
func guardData(data, root, home string) error {
	if !filepath.IsAbs(data) || data == string(filepath.Separator) || data == filepath.Clean(home) {
		return errors.New("pasta de dados inválida: " + data)
	}
	if strings.HasPrefix(root+string(filepath.Separator), data+string(filepath.Separator)) {
		return errors.New("recusado: a pasta de dados contém a aplicação")
	}
	if !exists(filepath.Join(data, "setup.env")) && !exists(filepath.Join(data, "config")) && !exists(filepath.Join(data, "run")) {
		return errors.New("não parece uma pasta de dados do Wharnex Desk: " + data)
	}
	return nil
}
