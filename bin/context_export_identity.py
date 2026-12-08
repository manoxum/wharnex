"""Identity rules shared by generated context-export guides."""

ARTIFACT_IDENTITY_RULE = """## Identidade do artefacto entregue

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
"""
