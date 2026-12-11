package hostbridge

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"strings"
)

func githubToken(ctx context.Context, root, owner, repo, tokenHint string) (string, error) {
	for _, candidate := range []string{tokenHint, os.Getenv("GH_TOKEN"), os.Getenv("GITHUB_TOKEN")} {
		if token := strings.TrimSpace(candidate); token != "" {
			return token, nil
		}
	}
	cmd := exec.CommandContext(ctx, "git", "-C", root, "credential", "fill")
	cmd.Env = append(os.Environ(), "GIT_TERMINAL_PROMPT=0")
	cmd.Stdin = strings.NewReader("protocol=https\nhost=github.com\npath=" + owner + "/" + repo + ".git\n\n")
	output, err := cmd.Output()
	if err == nil {
		for _, line := range strings.Split(string(output), "\n") {
			if key, value, found := strings.Cut(line, "="); found && key == "password" && strings.TrimSpace(value) != "" {
				return strings.TrimSpace(value), nil
			}
		}
	}
	return "", errors.New("GitHub authentication is unavailable on the host; configure GH_TOKEN, GITHUB_TOKEN, or a Git credential for github.com")
}

func decodeGitHubReleaseURL(reader io.Reader) (string, error) {
	var body struct {
		HTMLURL string `json:"html_url"`
	}
	if err := json.NewDecoder(io.LimitReader(reader, 1<<20)).Decode(&body); err != nil {
		return "", errors.New("decode GitHub release response")
	}
	if strings.TrimSpace(body.HTMLURL) == "" {
		return "", errors.New("GitHub release response did not include a URL")
	}
	return body.HTMLURL, nil
}

func findExistingGitHubRelease(ctx context.Context, client *http.Client, owner, repo, tag, token string) (string, bool) {
	endpoint := "https://api.github.com/repos/" + url.PathEscape(owner) + "/" + url.PathEscape(repo) + "/releases/tags/" + url.PathEscape(tag)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return "", false
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("X-GitHub-Api-Version", "2022-11-28")
	resp, err := client.Do(req)
	if err != nil {
		return "", false
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return "", false
	}
	releaseURL, err := decodeGitHubReleaseURL(resp.Body)
	return releaseURL, err == nil
}
