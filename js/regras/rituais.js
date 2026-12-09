// REGRAS — RITUAIS: próximas datas, plano, status, revisado e XP dos rituais.
import { addDays, diffDays, weekday, today } from '../util.js';
import { C, COR_KEYS, corOf, windows, findBlock, isOpen } from './base.js';

// ───────────────────────── RITUAIS ─────────────────────────
export function ritualNext(r, td = today()) {
  if (r.every) return r.last ? addDays(r.last, r.every) : td;
  // v9.4 (pedido do dono): toda TERÇA, todo DOMINGO… (r.wd = dias da semana, 0 = domingo) e todo dia 5 e 15 (r.doms)
  if (r.wd?.length) { let d = r.last ? addDays(r.last, 1) : td; for (let i = 0; i < 14; i++, d = addDays(d, 1)) if (r.wd.includes(weekday(d))) return d; return null; }
  if (r.doms?.length) {
    let d = r.last ? addDays(r.last, 1) : td;
    for (let i = 0; i < 70; i++, d = addDays(d, 1)) { const day = +d.slice(8), last = new Date(+d.slice(0, 4), +d.slice(5, 7), 0).getDate(); /* dia 31 em mês de 30 = dia 30 */ if (r.doms.some((x) => Math.min(x, last) === day)) return d; }
    return null;
  }
  if (r.dom) {
    const base = r.last ? addDays(r.last, 1) : td;
    let y = +base.slice(0, 4), m = +base.slice(5, 7);
    const mk = () => `${y}-${String(m).padStart(2, '0')}-${String(Math.min(r.dom, 28)).padStart(2, '0')}`;
    let d = mk();
    if (d < base) { m++; if (m > 12) { m = 1; y++; } d = mk(); }
    return d;
  }
  return null;
}
/** dia que VOCÊ marcou pra fazer o ritual (ex.: SPA no sábado). Vale no lugar do aviso automático até você fazer. */
export const ritualPlan = (r) => (r.plan && (!r.last || r.plan > r.last) ? r.plan : null);
/** rituais por dia numa janela (pra AGENDA e linha do tempo): o dia marcado ou o próximo aviso, mais as repetições seguintes. Atrasado aparece em hoje. */
export function ritualDates(s, from, n, td = today()) {
  const end = addDays(from, n - 1), out = {};
  for (const r of s.core?.rituals || []) {
    let d = ritualPlan(r) || ritualNext(r, td);
    if (!d) continue;
    if (d < td) d = td;
    for (let guard = 0; d <= end && guard < 60; guard++) {
      if (d >= from) (out[d] ||= []).push(r);
      d = r.every ? addDays(d, r.every) : ritualNext({ ...r, last: d }, d);
      if (!d) break;
    }
  }
  return out;
}
export function ritualStatus(r, td = today()) {
  const plan = ritualPlan(r), next = plan || ritualNext(r, td);
  if (!next) return { next: null, left: null, label: 'SEM FREQUÊNCIA', tone: 'muted' };
  const left = diffDays(td, next);
  // v9.9 (pedido do dono: "um padrão só"): ATRASADO Nd · HOJE · AMANHÃ · EM Nd, igual pra todo ritual (📅 = dia marcado por você)
  const when = left === 0 ? 'HOJE' : left === 1 ? 'AMANHÃ' : `EM ${left}d`;
  if (left < 0) return { next, left, plan, label: `⚠ ATRASADO ${-left}d`, tone: 'bad' };
  if (plan && left > 0) return { next, left, plan, label: `📅 ${when}`, tone: 'good' };
  return { next, left, plan, label: when, tone: left <= 1 ? 'warn' : left <= 2 ? 'warn' : 'good' };
}
/** v9.9 (pedido do dono): o selo 👁 REVISADO vale 2 dias (era 24 h) */
export const REV_MS = 2 * 864e5;
export const reviewed = (b, now = Date.now()) => !!b?.rev && now - b.rev < REV_MS;
/** lista do QUESTS marcada como revisada nos últimos 2 dias (core.rev = { hoje: hora, amanha: hora… }) */
export const listReviewed = (s, k, now = Date.now()) => reviewed({ rev: s.core?.rev?.[k] }, now);
/** os blocos de uma aba do QUESTS: 'bd', 'tr', 'cap', 'gs' (sem os guardados em janelas do dono) ou 'w:<id>' (janela do dono) */
export const tabBlocks = (s, k) => { const ws = new Set(windows(s).map((w) => w.id)); return (s.quests?.blocks || []).filter((b) => (k.startsWith('w:') ? b.win === k.slice(2) : b.group === k && !ws.has(b.win))); };
/** aba toda revisada: todas as listas com tarefa aberta, ou todos os blocos ativos (não fechados nem parados) */
export function tabReviewed(s, k) {
  if (k === 'boss') { const bl = (s.quests?.bosses || []).filter((b) => b.st !== 'done').map((b) => findBlock(s, b.block)).filter(Boolean); return bl.length > 0 && bl.every((b) => reviewed(b)); } // v10: BOSSES também fica verde quando todos estão revisados
  if (k === 'listas') { const ks = COR_KEYS.filter((a) => a !== 'parado' && (s.quests?.tasks || []).some((t) => !t.block && isOpen(t) && corOf(s, t) === a)); return ks.length > 0 && ks.every((a) => listReviewed(s, a)); }
  const bl = tabBlocks(s, k).filter((b) => b.st !== 'done' && b.color !== 'black');
  return bl.length > 0 && bl.every((b) => reviewed(b));
}
export const ritualXp = (r) => (r.type === 'pessoa' ? C.RIT_PESSOA : C.RIT_OUTRO);
