// AÇÕES — NÚCLEO: desfazer/refazer, commit() (toda mudança passa por ele), sync das recompensas, Praga, BRASINHA e LOBO.
import { S, save } from '../store.js';
import * as R from '../rules.js';
import { uid, today, addDays, diffDays, weekStart } from '../util.js';

export let feedbackFn = () => {};
export const onFeedback = (fn) => { feedbackFn = fn; };
export const notify = (fb) => feedbackFn({ quiet: true, ...fb }); // v10.7: avisos que não vêm de uma ação (ex.: liberou enquanto o app estava fechado)
// ───────────────────────── DESFAZER / REFAZER (Ctrl+Z) ─────────────────────────
// Cada ação guarda uma foto dos 4 documentos ANTES de mexer. Desfazer = voltar a foto (só salva o que mudou).
const UNDO = [], REDO = [], UDOCS = ['core', 'quests', 'marks', 'loja'];
const UNDO_LABEL = {
  toggleDone: 'tarefa', cycleBack: 'tarefa', cycleApprove: 'tarefa', setStatus: 'status da tarefa', addTask: 'nova tarefa', updateTask: 'edição da tarefa', deleteTask: 'tarefa apagada', moveTask: 'ordem', dropTask: 'tarefa movida',
  addBlock: 'novo bloco', updateBlock: 'edição do bloco', deleteBlock: 'bloco apagado', dropBlock: 'bloco movido', addBoss: 'novo boss', toggleBoss: 'boss', deleteBoss: 'boss apagado',
  cycleHabit: 'hábito', setHabit: 'hábito', updateHabits: 'hábitos', buyTaverna: 'compra', buyMystery: 'baú', buyFerreiro: 'forja', undoPurchase: 'compra desfeita', useItem: 'uso do item', confessItem: 'compra tardia',
  addGold: 'ouro', deleteGold: 'ouro apagado', saveShopItem: 'item da loja', deleteShopItem: 'item apagado', openSunday: 'baú de domingo',
  answerQuestion: 'diário', deleteJournal: 'página do diário', editJournal: 'página do diário', deleteBonus: 'bônus apagado', deleteSunday: 'baú apagado', setRule: 'regra', resetRules: 'regras', addSaving: 'guardei',
  setWeekly: 'missões da semana', setWeekBoss: 'boss da semana', claudeApprove: 'sugestão do Claude', claudeReject: 'sugestão recusada', unlinkTask: 'desvincular', setVcat: 'custo da vila', resetVcat: 'vila', buildStart: 'obra', buildFinish: 'obra acelerada', buildMove: 'prédio movido', ensureVillage: 'vila', restDay: 'descanso', focusDone: 'foco', sosDone: 'SOS', ritualDone: 'ritual',
  migrateKeep: 'migração', pushTomorrow: 'empurrar pra amanhã', pauseBoss: 'pausa do boss', resumeBoss: 'boss de volta', saveDuck: 'pato de borracha',
};
const snapNow = () => Object.fromEntries(UDOCS.map((d) => [d, JSON.stringify(S[d])]));
function labelFromStack() {
  for (const l of (new Error().stack || '').split('\n')) { const m = /(?:at (?:async )?(?:[A-Za-z0-9_$]+\.)?|^)([A-Za-z0-9_]+)(?:@| \()/.exec(l.trim()); if (m && UNDO_LABEL[m[1]]) return UNDO_LABEL[m[1]]; }
  return 'última ação';
}
const undoListeners = new Set();
export const onUndoChange = (fn) => undoListeners.add(fn);
const undoEvt = () => undoListeners.forEach((fn) => fn(undoState()));
export const undoState = () => ({ undo: UNDO.length, redo: REDO.length, next: UNDO.at(-1)?.label || '', nextRedo: REDO.at(-1)?.label || '' });
function restore(pre) {
  const changed = [];
  for (const d of UDOCS) if (JSON.stringify(S[d]) !== pre[d]) { S[d] = JSON.parse(pre[d]); changed.push(d); }
  R.applyRules(S);
  S._epoch++;
  if (changed.length) save(...changed);
  undoEvt();
}
export function undo() {
  const e = UNDO.pop();
  if (!e) return null;
  REDO.push({ label: e.label, pre: snapNow() });
  restore(e.pre);
  return e.label;
}
export function redo() {
  const e = REDO.pop();
  if (!e) return null;
  UNDO.push({ label: e.label, pre: snapNow() });
  restore(e.pre);
  return e.label;
}
const touched = new Set();
export const touch = (...d) => d.forEach((x) => touched.add(x));
/** A PRAGA. Saiu da lista de infectadas = limpou (BANHO DE SAL GROSSO). v7.3: limpar NÃO dá XP (ninguém fabrica Praga pra ganhar ponto) e não há mais vacina.
 *  Conta pras conquistas (BANHO TOMADO, BENZEDEIRA…) e marca a tarefa com 🧂 (t.sal = a fase em que estava) quando foi resolvida. */
function pragaCure(before) {
  if (R.tripNow(S) || !R.neuroOn(S, 'praga')) return null;
  const td = today(), after = new Set(R.praga(S).list.map((x) => x.id)), gone = before.filter((x) => !after.has(x.id));
  if (!gone.length) return null;
  let early = 0, exo = 0, done = 0;
  for (const x of gone) {
    const ok = x.kind === 'task' ? (() => { const t = S.quests.tasks.find((y) => y.id === x.id); return t && (t.st === 'done' || t.st === 'sent') && (t.doneAt === td || t.sentAt === td); })()
      : (S.core.rituals || []).find((r) => r.id === x.id)?.last === td;
    if (!ok) continue;
    done++; if (x.phase < 3) early++; if (x.phase >= 4) exo++;
    if (x.kind === 'task') { const t = S.quests.tasks.find((y) => y.id === x.id); if (t) t.sal = x.phase; }
  }
  const pv = { ...(S.core.praga || {}) }; delete pv.vac;
  S.core.praga = { ...pv, cured: (pv.cured || 0) + gone.length, early: (pv.early || 0) + early, exo: (pv.exo || 0) + exo,
    hist: [...(pv.hist || []), ...gone.map((x) => ({ d: td, ph: x.phase, sal: done > 0 }))].slice(-200) };
  S._epoch++;
  return { n: gone.length, xp: 0, clean: after.size === 0, names: gone.map((x) => x.text) };
}
/** v7.3b: a BRASINHA. 1) fecha os dias que passaram (o CALOR de cada um; viagem não conta) e ela cresce;
 *  2) cada TREM que chega no LAMBEHOMI tira 1 fase (nunca abaixo de PINTINHO); 3) PRAGA = o lobo rouba e ela vira OVO (é fênix: renasce).
 *  v8: depois cuida do LOBO (GUARANÁ ⇄ LAMBEHOMI, regras em rules.js → lobo()).
 *  Os castigos não somam: a Praga não tira mais XP. Devolve os acontecimentos (pra tela avisar) ou null. */
/** v11.3 (pedido do dono: "remover o BAÚ DE DOMINGO, uma coisa a menos pra fazer"): ninguém abre baú mais. Na segunda (ou na 1ª abertura
 *  depois), o domingo que passou ganha SOZINHO a nota automática da semana (R.notaSemana), com 0 XP. Ela continua dando o buff da semana
 *  (INSPIRADO ≥ 8 / CANSADO < 5, via lastSunday) e as notas dos distritos da vila. Devolve true se gravou. */
export function semanaAuto() {
  if (!S.core) return false;
  const td = today(), w = new Date(td + 'T12:00:00').getDay(), s0 = addDays(td, -(w === 0 ? 7 : w));
  const list = (S.core.sundays ||= []);
  if (list.some((x) => x.date === s0) || (S.core.startDate && s0 < S.core.startDate)) return false;
  const ns = R.notaSemana(S, s0);
  if (!ns?.notes || !Object.keys(ns.notes).length) return false;
  list.push({ date: s0, notes: ns.notes, rit: {}, text: '', xp: 0, auto: true });
  S._epoch++;
  return true;
}
/** v12.1: o saldo da FEIRA vira toda segunda. Na 1ª vez só anota a semana (ninguém perde nada na estreia).
 *  O que some vai pra `core.zera.log` (somado no `spent` de R.totals); a POUPANÇA (R.POUPA) continua no saldo. Peça `neuro.zera` da ENGRENAGEM. */
export function zeraSemana() {
  if (!S.core) return false;
  const ws = weekStart(today()), z = (S.core.zera ||= {});
  if (!z.last) { z.last = ws; return true; }
  if (z.last >= ws) return false;
  z.last = ws;
  if (!R.neuroOn(S, 'zera')) return true;
  S._epoch++;
  const bal = R.totals(S).balance;
  if (bal > 0) {
    const perde = Math.round(bal * (1 - R.POUPA));
    (z.log ||= []).push({ d: ws, xp: perde, poupa: bal - perde });
    if (z.log.length > 60) z.log = z.log.slice(-60);
    S._epoch++; S._zerou = { perde, poupa: bal - perde };
  }
  return true;
}
export function brasinhaTick() {
  const b = S.core?.brasinha;
  if (!b) return null;
  const td = today(), yd = addDays(td, -1), ev = [];
  let changed = false;
  if (!b.upTo || b.upTo < yd) {
    let d = b.upTo ? addDays(b.upTo, 1) : yd;
    if (d < addDays(td, -14)) d = addDays(td, -14);
    for (; d <= yd; d = addDays(d, 1)) {
      b.calor = Math.max(0, (b.calor || 0) + R.calorOfDay(S, d).gain);
      while (b.stage < 4 && b.calor >= R.BRAS_NEED[b.stage]) { b.calor -= R.BRAS_NEED[b.stage]; b.stage++; ev.push({ k: b.stage === 1 && b.reborn ? 'reborn' : 'up', stage: b.stage }); b.reborn = false; }
    }
    b.upTo = yd; changed = true;
  }
  if (R.neuroOn(S, 'praga')) {
    const pg = R.praga(S), now4 = pg.list.filter((x) => x.kind === 'task' && x.phase >= 4), hit = new Set(b.hit || []);
    for (const x of now4) if (!hit.has(x.id)) { changed = true; if (b.stage > 1) { b.stage--; b.calor = 0; ev.push({ k: 'down', stage: b.stage, text: x.text }); } }
    const ids = now4.map((x) => x.id);
    if (ids.join() !== (b.hit || []).join()) { b.hit = ids; changed = true; } // saiu do LAMBEHOMI e voltou um dia = perde de novo
    let roubou = false;
    // v10.18 (pedido do dono): a PRAGA chegou = o LAMBEHOMI tá CHEGANDO; o roubo só vem R.LOBO_PRAZO_MS (1 dia) depois, se a PRAGA continuar
    if (b.noite && b.noiteAt == null) { b.noiteAt = 0; b.levou = true; } // PRAGA de antes da v10.18: o roubo já aconteceu
    if (pg.noite && !b.noite) { b.noite = td; b.noiteAt = Date.now(); b.levou = false; changed = true; ev.push({ k: 'chegando' }); }
    else if (pg.noite && !b.levou && Date.now() - b.noiteAt >= R.LOBO_PRAZO_MS) { b.levou = true; changed = true; if (b.stage > 0) { b.stage = 0; b.calor = 0; b.reborn = true; roubou = true; } }
    else if (!pg.noite && b.noite) { b.noite = null; delete b.noiteAt; delete b.levou; changed = true; }
    if (loboTick(pg, roubou, ev)) changed = true;
  }
  b.max = Math.max(b.max || 0, b.stage);
  if (ev.length) { b.hist = [...(b.hist || []), ...ev.map((e) => ({ d: td, ...e }))].slice(-100); S._brasEv = [...(S._brasEv || []), ...ev]; }
  return changed;
}
/** v8: o LOBO. GUARANÁ → LAMBEHOMI quando uma tarefa apodrece (fora da trégua). LAMBEHOMI → GUARANÁ pela NOITE (roubou a BRASINHA)
 *  ou pelo ANTÍDOTO (nenhuma atrasada sobrando; a BRASINHA fica). Depois de qualquer cura: trégua até o fim de amanhã. */
function loboTick(pg, roubou, ev) {
  const td = today(), L = (S.core.lobo ||= { st: 'guarana', since: td, curas: { noite: 0, antidoto: 0 }, hist: [] });
  L.curas ||= { noite: 0, antidoto: 0 };
  const tregua = L.tregua && L.tregua >= td, log = (k) => { L.hist = [...(L.hist || []), { d: td, k }].slice(-100); };
  let changed = false;
  if (L.tregua && !tregua) { delete L.tregua; changed = true; }
  if (L.st !== 'lambehomi' && !tregua && pg.n4 >= 1) { L.st = 'lambehomi'; L.since = td; log('vira'); ev.push({ k: 'lobo-vira' }); changed = true; }
  if (L.st === 'lambehomi') {
    const cura = roubou ? 'noite' : pg.list.length === 0 ? 'antidoto' : null;
    if (cura) { L.st = 'guarana'; L.since = td; L.tregua = addDays(td, 1); L.curas[cura] = (L.curas[cura] || 0) + 1; log(cura); ev.push({ k: cura === 'noite' ? 'roubo' : 'antidoto' }); changed = true; }
  } else if (roubou) { ev.push({ k: 'roubo' }); } // (não acontece: a NOITE só chega com ele LAMBEHOMI, mas o ovo precisa ser avisado)
  if (changed) S._epoch++;
  return changed;
}
/** v6.7: anota o último dia com Praga e dá +1 🎟 por semana inteira sem Praga (conta da segunda ao domingo) */
export function pragaWeek(docs, seen) {
  if (!R.neuroOn(S, 'praga') || !S.core.praga?.start) return;
  const td = today(), pv = S.core.praga;
  const mark = () => { if (seen && pv.lastSeen !== td) { pv.lastSeen = td; docs.push('core'); } };
  const ws = addDays(weekStart(td), -7), we = addDays(ws, 6);
  if (pv.start > ws || (pv.weeks || []).includes(ws)) return mark();
  pv.weeks = [...(pv.weeks || []), ws].slice(-60);
  if (!pv.lastSeen || pv.lastSeen < ws || pv.lastSeen > we) {
    S.core.bonus.push({ id: uid('pw'), date: td, kind: 'semlimpa', xp: 0, tickets: 1, label: '🌙 semana sem TREM TRAPAIADO' });
    S._pragaWeek = true;
  }
  mark(); // v10.12: anota o dia de hoje DEPOIS de conferir a semana passada (antes, a segunda com Praga apagava a semana com Praga)
  docs.push('core');
}
let BATCH = 0; // v10.7: várias mudanças num ↩ só (seleção múltipla)
/** v10.7: roda várias ações e guarda UM desfazer pra todas (as mensagens de cada uma ficam caladas; `msg` = a mensagem final) */
export function batch(label, fn, msg) {
  const pre = snapNow(); let r;
  BATCH++; try { r = fn(); } finally { BATCH--; }
  const post = snapNow();
  if (UDOCS.some((d) => post[d] !== pre[d])) { UNDO.push({ label, pre, t: Date.now() }); if (UNDO.length > 40) UNDO.shift(); REDO.length = 0; undoEvt(); }
  if (msg) feedbackFn({ msg, quiet: true });
  return r;
}
export function commit(docs, fn, opts = {}) {
  const pre = opts.noUndo || BATCH ? null : snapNow();
  const before = R.totals(S);
  const pgBefore = opts.quiet ? [] : R.praga(S).list; // v6.5: o que estava infectado antes desta mudança
  touched.clear();
  const res = fn();
  const lsync = syncLists(); // listas pela data + tarefas que dependiam de outra já concluída
  if (lsync.changed) docs.push('quests');
  if (tumbaSync()) docs.push('core', 'quests'); // v12.1: boss vencido vira túmulo no CEMITÉRIO
  docs.push(...touched);
  S._epoch++;
  // 🪜 escada do esforço: 7 dias seguidos na meta → a meta sobe um degrau (uma vez por semana, no máximo R.LADDER_MAX)
  // v5.16: corrigido (usava variáveis que não existiam aqui e dava erro na 1ª subida) e agora também DESCE numa semana fraca
  S._ladderUp = false; S._ladderDown = false;
  if (R.neuroOn(S, 'ladder')) {
    const td = today(), lad = S.core.ladder || [], dg = R.dailyGoal(S);
    if (dg.streak >= 7 && lad.length < R.LADDER_MAX && (!lad.length || diffDays(lad.at(-1), td) >= 7)) { S.core.ladder = [...lad, td]; S._ladderUp = true; docs.push('core'); S._epoch++; }
    else if (R.ladderShouldDrop(S, td)) { S.core.ladder = lad.slice(0, -1); S.core.ladderDown = td; S._ladderDown = true; docs.push('core'); S._epoch++; }
  }
  const cured = pgBefore.length ? pragaCure(pgBefore) : null;
  if (cured) docs.push('core', 'loja');
  pragaWeek(docs, pgBefore.length > 0);
  if (brasinhaTick()) docs.push('core'); // v7.3b
  if (semanaAuto()) docs.push('core'); // v11.3: a nota da semana sozinha (o baú saiu)
  if (zeraSemana()) docs.push('core'); // v12.1: o saldo da FEIRA vira na segunda
  const extra = sync();
  if (extra.changed) docs.push('core');
  { // v6.4: a loja tranca com 3 atrasadas e só destranca quando não sobrar nenhuma
    const ov = R.shopState(S).overdue;
    if (ov >= 3 && !S.core.shopLock) { S.core.shopLock = today(); docs.push('core'); }
    else if (ov === 0 && S.core.shopLock) { delete S.core.shopLock; docs.push('core'); }
  }
  if (pre) {
    const post = snapNow();
    if (UDOCS.some((d) => post[d] !== pre[d])) { UNDO.push({ label: opts.label || labelFromStack(), pre, t: Date.now() }); if (UNDO.length > 40) UNDO.shift(); REDO.length = 0; undoEvt(); }
  }
  save(...new Set(docs));
  const after = R.totals(S);
  feedbackFn({
    xp: after.earned - before.earned, spent: after.spent - before.spent, gold: after.gold - before.gold,
    tickets: after.tickets - before.tickets, levelUp: after.level > before.level ? after : null,
    achievements: extra.achievements, at: opts.at, msg: BATCH ? null : res?.msg, released: lsync.released, voltou: lsync.voltou, aguardou: lsync.aguardou, voltouCiclo: lsync.voltouCiclo, quiet: !!opts.quiet, praga: cured, ...(res?.feedback || {}),
  });
  return res;
}
/** desafios da semana (atual e anterior) + conquistas novas */
export function sync() {
  const td = today();
  let changed = false;
  const achievements = [];
  S.core.weeks ||= {};
  for (const ws of [weekStart(td), addDays(weekStart(td), -7)]) {
    const wc = R.weekChallenges(S, ws, td);
    const prev = S.core.weeks[ws] || {};
    const next = {}, at = { ...(prev._at || {}) };
    for (const c of wc.list) if (c.done) { next[c.key] = c.xp; at[c.key] ||= td; }
    if (wc.legendary) { next.lendaria = 50; at.lendaria ||= td; }
    for (const k of Object.keys(at)) if (!(k in next)) delete at[k];
    const sig = (o) => JSON.stringify(Object.keys(o).filter((k) => k !== '_at').sort().map((k) => [k, o[k]]));
    if (sig(prev) !== sig(next)) {
      if (Object.keys(next).length) S.core.weeks[ws] = { ...next, _at: at };
      else delete S.core.weeks[ws];
      changed = true;
      S._epoch++;
    }
  }
  S.core.achievements ||= {};
  const store = S.core.season?.from ? (S.core.seasonAch ||= {}) : S.core.achievements; // v6: capítulo novo = conquistas novas
  for (const a of R.newAchievements(S)) {
    const xp = Math.round((a.xp * R.C.ACH_MULT) / 5) * 5; // v9.5 (economia): conquista é espelho, não salário: paga a metade (as antigas ficam como estão)
    store[a.key] = { date: td, xp };
    achievements.push({ ...a, xp });
    changed = true;
  }
  if (achievements.length) S._epoch++;
  // missões da semana: as 3 feitas = +100 XP e +1 🎟 (uma vez por semana)
  const wm = R.weeklyMissions(S, td);
  if (wm.complete && !(S.core.bonus || []).some((b) => b.kind === 'missoes' && b.week === wm.ws)) {
    S.core.bonus ||= [];
    S.core.bonus.push({ id: uid('wm'), date: td, week: wm.ws, kind: 'missoes', xp: 100, tickets: 1, label: '📌 3 missões da semana' });
    achievements.push({ name: '3 MISSÕES DA SEMANA (+1 🎟)', xp: 100 });
    changed = true; S._epoch++;
  }
  // v10.15 SEMANA vs SEMANA: passou o XP da semana passada = baú (+50 XP e +1 🎟), uma vez por semana
  const lg = R.ligaSemana(S, td);
  if (lg.beat && !lg.won && R.neuroOn(S, 'liga')) {
    S.core.bonus ||= [];
    S.core.bonus.push({ id: uid('lg'), date: td, week: lg.ws, kind: 'liga', xp: R.LIGA_XP, tickets: 1, label: `🏆 semana melhor que a passada (${lg.cur} > ${lg.last} XP)` });
    achievements.push({ name: 'SEMANA MELHOR QUE A PASSADA (+1 🎟)', xp: R.LIGA_XP });
    changed = true; S._epoch++;
  }
  // v10.14 BOSS DA SEMANA: fechou o bloco escolhido dentro da semana = +150 XP e +1 🎟 (uma vez por semana)
  const wb = R.weekBoss(S, td);
  if (wb.won && !(S.core.bonus || []).some((b) => b.kind === 'wboss' && b.week === wb.ws)) {
    S.core.bonus ||= [];
    S.core.bonus.push({ id: uid('wb'), date: td, week: wb.ws, kind: 'wboss', xp: R.WBOSS_XP, tickets: 1, blockId: wb.b.id, label: `👹 boss da semana: ${R.blockName(wb.b)}` });
    achievements.push({ name: 'BOSS DA SEMANA DERROTADO (+1 🎟)', xp: R.WBOSS_XP });
    changed = true; S._epoch++;
  }
  // v9.7 (pesquisa L, escolha C do dono) BOAS-VINDAS: voltou depois de 2+ dias sem abrir e fez UMA coisa qualquer (tarefa ou hábito) = bônus.
  // O nº 1 do megaestudo de Milkman (2021) foi premiar a VOLTA depois de uma falta, não a meta inteira.
  if (S.core.volta?.d === td && !(S.core.bonus || []).some((b) => b.kind === 'boasvindas' && b.date === td) && (S.quests.tasks.some((t) => t.st === 'done' && t.doneAt === td && !t.byClaude) || R.countX(S, td) > 0)) { // v10.12: pedido riscado pelo Claude não conta
    S.core.bonus ||= [];
    S.core.bonus.push({ id: uid('bv'), date: td, kind: 'boasvindas', xp: R.WELCOME_XP, label: '🏠 boas-vindas' });
    achievements.push({ name: 'BOAS-VINDAS! Voltou e já fez uma', xp: R.WELCOME_XP });
    changed = true; S._epoch++;
  }
  // v5.16 (2A) bônus de volta: bateu a meta hoje depois de um dia abaixo dela (só 1 vez por dia; não vale depois de 2 dias ruins seguidos)
  if (R.comebackDue(S, td)) {
    S.core.bonus ||= [];
    S.core.bonus.push({ id: uid('vol'), date: td, kind: 'volta', xp: R.COMEBACK_XP, label: '🔁 voltou!' });
    achievements.push({ name: 'VOLTOU! Dia ruim não vira dois', xp: R.COMEBACK_XP });
    changed = true; S._epoch++;
  }
  return { changed, achievements };
}
/** LISTAS automáticas: grava em t.area a lista que a DATA manda (hoje, amanha, semana, depois, sem, wait)
 *  e libera quem estava esperando uma tarefa que já foi concluída, cancelada ou arquivada. Roda a cada alteração e ao abrir. */
/** v12.1 (pedido do dono: "boss pode renascer, tipo uma tumba"): todo boss que cai (bloco dos BOSSES concluído de verdade) ganha um túmulo
 *  em `core.tumulos = [{ id, title, win?, cad?, color?, tasks: [texto], d, vezes, vivo? }]`. RENASCEU (A.renascerBoss) cria o boss de novo
 *  e grava `vivo` = o bloco novo (o túmulo some da tela enquanto ele vive); quando ele cai de novo, o MESMO túmulo volta com `vezes` + 1.
 *  Roda no commit() e no startup (a 1ª vez também enterra os bosses que já estavam vencidos na tela). */
export function tumbaSync() {
  if (!S.core) return false;
  const tum = (S.core.tumulos ||= []), byId = new Map(tum.map((x) => [x.id, x]));
  let ch = false;
  for (const b of S.quests.blocks) {
    if (b.group !== 'bs') continue;
    const e = b.tumba && byId.get(b.tumba), morto = b.st === 'done' && !b.exploded && !b.canceled && !b.renovado;
    if (morto) {
      const tasks = S.quests.tasks.filter((t) => t.block === b.id && t.st !== 'cancel').sort((a, z) => (a.ord || 0) - (z.ord || 0)).map((t) => String(t.text || '').replace(/^\s*(↳|>)\s*/, '')).slice(0, 80);
      if (e) { if (e.vivo === b.id) { delete e.vivo; e.vezes = (e.vezes || 1) + 1; e.d = b.doneAt || today(); e.tasks = tasks; ch = true; } continue; }
      const n = { id: uid('tb'), title: b.title, tasks, d: b.doneAt || today(), vezes: 1, ...(b.win ? { win: b.win } : {}), ...(b.color ? { color: b.color } : {}) };
      tum.push(n); byId.set(n.id, n); b.tumba = n.id; ch = true;
    } else if (e && b.st !== 'done' && e.vivo !== b.id) { e.vivo = b.id; ch = true; } // reabriu o boss: ele saiu do túmulo
  }
  return ch;
}
export function syncLists() {
  const td = today(), released = [], voltou = [], aguardou = [], voltouCiclo = [];
  let changed = false;
  const byId = new Map(S.quests.tasks.map((t) => [t.id, t])), blk = new Map(S.quests.blocks.map((b) => [b.id, b]));
  if (rehomeBlocks()) changed = true; // v10.7: nenhum bloco fica numa janela apagada
  if (colsFix()) changed = true; // v13.2: todo bloco guarda a coluna (a ordem não muda sozinha)
  // v12: tarefa de primeiro nível que mora na janela RITUAIS é 🔁 (COBRADO, a cada 7 dias, até você mudar)
  for (const t of S.quests.tasks) if (!t.cycle && !t.parent && R.isOpen(t) && blk.get(t.block)?.win === R.RIT_WIN) { t.cycle = true; t.cobra = true; t.volta ||= { every: 7 }; if (!t.due && !t.plano) { t.due = td; t.dueSet = td; } changed = true; }
  // v12.4 (pedido do dono): RITUAL = 🔁 que mora na janela RITUAIS (cobrado); em qualquer outro lugar é VAI E VOLTA (sem cobrança)
  for (const x of [...S.quests.tasks, ...S.quests.blocks]) {
    if (!x.cycle || x.st === 'done' || x.st === 'cancel' || x.exploded) continue;
    const rit = ('group' in x ? x.win : blk.get(x.block)?.win) === R.RIT_WIN;
    if (rit && !x.cobra) {
      x.cobra = true; x.volta ||= { every: 7 };
      if (x.st === 'sent') { x.st = ''; x.due = x.backAt && x.backAt > td ? x.backAt : td; x.dueSet = td; for (const k of ['sentAt', 'sentDue', 'backAt']) delete x[k]; }
      else if (!x.due && !x.plano) { x.due = R.nextVolta(x.volta, td) || td; x.dueSet = td; }
      changed = true;
    } else if (!rit && x.cobra) { delete x.cobra; changed = true; }
  }
  // v11.1: AGUARDANDO lembra quando começou (t.waitAt / b.waitAt); saiu do aguardando, apaga
  for (const x of [...S.quests.tasks, ...S.quests.blocks]) { if (x.st === 'wait' && !x.waitAt) { x.waitAt = td; changed = true; } else if (x.st !== 'wait' && x.waitAt) { delete x.waitAt; changed = true; } }
  // v10.11 (bug do dono): passo aberto cuja mãe foi CONCLUÍDA, CANCELADA ou apagada não fica preso a ela (sumia junto com a mãe ou ficava recuado sozinho):
  // sobe pra primeira mãe aberta acima dela, ou vira tarefa normal do bloco
  for (const t of S.quests.tasks) if (t.parent && t.st !== 'done' && t.st !== 'cancel') {
    let p = byId.get(t.parent), n = 0;
    while (p && (p.st === 'done' || p.st === 'cancel') && n++ < 12) p = byId.get(p.parent);
    const np = p && p.st !== 'done' && p.st !== 'cancel' ? p.id : null;
    if (np === t.parent) continue;
    if (np) t.parent = np; else { delete t.parent; unArrow(t); }
    changed = true;
  }
  // v10.4 (pedido do dono): PARADO ATÉ uma data. Chegou o dia, sai dos PARADOS sozinho e volta a aparecer (a cor volta a sair do prazo)
  for (const x of [...S.quests.blocks, ...S.quests.tasks]) if (x.ate && x.ate <= td) {
    if (x.st === 'wait') { x.st = ''; delete x.who; delete x.dep; aguardou.push({ id: x.id, text: x.title || x.text }); } // v10.7: ⏳ AGUARDANDO ATÉ: chegou o dia
    else if (x.color === 'black' && x.st !== 'done' && x.st !== 'cancel') { delete x.color; voltou.push({ id: x.id, text: x.title || x.text }); }
    delete x.ate; changed = true;
  }
  for (const t of S.quests.tasks) if (t.st === 'sent' && t.backAt && t.backAt <= td) { voltaBack(t, td); voltouCiclo.push({ id: t.id, text: t.text }); changed = true; } // v10.7: 🔁 voltou sozinha, prazo hoje (grátis)
  for (const b of S.quests.blocks) if (b.dep && b.st !== 'done') { // v10.7: o BLOCO também espera outra tarefa/bloco (libera quando ela termina)
    const d = byId.get(b.dep) || blk.get(b.dep);
    if (!d || d.st === 'done' || d.st === 'cancel') { delete b.dep; if (!b.who && b.st === 'wait') b.st = ''; released.push({ id: b.id, text: b.title }); changed = true; }
  }
  for (const b of S.quests.blocks) { // o bloco também: pelo prazo dele ou da subtarefa mais perto
    if (b.st === 'done' || b.color === 'black') continue;
    const c = R.autoCor(S, R.blockDue(S, b), td); if ((b.color || '') !== c) { b.color = c; changed = true; }
  }
  for (const t of S.quests.tasks) {
    if (t.liberada && (t.due || !R.isOpen(t))) { delete t.liberada; changed = true; } // v10.2: já decidiu (ganhou prazo ou fechou)
    if (t.dep) {
      const d = byId.get(t.dep) || blk.get(t.dep); // v9.9: dependência pode ser um BLOCO (libera quando ele fecha)
      if (!d || d.st === 'done' || d.st === 'cancel') { delete t.dep; if (!t.who && t.st === 'wait') t.st = ''; if (!t.due) t.liberada = td; released.push({ id: t.id, text: t.text }); changed = true; } // v10.2: liberou sem prazo = a mosca leva até ela pra decidir
    }
    // v9.5 (pedido do dono): a COR sai do PRAZO, sozinha (PARADO e AGUARDANDO são escolha sua e ficam)
    if (R.isOpen(t) && t.color !== 'black') { const c = R.autoCor(S, t.due, td); if ((t.color || '') !== c) { if (c) t.color = c; else delete t.color; changed = true; } }
    if (t.block) continue;
    const k = R.isOpen(t) || t.st === 'sent' ? R.listOf(t, td) : R.AREAS[t.area] ? t.area : R.AREA_FROM_OLD[t.area] || 'sem';
    if (t.area !== k) { t.area = k; changed = true; }
  }
  return { changed, released, voltou, aguardou, voltouCiclo };
}
export function voltaBack(t, due) { t.st = ''; delete t.sentAt; delete t.sentDue; delete t.backAt; t.due = due; t.dueSet = today(); delete t.autoUrg; }
/** v10.11: tira a ↳ do começo do texto (a tarefa deixou de ser passo) ou põe (virou passo) */
export const unArrow = (x) => { x.text = String(x.text || '').replace(/^\s*(↳|>)\s*/, ''); };
/** leva um bloco pra uma janela: 'g:<tipo>' (de fábrica) ou 'w:<id>' (sua) */
export function blockTo(b, dest) {
  const w = dest?.startsWith('w:') && R.windows(S).find((x) => x.id === dest.slice(2));
  if (w) { b.win = w.id; b.group = w.base; return true; }
  const g = dest?.startsWith('g:') && dest.slice(2);
  if (g && R.WINDOW_BASES.includes(g)) { delete b.win; b.group = g; return true; }
  return false;
}
/** v10.7: pra onde vão os blocos que ficaram sem janela visível (a 1ª janela que sobrou) */
export const fallbackDest = (skip) => { const g = R.liveGroups(S).find((x) => x !== skip); if (g) return 'g:' + g; const w = R.windows(S).find((x) => 'w:' + x.id !== skip); return w ? 'w:' + w.id : null; };
/** v13.2 ORDEM QUE NÃO MUDA (pedido do dono): todo bloco aberto e toda caderneta guardam a coluna (col). Sem ela, a coluna saía da
 *  posição na lista, e qualquer bloco que fechava, explodia ou sumia pelo filtro 👁/📌/🌱 fazia os de baixo pularem de coluna.
 *  Quem não tem ganha a coluna em que já aparecia (posição na ordem % 2): nada muda de lugar na 1ª vez e daí em diante fica. */
export function colsFix() {
  const cads = S.quests.cadernetas || [], cadIds = new Set(cads.map((c) => c.id)), by = new Map();
  const put = (k, x) => { if (!by.has(k)) by.set(k, []); by.get(k).push(x); };
  for (const b of S.quests.blocks) if (b.st !== 'done' && !b.exploded && !(b.cad && cadIds.has(b.cad))) put(b.group === 'bs' ? 'bs' : b.win ? 'w:' + b.win : b.group, b);
  for (const c of cads) put(c.win || '', c);
  let ch = false;
  for (const l of by.values()) {
    const base = Math.min(0, ...l.filter((x) => !x.name).map((x) => x.ord ?? 0));
    const cl = l.filter((x) => x.name), nc = cl.length; /* caderneta sem ordem fica em cima, na ordem em que foi criada (igual à tela) */
    l.map((x) => [x, x.ord ?? (x.name ? base - (nc - cl.indexOf(x)) : 0)]).sort((a, z) => a[1] - z[1]).forEach(([x], i) => { if (!Number.isInteger(x.col) || x.col < 0) { x.col = i % 2; ch = true; } });
  }
  return ch;
}
/** v10.7: bloco de uma janela de fábrica apagada (criado por um caminho antigo) muda pra uma janela visível */
export function rehomeBlocks() {
  const hid = S.core.hiddenGroups || [];
  if (!hid.length) return false;
  let ch = false;
  for (const b of S.quests.blocks) if (!b.win && hid.includes(b.group)) { const d = fallbackDest(); if (d && blockTo(b, d)) ch = true; }
  return ch;
}
/** v9.5: refaz as cores pelo prazo (virada do dia) sem entrar no desfazer */
export const resync = () => commit(['quests'], () => {}, { noUndo: true, quiet: true });
