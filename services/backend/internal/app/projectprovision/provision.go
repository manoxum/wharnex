// Package projectprovision owns initialization after project creation or clone.
package projectprovision

import (
	"context"
	"fmt"
	"os"

	"kernl.local/harness/backend/internal/projectchangelog"
	"kernl.local/harness/backend/internal/projectconfig"
	"kernl.local/harness/backend/internal/projectgit"
	"kernl.local/harness/backend/internal/projectlaunch/identity"
)

func Create(ctx context.Context, parent, name string, version func(string) error) (string, error) {
	root, err := projectgit.Create(ctx, parent, name)
	if err != nil {
		return "", err
	}
	if err = initialize(root, version); err != nil {
		_ = os.RemoveAll(root)
		return "", err
	}
	return root, nil
}
func Clone(ctx context.Context, source, parent, directory string, version func(string) error, account ...identity.Account) (string, error) {
	root, err := projectgit.Clone(ctx, source, parent, directory, account...)
	if err != nil {
		return "", err
	}
	if err = initialize(root, version); err != nil {
		return "", err
	}
	return root, nil
}
func initialize(root string, version func(string) error) error {
	if err := version(root); err != nil {
		return fmt.Errorf("create project VERSION: %w", err)
	}
	if _, _, err := projectconfig.Ensure(root); err != nil {
		return fmt.Errorf("create %s: %w", projectconfig.FileName, err)
	}
	if _, err := projectchangelog.Ensure(root); err != nil {
		return fmt.Errorf("create %s: %w", projectchangelog.FileName, err)
	}
	return nil
}
