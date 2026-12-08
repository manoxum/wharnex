#!/usr/bin/env python3
"""Focused integration tests for the dependency-free context exporter."""

from __future__ import annotations

import subprocess
import sys
import tempfile
import os
from pathlib import Path
import socket
import time
import unittest
import zipfile
from urllib.error import HTTPError
from urllib.request import Request, urlopen


REPO = Path(__file__).resolve().parents[2]
CLI = REPO / "bin" / "context_export_cli.py"
SERVER = REPO / "bin" / "context_export_server.py"
sys.path.insert(0, str(REPO / "bin"))

from context_export_safety import assert_safe_package
from context_export_server import quick_tunnel_instructions


class ContextExportTest(unittest.TestCase):
    def setUp(self) -> None:
        self.temp = tempfile.TemporaryDirectory()
        self.base = Path(self.temp.name)
        self.root = self.base / "project"
        self.service = self.root / "services" / "alpha"
        self.assets = self.root / "asset-dir"
        self.bin = self.root / "bin"
        self.service.mkdir(parents=True)
        self.assets.mkdir()
        self.bin.mkdir()
        (self.root / "shared.txt").write_text("shared source\n", encoding="utf-8")
        (self.assets / "nested.txt").write_text("asset source\n", encoding="utf-8")
        (self.root / ".env.example").write_text("EXAMPLE=visible\n", encoding="utf-8")
        (self.root / ".env.template").write_text("TEMPLATE=visible\n", encoding="utf-8")
        (self.root / ".env.main").write_text("MAIN=hidden\n", encoding="utf-8")
        (self.root / ".env.local").write_text("LOCAL=blocked\n", encoding="utf-8")
        (self.root / "config.json").write_text('{"auths":{"registry":"secret"}}\n', encoding="utf-8")
        (self.root / "binary.dat").write_bytes(b"a\0b")
        (self.root / "empty.mp4").write_bytes(b"")
        (self.root / "link.txt").symlink_to("shared.txt")
        (self.service / "code.txt").write_text("service source\n", encoding="utf-8")
        (self.service / "huge.txt").write_text("x" * 3_000, encoding="utf-8")
        (self.bin / "tool.py").write_text("print('tool')\n", encoding="utf-8")
        (self.bin / "promote").write_text(
            "#!/bin/sh\nset -eu\n[ \"$1\" = context ] && shift\n[ \"$1\" = export ] && shift\n"
            f"exec {sys.executable} {CLI} --project-root {self.root} \"$@\"\n",
            encoding="utf-8",
        )
        (self.bin / "promote").chmod(0o755)
        (self.bin / "binary.dat").write_bytes(b"a\0b")
        (self.bin / ".git").write_text("gitdir: /private/path\n", encoding="utf-8")
        self.write_config()

    def tearDown(self) -> None:
        self.temp.cleanup()

    def write_config(self, assets: str | None = None, service_path: str = "services/alpha", formats: str = "") -> None:
        asset_entries = assets or """    - shared.txt
    - asset-dir
    - .env.example
    - .env.template
    - .env.main
    - .env.local
    - config.json
    - binary.dat
    - empty.mp4
"""
        (self.root / "promote.yml").write_text(
            """context_export:
  output_dir: ../context
  max_volume_size: 1KiB
%s  ignore:
    - '*.log'
  assets:
%s  services:
    alpha:
      path: %s
""" % (formats, asset_entries, service_path),
            encoding="utf-8",
        )

    def run_export(self, *extra: str) -> subprocess.CompletedProcess[str]:
        return subprocess.run([sys.executable, str(CLI), "--project-root", str(self.root), *extra], text=True, capture_output=True, check=False)

    def content(self) -> str:
        return "".join(path.read_text(encoding="utf-8") for path in sorted((self.base / "context").glob("*-*.txt")))

    def test_exports_assets_services_and_prompt_authoring_guides_with_safety_filters(self) -> None:
        result = self.run_export("--verbose")
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertIn("[início] Exportando assets", result.stdout)
        content = self.content()
        self.assertIn("shared source", content)
        self.assertIn("asset source", content)
        self.assertIn("EXAMPLE=visible", content)
        self.assertIn("TEMPLATE=visible", content)
        self.assertIn("service source", content)
        self.assertNotIn("MAIN=hidden", content)
        self.assertNotIn("LOCAL=blocked", content)
        self.assertNotIn('"auths"', content)
        self.assertNotIn("a\0b", content)
        self.assertNotIn("empty.mp4", content)
        guides = ("GUIDE_GN1C_CLI.md", "GUIDE_GN2M_MECHANICAL.md", "GUIDE_GN3G_GUIDED.md", "GUIDE_GN4I_INDEPENDENT.md", "GUIDE_GN5A_AUTONOMOUS.md")
        for name in guides:
            guide = self.base / "context" / name
            self.assertTrue(guide.is_file())
            contents = guide.read_text(encoding="utf-8")
            self.assertIn("Este é um guia.", contents)
            self.assertIn("- Code name: `GN", contents)
            self.assertIn("- Name:", contents)
            self.assertIn("- Type:", contents)
            if name != "GUIDE_GN1C_CLI.md":
                self.assertIn("Nunca mande o agente local ler", contents)
                self.assertIn("padrões de designer/UI", contents)
                self.assertIn("`GEMINI.md`", contents)
                self.assertIn("alterações locais", contents.lower())
        readme = (self.base / "context" / "README.md").read_text(encoding="utf-8")
        self.assertIn("GUIDE_GN5A_AUTONOMOUS.md", readme)
        self.assertIn("é o code name de cada tipo de guião", readme)
        self.assertIn("rótulo de mecanismo de autoria, não o nome da tarefa", readme)
        self.assertIn("sempre publicado", readme)
        self.assertIn("Leitura obrigatória antes de criar um prompt", readme)
        self.assertIn("`AGENTS.md`", readme)
        self.assertIn("padrões de designer/UI", readme)
        cli_guide = " ".join((self.base / "context" / "GUIDE_GN1C_CLI.md").read_text(encoding="utf-8").split())
        self.assertIn("Não gere `curl | sh`", cli_guide)
        self.assertIn("último pacote de contexto submetido", cli_guide)
        self.assertIn("restaure cada cópia", cli_guide)
        self.assertIn("comandos de teste concretos", cli_guide)
        self.assertIn("raiz absoluta do projeto", cli_guide)
        self.assertIn("remova o próprio script", cli_guide)
        manifest = (self.base / "context" / ".context-export-files").read_text(encoding="utf-8")
        self.assertIn("GUIDE_GN1C_CLI.md", manifest)
        self.assertIn("GUIDE_GN2M_MECHANICAL.md", manifest)
        self.assertIn("GUIDE_GN5A_AUTONOMOUS.md", manifest)
        self.assertIn("assets-001.txt", manifest)
        self.assertIn("`assets/.env.main` — conteúdo sensível", readme)

    def test_guides_keep_mechanism_codes_out_of_deliverable_titles(self) -> None:
        self.assertEqual(self.run_export().returncode, 0)
        output = self.base / "context"
        for name in ("GUIDE_GN1C_CLI.md", "GUIDE_GN2M_MECHANICAL.md", "GUIDE_GN3G_GUIDED.md", "GUIDE_GN4I_INDEPENDENT.md", "GUIDE_GN5A_AUTONOMOUS.md"):
            guide = " ".join((output / name).read_text(encoding="utf-8").lower().split())
            self.assertIn("identifica exclusivamente o mecanismo usado", guide, name)
            self.assertIn("nunca o use como título", guide, name)

    def test_includes_main_only_with_sensitive_flag(self) -> None:
        self.assertEqual(self.run_export("--include-sensitive").returncode, 0)
        content = self.content()
        self.assertIn("MAIN=hidden", content)
        self.assertNotIn("LOCAL=blocked", content)
        self.assertNotIn('"auths"', content)

    def test_mechanical_guide_treats_target_diffs_as_baseline_not_a_blocker(self) -> None:
        self.assertEqual(self.run_export().returncode, 0)
        guide = (self.base / "context" / "GUIDE_GN2M_MECHANICAL.md").read_text(encoding="utf-8")
        normalized = " ".join(guide.lower().split())
        self.assertIn("não exija worktree limpo", normalized)
        self.assertIn("preserve diffs", normalized)
        self.assertNotIn("colisão direta", guide.lower())

    def test_implementation_guides_forbid_reporting_known_work_as_partial_success(self) -> None:
        self.assertEqual(self.run_export().returncode, 0)
        output = self.base / "context"
        for name in ("GUIDE_GN1C_CLI.md", "GUIDE_GN2M_MECHANICAL.md", "GUIDE_GN3G_GUIDED.md", "GUIDE_GN4I_INDEPENDENT.md", "GUIDE_GN5A_AUTONOMOUS.md"):
            guide = (output / name).read_text(encoding="utf-8")
            normalized = " ".join(guide.lower().split())
            self.assertIn("não é permitido declarar sucesso parcial", normalized, name)
            self.assertIn("critério de aceitação", normalized, name)
        independent = (output / "GUIDE_GN4I_INDEPENDENT.md").read_text(encoding="utf-8")
        self.assertIn("integração ponta a ponta", " ".join(independent.lower().split()))

    def test_independent_guide_requires_continuing_known_partial_work_to_completion(self) -> None:
        self.assertEqual(self.run_export().returncode, 0)
        guide = (self.base / "context" / "GUIDE_GN4I_INDEPENDENT.md").read_text(encoding="utf-8")
        normalized = " ".join(guide.lower().split())
        self.assertIn("integração ponta a ponta", normalized)
        self.assertIn("não próximos passos", normalized)

    def test_bin_is_optional_and_stale_volumes_are_removed(self) -> None:
        self.assertEqual(self.run_export("--bin").returncode, 0)
        content = self.content()
        self.assertIn("print('tool')", content)
        self.assertNotIn("gitdir: /private/path", content)
        self.assertTrue(list((self.base / "context").glob("bin-*.txt")))
        self.assertEqual(self.run_export().returncode, 0)
        self.assertFalse(list((self.base / "context").glob("bin-*.txt")))

    def test_publishes_multiple_yaml_formats_and_a_linux_reexport_binary(self) -> None:
        self.write_config(formats="  formats:\n    - text\n    - zip\n")
        self.assertEqual(self.run_export().returncode, 0)
        output = self.base / "context"
        self.assertTrue((output / "assets-001.txt").is_file())
        self.assertTrue((output / "context.zip").is_file())
        reexport = output / "re-export-context"
        self.assertTrue(os.access(reexport, os.X_OK))
        self.assertEqual(reexport.read_bytes()[:4], b"\x7fELF")
        with zipfile.ZipFile(output / "context.zip") as archive:
            self.assertNotIn("README.md", archive.namelist())
            self.assertNotIn("GUIDE_GN4I_INDEPENDENT.md", archive.namelist())
            self.assertNotIn("re-export-context", archive.namelist())
            self.assertIn("shared.txt", archive.namelist())
            self.assertIn("asset-dir/nested.txt", archive.namelist())
            self.assertIn("services/alpha/code.txt", archive.namelist())
            self.assertNotIn("assets-001.txt", archive.namelist())
            self.assertNotIn(".env.main", archive.namelist())
            self.assertNotIn("config.json", archive.namelist())
        rerun = subprocess.run([str(reexport)], text=True, capture_output=True, check=False)
        self.assertEqual(rerun.returncode, 0, rerun.stderr)
        self.assertTrue((output / "context.zip").is_file())

    def test_zip_only_removes_stale_text_volumes_but_keeps_root_guides(self) -> None:
        self.assertEqual(self.run_export().returncode, 0)
        self.write_config(formats="  formats:\n    - zip\n")
        self.assertEqual(self.run_export().returncode, 0)
        output = self.base / "context"
        self.assertTrue((output / "context.zip").is_file())
        self.assertFalse(list(output.glob("assets-*.txt")))
        self.assertTrue((output / "README.md").is_file())
        self.assertTrue((output / "GUIDE_GN2M_MECHANICAL.md").is_file())
        self.assertTrue((output / "GUIDE_GN5A_AUTONOMOUS.md").is_file())
        self.assertIn("README, guias e reexportador não entram no ZIP", (output / "README.md").read_text(encoding="utf-8"))
        with zipfile.ZipFile(output / "context.zip") as archive:
            self.assertIn("shared.txt", archive.namelist())
            self.assertIn("services/alpha/code.txt", archive.namelist())
            self.assertNotIn("assets-001.txt", archive.namelist())

    def test_rejects_missing_or_invalid_assets_before_publication(self) -> None:
        self.assertEqual(self.run_export().returncode, 0)
        published = (self.base / "context" / "README.md").read_text(encoding="utf-8")
        self.write_config("    - missing.txt\n")
        missing = self.run_export()
        self.assertNotEqual(missing.returncode, 0)
        self.assertIn("Asset inexistente", missing.stderr)
        self.assertEqual((self.base / "context" / "README.md").read_text(encoding="utf-8"), published)
        self.write_config("    - services/alpha\n")
        overlap = self.run_export()
        self.assertNotEqual(overlap.returncode, 0)
        self.assertIn("sobrepõe raiz de serviço", overlap.stderr)

    def test_requires_assets_and_rejects_symlink_assets(self) -> None:
        (self.root / "promote.yml").write_text(
            """context_export:
  output_dir: ../context
  max_volume_size: 1KiB
  services:
    alpha:
      path: services/alpha
""",
            encoding="utf-8",
        )
        result = self.run_export()
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("requer output_dir", result.stderr)
        self.write_config("    - link.txt\n")
        symlink = self.run_export()
        self.assertNotEqual(symlink.returncode, 0)
        self.assertIn("não pode conter symlink", symlink.stderr)

    def test_rejects_duplicate_and_outside_assets(self) -> None:
        self.write_config("    - shared.txt\n    - shared.txt\n")
        duplicate = self.run_export()
        self.assertNotEqual(duplicate.returncode, 0)
        self.assertIn("sobrepostos ou duplicados", duplicate.stderr)
        self.write_config("    - ../outside.txt\n")
        outside = self.run_export()
        self.assertNotEqual(outside.returncode, 0)
        self.assertIn("Asset inválido", outside.stderr)

    def test_online_rejects_sensitive_context_before_export(self) -> None:
        result = self.run_export("--online", "--include-sensitive")
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("--online não pode ser usado com --include-sensitive", result.stderr)
        self.assertFalse((self.base / "context").exists())

    def test_online_safety_blocks_bearer_tokens_in_generated_volumes(self) -> None:
        output = self.base / "context"
        output.mkdir()
        (output / ".context-export-files").write_text("assets-001.txt\n", encoding="utf-8")
        (output / "assets-001.txt").write_text("Bearer eyJaaaaaaaaaaaaaaaaaaaa.aaaaaaaaaaaaaaaaaaaa.bbbbbbbbbbbbbbbbbbbb", encoding="utf-8")
        with self.assertRaisesRegex(RuntimeError, "possível segredo"):
            assert_safe_package(output)

    def test_quick_tunnel_prints_a_complete_ai_reading_instruction(self) -> None:
        instructions = quick_tunnel_instructions("https://context.trycloudflare.com", "access-token")
        self.assertIn("Authorization: Bearer access-token", instructions)
        self.assertIn("README.md", instructions)
        self.assertIn("GUIDE_GN5A_AUTONOMOUS.md", instructions)
        self.assertIn("GUIDE_GN1C_CLI.md", instructions)
        self.assertIn("padrões de designer/UI", instructions)
        self.assertIn("`GEMINI.md`", instructions)
        self.assertIn("nunca o instrua", instructions)
        self.assertIn("apenas o mecanismo de autoria escolhido", instructions)
        self.assertIn("somente leitura", instructions)

    def test_context_server_generates_and_serves_a_fresh_authenticated_package(self) -> None:
        with socket.socket() as listener:
            listener.bind(("127.0.0.1", 0))
            port = listener.getsockname()[1]
        environment = {**os.environ, "CONTEXT_EXPORT_ORIGIN_TOKEN": "origin-token"}
        server = subprocess.Popen([sys.executable, str(SERVER), "--project-root", str(self.root), "--port", str(port)], env=environment)
        try:
            url = f"http://127.0.0.1:{port}/README.md"
            for _ in range(20):
                try:
                    response = urlopen(Request(url, headers={"Authorization": "Bearer origin-token"}), timeout=1)
                    break
                except OSError:
                    time.sleep(0.05)
            else:
                self.fail("O servidor de contexto não iniciou")
            with response:
                self.assertIn("Contexto de implementação", response.read().decode())
            self.assertTrue((self.base / "context" / "README.md").is_file())
            with self.assertRaises(HTTPError) as denied:
                urlopen(url, timeout=1)
            self.assertEqual(denied.exception.code, 401)
        finally:
            server.terminate()
            server.wait(timeout=5)


if __name__ == "__main__":
    unittest.main()
