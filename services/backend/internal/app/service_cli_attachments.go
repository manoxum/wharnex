package app

import (
	"errors"
	"fmt"
	"kernl.local/harness/backend/internal/clisession"
	"kernl.local/harness/backend/internal/clitranscript"
	"kernl.local/harness/backend/internal/projectstate"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"time"
)

// MaxCLIAttachmentBytes bounds one file handed to a CLI engine chat (adr/ADR-0100).
const MaxCLIAttachmentBytes = 25 << 20

const cliAttachmentsDir = "cli-attachments"

var (
	cliAttachmentChatPattern = regexp.MustCompile(`^[A-Za-z0-9_-]{1,80}$`)
	cliAttachmentUnsafeRunes = regexp.MustCompile(`[^A-Za-z0-9._ -]+`)
)

// SaveCLIAttachment stores one pasted or attached file under the project's runtime-owned
// `~/.wharnex/<project>/cli-attachments/<chat>/` and returns its absolute path, so a CLI engine running in the
// project's terminal can read it. Only a sanitised base name is used and every directory on the
// way must be a real directory, so a name or a symlink cannot place the file elsewhere.
func (s *Service) SaveCLIAttachment(sessionID, chatID, name string, data []byte) (string, error) {
	item, err := s.store.Get(sessionID)
	if err != nil {
		return "", err
	}
	return writeCLIAttachment(item.ProjectPath, chatID, name, data)
}

func writeCLIAttachment(projectPath, chatID, name string, data []byte) (string, error) {
	if !cliAttachmentChatPattern.MatchString(chatID) {
		return "", errors.New("invalid chat id")
	}
	if len(data) == 0 {
		return "", errors.New("attachment is empty")
	}
	if len(data) > MaxCLIAttachmentBytes {
		return "", fmt.Errorf("attachment exceeds %d bytes", MaxCLIAttachmentBytes)
	}
	root, err := projectstate.Ensure(projectPath)
	if err != nil {
		return "", err
	}
	dir := root
	for _, part := range append(strings.Split(cliAttachmentsDir, "/"), chatID) {
		dir = filepath.Join(dir, part)
		if info, statErr := os.Lstat(dir); statErr == nil {
			if !info.IsDir() {
				return "", errors.New("attachment directory is not a plain directory")
			}
		} else if os.IsNotExist(statErr) {
			if err := os.Mkdir(dir, 0o700); err != nil {
				return "", err
			}
		} else {
			return "", statErr
		}
	}
	target := filepath.Join(dir, fmt.Sprintf("%s-%s", time.Now().UTC().Format("20060102-150405.000"), cliAttachmentFileName(name)))
	file, err := os.OpenFile(target, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600)
	if err != nil {
		return "", err
	}
	if _, err := file.Write(data); err != nil {
		_ = file.Close()
		_ = os.Remove(target)
		return "", err
	}
	if err := file.Close(); err != nil {
		return "", err
	}
	return target, nil
}

func cliAttachmentFileName(name string) string {
	base := filepath.Base(strings.ReplaceAll(strings.TrimSpace(name), "\\", "/"))
	base = strings.Trim(cliAttachmentUnsafeRunes.ReplaceAllString(base, "_"), ". ")
	if base == "" {
		return "attachment"
	}
	if len(base) > 120 {
		base = base[len(base)-120:]
	}
	return base
}

// CLITranscript returns what a chat's CLI engine recorded in its own session files, subagents included, for context transfers (adr/ADR-0100).
func (s *Service) CLITranscript(sessionID, engine, account, cliSessionID string) ([]clitranscript.Message, []clitranscript.Subagent, error) {
	item, err := s.store.Get(sessionID)
	if err != nil {
		return nil, nil, err
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return nil, nil, err
	}
	if account == "" {
		account = "default"
	}
	projectPath, err := filepath.EvalSymlinks(item.ProjectPath)
	if err != nil {
		projectPath = item.ProjectPath
	}
	messages, err := clitranscript.Read(home, engine, account, cliSessionID, projectPath)
	if err != nil {
		return nil, nil, err
	}
	subagents, err := clitranscript.ReadSubagents(home, engine, account, cliSessionID, projectPath)
	return messages, subagents, err
}

// CLIUsage returns the context-window and prompt-cache state a chat's CLI engine recorded in its session files (adr/ADR-0100).
func (s *Service) CLIUsage(sessionID, engine, account, cliSessionID string) (*clitranscript.Usage, error) {
	item, err := s.store.Get(sessionID)
	if err != nil {
		return nil, err
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return nil, err
	}
	if account == "" {
		account = "default"
	}
	projectPath, err := filepath.EvalSymlinks(item.ProjectPath)
	if err != nil {
		projectPath = item.ProjectPath
	}
	return clitranscript.ReadUsage(home, engine, account, cliSessionID, projectPath)
}

// TransferCLIAccount is an explicit human chat action, separate from planner execution.
func (s *Service) TransferCLIAccount(sessionID, engine, from, to, cliSessionID string) (string, error) {
	item, err := s.store.Get(sessionID)
	if err != nil {
		return "", err
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	project, err := filepath.EvalSymlinks(item.ProjectPath)
	if err != nil {
		return "", err
	}
	return clisession.Transfer(home, engine, from, to, cliSessionID, project)
}
