package exchangequeue

import (
	"kernl.local/harness/backend/internal/uitesting/exchange"
	"testing"
)

func TestIssuedExchangesSurviveABackendRestart(t *testing.T) {
	dir := t.TempDir()
	before := New(dir)
	before.Put(exchange.Manifest{Task: exchange.StepTask, TaskID: "cat_x", Sequence: 4}, exchange.ActionRules{Origin: "https://app.test"}, nil)
	after := New(dir)
	item, ok := after.Take(Key("cat_x", "step", 4))
	if !ok || item.Rules.Origin != "https://app.test" {
		t.Fatalf("issued exchange lost across restart: %#v", item)
	}
	if _, again := New(dir).Take(Key("cat_x", "step", 4)); again {
		t.Fatal("an issued exchange was consumable twice")
	}
}
