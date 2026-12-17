# SPEC-004 · Reservar a mesma sala toda semana

- **Situação:** em revisão · decisões do dono em 17/12/2026 (desafio médio da Aula 2) · sem código nesta entrega
- **Dono:** coordenação do curso

## Problema
A maior parte das reservas é de aula fixa: a mesma turma, na mesma sala, no mesmo horário, o semestre inteiro.
Hoje o professor faz um pedido por semana e só descobre o 409 da semana ocupada quando chega nela. Quem não quer
fazer isso pede à secretaria por e-mail, e ela cadastra semana a semana: é o problema que a SPEC-001 quis acabar.
Quantas séries a secretaria cadastra por semestre ainda falta medir com ela (ver Riscos).

## Quem usa
Professores com aula fixa (a maioria dos cerca de 80), uma vez por turma no começo do semestre.

## Critérios de aceite
Em todos os critérios, `agora` = 2026-11-30T08:00-03:00, salvo quando o critério disser outro, e as horas estão em `-03:00`.
O pedido é `POST /series` com `{ "sala", "inicio", "fim", "responsavel", "semanas" }`; `inicio` e `fim` são os da primeira semana.

- **CA-1** · Dado o lab-1 livre nas terças de dezembro de 2026, quando prof.ana pede `POST /series` com `sala` lab-1,
  `inicio` 2026-12-01T14:00-03:00, `fim` 2026-12-01T16:00-03:00 e `"semanas": 4`, então recebe 201 com uma **lista** de
  4 reservas, em 01/12, 08/12, 15/12 e 22/12, todas das 14:00 às 16:00, com ids diferentes e o mesmo `"serie"`
  (inteiro positivo que nunca se repete, como o id da reserva no CA-6 da SPEC-002). As 4 aparecem em `GET /reservas`
  com o campo `serie`; a reserva feita por `POST /reservas` continua sem esse campo.
  Cancelar uma delas por `DELETE /reservas/{id}` (SPEC-002) remove só aquela, e as outras 3 continuam.
- **CA-2** · Dado uma reserva do lab-1 em 2026-12-15 das 15:00 às 17:00, quando prof.ana pede a série do CA-1,
  então recebe 409, **nenhuma** das 4 reservas é criada (tudo ou nada), e a mensagem cita todas as datas em conflito
  (`15/12/2026`) e o que fazer: mudar o horário, encurtar a série ou reservar as outras semanas uma a uma.
  Borda: com a reserva existente em 2026-12-15 das 16:00 às 18:00, encostada no fim, a série é criada (201), como no CA-2
  da SPEC-001.
- **CA-3** · Dado o pedido do CA-1, quando `semanas` falta ou é `0`, `-1`, `2.5`, `"quatro"` ou `21`, então recebe 400,
  a mensagem cita o campo `semanas`, o valor recebido (quando houver) e o intervalo aceito, `1 a 20`, e nenhuma
  reserva é criada. Bordas: com `semanas: 20`, recebe 201 com 20 reservas, a última em 2027-04-13 das 14:00 às 16:00;
  com `semanas: 1`, recebe 201 com uma lista de 1 reserva.
Cada semana segue as regras da SPEC-001, e um erro em qualquer uma recusa a série inteira (CA-4a a CA-4c).
- **CA-4a** · Dado o lab-1 livre e `agora` = 2026-12-01T15:00-03:00, quando prof.ana pede a série do CA-1, então recebe 400
  com a mensagem do CA-3 da SPEC-001, que cita `01/12/2026 15:00`, e `GET /reservas` devolve `[]`.
  Borda: com `agora` = 2026-12-01T14:00-03:00, exatamente o início da primeira semana, recebe 201 com 4 reservas.
- **CA-4b** · Dado o lab-1 livre, quando prof.ana pede a série do CA-1 com `fim` 2026-12-01T18:01-03:00, então recebe 400
  com a mensagem do CA-9 da SPEC-001 (`4h01`), e `GET /reservas` devolve `[]`.
- **CA-4c** · Dado um pedido com mais de um erro, quando ele chega a `POST /series`, então só o primeiro erro desta ordem
  é respondido: campos obrigatórios (`sala`, `inicio`, `fim`, `responsavel`) → sala (404) → datas → fim depois do início →
  `semanas` (CA-3) → duração (CA-9) → passado (CA-3 da SPEC-001) → conflito em qualquer semana (CA-2).
  Exemplo: sala `xyz` com `semanas: 0` recebe 404. Faltando `semanas`, ou com `semanas: 0`, a mensagem é a do CA-3,
  com o intervalo `1 a 20`, e não a mensagem genérica de campos obrigatórios.
- **CA-5** · Dado o lab-1 livre, quando prof.ana pede a série de `inicio` 2026-12-29T14:00-03:00 a 2026-12-29T16:00-03:00
  com `"semanas": 2`, então recebe 201 com as reservas de 29/12/2026 e de 05/01/2027, ambas das 14:00 às 16:00:
  a série cruza a virada do ano somando 7 dias corridos em `-03:00`.

## Casos de borda
Os cinco que mais mudam o desenho, com a decisão de cada um:
1. **Uma semana em conflito no meio da série:** tudo ou nada (CA-2), para ninguém sair com uma série furada sem perceber.
2. **Feriado ou recesso numa das semanas:** o sistema não conhece feriados e reserva a sala mesmo assim. O professor
   cancela aquela semana pela SPEC-002 (CA-1). Calendário de feriados fica fora de escopo.
3. **Fuso e horário de verão:** a série soma 7 dias corridos em `-03:00` (CA-5). Hoje é o mesmo que "14:00 no relógio",
   porque o Brasil não tem horário de verão desde 2019. Se ele voltar, esta regra precisa ser revista.
4. **Cancelar a série inteira:** fica fora de escopo, mas cada reserva já guarda `serie` (CA-1), para a futura rota
   achar todas sem migrar dados.
5. **Tamanho da série:** de 1 a 20 semanas (CA-3), um semestre com folga. A série pode passar do fim do semestre e
   cruzar a virada do ano (CA-5).

## Fora de escopo
- Outras frequências: diária, quinzenal, mensal ou "toda segunda e quarta" num pedido só.
- Série sem fim ou com data final em vez de número de semanas.
- Calendário de feriados e pular datas da série.
- Criar só as semanas livres, ou sugerir outra sala para as semanas em conflito.
- Editar a série depois de criada (mudar horário ou sala de todas as semanas, ou trocar de sala no meio).
- Cancelar a série inteira num pedido só: por enquanto, cancela-se uma semana por vez (SPEC-002).
- Capacidade da sala na série (`pessoas`, CA-10 da SPEC-001): entra quando o CA-10 for implementado.
- Secretaria criando a série em nome do professor de forma diferente: sem login, ela manda o `responsavel` do professor,
  como em `POST /reservas`.
- Aprovação da série pela secretaria.

## Riscos e perguntas
- **Decidido pelo dono em 17/12/2026:** rota própria `POST /series`, que sempre devolve lista (`POST /reservas` não muda);
  tudo ou nada no conflito; de 1 a 20 semanas; cada reserva da série guarda `serie`.
- **SPEC-001:** o "Fora de escopo" dela cita reserva recorrente; esta SPEC traz esse item para dentro, só na forma semanal.
- **Cliente antigo:** hoje `POST /reservas` ignora campos que não conhece, então quem mandar `"semanas"` para essa rota
  continua recebendo uma reserva só, sem erro. A série existe só em `POST /series`.
- **Evidência do problema:** falta medir com a secretaria quantas séries ela cadastra por semestre.
