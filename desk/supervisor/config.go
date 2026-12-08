package main

import (
	"encoding/json"
	"fmt"
	"os"
	"runtime"
	"strings"
)

// Proc descreve um processo nativo gerido pelo supervisor.
type Proc struct {
	Name       string            `json:"name"`
	Cmd        string            `json:"cmd"`
	Args       []string          `json:"args"`
	Dir        string            `json:"dir"`
	Env        map[string]string `json:"env"`
	WaitTCP    string            `json:"waitTcp"`     // host:port que tem de aceitar ligações antes de seguir
	WaitHTTP   string            `json:"waitHttp"`    // URL que tem de responder 2xx antes de seguir
	WaitTimout int               `json:"waitSeconds"` // limite de espera (omissão 90s)
	OneShot    bool              `json:"oneShot"`     // corre até ao fim (ex.: initdb/createdb)
	IgnoreExit bool              `json:"ignoreExit"`  // oneShot: código de saída != 0 não é fatal
	Optional   bool              `json:"optional"`    // falhar não derruba a stack (ex.: tunnel)
	Restart    string            `json:"restart"`     // "" | "on-failure"
	Stop       *StopCmd          `json:"stop"`        // paragem graciosa específica (ex.: pg_ctl stop)
}

// StopCmd é um comando executado antes de terminar o processo.
type StopCmd struct {
	Cmd  string   `json:"cmd"`
	Args []string `json:"args"`
}

type Route struct {
	Prefix  string            `json:"prefix"`
	Target  string            `json:"target"`
	Headers map[string]string `json:"headers"` // definidos no pedido enviado ao destino ("" remove o cabeçalho)
}

// Gateway é um listener HTTP (substitui um bloco `server` do nginx).
type Gateway struct {
	Name   string  `json:"name"`
	Listen string  `json:"listen"`
	Static string  `json:"static"`
	Routes []Route `json:"routes"`
	// ForwardProto: valor fixo de X-Forwarded-Proto; "passthrough" mantém o do pedido (ingress remoto atrás de túnel).
	ForwardProto string `json:"forwardProto"`
}

type Config struct {
	Root     string    `json:"root"`
	Data     string    `json:"data"`
	Procs    []Proc    `json:"procs"`
	Gateways []Gateway `json:"gateways"`
}

func exeSuffix() string {
	if runtime.GOOS == "windows" {
		return ".exe"
	}
	return ""
}

// expander devolve a função de expansão: ${ROOT}, ${DATA}, ${EXE}, depois o ambiente do processo.
func expander(root, data string) func(string) string {
	return func(s string) string {
		return os.Expand(s, func(k string) string {
			switch k {
			case "ROOT":
				return root
			case "DATA":
				return data
			case "EXE":
				return exeSuffix()
			}
			return os.Getenv(k)
		})
	}
}

func loadConfig(path string) (*Config, error) {
	raw, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	var cfg Config
	if err := json.Unmarshal(raw, &cfg); err != nil {
		return nil, fmt.Errorf("%s: %w", path, err)
	}
	if cfg.Root == "" {
		cfg.Root, _ = os.Getwd()
	}
	if cfg.Data == "" {
		cfg.Data = cfg.Root
	}
	seen := map[string]bool{}
	for _, p := range cfg.Procs {
		if p.Name == "" || p.Cmd == "" {
			return nil, fmt.Errorf("processo sem name/cmd")
		}
		if seen[p.Name] {
			return nil, fmt.Errorf("processo duplicado: %s", p.Name)
		}
		if strings.ContainsAny(p.Name, " []") {
			return nil, fmt.Errorf("nome inválido: %q", p.Name)
		}
		seen[p.Name] = true
	}
	return &cfg, nil
}
