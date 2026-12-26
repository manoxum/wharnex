package hostrepo

import (
	"context"
	"crypto/sha256"
	"errors"
	"fmt"
	"net/url"
	"strconv"
	"strings"
)

// Branch is one ref a human can act on from the Git surface: a local branch or
// a remote-tracking branch, with everything needed to decide what to do with
// it without a second round trip.
type Branch struct {
	// Name is the short name: "main" for a local branch, "origin/main" for a
	// remote-tracking one.
	Name string `json:"name"`
	// Remote is empty for a local branch, otherwise the remote it belongs to.
	Remote string `json:"remote,omitempty"`
	// Current marks the checked-out branch.
	Current bool `json:"current"`
	// CommitSHA and Subject describe the ref's tip.
	CommitSHA string `json:"commit_sha"`
	Subject   string `json:"subject,omitempty"`
	// Upstream is the configured upstream of a local branch, if any.
	Upstream string `json:"upstream,omitempty"`
	// Ahead/Behind count commits relative to Upstream. Both are zero when
	// there is no upstream, which is not the same as being in sync — HasUpstream
	// distinguishes those.
	Ahead       int  `json:"ahead"`
	Behind      int  `json:"behind"`
	HasUpstream bool `json:"has_upstream"`
	Gone        bool `json:"gone"`
	// Counterpart names the matching local/remote-tracking ref when one exists.
	// Ahead/Behind are then expressed from the local branch point of view on
	// both rows, so the UI can render the same outgoing/incoming indicators.
	Counterpart    string `json:"counterpart,omitempty"`
	HasCounterpart bool   `json:"has_counterpart"`
	// UnmergedCommits is populated by MergeCandidates and counts commits that
	// are reachable from this branch but not from the selected merge target.
	UnmergedCommits int `json:"unmerged_commits,omitempty"`
}

// Remote is a configured remote with its URL redacted for display.
type Remote struct {
	Name string `json:"name"`
	URL  string `json:"url"`
}

// Branches lists local and remote-tracking branches in one pass.
//
// It reads `git for-each-ref` rather than `git branch`, because the porcelain
// command's output is presentation-formatted and locale-sensitive while
// for-each-ref's is a stable plumbing format that carries the tip, the
// upstream and the ahead/behind counts together.
func Branches(ctx context.Context, root string) ([]Branch, error) {
	const format = "%(refname)%09%(objectname)%09%(HEAD)%09%(upstream:short)%09%(upstream:track)%09%(contents:subject)"
	output, err := run(ctx, root, "for-each-ref", "--format="+format, "refs/heads", "refs/remotes")
	if err != nil {
		return nil, fmt.Errorf("list branches: %s", output)
	}
	branches := make([]Branch, 0)
	for _, line := range strings.Split(output, "\n") {
		if strings.TrimSpace(line) == "" {
			continue
		}
		fields := strings.SplitN(line, "\t", 6)
		if len(fields) < 5 {
			continue
		}
		branch := parseBranchRef(fields[0])
		if branch.Name == "" {
			continue
		}
		branch.CommitSHA = fields[1]
		branch.Current = strings.TrimSpace(fields[2]) == "*"
		branch.Upstream = strings.TrimSpace(fields[3])
		branch.HasUpstream = branch.Upstream != ""
		branch.Ahead, branch.Behind, branch.Gone = parseUpstreamTrack(fields[4])
		if len(fields) == 6 {
			branch.Subject = strings.TrimSpace(fields[5])
		}
		branches = append(branches, branch)
	}
	annotateBranchCounterparts(ctx, root, branches)
	return branches, nil
}

// RefsSignature fingerprints everything Branches and Tags report: both are
// derived from the refs, the checked-out one and the configured upstreams. It
// is one Git process that walks no history, so it is cheap enough to poll.
func RefsSignature(ctx context.Context, root string) ([32]byte, error) {
	output, err := runRaw(ctx, root, "for-each-ref", "--format=%(refname)%09%(objectname)%09%(HEAD)%09%(upstream)",
		"refs/heads", "refs/remotes", "refs/tags")
	if err != nil {
		return [32]byte{}, fmt.Errorf("list refs: %s", output)
	}
	return sha256.Sum256([]byte(output)), nil
}

func annotateBranchCounterparts(ctx context.Context, root string, branches []Branch) {
	divergence := func(local, remote *Branch) (ahead, behind int, err error) {
		switch {
		case local.CommitSHA == remote.CommitSHA:
			return 0, 0, nil
		case local.Upstream == remote.Name && !local.Gone:
			return local.Ahead, local.Behind, nil // for-each-ref already counted it
		}
		return branchDivergence(ctx, root, local.Name, remote.Name)
	}
	locals := make(map[string]int)
	remotes := make(map[string]int)
	remoteUpstreams := make(map[string]string)
	for i := range branches {
		branch := branches[i]
		if branch.Remote == "" {
			locals[branch.Name] = i
			if branch.HasUpstream && !branch.Gone {
				if _, exists := remoteUpstreams[branch.Upstream]; !exists {
					remoteUpstreams[branch.Upstream] = branch.Name
				}
			}
		} else {
			remotes[branch.Name] = i
		}
	}

	// Every remote row reports whether a local branch tracks it or, as a
	// fallback, whether a same-named local branch exists. This remains true
	// even when several remotes expose the same branch name.
	for i := range branches {
		remote := &branches[i]
		if remote.Remote == "" {
			continue
		}
		localName := remoteUpstreams[remote.Name]
		if localName == "" {
			_, candidate, found := strings.Cut(remote.Name, "/")
			if found {
				if _, ok := locals[candidate]; ok {
					localName = candidate
				}
			}
		}
		if localName == "" {
			continue
		}
		remote.Counterpart, remote.HasCounterpart = localName, true
		if ahead, behind, err := divergence(&branches[locals[localName]], remote); err == nil {
			remote.Ahead, remote.Behind = ahead, behind
		}
	}

	for name, localIndex := range locals {
		local := &branches[localIndex]
		remoteName := ""
		if local.HasUpstream && !local.Gone {
			if _, ok := remotes[local.Upstream]; ok {
				remoteName = local.Upstream
			}
		}
		if remoteName == "" {
			// Branches is already ordered by for-each-ref, so the fallback is
			// deterministic even when more than one remote has the same name.
			for i := range branches {
				candidate := branches[i]
				if candidate.Remote == "" {
					continue
				}
				_, remoteBranch, found := strings.Cut(candidate.Name, "/")
				if found && remoteBranch == name {
					remoteName = candidate.Name
					break
				}
			}
		}
		if remoteName == "" {
			continue
		}
		local.Counterpart, local.HasCounterpart = remoteName, true
		if ahead, behind, err := divergence(local, &branches[remotes[remoteName]]); err == nil {
			local.Ahead, local.Behind = ahead, behind
		}
	}
}

func branchDivergence(ctx context.Context, root, local, remote string) (ahead, behind int, err error) {
	output, runErr := run(ctx, root, "rev-list", "--left-right", "--count", local+"..."+remote)
	if runErr != nil {
		return 0, 0, fmt.Errorf("compare %s with %s: %s", local, remote, output)
	}
	fields := strings.Fields(output)
	if len(fields) != 2 {
		return 0, 0, fmt.Errorf("unexpected branch comparison output: %s", output)
	}
	ahead, err = strconv.Atoi(fields[0])
	if err != nil {
		return 0, 0, err
	}
	behind, err = strconv.Atoi(fields[1])
	return ahead, behind, err
}

// parseBranchRef turns a full refname into a short name plus its remote.
// `refs/remotes/<remote>/HEAD` is dropped: it is a symbolic pointer at the
// remote's default branch, not a branch a human merges or pushes.
func parseBranchRef(refName string) Branch {
	switch {
	case strings.HasPrefix(refName, "refs/heads/"):
		return Branch{Name: strings.TrimPrefix(refName, "refs/heads/")}
	case strings.HasPrefix(refName, "refs/remotes/"):
		short := strings.TrimPrefix(refName, "refs/remotes/")
		remote, rest, found := strings.Cut(short, "/")
		if !found || rest == "HEAD" {
			return Branch{}
		}
		return Branch{Name: short, Remote: remote}
	}
	return Branch{}
}

// parseUpstreamTrack reads for-each-ref's `%(upstream:track)` field, whose
// forms are "", "[gone]", "[ahead N]", "[behind N]" and "[ahead N, behind M]".
func parseUpstreamTrack(value string) (ahead, behind int, gone bool) {
	value = strings.Trim(strings.TrimSpace(value), "[]")
	if value == "" {
		return 0, 0, false
	}
	if value == "gone" {
		return 0, 0, true
	}
	for _, part := range strings.Split(value, ",") {
		part = strings.TrimSpace(part)
		label, count, found := strings.Cut(part, " ")
		if !found {
			continue
		}
		parsed, convErr := strconv.Atoi(strings.TrimSpace(count))
		if convErr != nil {
			continue
		}
		switch label {
		case "ahead":
			ahead = parsed
		case "behind":
			behind = parsed
		}
	}
	return ahead, behind, false
}

// MergeCandidates returns only branches that contain commits the selected
// target does not yet have. Both local and remote-tracking refs are eligible,
// which keeps the UI honest for local merges and isolated remote-target merges.
func MergeCandidates(ctx context.Context, root, targetRef string) ([]Branch, error) {
	targetRef = strings.TrimSpace(targetRef)
	if targetRef == "" || strings.HasPrefix(targetRef, "-") {
		return nil, errors.New("a merge target branch is required")
	}
	if output, err := run(ctx, root, "rev-parse", "--verify", "-q", targetRef+"^{commit}"); err != nil {
		return nil, fmt.Errorf("unknown merge target %s: %s", targetRef, output)
	}
	branches, err := Branches(ctx, root)
	if err != nil {
		return nil, err
	}
	candidates := make([]Branch, 0, len(branches))
	for _, branch := range branches {
		if branch.Name == targetRef {
			continue
		}
		output, countErr := run(ctx, root, "rev-list", "--count", targetRef+".."+branch.Name)
		if countErr != nil {
			continue
		}
		count, convErr := strconv.Atoi(strings.TrimSpace(output))
		if convErr != nil || count <= 0 {
			continue
		}
		branch.UnmergedCommits = count
		candidates = append(candidates, branch)
	}
	return candidates, nil
}

// Remotes lists configured remotes with credentials stripped from their URLs.
//
// Redaction is not cosmetic. A remote URL routinely embeds a personal access
// token as userinfo (`https://user:token@host/repo.git`), and this value is
// returned over the API, rendered in the UI and included in error text — all
// places a credential must never reach.
func Remotes(ctx context.Context, root string) ([]Remote, error) {
	output, err := run(ctx, root, "remote")
	if err != nil {
		return nil, fmt.Errorf("list remotes: %s", output)
	}
	remotes := make([]Remote, 0)
	for _, name := range strings.Fields(output) {
		raw, urlErr := run(ctx, root, "remote", "get-url", name)
		if urlErr != nil {
			remotes = append(remotes, Remote{Name: name})
			continue
		}
		remotes = append(remotes, Remote{Name: name, URL: RedactRemoteURL(raw)})
	}
	return remotes, nil
}

// RedactRemoteURL removes any embedded credentials from a remote URL while
// keeping it recognisable. A non-URL (scp-style `git@host:org/repo`, or a
// filesystem path) has no userinfo component and is returned unchanged.
func RedactRemoteURL(raw string) string {
	raw = strings.TrimSpace(raw)
	parsed, err := url.Parse(raw)
	if err != nil || parsed.User == nil {
		return raw
	}
	if _, hasPassword := parsed.User.Password(); !hasPassword && parsed.User.Username() == "" {
		return raw
	}
	// The marker is spliced in textually rather than through url.User, which
	// percent-encodes it into an unreadable `%2A%2A%2A`. Dropping the userinfo
	// first guarantees no fragment of the real credential survives.
	parsed.User = nil
	return strings.Replace(parsed.String(), "://", "://***@", 1)
}

// CurrentBranch reports the checked-out branch, empty when HEAD is detached.
func CurrentBranch(ctx context.Context, root string) string {
	branch, err := run(ctx, root, "symbolic-ref", "--quiet", "--short", "HEAD")
	if err != nil {
		return ""
	}
	return branch
}

// SwitchBranch changes the checked-out local branch. The caller is expected to
// enforce a clean worktree first; this helper only validates the branch token
// and asks Git to perform the switch.
func SwitchBranch(ctx context.Context, root, branch string) error {
	branch = strings.TrimSpace(branch)
	if branch == "" || strings.HasPrefix(branch, "-") {
		return fmt.Errorf("a local branch is required")
	}
	if output, err := run(ctx, root, "switch", "--", branch); err != nil {
		return fmt.Errorf("switch branch %s: %s", branch, RedactRemoteURL(output))
	}
	return nil
}

// SwitchRemoteBranch creates a local tracking branch from a remote-tracking
// ref and checks it out. The returned name is the new local branch.
func SwitchRemoteBranch(ctx context.Context, root, remoteRef string) (string, error) {
	remoteRef = strings.TrimSpace(remoteRef)
	remote, branch, found := strings.Cut(remoteRef, "/")
	if !found || remote == "" || branch == "" || strings.HasPrefix(remoteRef, "-") {
		return "", fmt.Errorf("a remote branch is required")
	}
	if output, err := run(ctx, root, "switch", "--track", "--no-guess", remoteRef); err != nil {
		return "", fmt.Errorf("switch remote branch %s: %s", remoteRef, RedactRemoteURL(output))
	}
	return branch, nil
}

// CreateBranch adds a local branch at a validated start point without changing
// the checked-out branch. Keeping creation separate from switching means a
// human can prepare a branch even while the worktree contains local edits.
func CreateBranch(ctx context.Context, root, branch, startPoint string) error {
	branch = strings.TrimSpace(branch)
	startPoint = strings.TrimSpace(startPoint)
	if startPoint == "" {
		startPoint = "HEAD"
	}
	if err := validateLocalBranchName(ctx, root, branch); err != nil {
		return err
	}
	if strings.HasPrefix(startPoint, "-") {
		return errors.New("branch start point must not look like an option")
	}
	if output, err := run(ctx, root, "rev-parse", "--verify", "--quiet", startPoint+"^{commit}"); err != nil {
		return fmt.Errorf("unknown branch start point %s: %s", startPoint, RedactRemoteURL(output))
	}
	if output, err := run(ctx, root, "branch", branch, startPoint); err != nil {
		return fmt.Errorf("create branch %s: %s", branch, RedactRemoteURL(output))
	}
	return nil
}

// DeleteBranch removes one local branch using Git's safe deletion semantics.
// Unmerged branches are refused rather than force-deleted, and the checked-out
// branch can never be removed from this UI path.
func DeleteBranch(ctx context.Context, root, branch string) error {
	branch = strings.TrimSpace(branch)
	if err := validateLocalBranchName(ctx, root, branch); err != nil {
		return err
	}
	if CurrentBranch(ctx, root) == branch {
		return errors.New("the checked-out branch cannot be removed")
	}
	if output, err := run(ctx, root, "branch", "-d", "--", branch); err != nil {
		return fmt.Errorf("delete branch %s: %s", branch, RedactRemoteURL(output))
	}
	return nil
}

func validateLocalBranchName(ctx context.Context, root, branch string) error {
	if branch == "" || strings.HasPrefix(branch, "-") {
		return errors.New("a valid local branch name is required")
	}
	if output, err := run(ctx, root, "check-ref-format", "--branch", branch); err != nil {
		return fmt.Errorf("invalid branch name %s: %s", branch, strings.TrimSpace(output))
	}
	return nil
}
