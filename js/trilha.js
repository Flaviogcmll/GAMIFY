// v10.5 (pedido do dono: "repense as mecânicas pra que seja uma TRAJETÓRIA: começa em MISSÕES, vai pra SOBREVIVÊNCIA e finaliza na AGENDA
// arrumando os prazos e o MEU DIA"). A TRILHA DO DIA: uma faixinha no topo das 3 abas (① anotar e dar prazo → ② hábitos e rituais →
// ③ prazos e MEU DIA) e, no fim de cada uma, o botão pra seguir. Cada passo fica ✓ quando você passa por ele no dia (só neste aparelho).
// No fim da AGENDA, "✓ DIA ORGANIZADO" fecha a trilha (conta em core.stats.trilha).
import * as A from './actions.js';
import { esc, today } from './util.js';
import { toast } from './ui.js';
import { sfx } from './audio.js';

export const PASSOS = [
  ['quests', '①', 'MISSÕES', 'anotar e dar prazo'],
  ['survival', '②', 'SOBREVIVÊNCIA', 'hábitos e rituais'],
  ['agenda', '③', 'AGENDA', 'prazos e MEU DIA'],
];
const KEY = 'gamify-ui:trilha';
const ler = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || 'null'); return v && v.d === today() ? v : { d: today(), ok: [], fim: false }; } catch { return { d: today(), ok: [], fim: false }; } };
const gravar = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* */ } };
/** passou pela aba hoje = aquele passo fica ✓ */
export function marcar(route) { const v = ler(); if (PASSOS.some((p) => p[0] === route) && !v.ok.includes(route)) { v.ok.push(route); gravar(v); } }

/** a faixinha do topo (só nas 3 abas da trilha) */
export function trilhaTopo(route) {
  if (!PASSOS.some((p) => p[0] === route)) return '';
  const v = ler();
  return `<nav class="trilha" aria-label="Trilha do dia">${PASSOS.map(([k, n, nome, sub]) => `<a href="#${k}" class="tr-p ${k === route ? 'cur' : ''} ${v.ok.includes(k) ? 'ok' : ''}" title="${esc(sub)}"><b>${v.ok.includes(k) && k !== route ? '✓' : n}</b><span>${nome}<small>${sub}</small></span></a>`).join('<i class="tr-seta">→</i>')}${v.fim ? '<span class="tr-fim">✓ dia organizado</span>' : ''}</nav>`;
}
/** o botão do fim da aba: segue pro próximo passo (ou fecha o dia na AGENDA) */
export function trilhaFim(route) {
  const i = PASSOS.findIndex((p) => p[0] === route);
  if (i < 0) return '';
  const nx = PASSOS[i + 1];
  return `<div class="trilha-fim">${nx ? `<a class="btn pri" href="#${nx[0]}">SEGUIR → ${nx[1]} ${nx[2]} <small>${nx[3]}</small></a>` : `<button class="btn pri" data-act="trilha-ok">✓ DIA ORGANIZADO</button>`}</div>`;
}
export function extendTrilha(ACTIONS, render) {
  ACTIONS['trilha-ok'] = () => { const v = ler(); v.ok = PASSOS.map((p) => p[0]); v.fim = true; gravar(v); A.stat('trilha'); render(); sfx('ready'); toast('✓ Dia organizado: missões com prazo, hábitos e rituais vistos, MEU DIA arrumado. Agora o app lembra o resto.', 'good'); };
}
