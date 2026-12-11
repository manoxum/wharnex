package browsertasks

import (
	"encoding/json"
	"net/http"

	"kernl.local/harness/backend/internal/transport/httpapi/response"
)

func (a *routes) checkpointChatAgentTask(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Owner   string          `json:"owner"`
		Payload json.RawMessage `json:"payload"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	task, err := a.store.CheckpointChatAgentTask(r.PathValue("id"), body.Owner, body.Payload)
	if err != nil {
		WriteError(w, err)
		return
	}
	response.JSON(w, http.StatusOK, task)
}
