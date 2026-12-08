"""Pure eligibility rules shared by text and ZIP context exports."""

from __future__ import annotations

from fnmatch import fnmatch
from pathlib import Path


DEFAULT_DIRS = {".git", "node_modules", ".pnpm-store", "dist", "build", "coverage", "target", ".cache", "__pycache__", ".pytest_cache", ".mypy_cache", ".idea", ".vscode", "tmp", "temp", "logs", "playwright-report", "test-results"}
SENSITIVE_DIRS = {"secrets", ".secrets", "credentials", ".credentials"}
SENSITIVE_NAMES = {"id_rsa", "id_dsa", "id_ecdsa", "id_ed25519", "credentials", "secrets"}
SENSITIVE_SUFFIXES = (".pem", ".key", ".p12", ".pfx", ".kdbx")
BINARY_SUFFIXES = (".7z", ".avi", ".class", ".dll", ".docx", ".dylib", ".exe", ".gif", ".gz", ".ico", ".jar", ".jpeg", ".jpg", ".mp3", ".mp4", ".pdf", ".png", ".pyc", ".so", ".tar", ".ttf", ".wasm", ".webp", ".woff", ".woff2", ".xlsx", ".zip")
ALLOWED_ENV_NAMES = {".env.example", ".env.template", ".env.main"}


def matches(path: Path, root: Path, patterns: tuple[str, ...]) -> bool:
    relative = path.relative_to(root).as_posix()
    for raw in patterns:
        original = raw.strip().lstrip("./")
        directory_pattern = original.endswith("/")
        pattern = original.rstrip("/")
        if not pattern:
            continue
        if relative == pattern or relative.startswith(f"{pattern}/") or fnmatch(relative, pattern):
            return True
        if not directory_pattern and fnmatch(path.name, pattern):
            return True
    return False


def sensitive(path: Path) -> bool:
    name = path.name.lower()
    return name == ".env.main" or name in SENSITIVE_NAMES or name.endswith(SENSITIVE_SUFFIXES)


def file_skip_reason(path: Path, project_root: Path, patterns: tuple[str, ...], include_sensitive: bool) -> str | None:
    if path.is_symlink():
        return "symlink"
    name = path.name.lower()
    if path == project_root / "config.json":
        return "configuração Docker protegida"
    if name.startswith(".env") and name not in ALLOWED_ENV_NAMES:
        return "ficheiro .env não permitido"
    if name == ".git":
        return "metadados Git"
    if matches(path, project_root, patterns):
        return "configurado para ignorar"
    if not include_sensitive and sensitive(path):
        return "conteúdo sensível"
    return None


def directory_skip_reason(path: Path, root: Path, patterns: tuple[str, ...], include_sensitive: bool, excluded_roots: tuple[Path, ...]) -> str | None:
    if path.is_symlink():
        return "symlink"
    if path.name in DEFAULT_DIRS:
        return "diretório de dependências, cache ou build"
    if not include_sensitive and path.name.lower() in SENSITIVE_DIRS:
        return "conteúdo sensível"
    if matches(path, root, patterns):
        return "configurado para ignorar"
    resolved = path.resolve()
    if any(resolved == excluded or resolved.is_relative_to(excluded) for excluded in excluded_roots):
        return "exportado como serviço separado"
    return None


def text_bytes(path: Path) -> bytes | None:
    if path.suffix.lower() in BINARY_SUFFIXES:
        return None
    try:
        data = path.read_bytes()
    except OSError as error:
        raise RuntimeError(f"Não foi possível ler {path}: {error}") from error
    if b"\0" in data[:8192]:
        return None
    try:
        data.decode("utf-8")
    except UnicodeDecodeError:
        return None
    return data
