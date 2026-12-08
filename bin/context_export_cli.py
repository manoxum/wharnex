#!/usr/bin/env python3
"""CLI for exporting configured project context into bounded text volumes."""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
from pathlib import Path
import shutil
import subprocess
import sys

from context_export_config import ConfigError, parse_config
from context_export_archive import archive_paths
from context_export_instructor import INSTRUCTORS
from context_export_reexport import build_linux_reexport_binary
from context_export_scan import TargetStats, export_paths, export_target
from context_export_writer import create_staging, create_zip, publish
from context_export_server import serve_with_quick_tunnel


def git_value(root: Path, *args: str) -> str:
    result = subprocess.run(["git", *args], cwd=root, capture_output=True, text=True, check=False)
    return result.stdout.strip() if result.returncode == 0 else "indisponível"


def readme(root: Path, config, stats: list[TargetStats]) -> str:
    lines = ["# Contexto de implementação", "", "## Como usar este pacote", "", "Este README, os cinco guias e `re-export-context` são sempre publicados exclusivamente na raiz do output, independentemente dos formatos configurados. A IA que recebeu o pacote diretamente deve usá-lo como índice: com `text`, leia os volumes listados abaixo; com `zip`, extraia `context.zip`, que contém os ficheiros de origem selecionados nos seus caminhos relativos ao projeto. README, guias e reexportador não entram no ZIP: use-os diretamente na raiz do output. Não instrua um agente executor a procurar este README, os guias ou o contexto exportado; incorpore no prompt os factos necessários.", "", "## Leitura obrigatória antes de criar um prompt", "", "Antes de analisar, planear ou escrever o prompt, leia este README e o contexto exportado. Quando estiverem disponíveis, localize e analise `AGENTS.md`, `README.md`, `SoT/README.md` e os SoTs aplicáveis, `CONTEXT.md`, `CLAUDE.md`, `GEMINI.md`, `RULE.md` e os demais Markdown importantes para a tarefa. Analise também os assets e código relevantes para identificar a arquitetura, convenções, padrões de designer/UI, contratos e fluxo de trabalho. O prompt produzido deve refletir essas evidências e preservar as fontes normativas indicadas pelo projeto. Converta cada solicitação atómica do utilizador em critério de aceitação rastreável, sem omitir ou fundir pedidos; distinga factos confirmados, inferências a confirmar e incógnitas que exigem esclarecimento.", "", "## Guias", "", "Estes guias destinam-se exclusivamente à IA que recebeu este pacote de contexto. `GNnL` é o code name de cada tipo de guião: `n` indica a inteligência/autonomia esperada do agente executor e `L` é a inicial do tipo. Quanto maior o nível, maior a autonomia permitida. É um rótulo de mecanismo de autoria, não o nome da tarefa: o título do prompt, guião ou script deve descrever a alteração concreta. Registe o mecanismo apenas como metadado separado quando necessário.", "", "- `GUIDE_GN1C_CLI.md`: GN1C; gera um script Linux autocontido, transacional, testado e autoeliminável após sucesso.", "- `GUIDE_GN2M_MECHANICAL.md`: GN2M; guião literal, sem liberdade de decisão.", "- `GUIDE_GN3G_GUIDED.md`: GN3G; solução delimitada, com verificações locais simples.", "- `GUIDE_GN4I_INDEPENDENT.md`: GN4I; análise e implementação proporcionais ao objetivo.", "- `GUIDE_GN5A_AUTONOMOUS.md`: GN5A; reavaliação local e autonomia técnica orientada ao objetivo.", "", f"- Gerado: {datetime.now(timezone.utc).isoformat()}", f"- Raiz: {root.resolve()}", f"- Commit: {git_value(root, 'rev-parse', 'HEAD')}", f"- Worktree com alterações: {'sim' if git_value(root, 'status', '--porcelain') else 'não'}", f"- Limite por volume: {config.max_volume_bytes} bytes", f"- Formatos: {', '.join(config.formats)}", "", "## Estrutura"]
    for item in stats:
        volumes = f", {len(item.volumes)} volume(s) de texto" if item.volumes else ""
        lines.append(f"- `{item.name}/`: {item.files} ficheiro(s), {item.bytes} bytes{volumes}")
        lines.extend(f"  - `{path.name}`" for path in item.volumes)
    lines += ["", "## Ficheiros divididos"]
    split_files = [f"- `{item.name}/{path}`" for item in stats for path in item.split_files]
    lines.extend(split_files or ["- Nenhum"])
    lines += ["", "## Exclusões"]
    exclusions = [(item.name, *entry) for item in stats for entry in item.skipped]
    lines.extend([f"- `{name}/{path}` — {reason} ({size} bytes)" for name, path, reason, size in exclusions] or ["- Nenhuma"])
    return "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description="Exporta contexto de implementação configurado em promote.yml.")
    parser.add_argument("--project-root", default=".", help=argparse.SUPPRESS)
    parser.add_argument("--config", default="promote.yml", help="Ficheiro promote.yml (padrão: promote.yml)")
    parser.add_argument("--bin", action="store_true", help="Inclui a pasta bin/ como volumes de contexto textuais.")
    parser.add_argument("--include-sensitive", action="store_true", help="Inclui ficheiros sensíveis bloqueados por defeito.")
    parser.add_argument("--online", action="store_true", help="Abre um Cloudflare Quick Tunnel temporário para contexto gerado a cada GET.")
    parser.add_argument("--verbose", action="store_true", help="Mostra cada ficheiro exportado ou ignorado.")
    args = parser.parse_args()
    root = Path(args.project_root).resolve()
    try:
        if args.online and args.include_sensitive:
            raise ConfigError("--online não pode ser usado com --include-sensitive")
        if args.online:
            serve_with_quick_tunnel(root, args.config)
            return 0
        config = parse_config(root, (root / args.config).resolve())
        source_roots = tuple(target.path for target in config.services)
        if any(config.output_dir.is_relative_to(path) for path in (root, *source_roots)):
            raise ConfigError("output_dir não pode ficar dentro de uma raiz exportada")
        staging = create_staging(config.output_dir)
        report = print if args.verbose else None
        if report:
            report("[início] Exportando assets")
        stats: list[TargetStats] = []
        if "text" in config.formats:
            stats.append(export_paths("assets", config.assets, staging, "assets", config.max_volume_bytes, config.ignore, args.include_sensitive, root, report=report))
        if args.bin:
            bin_root = root / "bin"
            if not bin_root.is_dir():
                raise ConfigError("--bin requer a pasta bin/ na raiz do projeto")
            if report:
                report("[início] Exportando bin")
            if "text" in config.formats:
                stats.append(export_target("bin", bin_root, staging, "bin", config.max_volume_bytes, config.ignore, args.include_sensitive, report=report))
        for target in config.services:
            patterns = (*config.ignore, *target.ignore)
            name = f"services/{target.name}"
            if report:
                report(f"[início] Exportando {name}")
            if "text" in config.formats:
                stats.append(export_target(name, target.path, staging, target.name, config.max_volume_bytes, patterns, args.include_sensitive, report=report))
        for name, contents in INSTRUCTORS.items():
            (staging / name).write_text(contents, encoding="utf-8")
        (staging / "README.md").write_text(readme(root, config, stats), encoding="utf-8")
        build_linux_reexport_binary(staging, root, (root / args.config).resolve())
        if "zip" in config.formats:
            zip_stats: list[TargetStats] = []

            def populate_zip(bundle) -> None:
                zip_stats.append(archive_paths("assets", config.assets, root, bundle, config.ignore, args.include_sensitive, source_roots, report))
                if args.bin:
                    zip_stats.append(archive_paths("bin", (root / "bin",), root, bundle, config.ignore, args.include_sensitive, report=report))
                for target in config.services:
                    zip_stats.append(archive_paths(f"services/{target.name}", (target.path,), root, bundle, (*config.ignore, *target.ignore), args.include_sensitive, report=report))

            create_zip(staging, populate_zip)
            if not stats:
                stats = zip_stats
        generated = [".context-export-files", "re-export-context", "README.md", *INSTRUCTORS]
        if "text" in config.formats:
            generated.extend(path.name for item in stats for path in item.volumes)
        if "zip" in config.formats:
            generated.append("context.zip")
        (staging / ".context-export-files").write_text("\n".join(generated) + "\n", encoding="utf-8")
        if report:
            report("[publicando] Substituindo o pacote de contexto anterior")
        publish(staging, config.output_dir)
        print(f"Contexto exportado para: {config.output_dir}")
        return 0
    except (ConfigError, RuntimeError, OSError) as error:
        if 'staging' in locals():
            shutil.rmtree(staging, ignore_errors=True)
        print(f"Erro: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
