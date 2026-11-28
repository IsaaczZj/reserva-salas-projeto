# Diário de bordo do grupo

Uma entrada por aula. Vale 20% da nota e é avaliado pela **honestidade**, não pela ausência de erro.
Quem não registra o erro, repete o erro.

- **Grupo:** <nomes>
- **Tema do projeto:** <reserva-salas ou o tema do grupo>
- **Ferramenta(s):** <Claude Code, Copilot, Gemini CLI…>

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

## Entrada 1 · Aula 1 · 2026-11-28 · CA-3 e desafio "Filtrar por sala" (rascunho do agente: revisar)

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
- <completar: algum erro que o grupo percebeu> → virou a lição `docs/licoes/L-NN-….md`?

**O que nós decidimos (e o agente não podia decidir):**
- O critério do filtro fica como CA-4 na SPEC-001, e sala inexistente devolve 404.
- O filtro de data pega as reservas que **começam** no dia, no horário de Brasília.
- O responsável é comparado sem diferenciar maiúsculas, sem busca parcial.
- A paginação usa `?pagina=&limite=`, a resposta continua sendo lista e o total vai no cabeçalho `X-Total-Count`.
- Ampliar o desafio para data, responsável, filtros combinados e paginação.

**Custo e tempo:** <custo da sessão> · <minutos>

**O que faríamos diferente:**
- <completar>
