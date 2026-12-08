package main

import (
	"crypto/rand"
	"fmt"
	"math/big"
	"os"
	"sort"
	"strings"
)

const secretAlphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"

// randomString devolve n caracteres alfanuméricos de crypto/rand (seguros em URLs e em ficheiros .env).
func randomString(n int) (string, error) {
	max := big.NewInt(int64(len(secretAlphabet)))
	b := make([]byte, n)
	for i := range b {
		v, err := rand.Int(rand.Reader, max)
		if err != nil {
			return "", err
		}
		b[i] = secretAlphabet[v.Int64()]
	}
	return string(b), nil
}

// secretSpec: nome → comprimento. Gerados no primeiro arranque; nunca regenerados.
var secretSpec = map[string]int{
	"WHARNESS_DATABASE_PASSWORD":   32,
	"WHARNESS_MINIO_ROOT_USER":     16,
	"WHARNESS_MINIO_ROOT_PASSWORD": 32,
	"WHARNESS_TUNNEL_API_TOKEN":    48,
}

// ensureSecrets cria secrets.env (0600) com os segredos em falta; os existentes ficam intactos
// (alterar a palavra-passe da base já inicializada deixaria o Postgres e o backend dessincronizados).
// Devolve true se criou/alterou o ficheiro.
func ensureSecrets(path string) (bool, error) {
	cur := parseEnvFile(path)
	names := make([]string, 0, len(secretSpec))
	for k := range secretSpec {
		names = append(names, k)
	}
	sort.Strings(names)
	var add []string
	for _, k := range names {
		if cur[k] != "" {
			continue
		}
		v, err := randomString(secretSpec[k])
		if err != nil {
			return false, err
		}
		add = append(add, k+"="+v)
	}
	if len(add) == 0 {
		return false, nil
	}
	existing, _ := os.ReadFile(path)
	var sb strings.Builder
	if len(existing) == 0 {
		sb.WriteString("# Segredos gerados no primeiro arranque do Wharnex Desk. Não partilhar.\n")
	} else {
		sb.Write(existing)
		if !strings.HasSuffix(string(existing), "\n") {
			sb.WriteString("\n")
		}
	}
	sb.WriteString(strings.Join(add, "\n") + "\n")
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, []byte(sb.String()), 0o600); err != nil {
		return false, fmt.Errorf("gravar segredos: %w", err)
	}
	if err := os.Rename(tmp, path); err != nil {
		return false, err
	}
	os.Chmod(path, 0o600)
	return true, nil
}
