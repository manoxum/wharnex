// Package identity exposes GitHub account metadata, never credential material.
package identity

import (
	"context"
	"encoding/json"
	"errors"
	"os"
	"os/exec"
	"strings"
)

type Account struct {
	Host   string `json:"host"`
	Login  string `json:"login"`
	Active bool   `json:"active"`
	State  string `json:"state"`
}
type Catalog struct {
	Available bool      `json:"available"`
	Accounts  []Account `json:"accounts"`
}

func Accounts(ctx context.Context) (Catalog, error) {
	result := Catalog{Accounts: []Account{}}
	if _, err := exec.LookPath("gh"); err != nil {
		return result, nil
	}
	result.Available = true
	// The projection prevents gh's additional auth fields crossing this boundary.
	cmd := exec.CommandContext(ctx, "gh", "auth", "status", "--json", "hosts", "--jq", `[.hosts[][] | {host, login, active, state}]`)
	output, err := cmd.Output()
	if err != nil {
		return result, errors.New("could not read GitHub account status")
	}
	if err := json.Unmarshal(output, &result.Accounts); err != nil {
		return result, errors.New("could not read GitHub accounts")
	}
	if result.Accounts == nil {
		result.Accounts = []Account{}
	}
	return result, nil
}

// Environment resolves only an explicitly selected, known local account. The
// token lives only in the child environment, not argv, responses or disk.
func Environment(ctx context.Context, selected Account) ([]string, error) {
	catalog, err := Accounts(ctx)
	if err != nil {
		return nil, err
	}
	known := false
	for _, account := range catalog.Accounts {
		if account.Host == selected.Host && account.Login == selected.Login && account.State == "success" {
			known = true
			break
		}
	}
	if !known {
		return nil, errors.New("the selected GitHub account is not authenticated")
	}
	token, err := exec.CommandContext(ctx, "gh", "auth", "token", "--hostname", selected.Host, "--user", selected.Login).Output()
	if err != nil || len(strings.TrimSpace(string(token))) == 0 {
		return nil, errors.New("the selected GitHub account needs authentication on this computer")
	}
	env := []string{}
	for _, entry := range os.Environ() {
		key, _, _ := strings.Cut(entry, "=")
		if key != "GH_TOKEN" && key != "GITHUB_TOKEN" && key != "GH_ENTERPRISE_TOKEN" && key != "GITHUB_ENTERPRISE_TOKEN" && key != "GH_HOST" {
			env = append(env, entry)
		}
	}
	key := "GH_TOKEN"
	if selected.Host != "github.com" {
		key = "GH_ENTERPRISE_TOKEN"
	}
	return append(env, key+"="+strings.TrimSpace(string(token)), "GH_HOST="+selected.Host, "GH_PROMPT_DISABLED=1"), nil
}
