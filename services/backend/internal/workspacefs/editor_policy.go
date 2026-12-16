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
	generated              []string
}

func newEditorPolicy(root string) *editorPolicy {
	return &editorPolicy{root: root, patterns: contextbundle.LoadIgnorePatterns(root)}
}

// editorGeneratedDirectories are the generated outputs the human editor may
// reveal. Reads/saves and deletion use this projection; create, rename and copy
// keep the stricter policy. Explicit ignores and protected paths still win.
var editorGeneratedDirectories = []string{"dist", "build", "coverage", ".next", ".vite"}

func newGeneratedEditorPolicy(root string) *editorPolicy {
	policy := newEditorPolicy(root)
	policy.generated = editorGeneratedDirectories
	return policy
}

// deleteExcluded applies the generated projection for deletion but, unlike
// editor reads, keeps protected names (environment files, credentials, keys)
// undeletable inside generated output.
func (p *editorPolicy) deleteExcluded(rel string, directory bool) bool {
	if p.excluded(rel, directory, false) {
		return true
	}
	if len(p.generated) == 0 || !hasGeneratedDirectory(rel, directory, p.generated) {
		return false
	}
	parts := strings.Split(rel, "/")
	for i, part := range parts {
		if i == len(parts)-1 && !directory {
			break
		}
		for _, name := range p.generated {
			if strings.EqualFold(part, name) {
				parts[i] = "wharnex-generated-output"
			}
		}
	}
	return contextbundle.ShouldIgnoreWithPatterns(strings.Join(parts, "/"), directory, nil)
}

func (p *editorPolicy) excluded(rel string, directory, environment bool) bool {
	if len(p.generated) > 0 && hasGeneratedDirectory(rel, directory, p.generated) {
		return contextbundle.ShouldIgnoreEditorGeneratedPath(rel, directory, p.patterns, p.generated)
	}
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

func hasGeneratedDirectory(rel string, directory bool, visible []string) bool {
	parts := strings.Split(rel, "/")
	if !directory {
		parts = parts[:len(parts)-1]
	}
	for _, part := range parts {
		for _, name := range visible {
			if strings.EqualFold(part, name) {
				return true
			}
		}
	}
	return false
}
