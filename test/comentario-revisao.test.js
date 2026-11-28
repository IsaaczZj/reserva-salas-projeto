// Testes do comentário da revisão por IA no PR (desafio "Custo da revisão", critérios CC-n no diário).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { montarComentario } from '../scripts/comentario-revisao.js';

const saida = (extra = {}) => JSON.stringify({ type: 'result', is_error: false, result: '**APROVADO**\n\nNenhum achado.', ...extra });

test('CC-1: o comentário traz a revisão e o custo em dólar', () => {
  // Dado o JSON do claude -p com result e total_cost_usd
  // Quando monto o comentário
  const c = montarComentario(saida({ total_cost_usd: 0.0123 }));
  // Então vem o texto da revisão e o rodapé com o custo
  assert.match(c, /\*\*APROVADO\*\*/);
  assert.match(c, /US\$ 0\.0123/);
});

test('CC-2: o custo aparece com 4 casas decimais', () => {
  assert.match(montarComentario(saida({ total_cost_usd: 0.123456 })), /US\$ 0\.1235/);
  assert.match(montarComentario(saida({ total_cost_usd: 0 })), /US\$ 0\.0000/);
});

test('CC-3: sem total_cost_usd, o comentário diz que o custo não foi informado', () => {
  const c = montarComentario(saida());
  assert.match(c, /\*\*APROVADO\*\*/);
  assert.match(c, /custo não informado/);
  assert.doesNotMatch(c, /undefined|NaN/);
});

test('CC-4: erro da IA ou JSON inválido vira aviso, sem o texto cru do erro', () => {
  const comErro = montarComentario(saida({ is_error: true, result: 'stack trace interno', total_cost_usd: 0.01 }));
  assert.match(comErro, /revisão por IA falhou/);
  assert.match(comErro, /log do job/);
  assert.doesNotMatch(comErro, /stack trace interno/);

  for (const texto of ['{isso não é json', 'null', '[1]', '']) {
    const c = montarComentario(texto);
    assert.match(c, /revisão por IA falhou/, `entrada: ${texto}`);
    assert.match(c, /log do job/, `entrada: ${texto}`);
  }
});
