package identity

import (
	"context"
	"encoding/json"
	"errors"
	"net/url"
	"os/exec"
	"strconv"
)

type Repository struct {
	Name        string `json:"name"`
	Description string `json:"description"`
	URL         string `json:"url"`
	Private     bool   `json:"private"`
	Updated     string `json:"updated"`
}

func Repositories(ctx context.Context, account Account, page int) ([]Repository, error) {
	if page < 1 || page > 1000 {
		return nil, errors.New("invalid repository page")
	}
	env, err := Environment(ctx, account)
	if err != nil {
		return nil, err
	}
	cmd := exec.CommandContext(ctx, "gh", "api", "--hostname", account.Host,
		"/user/repos?sort=updated&per_page=30&page="+strconv.Itoa(page), "--jq",
		`[.[] | {name: .full_name, description: (.description // ""), url: .clone_url, private, updated: .updated_at}]`)
	cmd.Env = env
	output, err := cmd.Output()
	if err != nil {
		return nil, errors.New("could not load repositories; check this account's access and connection")
	}
	repositories := []Repository{}
	if json.Unmarshal(output, &repositories) != nil {
		return nil, errors.New("could not read repositories")
	}
	return repositories, nil
}

// ValidateClone confines selected-account credentials to its HTTPS provider.
func ValidateClone(source string, account Account) error {
	parsed, err := url.Parse(source)
	if err != nil || parsed.Scheme != "https" || parsed.Host != account.Host || parsed.User != nil || parsed.RawQuery != "" || parsed.Fragment != "" {
		return errors.New("choose an HTTPS repository on the selected account's host")
	}
	return nil
}
