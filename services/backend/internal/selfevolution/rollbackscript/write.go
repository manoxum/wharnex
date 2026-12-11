package rollbackscript

import (
	"os"
	"path/filepath"
	"strconv"
	"strings"
)

type Backup struct {
	Path    string `json:"path"`
	Existed bool   `json:"existed"`
	Backup  string `json:"backup,omitempty"`
	Mode    uint32 `json:"mode,omitempty"`
}

func Write(file, state string, backups []Backup) error {
	var script strings.Builder
	script.WriteString("#!/usr/bin/env sh\nset -eu\nROOT=$1\nTXN=$2\n")
	script.WriteString("STATE=" + literal(state) + "\ncase \"$TXN\" in \"$STATE\"/self-evolution/txn-*) ;; *) echo 'invalid self-evolution transaction path' >&2; exit 2;; esac\n")
	for _, backup := range backups {
		destination := variablePath("ROOT", backup.Path)
		if backup.Existed {
			script.WriteString("mkdir -p ")
			script.WriteString(variablePath("ROOT", filepath.Dir(backup.Path)))
			script.WriteString("\ncp -p ")
			script.WriteString(variablePath("TXN", backup.Backup))
			script.WriteString(" ")
			script.WriteString(destination)
			script.WriteString("\nchmod ")
			script.WriteString(strconv.FormatUint(uint64(backup.Mode), 8))
			script.WriteString(" ")
			script.WriteString(destination)
			script.WriteString("\n")
		} else {
			script.WriteString("rm -f ")
			script.WriteString(destination)
			script.WriteString("\n")
		}
	}
	script.WriteString("rm -rf \"$ROOT/dist\" \"$ROOT/services/frontend/dist\" \"$ROOT/services/webapp/dist\"\n")
	script.WriteString("[ ! -d \"$TXN/runtime/root-dist\" ] || cp -a \"$TXN/runtime/root-dist\" \"$ROOT/dist\"\n")
	script.WriteString("[ ! -d \"$TXN/runtime/frontend-dist\" ] || cp -a \"$TXN/runtime/frontend-dist\" \"$ROOT/services/frontend/dist\"\n")
	script.WriteString("[ ! -d \"$TXN/runtime/webapp-dist\" ] || cp -a \"$TXN/runtime/webapp-dist\" \"$ROOT/services/webapp/dist\"\n")
	script.WriteString("if [ -f \"$TXN/runtime/build-success\" ]; then mkdir -p \"$STATE\"; cp -p \"$TXN/runtime/build-success\" \"$STATE/build-success\"; touch \"$STATE/build-success\"; else rm -f \"$STATE/build-success\"; fi\n")
	script.WriteString("if [ -f \"$TXN/runtime/source-success.sha256\" ]; then cp -p \"$TXN/runtime/source-success.sha256\" \"$STATE/source-success.sha256\"; else rm -f \"$STATE/source-success.sha256\"; fi\n")
	if err := os.WriteFile(file, []byte(script.String()), 0o700); err != nil {
		return err
	}
	return os.Chmod(file, 0o700)
}

func variablePath(variable, relative string) string {
	return "\"$" + variable + "/\"" + literal(relative)
}
func literal(value string) string { return "'" + strings.ReplaceAll(value, "'", "'\"'\"'") + "'" }
