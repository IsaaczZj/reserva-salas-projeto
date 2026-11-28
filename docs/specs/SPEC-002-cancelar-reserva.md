# SPEC-002 · Cancelar reserva

- **Situação:** rascunho
- **Dono:** coordenação do curso

## Problema
Hoje uma reserva, depois de criada, não sai mais da agenda. Quando o professor desiste da aula
(feriado, troca de horário, aula remota), a sala continua bloqueada no sistema. Quando o
CA-2 da SPEC-001 (conflito, 409) estiver pronto, outro professor vai ser recusado num horário que, na prática, está livre.
O professor volta a pedir ajuda à secretaria por e-mail, que é o problema que a SPEC-001 quis acabar.

## Quem usa
Professores, que cancelam as próprias reservas. São cerca de 80, e cancelam algumas vezes por semestre, perto de feriado e de mudança de calendário.
A secretaria só vê o efeito: o horário volta a aparecer livre na agenda.

## Critérios de aceite
O cancelamento é `DELETE /reservas/{id}`, com o corpo `{ "responsavel": "prof.ana" }`.
Toda resposta de erro segue a skill `mensagem-de-erro`: diz o que aconteceu e o que fazer.

- **CA-1** · Dado a reserva 1 do lab-1, de prof.ana, amanhã das 14h às 16h, quando prof.ana pede
  `DELETE /reservas/1`, então recebe 204 sem corpo, e a reserva 1 não aparece mais em `GET /reservas`.
- **CA-2** · Dado a reserva 1 de prof.ana, quando prof.bruno pede `DELETE /reservas/1`, então recebe 403
  com uma mensagem dizendo que só o responsável pode cancelar, e a reserva 1 continua em `GET /reservas`.
  O responsável é comparado sem diferenciar maiúsculas (`Prof.Ana` cancela a reserva de `prof.ana`),
  igual ao filtro do CA-6 da SPEC-001.
- **CA-3** · Dado que não existe reserva com id 99, quando alguém pede `DELETE /reservas/99`, então recebe 404
  com uma mensagem dizendo que a reserva não existe e que dá para consultar as reservas em `GET /reservas`.
  Cancelar duas vezes a mesma reserva também cai aqui: o segundo pedido recebe 404.
- **CA-4** · Dado a reserva 1 de prof.ana, quando ela pede `DELETE /reservas/1` sem `responsavel` no corpo,
  ou com o corpo vazio, então recebe 400 dizendo que o campo `responsavel` é obrigatório, e a reserva continua.
- **CA-5** · Dado uma reserva que começou às 14h e o horário atual de 14h30, quando o responsável pede
  o cancelamento, então recebe 409 dizendo que a reserva já começou e não pode mais ser cancelada.
  A borda segue a SPEC-001 (CA-3): só começou se `inicio < agora`. Pedir no minuto exato do início ainda cancela.
- **CA-6** · Dado a reserva 1 do lab-1 das 14h às 16h, cancelada, quando prof.bruno pede o lab-1 das 14h às 16h,
  então a reserva é criada (201) e recebe um id novo, diferente de todos os ids já usados, inclusive o da reserva cancelada.

## Fora de escopo
- A secretaria cancelar a reserva de qualquer pessoa (é o desafio "Secretaria cancela", da Aula 4).
- Login de verdade. Até existir, quem informa o `responsavel` é quem pede, e o sistema confia nele.
- Motivo do cancelamento, histórico de reservas canceladas e desfazer um cancelamento.
- Cancelar várias reservas de uma vez ou uma série recorrente.
- Avisar por e-mail quem estava esperando a sala.
- Prazo mínimo de antecedência para cancelar (ex.: até 1 hora antes).

## Riscos e perguntas
- **Identidade:** sem login, qualquer pessoa pode mandar `"responsavel": "prof.ana"` e cancelar a reserva dela.
  Aceitamos esse risco até existir login; a coordenação precisa concordar.
- **Ids repetidos:** hoje `criarReserva` usa `reservas.length + 1` como id. Depois de um cancelamento, isso
  devolveria um id que já existe. O CA-6 obriga a corrigir isso antes ou junto com o CA-1.
- **Dependência:** o CA-6 só prova que o horário foi liberado de verdade quando o CA-2 da SPEC-001 (conflito, 409) estiver pronto.
  Até lá, o teste do CA-6 prova só o id novo.
- **Apagar ou marcar:** a reserva cancelada sai da lista, sem guardar histórico. Se a secretaria precisar de
  histórico depois, vai precisar de outra SPEC.
- **Ordem dos erros:** quando há mais de um problema, vale 404 (não existe) → 400 (falta responsável) →
  403 (outra pessoa) → 409 (já começou). Ainda falta confirmar com o dono.
- **Corpo no DELETE:** alguns clientes HTTP não mandam corpo em `DELETE`. Se isso atrapalhar o grupo, a alternativa
  é `?responsavel=` na URL. Decidir antes do CA-4.
