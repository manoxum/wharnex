// Package branchinventory lists the local branches under one name prefix in
// every integrable repository of several projects, for the startup sweep of
// orphaned integration branches.
//
// The sweep runs before the backend serves, so it is on the path of every
// self-evolution activation. Projects are inventoried in parallel, and only
// the two facts the sweep decides on are read (name and whether checked out):
// the general branch listing also computes upstream ahead/behind counts and
// counterparts, which cost a Git child each per branch.
package branchinventory

import (
	"context"
	"fmt"
	"os"
	"strings"
	"sync"

	"kernl.local/harness/backend/internal/gitops"
	"kernl.local/harness/backend/internal/hostrepo"
)

// Workers bounds the projects inspected at once.
const Workers = 8

// Branch is one local branch under the requested prefix.
type Branch struct {
	Name    string
	Current bool
}

// Repository is one integrable unit of a project.
type Repository struct {
	Root     string
	Label    string
	Branches []Branch
	Err      error
}

// Project is the inventory of one project root, in input order.
type Project struct {
	Path         string
	Missing      bool
	Err          error
	Repositories []Repository
}

// Collect inventories every project; results keep the order of paths.
func Collect(ctx context.Context, paths []string, prefix string) []Project {
	projects := make([]Project, len(paths))
	slots := make(chan struct{}, Workers)
	var wait sync.WaitGroup
	for index, path := range paths {
		wait.Add(1)
		slots <- struct{}{}
		go func() {
			defer func() { <-slots; wait.Done() }()
			projects[index] = inspectProject(ctx, path, prefix)
		}()
	}
	wait.Wait()
	return projects
}

func inspectProject(ctx context.Context, path, prefix string) Project {
	project := Project{Path: path}
	if _, err := os.Stat(path); err != nil && os.IsNotExist(err) {
		project.Missing = true
		return project
	}
	units, err := hostrepo.InspectUnits(ctx, path)
	if err != nil {
		project.Err = err
		return project
	}
	for _, unit := range units.List {
		if !unit.Integrable() {
			continue
		}
		branches, err := Local(ctx, unit.Root, prefix)
		project.Repositories = append(project.Repositories, Repository{Root: unit.Root, Label: unit.Label(), Branches: branches, Err: err})
	}
	return project
}

// Local lists the local branches of root whose names start with prefix.
func Local(ctx context.Context, root, prefix string) ([]Branch, error) {
	// A pattern matches a ref literally up to a slash, so list the namespace
	// directory that holds the prefix and filter the rest here.
	namespace := "refs/heads/"
	if slash := strings.LastIndex(prefix, "/"); slash >= 0 {
		namespace += prefix[:slash+1]
	}
	output, err := gitops.Output(ctx, root, "for-each-ref", "--format=%(HEAD)%09%(refname)", namespace)
	if err != nil {
		return nil, fmt.Errorf("list branches: %w", err)
	}
	var branches []Branch
	for _, line := range strings.Split(output, "\n") {
		head, ref, found := strings.Cut(line, "\t")
		name := strings.TrimPrefix(ref, "refs/heads/")
		if !found || name == ref || !strings.HasPrefix(name, prefix) {
			continue
		}
		branches = append(branches, Branch{Name: name, Current: strings.TrimSpace(head) == "*"})
	}
	return branches, nil
}
