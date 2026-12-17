// Camada HTTP: só traduz requisição em chamada de função e resultado em resposta.
// A regra de negócio mora em reservas.js.
import { SALAS } from './salas.js';
import { criarReserva, listarReservas, cancelarReserva } from './reservas.js';

export function criarApp({ agora = () => new Date(), tokenSecretaria } = {}) {
  let reservas = [];
  let ultimoId = 0; // maior id já emitido, mesmo que a reserva tenha sido cancelada (SPEC-002, CA-6)

  return async function tratar(req, res) {
    const url = new URL(req.url, 'http://localhost');
    try {
      if (req.method === 'GET' && url.pathname === '/salas') return responder(res, 200, SALAS);
      if (req.method === 'GET' && url.pathname === '/reservas') {
        const filtros = Object.fromEntries(['sala', 'data', 'responsavel', 'pagina', 'limite'].map((p) => [p, url.searchParams.get(p)]));
        const resultado = listarReservas(reservas, filtros);
        if (resultado.erro) return responder(res, resultado.status, { erro: resultado.erro });
        return responder(res, 200, resultado.reservas, { 'x-total-count': String(resultado.total) });
      }
      if (req.method === 'POST' && url.pathname === '/reservas') {
        const pedido = await lerJson(req);
        const resultado = criarReserva(reservas, pedido, agora(), ultimoId);
        if (resultado.reserva) {
          reservas.push(resultado.reserva);
          ultimoId = resultado.reserva.id;
        }
        return responder(res, resultado.status, resultado.reserva ?? { erro: resultado.erro });
      }
      const rotaReserva = url.pathname.match(/^\/reservas\/([^/]+)$/);
      if (req.method === 'DELETE' && rotaReserva) {
        const pedido = await lerJson(req);
        // SPEC-002 CA-7: o token do cabeçalho e o do servidor vão para a regra, que decide se é a secretaria.
        const resultado = cancelarReserva(reservas, rotaReserva[1], pedido, agora(), {
          tokenEnviado: req.headers['x-token-secretaria'],
          tokenSecretaria,
        });
        if (resultado.erro) return responder(res, resultado.status, { erro: resultado.erro });
        reservas = resultado.reservas;
        res.writeHead(204);
        return res.end();
      }
      return responder(res, 404, { erro: 'Rota não encontrada' });
    } catch (e) {
      return responder(res, 400, { erro: 'JSON inválido no corpo da requisição' });
    }
  };
}

function responder(res, status, corpo, cabecalhos = {}) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', ...cabecalhos });
  res.end(JSON.stringify(corpo));
}

async function lerJson(req) {
  let texto = '';
  for await (const parte of req) texto += parte;
  return texto ? JSON.parse(texto) : {};
}
