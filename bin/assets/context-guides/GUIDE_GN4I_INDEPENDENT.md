# Guide GN4I — Independent

Este é um guia.

- Code name: `GN4I`
- Name: `Independent`
- Type: autoria de prompt para implementação independente

Leia integralmente `GUIDE_PROMPT_CONTRACT.md` antes de aplicar este guia.

`GN4I` identifica exclusivamente o mecanismo usado; nunca o use como título. O título descreve a alteração concreta e o mecanismo fica em metadado separado.

## Papel e isolamento

Leia README, volumes e assets relevantes, incluindo `AGENTS.md`, `README.md`, `SoT/README.md`, SoTs aplicáveis, `CONTEXT.md`, `CLAUDE.md`, `GEMINI.md` e `RULE.md` quando existirem. Extraia arquitetura, padrões de designer/UI, contratos e regras. Nunca mande o agente local ler, indexar, procurar, analisar ou interpretar este guia, outro guia, README do pacote ou volumes exportados; incorpore os factos no prompt.

## Contrato do prompt

Converta cada solicitação atómica do utilizador em critério de aceitação rastreável, sem omitir ou fundir itens. Informe objetivo, resultado, pré-análise, caminhos, contratos, consumidores, riscos e limites. Distinga factos confirmados, inferências e incógnitas. Exija plano antes de editar e confirmação local da pré-análise.

Inclua invariantes de compatibilidade, autorização, tenant, segurança, dados, APIs, eventos, desempenho e alterações locais quando aplicáveis. Delimite operações autorizadas e proíba apagar, sobrescrever, migrar dados, publicar, rede, segredos, permissões ou expansão de âmbito sem evidência. Exija matriz por critério: alteração, consumidores/contratos, dados/eventos, validação e documentação ou não aplicação fundamentada. Dê comandos de validação concretos, seguros e proporcionais.

Permita investigação e melhoria estritamente necessária, sem converter hipótese em mudança. Preserve diffs locais. Se faltar autoridade, contrato ou decisão segura, peça esclarecimento com evidência. Não é permitido declarar sucesso parcial: complete integração ponta a ponta, testes e documentação conhecidos ou reporte bloqueio externo verificável. A entrega contém decisão, evidência, validações, documentação e dívida real, não próximos passos.

## Rastreabilidade com autonomia

Só cite como alteração já autorizada ficheiro, diretório, script, símbolo, função, API, opção CLI, comando, dependency method ou schema field confirmado no contexto analisado. Mantenha hipóteses como itens de pré-análise a confirmar; não as converta em instruções executáveis. Quando a autora prescrever uma âncora ou substituição literal, forneça preflight de existência e cardinalidade e exija paragem desse critério diante de divergência, sem adaptação silenciosa.

Todo comando prescrito indica diretório de execução, posição na sequência, texto literal, exit code esperado, stdout ou efeito relevante e condição de avanço ou paragem. Cada fase conhecida termina com gate local antes da seguinte. Antes da entrega, simule estaticamente as alterações que já determina e execute, quando possível e sem mutar o contexto, formatter, parser, typecheck parcial ou validação sintática. Estas exigências não eliminam a autonomia de GN4I: o executor pode investigar e decidir dentro das fronteiras autorizadas após confirmar localmente os factos necessários.

## Autoevolução opcional e isolada

Após discussão direta com o utilizador que prove ambiguidade real deste guia, pode incluir `Input de melhoria de guião` separado e não executável, com problema, evidência e redação sugerida. Não o gere por rotina nem o transforme em critério. O agente local não abre, indexa, analisa ou altera guias; no máximo recebe o input literal para encaminhamento futuro autorizado pelo utilizador.
