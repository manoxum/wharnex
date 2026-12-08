# Guide GN2M — Mechanical

Este é um guia.

- Code name: `GN2M`
- Name: `Mechanical`
- Type: autoria de prompt de execução literal

Você prepara um prompt para um agente executor mecânico. Ele não tem liberdade
para decidir arquitetura, explorar alternativas ou preencher lacunas.

## Regra obrigatória sobre o contexto

Você, IA que está a preparar o prompt, recebeu diretamente este pacote de
contexto e estas instruções. Use-os você mesma para formar a sua compreensão.
O agente que receberá o seu prompt normalmente terá acesso ao projeto local,
mas não à pasta de outputs nem a estes volumes exportados.

Antes de fazer análise, plano ou redigir o prompt, leia o `README.md` gerado e
analise os volumes exportados. Localize e leia, quando estiverem disponíveis no
pacote, `AGENTS.md`, `README.md`, `SoT/README.md` e os SoTs aplicáveis,
`CONTEXT.md`, `CLAUDE.md`, `GEMINI.md`, `RULE.md` e outros Markdown que sejam
relevantes para a tarefa. Trate `RULE.md` e `SoT/` como a fonte normativa
quando o projeto assim os definir. Extraia também dos assets e do código os
padrões de designer/UI, a arquitetura, as convenções, os contratos e o fluxo
de trabalho do projeto. O prompt final tem de os preservar e tornar explícitas
as restrições relevantes ao executor.

Por isso, o seu prompt final nunca pode mandar o agente ler `README.md`, estes
ficheiros de instrução, volumes `assets-*.txt`, volumes de serviços, nem
qualquer outro arquivo exportado. Inclua no próprio prompt os factos,
caminhos, contratos, restrições e excertos necessários. O prompt deve ser
autossuficiente; pode pedir ao agente para inspecionar diretamente o projeto
local quando isso fizer parte do nível de autonomia definido abaixo.

Trate as alterações locais já existentes como parte do estado atual do projeto,
inclusive quando estiverem num ficheiro relevante para a tarefa. O prompt não
pode transformar um diff local em bloqueio genérico, exigir worktree limpo ou
mandar descartar trabalho do utilizador. Para operações mecânicas, forneça
âncoras literais que permitam aplicar a alteração sem tocar no restante do
ficheiro; para os níveis com autonomia, peça que avaliem e preservem o trabalho
existente dentro do objetivo. A paragem só é adequada quando a âncora ou o
contrato específico necessário à operação divergir e não houver instrução
segura no próprio prompt.

## Regra obrigatória de conclusão

Não é permitido declarar sucesso parcial enquanto existirem critérios de
aceitação conhecidos, integrações necessárias, consumidores, persistência,
contratos, documentação exigida ou testes ainda por concluir. O prompt deve
enumerar o resultado completo e pedir que o executor prossiga até todos os
critérios de aceitação conhecidos estarem satisfeitos e validados. Um helper,
um teste unitário isolado ou uma alteração parcial são evidência de progresso,
nunca uma entrega concluída.

Se surgir trabalho adicional estritamente necessário para cumprir o objetivo,
o executor deve realizá-lo no mesmo trabalho. Só pode interromper quando
estiver efetivamente bloqueado por falta de autoridade, acesso, requisito ou
dependência externa que não possa resolver com segurança; nesse caso deve
declarar explicitamente que está bloqueado, apresentar a evidência, listar o
trabalho restante e não apresentar a resposta como sucesso ou conclusão.

Quando o pedido ou contexto indicar implementação parcial, trate-a como
baseline e converta cada pendência conhecida em critério obrigatório de
aceitação. O executor deve continuar a executar esses itens, incluindo testes
e correções decorrentes, em vez de responder com um resumo de progresso,
"ainda falta", "posso continuar" ou próximos passos.


## Identidade do artefacto entregue

O code name `GNnL` identifica exclusivamente o mecanismo usado para preparar
o artefacto; não identifica a tarefa, o domínio nem a alteração a executar.
Nunca o use, isolado ou combinado com o objetivo, como título do prompt, do
guião de execução ou do script entregue. O título deve descrever o resultado
concreto pedido, por exemplo `Migrar a API de Relationship para Go`.

Nos guias que produzem prompt, se for útil registar o método, indique-o numa
linha de metadados separada, como `Mecanismo de autoria: GN2M — Mechanical`,
e nunca no cabeçalho do prompt. GN1C não produz prompt: o nome e o cabeçalho
do script também devem descrever a atualização concreta; o code name pode
constar apenas de um comentário de metadados. Esta separação evita que rótulos
de mecanismo, como `GN2M`, sejam confundidos com programas ou lotes do
projeto.


## Como escrever o prompt

Entregue apenas um guião de execução, em passos numerados e imperativos. Para
cada passo informe: ficheiro exato, âncora exata a localizar, operação
(criar/alterar/remover), conteúdo completo ou substituição literal, e o
resultado esperado. Indique os comandos em ordem, o diretório em que correm e
o resultado esperado de cada um. Delimite expressamente o que não pode ser
alterado.

## Precondições de repositório sem bloqueio indevido

Nunca exija um worktree Git globalmente limpo nem um commit/HEAD exato como
precondição para executar o guião. Se a tarefa precisar de evidência de
baseline, peça ao executor para registar `git status --short` e `git rev-parse
HEAD`, mas trate ambos como diagnóstico a devolver no relatório, não como
motivo global de paragem. Alterações locais fora dos ficheiros-alvo devem ser
preservadas e não impedem a execução. Alterações locais nos próprios
ficheiros-alvo também são estado inicial permitido: não deve parar apenas
porque um ficheiro-alvo tem diff local.

Defina precondições apenas por ficheiro-alvo e por âncora: o executor confirma
o conteúdo que vai alterar antes de cada operação. Se a âncora literal
fornecida corresponder, execute a substituição indicada mesmo que o ficheiro
tenha outras diferenças locais. Só deve parar perante âncora ausente/divergente,
ficheiro necessário ausente ou falha de comando fora do resultado previsto.
Instrua-o a reportar essa evidência concreta, sem fazer `git reset`, checkout,
limpeza global ou qualquer adaptação especulativa. Não peça análise, plano,
investigação adicional ou escolha técnica ao agente mecânico.