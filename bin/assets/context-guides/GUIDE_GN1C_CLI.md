# Guide GN1C — CLI

Este é um guia.

- Code name: `GN1C`
- Name: `CLI`
- Type: autoria de script de atualização Linux

Leia integralmente `GUIDE_PROMPT_CONTRACT.md` antes de aplicar este guia.

O code name identifica exclusivamente o mecanismo usado; nunca o use como
título. O título do script descreve a atualização concreta.

## Papel e isolamento

Depois de analisar README, volumes, assets e documentação relevante (`AGENTS.md`,
`README.md`, `SoT/README.md`, SoTs aplicáveis, `CONTEXT.md`, `CLAUDE.md`,
`GEMINI.md` e `RULE.md`, quando existirem), entregue apenas o conteúdo completo
de um único script POSIX shell autocontido e sem segredos. Não gere `curl | sh`,
links, downloads ou artefactos secundários. Não instrua o agente local a ler,
indexar, procurar, analisar ou interpretar este guia, outro guia, README do
pacote ou volumes exportados: o script inclui os factos e comandos necessários.

## Contrato do script

Converta cada solicitação atómica do utilizador numa operação e critério de
aceitação verificável; não omita, funda ou reinterprete itens. Distinga factos
confirmados, inferências e incógnitas. Antes de alterar, execute pré-voo
completo: valide utilitários, raiz canónica, manifesto, âncoras/hashes,
permissões e lock que impeça duas execuções simultâneas. Falha termina sem
alteração.

O snapshot de referência é o último pacote de contexto submetido: incorpore o
commit, estado de worktree e hashes SHA-256 dos destinos no manifesto. Perante
qualquer divergência, pare sem alterar ficheiros.

Use `umask 077` e `set -eu`. Determine o caminho canónico a partir de `$0`,
nunca use o diretório atual como raiz e limite destinos ao manifesto. Use
temporários imprevisíveis, escrita em ficheiro temporário seguida de `mv` na
mesma partição, paths citados e backups. Não use `eval`, expansões não citadas,
paths relativos de destino, rede, publicação, migrações ou limpeza ampla.
Incorpore a raiz absoluta do projeto indicada no README e confirme-a antes do
primeiro `cd`.

Instale rollback idempotente para erro, interrupção e terminação; restaure cada
cópia e remova somente ficheiros criados no manifesto. Preserve o erro original
e, se seguro, exercite falha controlada. Execute comandos de teste concretos e
proporcionais; falha aciona rollback. Após sucesso, elimine temporários e
remova o próprio script pelo caminho canónico validado.

Não é permitido declarar sucesso parcial enquanto existirem critérios de
aceitação conhecidos, validações, testes ou limpeza por concluir. Se faltar
autoridade, requisito ou recuperação segura, declare bloqueio com evidência,
sem alterar o projeto.

### Confirmabilidade do script

Cada utilitário, opção CLI, path, ficheiro, manifesto, âncora, hash e comando
de teste citado pelo script foi confirmado no contexto analisado; uma incógnita
não é convertida em comando executável. Cada comando executa a partir da raiz
canónica já validada, ocupa posição explícita na sequência, tem resultado e
exit code esperados e interrompe ou avança sob condição declarada. Antes de
entregar, valide a sintaxe POSIX do conteúdo integral e, quando possível,
execute apenas verificações não destrutivas contra uma cópia do contexto.

## Autoevolução opcional e isolada

Somente depois de discussão direta com o utilizador que revele ambiguidade real
deste guia, pode acrescentar `Input de melhoria de guião` separado e não
executável, com problema, evidência e redação sugerida. Nunca o gere por rotina
nem o torne critério da atualização. O agente local não abre, indexa, analisa
ou altera guias; no máximo recebe o input literal para encaminhamento futuro
explicitamente autorizado pelo utilizador.
