// REGRAS — RITUAIS: próximas datas, plano, status, revisado e XP dos rituais.
import { addDays, diffDays, weekday, today } from '../util.js';
import { C, COR_KEYS, corOf, windows, findBlock, isOpen, ritualRepete } from './base.js';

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
/** v10.19 MELHORES DATAS (pedido do dono: "ajustar as datas dos rituais pra minha rotina, pela média de quando eu faço").
 *  Olha as últimas vezes que você FEZ (ritualLog): o espaço de verdade entre elas, o dia da semana e o dia do mês que mais aparecem.
 *  Devolve null com menos de 3 vezes; { igual: true } quando a regra atual já bate com o que você faz. */
export const RIT_SUG_MIN = 4;
export function ritualSugestao(s, r, td = today(), extra = []) {
  const ds = [...new Set([...(s.core?.ritualLog || []).filter((l) => l.rid === r.id).map((l) => l.date), ...extra].filter((d) => d && d >= addDays(td, -240)))].sort().slice(-12);
  if (ds.length < RIT_SUG_MIN) return null;
  // espaço médio de verdade entre as vezes (o maior buraco sai: férias e esquecimentos não puxam a média)
  const gaps = ds.slice(1).map((d, i) => diffDays(ds[i], d)).filter((g) => g > 0).sort((a, b) => a - b), usa = gaps.length >= 4 ? gaps.slice(0, -1) : gaps;
  const media = usa.reduce((a, b) => a + b, 0) / usa.length, per = Math.max(1, Math.round(media));
  const wdc = [0, 0, 0, 0, 0, 0, 0]; for (const d of ds) wdc[weekday(d)]++;
  const wds = wdc.map((n, w) => [w, n]).sort((a, b) => b[1] - a[1]), share = (ws) => ws.reduce((a, w) => a + wdc[w], 0) / ds.length;
  const porSemana = Math.max(1, Math.min(6, Math.round(7 / media))), topo = (k, min = 2) => wds.slice(0, k).filter(([, n]) => n >= min).map(([w]) => w).sort((a, b) => a - b);
  let sug; // respeita o jeito de repetir que você escolheu; só muda de jeito quando o padrão é forte
  if (r.wd?.length) sug = media >= 10 ? { every: per } : { wd: topo(porSemana, 1) };
  else if (r.doms?.length || r.dom) { const dm = ds.map((d) => +d.slice(8)).sort((a, b) => a - b); sug = media >= 20 ? { doms: [dm[Math.floor(dm.length / 2)]] } : { every: per }; }
  else sug = media <= 8 && porSemana <= 2 && topo(porSemana).length === porSemana && share(topo(porSemana)) >= 0.75 ? { wd: topo(porSemana) } : { every: per };
  const cur = r.wd?.length ? { wd: [...r.wd].sort((a, b) => a - b) } : r.doms?.length ? { doms: r.doms } : r.dom ? { doms: [r.dom] } : { every: r.every || 7 };
  const igual = JSON.stringify(cur) === JSON.stringify(sug) || (sug.every != null && cur.every != null && Math.abs(sug.every - cur.every) <= Math.max(1, cur.every * 0.2));
  return { n: ds.length, media: Math.round(media * 10) / 10, wdTop: wds[0][1] > 1 ? wds[0][0] : null, sug, igual, txt: ritualRepete(sug), atual: ritualRepete(r) };
}
/** v12: os RITUAIS agora são tarefas 🔁 COBRADAS. Cada uma vira um "ritual de leitura" ({ id, name, every|wd|doms, tarefa }) pro MELHORES DATAS e o relatório: as datas vêm das rodadas e do histórico do ritual antigo (ritFrom) */
export function ritTarefas(s) {
  return (s.quests?.tasks || []).filter((t) => t.cycle && t.cobra && !t.parent && t.st !== 'done' && t.st !== 'cancel')
    .map((t) => ({ id: t.ritFrom || t.id, name: String(t.text || '').replace(/\s*\(\d+\s*XP\)/i, ''), ...(t.volta || { every: 7 }), tarefa: t.id, extra: (t.rounds || []).map((x) => x.doneAt) }));
}
export const ritSugestaoT = (s, r, td = today()) => ritualSugestao(s, r, td, r.extra || []);
/** dia que VOCÊ marcou pra fazer o ritual (ex.: SPA no sábado). Vale no lugar do aviso automático até você fazer. */
export const ritualPlan = (r) => (r.plan && (!r.last || r.plan > r.last) ? r.plan : null);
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
