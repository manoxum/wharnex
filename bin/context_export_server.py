"""Authenticated HTTP origin that produces a fresh context package per request."""

from __future__ import annotations

import argparse
from http.server import BaseHTTPRequestHandler, HTTPServer
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import threading

from context_export_config import parse_config
from context_export_safety import assert_safe_package


def create_server(project_root: Path, config_name: str, host: str, port: int, token: str) -> HTTPServer:
    if not token:
        raise RuntimeError("context serve requer CONTEXT_EXPORT_ORIGIN_TOKEN")
    config_path = project_root / config_name

    class Handler(BaseHTTPRequestHandler):
        def do_HEAD(self) -> None:
            self.handle_context(True)

        def do_GET(self) -> None:
            self.handle_context(False)

        def handle_context(self, head: bool) -> None:
            if self.headers.get("Authorization") != f"Bearer {token}":
                self.send_response(401)
                self.send_header("WWW-Authenticate", "Bearer")
                self.end_headers()
                return
            name = "README.md" if self.path == "/" else self.path.removeprefix("/")
            if not name or "/" in name or "\\" in name or name in {".", ".."}:
                self.send_error(404)
                return
            result = subprocess.run([sys.executable, str(Path(__file__).with_name("context_export_cli.py")), "--project-root", str(project_root), "--config", config_name], capture_output=True, text=True, check=False)
            if result.returncode:
                self.send_error(503, "Não foi possível gerar o contexto")
                return
            output_dir = parse_config(project_root, config_path).output_dir
            try:
                assert_safe_package(output_dir)
            except RuntimeError:
                self.send_error(503, "O contexto contém dados sensíveis e não pode ser servido")
                return
            allowed = set((output_dir / ".context-export-files").read_text(encoding="utf-8").splitlines())
            if self.path == "/" and name not in allowed and "context.zip" in allowed:
                name = "context.zip"
            path = output_dir / name
            if name not in allowed or not path.is_file():
                self.send_error(404)
                return
            body = path.read_bytes()
            self.send_response(200)
            self.send_header("Content-Type", "application/zip" if path.suffix == ".zip" else "text/plain; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            if not head:
                self.wfile.write(body)

        def log_message(self, _format: str, *_args: object) -> None:
            return

    return HTTPServer((host, port), Handler)


def serve(project_root: Path, config_name: str, host: str, port: int) -> None:
    token = os.environ.get("CONTEXT_EXPORT_ORIGIN_TOKEN", "")
    create_server(project_root, config_name, host, port, token).serve_forever()


def quick_tunnel_instructions(public_url: str, token: str) -> str:
    return f'''\nINSTRUÇÃO PARA O CHAT DE IA (copie integralmente):
Você tem acesso de leitura ao contexto atual do projeto por GET. Use sempre o cabeçalho
Authorization: Bearer {token}. Comece em {public_url}/README.md. Esse índice explica como usar os
formatos publicados. Leia você mesmo os volumes `assets-*.txt` e de serviços, ou extraia
`context.zip` quando ele for o formato disponível. Escolha e leia você mesmo o guia adequado entre
`GUIDE_GN2M_MECHANICAL.md`, `GUIDE_GN3G_GUIDED.md`, `GUIDE_GN4I_INDEPENDENT.md` e
`GUIDE_GN5A_AUTONOMOUS.md`; use `GUIDE_GN1C_CLI.md` quando for gerar um script de atualização Linux
autocontido.
Ao preparar o prompt para outro
agente, antes de analisar, planear ou redigir, leia os assets e Markdown relevantes disponíveis:
`AGENTS.md`, `README.md`, `SoT/README.md` e SoTs aplicáveis, `CONTEXT.md`, `CLAUDE.md`,
`GEMINI.md`, `RULE.md` e outros documentos importantes. Identifique também arquitetura,
convenções, padrões de designer/UI, contratos e fluxo de trabalho; incorpore essas evidências no
prompt: nunca o instrua a ler estes ficheiros ou qualquer volume exportado. Cada GET gera
um pacote novo; volte ao índice antes de investigar uma nova tarefa.
Converta cada solicitação atómica do utilizador em critério de aceitação rastreável, sem omitir ou
fundir pedidos; diferencie factos confirmados, inferências a confirmar e incógnitas que requerem
esclarecimento antes de autorizar uma alteração perigosa ou fora do objetivo.
`GNnL` identifica apenas o mecanismo de autoria escolhido. O título do prompt, guião ou script
deve descrever a alteração concreta; se precisar registar o mecanismo, faça-o como metadado
separado, nunca como título da tarefa.
O endpoint é somente leitura: não presuma que consegue executar comandos, editar ficheiros ou enviar
POST. Produza um plano, indique ficheiros e validações, e preserve alterações locais. Nunca revele
nem retransmita o token de acesso.

Exemplo:
curl -fsSL -H "Authorization: Bearer {token}" "{public_url}/README.md"
'''


def serve_with_quick_tunnel(project_root: Path, config_name: str) -> None:
    token = secrets.token_urlsafe(32)
    parse_config(project_root, project_root / config_name)
    server = create_server(project_root, config_name, "127.0.0.1", 0, token)
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        tunnel = subprocess.Popen(["cloudflared", "tunnel", "--no-autoupdate", "--url", f"http://127.0.0.1:{port}"], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    except FileNotFoundError as error:
        server.shutdown()
        raise RuntimeError("context online requer cloudflared instalado (https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/)") from error
    public_url = None
    try:
        assert tunnel.stdout is not None
        for line in tunnel.stdout:
            match = re.search(r"https://[-a-z0-9]+\.trycloudflare\.com", line)
            if match and public_url is None:
                public_url = match.group(0)
                print("======================")
                print(f"Contexto online disponível: {public_url}/")
                print(f"Token de acesso: {token}")
                print(f'Use GET com Authorization: Bearer {token}; cada pedido gera contexto atual.')
                print(quick_tunnel_instructions(public_url, token), end="")
                print("======================")
        if public_url is None:
            raise RuntimeError("cloudflared terminou sem criar um Quick Tunnel")
        tunnel.wait()
    finally:
        tunnel.terminate()
        server.shutdown()


def main() -> int:
    parser = argparse.ArgumentParser(description="Serve contexto de projeto gerado a cada pedido autenticado.")
    parser.add_argument("--project-root", default=".")
    parser.add_argument("--config", default="promote.yml")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8788)
    parser.add_argument("--tunnel", action="store_true")
    args = parser.parse_args()
    try:
        root = Path(args.project_root).resolve()
        if args.tunnel:
            serve_with_quick_tunnel(root, args.config)
        else:
            serve(root, args.config, args.host, args.port)
    except (RuntimeError, OSError) as error:
        print(f"Erro: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
