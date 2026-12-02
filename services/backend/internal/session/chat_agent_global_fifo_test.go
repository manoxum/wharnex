package session

import (
	"testing"
	"time"
)

func TestGlobalWorkerQueueRunsExecutionFIFOAndLeavesPlanningToEphemeralPool(t *testing.T) {
	store := NewStore()
	first := testChatAgentTask("UI_TEST_DISCOVER", "task-a", "", "fifo:a")
	first.ProjectID = "/project-a"
	second := testChatAgentTask("UI_TEST_DISCOVER", "task-b", "", "fifo:b")
	second.ProjectID = "/project-b"
	plan := testChatAgentTask("RELEASE_NOTES", "plan-c", "", "fifo:plan")
	plan.ProjectID = "/project-b"
	for _, task := range []ChatAgentTask{first, second, plan} {
		if _, err := store.EnqueueChatAgentTask(task); err != nil {
			t.Fatal(err)
		}
		time.Sleep(time.Millisecond)
	}
	for index, want := range []string{"task-a", "task-b"} {
		claimed, err := store.ClaimChatAgentTaskWithOptions("worker-owner", time.Minute, ChatAgentClaimOptions{Role: ChatAgentRoleWorker, WorkerID: "worker-1"})
		if err != nil || claimed == nil || claimed.ChatID != want {
			t.Fatalf("claim %d=%#v err=%v want %s", index, claimed, err, want)
		}
	}
	if claimed, err := store.ClaimChatAgentTaskWithOptions("worker-owner", time.Minute, ChatAgentClaimOptions{Role: ChatAgentRoleWorker, WorkerID: "worker-1"}); err != nil || claimed != nil {
		t.Fatalf("Worker claimed planning %#v err=%v", claimed, err)
	}
	claimed, err := store.ClaimChatAgentTaskWithOptions("translator-owner", time.Minute, ChatAgentClaimOptions{Role: ChatAgentRoleTranslator, WorkerID: "translator-1"})
	if err != nil || claimed == nil || claimed.ChatID != "plan-c" {
		t.Fatalf("ephemeral claim=%#v err=%v want plan-c", claimed, err)
	}
}

func TestSameProjectReadyExecutionsCanOccupySeparateWorkers(t *testing.T) {
	store := NewStore()
	for _, id := range []string{"task-first", "task-second"} {
		task := testChatAgentTask("UI_TEST_DISCOVER", id, "", "same:"+id)
		task.ProjectID = "/same-project"
		if _, err := store.EnqueueChatAgentTask(task); err != nil {
			t.Fatal(err)
		}
	}
	for index := 1; index <= 2; index++ {
		worker := "worker-" + string(rune('0'+index))
		claimed, err := store.ClaimChatAgentTaskWithOptions(worker, time.Minute, ChatAgentClaimOptions{Role: ChatAgentRoleWorker, WorkerID: worker})
		if err != nil || claimed == nil {
			t.Fatalf("worker %d claim=%#v err=%v", index, claimed, err)
		}
		if _, err := store.StartChatAgentTask(claimed.TaskID, worker); err != nil {
			t.Fatal(err)
		}
	}
}

// Persisted retired jobs remain historical records, never new work.
func TestRetiredWorkspaceCannotEnqueueOrClaim(t *testing.T) {
	store := NewStore()
	store.chatAgentTasks = make(map[string]ChatAgentTask)
	for _, kind := range []string{"ORCHESTRATOR_PLAN", "ORCHESTRATOR_EXECUTE"} {
		if _, err := store.EnqueueChatAgentTask(testChatAgentTask(kind, "old", "", kind)); err == nil {
			t.Fatalf("retired type accepted: %s", kind)
		}
		task := testChatAgentTask(kind, "old", "", kind)
		task.TaskID = "retired-" + kind
		task.Status = ChatAgentTaskPending
		task.MaxAttempts = 4
		task.NotBefore = time.Now().Add(-time.Minute)
		store.chatAgentTasks[task.TaskID] = task
	}
	task := testChatAgentTask("BOT_WRITE", "otk_20260928T000000_aaaaaaaaaaaaaaaa", "", "old-round")
	task.TaskID = "retired-round"
	task.Status = ChatAgentTaskPending
	task.MaxAttempts = 4
	task.NotBefore = time.Now().Add(-time.Minute)
	store.chatAgentTasks[task.TaskID] = task
	for _, role := range []string{"", ChatAgentRoleSupervisor, ChatAgentRoleWorker, ChatAgentRoleTranslator} {
		claimed, err := store.ClaimChatAgentTaskWithOptions("owner", time.Minute, ChatAgentClaimOptions{Role: role, WorkerID: "worker-1"})
		if err != nil || claimed != nil {
			t.Fatalf("retired work claimed by %s: %+v %v", role, claimed, err)
		}
	}
	for _, task := range store.chatAgentTasks {
		if task.Attempt != 0 {
			t.Fatal("retired work spent an attempt")
		}
	}
}
