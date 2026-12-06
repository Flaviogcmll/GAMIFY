// SURVIVAL — grade de 2 semanas dos hábitos (anda com a data) + RITUAIS.
import { S } from '../store.js';

import * as R from '../rules.js';
import { esc, today, fmtDM, DOW, addDays, weekStart, range, weekday, lightNow } from '../util.js';
import { statusChips } from '../ui.js';
import { reflexaoBanner } from './extras.js';
import { vitrine } from '../elenco.js';
import { moscasHtml } from '../moscas.js';
import { rotinaBody } from './rotina.js';
import { isCollapsed } from '../v3.js';
const topoOf = (k) => `assets/topo/${k}-${lightNow() === 'noite' ? 'noite' : 'dia'}.webp`;


function grid(ui) {
  const td = today();
  const start = addDays(weekStart(td), (ui.hweek || 0) * 7);
  const days = range(start, 7);
  const rows = [...S.core.habits, { id: 'rd', icon: '⚔', name: 'REDENÇÃO' }];
  const head = days.map((d, i) => `${i === 7 ? '<th class="sep"></th>' : ''}<th>${DOW[weekday(d)]}<br>${fmtDM(d)}</th>`).join('');
  const body = rows.map((h) => {
    const cells = days.map((d, i) => {
      const v = S.marks.days[d]?.h?.[h.id] || '';
      const future = d > td;
      let cls = v === 'x' ? 'x' : v === '-' ? 'f' : '';
      if (!v && h.id !== 'rd' && d < td && R.failed(S, h.id, d)) cls = R.forgiven(S, h.id, d) ? 'forg' : 'fail';
      if (d === td) cls += ' today';
      if (weekday(d) === 6) cls += ' sat';
      if (future) cls += ' future';
      const tip = cls.includes('forg') ? '🛡 falha perdoada (1 por semana)' : cls.includes('fail') ? 'falhou' : '';
      return `${i === 7 ? '<td class="sep"></td>' : ''}<td class="c ${cls}" ${future ? '' : `data-act="habit" data-d="${d}" data-h="${h.id}"`} title="${h.id === 'rd' ? RD_TIP : tip}">${v === 'x' ? '✓' : v === '-' ? '–' : cls.includes('forg') ? '🛡' : ''}</td>`;
    }).join('');
    return `<tr><th class="hn" title="${h.id === 'rd' ? RD_TIP : esc(h.name)}">${h.icon} <span class="hname">${esc(h.name)}</span></th>${cells}</tr>`;
  }).join('');
  const xpRow = days.map((d, i) => `${i === 7 ? '<td class="sep"></td>' : ''}<td style="text-align:center;font:700 12px var(--f-display);color:var(--accent-2)">${S.marks.days[d]?.xp || ''}</td>`).join('');
  const stRow = days.map((d, i) => `${i === 7 ? '<td class="sep"></td>' : ''}<td style="text-align:center;font-size:12px;cursor:var(--cur-hand,pointer)" data-act="day-status" data-d="${d}" title="${R.dayStatus(S, d).list.map((x) => x.name).join(', ')}">${d <= td ? R.dayStatus(S, d).list.filter((x) => x.key !== 'sabado').map((x) => x.icon).join('') : ''}</td>`).join('');
  // v9.0 (pedido do dono): HÁBITOS e RITUAIS ganharam banner (com personagem), como a REFLEXÃO
  return vitrine({ k: 'c:survival:habitos', v: 'habitos', title: '✓ HÁBITOS', sub: 'Toque na casinha: ✓ fiz → – folga → vazio. 66 dias forjam um hábito.', topo: topoOf('survival'), host: ['eve-la', 3, 'EVE LÃ: cuidar de si também é tarefa'], shut: isCollapsed('c:survival:habitos'), body: `
      <div class="row hweek-nav"><button class="btn sm" data-act="hweek" data-dir="-1" aria-label="Semana anterior">◄</button><span class="meta">${fmtDM(days[0])} – ${fmtDM(days[6])}</span><button class="btn sm" data-act="hweek" data-dir="1" aria-label="Próxima semana" ${(ui.hweek || 0) >= 0 ? 'disabled' : ''}>►</button></div>
    <div class="grid2w"><table class="hg"><thead><tr><th></th>${head}</tr></thead><tbody>${body}
      <tr><th class="hn dim">XP DO DIA</th>${xpRow}</tr><tr><th class="hn dim">STATUS <span class="meta">(toque)</span></th>${stRow}</tr></tbody></table></div>
    ${streaks(td)}
  ${weekCard(today(), ui)}` }); // v10.5 (pedido do dono): o RESUMO DA SEMANA saiu; os DESAFIOS ficaram pequenos, em duas colunas
}

/** v10.7 (pedido do dono): o que vale como REDENÇÃO (aparece ao passar o mouse e na janela dela) */
export const RD_OPTS = ['1 AULA DE CURSO', 'MEDITAÇÃO', 'YOGA', 'ALONGAMENTO'];
const RD_TIP = `⚔ REDENÇÃO: faça 1 destas: ${RD_OPTS.join(', ').toLowerCase()}. Vale +${R.C.RD_XP} XP e cura ☠ envenenado e 🌫 neblina.`;

/** v10.7 (pedido do dono: "deixar as streaks mais aparentes, difícil entender aqueles números"): um cartão por hábito, com
 *  as palavras escritas (no celular a coluna de números nem aparecia). A legenda fez/falhou/perdoado saiu (pedido do dono). */
function streaks(td) {
  const card = (h) => {
    if (h.id === 'rd') return `<div class="stk" title="${RD_TIP}"><span class="stk-n">${h.icon} ${R.totalX(S, 'rd')}</span><small>redenções no total</small><small>+${R.C.RD_XP} XP cada</small></div>`;
    const sk = R.streak(S, h.id, td), best = R.bestStreak(S, h.id, td), pct = Math.min(100, Math.round((sk.total / R.C.FORGE) * 100));
    const mult = sk.mult > 1 ? `<small class="stk-b" title="Bônus de XP deste hábito agora (7 dias seguidos = x1,5 · 14 = x2)">bônus x${String(sk.mult).replace('.', ',')}</small>` : `<small title="7 dias seguidos = bônus x1,5 · 14 = x2">${sk.streak < 7 ? `faltam ${7 - sk.streak} p/ bônus` : ''}</small>`;
    return `<div class="stk ${sk.streak ? 'on' : ''}" title="${esc(h.name)}: ${sk.streak} dia(s) seguido(s) · recorde ${best} · ${sk.forged ? 'FORJADO' : `${sk.total} de ${R.C.FORGE} dias pra forjar`}">
      <span class="stk-h">${h.icon} ${esc(h.name)}</span><span class="stk-n">🔥 ${sk.streak}<small> dia${sk.streak === 1 ? '' : 's'} seguido${sk.streak === 1 ? '' : 's'}</small></span>
      ${mult}${sk.cost7 ? '<small title="Costura: faltou um dia sozinho nos últimos 7. A sequência continua; o bônus desce um degrau. Duas faltas SEGUIDAS é que quebram.">🧵 costurada</small>' : ''}
      <small title="A maior sequência que você já fez">🏆 recorde ${best}</small>
      <span class="stk-f" title="Em média, 66 dias de repetição pra um hábito ficar automático. Pouco todo dia vence muito de vez em quando."><i style="width:${pct}%"></i><em>${sk.forged ? '⚒ FORJADO' : `⚒ ${sk.total}/${R.C.FORGE} p/ forjar`}</em></span></div>`;
  };
  return `<div class="stks">${[...S.core.habits, { id: 'rd', icon: '⚔', name: 'REDENÇÃO' }].map(card).join('')}</div>`;
}

export function viewSurvival(ui) {
  const td = today();
  const st = R.dayStatus(S, td);
  return `<div class="page-actions"><button class="btn" data-act="rest-day">🏕 DESCANSO HOJE</button><button class="btn ${R.tripNow(S) ? 'pri' : ''}" data-act="trip" title="Viagem ou visitas: congela o jogo enquanto você está fora">✈ ${R.tripNow(S) ? 'VOLTEI' : 'VIAGEM'}</button><button class="btn" data-act="edit-habits">✎ HÁBITOS</button><button class="btn" data-act="revisao" title="Domingo, 10 minutos: arquivar, esvaziar a caixa de entrada, escolher as 3 missões e planejar a segunda">🧭 REVISÃO DA SEMANA</button></div> <!-- v7.7: os botões vêm antes dos quadrinhos -->
    <div class="status-solto" title="Toque num status pra ver o que é e como resolver">${statusChips(st, R.alerts(S, td)) || '<span class="meta">🎭 nenhum buff nem debuff hoje.</span>'}</div>
    ${grid(ui)}${ritualsMini(td)}${vitrine({ k: 'c:survival:rotina', v: 'rotina', title: '🕰 ROTINA', sub: 'A semana-tipo hora a hora, o que fazer agora e o que vem depois.', topo: topoOf('rotina'), host: ['tia-mia', 3, 'TIA MIA e a lida de todo dia'], shut: isCollapsed('c:survival:rotina'), body: rotinaBody(ui) })}
    ${reflexaoBanner()}`;
}

/** v10.5 (pedido do dono): DESAFIOS DA SEMANA pequenos e discretos, em duas colunas (dentro da janela HÁBITOS) */
function weekCard(td, ui) {
  const ws = addDays(weekStart(td), (ui.hweek || 0) * 7), wc = R.weekChallenges(S, ws, td), g = R.dailyGoal(S), wm = R.weeklyMissions(S, td);
  const xpd = R.idx(S).xpByDay, hit = range(ws, 7).filter((d) => d <= td && (xpd[d] || 0) >= g.goal).length;
  const item = (nome, v, goal, done, txt) => `<div class="wkm ${done ? 'ok' : ''}"><span>${nome}</span><b>${txt ?? `${v}/${goal}`}</b><i style="width:${goal ? Math.min(100, Math.round((v / goal) * 100)) : 0}%"></i></div>`;
  const rows = [...wc.list.map((c) => (c.key === 'prazo' ? item(`${c.icon} ${c.name}`, wc.dueOk, wc.dueTotal, c.done, c.done ? '✓' : c.live || '—') : item(`${c.icon} ${c.name}`, c.value, c.goal, c.value >= c.goal))),
    item('🔥 Dias na meta', hit, 5, hit >= 5), item('📌 Missões da semana', wm.done, 3, wm.done >= 3)];
  return `<div class="wk-mini" title="Os ${wc.list.length} desafios = 🏆 semana LENDÁRIA (+50 XP). Semana passada lendária = 👑 +25% nos hábitos."><h3>🏆 desafios da semana <small>${wc.n}/${wc.list.length}${wc.legendary ? ' · LENDÁRIA' : ''}</small></h3><div class="wk-grid">${rows.join('')}</div></div>`;
}

const RIT_ICON = { pessoa: '👥', rotina: '🔁', trabalho: '💼' };
/** uma linha de ritual: nome, quando, selo, 📅 marcar o dia e ✓ FIZ */
export function ritualRow(r, td = today()) {
  const s = R.ritualStatus(r, td);
  return `<div class="li" data-rit="${r.id}"><div class="lt" data-act="edit-ritual" data-id="${r.id}" style="cursor:var(--cur-hand,pointer)">${RIT_ICON[r.type] || '🔁'} ${esc(r.name)}<small>${s.next ? DOW[weekday(s.next)] + ' ' + fmtDM(s.next) : '—'}${s.plan ? ' · dia marcado por você' : ' · ' + R.ritualRepete(r)}${r.at ? ` · às ${esc(r.at)}` : ''}</small></div>
      <div class="row" style="flex-wrap:nowrap;gap:6px">${((m) => moscasHtml(m.n, m.title))(R.moscasRit(r))}<span class="chip ${s.left != null && s.left <= 0 ? 'late' : s.tone === 'bad' ? 'late' : s.tone === 'warn' || (s.left != null && s.left <= 1) ? 'week' : 'soon'}">${esc(s.label)}</span><button class="btn sm ghost" data-act="ritual-plan" data-id="${r.id}" title="Marcar o dia em que vou fazer">📅</button>${r.last === td ? `<button class="btn sm ghost" data-act="ritual-undo" data-id="${r.id}" title="Desfazer">↺</button>` : `<button class="btn sm" data-act="ritual-done" data-id="${r.id}">✓ FIZ</button>`}</div></div>`;
}
function ritualsMini(td) {
  const list = [...S.core.rituals].sort((a, b) => (R.ritualStatus(a, td).left ?? 99) - (R.ritualStatus(b, td).left ?? 99));
  return vitrine({ k: 'c:survival:rituais', v: 'rituais', title: '🔁 RITUAIS', sub: 'O que volta de tempos em tempos: gente, casa, trabalho.', topo: topoOf('rotina'), host: ['tia-mia', 2, 'TIA MIA: o chá é toda tarde, sem falta'], shut: isCollapsed('c:survival:rituais'), body: `<div class="row" style="justify-content:flex-end;margin-bottom:8px"><button class="btn sm" data-act="edit-ritual">+ RITUAL</button></div>
    <div class="list">${list.map((r) => ritualRow(r, td)).join('') || '<div class="empty">nenhum ritual.</div>'}</div>` });
}

