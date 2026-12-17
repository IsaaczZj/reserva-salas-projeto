# SPEC-003 · Ver a agenda do dia por sala

- **Situação:** em revisão · decisões do dono em 17/12/2026 (desafio fácil da Aula 2) · sem código nesta entrega
- **Dono:** coordenação do curso

## Problema
Toda manhã a secretaria monta o quadro do dia na porta das salas. `GET /reservas?data=…` (CA-5 da SPEC-001) já traz
as reservas do dia numa chamada, mas misturadas, na ordem em que foram criadas, e sem as salas que ficaram livres.
A secretaria agrupa e ordena à mão, e a sala livre some do quadro: já houve professor pedindo por e-mail uma sala
que estava vaga (quantas vezes por mês ainda falta medir com a secretaria; ver Riscos).

## Quem usa
Secretaria (1 a 2 pessoas), uma vez por dia, de manhã. Professores, de vez em quando, para ver o que está livre
antes de reservar. As 3 salas de `src/salas.js`.

## Critérios de aceite
- **CA-1** · Dado, em 2026-12-01, as reservas do lab-1 às 14:00–16:00 e às 08:00–10:00 e do auditorio às 10:00–12:00,
  uma reserva do lab-1 em 2026-12-02 às 08:00–10:00 e uma reserva do lab-2 em 2026-12-01 às 10:00–12:00 cancelada
  com `DELETE /reservas/{id}` (SPEC-002), todas em `-03:00`, quando peço `GET /agenda?data=2026-12-01`,
  então recebo 200 com o corpo
  `{ "data": "2026-12-01", "salas": [ { "sala": "lab-1", "reservas": [...] }, { "sala": "lab-2", "reservas": [] }, { "sala": "auditorio", "reservas": [...] } ] }`:
  - **todas** as salas aparecem, na ordem de `src/salas.js`, inclusive a que não tem reserva (lista vazia);
  - as reservas de cada sala vêm ordenadas pelo início (no lab-1, a das 08:00 antes da das 14:00), cada uma no
    mesmo formato de `GET /reservas`, com as datas em UTC, ex.:
    `{ "id": 2, "sala": "lab-1", "inicio": "2026-12-01T11:00:00.000Z", "fim": "2026-12-01T13:00:00.000Z", "responsavel": "prof.ana" }`;
  - a reserva de 2026-12-02 não aparece, nem a cancelada (por isso o lab-2 vem com `[]`);
  - parâmetros a mais são ignorados: `GET /agenda?data=2026-12-01&sala=lab-2` devolve o mesmo corpo.
- **CA-2** · Borda do dia. Dado `agora` = 2026-11-30T08:00-03:00 e só estas reservas: A no lab-1 de
  2026-12-01T00:00-03:00 a 2026-12-01T01:00-03:00, B no lab-2 de 2026-11-30T23:00-03:00 a 2026-12-01T01:00-03:00
  e C no auditorio de 2026-12-02T01:00:00Z a 2026-12-02T02:00:00Z (C começa às 22:00 de 01/12 em `-03:00`),
  quando peço `GET /agenda?data=2026-12-01`, então recebo 200, o lab-1 traz só A, o lab-2 traz `[]` e o auditorio
  traz só C. Vale a regra do CA-5 da SPEC-001: a reserva entra no dia em que **começa** no horário de Brasília.
- **CA-3** · Dado qualquer agenda, quando peço `GET /agenda` sem `data`, com `data` vazia, fora do formato
  (`01/12/2026`) ou com uma data que não existe (`2026-13-01`), então recebo 400, e a mensagem cita o valor recebido
  (quando houver) e mostra o formato com um exemplo: `AAAA-MM-DD, ex.: 2026-12-01`.

## Fora de escopo
- Agenda de vários dias ou da semana (intervalo de datas).
- Mostrar os horários livres de cada sala; a agenda mostra só o que está reservado.
- Filtrar a agenda por sala ou responsável (para isso já existe `GET /reservas` com filtros) e paginar a agenda.
- Exportar para calendário (iCal) ou gerar o quadro para impressão.

## Riscos e perguntas
- **Decidido pelo dono em 17/12/2026:** sem `data`, 400 (CA-3), e não a agenda de hoje, para a função continuar pura;
  parâmetros a mais, como `?sala=` e `?pagina=`, são ignorados em silêncio (CA-1).
- **`data` vazia é diferente de propósito:** em `GET /reservas`, `?data=` vazio é ignorado (SPEC-001); aqui é 400,
  porque a agenda sem dia não faz sentido. A mensagem de `GET /reservas` não muda nesta SPEC.
- **Evidência do problema:** falta o número de e-mails por mês pedindo sala vaga, com a secretaria como fonte.
- **Quem vê:** a agenda mostra o `responsavel`, como `GET /reservas` já mostra hoje, sem login. Se isso virar problema,
  vale para as duas rotas e entra numa SPEC de login.
