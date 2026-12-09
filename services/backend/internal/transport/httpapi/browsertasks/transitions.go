package browsertasks

import (
	"encoding/json"
	"net/http"
	"time"

	"kernl.local/harness/backend/internal/session"
	"kernl.local/harness/backend/internal/transport/httpapi/response"
)

func (a *routes) startChatAgentTask(w http.ResponseWriter, r *http.Request) {
	a.chatAgentSimpleTransition(w, r, func(id, owner string) (session.ChatAgentTask, error) {
		return a.store.StartChatAgentTask(id, owner)
	})
}

func (a *routes) heartbeatChatAgentTask(w http.ResponseWriter, r *http.Request) {
	var body chatAgentLeaseRequest
	if !response.Decode(w, r, &body) {
		return
	}
	lease := time.Duration(body.LeaseSeconds) * time.Second
	if lease == 0 {
		lease = 45 * time.Second
	}
	task, err := a.store.HeartbeatChatAgentTask(r.PathValue("id"), body.Owner, lease)
	if err != nil {
		WriteError(w, err)
		return
	}
	writeChatAgentTask(w, r, task)
}

func (a *routes) waitChatAgentTask(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Owner     string    `json:"owner"`
		NotBefore time.Time `json:"not_before"`
		Error     string    `json:"error"`
		// Observation marks a lease that only watched healthy remote progress.
		// It returns the attempt the claim charged, so supervising a long but
		// healthy response cannot exhaust the budget meant for real attempts.
		Observation bool `json:"observation"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	task, err := a.store.WaitChatAgentTask(r.PathValue("id"), body.Owner, body.NotBefore, body.Error, body.Observation)
	if err != nil {
		WriteError(w, err)
		return
	}
	writeChatAgentTask(w, r, task)
}

func (a *routes) completeChatAgentTask(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 64<<20)
	var body struct {
		Owner   string          `json:"owner"`
		Payload json.RawMessage `json:"payload"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	var (
		task session.ChatAgentTask
		err  error
	)
	if len(body.Payload) > 0 && string(body.Payload) != "null" {
		task, err = a.store.CompleteChatAgentTaskWithPayload(r.PathValue("id"), body.Owner, body.Payload)
	} else {
		task, err = a.store.CompleteChatAgentTask(r.PathValue("id"), body.Owner)
	}
	if err != nil {
		WriteError(w, err)
		return
	}
	writeChatAgentTask(w, r, task)
}

func (a *routes) failChatAgentTask(w http.ResponseWriter, r *http.Request) {
	a.finishChatAgentTask(w, r, false)
}

func (a *routes) attentionChatAgentTask(w http.ResponseWriter, r *http.Request) {
	a.finishChatAgentTask(w, r, true)
}

func (a *routes) finishChatAgentTask(w http.ResponseWriter, r *http.Request, attention bool) {
	var body struct {
		Owner string `json:"owner"`
		Error string `json:"error"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	task, err := a.store.FailChatAgentTask(r.PathValue("id"), body.Owner, body.Error, attention)
	if err != nil {
		WriteError(w, err)
		return
	}
	if a.service != nil {
		a.service.HandleChatAgentTaskTerminal(task)
	}
	writeChatAgentTask(w, r, task)
}

func (a *routes) chatAgentSimpleTransition(
	w http.ResponseWriter,
	r *http.Request,
	run func(string, string) (session.ChatAgentTask, error),
) {
	var body struct {
		Owner string `json:"owner"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	task, err := run(r.PathValue("id"), body.Owner)
	if err != nil {
		WriteError(w, err)
		return
	}
	writeChatAgentTask(w, r, task)
}

func (a *routes) cancelChatAgentLineage(w http.ResponseWriter, r *http.Request) {
	var body struct {
		RootRequestID string `json:"root_request_id"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	count, err := a.store.CancelChatAgentLineage(body.RootRequestID)
	if err != nil {
		WriteError(w, err)
		return
	}
	response.JSON(w, http.StatusOK, map[string]any{"ok": true, "cancelled": count})
}
