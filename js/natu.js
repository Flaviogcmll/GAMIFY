// v13.1 (pedido do dono: "um botão ao lado dos 3 pontinhos que oculta todos os planos, ou ao contrário, no app inteiro")
// Um botão no topo com 3 estados: 👁 TUDO → 📌 SÓ COMPROMISSOS → 🌱 SÓ PLANOS → 👁 TUDO.
// Vale nas MISSÕES (blocos, tarefas e a LISTA) e na AGENDA (DIA, SEMANA, MÊS e ANO). Fica só na tela (localStorage), não nos dados.
import { S } from './store.js';
import * as R from './rules.js';

const K = 'gamify-ui:natu';
/** '' = tudo · 'comp' = só compromissos · 'plano' = só planos (o antigo "esconder planos" da AGENDA vira 'comp') */
export function natuMode() {
  try { const v = localStorage.getItem(K); if (v) return v === 'todos' ? '' : v; if (localStorage.getItem('gamify-ui:planos-off') === '1') return 'comp'; } catch { /* */ }
  return '';
}
export function natuCycle() {
  const n = { '': 'comp', comp: 'plano', plano: '' }[natuMode()];
  try { localStorage.setItem(K, n || 'todos'); localStorage.removeItem('gamify-ui:planos-off'); } catch { /* */ }
  return n;
}
/** essa tarefa/bloco aparece com o filtro de agora? */
export const natuOk = (x) => { const m = natuMode(); if (!m || !x) return true; const p = R.isPlano(S, x); return m === 'plano' ? p : !p; };
const LOOK = { '': ['👁', 'TUDO', 'Mostrando tudo. Toque: ver só os 📌 compromissos'], comp: ['📌', 'COMPROMISSOS', 'Só os 📌 COMPROMISSOS (planos escondidos). Toque: ver só os 🌱 planos'], plano: ['🌱', 'PLANOS', 'Só os 🌱 PLANOS (compromissos escondidos). Toque: ver tudo'] };
export function natuBtn() {
  const m = natuMode(), [ic, n, tip] = LOOK[m];
  return `<button type="button" class="btn sm natu-btn ${m ? 'on natu-' + m : ''}" data-act="natu" title="${tip}" aria-label="${tip}"><span class="natu-i">${ic}</span><span class="natu-n">${n}</span></button>`;
}
export const natuMsg = () => ({ '': '👁 Mostrando tudo de novo.', comp: '📌 Só os compromissos: os 🌱 planos sumiram de MISSÕES e AGENDA.', plano: '🌱 Só os planos: os 📌 compromissos sumiram de MISSÕES e AGENDA.' }[natuMode()]);
