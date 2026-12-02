package httpapi

import (
	"encoding/base64"
	"encoding/json"
	"kernl.local/harness/backend/internal/clitranscript"
	"net/http"

	"kernl.local/harness/backend/internal/app"
)

// cliAttachmentRequestLimit covers the base64 form of the largest accepted file plus the envelope.
const cliAttachmentRequestLimit = app.MaxCLIAttachmentBytes*4/3 + 4096

// cliAttachment stores a file pasted into a CLI engine chat and returns the absolute path the CLI reads (adr/ADR-0100).
func (a *API) cliAttachment(w http.ResponseWriter, r *http.Request) {
	var body struct {
		ChatID        string `json:"chat_id"`
		Name          string `json:"name"`
		ContentBase64 string `json:"content_base64"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, cliAttachmentRequestLimit)).Decode(&body); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_json", err.Error())
		return
	}
	data, err := base64.StdEncoding.DecodeString(body.ContentBase64)
	if err != nil {
		writeError(w, http.StatusBadRequest, "invalid_attachment", "content_base64 is not valid base64")
		return
	}
	path, err := a.service.SaveCLIAttachment(r.PathValue("id"), body.ChatID, body.Name, data)
	if err != nil {
		writeError(w, http.StatusBadRequest, "cli_attachment_failed", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"path": path})
}

// cliTranscript returns the CLI engine's own recorded conversation for a context transfer (adr/ADR-0100).
func (a *API) cliTranscript(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	messages, subagents, err := a.service.CLITranscript(r.PathValue("id"), query.Get("engine"), query.Get("account"), query.Get("session_id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "cli_transcript_failed", err.Error())
		return
	}
	if messages == nil {
		messages = []clitranscript.Message{}
	}
	if subagents == nil {
		subagents = []clitranscript.Subagent{}
	}
	writeJSON(w, http.StatusOK, map[string]any{"messages": messages, "subagents": subagents})
}

// cliUsage reports a CLI chat's context usage and prompt-cache lifetime; `usage` is null until the CLI has answered once.
func (a *API) cliUsage(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	usage, err := a.service.CLIUsage(r.PathValue("id"), query.Get("engine"), query.Get("account"), query.Get("session_id"))
	if err != nil {
		writeError(w, http.StatusBadRequest, "cli_usage_failed", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"usage": usage})
}

// registerCLIRoutes keeps the human CLI surface separate from protocol execution.
func (a *API) registerCLIRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/sessions/{id}/cli-attachments", a.cliAttachment)
	mux.HandleFunc("GET /api/sessions/{id}/cli-transcript", a.cliTranscript)
	mux.HandleFunc("GET /api/sessions/{id}/cli-usage", a.cliUsage)
	mux.HandleFunc("POST /api/sessions/{id}/cli-account-transfer", a.cliAccountTransfer)
}

func (a *API) cliAccountTransfer(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Engine    string `json:"engine"`
		From      string `json:"from"`
		To        string `json:"to"`
		SessionID string `json:"session_id"`
		Confirmed bool   `json:"human_confirmed"`
	}
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 2048))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&body); err != nil {
		writeError(w, http.StatusBadRequest, "invalid_json", "Invalid CLI account transfer")
		return
	}
	if !body.Confirmed {
		writeError(w, http.StatusBadRequest, "human_confirmation_required", "CLI account transfer requires an explicit human action")
		return
	}
	id, err := a.service.TransferCLIAccount(r.PathValue("id"), body.Engine, body.From, body.To, body.SessionID)
	if err != nil {
		writeError(w, http.StatusBadRequest, "cli_account_transfer_failed", err.Error())
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"session_id": id})
}
