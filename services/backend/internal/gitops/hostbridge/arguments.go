package hostbridge

import (
	"errors"
	"fmt"
	"path/filepath"
	"strings"
)

func hostGitArgs(request HostGitRequest) ([]string, error) {
	request.Root = strings.TrimSpace(request.Root)
	request.Remote = strings.TrimSpace(request.Remote)
	request.Branch = strings.TrimSpace(request.Branch)
	request.CommitSHA = strings.TrimSpace(request.CommitSHA)
	request.Tag = strings.TrimSpace(request.Tag)
	if request.Root == "" || !filepath.IsAbs(request.Root) {
		return nil, errors.New("host Git root must be absolute")
	}
	if request.Remote == "" || strings.HasPrefix(request.Remote, "-") {
		return nil, errors.New("a valid remote is required")
	}
	switch request.Operation {
	case "fetch":
		return []string{"fetch", "--quiet", "--no-tags", "--", request.Remote}, nil
	case "push":
		if err := validateHostGitBranch(request.Branch); err != nil {
			return nil, err
		}
		args := []string{"push"}
		if request.SetUpstream {
			args = append(args, "--set-upstream")
		}
		return append(args, "--", request.Remote, request.Branch+":refs/heads/"+request.Branch), nil
	case "push_commit":
		if err := validateHostGitBranch(request.Branch); err != nil {
			return nil, err
		}
		if len(request.CommitSHA) != 40 || !isHexSHA(request.CommitSHA) {
			return nil, errors.New("invalid commit sha")
		}
		return []string{"push", "--", request.Remote, request.CommitSHA + ":refs/heads/" + request.Branch}, nil
	case "push_tag":
		if err := validateHostGitTag(request.Tag); err != nil {
			return nil, err
		}
		return []string{"push", "--", request.Remote, "refs/tags/" + request.Tag + ":refs/tags/" + request.Tag}, nil
	case "delete_branch":
		if err := validateHostGitBranch(request.Branch); err != nil {
			return nil, err
		}
		return []string{"push", "--", request.Remote, ":refs/heads/" + request.Branch}, nil
	default:
		return nil, fmt.Errorf("unsupported host Git operation %q", request.Operation)
	}
}

func validateHostGitTag(tag string) error {
	if tag == "" || strings.HasPrefix(tag, "-") || strings.ContainsAny(tag, " \t\r\n") {
		return errors.New("a valid tag is required")
	}
	return nil
}

func validateHostGitBranch(branch string) error {
	if branch == "" || strings.HasPrefix(branch, "-") {
		return errors.New("a valid branch is required")
	}
	return nil
}

func isHexSHA(value string) bool {
	for _, r := range value {
		if !((r >= '0' && r <= '9') || (r >= 'a' && r <= 'f') || (r >= 'A' && r <= 'F')) {
			return false
		}
	}
	return true
}
