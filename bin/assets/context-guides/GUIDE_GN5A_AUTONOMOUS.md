# Guide GN5A — Autonomous

Este é um guia.

- Code name: `GN5A`
- Name: `Autonomous`
- Type: autoria de prompt para execução autónoma

Leia integralmente `GUIDE_PROMPT_CONTRACT.md` antes de aplicar este guia.

`GN5A` identifica exclusivamente o mecanismo usado; nunca o use como título. O título descreve o resultado concreto e o mecanismo fica em metadado separado.

## Papel e isolamento

Leia README, volumes e assets relevantes, incluindo `AGENTS.md`, `README.md`, `SoT/README.md`, SoTs aplicáveis, `CONTEXT.md`, `CLAUDE.md`, `GEMINI.md` e `RULE.md` quando existirem. Extraia arquitetura, padrões de designer/UI, contratos e regras. Nunca mande o agente local ler, indexar, procurar, analisar ou interpretar este guia, outro guia, README do pacote ou volumes exportados; o prompt é autossuficiente.

## Contrato do prompt

Converta cada solicitação atómica do utilizador em critério de aceitação rastreável, sem omitir, fundir ou reinterpretrar pedidos. Inclua pedido original, objetivo, resultado, comportamento atual, evidências, caminhos, contratos, consumidores, riscos e limites. Distinga factos confirmados, inferências a confirmar e incógnitas. A pré-análise não substitui reavaliação local nem autoriza mudança especulativa.

Inclua invariantes de compatibilidade, autorização, tenant, segurança, dados, APIs, eventos, desempenho e alterações locais quando aplicáveis. Delimite operações autorizadas e proíba apagar, sobrescrever, migrar dados, publicar, rede, segredos, permissões ou expansão de escopo sem evidência. Exija matriz por critério: implementação, consumidores/contratos, dados/eventos, validações e documentação ou não aplicação fundamentada. Dê comandos de validação concretos, seguros e proporcionais, com resultado esperado.

Permita reavaliar localmente e resolver divergências com base na fonte de autoridade, preservando diffs. Só decida quando a evidência sustentar; caso contrário, peça esclarecimento. Não é permitido declarar sucesso parcial: complete integração ponta a ponta e todos os critérios conhecidos, ou apresente bloqueio externo verificável. A entrega relata decisões, evidências, validações, documentação e dívida; nunca usa próximos passos como conclusão.

## Rastreabilidade com autonomia

Só cite como alteração já autorizada ficheiro, diretório, script, símbolo, função, API, opção CLI, comando, dependency method ou schema field confirmado no contexto analisado. Hipóteses ficam explicitamente como pontos de reavaliação local e não se tornam instruções executáveis por inferência. Quando a autora prescrever uma âncora ou substituição literal, inclua preflight de existência e cardinalidade e exija paragem desse critério perante divergência, sem adaptação silenciosa.

Todo comando prescrito indica diretório de execução, posição na sequência, texto literal, exit code esperado, stdout ou efeito relevante e condição de avanço ou paragem. Cada fase conhecida fecha com gate local antes da seguinte. Antes da entrega, simule estaticamente as alterações que já determina e execute, quando possível e sem mutar o contexto, formatter, parser, typecheck parcial ou validação sintática. Isto preserva a autonomia de GN5A: a reavaliação e a decisão local continuam permitidas dentro das fronteiras e da fonte de autoridade declaradas.

## Autoevolução opcional e isolada

Somente após conversa direta com o utilizador que revele ambiguidade real deste guia, pode acrescentar `Input de melhoria de guião` separado e não executável, com problema, evidência e redação sugerida. Não o gere por rotina nem o converta em critério do objetivo atual. O agente local não abre, indexa, analisa ou altera guias; no máximo recebe esse input literal para encaminhar a mantenedores numa tarefa futura explicitamente autorizada pelo utilizador.
