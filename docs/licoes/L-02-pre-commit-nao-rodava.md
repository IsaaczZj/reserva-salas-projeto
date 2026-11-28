# L-02 · O hook de pre-commit não rodava, e um commit com .env passou

- **Data e lab:** 28/11, Lab 3
- **Ferramenta e modelo:** Claude Code, Claude Opus 5.5, git no Linux

**O que aconteceu (com evidência):** no roteiro do Lab 3 (`npm run hooks:git`, depois um `.env` com `SENHA=123`,
`git add -f .env` e `git commit -m teste`), o commit **passou** (`cfb0692`). O git avisou:
"The '.githooks/pre-commit' hook was ignored because it's not set as executable". O arquivo estava versionado como
`100644`. Quem clonou o repositório nunca teve o hook funcionando; o bloqueio de segredo e o `npm test` antes do commit
só existiam no papel. O commit de teste foi desfeito localmente e nunca foi enviado.

**Esperado:** o commit ser bloqueado com "arquivo sensível no commit: .env".

**Por que aconteceu:** a permissão de execução se perdeu quando o arquivo foi criado ou copiado (o Windows não marca o bit de execução).
Nenhum teste conferia que o hook roda. O roteiro pressupunha que funcionava, e ninguém tinha tentado um commit "proibido".

**Sugestão:** versionar o hook como `100755` e ter um teste automático que confira o modo do arquivo
(`git ls-files -s .githooks/pre-commit` começa com `100755`). Assim o CI pega a regressão.

**Virou regra?** sim, em parte: `.githooks/pre-commit` passou a `100755` no commit `8c2c16d` (PR #5). O teste do modo ainda não existe.
