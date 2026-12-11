package exportmeta

import (
	"bytes"
	"fmt"
)

func writeRuntimeMarkdown(out *bytes.Buffer, runtime *RuntimeMetadata) {
	if runtime != nil {
		fmt.Fprintln(out)
		fmt.Fprintln(out, "## Wharnex status")
		fmt.Fprintln(out)
		writeFence(out, runtime.Status, "Wharnex status unavailable.")
		fmt.Fprintln(out)
		fmt.Fprintln(out, "## Wharnex recent logs")
		fmt.Fprintln(out)
		fmt.Fprintf(out, "Last up to %d lines / %d KiB from `~/.wharnex/<project-name>/logs/desktop.log`; secret-like values are redacted.\n\n", maxRuntimeLogLines, maxRuntimeOutputBytes/1024)
		writeFence(out, runtime.Logs, "No Wharnex desktop log available.")
		if runtime.SelfEvolutionLogs != "" {
			fmt.Fprintln(out)
			fmt.Fprintln(out, "## Wharnex self-evolution logs")
			fmt.Fprintln(out)
			fmt.Fprintf(out, "Last up to %d lines / %d KiB from `~/.wharnex/<project-name>/logs/self-evolution.log`; secret-like values are redacted.\n\n", maxRuntimeLogLines, maxRuntimeOutputBytes/1024)
			writeFence(out, runtime.SelfEvolutionLogs, "No Wharnex self-evolution log available.")
		}
		if runtime.Error != "" {
			fmt.Fprintln(out)
			fmt.Fprintf(out, "- Runtime metadata warning: `%s`\n", markdownCode(runtime.Error))
		}
	}
}
