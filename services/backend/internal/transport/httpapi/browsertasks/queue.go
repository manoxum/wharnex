package browsertasks

import (
	"net/http"
	"strconv"
	"strings"

	"kernl.local/harness/backend/internal/session"
	"kernl.local/harness/backend/internal/transport/httpapi/response"
)

type chatAgentLeaseRequest struct {
	Owner         string   `json:"owner"`
	LeaseSeconds  int      `json:"lease_seconds"`
	WorkerID      string   `json:"worker_id"`
	PreferredLane string   `json:"preferred_lane"`
	ExcludedLanes []string `json:"excluded_lanes"`
	ExcludedTypes []string `json:"excluded_types"`
	FallbackMode  string   `json:"fallback_mode"`
	// Role partitions task types between the chat-bound Supervisor pool and the
	// small-task Worker pool. Empty stays unrestricted for callers that run no
	// role-partitioned pool.
	Role string `json:"role"`
	// ProjectScoped is what separates "no project is open" from "this caller
	// cannot scope by project"; an empty OpenProjects cannot express both.
	ProjectScoped bool     `json:"project_scoped"`
	OpenProjects  []string `json:"open_projects"`
}

func (a *routes) enqueueChatAgentTask(w http.ResponseWriter, r *http.Request) {
	var task session.ChatAgentTask
	if !response.Decode(w, r, &task) {
		return
	}
	saved, err := a.store.EnqueueChatAgentTask(task)
	if err != nil {
		WriteError(w, err)
		return
	}
	response.JSON(w, http.StatusOK, saved)
}

func (a *routes) listChatAgentTasks(w http.ResponseWriter, r *http.Request) {
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	active := strings.TrimSpace(r.URL.Query().Get("active"))
	items, err := a.store.ListChatAgentTasks(session.ChatAgentTaskFilter{
		ProjectID: r.URL.Query().Get("project_id"),
		ChatID:    r.URL.Query().Get("chat_id"), RequestID: r.URL.Query().Get("request_id"),
		Status: r.URL.Query().Get("status"), ActiveOnly: active == "1" || strings.EqualFold(active, "true"), Limit: limit,
	})
	if err != nil {
		WriteError(w, err)
		return
	}
	if items == nil {
		items = []session.ChatAgentTask{}
	}
	response.JSON(w, http.StatusOK, map[string]any{"tasks": items})
}

// chatAgentTaskSummary reports queue depth as an aggregate.
//
// The runtime view used to derive its counters by listing tasks and counting
// them in the client, which silently stops being true once the table outgrows
// the list window: that window is ordered oldest-first, so it fills with
// completed history and hides the live queue. Counting in the store is exact
// regardless of table size.
//
// `project_id` scopes every counter to one project so a project-scoped panel's
// totals describe the same queue as its cards; omitting it reports the whole
// account-wide queue, which is what the global runtime diagnostics read.
func (a *routes) chatAgentTaskSummary(w http.ResponseWriter, r *http.Request) {
	summary, err := a.store.ChatAgentQueueSummary(r.URL.Query().Get("project_id"))
	if err != nil {
		WriteError(w, err)
		return
	}
	if summary.Counts == nil {
		summary.Counts = map[string]int{}
	}
	response.JSON(w, http.StatusOK, summary)
}

func (a *routes) assignChatAgentTask(w http.ResponseWriter, r *http.Request) {
	var body struct {
		WorkerID    string `json:"worker_id"`
		KeepFlowing bool   `json:"keep_flowing"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	task, err := a.store.AssignChatAgentTask(r.PathValue("id"), body.WorkerID, body.KeepFlowing)
	if err != nil {
		WriteError(w, err)
		return
	}
	writeChatAgentTask(w, r, task)
}
