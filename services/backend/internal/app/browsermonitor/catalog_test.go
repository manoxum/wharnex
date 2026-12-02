package browsermonitor

import (
	"testing"
	"time"

	"kernl.local/harness/backend/internal/domain"
)

func TestBuildIncludesCreatedSupervisorAndWorkerChats(t *testing.T) {
	now := time.Now().UTC()
	workspace := []domain.WorkspaceChat{{ID: "chat-1", ProjectPath: "/work", SessionID: "ses-1", Title: "Implementar painel", ChatGPTURL: "https://chatgpt.com/c/supervisor-id?private=1", CreatedAt: now}}
	chats := Build(workspace)
	if len(chats) != 1 {
		t.Fatalf("chats=%#v", chats)
	}
	if chats[0].Title != "Implementar painel" || chats[0].URL != "https://chatgpt.com/c/supervisor-id" {
		t.Fatalf("workspace=%#v", chats[0])
	}
}

func TestBuildRejectsNonConversationURLs(t *testing.T) {
	chats := Build([]domain.WorkspaceChat{{ID: "chat", ChatGPTURL: "https://evil.example/c/private"}})
	if len(chats) != 0 {
		t.Fatalf("unsafe chats=%#v", chats)
	}
	if ConversationURL("https://chatgpt.com.evil/c/id") != "" || ConversationURL("https://chatgpt.com/c/id/extra") != "" {
		t.Fatal("accepted non-canonical URL")
	}
}

func TestConversationURLCanonicalizesProjectConversation(t *testing.T) {
	got := ConversationURL("https://chatgpt.com/g/g-p-team-project/c/conversation-123?model=auto")
	if got != "https://chatgpt.com/c/conversation-123" {
		t.Fatalf("project conversation=%q", got)
	}
	if ConversationURL("https://chatgpt.com/g/other/c/conversation-123") != "" {
		t.Fatal("accepted non-project conversation path")
	}
}
