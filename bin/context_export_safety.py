"""Last-line secret checks for context that is about to leave the project."""

from __future__ import annotations

from pathlib import Path
import re


SECRET_PATTERNS = (
    re.compile(r"\bBearer\s+eyJ[a-zA-Z0-9_-]{20,}\.[a-zA-Z0-9_-]{20,}\.[a-zA-Z0-9_-]{20,}\b", re.IGNORECASE),
    re.compile(r"-----BEGIN(?: [A-Z]+)? PRIVATE KEY-----"),
)


def assert_safe_package(output_dir: Path) -> None:
    names = (output_dir / ".context-export-files").read_text(encoding="utf-8").splitlines()
    unsafe = []
    for name in names:
        path = output_dir / name
        if path.is_file():
            try:
                contents = path.read_text(encoding="utf-8")
            except UnicodeDecodeError:
                continue
            if any(pattern.search(contents) for pattern in SECRET_PATTERNS):
                unsafe.append(name)
    if unsafe:
        raise RuntimeError(f"A exportação contém possível segredo em: {', '.join(unsafe)}; remova ou rode o segredo antes de disponibilizar contexto online")
