# `bin` — ferramentas operacionais reutilizáveis

Este submódulo contém scripts portáveis para operar projetos Docker Compose.
Ele não conhece regras de negócio do repositório que o consome; essas regras
devem permanecer no projeto pai.

O entrypoint principal é `bin/promote`. Ele prepara contextos de build,
constrói imagens, publica tags e promove imagens entre estágios. Use
`bin/promote --help` para a referência de linha de comando.

## Documentação canónica

Leia [AGENTS.md](AGENTS.md) antes de alterar scripts. A fonte de verdade
específica deste submódulo está em [SoT/](SoT/README.md):

- [arquitetura](SoT/architecture.md);
- [contrato do `promote`](SoT/promote.md);
- [credenciais e segurança](SoT/authentication.md).

## Integração num projeto

O projeto consumidor fornece `promote.yml`, os ficheiros Compose, `VERSION` e
as variáveis de ambiente. Credenciais por conta ficam em `.promote/<conta>/`
após `bin/promote auth copy <conta>`; esta pasta deve estar sempre ignorada
pelo Git.

Para publicar a mesma imagem em várias contas:

```bash
bin/promote build --dockerhub equipa-a --dockerhub equipa-b
bin/promote publish --dockerhub '*'
```

O `'*'` deve ser citado ou escapado para impedir a expansão pelo shell e só
inclui perfis copiados para `.promote/` no projeto atual.

Os builds iniciados por `bin/promote` exportam sempre `BUILD_WITH_TEST=true`,
mesmo que o ambiente indique `false`. O Compose do projeto consumidor deve encaminhar
essa variável para os argumentos dos Dockerfiles que implementam a seleção de testes.
A regra abrange build, publicação com build e rebuilds de run/dev/watch; operações
que apenas promovem imagens existentes não repetem testes.

## Windows e PowerShell

Instale o Git for Windows para disponibilizar o Git Bash. No PowerShell, use `bin/promote.ps1` para encaminhar os argumentos ao entrypoint Bash:

```powershell
.\bin\promote.ps1 run --build
.\bin\promote.ps1 run deploy
```

`GIT_BASH_PATH` pode apontar para `bash.exe` quando ele estiver instalado fora dos caminhos padrão do Git for Windows.
Os comandos Compose `run`, `stop`, `dev` e `watch` não dependem de `jq`.
Comandos de build e publicação que analisam imagens continuam a exigir `jq`.