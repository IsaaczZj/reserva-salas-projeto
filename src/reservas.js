// Regras de reserva de salas (SPEC-001 e SPEC-002).
// Funções puras: recebem os dados e devolvem um resultado { status, reserva | erro }.
// Não leem relógio nem banco por conta própria, por isso são fáceis de testar.
import { salaExiste } from './salas.js';

const CAMPOS_OBRIGATORIOS = ['sala', 'inicio', 'fim', 'responsavel'];
const DURACAO_MAXIMA_MIN = 4 * 60;

/**
 * Tenta criar uma reserva.
 * @param {Array} reservas  reservas que já existem
 * @param {object} pedido   { sala, inicio, fim, responsavel } com datas em ISO 8601
 * @param {Date} agora      momento atual (injetado para o teste controlar o tempo)
 * @param {number} ultimoId maior id já emitido, mesmo de reserva cancelada (quem guarda a lista informa)
 */
export function criarReserva(reservas, pedido, agora = new Date(), ultimoId = 0) {
  const faltando = CAMPOS_OBRIGATORIOS.filter((campo) => !pedido?.[campo]);
  if (faltando.length) return { status: 400, erro: `Campos obrigatórios: ${faltando.join(', ')}` };

  if (!salaExiste(pedido.sala)) return { status: 404, erro: `Sala não encontrada: ${pedido.sala}` };

  const inicio = new Date(pedido.inicio);
  const fim = new Date(pedido.fim);
  if (Number.isNaN(inicio.getTime()) || Number.isNaN(fim.getTime())) {
    return { status: 400, erro: 'Datas inválidas: use ISO 8601, ex.: 2026-12-01T14:00:00-03:00' };
  }
  if (fim <= inicio) return { status: 400, erro: 'O fim precisa ser depois do início' };
  // CA-9 (SPEC-001): mais de 4 horas é recusado; exatamente 4 horas é aceito.
  if (fim - inicio > DURACAO_MAXIMA_MIN * 60_000) {
    const minutos = Math.ceil((fim - inicio) / 60_000); // só para o texto: 4h00min20s aparece como 4h01
    const duracao = `${Math.floor(minutos / 60)}h${String(minutos % 60).padStart(2, '0')}`;
    return {
      status: 400,
      erro: `A reserva pode durar no máximo 4 horas, e a pedida dura ${duracao}. ` +
        'Divida em reservas menores ou encurte o horário.',
    };
  }

  // CA-3 (SPEC-001): só é passado se inicio < agora; começar exatamente agora é permitido.
  if (inicio < agora) {
    return {
      status: 400,
      erro: `A reserva não pode começar no passado: agora são ${dataHoraEmBrasilia(agora)} (horário de Brasília). ` +
        'Escolha um início a partir desse horário.',
    };
  }
  // CA-2 (SPEC-001): na mesma sala, intervalos que se cruzam conflitam; encostar (fim == início) não conflita.
  const conflito = reservas.find((r) =>
    r.sala === pedido.sala && inicio < new Date(r.fim) && new Date(r.inicio) < fim);
  if (conflito) {
    return {
      status: 409,
      erro: `Conflito de horário: o ${pedido.sala} já está reservado ${horarioEmBrasilia(conflito)} (horário de Brasília). ` +
        `Escolha outro horário ou outra sala; veja a agenda em GET /reservas?sala=${pedido.sala}.`,
    };
  }

  // CA-6 (SPEC-002): o id nunca se repete, nem o de uma reserva cancelada.
  const reserva = {
    id: reservas.reduce((maior, r) => Math.max(maior, r.id), ultimoId) + 1,
    sala: pedido.sala,
    inicio: inicio.toISOString(),
    fim: fim.toISOString(),
    responsavel: pedido.responsavel,
  };
  return { status: 201, reserva };
}

// Consulta de reservas (SPEC-001, CA-4 a CA-8).
const FUSO_BRASILIA_MS = -3 * 3600_000;
const LIMITE_PADRAO = 10;
const LIMITE_MAXIMO = 100;

/**
 * Filtra e pagina reservas.
 * @param {Array} reservas  reservas que já existem, em ordem de criação
 * @param {object} filtros  { sala, data, responsavel, pagina, limite } como texto da URL; vazio é ignorado
 * @returns {{ status: 200, reservas: Array, total: number } | { status: number, erro: string }}
 */
export function listarReservas(reservas, filtros = {}) {
  const { sala, data, responsavel, pagina, limite } = filtros;

  if (sala && !salaExiste(sala)) return { status: 404, erro: `Sala não encontrada: ${sala}` };
  if (data && !dataValida(data)) return { status: 400, erro: 'Data inválida: use AAAA-MM-DD, ex.: 2026-12-01' };

  const paginar = Boolean(pagina || limite);
  const numPagina = pagina ? inteiroPositivo(pagina) : 1;
  const numLimite = limite ? inteiroPositivo(limite) : LIMITE_PADRAO;
  if (!numPagina || !numLimite || numLimite > LIMITE_MAXIMO) {
    return { status: 400, erro: `Paginação inválida: pagina e limite são inteiros a partir de 1; limite máximo ${LIMITE_MAXIMO}` };
  }

  const filtradas = reservas.filter((r) =>
    (!sala || r.sala === sala) &&
    (!data || diaEmBrasilia(r.inicio) === data) &&
    (!responsavel || String(r.responsavel).toLowerCase() === responsavel.toLowerCase()));

  const desde = (numPagina - 1) * numLimite;
  const fatia = paginar ? filtradas.slice(desde, desde + numLimite) : filtradas;
  return { status: 200, reservas: fatia, total: filtradas.length };
}

// Cancelamento de reserva (SPEC-002).
/**
 * Tenta cancelar uma reserva. Não muda a lista recebida: no sucesso, devolve a lista nova, sem a reserva.
 * @param {Array} reservas   reservas que já existem, em ordem de criação
 * @param {string} idTexto   id como veio na URL (ex.: '1')
 * @param {object} pedido    { responsavel }
 * @param {Date} agora       momento atual (injetado para o teste controlar o tempo)
 * @param {object} acesso    { tokenEnviado, tokenSecretaria }: o token do cabeçalho e o do servidor (SPEC-002 CA-7)
 * @returns {{ status: 204, reservas: Array } | { status: number, erro: string }}
 */
export function cancelarReserva(reservas, idTexto, pedido, agora = new Date(), acesso = {}) {
  const id = inteiroPositivo(idTexto);
  const reserva = id && reservas.find((r) => r.id === id);
  if (!reserva) {
    return { status: 404, erro: `Reserva não encontrada: ${idTexto}. Veja as reservas existentes em GET /reservas.` };
  }
  // Ordem dos erros (SPEC-002): 404 → 400 → 403 → 409. A secretaria com token válido pula o 400 e o 403 (CA-7).
  const secretaria = ehSecretaria(acesso);
  if (!secretaria && !pedido?.responsavel) {
    return { status: 400, erro: 'Falta o campo responsavel: informe no corpo quem fez a reserva, ex.: { "responsavel": "prof.ana" }' };
  }
  // CA-2 (SPEC-002): sem diferenciar maiúsculas, como no filtro por responsável. A mensagem cita só quem pediu, nunca o dono.
  if (!secretaria && String(reserva.responsavel).toLowerCase() !== String(pedido.responsavel).toLowerCase()) {
    return {
      status: 403,
      erro: `Só o responsável pela reserva ${reserva.id} pode cancelá-la, e ela não está no nome de ${pedido.responsavel}. ` +
        `Confira o responsavel enviado ou veja as suas reservas em GET /reservas?responsavel=${encodeURIComponent(String(pedido.responsavel))}.`,
    };
  }
  // CA-5 (SPEC-002): como no CA-3 da SPEC-001, só começou se inicio < agora; no minuto do início ainda cancela.
  if (new Date(reserva.inicio) < agora) {
    return {
      status: 409,
      erro: `A reserva ${reserva.id} já começou (${horarioEmBrasilia(reserva)}, horário de Brasília) e não pode mais ser cancelada: ` +
        'o cancelamento só vale até o horário de início.',
    };
  }

  return { status: 204, reservas: reservas.filter((r) => r !== reserva) };
}

// CA-7 (SPEC-002): só é secretaria se o servidor tem um token não vazio e o cabeçalho é idêntico a ele
// (diferencia maiúsculas, sem trim). Sem a variável, ou com ela vazia, ninguém é secretaria.
function ehSecretaria({ tokenEnviado, tokenSecretaria } = {}) {
  return typeof tokenSecretaria === 'string' && tokenSecretaria !== '' && tokenEnviado === tokenSecretaria;
}

function inteiroPositivo(texto) {
  return /^\d+$/.test(texto) && Number(texto) >= 1 ? Number(texto) : null;
}

// AAAA-MM-DD de um dia que existe no calendário (2026-02-30 não passa).
function dataValida(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const dia = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(dia.getTime()) && dia.toISOString().slice(0, 10) === texto;
}

function diaEmBrasilia(isoUtc) {
  return new Date(new Date(isoUtc).getTime() + FUSO_BRASILIA_MS).toISOString().slice(0, 10);
}

// "em 01/12/2026 das 14:00 às 16:00", no horário de Brasília. Não mostra quem reservou.
function horarioEmBrasilia({ inicio, fim }) {
  const local = (iso) => new Date(new Date(iso).getTime() + FUSO_BRASILIA_MS).toISOString();
  const [dia, horaInicio] = [local(inicio).slice(0, 10), local(inicio).slice(11, 16)];
  const [ano, mes, d] = dia.split('-');
  return `em ${d}/${mes}/${ano} das ${horaInicio} às ${local(fim).slice(11, 16)}`;
}

// "01/12/2026 08:00", no horário de Brasília (CA-3 da SPEC-001).
function dataHoraEmBrasilia(data) {
  const local = new Date(new Date(data).getTime() + FUSO_BRASILIA_MS).toISOString();
  const [ano, mes, dia] = local.slice(0, 10).split('-');
  return `${dia}/${mes}/${ano} ${local.slice(11, 16)}`;
}
