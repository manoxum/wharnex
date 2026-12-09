package knowledge

import (
	"net/http"

	"kernl.local/harness/backend/internal/transport/httpapi/response"
)

func (a *routes) knowledgeSharing(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Enabled bool `json:"enabled"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	item, err := a.service.SetKnowledgeSharingEnabled(r.PathValue("id"), body.Enabled)
	if err != nil {
		response.Error(w, http.StatusBadRequest, "knowledge_sharing_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, item)
}
