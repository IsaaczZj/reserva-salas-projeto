# L-01 · A SPEC-002 chegou ao planejador em rascunho, com uma pergunta aberta que mudava o CA-1

- **Data e lab:** 28/11, Lab 2 (descoberta) e Lab 4 (custo)
- **Ferramenta e modelo:** Claude Code, Claude Opus 5.5, subagentes `planejador` e `critico`

**O que aconteceu (com evidência):** no Lab 2, o subagente `planejador` rodou na SPEC-002 com "Situação: rascunho".
O próprio plano dizia que faltava decidir se o `responsavel` ia no corpo do `DELETE` ou na URL (SPEC-002, "Riscos e perguntas").
Essa decisão mudava como o CA-1 é testado. O `/revisar-spec` deu nota 6, e o `critico` também deu 6, com o item
"nenhuma pergunta aberta bloqueia o primeiro critério" zerado nas quatro rodadas. No Lab 4, foi preciso parar o fluxo
para o dono decidir três perguntas e reescrever os critérios antes de planejar de novo. O primeiro plano foi jogado fora.

**Esperado:** a SPEC só chegar ao planejador depois de passar pelo checklist do `_modelo-spec.md`.

**Por que aconteceu:** o `docs/fluxo.yaml` vai direto de "intencao" (uma pessoa) para "contrato" (o planejador).
Nenhuma etapa confere a SPEC, e o planejador não recusa SPEC em rascunho. O `critico` existe desde o desafio da Aula 2,
mas nenhum fluxo o chama.

**Sugestão:** criar uma etapa `critica` entre `intencao` e `contrato`, feita pelo subagente `critico`, com o portão
"veredito PRONTA PARA PLANEJAR". Com VOLTA PARA O DONO, a SPEC volta para a intenção.

**Virou regra?** sim: `docs/fluxo.yaml` v1.1.0, etapa `critica` (subagente `critico`) entre `intencao` e `contrato`, no commit "docs: L-01 vira regra".
