package main

// Preparação do primeiro arranque (idempotente): pastas, segredos, dependências, initdb e supervisor.json.
// Corre antes dos serviços (modo --services e --bootstrap), por isso o instalador não precisa de saber nada disto.

import (
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

func ensureDataDirs(p Paths) error {
	for _, d := range []string{"state", "bridge/tmp", "tunnel", "minio", "run/pg"} {
		if err := os.MkdirAll(filepath.Join(p.Data, filepath.FromSlash(d)), 0o700); err != nil {
			return err
		}
	}
	return nil
}

// initPostgres cria o cluster (utilizador wharness, palavra-passe dos segredos) se ainda não existe.
func initPostgres(p Paths, password string) error {
	pgdata := filepath.Join(p.Data, "postgres")
	if _, err := os.Stat(filepath.Join(pgdata, "PG_VERSION")); err == nil {
		return nil
	}
	initdb := filepath.Join(p.Deps, "postgres", "bin", "initdb"+exeExt)
	if _, err := os.Stat(initdb); err != nil {
		return fmt.Errorf("initdb não encontrado: %s", initdb)
	}
	if password == "" {
		return errors.New("segredo WHARNESS_DATABASE_PASSWORD em falta")
	}
	pw, err := os.CreateTemp(p.Run, "pgpw-*")
	if err != nil {
		return err
	}
	defer os.Remove(pw.Name())
	pw.WriteString(password)
	pw.Close()
	os.RemoveAll(pgdata) // restos de uma tentativa interrompida
	c := exec.Command(initdb, "-D", pgdata, "-U", "wharness", "--pwfile="+pw.Name(), "-A", "scram-sha-256", "-E", "UTF8")
	hidden(c)
	if out, err := c.CombinedOutput(); err != nil {
		os.RemoveAll(pgdata)
		return fmt.Errorf("initdb: %v\n%s", err, strings.TrimSpace(string(out)))
	}
	return nil
}

// renderSupervisorConfig grava Data/config/supervisor.json a partir do template: injeta root/data
// (com barras normais) e mantém os ${VAR} para o supervisor expandir com o ambiente.
func renderSupervisorConfig(p Paths) error {
	b, err := os.ReadFile(p.Template)
	if err != nil {
		return err
	}
	var doc map[string]any
	if err := json.Unmarshal(b, &doc); err != nil {
		return fmt.Errorf("%s: %w", p.Template, err)
	}
	doc["root"] = filepath.ToSlash(p.Root)
	doc["data"] = filepath.ToSlash(p.Data)
	out, err := json.MarshalIndent(doc, "", "  ")
	if err != nil {
		return err
	}
	tmp := p.SupervisorCfg + ".tmp"
	if err := os.WriteFile(tmp, out, 0o600); err != nil {
		return err
	}
	return os.Rename(tmp, p.SupervisorCfg)
}

// bootstrap prepara tudo o que os serviços precisam. progress recebe mensagens para o splash.
func bootstrap(p Paths, progress func(string)) error {
	if err := p.ensure(); err != nil {
		return err
	}
	if err := ensureDataDirs(p); err != nil {
		return err
	}
	created, err := ensureSecrets(p.Secrets)
	if err != nil {
		return err
	}
	if created {
		log.Print("segredos gerados")
	}
	if err := ensureDeps(p, progress); err != nil {
		return fmt.Errorf("dependências: %w", err)
	}
	progress("A preparar a base de dados…")
	if err := initPostgres(p, parseEnvFile(p.Secrets)["WHARNESS_DATABASE_PASSWORD"]); err != nil {
		return err
	}
	return renderSupervisorConfig(p)
}
