// AÇÕES — RITUAIS, HÁBITOS e ROTINA.
import { S } from '../store.js';
import * as R from '../rules.js';
import { uid, today, addDays } from '../util.js';
import { commit } from './nucleo.js';
import { RIT_MARKS } from './tarefas.js';

// ───────────────────────── HÁBITOS ─────────────────────────
function recomputeHabitXp(from) {
  const td = today();
  S._epoch++;
  for (let d = from, i = 0; d <= td && i < 4; d = addDays(d, 1), i++) {
    const day = S.marks.days[d];
    if (!day) continue;
    day.xp = R.habitXpForDay(S, d);
    if (!Object.keys(day.h || {}).length && !day.xp) delete S.marks.days[d];
  }
}
export function cycleHabit(d, hid, at) {
  return commit(['marks'], () => {
    S.marks.days[d] ||= { h: {}, xp: 0 };
    const h = S.marks.days[d].h;
    const cur = h[hid] || '';
    const next = hid === 'rd' ? (cur ? '' : 'x') : cur === '' ? 'x' : cur === 'x' ? '-' : '';
    if (next) h[hid] = next; else delete h[hid];
    recomputeHabitXp(d);
  }, { at });
}
export function setHabit(d, hid, val) {
  return commit(['marks'], () => {
    S.marks.days[d] ||= { h: {}, xp: 0 };
    if (val) S.marks.days[d].h[hid] = val; else delete S.marks.days[d].h[hid];
    recomputeHabitXp(d);
    if (val === 'x') return { feedback: { habit: hid } }; // v9.9: a vila comenta (vila.js)
  });
}
export function updateHabits(list) {
  commit(['core'], () => { S.core.habits = list; });
}
// ───────────────────────── RITUAIS ─────────────────────────
export function ritualDone(rid, at) {
  const r = S.core.rituals.find((x) => x.id === rid);
  if (!r) return;
  return commit(['core'], () => {
    const td = today();
    if (r.last === td) return { msg: 'Já marcado hoje.' };
    S.core.ritualLog.push({ id: uid('rl'), rid, date: td, h: new Date().getHours(), xp: R.ritualXp(r), prevLast: r.last || null, ...(r.sd?.length ? { sd: r.sd } : {}), prev: { plan: r.plan, rs: r.rs, lambeBase: r.lambeBase } }); // v10.13: o ↺ devolve o dia marcado e as moscas
    r.last = td;
    delete r.sd; // v10.13: os passos zeram pra próxima vez
    delete r.plan; // feito: o dia marcado já cumpriu o papel
    delete r.rs; delete r.lambeBase; // v9.5: fez = as moscas vão embora
    return { feedback: { ritual: r.name } }; // v10.8: a vila comenta (vila.js)
  }, { at });
}
export function ritualUndo(rid) {
  const r = S.core.rituals.find((x) => x.id === rid);
  if (!r) return;
  return commit(['core'], () => {
    const i = S.core.ritualLog.findLastIndex((l) => l.rid === rid && l.date === today());
    if (i < 0) return;
    r.last = 'prevLast' in S.core.ritualLog[i] ? S.core.ritualLog[i].prevLast : r.last; // v10.13: nunca feito antes = volta a nunca feito (o ?? deixava "feito hoje")
    if (S.core.ritualLog[i].sd) r.sd = S.core.ritualLog[i].sd; // os passos marcados voltam
    for (const [k, v] of Object.entries(S.core.ritualLog[i].prev || {})) if (v != null) r[k] = v;
    S.core.ritualLog.splice(i, 1);
  });
}
export function saveRitual(data) {
  return commit(['core'], () => {
    const clean = { type: data.type, name: String(data.name || '').trim(), notes: data.notes || '' };
    // v9.4: três jeitos de repetir: a cada N dias · dias da semana (wd) · dias do mês (doms, ex.: 5 e 15)
    if (data.mode === 'dom') { const ds = String(data.doms ?? data.dom ?? '').split(/[^0-9]+/).map(Number).filter((x) => x >= 1 && x <= 31); clean.doms = [...new Set(ds.length ? ds : [1])].sort((a, b) => a - b); }
    else if (data.mode === 'wd') { const w = (data.wd || []).map(Number).filter((x) => x >= 0 && x <= 6); clean.wd = w.length ? [...new Set(w)] : [1]; }
    else clean.every = Math.max(1, +data.every || 7);
    if (!clean.name) return;
    const r = data.id && S.core.rituals.find((x) => x.id === data.id);
    if (data.marks) { const tgt = r || clean; for (const k of RIT_MARKS) { if (data.marks[k]) tgt[k] = true; else delete tgt[k]; } } // v10.8: marcadores nos rituais
    // v10.13 (pedido do dono): RITUAL COM PASSOS: uma lista que zera toda vez que o ritual é feito (r.steps; marcados em r.sd)
    if (data.steps) { const old = r?.steps || [], ls = data.steps.map((x) => String(x).replace(/^\s*(↳|>|-|\*|☐|☑)\s*/, '').trim()).filter(Boolean).slice(0, 15);
      const st = ls.map((text) => ({ id: old.find((o) => o.text === text)?.id || uid('rs'), text })); (r || clean).steps = st;
      if (!st.length) delete (r || clean).steps; if (r?.sd) r.sd = r.sd.filter((id) => st.some((x) => x.id === id)); }
    if (r) { delete r.every; delete r.dom; delete r.doms; delete r.wd; Object.assign(r, clean); if (data.last !== undefined) r.last = data.last || null; if (data.plan !== undefined) { if (data.plan) r.plan = data.plan; else delete r.plan; } }
    else S.core.rituals.push({ id: uid('r'), ...clean, last: data.last || null, ...(data.plan ? { plan: data.plan } : {}) });
  });
}
/** v10.19 MELHORES DATAS: troca só a frequência do ritual pela sugerida ({ every } | { wd } | { doms }) */
export function setRitualRepete(id, sug) {
  const r = S.core.rituals.find((x) => x.id === id);
  const t = !r && (S.quests.tasks.find((x) => x.id === id && x.cycle) || S.quests.tasks.find((x) => x.ritFrom === id && x.cycle));
  if (t && sug) return commit(['quests'], () => { // v12: o ritual agora é uma tarefa 🔁: muda o "repete" dela
    t.volta = sug.wd?.length ? { wd: [...sug.wd] } : sug.doms?.length ? { doms: [...sug.doms] } : { every: Math.max(1, +sug.every || 7) };
    return { msg: `🔁 ${String(t.text).replace(/\s*\(\d+\s*XP\)/i, '')}: agora ${R.ritualRepete(t.volta)}. ↩ desfaz.` };
  });
  if (!r || !sug) return;
  return commit(['core'], () => {
    delete r.every; delete r.dom; delete r.doms; delete r.wd;
    if (sug.wd?.length) r.wd = [...sug.wd]; else if (sug.doms?.length) r.doms = [...sug.doms]; else r.every = Math.max(1, +sug.every || 7);
    return { msg: `🔁 ${r.name}: agora ${R.ritualRepete(r)}. ↩ desfaz.` };
  });
}
/** marca (ou limpa) o dia em que você vai fazer o ritual */
/** v10.13: marca/desmarca um passo do ritual (zera quando o ritual é feito) */
export function ritualStep(rid, sid) {
  const r = S.core.rituals.find((x) => x.id === rid);
  if (!r || !r.steps?.some((x) => x.id === sid)) return;
  return commit(['core'], () => {
    const sd = new Set(r.sd || []); sd.has(sid) ? sd.delete(sid) : sd.add(sid);
    r.sd = [...sd]; if (!r.sd.length) delete r.sd;
    const all = r.steps.every((x) => sd.has(x.id));
    return { msg: all ? `🔁 ${r.name}: todos os passos feitos! Toque ✓ FIZ pra fechar o ritual.` : '', feedback: all ? { ritualSteps: r.name } : undefined };
  }, { label: 'passo do ritual' });
}
/** v10.13 (pedido do dono): o ritual também ocupa mais de uma hora no MEU DIA (r.horas = as horas a mais, além de r.at) */
export function setRitualHoras(id, horas) {
  const r = S.core.rituals.find((x) => x.id === id);
  if (!r) return;
  return commit(['core'], () => { const hs = [...new Set((horas || []).filter((h) => h && h !== r.at))].sort(); if (hs.length) r.horas = hs; else delete r.horas; });
}
/** v9.1: o horário do ritual (aparece no MEU DIA, na hora certa, todo dia que ele cair). '' tira */
export function setRitualAt(id, at) {
  const r = S.core.rituals.find((x) => x.id === id);
  if (!r) return;
  return commit(['core'], () => { if (at) { r.at = at; if (r.horas) { r.horas = r.horas.filter((h) => h !== at); if (!r.horas.length) delete r.horas; } } else { delete r.at; delete r.horas; } });
}
export function planRitual(id, date) {
  const r = S.core.rituals.find((x) => x.id === id);
  if (!r) return;
  const before = R.ritualStatus(r).next; // v9.5: empurrar o ritual pra depois junta uma mosca (zera quando faz)
  return commit(['core'], () => { if (date && before && date > before) r.rs = (r.rs || 0) + 1; if (date) r.plan = date; else delete r.plan; return { msg: !date ? `${r.name}: dia desmarcado.` : R.ritPush(r) >= R.LAMBE_RS ? `🐺 ${r.name}: ${r.rs}º adiamento. O LAMBEHOMI marcou esse ritual: se atrasar, vem a PRAGA.` : `📅 ${r.name}: marcado.` }; });
}
export function deleteRitual(id) {
  commit(['core'], () => { S.core.rituals = S.core.rituals.filter((r) => r.id !== id); });
}
export function setRoutineCell(plan, key, text) {
  return commit(['core'], () => {
    const g = S.core.routine.plans[plan].grid;
    text = String(text || '').split(/\s*\+\s*/).map((x) => x.trim()).filter(Boolean).join(' + '); // v10.8: várias atividades na mesma hora = "A + B"
    if (text) g[key] = text.toUpperCase(); else delete g[key];
  });
}
export function setRoutineList(kind, list) {
  return commit(['core'], () => { S.core.routine[kind] = list.map((x) => x.trim().toUpperCase()).filter(Boolean); });
}
// ───── v10.9 MONTAR A ROTINA COM LIBERDADE (pedido do dono) ─────
const rpUp = (x) => String(x || '').trim().toUpperCase();
const rotSplit = (v) => String(v || '').split(/\s*\+\s*/).map((x) => x.trim()).filter(Boolean);
/** renomear um balão de ATIVIDADES/CONTROLE sem excluir: o nome novo vale também em todas as horas de todas as rotinas */
export function renameRoutineItem(kind, i, name) {
  const r = S.core.routine, list = r?.[kind], old = list?.[i], nu = rpUp(name).slice(0, 40);
  if (old == null || !nu || nu === old) return null;
  return commit(['core'], () => {
    let n = 0;
    r[kind] = list.map((x, j) => (j === +i ? nu : x)).filter((x, j, a) => a.indexOf(x) === j);
    for (const p of r.plans || []) for (const [k, v] of Object.entries(p.grid)) {
      const ps = rotSplit(v); if (!ps.some((x) => x.toUpperCase() === old)) continue;
      p.grid[k] = [...new Set(ps.map((x) => (x.toUpperCase() === old ? nu : x.toUpperCase())))].join(' + '); n++;
    }
    return { cells: n };
  });
}
/** soltar/pôr vários balões numa hora: junta com o que já tem ("A + B"), sem repetir */
export function joinRoutineCell(plan, key, parts) {
  const g = S.core.routine?.plans?.[plan]?.grid; if (!g) return null;
  const cur = rotSplit(g[key]).map(rpUp), add = parts.map(rpUp).filter((x) => x && !cur.includes(x));
  if (!add.length) return null;
  return commit(['core'], () => { g[key] = [...cur, ...add].join(' + '); });
}
/** copiar balões pra uma lista (ATIVIDADES ↔ CONTROLE, ou de uma hora da tabela pra lista) */
export function routineListAdd(kind, values) {
  const r = S.core.routine, list = r?.[kind] || [], add = [...new Set(values.map(rpUp).filter((x) => x && !list.includes(x)))];
  if (!add.length) return null;
  return commit(['core'], () => { r[kind] = [...list, ...add]; return { n: add.length }; });
}
/** mudar a ordem dentro da mesma lista (arrastar um balão pra antes de outro) */
export function routineListMove(kind, from, to) {
  const list = [...(S.core.routine?.[kind] || [])]; from = +from; to = +to;
  if (!list[from] || from === to) return null;
  const [x] = list.splice(from, 1); list.splice(to > from ? to - 1 : to, 0, x);
  return commit(['core'], () => { S.core.routine[kind] = list; });
}
/** 📥 COLAR ROTINA: um arquivo só de rotina vira um plano NOVO (nada mais muda). Horários que faltam entram; atividades novas vão pra lista. */
export function importRoutinePlan(data, { body = false } = {}) {
  const r = S.core.routine; if (!r || !data?.grid) return { error: 'Arquivo sem rotina.' };
  let name = rpUp(data.name || 'NOVA').slice(0, 20), n = 2;
  while (r.plans.some((p) => p.name === name)) name = `${rpUp(data.name || 'NOVA').slice(0, 17)} ${n++}`;
  const norm = (h) => { const m = /^(\d{1,2})(?::?(\d{2}))?$/.exec(String(h).trim()); if (!m || +m[1] > 23 || +(m[2] || 0) > 59) return null; return m[2] && m[2] !== '00' ? `${m[1].padStart(2, '0')}:${m[2]}` : m[1].padStart(2, '0'); };
  const DAYS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'], grid = {}, hours = new Set(r.hours);
  for (const [k, v] of Object.entries(data.grid)) {
    const [d, h0] = String(k).split('|'), h = norm(h0), txt = rotSplit(v).map(rpUp).join(' + ');
    if (!DAYS.includes(d) || !h || !txt) continue;
    grid[`${d}|${h}`] = txt.slice(0, 120); hours.add(h);
  }
  if (!Object.keys(grid).length) return { error: 'A rotina do arquivo está vazia.' };
  const used = new Set(r.plans.flatMap((p) => Object.values(p.grid || {}).flatMap(rotSplit))); // o que você já usa nas suas rotinas não vira balão novo (não enche a lista)
  const acts = [...new Set(Object.values(grid).flatMap(rotSplit))].filter((x) => !used.has(x));
  return commit(['core'], () => {
    r.hours = [...hours].sort((a, b) => a.localeCompare(b));
    r.plans.push({ name, grid });
    r.atividades = [...(r.atividades || []), ...acts.filter((x) => !(r.atividades || []).includes(x))];
    if (body && (data.wake || data.bed)) { S.core.settings ||= {}; S.core.settings.neuro = { ...(S.core.settings.neuro || {}), ...(data.wake ? { wake: data.wake } : {}), ...(data.bed ? { bed: data.bed } : {}) }; }
    return { i: r.plans.length - 1, name };
  });
}
export function setRoutinePlan(i) {
  return commit(['core'], () => { S.core.routine.active = i; });
}
/** v10.2 (pedido do dono): criar, renomear e excluir rotinas (CEDO, NEURO, TARDE…). Nova = em branco ou cópia da que está aberta. */
export function addRoutinePlan(name, copyFrom = null) {
  name = String(name || '').trim().toUpperCase().slice(0, 20);
  if (!name) return { error: 'Dê um nome pra rotina.' };
  if ((S.core.routine?.plans || []).some((p) => p.name === name)) return { error: 'Já existe uma rotina com esse nome.' };
  return commit(['core'], () => { const src = copyFrom != null ? S.core.routine.plans[copyFrom] : null; S.core.routine.plans.push({ name, grid: src ? { ...src.grid } : {} }); return { i: S.core.routine.plans.length - 1 }; });
}
export function renameRoutinePlan(i, name) {
  name = String(name || '').trim().toUpperCase().slice(0, 20);
  const p = S.core.routine?.plans?.[i]; if (!p || !name) return;
  return commit(['core'], () => { p.name = name; });
}
export function delRoutinePlan(i) {
  const r = S.core.routine; if (!r?.plans?.[i]) return;
  if (r.plans.length <= 1) return { error: 'Precisa sobrar pelo menos uma rotina.' };
  return commit(['core'], () => { r.plans.splice(i, 1); if (r.active === i) r.active = 0; else if (r.active > i) r.active--; return { msg: '🗑 Rotina apagada. ↩ desfaz.' }; });
}
/** v6: horários da ROTINA editáveis ("07", "07:30"…), sempre em ordem */
export function setRoutineHours(list) {
  const norm = (h) => { const m = /^(\d{1,2})(?::?(\d{2}))?$/.exec(String(h).trim()); if (!m || +m[1] > 23 || +(m[2] || 0) > 59) return null; return m[2] && m[2] !== '00' ? `${m[1].padStart(2, '0')}:${m[2]}` : m[1].padStart(2, '0'); };
  const hs = [...new Set(list.map(norm).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  if (!hs.length) return;
  return commit(['core'], () => { S.core.routine.hours = hs; });
}
export function addNeuroRoutine() {
  const r = S.core.routine;
  if (!r?.plans?.length || r.plans.some((p) => p.name === 'NEURO')) return;
  return commit(['core'], () => { r.plans.push(R.neuroRoutine(r.plans[r.active ?? 0], r.hours)); });
}
export function initRoutine() {
  return commit(['core'], () => { S.core.routine = { plans: [{ name: 'PRINCIPAL', grid: {} }], active: 0, hours: Array.from({ length: 19 }, (_, i) => String(i + 5).padStart(2, '0')), atividades: [], controle: [] }; });
}
