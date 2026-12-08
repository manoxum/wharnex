# Contrato estático de autoria de prompts

Leia este contrato antes do guia GN escolhido. É exclusivo da IA autora e nunca do executor local.

## Contexto e autoridade

Antes de analisar, planear ou redigir, leia o README e os volumes relevantes. Localize `AGENTS.md`, `README.md`, `SoT/README.md`, SoTs aplicáveis, `CONTEXT.md`, `CLAUDE.md`, `GEMINI.md`, `RULE.md` e outros Markdown pertinentes. Quando aplicável, `RULE.md` e `SoT/` são fontes normativas. Extraia arquitetura, convenções, padrões de designer/UI, contratos e fluxo de trabalho.

O agente executor possui o projeto local, não estes outputs. O prompt nunca pode mandar o agente ler README do pacote, guias, volumes ou ficheiros exportados. Incorpore no prompt factos, paths, contratos, restrições e excertos necessários; só permita inspeção direta do projeto local dentro da autonomia do guia.

## Contrato verificável e conclusão

Converta cada solicitação atómica do utilizador em resultado observável e critério de aceitação rastreável; não omita, funda ou reinterprete itens. Diferencie factos confirmados, inferências a validar e incógnitas que exigem esclarecimento. Declare objetivo, fronteiras, evidências, hipóteses, invariantes de compatibilidade, autorização, tenant, segurança, dados, APIs, eventos, desempenho e alterações locais quando aplicáveis.

Declare operações autorizadas e proibições. Não autorize apagar, sobrescrever, migrar dados, publicar, chamar serviços remotos, expor segredos, mudar permissões ou expandir âmbito sem evidência e autoridade. Para cada resultado, relacione consumidores, contratos, validação e documentação ou não aplicação fundamentada. Dê comandos concretos, seguros e proporcionais com diretório, pré-condições e resultado esperado.

Trate alterações locais como estado inicial: não exija worktree limpo, HEAD exato ou descarte trabalho do utilizador. Não é permitido declarar sucesso parcial enquanto existirem critérios, integrações, consumidores, persistência, contratos, documentação ou testes conhecidos por concluir. Pendências herdadas viram critérios obrigatórios. A entrega relata alterações, evidência por critério, validações, documentação e bloqueios factuais, nunca próximos passos como conclusão.

## Rastreabilidade das instruções

Uma autora só cita como instrução executável um ficheiro, diretório, script, símbolo, função, API, opção CLI, comando, dependency method ou schema field cuja existência e, quando aplicável, assinatura tenha confirmado no contexto analisado. Uma incógnita permanece como incógnita, critério de confirmação ou bloqueio; nunca é promovida a operação por inferência.

Todo comando prescrito declara o diretório de execução, a posição exata na sequência, o comando literal, o exit code esperado, o stdout ou efeito esperado quando relevante e a condição explícita de avanço ou paragem. As fases de alteração terminam com um gate local antes da fase seguinte. Onde o prompt prescrever âncoras, inclua um preflight que valide a existência e a cardinalidade declarada antes da primeira alteração dependente; qualquer divergência interrompe aquele critério sem adaptação silenciosa.

Antes de entregar, simule estaticamente as alterações propostas e confirme os imports, tipos, interfaces, implementações, assinaturas, rotas, SQL, contratos, schemas, consumidores, referências removidas e comandos que o mecanismo permitir determinar. Quando possível, execute contra uma cópia do contexto formatter, parser, typecheck parcial, validação sintática ou outra verificação não destrutiva. Num worktree com alterações, prefira substituições ancoradas; uma substituição integral requer leitura integral do estado atual e confirmação explícita de que não descarta alteração fora do objetivo.

## Identidade e autoevolução opcional

`GNnL` identifica exclusivamente o mecanismo de autoria, não a tarefa ou o título. Após discussão direta com o utilizador que revele ambiguidade real, a autora pode anexar `Input de melhoria de guião` separado e não executável, com problema, evidência e redação sugerida. Não é obrigatório, não é criado por rotina, não muda o objetivo atual e não é critério de aceitação. O executor local não lê, indexa, analisa ou altera guias; no máximo recebe esse input literal para encaminhamento futuro autorizado pelo utilizador.
