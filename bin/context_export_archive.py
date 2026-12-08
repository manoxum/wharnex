"""Write selected context source files to a project-structured ZIP archive."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Callable
from zipfile import ZipFile

from context_export_scan import TargetStats
from context_export_selection import directory_skip_reason, file_skip_reason, text_bytes


def archive_paths(name: str, paths: tuple[Path, ...], project_root: Path, bundle: ZipFile, patterns: tuple[str, ...], include_sensitive: bool, excluded_roots: tuple[Path, ...] = (), report: Callable[[str], None] | None = None) -> TargetStats:
    stats = TargetStats(name)
    for source in paths:
        if source.is_file():
            archive_file(name, source, project_root, bundle, stats, patterns, include_sensitive, report)
        elif source.is_dir():
            archive_directory(name, source, project_root, bundle, stats, patterns, include_sensitive, excluded_roots, report)
        else:
            raise RuntimeError(f"Raiz de exportação inválida: {source}")
    return stats


def archive_directory(name: str, source: Path, project_root: Path, bundle: ZipFile, stats: TargetStats, patterns: tuple[str, ...], include_sensitive: bool, excluded_roots: tuple[Path, ...], report: Callable[[str], None] | None) -> None:
    for current, directories, files in os.walk(source, topdown=True, followlinks=False, onerror=lambda error: (_ for _ in ()).throw(error)):
        current_path = Path(current)
        directories[:] = sorted(directory for directory in directories if not skip_directory(name, current_path / directory, project_root, stats, patterns, include_sensitive, excluded_roots, report))
        for filename in sorted(files):
            archive_file(name, current_path / filename, project_root, bundle, stats, patterns, include_sensitive, report)


def skip_directory(name: str, path: Path, project_root: Path, stats: TargetStats, patterns: tuple[str, ...], include_sensitive: bool, excluded_roots: tuple[Path, ...], report: Callable[[str], None] | None) -> bool:
    reason = directory_skip_reason(path, project_root, patterns, include_sensitive, excluded_roots)
    if not reason:
        return False
    relative = path.relative_to(project_root).as_posix()
    stats.skipped.append((relative, reason, 0))
    if report:
        report(f"[ignorado] {name}/{relative} — {reason}")
    return True


def archive_file(name: str, path: Path, project_root: Path, bundle: ZipFile, stats: TargetStats, patterns: tuple[str, ...], include_sensitive: bool, report: Callable[[str], None] | None) -> None:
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
    bundle.writestr(relative, data)
    stats.files += 1
    stats.bytes += len(data)
