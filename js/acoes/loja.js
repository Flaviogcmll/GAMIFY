// AÇÕES — FEIRA: compras, SACOLA, CARTEIRA (ferro), bônus, toque de recolher pago.
import { S } from '../store.js';
import * as R from '../rules.js';
import { uid, today, addDays } from '../util.js';
import { touch, commit } from './nucleo.js';

/** v9.5 (pedido do dono): ESVAZIAR a NOTA FISCAL sem perder a conta. As compras já usadas dos meses que passaram viram UMA linha por mês
 *  (somando XP, ferro, tickets e quantas compras eram), então o saldo não muda. Forjados, o que está na SACOLA e o mês atual ficam. */
export function compactPurchases() {
  const cut = addDays(today(), -7), keep = (p) => p.kind === 'ferreiro' || p.kind === 'resumo' || p.status === 'bag' || p.status === 'using' || (p.date || '') >= cut; // os últimos 7 dias ficam
  const old = S.loja.purchases.filter((p) => !keep(p)); if (!old.length) return { msg: 'Nada pra esvaziar: só tem compra dos últimos 7 dias ou na sacola.' };
  return commit(['loja'], () => {
    const by = {};
    const from = S.core.season?.from || ''; // o capítulo conta só o que é depois do começo dele: cada lado vira um grupo, com a data da última compra
    for (const p of old) { const m = p.date.slice(0, 7), side = from && p.date >= from ? 'a' : 'b', r = (by[m + side] ||= { id: uid('p'), date: p.date, item: `📦 compras de ${m.slice(5)}/${m.slice(0, 4)}`, kind: 'resumo', qty: 0, xp: 0, gold: 0, tickets: 0, buys: 0, n: 0 }); if (p.date > r.date) r.date = p.date; r.n++; r.xp += p.xp || 0; r.gold += +p.gold || 0; r.tickets += p.tickets || 0; if (p.kind === 'taverna' || p.kind === 'bau') r.buys += p.qty || 1; }
    S.loja.purchases = [...S.loja.purchases.filter(keep), ...Object.values(by)];
    S.core.stats ||= {}; S.core.stats.nf = (S.core.stats.nf || 0) + 1; touch('core');
    return { msg: `🧹 ${old.length} compras antigas viraram ${Object.keys(by).length} linha(s) de resumo. O saldo não mudou.` };
  }, { label: 'esvaziar nota fiscal' });
}
// ───────────────────────── LOJA ─────────────────────────
export function buyTaverna(itemId, useTicket, at) {
  const it = S.loja.taverna.find((x) => x.id === itemId);
  if (!it) return;
  const shop = R.shopState(S), tot = R.totals(S);
  if (shop.locked) return { error: '⏰ ATOLADO: loja trancada. Zere as atrasadas (concluir ou remarcar).' };
  const price = R.tavernaPrice(S, it);
  const tk = R.ticketCost(it);
  if (useTicket ? tot.tickets < tk : tot.balance < price) return { error: useTicket ? `Precisa de ${tk} 🎟.` : `Falta ${price - tot.balance} XP.` };
  return commit(['loja'], () => {
    const instant = /ANT[IÍ]DOTO/i.test(it.name);
    S.loja.purchases.push({ id: uid('p'), date: today(), item: it.name, itemId, kind: 'taverna', qty: 1, xp: useTicket ? 0 : price, gold: 0, tickets: useTicket ? tk : 0, status: instant ? 'used' : 'bag', usedAt: instant ? today() : undefined });
    return { feedback: { bought: it.name, bag: !instant } };
  }, { at });
}
/** v10.7 TOQUE DE RECOLHER: paga RECOLHER_XP e ganha RECOLHER_MIN minutos de app depois da hora de dormir (pode ficar devendo) */
export function payCurfew() {
  const c = R.curfewState(S);
  if (!c) return;
  return commit(['loja', 'core'], () => {
    S.loja.purchases.push({ id: uid('p'), date: today(), item: `TOQUE DE RECOLHER · +${R.RECOLHER_MIN} MIN`, kind: 'recolher', qty: 1, xp: R.RECOLHER_XP, gold: 0, tickets: 0, status: 'used', usedAt: today() });
    S.core.recolher = { ...(S.core.recolher || {}), night: c.night, until: Math.max(Date.now(), c.paid ? c.until : 0) + R.RECOLHER_MIN * 60e3 };
    return { msg: `🌙 +${R.RECOLHER_MIN} min de app (−${R.RECOLHER_XP} XP). O PRIMO bocejou alto.` };
  }, { label: 'toque de recolher' });
}
/** v10.7: acordado 1 h depois da hora de dormir = a loja compra DORMIR ATÉ TARDE sozinha (uma vez por noite; sem saldo, fica devendo) */
export function autoSleepLate() {
  const c = R.curfewState(S);
  if (!c?.auto) return;
  const it = S.loja.taverna.find((x) => x.id === R.RECOLHER_ITEM) || S.loja.taverna.find((x) => /DORMIR AT[EÉ] TARDE/i.test(x.name));
  const price = Math.round(it?.xp || 180), name = it?.name || 'DORMIR ATÉ TARDE'; // pedido do dono: sempre o preço BASE (sem os aumentos do dia)
  return commit(['loja', 'core'], () => {
    S.loja.purchases.push({ id: uid('p'), date: today(), item: name, itemId: it?.id, kind: 'taverna', auto: 'recolher', qty: 1, xp: price, gold: 0, tickets: 0, status: 'bag' });
    S.core.recolher = { ...(S.core.recolher || {}), night: c.night, auto: c.night };
    return { feedback: { bought: name, bag: true, autoSleep: price } };
  }, { label: 'dormir até tarde (automático)' });
}
export function buyMystery(useTicket) {
  const shop = R.shopState(S), tot = R.totals(S);
  if (shop.locked) return { error: '⏰ ATOLADO: loja trancada.' };
  if (useTicket ? tot.tickets < 1 : tot.balance < R.C.MYSTERY) return { error: useTicket ? 'Você não tem 🎟 ticket.' : `O baú custa ${R.C.MYSTERY} XP.` };
  const pool = S.loja.taverna.filter((x) => !/ANT[IÍ]DOTO/i.test(x.name));
  const it = pool[Math.floor(Math.random() * pool.length)];
  if (!it) return { error: 'A ALQUIMISTA está vazia.' };
  return commit(['loja'], () => {
    S.loja.purchases.push({ id: uid('p'), date: today(), item: it.name, itemId: it.id, kind: 'bau', qty: 1, xp: useTicket ? 0 : R.C.MYSTERY, gold: 0, tickets: useTicket ? 1 : 0, status: 'bag' });
    return { prize: it };
  });
}
export function buyFerreiro(itemId, gold) {
  const it = S.loja.ferreiro.find((x) => x.id === itemId);
  if (!it) return;
  const tot = R.totals(S), xp = R.ferreiroXp(it);
  if (R.shopState(S).locked) return { error: '⏰ ATOLADO: loja trancada.' };
  if (it.nv > tot.level) return { error: `🔒 Precisa do nível ${it.nv}.` };
  if (tot.balance < xp) return { error: `Falta ${xp - tot.balance} XP.` };
  return commit(['loja'], () => {
    S.loja.purchases.push({ id: uid('p'), date: today(), item: it.name, itemId, kind: 'ferreiro', qty: 1, xp, gold: Math.max(0, +gold || 0), tickets: 0 });
    return { feedback: { bought: it.name } };
  });
}
export function undoPurchase(id) {
  commit(['loja', 'core'], () => {
    S.loja.purchases = S.loja.purchases.filter((p) => p.id !== id); // v10.12: uma linha antiga usava variáveis que não existem (q, v) e travava o ↺ DEVOLVER
  });
}
export function addGold({ date, from, amount, key }) {
  if (!(+amount > 0)) return;
  commit(['loja'], () => { S.loja.goldIn.push({ id: uid('g'), date: date || today(), from: String(from || '').trim(), amount: +amount, ...(key ? { key } : {}) }); }); // v10.1: key = bloco|mês (pagamento mensal: o lembrete da CARTEIRA daquele mês some)
}
export function deleteGold(id) {
  commit(['loja'], () => { S.loja.goldIn = S.loja.goldIn.filter((g) => g.id !== id); });
}
export function saveShopItem(kind, data) {
  return commit(['loja'], () => {
    const list = S.loja[kind];
    const clean = kind === 'taverna'
      ? { name: String(data.name).trim().toUpperCase(), xp: Math.max(1, +data.xp || 1), icon: String(data.icon ?? '').trim() || undefined, min: data.min !== undefined && data.min !== '' ? Math.max(0, +data.min) : undefined, tk: data.tk !== undefined && data.tk !== '' && +data.tk >= 1 ? Math.round(+data.tk) : undefined }
      : { name: String(data.name).trim().toUpperCase(), cat: data.cat, nv: Math.max(1, +data.nv || 1), repeat: !!data.repeat, icon: (data.icon || '').trim() || undefined };
    if (!clean.name) return;
    const it = data.id && list.find((x) => x.id === data.id);
    let id = it?.id;
    if (it) Object.assign(it, clean); else { id = uid(kind === 'taverna' ? 'v' : 'f'); list.push({ id, ...clean }); }
    if (kind === 'ferreiro' && !S.loja.cats.includes(clean.cat)) S.loja.cats.push(clean.cat);
    return { id };
  });
}
export function deleteShopItem(kind, id) {
  commit(['loja'], () => { S.loja[kind] = S.loja[kind].filter((x) => x.id !== id); });
}
/** 💰 guardei: a parte poupada (a outra metade do projeto) dá dano no boss do capítulo */
export function addSaving(amount, note) {
  if (!(+amount > 0)) return;
  return commit(['core'], () => { S.core.savings ||= []; S.core.savings.push({ id: uid('sv'), date: today(), amount: +amount, note: String(note || '').trim() }); return { msg: `💰 R$ ${(+amount).toLocaleString('pt-BR')} guardados: dano no boss!` }; });
}
// ───────────────────────── v2: MOCHILA ─────────────────────────
const P = (id) => S.loja.purchases.find((p) => p.id === id);
export function useItem(pid) {
  const p = P(pid);
  if (!p) return;
  return commit(['loja'], () => {
    const it = S.loja.taverna.find((x) => x.id === p.itemId) || { name: p.item };
    const { min } = R.itemMeta(it);
    if (min) Object.assign(p, { status: 'using', usedAt: today(), startedAt: Date.now(), endsAt: Date.now() + min * 60000 });
    else Object.assign(p, { status: 'used', usedAt: today() });
    return { feedback: { using: p } };
  });
}
export function finishItem(pid) {
  const p = P(pid);
  if (!p || p.status !== 'using') return;
  return commit(['loja'], () => { p.status = 'used'; p.endedAt = Date.now(); });
}
/** "fiz sem comprar": paga a recompensa depois, com multa (R.DEBT_MULT) */
export function confessItem(itemId) {
  const it = S.loja.taverna.find((x) => x.id === itemId);
  if (!it) return;
  const price = Math.round((R.tavernaPrice(S, it) * R.DEBT_MULT) / 5) * 5;
  return commit(['loja'], () => {
    S.loja.purchases.push({ id: uid('p'), date: today(), item: it.name, itemId, kind: 'taverna', qty: 1, xp: price, gold: 0, tickets: 0, status: 'used', usedAt: today(), debt: true });
    return { msg: `🧾 Dívida paga: ${it.name} por ${price} XP (x${String(R.DEBT_MULT).replace('.', ',')}). Da próxima vez, compre antes!` };
  });
}
export function setShopGoal(itemId) {
  return commit(['loja'], () => { S.loja.goal = S.loja.goal === itemId ? null : itemId; });
}
// ───────────────────────── v2: GOLD (metade do projeto) ─────────────────────────
export function confirmGold(pr, amount) {
  return commit(['loja', 'core'], () => {
    S.loja.goldIn.push({ id: uid('g'), date: today(), from: pr.title, amount: +amount, key: pr.key, block: pr.block });
    return { msg: `💰 +${amount} gold no baú` };
  });
}
export function snoozeGold(pr, forever = false) {
  return commit(['core'], () => {
    if (forever) { S.core.goldDone ||= {}; S.core.goldDone[pr.key] = today(); }
    else { S.core.goldSnooze ||= {}; S.core.goldSnooze[pr.key] = today(); }
  });
}
// ───────────────────────── v2: BÔNUS (SOS e micro-vitórias) ─────────────────────────
export function sosDone(taskId) {
  const td = today();
  if ((S.core.bonus || []).filter((b) => b.kind === 'sos' && b.date === td).length >= 3) return null;
  return commit(['core'], () => {
    S.core.bonus ||= [];
    S.core.bonus.push({ id: uid('sos'), date: td, kind: 'sos', xp: 5, label: '🆘 coragem', taskId: taskId || null });
  });
}
