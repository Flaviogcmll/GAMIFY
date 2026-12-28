// v12.3 (pedido do dono: "não tô gostando de como está RECORRENTES e RITUAIS"): uma LISTA ÚNICA com todos os 🔁,
// onde quer que morem (na janela RITUAIS ou espelhados de outros blocos), em ordem do próximo dia.
// Cada linha: ☐ · nome · 🔁 de quanto em quanto · próximo: dia · de onde vem. Usada na janela RITUAIS (vista 📋 LISTA).
import { S } from './store.js';
import * as R from './rules.js';
import { esc, fmtDM, today, weekday, diffDays } from './util.js';
import { voltaCurta } from './ui.js';
import { moscasHtml } from './moscas.js';
import { isCollapsed } from './recolher.js';
import * as A from './actions.js';
import { setDue } from './remarcar.js';
import { openModal, closeModal, toast } from './ui.js';
import { addDays } from './util.js';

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
/** v13.4 (pedidos do dono): +1 · +3 · +7 do lado da data (remarcar rápido), ↻ ZERAR (pula a vez sem concluir),
 *  ⇄ trocar entre RITUAIS e VAI E VOLTA, e o ✓ de concluir também na direita */
function acoes(k, x, feito, vv, nome) {
  const b = (act, txt, tip, n = '', cls = '') => `<button type="button" class="btn sm rl-b ${cls}" data-act="${act}" data-id="${x.id}" data-k="${k}"${n ? ` data-n="${n}"` : ''} title="${esc(tip)}">${txt}</button>`;
  const mais = feito ? '' : [1, 3, 7].map((n) => b('rl-mais', '+' + n, `Remarcar pra daqui a ${n} dia${n > 1 ? 's' : ''}${vv ? ' (de graça)' : ' (conta como adiar: junta mosca)'}`, n)).join('');
  const ok = k === 't' ? `<button type="button" class="btn sm rl-b ${feito ? 'ghost' : 'good'}" data-act="toggle" data-id="${x.id}" title="${feito ? 'Desfazer a vez de hoje' : 'Fiz ' + esc(nome)}">${feito ? '↺' : '✓'}</button>` : '';
  return `<span class="rl-acts">${mais}${b('rl-zerar', '↻', 'ZERAR: pula esta vez. O prazo vai pro próximo como se tivesse feito hoje, sem XP e sem mosca')}${b('rl-troca', '⇄', vv ? 'Virar RITUAL (vai pra janela RITUAIS e passa a ter dia certo)' : 'Virar VAI E VOLTA (sai da janela RITUAIS pra um bloco seu, sem cobrança)')}${ok}</span>`;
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
    ${ms.n ? moscasHtml(ms.n, ms.title) : ''}<span class="chip rl-q ${feito ? 'soon' : q.cls}" title="Próximo dia">${sent ? (x.backAt ? `✓ volta ${fmtDM(x.backAt)}` : '✓ fora') : feito ? `✓ volta ${fmtDM(due)}` : vv ? (due ? (due < td ? 'era pra ' + fmtDM(due) : 'pra: ' + q.txt) : 'sem dia') : 'próximo: ' + q.txt}</span>
    ${acoes(k, x, feito || sent, vv, nome)}</li>`;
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

/** v13.4 ⇄ RITUAL ↔ VAI E VOLTA: mudar de lugar já muda o jeito (o syncLists acerta o x.cobra pela janela) */
function trocaModal(k, id) {
  const x = k === 'b' ? R.findBlock(S, id) : S.quests.tasks.find((t) => t.id === id); if (!x) return;
  const rit = R.RIT_WIN, viraRit = !x.cobra, nome = k === 'b' ? R.blockName(x) : clean(x.text);
  if (k === 'b') {
    const wins = R.assuntos(S).slice(1).filter(([w]) => (w === 'w:' + rit) === viraRit);
    if (viraRit) { A.moveBlocks([id], 'w:' + rit); toast(`🔁 ${esc(nome)} virou RITUAL.`); return window.__render?.(); }
    openModal(`<h2>⇄ Virar VAI E VOLTA</h2><p class="muted">"<b>${esc(nome)}</b>" sai da janela RITUAIS. Pra qual janela?</p><form class="rl-troca-f"><select class="inp" name="dest">${wins.map(([w, n]) => `<option value="${esc(w)}">${esc(n)}</option>`).join('')}</select><div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">MUDAR</button></div></form>`);
    document.querySelector('.rl-troca-f')?.addEventListener('submit', (e) => { e.preventDefault(); const v = e.target.dest.value; closeModal(); A.moveBlocks([id], v); toast(`↩ ${esc(nome)} virou VAI E VOLTA.`); window.__render?.(); });
    return;
  }
  const blocos = S.quests.blocks.filter((b) => b.st !== 'done' && !b.exploded && b.group !== 'bs' && (b.win === rit) === viraRit);
  const opts = viraRit ? `<option value="new:w:${rit}">📥 AVULSAS (RITUAIS)</option>` : '';
  const grp = {}; for (const b of blocos) (grp[R.winOf(S, b)?.name || R.GROUPS[b.group]?.short || ''] ||= []).push(b);
  openModal(`<h2>⇄ ${viraRit ? 'Virar RITUAL' : 'Virar VAI E VOLTA'}</h2><p class="muted">"<b>${esc(nome)}</b>" ${viraRit ? 'vai pra janela RITUAIS: passa a ter dia certo e atrasar chama a Praga.' : 'sai da janela RITUAIS: fez, sai e volta sozinha, sem cobrança.'} Em qual bloco ela mora?</p>
    <form class="rl-troca-f"><select class="inp" name="dest">${opts}${Object.entries(grp).map(([g, l]) => `<optgroup label="${esc(g)}">${l.map((b) => `<option value="${b.id}">${esc(R.blockName(b))}</option>`).join('')}</optgroup>`).join('')}</select>
    <div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">MUDAR</button></div></form>`);
  document.querySelector('.rl-troca-f')?.addEventListener('submit', (e) => {
    e.preventDefault(); const v = e.target.dest.value; closeModal();
    const bid = v.startsWith('new:') ? A.avulsasBlock(v.slice(4)) : v; if (!bid) return;
    A.moveToBlock(id, bid); toast(viraRit ? `🔁 ${esc(nome)} virou RITUAL.` : `↩ ${esc(nome)} virou VAI E VOLTA.`); window.__render?.();
  });
}
export function extendRitLista(ACTIONS) {
  Object.assign(ACTIONS, {
    'rl-mais': async (d) => {
      const n = +d.n || 1, td = today();
      if (d.k === 'b') { const b = R.findBlock(S, d.id); if (!b) return; const day = addDays(b.due && b.due > td ? b.due : td, n); A.updateBlock(d.id, { due: day }); toast(`◆ → ${fmtDM(day)}.`); return window.__render?.(); }
      const t = S.quests.tasks.find((x) => x.id === d.id); if (!t) return;
      const day = addDays(t.due && t.due > td ? t.due : td, n);
      if (await setDue(d.id, day, { quick: true })) toast(`🔁 → ${fmtDM(day)}.`);
      window.__render?.();
    },
    'rl-zerar': (d) => { A.ritZerar(d.id, d.k === 'b'); window.__render?.(); },
    'rl-troca': (d) => trocaModal(d.k, d.id),
  });
}
