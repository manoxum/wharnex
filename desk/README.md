# Wharnex Desk (`desk/`)

Distribuição **desktop nativa** do Wharnex (este repositório) para **Linux e Windows, sem Docker**. O modo Docker (`compose.yml`, `make build`/`make start`) continua a ser o modo principal e não é alterado por esta pasta; `desk/` só acrescenta a geração de binários/pacotes nativos e o arranque fora do Docker.
Cada serviço do `compose.yml` original passa a ser um processo nativo gerido por um supervisor, tudo ligado só a
`127.0.0.1`, com os dados no diretório do utilizador. O Docker deixa de ser necessário para correr a aplicação; só é
usado (opcionalmente, ligando-se ao daemon do anfitrião) para a **monitorização de contentores** e para o modo de
execução `docker`. Nada corre dentro do Docker.

O código do Wharnex **não é duplicado**: o build nativo compila diretamente `services/backend`, `services/frontend`, `services/webapp` e `services/desktop` deste repositório. Esta pasta foi migrada do antigo repositório `manoxum/wharnex-desk` (vendorizado), que deixou de ser necessário.

## Serviços (compose → nativo)

| Compose | Nativo | Porta (127.0.0.1) |
|---|---|---|
| `database` (postgres 17) | `deps/postgres` (binários 17.12.0, theseus-rs), `initdb` automático | 6981 |
| `minio` (pgsty/silo) | `deps/silo` (`RELEASE.2026-10-18T00-00-00Z`) | 6982 (API), 6983 (consola) |
| `tunnel` | `bin/wharnex-tunnel` (opcional: a falha não derruba a stack) | 6984 |
| `backend` | `bin/wharnex-backend` (Go, `cmd/harness`) | 6980 (+ pprof 6985) |
| `frontend` | `web/frontend` servido pelo supervisor | gateway 6971 |
| `webapp` | `web/webapp` servido pelo supervisor | gateway remoto 6970 |
| `gateway` (nginx) | gateway do supervisor (`/api` → backend, SPA, WebSocket/streams, sem timeouts de leitura) | 6971 / 6970 |

O gateway **6971** serve o frontend e `/api/` (apaga o cabeçalho `X-Wharnex-Remote`); o **6970** serve o webapp do
ingress remoto (origem dos túneis) e marca `X-Wharnex-Remote: 1`. O supervisor recusa gateways fora de loopback.
As portas podem ser mudadas no assistente de setup.

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `../services/{backend,frontend,webapp,desktop}` | Código do Wharnex, compilado diretamente (sem cópias). Os ajustes de plataforma (Windows) vivem no próprio backend como pares `*_unix.go`/`*_windows.go` (`sandboxenv/disk_*`, `selfevolution/detach_*`, `selfevolution/buildhost/access_*`); em Linux/Docker o comportamento é o mesmo de antes |
| `launcher/` | `wharnex-desk[.exe]`: splash → preparação (segredos, dependências, initdb) → serviços → Desktop; atualizador por releases GitHub. Modos `--services`, `--bootstrap`, `--restart`, `--stop`, `--update`, `--no-desktop`, `--version` |
| `supervisor/` | `wharnex-supervisor[.exe]`: arranca/vigia/para os processos (ordem, `waitTcp/waitHttp`, `oneShot`, `optional`, reinício `on-failure`, comando de paragem do Postgres) e serve os gateways |
| `desktop-shell/` | Electron: splash (`--splash`), **assistente de setup** (Acesso · Planeador · Execução · Docker · Revisão) e o Desktop completo do Wharnex (`../services/desktop`, copiado para `desktop-shell/wharnex` no empacotamento; ignorado pelo git) |
| `config/` | `supervisor.template.json` (processos e gateways) e `deps.json` (URLs + sha256 das dependências de terceiros) |
| `scripts/` | `build-linux.sh`, `build-windows.sh`, `release.sh`, `sign-windows.sh`, `winres.sh`, `lib.sh` |
| `installer/` | `install.sh` + `.desktop` + unidade systemd `--user` (Linux); `install.ps1` + `wharnex-desk.iss` (Windows) |

A versão do pacote é o `VERSION` da raiz do repositório. Toda a saída vai para `desk/dist/` (ignorado pelo git); o `dist/` de produção da raiz e `services/*/dist` nunca são tocados (o Vite escreve em `desk/dist/web-build`).

## Dados, segredos e modelo de execução

A instalação é **por utilizador** (o backend precisa do `HOME`, git, ssh e dos projetos do utilizador; por isso não corre como serviço de sistema/SYSTEM).

* App (substituída pelas atualizações): Linux `~/.local/opt/wharnex-desk`, Windows `%LOCALAPPDATA%\Programs\WharnexDesk`.
* Dados: Linux `${XDG_DATA_HOME:-~/.local/share}/wharnex-desk`, Windows `%LOCALAPPDATA%\WharnexDesk`
  (`deps/`, `postgres/`, `minio/`, `state/`, `config/`, `logs/`, `run/`, `setup.env`).
* **Segredos gerados no primeiro arranque** (`config/secrets.env`, 0600, crypto/rand, nunca regenerados): palavra-passe da base,
  utilizador/palavra-passe do MinIO, token do tunnel. Não existem segredos no repositório nem no pacote.
* `setup.env` (assistente, 0600) tem a última palavra sobre os valores por omissão.
* Serviços: Linux `systemctl --user` (`wharnex-desk.service`) ou processo direto; Windows processo direto do utilizador (`-AutoStart` no `install.ps1` arranca-os no início de sessão).

## Docker (opcional)

* O backend liga-se ao daemon do anfitrião (`DOCKER_HOST`, definível no passo “Docker” do setup) apenas para listar/ver logs/arrancar/parar contentores.
* **Execução de comandos dos planos:** omissão `docker` (como no original; requer Docker e a imagem do runner). Sem Docker, escolha `local` no setup:
  os comandos correm **diretamente no utilizador, sem fronteira de contentor**, e exige consentimento explícito (`HARNESS_ALLOW_LOCAL_SANDBOX`).
* Não suportado nesta distribuição (o modo Docker do Wharnex continua a suportá-los): a auto-evolução por stack Docker (`WHARNESS_SERVICES_MODE=stack`, handover/rolling) e os helpers de ponte `terminald/hostpty` (o backend corre no anfitrião).

## Build

Requisitos (anfitrião; este build nativo é uma exceção deliberada à regra de build em contentor, porque produz binários e pacotes para o anfitrião, ver `adr/ADR-0105`): Go (versão do `services/backend/go.mod`), Node 22, npm; `zip`/`tar`; para Windows com assinatura `osslsigncode` ou Java (jsign).

```bash
make desk-build-linux       # ou: desk/scripts/build-linux.sh   -> desk/dist/linux + desk/dist/release/wharnex-desk-<ver>-linux-amd64.tar.gz
make desk-build-windows     # ou: desk/scripts/build-windows.sh -> desk/dist/win32 + desk/dist/release/wharnex-desk-<ver>-windows-amd64.zip (assina; SIGN=off salta)
make desk-test              # testes do supervisor, launcher e setup + cross-compilação Windows
make build                  # (raiz) compila a aplicação/stack; não cria os binários nativos de release
make desk-build-all         # (raiz) cria os binários nativos para Linux e Windows
make publish                # compila tudo e PUBLICA: imagens no Docker Hub + release no GitHub (pacotes do desk + compose.yml)
make release                # publica o build disponível (VERSION igual); se faltar, compila o que falta e publica
# DRY_RUN=1 make release  mostra o que faria sem executar nem publicar. Orquestrador: desk/scripts/desk-build.sh
# (conta Docker Hub: WHARNEX_DOCKERHUB_NAMESPACE, ou a sessão do docker, ou o dono do repositório; o compose.yml gerado não leva segredos, só ${VARIÁVEIS})
# opções: SKIP_DESKTOP=1  SKIP_WEB=1
```

Os scripts **não publicam**. Para publicar uma release (requer `gh` com escrita): `PUBLISH=1 desk/scripts/release.sh` (variáveis `PLATFORM`, `RELEASE_REPO`, `RELEASE_PROJECT`).
Windows: compilar `installer/wharnex-desk.iss` com Inno Setup (`iscc /DVersion=<ver>`) → `WharnexDesk-Setup-<ver>.exe`.

**Incrementar a versão antes de publicar:** `make publish INCREMENT=1` ou `make release INCREMENT=1` (também `make publish incremente`) somam 1 ao último número da `VERSION` (ex.: `v1.3.44.12` → `v1.3.44.13`) antes de compilar e publicar; sem isto, publicar uma versão cujos assets já existem falha (os assets nunca se sobrescrevem). `DRY_RUN=1` mostra a nova versão sem a gravar. O `make` recusa `--incremente` (rejeita opções que não conhece antes de ler o Makefile), por isso use `INCREMENT=1`, a palavra `incremente` ou os atalhos `make publish-increment` / `make release-increment`.

**Windows e antivírus:** os `.exe` próprios levam recurso de versão e manifest `asInvoker`, não são empacotados (sem UPX nem `-s -w`) e são assinados (Authenticode + carimbo de tempo). `scripts/verify-windows.py` audita-os no fim do build (`VERIFY=off` salta). Um certificado autoassinado não evita avisos do SmartScreen/Defender: use `SIGN_PFX` com um certificado de CA pública (OV/EV) e submeta os binários em https://www.microsoft.com/wdsi/filesubmission.

**Credenciais do Docker Hub:** `make publish`/`make release` usam o perfil copiado com `./bin/promote auth copy <utilizador>` (fica em `.promote/<utilizador>/`, fora do git). Com um só perfil usam-no; com vários perguntam em qual publicar; sem terminal exigem `DOCKERHUB_PROFILE=<utilizador>`. Sem perfis usam a sessão normal do docker.

**Limpeza:** depois de publicar com sucesso, `make publish`/`make release` apagam sozinhos os artefactos de build do desk (pacotes, builds por plataforma, cópias de trabalho; tudo ignorado pelo git) para poupar espaço; `KEEP_DIST=1` mantém-nos. `make clean` faz essa limpeza à mão (no wharnex, `make clean` também pára a stack e limpa o resto, e `make desk-clean` limpa só o desk). Não apaga `node_modules`; o build seguinte volta a compilar tudo.

## Instalação

```bash
# Linux (a partir do .tar.gz da release ou de dist/linux)
./installer/install.sh            # a partir do pacote extraído; de uma árvore de código: desk/installer/install.sh --payload desk/dist/linux. --uninstall [--purge] para remover
```
```powershell
# Windows
.\installer\install.ps1           # -AutoStart, -Uninstall [-Purge]
```
No primeiro arranque o launcher descarrega **PostgreSQL 17 e Silo** (≈80 MB, sha256 verificado contra `config/deps.json`), gera os segredos e inicializa a base.
Depois abre o assistente de setup, grava `setup.env` e reinicia os serviços.

## Atualizações

`version.json` (`project`, `version`, `repo`) no pacote indica ao launcher onde procurar: a maior release estável com tag `wharnex-desk-v<versão>` em **`manoxum/wharnex`** (as outras tags/releases do repositório são ignoradas; `release.sh` publica com `--latest=false` para não tomar o selo «Latest» do repositório);
sha256 conferido contra `SHA256SUMS`, aplicação com rollback (`bin/`, `web/`, `desktop/`, launcher, config do pacote; **nunca** dados, `deps/` nem segredos).
`WHARNEX_DESK_UPDATE=off` desativa; `WHARNEX_DESK_UPDATE_REPO`, `_API`, `_TOKEN` ajustam a origem.

**Transição:** o nome de projeto de release (`wharnex-desk`), os binários, pastas de instalação/dados, unidade systemd e variáveis `WHARNEX_DESK_*` mantêm-se; só o repositório de releases passou de `manoxum/wharnex-desk` para `manoxum/wharnex`. Nunca foi publicada nenhuma release binária no repositório antigo, logo não há instalações a migrar. Uma instalação cujo `version.json` ainda aponte para `manoxum/wharnex-desk` deve ser corrigida editando `repo` para `manoxum/wharnex` (ou reinstalando a partir de uma release do novo repositório).

## Testes

```bash
(cd desk/supervisor && go test ./...)     # supervisor falso (processos fake), gateway, cabeçalhos, loopback
(cd desk/launcher && go test ./...)       # segredos, dependências (download/sha256/extração segura), atualizador, template
(cd desk/desktop-shell && npm test)       # esquema/validação do setup
(cd services/backend && go build ./... && GOOS=windows go build ./cmd/...)
```

## Estado / por validar

* **Validado em Linux** (build + stack real com Postgres 17 e Silo: bootstrap, arranque, gateways, `/api/health`, `--restart`, `--stop`). **Não testado em Windows nem em Electron com ecrã**: só cross-compilação e testes unitários.
* Os terminais Windows usam ConPTY (Windows 10 1809+) e Git for Windows (`bash.exe`); a execução real em Windows ainda exige validação num PC Windows. O assistente e Definições → Workspace → Runtime nativo permitem testar/dar o caminho do Git Bash, uma pasta adicional de CLIs e o contexto ou endpoint local do Docker. Instale Codex/Claude separadamente.
* As ferramentas Docker ficam ocultas quando a integração está desativada ou o daemon não responde, reaparecendo quando estiver disponível. Isto não altera a escolha Protected nem ativa execução local. A imagem do runner deve existir no daemon selecionado.
* Guardar alterações nativas preserva as restantes definições. Aplicar requer um reinício explícito dos serviços, que fecha os PTYs nativos; as conversas guardadas podem ser retomadas. A reconexão de um terminal inexistente nunca abre uma shell vazia como se o CLI tivesse sido recuperado.
* Pacote PostgreSQL para Windows (theseus-rs, MSVC) pode precisar do runtime VC++ instalado.
* O Desktop completo do Wharnex é carregado dentro do shell Electron; o empacotamento e o arranque real precisam de validação em máquina com ambiente gráfico (há fallback `WHARNEX_DESK_SHELL=simple`).
* O frontend é construído com `VITE_WHARNESS_INSTANCE_ID` vazio (a etiqueta da instância vive só no runtime/Desktop).
* Releases binárias ainda não publicadas (a publicação é decisão do operador); certificado de assinatura Windows próprio (gerado em `~/.config/wharnex-desk-signing`) a substituir por um de CA pública.
* `database-init` (`createdb`) regista um erro inofensivo (“already exists”) em cada arranque após o primeiro.

**Coexistência com o Compose.** O stack Compose do checkout publica o seu gateway em `127.0.0.1:6969`
(`WHARNESS_GATEWAY_PORT`) e o desk usa o bloco 6970–6985, pelo que as duas versões podem correr ao mesmo tempo, cada
uma com a sua base de dados e o seu armazenamento. O Compose não publica nenhuma outra porta no anfitrião.

### Base de dados SQLite

As instalações novas usam SQLite embutido, sem descarregar nem arrancar PostgreSQL.
O mesmo modo é usado pelo arranque Docker/servidor canónico. Instalações antigas
mantêm a sua base PostgreSQL até uma migração offline verificada; os volumes e
clusters antigos são preservados. O pacote inclui `bin/wharnex-db` para migração,
backup consistente e reset explicitamente confirmado. Consulte
[SQLite e migração](../docs/storage/sqlite-migration.md) antes de mudar uma instalação
com dados. O ficheiro, WAL e locks precisam de disco local partilhado pelos backends.
