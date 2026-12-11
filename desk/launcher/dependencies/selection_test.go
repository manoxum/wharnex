package dependencies

import (
	"reflect"
	"testing"
)

func TestSQLiteInstallationDoesNotDownloadAPostgresServer(t *testing.T) {
	names := []string{"silo", "postgres"}
	if got := RequiredNames(names, "sqlite"); !reflect.DeepEqual(got, []string{"silo"}) {
		t.Fatal(got)
	}
	if got := RequiredNames(names, "postgres"); !reflect.DeepEqual(got, []string{"postgres", "silo"}) {
		t.Fatal(got)
	}
}
