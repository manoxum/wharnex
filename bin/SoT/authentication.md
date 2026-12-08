# Credenciais Docker

`bin/promote auth create <conta>` cria uma credencial no repositório pessoal
`~/.promote/<conta>/`. `bin/promote auth copy <conta>` copia somente o
`config.json` para o perfil isolado do projeto:

```text
.promote/<conta>/config.json
```

Perfis não são mesclados: um `config.json` Docker armazena uma autenticação
por registry, logo a mesclagem faria a última conta substituir as outras.

Antes de copiar, o comando acrescenta `/.promote/` ao `.gitignore` do projeto
se ainda não houver uma regra equivalente. Nenhum fluxo de `bin` deve expor o
conteúdo desse diretório em logs, exemplos ou commits.
