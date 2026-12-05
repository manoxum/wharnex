package contextbundle

import "testing"

func TestEditorRepositoryExceptionKeepsContextAndSecretBoundaries(t *testing.T) {
	if !ShouldIgnore("vendor", true) {
		t.Fatal("model context vendor boundary changed")
	}
	if ShouldIgnoreEditorRepositoryPath("vendor/ui/src/button.ts", false, nil, "vendor/ui", false) {
		t.Fatal("human repository source blocked")
	}
	for _, path := range []string{"vendor/ui/.git", "vendor/ui/.env", "vendor/ui/secrets/token.txt", "vendor/ui/.ssh/other", "vendor/ui/vendor/dependency/file.ts"} {
		if !ShouldIgnoreEditorRepositoryPath(path, false, nil, "vendor/ui", false) {
			t.Errorf("allowed protected path %s", path)
		}
	}
	if !ShouldIgnoreEditorRepositoryPath("vendor/ui/src/button.ts", false, []string{"vendor/ui/src"}, "vendor/ui", false) {
		t.Fatal("bypassed explicit ignore pattern")
	}
}
