#!/usr/bin/env node
// Monta o comentário da revisão por IA no PR a partir da saída de `claude -p --output-format json`.
// Uso no workflow:  node scripts/comentario-revisao.js saida.json > revisao.md
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FALHOU =
  '**A revisão por IA falhou.** Veja o log do job "Revisão por IA" na aba Actions e rode o workflow de novo.';

/** @param {string} textoJson  conteúdo bruto do JSON do claude -p */
export function montarComentario(textoJson) {
  let saida;
  try {
    saida = JSON.parse(textoJson);
  } catch {
    return FALHOU + '\n';
  }
  if (!saida || typeof saida !== 'object' || saida.is_error || typeof saida.result !== 'string') return FALHOU + '\n';

  const custo = typeof saida.total_cost_usd === 'number'
    ? `US$ ${saida.total_cost_usd.toFixed(4)}`
    : 'custo não informado';
  return `${saida.result.trim()}\n\n---\n💰 Custo desta revisão por IA: ${custo} (\`total_cost_usd\`)\n`;
}

// Executado direto pela linha de comando: lê o arquivo e imprime o comentário.
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let texto = '';
  try { texto = readFileSync(process.argv[2], 'utf8'); } catch { /* arquivo ausente vira FALHOU */ }
  process.stdout.write(montarComentario(texto));
}
