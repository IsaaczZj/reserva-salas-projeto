# L-04 · O revisor só procurava segredo nos arquivos versionados, e arquivo novo passava sem conferência

- **Data e lab:** 28/11, Lab 3 (duas vezes)
- **Ferramenta e modelo:** Claude Code, Claude Opus 5.5, subagente `revisor`

**O que aconteceu (com evidência):** o passo 4 do `revisor.md` manda procurar segredo, e o revisor fazia isso com
`npm run segredos`. Esse comando roda `scripts/bloqueia-segredo.js --tudo`, que só lê `git ls-files`.
Na revisão do CA-2 (PR #5), o arquivo novo `src/config.js` ainda não estava no git, e o revisor escreveu:
"Esse comando só olha arquivos versionados, então ele não verificou `src/config.js`". Na revisão do custo
(PR #6), a mesma coisa aconteceu com `scripts/comentario-revisao.js` e `test/comentario-revisao.test.js`.
Nas duas vezes ele conferiu à mão porque **resolveu** fazer isso. Nada no `revisor.md` mandava.

**Esperado:** o revisor conferir segredo em **todo** arquivo da mudança, versionado ou não, antes do commit.

**Por que aconteceu:** o revisor roda antes do commit, quando o arquivo novo ainda não está no git, e a única
ferramenta que o `revisor.md` sugere só olha o que está no git. O pre-commit pega depois, mas só se estiver
executável (L-02), e a revisão não deve depender disso.

**Sugestão:** no passo 4 do `revisor.md`, listar os arquivos novos com `git ls-files --others --exclude-standard`
e procurar neles os padrões de `scripts/bloqueia-segredo.js`. Se houver arquivo novo que não foi conferido, o veredito é BLOQUEADO.

**Virou regra?** sim: `.claude/agents/revisor.md`, passo 4, no commit "L-04: revisor confere segredo em arquivo novo".
