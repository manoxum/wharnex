package sqlitecontracts_test

import (
	"encoding/json"
	"fmt"
	"kernl.local/harness/backend/internal/persistence"
	"kernl.local/harness/backend/internal/session"
	"path/filepath"
	"sync"
	"testing"
	"time"
)

func TestSQLiteQueueDedupeClaimCheckpointAndCompletion(t *testing.T) {
	store := open(t, persistence.SQLiteURL(filepath.Join(t.TempDir(), "app.sqlite")))
	input := session.ChatAgentTask{Type: "BOT_WRITE", ProjectID: "/project", ChatID: "chat", DedupeKey: "write:request", Payload: json.RawMessage(`{"keep":true,"large":9007199254740993}`)}
	first, err := store.EnqueueChatAgentTask(input)
	if err != nil {
		t.Fatal(err)
	}
	again, err := store.EnqueueChatAgentTask(input)
	if err != nil || again.TaskID != first.TaskID {
		t.Fatalf("dedupe: %v", err)
	}
	summary, err := store.ChatAgentQueueSummary("")
	if err != nil || summary.Due != 1 {
		t.Fatalf("summary: %#v %v", summary, err)
	}
	claimed, err := store.ClaimChatAgentTask("supervisor-1", time.Minute)
	if err != nil || claimed == nil {
		t.Fatalf("claim: %#v %v", claimed, err)
	}
	patched, err := store.CheckpointChatAgentTask(first.TaskID, "supervisor-1", json.RawMessage(`{"keep":null,"submitted":true}`))
	if err != nil {
		t.Fatal(err)
	}
	var content map[string]json.RawMessage
	if err = json.Unmarshal(patched.Payload, &content); err != nil {
		t.Fatal(err)
	}
	if string(content["keep"]) != "null" || string(content["large"]) != "9007199254740993" {
		t.Fatalf("checkpoint changed JSON semantics: %s", patched.Payload)
	}
	if _, err = store.CompleteChatAgentTask(first.TaskID, "other"); err == nil {
		t.Fatal("wrong owner completed task")
	}
	if _, err = store.CompleteChatAgentTask(first.TaskID, "supervisor-1"); err != nil {
		t.Fatal(err)
	}
	if _, err = store.ListUnifiedTaskPage(session.UnifiedTaskPageFilter{ProjectID: "/project", Scope: session.UnifiedTaskScopeHistory, Limit: 20}); err != nil {
		t.Fatal(err)
	}
}
func TestSQLiteIndependentConnectionsCannotClaimTheSameTask(t *testing.T) {
	address := persistence.SQLiteURL(filepath.Join(t.TempDir(), "app.sqlite"))
	a, b := open(t, address), open(t, address)
	if _, err := a.EnqueueChatAgentTask(session.ChatAgentTask{Type: "DELETE_BUNDLE", ChatID: "chat", Payload: json.RawMessage(`{}`)}); err != nil {
		t.Fatal(err)
	}
	var wg sync.WaitGroup
	results := make(chan string, 8)
	errs := make(chan error, 8)
	for i := 0; i < 8; i++ {
		wg.Add(1)
		go func(i int) {
			defer wg.Done()
			store := a
			if i%2 == 1 {
				store = b
			}
			task, err := store.ClaimChatAgentTask(fmt.Sprintf("worker-%d", i), time.Minute)
			if err != nil {
				errs <- err
			} else if task != nil {
				results <- task.TaskID
			}
		}(i)
	}
	wg.Wait()
	close(errs)
	for err := range errs {
		t.Error(err)
	}
	if len(results) != 1 {
		t.Fatalf("same task claimed %d times", len(results))
	}
}
