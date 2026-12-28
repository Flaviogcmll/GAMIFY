// AÇÕES — TAREFAS: criar, concluir, adiar (custo e moscas), passos, marcadores, PLANO × COMPROMISSO, modelos de passos.
import { S } from '../store.js';
import * as R from '../rules.js';
import { uid, today, addDays, weekStart, fmtDM, esc } from '../util.js';
import { touch, batch, commit, voltaBack, unArrow } from './nucleo.js';

// ───────────────────────── TAREFAS ─────────────────────────
export const T = (id) => S.quests.tasks.find((t) => t.id === id);
export const B = (id) => S.quests.blocks.find((b) => b.id === id);
export const maxOrd = () => Math.max(0, ...S.quests.tasks.map((t) => t.ord || 0), ...S.quests.blocks.map((b) => b.ord || 0));
export const container = (t) => S.quests.tasks.filter((x) => (t.block ? x.block === t.block : !x.block && x.area === t.area));
/** v5.16: o dono escreve "$" (3000$ ou um $ solto) e o app guarda o marcador de dinheiro 💰; "R$ 300" fica como está */
export const normalizeMoney = (text) => String(text || '').replace(/(\d)\s*\$/g, '$1💰').replace(/(^|\s)\$(?=\s|$)/g, '$1💰');
export function normalizeText(text) {
  let t = normalizeMoney(String(text || '').trim());
  if (t.startsWith('>')) t = '↳ ' + t.slice(1).trim();
  return t;
}
export function addTask({ text, area = 'hoje', block = null, due = null, parent = null, after = null, color = null, marks = null }) {
  // v10.2: ">>" (ou "↳↳") = passo do último passo; ">>>" = passo do passo do passo… sem limite
  const lv = /^\s*([>↳](?:\s*[>↳])*)/.exec(String(text || '')), lvl = lv ? lv[1].replace(/\s/g, '').length : 0;
  if (lvl) text = '↳ ' + String(text).slice(lv[0].length).trim();
  text = normalizeText(text);
  { const sm = stripMarks(text); text = sm.text; marks = { ...sm.mk, ...(marks || {}) }; } // v10.7: ⭐/🛡/$/🎯/⚔ digitados viram marcadores (campos)
  if (!text) return null;
  area = R.AREA_FROM_OLD[area] || area;
  return commit(['quests'], () => {
    // adicionar numa lista já dá a data daquela lista (HOJE = hoje, AMANHÃ = amanhã…); em AGUARDANDO a tarefa nasce aguardando
    const t = { id: uid('t'), area: block ? 'block' : area, text, st: !block && area === 'wait' ? 'wait' : '', due: due || (block ? null : R.dueForList(area, today())), created: today(), ord: maxOrd() + 1 };
    for (const k of R.MARK_KEYS) if (marks[k]) t[k] = true;
    if (block) {
      t.block = block;
      const bl = B(block);
      if (bl?.st === 'done') reopenBlock(bl);
      // v9.3 (pedido do dono, voltou atrás da v9.0): a subtarefa NÃO herda o prazo do bloco; só tem prazo o que você colocar
      const items = S.quests.tasks.filter((x) => x.block === block).sort((a, b) => a.ord - b.ord);
      const depth = (x) => { let n = 0; for (let y = x; y?.parent && n < 12; n++) y = T(y.parent); return n; };
      if (text.startsWith('↳')) t.parent = parent || [...items].reverse().find((x) => (lvl > 1 ? depth(x) === lvl - 1 : !x.text.startsWith('↳')))?.id || [...items].reverse().find((x) => !x.text.startsWith('↳'))?.id || null;
      if (!t.parent) delete t.parent;
    }
    // posição: logo depois de `after`, ou no fim dos passos ↳ do `parent`
    let anchor = after ? T(after) : null;
    if (!anchor && t.parent && (parent || lvl > 1)) { // no fim da família do pai (passos dos passos inclusive)
      const dad = T(t.parent); anchor = dad ? [dad, ...descendants(dad)].sort((a, b) => b.ord - a.ord)[0] : null;
    }
    if (anchor) {
      const c = container(anchor).sort((a, b) => a.ord - b.ord);
      const i = c.indexOf(anchor);
      const nextOrd = c[i + 1]?.ord ?? anchor.ord + 1;
      t.ord = (anchor.ord + nextOrd) / 2;
    }
    if (color) { t.color = color; if (color === 'red' && !t.due) t.due = today(); if (t.due && t.due <= today()) t.autoUrg = t.due; } // v9.1: a cor escolhida na hora vale (não vira URGENTE sozinha) // v8.4: adicionada numa lista de cor (URGENTE sempre tem prazo)
    if (t.due) t.dueSet = today(); // v8.8: prazo nascido hoje pode mudar hoje sem custo
    S.quests.tasks.push(t);
    return { task: t, feedback: { newTrem: t.due ? t : null } }; // v8: "Que trem é esse, sô?"
  });
}
export function completeTask(t, d, auto = false) {
  if (t.due && t.due < d && !auto) { S.core.rescue = d; touch('core'); } // v5.16: resolveu uma atrasada = resgate (destranca a loja hoje e cancela o castigo)
  const r = R.taskXp(S, t, d);
  if (t.cycle && t.cobra) {
    // v12 🔁 RITUAL COBRADO: a rodada dá XP e a tarefa continua aberta, já com o próximo prazo (as moscas zeram, como nos rituais antigos)
    const prev = { due: t.due, rs: t.rs, lambe: t.lambe, dueSet: t.dueSet, autoUrg: t.autoUrg, st: t.st };
    t.rounds = [...(t.rounds || []), { doneAt: d, xp: r.xp, onTime: r.onTime, early: r.early, h: new Date().getHours(), prev, ...(auto ? { auto: true } : {}) }];
    t.due = R.nextVolta(t.volta || { every: 7 }, d) || addDays(d, 7); t.dueSet = d; t.st = '';
    for (const k of ['rs', 'lambe', 'autoUrg', 'box']) delete t[k];
    // os passos ↳ voltam pra ☐ (passo de ritual não dá XP: só a rodada inteira)
    for (const k of S.quests.tasks) if (k.parent === t.id && k.st === 'done' && !k.xp) { k.st = ''; for (const f of ['doneAt', 'doneH', 'auto', 'onTime', 'early']) delete k[f]; }
    S._epoch++;
    return [];
  }
  if (t.cycle) {
    // 🔁 VAI E VOLTA: a rodada dá XP e a tarefa fica 📨 enviada, aguardando retorno
    t.rounds = [...(t.rounds || []), { doneAt: d, xp: r.xp, onTime: r.onTime, early: r.early, h: new Date().getHours() }];
    t.st = 'sent';
    t.sentAt = d;
    // v10.7 (pedido do dono): fez = o prazo desta rodada acabou. Enquanto espera o retorno, ela fica SEM prazo (sem mosca, sem custo);
    // se tiver "volta sozinha", já sabe o dia em que volta
    if (t.due) t.sentDue = t.due; t.due = null; delete t.autoUrg; delete t.box;
    const back = R.nextVolta(t.volta, d); if (back) t.backAt = back; else delete t.backAt;
    S._epoch++;
    return [];
  }
  Object.assign(t, { st: 'done', doneAt: d, xp: r.xp, onTime: r.onTime, early: r.early });
  if (auto) t.auto = true; else delete t.auto;
  if (!auto) t.doneH = new Date().getHours(); else delete t.doneH; // v11.5: a HORA em que foi feita (pro RELATÓRIO DA SEMANA: suas melhores horas)
  delete t.cancelAt;
  // v13.2 (pedido do dono: "concluí CRIAR APRESENTAÇÃO: se a grande foi feita, as menores também"): os passos abertos vão junto (sem XP; o XP é da mãe)
  if (!auto) for (const k of descendants(t)) if (!k.cycle && (R.isOpen(k) || k.st === 'wait')) { Object.assign(k, { st: 'done', doneAt: d, xp: 0, auto: true, byParent: t.id }); delete k.doneH; }
  S._epoch++;
  const extra = checkParent(t.parent, d);
  if (t.block) checkBlock(t.block, d);
  return extra;
}
/** a mãe fecha sozinha quando nenhum passo dela fica aberto e pelo menos um foi FEITO.
 *  v12.1 (pedido do dono: "completo os passos e no final ela não completa"): vale também quando o último passo é CANCELADO ou APAGADO */
function checkParent(pid, d) {
  const p = pid && T(pid);
  if (!p || !R.isOpen(p) || p.st === 'wait') return [];
  const kids = S.quests.tasks.filter((x) => x.parent === pid);
  if (!kids.length || kids.some((k) => R.isOpen(k) || k.st === 'sent') || !kids.some((k) => k.st === 'done')) return [];
  completeTask(p, d, true); return [p];
}
/** v12: desfaz a última rodada de um 🔁 COBRADO (devolve o prazo e as moscas de antes) */
function undoRound(t) {
  const r = t.rounds.pop(), p = r?.prev || {};
  for (const k of ['due', 'rs', 'lambe', 'dueSet', 'autoUrg']) { if (p[k] != null) t[k] = p[k]; else delete t[k]; }
  t.st = p.st || ''; removeLoot(t, r?.doneAt); S._epoch++;
}
function uncompleteTask(t) {
  if (t.st === 'sent' && t.rounds?.length) { t.rounds.pop(); delete t.sentAt; if (t.sentDue) t.due = t.sentDue; delete t.sentDue; delete t.backAt; }
  removeLoot(t);
  t.st = '';
  for (const k of ['doneAt', 'doneH', 'xp', 'onTime', 'early', 'auto', 'cancelAt']) delete t[k];
  for (const k of S.quests.tasks) if (k.byParent === t.id && k.st === 'done') { k.st = ''; for (const f of ['doneAt', 'xp', 'auto', 'byParent']) delete k[f]; } // v13.2: desmarcar a mãe devolve os passos que ela levou
  if (t.parent) {
    const p = T(t.parent);
    if (p && p.st === 'done' && p.auto) uncompleteTask(p);
  }
  if (t.block) { const b = B(t.block); if (b?.st === 'done') reopenBlock(b); }
}
function checkBlock(id, d, force = false) {
  const b = B(id);
  if (!b || b.st === 'done') return;
  // v13.2 (pedido do dono: "concluí a última tarefa e ele fechou o bloco inteiro; eu queria pôr mais uma"): o bloco NÃO fecha mais sozinho.
  // Fica PRONTO PRA FECHAR (R.prontoFechar) e quem fecha é você, no ✓ do cabeçalho (doneAll). O bloco 🔁 continua fechando sozinho (pra renascer).
  if (!force && !b.cycle) return;
  const items = S.quests.tasks.filter((t) => t.block === id);
  if (items.length && items.every((t) => t.st === 'done' || t.st === 'cancel') && items.some((t) => t.st === 'done')) {
    Object.assign(b, { st: 'done', doneAt: d, xp: R.blockXp(b) });
    S._closedBlock = b;
    if (b.cycle && !b.canceled) renewBlock(b, d); // v12: bloco 🔁 fechou = nasce o da próxima rodada
    // v10.18 (pedido do dono: "LIMPAR CASA, YOGA… com DELIVERY no final, como recompensa"): 🎁 o prêmio do bloco vai pra SACOLA, de graça
    if (b.premio && !S.loja.purchases.some((x) => x.premioOf === b.id && x.status === 'bag')) { S.loja.purchases.push({ id: uid('p'), date: d, item: '🎁 ' + b.premio, kind: 'premio', qty: 1, xp: 0, gold: 0, tickets: 0, status: 'bag', premioOf: b.id }); touch('loja'); }
    const boss = S.quests.bosses.find((x) => x.block === id && x.st !== 'done'); // v4: fechar o bloco do boss = boss resolvido
    if (boss) { Object.assign(boss, { st: 'done', doneAt: d, auto: true }); S._bossDown = boss; }
  }
}
/** v12 🔁 BLOCO RITUAL: fechar o bloco cria uma cópia nova (mesmas tarefas, todas abertas) com o próximo prazo.
 *  O bloco velho fica fechado com o XP dele (o histórico não se perde) e guarda o id do novo em `renovado`. */
const RIT_COPY = ['title', 'group', 'win', 'cad', 'color', 'star', 'home', 'goal', 'money', 'prio', 'quick', 'at', 'horas', 'why', 'pronto', 'premio', 'cycle', 'volta', 'cobra', 'ritTipo'];
function renewBlock(b, d) {
  const nb = { id: uid('k'), st: '', created: d, ord: b.ord + 0.001, rodada: (b.rodada || 1) + 1 };
  for (const k of RIT_COPY) if (b[k] != null) nb[k] = Array.isArray(b[k]) ? [...b[k]] : b[k] && typeof b[k] === 'object' ? { ...b[k] } : b[k];
  nb.due = R.nextVolta(b.volta || { every: 7 }, d) || addDays(d, 7); nb.dueSet = d;
  const shift = b.due ? diffD(b.due, nb.due) : 0, map = {};
  const kids = S.quests.tasks.filter((t) => t.block === b.id && t.st !== 'cancel').sort((x, y) => x.ord - y.ord);
  for (const t of kids) map[t.id] = uid('t');
  for (const t of kids) {
    const n = { id: map[t.id], area: 'block', block: nb.id, text: t.text, st: '', ord: t.ord, created: d };
    for (const k of ['star', 'home', 'goal', 'money', 'prio', 'quick', 'mini', 'at', 'cycle', 'volta', 'cobra']) if (t[k] != null) n[k] = t[k];
    if (t.parent && map[t.parent]) n.parent = map[t.parent];
    if (t.due && b.due) { n.due = addDays(t.due, shift); n.dueSet = d; }
    S.quests.tasks.push(n);
  }
  S.quests.blocks.push(nb);
  b.renovado = nb.id; for (const k of ['cycle', 'volta', 'cobra']) { b['_' + k] = b[k]; delete b[k]; }
  S._renewed = nb;
}
const diffD = (a, z) => Math.round((Date.parse(z) - Date.parse(a)) / 864e5);
export function reopenBlock(b) {
  b.st = '';
  // v12: reabriu um bloco 🔁 que já tinha renovado: a rodada nova some (se ninguém mexeu nela) e o 🔁 volta pra este
  if (b.renovado) {
    const nb = B(b.renovado), mexeu = S.quests.tasks.some((t) => t.block === b.renovado && t.st && t.st !== '');
    if (nb && !mexeu) { S.quests.blocks = S.quests.blocks.filter((x) => x.id !== nb.id); S.quests.tasks = S.quests.tasks.filter((t) => t.block !== nb.id); }
    for (const k of ['cycle', 'volta', 'cobra']) { if (b['_' + k] != null) b[k] = b['_' + k]; delete b['_' + k]; }
    delete b.renovado;
  }
  if (S.loja.purchases.some((x) => x.premioOf === b.id && x.status === 'bag')) { S.loja.purchases = S.loja.purchases.filter((x) => !(x.premioOf === b.id && x.status === 'bag')); touch('loja'); } // v10.18: reabriu = o 🎁 ainda não usado volta
  delete b.canceled;
  delete b.doneAt;
  delete b.xp;
  const boss = S.quests.bosses.find((x) => x.block === b.id && x.st === 'done' && x.auto);
  if (boss) { boss.st = ''; delete boss.doneAt; delete boss.auto; }
}
function addLoot(t, d) {
  const closed = t.block && B(t.block)?.st === 'done';
  const loot = R.lootRoll(S, t, d, closed);
  if (!loot) return null;
  S.core.bonus ||= [];
  S.core.bonus.push({ id: uid('lt'), date: d, taskId: t.id, kind: 'loot', xp: loot.xp || 0, tickets: loot.tickets || 0, label: loot.label });
  touch('core');
  if (loot.itemId) {
    const it = S.loja.taverna.find((x) => x.id === loot.itemId);
    S.loja.purchases.push({ id: uid('p'), date: d, item: it.name, itemId: it.id, kind: 'loot', qty: 1, xp: 0, gold: 0, tickets: 0, status: 'bag', lootOf: t.id });
    touch('loja');
  }
  return loot;
}
/** v10.9 ▶ COMEÇAR 5 MIN: aguentou os 5 minutos → vitória pequena (no máx. R.COMECO_MAX por dia, 1 por tarefa). Devolve o XP ganho (0 = já tinha ganho). */
export function comecou(id) {
  const t = T(id), td = today(), hoje = R.comecoHoje(S, td);
  if (!t || hoje.length >= R.COMECO_MAX || hoje.some((b) => b.taskId === id)) return 0;
  commit(['core'], () => { S.core.bonus ||= []; S.core.bonus.push({ id: uid('cm'), date: td, taskId: id, kind: 'comeco', xp: R.COMECO_XP, label: '▶ começou' }); });
  return R.COMECO_XP;
}
/** v12.1 🧹 PAUSA DA CASA (pedido do dono: intercalar o trabalho criativo com uma tarefa rápida de casa e voltar).
 *  A oferta mora em js/pausa.js; aqui só o bônus: +PAUSA.XP por pausa feita, até PAUSA.MAX por dia, uma vez por tarefa. */
export const PAUSA = { XP: 5, MAX: 3, MIN: 50 };
export function pausaBonus(id) {
  const td = today(), hoje = (S.core.bonus || []).filter((b) => b.kind === 'pausa' && b.date === td);
  if (hoje.length >= PAUSA.MAX || hoje.some((b) => b.taskId === id)) return 0;
  commit(['core'], () => { (S.core.bonus ||= []).push({ id: uid('pz'), date: td, taskId: id, kind: 'pausa', xp: PAUSA.XP, label: '🧹 pausa da casa' }); }, { label: 'pausa da casa' });
  return PAUSA.XP;
}
/** v12.8 ⚡ PÔR EM DIA: terminou o passo a passo com pelo menos uma decisão = +10 XP, uma vez por dia */
export const EMDIA_XP = 10;
export function emdiaBonus() {
  const td = today();
  if ((S.core.bonus || []).some((b) => b.kind === 'emdia' && b.date === td)) return 0;
  commit(['core'], () => { (S.core.bonus ||= []).push({ id: uid('ed'), date: td, kind: 'emdia', xp: EMDIA_XP, label: '⚡ pôs em dia' }); }, { label: 'pôr em dia' });
  return EMDIA_XP;
}
/** v10.2 BAÚ NA PARADA: marco ⚔ concluído ou bloco grande passando da metade (uma vez por bloco) → baú pequeno garantido */
function addParada(t, d) {
  const p = R.parse(t), b = t.block && B(t.block);
  let ev = null;
  if (p.mini) ev = { kind: 'marco', key: t.id, title: t.text.replace(/^\s*⚔\s*/, '').replace(/\s*\(\d+\s*XP\)/i, '') };
  else if (b && !b.meio && b.st !== 'done') {
    const all = S.quests.tasks.filter((x) => x.block === b.id && x.st !== 'cancel'), done = all.filter((x) => !R.isOpen(x)).length;
    if (all.length >= R.PARADA_MIN && done * 2 >= all.length && (done - 1) * 2 < all.length) { b.meio = d; ev = { kind: 'meio', key: b.id, title: R.blockName(b), done, total: all.length }; }
  }
  if (!ev) return null;
  const loot = R.paradaRoll(S, ev.key, d);
  S.core.bonus ||= [];
  S.core.bonus.push({ id: uid('pd'), date: d, taskId: t.id, kind: 'parada', xp: loot.xp || 0, tickets: loot.tickets || 0, label: '🎁 ' + loot.label });
  touch('core');
  if (loot.itemId) {
    const it = S.loja.taverna.find((x) => x.id === loot.itemId);
    if (it) { S.loja.purchases.push({ id: uid('p'), date: d, item: it.name, itemId: it.id, kind: 'loot', qty: 1, xp: 0, gold: 0, tickets: 0, status: 'bag', lootOf: t.id }); touch('loja'); }
  }
  return { ...ev, loot };
}
/** v10.12 🎆 COMBO: concluiu até R.COMBO_GAP depois da anterior = o combo sobe; x2 em diante dá um bônus pequeno (teto por dia) */
function comboStep(t, d) {
  if (!R.neuroOn(S, 'combo') || R.isOpen(t)) return null;
  const now = Date.now(), c = S.core.combo, n = c && c.d === d && now - c.at <= R.COMBO_GAP ? (c.n || 0) + 1 : 1;
  S.core.combo = { d, n, at: now, task: t.id }; touch('core');
  if (n < 2) return { n, xp: 0 };
  const dia = (S.core.bonus || []).filter((b) => b.kind === 'combo' && b.date === d).reduce((a, b) => a + (b.xp || 0), 0);
  const xp = Math.max(0, Math.min(R.comboXp(n), R.COMBO_DAY_MAX - dia));
  if (xp) (S.core.bonus ||= []).push({ id: uid('cb'), date: d, taskId: t.id, kind: 'combo', xp, label: `🔥 COMBO x${n}` });
  return { n, xp };
}
/** v10.12 🃏 ÁLBUM: às vezes concluir solta uma figurinha do elenco (no máx. R.ALBUM_DAY_MAX por dia). Página completa e álbum completo = bônus. */
function stickerDrop(t, d, combo) {
  if (!R.neuroOn(S, 'album') || R.isOpen(t) || t.byClaude) return null;
  const A0 = (S.core.album ||= { log: [] }); A0.log ||= [];
  if (A0.log.some((x) => x.taskId === t.id && x.d === d) || A0.log.filter((x) => x.d === d).length >= R.ALBUM_DAY_MAX) return null;
  const roll = R.stickerRoll(t.id, d, combo);
  if (!roll) return null;
  const before = R.album(S), nova = !before.got[roll.id], shinyNova = roll.shiny && !before.got[roll.id]?.shiny;
  A0.log.push({ id: uid('fg'), s: roll.id, shiny: roll.shiny || undefined, d, taskId: t.id }); touch('core');
  if (shinyNova) (S.core.bonus ||= []).push({ id: uid('ab'), date: d, taskId: t.id, kind: 'album', page: 'brilho:' + roll.id, xp: R.ALBUM_SHINY_XP, label: '✨ figurinha brilhante' });
  return { ...roll, nova, rare: R.stickerRare(roll.id), ...albumPages(roll.id, d) };
}
/** página completa (+XP +1 🎟) e álbum completo (+XP +3 🎟): uma vez cada */
function albumPages(id, d) {
  const after = R.album(S), nome = id.split(':')[0], pg = after.pages.find((x) => x[0] === nome), bon = (S.core.bonus ||= []);
  let page = null, full = false;
  if (pg && pg[1] === pg[2] && !bon.some((b) => b.kind === 'album' && b.page === nome)) { page = nome; bon.push({ id: uid('ab'), date: d, kind: 'album', page: nome, xp: R.ALBUM_PAGE_XP, tickets: 1, label: `🃏 página completa: ${nome}` }); }
  if (after.n === after.total && !bon.some((b) => b.kind === 'album' && b.page === 'all')) { full = true; bon.push({ id: uid('ab'), date: d, kind: 'album', page: 'all', xp: R.ALBUM_FULL_XP, tickets: 3, label: '🃏 ÁLBUM COMPLETO' }); }
  return { page, full, n: after.n, total: after.total };
}
/** v10.12 🔄 TROCAR REPETIDAS: R.ALBUM_TRADE repetidas viram 1 figurinha que falta (de qualquer página; rara com a mesma sorte de 20%) */
export function albumTrade() {
  const a = R.album(S), sobra = Object.values(a.got).reduce((n, g) => n + g.n - 1, 0), falta = R.ALBUM_ALL.filter((id) => !a.got[id]);
  if (sobra < R.ALBUM_TRADE || !falta.length) return null;
  const rare = Math.random() < 0.2 && falta.some(R.stickerRare), pool = falta.filter((id) => R.stickerRare(id) === rare), pick = (pool.length ? pool : falta)[Math.floor(Math.random() * (pool.length ? pool : falta).length)];
  let out = null;
  commit(['core'], () => {
    const log = S.core.album.log, seen = new Set(); let tira = R.ALBUM_TRADE;
    // tira as repetidas mais novas (a 1ª de cada figurinha fica)
    const keep = []; for (const x of log) { if (seen.has(x.s)) keep.push(x); else seen.add(x.s); }
    const drop = new Set(keep.sort((x, y) => (x.d < y.d ? 1 : -1)).filter((x) => !x.shiny).slice(0, tira).map((x) => x.id));
    if (drop.size < tira) for (const x of keep) { if (drop.size >= tira) break; drop.add(x.id); }
    S.core.album.log = log.filter((x) => !drop.has(x.id));
    const d = today(); S.core.album.log.push({ id: uid('fg'), s: pick, d, trade: true });
    S.core.album.trades = (S.core.album.trades || 0) + 1;
    out = { id: pick, nova: true, rare: R.stickerRare(pick), trade: true, ...albumPages(pick, d) };
    return { feedback: { sticker: out } };
  }, { label: 'trocar figurinhas' });
  return out;
}
function removeLoot(t, day = null) { // v12: day = só o que caiu nesse dia (desfazer UMA rodada de um 🔁 não tira o das rodadas antigas)
  const n = (S.core.bonus || []).length, bl = t.block && B(t.block), noDia = (x) => !day || (x.date || x.d) === day;
  const hadMeio = !R.parse(t).mini && (S.core.bonus || []).some((b) => b.kind === 'parada' && b.taskId === t.id && noDia(b));
  S.core.bonus = (S.core.bonus || []).filter((b) => !((b.kind === 'loot' || b.kind === 'parada' || b.kind === 'combo' || b.kind === 'album') && b.taskId === t.id && noDia(b)));
  // v10.12: desmarcou = a figurinha e o combo dela saem (marcar de novo no mesmo dia solta a MESMA figurinha)
  if (S.core.album?.log?.some((x) => x.taskId === t.id && noDia(x))) { S.core.album.log = S.core.album.log.filter((x) => !(x.taskId === t.id && noDia(x))); touch('core'); }
  if (S.core.combo?.task === t.id) { S.core.combo = { ...S.core.combo, n: Math.max(0, (S.core.combo.n || 1) - 1), task: null }; touch('core'); }
  if (hadMeio && bl) delete bl.meio; // v10.2: desmarcou a que passou da METADE: o baú dela sai e pode cair de novo
  if (S.core.bonus.length !== n) touch('core');
  const m = S.loja.purchases.length;
  S.loja.purchases = S.loja.purchases.filter((p) => !(p.lootOf === t.id && p.status === 'bag' && noDia(p)));
  if (S.loja.purchases.length !== m) touch('loja');
}
/** v6.4: CONCLUIR TUDO de um bloco (um commit só; o bloco fecha sozinho se era o que faltava) */
export function doneAll(blockId) {
  const list = S.quests.tasks.filter((t) => t.block === blockId && R.isOpen(t));
  const b = B(blockId);
  if (!list.length && !(b && R.prontoFechar(S, b))) return;
  S._closedBlock = null; S._bossDown = null;
  return commit(['quests'], () => {
    const d = today(); let n = 0;
    let parada = null;
    for (const t of list) if (R.isOpen(t)) { completeTask(t, d); n++; parada = (!R.isOpen(t) && addParada(t, d)) || parada; }
    checkBlock(blockId, d, true); // v13.2: o ✓ do cabeçalho conclui o que falta E fecha o bloco
    return { msg: n ? `✓ ${n} tarefa(s) concluída(s) e o bloco fechado.` : '✓ Bloco fechado.', feedback: { closedBlock: S._closedBlock, boss: S._bossDown || undefined, parada } };
  }, { label: 'concluir tudo do bloco' });
}
/** v10.5 (pedido do dono): CANCELAR o bloco inteiro. As tarefas abertas viram canceladas e o bloco fecha SEM XP (b.canceled).
 *  Um commit só: o ↩ desfaz tudo. BOSS não cancela por aqui (tire dos BOSSES antes). */
export function cancelBlock(blockId) {
  const b = B(blockId);
  if (!b || b.st === 'done') return;
  return commit(['quests'], () => {
    const d = today(); let n = 0;
    if (b.group === 'bs') S.quests.bosses = S.quests.bosses.filter((x) => x.block !== b.id || x.st === 'done'); // v11.5: boss também se cancela (sem XP)
    for (const t of S.quests.tasks) if (t.block === b.id && (R.isOpen(t) || t.st === 'sent')) { t.st = 'cancel'; t.cancelAt = d; n++; }
    Object.assign(b, { st: 'done', doneAt: d, xp: 0, canceled: true });
    return { msg: `✕ "${R.blockName(b)}" cancelado${n ? ` (${n} tarefa${n > 1 ? 's' : ''} junto)` : ''}. Dá pra desfazer no ↩.` };
  }, { label: 'cancelar bloco' });
}
/** v7.1: concluir VÁRIAS de uma vez (Shift + clique no PC, segurar e arrastar no celular, ≡ CONCLUIR TUDO). Um commit só: o ↩ desfaz tudo.
 *  Pula as que só podem ser concluídas em outro lugar (tarefa-mãe de bloco aberto, subtarefa que veio do BREAKDOWN). */
export function doneMany(ids) {
  const list = [...new Set(ids)].map(T).filter((t) => t && R.isOpen(t));
  if (!list.length) return { error: 'Nenhuma dessas dá pra concluir daqui.' };
  S._closedBlock = null; S._bossDown = null;
  return commit(['quests'], () => {
    const d = today(); let n = 0;
    let parada = null;
    for (const t of list) if (R.isOpen(t)) { completeTask(t, d); n++; parada = (!R.isOpen(t) && addParada(t, d)) || parada; }
    return { msg: `✓ ${n} tarefa(s) concluída(s) de uma vez. ↩ desfaz.`, feedback: { closedBlock: S._closedBlock, boss: S._bossDown || undefined, parada } };
  }, { label: 'concluir várias' });
}
export function toggleDone(id, at) {
  const t = T(id);
  if (!t) return;
  S._closedBlock = null; S._bossDown = null;
  return commit(['quests'], () => {
    if (t.st === 'done' || t.st === 'sent') { uncompleteTask(t); return { msg: null }; }
    if (R.feitoHoje(t)) { undoRound(t); return { msg: `↺ ${String(t.text).replace(/\s*\(\d+\s*XP\)/i, '')}: a rodada de hoje foi desfeita` }; } // v12: 🔁 COBRADO feito hoje: tocar de novo desfaz
    const d = today();
    const auto = completeTask(t, d);
    const parada = !R.isOpen(t) ? addParada(t, d) : null;
    const loot = parada ? null : addLoot(t, d);
    const combo = comboStep(t, d), sticker = stickerDrop(t, d, combo?.n || 0); // v10.12 🎆 COMBO e 🃏 ÁLBUM
    const b = S._closedBlock;
    return { feedback: { closedBlock: b, autoDone: auto, task: t, loot, parada, sent: t.st === 'sent', boss: S._bossDown || undefined, combo, sticker } };
  }, { at });
}
/** v13.4 (pedido do dono: "um botão pra resetar o prazo dos rituais e vai e volta sem marcar concluído"): ↻ ZERAR = o prazo vai pro próximo
 *  como se tivesse feito hoje, SEM XP, sem mosca, sem custo (pular a vez). Tarefa ou bloco (isB). */
export function ritZerar(id, isB = false) {
  const x = isB ? B(id) : T(id);
  if (!x || !x.cycle) return;
  const td = today(), d = R.nextVolta(x.volta, td) || addDays(td, 7), nome = String(isB ? R.blockName(x) : x.text).replace(/\s*\(\d+\s*XP\)/i, '').slice(0, 50);
  return commit(['quests'], () => {
    if (x.st === 'sent') { x.st = 'open'; delete x.sentAt; delete x.backAt; }
    x.due = d; x.dueSet = td; delete x.autoUrg;
    return { msg: `↻ ${nome}: pulou esta vez · próximo ${fmtDM(d)}` };
  });
}
/** 🔁 VAI E VOLTA: voltou com correções (nova rodada) ou foi aprovado (encerra) */
/** v10.7 (pedido do dono): VOLTOU = nova rodada com prazo NOVO GRÁTIS (não conta como adiamento: sem mosca, sem custo; mudar no mesmo dia também é grátis) */
export function cycleBack(id, due = null) {
  const t = T(id);
  if (!t) return;
  return commit(['quests'], () => { voltaBack(t, due || addDays(today(), 2)); return { msg: `↩ ${t.text}: ${(t.rounds || []).length + 1}ª rodada${t.due ? ` · prazo ${fmtDM(t.due)}` : ''}` }; });
}
export function cycleApprove(id) {
  const t = T(id);
  if (!t) return;
  return commit(['quests'], () => {
    Object.assign(t, { st: 'done', doneAt: today(), xp: 0, approved: true, bonusXp: 20 });
    delete t.sentAt;
    if (t.block) checkBlock(t.block, today());
    return { msg: `✅ APROVADO E DESPACHADO: ${t.text} · +20 XP`, feedback: { closedBlock: S._closedBlock } };
  });
}
export function setStatus(id, st) {
  const t = T(id);
  if (!t || t.st === st) return;
  if (st === 'done' && R.feitoHoje(t)) return; // v13.4 (bug do dono: "concluir na SEMANA não some, dá pra farmar XP infinito"): 🔁 só conclui UMA vez por dia
  return commit(['quests'], () => {
    if (t.st === 'done' || t.st === 'sent') uncompleteTask(t);
    if (st === 'done') { completeTask(t, today()); addLoot(t, today()); return; }
    t.st = st;
    if (st === 'cancel') { t.cancelAt = today(); checkParent(t.parent, today()); if (t.block) checkBlock(t.block, today()); }
    else delete t.cancelAt;
  });
}
/** custo de EMPURRAR o prazo de uma tarefa: 1ª vez RESCHED XP, depois dobra (até RESCHED_CAP vezes). Antecipar ou dar prazo novo não custa. */
export function reschedBase(t, newDue) {
  if (!t || !t.due || (newDue && newDue <= t.due) || R.livre(t)) return 0; // v12: 🔁 LIVRE muda de dia de graça (sem mosca) // v9.9: tirar o prazo (newDue vazio) conta como adiar: vira TREM e junta mosca, igual remarcar
  if (t.dueSet === today()) return 0; // v8.8 (pedido do dono): acabou de pôr o prazo hoje e mudou no mesmo dia = não paga
  return Math.min(R.C.RESCHED * 2 ** (t.rs || 0), R.C.RESCHED * R.RESCHED_CAP);
}
/** 1 remarcação grátis por semana (vale a primeira que você fizer) */
export const freeResched = () => true; // v12.1 (pedido do dono: "o XP é da loja"): ADIAR É GRÁTIS. O castigo de adiar continua: mosca, ⭐ CHATA no 2º, time box no 3º e LAMBEHOMI no 5º
export const reschedCost = (t, newDue, mult = 1) => (reschedBase(t, newDue) && freeResched() ? 0 : Math.round(reschedBase(t, newDue) * mult));
/** v10.10: desconto do ADIAR COM PASSO: cada passo novo tira 25% do preço, até pagar 25% */
export const stepMult = (n) => Math.max(R.STEP_MIN, 1 - R.STEP_OFF * (n || 0));
export const useFree = () => { (S.core.freeResched ||= {})[weekStart(today())] = true; };
/** mais um adiamento: conta a mosca, a 4ª chama o LAMBEHOMI (v10.2) e, v10.7 (pedido do dono), a partir do 2º a tarefa vira ⭐ CHATA sozinha
 *  (só uma vez: se você tirar a ⭐ na mão, ela não volta) */
export function bumpRs(t) {
  t.rs = (t.rs || 0) + 1; if (t.rs >= R.LAMBE_RS) t.lambe = true;
  if (t.rs >= 2 && !t.star && !t.starOff) { t.star = true; t.starAuto = true; S._autoStar = t; }
}
export function chargeResched(t, cost) {
  const id = uid('p');
  S.loja.purchases.push({ id, date: today(), item: `REMARCAR · ${String(t.text).replace(/^(↳|>)\s*/, '').slice(0, 40)}`, kind: 'remarca', qty: 1, xp: cost, gold: 0, tickets: 0, status: 'used', usedAt: today(), taskId: t.id });
  bumpRs(t);
  return id;
}
export function updateTask(id, patch) {
  const t = T(id);
  if (!t) return;
  // v9.7 (pedido do dono): bloco e subtarefa têm prazos independentes (nenhum empurra nem segura o outro)
  // v5.16 E) time boxing: remarcada 3x, só empurra de novo com horário + duração (patch.box) ou cancelando
  if ('due' in patch && patch.due && t.due && patch.due > t.due && R.reschedLocked(S, t) && !patch.box) return { error: `"${String(t.text).replace(/\s*\(\d+\s*XP\)/i, '').slice(0, 50)}" já foi remarcada ${t.rs}x. Pra empurrar de novo, abra a tarefa e marque um horário e uma duração (time box), ou cancele.`, locked: true };
  // v10.10 (pedido do dono): ADIAR COM PASSO paga menos (−25% por passo, mínimo 25%): `_mult` vem do setDue
  const mult = patch._mult ?? 1; delete patch._mult;
  const base = 'due' in patch ? reschedBase(t, patch.due || null) : 0, free = base > 0 && freeResched(), cost = free ? 0 : Math.round(base * mult);
  if (cost && R.totals(S).balance < cost) return { error: `Faltam ${cost - R.totals(S).balance} XP pra remarcar (custa ${cost} XP). Conclua algo ou mantenha o prazo.` };
  const rescue = 'due' in patch && patch.due && t.due && t.due < today() && patch.due >= today(); // remarcou uma atrasada = resgate
  return commit(cost || rescue ? ['quests', 'loja', 'core'] : free ? ['quests', 'core'] : ['quests'], () => {
    if (rescue) S.core.rescue = today();
    if (cost) { chargeResched(t, cost); }
    if (free) { useFree(); bumpRs(t); }
    if ('text' in patch) patch.text = normalizeText(patch.text);
    if (patch.box?.at) patch.at = patch.box.at; // v10.8 (bug do dono): o horário do time box é o horário dela no MEU DIA
    if ('due' in patch && patch.due && !t.due) t.dueSet = today(); // v8.8: prazo posto hoje (antes não tinha): mudar hoje é de graça
    if (patch.block !== undefined || patch.area !== undefined) {
      // mudar de lista/bloco: leva junto os passos ↳ e vai pro fim do destino
      const nb = patch.block || null, na = nb ? 'block' : patch.area ?? t.area;
      if (nb !== (t.block || null) || na !== t.area) {
        const moving = [t, ...S.quests.tasks.filter((x) => x.parent === t.id)];
        let ord = maxOrd() + 1;
        for (const k of moving) {
          k.area = na;
          if (nb) k.block = nb; else delete k.block;
          k.ord = ord++;
        }
        delete t.parent;
      }
      delete patch.block;
      delete patch.area;
    }
    const oldDue = t.due || null;
    Object.assign(t, patch);
    if (!t.due) t.due = null;
    if ('due' in patch && oldDue && (!t.due || t.due > oldDue)) followDue(t, oldDue);
  });
}
/** v10.13 (pedido do dono: "os passos da tarefa-mãe que remarco ficam no mesmo lugar no MEU DIA e eu pago de novo pra adiar"):
 *  ADIAR a mãe leva junto, DE GRAÇA, os passos abertos que venciam até o prazo antigo dela (os de prazo próprio mais longe ficam).
 *  E os dias de 📅 APARECE NO MEU DIA que já passaram (hoje e antes) saem, pra ela sumir de hoje. */
function followDue(t, oldDue) {
  const td = today(), nd = t.due;
  const cut = (x) => { if (x.dias?.length) { const ds = x.dias.filter((d) => d > td || (nd && d >= nd)); if (ds.length !== x.dias.length) { if (ds.length) x.dias = ds; else delete x.dias; } } };
  cut(t);
  for (const k of descendants(t)) {
    if (!R.isOpen(k) || !k.due) continue;
    if (k.due <= oldDue && (!nd || k.due < nd)) { k.due = nd || null; cut(k); } // só os que venciam junto (ou antes) da mãe: prazo próprio mais longe fica
  }
}
export function deleteTask(id) {
  return commit(['quests'], () => {
    const kill = new Set([id, ...S.quests.tasks.filter((x) => x.parent === id).map((x) => x.id)]);
    const t = T(id);
    S.quests.tasks = S.quests.tasks.filter((x) => !kill.has(x.id));
    if (t?.parent) checkParent(t.parent, today()); // v12.1
    if (t?.block) checkBlock(t.block, today());
    for (const d of Object.keys(S.core.missions || {})) S.core.missions[d] = S.core.missions[d].filter((x) => !kill.has(x));
  });
}
export function moveTask(id, dir) {
  const t = T(id);
  if (!t) return;
  return commit(['quests'], () => {
    const sameLevel = container(t).filter((x) => (t.parent ? x.parent === t.parent : !x.parent)).sort((a, b) => a.ord - b.ord);
    const i = sameLevel.indexOf(t), j = i + dir;
    if (j < 0 || j >= sameLevel.length) return;
    const o = sameLevel[j];
    // move junto os passos ↳ de cada um
    const withSteps = (x) => [x, ...descendants(x)]; // v10.2: leva os passos dos passos junto
    const ga = withSteps(t), gb = withSteps(o);
    const first = dir < 0 ? gb : ga, second = dir < 0 ? ga : gb;
    const ords = [...first, ...second].map((x) => x.ord).sort((a, b) => a - b);
    [...second, ...first].forEach((x, k) => { x.ord = ords[k]; });
  });
}
export function updateBlock(id, patch) {
  const b = B(id);
  if (!b) return;
  const wasBoss = b.group === 'bs';
  return commit(['quests'], () => {
    Object.assign(b, patch); if (!b.due) b.due = null; // v9.7: o prazo do bloco não mexe no das subtarefas
    if (b.group === 'bs') ensureBosses(); else if (wasBoss) S.quests.bosses = S.quests.bosses.filter((x) => x.block !== b.id || x.st === 'done'); // v9.9
  });
}
/** v9.0 (pedido do dono): arrastar uma subtarefa pra cima de outra = vira passo ↳ dela (os passos dela vão junto, pro mesmo pai) */
/** v10.2 (pedido do dono: "passo do passo do passo, infinitamente"): todos os descendentes de uma tarefa (passos, passos dos passos…) na ordem */
export function descendants(t) {
  const out = [], walk = (id, n) => { if (n > 12) return; for (const k of S.quests.tasks.filter((x) => x.parent === id).sort((a, b) => a.ord - b.ord)) { out.push(k); walk(k.id, n + 1); } };
  walk(t.id, 0); return out;
}
const arrow = (x) => { if (!/^\s*(↳|>)/.test(x.text)) x.text = '↳ ' + String(x.text || '').replace(/^\s*⚔\s*/, ''); };
/** v9.9: todo bloco na janela BOSSES tem o boss dele (antes, mandar um bloco pra lá não fazia ele aparecer). Roda dentro de um commit. */
export function ensureBosses() {
  let n = 0;
  for (const b of S.quests.blocks) if (b.group === 'bs' && b.st !== 'done' && !S.quests.bosses.some((x) => x.block === b.id)) { S.quests.bosses.push({ id: uid('b'), text: b.title, xp: R.C.XP_BOSS, st: '', ord: b.ord || maxOrd() + 1, block: b.id }); n++; }
  return n;
}
/** v5.14: liga/desliga e horários da neurociência (settings.neuro) */
/** v8.4: tarefa arrastada pra uma lista de COR. A cor da tarefa-mãe é a do bloco (muda lá também). URGENTE sem prazo ganha prazo hoje.
 *  `before` = soltou em cima de outra tarefa da mesma lista: só muda a ordem. */
/** v9.4: o ASSUNTO de uma tarefa solta ('' = CAIXA DE ENTRADA) */
export function setCat(id, cat) {
  const t = T(id); if (!t || t.block) return;
  return commit(['quests'], () => { if (cat) t.cat = cat; else delete t.cat; }, { label: 'mudar de assunto' });
}
export function setCor(id, cor, before) {
  const t = T(id); if (!t) return;
  return commit(['quests'], () => {
    const color = R.COR_COLOR[cor];
    if (cor === 'wait') { if (R.isOpen(t)) t.st = 'wait'; }
    else {
      if (t.st === 'wait') { t.st = ''; delete t.who; delete t.dep; }
      if (color) t.color = color; else delete t.color;
      if (cor === 'urg' && !t.due) { t.due = today(); }
      if (t.due && t.due <= today()) t.autoUrg = t.due; // tirou de URGENTE de propósito: não volta sozinha hoje
    }
    const bt = before && T(before);
    if (bt && bt.id !== t.id) t.ord = bt.ord - 0.001;
  }, { label: 'mudar de lista' });
}
/** v8: 🪰 MOSCA MORTA. "ainda parado" = lembra de novo em 7 dias; "voltar a andar" = sai do PARADO (vira CHEGANDO, amarelo). */
export function moscaSeen(ids) {
  commit(['core'], () => { const m = (S.core.moscaMorta ||= {}), td = today(); for (const id of ids) m[id] = td; }, { noUndo: true, quiet: true });
}
export function moscaWake(id) {
  const b = S.quests.blocks.find((x) => x.id === id);
  if (b) return updateBlock(id, { color: 'yellow' });
  const t = S.quests.tasks.find((x) => x.id === id);
  if (t) return commit(['quests'], () => { delete t.color; });
}
// ───────────────────────── v2: QUADRO ─────────────────────────
/** v9.0: quantos itens o ATUALIZAR vai arquivar (pra dizer ANTES, na pergunta) */
export function archivePreview() {
  const q = S.quests, closed = q.blocks.filter((b) => b.st === 'done'), ids = new Set(closed.map((b) => b.id));
  const fin = q.tasks.filter((t) => !ids.has(t.block) && (t.st === 'done' || t.st === 'cancel') && !q.tasks.some((k) => k.parent === t.id && R.isOpen(k)));
  return { tasks: fin.filter((t) => t.st === 'done').length, canceled: fin.filter((t) => t.st === 'cancel').length, blocks: closed.length, inBlocks: q.tasks.filter((t) => ids.has(t.block)).length };
}
/** 🔄 ATUALIZAR: arquiva já tudo que está ✔/✖ (listas e blocos fechados) */
export function archiveNow() {
  const td = today(), q = S.quests;
  return commit(['quests', 'core'], () => {
    const toArq = (kind, item) => {
      const m = (item.doneAt || item.cancelAt || td).slice(0, 7);
      S.arq[m] ||= { v: 1, tasks: [], blocks: [] };
      S.arq[m][kind] ||= [];
      S.arq[m][kind].push({ ...item, archivedAt: td });
      touch('arq-' + m);
      S.core.archiveMonths = [...new Set([...(S.core.archiveMonths || []), m])].sort();
    };
    const closed = q.blocks.filter((b) => b.st === 'done');
    for (const b of closed) { toArq('blocks', b); for (const t of q.tasks.filter((t) => t.block === b.id)) toArq('tasks', { ...t, group: b.group, blockTitle: b.title }); }
    const ids = new Set(closed.map((b) => b.id));
    const fin = q.tasks.filter((t) => !ids.has(t.block) && (t.st === 'done' || t.st === 'cancel') && !q.tasks.some((k) => k.parent === t.id && R.isOpen(k)));
    for (const t of fin) { const b = t.block ? B(t.block) : null; toArq('tasks', b ? { ...t, group: b.group, blockTitle: b.title } : t); }
    const drop = new Set(fin.map((t) => t.id));
    q.tasks = q.tasks.filter((t) => !drop.has(t.id) && !ids.has(t.block));
    q.blocks = q.blocks.filter((b) => !ids.has(b.id));
    return { msg: `🔄 ${fin.length + closed.length} item(ns) arquivado(s).` };
  });
}
/** organizar por data: ❗ prioridade, depois prazo, sem data no fim, ⏳ aguardando agrupado embaixo */
export function sortContainer({ area, block }) {
  return commit(['quests'], () => {
    const list = S.quests.tasks.filter((t) => (block ? t.block === block : !t.block && t.area === area));
    // v10.10 (pedido do dono: "ao reorganizar, passos iam parar embaixo de outra tarefa"): cada tarefa leva TODOS os passos dela
    // (passo do passo também, em qualquer profundidade); passo cuja mãe não está aqui conta como tarefa de cima
    const ids = new Set(list.map((t) => t.id));
    const tops = list.filter((t) => !t.parent || !ids.has(t.parent));
    const key = (t) => [t.st === 'done' || t.st === 'cancel' ? 3 : t.st === 'wait' || t.st === 'sent' ? 2 : t.prio ? 0 : 1, t.due || '9999-99-99', t.ord];
    tops.sort((a, b) => { const x = key(a), y = key(b); return x[0] - y[0] || x[1].localeCompare(y[1]) || x[2] - y[2]; });
    const ords = list.map((t) => t.ord).sort((a, b) => a - b), seen = new Set();
    let i = 0, last = -Infinity; // ords repetidos (de mexidas antigas) viram distintos, senão a ordem na tela fica no acaso
    const put = (t) => { if (seen.has(t.id)) return; seen.add(t.id); t.ord = last = Math.max(ords[i++], last + 0.001); for (const k of list.filter((k) => k.parent === t.id).sort((a, b) => a.ord - b.ord)) put(k); };
    tops.forEach(put);
    for (const t of list.filter((t) => !seen.has(t.id)).sort((a, b) => a.ord - b.ord)) put(t); // ciclo ou sobra: não some
  });
}
/** arrastar e soltar: move a tarefa (com os passos ↳) para outra lista/bloco, antes de `before` */
export function dropTask(id, { area, block, before }) {
  const t = T(id);
  if (!t) return;
  // soltar numa LISTA muda a data (a lista é a data). Empurrar pra frente segue a regra de remarcação; mudar a ordem dentro da mesma lista não mexe em nada.
  const toList = !block && area && (t.block || t.area !== area);
  const nd = toList && area !== 'wait' ? R.dueForList(area, today(), t.due) : undefined;
  const base = nd !== undefined ? reschedBase(t, nd) : 0, free = base > 0 && freeResched(), cost = free ? 0 : base;
  if (cost && R.totals(S).balance < cost) return { error: `Faltam ${cost - R.totals(S).balance} XP pra remarcar (custa ${cost} XP).` };
  return commit(cost ? ['quests', 'loja'] : free ? ['quests', 'core'] : ['quests'], () => {
    if (toList) {
      if (cost) chargeResched(t, cost);
      if (free) { useFree(); bumpRs(t); }
      if (area === 'wait') { if (R.isOpen(t)) t.st = 'wait'; }
      else { if (t.st === 'wait') { t.st = ''; delete t.who; delete t.dep; } t.due = nd; }
    }
    const moving = [t, ...descendants(t)]; // v10.11: leva os passos dos passos também (antes só os diretos)
    const target = before ? T(before) : null;
    if (target && moving.includes(target)) return;
    for (const k of moving) { k.area = block ? 'block' : area; if (block) k.block = block; else delete k.block; }
    // v10.11 (bug do dono: não dava pra desfazer um passo): quem é solto ANTES de uma tarefa vira IRMÃ dela.
    // Antes de uma tarefa normal (ou no fim do bloco) = tarefa normal; antes de um passo = passo da mesma mãe.
    const np = block && target && target.block === block && target.parent && T(target.parent) && !moving.includes(T(target.parent)) ? target.parent : null;
    if (np) { if (t.parent !== np) { t.parent = np; arrow(t); } } else if (t.parent) { delete t.parent; unArrow(t); }
    const dest = S.quests.tasks.filter((k) => !moving.includes(k) && (block ? k.block === block : !k.block && k.area === area)).sort((a, b) => a.ord - b.ord);
    const i = target ? dest.indexOf(target) : dest.length;
    const lo = i > 0 ? dest[i - 1].ord : (dest[0]?.ord ?? 1) - 1, hi = i < dest.length ? dest[i].ord : lo + moving.length + 1;
    moving.forEach((k, j) => { k.ord = lo + ((hi - lo) * (j + 1)) / (moving.length + 1); });
    const b = block ? B(block) : null;
    if (b?.st === 'done' && R.isOpen(t)) reopenBlock(b);
  });
}
// ───────────────────────── v5.16: BULLET JOURNAL ─────────────────────────
/** A) a migração deste mês já foi oferecida (não pergunta de novo sozinha) */
export function markMigrated() {
  if (S.core.migrated === R.ym()) return;
  commit(['core'], () => { S.core.migrated = R.ym(); }, { noUndo: true });
}
/** A) ✓ ainda vale: ganha a data (se não tinha) e não aparece de novo neste mês */
export function migrateKeep(id, due) {
  const t = T(id);
  if (!t) return;
  return commit(['quests'], () => { t.mig = R.ym(); if (!t.due && due) t.due = due; });
}
/** F) empurra pra amanhã, SEM custo, as tarefas que passaram do limite de HOJE (planejar não é remarcar) */
/** empurra pra AMANHÃ sem custo (sem mosca, sem contar adiamento). v10.14: vale pro TETO DO DIA (só o que vence hoje ou está no dia
 *  por "trabalhar também em") e pro DIA DE RESPIRO (`respiro: true`: atrasadas também, 1 vez por semana). */
export function pushTomorrow(ids, { respiro = false } = {}) {
  const td = today(), tm = addDays(td, 1), list = ids.map(T).filter((t) => t && R.isOpen(t) && ((t.due && (respiro ? t.due <= td : t.due === td)) || (t.dias || []).includes(td)));
  if (!list.length && !respiro) return;
  return commit(respiro ? ['quests', 'core'] : ['quests'], () => {
    for (const t of list) {
      if (t.due && t.due <= td) { const old = t.due; t.due = tm; t.dueSet = td; followDue(t, old); }
      if ((t.dias || []).includes(td)) { t.dias = t.dias.filter((x) => x !== td); if (!t.dias.length) delete t.dias; }
    }
    if (respiro) (S.core.respiro ||= []).push(td), S.core.respiro = S.core.respiro.slice(-12);
    return { feedback: { msg: respiro ? `🌬 DIA DE RESPIRO: ${list.length} coisa(s) foram pra AMANHÃ, sem custo. Hoje é só o que importa.` : `🌿 ${list.length} coisa(s) foram pra AMANHÃ, sem custo.` } };
  });
}
/** v12.2 LIMITE DE 7 POR DIA: o que você não escolheu sai do dia `d` e vai pro próximo dia com vaga (menos de 7), sem custo nem mosca.
 *  Atrasada não sai (ela usa o adiar normal). Quem está no dia só por "aparece no MEU DIA em" perde só esse dia. */
export function seteMove(d, ids) {
  const td = today(), list = ids.map(T).filter((t) => t && R.isOpen(t) && !(t.due && t.due < td));
  if (!list.length) return;
  return commit(['quests'], () => {
    const extra = {}, vaga = (x) => R.cargaDia(S, x, td).length + (extra[x] || 0) < R.SETE;
    for (const t of list) {
      let x = addDays(d, 1); for (let i = 0; i < 90 && !vaga(x); i++) x = addDays(x, 1);
      if ((t.dias || []).includes(d) && t.due !== d && !(d === td && t.due && t.due <= td)) { t.dias = t.dias.filter((y) => y !== d); if (!t.dias.length) delete t.dias; continue; }
      const old = t.due; t.due = x; t.dueSet = td; followDue(t, old); extra[x] = (extra[x] || 0) + 1;
      if ((t.dias || []).includes(d)) { t.dias = t.dias.filter((y) => y !== d); if (!t.dias.length) delete t.dias; }
    }
    return { feedback: { msg: `📅 ${list.length} coisa(s) foram pro próximo dia com vaga, sem custo.` } };
  }, { label: 'escolher as 7' });
}
/** v13.4 (pedido do dono: "refaz a janela do máximo 7 pra funcionar direito"): tira UMA tarefa do dia cheio `d` pra `day`, sem custo e
 *  sem mosca (como o seteMove). Se ela só estava no dia por 📅 APARECE NO MEU DIA EM, troca o dia de trabalho (o prazo fica).
 *  Atrasada NÃO passa por aqui (a tela usa o adiar normal, setDue). */
export function seteMoveTo(d, id, day) {
  const t = T(id), td = today();
  if (!t || !R.isOpen(t) || !day || day < td || (t.due && t.due < td)) return;
  return commit(['quests'], () => {
    const soDias = (t.dias || []).includes(d) && t.due !== d;
    if (soDias) { t.dias = [...new Set([...t.dias.filter((y) => y !== d), day])].sort(); return { msg: `📅 Trabalhar nela ${fmtDM(day)} (o prazo continua).` }; }
    const old = t.due; t.due = day; t.dueSet = td; followDue(t, old);
    if ((t.dias || []).includes(d)) { t.dias = t.dias.filter((y) => y !== d); if (!t.dias.length) delete t.dias; }
    return { msg: `📅 → ${fmtDM(day)}, sem custo.` };
  }, { label: 'tirar do dia cheio' });
}
/** G) pato de borracha: o que eu tentei, o que funcionou, o que não funcionou (fica na tarefa) */
export function saveDuck(taskId, note) {
  const t = taskId && T(taskId), n = { date: today(), tried: String(note.tried || '').slice(0, 400), ok: String(note.ok || '').slice(0, 400), nok: String(note.nok || '').slice(0, 400) };
  if (!n.tried && !n.ok && !n.nok) return;
  return commit(t ? ['quests'] : ['core'], () => {
    if (t) { t.duck = [...(t.duck || []), n].slice(-5); return; }
    S.core.duck = [...(S.core.duck || []), n].slice(-20);
  });
}
/** v6: o mapa é de balões e setas ({ nodes, links }); o formato antigo (texto) ainda é aceito e vira balões ao abrir */
/** v9.9 (pedido do dono: usar os MARCADORES que já existem): liga/desliga um marcador da tarefa.
 *  k = 'prio' (🐸 SAPO, fica em t.prio) · 'star' (⭐ chata x2) · 'home' (🛡 casa) · 'money' (💰 dinheiro); os 3 últimos moram no texto */
/** v10.8 (pedido do dono): os rituais também têm marcadores (campos no próprio ritual) */
export const RIT_MARKS = ['prio', 'star', 'quick', 'home', 'money', 'goal'];
export const MARKS = { prio: '🐸 SAPO', star: '⭐ CHATA', home: '🛡 CASA', money: '$ DINHEIRO', goal: '🎯 META', mini: '⚔ MINI-BOSS', quick: '⚡ RÁPIDA' };
/** v10.7 (pedido do dono): todos os marcadores moram em campos, nenhum preso ao título. Vale pra tarefa e pra bloco. */
export const hasMark = (t, k) => (k === 'prio' ? !!t.prio : !!R.parse(t)[k]);
export function toggleMark(id, k) {
  const t = T(id) || B(id); if (!t) return;
  return commit(['quests'], () => {
    if (hasMark(t, k)) { delete t[k]; if (k === 'star') t.starOff = true; } // tirou a ⭐ na mão: o adiamento não põe de novo
    else t[k] = true;
  });
}
/** tira os símbolos de marcador do texto/título e devolve quais estavam lá (usado na migração v10-marks e ao salvar o texto) */
export function stripMarks(text, { mini = true } = {}) {
  let x = String(text || ''); const mk = {};
  const pre = (x.match(/^\s*(↳|>)\s*/) || [''])[0]; x = x.slice(pre.length);
  if (mini && /^\s*⚔\uFE0F?\s*/u.test(x)) { mk.mini = true; x = x.replace(/^\s*⚔\uFE0F?\s*/u, ''); }
  for (const [k, re] of [['star', /⭐\uFE0F?\s*/gu], ['home', /🛡\uFE0F?\s*/gu], ['goal', /🎯\uFE0F?\s*/gu]]) if (re.test(x)) { mk[k] = true; x = x.replace(re, ''); }
  if (/(?<!\d\s*)💰/u.test(x)) { mk.money = true; x = x.replace(/\s*(?<!\d\s*)💰\s*/gu, ' '); } // "3000💰" e "1900 💰" são VALOR: ficam no texto
  return { text: (pre + x).replace(/\s{2,}/g, ' ').trim(), mk };
}
// ───── v10.15 MODELOS DE PASSOS (ideia do goblin.tools, pedido do dono): os passos de uma tarefa viram um modelo pra reaproveitar ─────
/** core.modelos = [{ id, name, passos: ['…'], at }] (até 20). Mesmo nome = atualiza */
export function saveModelo(name, passos) {
  name = String(name || '').trim().slice(0, 40);
  passos = (passos || []).map((x) => String(x).replace(/^\s*(↳|>)+\s*/, '').trim().slice(0, 120)).filter(Boolean).slice(0, 15);
  if (!name || !passos.length) return { error: 'O modelo precisa de um nome e de pelo menos 1 passo.' };
  return commit(['core'], () => {
    const l = (S.core.modelos ||= []), old = l.find((m) => m.name.toLowerCase() === name.toLowerCase());
    if (old) Object.assign(old, { passos, at: today() }); else l.unshift({ id: uid('md'), name, passos, at: today() });
    S.core.modelos = l.slice(0, 20);
    return { modelo: old || S.core.modelos[0], msg: `🧩 Modelo "${esc(name)}" guardado (${passos.length} passo${passos.length > 1 ? 's' : ''}).` };
  });
}
export function delModelo(id) { return commit(['core'], () => { S.core.modelos = (S.core.modelos || []).filter((m) => m.id !== id); }); }
/** cria os passos ↳ do modelo dentro da tarefa (num ↩ só) */
export function useModelo(taskId, modeloId) {
  const t = S.quests.tasks.find((x) => x.id === taskId), m = (S.core.modelos || []).find((x) => x.id === modeloId);
  if (!t || !m) return { error: 'Modelo não encontrado.' };
  return batch('usar modelo', () => { for (const p of m.passos) addTask({ text: '↳ ' + p, block: t.block, parent: t.id }); return { n: m.passos.length }; }, `🧩 ${m.passos.length} passo${m.passos.length > 1 ? 's' : ''} do modelo "${esc(m.name)}".`);
}
/** v10.18: o mesmo, num BLOCO novo: cada passo do modelo vira uma tarefa do bloco */
export function useModeloBlock(blockId, modeloId) {
  const m = (S.core.modelos || []).find((x) => x.id === modeloId); if (!m || !B(blockId)) return { error: 'Modelo não encontrado.' };
  return batch('usar modelo', () => { for (const p of m.passos) addTask({ text: p, block: blockId }); return { n: m.passos.length }; }, `🧩 ${m.passos.length} tarefa${m.passos.length > 1 ? 's' : ''} do modelo "${esc(m.name)}".`);
}
// ───── v10.16 📌 COMPROMISSO × 🌱 PLANO ─────
/** liga/desliga o PLANO numa tarefa ('t') ou bloco ('b'). Plano não tem dia (só mês): o prazo sai. Quem chama cuida do custo
 *  (tarefa com prazo passa antes pelo setDue(id, '')). mes = 'AAAA-MM' ou '' (algum dia). */
export function setPlano(kind, id, on, mes = '') {
  const x = kind === 'b' ? B(id) : T(id); if (!x) return;
  return commit(['quests'], () => {
    if (on) { x.plano = true; if (mes) x.mes = mes; else delete x.mes; x.due = kind === 'b' ? null : undefined; if (kind === 't') { delete x.due; delete x.at; delete x.horas; } else { delete x.at; delete x.dias; } }
    else { delete x.plano; delete x.mes; }
    return { msg: on ? `🌱 Virou PLANO${mes ? ` pra ${R.mesNome(mes)}` : ' (algum dia)'}: sem cobrança até virar compromisso.` : '📌 Virou COMPROMISSO.' };
  });
}
/** plano vai pra outro mês (de graça: é só planejamento) */
/** v13.4 (pedido do dono: "na revisão da semana, uma opção SEM DATA que marca como revisada e deixa sem data de propósito") */
export function semDataOk(id) { const t = T(id); if (!t) return; return commit(['quests'], () => { t.semOk = today(); return { msg: '✓ Revisada: fica sem data de propósito.' }; }); }
export function setPlanoMes(kind, id, mes) { const x = kind === 'b' ? B(id) : T(id); if (!x) return; return commit(['quests'], () => { x.plano = true; if (mes) x.mes = mes; else delete x.mes; }); }
/** plano ganhou um DIA = vira compromisso (de graça: ainda não tinha prazo pra adiar) */
export function planoToDia(kind, id, due) {
  const x = kind === 'b' ? B(id) : T(id); if (!x) return;
  return commit(['quests'], () => { delete x.plano; delete x.mes; x.due = due; if (kind === 't') x.dueSet = today(); return { msg: `📌 Virou COMPROMISSO pro dia ${fmtDM(due)}.` }; });
}

/** v11.1 ⏳ AGUARDANDO HÁ 1 MÊS (pedido do dono): "continua aguardando" renova a contagem (waitAt = hoje) */
export function esperaRenova(kind, id) {
  const x = kind === 'b' ? B(id) : T(id);
  if (!x || x.st !== 'wait') return;
  return commit(['quests'], () => { x.waitAt = today(); return { msg: '⏳ Continua aguardando: o PRIMO pergunta de novo daqui a um mês.' }; }, { label: 'continua aguardando' });
}
/** …ou já tem prazo: sai do AGUARDANDO. Sem prazo antes, o prazo novo é grátis (é o 1º); quem já tinha prazo muda pelo setDue (na tela). */
export function esperaPrazo(kind, id, due) {
  const x = kind === 'b' ? B(id) : T(id);
  if (!x || x.st !== 'wait') return;
  return commit(['quests'], () => {
    x.st = ''; delete x.who; delete x.waitAt; delete x.ate;
    if (due && !x.due) { x.due = due; if (kind !== 'b') x.dueSet = today(); }
    return { msg: `▶ Saiu do AGUARDANDO${due ? ` com prazo ${fmtDM(due)}` : ''}.` };
  }, { label: 'sair do aguardando' });
}
