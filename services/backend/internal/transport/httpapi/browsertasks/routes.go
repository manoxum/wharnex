package browsertasks

import (
	"net/http"

	"kernl.local/harness/backend/internal/session"
)

type lifecycle interface{ HandleChatAgentTaskTerminal(session.ChatAgentTask) }
type routes struct {
	store   *session.Store
	service lifecycle
}

// Register composes browser task lifecycle routes; lease claims retain their separate approval boundary.
func Register(mux *http.ServeMux, store *session.Store, service lifecycle) {
	a := &routes{store: store, service: service}
	mux.HandleFunc("GET /api/chat-agent/provider", a.chatAgentProviderState)
	mux.HandleFunc("PUT /api/chat-agent/provider", a.updateChatAgentProviderState)
	mux.HandleFunc("POST /api/chat-agent/provider/rate-limit", a.recordChatAgentRateLimit)
	mux.HandleFunc("POST /api/chat-agent/provider/valid-bundle", a.recordChatAgentValidBundle)
	mux.HandleFunc("GET /api/tasks", a.listUnifiedTasks)
	mux.HandleFunc("POST /api/chat-agent/tasks", a.enqueueChatAgentTask)
	mux.HandleFunc("GET /api/chat-agent/tasks", a.listChatAgentTasks)
	mux.HandleFunc("GET /api/chat-agent/tasks/summary", a.chatAgentTaskSummary)
	mux.HandleFunc("POST /api/chat-agent/tasks/{id}/assign", a.assignChatAgentTask)
	mux.HandleFunc("POST /api/chat-agent/tasks/cancel-lineage", a.cancelChatAgentLineage)
	mux.HandleFunc("POST /api/chat-agent/tasks/{id}/start", a.startChatAgentTask)
	mux.HandleFunc("POST /api/chat-agent/tasks/{id}/heartbeat", a.heartbeatChatAgentTask)
	mux.HandleFunc("POST /api/chat-agent/tasks/{id}/checkpoint", a.checkpointChatAgentTask)
	mux.HandleFunc("POST /api/chat-agent/tasks/{id}/wait", a.waitChatAgentTask)
	mux.HandleFunc("POST /api/chat-agent/tasks/{id}/complete", a.completeChatAgentTask)
	mux.HandleFunc("POST /api/chat-agent/tasks/{id}/fail", a.failChatAgentTask)
	mux.HandleFunc("POST /api/chat-agent/tasks/{id}/attention", a.attentionChatAgentTask)
	mux.HandleFunc("POST /api/chat-agent/tasks/{id}/events", a.recordChatAgentTaskEvent)
	mux.HandleFunc("GET /api/chat-agent/tasks/{id}/events", a.listChatAgentTaskEventsByTask)
	mux.HandleFunc("GET /api/chat-agent/tasks/events", a.listChatAgentTaskEventsByRequest)
}
