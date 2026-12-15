// SURVIVAL — grade de 2 semanas dos hábitos (anda com a data) + RITUAIS.
import { S } from '../store.js';

import * as R from '../rules.js';
import { esc, today, fmtDM, DOW, addDays, weekStart, range, weekday, lightNow } from '../util.js';
import { statusChips, ritMk, ritSteps, bjSvg } from '../ui.js';
import { bauParte } from './extras.js';
import { anotacoesBody } from '../mapa.js';
import { vitrine } from '../elenco.js';
import { moscasHtml } from '../moscas.js';
import { rotinaBody } from './rotina.js';
import { isCollapsed } from '../recolher.js';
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
    return `<tr><th class="hn" title="${h.id === 'rd' ? RD_TIP : esc(h.name)}">${h.icon} <span class="hname">${esc(h.name)}</span></th>${cells}<td class="info">${streakInfo(h, td)}</td></tr>`;
  }).join('');
  const xpRow = days.map((d, i) => `${i === 7 ? '<td class="sep"></td>' : ''}<td style="text-align:center;font:700 12px var(--f-display);color:var(--accent-2)">${S.marks.days[d]?.xp || ''}</td>`).join('');
  const stRow = days.map((d, i) => `${i === 7 ? '<td class="sep"></td>' : ''}<td style="text-align:center;font-size:12px;cursor:var(--cur-hand,pointer)" data-act="day-status" data-d="${d}" title="${R.dayStatus(S, d).list.map((x) => x.name).join(', ')}">${d <= td ? R.dayStatus(S, d).list.filter((x) => x.key !== 'sabado').map((x) => x.icon).join('') : ''}</td>`).join('');
  return `<h3 class="rec-h">✓ HÁBITOS <small class="meta">toque na casinha: ✓ fiz → – folga → vazio · 66 dias forjam um hábito</small></h3>
      <div class="row hweek-nav"><button class="btn sm" data-act="hweek" data-dir="-1" aria-label="Semana anterior">◄</button><span class="meta">${fmtDM(days[0])} – ${fmtDM(days[6])}</span><button class="btn sm" data-act="hweek" data-dir="1" aria-label="Próxima semana" ${(ui.hweek || 0) >= 0 ? 'disabled' : ''}>►</button></div>
    <div class="grid2w"><table class="hg"><thead><tr><th></th>${head}<th class="info-h" title="🔥 dias seguidos · bônus de XP · ⚒ quanto falta pra forjar (66 dias)">SEQUÊNCIA</th></tr></thead><tbody>${body}
      <tr><th class="hn dim">XP DO DIA</th>${xpRow}<td></td></tr><tr><th class="hn dim">STATUS <span class="meta">(toque)</span></th>${stRow}<td></td></tr></tbody></table></div>
  ${weekCard(today(), ui)}${ligaBar()}`; // v10.5 (pedido do dono): o RESUMO DA SEMANA saiu; os DESAFIOS ficaram pequenos, em duas colunas
}

/** v10.15 SEMANA vs SEMANA (ideia do Duolingo): esta semana contra a passada, com o "no mesmo ponto" pra comparação justa */
function ligaBar() {
  if (!R.neuroOn(S, 'liga')) return '';
  const l = R.ligaSemana(S), max = Math.max(l.cur, l.last, 1), pct = (v) => Math.round((v / max) * 100);
  const msg = l.won ? '🏆 Ganhou da semana passada! Baú aberto (+50 XP e 1 🎟).' : l.last < R.LIGA_MIN ? `A semana passada foi fraca (${l.last} XP): esta conta como recomeço. Na próxima tem baú.` : l.cur >= l.lastSame ? `Na frente do ritmo da semana passada (no mesmo dia ela tinha ${l.lastSame} XP). Faltam ${l.falta} XP pro baú.` : `Atrás do ritmo: no mesmo dia a semana passada tinha ${l.lastSame} XP. Faltam ${l.falta} XP pro baú.`;
  return `<div class="liga ${l.won ? 'won' : ''}" title="Passar o XP da semana passada abre um baú, uma vez por semana (dá pra desligar na ENGRENAGEM)"><b class="liga-t">🏆 SEMANA vs SEMANA</b>
    <div class="liga-r"><span>ESTA</span><span class="liga-bar"><i style="width:${pct(l.cur)}%"></i></span><b>${l.cur}</b></div>
    <div class="liga-r last"><span>PASSADA</span><span class="liga-bar"><i style="width:${pct(l.last)}%"></i><u style="left:${pct(l.lastSame)}%" title="onde ela estava no mesmo dia"></u></span><b>${l.last}</b></div>
    <small class="meta">${msg}</small></div>`;
}
/** v10.7 (pedido do dono): o que vale como REDENÇÃO (aparece ao passar o mouse e na janela dela) */
export const RD_OPTS = ['1 AULA DE CURSO', 'MEDITAÇÃO', 'YOGA', 'ALONGAMENTO'];
const RD_TIP = `⚔ REDENÇÃO: faça 1 destas: ${RD_OPTS.join(', ').toLowerCase()}. Vale +${R.C.RD_XP} XP e cura ☠ envenenado e 🌫 neblina.`;

/** v10.8 (pedido do dono: "gosto delas onde estavam, só queria aquela parte escrita de forma mais visual"): de volta na coluna
 *  ao lado dos hábitos, pequena: chama 🔥 com o número de dias seguidos (a chama cresce com a sequência), o bônus como selo,
 *  🧵 se costurou e uma barrinha fina do FORJAR (66 dias). O recorde e as palavras ficam na legenda (passar o mouse). */
function streakInfo(h, td) {
  if (h.id === 'rd') return `<span class="sq" title="${RD_TIP}"><b class="sq-n">${R.totalX(S, 'rd')}</b><small>no total</small></span>`;
  const sk = R.streak(S, h.id, td), best = R.bestStreak(S, h.id, td), pct = Math.min(100, Math.round((sk.total / R.C.FORGE) * 100));
  const lv = sk.streak >= 14 ? 3 : sk.streak >= 7 ? 2 : sk.streak ? 1 : 0;
  const tip = `${h.name}: ${sk.streak} dia(s) seguido(s)${sk.mult > 1 ? ` · bônus x${String(sk.mult).replace('.', ',')} no XP` : sk.streak < 7 ? ` · faltam ${7 - sk.streak} pro bônus x1,5` : ''}${sk.cost7 ? ' · 🧵 costurada (faltou 1 dia sozinho: a sequência continua, o bônus desce um degrau)' : ''} · 🏆 recorde ${best} · ${sk.forged ? '⚒ FORJADO' : `⚒ ${sk.total} de ${R.C.FORGE} dias pra forjar`}`;
  return `<span class="sq" data-lv="${lv}" title="${esc(tip)}"><b class="sq-f" aria-hidden="true">🔥</b><b class="sq-n">${sk.streak}</b>${sk.mult > 1 ? `<i class="sq-x">x${String(sk.mult).replace('.', ',')}</i>` : ''}${sk.cost7 ? '<i class="sq-c">🧵</i>' : ''}${best > sk.streak ? `<small class="sq-b">🏆${best}</small>` : sk.streak ? '<small class="sq-b">🏆</small>' : ''}<span class="sq-bar"><i style="width:${pct}%"></i></span></span>`;
}

/** v10.19 (pedido do dono): HÁBITOS e RITUAIS juntos no banner RECORRENTES; MEU RITMO (com a nota automática e o baú) acima da ROTINA;
 *  o DESCARREGAR A CABEÇA virou o banner ANOTAÇÕES (post-its). A REFLEXÃO deixou de ser um banner. */
export function viewSurvival(ui) {
  const td = today();
  const st = R.dayStatus(S, td);
  return `<div class="page-actions"><button class="btn" data-act="rest-day">🏕 DESCANSO HOJE</button><button class="btn ${R.tripNow(S) ? 'pri' : ''}" data-act="trip" title="Viagem ou visitas: congela o jogo enquanto você está fora">✈ ${R.tripNow(S) ? 'VOLTEI' : 'VIAGEM'}</button><button class="btn" data-act="edit-habits">✎ HÁBITOS</button><button class="btn" data-act="revisao" title="Domingo, 10 minutos: arquivar, esvaziar a caixa de entrada, escolher as 3 missões e planejar a segunda">🧭 REVISÃO DA SEMANA</button></div> <!-- v7.7: os botões vêm antes dos quadrinhos -->
    <div class="status-solto" title="Toque num status pra ver o que é e como resolver">${statusChips(st, R.alerts(S, td)) || '<span class="meta">🎭 nenhum buff nem debuff hoje.</span>'}</div>
    ${recorrentes(ui, td)}${ritmoBanner(td)}${vitrine({ k: 'c:survival:rotina', v: 'rotina', title: '🕰 ROTINA', sub: 'A semana hora a hora.', topo: topoOf('rotina'), host: ['tia-mia', 3, 'TIA MIA e a lida de todo dia'], shut: isCollapsed('c:survival:rotina'), body: rotinaBody(ui) })}
    ${anotacoesBanner()}`;
}
/** v10.19 RECORRENTES = HÁBITOS + RITUAIS num banner só (pedido do dono) */
function recorrentes(ui, td) {
  const k = 'c:survival:recorrentes', shut = isCollapsed(k);
  return vitrine({ k, v: 'recorrentes', title: '🔁 RECORRENTES', sub: 'Hábitos e rituais.', topo: topoOf('survival'), host: ['eve-la', 3, 'EVE LÃ: o que volta sempre, a gente cuida sempre'], shut, body: shut ? '' : `${grid(ui)}${ritualsPart(td)}` });
}
/** v10.18 MEU RITMO (pedido do dono): ritmo real, prazos cumpridos, picos (e o tombo do dia seguinte), dias da semana e as que mais voltam.
 *  v10.19: a NOTA DA SEMANA automática fica no topo, a informação em blocos mais claros e o baú/peso/histórico (era a REFLEXÃO) no fim. */
function notaCard(td) {
  const cur = R.notaSemana(S, td), prev = R.notaSemana(S, addDays(weekStart(td), -1)), nf = (v) => (v == null ? '–' : String(Math.round(v * 10) / 10).replace('.', ','));
  const tone = (v) => (v == null ? 'neutro' : v >= 8 ? 'ok' : v >= 6 ? 'atencao' : v >= 4 ? 'quase' : 'urg');
  const diff = cur.nota != null && prev.nota != null ? Math.round((cur.nota - prev.nota) * 10) / 10 : null;
  const parts = R.NOTA_PARTES.map(([k, nome, como]) => { const x = cur.parts[k]; return `<div class="nt-p" data-tone="${tone(x?.v)}" title="${esc(como)}"><span>${nome}</span><i style="--w:${x ? Math.round(x.v * 10) : 0}%"></i><b>${x ? nf(x.v) : '–'}</b><small>${x ? esc(x.txt) : 'sem dado ainda'}</small></div>`; }).join('');
  return `<div class="nt-card"><div class="nt-big" data-tone="${tone(cur.nota)}" title="Média das partes ao lado. Sai sozinha das estatísticas da semana (segunda a domingo)."><small>NOTA DA SEMANA</small><b>${nf(cur.nota)}</b><span>${cur.nota == null ? 'use uns dias e ela aparece' : cur.nota >= 8 ? '✨ semana INSPIRADA' : cur.nota < 5 ? '😩 semana pesada: pega leve' : '⚖ semana no prumo'}</span>
    <em>${prev.nota == null ? '' : `passada: ${nf(prev.nota)}${diff == null ? '' : ` · ${diff >= 0 ? '▲ +' : '▼ '}${nf(diff)}`}`}</em></div><div class="nt-parts">${parts}</div></div>`;
}
function ritmoBanner(td) {
  const k = 'c:survival:ritmo', shut = isCollapsed(k);
  const body = shut ? '' : (() => {
    const m = R.meuRitmo(S, td), n1 = (x) => (x == null ? '–' : x >= 10 ? Math.round(x) : Math.round(x * 10) / 10);
    const top = Math.max(1, ...m.serie.map(([, n]) => n));
    const pico = new Set(m.picos.map(([d]) => d));
    const bars = m.serie.map(([d, n]) => `<i class="${pico.has(d) ? 'pico' : ''}${weekday(d) === 1 ? ' seg' : ''}" style="--h:${Math.round((n / top) * 100)}%" title="${DOW[weekday(d)]} ${fmtDM(d)}: ${n} feita${n === 1 ? '' : 's'}${pico.has(d) ? ' · PICO' : ''}"></i>`).join('');
    const pmax = Math.max(1, ...m.pace.map((x) => x || 0)), best = m.pace.reduce((bi, v, i) => ((v || 0) > (m.pace[bi] || 0) ? i : bi), 1);
    const sem = [1, 2, 3, 4, 5, 6, 0].map((w) => `<span class="rt-w ${w === best && m.pace[w] ? 'best' : ''}" title="Média de ${DOW[w]} nas últimas 8 semanas"><b>${DOW[w]}</b><i style="--h:${Math.round(((m.pace[w] || 0) / pmax) * 100)}%"></i><small>${n1(m.pace[w])}</small></span>`).join('');
    const tiles = [
      ['⚡', n1(m.media14), 'feitas por dia', 'Média de feitas por dia nas últimas 2 semanas', 'calma'],
      ['✓', m.pct == null ? '–' : m.pct + '%', 'prazos cumpridos', `${m.ok} no prazo e ${m.late} atrasadas (últimos ${m.dias} dias)`, m.pct == null ? 'neutro' : m.pct >= 80 ? 'ok' : m.pct >= 60 ? 'atencao' : 'urg'],
      ['📈', m.picos.length, 'picos', `Dias com ${R.PICO_X}x o seu normal (ou mais) nos últimos ${m.dias} dias`, m.picos.length ? 'atencao' : 'ok'],
      ['🔁', m.remarcadas.length, 'voltando', 'Abertas que já foram remarcadas 2 vezes ou mais', m.remarcadas.length ? 'quase' : 'ok'],
    ].map(([i, v, l, t, tone]) => `<div class="rt-tile" data-tone="${tone}" title="${t}"><b>${i} ${v}</b><small>${l}</small></div>`).join('');
    const picos = m.picos.length ? m.picos.map(([d, n], i) => `<li>${DOW[weekday(d)]} ${fmtDM(d)}: <b>${n}</b> feitas → dia seguinte <b>${m.quedas[i][1]}</b></li>`).join('') : '<li class="meta">nenhum pico nesse tempo: ritmo constante 👏</li>';
    const rem = m.remarcadas.length ? m.remarcadas.map((t) => `<li><button class="rt-go" data-act="jump" data-id="${t.id}" data-full="${esc(t.text)}">${esc(t.text.replace(/^\s*(↳|>)\s*/, '').slice(0, 60))}</button> <small class="meta">${t.rs}x</small></li>`).join('') : '<li class="meta">nenhuma voltando 👏</li>';
    const linha = m.media ? Math.round((m.media / top) * 100) : null;
    return `${notaCard(td)}<div class="rt-tiles">${tiles}</div>
      ${m.freio ? `<p class="rt-freio">🛑 <b>FREIO hoje:</b> ontem foram ${m.freio.ontem} (seu normal é ${m.freio.media}). O teto do dia desceu de ${m.freio.base} pra ${m.freio.teto}.</p>` : ''}
      <div class="rt-cols"><section class="rt-box"><h3 class="rt-h">📅 Últimos ${m.dias} dias <small class="meta">· dourada = pico · linha = seu normal (${n1(m.media)})</small></h3><div class="rt-bars">${bars}${linha != null ? `<u class="rt-norm" style="--h:${linha}%"></u>` : ''}</div></section>
      <section class="rt-box"><h3 class="rt-h">🗓 Por dia da semana <small class="meta">· seu melhor dia: ${m.pace[best] ? DOW[best] : '–'}</small></h3><div class="rt-sem">${sem}</div></section>
      <section class="rt-box"><h3 class="rt-h">📈 Picos e o dia seguinte</h3><ul class="rt-l">${picos}</ul></section>
      <section class="rt-box"><h3 class="rt-h">🔁 As que mais voltam <small class="meta">· grandes demais? quebre em passos</small></h3><ul class="rt-l">${rem}</ul></section></div>
      <div class="row" style="justify-content:center;margin:8px 0"><button class="btn sm pri" data-act="relat-open" title="Suas melhores horas, dias, onde você adia e sugestões de 1 toque">📊 RELATÓRIO DA SEMANA</button></div>
      <p class="meta rt-dica">Constância ganha de pico: um dia de ${n1(m.media14)} todo dia rende mais que 40 num dia e 0 nos três seguintes. ${m.sem ? `${m.sem} das feitas nesse tempo não tinham prazo.` : ''}</p>
      ${bauParte()}`;
  })();
  return vitrine({ k, v: 'ritmo', title: '📊 MEU RITMO', sub: 'A nota da semana.', topo: topoOf('filtro'), host: ['rosemia', 1, 'ROSEMIA: devagar e sempre'], shut, body });
}
/** v10.19 ANOTAÇÕES (era o DESCARREGAR A CABEÇA da REFLEXÃO): banner próprio, com cara de vários post-its colados */
function anotacoesBanner() {
  const k = 'c:survival:anotacoes', shut = isCollapsed(k);
  return vitrine({ k, v: 'anotacoes', title: '📝 ANOTAÇÕES', sub: 'Some em 2 dias.', topo: topoOf('domingo'), host: ['cajulina', 2, 'CAJULINA: papel solto aqui pode, viu?'], shut, body: shut ? '' : anotacoesBody() });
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
  return `<div class="li" data-rit="${r.id}"><div class="lt" data-act="edit-ritual" data-id="${r.id}" style="cursor:var(--cur-hand,pointer)">${RIT_ICON[r.type] || '🔁'} ${esc(r.name)}${ritMk(r)}<small>${s.next ? DOW[weekday(s.next)] + ' ' + fmtDM(s.next) : '—'}${s.plan ? ' · dia marcado por você' : ' · ' + R.ritualRepete(r)}${r.at ? ` · às ${esc(r.at)}` : ''}</small>${ritSteps(r)}</div>
      <div class="row" style="flex-wrap:nowrap;gap:6px">${((m) => moscasHtml(m.n, m.title))(R.moscasRit(r))}<span class="chip ${s.left != null && s.left <= 0 ? 'late' : s.tone === 'bad' ? 'late' : s.tone === 'warn' || (s.left != null && s.left <= 1) ? 'week' : 'soon'}">${esc(s.label)}</span><button class="btn sm ghost" data-act="ritual-plan" data-id="${r.id}" title="Marcar o dia em que vou fazer">📅</button>${r.last === td ? `<button class="btn sm ghost" data-act="ritual-undo" data-id="${r.id}" title="Desfazer">↺</button>` : `<button class="btn sm bj-fiz" data-act="ritual-done" data-id="${r.id}">${bjSvg('rit')} FIZ</button>`}</div></div>`;
}
function ritualsPart(td) {
  const list = [...S.core.rituals].sort((a, b) => (R.ritualStatus(a, td).left ?? 99) - (R.ritualStatus(b, td).left ?? 99));
  // v11.3 (pedido do dono: "quanto menos rolar, melhor"): aparecem os que vencem nos próximos 3 dias (no mínimo 6); o resto num toque
  const all = isCollapsed('rit-todos'), perto = list.filter((r) => (R.ritualStatus(r, td).left ?? 99) <= 3).length;
  const vis = all ? list : list.slice(0, Math.max(6, perto));
  return `<div class="rec-rit" id="v-rituais"><h3 class="rec-h">🔁 RITUAIS <small class="meta">gente, casa, trabalho: o que volta de tempos em tempos</small><button class="btn sm" data-act="edit-ritual">+ RITUAL</button></h3>
    <div class="list">${vis.map((r) => ritualRow(r, td)).join('') || '<div class="empty">nenhum ritual.</div>'}</div>
    ${list.length > vis.length || all ? `<button class="more" data-act="collapse" data-k="rit-todos">${all ? '▴ só os mais perto' : `▾ mais ${list.length - vis.length} ritua${list.length - vis.length === 1 ? 'l' : 'is'} (mais longe)`}</button>` : ''}${melhoresDatas(list, td)}</div>`;
}
/** v10.19 MELHORES DATAS (pedido do dono): pela média de quando você FEZ cada ritual, a frequência que combina com a sua rotina + APLICAR */
function melhoresDatas(list, td) {
  const sug = list.map((r) => [r, R.ritualSugestao(S, r, td)]).filter(([, x]) => x);
  const novas = sug.filter(([, x]) => !x.igual);
  if (!sug.length) return `<p class="meta rit-sug-0">📊 Depois de fazer um ritual ${R.RIT_SUG_MIN} vezes, eu olho quando você faz de verdade e sugiro a melhor data.</p>`;
  const linha = ([r, x]) => `<li class="rit-sug-i"><div><b>${esc(r.name)}</b><small>feito ${x.n}x · em média a cada ${String(x.media).replace('.', ',')} dias${x.wdTop != null ? ` · mais na ${DOW[x.wdTop]}` : ''}</small><span class="rit-sug-t"><s>${esc(x.atual)}</s> → <b>${esc(x.txt)}</b></span></div><button class="btn sm pri" data-act="rit-sug" data-id="${r.id}" data-sug='${esc(JSON.stringify(x.sug))}'>APLICAR</button></li>`;
  return `<div class="rit-sug"><h4>📊 MELHORES DATAS <small class="meta">pelo que você faz de verdade</small></h4>${novas.length ? `<ul>${novas.map(linha).join('')}</ul>` : ''}
    <p class="meta">${novas.length ? '' : '✓ '}${sug.length - novas.length ? `${sug.length - novas.length} ritua${sug.length - novas.length === 1 ? 'l já bate' : 'is já batem'} com a sua rotina.` : ''}</p></div>`;
}
