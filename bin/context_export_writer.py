"""Volume writer and atomic publication for AI context exports."""

from __future__ import annotations

from pathlib import Path
import shutil
import uuid
import zipfile
from collections.abc import Callable


class VolumeWriter:
    def __init__(self, directory: Path, max_bytes: int, prefix: str):
        self.directory, self.max_bytes, self.prefix = directory, max_bytes, prefix
        self.directory.mkdir(parents=True, exist_ok=True)
        self.index = 0
        self.size = 0
        self.file = None
        self.paths: list[Path] = []

    @property
    def remaining(self) -> int:
        return self.max_bytes - self.size

    def new_volume(self) -> None:
        if self.file:
            self.file.close()
        self.index += 1
        path = self.directory / f"{self.prefix}-{self.index:03}.txt"
        self.file = path.open("wb")
        self.paths.append(path)
        self.size = 0

    def ensure_space(self, size: int) -> None:
        if self.file is None or (self.size and size <= self.max_bytes and size > self.remaining):
            self.new_volume()

    def write(self, data: bytes) -> None:
        if not data:
            return
        self.ensure_space(len(data))
        while data:
            if self.remaining == 0:
                self.new_volume()
            count = min(len(data), self.remaining)
            if count < len(data):
                while count and data[count] & 0b1100_0000 == 0b1000_0000:
                    count -= 1
            if not count:
                self.new_volume()
                continue
            self.file.write(data[:count])
            self.size += count
            data = data[count:]

    def close(self) -> None:
        if self.file:
            self.file.close()


def create_staging(output_dir: Path) -> Path:
    staging = output_dir.parent / f".{output_dir.name}.context-export-{uuid.uuid4().hex}"
    staging.mkdir(parents=True)
    return staging


def managed_names(staging: Path) -> set[str]:
    return set((staging / ".context-export-files").read_text(encoding="utf-8").splitlines())


def create_zip(staging: Path, populate: Callable[[zipfile.ZipFile], None]) -> Path:
    """Create a ZIP atomically in staging through a caller-supplied writer."""
    archive = staging / "context.zip"
    with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED) as bundle:
        populate(bundle)
    return archive


def publish(staging: Path, output_dir: Path) -> None:
    output_dir.mkdir(parents=True, exist_ok=True)
    backup = output_dir.parent / f".{output_dir.name}.context-backup-{uuid.uuid4().hex}"
    backup.mkdir()
    previous_state = output_dir / ".context-export-files"
    names = managed_names(staging)
    if previous_state.is_file():
        names.update(previous_state.read_text(encoding="utf-8").splitlines())
    names.update(("repository", "services"))
    moved_old: list[str] = []
    moved_new: list[str] = []
    try:
        for name in sorted(names):
            existing = output_dir / name
            if existing.exists() or existing.is_symlink():
                shutil.move(str(existing), str(backup / name))
                moved_old.append(name)
        for name in sorted(managed_names(staging)):
            source = staging / name
            if source.exists():
                shutil.move(str(source), str(output_dir / name))
                moved_new.append(name)
    except OSError:
        for name in moved_new:
            candidate = output_dir / name
            if candidate.exists() or candidate.is_symlink():
                shutil.move(str(candidate), str(staging / name))
        for name in moved_old:
            shutil.move(str(backup / name), str(output_dir / name))
        raise
    finally:
        shutil.rmtree(backup, ignore_errors=True)
        shutil.rmtree(staging, ignore_errors=True)
