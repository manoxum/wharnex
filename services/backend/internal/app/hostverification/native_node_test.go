package hostverification

import "testing"

func TestSWCBindingUnavailableRequiresTheLoaderFrame(t *testing.T) {
	const observed = "Error: Failed to load native binding\n" +
		"    at Object.<anonymous> (/project/node_modules/.pnpm/@swc+core@1.11.21/node_modules/@swc/core/binding.js:333:11)"
	if !SWCBindingUnavailable("", observed) {
		t.Fatal("SWC's own native loader failure should be held for local recovery")
	}
	for _, output := range []string{
		"Error: Failed to load native binding\n    at failingTest (/project/src/test.js:11:3)",
		"SyntaxError: Unexpected token\n    at Object.<anonymous> (/project/node_modules/@swc/core/binding.js:333:11)",
	} {
		if SWCBindingUnavailable(output, "") {
			t.Fatalf("unrelated build failure classified as an SWC binding problem: %s", output)
		}
	}
}
