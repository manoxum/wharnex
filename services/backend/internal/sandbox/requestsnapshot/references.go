package requestsnapshot

import (
	"context"
	"errors"
	"fmt"
	"strings"

	"kernl.local/harness/backend/internal/gitops"
	"kernl.local/harness/backend/internal/projectknowledge"
)

// requestBaseRefPrefix namespaces the refs Wharnex anchors a request's base
// tree under. Refs outside refs/heads/* and refs/tags/* are invisible to
// `git branch`, `git tag` and a default `git log`, so anchoring here keeps a
// project's ordinary Git UX unchanged while still protecting the commit
// object from garbage collection for as long as the request can execute.
const requestBaseRefPrefix = "refs/wharnex/base/"

// RequestBaseRef is the full ref name anchoring one request's base tree.
func RequestBaseRef(requestID string) string {
	return requestBaseRefPrefix + strings.TrimSpace(requestID)
}

// CaptureRequestBase records the exact host tree a planner request is being
// snapshotted against, as a real commit object in the host's own repository,
// and anchors it under refs/wharnex/base/<request_id>.
//
// This is the counterpart to the context bundle: the bundle is what the model
// reads, this commit is what the model's patch is authored against. Recording
// it is what later lets Wharnex apply that patch to the tree it was actually
// written for instead of to whatever the host has drifted to since, turning a
// dead-end "patch does not apply cleanly" into an ordinary three-way merge.
//
// It is deliberately non-invasive. All staging happens in a private temporary
// index file, so the host's own index, HEAD, current branch and working tree
// are never touched — an operator with a half-staged change in progress is
// completely unaffected. The commit's parent is the host's current HEAD, which
// is what gives it real shared ancestry with the host for a later merge.
//
// Content is what `git add -A` stages for planner-visible project state:
// tracked files plus untracked files, minus gitignored content and the
// Wharnex-managed knowledge subtree. Knowledge is transported separately from
// project context and planners cannot patch it, so recording its volatile
// working-tree version in the request-base ancestry falsely makes it look like
// candidate-owned source during a later three-way merge.
func CaptureRequestBase(ctx context.Context, hostPath, requestID string) (commitSHA string, err error) {
	requestID = strings.TrimSpace(requestID)
	if requestID == "" {
		return "", errors.New("request id is required")
	}
	commit, err := captureWorkingTreeCommit(ctx, hostPath, requestBaseSubjectPrefix+requestID, []string{projectknowledge.DirectoryName})
	if err != nil {
		return "", err
	}
	if output, err := gitops.Combined(ctx, hostPath, "update-ref", RequestBaseRef(requestID), commit); err != nil {
		return "", fmt.Errorf("anchor request base ref: %s", output)
	}
	return commit, nil
}

// DeleteRequestBaseRef releases a request's anchored base tree once no
// execution can still need it. The commit object itself becomes unreachable
// and is reclaimed by Git's own garbage collection; nothing in the host's
// visible history is affected because the ref never lived under refs/heads.
func DeleteRequestBaseRef(ctx context.Context, hostPath, requestID string) error {
	if output, err := gitops.Combined(ctx, hostPath, "update-ref", "-d", RequestBaseRef(requestID)); err != nil {
		return fmt.Errorf("release request base ref: %s", output)
	}
	return nil
}
