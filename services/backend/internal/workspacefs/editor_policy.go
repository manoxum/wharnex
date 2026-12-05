package workspacefs

import (
	"context"
	"kernl.local/harness/backend/internal/contextbundle"
	"kernl.local/harness/backend/internal/hostrepo"
	"path"
	"strings"
	"time"
)

type editorPolicy struct {
	root                   string
	patterns, repositories []string
	loaded                 bool
}

func newEditorPolicy(root string) *editorPolicy {
	return &editorPolicy{root: root, patterns: contextbundle.LoadIgnorePatterns(root)}
}
func (p *editorPolicy) excluded(rel string, directory, environment bool) bool {
	blocked := contextbundle.ShouldIgnoreWithPatterns(rel, directory, p.patterns)
	if environment {
		blocked = contextbundle.ShouldIgnoreEditorPath(rel, directory, p.patterns)
	}
	for parent := path.Dir(rel); parent != "." && parent != "/"; parent = path.Dir(parent) {
		if contextbundle.ShouldIgnoreWithPatterns(parent, true, p.patterns) {
			blocked = true
			break
		}
	}
	if !blocked {
		return false
	}
	if !strings.Contains("/"+strings.ToLower(rel)+"/", "/vendor/") {
		return true
	}
	if !p.loaded {
		p.loaded = true
		ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
		defer cancel()
		units, err := hostrepo.InspectUnits(ctx, p.root)
		if err == nil {
			for _, unit := range units.List {
				if unit.Depth > 0 && unit.Integrable() {
					p.repositories = append(p.repositories, unit.Path)
				}
			}
		}
	}
	for _, repository := range p.repositories {
		if rel == repository || strings.HasPrefix(rel, repository+"/") || directory && strings.HasPrefix(repository, rel+"/") {
			return contextbundle.ShouldIgnoreEditorRepositoryPath(rel, directory, p.patterns, repository, environment)
		}
	}
	return true
}
