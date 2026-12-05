package commitstats

import (
	"context"
	"errors"
	"testing"
)

func TestParseCountsFilesAdditionsAndDeletions(t *testing.T) {
	output := RecordSeparator + "aaa" + FieldSeparator + "\n3\t1\ta.go\n-\t-\timg.png\n" +
		RecordSeparator + "bbb" + FieldSeparator + "\n"
	stats := Parse(output)
	if got := stats["aaa"]; got != (Stat{Files: 2, Additions: 3, Deletions: 1}) {
		t.Fatalf("aaa = %+v", got)
	}
	if got, ok := stats["bbb"]; !ok || got != (Stat{}) {
		t.Fatalf("empty commit must still be reported, got %+v ok=%v", got, ok)
	}
}

func TestResolveLoadsEachCommitOnlyOnce(t *testing.T) {
	Reset()
	calls := 0
	load := func(_ context.Context, shas []string) (map[string]Stat, error) {
		calls++
		out := map[string]Stat{}
		for _, sha := range shas {
			out[sha] = Stat{Files: 1}
		}
		return out, nil
	}
	first := Resolve(context.Background(), "/r", []string{"a", "b"}, load)
	second := Resolve(context.Background(), "/r", []string{"a", "b"}, load)
	if calls != 1 || len(first) != 2 || len(second) != 2 {
		t.Fatalf("calls=%d first=%v second=%v", calls, first, second)
	}
	Resolve(context.Background(), "/r", []string{"a", "c"}, load)
	if calls != 2 {
		t.Fatalf("only the new commit should be loaded, calls=%d", calls)
	}
	Resolve(context.Background(), "/other", []string{"a"}, load)
	if calls != 3 {
		t.Fatalf("the cache is scoped per repository root, calls=%d", calls)
	}
}

func TestResolveBatchesAndToleratesLoaderFailure(t *testing.T) {
	Reset()
	shas := make([]string, batchSize+5)
	for i := range shas {
		shas[i] = string(rune('A'+i%26)) + string(rune('a'+i/26))
	}
	calls := 0
	load := func(_ context.Context, batch []string) (map[string]Stat, error) {
		calls++
		if calls == 1 {
			return nil, errors.New("boom")
		}
		out := map[string]Stat{}
		for _, sha := range batch {
			out[sha] = Stat{Files: 1}
		}
		return out, nil
	}
	got := Resolve(context.Background(), "/r", shas, load)
	if calls != 2 || len(got) != 5 {
		t.Fatalf("calls=%d resolved=%d; a failed batch must not poison the others", calls, len(got))
	}
}
