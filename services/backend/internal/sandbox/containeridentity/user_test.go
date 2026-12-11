package containeridentity

import "testing"

func TestRunnerIdentity(t *testing.T) {
	for _, test := range []struct {
		uid, gid int
		want     string
	}{{-1, -1, "1000:1000"}, {1001, 1002, "1001:1002"}, {0, 0, "0:0"}} {
		if got := User(test.uid, test.gid); got != test.want {
			t.Fatalf("User(%d,%d)=%s", test.uid, test.gid, got)
		}
	}
}
