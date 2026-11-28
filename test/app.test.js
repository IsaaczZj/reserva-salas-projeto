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
