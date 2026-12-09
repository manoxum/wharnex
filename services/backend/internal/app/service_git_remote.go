package app

import (
	"context"
	"fmt"
	"strings"

	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/hostrepo"
)

// GitPushResult reports a push, including the case where the remote had work
// that had to be integrated first.
type GitPushResult struct {
	Outcome string `json:"outcome"`
	Remote  string `json:"remote"`
	Branch  string `json:"branch"`
	Detail  string `json:"detail,omitempty"`
	// Integrated is true when the remote's work was merged locally before a
	// second, successful push attempt.
	Integrated bool `json:"integrated,omitempty"`
	// ConflictID is set when integrating the remote's work conflicted and a
	// planner resolution was requested.
	ConflictID string `json:"conflict_id,omitempty"`
}

// PushBranch sends a branch to a remote on the operator's explicit instruction.
//
// A rejected push is not a failure to report and stop at: it means the remote
// holds commits this branch does not, which is an ordinary merge. Wharnex
// fetches, merges, and pushes again. Superproject conflicts reuse Wharnex's
// bounded planner resolution; submodule conflicts are aborted and reported for
// resolution in that repository so root-relative conflict capsules stay safe.
//
// It never force-pushes and never pushes again on its own after an
// AI-assisted resolution: publishing reconciled code is the operator's call,
// made once they have seen the merge commit.
func (s *Service) PushBranch(ctx context.Context, sessionID, remote, branch string, setUpstream bool) (GitPushResult, error) {
	item, err := s.store.Get(sessionID)
	if err != nil {
		return GitPushResult{}, err
	}

	repoRoot, repoPath, _, err := s.gitRepositoryRoot(ctx, item.ProjectPath)
	if err != nil {
		return GitPushResult{}, err
	}
	lock := s.projectApplyLock(item.ProjectPath)
	lock.Lock()
	defer lock.Unlock()

	s.bus.Publish(sessionID, "git.push_started", map[string]any{"remote": remote, "branch": branch, "repository": repoPath})
	push, err := s.gitRemote.Push(ctx, repoRoot, remote, branch, setUpstream)
	if err != nil {
		return GitPushResult{}, err
	}
	result := GitPushResult{Outcome: string(push.Outcome), Remote: push.Remote, Branch: push.Branch, Detail: push.Detail}
	if push.Outcome != hostrepo.PushOutcomeRejected {
		s.bus.Publish(sessionID, "git.push_completed", map[string]any{"remote": remote, "branch": branch, "outcome": string(push.Outcome), "repository": repoPath})
		return result, nil
	}

	if err := s.gitRemote.Fetch(ctx, repoRoot, remote); err != nil {
		result.Detail = err.Error()
		return result, nil
	}
	trackingRef := remote + "/" + branch
	merge, mergeErr := hostrepo.MergeBranch(ctx, repoRoot, trackingRef, s.projectCommitIdentity(ctx, repoRoot))
	if mergeErr != nil {
		result.Detail = mergeErr.Error()
		return result, nil
	}
	if merge.Outcome == hostrepo.MergeOutcomeConflict {
		if repoPath != "" {
			result.Outcome = "conflict"
			result.Detail = fmt.Sprintf("merge conflict in submodule %s; resolve it in that repository and retry", repoPath)
			return result, nil
		}
		updated, conflictID, prepareErr := s.prepareGitConflictResolution(ctx, sessionID, item, gitConflictRequest{
			origin: domain.GitConflictOriginPush, ref: trackingRef, remote: remote, remoteBranch: branch,
			targetBranch: branch, sides: merge.Sides, paths: merge.Paths,
		})
		if prepareErr != nil {
			return result, prepareErr
		}
		_ = updated
		result.Outcome = "conflict"
		result.ConflictID = conflictID
		return result, nil
	}

	result.Integrated = true
	retry, err := s.gitRemote.Push(ctx, repoRoot, remote, branch, setUpstream)
	if err != nil {
		return result, err
	}
	result.Outcome, result.Detail = string(retry.Outcome), retry.Detail
	s.bus.Publish(sessionID, "git.push_completed", map[string]any{"remote": remote, "branch": branch, "outcome": string(retry.Outcome), "integrated": true, "repository": repoPath})
	s.retireObsoleteGitConflictByID(ctx, sessionID)
	return result, nil
}

// PushSelectedCommits publishes the oldest contiguous prefix of commits that
// are ahead of the current branch upstream. Git cannot publish an arbitrary
// middle commit to the same branch without also publishing all of its
// ancestors, so the service rejects non-contiguous selections instead of
// pretending that checkbox selection can rewrite remote history.
func (s *Service) PushSelectedCommits(ctx context.Context, sessionID string, commitSHAs []string) (GitPushResult, error) {
	item, err := s.store.Get(sessionID)
	if err != nil {
		return GitPushResult{}, err
	}

	repoRoot, repoPath, _, err := s.gitRepositoryRoot(ctx, item.ProjectPath)
	if err != nil {
		return GitPushResult{}, err
	}
	lock := s.projectApplyLock(item.ProjectPath)
	lock.Lock()
	defer lock.Unlock()

	branches, err := hostrepo.Branches(ctx, repoRoot)
	if err != nil {
		return GitPushResult{}, err
	}
	active, ok := currentLocalBranch(branches)
	if !ok || !active.HasUpstream || active.Gone {
		return GitPushResult{}, fmt.Errorf("selective push requires a current branch with a valid upstream")
	}
	if active.Ahead <= 0 {
		return GitPushResult{}, fmt.Errorf("there are no commits pending publication")
	}
	remote, remoteBranch := splitUpstream(active.Upstream)
	if remote == "" || remoteBranch == "" {
		return GitPushResult{}, fmt.Errorf("cannot resolve upstream %q", active.Upstream)
	}
	commits, err := hostrepo.Unpushed(ctx, repoRoot, active.Ahead)
	if err != nil {
		return GitPushResult{}, err
	}
	selected := make(map[string]bool, len(commitSHAs))
	for _, sha := range commitSHAs {
		sha = strings.TrimSpace(sha)
		if sha != "" {
			selected[sha] = true
		}
	}
	if len(selected) == 0 {
		return GitPushResult{}, fmt.Errorf("select at least one commit to publish")
	}
	known := make(map[string]bool, len(commits))
	for _, commit := range commits {
		known[commit.SHA] = true
	}
	for sha := range selected {
		if !known[sha] {
			return GitPushResult{}, fmt.Errorf("selected commit %s is no longer pending publication", sha)
		}
	}

	// hostrepo.Unpushed is newest first. The only publishable partial set is a
	// prefix when read oldest first: commit 1, then 2, never only commit 2.
	oldestFirst := make([]hostrepo.Commit, len(commits))
	for index := range commits {
		oldestFirst[len(commits)-1-index] = commits[index]
	}
	count := len(selected)
	if count > len(oldestFirst) {
		return GitPushResult{}, fmt.Errorf("selected commit set is invalid")
	}
	for index, commit := range oldestFirst {
		want := index < count
		if selected[commit.SHA] != want {
			return GitPushResult{}, fmt.Errorf("selective push must choose the oldest contiguous commits")
		}
	}
	target := oldestFirst[count-1]
	s.bus.Publish(sessionID, "git.push_selected_started", map[string]any{"remote": remote, "branch": remoteBranch, "commits": count, "target": target.SHA, "repository": repoPath})
	push, err := s.gitRemote.PushCommit(ctx, repoRoot, remote, remoteBranch, target.SHA)
	if err != nil {
		return GitPushResult{}, err
	}
	result := GitPushResult{Outcome: string(push.Outcome), Remote: push.Remote, Branch: push.Branch, Detail: push.Detail}
	s.bus.Publish(sessionID, "git.push_selected_completed", map[string]any{"remote": remote, "branch": remoteBranch, "commits": count, "outcome": string(push.Outcome), "repository": repoPath})
	return result, nil
}

// GitMergeResult reports an explicit branch merge.
type GitMergeResult struct {
	Outcome    string   `json:"outcome"`
	Ref        string   `json:"ref"`
	CommitSHA  string   `json:"commit_sha,omitempty"`
	Paths      []string `json:"paths,omitempty"`
	ConflictID string   `json:"conflict_id,omitempty"`
	Detail     string   `json:"detail,omitempty"`
}

// MergeBranchIntoCurrent merges another branch into the checked-out one on the
// operator's explicit instruction. Superproject conflicts route to planner
// resolution; submodule conflicts are reported after Git aborts the merge.
func (s *Service) MergeBranchIntoCurrent(ctx context.Context, sessionID, ref string) (GitMergeResult, error) {
	item, err := s.store.Get(sessionID)
	if err != nil {
		return GitMergeResult{}, err
	}

	repoRoot, repoPath, _, err := s.gitRepositoryRoot(ctx, item.ProjectPath)
	if err != nil {
		return GitMergeResult{}, err
	}
	lock := s.projectApplyLock(item.ProjectPath)
	lock.Lock()
	defer lock.Unlock()

	s.bus.Publish(sessionID, "git.merge_started", map[string]any{"ref": ref, "repository": repoPath})
	merge, err := hostrepo.MergeBranch(ctx, repoRoot, ref, s.projectCommitIdentity(ctx, repoRoot))
	if err != nil {
		return GitMergeResult{}, err
	}
	result := GitMergeResult{Outcome: string(merge.Outcome), Ref: ref, CommitSHA: merge.CommitSHA, Paths: merge.Paths}
	if merge.Outcome != hostrepo.MergeOutcomeConflict {
		s.bus.Publish(sessionID, "git.merge_completed", map[string]any{"ref": ref, "outcome": string(merge.Outcome), "repository": repoPath})
		s.retireObsoleteGitConflictByID(ctx, sessionID)
		return result, nil
	}
	if repoPath != "" {
		result.Detail = fmt.Sprintf("merge conflict in submodule %s; resolve it in that repository and retry", repoPath)
		return result, nil
	}
	_, conflictID, prepareErr := s.prepareGitConflictResolution(ctx, sessionID, item, gitConflictRequest{
		origin: domain.GitConflictOriginBranchMerge, ref: ref,
		targetBranch: hostrepo.CurrentBranch(ctx, repoRoot), sides: merge.Sides, paths: merge.Paths,
	})
	if prepareErr != nil {
		return result, prepareErr
	}
	result.ConflictID = conflictID
	return result, nil
}

// GitBranchActionResult reports local branch synchronization actions.
type GitBranchActionResult struct {
	Outcome    string   `json:"outcome"`
	Remote     string   `json:"remote,omitempty"`
	Branch     string   `json:"branch,omitempty"`
	Ref        string   `json:"ref,omitempty"`
	CommitSHA  string   `json:"commit_sha,omitempty"`
	Paths      []string `json:"paths,omitempty"`
	ConflictID string   `json:"conflict_id,omitempty"`
	Detail     string   `json:"detail,omitempty"`
}

// FetchRemote refreshes one remote without changing the current branch.
func (s *Service) FetchRemote(ctx context.Context, sessionID, remote string) (GitBranchActionResult, error) {
	item, err := s.store.Get(sessionID)
	if err != nil {
		return GitBranchActionResult{}, err
	}

	repoRoot, repoPath, _, err := s.gitRepositoryRoot(ctx, item.ProjectPath)
	if err != nil {
		return GitBranchActionResult{}, err
	}
	lock := s.projectApplyLock(item.ProjectPath)
	lock.Lock()
	defer lock.Unlock()
	if err := s.gitRemote.Fetch(ctx, repoRoot, remote); err != nil {
		return GitBranchActionResult{}, err
	}
	s.bus.Publish(sessionID, "git.fetch_completed", map[string]any{"remote": remote, "repository": repoPath})
	return GitBranchActionResult{Outcome: "fetched", Remote: remote}, nil
}

// SwitchBranch changes to an existing local branch or creates a local tracking
// branch from a selected remote ref. Wharnex refuses to switch across
// uncommitted work so the branch picker cannot silently carry edits to another
// line of development.
func (s *Service) SwitchBranch(ctx context.Context, sessionID, branch string) (GitBranchActionResult, error) {
	item, err := s.store.Get(sessionID)
	if err != nil {
		return GitBranchActionResult{}, err
	}

	repoRoot, repoPath, _, err := s.gitRepositoryRoot(ctx, item.ProjectPath)
	if err != nil {
		return GitBranchActionResult{}, err
	}
	lock := s.projectApplyLock(item.ProjectPath)
	lock.Lock()
	defer lock.Unlock()
	state, err := hostrepo.Working(ctx, repoRoot)
	if err != nil {
		return GitBranchActionResult{}, err
	}
	if !state.Clean() {
		return GitBranchActionResult{}, fmt.Errorf("commit or discard local changes before switching branches")
	}
	branches, err := hostrepo.Branches(ctx, repoRoot)
	if err != nil {
		return GitBranchActionResult{}, err
	}
	var local *hostrepo.Branch
	var remote *hostrepo.Branch
	for i := range branches {
		candidate := &branches[i]
		if candidate.Remote == "" && candidate.Name == branch {
			local = candidate
		}
		if candidate.Remote != "" && candidate.Name == branch {
			remote = candidate
		}
	}
	if local == nil && remote == nil {
		return GitBranchActionResult{}, fmt.Errorf("unknown branch %q", branch)
	}
	if remote != nil {
		if remote.HasCounterpart {
			branch = remote.Counterpart
		} else {
			localName, switchErr := hostrepo.SwitchRemoteBranch(ctx, repoRoot, remote.Name)
			if switchErr != nil {
				return GitBranchActionResult{}, switchErr
			}
			s.bus.Publish(sessionID, "git.branch_switched", map[string]any{"branch": localName, "ref": remote.Name, "repository": repoPath})
			return GitBranchActionResult{Outcome: "tracked", Branch: localName, Ref: remote.Name}, nil
		}
	}
	if hostrepo.CurrentBranch(ctx, repoRoot) == branch {
		return GitBranchActionResult{Outcome: "unchanged", Branch: branch}, nil
	}
	if err := hostrepo.SwitchBranch(ctx, repoRoot, branch); err != nil {
		return GitBranchActionResult{}, err
	}
	s.bus.Publish(sessionID, "git.branch_switched", map[string]any{"branch": branch, "repository": repoPath})
	return GitBranchActionResult{Outcome: "switched", Branch: branch}, nil
}

// MergeRemoteBranches integrates remote-tracking branches in a disposable
// worktree and publishes only the resulting target ref. The checked-out local
// branch and worktree remain untouched.
func (s *Service) MergeRemoteBranches(ctx context.Context, sessionID, targetRef string, sourceRefs []string) (hostrepo.RemoteBranchMergeResult, error) {
	item, err := s.store.Get(sessionID)
	if err != nil {
		return hostrepo.RemoteBranchMergeResult{}, err
	}

	repoRoot, repoPath, _, err := s.gitRepositoryRoot(ctx, item.ProjectPath)
	if err != nil {
		return hostrepo.RemoteBranchMergeResult{}, err
	}
	lock := s.projectApplyLock(item.ProjectPath)
	lock.Lock()
	defer lock.Unlock()
	targetRef = strings.TrimSpace(targetRef)
	cleanSources := make([]string, 0, len(sourceRefs))
	seenSources := make(map[string]bool, len(sourceRefs))
	for _, ref := range sourceRefs {
		ref = strings.TrimSpace(ref)
		if ref == "" {
			return hostrepo.RemoteBranchMergeResult{}, fmt.Errorf("remote source is required")
		}
		if ref == targetRef {
			return hostrepo.RemoteBranchMergeResult{}, fmt.Errorf("remote target cannot also be a source")
		}
		if !seenSources[ref] {
			seenSources[ref] = true
			cleanSources = append(cleanSources, ref)
		}
	}
	if len(cleanSources) == 0 {
		return hostrepo.RemoteBranchMergeResult{}, fmt.Errorf("at least one merge source is required")
	}
	sourceRefs = cleanSources
	branches, err := hostrepo.Branches(ctx, repoRoot)
	if err != nil {
		return hostrepo.RemoteBranchMergeResult{}, err
	}
	allRefs := make(map[string]hostrepo.Branch, len(branches))
	for _, branch := range branches {
		allRefs[branch.Name] = branch
	}
	target, ok := allRefs[targetRef]
	if !ok || target.Remote == "" {
		return hostrepo.RemoteBranchMergeResult{}, fmt.Errorf("unknown remote target %q", targetRef)
	}
	remotes := map[string]struct{}{target.Remote: {}}
	for _, ref := range sourceRefs {
		source, exists := allRefs[ref]
		if !exists {
			return hostrepo.RemoteBranchMergeResult{}, fmt.Errorf("unknown merge source %q", ref)
		}
		if source.Remote != "" {
			remotes[source.Remote] = struct{}{}
		}
	}
	for remote := range remotes {
		if err := s.gitRemote.Fetch(ctx, repoRoot, remote); err != nil {
			return hostrepo.RemoteBranchMergeResult{}, err
		}
	}
	// Fetch may prune remote refs, so validate the selected set again. Local
	// sources remain valid without being forced through a remote-only map.
	refreshed, err := hostrepo.Branches(ctx, repoRoot)
	if err != nil {
		return hostrepo.RemoteBranchMergeResult{}, err
	}
	available := make(map[string]hostrepo.Branch, len(refreshed))
	for _, branch := range refreshed {
		available[branch.Name] = branch
	}
	if current, exists := available[targetRef]; !exists || current.Remote == "" {
		return hostrepo.RemoteBranchMergeResult{}, fmt.Errorf("remote target %q no longer exists after fetch", targetRef)
	}
	for _, ref := range sourceRefs {
		if _, exists := available[ref]; !exists {
			return hostrepo.RemoteBranchMergeResult{}, fmt.Errorf("merge source %q no longer exists after fetch", ref)
		}
	}
	candidates, err := hostrepo.MergeCandidates(ctx, repoRoot, targetRef)
	if err != nil {
		return hostrepo.RemoteBranchMergeResult{}, err
	}
	eligible := make(map[string]bool, len(candidates))
	for _, candidate := range candidates {
		eligible[candidate.Name] = true
	}
	for _, ref := range sourceRefs {
		if !eligible[ref] {
			return hostrepo.RemoteBranchMergeResult{}, fmt.Errorf("merge source %q has no commits missing from %s", ref, targetRef)
		}
	}
	s.bus.Publish(sessionID, "git.remote_merge_started", map[string]any{"target": targetRef, "sources": sourceRefs, "repository": repoPath})
	result, err := hostrepo.MergeRemoteBranchesWithPush(ctx, repoRoot, targetRef, sourceRefs, s.gitRemote.PushCommit, s.projectCommitIdentity(ctx, repoRoot))
	if err != nil {
		return result, err
	}
	if result.Outcome == "conflict" {
		if repoPath != "" {
			result.Detail = fmt.Sprintf("merge conflict in submodule %s; resolve it in that repository and retry", repoPath)
			return result, nil
		}
		_, conflictID, prepareErr := s.prepareGitConflictResolution(ctx, sessionID, item, gitConflictRequest{
			origin: domain.GitConflictOriginRemoteMerge, ref: result.ConflictRef, remote: target.Remote, remoteBranch: strings.TrimPrefix(targetRef, target.Remote+"/"),
			targetBranch: targetRef, sourceRefs: append([]string(nil), sourceRefs...), sides: result.Sides, paths: result.Paths,
		})
		if prepareErr != nil {
			return result, prepareErr
		}
		result.ConflictID = conflictID
	}
	s.bus.Publish(sessionID, "git.remote_merge_completed", map[string]any{"target": targetRef, "sources": sourceRefs, "outcome": result.Outcome, "push_outcome": result.PushOutcome, "repository": repoPath})
	if result.Outcome != "conflict" {
		s.retireObsoleteGitConflictByID(ctx, sessionID)
	}
	return result, nil
}

// PullBranch fetches then merges the selected remote branch into the checked
// out local branch. Superproject conflicts use Wharnex's existing three-way
// workspace; submodule conflicts are aborted and reported in-place.
func (s *Service) PullBranch(ctx context.Context, sessionID, remote, branch string) (GitBranchActionResult, error) {
	item, err := s.store.Get(sessionID)
	if err != nil {
		return GitBranchActionResult{}, err
	}

	repoRoot, repoPath, _, err := s.gitRepositoryRoot(ctx, item.ProjectPath)
	if err != nil {
		return GitBranchActionResult{}, err
	}
	lock := s.projectApplyLock(item.ProjectPath)
	lock.Lock()
	defer lock.Unlock()
	current := hostrepo.CurrentBranch(ctx, repoRoot)
	if current == "" || current != branch {
		return GitBranchActionResult{}, fmt.Errorf("pull is available only for the checked-out branch")
	}
	if err := s.gitRemote.Fetch(ctx, repoRoot, remote); err != nil {
		return GitBranchActionResult{}, err
	}
	ref := remote + "/" + branch
	merge, err := hostrepo.MergeBranch(ctx, repoRoot, ref, s.projectCommitIdentity(ctx, repoRoot))
	if err != nil {
		return GitBranchActionResult{}, err
	}
	result := GitBranchActionResult{Outcome: string(merge.Outcome), Remote: remote, Branch: branch, Ref: ref, CommitSHA: merge.CommitSHA, Paths: merge.Paths}
	if merge.Outcome != hostrepo.MergeOutcomeConflict {
		s.bus.Publish(sessionID, "git.pull_completed", map[string]any{"remote": remote, "branch": branch, "outcome": string(merge.Outcome), "repository": repoPath})
		s.retireObsoleteGitConflictByID(ctx, sessionID)
		return result, nil
	}
	if repoPath != "" {
		result.Detail = fmt.Sprintf("merge conflict in submodule %s; resolve it in that repository and retry", repoPath)
		return result, nil
	}
	_, conflictID, prepareErr := s.prepareGitConflictResolution(ctx, sessionID, item, gitConflictRequest{
		origin: domain.GitConflictOriginPull, ref: ref, remote: remote, remoteBranch: branch,
		targetBranch: branch, sides: merge.Sides, paths: merge.Paths,
	})
	if prepareErr != nil {
		return result, prepareErr
	}
	result.ConflictID = conflictID
	return result, nil
}
