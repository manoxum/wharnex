package workspacefs

import (
	"os"
	"path/filepath"
	"testing"
)

func TestSearchReturnsEveryExactRangeWithFileVersion(t *testing.T) {
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "sample.txt"), []byte("😊 Foo foo\r\n"), 0600); err != nil {
		t.Fatal(err)
	}
	result, err := Search(root, SearchOptions{Query: "foo"})
	if err != nil {
		t.Fatal(err)
	}
	if len(result.Matches) != 2 {
		t.Fatalf("matches = %#v", result.Matches)
	}
	first, second := result.Matches[0], result.Matches[1]
	if first.Column != 4 || first.EndColumn != 7 || second.Column != 8 || second.EndColumn != 11 ||
		first.SHA256 == "" || first.SHA256 != second.SHA256 {
		t.Fatalf("matches = %#v", result.Matches)
	}
}

func TestSearchReturnsMultilineSelectionAcrossCRLFAndBOM(t *testing.T) {
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "sample.txt"), []byte("\uFEFFbefore one\r\ntwo after\r\n"), 0600); err != nil {
		t.Fatal(err)
	}
	result, err := Search(root, SearchOptions{Query: "one\ntwo"})
	if err != nil {
		t.Fatal(err)
	}
	if len(result.Matches) != 1 {
		t.Fatalf("matches = %#v", result.Matches)
	}
	match := result.Matches[0]
	if match.Line != 1 || match.Column != 8 || match.EndLine != 2 || match.EndColumn != 4 {
		t.Fatalf("match = %#v", match)
	}
}
