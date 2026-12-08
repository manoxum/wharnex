"""Contract tests for prompt-authoring guides."""

from __future__ import annotations

from pathlib import Path
import sys
import unittest


sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from context_export_instructor import ASSET_NAMES, GUIDE_NAMES, GUIDES_DIRECTORY, INSTRUCTORS, load_instructors


class ContextExportGuideTest(unittest.TestCase):
    def test_static_assets_are_the_complete_guide_source(self) -> None:
        self.assertTrue(GUIDES_DIRECTORY.is_dir())
        self.assertEqual(set(INSTRUCTORS), set(ASSET_NAMES))
        self.assertEqual(INSTRUCTORS, load_instructors())
        for name in GUIDE_NAMES:
            self.assertEqual(INSTRUCTORS[name], (GUIDES_DIRECTORY / name).read_text(encoding="utf-8"))

    def test_prompt_guides_require_a_traceable_evidence_based_contract(self) -> None:
        guides = (
            "GUIDE_GN2M_MECHANICAL.md",
            "GUIDE_GN3G_GUIDED.md",
            "GUIDE_GN4I_INDEPENDENT.md",
            "GUIDE_GN5A_AUTONOMOUS.md",
        )
        required = (
            "cada solicitação atómica",
            "factos confirmados",
            "inferências",
            "aceitação rastreável",
            "operações autorizadas",
            "comandos de validação concretos",
            "não é permitido declarar sucesso parcial",
        )
        for name in guides:
            guide = " ".join(INSTRUCTORS[name].lower().split())
            for phrase in required:
                self.assertIn(phrase, guide, f"{name}: {phrase}")

    def test_cli_guide_requires_safe_preflight_atomic_changes_and_recovery(self) -> None:
        guide = " ".join(INSTRUCTORS["GUIDE_GN1C_CLI.md"].lower().split())
        required = (
            "pré-voo completo",
            "lock que impeça duas execuções simultâneas",
            "umask 077",
            "seguida de `mv` na mesma partição",
            "não use `eval`",
            "rollback",
            "falha controlada",
        )
        for phrase in required:
            self.assertIn(phrase, guide)

    def test_guides_keep_optional_evolution_away_from_the_local_executor(self) -> None:
        required = (
            "direta com o utilizador",
            "input de melhoria de guião",
            "gere por rotina",
            "não abre, indexa, analisa ou altera guias",
        )
        for name in GUIDE_NAMES:
            guide = " ".join(INSTRUCTORS[name].lower().split())
            for phrase in required:
                self.assertIn(phrase, guide, f"{name}: {phrase}")


if __name__ == "__main__":
    unittest.main()
