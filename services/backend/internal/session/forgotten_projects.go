package session

import (
	"fmt"
	"maps"
	"path/filepath"
	"strings"
	"time"
)

// ForgetProject records that the operator removed projectPath from the project
// list. History is also derived from sessions, so deleting the known row alone
// would bring the project back on the next read. Nothing else is touched:
// chats, sessions, artifacts and the folder itself stay as they are.
func (s *Store) ForgetProject(projectPath string, at time.Time) error {
	projectPath, err := absoluteProjectPath(projectPath)
	if err != nil {
		return err
	}
	if s.db != nil {
		_, err := s.db.Exec(`INSERT INTO harness_forgotten_projects (project_path, forgotten_at) VALUES ($1,$2)
            ON CONFLICT (project_path) DO UPDATE SET forgotten_at=EXCLUDED.forgotten_at`, projectPath, at)
		return wrapPostgresError("forget project", err)
	}
	return s.updateForgottenFallback(func(forgotten map[string]time.Time) { forgotten[projectPath] = at })
}

// RestoreProject undoes ForgetProject when the project is opened again.
func (s *Store) RestoreProject(projectPath string) error {
	projectPath, err := absoluteProjectPath(projectPath)
	if err != nil {
		return err
	}
	if s.db != nil {
		_, err := s.db.Exec(`DELETE FROM harness_forgotten_projects WHERE project_path = $1`, projectPath)
		return wrapPostgresError("restore project", err)
	}
	return s.updateForgottenFallback(func(forgotten map[string]time.Time) { delete(forgotten, projectPath) })
}

// ForgottenProjects returns the paths currently removed from the project list.
func (s *Store) ForgottenProjects() (map[string]bool, error) {
	forgotten := make(map[string]bool)
	if s.db == nil {
		s.mu.Lock()
		defer s.mu.Unlock()
		for path := range s.forgottenProjects {
			forgotten[path] = true
		}
		return forgotten, nil
	}
	rows, err := s.db.Query(`SELECT project_path FROM harness_forgotten_projects`)
	if err != nil {
		return nil, wrapPostgresError("list forgotten projects", err)
	}
	defer rows.Close()
	for rows.Next() {
		var path string
		if err := rows.Scan(&path); err != nil {
			return nil, wrapPostgresError("scan forgotten project", err)
		}
		forgotten[path] = true
	}
	return forgotten, wrapPostgresError("iterate forgotten projects", rows.Err())
}

func (s *Store) updateForgottenFallback(change func(map[string]time.Time)) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	previous := s.forgottenProjects
	next := make(map[string]time.Time, len(previous)+1)
	maps.Copy(next, previous)
	change(next)
	s.forgottenProjects = next
	if err := s.persistLocked(); err != nil {
		s.forgottenProjects = previous
		return err
	}
	return nil
}

func absoluteProjectPath(projectPath string) (string, error) {
	projectPath = filepath.Clean(strings.TrimSpace(projectPath))
	if !filepath.IsAbs(projectPath) {
		return "", fmt.Errorf("project path must be absolute")
	}
	return projectPath, nil
}
