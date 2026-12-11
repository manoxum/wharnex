package projectstate

import (
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
)

func TestBootstrapAndBackendShareMigrationAndRelocation(t *testing.T) {
	if _, err := exec.LookPath("sh"); err != nil {
		t.Skip("requires POSIX bootstrap")
	}
	_, project := fixture(t)
	script, err := filepath.Abs("../../../../scripts/project-state/location.sh")
	if err != nil {
		t.Fatal(err)
	}
	legacy := filepath.Join(project, ".harness")
	if err := os.Mkdir(legacy, 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(legacy, "retained"), []byte("history"), 0o600); err != nil {
		t.Fatal(err)
	}
	output, err := exec.Command("sh", script, project).CombinedOutput()
	if err != nil {
		t.Fatalf("bootstrap: %v %s", err, output)
	}
	state := strings.TrimSpace(string(output))
	if actual, err := Ensure(project); err != nil || actual != state {
		t.Fatalf("Go/bootstrap mismatch: %s %s %v", state, actual, err)
	}
	if data, err := os.ReadFile(filepath.Join(state, "retained")); err != nil || string(data) != "history" {
		t.Fatalf("lost data: %s %v", data, err)
	}
	if filesystemIdentity(project) == "" {
		return
	}
	moved := filepath.Join(filepath.Dir(project), "moved")
	if err := os.Rename(project, moved); err != nil {
		t.Fatal(err)
	}
	output, err = exec.Command("sh", script, moved).CombinedOutput()
	if err != nil || strings.TrimSpace(string(output)) != state {
		t.Fatalf("bootstrap lost moved state: %s %v", output, err)
	}
	if node, err := exec.LookPath("node"); err == nil {
		module, _ := filepath.Abs("../../../../services/desktop/project/state/location.mjs")
		source := `import { pathToFileURL } from 'node:url'; const { projectStateDirectory } = await import(pathToFileURL(process.argv[1])); process.stdout.write(await projectStateDirectory(process.argv[2], process.env.HOME))`
		output, err = exec.Command(node, "--input-type=module", "-e", source, module, moved).CombinedOutput()
		if err != nil || string(output) != state {
			t.Fatalf("Desktop lost moved state: %s %v", output, err)
		}
	}
}

func TestMigrationRefusesLiveRuntimeAndReadOnlyLookupCanStopIt(t *testing.T) {
	_, project := fixture(t)
	legacy := filepath.Join(project, ".harness")
	if err := os.MkdirAll(filepath.Join(legacy, "run"), 0o700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(legacy, "run/coordinator.pid"), []byte(strconv.Itoa(os.Getpid())), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := Ensure(project); err == nil {
		t.Fatal("moved live runtime")
	}
	script, _ := filepath.Abs("../../../../scripts/project-state/location.sh")
	if _, err := exec.LookPath("sh"); err != nil {
		return
	}
	if output, err := exec.Command("sh", script, project).CombinedOutput(); err == nil {
		t.Fatalf("bootstrap moved live runtime: %s", output)
	}
	if output, err := exec.Command("sh", script, project, "--existing").CombinedOutput(); err != nil || strings.TrimSpace(string(output)) != legacy {
		t.Fatalf("cannot locate old runtime for shutdown: %s %v", output, err)
	}
}
