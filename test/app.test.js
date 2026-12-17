// Teste de ponta a ponta da API: sobe o servidor numa porta livre e faz requisições de verdade.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { criarApp } from '../src/app.js';

let servidor;
let base;

before(async () => {
  servidor = createServer(criarApp({ agora: () => new Date('2026-12-01T08:00:00-03:00') }));
  await new Promise((ok) => servidor.listen(0, ok));
  base = `http://localhost:${servidor.address().port}`;
});

after(() => servidor.close());

test('GET /salas lista as salas', async () => {
  const resp = await fetch(`${base}/salas`);
  assert.equal(resp.status, 200);
  const salas = await resp.json();
  assert.ok(salas.length >= 1);
});

test('POST /reservas cria e GET /reservas mostra a reserva', async () => {
  const criar = await fetch(`${base}/reservas`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sala: 'auditorio', inicio: '2026-12-02T09:00:00-03:00', fim: '2026-12-02T11:00:00-03:00', responsavel: 'prof.bruno' }),
  });
  assert.equal(criar.status, 201);
  const lista = await (await fetch(`${base}/reservas`)).json();
  assert.ok(lista.some((r) => r.responsavel === 'prof.bruno'));
});

test('JSON inválido devolve 400', async () => {
  const resp = await fetch(`${base}/reservas`, { method: 'POST', body: '{isso não é json' });
  assert.equal(resp.status, 400);
});

async function reservar(sala, inicio, responsavel) {
  const fim = new Date(new Date(inicio).getTime() + 3600_000).toISOString();
  const resp = await fetch(`${base}/reservas`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sala, inicio, fim, responsavel }),
  });
  assert.equal(resp.status, 201);
}

test('CA-4 a CA-7: GET /reservas repassa os filtros da URL', async () => {
  await reservar('lab-1', '2026-12-03T09:00:00-03:00', 'prof.carla');
  await reservar('lab-2', '2026-12-03T09:00:00-03:00', 'prof.carla');
  await reservar('lab-1', '2026-12-04T09:00:00-03:00', 'prof.davi');

  const resp = await fetch(`${base}/reservas?sala=lab-1&data=2026-12-03&responsavel=Prof.Carla`);
  assert.equal(resp.status, 200);
  const lista = await resp.json();
  assert.equal(lista.length, 1);
  assert.equal(lista[0].sala, 'lab-1');
  assert.equal(lista[0].responsavel, 'prof.carla');

  assert.equal((await fetch(`${base}/reservas?sala=xyz`)).status, 404);
  assert.equal((await fetch(`${base}/reservas?data=amanha`)).status, 400);
});

test('CA-8: GET /reservas pagina e devolve X-Total-Count', async () => {
  const total = (await (await fetch(`${base}/reservas`)).json()).length;

  const resp = await fetch(`${base}/reservas?pagina=1&limite=2`);
  assert.equal(resp.status, 200);
  assert.equal((await resp.json()).length, 2);
  assert.equal(resp.headers.get('x-total-count'), String(total));

  assert.equal((await fetch(`${base}/reservas?limite=101`)).status, 400);
});

// SPEC-002: cada teste sobe o seu próprio servidor, com a lista vazia e um relógio que o teste pode trocar.
// Quem chama fecha o servidor com t.after(fechar). `tokenSecretaria` é o token do servidor (SPEC-002 CA-7).
async function servidorNovo({ tokenSecretaria } = {}) {
  const relogio = { agora: new Date('2026-12-01T08:00:00-03:00') };
  const servidor = createServer(criarApp({ agora: () => relogio.agora, tokenSecretaria }));
  await new Promise((ok) => servidor.listen(0, ok));
  return {
    base: `http://localhost:${servidor.address().port}`,
    relogio,
    fechar: () => new Promise((ok) => servidor.close(ok)),
  };
}

// Cria uma reserva (por padrão, a reserva 1 da SPEC-002) e devolve o JSON dela.
async function criarReservaEm(base, extra = {}) {
  const resp = await fetch(`${base}/reservas`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      sala: 'lab-1',
      inicio: '2026-12-02T14:00:00-03:00',
      fim: '2026-12-02T16:00:00-03:00',
      responsavel: 'prof.ana',
      ...extra,
    }),
  });
  assert.equal(resp.status, 201);
  return resp.json();
}

// DELETE /reservas/{id}; sem `corpo`, o pedido vai sem corpo nenhum.
function cancelar(base, id, corpo) {
  const comCorpo = corpo === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) };
  return fetch(`${base}/reservas/${id}`, { method: 'DELETE', ...comCorpo });
}

async function idsEm(base) {
  const resp = await fetch(`${base}/reservas`);
  assert.equal(resp.status, 200);
  return (await resp.json()).map((r) => r.id);
}

// SPEC-002 CA-7: o token chega ao servidor por parâmetro; nenhum teste lê process.env.
const TOKEN_TESTE = 'token-de-teste-secretaria'; // valor de teste, não é o token real

// DELETE /reservas/{id} sempre com o cabeçalho X-Token-Secretaria; sem `corpo`, o pedido vai sem corpo nenhum.
function cancelarComToken(base, id, token, corpo) {
  const headers = { 'x-token-secretaria': token };
  if (corpo === undefined) return fetch(`${base}/reservas/${id}`, { method: 'DELETE', headers });
  return fetch(`${base}/reservas/${id}`, {
    method: 'DELETE',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
  });
}

// Lê o corpo e confere que nem ele nem os cabeçalhos da resposta repetem o token.
async function textoSemToken(resp) {
  const texto = await resp.text();
  assert.ok(!texto.includes(TOKEN_TESTE), 'o corpo repete o token');
  for (const valor of resp.headers.values()) assert.ok(!valor.includes(TOKEN_TESTE), 'um cabeçalho repete o token');
  return texto;
}

test('SPEC-002 CA-1: DELETE /reservas/1 devolve 204 sem corpo e GET /reservas não traz o id 1', async (t) => {
  const { base, fechar } = await servidorNovo();
  t.after(fechar);
  // Dado a reserva 1
  const { id } = await criarReservaEm(base);
  assert.equal(id, 1);
  // Quando prof.ana pede DELETE /reservas/1
  const resp = await cancelar(base, 1, { responsavel: 'prof.ana' });
  // Então recebe 204 sem corpo, e GET /reservas não traz mais a reserva 1
  assert.equal(resp.status, 204);
  assert.equal(await resp.text(), '');
  assert.equal(resp.headers.get('content-type'), null);
  assert.ok(!(await idsEm(base)).includes(1));
});

test('SPEC-002 CA-2: DELETE de quem não é o responsável devolve 403 e a reserva continua', async (t) => {
  const { base, fechar } = await servidorNovo();
  t.after(fechar);
  // Dado a reserva 1, de prof.ana
  const { id } = await criarReservaEm(base);
  // Quando prof.bruno pede o cancelamento, então recebe 403 e a reserva continua
  assert.equal((await cancelar(base, id, { responsavel: 'prof.bruno' })).status, 403);
  assert.ok((await idsEm(base)).includes(id));
  // Quando Prof.Ana pede, então cancela (sem diferenciar maiúsculas)
  assert.equal((await cancelar(base, id, { responsavel: 'Prof.Ana' })).status, 204);
});

test('SPEC-002 CA-3: DELETE de id inexistente, inválido ou já cancelado devolve 404', async (t) => {
  const { base, fechar } = await servidorNovo();
  t.after(fechar);
  // Rota que não existe também devolve 404: por isso o teste confere a mensagem, não só o status
  const naoExiste = await cancelar(base, 99, { responsavel: 'prof.ana' });
  assert.equal(naoExiste.status, 404);
  const { erro } = await naoExiste.json();
  assert.match(erro, /99/);
  assert.match(erro, /GET \/reservas/);

  for (const id of ['abc', '0']) {
    const resp = await cancelar(base, id, { responsavel: 'prof.ana' });
    assert.equal(resp.status, 404, id);
    assert.match((await resp.json()).erro, /GET \/reservas/, id);
  }

  // Cancelar duas vezes: o segundo pedido recebe 404
  const reserva = await criarReservaEm(base);
  assert.equal((await cancelar(base, reserva.id, { responsavel: 'prof.ana' })).status, 204);
  const deNovo = await cancelar(base, reserva.id, { responsavel: 'prof.ana' });
  assert.equal(deNovo.status, 404);
  assert.match((await deNovo.json()).erro, /GET \/reservas/);
});

test('SPEC-002 CA-4: DELETE sem responsavel devolve 400 e a reserva continua', async (t) => {
  const { base, fechar } = await servidorNovo();
  t.after(fechar);
  // Dado a reserva 1
  const { id } = await criarReservaEm(base);
  // Quando o pedido vem sem corpo, sem responsavel ou com responsavel vazio
  for (const corpo of [undefined, {}, { responsavel: '' }]) {
    const resp = await cancelar(base, id, corpo);
    // Então recebe 400 que cita o campo (e não o 400 de JSON inválido)
    assert.equal(resp.status, 400, `corpo ${JSON.stringify(corpo)}`);
    assert.match((await resp.json()).erro, /responsavel/);
  }
  // E a reserva continua
  assert.ok((await idsEm(base)).includes(id));
});

test('SPEC-002 CA-5: DELETE de reserva que já começou devolve 409; no minuto do início devolve 204', async (t) => {
  const { base, relogio, fechar } = await servidorNovo();
  t.after(fechar);
  // Dado a reserva 1, criada em 01/12 às 08:00
  const { id } = await criarReservaEm(base);
  // Quando o relógio chega a 02/12 às 14:30 e prof.ana pede o cancelamento
  relogio.agora = new Date('2026-12-02T14:30:00-03:00');
  // Então recebe 409 e a reserva continua
  assert.equal((await cancelar(base, id, { responsavel: 'prof.ana' })).status, 409);
  assert.ok((await idsEm(base)).includes(id));
  // Borda: exatamente às 14:00, o início, ainda cancela
  relogio.agora = new Date('2026-12-02T14:00:00-03:00');
  assert.equal((await cancelar(base, id, { responsavel: 'prof.ana' })).status, 204);
});

test('SPEC-002 CA-6: POST /reservas depois de um DELETE nunca repete um id já usado', async (t) => {
  const { base, fechar } = await servidorNovo();
  t.after(fechar);
  // Dado a reserva 1 cancelada (era a última criada)
  const primeira = await criarReservaEm(base);
  assert.equal(primeira.id, 1);
  assert.equal((await cancelar(base, primeira.id, { responsavel: 'prof.ana' })).status, 204);
  // Quando prof.bruno pede o mesmo horário, então a reserva é criada (201) com um id nunca usado
  const doBruno = await criarReservaEm(base, { responsavel: 'prof.bruno' });
  assert.notEqual(doBruno.id, 1);

  // Cancelar uma reserva do meio também não faz o id repetir
  const a = await criarReservaEm(base, { sala: 'lab-2' });
  const b = await criarReservaEm(base, { sala: 'auditorio' });
  assert.equal((await cancelar(base, a.id, { responsavel: 'prof.ana' })).status, 204);
  const c = await criarReservaEm(base, { sala: 'lab-2' });
  assert.ok(![a.id, b.id].includes(c.id), `id ${c.id} já foi usado`);
  const lista = await idsEm(base);
  assert.equal(new Set(lista).size, lista.length, `ids repetidos em GET /reservas: ${lista}`);
});

test('SPEC-002 CA-7: DELETE com X-Token-Secretaria válido devolve 204 sem responsavel; reserva começada devolve 409', async (t) => {
  const { base, relogio, fechar } = await servidorNovo({ tokenSecretaria: TOKEN_TESTE });
  t.after(fechar);
  // Dado a reserva 1, de prof.ana, e outra no lab-2
  const a = await criarReservaEm(base);
  assert.equal(a.id, 1);
  const b = await criarReservaEm(base, { sala: 'lab-2' });

  // Quando a secretaria pede DELETE sem corpo, então recebe 204 sem corpo e a reserva sai
  const semCorpo = await cancelarComToken(base, a.id, TOKEN_TESTE);
  assert.equal(semCorpo.status, 204);
  assert.equal(await textoSemToken(semCorpo), '');
  assert.ok(!(await idsEm(base)).includes(a.id));

  // Quando o corpo traz outro nome, também cancela
  assert.equal((await cancelarComToken(base, b.id, TOKEN_TESTE, { responsavel: 'prof.bruno' })).status, 204);
  assert.ok(!(await idsEm(base)).includes(b.id));

  // Reserva que já começou: 409 também para a secretaria, e a reserva continua
  const c = await criarReservaEm(base, { sala: 'auditorio' });
  relogio.agora = new Date('2026-12-02T14:30:00-03:00');
  const comecou = await cancelarComToken(base, c.id, TOKEN_TESTE);
  assert.equal(comecou.status, 409);
  assert.match(JSON.parse(await textoSemToken(comecou)).erro, /já começou/);
  assert.ok((await idsEm(base)).includes(c.id));

  // Id que não existe: 404 com a mensagem da regra
  const naoExiste = await cancelarComToken(base, 99, TOKEN_TESTE);
  assert.equal(naoExiste.status, 404);
  assert.match(JSON.parse(await textoSemToken(naoExiste)).erro, /GET \/reservas/);
});

test('SPEC-002 CA-7: DELETE com token errado, sem a variável ou com ela vazia segue o CA-2 e o CA-4', async (t) => {
  const casos = [
    ['token errado', TOKEN_TESTE, 'token-errado'],
    ['sem a variável', undefined, TOKEN_TESTE],
    ['variável vazia e cabeçalho vazio', '', ''],
  ];
  for (const [nome, tokenSecretaria, cabecalho] of casos) {
    const { base, fechar } = await servidorNovo({ tokenSecretaria });
    t.after(fechar);
    // Dado a reserva 1, de prof.ana
    const { id } = await criarReservaEm(base);
    // Quando prof.bruno pede com esse cabeçalho: 403 (CA-2)
    const outro = await cancelarComToken(base, id, cabecalho, { responsavel: 'prof.bruno' });
    assert.equal(outro.status, 403, nome);
    await textoSemToken(outro);
    // Quando vem sem corpo: 400 que cita o campo (CA-4)
    const semCorpo = await cancelarComToken(base, id, cabecalho);
    assert.equal(semCorpo.status, 400, nome);
    assert.match(JSON.parse(await textoSemToken(semCorpo)).erro, /responsavel/, nome);
    // E a reserva continua
    assert.ok((await idsEm(base)).includes(id), nome);
  }

  // Servidor com token, pedido sem o cabeçalho: segue o CA-2
  const { base, fechar } = await servidorNovo({ tokenSecretaria: TOKEN_TESTE });
  t.after(fechar);
  const { id } = await criarReservaEm(base);
  assert.equal((await cancelar(base, id, { responsavel: 'prof.bruno' })).status, 403);
});

test('CA-2: POST /reservas com horário sobreposto devolve 409 de ponta a ponta', async (t) => {
  // Dado um servidor isolado com uma reserva no lab-1 das 14h às 16h do dia 02/12
  const { base, fechar } = await servidorNovo();
  t.after(fechar);
  await criarReservaEm(base);
  // Quando outra pessoa pede o lab-1 das 15h às 17h pela API
  const resp = await fetch(`${base}/reservas`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      sala: 'lab-1',
      inicio: '2026-12-02T15:00:00-03:00',
      fim: '2026-12-02T17:00:00-03:00',
      responsavel: 'prof.bruno',
    }),
  });
  // Então recebe 409 com a mensagem do conflito, e a agenda continua com uma reserva só
  assert.equal(resp.status, 409);
  assert.match((await resp.json()).erro, /Conflito de horário/);
  const lista = await (await fetch(`${base}/reservas`)).json();
  assert.equal(lista.length, 1);

  // Bordas pela API: horário encostado e outra sala são criados (201)
  await criarReservaEm(base, { inicio: '2026-12-02T16:00:00-03:00', fim: '2026-12-02T18:00:00-03:00', responsavel: 'prof.bruno' });
  await criarReservaEm(base, { sala: 'lab-2', responsavel: 'prof.bruno' });
});
