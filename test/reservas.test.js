// Testes das regras de reserva. Cada teste cita o critério de aceite (CA) da SPEC que ele prova.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarReserva, listarReservas, cancelarReserva } from '../src/reservas.js';

const AGORA = new Date('2026-12-01T08:00:00-03:00');
const pedido = (extra = {}) => ({
  sala: 'lab-1',
  inicio: '2026-12-01T14:00:00-03:00',
  fim: '2026-12-01T16:00:00-03:00',
  responsavel: 'prof.ana',
  ...extra,
});

test('CA-1: sala livre é reservada', () => {
  const r = criarReserva([], pedido(), AGORA);
  assert.equal(r.status, 201);
  assert.equal(r.reserva.sala, 'lab-1');
  assert.equal(r.reserva.responsavel, 'prof.ana');
});

test('campo obrigatório ausente devolve 400 dizendo qual falta', () => {
  const r = criarReserva([], pedido({ responsavel: '' }), AGORA);
  assert.equal(r.status, 400);
  assert.match(r.erro, /responsavel/);
});

test('sala inexistente devolve 404', () => {
  const r = criarReserva([], pedido({ sala: 'sala-que-nao-existe' }), AGORA);
  assert.equal(r.status, 404);
});

test('fim antes do início devolve 400', () => {
  const r = criarReserva([], pedido({ fim: '2026-12-01T13:00:00-03:00' }), AGORA);
  assert.equal(r.status, 400);
});

test('CA-3: reserva que começa no passado devolve 400', () => {
  // Dado o horário atual (AGORA = 2026-12-01 08:00)
  // Quando peço uma reserva que começou às 07:00
  const r = criarReserva([], pedido({
    inicio: '2026-12-01T07:00:00-03:00',
    fim: '2026-12-01T09:00:00-03:00',
  }), AGORA);
  // Então recebo 400 explicando o motivo
  assert.equal(r.status, 400);
  assert.match(r.erro, /passado/);

  // Borda: começar exatamente agora não é passado (SPEC: só é passado se inicio < agora)
  const agoraMesmo = criarReserva([], pedido({
    inicio: '2026-12-01T08:00:00-03:00',
    fim: '2026-12-01T10:00:00-03:00',
  }), AGORA);
  assert.equal(agoraMesmo.status, 201);
});

// Reservas já gravadas, como criarReserva devolve (datas em UTC). Usadas nos testes de consulta.
const gravada = (id, sala, inicioBrasilia, responsavel = 'prof.ana') => {
  const inicio = new Date(inicioBrasilia);
  return { id, sala, inicio: inicio.toISOString(), fim: new Date(inicio.getTime() + 3600_000).toISOString(), responsavel };
};
const ids = (r) => r.reservas.map((x) => x.id);

test('CA-4: filtrar por sala devolve só as reservas daquela sala', () => {
  // Dado reservas no lab-1 e no auditório
  const reservas = [
    gravada(1, 'lab-1', '2026-12-01T14:00:00-03:00'),
    gravada(2, 'auditorio', '2026-12-01T14:00:00-03:00'),
    gravada(3, 'lab-1', '2026-12-02T14:00:00-03:00'),
  ];
  // Quando filtro pelo lab-1, então só vêm as do lab-1
  const r = listarReservas(reservas, { sala: 'lab-1' });
  assert.equal(r.status, 200);
  assert.deepEqual(ids(r), [1, 3]);

  assert.deepEqual(ids(listarReservas(reservas, { sala: 'lab-2' })), []); // existe, sem reservas
  assert.deepEqual(ids(listarReservas(reservas, {})), [1, 2, 3]); // sem filtro: todas
  assert.deepEqual(ids(listarReservas(reservas, { sala: '' })), [1, 2, 3]); // vazio é ignorado
  const inexistente = listarReservas(reservas, { sala: 'xyz' });
  assert.equal(inexistente.status, 404);
  assert.match(inexistente.erro, /Sala não encontrada/);
});

test('CA-5: filtrar por data devolve as reservas que começam no dia (-03:00)', () => {
  // Dado reservas em dias diferentes, incluindo as bordas da meia-noite em Brasília
  const reservas = [
    gravada(1, 'lab-1', '2026-12-01T00:00:00-03:00'), // primeiro minuto do dia 01
    gravada(2, 'lab-1', '2026-12-01T23:30:00-03:00'), // já é dia 02 em UTC, mas dia 01 em Brasília
    gravada(3, 'lab-1', '2026-12-02T00:30:00-03:00'),
    gravada(4, 'lab-1', '2026-11-30T23:59:00-03:00'),
  ];
  // Quando filtro pelo dia 01, então só vêm as que começam no dia 01 em Brasília
  const r = listarReservas(reservas, { data: '2026-12-01' });
  assert.equal(r.status, 200);
  assert.deepEqual(ids(r), [1, 2]);

  for (const invalida of ['2026-13-01', '2026-02-30', '01/12/2026', 'amanha', '2026-12-1']) {
    assert.equal(listarReservas(reservas, { data: invalida }).status, 400, invalida);
  }
});

test('CA-6: filtrar por responsável compara sem diferenciar maiúsculas', () => {
  // Dado reservas de pessoas diferentes
  const reservas = [
    gravada(1, 'lab-1', '2026-12-01T14:00:00-03:00', 'prof.ana'),
    gravada(2, 'lab-1', '2026-12-01T16:00:00-03:00', 'prof.bruno'),
    gravada(3, 'lab-2', '2026-12-01T14:00:00-03:00', 'Prof.Ana'),
  ];
  // Quando filtro por prof.ana, então vêm as dela, com qualquer caixa
  const r = listarReservas(reservas, { responsavel: 'PROF.ANA' });
  assert.equal(r.status, 200);
  assert.deepEqual(ids(r), [1, 3]);

  assert.deepEqual(ids(listarReservas(reservas, { responsavel: 'prof.an' })), []); // sem busca parcial

  // Uma reserva com responsável que não é texto (o POST aceita) não derruba o filtro
  const comNumero = [...reservas, { ...gravada(4, 'lab-1', '2026-12-01T18:00:00-03:00'), responsavel: 123 }];
  assert.deepEqual(ids(listarReservas(comNumero, { responsavel: 'prof.ana' })), [1, 3]);
});

test('CA-7: filtros combinados exigem todos ao mesmo tempo', () => {
  // Dado reservas que atendem só parte dos filtros
  const reservas = [
    gravada(1, 'lab-1', '2026-12-01T14:00:00-03:00', 'prof.ana'), // atende tudo
    gravada(2, 'lab-2', '2026-12-01T14:00:00-03:00', 'prof.ana'), // sala errada
    gravada(3, 'lab-1', '2026-12-02T14:00:00-03:00', 'prof.ana'), // dia errado
    gravada(4, 'lab-1', '2026-12-01T16:00:00-03:00', 'prof.bruno'), // responsável errado
  ];
  // Quando combino sala, data e responsável
  const r = listarReservas(reservas, { sala: 'lab-1', data: '2026-12-01', responsavel: 'prof.ana' });
  // Então só vem a que atende todos
  assert.equal(r.status, 200);
  assert.deepEqual(ids(r), [1]);
});

test('CA-8: paginação devolve a fatia pedida e o total filtrado', () => {
  // Dado 25 reservas
  const reservas = Array.from({ length: 25 }, (_, i) =>
    gravada(i + 1, i % 2 ? 'lab-2' : 'lab-1', '2026-12-01T14:00:00-03:00'));
  // Quando peço a página 2 com limite 10
  const r = listarReservas(reservas, { pagina: '2', limite: '10' });
  // Então vêm da 11ª à 20ª, e o total é 25
  assert.equal(r.status, 200);
  assert.deepEqual(ids(r), [11, 12, 13, 14, 15, 16, 17, 18, 19, 20]);
  assert.equal(r.total, 25);

  assert.equal(listarReservas(reservas, {}).reservas.length, 25); // sem paginação: tudo
  assert.deepEqual(ids(listarReservas(reservas, { pagina: '1' })), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]); // limite padrão 10
  assert.deepEqual(ids(listarReservas(reservas, { limite: '3' })), [1, 2, 3]); // página padrão 1
  assert.deepEqual(ids(listarReservas(reservas, { pagina: '4', limite: '10' })), []); // depois do fim
  assert.equal(listarReservas(reservas, { limite: '100' }).status, 200); // máximo aceito

  // Paginação depois do filtro: 13 reservas no lab-1, página 2 de 10 tem 3
  const filtrada = listarReservas(reservas, { sala: 'lab-1', pagina: '2', limite: '10' });
  assert.deepEqual(ids(filtrada), [21, 23, 25]);
  assert.equal(filtrada.total, 13);

  for (const [pagina, limite] of [['0', '10'], ['1', '0'], ['1', '101'], ['-1', '10'], ['1.5', '10'], ['abc', '10'], ['1', '10abc']]) {
    assert.equal(listarReservas(reservas, { pagina, limite }).status, 400, `pagina=${pagina} limite=${limite}`);
  }
});

// CA-2: a reserva que já existe no lab-1, das 14h às 16h do dia 01/12, criada pela própria regra.
const existente = () => [criarReserva([], pedido(), AGORA).reserva];

test('CA-2: horário sobreposto na mesma sala devolve 409', () => {
  // Dado uma reserva no lab-1 das 14h às 16h
  // Quando outra pessoa pede o lab-1 das 15h às 17h
  const r = criarReserva(existente(), pedido({
    inicio: '2026-12-01T15:00:00-03:00',
    fim: '2026-12-01T17:00:00-03:00',
    responsavel: 'prof.bruno',
  }), AGORA);
  // Então recebe 409, e a mensagem diz o horário ocupado e o que fazer (skill mensagem-de-erro)
  assert.equal(r.status, 409);
  assert.equal(r.reserva, undefined);
  assert.match(r.erro, /lab-1/);
  assert.match(r.erro, /14:00/);
  assert.match(r.erro, /GET \/reservas/);
});

test('CA-2: horário por dentro de outra reserva devolve 409', () => {
  // Dado uma reserva no lab-1 das 14h às 16h
  // Quando outra pessoa pede o lab-1 das 14h30 às 15h30, inteiro dentro dela
  const r = criarReserva(existente(), pedido({
    inicio: '2026-12-01T14:30:00-03:00',
    fim: '2026-12-01T15:30:00-03:00',
    responsavel: 'prof.bruno',
  }), AGORA);
  // Então recebe 409
  assert.equal(r.status, 409);
});

test('CA-2: horário encostado NÃO é conflito', () => {
  // Dado uma reserva no lab-1 das 14h às 16h
  // Quando outra pessoa pede o lab-1 das 16h às 18h, e também das 12h às 14h
  const depois = criarReserva(existente(), pedido({
    inicio: '2026-12-01T16:00:00-03:00',
    fim: '2026-12-01T18:00:00-03:00',
    responsavel: 'prof.bruno',
  }), AGORA);
  const antes = criarReserva(existente(), pedido({
    inicio: '2026-12-01T12:00:00-03:00',
    fim: '2026-12-01T14:00:00-03:00',
    responsavel: 'prof.bruno',
  }), AGORA);
  // Então as duas reservas são criadas
  assert.equal(depois.status, 201);
  assert.equal(antes.status, 201);
});

test('CA-2: outra sala no mesmo horário NÃO é conflito', () => {
  // Dado uma reserva no lab-1 das 14h às 16h
  // Quando outra pessoa pede o lab-2 das 14h às 16h
  const r = criarReserva(existente(), pedido({ sala: 'lab-2', responsavel: 'prof.bruno' }), AGORA);
  // Então a reserva é criada
  assert.equal(r.status, 201);
});

// SPEC-002: a reserva 1 é do lab-1, de prof.ana, das 14h às 16h do dia 02/12, criada pela própria regra.
const reserva1 = () => criarReserva([], {
  sala: 'lab-1',
  inicio: '2026-12-02T14:00:00-03:00',
  fim: '2026-12-02T16:00:00-03:00',
  responsavel: 'prof.ana',
}, AGORA).reserva;

test('SPEC-002 CA-1: o responsável cancela a reserva e ela sai da lista', () => {
  // Dado a reserva 1 e uma reserva 2, em outra sala
  const lista = [reserva1(), gravada(2, 'lab-2', '2026-12-02T14:00:00-03:00')];
  // Quando prof.ana cancela a reserva 1
  const r = cancelarReserva(lista, '1', { responsavel: 'prof.ana' }, AGORA);
  // Então recebe 204, e a lista nova não tem mais a reserva 1
  assert.equal(r.status, 204);
  assert.equal(r.erro, undefined);
  assert.deepEqual(ids(r), [2]);
  // A lista recebida não muda: quem guarda as reservas troca pela lista nova
  assert.equal(lista.length, 2);
});

test('SPEC-002 CA-3: id inexistente, inválido ou já cancelado devolve 404', () => {
  // Dado só a reserva 1
  const lista = [reserva1()];
  // Quando alguém pede para cancelar a reserva 99, que não existe
  const r = cancelarReserva(lista, '99', { responsavel: 'prof.ana' }, AGORA);
  // Então recebe 404, e a mensagem cita o id e aponta GET /reservas (skill mensagem-de-erro)
  assert.equal(r.status, 404);
  assert.match(r.erro, /99/);
  assert.match(r.erro, /GET \/reservas/);

  // Id que não é inteiro positivo também não existe
  for (const id of ['abc', '0', '-1', '1.5']) {
    assert.equal(cancelarReserva(lista, id, { responsavel: 'prof.ana' }, AGORA).status, 404, id);
  }

  // Cancelar duas vezes a mesma reserva: o segundo pedido recebe 404
  const primeiro = cancelarReserva(lista, '1', { responsavel: 'prof.ana' }, AGORA);
  assert.equal(primeiro.status, 204);
  const segundo = cancelarReserva(primeiro.reservas, '1', { responsavel: 'prof.ana' }, AGORA);
  assert.equal(segundo.status, 404);
});

test('SPEC-002 CA-4: sem responsavel devolve 400 com exemplo do corpo', () => {
  // Dado a reserva 1
  const lista = [reserva1()];
  // Quando o pedido vem sem responsavel, com responsavel vazio ou sem corpo
  for (const corpo of [{}, { responsavel: '' }, undefined, null]) {
    const r = cancelarReserva(lista, '1', corpo, AGORA);
    // Então recebe 400, e a mensagem cita o campo e mostra um exemplo do corpo
    assert.equal(r.status, 400, `corpo ${JSON.stringify(corpo)}`);
    assert.match(r.erro, /responsavel/);
    assert.match(r.erro, /\{ "responsavel": "/);
    assert.equal(r.reservas, undefined);
  }

  // Ordem dos erros (SPEC-002): id que não existe, mesmo sem responsavel, é 404
  assert.equal(cancelarReserva(lista, '99', {}, AGORA).status, 404);
});

test('SPEC-002 CA-2: quem não é o responsável recebe 403 sem ver o nome do dono', () => {
  // Dado a reserva 1, de prof.ana
  const lista = [reserva1()];
  // Quando prof.bruno pede o cancelamento
  const r = cancelarReserva(lista, '1', { responsavel: 'prof.bruno' }, AGORA);
  // Então recebe 403, e a mensagem diz que só o responsável cancela, sem citar quem reservou
  assert.equal(r.status, 403);
  assert.match(r.erro, /só o responsável/i);
  assert.doesNotMatch(r.erro, /prof\.ana/i);
  assert.equal(r.reservas, undefined);

  // A comparação não diferencia maiúsculas (como no CA-6 da SPEC-001)
  assert.equal(cancelarReserva(lista, '1', { responsavel: 'Prof.Ana' }, AGORA).status, 204);

  // Responsável que não é texto (o POST aceita) não derruba a comparação
  const comNumero = [{ ...reserva1(), responsavel: 123 }];
  assert.equal(cancelarReserva(comNumero, '1', { responsavel: 'prof.ana' }, AGORA).status, 403);
  assert.equal(cancelarReserva(comNumero, '1', { responsavel: 123 }, AGORA).status, 204);
});

test('SPEC-002 CA-2: a dica do 403 leva o responsável enviado codificado para URL', () => {
  // Dado a reserva 1, de prof.ana
  // Quando alguém pede o cancelamento com um responsável que tem espaço e &
  const r = cancelarReserva([reserva1()], '1', { responsavel: 'prof bruno&x' }, AGORA);
  // Então o link da dica sai codificado e não quebra a URL
  assert.equal(r.status, 403);
  assert.match(r.erro, /GET \/reservas\?responsavel=prof%20bruno%26x/);
});

test('SPEC-002 CA-5: reserva que já começou devolve 409; no minuto do início ainda cancela', () => {
  // Dado a reserva 1 (14h às 16h do dia 02/12) e agora = 02/12 às 14:30
  const lista = [reserva1()];
  const depoisDoInicio = new Date('2026-12-02T14:30:00-03:00');
  // Quando prof.ana pede o cancelamento
  const r = cancelarReserva(lista, '1', { responsavel: 'prof.ana' }, depoisDoInicio);
  // Então recebe 409, e a mensagem diz que a reserva já começou e não pode mais ser cancelada
  assert.equal(r.status, 409);
  assert.match(r.erro, /já começou/);
  assert.match(r.erro, /cancelad/);
  assert.equal(r.reservas, undefined);

  // Borda: exatamente no início ainda não começou (só começou se inicio < agora)
  const noInicio = new Date('2026-12-02T14:00:00-03:00');
  assert.equal(cancelarReserva(lista, '1', { responsavel: 'prof.ana' }, noInicio).status, 204);

  // Ordem dos erros (SPEC-002): 403 e 400 vêm antes do 409
  assert.equal(cancelarReserva(lista, '1', { responsavel: 'prof.bruno' }, depoisDoInicio).status, 403);
  assert.equal(cancelarReserva(lista, '1', {}, depoisDoInicio).status, 400);
});

test('SPEC-002 CA-6: o id novo nunca repete um id já usado, nem o da reserva cancelada', () => {
  // Dado as reservas 1 (lab-1, 14h às 16h do dia 02/12) e 2 (lab-2), e a reserva 1 cancelada
  const r2 = gravada(2, 'lab-2', '2026-12-02T14:00:00-03:00');
  const semA1 = cancelarReserva([reserva1(), r2], '1', { responsavel: 'prof.ana' }, AGORA);
  assert.deepEqual(ids(semA1), [2]);
  // Quando prof.bruno pede o lab-1 no mesmo horário da reserva cancelada
  const nova = criarReserva(semA1.reservas, {
    sala: 'lab-1',
    inicio: '2026-12-02T14:00:00-03:00',
    fim: '2026-12-02T16:00:00-03:00',
    responsavel: 'prof.bruno',
  }, AGORA);
  // Então a reserva é criada, sem o 409 de conflito, com um id que nunca foi usado
  assert.equal(nova.status, 201);
  assert.ok(![1, 2].includes(nova.reserva.id), `id ${nova.reserva.id} já foi usado`);

  // Vale também quando a cancelada era a última criada: quem guarda a lista informa o último id emitido
  const semA2 = cancelarReserva([reserva1(), r2], '2', { responsavel: 'prof.ana' }, AGORA);
  assert.deepEqual(ids(semA2), [1]);
  const outra = criarReserva(semA2.reservas, {
    sala: 'lab-2',
    inicio: '2026-12-02T14:00:00-03:00',
    fim: '2026-12-02T15:00:00-03:00',
    responsavel: 'prof.bruno',
  }, AGORA, 2);
  assert.equal(outra.status, 201);
  assert.ok(![1, 2].includes(outra.reserva.id), `id ${outra.reserva.id} já foi usado`);
});

// SPEC-002 CA-7: a secretaria cancela com o token. O token chega por parâmetro; nenhum teste lê process.env.
const TOKEN_TESTE = 'token-de-teste-secretaria'; // valor de teste, não é o token real
const comoSecretaria = { tokenEnviado: TOKEN_TESTE, tokenSecretaria: TOKEN_TESTE };

test('SPEC-002 CA-7: a secretaria com token válido cancela sem responsavel; 404 e 409 valem para ela', () => {
  // Dado a reserva 1, de prof.ana
  const lista = [reserva1()];
  // Quando a secretaria pede o cancelamento sem corpo, sem responsavel ou com outro nome
  for (const corpo of [undefined, null, {}, { responsavel: '' }, { responsavel: 'prof.bruno' }]) {
    const r = cancelarReserva(lista, '1', corpo, AGORA, comoSecretaria);
    // Então recebe 204, e a lista nova não tem mais a reserva 1
    assert.equal(r.status, 204, `corpo ${JSON.stringify(corpo)}`);
    assert.deepEqual(ids(r), [], `corpo ${JSON.stringify(corpo)}`);
  }
  assert.equal(lista.length, 1);

  // Reserva que já começou: o 409 vale também para a secretaria
  const depoisDoInicio = new Date('2026-12-02T14:30:00-03:00');
  const comecou = cancelarReserva(lista, '1', {}, depoisDoInicio, comoSecretaria);
  assert.equal(comecou.status, 409);
  assert.match(comecou.erro, /já começou/);
  assert.equal(comecou.reservas, undefined);
  assert.ok(!comecou.erro.includes(TOKEN_TESTE));
  assert.equal(cancelarReserva(lista, '1', { responsavel: 'prof.bruno' }, depoisDoInicio, comoSecretaria).status, 409);

  // Borda: exatamente no início ainda cancela
  assert.equal(cancelarReserva(lista, '1', {}, new Date('2026-12-02T14:00:00-03:00'), comoSecretaria).status, 204);

  // Id que não existe: 404, sem repetir o token
  const naoExiste = cancelarReserva(lista, '99', {}, AGORA, comoSecretaria);
  assert.equal(naoExiste.status, 404);
  assert.match(naoExiste.erro, /99/);
  assert.ok(!naoExiste.erro.includes(TOKEN_TESTE));
  assert.equal(cancelarReserva(lista, 'abc', {}, AGORA, comoSecretaria).status, 404);
});

test('SPEC-002 CA-7: token errado, ausente ou vazio segue as regras do CA-2 e do CA-4', () => {
  // Dado a reserva 1, de prof.ana
  const lista = [reserva1()];
  const casos = [
    ['token errado', { tokenEnviado: 'token-errado', tokenSecretaria: TOKEN_TESTE }],
    ['token com outra caixa', { tokenEnviado: TOKEN_TESTE.toUpperCase(), tokenSecretaria: TOKEN_TESTE }],
    ['sem cabeçalho', { tokenEnviado: undefined, tokenSecretaria: TOKEN_TESTE }],
    ['sem a variável', { tokenEnviado: TOKEN_TESTE, tokenSecretaria: undefined }],
    ['variável vazia e cabeçalho vazio', { tokenEnviado: '', tokenSecretaria: '' }],
    ['variável vazia e cabeçalho com valor', { tokenEnviado: TOKEN_TESTE, tokenSecretaria: '' }],
    ['sem acesso', undefined],
  ];
  for (const [nome, acesso] of casos) {
    // Quando prof.bruno pede: 403 (CA-2), sem repetir o token
    const outro = cancelarReserva(lista, '1', { responsavel: 'prof.bruno' }, AGORA, acesso);
    assert.equal(outro.status, 403, nome);
    assert.equal(outro.reservas, undefined, nome);
    assert.ok(!outro.erro.includes(TOKEN_TESTE), nome);
    // Quando vem sem responsavel: 400 (CA-4)
    const semResponsavel = cancelarReserva(lista, '1', {}, AGORA, acesso);
    assert.equal(semResponsavel.status, 400, nome);
    assert.match(semResponsavel.erro, /responsavel/, nome);
    // Quando prof.ana pede: 204 (CA-1)
    assert.equal(cancelarReserva(lista, '1', { responsavel: 'prof.ana' }, AGORA, acesso).status, 204, nome);
  }
});

test('CA-3: a mensagem do passado diz a hora atual em Brasília e o que fazer', () => {
  // Dado o horário atual (AGORA = 2026-12-01 08:00)
  // Quando peço uma reserva que começou às 07:00
  const r = criarReserva([], pedido({
    inicio: '2026-12-01T07:00:00-03:00',
    fim: '2026-12-01T09:00:00-03:00',
  }), AGORA);
  // Então a mensagem diz a hora atual e pede um início a partir dela (skill mensagem-de-erro)
  assert.equal(r.status, 400);
  assert.match(r.erro, /01\/12\/2026 08:00/);
  assert.match(r.erro, /horário de Brasília/);
  assert.match(r.erro, /início a partir/);
});

test('CA-9: reserva com mais de 4 horas devolve 400; exatamente 4 horas é aceita', () => {
  // Dado o lab-1 livre e AGORA = 2026-12-01 08:00
  // Quando peço o lab-1 das 14:00 às 18:01 (4h01)
  const longa = criarReserva([], pedido({ fim: '2026-12-01T18:01:00-03:00' }), AGORA);
  // Então recebo 400, e a mensagem diz o máximo e a duração pedida
  assert.equal(longa.status, 400);
  assert.equal(longa.reserva, undefined);
  assert.match(longa.erro, /4 horas/);
  assert.match(longa.erro, /4h01/);

  // Borda: das 14:00 às 18:00 (exatamente 4h) a reserva é criada
  assert.equal(criarReserva([], pedido({ fim: '2026-12-01T18:00:00-03:00' }), AGORA).status, 201);

  // Ordem: a duração vem antes do passado (CA-3) e do conflito (CA-2)
  const longaNoPassado = criarReserva([], pedido({
    inicio: '2026-12-01T02:00:00-03:00',
    fim: '2026-12-01T07:00:00-03:00',
  }), AGORA);
  assert.equal(longaNoPassado.status, 400);
  assert.match(longaNoPassado.erro, /4 horas/);

  // Segundos contam: 14:00:00 às 18:00:20 já passa de 4 horas
  assert.equal(criarReserva([], pedido({ fim: '2026-12-01T18:00:20-03:00' }), AGORA).status, 400);

  // Com uma reserva no lab-1 das 14h às 16h, um pedido longo e conflitante (15:00 às 19:01) recebe 400, não 409
  const longaEmConflito = criarReserva(existente(), pedido({
    inicio: '2026-12-01T15:00:00-03:00',
    fim: '2026-12-01T19:01:00-03:00',
    responsavel: 'prof.bruno',
  }), AGORA);
  assert.equal(longaEmConflito.status, 400);
  assert.match(longaEmConflito.erro, /4 horas/);
});

// CA-10 (SPEC-001): teste proposto no desafio médio do Lab 3 ("proponha o critério e o teste, não implemente").
// Fica como todo: o node:test mostra o resultado, mas não quebra a suíte. Quem implementar tira o { todo }.
test('CA-10: mais pessoas que a capacidade da sala devolve 400; exatamente a capacidade é aceita', {
  todo: 'aguarda implementação (SPEC-001 CA-10)',
}, () => {
  // Dado o lab-1 (capacidade 30) livre e AGORA = 2026-12-01 08:00
  // Quando peço o lab-1 das 14:00 às 16:00 para 31 pessoas
  const cheia = criarReserva([], pedido({ pessoas: 31 }), AGORA);
  // Então recebo 400, e a mensagem cita a capacidade, as pessoas pedidas e uma sala que caiba
  assert.equal(cheia.status, 400);
  assert.equal(cheia.reserva, undefined);
  assert.match(cheia.erro, /30/);
  assert.match(cheia.erro, /31/);
  assert.match(cheia.erro, /auditorio/);

  // Borda: exatamente a capacidade é aceita e fica guardada na reserva
  const exata = criarReserva([], pedido({ pessoas: 30 }), AGORA);
  assert.equal(exata.status, 201);
  assert.equal(exata.reserva.pessoas, 30);

  // Sem o campo, a reserva segue como hoje
  assert.equal(criarReserva([], pedido(), AGORA).status, 201);

  // Valor que não é inteiro a partir de 1 recebe 400 citando o campo
  for (const pessoas of [0, -1, 2.5, 'trinta']) {
    const r = criarReserva([], pedido({ pessoas }), AGORA);
    assert.equal(r.status, 400, `pessoas: ${JSON.stringify(pessoas)}`);
    assert.match(r.erro, /pessoas/);
  }
});
