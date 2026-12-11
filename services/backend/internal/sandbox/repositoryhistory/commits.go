package repositoryhistory

import (
	"context"
	"fmt"
	"strings"

	"kernl.local/harness/backend/internal/gitops"
)

// ChangedPathsBetween returns the paths that differ between two commits,
// without touching the working tree. Used to detect whether unrelated
// commits landed on the host between two points in time and, if so, exactly
// which paths they touched — e.g. self-evolution's rollback uses this to
// refuse silently overwriting a file an unrelated integration merge changed
// after the rollback's own pre-transaction baseline.
func ChangedPathsBetween(ctx context.Context, repoPath, fromSHA, toSHA string) ([]string, error) {
	fromSHA = strings.TrimSpace(fromSHA)
	toSHA = strings.TrimSpace(toSHA)
	if fromSHA == "" || toSHA == "" || fromSHA == toSHA {
		return nil, nil
	}
	output, err := gitops.Combined(ctx, repoPath, "diff", "--name-only", fromSHA, toSHA)
	if err != nil {
		return nil, fmt.Errorf("diff %s..%s: %s", fromSHA, toSHA, output)
	}
	if strings.TrimSpace(output) == "" {
		return nil, nil
	}
	return strings.Split(strings.TrimSpace(output), "\n"), nil
}

// CommitSummary is one integrated change's own description of what it was
// for. Subject is the planner-authored Conventional Commits line the protocol
// already requires on every change plan (see AI_PROTOCOL "Commit-history
// communication"). Body and RequestID retain bounded provenance that can link a
// Wharnex commit back to the durable user request without guessing.
type CommitSummary struct {
	SHA       string
	Subject   string
	Body      string
	RequestID string
}

// CommitsTouching lists the commits reachable from toSHA but not fromSHA that
// modified any of the given paths, newest first.
//
// This is what turns a conflict capsule from "here are three versions of a
// file" into "here is what the change you are colliding with was trying to
// achieve". Resolving a conflict semantically requires knowing the other
// side's purpose, and for a Wharnex-integrated change that purpose is already
// recorded — as the commit message the protocol obliges the planner to write.
func CommitsTouching(ctx context.Context, repoPath, fromSHA, toSHA string, paths []string) ([]CommitSummary, error) {
	fromSHA = strings.TrimSpace(fromSHA)
	toSHA = strings.TrimSpace(toSHA)
	if toSHA == "" || len(paths) == 0 {
		return nil, nil
	}
	rangeSpec := toSHA
	if fromSHA != "" && fromSHA != toSHA {
		rangeSpec = fromSHA + ".." + toSHA
	}
	args := append([]string{"log", "--no-merges", "--format=%H%x1f%s%x1f%b%x1e", "--max-count=20", rangeSpec, "--"}, paths...)
	output, err := gitops.Combined(ctx, repoPath, args...)
	if err != nil {
		return nil, fmt.Errorf("list commits touching %s: %s", strings.Join(paths, ", "), output)
	}
	summaries := make([]CommitSummary, 0)
	for _, record := range strings.Split(output, "\x1e") {
		record = strings.TrimSpace(record)
		if record == "" {
			continue
		}
		parts := strings.SplitN(record, "\x1f", 3)
		if len(parts) < 2 {
			continue
		}
		body := ""
		if len(parts) == 3 {
			body = strings.TrimSpace(parts[2])
		}
		summaries = append(summaries, CommitSummary{
			SHA: strings.TrimSpace(parts[0]), Subject: strings.TrimSpace(parts[1]), Body: body,
			RequestID: commitTrailer(body, "Request-Id"),
		})
	}
	return summaries, nil
}

func commitTrailer(body, key string) string {
	prefix := strings.ToLower(strings.TrimSpace(key)) + ":"
	for _, line := range strings.Split(body, "\n") {
		line = strings.TrimSpace(line)
		if len(line) <= len(prefix) || !strings.EqualFold(line[:len(prefix)], prefix) {
			continue
		}
		return strings.TrimSpace(line[len(prefix):])
	}
	return ""
}
