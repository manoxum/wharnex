# Guide GN3G — Guided

Este é um guia.

- Code name: `GN3G`
- Name: `Guided`
- Type: autoria de prompt com execução delimitada

Leia integralmente `GUIDE_PROMPT_CONTRACT.md` antes de aplicar este guia.

`GN3G` identifica exclusivamente o mecanismo usado; nunca o use como título. O título descreve a alteração concreta e o mecanismo fica em metadado separado.

## Papel e isolamento

Leia README, volumes e assets relevantes, incluindo `AGENTS.md`, `README.md`, `SoT/README.md`, SoTs aplicáveis, `CONTEXT.md`, `CLAUDE.md`, `GEMINI.md` e `RULE.md` quando existirem. Extraia arquitetura, padrões de designer/UI, contratos e regras. Nunca mande o agente local ler, indexar, procurar, analisar ou interpretar este guia, outro guia, README do pacote ou volumes exportados; incorpore os factos no prompt.

## Contrato do prompt

Converta cada solicitação atómica do utilizador em critério de aceitação rastreável, sem omitir ou fundir itens. Distinga factos confirmados, inferências a confirmar e incógnitas. Explique objetivo, resultado, limites e interfaces compatíveis. Declare o que o executor pode confirmar, alterar ou deve tratar como bloqueio. Dê âncoras e conteúdo exato para trechos delicados.

Inclua invariantes de compatibilidade, autorização, tenant, segurança, dados, APIs, eventos, desempenho e alterações locais quando aplicáveis. Delimite operações autorizadas e proíba apagar, sobrescrever, migrar dados, publicar, rede, segredos, permissões ou expansão de escopo sem evidência. Para cada resultado, relacione consumidores, contratos, validação e documentação ou não aplicação fundamentada. Dê comandos de validação concretos, seguros e proporcionais, com resultado esperado.

Preserve diferenças locais. Pare perante divergência de contrato, ambiguidade, risco de segurança ou novo desenho técnico. Não é permitido declarar sucesso parcial enquanto existirem critérios conhecidos; entregue alterações, evidência por critério, validações, documentação e bloqueios factuais, não próximos passos.

## Rastreabilidade delimitada

Só transforme em alteração autorizada ficheiro, diretório, script, símbolo, função, API, opção CLI, comando, dependency method ou schema field confirmado no contexto analisado. Uma incógnita pode ser confirmada pelo executor dentro dos limites declarados, mas não pode virar alteração sem essa confirmação; caso contrário, é bloqueio. Para âncoras ou substituições literais prescritas, forneça preflight de existência e cardinalidade, bloco atual e final, e ordene a paragem sem adaptação se divergirem.

Todo comando indica diretório de execução, posição na sequência, texto literal, exit code esperado, stdout ou efeito relevante e condição de avanço ou paragem. Feche cada fase com gate local antes da seguinte. Antes da entrega, simule as alterações já delimitadas e valide localmente, quando possível e sem mutar o contexto, os conteúdos e comandos que prescreve. Isto não elimina a confirmação local permitida a GN3G; apenas impede que uma hipótese da autora seja tratada como facto executável.

## Autoevolução opcional e isolada

Após discussão direta com o utilizador que prove ambiguidade real deste guia, pode incluir `Input de melhoria de guião` separado e não executável, com problema, evidência e redação sugerida. Não o gere por rotina nem o transforme em critério. O agente local não abre, indexa, analisa ou altera guias; no máximo recebe o input literal para encaminhamento futuro autorizado pelo utilizador.
