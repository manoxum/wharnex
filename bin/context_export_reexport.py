"""Build the Linux re-export launcher distributed with a context package."""

from __future__ import annotations

import json
from pathlib import Path
import os
import subprocess
import tempfile


def build_linux_reexport_binary(staging: Path, root: Path, config_path: Path) -> Path:
    """Compile an ELF launcher bound to this project's root and config path."""
    launcher = staging / "re-export-context"
    source = f'''package main

import (
	"fmt"
	"os"
	"os/exec"
)

const projectRoot = {json.dumps(str(root))}
const configPath = {json.dumps(str(config_path))}

func main() {{
	args := append([]string{{"context", "export", "--config", configPath}}, os.Args[1:]...)
	command := exec.Command("./bin/promote", args...)
	command.Dir = projectRoot
	command.Stdin = os.Stdin
	command.Stdout = os.Stdout
	command.Stderr = os.Stderr
	if err := command.Run(); err != nil {{
		fmt.Fprintln(os.Stderr, "Não foi possível reexportar o contexto:", err)
		if exitError, ok := err.(*exec.ExitError); ok {{
			os.Exit(exitError.ExitCode())
		}}
		os.Exit(1)
	}}
}}
'''
    try:
        with tempfile.TemporaryDirectory(prefix="flowcore-context-reexport-") as directory:
            source_path = Path(directory) / "main.go"
            source_path.write_text(source, encoding="utf-8")
            environment = {**os.environ, "CGO_ENABLED": "0", "GOOS": "linux"}
            result = subprocess.run(
                ["go", "build", "-trimpath", "-o", str(launcher), str(source_path)],
                capture_output=True,
                text=True,
                check=False,
                env=environment,
            )
    except FileNotFoundError as error:
        raise RuntimeError("A exportação requer o compilador Go para gerar o binário Linux re-export-context") from error
    if result.returncode:
        details = result.stderr.strip() or result.stdout.strip() or "erro de compilação desconhecido"
        raise RuntimeError(f"Não foi possível gerar o binário Linux re-export-context: {details}")
    launcher.chmod(0o755)
    return launcher
