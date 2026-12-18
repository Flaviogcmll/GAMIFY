// REGRAS — PRAZOS, FILTRO, linha do tempo, fila, bosses e o bullet journal.
import { addDays, diffDays, weekday, weekStart, today, holidayName } from '../util.js';
import { C, GROUPS, AREAS, waiting, areaName, parse, allTasks, idx, findBlock, isOpen, openTasks, tripDay, neuroOn, ym, goalAt } from './base.js';
import { ritualStatus } from './rituais.js';
import { taskBaseXp, taskXp, norm } from './xp.js';

export function loadByDay(s) {
  const load = {};
  for (const t of openTasks(s)) if (t.due) load[t.due] = (load[t.due] || 0) + 1;
  return load;
}
/** próxima ação de um bloco = 1º item em aberto (na ordem) */
export function nextAction(s, b) {
  const items = (s.quests?.tasks || []).filter((t) => t.block === b.id).sort((a, x) => a.ord - x.ord);
  return items.find((t) => isOpen(t) && !items.some((c) => c.parent === t.id && isOpen(c))) ||
    items.find(isOpen) || null;
}
/** 📅 DISTRIBUIR PRAZOS: propõe datas (máx. 6 por dia útil, pula fim de semana e feriado). */
/** seu ritmo real: média de tarefas concluídas em cada dia da semana nas últimas 8 semanas (dias de viagem não contam). null = pouco histórico */
export function weekdayPace(s, td = today()) {
  const done = idx(s).doneByDay, start = s.core?.startDate || td, sum = Array(7).fill(0), n = Array(7).fill(0);
  for (let i = 1; i <= 56; i++) {
    const d = addDays(td, -i);
    if (d < start) break;
    if (tripDay(s, d)) continue;
    const w = weekday(d); sum[w] += done[d] || 0; n[w]++;
  }
  return sum.map((x, w) => (n[w] >= 2 ? x / n[w] : null));
}
/** quantos prazos cabem num dia: 80% do seu ritmo naquele dia da semana (a folga cobre imprevistos), entre 1 e o máximo dos AJUSTES.
 *  Fim de semana só entra se você costuma render nele; feriado nunca. Sem histórico suficiente, vale o máximo dos AJUSTES nos dias úteis. */
export function dayCapacity(s, d, pace = weekdayPace(s), max = s.core?.settings?.maxPerDay || C.MAX_PER_DAY) {
  const w = weekday(d), p = pace[w], weekend = w === 0 || w === 6;
  if (holidayName(d)) return 0;
  if (p == null) return weekend ? 0 : max;
  const c = Math.min(max, Math.round(p * 0.8));
  return weekend ? c : Math.max(1, c);
}
/** DISTRIBUIR. opts.scope: 'dated' = só remarca as que JÁ TINHAM prazo e atrasaram · 'new' = só dá data à próxima ação de cada bloco · 'all' = as duas coisas.
 *  Ordem: prioridade (!), depois ⭐, depois a mais atrasada primeiro (regra "prazo mais antigo primeiro", que é a que menos acumula atraso). */
export function distributePlan(s, opts = {}) {
  if (opts.onlyNew) return []; // as listas agora são pela data: nada ganha prazo sozinho ao abrir
  const td = opts.today || today(), max = opts.max || s.core?.settings?.maxPerDay || C.MAX_PER_DAY;
  const scope = opts.scope || (opts.reschedule === false ? 'new' : 'all');
  const load = loadByDay(s), pace = weekdayPace(s, td);
  const plan = [];
  const pick = (from) => {
    let d = from;
    for (let i = 0; i < 400; i++, d = addDays(d, 1)) if ((load[d] || 0) < dayCapacity(s, d, pace, max)) return d;
    return from;
  };
  const push = (t, from, why) => {
    if (t.due && t.due >= td) return;
    if (t.due) load[t.due] = Math.max(0, (load[t.due] || 0) - 1);
    const d = pick(from); // v9.7: o prazo do bloco não segura o da subtarefa
    load[d] = (load[d] || 0) + 1;
    plan.push({ id: t.id, text: t.text, from: t.due || null, to: d, why });
  };
  const open = openTasks(s).filter((t) => t.st !== 'wait');
  if (scope !== 'new') {
    const late = open.filter((t) => t.due && t.due < td).sort((a, b) => (!!b.prio - !!a.prio) || (parse(b).star - parse(a).star) || a.due.localeCompare(b.due) || a.ord - b.ord);
    for (const t of late) push(t, td, `atrasada ${diffDays(t.due, td)} dia(s)`);
  }
  if (scope !== 'dated') {
    const blocks = (s.quests?.blocks || []).filter((b) => b.st !== 'done' && b.st !== 'wait' && b.color !== 'black');
    for (const b of [...blocks].sort((a, b) => a.ord - b.ord)) {
      const n = nextAction(s, b);
      if (n && !n.due && n.st !== 'wait' && !plan.some((p) => p.id === n.id)) push(n, addDays(td, 1), b.title);
    }
  }
  return plan;
}
export function bossBlock(s, boss) {
  if (boss.block) return findBlock(s, boss.block) || null;
  const words = new Set(norm(boss.text));
  return (s.quests?.blocks || []).find((b) => { const w = norm(b.title); return w.length && w.every((x) => words.has(x)); }) || null;
}
/** HP = XP-base dos itens do bloco ligado; dano = o que já foi feito */
export function bossHp(s, boss) {
  const b = bossBlock(s, boss);
  if (!b) return null;
  const items = allTasks(s).filter((t) => t.block === b.id && t.st !== 'cancel');
  const total = items.reduce((a, t) => a + taskBaseXp(s, t), 0);
  const left = items.filter(isOpen).reduce((a, t) => a + taskBaseXp(s, t), 0);
  const minis = items.filter((t) => parse(t).mini);
  return { block: b, total, left, pct: total ? left / total : 1, minis: minis.length, minisDone: minis.filter((t) => t.st === 'done').length };
}
// ───────────────────────── v2: FILA DE PRAZOS (❗ prioridade e ▶ fazendo primeiro) ─────────────────────────
export function deadlineQueue(s, td = today()) {
  const open = openTasks(s);
  const rank = (t) => (t.st === 'doing' ? 0 : t.prio ? 1 : 2);
  return open.filter((t) => t.due || t.prio || t.st === 'doing')
    .sort((a, b) => rank(a) - rank(b) || (a.due || '9999') .localeCompare(b.due || '9999') || a.ord - b.ord);
}
export function migrationCandidates(s, td = today()) {
  if (!neuroOn(s, 'mig')) return [];
  const old = addDays(td, -30), far = addDays(td, 7), m = ym(td);
  return openTasks(s).filter((t) => !t.block && t.st !== 'wait' && !t.who && !t.dep && t.mig !== m
    && (!t.due || ((t.created || td) <= old && t.due > far))).sort((a, b) => (a.created || '').localeCompare(b.created || ''));
}
/** a migração deste mês ainda não foi oferecida e tem o que migrar */

// H) PAUSA DE META: o boss fica pausado até a data (no máximo 14 dias); passou a data, volta sozinho.
export const BOSS_PAUSE_MAX = 14;
export const bossPaused = (b, td = today()) => !!(b?.pause && b.pause > td && b.st !== 'done');
// C) BOSS PARADO: dias desde a última subtarefa concluída (ou desde que o boss nasceu)
export function bossIdle(s, boss, td = today()) {
  const b = bossBlock(s, boss);
  if (!b || boss.st === 'done' || boss.st === 'wait' || bossPaused(boss, td)) return 0;
  const last = allTasks(s).filter((t) => t.block === b.id && t.st === 'done' && t.doneAt).map((t) => t.doneAt).sort().at(-1);
  const from = [last, boss.pausedTo, b.created].filter(Boolean).sort().at(-1);
  return from ? Math.max(0, diffDays(from, td)) : 0;
}
export const BOSS_IDLE_DAYS = 7;
export const staleBosses = (s, td = today()) => (neuroOn(s, 'why') ? (s.quests?.bosses || []).map((b) => ({ boss: b, days: bossIdle(s, b, td) })).filter((x) => x.days >= BOSS_IDLE_DAYS).sort((a, b) => b.days - a.days) : []);
// E) TIME BOXING: remarcada 3 vezes → para empurrar de novo precisa de horário + duração (ou cancelar)
export const RESCHED_LOCK = 3;
export const reschedLocked = (s, t) => neuroOn(s, 'box') && (t?.rs || 0) >= RESCHED_LOCK;
// F) ATENÇÃO RESIDUAL: HOJE com mais tarefas que o limite (AJUSTES → máx. prazos por dia)
/** v10.14 TETO DO DIA (pedido do dono: "o app me estressa, muita coisa pra hoje"): quantas coisas cabem num dia (AJUSTES → teto do dia).
 *  Conta o que é do dia (vence hoje, atrasada ou "trabalhar nela também em" hoje); passo cuja mãe também é do dia não conta à parte.
 *  Passou do teto: o que sobra pode ir pra AMANHÃ SEM CUSTO (sem mosca). Atrasada não sai de graça. */
export const tetoBase = (s) => +s?.core?.settings?.maxPerDay || C.MAX_PER_DAY;
/** v10.18 FREIO DEPOIS DO PICO (pedido do dono: depois de um dia de pico costuma vir um tombo).
 *  Ontem rendeu PICO_X vezes o seu ritmo (e pelo menos PICO_MIN): hoje o teto desce pra FREIO_X dele e o PRIMO sugere ir com calma. */
export const PICO_X = 1.6, PICO_MIN = 15, FREIO_X = 0.7;
/** ritmo médio: feitas por dia nos últimos `dias` dias antes de `ate` (dias de viagem não contam). null = pouco histórico */
export function ritmoMedio(s, ate = today(), dias = 14) {
  const done = idx(s).doneByDay, start = s.core?.startDate || ate; let sum = 0, n = 0;
  for (let i = 1; i <= dias; i++) { const d = addDays(ate, -i); if (d < start) break; if (tripDay(s, d)) continue; sum += done[d] || 0; n++; }
  return n >= 5 ? sum / n : null;
}
export function freio(s, td = today()) {
  if (!neuroOn(s, 'freio')) return null;
  const ontem = addDays(td, -1), n = idx(s).doneByDay[ontem] || 0, media = ritmoMedio(s, ontem);
  if (!media || n < PICO_MIN || n < media * PICO_X) return null;
  const base = tetoBase(s);
  return { ontem: n, media: Math.round(media), base, teto: Math.max(2, Math.round(base * FREIO_X)) };
}
export const tetoOf = (s, td = today()) => freio(s, td)?.teto || tetoBase(s);
/** compromissos de um dia: vence nele (hoje: ou já venceu) ou "aparece no MEU DIA em" nele. Passo cuja mãe também é do dia não conta à parte. Plano 🌱 e AGUARDANDO não contam. */
export function cargaDia(s, d, td = today(), except = null) {
  const all = openTasks(s).filter((t) => t.id !== except && !waiting(s, t) && ((t.due && (d === td ? t.due <= td : t.due === d)) || (t.dias || []).includes(d)));
  const ids = new Set(all.map((t) => t.id));
  return all.filter((t) => !(t.parent && ids.has(t.parent)));
}
export const hojeCarga = (s, td = today()) => cargaDia(s, td, td);
/** v12.2 (pedido do dono: "o app impede de ter mais de 7 no mesmo dia, fala pra escolher as prioridades") */
export const SETE = 7;
/** o 1º dia (de hoje até 60 dias) com mais de SETE compromissos: { d, list } (os do dia, na ordem de prioridade) ou null */
export function diaLotado(s, td = today()) {
  // v13.1 (pedido do dono: "o app demora a responder aos toques"): antes chamava cargaDia 61 vezes (61 voltas na lista toda, a cada
  // redesenho, duas vezes). Agora uma volta só: cada tarefa cai nos dias dela e depois olha dia por dia. O resultado é o mesmo.
  const fim = addDays(td, 60), por = new Map();
  const put = (d, t) => { if (d < td || d > fim) return; if (!por.has(d)) por.set(d, []); por.get(d).push(t); };
  for (const t of openTasks(s)) {
    if (waiting(s, t)) continue;
    const ds = new Set(); if (t.due) ds.add(t.due < td ? td : t.due); for (const d of t.dias || []) ds.add(d);
    for (const d of ds) put(d, t);
  }
  for (const d of [...por.keys()].sort()) {
    const all = por.get(d); if (all.length <= SETE) continue;
    const ids = new Set(all.map((t) => t.id)), l = all.filter((t) => !(t.parent && ids.has(t.parent)));
    if (l.length > SETE) return { d, list: l.sort((a, b) => (+!!b.prio - +!!a.prio) || (+!!b.star - +!!a.star) || (+(b.due && b.due < td) - +(a.due && a.due < td)) || ((a.at || '99') < (b.at || '99') ? -1 : (a.at || '99') > (b.at || '99') ? 1 : 0) || String(a.created || a.id).localeCompare(String(b.created || b.id))) };
  }
  return null;
}
/** v10.18 PRAZO COM FOLGA: quantos compromissos o dia já tem, quantos cabem (seu ritmo naquele dia da semana, até o teto) e o 1º dia com folga a partir dele. */
export function folga(s, d, except = null, td = today()) {
  if (!d) return null;
  const pace = weekdayPace(s, td), base = tetoBase(s);
  const cap = (x) => (x === td ? Math.min(tetoOf(s, td), dayCapacity(s, x, pace, base) || 0) : dayCapacity(s, x, pace, base));
  const n = (x) => cargaDia(s, x, td, except).length;
  const nd = n(d), cd = cap(d);
  let livre = null, x = d < td ? td : d;
  for (let i = 0; i < 90; i++, x = addDays(x, 1)) if (n(x) < cap(x)) { livre = x; break; }
  return { n: nd, cap: cd, cheio: nd >= cd, livre };
}
/** v10.18 painel MEU RITMO (SOBREVIVÊNCIA): ritmo, prazos cumpridos, picos e as que mais foram remarcadas. */
export function meuRitmo(s, td = today(), dias = 28) {
  const I = idx(s), out = [];
  let ok = 0, late = 0, sem = 0;
  for (let i = 1; i <= dias; i++) { const d = addDays(td, -i); out.push([d, I.doneByDay[d] || 0]); ok += I.onTimeByDay[d] || 0; late += I.lateByDay[d] || 0; }
  for (const t of allTasks(s)) if (t.st === 'done' && t.doneAt && !t.due && t.doneAt >= addDays(td, -dias) && t.doneAt < td) sem++;
  const media = ritmoMedio(s, td, dias), media14 = ritmoMedio(s, td, 14);
  const picos = out.filter(([, n]) => media && n >= Math.max(PICO_MIN, media * PICO_X)).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const quedas = picos.map(([d]) => [d, I.doneByDay[addDays(d, 1)] || 0]);
  const pace = weekdayPace(s, td);
  const remarcadas = openTasks(s).filter((t) => (t.rs || 0) >= 2).sort((a, b) => (b.rs || 0) - (a.rs || 0)).slice(0, 6);
  return { dias, media, media14, ok, late, pct: ok + late ? Math.round((ok / (ok + late)) * 100) : null, sem, picos, quedas, pace, remarcadas, serie: out.reverse(), freio: freio(s, td) };
}
/** v10.19 NOTA DA SEMANA AUTOMÁTICA (pedido do dono: "a reflexão dá a nota sozinha pelas estatísticas da semana").
 *  Cada parte vale de 0 a 10; a nota é a média das partes que têm dado. ate = último dia que conta (o domingo do baú ou hoje). */
export const NOTA_PARTES = [['prazos', '✓ PRAZOS', 'feitas no prazo ÷ todas com prazo que você fechou'], ['habitos', '💪 HÁBITOS', 'casinhas ✓ ÷ casinhas dos dias registrados (sábado é livre)'], ['meta', '🔥 META', 'dias que bateram a meta de XP ÷ dias da semana até agora'], ['ritmo', '⚡ RITMO', 'feitas na semana ÷ o seu normal (média das 4 semanas antes)'], ['praga', '🌙 SEM PRAGA', '10 menos 2,5 por dia com TREM TRAPAIADO']];
export function notaSemana(s, ate = today()) {
  const ws = weekStart(ate), I = idx(s), td = today(), dias = [];
  for (let d = ws; d <= ate && d <= td; d = addDays(d, 1)) if (!tripDay(s, d)) dias.push(d);
  const cut = (v) => Math.max(0, Math.min(10, v)), parts = {};
  let ok = 0, late = 0; for (const d of dias) { ok += I.onTimeByDay[d] || 0; late += I.lateByDay[d] || 0; }
  parts.prazos = ok + late ? { v: cut((ok / (ok + late)) * 10), txt: `${ok} no prazo · ${late} atrasada${late === 1 ? '' : 's'}` } : null;
  const hs = (s.core?.habits || []).map((h) => h.id); let hx = 0, hn = 0, hd = 0;
  for (const d of dias) { const m = s.marks?.days?.[d]?.h || {}; if (weekday(d) === 6 || !hs.some((h) => m[h])) continue; hd++; for (const h of hs) { hn++; if (m[h] === 'x' || m[h] === '-') hx++; } }
  parts.habitos = hn ? { v: cut((hx / hn) * 10), txt: `${hx} de ${hn} casinhas em ${hd} dia${hd === 1 ? '' : 's'}` } : null;
  const passou = dias.filter((d) => d < td || (I.xpByDay[d] || 0) >= goalAt(s, d)), meta = passou.filter((d) => (I.xpByDay[d] || 0) >= goalAt(s, d)).length;
  parts.meta = passou.length ? { v: cut((meta / passou.length) * 10), txt: `${meta} de ${passou.length} dia${passou.length === 1 ? '' : 's'} na meta` } : null;
  const med = ritmoMedio(s, ws, 28), feitas = dias.reduce((a, d) => a + (I.doneByDay[d] || 0), 0);
  parts.ritmo = med && dias.length ? { v: cut((feitas / (med * dias.length)) * 10), txt: `${feitas} feitas · normal seria ${Math.round(med * dias.length)}` } : null;
  const pd = new Set((s.core?.praga?.hist || []).filter((x) => x.d >= ws && x.d <= ate).map((x) => x.d)).size;
  parts.praga = dias.length ? { v: cut(10 - pd * 2.5), txt: pd ? `${pd} dia${pd === 1 ? '' : 's'} com TREM TRAPAIADO` : 'semana limpa' } : null;
  const vs = Object.values(parts).filter(Boolean).map((x) => x.v);
  const nota = vs.length ? Math.round((vs.reduce((a, b) => a + b, 0) / vs.length) * 10) / 10 : null;
  /** notes no formato antigo do baú (1 a 10 por parte): o buff da semana (lastSunday) e o +10 por nota ≥ 8 continuam valendo */
  const notes = {}; for (const [k, nome] of NOTA_PARTES) if (parts[k]) notes[nome.replace(/^\S+\s/, '')] = Math.max(1, Math.round(parts[k].v));
  return { ws, ate, dias: dias.length, parts, nota, notes };
}
export function hojeOverflow(s, td = today()) {
  const max = tetoOf(s), hoje = hojeCarga(s, td);
  if (!neuroOn(s, 'cheio') || hoje.length <= max) return null;
  const score = (t) => (t.prio ? 400 : 0) + (parse(t).star ? 200 : 0) + (t.st === 'doing' ? 300 : 0) + (t.at ? 100 : 0) + taskXp(s, t).xp;
  const movable = hoje.filter((t) => !(t.due && t.due < td) && t.st !== 'doing').sort((a, b) => score(a) - score(b));
  return { count: hoje.length, max, extra: hoje.length - max, movable, suggest: movable.filter((t) => !t.prio).slice(0, hoje.length - max) };
}
/** v10.14 DIA DE RESPIRO (pedido do dono): 1 vez por semana, tudo de hoje que não é 🐸 SAPO nem ⭐ CHATA vai pra amanhã sem custo */
export const respiroOk = (s, td = today()) => !(s.core?.respiro || []).some((d) => weekStart(d) === weekStart(td));
export const respiroList = (s, td = today()) => hojeCarga(s, td).filter((t) => !t.prio && !parse(t).star && t.st !== 'doing');
// ───────────────────────── v6.1: ROTINA "NEURO" (sugestão, a do dono continua igual) ─────────────────────────
// Base: aulas 093 e 081 (luz natural ao acordar, comer e treinar sempre nos mesmos horários, nada pesado 3 h antes de dormir)
// e o relógio do corpo (pico de foco nas primeiras horas acordado, vale depois do almoço, segundo pico no fim da tarde).
const RT_DEEP = /SOFTWARE|PROJETO|ESTUD|CURSO/, RT_LIGHT = /STORIES|REELS|YOUTUBE|FEED|POSTAR|IG|GRAVAR/;
export function neuroRoutine(plan, hours) {
  const g = { ...plan.grid }, H = (h) => hours.find((x) => x === h);
  for (const d of ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom']) {
    // 1) luz do sol no primeiro horário do café
    for (const h of hours) { const v = g[`${d}|${h}`] || ''; if (/CAF[ÉE]/.test(v) && !/LUZ/.test(v)) { g[`${d}|${h}`] = 'LUZ DO SOL + ' + v; break; } }
    // 2) trabalho pesado no pico de foco (manhã) e o leve no vale da tarde
    const morning = ['09', '10', '11'].filter(H), after = ['14', '15'].filter(H), late = ['16', '17'].filter(H);
    const mv = morning.map((h) => g[`${d}|${h}`] || ''), deep = [...after, ...late].map((h) => g[`${d}|${h}`] || '').find((v) => RT_DEEP.test(v));
    if (deep && mv.length && mv.every((v) => RT_LIGHT.test(v) || !v)) {
      const light = mv.find(Boolean) || '';
      morning.forEach((h) => { g[`${d}|${h}`] = deep; });
      after.forEach((h) => { if (RT_DEEP.test(g[`${d}|${h}`] || '')) g[`${d}|${h}`] = light; });
    }
    // 3) jantar sempre no mesmo horário (o relógio do fígado agradece)
    if (H('20') && /DESCANSO/.test(g[`${d}|20`] || '')) g[`${d}|20`] = 'JANTAR LEVE';
  }
  return { name: 'NEURO', grid: g };
}
