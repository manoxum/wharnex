# Contrato do `promote`

Os comandos que recebem `--dockerhub <conta>` podem receber a opção mais de
uma vez. Cada conta é executada isoladamente, com `DOCKERHUB` e
`PROMOTE_DOCKER_CONFIG` próprios. Isto evita que credenciais de uma conta
autentiquem ou publiquem em nome de outra.

`--dockerhub '*'` expande para todos os perfis com
`.promote/<conta>/config.json` no projeto atual. O valor deve ser passado
como `'*'` ou `\*`; ele não consulta `~/.promote/`.

As contas são deduplicadas mantendo a ordem informada (perfis do curinga são
ordenados por nome). As execuções são seriais para preservar logs claros e
evitar concorrência entre tags locais. Um erro numa conta não impede a
tentativa das restantes e o comando termina com erro se alguma falhar.

Para comandos que alteram `VERSION` (`build --next` e `publish next`), só a
primeira conta calcula e grava a nova versão; as seguintes reutilizam essa
mesma versão.

`context export` usa os assets e serviços declarados em `context_export` no
`promote.yml`. No formato `text`, publica volumes de texto limitados. No
formato `zip`, publica `context.zip` com os ficheiros selecionados nos seus
caminhos relativos ao projeto; aplica os mesmos filtros de segurança, ignores
e exclusões de binários do formato textual. Os dois formatos podem coexistir.

Os builds iniciados por `bin/promote` exportam sempre `BUILD_WITH_TEST=true`,
mesmo que o ambiente indique `false`. O Compose do projeto consumidor deve encaminhar
essa variável para os argumentos dos Dockerfiles que implementam a seleção de testes.
A regra abrange build, publicação com build e rebuilds de run/dev/watch; operações
que apenas promovem imagens existentes não repetem testes.

Os serviços de um mesmo build são construídos em paralelo (3 em simultâneo por defeito;
`PROMOTE_BUILD_JOBS=N` ajusta e `1` repõe o modo serial). Cada serviço regista o seu
output num ficheiro próprio que é reproduzido por ordem no fim, e qualquer falha faz o
build falhar. O push das imagens continua serial, com o intervalo de proteção do Docker Hub.
