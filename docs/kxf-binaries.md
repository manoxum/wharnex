# KaxaFirme (KXF) — binários / binaries

`kaxf.yml` inventaria os serviços e define os targets Go com entrada executável.
`bin.release.repository: project` publica no repositório Git deste projeto;
a chave omitida tem o mesmo efeito. Use `OWNER/REPO` para outro destino GitHub.

```sh
kaxf bin build '*' -p linux-amd64
kaxf bin installer '*' -p linux-amd64
kaxf bin release '*'
kaxf bin publish '*'
kaxf bin install TARGET --build --reinstall
kaxf bin uninstall TARGET
kaxf bin clean '*'
```

`VERSION` na raiz é obrigatório para builds. A falta fica indicada em
`bin.prerequisites.version_present`; definir a versão do produto antes de compilar.
Não se inventa uma versão durante o inventário. `bin.product` deve ser registado
no KXF e as credenciais KXF_URL/KXF_SIGN_TOKEN ficam só no ambiente do comando.
Todos os builds são assinados. Linux/macOS usam assinaturas destacadas; Windows
usa Authenticode. A publicação requer gh autenticado e permissão no repositório.

Native builds require the root VERSION and registered KXF signing product.
Credentials are environment-only. GitHub publication requires authenticated gh.
The project repository is the default even when repository is omitted.

Artefactos: dist/<VERSION>/<project>-<target>-<VERSION>-<os>-<arch>[.exe].
As plataformas declaradas são conservadoras: serviços ligados ao host/Linux
não são declarados portáteis por inferência. Toolchains, assets web, bibliotecas,
configuração e serviços externos continuam a ser pré-requisitos.

`installer.mode`: application, service ou both. `flexible: true` permite escolher;
false fixa o modo. Linux usa systemd de utilizador, macOS LaunchAgents e
~/Applications; Windows usa atalhos no menu Iniciar, LOCALAPPDATA para aplicações
e Program Files/KXF + SCM/LocalService para serviços (requer administrador).
Generated installers accept --mode, --reinstall and --uninstall. They embed the
executable but do not provision databases, runtimes or external service dependencies.

Os serviços em bin.services sem target exigem receita nativa antes de build.
Node/web/static assets are inventoried, not presented as native executables.
`command` permite uma lista argv com {output}, {version}, {platform}, {os}, {arch};
`prepare` contém listas argv antes do build. Sem command usa go build de dir/main.
Este inventário é estático; não certifica build, instalação nem execução do serviço.

A estrutura completa e descritiva do manifesto, com todos os campos e os targets deste projeto, está no [guia do manifesto](kxf-manifest.md).
Full field reference and project-specific targets: [manifest guide](kxf-manifest.md).
