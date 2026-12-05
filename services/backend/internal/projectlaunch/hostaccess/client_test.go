package hostaccess

import (
	"context"
	"encoding/json"
	"net"
	"os"
	"path/filepath"
	"testing"

	"kernl.local/harness/backend/internal/gitops"
)

func TestAccountsUsesHostMetadataWithoutCredentialFields(t *testing.T) {
	directory, err := os.MkdirTemp("/tmp", "whx-")
	if err != nil {
		t.Fatal(err)
	}
	defer os.RemoveAll(directory)
	socket := filepath.Join(directory, "host-git.sock")
	listener, err := net.Listen("unix", socket)
	if err != nil {
		t.Fatal(err)
	}
	defer listener.Close()
	t.Setenv("HARNESS_HOST_GIT_SOCKET", socket)
	result := make(chan gitops.HostRequest, 1)
	go func() {
		conn, err := listener.Accept()
		if err != nil {
			return
		}
		defer conn.Close()
		var request gitops.HostRequest
		if json.NewDecoder(conn).Decode(&request) != nil {
			return
		}
		result <- request
		_ = json.NewEncoder(conn).Encode(gitops.HostResult{Output: `{"available":true,"accounts":[{"host":"github.com","login":"host-user","active":true,"state":"success"}]}`})
	}()
	catalog, err := Accounts(context.Background())
	if err != nil || len(catalog.Accounts) != 1 || catalog.Accounts[0].Login != "host-user" {
		t.Fatalf("host metadata unavailable: %v", err)
	}
	request := <-result
	if request.Operation != "project_accounts" || request.Root != "" || request.Remote != "" {
		t.Fatalf("unexpected discovery request: %+v", request)
	}
}
