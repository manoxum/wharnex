# Instruções para agentes — submódulo `bin`

Leia [README.md](README.md) e todos os documentos relevantes em
[SoT/](SoT/README.md) antes de mudar este submódulo.

## Escopo

- `bin` é reutilizado por vários projetos. Não introduza nomes de serviços,
  domínios, credenciais ou regras de negócio de um projeto consumidor.
- Preserve compatibilidade de shell: os scripts são Bash, devem validar
  argumentos e falhar com uma mensagem clara antes de executar uma ação
  incompleta.
- Mantenha `bin/promote --help` e `bin/promote-completion.bash` alinhados ao
  contrato público de cada comando.

## Segurança

- Nunca imprima, versione ou combine `config.json` do Docker. Cada conta usa
  o seu próprio diretório `.promote/<conta>/`.
- Toda criação/cópia de credenciais deve garantir que `/.promote/` está no
  `.gitignore` do projeto consumidor.
- `--dockerhub '*'` é estritamente local ao projeto: expanda somente perfis
  já copiados para `./.promote/`, nunca `~/.promote/`.

## Verificação

- Rode `bash -n` nos scripts Bash alterados.
- Para mudanças no parser, valide ao menos `bin/promote --help` e os caminhos
  de erro que não exigem Docker.
- Não rode publicação, promoção nem comandos destrutivos contra Docker Hub
  como forma de teste.
