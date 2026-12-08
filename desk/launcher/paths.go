package main

import (
	"os"
	"path/filepath"
)

// Paths agrupa todos os caminhos usados pelo launcher.
//
//	Root – pasta da aplicação (launcher, bin/, web/, desktop/, config/ do pacote); substituída pelas atualizações.
//	Data – estado do utilizador: dependências, bases de dados, segredos, configuração gerada, setup.env, logs.
//
// A instalação é sempre por utilizador: o backend corre como o utilizador (HOME, git, ssh, projetos).
type Paths struct {
	Root          string
	Data          string
	Logs          string
	Run           string
	Config        string // Data/config: ficheiros gerados no primeiro arranque
	Deps          string // Data/deps: postgres, minio (binários de terceiros)
	Supervisor    string
	SupervisorCfg string // Data/config/supervisor.json (gerado a partir do template)
	Template      string // Root/config/supervisor.template.json
	DepsManifest  string // Root/config/deps.json
	Secrets       string // Data/config/secrets.env
	SetupEnv      string // Data/setup.env (assistente do Desktop)
	PidFile       string
	ServicesLog   string
	LauncherLog   string
	Desktop       string
}

func resolvePaths() Paths {
	root := os.Getenv("WHARNEX_DESK_ROOT")
	if root == "" {
		if exe, err := os.Executable(); err == nil {
			if r, err := filepath.EvalSymlinks(exe); err == nil {
				exe = r
			}
			root = filepath.Dir(exe)
		} else {
			root, _ = os.Getwd()
		}
	}
	data := os.Getenv("WHARNEX_DESK_DATA")
	if data == "" {
		data = defaultData(root)
	}
	desktop := os.Getenv("WHARNEX_DESK_DESKTOP")
	if desktop == "" {
		desktop = filepath.Join(root, "desktop", desktopName)
	}
	p := Paths{
		Root:          root,
		Data:          data,
		Logs:          filepath.Join(data, "logs"),
		Run:           filepath.Join(data, "run"),
		Config:        filepath.Join(data, "config"),
		Deps:          filepath.Join(data, "deps"),
		Supervisor:    filepath.Join(root, "bin", "wharnex-supervisor"+exeExt),
		SupervisorCfg: filepath.Join(data, "config", "supervisor.json"),
		Template:      filepath.Join(root, "config", "supervisor.template.json"),
		DepsManifest:  filepath.Join(root, "config", "deps.json"),
		Secrets:       filepath.Join(data, "config", "secrets.env"),
		SetupEnv:      filepath.Join(data, "setup.env"),
		Desktop:       desktop,
	}
	p.PidFile = filepath.Join(p.Run, "services.pid")
	p.ServicesLog = filepath.Join(p.Logs, "services.log")
	p.LauncherLog = filepath.Join(p.Logs, "launcher.log")
	return p
}

// ensure cria as pastas do utilizador (acesso só do próprio nas que guardam segredos/dados).
func (p Paths) ensure() error {
	for _, d := range []string{p.Data, p.Logs, p.Run, p.Config, p.Deps} {
		if err := os.MkdirAll(d, 0o700); err != nil {
			return err
		}
	}
	return nil
}
