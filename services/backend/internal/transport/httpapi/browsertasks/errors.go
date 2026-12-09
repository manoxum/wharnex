package browsertasks

import (
	"errors"
	"net/http"
	"strings"

	"kernl.local/harness/backend/internal/session"
	"kernl.local/harness/backend/internal/transport/httpapi/response"
)

func WriteError(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, session.ErrChatAgentTaskNotFound):
		response.Error(w, http.StatusNotFound, "chat_agent_task_not_found", err.Error())
	case errors.Is(err, session.ErrChatAgentLeaseOwner):
		response.Error(w, http.StatusConflict, "chat_agent_lease_conflict", err.Error())
	case errors.Is(err, session.ErrChatAgentTaskAssignment):
		response.Error(w, http.StatusConflict, "chat_agent_assignment_conflict", err.Error())
	case strings.Contains(err.Error(), "required"), strings.Contains(err.Error(), "unsupported"),
		strings.Contains(err.Error(), "must be"):
		response.Error(w, http.StatusBadRequest, "invalid_chat_agent_task", err.Error())
	default:
		response.Error(w, http.StatusInternalServerError, "chat_agent_task_failed", err.Error())
	}
}
