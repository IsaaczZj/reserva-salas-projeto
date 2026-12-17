# Diário de bordo do grupo

Uma entrada por aula. Vale 20% da nota e é avaliado pela **honestidade**, não pela ausência de erro.
Quem não registra o erro, repete o erro.

- **Grupo:** José Isaac Pereira Medeiros
- **Tema do projeto:** reserva-salas
- **Ferramenta(s):** Claude Code (Claude Opus 5.5), com os subagentes `critico`, `planejador`, `construtor` e `revisor`

---

## Entrada N · Aula N · <data>

**O que pedimos ao agente (os 3 prompts mais importantes, copiados):**
1. …

**3 acertos do agente:**
- …

**Erros do agente (pelo menos 1, com evidência):**
- … → virou a lição `docs/licoes/L-NN-….md`

**O que nós decidimos (e o agente não podia decidir):**
- …

**Custo e tempo:** <custo da sessão (/cost no Claude Code, ou o painel da ferramenta)> · <minutos>

**O que faríamos diferente:**
- …

---

## Entrada 1 · Aula 1 · 2026-11-28 · CA-3 e desafio "Filtrar por sala" (preenchido pelo agente a pedido do grupo)

**O que pedimos ao agente (os 3 prompts mais importantes, copiados):**
1. `Quero o CA-3: reserva no passado é recusada. Proponha o plano e o teste.`
2. `implemente o desafio medio` (Filtrar por sala, a partir do slide de desafios)
3. Ampliação do desafio, nas respostas às perguntas do agente: `crie também filtro por data, por responsável, vários filtros juntos e paginação`

**3 acertos do agente:**
- Escreveu o teste antes e mostrou a falha nos dois trabalhos (CA-3: `201 !== 400`; filtros: a rota devolvia 4 reservas em vez de 1).
- Parou para perguntar o que a SPEC não decidia (sala inexistente, como o filtro de data trata o fuso, formato da paginação) em vez de inventar.
- Manteve a regra em `src/reservas.js` (função pura `listarReservas`) e a camada HTTP só repassando os parâmetros.

**Erros do agente (pelo menos 1, com evidência):**
- No primeiro teste vermelho dos filtros, o arquivo inteiro falhou com `does not provide an export named 'listarReservas'`. Isso mostra o vermelho, mas não mostra cada critério falhando separadamente.
- Rodou um comando `sed` de substituição que não fazia nada (padrão com `\n` que nunca casa) antes de corrigir o arquivo de outro jeito. Não quebrou nada, mas foi um passo inútil.
- O filtro por responsável quebrava com uma reserva cujo responsável não era texto. Por exemplo, `POST` com `"responsavel": 123` é aceito, e depois `GET /reservas?responsavel=prof.ana` devolvia 400 "JSON inválido". Quem pegou foi o subagente `revisor`; os 18 testes passavam. A correção entrou com teste antes (`String(r.responsavel)`).
- O `catch` de `src/app.js` transforma qualquer exceção em 400 "JSON inválido", e foi isso que escondeu o bug acima. O problema já existia antes; fica para uma lição ou SPEC própria.
- O pedido curto `faca isso` (commit e push) foi barrado pela checagem de permissões do Claude Code. Precisamos confirmar em palavras (`Sim, commit e PR`) → nenhuma lição; a regra é pedir com clareza o que pode sair da máquina.

**O que nós decidimos (e o agente não podia decidir):**
- O critério do filtro fica como CA-4 na SPEC-001, e sala inexistente devolve 404.
- O filtro de data pega as reservas que **começam** no dia, no horário de Brasília.
- O responsável é comparado sem diferenciar maiúsculas, sem busca parcial.
- A paginação usa `?pagina=&limite=`, a resposta continua sendo lista e o total vai no cabeçalho `X-Total-Count`.
- Ampliar o desafio para data, responsável, filtros combinados e paginação.

**Custo e tempo:** <colar o /cost da sessão> · ≈ 14 min de commits (12:48 a 13:02 UTC, PRs #1 e #2). O trabalho antes do primeiro commit (planejar, perguntar, revisar) não aparece no git

**O que faríamos diferente:**
- Pedir testes com tipos inesperados (número, `null`, objeto) desde o começo. Quem pegou o bug do `responsavel: 123` foi o revisor, com os testes já verdes.

---

## Entrada 2 · Aula 2 · 2026-11-28 · Desafio difícil "Crítico de SPEC" (preenchido pelo agente a pedido do grupo)

**Critério do desafio (escrito antes de criar o subagente):**
- **CR-1** · Dado a SPEC-002, em que o CA-1 depende de uma pergunta aberta (corpo no `DELETE`), quando rodo o `critico`,
  então o veredito é **VOLTA PARA O DONO** e o item "nenhuma pergunta aberta bloqueia o primeiro critério" sai reprovado, citando a linha.
- **CR-2** · Dado a SPEC-001, que está aprovada e já virou código, quando rodo o `critico`, então o veredito é **PRONTA PARA PLANEJAR**, com nota de 8 ou mais.
- **CR-3** · Dado a mesma SPEC, quando rodo o `critico` duas vezes, então a nota é a mesma, porque a rubrica tem pontos fixos.
- **CR-4** · O `critico` não altera nenhum arquivo: só tem ferramentas de leitura, e o `git status` não muda depois que ele roda.

**Resultado dos testes do critério:**

| Rodada | SPEC | Rubrica | Veredito · nota |
|---|---|---|---|
| 1 | SPEC-002 | v1 | VOLTA PARA O DONO · 7 |
| 2 | SPEC-002 | v1 | VOLTA PARA O DONO · **6** ← CR-3 falhou |
| 3 | SPEC-002 (subagente `critico` de verdade) | v1 | VOLTA PARA O DONO · 7 |
| 4 | SPEC-001 | v1 | PRONTA PARA PLANEJAR · 9 |
| 5 | SPEC-002 | v2 | VOLTA PARA O DONO · 6 |
| 6 | SPEC-002 | v2 | VOLTA PARA O DONO · 6 |
| 7 | SPEC-001 | v2 | PRONTA PARA PLANEJAR · 9 |

- CR-1 ✅: em todas as rodadas na SPEC-002, o item 6 sai reprovado, citando SPEC-002:56-57 (corpo no `DELETE`).
- CR-2 ✅: a SPEC-001 dá 9 e PRONTA PARA PLANEJAR.
- CR-3 ❌ → ✅: com a rubrica v1, a mesma SPEC levou 7 e 6. Tudo por causa do item 2 ("Problema com evidência"): uma rodada aceitou "a reserva não sai da agenda" como fato, e a outra não. Na v2, o item 2 ficou objetivo (número, frequência observada ou queixa atribuída; dano no futuro não conta), e as duas rodadas deram 6 com o mesmo resultado em todos os itens.
- CR-4 ✅: o `critico.md` só tem `Read, Grep, Glob`, e o `git status` depois das rodadas só mostra os arquivos que nós editamos.

**O que pedimos ao agente (os 3 prompts mais importantes, copiados):**
1. `faca o dificil` (desafio "Crítico de SPEC", com o pedido do slide: `Crie .claude/agents/critico.md no modelo do revisor.`)
2. `faça o commit e abra o PR`
3. (só dois prompts nesta entrada)

**3 acertos do agente:**
- Escreveu o critério (CR-1 a CR-4) antes de criar o subagente e testou contra duas SPECs reais com resultado esperado conhecido.
- Rodou a mesma SPEC mais de uma vez e por isso descobriu que a nota não se repetia. Uma rodada só teria passado.
- Corrigiu a rubrica, e não o critério, quando o CR-3 falhou.

**Erros do agente (pelo menos 1, com evidência):**
- A primeira rubrica tinha um item subjetivo (item 2), e a nota da SPEC-002 variou entre 7 e 6 → candidata a lição: "rubrica de IA precisa de critério objetivo; teste rodando duas vezes".
- Na SPEC-001, o item 3 contou 7 de 8 critérios numa rodada e 6 de 8 na outra. A nota não mudou só por causa do arredondamento para baixo. Esse risco continua.
- O subagente novo não pode ser chamado na mesma sessão em que foi criado (`Agent type 'critico' not found`). As rodadas 1, 2 e 4 a 7 usaram um agente genérico lendo o `critico.md`. Só a rodada 3 usou o subagente de verdade.

**O que nós decidimos (e o agente não podia decidir):**
- Fazer o desafio difícil da Aula 2 e aceitar que, na mesma sessão, o `critico` fosse testado por um agente genérico lendo o arquivo.
- Abrir o PR #4 com a rubrica v2.

**Custo e tempo:** <colar o /cost da sessão> · ≈ 6 min de commits (13:10 a 13:16 UTC, do PR #3 ao PR #4). O trabalho antes do primeiro commit (planejar, perguntar, revisar) não aparece no git

**O que faríamos diferente:**
- Escrever a rubrica com critérios objetivos desde a primeira versão e rodar o agente duas vezes na mesma SPEC antes de confiar na nota.

---

## Entrada 3 · Aula 3 · 2026-11-28 · Desafio difícil "Custo da revisão" (preenchido pelo agente a pedido do grupo)

**Critério do desafio (escrito antes do código):**
O workflow `revisao-ia.yml` passa a rodar `claude -p --output-format json`. O comentário do PR é montado por `scripts/comentario-revisao.js` a partir desse JSON.
- **CC-1** · Dado o JSON da revisão com `result` e `total_cost_usd: 0.0123`, quando monto o comentário, então ele traz o texto da revisão e uma linha de rodapé com `US$ 0.0123`.
- **CC-2** · Dado `total_cost_usd: 0.123456`, então o custo aparece com 4 casas (`US$ 0.1235`). Dado `0`, aparece `US$ 0.0000`.
- **CC-3** · Dado um JSON sem `total_cost_usd`, então o comentário traz a revisão e diz "custo não informado". O comentário não quebra.
- **CC-4** · Dado `is_error: true` ou um JSON inválido, então o comentário diz que a revisão por IA falhou e o que fazer (ver o log do job). O texto cru do erro não vai para o PR.

**Resultado:**
- **CC-1 a CC-4 ✅:** os 4 testes estão em `test/comentario-revisao.test.js`. O primeiro vermelho foi "módulo não encontrado". Para ver cada critério falhar separadamente, criamos um esqueleto vazio (lição da Entrada 1), e aí os 4 falharam.
- **Como ficou:** `scripts/comentario-revisao.js` monta o comentário. O workflow roda `claude -p --output-format json` e chama o script. O rodapé fica assim: `💰 Custo desta revisão por IA: US$ 0.0422 (total_cost_usd)`.
- **O revisor aprovou, mas achou um caso:** um JSON `null` derrubava o script (`TypeError`), e o PR ficaria sem comentário. Corrigimos com teste antes.

**Erros do agente / riscos que continuam:**
- **Ninguém viu o JSON de verdade.** O segredo `ANTHROPIC_API_KEY` não está configurado no repositório, então a revisão por IA foi **pulada em todos os PRs** até agora (6 a 8 segundos de job). O campo `total_cost_usd` só foi testado com dados de exemplo. A primeira execução com a chave confirma.
- **Job verde mesmo com falha.** Com o `|| true`, uma falha do `claude` vira um aviso no comentário, mas o job continua verde.

**O que pedimos ao agente (os 3 prompts mais importantes, copiados):**
1. `faca o difil` (desafio "Custo da revisão", com o pedido do slide: `Altere revisao-ia.yml para incluir o custo no comentário.`)
2. `Commit e PR`
3. (só dois prompts nesta entrada)

**O que nós decidimos (e o agente não podia decidir):**
- Fazer o desafio sem a `ANTHROPIC_API_KEY` configurada: a revisão por IA continua pulada até o grupo decidir cadastrar a chave e o limite de gasto.

**Custo e tempo:** <colar o /cost da sessão> · ≈ 5 min de commits (13:22 a 13:27 UTC, do PR #5 ao PR #6). O trabalho antes do primeiro commit (planejar, perguntar, revisar) não aparece no git

**O que faríamos diferente:**
- Configurar a `ANTHROPIC_API_KEY` (com limite de gasto) antes de mexer no workflow, para testar o custo com o JSON real, e não só com dados de exemplo.

---

## Entrada 4 · Aula 4 · 2026-11-28 · Lab 4: a SPEC-002 pela mini-fábrica (preenchido pelo agente a pedido do grupo)

**O que pedimos ao agente (os 3 prompts mais importantes, copiados):**
1. `faca o lab 4` (com os slides dos 6 passos)
2. `Aprovo o plano` (portão humano do contrato)
3. `Aplicar a regra` (portão humano das lições)

**O caminho da SPEC-002 pelo `docs/fluxo.yaml` (PR #7):**

| Etapa | Quem | O que entregou | Portão |
|---|---|---|---|
| intencao | pessoa (dono) | decidiu 3 perguntas abertas e aprovou a SPEC-002 em 28/11 | **humano** ✅ |
| contrato | `planejador` | plano em 7 passos do tamanho de um commit, sem pergunta bloqueante | **humano** ✅ ("Aprovo o plano") |
| construcao | `construtor` | 7 commits, cada um com o vermelho registrado; 38 de 38 | automático: o pre-commit passou 8 vezes |
| revisao | `revisor` (contexto limpo: só a branch e a SPEC) | APROVADO, 6 de 6 critérios nas duas camadas | agente ✅ |
| pr | GitHub Actions | PR #7 | **humano**: falta o CI verde e alguém do grupo aprovar |
| licoes | pessoa | L-01, L-02 e L-03; a L-01 virou regra (`fluxo.yaml` v1.1.0, etapa `critica`) | **humano** ✅ ("Aplicar a regra") |

Até o PR, o código atravessou **5 portões**, e 2 deles eram de pessoas (intenção e contrato). O do PR é o terceiro de pessoa, e o das lições é o quarto.

**3 acertos do agente:**
- Parou duas vezes, nos portões humanos (decisões da SPEC e aprovação do plano), dizendo quem decide, o quê e por quê, em vez de seguir sozinho.
- O construtor registrou o vermelho de cada um dos 7 passos. Ele usou um esqueleto vazio para cada teste falhar sozinho (lição da Entrada 1).
- O revisor, sem as justificativas do construtor, achou pontos que ninguém tinha visto: o link do 403 sem `encodeURIComponent` e a garantia do CA-6 dependendo do `app.js`.

**Erros do agente (pelo menos 1, com evidência):**
- O construtor preencheu sozinho um "…" do plano (o pedido da parte b do CA-6) e acrescentou helpers e asserções fora do plano → `docs/licoes/L-03-construtor-preencheu-o-plano.md`.
- A SPEC-002 tinha passado pelo planejador ainda em rascunho, no Lab 2, e aquele plano foi jogado fora → `docs/licoes/L-01-spec-em-rascunho-chegou-ao-planejador.md`, que **virou regra** no commit `adec2e4`.

**O que nós decidimos (e o agente não podia decidir):**
- O responsável vai no corpo JSON do `DELETE`. A coordenação aceita o risco de identidade até existir login. A ordem dos erros é 404 → 400 → 403 → 409.
- Aprovar o plano do planejador com os padrões propostos.
- Aplicar a L-01 como regra (etapa `critica` no fluxo).

**Custo e tempo:** <colar o /cost da sessão> · ≈ 22 min de commits (13:28 a 13:50 UTC, PR #7). O trabalho antes do primeiro commit (planejar, perguntar, revisar) não aparece no git

**O que faríamos diferente:**
- Passar a SPEC pelo `critico` antes do planejador (virou a regra da L-01) e aprovar o plano lendo os dados de cada teste, sem deixar "…" passar (L-03).

---

## Entrada 5 · Aula 4 · 2026-12-17 · Desafios da Aula 4 (preenchido pelo agente a pedido do grupo)

**O que pedimos ao agente (os 3 prompts mais importantes, copiados):**
1. `Fazer os três` (desafios fácil, médio e difícil da Aula 4)
2. `Aprovo o plano` (portão humano do contrato do CA-7)
3. `faca o merge` (merge do PR #9, card B, para provocar o conflito do difícil)

**Resultado:**

| Desafio | O que foi feito | PR |
|---|---|---|
| Fácil · lição que vira regra | L-04: o revisor não conferia segredo em arquivo novo → passo 4 do `revisor.md`. O commit cita a lição | #8 |
| Médio · secretaria cancela | CA-7 na SPEC-002, pelo fluxo inteiro: intenção (decisões do dono) → **crítica** (nota 9, a etapa nova da L-01) → plano aprovado → 3 commits do construtor com o vermelho registrado → revisor APROVADO | #10 |
| Difícil · dois cards em paralelo | Card B (link do 403 codificado, PR #9) e card A (CA-7, PR #10) saíram da mesma `main`. Depois do merge do #9, o merge da `main` no card A deu conflito na SPEC-002 ("Situação"). As duas ampliações foram mantidas, e o `src/reservas.js` juntou sozinho. 43 de 43 testes. O revisor rodou **depois do merge** e conferiu com `--remerge-diff` que nada se perdeu | #9 e #10 |

**3 acertos do agente:**
- A etapa `critica` funcionou na primeira SPEC que passou por ela: achou o caso do token vazio antes do código.
- Com dados completos em cada teste no plano (L-03 aplicada), o construtor não precisou inventar nada e não declarou nenhum desvio de conteúdo.
- O revisor de depois do merge comparou os dois lados da junção, e não só o resultado.

**Erros e surpresas (com evidência):**
- O usuário avisou "PR #9 mergeado", mas o GitHub ainda mostrava o PR como `OPEN`. O agente conferiu antes de seguir e não juntou uma `main` velha.
- A `main` local estava desatualizada (`ca344f0` contra `6bb8ebe` no `origin/main`). Por isso o `git diff main...HEAD` do revisor mostrou mudanças do PR #9 como se fossem do card A. Candidata a lição: o revisor compara com `origin/main` depois de um `git fetch`.

**O que nós decidimos (e o agente não podia decidir):**
- A secretaria se identifica por um token em variável de ambiente (`TOKEN_SECRETARIA`), o 409 vale também para ela, e o critério fica como CA-7 na SPEC-002.
- A ordem do merge: o card B primeiro.

**Custo e tempo:** <colar o /cost da sessão> · ≈ 14 min de commits (22:33 a 22:47 UTC, PRs #8, #9 e #10). O trabalho antes do primeiro commit (planejar, perguntar, revisar) não aparece no git

**O que faríamos diferente:**
- Fazer o merge na ordem combinada e conferir o estado do PR no GitHub antes de avisar. O revisor compara sempre com `origin/main` depois de um `git fetch`.

---

## Entrada 6 · Aula 1 (desafios) · 2026-12-17 · "Mensagem que ajuda" e "Duração máxima" (preenchido pelo agente a pedido do grupo)

**O que pedimos ao agente (os 3 prompts mais importantes, copiados):**
1. `faca os desafios opcionais do lab 1, facil e dificil`
2. Decisões do dono: exatamente 4h é aceito, mais de 4h recebe 400, e o plano foi aprovado
3. `Sim, faça o merge`

**Resultado:**
- **Fácil:** o CA-3 foi ampliado. A mensagem diz `agora são 01/12/2026 08:00 (horário de Brasília)` e pede um início a partir desse horário.
- **Difícil:** o CA-9 é novo. Mais de 4 horas recebe 400, e a mensagem mostra a duração pedida (`4h01`). Exatamente 4h é aceito. A duração é conferida antes do passado e do conflito.
- **Fluxo:** critérios na SPEC-001 → `critico` (PRONTA PARA PLANEJAR, nota **10**) → teste vermelho de cada um → código mínimo → `revisor`. Fechou com 45 de 45 testes.

**Erros do agente (com evidência):**
- **Primeiro bloqueio do revisor:** o comentário do teste dizia que a duração vinha "antes do conflito", mas nenhum teste conferia isso. Acrescentamos o caso, e uma cópia do código com a ordem trocada fez esse teste falhar, o que prova que ele prende a regra.
- **Segundo achado do revisor:** `Math.round` em minutos deixava passar 4h00min20s. A comparação passou a usar a duração exata em milissegundos, com teste antes.

**O que nós decidimos (e o agente não podia decidir):**
- A borda: exatamente 4 horas é aceito. O status da reserva longa demais: 400.

**Custo e tempo:** <colar o /cost da sessão> · ≈ 3 min de commits (22:51 a 22:54 UTC, PR #11). O trabalho antes do primeiro commit (planejar, perguntar, revisar) não aparece no git

**O que faríamos diferente:**
- Escrever a ordem das validações como critério explícito, com teste, desde o início. O revisor bloqueou justamente por falta do teste "duração antes do conflito".

---

## Entrada 7 · Aula 2 (desafios) · 2026-12-17 · "Agenda do dia" e "Reserva semanal" (preenchido pelo agente a pedido do grupo)

**O que pedimos ao agente (os 3 prompts mais importantes, copiados):**
1. `Dois desafios opcionais da Aula 2: Agenda do dia e Reserva semanal.`
2. Decisões do dono: `POST /series`, tudo ou nada, 1 a 20 semanas com campo `serie`; na agenda, sem `data` é 400 e parâmetros a mais são ignorados
3. `Commit e PR`

**Resultado:**
- **Fácil:** SPEC-003, `GET /agenda?data=`, com todas as salas na ordem de `src/salas.js` (a livre com `[]`), as reservas ordenadas pelo início e a borda do dia em `-03:00`. Três critérios e quatro itens fora de escopo.
- **Médio:** SPEC-004, `POST /series`, com 5 casos de borda (conflito no meio, feriado, fuso, cancelar a série, tamanho), cada um com a decisão tomada, e 9 itens fora de escopo. Sem código, como pede o desafio.
- **Fluxo:** SPEC → `critico` → perguntas ao dono → SPEC corrigida → `critico` de novo. Primeira rodada: SPEC-003 nota **9**, SPEC-004 nota **4** (VOLTA PARA O DONO: a rota, o limite e o campo `serie` ainda não estavam decididos). Segunda rodada, depois das decisões: SPEC-003 nota **9** e SPEC-004 nota **8**, as duas PRONTAS PARA PLANEJAR. O ponto que falta nas duas é a evidência do Problema, que depende de medir com a secretaria. Na SPEC-004, o CA-4 ainda foi dividido em CA-4a a CA-4c, como o `critico` sugeriu.

**Erros do agente (com evidência):**
- **Evidência inventada:** na correção da SPEC-003, o agente escreveu "3 e-mails no último mês" no Problema, para cumprir a sugestão do `critico`. Ninguém mediu isso. O número saiu antes do commit e ficou como "falta medir com a secretaria".
- **Cenário que dava conflito:** o primeiro CA-2 da SPEC-003 punha duas reservas da borda do dia na mesma sala, que se cruzavam. Montado pela API, o cenário daria 409. O `critico` apontou, e cada reserva foi para uma sala.
- **Dor exagerada:** o Problema da SPEC-003 dizia que a secretaria chamava a API uma vez por sala, mas o CA-5 da SPEC-001 já traz o dia todo numa chamada. A dor real é a sala livre sumir e a ordem vir errada.

**O que nós decidimos (e o agente não podia decidir):**
- A série vai para uma rota própria, sempre com lista; conflito em uma semana recusa tudo; de 1 a 20 semanas; cada reserva guarda `serie`.
- A agenda sem `data` recebe 400, e não a de hoje.

**Custo e tempo:** <colar o /cost da sessão> · o trabalho foi só de SPEC, sem testes nem código

**O que faríamos diferente:**
- Levar as perguntas de desenho ao dono antes da primeira crítica. A nota 4 da SPEC-004 veio quase toda de decisões que só ele podia tomar.
