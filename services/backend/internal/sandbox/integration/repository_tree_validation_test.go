package integration_test

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	"kernl.local/harness/backend/internal/domain"
	sandboxapi "kernl.local/harness/backend/internal/sandbox"
	"kernl.local/harness/backend/internal/sandbox/repositoryfixture"
)

func TestValidateRepositoryIntegrationsRefusesMissingCommit(t *testing.T) {
	repositoryfixture.Require(t)
	host := newHostRepoWithSubmodule(t, "services/admin")
	err := sandboxapi.ValidateRepositoryIntegrations(context.Background(), host, []domain.RepositoryIntegration{{Path: "services/admin", Commit: "0123456789012345678901234567890123456789"}})
	if err == nil {
		t.Fatal("missing nested commit was accepted")
	}
}

func TestValidateRepositoryIntegrationsRefusesUnregisteredRepository(t *testing.T) {
	repositoryfixture.Require(t)
	host := newHostRepoWithSubmodule(t, "services/admin")
	unregistered := filepath.Join(host, "scratch")
	if err := os.MkdirAll(unregistered, 0o755); err != nil {
		t.Fatal(err)
	}
	repositoryfixture.Git(t, unregistered, "init", "-q")
	if err := os.WriteFile(filepath.Join(unregistered, "note.txt"), []byte("unregistered\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	repositoryfixture.Git(t, unregistered, "add", "note.txt")
	repositoryfixture.Git(t, unregistered, "-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "commit", "-qm", "init")
	commit := repositoryfixture.Git(t, unregistered, "rev-parse", "HEAD")
	err := sandboxapi.ValidateRepositoryIntegrations(context.Background(), host, []domain.RepositoryIntegration{{Path: "scratch", Commit: commit}})
	if err == nil {
		t.Fatal("unregistered nested repository was accepted")
	}
}

func TestValidateRepositoryIntegrationsRefusesChangedDetachedCheckout(t *testing.T) {
	repositoryfixture.Require(t)
	host := newHostRepoWithSubmodule(t, "services/admin")
	repository := filepath.Join(host, "services", "admin")
	base := repositoryfixture.Git(t, repository, "rev-parse", "HEAD")
	repositoryfixture.Git(t, repository, "switch", "-c", "candidate")
	if err := os.WriteFile(filepath.Join(repository, "lib.txt"), []byte("candidate change\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	repositoryfixture.Git(t, repository, "add", "lib.txt")
	repositoryfixture.Git(t, repository, "-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "commit", "-qm", "candidate change")
	candidate := repositoryfixture.Git(t, repository, "rev-parse", "HEAD")
	repositoryfixture.Git(t, repository, "checkout", "--detach", base)
	if err := os.WriteFile(filepath.Join(repository, "lib.txt"), []byte("operator change\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	repositoryfixture.Git(t, repository, "add", "lib.txt")
	repositoryfixture.Git(t, repository, "-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "commit", "-qm", "operator change")

	err := sandboxapi.ValidateRepositoryIntegrations(context.Background(), host, []domain.RepositoryIntegration{{
		Path: "services/admin", Commit: candidate, BaseCommit: base,
	}})
	if err == nil {
		t.Fatal("a detached checkout that moved after candidate recovery was accepted")
	}
}

func TestValidateRepositoryIntegrationsAcceptsAlreadyIntegratedCommit(t *testing.T) {
	repositoryfixture.Require(t)
	host := newHostRepoWithSubmodule(t, "services/admin")
	repository := filepath.Join(host, "services", "admin")
	originalBranch := repositoryfixture.Git(t, repository, "branch", "--show-current")
	repositoryfixture.Git(t, repository, "switch", "-c", "candidate")
	if err := os.WriteFile(filepath.Join(repository, "lib.txt"), []byte("candidate change\n"), 0o644); err != nil {
		t.Fatal(err)
	}
	repositoryfixture.Git(t, repository, "add", "lib.txt")
	repositoryfixture.Git(t, repository, "-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "commit", "-qm", "candidate change")
	candidate := repositoryfixture.Git(t, repository, "rev-parse", "HEAD")
	repositoryfixture.Git(t, repository, "switch", originalBranch)
	repositoryfixture.Git(t, repository, "-c", "user.name=Tester", "-c", "user.email=test@example.invalid", "merge", "--no-ff", "--no-edit", "candidate")
	current := repositoryfixture.Git(t, repository, "rev-parse", "HEAD")

	err := sandboxapi.ValidateRepositoryIntegrations(context.Background(), host, []domain.RepositoryIntegration{{
		Path: "services/admin", Commit: candidate, TargetBranch: originalBranch, BaseCommit: current,
	}})
	if err != nil {
		t.Fatalf("an already integrated candidate must be a safe idempotent Apply: %v", err)
	}
}

func TestValidateRepositoryIntegrationsRefusesDetachedCheckoutSwitchedToBranch(t *testing.T) {
	repositoryfixture.Require(t)
	host := newHostRepoWithSubmodule(t, "services/admin")
	repository := filepath.Join(host, "services", "admin")
	base := repositoryfixture.Git(t, repository, "rev-parse", "HEAD")
	repositoryfixture.Git(t, repository, "checkout", "--detach", base)
	repositoryfixture.Git(t, repository, "switch", "-c", "operator-work")

	err := sandboxapi.ValidateRepositoryIntegrations(context.Background(), host, []domain.RepositoryIntegration{{
		Path: "services/admin", Commit: base, BaseCommit: base,
	}})
	if err == nil {
		t.Fatal("a candidate recovered for detached HEAD was accepted after a branch switch")
	}
}
