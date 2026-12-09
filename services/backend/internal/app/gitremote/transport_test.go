package gitremote_test

import (
	"context"
	"errors"
	"path/filepath"
	"strings"
	"testing"

	"kernl.local/harness/backend/internal/app"
	"kernl.local/harness/backend/internal/audit"
	"kernl.local/harness/backend/internal/contextbundle"
	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/gitops"
	"kernl.local/harness/backend/internal/planner/manual"
	"kernl.local/harness/backend/internal/policy"
	"kernl.local/harness/backend/internal/sandbox"
	"kernl.local/harness/backend/internal/sandbox/repositoryfixture"
	"kernl.local/harness/backend/internal/session"
)

type hostTransport struct {
	request gitops.HostRequest
	socket  string
	err     error
}

func (h *hostTransport) Run(_ context.Context, socket string, request gitops.HostRequest) (gitops.HostResult, error) {
	h.request, h.socket = request, socket
	return gitops.HostResult{}, h.err
}
func (*hostTransport) CreateRelease(context.Context, gitops.HostRequest) (string, error) {
	return "", errors.New("release is outside this fetch test")
}

func TestFetchUsesInjectedHostTransportAndNeverFallsBackOnFailure(t *testing.T) {
	repositoryfixture.Require(t)
	root := repositoryfixture.New(t, "file.txt", "initial\n")
	socket := filepath.Join(t.TempDir(), "git.sock")
	t.Setenv("HARNESS_HOST_GIT_SOCKET", socket)
	store := session.NewStore()
	if err := store.Put(domain.Session{ID: "session-port", ProjectPath: root}); err != nil {
		t.Fatal(err)
	}
	service := app.NewService(store, audit.NewBus(), contextbundle.NewBuilder(1<<20, 1<<20), manual.New(), policy.NewEngine(), sandbox.NewLocalRunner())
	ctx := context.Background()
	if _, err := service.FetchRemote(ctx, "session-port", "origin"); err == nil || !strings.Contains(err.Error(), "transport is not configured") {
		t.Fatalf("missing host adapter must fail closed: %v", err)
	}
	adapter := &hostTransport{}
	service.SetGitTransport(adapter)
	result, err := service.FetchRemote(ctx, "session-port", "origin")
	if err != nil || result.Outcome != "fetched" {
		t.Fatalf("injected fetch: %+v %v", result, err)
	}
	if adapter.socket != socket || adapter.request.Operation != "fetch" || adapter.request.Root != root || adapter.request.Remote != "origin" {
		t.Fatalf("wrong host request: %+v socket=%q", adapter.request, adapter.socket)
	}
	adapter.err = errors.New("host bridge unavailable")
	if _, err := service.FetchRemote(ctx, "session-port", "origin"); !errors.Is(err, adapter.err) {
		t.Fatalf("bridge failure must propagate without local fallback: %v", err)
	}
}
