package main

import (
	"log"
	"path/filepath"
	"time"

	"kernl.local/harness/backend/internal/app/workspaceediting"
	"kernl.local/harness/backend/internal/editorhistory"
	"kernl.local/harness/backend/internal/session"
)

func configureEditorHistory(stateFile string, sessions *session.Store) (*workspaceediting.History, func()) {
	if stateFile == "" {
		return nil, func() {}
	}
	store := editorhistory.New(filepath.Join(filepath.Dir(stateFile), "editor-history"))
	history := workspaceediting.NewHistory(store, sessions.Get)
	stop, done := make(chan struct{}), make(chan struct{})
	go func() {
		defer close(done)
		ticker := time.NewTicker(time.Hour)
		defer ticker.Stop()
		for {
			if err := store.Sweep(); err != nil {
				log.Print("editor history retention sweep failed")
			}
			select {
			case <-stop:
				return
			case <-ticker.C:
			}
		}
	}()
	return history, func() {
		close(stop)
		<-done
	}
}
