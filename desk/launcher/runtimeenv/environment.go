package runtimeenv

import (
	"runtime"
	"strings"
)

// Enhance adds normal user-installed CLI locations to native services and Desktop.
func Enhance(env []string, values map[string]string) []string {
	return enhance(env, values, runtime.GOOS == "windows")
}

func enhance(env []string, values map[string]string, windows bool) []string {
	if !windows && values["WHARNEX_TOOLS_DIR"] == "" {
		return env
	}
	separator := ":"
	if windows {
		separator = ";"
	}
	variables := map[string]string{}
	out := make([]string, 0, len(env)+1)
	for _, item := range env {
		key, value, _ := strings.Cut(item, "=")
		variables[strings.ToUpper(key)] = value
		if !strings.EqualFold(key, "PATH") {
			out = append(out, item)
		}
	}
	paths := []string{}
	if tools := values["WHARNEX_TOOLS_DIR"]; tools != "" {
		paths = append(paths, tools)
	}
	if windows {
		for _, candidate := range []struct{ key, relative string }{
			{"APPDATA", `npm`}, {"USERPROFILE", `.local\bin`},
			{"PROGRAMFILES", `Git\cmd`}, {"PROGRAMFILES", `Docker\Docker\resources\bin`},
		} {
			if base := variables[candidate.key]; base != "" {
				paths = append(paths, strings.TrimRight(base, `\/`)+`\`+candidate.relative)
			}
		}
	}
	if original := variables["PATH"]; original != "" {
		paths = append(paths, original)
	}
	return append(out, "PATH="+strings.Join(paths, separator))
}

// Owns marks runtime settings for which an explicit empty value clears an older override.
func Owns(key string) bool {
	switch key {
	case "WHARNEX_DOCKER_HOST", "WHARNEX_DOCKER_CONTEXT", "WHARNEX_TERMINAL_SHELL", "WHARNEX_TOOLS_DIR":
		return true
	default:
		return false
	}
}
