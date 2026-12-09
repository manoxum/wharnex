package runtimeenv

import (
	"strings"
	"testing"
)

func TestWindowsDesktopToolchain(t *testing.T) {
	env := []string{`Path=C:\Windows\System32`, `APPDATA=C:\Users\Person\AppData\Roaming`, `ProgramFiles=C:\Program Files`, `USERPROFILE=C:\Users\Person`, "UNCHANGED=value"}
	result := enhance(env, map[string]string{"WHARNEX_TOOLS_DIR": `D:\My Tools`}, true)
	got := result[len(result)-1]
	want := `PATH=D:\My Tools;C:\Users\Person\AppData\Roaming\npm;C:\Users\Person\.local\bin;C:\Program Files\Git\cmd;C:\Program Files\Docker\Docker\resources\bin;C:\Windows\System32`
	if got != want {
		t.Fatalf("PATH = %q", got)
	}
	for _, entry := range result[:len(result)-1] {
		if strings.HasPrefix(entry, "Path=") {
			t.Fatal("duplicate Windows PATH")
		}
	}
}
func TestMissingEnvironmentNeverAddsRelativeToolLocations(t *testing.T) {
	got := enhance([]string{`PATH=C:\Windows`}, nil, true)
	if len(got) != 1 || got[0] != `PATH=C:\Windows` {
		t.Fatalf("unexpected relative search path: %q", got)
	}
	if !Owns("WHARNEX_DOCKER_HOST") || Owns("HARNESS_SANDBOX") {
		t.Fatal("incorrect empty-override ownership")
	}
}
