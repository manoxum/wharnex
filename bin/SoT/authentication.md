# Credenciais Docker

`bin/promote auth create <conta>` cria uma credencial no repositório pessoal
`~/.kaxf/<conta>/`. `bin/promote auth copy <conta>` copia somente o
`config.json` para o perfil isolado do projeto:

```text
.kaxf/<conta>/config.json
```

Perfis não são mesclados: um `config.json` Docker armazena uma autenticação
por registry, logo a mesclagem faria a última conta substituir as outras.

Antes de copiar, o comando acrescenta `/.kaxf/` ao `.gitignore` do projeto
se ainda não houver uma regra equivalente e confirma com o git que a regra tem
efeito. A credencial **não é copiada** (código de saída 1) quando:

- o `.gitignore` não pode ser escrito;
- já há ficheiros de `.kaxf/` versionados: o `.gitignore` não os protege, é
  preciso `git rm -r --cached .kaxf`;
- o git continua a não ignorar a pasta depois de a regra ser acrescentada.

`kxf auth copy` protege também o `config.json` que versões antigas deixavam na
raiz: se tiver credenciais Docker (`auths`), acrescenta `/config.json` ao
`.gitignore` e avisa se já estiver versionado. Um `config.json` sem credenciais
Docker não é alterado.

Uma credencial que já entrou num commit continua no histórico: tem de ser
trocada. Nenhum fluxo de `bin` deve expor o conteúdo desse diretório em logs,
exemplos ou commits.

## Migração de `.promote` para `.kaxf`

A pasta chamava-se `.promote`. Antes de cada comando, `kxf` e `bin/promote`
mudam `~/.promote` e o `.promote` do projeto para `.kaxf`:

- `/.kaxf/` entra no `.gitignore` do projeto e é confirmado com o git **antes**
  de mover; se isso falhar, nada é movido e `kxf` continua a ler `.promote`;
- se as duas pastas existirem, são unidas: de uma conta presente nas duas fica
  a credencial mais recente e a outra é guardada em `.kaxf/.old/`;
- a regra `/.promote/` antiga **não é retirada** do `.gitignore`: protege quem
  ainda usa uma versão anterior no mesmo repositório.
