package browsermonitor

import (
	"net/url"
	"regexp"
	"sort"
	"strings"

	"kernl.local/harness/backend/internal/domain"
)

var conversationID = regexp.MustCompile(`^[A-Za-z0-9-]{1,128}$`)

type Chat struct {
	Key         string `json:"key"`
	ProjectPath string `json:"project_path"`
	ChatID      string `json:"chat_id"`
	SessionID   string `json:"session_id,omitempty"`
	Title       string `json:"title"`
	URL         string `json:"url"`
	Kind        string `json:"kind"`
	Archived    bool   `json:"archived,omitempty"`
}

// ConversationURL accepts only the provider's concrete conversation address.
func ConversationURL(raw string) string {
	parsed, err := url.Parse(strings.TrimSpace(raw))
	if err != nil || parsed.Scheme != "https" || parsed.Host != "chatgpt.com" || parsed.User != nil {
		return ""
	}
	parts := strings.Split(parsed.Path, "/")
	id := ""
	if len(parts) == 3 && parts[1] == "c" {
		id = parts[2]
	} else if len(parts) == 5 && parts[1] == "g" && strings.HasPrefix(parts[2], "g-p-") && parts[3] == "c" {
		id = parts[4]
	}
	if !conversationID.MatchString(id) {
		return ""
	}
	return "https://chatgpt.com/c/" + id
}

func URLForID(id string) string {
	if !conversationID.MatchString(id) {
		return ""
	}
	return "https://chatgpt.com/c/" + id
}

func Build(workspace []domain.WorkspaceChat) []Chat {
	chats := make([]Chat, 0, len(workspace))
	for _, item := range workspace {
		address := ConversationURL(item.ChatGPTURL)
		if address == "" {
			address = URLForID(item.ConversationID)
		}
		if address == "" {
			continue
		}
		title := strings.TrimSpace(item.Title)
		if title == "" {
			title = "Chat " + item.ID
		}
		chats = append(chats, Chat{Key: "workspace:" + item.ID, ProjectPath: item.ProjectPath, ChatID: item.ID, SessionID: item.SessionID, Title: title, URL: address, Kind: "workspace", Archived: item.Archived()})
	}
	sort.Slice(chats, func(i, j int) bool {
		return chats[i].ProjectPath < chats[j].ProjectPath || chats[i].ProjectPath == chats[j].ProjectPath && chats[i].Title < chats[j].Title
	})
	return chats
}
