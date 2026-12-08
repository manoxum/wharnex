"""Strict, dependency-free reader for the context_export promote.yml section."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
import re


class ConfigError(ValueError):
    """Raised when context_export configuration is absent or invalid."""


@dataclass(frozen=True)
class Target:
    name: str
    path: Path
    ignore: tuple[str, ...] = ()


@dataclass(frozen=True)
class ExportConfig:
    output_dir: Path
    max_volume_bytes: int
    formats: tuple[str, ...]
    ignore: tuple[str, ...]
    assets: tuple[Path, ...]
    services: tuple[Target, ...]


SIZE_RE = re.compile(r"^(\d+)\s*(B|KB|MB|KIB|MIB)$", re.IGNORECASE)
SIZE_UNITS = {"B": 1, "KB": 1_000, "MB": 1_000_000, "KIB": 1024, "MIB": 1024**2}
SUPPORTED_FORMATS = {"text", "zip"}


def parse_size(value: str) -> int:
    match = SIZE_RE.fullmatch(value.strip())
    if not match:
        raise ConfigError("max_volume_size deve usar B, KB, MB, KiB ou MiB (ex.: 3MiB)")
    size = int(match.group(1)) * SIZE_UNITS[match.group(2).upper()]
    if size < 1024:
        raise ConfigError("max_volume_size deve ser pelo menos 1KiB")
    return size


def scalar(value: str, line_no: int) -> str:
    value = value.strip()
    if not value:
        raise ConfigError(f"Valor em falta na linha {line_no}")
    if (value.startswith("\"") and value.endswith("\"")) or (value.startswith("'") and value.endswith("'")):
        return value[1:-1]
    return value


def context_lines(config_file: Path) -> list[tuple[int, int, str]]:
    try:
        raw_lines = config_file.read_text(encoding="utf-8").splitlines()
    except OSError as error:
        raise ConfigError(f"Não foi possível ler {config_file}: {error}") from error
    start = next((index for index, line in enumerate(raw_lines) if line.strip() == "context_export:"), None)
    if start is None:
        raise ConfigError("A secção context_export não existe no promote.yml")
    result = []
    for number, line in enumerate(raw_lines[start + 1 :], start + 2):
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        indent = len(line) - len(line.lstrip(" "))
        if indent == 0:
            break
        if "\t" in line[:indent] or indent % 2:
            raise ConfigError(f"Indentação inválida na linha {number}")
        result.append((number, indent, line.strip()))
    return result


def parse_config(project_root: Path, config_file: Path) -> ExportConfig:
    lines = context_lines(config_file)
    output_dir = None
    max_size = None
    formats: list[str] = ["text"]
    global_ignore: list[str] = []
    assets: list[Path] = []
    services: list[Target] = []
    index = 0
    while index < len(lines):
        number, indent, value = lines[index]
        if indent != 2:
            raise ConfigError(f"Campo context_export inválido na linha {number}")
        if value.startswith("output_dir:"):
            output_dir = scalar(value.split(":", 1)[1], number)
            index += 1
        elif value.startswith("max_volume_size:"):
            max_size = parse_size(scalar(value.split(":", 1)[1], number))
            index += 1
        elif value == "formats:":
            index, formats = parse_list(lines, index + 1, 4)
        elif value == "ignore:":
            index, entries = parse_list(lines, index + 1, 4)
            global_ignore.extend(entries)
        elif value == "assets:":
            index, entries = parse_list(lines, index + 1, 4)
            assets.extend(resolve_asset(project_root, entry) for entry in entries)
        elif value == "services:":
            index, parsed = parse_services(lines, index + 1, project_root)
            services.extend(parsed)
        else:
            raise ConfigError(f"Campo context_export desconhecido na linha {number}: {value}")
    if output_dir is None or max_size is None or not assets or not services:
        raise ConfigError("context_export requer output_dir, max_volume_size, assets e pelo menos um serviço")
    if not formats or len(set(formats)) != len(formats) or any(item not in SUPPORTED_FORMATS for item in formats):
        raise ConfigError("formats deve ser uma lista sem duplicados de: text, zip")
    validate_assets(assets, services)
    resolved_output = (project_root / output_dir).resolve()
    return ExportConfig(resolved_output, max_size, tuple(formats), tuple(global_ignore), tuple(assets), tuple(services))


def parse_list(lines: list[tuple[int, int, str]], index: int, indent: int) -> tuple[int, list[str]]:
    entries: list[str] = []
    while index < len(lines) and lines[index][1] >= indent:
        number, line_indent, value = lines[index]
        if line_indent != indent or not value.startswith("- "):
            raise ConfigError(f"Lista inválida na linha {number}")
        entries.append(scalar(value[2:], number))
        index += 1
    return index, entries


def parse_services(lines: list[tuple[int, int, str]], index: int, root: Path) -> tuple[int, list[Target]]:
    services: list[Target] = []
    while index < len(lines) and lines[index][1] >= 4:
        number, indent, value = lines[index]
        if indent != 4 or not value.endswith(":"):
            raise ConfigError(f"Serviço inválido na linha {number}")
        name, path, ignores = value[:-1], None, []
        index += 1
        while index < len(lines) and lines[index][1] >= 6:
            child_number, child_indent, child = lines[index]
            if child_indent != 6:
                raise ConfigError(f"Configuração inválida do serviço na linha {child_number}")
            if child.startswith("path:"):
                path = scalar(child.split(":", 1)[1], child_number)
                index += 1
            elif child == "ignore:":
                index, entries = parse_list(lines, index + 1, 8)
                ignores.extend(entries)
            else:
                raise ConfigError(f"Campo de serviço desconhecido na linha {child_number}: {child}")
        if not name or path is None:
            raise ConfigError(f"Serviço {name or '<sem nome>'} requer path")
        services.append(Target(name, (root / path).resolve(), tuple(ignores)))
    return index, services


def resolve_asset(root: Path, value: str) -> Path:
    raw = Path(value)
    if raw.is_absolute() or not value or value == "." or ".." in raw.parts:
        raise ConfigError(f"Asset inválido: {value}")
    candidate = root / raw
    current = root
    for part in raw.parts:
        current /= part
        if current.is_symlink():
            raise ConfigError(f"Asset não pode conter symlink: {value}")
    resolved = candidate.resolve()
    if not resolved.is_relative_to(root) or not resolved.exists():
        raise ConfigError(f"Asset inexistente ou fora da raiz: {value}")
    return resolved


def overlaps(left: Path, right: Path) -> bool:
    return left == right or left.is_relative_to(right) or right.is_relative_to(left)


def validate_assets(assets: list[Path], services: list[Target]) -> None:
    for index, asset in enumerate(assets):
        if any(overlaps(asset, other) for other in assets[:index]):
            raise ConfigError(f"Assets sobrepostos ou duplicados: {asset}")
        if any(overlaps(asset, service.path) for service in services):
            raise ConfigError(f"Asset sobrepõe raiz de serviço: {asset}")
