// v12.3 (pedido do dono: "não tô gostando de como está RECORRENTES e RITUAIS"): uma LISTA ÚNICA com todos os 🔁,
// onde quer que morem (na janela RITUAIS ou espelhados de outros blocos), em ordem do próximo dia.
// Cada linha: ☐ · nome · 🔁 de quanto em quanto · próximo: dia · de onde vem. Usada na janela RITUAIS (vista 📋 LISTA).
import { S } from './store.js';
import * as R from './rules.js';
import { esc, fmtDM, today, weekday, diffDays } from './util.js';
import { voltaCurta } from './ui.js';
import { moscasHtml } from './moscas.js';
import { isCollapsed } from './recolher.js';

const DOW = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
const clean = (s) => String(s || '').replace(/^(↳|>)\s*/, '').replace(/\s*\(\s*\d+\s*XP\s*\)/i, '').trim();
const winName = (b) => (b?.group === 'bs' ? R.TAB_NAMES.boss : R.winOf(S, b)?.name || R.GROUPS[b?.group]?.short || '');

/** todos os 🔁 abertos (tarefas de topo e blocos), do mais perto pro mais longe.
 *  v12.4: kind 'rit' = RITUAIS (cobrados, moram na janela RITUAIS) · 'vv' = VAI E VOLTA (tarefas dos outros blocos, sem cobrança) */
export function ritItens(kind = '') {
  const ts = S.quests.tasks.filter((t) => t.cycle && (!t.parent || !t.cobra) && (R.isOpen(t) || t.st === 'sent') && t.color !== 'black').map((t) => ({ k: 't', x: t, due: t.due, b: R.findBlock(S, t.block) }));
  const bs = S.quests.blocks.filter((b) => b.cycle && b.st !== 'done' && !b.exploded && b.color !== 'black').map((b) => ({ k: 'b', x: b, due: b.due, b }));
  const when = (it) => it.due || (it.x.st === 'sent' ? it.x.backAt : '') || '9999';
  return [...ts, ...bs].filter((it) => !kind || (kind === 'rit') === !!it.x.cobra).sort((a, z) => when(a).localeCompare(when(z)));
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
  const vv = !x.cobra, sent = x.st === 'sent';
  const feito = (k === 't' && R.feitoHoje(x, td)) || sent, q = quando(due, td), nome = k === 't' ? clean(x.text) : R.blockName(x);
  const de = k === 't' ? `${esc(winName(b))}${b ? ' › ' + esc(R.blockName(b)) : ''}` : `◆ bloco · ${esc(winName(x))}`;
  const ms = k === 't' ? R.moscasOf(S, x, td) : { n: 0 };
  const check = k === 't'
    ? `<button class="check ${feito ? 'rit-hoje' : 'bj'}" data-act="toggle" data-id="${x.id}" aria-label="${feito ? 'Desfazer' : 'Fiz ' + esc(nome)}" title="${sent ? 'Feita: está fora, volta sozinha. Toque pra desfazer' : feito ? 'Feito hoje: toque pra desfazer' : vv ? 'Fiz: ganha o XP e ela sai até voltar' : 'Fiz: ganha o XP e o próximo dia'}">${feito ? '✓' : ''}</button>`
    : `<button class="check bj" data-act="edit-block" data-id="${x.id}" aria-label="Abrir o bloco ${esc(nome)}" title="Bloco 🔁: abra pra fazer as tarefas">◆</button>`;
  return `<li class="rl-i ${feito ? 'feito' : ''}" data-color="${k === 't' ? R.colorOfTask(S, x) || '' : x.color || ''}">${check}
    <div class="rl-t" data-act="${k === 't' ? 'edit-task' : 'edit-block'}" data-id="${x.id}" title="Abrir"><b data-full="${esc(nome)}">${esc(nome)}</b><small>${vv ? '↩' : '🔁'} ${esc(voltaCurta(x.volta) || (vv ? 'volta quando você disser' : 'semanal'))} · ${de}</small></div>
    ${ms.n ? moscasHtml(ms.n, ms.title) : ''}<span class="chip rl-q ${feito ? 'soon' : q.cls}" title="Próximo dia">${sent ? (x.backAt ? `✓ volta ${fmtDM(x.backAt)}` : '✓ fora') : feito ? `✓ volta ${fmtDM(due)}` : vv ? (due ? (due < td ? 'era pra ' + fmtDM(due) : 'pra: ' + q.txt) : 'sem dia') : 'próximo: ' + q.txt}</span></li>`;
}
function parte(kind, max, mais, td) {
  const l = ritItens(kind), show = max ? l.slice(0, max) : l;
  if (!l.length) return '';
  return `<ul class="ritlista">${show.map((it) => linha(it, td)).join('')}</ul>${max && l.length > max ? `<p class="meta rl-mais">+ ${l.length - max} ${mais}</p>` : ''}`;
}
/** v12.4: duas partes — 🔁 RITUAIS (cobrados) e ↩ VAI E VOLTA (tarefas marcadas nos outros blocos). max = N primeiros de cada */
export function ritLista({ max = 0, mais = '', add = '' } = {}) {
  // v12.9 (pedido do dono: "uma forma de recolher, pra aliviar a tela"): cada parte recolhe tocando no título (lembra: rl:rit / rl:vv)
  const td = today(), nR = ritItens('rit').length, nV = ritItens('vv').length, shR = isCollapsed('rl:rit'), shV = isCollapsed('rl:vv');
  const rit = shR ? '' : parte('rit', max, mais, td), vv = shV ? '' : parte('vv', max, mais, td);
  const tit = (k, sh, ico, nome, n, sub) => `<h3 class="rl-h ${k === 'vv' ? 'vv' : ''}" data-act="collapse" data-k="rl:${k}" title="${sh ? 'Abrir' : 'Recolher'}"><span class="chev">${sh ? '▸' : '▾'}</span> ${ico} ${nome} <small class="num">${n}</small> <small class="meta">${sub}</small></h3>`;
  return `${tit('rit', shR, '🔁', 'RITUAIS', nR, 'têm dia certo · atrasar chama a Praga')}${shR ? '' : add + (rit || '<div class="empty">Nenhum ritual ainda. Escreva "+ novo ritual" aqui.</div>')}
    ${nV ? tit('vv', shV, '↩', 'VAI E VOLTA', nV, 'tarefas dos blocos · fez, sai e volta sozinha · sem cobrança') + vv : ''}`;
}
