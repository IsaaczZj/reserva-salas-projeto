# SPEC-001 · Reservar sala

- **Situação:** aprovada · CA-1 a CA-8 prontos · CA-3 ampliado e CA-9 aprovados com as decisões do dono em 17/12/2026 (desafios do Lab 1)
- **Dono:** coordenação do curso

## Problema
Professores reservam salas por e-mail com a secretaria. Toda semana há duas turmas marcadas
na mesma sala e no mesmo horário, e a aula começa com 15 minutos de improviso.

## Quem usa
Professores (fazem a reserva) e secretaria (consulta a agenda). Cerca de 80 professores, 3 salas.

## Critérios de aceite
- **CA-1** · Dado uma sala livre, quando reservo das 14h às 16h, então a reserva é criada (201).
- **CA-2** · Dado uma reserva no lab-1 das 14h às 16h, quando outra pessoa pede o lab-1 das 15h às 17h,
  então recebe 409 com a mensagem do conflito. Horário encostado (16h às 18h) **não** é conflito.
  Outra sala no mesmo horário **não** é conflito.
- **CA-3** · Dado o horário atual, quando peço uma reserva que começa no passado, então recebo 400.
  A mensagem diz a hora atual no horário de Brasília e o que fazer. Ex.: com `agora` = 2026-12-01T08:00-03:00 e
  início em 2026-12-01T07:00-03:00, a mensagem cita `01/12/2026 08:00` e pede um início a partir desse horário.
- **CA-9** · Dado o lab-1 livre e `agora` = 2026-12-01T08:00-03:00, quando peço o lab-1 de 2026-12-01T14:00-03:00
  a 2026-12-01T18:01-03:00 (4h01), então recebo 400, e a mensagem diz que a duração máxima é de 4 horas e mostra
  a duração pedida (`4h01`). Borda: de 14:00 a 18:00 (exatamente 4h), a reserva é criada (201).
  A duração é conferida logo depois de "fim antes do início", antes do passado (CA-3) e do conflito (CA-2).

### Consultar reservas (`GET /reservas`)
Sem parâmetros, devolve todas as reservas, em ordem de criação. Parâmetro vazio (`?sala=`) é ignorado.
- **CA-4** · Dado reservas no lab-1 e no auditório, quando peço `GET /reservas?sala=lab-1`, então recebo 200
  só com as reservas do lab-1. Sala que existe sem reservas devolve 200 com `[]`.
  Sala que não existe devolve 404 "Sala não encontrada".
- **CA-5** · Dado reservas em dias diferentes, quando peço `GET /reservas?data=2026-12-01`, então recebo 200
  só com as reservas que **começam** nesse dia no horário de Brasília (`-03:00`).
  Data fora do formato `AAAA-MM-DD` ou inexistente (ex.: `2026-13-01`) devolve 400.
- **CA-6** · Dado reservas de pessoas diferentes, quando peço `GET /reservas?responsavel=prof.ana`, então recebo 200
  só com as reservas de quem tem esse responsável, **sem diferenciar maiúsculas** (`Prof.Ana` casa).
  Não há busca parcial (`prof.an` não casa).
- **CA-7** · Dado reservas variadas, quando combino filtros (ex.: `?sala=lab-1&data=2026-12-01&responsavel=prof.ana`),
  então recebo só as reservas que atendem **todos** os filtros ao mesmo tempo.
- **CA-8** · Dado 25 reservas, quando peço `GET /reservas?pagina=2&limite=10`, então recebo 200 com a lista
  da 11ª à 20ª reserva e o cabeçalho `X-Total-Count: 25`. A resposta continua sendo uma lista.
  `pagina` começa em 1 (padrão 1); `limite` padrão 10, máximo 100. Sem `pagina` nem `limite`, vem tudo.
  Página depois do fim devolve `[]`. Valor que não é inteiro, menor que 1 ou `limite` acima de 100 devolve 400.
  A paginação vale depois dos filtros, e o total conta as reservas já filtradas.

## Fora de escopo
Cancelamento (SPEC-002), reserva recorrente, aprovação, notificação por e-mail, login.
Na consulta: busca parcial por texto, intervalo de datas, ordenação escolhida pelo usuário.

## Riscos e perguntas
- Fuso horário: todas as datas em ISO 8601 com fuso (ex.: `-03:00`).
- Reserva que começa agora, neste minuto, é passado? (Decidido: só é passado se `inicio < agora`.)
- Duração máxima (decidido em 17/12/2026): mais de 4 horas é recusado com 400; exatamente 4 horas é aceito.
