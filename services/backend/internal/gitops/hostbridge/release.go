package hostbridge

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os/exec"
	"path/filepath"
	"strings"
	"time"
)

// CreateGitHubRelease creates or reuses the release for a tag on github.com.
// Authentication is resolved only in the process executing this function: the
// token never crosses the bridge response or enters application logs.
func CreateGitHubRelease(ctx context.Context, request HostGitRequest) (string, error) {
	request.Root = strings.TrimSpace(request.Root)
	request.Remote = strings.TrimSpace(request.Remote)
	request.Tag = strings.TrimSpace(request.Tag)
	request.Title = strings.TrimSpace(request.Title)
	if request.Root == "" || !filepath.IsAbs(request.Root) {
		return "", errors.New("host Git root must be absolute")
	}
	if request.Remote == "" || strings.HasPrefix(request.Remote, "-") {
		return "", errors.New("a valid remote is required")
	}
	if err := validateHostGitTag(request.Tag); err != nil {
		return "", err
	}
	if request.Title == "" {
		request.Title = request.Tag
	}
	remoteURLBytes, err := exec.CommandContext(ctx, "git", "-C", request.Root, "remote", "get-url", request.Remote).Output()
	if err != nil {
		return "", fmt.Errorf("resolve GitHub remote %s: remote URL is unavailable", request.Remote)
	}
	owner, repo, tokenHint, err := githubRepository(strings.TrimSpace(string(remoteURLBytes)))
	if err != nil {
		return "", err
	}
	token, err := githubToken(ctx, request.Root, owner, repo, tokenHint)
	if err != nil {
		return "", err
	}
	payload, err := json.Marshal(map[string]any{
		"tag_name":   request.Tag,
		"name":       request.Title,
		"body":       request.Body,
		"draft":      false,
		"prerelease": false,
	})
	if err != nil {
		return "", errors.New("encode GitHub release payload")
	}
	endpoint := "https://api.github.com/repos/" + url.PathEscape(owner) + "/" + url.PathEscape(repo) + "/releases"
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, strings.NewReader(string(payload)))
	if err != nil {
		return "", errors.New("prepare GitHub release request")
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("X-GitHub-Api-Version", "2022-11-28")
	req.Header.Set("Content-Type", "application/json")
	client := &http.Client{Timeout: 45 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return "", fmt.Errorf("create GitHub release: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusCreated {
		return decodeGitHubReleaseURL(resp.Body)
	}
	if resp.StatusCode == http.StatusUnprocessableEntity {
		if releaseURL, ok := findExistingGitHubRelease(ctx, client, owner, repo, request.Tag, token); ok {
			return releaseURL, nil
		}
	}
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 32<<10))
	return "", fmt.Errorf("GitHub release request failed with status %d", resp.StatusCode)
}

func githubRepository(raw string) (owner, repo, tokenHint string, err error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", "", "", errors.New("GitHub remote URL is empty")
	}
	if strings.HasPrefix(raw, "git@github.com:") {
		owner, repo, err = splitGitHubPath(strings.TrimPrefix(raw, "git@github.com:"))
		return owner, repo, "", err
	}
	parsed, parseErr := url.Parse(raw)
	if parseErr != nil || parsed.Hostname() != "github.com" {
		return "", "", "", errors.New("release publishing currently supports github.com remotes only")
	}
	owner, repo, err = splitGitHubPath(strings.TrimPrefix(parsed.Path, "/"))
	if parsed.User != nil {
		if password, ok := parsed.User.Password(); ok {
			tokenHint = password
		}
	}
	return owner, repo, tokenHint, err
}

func splitGitHubPath(path string) (string, string, error) {
	path = strings.TrimSuffix(strings.TrimSpace(path), ".git")
	parts := strings.Split(path, "/")
	if len(parts) != 2 || strings.TrimSpace(parts[0]) == "" || strings.TrimSpace(parts[1]) == "" {
		return "", "", errors.New("GitHub remote must identify owner/repository")
	}
	return parts[0], parts[1], nil
}
