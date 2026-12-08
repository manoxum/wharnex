"""Safe source-tree traversal and text record emission."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
import os
from typing import Callable

from context_export_selection import directory_skip_reason, file_skip_reason, text_bytes
from context_export_writer import VolumeWriter


@dataclass
class TargetStats:
    name: str
    volumes: list[Path] = field(default_factory=list)
    files: int = 0
    bytes: int = 0
    split_files: list[str] = field(default_factory=list)
    skipped: list[tuple[str, str, int]] = field(default_factory=list)


def record_header(path: Path, root: Path, continuation: int | None = None) -> bytes:
    extra = f"\nCONTINUAÇÃO: byte {continuation}\n" if continuation is not None else "\n"
    return f"\n{'=' * 80}\nARQUIVO: {path.resolve()}\nRELATIVO: {path.relative_to(root).as_posix()}{extra}{'=' * 80}\n\n".encode()


def write_file(writer: VolumeWriter, path: Path, root: Path, data: bytes, stats: TargetStats) -> None:
    header = record_header(path, root)
    if len(header) + len(data) <= writer.max_bytes:
        writer.ensure_space(len(header) + len(data))
        writer.write(header + data + (b"" if data.endswith(b"\n") else b"\n"))
        return
    stats.split_files.append(path.relative_to(root).as_posix())
    writer.write(header)
    offset = 0
    while offset < len(data):
        if writer.remaining == 0:
            writer.new_volume()
            writer.write(record_header(path, root, offset))
        count = min(len(data) - offset, writer.remaining)
        if count < len(data) - offset:
            while count and data[offset + count] & 0b1100_0000 == 0b1000_0000:
                count -= 1
        if not count:
            writer.new_volume()
            writer.write(record_header(path, root, offset))
            continue
        writer.write(data[offset : offset + count])
        offset += count
    if not data.endswith(b"\n"):
        writer.write(b"\n")


def export_target(name: str, root: Path, destination: Path, volume_prefix: str, max_bytes: int, patterns: tuple[str, ...], include_sensitive: bool, excluded_roots: tuple[Path, ...] = (), report: Callable[[str], None] | None = None) -> TargetStats:
    return export_paths(name, (root,), destination, volume_prefix, max_bytes, patterns, include_sensitive, root, excluded_roots, report)


def export_paths(name: str, paths: tuple[Path, ...], destination: Path, volume_prefix: str, max_bytes: int, patterns: tuple[str, ...], include_sensitive: bool, project_root: Path, excluded_roots: tuple[Path, ...] = (), report: Callable[[str], None] | None = None) -> TargetStats:
    stats = TargetStats(name)
    writer = VolumeWriter(destination, max_bytes, volume_prefix)
    try:
        for source in paths:
            if source.is_file():
                export_file(name, source, project_root, writer, stats, patterns, include_sensitive, report)
            elif source.is_dir():
                export_directory(name, source, project_root, writer, stats, patterns, include_sensitive, excluded_roots, report)
            else:
                raise RuntimeError(f"Raiz de exportação inválida: {source}")
    finally:
        writer.close()
    stats.volumes = writer.paths
    return stats


def export_directory(name: str, source: Path, project_root: Path, writer: VolumeWriter, stats: TargetStats, patterns: tuple[str, ...], include_sensitive: bool, excluded_roots: tuple[Path, ...], report: Callable[[str], None] | None) -> None:
    for current, directories, files in os.walk(source, topdown=True, followlinks=False, onerror=lambda error: (_ for _ in ()).throw(error)):
        current_path = Path(current)
        directories[:] = sorted(directory for directory in directories if not skip_directory(name, current_path / directory, project_root, stats, patterns, include_sensitive, excluded_roots, report))
        for filename in sorted(files):
            export_file(name, current_path / filename, project_root, writer, stats, patterns, include_sensitive, report)


def skip_directory(name: str, path: Path, project_root: Path, stats: TargetStats, patterns: tuple[str, ...], include_sensitive: bool, excluded_roots: tuple[Path, ...], report: Callable[[str], None] | None) -> bool:
    reason = directory_skip_reason(path, project_root, patterns, include_sensitive, excluded_roots)
    if not reason:
        return False
    relative = path.relative_to(project_root).as_posix()
    stats.skipped.append((relative, reason, 0))
    if report:
        report(f"[ignorado] {name}/{relative} — {reason}")
    return True


def export_file(name: str, path: Path, project_root: Path, writer: VolumeWriter, stats: TargetStats, patterns: tuple[str, ...], include_sensitive: bool, report: Callable[[str], None] | None) -> None:
    relative = path.relative_to(project_root).as_posix()
    reason = file_skip_reason(path, project_root, patterns, include_sensitive)
    if reason:
        stats.skipped.append((relative, reason, path.stat().st_size if not path.is_symlink() else 0))
        if report:
            report(f"[ignorado] {name}/{relative} — {reason}")
        return
    data = text_bytes(path)
    if data is None:
        stats.skipped.append((relative, "binário ou não UTF-8", path.stat().st_size))
        if report:
            report(f"[ignorado] {name}/{relative} — binário ou não UTF-8")
        return
    if report:
        report(f"[exportando] {name}/{relative}")
    write_file(writer, path, project_root, data, stats)
    stats.files += 1
    stats.bytes += len(data)
