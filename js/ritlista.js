// v12.3 (pedido do dono: "não tô gostando de como está RECORRENTES e RITUAIS"): uma LISTA ÚNICA com todos os 🔁,
// onde quer que morem (na janela RITUAIS ou espelhados de outros blocos), em ordem do próximo dia.
// Cada linha: ☐ · nome · 🔁 de quanto em quanto · próximo: dia · de onde vem. Usada na janela RITUAIS (vista 📋 LISTA) e no RECORRENTES.
import { S } from './store.js';
import * as R from './rules.js';
import { esc, fmtDM, today, weekday, diffDays } from './util.js';
import { voltaCurta } from './ui.js';
import { moscasHtml } from './moscas.js';

const DOW = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
const clean = (s) => String(s || '').replace(/^(↳|>)\s*/, '').replace(/\s*\(\s*\d+\s*XP\s*\)/i, '').trim();
const winName = (b) => (b?.group === 'bs' ? R.TAB_NAMES.boss : R.winOf(S, b)?.name || R.GROUPS[b?.group]?.short || '');

/** todos os 🔁 abertos (tarefas de topo e blocos), do mais perto pro mais longe */
export function ritItens() {
  const ts = S.quests.tasks.filter((t) => t.cycle && !t.parent && (R.isOpen(t) || t.st === 'sent') && t.color !== 'black').map((t) => ({ k: 't', x: t, due: t.due, b: R.findBlock(S, t.block) }));
  const bs = S.quests.blocks.filter((b) => b.cycle && b.st !== 'done' && !b.exploded && b.color !== 'black').map((b) => ({ k: 'b', x: b, due: b.due, b }));
  return [...ts, ...bs].sort((a, z) => (a.due || '9999').localeCompare(z.due || '9999'));
}
/** "HOJE" · "AMANHÃ" · "SEX 19/12" · "atrasado 3d" */
function quando(d, td) {
  if (!d) return { txt: 'sem dia', cls: '' };
  const n = diffDays(td, d);
  if (n < 0) return { txt: `atrasado ${-n}d`, cls: 'late' };
  if (n === 0) return { txt: 'HOJE', cls: 'hoje' };
  if (n === 1) return { txt: 'AMANHÃ', cls: 'week' };
  return { txt: `${DOW[weekday(d)]} ${fmtDM(d)}`, cls: n <= 7 ? 'week' : 'soon' };
}
function linha({ k, x, due, b }, td) {
  const feito = k === 't' && R.feitoHoje(x, td), q = quando(due, td), nome = k === 't' ? clean(x.text) : R.blockName(x);
  const de = k === 't' ? `${esc(winName(b))}${b ? ' › ' + esc(R.blockName(b)) : ''}` : `◆ bloco · ${esc(winName(x))}`;
  const ms = k === 't' ? R.moscasOf(S, x, td) : { n: 0 };
  const check = k === 't'
    ? `<button class="check ${feito ? 'rit-hoje' : 'bj'}" data-act="toggle" data-id="${x.id}" aria-label="${feito ? 'Desfazer a rodada de hoje' : 'Fiz ' + esc(nome)}" title="${feito ? 'Feito hoje: toque pra desfazer' : 'Fiz: ganha o XP e o próximo dia'}">${feito ? '✓' : ''}</button>`
    : `<button class="check bj" data-act="edit-block" data-id="${x.id}" aria-label="Abrir o bloco ${esc(nome)}" title="Bloco 🔁: abra pra fazer as tarefas">◆</button>`;
  return `<li class="rl-i ${feito ? 'feito' : ''}" data-color="${k === 't' ? R.colorOfTask(S, x) || '' : x.color || ''}">${check}
    <div class="rl-t" data-act="${k === 't' ? 'edit-task' : 'edit-block'}" data-id="${x.id}" title="Abrir"><b data-full="${esc(nome)}">${esc(nome)}</b><small>🔁 ${esc(voltaCurta(x.volta) || 'semanal')} · ${de}</small></div>
    ${ms.n ? moscasHtml(ms.n, ms.title) : ''}<span class="chip rl-q ${feito ? 'soon' : q.cls}" title="Próximo dia">${feito ? `✓ volta ${fmtDM(due)}` : 'próximo: ' + q.txt}</span></li>`;
}
/** a lista inteira (max = só os N primeiros, com "mais N") */
export function ritLista({ max = 0, mais = '' } = {}) {
  const td = today(), l = ritItens(), show = max ? l.slice(0, max) : l;
  if (!l.length) return '<div class="empty">Nenhum ritual ainda. Marque 🔁 RITUAL numa tarefa ou bloco (ou escreva na janela RITUAIS).</div>';
  return `<ul class="ritlista">${show.map((it) => linha(it, td)).join('')}</ul>${max && l.length > max ? `<p class="meta rl-mais">+ ${l.length - max} ritual(is) ${mais}</p>` : ''}`;
}
