package contracts

type Workspace struct {
	Path       string
	SourcePath string
	// ProjectPath is the canonical project this workspace belongs to. It equals
	// SourcePath for an ordinary execution and differs when the tree came from
	// an extracted immutable request base, which is exactly when project-scoped
	// resources must NOT follow the executed tree.
	ProjectPath       string
	GoModuleCachePath string
}
