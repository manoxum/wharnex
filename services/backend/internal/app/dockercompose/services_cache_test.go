package dockercompose

import (
	"errors"
	"os"
	"path/filepath"
	"reflect"
	"testing"
	"time"
)

func TestServicesCacheReloadsOnlyWhenFilesChangeOrAnswerAges(t *testing.T) {
	dir := t.TempDir()
	compose := filepath.Join(dir, "compose.yml")
	env := filepath.Join(dir, ".env")
	if err := os.WriteFile(compose, []byte("services: {}\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	clock := time.Date(2026, 12, 11, 21, 0, 0, 0, time.UTC)
	cache := NewServicesCache(time.Minute)
	cache.now = func() time.Time { return clock }
	loads := 0
	read := func(project string) []string {
		t.Helper()
		services, err := cache.Services([]string{"compose", "-p", project}, []string{compose, env}, func() ([]string, error) {
			loads++
			return []string{"api", "db"}, nil
		})
		if err != nil || !reflect.DeepEqual(services, []string{"api", "db"}) {
			t.Fatalf("Services() = %v, %v", services, err)
		}
		return services
	}

	read("demo")[0] = "mutated by the caller"
	read("demo")
	if loads != 1 {
		t.Fatalf("unchanged files loaded %d times, want 1", loads)
	}
	read("other")
	if loads != 2 {
		t.Fatalf("another project must load on its own, loads = %d", loads)
	}
	if err := os.WriteFile(env, []byte("A=1\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	read("demo")
	if loads != 3 {
		t.Fatalf("an environment file that appears must reload, loads = %d", loads)
	}
	if err := os.WriteFile(compose, []byte("services: {api: {image: x}}\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	read("demo")
	if loads != 4 {
		t.Fatalf("a changed Compose file must reload, loads = %d", loads)
	}
	clock = clock.Add(time.Minute)
	read("demo")
	if loads != 5 {
		t.Fatalf("an aged answer must reload, loads = %d", loads)
	}
}

func TestServicesCacheRemembersFailureUntilFilesChange(t *testing.T) {
	compose := filepath.Join(t.TempDir(), "compose.yml")
	cache := NewServicesCache(time.Minute)
	broken := errors.New("invalid compose model")
	loads := 0
	load := func() ([]string, error) { loads++; return nil, broken }
	for range 2 {
		if _, err := cache.Services([]string{"demo"}, []string{compose}, load); !errors.Is(err, broken) {
			t.Fatalf("err = %v, want the remembered failure", err)
		}
	}
	if loads != 1 {
		t.Fatalf("a failing project loaded %d times, want 1", loads)
	}
	if err := os.WriteFile(compose, []byte("services: {}\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	if _, err := cache.Services([]string{"demo"}, []string{compose}, load); !errors.Is(err, broken) || loads != 2 {
		t.Fatalf("a repaired file must be tried again: loads = %d, err = %v", loads, err)
	}
}

func TestLabelPathsResolvesRelativeEntries(t *testing.T) {
	got := LabelPaths(" compose.yml ,, /abs/../abs/extra.yml", "/srv/demo")
	if want := []string{"/srv/demo/compose.yml", "/abs/extra.yml"}; !reflect.DeepEqual(got, want) {
		t.Fatalf("LabelPaths() = %v, want %v", got, want)
	}
}
