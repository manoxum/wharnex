package godependencies

import (
	"testing"
)

func TestGoDependencyCommandDetectionIsNarrow(t *testing.T) {
	for _, argv := range [][]string{{"go", "test", "./..."}, {"go", "vet", "./..."}, {"go", "build", "./cmd/app"}} {
		if !Requires(argv) {
			t.Fatalf("expected Go dependency hydration for %v", argv)
		}
	}
	for _, argv := range [][]string{{"gofmt", "-w", "."}, {"go", "fmt", "./..."}, {"npm", "test"}} {
		if Requires(argv) {
			t.Fatalf("unexpected Go dependency hydration for %v", argv)
		}
	}
}

func TestGoModuleInventoryUsesBuildListScope(t *testing.T) {
	cmd := goModuleInventoryCommand(t.TempDir())
	for _, arg := range cmd.Args {
		if arg == "all" {
			t.Fatal("module inventory used the `all` pattern: it walks test dependencies of dependencies, which are absent from the host cache and rewrite the host go.sum")
		}
	}
	found := false
	for _, env := range cmd.Env {
		if env == "GOPROXY=off" {
			found = true
			break
		}
	}
	if !found {
		t.Fatal("module inventory may reach the network: GOPROXY=off is not set")
	}
}
