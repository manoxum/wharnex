# Arquitetura do `bin`

`bin/promote` é o entrypoint público. Ele carrega módulos de `src/`, que
separam parsing, operações de imagem, Compose, credenciais e utilitários.
`promote.yml` e os ficheiros Compose pertencem ao projeto consumidor; o
submódulo apenas os interpreta.

Uma mudança de comportamento público deve atualizar o parser, a ajuda, a
completion Bash e este diretório SoT quando aplicável.

O submódulo deve permanecer independente: não incluir caminhos ou serviços
específicos de Bindnet, nem assumir um registry além do contrato Docker Hub
já exposto pelo `promote`.

No Windows, `promote.ps1` encaminha os argumentos do PowerShell ao entrypoint Bash usando o Git Bash instalado pelo Git for Windows.