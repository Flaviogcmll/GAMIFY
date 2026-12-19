// v13.2 (pedido do dono: "uma hora eu estou vendo as atrasadas em cima da hora; outra hora eu sento pra dissecar as metas")
// Um botão no topo com DOIS MOMENTOS:
//   ⚡ FAZER     = em cima da hora: MISSÕES em 📋 LISTA (pelo prazo, atrasadas em cima), só 📌 compromissos, blocos recolhidos, AGENDA no DIA.
//   🧭 PLANEJAR  = sentar e dissecar: MISSÕES em ▦ BLOCOS (post-its, cadernetas), 👁 tudo (planos também), tudo aberto, AGENDA na SEMANA.
// Cada momento LEMBRA como você deixou (o 👁/📌/🌱, LISTA ou BLOCOS de cada janela e o que estava recolhido). Só na tela (localStorage).
import { S } from './store.js';
import * as R from './rules.js';
import { collapsedList, setCollapsedList } from './recolher.js';

const K = 'gamify-ui:momento';
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } }, del: (k) => { try { localStorage.removeItem(k); } catch { /* */ } } };
/** 'fazer' | 'planejar' (quem nunca tocou está no PLANEJAR: é o jeito de sempre do app) */
export const momento = () => (ls.get(K) === 'fazer' ? 'fazer' : 'planejar');
/** a AGENDA abre no DIA (FAZER) ou na SEMANA (PLANEJAR) */
export const agendaZoom = () => (momento() === 'fazer' ? '0' : '1');

const VK = 'gamify-ui:qvista:';
function snap() {
  const vistas = {};
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(VK)) vistas[k.slice(VK.length)] = localStorage.getItem(k); } } catch { /* */ }
  return { natu: ls.get('gamify-ui:natu') || 'todos', vistas, col: collapsedList(), zoom: ls.get('gamify-ui:dia-sem') || '1' };
}
function restore(o) {
  ls.set('gamify-ui:natu', o.natu || 'todos'); ls.del('gamify-ui:planos-off');
  try { for (const k of Object.keys(localStorage)) if (k.startsWith(VK)) localStorage.removeItem(k); } catch { /* */ }
  for (const [k, v] of Object.entries(o.vistas || {})) ls.set(VK + k, v);
  setCollapsedList(o.col); ls.set('gamify-ui:dia-sem', o.zoom || '1');
}
/** a 1ª vez em cada momento: o jeito "de fábrica" dele */
function fabrica(m, base) {
  const wins = [...R.liveGroups(S), 'boss', ...R.windows(S).map((w) => 'w:' + w.id)];
  const vistas = {}; for (const w of wins) vistas[w] = m === 'fazer' ? 'lista' : 'blocos';
  const bk = (S.quests?.blocks || []).filter((b) => b.st !== 'done').map((b) => 'b:' + b.id);
  const keep = base.col.filter((k) => !k.startsWith('b:') && !k.startsWith('pl:'));
  const col = m === 'fazer' ? [...keep, ...bk, 'pl:plano', 'pl:depois'] : keep;
  return { natu: m === 'fazer' ? 'comp' : 'todos', vistas, col, zoom: m === 'fazer' ? '0' : '1' };
}
/** troca de momento: guarda como estava este e devolve como estava o outro */
export function momentoTroca() {
  const cur = momento(), next = cur === 'fazer' ? 'planejar' : 'fazer', now = snap();
  ls.set(K + ':' + cur, JSON.stringify(now));
  let o = null; try { o = JSON.parse(ls.get(K + ':' + next)); } catch { /* */ }
  restore(o || fabrica(next, now));
  ls.set(K, next);
  return next;
}
const LOOK = { fazer: ['⚡', 'FAZER', 'Momento FAZER: lista pelo prazo, só compromissos, blocos recolhidos. Toque: 🧭 PLANEJAR'], planejar: ['🧭', 'PLANEJAR', 'Momento PLANEJAR: blocos, cadernetas e planos, tudo aberto. Toque: ⚡ FAZER'] };
export function momentoBtn() {
  const m = momento(), [ic, n, tip] = LOOK[m];
  return `<button type="button" class="btn sm mom-btn mom-${m}" data-act="momento" title="${tip}" aria-label="${tip}"><span class="mom-i">${ic}</span><span class="mom-n m-hide">${n}</span></button>`;
}
export const momentoMsg = () => (momento() === 'fazer' ? '⚡ FAZER: o que vence primeiro, em lista. Planos escondidos.' : '🧭 PLANEJAR: blocos, cadernetas e planos à vista.');
