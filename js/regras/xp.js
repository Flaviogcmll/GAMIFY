// REGRAS — XP e FERRO: índice do que foi feito, XP de tarefas e blocos, totais, loja, preços, loot, combo e álbum.
import { addDays, diffDays, weekday, weekStart, range, hash, today } from '../util.js';
import { C, cache, parse, allTasks, allBlocks, completions, idx, tasksDoneOn, levelInfo, findBlock, overdueTasks, tripDay, ladderSteps, goalAt, dailyGoal } from './base.js';
import { praga } from './praga.js';
import { habitIds, registered, totalX, streak, isPerfect, eventOfDay, offerOfDay, dayStatus } from './habitos.js';

// ───────────────────────── XP DE TAREFAS ─────────────────────────
/** v10.2 (pedido do dono): o nome do bloco na tela, sem o "(NXP)" do XP fixo (o XP já aparece no lugar de sempre) */
export const blockName = (b) => String(b?.title || '').replace(/\s*\(\s*\d+\s*XP\s*\)/i, '').trim();
export function groupOf(s, t) {
  if (t.group) return t.group;
  if (t.block) return findBlock(s, t.block)?.group || null;
  return null;
}
export function taskBaseXp(s, t) {
  const p = parse(t);
  if (p.xpFix != null) return p.xpFix;
  // v10.1 (pedido do dono): bloco com XP FIXO ("APP (10XP)") vale só ele: as tarefas de dentro não dão XP (menos o boss, que usa as tarefas como vida)
  if (t.block) { const b = findBlock(s, t.block); if (b && b.group !== 'bs' && parse(b).xpFix != null) return 0; }
  if (t.parent && (s.quests?.tasks || []).find((x) => x.id === t.parent)?.cycle) return 0; // v12: passo de 🔁 ritual não dá XP (a rodada inteira dá)
  if (p.mini) return C.XP_MINI; // v10.7: um passo pode ser mini-boss (o ⚔ vale mais que o ↳)
  if (p.step) return C.XP_STEP;
  if (p.home) return C.XP_HOME;
  return t.area === 'block' ? C.XP_SUB : C.XP_LIST;
}
/** XP que a tarefa dá se for concluída no dia `d` (com explicação). */
export function taskXp(s, t, d = today()) {
  const p = parse(t), g = groupOf(s, t), ev = eventOfDay(s, d);
  const base = taskBaseXp(s, t);
  const parts = [];
  let m = 1, onTime = false, early = false;
  if (p.star) { const k = ev?.type === 'star' ? 3 : C.M_STAR; m *= k; parts.push(`⭐ x${k}`); }
  if (t.due) {
    const diff = diffDays(d, t.due);
    onTime = diff >= 0;
    early = diff >= 2 && !(t.cycle && t.cobra); // v12: ritual 🔁 cobrado volta a contar do dia feito: adiantar não vale 🐦 x2 (senão dava pra farmar)
  }
  if (early) { const k = ev?.type === 'early' ? 3 : C.M_EARLY; m *= k; parts.push(`🐦 x${k}`); }
  else if (onTime) { m *= C.M_ONTIME; parts.push('📅 x1,5'); }
  else if (t.due && (s.core?.rests || []).includes(d)) parts.push('🏕 dia de descanso: sem multa de atraso');
  else if (t.due && tripDay(s, d)) parts.push('✈ viagem: sem multa de atraso');
  else if (t.due) { const k = Math.max(C.LATE_MIN, 1 - C.LATE_DAY * -diffDays(d, t.due)); m *= k; parts.push(`⏰ atraso −${Math.round((1 - k) * 100)}%`); }
  const money = p.money || g === 'tr' || g === 'cap';
  if (money) {
    if (g === 'tr' && dayStatus(s, d).has('sobrecarga')) parts.push('🧱 sem 💰');
    else { const k = ev?.type === 'money' ? 2 : C.M_MONEY; m *= k; parts.push(`💰 x${String(k).replace('.', ',')}`); }
  }
  if (p.mini && ev?.type === 'mini') { m *= 2; parts.push('⚔ x2'); }
  if ((s.core?.weekly?.[weekStart(d)] || []).includes(t.id)) { m *= 1.5; parts.push('📌 missão da semana x1,5'); }
  if (t.block && s.core?.wboss?.[weekStart(d)] === t.block) { m *= WBOSS_MULT; parts.push('👹 boss da semana x1,5'); } // v10.14
  if (d === today()) { const pg = praga(s, d); if (pg.mult < 1 && !pg.list.some((x) => x.id === t.id)) { m *= pg.mult; parts.push(`🐛 TREM TRAPAIADO −${Math.round((1 - pg.mult) * 100)}%`); } }
  const tm = dayStatus(s, d).taskMult;
  if (tm !== 1) { m *= tm; parts.push(`${tm > 1 ? '✨' : '⚠'} status ${tm > 1 ? '+' : ''}${Math.round((tm - 1) * 100)}%`); }
  return { xp: Math.round(base * m), base, onTime, early, parts };
}
export function blockXp(b) {
  const p = parse(b);
  if (p.xpFix != null) return p.xpFix;
  if (p.goal) return C.XP_GOAL;
  return C.XP_BLOCK[b.group] ?? 100;
}
// ───────────────────────── TOTAIS ─────────────────────────
/** v12.1 (pedido do dono: "pra incentivar a gastar e não guardar"): toda segunda o saldo da FEIRA zera. POUPA (20%) passa pra semana nova.
 *  O XP GANHO (nível, capítulo) não muda: só o saldo de gastar. Dívida (saldo negativo) não some. */
export const POUPA = 0.2;
export function totals(s) {
  const c = cache(s);
  if (c.totals) return c.totals;
  let earned = 0;
  const ix = idx(s), from = s.core?.season?.from || '';
  // v5.16 (1A) NOVO CAPÍTULO: XP, nível e tickets contam a partir do começo do capítulo. Gold, compras, conquistas e histórico ficam.
  for (const [d, v] of Object.entries(ix.xpByDay)) if (!from || d >= from) earned += v;
  for (const a of s.core?.adjust || []) if (!from || (a.date || '') >= from) earned += a.xp || 0;
  const buys = s.loja?.purchases || [];
  const spent = buys.reduce((a, p) => a + (!from || (p.date || '') >= from ? p.xp || 0 : 0), 0) - (s.core?.season?.spentMinus || 0)
    + (s.core?.zera?.log || []).reduce((a, z) => a + (!from || z.d >= from ? z.xp || 0 : 0), 0); // v12.1: o saldo da FEIRA zera toda segunda (fica a POUPANÇA)
  earned -= s.core?.season?.minus || 0; // o XP do próprio dia, ganho antes de apertar NOVO CAPÍTULO, fica no capítulo velho
  const goldIn = (s.loja?.goldIn || []).reduce((a, g) => a + (+g.amount || 0), 0);
  const goldOut = buys.reduce((a, p) => a + (+p.gold || 0), 0);
  const lv = levelInfo(earned);
  const st = stats(s);
  const lootTickets = (s.core?.bonus || []).reduce((a, b) => a + (!from || (b.date || '') >= from ? b.tickets || 0 : 0), 0);
  const bossDone = from ? (s.quests?.bosses || []).filter((b) => b.st === 'done' && (b.doneAt || '') >= from).length : st.bossDone;
  const onTime = from ? ix.comps.filter((c) => c.onTime && (c.doneAt || '') >= from).length : st.onTime;
  const ticketsEarned = (s.core?.season?.tickets || 0) + lv.level - 1 + bossDone + Math.floor(onTime / 10) + lootTickets;
  const ticketsSpent = buys.reduce((a, p) => a + (!from || (p.date || '') >= from ? p.tickets || 0 : 0), 0);
  return (c.totals = {
    earned, spent, balance: earned - spent, goldIn, goldOut, gold: goldIn - goldOut - (s.core?.season?.goldMinus || 0), // v8.3: RECOMEÇO (zerar sem capítulo novo) também zera o gold
    tickets: ticketsEarned - ticketsSpent, ticketsEarned, ...lv,
  });
}
export function xpBetween(s, from, to) {
  let n = 0;
  for (const [d, v] of Object.entries(idx(s).xpByDay)) if (d >= from && d <= to) n += v;
  return n;
}
// ───────────────────────── ESTATÍSTICAS + CONQUISTAS ─────────────────────────
export function stats(s) {
  const c = cache(s);
  if (c.stats) return c.stats;
  const done = idx(s).comps;
  const days = Object.keys(s.marks?.days || {}).sort();
  const regDays = days.filter((d) => registered(s, d));
  const blocks = allBlocks(s).filter((b) => b.st === 'done' && !b.canceled); // v11.1: cancelado não conta como fechado (v11.3, pedido do dono: o EXPLODIDO conta, ele é concluído)
  const weeks = Object.values(s.core?.weeks || {});
  const rituals = [...(s.core?.rituals || []), ...(s.core?.ritualsFundidos || [])]; // v12: os antigos (fundidos) continuam valendo no histórico
  const pessoa = new Set(rituals.filter((r) => r.type === 'pessoa').map((r) => r.id));
  let perfectRun = 0, run = 0, legendaryDay = 0, prev = null;
  for (const d of regDays) {
    if (isPerfect(s, d)) {
      run = prev && diffDays(prev, d) === 1 && isPerfect(s, prev) ? run + 1 : 1;
      perfectRun = Math.max(perfectRun, run);
      if (tasksDoneOn(s, d) >= 3) legendaryDay = 1;
    }
    prev = d;
  }
  const maxDone = Math.max(0, ...Object.values(idx(s).doneByDay));
  const td = today();
  let noPoison = 0;
  if (habitIds(s).includes('noph')) for (let i = 0; i < 30; i++) { // v10.2: sem o hábito NO PH (virou BULLET) não há veneno pra contar: a conquista INABALÁVEL não sai de graça
    const d = addDays(td, -i);
    if (d < (s.core?.startDate || td)) break;
    if (dayStatus(s, d).has('envenenado')) break;
    noPoison++;
  }
  const hx = (h) => totalX(s, h);
  const res = {
    done: done.length,
    onTime: done.filter((x) => x.onTime).length,
    early: done.filter((x) => x.early).length,
    star: done.filter((x) => parse(x).star).length,
    home: done.filter((x) => parse(x).home).length,
    withDue: (s.quests?.tasks || []).filter((x) => x.due && x.st !== 'done' && x.st !== 'cancel').length,
    blocksWithDue: (s.quests?.blocks || []).filter((b) => b.due && b.st !== 'done').length,
    bdClosed: blocks.filter((b) => b.group === 'bd').length,
    trClosed: blocks.filter((b) => b.group === 'tr').length,
    bossDone: (s.quests?.bosses || []).filter((b) => b.st === 'done').length,
    treino: hx('treino'), sono: hx('sono'), casa: hx('casa'), selfcare: hx('selfcare'), dieta: hx('dieta'), rd: hx('rd'),
    daysRegistered: regDays.length,
    maxStreak: Math.max(0, ...habitIds(s).map((h) => streak(s, h, td).streak)),
    forged: habitIds(s).filter((h) => hx(h) >= C.FORGE).length,
    perfectRun, legendaryDay, maxDone, noPoison,
    sundays: (s.core?.sundays || []).length,
    goldIn: (s.loja?.goldIn || []).reduce((a, g) => a + (+g.amount || 0), 0),
    people: (s.core?.ritualLog || []).filter((r) => pessoa.has(r.rid)).length + (s.quests?.tasks || []).filter((t) => t.ritTipo === 'pessoa').reduce((a, t) => a + (t.rounds || []).length, 0), // v12: + as rodadas dos 🔁 de PESSOAS
    legendaryWeeks: weeks.filter((w) => w.lendaria).length,
    prazoWeeks: weeks.filter((w) => w.prazo).length,
    archived: Object.values(s.arq || {}).reduce((a, d) => a + (d.tasks || []).length, 0),
  };
  let earned = Object.values(idx(s).xpByDay).reduce((a, v) => a + v, 0) + (s.core?.adjust || []).reduce((a, x) => a + (x.xp || 0), 0);
  const at = Object.values(attributes(s)).map((x) => x.level);
  Object.assign(res, {
    level: levelInfo(earned).level, focus: (s.core?.focus || []).filter((f) => f.ok).length, expeditions: (s.core?.bonus || []).filter((b) => b.kind === 'expedicao').length,
    flame: dailyGoal(s).streak, maxAttr: Math.max(...at), minAttr: Math.min(...at), approved: allTasks(s).filter((t) => t.approved).length,
    capClosed: blocks.filter((b) => b.group === 'cap').length, ferreiro: (s.loja?.purchases || []).filter((p) => p.kind === 'ferreiro').length,
    winsDays: Object.values(s.core?.wins || {}).filter((w) => w.length >= 3).length, chapter: +(s.core?.chapter?.n || 1),
    journal: Object.keys(s.core?.journal || {}).length, bond: s.core?.bond?.pts || 0,
    allGreen: (() => { const last = [...(s.core?.sundays || [])].sort((x, y) => x.date.localeCompare(y.date)).pop(), ms = s.core?.milestones || []; return last && ms.length && ms.every((m) => (+(last.notes || {})[m] || 0) >= 8) ? 1 : 0; })(),
  });
  for (const [k, v] of Object.entries(s.core?.legacy || {})) if (typeof res[k] === 'number' && typeof v === 'number') res[k] += v;
  return (c.stats = res);
}
// ───────────────────────── LOJA ─────────────────────────
export function shopState(s, d = today()) {
  const st = dayStatus(s, d);
  const overdue = overdueTasks(s, d);
  // v6.4: com 3+ atrasadas a loja tranca e só destranca quando TODAS forem resolvidas ou remarcadas (core.shopLock)
  const rescued = false; // v6.4: o resgate não destranca mais a loja (o dono quer: resolva TODAS)
  const pragaLock = praga(s, d).phase >= 4;
  const locked = overdue.length >= 3 || (!!s.core?.shopLock && overdue.length > 0) || pragaLock;
  const econ = econIndex(s, d);
  return { mult: st.shopMult * econ, econ, locked, pragaLock, rescued: rescued && overdue.length >= 3, overdue: overdue.length, status: st };
}
export function tavernaPrice(s, item, d = today()) {
  let m = dayStatus(s, d).shopMult;
  const offer = offerOfDay(s, d);
  if (offer && offer.id === item.id) m *= 1 - C.OFFER;
  const again = (s.loja?.purchases || []).filter((p) => p.itemId === item.id && p.date === d && p.kind === 'taverna').length; // v9.5: o mesmo prêmio de novo hoje custa mais
  m *= (C.PRICE_MULT || 1) * (1 + (C.REPEAT_MULT || 0) * again);
  return Math.max(1, Math.round(((lockedPrice(item.name) ?? item.xp) * m * econIndex(s, d)) / 5) * 5);
}
/** "fiz sem comprar": quanto a mais se paga (v5.8: era o dobro) */
export const DEBT_MULT = 1.5;
/** remarcar: o custo dobra a cada vez até este teto, em múltiplos do custo-base (v5.8: era 16x) */
export const RESCHED_CAP = 8;
export const ferreiroXp = (item) => C.FERREIRO_XP * item.nv;
export const timesBought = (s, itemId) =>
  (s.loja?.purchases || []).filter((p) => p.itemId === itemId).reduce((a, p) => a + (p.qty || 1), 0);
// ───────────────────────── BAÚ DE DOMINGO ─────────────────────────
export function sundayXp(notes, rit) {
  const vals = Object.values(notes).map(Number).filter((n) => !isNaN(n) && n > 0);
  const all3 = rit.prazos && rit.pessoas && rit.quests;
  return C.BAU_BASE * (all3 ? 2 : 1) + C.BAU_NOTE * vals.filter((n) => n >= 8).length;
}
// ───────────────────────── v2: LOOT ALEATÓRIO ─────────────────────────
// Sorteio determinístico (mesma tarefa no mesmo dia = mesmo resultado: desmarcar/marcar não re-sorteia).
export function lootRoll(s, t, d, closedBlock = false) {
  const p = parse(t);
  if (!closedBlock && (p.step || (taskBaseXp(s, t) < 10 && !p.mini))) return null; // ↳ e subtarefas de 5 XP não soltam loot
  const got = (s.core?.bonus || []).filter((b) => b.kind === 'loot' && b.date === d && b.taskId !== t.id).length;
  if (got >= C.LOOT_PER_DAY) return null;
  const chance = 0.06 + (p.star ? 0.04 : 0) + (p.mini ? 0.08 : 0) + (closedBlock ? 0.25 : 0);
  const r = (hash('loot' + t.id + d) % 10000) / 10000;
  if (r >= chance) return null;
  const k = hash('kind' + t.id + d) % 100;
  const cheap = (s.loja?.taverna || []).filter((i) => i.xp <= 120 && !/ANT[IÍ]DOTO/i.test(i.name));
  if (k < 3) return { kind: 'ticket', tickets: 1, xp: 0, label: '🎟 TICKET' };
  if (k < 18 && cheap.length) { const it = cheap[hash('it' + t.id + d) % cheap.length]; return { kind: 'item', xp: 0, itemId: it.id, label: 'VALE: ' + it.name }; }
  if (k < 26) return { kind: 'xp', xp: 40, label: '+40 XP' };
  const xp = [10, 15, 20][hash('xp' + t.id + d) % 3];
  return { kind: 'xp', xp, label: `+${xp} XP` };
}
/** v10.2 BAÚ NA PARADA: ao chegar num marco ⚔ (ou na METADE de um bloco grande) cai um baú SEMPRE pequeno (nunca jackpot:
 *  prêmio pequeno e frequente anima; o grande e raro vira loteria). Sorteio fixo pela chave (desfazer e refazer dá o mesmo). */
export const PARADA_MIN = 6; // bloco com menos tarefas que isso não tem "metade"
export function paradaRoll(s, key, d) {
  const k = hash('parada' + key + d) % 100;
  const cheap = (s.loja?.taverna || []).filter((i) => i.xp <= 120 && !/ANT[IÍ]DOTO/i.test(i.name));
  if (k < 6) return { kind: 'ticket', tickets: 1, xp: 0, label: '🎟 TICKET' };
  if (k < 30 && cheap.length) { const it = cheap[hash('pit' + key + d) % cheap.length]; return { kind: 'item', xp: 0, itemId: it.id, label: 'VALE: ' + it.name }; }
  if (k < 65) return { kind: 'xp', xp: 30, label: '+30 XP' };
  return { kind: 'xp', xp: 20, label: '+20 XP' };
}
// ───────────────────────── v3: PREÇOS TRAVADOS (só mudam aqui, no código) ─────────────────────────
// Calibração: sua média real é ~100 XP/dia. Pequeno prazer ≈ meio dia de esforço · médio ≈ 1–2 dias · grande ≈ 4 dias · folga ≈ 1 semana.
/** índice da economia: compara a sua média de XP dos últimos 14 dias com a META DO DIA.
 *  Na meta = preço normal. Semana forte → sobe só um pouco; semana difícil → cai um pouco. Limites 0,9–1,15. */
export function econIndex(s, d = today()) {
  const start = s.core?.startDate || d, xp = idx(s).xpByDay;
  const days = range(addDays(d, -14), 14).filter((x) => x >= start);
  if (days.length < 5) return 1;
  const avg = days.reduce((a, x) => a + (xp[x] || 0), 0) / days.length;
  // v5.8: o preço é NORMAL quando a sua média bate a meta do dia, e varia pouco (−10% a +15%).
  // Antes ia até +40% com 140 XP/dia: render mais deixava tudo mais caro.
  const goal = goalAt(s);
  return Math.min(1.15, Math.max(0.9, Math.round((avg / goal) * 20) / 20));
}
/** v4: preços não são mais travados no código; valem os da loja (editáveis em LIVRO) */
export const lockedPrice = () => null;
/** tickets pra pegar o item grátis: recompensa grande custa mais (DIA DE FOLGA = 2 🎟) */
export const ticketCost = (it) => (it.tk >= 1 ? Math.round(it.tk) : (it.xp >= 400 ? 2 : 1));
// ───────────────────────── v3: ATRIBUTOS (ficha do personagem) ─────────────────────────
export function attributes(s) {
  const c = cache(s);
  if (c.attrs) return c.attrs;
  const a = { vigor: 0, ordem: 0, riqueza: 0, saber: 0, lacos: 0 };
  for (const [, v] of Object.entries(s.marks?.days || {})) for (const [h, m] of Object.entries(v.h || {})) if (m === 'x') { if (h === 'casa') a.ordem += 5; else if (h !== 'rd') a.vigor += 5; }
  for (const t of allTasks(s)) for (const cp of completions(t)) {
    const g = groupOf(s, t), p = parse(t), b = t.block ? findBlock(s, t.block) : null;
    const k = t.ritTipo ? (t.ritTipo === 'pessoa' ? 'lacos' : 'ordem') : g === 'tr' || g === 'cap' || p.money ? 'riqueza' : p.home || g === 'gs' || b?.color === 'orange' ? 'ordem' : g === 'bd' ? 'saber' : 'ordem'; // v12: 🔁 que eram rituais seguem o distrito de antes
    a[k] += cp.xp || 0;
  }
  const pessoa = new Set([...(s.core?.rituals || []), ...(s.core?.ritualsFundidos || [])].filter((r) => r.type === 'pessoa').map((r) => r.id));
  for (const r of s.core?.ritualLog || []) a[pessoa.has(r.rid) ? 'lacos' : 'ordem'] += r.xp || 0;
  for (const x of s.core?.sundays || []) a.saber += x.xp || 0;
  const out = {};
  for (const [k, xp] of Object.entries(a)) { const lv = 1 + Math.floor(Math.sqrt(xp / 40)); const lo = 40 * (lv - 1) ** 2, hi = 40 * lv ** 2; out[k] = { xp, level: lv, pct: (xp - lo) / (hi - lo) }; }
  return (c.attrs = out);
}
// ───────────────────────── v2: ITENS DA LOJA ─────────────────────────
const ITEM_HINTS = [
  [/JOGO|GAME/, '🎮', 60], [/SCROLL|INSTA|TIKTOK|REDES/, '📱', 60], [/BANHO/, '🛁', 20], [/FOLGA/, '🏖', 0],
  [/ANT[IÍ]DOTO/, '🧪', 0], [/SONECA/, '😴', 40], [/EPIS[OÓ]DIO|S[EÉ]RIE/, '📺', 45], [/DELIVERY|LANCHE|PIZZA/, '🍔', 0],
  [/SOBREMESA|DOCE/, '🍰', 0], [/AULA/, '🥋', 0], [/FILME|CINEMA/, '🎬', 120], [/DORMIR/, '🛌', 0], [/WEED/, '🌿', 0],
  [/TARDE LIVRE/, '🌅', 240], [/CERVEJA|BEBIDA|DRINK/, '🍺', 0], [/LIVRO|LEITURA/, '📖', 0], [/MÚSICA|MUSICA/, '🎧', 0],
];
export function rarity(xp) {
  if (xp >= 500) return { key: 'lendario', name: 'LENDÁRIO' };
  if (xp >= 250) return { key: 'epico', name: 'ÉPICO' };
  if (xp >= 100) return { key: 'raro', name: 'RARO' };
  return { key: 'comum', name: 'COMUM' };
}
export function itemMeta(it) {
  const h = ITEM_HINTS.find(([re]) => re.test(it.name || '')) || [null, '🎁', 0];
  const min = it.min != null ? +it.min : (h[2] || (/(\d+)\s*MIN/.exec(it.name || '')?.[1] ? +/(\d+)\s*MIN/.exec(it.name)[1] : /(\d+)\s*H\b/.exec(it.name || '') ? +/(\d+)\s*H\b/.exec(it.name)[1] * 60 : 0));
  return { icon: it.icon || h[1], min, rarity: rarity(it.xp || (it.nv || 0) * C.FERREIRO_XP) };
}
/** mochila: compras da taverna/baú/loot ainda não usadas ou em uso */
export const bag = (s) => (s.loja?.purchases || []).filter((p) => p.status === 'bag' || p.status === 'using');
// ───────────────────────── v2: VIDA DO BOSS ─────────────────────────
export const norm = (x) => String(x || '').toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2);
// ───────────────────────── v2: GOLD = METADE DO PROJETO ─────────────────────────
const VAL_RE = /(\d{1,3}(?:\.\d{3})+|\d+)\s*(?:💰|G\b)/i;
export function projectValue(title = '') {
  const m = VAL_RE.exec(title);
  return m ? +m[1].replace(/\./g, '') : 0;
}
/** pedidos de confirmação de gold: recorrentes (… / MES … DIA 05) e projetos de TRABALHO fechados */
export function goldPrompts(s, td = today()) {
  const out = [], gin = s.loja?.goldIn || [], got = new Set(gin.map((g) => g.key).filter(Boolean));
  const first = (t) => norm(t)[0] || '';
  for (const b of s.quests?.blocks || []) {
    const w = first(b.title);
    for (const g of gin) if (!g.key && w && norm(g.from).includes(w)) { got.add(`${b.id}|${g.date.slice(0, 7)}`); got.add(`${b.id}|fechado`); }
  }
  const snooze = s.core?.goldSnooze || {}, done = s.core?.goldDone || {};
  for (const b of s.quests?.blocks || []) {
    if (b.group !== 'tr' && b.group !== 'cap') continue;
    const v = projectValue(b.title);
    if (!v) continue;
    const rec = /\/\s*M[EÊ]S/i.test(b.title), dom = +(/DIA\s*(\d{1,2})/i.exec(b.title)?.[1] || 0);
    if (rec && dom) {
      const key = `${b.id}|${td.slice(0, 7)}`;
      if (+td.slice(8) >= dom && !got.has(key) && !done[key] && snooze[key] !== td)
        out.push({ key, block: b.id, title: b.title, amount: Math.round(v / 2), full: v, kind: 'mensal', label: `dia ${dom} · metade de ${v}` });
    } else if (b.st === 'done' && !b.canceled) {
      const key = `${b.id}|fechado`;
      if (!got.has(key) && !done[key] && snooze[key] !== td)
        out.push({ key, block: b.id, title: b.title, amount: Math.round(v / 2), full: v, kind: 'projeto', label: `projeto fechado · metade de ${v}` });
    }
  }
  return out;
}
/** v10.14 BOSS DA SEMANA (pedido do dono, no lugar do BOSS DO CAPÍTULO): UM bloco (de qualquer janela, BOSSES inclusive) escolhido pra semana.
 *  As tarefas dele valem x1,5 na semana; fechar o bloco dentro da semana = +WBOSS_XP XP e +1 🎟 (uma vez). core.wboss = { [segunda]: blockId } */
export const WBOSS_XP = 150, WBOSS_MULT = 1.5;
// ───────────────────────── v5.16: RECOMPENSA (aulas 021, 068, 153) ─────────────────────────
// Habituação: a mesma recompensa repetida perde o efeito. Item da TAVERNA comprado 4+ vezes em 7 dias ganha um aviso pra variar.
export const HABIT_BUY = 4;
export function boughtLast7(s, itemId, td = today()) {
  const from = addDays(td, -6);
  return (s.loja?.purchases || []).filter((p) => p.itemId === itemId && p.kind === 'taverna' && p.date >= from && p.date <= td).length;
}
// ───────────────────────── v5.16: MECÂNICAS DO PDF (com contrapesos) ─────────────────────────
// 2D escada que desce: na última semana (7 dias antes de hoje) menos de 3 dias na meta → cai um degrau. No máximo 1 por semana.
export function ladderShouldDrop(s, td = today()) {
  const lad = ladderSteps(s);
  if (!lad.length || diffDays(lad.at(-1), td) < 7) return false;
  if (s.core?.ladderDown && diffDays(s.core.ladderDown, td) < 7) return false;
  const xp = idx(s).xpByDay, days = Array.from({ length: 7 }, (_, i) => addDays(td, -i - 1)).filter((x) => !tripDay(s, x));
  return days.length >= 5 && days.filter((x) => (xp[x] || 0) >= goalAt(s, x)).length < 3;
}
// 2A bônus de volta: hoje bateu a meta, ontem não (e anteontem bateu ou foi folga). +25 XP, 1 vez por dia.
export const COMEBACK_XP = 25;
/** v9.7 BOAS-VINDAS: depois de quantos dias sem abrir, e quanto vale a 1ª coisa feita na volta */
export const WELCOME_GAP = 2, WELCOME_XP = 40;
// v10.12 🎆 COMBO (pedido do dono: "um hit de dopamina"): concluir uma atrás da outra (até COMBO_GAP entre elas) sobe o COMBO.
// x2 em diante ganha um bônus pequeno (COMBO_XP), com teto por dia (COMBO_DAY_MAX) pra não virar fábrica de tarefa boba.
export const COMBO_GAP = 12 * 60e3, COMBO_XP = [0, 0, 3, 5, 8, 10], COMBO_DAY_MAX = 60;
export const comboXp = (n) => COMBO_XP[Math.min(n, COMBO_XP.length - 1)] || 0;
export const comboName = (n) => (n >= 10 ? 'LENDÁRIO' : n >= 7 ? 'IMPARÁVEL' : n >= 5 ? 'EM CHAMAS' : n >= 3 ? 'ESQUENTOU' : 'COMBO');
/** combo vivo agora (null se acabou): { n, left (ms até apagar) } */
export function comboNow(s, now = Date.now()) {
  const c = s.core?.combo;
  if (!c || !c.n || c.d !== today() || now - c.at > COMBO_GAP) return null;
  return { n: c.n, left: COMBO_GAP - (now - c.at) };
}
// v10.12 🃏 ÁLBUM DO ELENCO: cada pose de cada morador é uma figurinha (as artes de assets/elenco). Concluir tarefa às vezes solta uma.
// A sorte sai da tarefa + do dia (desmarcar e marcar de novo dá a MESMA figurinha: não dá pra "pescar"). Página completa = bônus.
export const ALBUM_PAGES = [['primo', 4], ['brasinha', 5], ['cumpadi', 8], ['eve-la', 4], ['tia-mia', 4], ['boi-nilton', 4], ['cajulina', 4], ['rosemia', 4], ['megg', 4], ['frog-lipe', 4], ['trem-1', 4], ['trem-2', 4], ['trem-3', 4], ['guarana', 4], ['lambehomi', 4]];
export const ALBUM_ALL = ALBUM_PAGES.flatMap(([n, k]) => Array.from({ length: k }, (_, i) => `${n}:${i + 1}`));
/** raridade fixa de cada figurinha: a última pose de cada um é RARA; GUARANÁ e LAMBEHOMI são todas raras */
export const stickerRare = (id) => { const [n, p] = id.split(':'); const k = ALBUM_PAGES.find((x) => x[0] === n)?.[1] || 1; return n === 'guarana' || n === 'lambehomi' || +p === k; };
export const ALBUM_CHANCE = 0.1, ALBUM_COMBO_ADD = 0.03, ALBUM_DAY_MAX = 2, /* v10.14 ("tô ganhando fácil"): era 0.3/0.05/6 */ ALBUM_SHINY = 0.08, ALBUM_PAGE_XP = 30, ALBUM_FULL_XP = 200, ALBUM_SHINY_XP = 5, ALBUM_TRADE = 4;
const hash01 = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 100000) / 100000; };
/** sorteio da figurinha desta tarefa hoje: null = não caiu. combo aumenta a chance. */
export function stickerRoll(taskId, d, combo = 0) {
  const chance = Math.min(0.5, ALBUM_CHANCE + Math.max(0, combo - 1) * ALBUM_COMBO_ADD);
  if (hash01('a|' + taskId + '|' + d) >= chance) return null;
  const rare = hash01('r|' + taskId + '|' + d) < 0.2, pool = ALBUM_ALL.filter((id) => stickerRare(id) === rare);
  return { id: pool[Math.floor(hash01('s|' + taskId + '|' + d) * pool.length)], shiny: hash01('b|' + taskId + '|' + d) < ALBUM_SHINY };
}
/** o que você tem: { got: { id: { n, shiny } }, n (diferentes), total, pages: [[nome, tem, de]] } */
export function album(s) {
  const got = {};
  for (const x of s.core?.album?.log || []) { const g = (got[x.s] ||= { n: 0, shiny: false, first: x.d }); g.n++; if (x.shiny) g.shiny = true; }
  const pages = ALBUM_PAGES.map(([nome, k]) => [nome, Array.from({ length: k }, (_, i) => got[`${nome}:${i + 1}`]).filter(Boolean).length, k]);
  return { got, n: Object.keys(got).length, total: ALBUM_ALL.length, pages };
}
export function comebackDue(s, td = today()) {
  if ((s.core?.bonus || []).some((b) => b.kind === 'volta' && b.date === td)) return false;
  const xp = idx(s).xpByDay, y = addDays(td, -1), y2 = addDays(td, -2), hit = (x) => (xp[x] || 0) >= goalAt(s, x);
  if (!hit(td) || hit(y) || tripDay(s, y) || y < (s.core?.startDate || y)) return false;
  return hit(y2) || tripDay(s, y2) || weekday(y2) === 0 || weekday(y2) === 6;
}
