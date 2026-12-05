// Package projectlaunch mounts the local project entry flows.
package projectlaunch

import (
	"context"
	"encoding/json"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"time"

	"kernl.local/harness/backend/internal/projectconfig"
	"kernl.local/harness/backend/internal/projectlaunch/folders"
	"kernl.local/harness/backend/internal/projectlaunch/hostaccess"
	"kernl.local/harness/backend/internal/projectlaunch/identity"
)

type Provisioner interface {
	CreateProject(context.Context, string, string) (string, error)
	CloneProject(context.Context, string, string, string, ...identity.Account) (string, error)
}

func Mount(mux *http.ServeMux, service Provisioner) {
	mux.HandleFunc("POST /api/projects/create", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Parent string `json:"parent_path"`
			Name   string `json:"name"`
		}
		if !decode(w, r, &body) {
			return
		}
		root, err := service.CreateProject(r.Context(), body.Parent, body.Name)
		provision(w, root, err)
	})
	mux.HandleFunc("POST /api/projects/clone", func(w http.ResponseWriter, r *http.Request) {
		var body struct {
			Source    string            `json:"repository_url"`
			Parent    string            `json:"parent_path"`
			Directory string            `json:"directory"`
			Account   *identity.Account `json:"account,omitempty"`
		}
		if !decode(w, r, &body) {
			return
		}
		var selected []identity.Account
		if body.Account != nil {
			if !isLocal(r) {
				failure(w, 403, "GitHub account cloning requires the local interface")
				return
			}
			selected = append(selected, *body.Account)
		}
		root, err := service.CloneProject(r.Context(), body.Source, body.Parent, body.Directory, selected...)
		provision(w, root, err)
	})
	mux.HandleFunc("GET /api/projects/folders", local(func(w http.ResponseWriter, r *http.Request) {
		home, _ := os.UserHomeDir()
		result, err := folders.Browse(home, r.URL.Query().Get("path"))
		if err != nil {
			failure(w, 400, err.Error())
			return
		}
		reply(w, 200, result)
	}))
	mux.HandleFunc("GET /api/projects/git-accounts", local(func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 20*time.Second)
		defer cancel()
		result, err := hostaccess.Accounts(ctx)
		if err != nil {
			failure(w, 502, err.Error())
			return
		}
		reply(w, 200, result)
	}))
	mux.HandleFunc("GET /api/projects/git-repositories", local(func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 25*time.Second)
		defer cancel()
		page, _ := strconv.Atoi(r.URL.Query().Get("page"))
		if page == 0 {
			page = 1
		}
		result, err := hostaccess.Repositories(ctx, identity.Account{Host: r.URL.Query().Get("host"), Login: r.URL.Query().Get("login")}, page)
		if err != nil {
			failure(w, 400, err.Error())
			return
		}
		reply(w, 200, map[string]any{"items": result, "has_more": len(result) == 30})
	}))
}
func local(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		// Folder paths and host identities are available only in the local UI.
		if !isLocal(r) {
			failure(w, 403, "this action requires the local Wharnex interface")
			return
		}
		next(w, r)
	}
}
func isLocal(r *http.Request) bool {
	if r.Header.Get("X-Wharnex-Remote") == "1" {
		return false
	}
	origin := r.Header.Get("Origin")
	if origin == "" {
		return true
	}
	parsed, err := url.Parse(origin)
	return err == nil && (parsed.Scheme == "http" || parsed.Scheme == "https") && (parsed.Host == r.Host || parsed.Hostname() == "localhost" || parsed.Hostname() == "127.0.0.1" || parsed.Hostname() == "::1")
}
func decode(w http.ResponseWriter, r *http.Request, value any) bool {
	decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16<<10))
	decoder.DisallowUnknownFields()
	if decoder.Decode(value) != nil {
		failure(w, 400, "invalid project request")
		return false
	}
	return true
}
func provision(w http.ResponseWriter, root string, err error) {
	if err != nil {
		failure(w, 400, err.Error())
		return
	}
	reply(w, 201, map[string]any{"project_path": root, "config_file": projectconfig.FileName, "submodules": "recursive"})
}
func reply(w http.ResponseWriter, status int, value any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(value)
}
func failure(w http.ResponseWriter, status int, message string) {
	reply(w, status, map[string]any{"error": map[string]string{"code": "project_launch_failed", "message": message}})
}
