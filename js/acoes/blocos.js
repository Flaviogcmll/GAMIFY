// AÇÕES — BLOCOS, BOSSES e JANELAS: criar, mover, juntar, quebrar a meta, pagamentos, janelas de fábrica.
import { S } from '../store.js';
import * as R from '../rules.js';
import { uid, today, addDays, diffDays, weekStart, fmtDM, esc } from '../util.js';
import { commit, unArrow, blockTo, fallbackDest, rehomeBlocks } from './nucleo.js';
import { T, B, maxOrd, container, normalizeMoney, normalizeText, reopenBlock, updateTask, descendants, ensureBosses } from './tarefas.js';

// ───────────────────────── MISSÕES DO DIA ─────────────────────────

// ───────────────────────── BLOCOS ─────────────────────────
/** v9.5: o bloco 📥 AVULSAS de uma janela (onde caem as tarefas soltas). winKey = 'bd' | 'tr' | 'cap' | 'gs' | 'w:<id>'. Cria se não tiver. */
export const AVULSAS = '📥 AVULSAS';
export function avulsasBlock(winKey) {
  const win = winKey.startsWith('w:') ? R.windows(S).find((w) => 'w:' + w.id === winKey) : null, group = win ? win.base : winKey;
  const found = S.quests.blocks.find((b) => b.title === AVULSAS && b.st !== 'done' && (win ? b.win === win.id : !b.win && b.group === group));
  if (found) return found.id;
  return addBlock(group, AVULSAS, win ? { win: win.id } : {})?.block?.id || null;
}
/** v9.5: muda uma tarefa (com os passos) pra dentro de um bloco */
export function moveToBlock(id, blockId) { const t = T(id); if (!t || !B(blockId)) return; const r = updateTask(id, { block: blockId }); delete t.cat; if (!r?.error) commit(['quests'], () => { for (const k of descendants(t)) k.block = blockId; }, { noUndo: true }); return r; } // v9.9: os passos ↳ vão junto (v10.11: os passos dos passos também)
export function addBlock(group, title, extra = {}) {
  title = normalizeMoney(String(title || '').trim());
  if (!title) return null;
  return commit(['quests'], () => {
    const b = { id: uid('k'), group, title, color: extra.color || (group === 'tr' ? 'yellow' : 'green'), st: '', due: extra.due || null, created: today(), ord: maxOrd() + 1 };
    if (extra.win) b.win = extra.win; // bloco criado dentro de uma janela sua
    if (extra.cad && (S.quests.cadernetas || []).some((c) => c.id === extra.cad)) b.cad = extra.cad; // v11.4: criado já dentro da caderneta
    S.quests.blocks.push(b);
    return { block: b };
  });
}
/** v10.2 (pedido do dono): QUEBRAR A META COM O PRIMO. Num commit só (um ↩ desfaz tudo):
 *  pronto = "pronto quando…" (fica no bloco) · marcos = [{ text, due, from? }] (⚔; `from` = subtarefa que já existia e vira marco)
 *  passos = [{ text, due, at, from? }] do 1º marco (o 1º com dia e hora) · e um passo já feito ("meta quebrada": começar com um pedaço andado) */
export function breakGoal(blockId, { pronto = '', why = '', marcos = [], passos = [] }) {
  const b = B(blockId);
  if (!b) return { error: 'Bloco não encontrado.' };
  marcos = marcos.filter((m) => String(m.text || '').trim() || m.from);
  if (!marcos.length) return { error: 'Escreva pelo menos um marco.' };
  return commit(['quests'], () => {
    const td = today();
    if (b.st === 'done') reopenBlock(b);
    if (pronto.trim()) b.pronto = pronto.trim().slice(0, 200);
    if (why.trim()) b.why = why.trim().slice(0, 200); // v10.3: o motivo (o PRIMO lembra dele)
    let ord = maxOrd() + 1;
    const ids = marcos.map((m) => {
      let t = m.from && T(m.from);
      const txt = normalizeText(String(m.text || '').trim().replace(/^\s*(⚔|↳|>)\s*/, ''));
      if (t) { t.text = '⚔ ' + (txt || t.text.replace(/^\s*(⚔|↳|>)\s*/, '')); delete t.parent; t.block = b.id; t.area = 'block'; }
      else { t = { id: uid('t'), area: 'block', block: b.id, text: '⚔ ' + txt, st: '', created: td, ord: ord++ }; S.quests.tasks.push(t); }
      if (m.due) { if (t.due !== m.due) t.dueSet = td; t.due = m.due; }
      if (m.from) { t.ord = ord++; S.quests.tasks.filter((x) => x.parent === t.id).sort((a, z) => a.ord - z.ord).forEach((x) => { x.ord = ord++; }); } // os marcos ficam na ordem da janela (os passos dele vão junto)
      return t.id;
    });
    const first = T(ids[0]);
    // os passos ficam logo depois do 1º marco
    const after = S.quests.tasks.filter((x) => x.parent === first.id).reduce((a, x) => Math.max(a, x.ord), first.ord);
    const next = S.quests.tasks.filter((x) => x.block === b.id && x.ord > after && x.parent !== first.id).reduce((a, x) => Math.min(a, x.ord), after + 1);
    const list = [{ text: 'quebrar a meta com o PRIMO', done: true }, ...passos.filter((p) => String(p.text || '').trim() || p.from)];
    const step = (next - after) / (list.length + 1);
    list.forEach((p, i) => {
      let t = p.from && T(p.from);
      const txt = normalizeText(String(p.text || '').trim().replace(/^\s*(⚔|↳|>)\s*/, ''));
      if (!t) { t = { id: uid('t'), area: 'block', block: b.id, text: '', st: '', created: td }; S.quests.tasks.push(t); }
      t.text = '↳ ' + (txt || t.text.replace(/^\s*(⚔|↳|>)\s*/, '')); t.parent = first.id; t.block = b.id; t.area = 'block'; t.ord = after + step * (i + 1);
      if (p.done) { t.st = 'done'; t.doneAt = td; t.xp = 4; t.quebra = true; }
      if (p.due) { if (t.due !== p.due) t.dueSet = td; t.due = p.due; }
      if (p.at) t.at = p.at;
    });
    return { feedback: { quebrou: { block: b, marcos: ids.length } } };
  });
}
export function deleteBlock(id) {
  return commit(['quests'], () => {
    S.quests.blocks = S.quests.blocks.filter((b) => b.id !== id);
    S.quests.tasks = S.quests.tasks.filter((t) => t.block !== id);
  });
}
/** v12.1 🪦 RENASCEU: o boss do túmulo volta pra luta (bloco novo nos BOSSES, com as tarefas reabertas; o ensureBosses() cria a vida dele) */
export function renascerBoss(tid) {
  const e = (S.core.tumulos || []).find((x) => x.id === tid);
  if (!e) return { error: 'Esse túmulo não existe mais.' };
  if (e.vivo && B(e.vivo) && B(e.vivo).st !== 'done') return { error: 'Ele já está vivo nos BOSSES.' };
  return commit(['quests', 'core'], () => {
    const b = { id: uid('k'), group: 'bs', title: e.title, color: e.color || 'green', st: '', due: null, created: today(), ord: maxOrd() + 1, tumba: e.id };
    if (e.win && e.win !== 'bs') b.win = e.win;
    S.quests.blocks.push(b);
    let o = 1;
    for (const tx of e.tasks || []) S.quests.tasks.push({ id: uid('t'), area: 'block', block: b.id, text: tx, st: '', due: null, created: today(), ord: o++ });
    e.vivo = b.id;
    ensureBosses();
    return { block: b, msg: `⚰ ${e.title.replace(/\s*\(\d+\s*XP\)/i, '')} RENASCEU! ${e.vezes > 1 ? `(já caiu ${e.vezes}x)` : ''} Bora pra luta.` };
  }, { label: 'boss renasceu' });
}
/** v12.1: apagar um túmulo do CEMITÉRIO (o histórico de XP e conquistas não muda) */
export function delTumba(tid) {
  return commit(['core'], () => { S.core.tumulos = (S.core.tumulos || []).filter((x) => x.id !== tid); }, { label: 'túmulo apagado' });
}
/** v8.8 (pedido do dono): um bloco vira SUBTAREFA de outro bloco. O título vira uma tarefa lá dentro (mesmo prazo e cor),
 *  e as tarefas dele viram passos ↳ dela (as feitas vão junto, pro histórico). A tarefa-mãe dele nas MISSÕES sai. */
export function mergeBlockInto(srcId, dstId) {
  const src = B(srcId), dst = B(dstId);
  if (!src || !dst || src.id === dst.id || dst.st === 'done') return { error: 'Não dá pra juntar esses dois blocos.' };
  return commit(['quests'], () => {
    let ord = Math.max(0, ...S.quests.tasks.filter((t) => t.block === dst.id).map((t) => t.ord || 0)) + 1;
    const head = { id: uid('t'), area: 'block', block: dst.id, text: normalizeText(src.title.replace(/\s*\(\d+\s*XP\)/i, '')), st: src.st === 'done' ? 'done' : '', due: src.due || null, created: src.created || today(), ord: ord++, ...(src.color && src.color !== dst.color ? { color: src.color } : {}) };
    if (dst.due && head.due && head.due > dst.due) head.due = dst.due; // a subtarefa não passa do prazo do bloco
    S.quests.tasks.push(head);
    for (const t of S.quests.tasks.filter((x) => x.block === src.id).sort((a, b) => (a.ord || 0) - (b.ord || 0))) {
      t.block = dst.id; t.parent = head.id; t.ord = ord++;
      if (!/^\s*(↳|>)/.test(t.text)) t.text = '↳ ' + t.text;
      if (dst.due && t.due && t.due > dst.due) t.due = dst.due;
    }
    S.quests.blocks = S.quests.blocks.filter((b) => b.id !== src.id);
    if (src.group === 'bs') S.quests.bosses = S.quests.bosses.filter((x) => x.block !== src.id || x.st === 'done'); // v12.1: boss também vira subtarefa
    return { msg: `↘ "${src.title}" virou subtarefa de "${dst.title}".` };
  }, { label: 'juntar blocos' });
}
/** v10.11 (pedido do dono): o passo deixa de ser passo. Sobe um nível (vira passo da avó, se tiver) ou vira tarefa normal do bloco. Os passos DELE vão junto. */
export function unnestTask(id) {
  const t = T(id); if (!t?.parent) return { error: 'Ela já é uma tarefa normal.' };
  return commit(['quests'], () => {
    const gp = T(t.parent)?.parent;
    if (gp && T(gp)) t.parent = gp; else { delete t.parent; unArrow(t); }
  });
}
export function nestTask(id, parentId) {
  const t = T(id), p = T(parentId);
  if (!t || !p || t.id === p.id || !p.block) return { error: 'Não dá pra fazer isso aqui.' };
  if (descendants(t).some((x) => x.id === p.id)) return { error: 'Uma tarefa não vira passo de um passo dela mesma.' };
  const dad = p; // v10.2: passo pode ter passo (sem limite)
  return commit(['quests'], () => {
    const kids = descendants(t);
    const fam = [dad, ...descendants(dad)].filter((x) => x.id !== t.id && !kids.includes(x));
    const last = fam[fam.length - 1], next = container(last).sort((a, b) => a.ord - b.ord).find((x) => x.ord > last.ord && !kids.includes(x) && x.id !== t.id);
    const step = ((next?.ord ?? last.ord + 1) - last.ord) / (kids.length + 2);
    t.parent = dad.id;
    [t, ...kids].forEach((x, i) => {
      x.block = dad.block; x.area = 'block'; x.ord = last.ord + step * (i + 1);
      if (!/^\s*(↳|>)/.test(x.text)) x.text = '↳ ' + x.text.replace(/^\s*⚔\s*/, '');
    });
    return { msg: `↳ "${t.text.replace(/^↳\s*/, '').slice(0, 40)}" virou passo de "${dad.text.replace(/^↳\s*/, '').slice(0, 40)}".` };
  }, { label: 'virar passo' });
}
/** cria um bloco 🎯 com mini-bosses ⚔ e passos ↳ (usado pela IA e pelo modelo de meta) */
export function addGoalBlock(title, minis) {
  return commit(['quests'], () => {
    let ord = maxOrd() + 1;
    const b = { id: uid('k'), group: 'bd', title: '🎯 ' + title.replace(/^🎯\s*/, ''), color: 'green', st: '', due: null, created: today(), ord: ord++ };
    S.quests.blocks.push(b);
    for (const m of minis) {
      const mt = { id: uid('t'), area: 'block', block: b.id, text: `⚔ ${m.text.replace(/^⚔\s*/, '')} (${m.xp || 30}XP)`, st: '', due: null, created: today(), ord: ord++ };
      S.quests.tasks.push(mt);
      for (const st of m.steps || []) S.quests.tasks.push({ id: uid('t'), area: 'block', block: b.id, parent: mt.id, text: '↳ ' + st.replace(/^↳\s*/, ''), st: '', due: null, created: today(), ord: ord++ });
    }
    return { block: b };
  });
}
export function pushTask(it) {
  const text = normalizeText(it.text);
  if (!text) return null;
  const t = { id: uid('t'), area: it.block ? 'block' : 'sem', ...(it.block ? { block: it.block } : {}), text, st: '', due: it.due || (it.block ? null : R.dueForList(R.AREA_FROM_OLD[it.area] || it.area || 'hoje', today())), created: today(), ord: maxOrd() + 1 };
  S.quests.tasks.push(t);
  return t;
}
export function pushBoss(text, xp) {
  const blk = { id: uid('k'), group: 'bs', title: text.trim().replace(/:\s*[\d.]+\s*XP.*$/i, ''), color: 'red', st: '', due: null, created: today(), ord: maxOrd() + 1 };
  S.quests.blocks.push(blk);
  S.quests.bosses.push({ id: uid('b'), text: text.trim(), xp: +xp || R.C.XP_BOSS, st: '', ord: maxOrd() + 1, block: blk.id });
}
// ───────────────────────── BOSSES ─────────────────────────
export function addBoss(text, xp) {
  if (!text?.trim()) return;
  return commit(['quests'], () => { pushBoss(text, xp); });
}
export function toggleBoss(id, at) {
  const b = S.quests.bosses.find((x) => x.id === id);
  if (!b) return;
  return commit(['quests'], () => {
    if (b.st === 'done') { b.st = ''; delete b.doneAt; return; }
    b.st = 'done';
    b.doneAt = today();
    return { feedback: { boss: b } };
  }, { at });
}
export function updateBoss(id, patch) {
  const b = S.quests.bosses.find((x) => x.id === id);
  if (b) commit(['quests'], () => Object.assign(b, patch));
}
export function deleteBoss(id) {
  commit(['quests'], () => {
    const boss = S.quests.bosses.find((x) => x.id === id), blk = boss?.block && B(boss.block);
    if (blk?.group === 'bs') { S.quests.blocks = S.quests.blocks.filter((x) => x !== blk); S.quests.tasks = S.quests.tasks.filter((t) => t.block !== blk.id); }
    S.quests.bosses = S.quests.bosses.filter((x) => x.id !== id);
  });
}
/** 🔗 manda uma tarefa da lista pro BREAKDOWN: vira um bloco ligado; concluir o bloco conclui a tarefa (sem XP em dobro) */
/** v5.16: `dest` = tipo-base (bd, tr, cap, gs) ou 'w:<id>' de uma janela do dono */
/** v9.9 (pedido do dono): uma TAREFA vira um BLOCO novo em qualquer janela (ou um BOSS). Os passos ↳ dela viram as tarefas do bloco;
 *  o prazo e o AGUARDANDO vão junto. dest = 'bd' | 'tr' | 'cap' | 'gs' | 'w:<id>' | 'boss' */
export function taskToBlock(id, dest = 'bd', cad = null) {
  const t = T(id);
  if (!t || !R.isOpen(t)) return { error: 'Só dá pra transformar tarefa em aberto.' };
  const win = String(dest).startsWith('w:') ? R.windows(S).find((w) => 'w:' + w.id === dest) : null, group = dest === 'boss' ? 'bs' : win ? win.base : R.GROUPS[dest] ? dest : 'bd';
  return commit(['quests'], () => {
    const title = t.text.replace(/\s*\(\d+\s*XP\)/i, '').replace(/^\s*(↳|>|⚔)\s*/, '').trim();
    const blk = { id: uid('k'), group, ...(win ? { win: win.id } : {}), title, color: 'green', st: t.st === 'wait' ? 'wait' : '', due: t.due || null, created: today(), ord: maxOrd() + 1 };
    for (const k of ['star', 'home', 'money', 'goal']) if (t[k]) blk[k] = true; // v10.7: os marcadores vão junto
    if (cad && (S.quests.cadernetas || []).some((c) => c.id === cad)) blk.cad = cad; // v11.1: a caderneta protege o que nasce dentro dela
    S.quests.blocks.push(blk);
    for (const k of S.quests.tasks.filter((x) => x.parent === t.id)) { k.block = blk.id; delete k.parent; k.text = k.text.replace(/^\s*(↳|>)\s*/, ''); }
    S.quests.tasks = S.quests.tasks.filter((x) => x !== t);
    if (group === 'bs') S.quests.bosses.push({ id: uid('b'), text: title, xp: R.C.XP_BOSS, st: '', ord: maxOrd() + 1, block: blk.id });
    const cn = blk.cad && S.quests.cadernetas.find((c) => c.id === blk.cad)?.name;
    return { block: blk, msg: `Virou ${group === 'bs' ? 'um BOSS' : 'bloco'} em ${win ? win.name : group === 'bs' ? 'BOSSES' : R.GROUPS[group].short}${cn ? ` · 📒 ${cn}` : ''}.` };
  });
}
/** troca o nome de uma lista ou janela (vazio = volta ao padrão) */
/** v12.1 (pedido do dono): preenchimento de qualquer cor (com transparência) no fundo de uma janela das MISSÕES. key = 'bd' | 'w:<id>' | 'boss'; cor vazia = sem cor */
export function setWinCor(key, cor) {
  const ok = /^#[0-9a-f]{6}$/i.test(cor || '');
  key = String(key).replace(/^g:/, ''); // v12.6: a janela ✎ das de fábrica mandava 'g:bd' e a aba lia 'bd' (a cor nunca aparecia)
  return commit(['core'], () => { S.core.winCor ||= {}; delete S.core.winCor['g:' + key]; S.core.winCor[key] = ok ? cor.toLowerCase() : 'none'; }, { label: 'cor da janela' }); // v12.6: toda janela tem cor própria; 'none' = SEM COR de propósito
}
export function setLabel(key, value) {
  return commit(['core'], () => {
    S.core.labels ||= {};
    const v = String(value || '').trim().toUpperCase().slice(0, 24);
    if (v) S.core.labels[key] = v; else delete S.core.labels[key];
    R.applyLabels(S);
  }, { label: 'nome personalizado' });
}
/** cria ou edita uma janela sua (uma gaveta de blocos com um tipo-base) */
export function saveWindow({ id, name, base }) {
  name = String(name || '').trim().toUpperCase().slice(0, 18);
  if (!name) return { error: 'Dê um nome pra janela.' };
  return commit(['core', 'quests'], () => {
    S.core.windows ||= [];
    base = R.WINDOW_BASES.includes(base) ? base : 'bd';
    let w = id && S.core.windows.find((x) => x.id === id);
    if (w) { w.name = name; if (w.base !== base) { w.base = base; for (const b of S.quests.blocks) if (b.win === w.id) b.group = base; } }
    else { w = { id: uid('w'), name, base }; S.core.windows.push(w); }
    return { window: w };
  }, { label: 'janela' });
}
/** apaga a janela: os blocos dela NÃO são apagados, vão pra `dest` (ou pra janela do tipo-base) */
export function deleteWindow(id, dest) {
  return commit(['core', 'quests'], () => {
    S.core.windows = (S.core.windows || []).filter((w) => w.id !== id);
    for (const b of S.quests.blocks) if (b.win === id) { delete b.win; if (dest !== 'g:' + b.group) blockTo(b, dest); }
    rehomeBlocks();
  }, { label: 'janela apagada' });
}
/** v10.7 (pedido do dono): apagar também GERAL, TRABALHO, CAPTAÇÕES e GESTÃO (BOSSES nunca). A janela some da barra;
 * os blocos dela vão pra `dest`. O tipo-base continua existindo por dentro (as regras de XP dependem dele). */
export function hideGroup(g, dest) {
  if (!R.WINDOW_BASES.includes(g)) return;
  if (R.liveGroups(S).length + R.windows(S).length <= 1) return { error: 'Precisa sobrar pelo menos uma janela além dos BOSSES.' };
  return commit(['core', 'quests'], () => {
    S.core.hiddenGroups = [...new Set([...(S.core.hiddenGroups || []), g])];
    dest = dest && dest !== 'g:' + g ? dest : fallbackDest('g:' + g);
    for (const b of S.quests.blocks) if (!b.win && b.group === g) blockTo(b, dest);
  }, { label: 'janela apagada' });
}
/** traz de volta uma janela de fábrica apagada (vazia; os blocos que saíram ficam onde estão) */
export function showGroup(g) {
  return commit(['core'], () => { S.core.hiddenGroups = (S.core.hiddenGroups || []).filter((x) => x !== g); if (!S.core.hiddenGroups.length) delete S.core.hiddenGroups; }, { label: 'janela de volta' });
}
/** REVISADO de uma lista do QUESTS (selo de 2 dias) */
/** REVISADO: você olhou o bloco e está tudo em ordem. Vale 2 dias (é só um selo: não dá XP). */
export function reviewBlock(id) {
  const b = B(id);
  if (!b) return;
  return commit(['quests'], () => { if (R.reviewed(b)) delete b.rev; else b.rev = Date.now(); });
}
/** retirada: você tirou dinheiro do que estava guardado. Fica no histórico com valor negativo e o boss do capítulo recupera essa vida. */
/** apaga um lançamento do histórico (pra corrigir erro de digitação) */
/** v10.14 BOSS DA SEMANA: escolhe (ou tira, com id vazio) o bloco da semana */
export function setWeekBoss(id, ws = weekStart(today())) {
  return commit(['core'], () => { S.core.wboss ||= {}; if (id) S.core.wboss[ws] = id; else delete S.core.wboss[ws]; for (const k of Object.keys(S.core.wboss)) if (k < addDays(today(), -60)) delete S.core.wboss[k];
    const b = id && S.quests.blocks.find((x) => x.id === id); return { msg: b ? `👹 Boss da semana: <b>${esc(R.blockName(b))}</b>. As tarefas dele valem x1,5 até domingo.` : 'Boss da semana tirado.' }; });
}
/** arrastar bloco: reordena na coluna ou muda de coluna (BREAKDOWN / TRABALHO / CAPTAÇÕES) */
/** v10.19 MURAL (PC): posição livre dos post-its. list = [{ id, x (fração da largura), y (px), z }] */
/** v12.5: um item do quadro das MISSÕES é um bloco (id) ou uma caderneta ('cad:<id>'): os dois têm ord, col, pos e z */
const itemOf = (id) => (String(id).startsWith('cad:') ? (S.quests.cadernetas || []).find((c) => c.id === String(id).slice(4)) : B(id)) || null;
/** v12.5 🧮 CONTAGEM (pedido do dono: "quantas marmitas pedi no mês, pra passar o dinheiro no fim"): ＋1 grava o dia; −1 tira a última deste mês */
export function contaAdd(id, n = 1) {
  const b = B(id); if (!b) return;
  return commit(['quests'], () => {
    const c = (b.conta = { log: [], ...(b.conta || {}) }); c.log = [...(c.log || [])];
    const mes = today().slice(0, 7);
    if (n > 0) c.log.push({ d: today(), h: new Date().getHours() });
    else { const i = c.log.map((x) => x.d.slice(0, 7)).lastIndexOf(mes); if (i < 0) return { msg: null }; c.log.splice(i, 1); }
    const k = c.log.filter((x) => x.d.slice(0, 7) === mes).length;
    return { msg: `🧮 ${R.blockName(b)}: ${k} este mês${c.preco ? ` · $ ${(k * c.preco).toLocaleString('pt-BR')}` : ''}` };
  }, { label: 'contagem' });
}
/** v12.5 ▲▼ da caderneta: troca o lugar de dois itens vizinhos do quadro (ordem, coluna e posição no mural) */
export function swapItems(a, aOrd, b, bOrd) {
  const x = itemOf(a), y = itemOf(b); if (!x || !y) return;
  return commit(['quests'], () => {
    const xo = x.ord ?? aOrd, yo = y.ord ?? bOrd;
    x.ord = yo === xo ? yo + (aOrd < bOrd ? 0.001 : -0.001) : yo; y.ord = xo;
    for (const k of ['col', 'pos']) { const t = x[k]; if (y[k] != null) x[k] = y[k]; else delete x[k]; if (t != null) y[k] = t; else delete y[k]; }
    return { msg: null };
  }, { label: 'mudar a ordem' });
}
export function setBlockPos(list) {
  return commit(['quests'], () => {
    for (const p of list || []) { const b = itemOf(p.id); if (!b) continue; b.pos = { x: Math.round(Math.max(0, Math.min(1, +p.x || 0)) * 1e4) / 1e4, y: Math.max(0, Math.round(+p.y || 0)) }; if (p.h > 0) b.pos.h = Math.round(p.h); /* v11: a altura na hora de gravar (os de baixo acompanham quando ele abre) */ if (p.z) b.z = p.z; }
  }, { label: 'mover post-it' });
}
/** ▦ ARRUMAR: os post-its desta janela voltam pras colunas.
 *  v11 (bug do dono: "deixa todos do lado direito"): a coluna antiga (b.col) prendia todos num lado; agora a ordem segue o mural
 *  (de cima pra baixo, da esquerda pra direita) e as colunas se alternam de novo */
export function clearBlockPos(ids) {
  return commit(['quests'], () => {
    const bs = (ids || []).map(itemOf).filter(Boolean), ords = bs.map((b) => b.ord || 0).sort((a, z) => a - z);
    bs.sort((a, z) => (a.pos?.y ?? 1e9) - (z.pos?.y ?? 1e9) || (a.pos?.x ?? 0) - (z.pos?.x ?? 0)).forEach((b, i) => { b.ord = ords[i]; delete b.pos; delete b.z; delete b.col; });
    return { msg: '▦ Post-its arrumados em colunas. ↩ desfaz.' };
  });
}
/** v11 📍 FIXAR (pedido do dono): o bloco fixado fica no lugar em que estava, mesmo com ≡ ORDENAR; continua arrastável pela fita */
export function toggleFixo(id) {
  const b = B(id); if (!b) return;
  return commit(['quests'], () => { if (b.fixo) delete b.fixo; else b.fixo = true; return { msg: b.fixo ? '📍 Fixado neste lugar (mesmo ordenando).' : 'Alfinete tirado: o bloco volta a andar.' }; }, { label: 'fixar bloco' });
}
// v10.24 📒 CADERNETAS (pedido do dono): agrupam blocos de um tema dentro de uma janela das MISSÕES e recolhem como um banner.
// Moram em S.quests.cadernetas = [{ id, name, win }] (win = a chave da janela: 'bd', 'tr'… ou 'w:<id>'); o bloco guarda b.cad = id.
export const cadernetas = (win) => (S.quests.cadernetas || []).filter((c) => !win || c.win === win);
export function saveCaderneta({ id, name, win }) {
  name = String(name || '').trim().slice(0, 40); if (!name) return { error: 'Dê um nome pra caderneta.' };
  return commit(['quests'], () => {
    const l = (S.quests.cadernetas ||= []), c = id && l.find((x) => x.id === id);
    if (c) { c.name = name; return { msg: '📒 Caderneta renomeada.' }; }
    const n = { id: uid('c'), name, win }; l.push(n); return { msg: `📒 Caderneta "${name}" criada: arraste os blocos pela fita até a capa dela.`, cad: n.id };
  }, { label: 'caderneta' });
}
/** v12.2 (pedido do dono: "mudar a ordem das cadernetas, às vezes quero uma em cima"): sobe (-1) ou desce (+1) entre as da mesma janela */
export function moveCaderneta(id, dir) {
  const l = S.quests.cadernetas || [], c = l.find((x) => x.id === id); if (!c) return;
  const irmas = l.filter((x) => x.win === c.win), i = irmas.indexOf(c), o = irmas[i + dir]; if (!o) return;
  return commit(['quests'], () => { const a = l.indexOf(c), b = l.indexOf(o); [l[a], l[b]] = [l[b], l[a]]; return { msg: null }; }, { label: 'ordem da caderneta' });
}
export function delCaderneta(id) {
  return commit(['quests'], () => {
    S.quests.cadernetas = (S.quests.cadernetas || []).filter((c) => c.id !== id);
    let n = 0; for (const b of S.quests.blocks) if (b.cad === id) { delete b.cad; n++; }
    return { msg: `📒 Caderneta apagada${n ? `: ${n} bloco(s) voltaram pra janela` : ''}. ↩ desfaz.` };
  }, { label: 'apagar caderneta' });
}
/** guarda (ou tira, com cad = null) blocos numa caderneta */
export function setBlockCad(ids, cad) {
  const c = cad && (S.quests.cadernetas || []).find((x) => x.id === cad);
  if (cad && !c) return;
  return commit(['quests'], () => { for (const id of ids || []) { const b = B(id); if (!b) continue; if (c) { b.cad = c.id; delete b.pos; delete b.z; } else delete b.cad; } return { msg: c ? `📒 Guardado na caderneta ${c.name}.` : '📒 Saiu da caderneta.' }; }, { label: 'caderneta' });
}
/** v11.4 (pedido do dono: selecionar vários blocos com Ctrl e mover de uma vez). dest = 'cad:<id>' (guarda na caderneta, na janela dela)
 *  ou a chave da janela ('bd' | 'tr' | 'cap' | 'gs' | 'bs' | 'w:<id>'; sai da caderneta). Um commit só: o ↩ desfaz tudo. */
export function moveBlocks(ids, dest) {
  const c = dest?.startsWith('cad:') && (S.quests.cadernetas || []).find((x) => 'cad:' + x.id === dest);
  const key = c ? c.win : dest;
  if (!key) return;
  const win = key.startsWith('w:') ? R.windows(S).find((w) => 'w:' + w.id === key) : null;
  if (key.startsWith('w:') && !win) return;
  const group = win ? win.base : key;
  return commit(['quests'], () => {
    let n = 0;
    for (const id of ids || []) {
      const b = B(id); if (!b || b.st === 'done') continue;
      const wasBoss = b.group === 'bs';
      b.group = group; if (win) b.win = win.id; else delete b.win;
      if (c) b.cad = c.id; else delete b.cad;
      delete b.pos; delete b.z; delete b.col;
      if (wasBoss && group !== 'bs') S.quests.bosses = S.quests.bosses.filter((x) => x.block !== b.id || x.st === 'done');
      n++;
    }
    if (group === 'bs') ensureBosses();
    const where = c ? `na caderneta ${c.name}` : `pra ${win ? win.name : R.GROUPS[group]?.name || group}`;
    return { msg: `📦 ${n} bloco${n > 1 ? 's' : ''} ${c ? 'guardado' + (n > 1 ? 's' : '') : 'foi' + (n > 1 ? 'ram' : '')} ${esc(where)}. ↩ desfaz.` };
  }, { label: 'mover blocos' });
}
export function dropBlock(id, { group, before, col, peers, cad }) {
  const b = B(id);
  if (!b || !group) return;
  return commit(['quests'], () => {
    if (cad !== undefined) { if (cad && (S.quests.cadernetas || []).some((c) => c.id === cad)) { b.cad = cad; delete b.pos; delete b.z; } else delete b.cad; } // v10.24 caderneta
    b.group = group;
    // v7.0: colunas fixas guardadas no bloco (b.col = 0, 1 ou 2). Quem ainda não tinha, fica na coluna em que aparecia na tela.
    (peers || []).forEach(([pid, c]) => { const x = B(pid); if (x && x !== b && !Number.isInteger(x.col)) x.col = c; });
    if (Number.isInteger(col) && col >= 0 && col < 3) b.col = col;
    const list = S.quests.blocks.filter((x) => x.group === group && x !== b).sort((x, y) => x.ord - y.ord);
    const i = before ? list.findIndex((x) => x.id === before) : list.length;
    list.splice(i < 0 ? list.length : i, 0, b);
    const ords = list.map((x) => x.ord).sort((x, y) => x - y);
    list.forEach((x, k) => { x.ord = ords[k] ?? (ords[ords.length - 1] || 0) + k + 1; });
    if (new Set(list.map((x) => x.ord)).size !== list.length) list.forEach((x, k) => { x.ord = (list[0].ord || 0) + k * 0.01; });
  });
}
/** H) pausa o boss até `until` (máx. 14 dias): os prazos das subtarefas andam junto, sem custo */
export function pauseBoss(id, until) {
  const b = S.quests.bosses.find((x) => x.id === id), td = today();
  if (!b || !until || until <= td) return;
  if (diffDays(td, until) > R.BOSS_PAUSE_MAX) until = addDays(td, R.BOSS_PAUSE_MAX);
  const days = diffDays(b.pause && b.pause > td ? b.pause : td, until), blk = b.block && B(b.block);
  return commit(['quests'], () => {
    if (days > 0 && blk) {
      for (const t of S.quests.tasks) if (t.block === blk.id && R.isOpen(t) && t.due) t.due = addDays(t.due, days);
      if (blk.due) blk.due = addDays(blk.due, days);
    }
    b.pause = until; b.pausedTo = until;
    return { feedback: { msg: `⏸ Boss pausado até ${fmtDM(until)}. Os prazos dele andaram ${days} dia(s). Ele volta sozinho.` } };
  });
}
export function resumeBoss(id) {
  const b = S.quests.bosses.find((x) => x.id === id);
  if (!b?.pause) return;
  commit(['quests'], () => { delete b.pause; b.pausedTo = today(); });
}
// v9.9 PAGAMENTOS NO BLOCO (pagamentos.js): b.pay = { total?, got: [{ id, d, v }] }
export function payAdd(bid, v, d = today()) { const b = B(bid); if (!b || !(+v > 0)) return; return commit(['quests'], () => { (b.pay ||= { got: [] }).got ||= []; b.pay.got.push({ id: uid('pg'), d, v: +v }); }); }
export function payDel(bid, id) { const b = B(bid); if (!b?.pay?.got) return; return commit(['quests'], () => { b.pay.got = b.pay.got.filter((x) => x.id !== id); }); }
export function payTotal(bid, v) { const b = B(bid); if (!b) return; return commit(['quests'], () => { (b.pay ||= { got: [] }); if (+v > 0) b.pay.total = +v; else delete b.pay.total; }); }

/** v11.1 💥 EXPLODIR UM BLOCO (pedido do dono: "como se tivesse matado um inimigo, e é quase uma praguinha que vira várias"):
 *  o bloco é CONCLUÍDO e some (v11.3: conta como fechado nas conquistas; fecha com 0 XP, `exploded`, e as feitas/canceladas dele vão pro ARQUIVO como sempre) e cada tarefa EM ABERTO vira um bloco novo
 *  no mesmo lugar (mesma janela e caderneta). Os passos ↳ dela viram as tarefas do bloco novo (os passos dos passos continuam passos).
 *  Tarefa sem passos que tem andamento próprio (VAI E VOLTA, enviada, fazendo) vai junto pra dentro do bloco dela, pra não perder nada. */
export function explodeBlock(id) {
  const b = B(id);
  if (!b || b.st === 'done') return { error: 'Esse bloco já está fechado.' };
  const mine = S.quests.tasks.filter((t) => t.block === b.id), abertas = mine.filter((t) => R.isOpen(t) || t.st === 'sent');
  const ids = new Set(abertas.map((t) => t.id)), topo = abertas.filter((t) => !t.parent || !ids.has(t.parent)).sort((x, y) => x.ord - y.ord);
  if (!topo.length) return { error: 'Não sobrou nada em aberto pra virar bloco: conclua ou cancele o bloco.' };
  return commit(['quests'], () => {
    const d = today(), novos = [];
    const base = S.quests.blocks.filter((x) => x.group === b.group && x.ord > b.ord).map((x) => x.ord), teto = base.length ? Math.min(...base) : b.ord + topo.length + 1;
    topo.forEach((t, i) => {
      const filhos = abertas.filter((k) => k.parent === t.id), viva = !filhos.length && (t.cycle || t.st === 'sent' || t.st === 'doing' || t.rounds?.length);
      // a tarefa que vai junto pra dentro continua dona do XP dela (o "(40XP)" no título do bloco faria o bloco pagar uma vez só)
      const title = String(t.text || '').replace(/^\s*(↳|>|⚔)\s*/, '').replace(viva ? /\s*\(\d+\s*XP\)/i : /$^/, '').trim() || 'BLOCO';
      const nb = { id: uid('k'), group: b.group, ...(b.win ? { win: b.win } : {}), ...(b.cad ? { cad: b.cad } : {}), title, color: t.color === 'black' ? 'black' : b.color || 'green', st: t.st === 'wait' ? 'wait' : '', due: t.due || null, created: d,
        ord: b.ord + ((teto - b.ord) * (i + 1)) / (topo.length + 1), seq: i + 1, ...(Number.isInteger(b.col) ? { col: b.col } : {}) };
      // v13.2 (pedido do dono: "quando explodo um bloco não vejo sequência"): os pedaços ficam NA COLUNA dele, um embaixo do outro, numerados.
      // No mural (PC), entram no lugar dele: o 1º onde ele estava e os outros logo abaixo (o mural empurra pra baixo quem vinha depois).
      if (b.pos) { const ph = b.pos.h || 200; nb.pos = { x: b.pos.x, y: b.pos.y + i, h: i === topo.length - 1 ? Math.max(1, ph - i) : -23 }; nb.z = b.z || 1; }
      for (const k of ['who', 'waitAt', 'dep', 'prio', 'star', 'home', 'money', 'goal', 'imgs', 'at', 'dias', 'ate']) if (t[k] != null && t[k] !== false) nb[k] = t[k];
      if (t.plano || b.plano) { nb.plano = true; const mes = t.mes || b.mes; if (mes) nb.mes = mes; }
      S.quests.blocks.push(nb); novos.push(nb);
      for (const k of descendants(t)) k.block = nb.id;
      for (const k of filhos) { delete k.parent; unArrow(k); }
      if (viva) { t.block = nb.id; delete t.parent; } else S.quests.tasks = S.quests.tasks.filter((x) => x !== t);
    });
    Object.assign(b, { st: 'done', doneAt: d, xp: 0, exploded: true }); delete b.fixo;
    // v11.5 (pedido do dono: "BOSS tem tudo que as outras janelas têm"): boss explodido vira vários bosses novos (sem XP do velho)
    if (b.group === 'bs') { S.quests.bosses = S.quests.bosses.filter((x) => x.block !== b.id || x.st === 'done'); ensureBosses(); }
    return { msg: `💥 "${R.blockName(b)}" explodiu em ${novos.length} ${b.group === 'bs' ? 'boss' + (novos.length > 1 ? 'es' : '') : 'bloco' + (novos.length > 1 ? 's' : '')}. Dá pra desfazer no ↩.`, feedback: { explodiu: { n: novos.length, ids: novos.map((x) => x.id) } } };
  }, { label: 'explodir bloco' });
}
/** v11.1 💥 EXPLODIR A CADERNETA: ela some e os blocos dela ficam soltos na janela (nada é apagado) */
export function explodeCaderneta(id) {
  const c = (S.quests.cadernetas || []).find((x) => x.id === id);
  if (!c) return;
  return commit(['quests'], () => {
    const bs = S.quests.blocks.filter((b) => b.cad === id); bs.forEach((b) => { delete b.cad; });
    S.quests.cadernetas = S.quests.cadernetas.filter((x) => x.id !== id);
    return { msg: `💥 Caderneta "${c.name}" explodiu: ${bs.length} bloco${bs.length === 1 ? '' : 's'} soltos na janela. Dá pra desfazer no ↩.`, feedback: { explodiu: { n: bs.length, ids: bs.map((b) => b.id) } } };
  }, { label: 'explodir caderneta' });
}
