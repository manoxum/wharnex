package remotedesk

import (
	"net/http"
	"strings"

	"kernl.local/harness/backend/internal/transport/httpapi/response"
)

func (a *routes) controlTunnel(w http.ResponseWriter, r *http.Request) {
	var body struct {
		InstanceID string `json:"instance_id"`
		Action     string `json:"action"`
	}
	if !response.Decode(w, r, &body) {
		return
	}
	instanceID := strings.TrimSpace(body.InstanceID)
	action := strings.ToLower(strings.TrimSpace(body.Action))
	if instanceID == "" || (action != "pause" && action != "stop" && action != "resume") {
		response.Error(w, http.StatusBadRequest, "tunnel_control_invalid", "instance_id and an action of pause, stop, or resume are required")
		return
	}
	if err := a.service.ControlRemoteInput(r.Context(), instanceID, action); err != nil {
		response.Error(w, http.StatusBadRequest, "tunnel_control_failed", err.Error())
		return
	}
	response.JSON(w, http.StatusOK, map[string]any{"instance_id": instanceID, "action": action, "remote_input": a.service.RemoteInputStatus()})
}
