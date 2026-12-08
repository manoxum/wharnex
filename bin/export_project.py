#!/usr/bin/env python3
"""
Script para mapear todos os arquivos de um projeto e exportar seus conteúdos
para um único arquivo de texto (útil para fornecer contexto a assistentes de IA).

Colocar na pasta bin/ e executar a partir da raiz do projeto com:
    ./bin/export_project.py . -o ../project-context/nome_do_projeto/files.txt
"""

import os
import sys
import argparse
import fnmatch
from pathlib import Path

# Pastas e padrões comuns a serem ignorados
DEFAULT_IGNORE_DIRS = {
    '.git', '__pycache__', 'node_modules', 'venv', 'env', '.venv',
    '.idea', '.vscode', 'dist', 'build', 'target', '.mypy_cache',
    '.pytest_cache', 'logs', 'tmp', 'temp', 'coverage', '.terraform',
    'bin',  # não incluir o próprio script
}

DEFAULT_IGNORE_EXT = {
    '.pyc', '.pyo', '.so', '.dll', '.exe', '.bin', '.jpg', '.jpeg',
    '.png', '.gif', '.ico', '.mp4', '.mp3', '.zip', '.tar', '.gz',
    '.pdf', '.docx', '.xlsx', '.db', '.sqlite', '.class', '.jar'
}

# Tamanho máximo por arquivo (em bytes) – evita arquivos enormes
MAX_FILE_SIZE = 1_000_000  # 1 MB


def should_ignore(path: Path, ignore_dirs: set, ignore_ext: set, ignore_patterns: list = None) -> bool:
    """Verifica se o caminho deve ser ignorado."""
    if ignore_patterns is None:
        ignore_patterns = []

    # Ignora diretórios específicos
    for part in path.parts:
        if part in ignore_dirs:
            return True

    # Ignora arquivos por extensão
    if path.suffix in ignore_ext:
        return True

    # Ignora por padrões glob
    for pattern in ignore_patterns:
        if fnmatch.fnmatch(path.name, pattern):
            return True

    return False


def is_binary_file(file_path: Path, sample_size: int = 1024) -> bool:
    """Verifica se um arquivo é binário (lê os primeiros bytes)."""
    try:
        with open(file_path, 'rb') as f:
            chunk = f.read(sample_size)
        return b'\0' in chunk
    except Exception:
        return True


def export_project(root_dir: Path, output_file: Path, ignore_dirs: set, ignore_ext: set,
                   ignore_patterns: list, verbose: bool = True):
    """Percorre o projeto e escreve todos os arquivos no arquivo de saída."""

    output_file.parent.mkdir(parents=True, exist_ok=True)
    total_files = 0
    skipped_bin = 0
    skipped_large = 0

    with open(output_file, 'w', encoding='utf-8', errors='replace') as out:
        out.write(f"# EXPORTAÇÃO COMPLETA DO PROJETO\n")
        out.write(f"# Diretório raiz: {root_dir.resolve()}\n")
        out.write(f"# Gerado em: {Path(__file__).resolve()}\n\n")

        for root, dirs, files in os.walk(root_dir):
            root_path = Path(root)

            # Remove diretórios ignorados para evitar percorrê-los
            dirs[:] = [d for d in dirs if d not in ignore_dirs]

            for file in files:
                file_path = root_path / file
                rel_path = file_path.relative_to(root_dir)

                if should_ignore(file_path, ignore_dirs, ignore_ext, ignore_patterns):
                    continue

                if file_path == output_file.resolve():
                    continue  # evita incluir o próprio arquivo gerado

                total_files += 1

                # Verifica se é binário
                if is_binary_file(file_path):
                    skipped_bin += 1
                    if verbose:
                        print(f"  [ignorado binário] {rel_path}")
                    continue

                # Verifica tamanho
                file_size = file_path.stat().st_size
                if file_size > MAX_FILE_SIZE:
                    skipped_large += 1
                    if verbose:
                        print(f"  [ignorado grande >{MAX_FILE_SIZE//1024}KB] {rel_path} ({file_size//1024}KB)")
                    continue

                if verbose:
                    print(f"  exportando: {rel_path}")

                # Escreve cabeçalho do arquivo
                out.write(f"\n{'='*80}\n")
                out.write(f"ARQUIVO: {rel_path}\n")
                out.write(f"{'='*80}\n\n")

                # Lê e escreve o conteúdo
                try:
                    with open(file_path, 'r', encoding='utf-8', errors='replace') as f_in:
                        out.write(f_in.read())
                        if not f_in.read().endswith('\n'):
                            out.write('\n')
                except Exception as e:
                    out.write(f"[ERRO AO LER ARQUIVO: {e}]\n")

    print(f"\n✅ Exportação concluída!")
    print(f"   Arquivo gerado: {output_file.resolve()}")
    print(f"   Arquivos processados: {total_files}")
    print(f"   Ignorados (binários): {skipped_bin}")
    print(f"   Ignorados (muito grandes): {skipped_large}")


def main():
    parser = argparse.ArgumentParser(
        description="Exporta todo o conteúdo de um projeto para um único arquivo de texto."
    )
    parser.add_argument(
        'project_dir', nargs='?', default='.',
        help="Diretório raiz do projeto (padrão: diretório atual)"
    )
    parser.add_argument(
        '-o', '--output', required=False,
        help="Arquivo de saída. Ex: ../project-context/meu_projeto/files.txt"
    )
    parser.add_argument(
        '--ignore-dirs', nargs='+', default=[],
        help="Pastas adicionais a ignorar"
    )
    parser.add_argument(
        '--ignore-ext', nargs='+', default=[],
        help="Extensões adicionais a ignorar (ex: .log .tmp)"
    )
    parser.add_argument(
        '--ignore-patterns', nargs='+', default=[],
        help="Padrões glob para ignorar (ex: '*.log' 'test_*')"
    )
    parser.add_argument(
        '--no-verbose', action='store_true',
        help="Não exibe cada arquivo processado (modo silencioso)"
    )

    args = parser.parse_args()

    root_dir = Path(args.project_dir).resolve()
    if not root_dir.is_dir():
        print(f"Erro: '{root_dir}' não é um diretório válido.")
        sys.exit(1)

    # Define arquivo de saída padrão (fora do projeto)
    if args.output:
        output_file = Path(args.output).resolve()
    else:
        # Fallback: ../project-context/<nome>/files.txt
        project_name = root_dir.name
        output_file = root_dir.parent / "project-context" / project_name / "files.txt"

    # Junta listas de ignorados
    ignore_dirs = DEFAULT_IGNORE_DIRS.union(set(args.ignore_dirs))
    ignore_ext = DEFAULT_IGNORE_EXT.union(set(args.ignore_ext))
    ignore_patterns = args.ignore_patterns

    export_project(
        root_dir=root_dir,
        output_file=output_file,
        ignore_dirs=ignore_dirs,
        ignore_ext=ignore_ext,
        ignore_patterns=ignore_patterns,
        verbose=not args.no_verbose
    )


if __name__ == '__main__':
    main()