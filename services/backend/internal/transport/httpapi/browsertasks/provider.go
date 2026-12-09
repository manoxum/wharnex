package browsertasks

import (
	"net/http"
	"time"

	"kernl.local/harness/backend/internal/transport/httpapi/response"
)

func (a *routes) chatAgentProviderState(w http.ResponseWriter, _ *http.Request) {
	state, err := a.store.ChatAgentProviderState()
	if err != nil {
		WriteError(w, err)
		return
	}
	response.JSON(w, http.StatusOK, state)
}

func (a *routes) updateChatAgentProviderState(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Paused      bool       `json:"paused"`
		PausedUntil *time.Time `json:"paused_until"`
		Reason      string     `json:"reason"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	state, err := a.store.SetChatAgentProviderPause(body.Paused, body.PausedUntil, body.Reason)
	if err != nil {
		WriteError(w, err)
		return
	}
	response.JSON(w, http.StatusOK, state)
}

func (a *routes) recordChatAgentRateLimit(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Source          string `json:"source"`
		Kind            string `json:"kind"`
		CooldownSeconds int64  `json:"cooldown_seconds"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	state, err := a.store.RecordChatAgentRateLimit(body.Source, body.Kind, time.Duration(body.CooldownSeconds)*time.Second)
	if err != nil {
		WriteError(w, err)
		return
	}
	response.JSON(w, http.StatusOK, state)
}

func (a *routes) recordChatAgentValidBundle(w http.ResponseWriter, r *http.Request) {
	var body struct {
		RequestID      string `json:"request_id"`
		ConversationID string `json:"conversation_id"`
		DurationMS     int64  `json:"duration_ms"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	state, err := a.store.RecordChatAgentValidBundle(
		body.RequestID, body.ConversationID, time.Duration(body.DurationMS)*time.Millisecond,
	)
	if err != nil {
		WriteError(w, err)
		return
	}
	response.JSON(w, http.StatusOK, state)
}
