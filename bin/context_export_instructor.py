"""Load the versioned, static context-export guides."""

from __future__ import annotations

from pathlib import Path


GUIDES_DIRECTORY = Path(__file__).with_name("assets") / "context-guides"
GUIDE_NAMES = (
    "GUIDE_GN1C_CLI.md",
    "GUIDE_GN2M_MECHANICAL.md",
    "GUIDE_GN3G_GUIDED.md",
    "GUIDE_GN4I_INDEPENDENT.md",
    "GUIDE_GN5A_AUTONOMOUS.md",
)
SUPPORTING_GUIDE_NAMES = ("GUIDE_PROMPT_CONTRACT.md",)
ASSET_NAMES = (*GUIDE_NAMES, *SUPPORTING_GUIDE_NAMES)


def load_instructors(directory: Path = GUIDES_DIRECTORY) -> dict[str, str]:
    """Return only the complete, approved static guides."""
    guides: dict[str, str] = {}
    for name in ASSET_NAMES:
        path = directory / name
        if not path.is_file():
            raise RuntimeError(f"Guia estático obrigatório ausente: {path}")
        guides[name] = path.read_text(encoding="utf-8")
    return guides


INSTRUCTORS = load_instructors()
