# SPEC-002 · Cancelar reserva

- **Situação:** aprovada em 28/11/2026 · CA-2 ampliado em 17/12/2026 (link da dica codificado, achado do revisor no PR #7) · CA-7 (secretaria) aprovado com as decisões do dono em 17/12/2026
- **Dono:** coordenação do curso

## Problema
Hoje uma reserva, depois de criada, não sai mais da agenda. Quando o professor desiste da aula
(feriado, troca de horário, aula remota), a sala continua bloqueada. Com o CA-2 da SPEC-001 já no ar,
outro professor recebe 409 num horário que, na prática, está livre, e volta a pedir ajuda à secretaria
por e-mail, que é o problema que a SPEC-001 quis acabar.

## Quem usa
Professores, que cancelam as próprias reservas. São cerca de 80, e cancelam algumas vezes por semestre, perto de feriado e de mudança de calendário.
A secretaria (1 a 2 pessoas) cancela qualquer reserva quando o professor não consegue, pelo CA-7,
e vê o efeito: o horário volta a aparecer livre na agenda.

## Critérios de aceite
O cancelamento é `DELETE /reservas/{id}`, com o corpo JSON `{ "responsavel": "prof.ana" }`.
Em todos os critérios, `agora` = 2026-12-01T08:00-03:00, e a reserva 1 é do lab-1, de prof.ana,
de 2026-12-02T14:00-03:00 a 2026-12-02T16:00-03:00, salvo quando o critério diz outra coisa.
As mensagens de erro seguem a skill `mensagem-de-erro`: dizem o que aconteceu e o que fazer.

- **CA-1** · Dado a reserva 1, quando prof.ana pede `DELETE /reservas/1` com `{ "responsavel": "prof.ana" }`,
  então recebe 204 sem corpo, e `GET /reservas` devolve 200 sem nenhuma reserva de id 1.
- **CA-2** · Dado a reserva 1, quando prof.bruno pede `DELETE /reservas/1` com `{ "responsavel": "prof.bruno" }`,
  então recebe 403, a mensagem diz que só o responsável pela reserva pode cancelar e **não** cita o nome
  de quem reservou, e a reserva 1 continua em `GET /reservas`.
  Quando `Prof.Ana` pede o mesmo cancelamento, então recebe 204 (a comparação não diferencia maiúsculas,
  igual ao CA-6 da SPEC-001).
  A dica da mensagem de 403 aponta `GET /reservas?responsavel=` com o valor enviado **codificado para URL**:
  `"prof bruno&x"` vira `prof%20bruno%26x`, para o link nunca sair quebrado.
- **CA-3** · Dado que não existe reserva de id 99, quando alguém pede `DELETE /reservas/99` com um `responsavel`,
  então recebe 404, e a mensagem cita o id `99` e aponta `GET /reservas`.
  Id que não é um inteiro positivo (`/reservas/abc`, `/reservas/0`) também recebe 404.
  Cancelar duas vezes a mesma reserva: o segundo pedido recebe 404.
- **CA-4** · Dado a reserva 1, quando prof.ana pede `DELETE /reservas/1` sem `responsavel`, com `responsavel` vazio
  ou sem corpo, então recebe 400, a mensagem cita o campo `responsavel` e mostra um exemplo do corpo,
  e a reserva 1 continua em `GET /reservas`.
- **CA-5** · Dado a reserva 1 e `agora` = 2026-12-02T14:30-03:00, quando prof.ana pede o cancelamento,
  então recebe 409, a mensagem diz que a reserva já começou e não pode mais ser cancelada, e a reserva continua.
  Borda: com `agora` = 2026-12-02T14:00-03:00, exatamente o início, o cancelamento recebe 204
  (como no CA-3 da SPEC-001, só começou se `inicio < agora`).
- **CA-6** · Dado a reserva 1 cancelada, quando prof.bruno pede o lab-1 de 2026-12-02T14:00-03:00 a 2026-12-02T16:00-03:00,
  então a reserva é criada (201), sem o 409 do CA-2 da SPEC-001, e recebe um id que nunca foi usado,
  nem pela reserva cancelada. Vale também quando a reserva cancelada era a última criada.

- **CA-7** · Dado a reserva 1 e o servidor com a variável de ambiente `TOKEN_SECRETARIA` definida, quando a secretaria pede
  `DELETE /reservas/1` com o cabeçalho `X-Token-Secretaria` igual a esse valor, então recebe 204 e a reserva 1 sai de
  `GET /reservas`, **sem precisar** de `responsavel` no corpo, mesmo que o corpo traga outro nome.
  - Com a reserva já começada (`agora` = 2026-12-02T14:30-03:00), a secretaria recebe 409, como no CA-5: o 409 vale para todos.
  - Com o cabeçalho errado, ou sem a variável `TOKEN_SECRETARIA` no servidor, o pedido segue as regras do CA-2 e do CA-4
    (prof.bruno com token errado recebe 403; sem `responsavel`, 400).
  - `TOKEN_SECRETARIA` vazia conta como "sem a variável": um cabeçalho vazio nunca dá acesso de secretaria.
  - Nenhuma resposta repete o token.

**Ordem dos erros** quando há mais de um problema: 404 → 400 → 403 → 409. A secretaria com token válido pula o 400 e o 403.
Ex.: prof.bruno pedindo para cancelar uma reserva que já começou recebe 403.

## Fora de escopo
- Login de verdade. Até existir, quem informa o `responsavel` é quem pede, e o sistema confia nele.
- Motivo do cancelamento, histórico de reservas canceladas e desfazer um cancelamento.
- Cancelar várias reservas de uma vez ou uma série recorrente.
- Avisar por e-mail quem estava esperando a sala.
- Prazo mínimo de antecedência para cancelar (ex.: até 1 hora antes).

## Riscos e perguntas
- **Identidade (decidido em 28/11/2026):** a coordenação aceita que, sem login, qualquer pessoa que informe
  `"responsavel": "prof.ana"` cancele a reserva dela. O 403 protege contra engano, não contra má-fé.
- **Canal do responsável (decidido em 28/11/2026):** corpo JSON no `DELETE`, como no `POST`.
- **Ordem dos erros (decidido em 28/11/2026):** 404 → 400 → 403 → 409.
- **Secretaria (decidido em 17/12/2026):** é identificada pelo cabeçalho `X-Token-Secretaria`, comparado com a variável
  de ambiente `TOKEN_SECRETARIA`. O token nunca fica no código nem no repositório. Sem a variável, ou com ela vazia, ninguém é secretaria.
  O 409 de reserva já começada vale também para ela.
- **Token vazado:** quem tiver o token cancela qualquer reserva. Até existir login, a troca do token é manual.
- **Ids repetidos:** hoje `criarReserva` usa `reservas.length + 1` como id. Depois de um cancelamento, isso
  devolveria um id que já existe. O CA-6 obriga a corrigir isso.
- **Apagar ou marcar:** a reserva cancelada sai da lista, sem guardar histórico. Se a secretaria precisar de
  histórico depois, vai precisar de outra SPEC.
- **Evidência do problema:** ainda falta um número da secretaria (ex.: e-mails pedindo para liberar sala por semestre).
  Não bloqueia nenhum critério.
