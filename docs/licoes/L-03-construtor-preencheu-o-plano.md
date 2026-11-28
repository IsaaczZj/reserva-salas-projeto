# L-03 · O plano tinha lacunas, e o construtor as preencheu por conta própria

- **Data e lab:** 28/11, Lab 4
- **Ferramenta e modelo:** Claude Code, Claude Opus 5.5, subagentes `planejador` e `construtor`

**O que aconteceu (com evidência):** o plano aprovado da SPEC-002 descrevia a parte (b) do teste do CA-6 como
`criarReserva([r1], …, AGORA, 2)`, com "…" no lugar do pedido. O construtor escolheu sozinho um pedido diferente:
lab-2, das 14h às 15h, prof.bruno, porque o pedido da parte (a) daria 409. Ele também acrescentou dois helpers e
duas asserções que não estavam no plano (o content-type nulo no CA-1 e a mensagem no CA-4). Tudo veio declarado em
"Desvios do plano", e o revisor aprovou, mas **ninguém aprovou essas escolhas antes**. O portão humano do plano aprovou um texto com buraco.

**Esperado:** o plano aprovado ser completo o bastante para o construtor não precisar decidir dados de teste.

**Por que aconteceu:** o `planejador.md` não proíbe "…" nem pede os dados completos de cada teste. A pessoa que aprova
o plano lê em diagonal: um plano de 7 passos é grande, e o "…" passou.

**Sugestão:** no `planejador.md`, exigir os dados completos de cada teste (Dado/Quando/Então com valores) e proibir "…".
No `construtor.md`, quando o plano tiver lacuna, parar e perguntar, em vez de preencher.

**Virou regra?** não (proposta para a próxima aula)
