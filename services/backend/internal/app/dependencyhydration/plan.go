package dependencyhydration

import (
	"path/filepath"
	"strings"

	"kernl.local/harness/backend/internal/domain"
)

// goDependencyHydrationTimeoutSeconds bounds the single network-approved
// `go mod download` operation injected by RetryDependencyNetwork.
const goDependencyHydrationTimeoutSeconds = 900

// goDependencyHydrationCommand is the single network-approved operation the
// SoT allows: it resolves modules into .kernl/go-mod inside the isolated
// sandbox workspace. Every other command in the plan keeps network=false and
// runs against that private cache with GOPROXY=off — see SANDBOX_MODEL.md.
// The `all` pattern is intentionally absent; see goModuleInventoryCommand in
// internal/sandbox/godependencies/go_module_download.go for why.
func goDependencyHydrationCommand(cwd string) domain.CommandSpec {
	return domain.CommandSpec{
		Argv:              []string{"go", "mod", "download"},
		Cwd:               cwd,
		TimeoutSeconds:    goDependencyHydrationTimeoutSeconds,
		Network:           true,
		ExpectedExitCodes: []int{0},
	}
}

// IsHydration recognizes the injected hydration command itself,
// so Inject never double-inserts it.
func IsHydration(command domain.CommandSpec) bool {
	return len(command.Argv) >= 3 &&
		strings.ToLower(filepath.Base(command.Argv[0])) == "go" &&
		strings.ToLower(command.Argv[1]) == "mod" &&
		strings.ToLower(command.Argv[2]) == "download"
}

// Contains reports whether a plan already carries a
// network-approved hydration operation.
func Contains(plan *domain.ExecutionPlan) bool {
	if plan == nil {
		return false
	}
	for _, op := range plan.Operations {
		if op.Type == "command" && op.Command.Network && IsHydration(op.Command) {
			return true
		}
	}
	return false
}

// clearGoDependencyNetwork normalizes a plan that may have been persisted by
// the previous (flipping) implementation of this recovery, which set
// Network=true directly on go build/test/vet/list commands. Every eligible
// command must run offline; only the injected hydration step gets network.
func clearGoDependencyNetwork(plan *domain.ExecutionPlan) {
	if plan == nil {
		return
	}
	for index := range plan.Operations {
		command := &plan.Operations[index].Command
		if isGoDependencyCommand(*command) && !IsHydration(*command) {
			command.Network = false
		}
	}
	for index := range plan.Verification {
		command := &plan.Verification[index]
		if isGoDependencyCommand(*command) && !IsHydration(*command) {
			command.Network = false
		}
	}
}

// goDependencyHydrationSite returns where the hydration operation must be
// inserted: immediately before the first eligible Go operation, or after
// every operation (index == len(plan.Operations)) when only Verification is
// eligible — the common shape of apply_patch operations plus go build/test
// verification, where hydration must run only after any go.mod patch lands.
func goDependencyHydrationSite(plan *domain.ExecutionPlan) (index int, cwd string, ok bool) {
	for i, op := range plan.Operations {
		if op.Type == "command" && isGoDependencyCommand(op.Command) {
			return i, op.Command.Cwd, true
		}
	}
	for _, command := range plan.Verification {
		if isGoDependencyCommand(command) {
			return len(plan.Operations), command.Cwd, true
		}
	}
	return 0, "", false
}

// Inject adds a single network-approved `go mod
// download` operation to a failed Protected plan, instead of granting network
// to the plan's own build/test/vet/list commands. It reports whether it
// changed the plan; a false return with a false Contains
// means no eligible Go dependency command exists in the plan at all.
func Inject(plan *domain.ExecutionPlan) bool {
	if plan == nil || Contains(plan) {
		return false
	}
	index, cwd, ok := goDependencyHydrationSite(plan)
	if !ok {
		return false
	}
	// Defensive normalization: a plan persisted by the previous flipping
	// implementation must not keep network on build/test/vet/list.
	clearGoDependencyNetwork(plan)
	op := domain.Operation{Type: "command", Command: goDependencyHydrationCommand(cwd)}
	plan.Operations = append(plan.Operations, domain.Operation{})
	copy(plan.Operations[index+1:], plan.Operations[index:])
	plan.Operations[index] = op
	return true
}

func isGoDependencyCommand(command domain.CommandSpec) bool {
	if len(command.Argv) < 2 || strings.ToLower(filepath.Base(command.Argv[0])) != "go" {
		return false
	}
	switch strings.ToLower(command.Argv[1]) {
	case "build", "test", "vet", "list":
		return true
	default:
		return false
	}
}
