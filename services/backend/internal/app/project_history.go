package app

import (
	"os"
	"time"

	"kernl.local/harness/backend/internal/domain"
	"kernl.local/harness/backend/internal/projectcatalog"
)

// RememberProjectOpened makes a Desktop-open event durable independently from
// chats, sessions and storage usage. A project does not need to have executed
// anything to remain discoverable by Wharnex Remote later.
func (s *Service) RememberProjectOpened(projectPath string) error {
	project, err := normalizeProjectPath(projectPath)
	if err != nil {
		return err
	}
	if err := s.store.RememberKnownProject(project, time.Now().UTC()); err != nil {
		return err
	}
	return s.store.RestoreProject(project)
}

// ForgetProject removes a project from every project list until it is opened
// again. It never deletes the folder or its Wharnex records.
func (s *Service) ForgetProject(projectPath string) error {
	project, err := normalizeProjectPath(projectPath)
	if err != nil {
		return err
	}
	return s.store.ForgetProject(project, time.Now().UTC())
}

// ProjectHistory is the durable Desktop project catalog used by remote clients.
// It intentionally does not require a session because history must include
// projects that were merely opened and then closed. Projects the operator
// removed, and projects whose folder no longer exists, are left out.
func (s *Service) ProjectHistory() ([]domain.KnownProjectRef, error) {
	known, err := s.store.ProjectHistory()
	if err != nil {
		return nil, err
	}
	forgotten, err := s.store.ForgottenProjects()
	if err != nil {
		return nil, err
	}
	home, _ := os.UserHomeDir()
	projects := make([]domain.KnownProjectRef, 0, len(known))
	for _, project := range known {
		if forgotten[project.ProjectPath] || projectcatalog.FolderRemoved(home, project.ProjectPath) {
			continue
		}
		projects = append(projects, domain.KnownProjectRef{
			Name:        project.Name,
			ProjectPath: project.ProjectPath,
			Open:        project.Open,
		})
	}
	return projects, nil
}
