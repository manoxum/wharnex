package runtimewiring

import (
	"kernl.local/harness/backend/internal/app"
	"kernl.local/harness/backend/internal/gitops/hostbridge"
	"kernl.local/harness/backend/internal/pendingcommit"
)

// ConfigureGit wires host capabilities only at command startup.
func ConfigureGit(service *app.Service, settingsFile, pendingCommitsFile string) {
	service.SetGitTransport(hostbridge.Transport{})
	service.SetGitSurface(settingsFile, pendingcommit.NewStore(pendingCommitsFile))
}
