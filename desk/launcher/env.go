package main

import (
	"bufio"
	"fmt"
	"os"
	"sort"
	"strconv"
	"strings"

	"github.com/manoxum/wharnex/desk/launcher/runtimeenv"
)

// parseEnvFile lê KEY=VALUE (ignora comentários/linhas vazias, remove aspas simples/duplas).
func parseEnvFile(path string) map[string]string {
	out := map[string]string{}
	f, err := os.Open(path)
	if err != nil {
		return out
	}
	defer f.Close()
	sc := bufio.NewScanner(f)
	sc.Buffer(make([]byte, 64*1024), 1024*1024)
	for sc.Scan() {
		line := strings.TrimSpace(sc.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		k, v, ok := strings.Cut(line, "=")
		if !ok {
			continue
		}
		v = strings.TrimSpace(v)
		if len(v) >= 2 && (v[0] == '"' && v[len(v)-1] == '"' || v[0] == '\'' && v[len(v)-1] == '\'') {
			v = v[1 : len(v)-1]
		}
		out[strings.TrimSpace(k)] = v
	}
	return out
}

// Portas por omissão (todas em 127.0.0.1). O gateway NÃO usa a 6969, que é a do Compose: assim o desk e o stack Compose funcionam em simultâneo.
var defaultPorts = map[string]string{
	"WHARNEX_PORT_GATEWAY":       "6971", // frontend + /api (fora da 6969 do Compose, para as duas stacks coexistirem)
	"WHARNEX_PORT_REMOTE":        "6970", // webapp + /api (ingress remoto, origem do túnel)
	"WHARNEX_PORT_BACKEND":       "6980",
	"WHARNEX_PORT_POSTGRES":      "6981",
	"WHARNEX_PORT_MINIO":         "6982",
	"WHARNEX_PORT_MINIO_CONSOLE": "6983",
	"WHARNEX_PORT_TUNNEL":        "6984",
	"WHARNEX_PORT_PPROF":         "6985",
}

// serviceDefaults são os valores quando nem o segredo nem o assistente os definem.
func serviceDefaults(p Paths) map[string]string {
	m := map[string]string{
		"WHARNEX_DESK_ROOT":      p.Root,
		"WHARNEX_DESK_DATA":      p.Data,
		"WHARNESS_ROOT":          p.Root, // lê VERSION na raiz
		"HARNESS_PLANNER":        "manual",
		"HARNESS_SANDBOX":        "docker", // omissão segura; o assistente pode escolher "local" com consentimento
		"OPENAI_MODEL":           "gpt-5.6-sol",
		"OPENAI_BASE_URL":        "https://api.openai.com/v1",
		"WHARNEX_DOCKER_HOST":    "",
		"WHARNEX_DOCKER_CONTEXT": "",
		"WHARNEX_DOCKER_ENABLED": "true",
		"WHARNEX_TERMINAL_SHELL": "",
		"WHARNEX_TOOLS_DIR":      "",
	}
	for k, v := range defaultPorts {
		m[k] = v
	}
	return m
}

// mergedEnv: defaults < secrets.env < setup.env (o assistente tem sempre a última palavra; só os campos opcionais do runtime podem apagar overrides anteriores).
func mergedEnv(p Paths) map[string]string {
	merged := serviceDefaults(p)
	for k, v := range parseEnvFile(p.Secrets) {
		merged[k] = v
	}
	for k, v := range parseEnvFile(p.SetupEnv) {
		if v != "" || runtimeenv.Owns(k) {
			merged[k] = v
		}
	}
	if merged["HARNESS_DATABASE_URL"] == "" {
		merged["HARNESS_DATABASE_URL"] = runtimeenv.DatabaseURL(p.Data, merged)
	}
	merged["WHARNEX_DATABASE_ENGINE"] = runtimeenv.DatabaseEngine(p.Data, merged)
	// URL pública da aplicação: segue a porta do gateway quando não foi definida explicitamente.
	if merged["WHARNEX_URL"] == "" {
		merged["WHARNEX_URL"] = "http://127.0.0.1:" + merged["WHARNEX_PORT_GATEWAY"]
	}
	return merged
}

// hermeticEnv devolve o ambiente do processo sem variáveis de configuração do Wharnex herdadas (WHARNESS_*,
// HARNESS_*, WHARNEX_*, exceto WHARNEX_DESK_*): a configuração dos serviços vem só de secrets.env e setup.env,
// e não de um Wharnex/launcher de desenvolvimento que tenha lançado este processo.
func hermeticEnv(in []string) []string {
	out := make([]string, 0, len(in))
	for _, kv := range in {
		k, _, _ := strings.Cut(kv, "=")
		inherited := strings.HasPrefix(k, "WHARNESS_") || strings.HasPrefix(k, "HARNESS_") || strings.HasPrefix(k, "WHARNEX_")
		if inherited && !strings.HasPrefix(k, "WHARNEX_DESK_") {
			continue
		}
		out = append(out, kv)
	}
	return out
}

// servicesEnv devolve o ambiente dos serviços (processo atual filtrado + mergedEnv).
func servicesEnv(p Paths) []string {
	env := hermeticEnv(os.Environ())
	merged := mergedEnv(p)
	keys := make([]string, 0, len(merged))
	for k := range merged {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	for _, k := range keys {
		env = append(env, k+"="+merged[k])
	}
	return runtimeenv.Enhance(env, merged)
}

// gatewayPort devolve a porta do gateway (do ambiente mesclado; WHARNEX_DESK_URL só afeta o URL aberto).
func gatewayPort(p Paths) int {
	n, err := strconv.Atoi(mergedEnv(p)["WHARNEX_PORT_GATEWAY"])
	if err != nil || n < 1 || n > 65535 {
		return 6971
	}
	return n
}

func gatewayAddr(p Paths) string { return fmt.Sprintf("127.0.0.1:%d", gatewayPort(p)) }
