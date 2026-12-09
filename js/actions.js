// AÇÕES DO JOGO — tudo que muda o estado passa por aqui (concluir tarefa, marcar hábito, comprar...).
// Cada ação: altera o estado → recalcula recompensas (desafios, conquistas) → salva → avisa a tela (XP ganho, nível, medalhas).
import { S, save, deleteDocs } from './store.js';

import * as R from './rules.js';
import { uid, today, addDays, diffDays, weekStart, weekday, fmtDM, esc } from './util.js';

let feedbackFn = () => {};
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
const touch = (...d) => d.forEach((x) => touched.add(x));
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
    if (pg.noite && !b.noite) { b.noite = td; changed = true; if (b.stage > 0) { b.stage = 0; b.calor = 0; b.reborn = true; roubou = true; } }
    else if (!pg.noite && b.noite) { b.noite = null; changed = true; }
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
function pragaWeek(docs, seen) {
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
function sync() {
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

// ───────────────────────── INÍCIO DO DIA ─────────────────────────
/** roda ao abrir o app: arquiva concluídas antigas, limpa missões velhas, atualiza desafios */
// itens novos da loja (nome, XP, ícone, minutos do cronômetro) · (categoria, nome, nível, ícone, recorrente)
const NEW_TAVERNA = [
  ['CLASH ROYALE (3 PARTIDAS)', 45, '⚔', 15], ['POE 2 / DIABLO (1H)', 130, '🗡', 60], ['AÇAÍ NO PARQUE', 60, '🍧', 0], ['SUSHI / TEMAKI', 190, '🍣', 0],
  ['JANTAR COM A HEVELIN', 260, '🍷', 0], ['CINEMA', 180, '🎬', 150], ['CAFÉ ESPECIAL', 45, '☕', 0], ['CERVEJA COM OS AMIGOS', 150, '🍺', 0],
  ['PASSEIO DE MOTO', 90, '🏍', 60], ['SPA / MASSAGEM', 260, '💆', 0], ['LIVRO NOVO (COMPRAR)', 140, '📖', 0], ['MARATONA DE SÉRIE (3 EPS)', 160, '📺', 150],
  ['PODCAST SEM CULPA', 50, '🎧', 45], ['COMPRINHA ONLINE (ATÉ R$ 100)', 200, '📦', 0], ['SKIN / GEMAS DO JOGO (ATÉ R$ 30)', 170, '💎', 0], ['DIA SEM NOTIFICAÇÃO', 120, '🔕', 0],
  ['DOMINGO SÓ DE SOFÁ', 300, '🛋', 0], ['VIAGEM CURTA DE FIM DE SEMANA', 600, '🧳', 0],
];
const NEW_FERREIRO = [
  ['PC', 'MONITOR ULTRAWIDE', 4, '🖥'], ['PC', 'TECLADO MECÂNICO', 2, '⌨'], ['PC', 'MOUSE ERGONÔMICO', 2, '🖱'], ['PC', 'MESA DIGITALIZADORA', 4, '🖊'], ['PC', 'PLACA DE VÍDEO NOVA', 8, '🎮'], ['PC', 'LICENÇA DE SOFTWARE (RENDER)', 5, '🔑', true],
  ['ARQUITETURA', 'CURSO DE VISUALIZAÇÃO (D5/ENSCAPE)', 3, '🏛'], ['ARQUITETURA', 'LIVRO DE ARQUITETURA', 1, '📚', true], ['ARQUITETURA', 'VIAGEM PRA VER UMA OBRA', 6, '✈'], ['ARQUITETURA', 'MAQUETE FÍSICA', 4, '🏗'],
  ['EU', 'TÊNIS DE TREINO', 3, '👟'], ['EU', 'ROUPAS NOVAS', 2, '👕'], ['EU', 'CONSULTA / EXAMES', 1, '🩺', true], ['EU', 'BARBEIRO', 1, '💈', true], ['EU', 'CURSO DE IDIOMA', 4, '🗣'], ['EU', 'PLANO TRIMESTRAL DA ACADEMIA', 2, '💪'], ['EU', 'RELÓGIO', 6, '⌚'],
  ['CASA', 'COLCHÃO / TRAVESSEIRO', 3, '🛏'], ['CASA', 'LUMINÁRIA DO ESCRITÓRIO', 2, '💡'], ['CASA', 'PLANTAS', 1, '🪴', true], ['CASA', 'QUADRO / OBRA DE ARTE', 2, '🖼'], ['CASA', 'CADEIRA ERGONÔMICA', 4, '🪑'], ['CASA', 'CAFETEIRA', 2, '☕'],
  ['MERCADO', 'ASSINATURA DE FERRAMENTA (ANO)', 3, '🧾'], ['MERCADO', 'IMPULSIONAR POST / ANÚNCIO', 3, '📣', true], ['MERCADO', 'IDENTIDADE VISUAL NOVA', 4, '🎨'], ['MERCADO', 'BOOK DE PORTFÓLIO IMPRESSO', 3, '📒'], ['MERCADO', 'FOTÓGRAFO PRA OBRA', 5, '📷'],
  ['MOTO', 'CAPACETE NOVO', 3, '🪖'], ['MOTO', 'REVISÃO DA MOTO', 1, '🔧', true], ['MOTO', 'JAQUETA DE MOTO', 4, '🧥'],
  ['JOGOS', 'JOGO NOVO (STEAM)', 2, '🎲', true], ['JOGOS', 'CONTROLE / HEADSET', 2, '🎧'], ['JOGOS', 'UPGRADE DO PC GAMER', 6, '🕹'],
];
export function startup() {
  const td = today();
  const limit = addDays(td, -7);
  const q = S.quests;
  const moved = new Set();
  const toArq = (month, kind, item) => {
    S.arq[month] ||= { v: 1, tasks: [], blocks: [] };
    S.arq[month][kind] ||= [];
    S.arq[month][kind].push({ ...item, archivedAt: td });
    moved.add('arq-' + month);
  };
  const end = (t) => t.doneAt || t.cancelAt || td;
  const closedBlocks = q.blocks.filter((b) => b.st === 'done' && (b.doneAt || td) < limit);
  for (const b of closedBlocks) {
    const m = (b.doneAt || td).slice(0, 7);
    toArq(m, 'blocks', b);
    for (const t of q.tasks.filter((t) => t.block === b.id)) toArq(m, 'tasks', { ...t, group: b.group, blockTitle: b.title });
  }
  const closedIds = new Set(closedBlocks.map((b) => b.id));
  const oldList = q.tasks.filter((t) => !t.block && (t.st === 'done' || t.st === 'cancel') && end(t) < limit);
  for (const t of oldList) toArq(end(t).slice(0, 7), 'tasks', t);
  const drop = new Set(oldList.map((t) => t.id));
  let changedQ = false, changedCore = false, changedCoreV4 = false;
  // última vez que o app foi aberto (vai junto nos dados, então vale entre celular e PC): a revisão de retorno usa a distância até hoje
  if (S.core.lastOpen !== td) {
    const lastMark = Object.keys(S.marks.days || {}).filter((d) => d < td && Object.keys(S.marks.days[d].h || {}).length).sort().at(-1);
    S._prevOpen = S.core.lastOpen && S.core.lastOpen < td ? S.core.lastOpen : lastMark || td;
    S._gap = Math.max(0, diffDays(S._prevOpen, td));
    if (S._gap >= R.WELCOME_GAP && !R.tripNow(S)) S.core.volta = { d: td, gap: S._gap }; // v9.7 BOAS-VINDAS: voltou depois de 2+ dias sem abrir
    S.core.lastOpen = td; changedCore = true;
  }
  if (closedBlocks.length || oldList.length) {
    q.tasks = q.tasks.filter((t) => !drop.has(t.id) && !closedIds.has(t.block));
    q.blocks = q.blocks.filter((b) => !closedIds.has(b.id));
    S.core.archiveMonths = [...new Set([...(S.core.archiveMonths || []), ...[...moved].map((x) => x.slice(4))])].sort();
    changedQ = changedCore = true;
  }
  for (const d of Object.keys(S.core.missions || {})) if (d < addDays(td, -14)) { delete S.core.missions[d]; changedCore = true; }
  R.applyRules(S); // v4: regras que você editou
  if (dropVillage()) changedCoreV4 = true;
  if (cleanOld()) changedCoreV4 = true;
  // v3.2: aba GESTÃO (blocos laranja do TRABALHO) + boss do capítulo (entrada do apê, R$ 100 mil)
  S.core.migrations ||= [];
  if (!S.core.migrations.includes('praga1')) { // v6.5: ANISTIA DE ESTREIA da Praga: o que já estava atrasado começa a contar hoje
    S.core.praga = { ...(S.core.praga || {}), start: td };
    S.core.migrations.push('praga1'); changedCore = true;
  }
  if (!S.core.migrations.includes('shop4')) { // v4.2: mais coisas na loja, no seu gosto
    const have = (l, n) => l.some((x) => x.name.toUpperCase() === n);
    for (const [name, xp, icon, min] of NEW_TAVERNA) if (!have(S.loja.taverna, name)) S.loja.taverna.push({ id: uid('v'), name, xp, icon, ...(min ? { min } : {}) });
    for (const [cat, name, nv, icon, repeat] of NEW_FERREIRO) { if (!have(S.loja.ferreiro, name)) S.loja.ferreiro.push({ id: uid('f'), name, cat, nv, icon, repeat: !!repeat }); if (!S.loja.cats.includes(cat)) S.loja.cats.push(cat); }
    S.core.migrations.push('shop4'); S._lojaChanged = true; changedCore = true;
  }
  if (!S.core.migrations.includes('chapeu5')) { // v5.10: o chapéu de palha é a identidade do PRIMO: volta pra cabeça uma vez (dá pra tirar no botão 🤠)
    (S.core.primo ||= {}).wear = { hat: 'palha' };
    S.core.migrations.push('chapeu5'); changedCore = true;
  }
  if (!S.core.migrations.includes('v7-primo')) { // v7.2: EXPEDIÇÃO e o tira/põe do chapéu saíram (o chapéu é parte do desenho). Limpa os restos; o XP que eles deram continua.
    const p = S.core.primo || {};
    delete p.exp; delete p.expN; delete p.wear;
    S.core.migrations.push('v7-primo'); changedCore = true;
  }
  if (!S.core.migrations.includes('v7-praga')) { // v7.3: sem vacina/CORPO FECHADO. O XP de reza que já foi ganho continua (fica em core.bonus).
    if (S.core.praga) delete S.core.praga.vac;
    S.core.migrations.push('v7-praga'); changedCore = true;
  }
  if (!S.core.migrations.includes('v7-bras')) { // v7.3b: nasce a BRASINHA (com o CALOR). Começa na fase que a FAÍSCA já tinha alcançado (8 quadros → 5 fases); quem já está no LAMBEHOMI não tira fase (anistia).
    const old = Math.max(0, Math.min(7, S.core.primo?.petMax || 0)), map = [1, 1, 1, 2, 2, 3, 3, 4];
    S.core.brasinha = { stage: map[old], calor: 0, upTo: addDays(td, -1), hit: R.praga(S).list.filter((x) => x.kind === 'task' && x.phase >= 4).map((x) => x.id), max: map[old], hist: [] };
    S.core.migrations.push('v7-bras'); changedCore = true;
  }
  if (!S.core.migrations.includes('v8-nomes')) { // v8 (vFINAL): REZA BRABA → BANHO DE SAL GROSSO e LUA DE SANGUE → PRAGA também nos dados salvos
    for (const t of q.tasks) if (t.reza != null) { t.sal = t.reza; delete t.reza; changedQ = true; }
    for (const [m, doc] of Object.entries(S.arq)) for (const t of doc.tasks || []) if (t.reza != null) { t.sal = t.reza; delete t.reza; moved.add('arq-' + m); }
    for (const h of S.core.praga?.hist || []) if ('reza' in h) { h.sal = h.reza; delete h.reza; }
    const b = S.core.brasinha; if (b && 'lua' in b) { if (b.lua) b.noite = b.lua; delete b.lua; }
    const n = S.core.settings?.neuro; if (n && 'luaN' in n) { if (n.noiteN == null) n.noiteN = n.luaN; delete n.luaN; }
    for (const p of S.core.presets || []) { const pn = p.settings?.neuro; if (pn && 'luaN' in pn) { if (pn.noiteN == null) pn.noiteN = pn.luaN; delete pn.luaN; } }
    S.core.migrations.push('v8-nomes'); changedCore = true;
  }
  if (!S.core.migrations.includes('v8-lobo')) { // v8: nasce o LOBO (GUARANÁ ⇄ LAMBEHOMI). Começa GUARANÁ; se já tem tarefa apodrecida, o tick vira ele na hora.
    S.core.lobo ||= { st: 'guarana', since: td, curas: { noite: 0, antidoto: 0 }, hist: [] };
    S.core.migrations.push('v8-lobo'); changedCore = true;
  }
  if (!S.core.migrations.includes('v8-cores')) { // v8.4: as listas viraram por COR. Quem não tinha cor ganha uma vez, pela data que tinha:
    // até amanhã (ou atrasada) = URGENTE · até 7 dias = CHEGANDO · mais longe = ESTÁVEL · sem prazo = A CLASSIFICAR (sem cor). Daí pra frente quem manda é a cor.
    const corDe = (due) => (!due ? '' : due <= addDays(td, 1) ? 'red' : due <= addDays(td, 7) ? 'yellow' : 'green');
    for (const t of q.tasks) {
      if (t.block || !R.isOpen(t) || t.st === 'wait' || t.who || t.dep) continue;
      const lb = t.link && q.blocks.find((b) => b.id === t.link);
      if (lb) { if (!lb.color && corDe(t.due || lb.due)) { lb.color = corDe(t.due || lb.due); changedQ = true; } continue; }
      if (!t.color && corDe(t.due)) { t.color = corDe(t.due); changedQ = true; }
    }
    S.core.migrations.push('v8-cores'); changedCore = true;
  }
  if (!S.core.migrations.includes('v9-subdue-off')) { // v9.3: desfaz a herança da v9.0 (o dono pediu): quem só tinha o prazo herdado volta a ficar sem prazo
    for (const t of S.quests.tasks) if (t.dueInh) { const b = t.block && q.blocks.find((x) => x.id === t.block); if (!b || t.due === b.due) { t.due = null; delete t.dueSet; } delete t.dueInh; changedQ = true; }
    S.core.migrations.push('v9-subdue-off'); changedCore = true;
  }
  // v10.1 (pedido do dono: "sempre que fizer o que está nas anotações do APP, marca como concluído"): os pedidos do bloco APP
  // que o Claude já fez ficam em APP_FEITOS, pelo código (id) de cada tarefa. Ao abrir, o app risca cada um UMA vez (sem XP:
  // quem fez foi a IA). Se o dono desmarcar, ele não marca de novo (os ids já vistos ficam em core.appFeitos).
  { const seen = (S.core.appFeitos ||= []); for (const id of APP_FEITOS) { if (seen.includes(id)) continue; seen.push(id); changedCore = true; const t = q.tasks.find((x) => x.id === id); if (t && R.isOpen(t)) { t.st = 'done'; t.doneAt = td; t.xp = 0; t.byClaude = true; changedQ = true; } } }
  if (!S.core.migrations.includes('v10-habitos')) { // v10.2 (pedido do dono): NO PH → BULLET, SUPLEMENTOS → LEITURA (os suplementos entram no AUTOCUIDADO, que era o SELFCARE)
    // ids novos pra BULLET e LEITURA: o histórico antigo (noph, suplementos) fica guardado e não mistura com o novo; o SELFCARE só muda de nome (mesmo id, mesmas conquistas)
    const hs = S.core.habits || [], has = (id) => hs.some((h) => h.id === id);
    S.core.habits = hs.map((h) => h.id === 'noph' && !has('bullet') ? { id: 'bullet', icon: '📓', name: 'BULLET' }
      : h.id === 'suplementos' && !has('leitura') ? { id: 'leitura', icon: '📖', name: 'LEITURA' }
      : h.id === 'selfcare' && /^SELF\s*CARE$/i.test(h.name) ? { ...h, name: 'AUTOCUIDADO' } : h);
    S.core.migrations.push('v10-habitos'); changedCore = true; S._epoch = (S._epoch || 0) + 1;
  }
  if (!S.core.migrations.includes('v10-link-off')) { for (const t of q.tasks) for (const k of ['link', 'linked', 'mother']) if (k in t) { delete t[k]; changedQ = true; } for (const b of q.blocks) if ('src' in b) { delete b.src; changedQ = true; } S.core.migrations.push('v10-link-off'); changedCore = true; } // v10.5 (código limpo): as marcas das tarefas ligadas (saíram na v9.7) somem até do histórico
  if (!S.core.migrations.includes('v10-semdata-off')) { for (const t of q.tasks) if ('semData' in t) { delete t.semData; changedQ = true; } S.core.migrations.push('v10-semdata-off'); changedCore = true; } // v10.5: o "SEM DATA de propósito" saiu (pedido do dono)
  if (!S.core.migrations.includes('v10-ritual-lambe')) { for (const r of S.core.rituals || []) if (r.rs) r.lambeBase = r.rs; S.core.migrations.push('v10-ritual-lambe'); changedCore = true; } // v10.5: adiamentos antigos dos rituais não contam pro LAMBEHOMI (anistia)
  if (!S.core.migrations.includes('v10-marks')) { // v10.7 (pedido do dono): ⭐ 🛡 💰 🎯 ⚔ saem do texto/título e viram campos (como o 🐸 SAPO)
    for (const x of [...q.tasks.map((t) => [t, 'text']), ...q.blocks.map((b) => [b, 'title'])]) {
      const [o, f] = x, r = stripMarks(o[f], { mini: f === 'text' }); // bloco não é mini-boss: o ⚔ no começo do título fica
      if (!Object.keys(r.mk).length) continue;
      Object.assign(o, r.mk); o[f] = r.text || o[f]; changedQ = true;
    }
    for (const bo of q.bosses || []) { const r = stripMarks(bo.text, { mini: false }), blk = q.blocks.find((b) => b.id === bo.block); if (!Object.keys(r.mk).length || !r.text) continue; bo.text = r.text; if (blk) Object.assign(blk, r.mk); changedQ = true; } // o nome do boss também
    S.core.migrations.push('v10-marks'); changedCore = true;
  }
  if (!S.core.migrations.includes('v10-youtube')) { // v10.7 (pedido do dono): VÍDEO NO YOUTUBE pela metade (ele vê vários no dia)
    const it = (S.loja?.taverna || []).find((x) => x.id === 'v008' || /V[IÍ]DEO NO YOUTUBE/i.test(x.name));
    if (it && it.xp >= 40) { it.xp = Math.round(it.xp / 2); S._lojaChanged = true; }
    S.core.migrations.push('v10-youtube'); changedCore = true;
  }
  if (!S.core.migrations.includes('v10-passos-soltos')) { // v10.11 (pedido do dono): 5 tarefas antigas estavam gravadas como passo sem a ↳ e sem parecer passo; o dono quis elas como tarefas normais
    for (const t of q.tasks) if (['t157', 't158', 't159', 't160', 'tmwzqnxyzhtjd'].includes(t.id) && t.parent && !/^\s*(↳|>)/.test(t.text)) { delete t.parent; changedQ = true; }
    S.core.migrations.push('v10-passos-soltos'); changedCore = true;
  }
  if (!S.core.migrations.includes('v10-lambe5')) { // v10.14 (pedido do dono: "quando adio pela 5ª vez a praga chega"): quem foi marcado na 4ª remarcação sai da marca
    for (const t of q.tasks) if (t.lambe && (t.rs || 0) < R.LAMBE_RS) { delete t.lambe; changedQ = true; }
    S.core.migrations.push('v10-lambe5'); changedCore = true;
  }
  if (ensureBosses()) changedQ = true; // v9.9: bloco nos BOSSES sem boss (mandado pra lá antes) ganha o boss dele
  if (!S.core.migrations.includes('v9-tres-off')) { delete S.core.tres; S.core.migrations.push('v9-tres-off'); changedCore = true; } // v9.9: o AS 3 DO DIA saiu (pedido do dono: usar os marcadores que já existem)
  // (v9-subdue, a herança do prazo do bloco, foi desfeita na v9.3: ver v9-subdue-off acima)
  if (!S.core.migrations.includes('v9-ligadas-off')) { // v9.7 (pedido do dono: "corrija as coisas antigas"): as tarefas ligadas a um bloco (tarefas-mãe da TODAS e tarefas que viraram bloco) eram cópias do bloco. Saem; o prazo e o "aguardando" passam pro bloco
    const gone = new Set();
    for (const t of q.tasks) {
      if (!t.link) continue;
      const b = q.blocks.find((x) => x.id === t.link);
      if (!b) { delete t.link; delete t.linked; delete t.mother; continue; } // bloco não existe mais: vira tarefa solta (a MUDANÇA pergunta onde mora)
      if (!R.isOpen(t)) continue; // feitas e canceladas ficam pro histórico
      if (b.st !== 'done') { if (t.due && !b.due) b.due = t.due; if (t.st === 'wait' && b.st !== 'wait') b.st = 'wait'; }
      gone.add(t.id);
    }
    q.tasks = q.tasks.filter((t) => !gone.has(t.id));
    for (const b of q.blocks) if (b.src && (gone.has(b.src) || !q.tasks.some((t) => t.id === b.src))) delete b.src;
    S.core.migrations.push('v9-ligadas-off'); changedQ = changedCore = true;
  }
  if (!S.core.migrations.includes('v8-mapa-off')) { // v8.6 (pedido do dono, 5B): o MAPA MENTAL saiu do app, e os dados dele também
    delete S.core.mapa;
    S.core.migrations.push('v8-mapa-off'); changedCore = true;
  }
  if (!S.core.migrations.includes('cores5')) { // v5.9: cores dos blocos = URGENTE, FAZENDO, ESTÁVEL, PARADO (o laranja saiu)
    for (const b of S.quests.blocks) if (b.color === 'orange') { b.color = 'green'; changedQ = true; }
    S.core.migrations.push('cores5'); changedCore = true;
  }
  if (!S.core.migrations.includes('shop5')) { // v5.6: itens pedidos pelo dono (preços provisórios até a análise da economia)
    const has = (l, re) => l.some((x) => re.test(x.name.toUpperCase()));
    if (!has(S.loja.taverna, /ACORDAR TARDE/)) S.loja.taverna.push({ id: uid('v'), name: 'ACORDAR TARDE (1H A MAIS)', xp: 90, icon: '😴' });
    if (!has(S.loja.ferreiro, /STEAM/)) S.loja.ferreiro.push({ id: uid('f'), name: 'JOGO NA STEAM', cat: 'JOGOS', nv: 2, icon: '🎮', repeat: true });
    if (!S.loja.cats.includes('JOGOS')) S.loja.cats.push('JOGOS');
    S.core.migrations.push('shop5'); S._lojaChanged = true; changedCore = true;
  }
  if (!S.core.migrations.includes('bossmae12')) { // v5.13: BOSSES não ganham tarefa-mãe nas LISTAS (são inimigos especiais, as próprias mães)
    const bs = new Set(q.blocks.filter((b) => b.group === 'bs').map((b) => b.id));
    q.tasks = q.tasks.filter((t) => !(t.mother && bs.has(t.link)));
    for (const b of q.blocks) if (bs.has(b.id) && b.src && !q.tasks.some((t) => t.id === b.src)) delete b.src;
    S.core.migrations.push('bossmae12'); changedQ = changedCore = true;
  }
  if (!S.core.migrations.includes('bosses4')) { // v4: cada boss ganha o seu bloco (grupo BOSSES) e sai do BREAKDOWN
    for (const boss of q.bosses) {
      let blk = boss.block ? B(boss.block) : R.bossBlock(S, boss);
      if (blk) { blk.group = 'bs'; blk.color = 'red'; }
      else { blk = { id: uid('k'), group: 'bs', title: boss.text.replace(/:\s*[\d.]+\s*XP.*$/i, ''), color: 'red', st: '', due: null, created: td, ord: maxOrd() + 1 }; q.blocks.push(blk); }
      boss.block = blk.id;
    }
    S.core.migrations.push('bosses4'); changedQ = changedCore = true;
  }
  if (!S.core.migrations.includes('gestao')) {
    for (const b of q.blocks) if (b.group === 'tr' && b.color === 'orange') { b.group = 'gs'; changedQ = true; }
    if (!S.core.chapter.goal) Object.assign(S.core.chapter, { goal: 100000, goalLabel: 'ENTRADA DO APÊ', start: S.core.chapter.start || S.core.startDate });
    S.core.migrations.push('gestao');
    changedCore = true;
  }
  // v3: área do baú MULHERES → HEVELIN (inclusive nos domingos já salvos)
  if ((S.core.milestones || []).includes('MULHERES')) {
    S.core.milestones = S.core.milestones.map((m) => (m === 'MULHERES' ? 'HEVELIN' : m));
    for (const x of S.core.sundays || []) if (x.notes && 'MULHERES' in x.notes) { x.notes.HEVELIN = x.notes.MULHERES; delete x.notes.MULHERES; }
    changedCore = true;
  }
  // caixa de entrada do Claude (core.inbox): o que ele combinou com você nas conversas. {text,area?,due?,block?} = tarefa nova ·
  // {op:'done', match} = concluir tarefa (XP normal) · {op:'note', text} = recado pro PRIMO. Tudo fica no histórico (core.claude.log).
  if (S.core.inbox?.length) {
    const c = (S.core.claude ||= { notes: [], log: [], suggest: [] }), logIt = (x) => c.log.push({ date: td, text: x });
    for (const it of S.core.inbox) {
      if (it.op === 'note') { c.notes.push({ id: uid('cn'), date: td, text: String(it.text || '').slice(0, 400), read: false }); logIt('📬 recado: ' + String(it.text || '').slice(0, 80)); continue; }
      if (it.op === 'done') { const t = q.tasks.find((x) => R.isOpen(x) && x.text.toLowerCase().includes(String(it.match || '').toLowerCase())); if (t) { completeTask(t, it.date || td); logIt('✅ concluiu: ' + t.text); } continue; }
      const text = normalizeText(it.text);
      if (!text || q.tasks.some((t) => t.text === text && R.isOpen(t))) continue;
      pushTask(it); logIt('➕ tarefa: ' + text);
    }
    c.log = c.log.slice(-60); c.notes = c.notes.slice(-30);
    delete S.core.inbox;
    changedQ = changedCore = true;
  }
  // as listas são pela data: ao abrir (e na virada do dia) cada tarefa vai pra lista certa
  { const ls0 = syncLists(); if (ls0.changed) changedQ = true; S._startFb = ls0; } // v10.7: o que liberou/voltou ao abrir também avisa na tela
  S._epoch++;
  // 💥 prazos estourados: conta cada tarefa aberta que passou do prazo (uma vez por prazo; viagem não conta)
  S._blowNew = 0; S._blowHit = false;
  if (!S.core.migrations.includes('estouro5')) { // o que já estava atrasado antes desta regra não conta
    for (const t of q.tasks) if (R.isOpen(t) && t.due && t.due < td) t.lateSeen = t.due;
    S.core.migrations.push('estouro5'); changedQ = changedCore = true;
  } else if (!R.tripNow(S)) {
    for (const t of q.tasks) {
      if (!R.isOpen(t) || t.st === 'wait' || !t.due || t.due >= td || t.lateSeen === t.due) continue;
      t.lateSeen = t.due; const b = (S.core.blow ||= { n: 0, hits: [] });
      b.n++; S._blowNew++;
      if (b.n % R.BLOW_EVERY === 0) { b.hits = [...(b.hits || []), td].slice(-10); S._blowHit = true; }
      changedQ = changedCore = true;
    }
  }
  S._epoch++;
  const extra = sync();
  const docs = [...moved];
  if (changedQ) docs.push('quests');
  if (brasinhaTick()) changedCore = true; // v7.3b: fecha os dias da BRASINHA ao abrir
  { const d0 = []; pragaWeek(d0, R.praga(S).list.length > 0); if (d0.length) changedCore = true; } // v10.12: anota o dia com Praga mesmo sem mexer em nada (NOITE TRANQUILA e o 🎟 da semana)
  if (changedCore || changedCoreV4 || extra.changed) docs.push('core');
  if (S._lojaChanged) { docs.push('loja'); S._lojaChanged = false; }
  if (R.tripNow(S) && fillTrip(td)) docs.push('marks'); // ✈ em viagem: os dias fora entram como folga
  if (docs.length) save(...docs);
  if (extra.achievements.length) feedbackFn({ xp: 0, achievements: extra.achievements });
}

// ───────────────────────── TAREFAS ─────────────────────────
const T = (id) => S.quests.tasks.find((t) => t.id === id);
const B = (id) => S.quests.blocks.find((b) => b.id === id);
const maxOrd = () => Math.max(0, ...S.quests.tasks.map((t) => t.ord || 0), ...S.quests.blocks.map((b) => b.ord || 0));
/** LISTAS automáticas: grava em t.area a lista que a DATA manda (hoje, amanha, semana, depois, sem, wait)
 *  e libera quem estava esperando uma tarefa que já foi concluída, cancelada ou arquivada. Roda a cada alteração e ao abrir. */
function syncLists() {
  const td = today(), released = [], voltou = [], aguardou = [], voltouCiclo = [];
  let changed = false;
  const byId = new Map(S.quests.tasks.map((t) => [t.id, t])), blk = new Map(S.quests.blocks.map((b) => [b.id, b]));
  if (rehomeBlocks()) changed = true; // v10.7: nenhum bloco fica numa janela apagada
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
const container = (t) => S.quests.tasks.filter((x) => (t.block ? x.block === t.block : !x.block && x.area === t.area));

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

function completeTask(t, d, auto = false) {
  if (t.due && t.due < d && !auto) { S.core.rescue = d; touch('core'); } // v5.16: resolveu uma atrasada = resgate (destranca a loja hoje e cancela o castigo)
  const r = R.taskXp(S, t, d);
  if (t.cycle) {
    // 🔁 VAI E VOLTA: a rodada dá XP e a tarefa fica 📨 enviada, aguardando retorno
    t.rounds = [...(t.rounds || []), { doneAt: d, xp: r.xp, onTime: r.onTime, early: r.early }];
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
  delete t.cancelAt;
  S._epoch++;
  const extra = [];
  if (t.parent) {
    const p = T(t.parent);
    const kids = S.quests.tasks.filter((x) => x.parent === t.parent);
    if (p && R.isOpen(p) && kids.every((k) => !R.isOpen(k))) { completeTask(p, d, true); extra.push(p); }
  }
  if (t.block) checkBlock(t.block, d);
  return extra;
}
function uncompleteTask(t) {
  if (t.st === 'sent' && t.rounds?.length) { t.rounds.pop(); delete t.sentAt; if (t.sentDue) t.due = t.sentDue; delete t.sentDue; delete t.backAt; }
  removeLoot(t);
  t.st = '';
  for (const k of ['doneAt', 'xp', 'onTime', 'early', 'auto', 'cancelAt']) delete t[k];
  if (t.parent) {
    const p = T(t.parent);
    if (p && p.st === 'done' && p.auto) uncompleteTask(p);
  }
  if (t.block) { const b = B(t.block); if (b?.st === 'done') reopenBlock(b); }
}
function checkBlock(id, d) {
  const b = B(id);
  if (!b || b.st === 'done') return;
  const items = S.quests.tasks.filter((t) => t.block === id);
  if (items.length && items.every((t) => t.st === 'done' || t.st === 'cancel') && items.some((t) => t.st === 'done')) {
    Object.assign(b, { st: 'done', doneAt: d, xp: R.blockXp(b) });
    S._closedBlock = b;
    const boss = S.quests.bosses.find((x) => x.block === id && x.st !== 'done'); // v4: fechar o bloco do boss = boss resolvido
    if (boss) { Object.assign(boss, { st: 'done', doneAt: d, auto: true }); S._bossDown = boss; }
  }
}
function reopenBlock(b) {
  b.st = '';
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
function removeLoot(t) {
  const n = (S.core.bonus || []).length, bl = t.block && B(t.block);
  const hadMeio = !R.parse(t).mini && (S.core.bonus || []).some((b) => b.kind === 'parada' && b.taskId === t.id);
  S.core.bonus = (S.core.bonus || []).filter((b) => !((b.kind === 'loot' || b.kind === 'parada' || b.kind === 'combo' || b.kind === 'album') && b.taskId === t.id));
  // v10.12: desmarcou = a figurinha e o combo dela saem (marcar de novo no mesmo dia solta a MESMA figurinha)
  if (S.core.album?.log?.some((x) => x.taskId === t.id)) { S.core.album.log = S.core.album.log.filter((x) => x.taskId !== t.id); touch('core'); }
  if (S.core.combo?.task === t.id) { S.core.combo = { ...S.core.combo, n: Math.max(0, (S.core.combo.n || 1) - 1), task: null }; touch('core'); }
  if (hadMeio && bl) delete bl.meio; // v10.2: desmarcou a que passou da METADE: o baú dela sai e pode cair de novo
  if (S.core.bonus.length !== n) touch('core');
  const m = S.loja.purchases.length;
  S.loja.purchases = S.loja.purchases.filter((p) => !(p.lootOf === t.id && p.status === 'bag'));
  if (S.loja.purchases.length !== m) touch('loja');
}

/** v6.4: CONCLUIR TUDO de um bloco (um commit só; o bloco fecha sozinho se era o que faltava) */
export function doneAll(blockId) {
  const list = S.quests.tasks.filter((t) => t.block === blockId && R.isOpen(t));
  if (!list.length) return;
  S._closedBlock = null; S._bossDown = null;
  return commit(['quests'], () => {
    const d = today(); let n = 0;
    let parada = null;
    for (const t of list) if (R.isOpen(t)) { completeTask(t, d); n++; parada = (!R.isOpen(t) && addParada(t, d)) || parada; }
    return { msg: `✓ ${n} tarefa(s) concluída(s) de uma vez.`, feedback: { closedBlock: S._closedBlock, boss: S._bossDown || undefined, parada } };
  }, { label: 'concluir tudo do bloco' });
}
/** v10.5 (pedido do dono): CANCELAR o bloco inteiro. As tarefas abertas viram canceladas e o bloco fecha SEM XP (b.canceled).
 *  Um commit só: o ↩ desfaz tudo. BOSS não cancela por aqui (tire dos BOSSES antes). */
export function cancelBlock(blockId) {
  const b = B(blockId);
  if (!b || b.st === 'done' || b.group === 'bs') return;
  return commit(['quests'], () => {
    const d = today(); let n = 0;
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
    const d = today();
    const auto = completeTask(t, d);
    const parada = !R.isOpen(t) ? addParada(t, d) : null;
    const loot = parada ? null : addLoot(t, d);
    const combo = comboStep(t, d), sticker = stickerDrop(t, d, combo?.n || 0); // v10.12 🎆 COMBO e 🃏 ÁLBUM
    const b = S._closedBlock;
    return { feedback: { closedBlock: b, autoDone: auto, task: t, loot, parada, sent: t.st === 'sent', boss: S._bossDown || undefined, combo, sticker } };
  }, { at });
}
/** v10.7 ⚔ HORDA VENCIDA (MEU DIA): limpou os 5+ TREM do dia = bônus pequeno, 1 vez por dia */
export function hordaVencida(n) {
  if (n < 5 || (S.core.bonus || []).some((b) => b.kind === 'horda' && b.date === today())) return null;
  const xp = Math.min(50, n * 5);
  commit(['core'], () => { (S.core.bonus ||= []).push({ id: uid('hd'), date: today(), kind: 'horda', xp, label: `⚔ horda de ${n} TREM vencida` }); });
  return { xp };
}
/** 🔁 VAI E VOLTA: voltou com correções (nova rodada) ou foi aprovado (encerra) */
/** v10.7 (pedido do dono): VOLTOU = nova rodada com prazo NOVO GRÁTIS (não conta como adiamento: sem mosca, sem custo; mudar no mesmo dia também é grátis) */
export function cycleBack(id, due = null) {
  const t = T(id);
  if (!t) return;
  return commit(['quests'], () => { voltaBack(t, due || addDays(today(), 2)); return { msg: `↩ ${t.text}: ${(t.rounds || []).length + 1}ª rodada${t.due ? ` · prazo ${fmtDM(t.due)}` : ''}` }; });
}
function voltaBack(t, due) { t.st = ''; delete t.sentAt; delete t.sentDue; delete t.backAt; t.due = due; t.dueSet = today(); delete t.autoUrg; }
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
  return commit(['quests'], () => {
    if (t.st === 'done' || t.st === 'sent') uncompleteTask(t);
    if (st === 'done') { completeTask(t, today()); addLoot(t, today()); return; }
    t.st = st;
    if (st === 'cancel') { t.cancelAt = today(); if (t.block) checkBlock(t.block, today()); }
    else delete t.cancelAt;
  });
}

/** custo de EMPURRAR o prazo de uma tarefa: 1ª vez RESCHED XP, depois dobra (até RESCHED_CAP vezes). Antecipar ou dar prazo novo não custa. */
export function reschedBase(t, newDue) {
  if (!t || !t.due || (newDue && newDue <= t.due)) return 0; // v9.9: tirar o prazo (newDue vazio) conta como adiar: vira TREM e junta mosca, igual remarcar
  if (t.dueSet === today()) return 0; // v8.8 (pedido do dono): acabou de pôr o prazo hoje e mudou no mesmo dia = não paga
  return Math.min(R.C.RESCHED * 2 ** (t.rs || 0), R.C.RESCHED * R.RESCHED_CAP);
}
/** 1 remarcação grátis por semana (vale a primeira que você fizer) */
export const freeResched = () => !S.core.freeResched?.[weekStart(today())];
export const reschedCost = (t, newDue, mult = 1) => (reschedBase(t, newDue) && freeResched() ? 0 : Math.round(reschedBase(t, newDue) * mult));
/** v10.10: desconto do ADIAR COM PASSO: cada passo novo tira 25% do preço, até pagar 25% */
export const stepMult = (n) => Math.max(R.STEP_MIN, 1 - R.STEP_OFF * (n || 0));
const useFree = () => { (S.core.freeResched ||= {})[weekStart(today())] = true; };
/** mais um adiamento: conta a mosca, a 4ª chama o LAMBEHOMI (v10.2) e, v10.7 (pedido do dono), a partir do 2º a tarefa vira ⭐ CHATA sozinha
 *  (só uma vez: se você tirar a ⭐ na mão, ela não volta) */
function bumpRs(t) {
  t.rs = (t.rs || 0) + 1; if (t.rs >= R.LAMBE_RS) t.lambe = true;
  if (t.rs >= 2 && !t.star && !t.starOff) { t.star = true; t.starAuto = true; S._autoStar = t; }
}
function chargeResched(t, cost) {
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
/** v9.5: contadores das mecânicas novas (pras conquistas): foco, revisao, mudanca, plan, nf */
export const stat = (k, n = 1) => commit(['core'], () => { S.core.stats ||= {}; S.core.stats[k] = (S.core.stats[k] || 0) + n; }, { noUndo: true, quiet: true });
export function addBlock(group, title, extra = {}) {
  title = normalizeMoney(String(title || '').trim());
  if (!title) return null;
  return commit(['quests'], () => {
    const b = { id: uid('k'), group, title, color: extra.color || (group === 'tr' ? 'yellow' : 'green'), st: '', due: extra.due || null, created: today(), ord: maxOrd() + 1 };
    if (extra.win) b.win = extra.win; // bloco criado dentro de uma janela sua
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
export function updateBlock(id, patch) {
  const b = B(id);
  if (!b) return;
  const wasBoss = b.group === 'bs';
  return commit(['quests'], () => {
    Object.assign(b, patch); if (!b.due) b.due = null; // v9.7: o prazo do bloco não mexe no das subtarefas
    if (b.group === 'bs') ensureBosses(); else if (wasBoss) S.quests.bosses = S.quests.bosses.filter((x) => x.block !== b.id || x.st === 'done'); // v9.9
  });
}
export function deleteBlock(id) {
  return commit(['quests'], () => {
    S.quests.blocks = S.quests.blocks.filter((b) => b.id !== id);
    S.quests.tasks = S.quests.tasks.filter((t) => t.block !== id);
  });
}
/** v8.8 (pedido do dono): um bloco vira SUBTAREFA de outro bloco. O título vira uma tarefa lá dentro (mesmo prazo e cor),
 *  e as tarefas dele viram passos ↳ dela (as feitas vão junto, pro histórico). A tarefa-mãe dele nas MISSÕES sai. */
export function mergeBlockInto(srcId, dstId) {
  const src = B(srcId), dst = B(dstId);
  if (!src || !dst || src.id === dst.id || src.group === 'bs' || dst.st === 'done') return { error: 'Não dá pra juntar esses dois blocos.' };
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
    return { msg: `↘ "${src.title}" virou subtarefa de "${dst.title}".` };
  }, { label: 'juntar blocos' });
}
/** v9.0 (pedido do dono): arrastar uma subtarefa pra cima de outra = vira passo ↳ dela (os passos dela vão junto, pro mesmo pai) */
/** v10.2 (pedido do dono: "passo do passo do passo, infinitamente"): todos os descendentes de uma tarefa (passos, passos dos passos…) na ordem */
export function descendants(t) {
  const out = [], walk = (id, n) => { if (n > 12) return; for (const k of S.quests.tasks.filter((x) => x.parent === id).sort((a, b) => a.ord - b.ord)) { out.push(k); walk(k.id, n + 1); } };
  walk(t.id, 0); return out;
}
/** v10.11: tira a ↳ do começo do texto (a tarefa deixou de ser passo) ou põe (virou passo) */
const unArrow = (x) => { x.text = String(x.text || '').replace(/^\s*(↳|>)\s*/, ''); };
const arrow = (x) => { if (!/^\s*(↳|>)/.test(x.text)) x.text = '↳ ' + String(x.text || '').replace(/^\s*⚔\s*/, ''); };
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
export function moveBlock(id, dir) {
  const b = B(id);
  if (!b) return;
  return commit(['quests'], () => {
    const list = S.quests.blocks.filter((x) => x.group === b.group).sort((a, c) => a.ord - c.ord);
    const i = list.indexOf(b), o = list[i + dir];
    if (!o) return;
    [b.ord, o.ord] = [o.ord, b.ord];
  });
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

function pushTask(it) {
  const text = normalizeText(it.text);
  if (!text) return null;
  const t = { id: uid('t'), area: it.block ? 'block' : 'sem', ...(it.block ? { block: it.block } : {}), text, st: '', due: it.due || (it.block ? null : R.dueForList(R.AREA_FROM_OLD[it.area] || it.area || 'hoje', today())), created: today(), ord: maxOrd() + 1 };
  S.quests.tasks.push(t);
  return t;
}
function pushBoss(text, xp) {
  const blk = { id: uid('k'), group: 'bs', title: text.trim().replace(/:\s*[\d.]+\s*XP.*$/i, ''), color: 'red', st: '', due: null, created: today(), ord: maxOrd() + 1 };
  S.quests.blocks.push(blk);
  S.quests.bosses.push({ id: uid('b'), text: text.trim(), xp: +xp || R.C.XP_BOSS, st: '', ord: maxOrd() + 1, block: blk.id });
}
// ───────────────────────── BOSSES ─────────────────────────
export function addBoss(text, xp) {
  if (!text?.trim()) return;
  return commit(['quests'], () => { pushBoss(text, xp); });
}
// ───────────────────────── CLAUDE COMO AUXILIAR ─────────────────────────
/** marca todos os recados do Claude como lidos (sem entrar no desfazer) */
export function claudeReadAll() {
  const c = S.core.claude;
  if (!c?.notes?.some((n) => !n.read)) return;
  commit(['core'], () => { c.notes.forEach((n) => { n.read = true; }); }, { noUndo: true });
}
/** aprova uma sugestão grande do Claude (boss, bloco ou tarefa) */
export function claudeApprove(id) {
  const c = S.core.claude, sg = c?.suggest?.find((x) => x.id === id);
  if (!sg) return { error: 'Essa sugestão não existe mais.' };
  return commit(['core', 'quests'], () => {
    const text = String(sg.text || '').trim().slice(0, 200);
    if (!text) return;
    if (sg.kind === 'boss') pushBoss(text, sg.xp);
    else if (sg.kind === 'block') S.quests.blocks.push({ id: uid('k'), group: R.GROUPS[sg.group] ? sg.group : 'bd', title: text, color: 'blue', st: '', due: sg.due || null, created: today(), ord: maxOrd() + 1 });
    else pushTask({ text, area: sg.area || 'imed', due: sg.due });
    c.suggest = c.suggest.filter((x) => x.id !== id);
    c.log.push({ date: today(), text: '✔ aprovado: ' + text.slice(0, 80) });
    c.log = c.log.slice(-60);
  });
}
/** recusa uma sugestão do Claude */
export function claudeReject(id) {
  const c = S.core.claude;
  if (!c?.suggest?.some((x) => x.id === id)) return;
  commit(['core'], () => { c.suggest = c.suggest.filter((x) => x.id !== id); c.log.push({ date: today(), text: '✖ recusado' }); c.log = c.log.slice(-60); });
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
export function taskToBlock(id, dest = 'bd') {
  const t = T(id);
  if (!t || !R.isOpen(t)) return { error: 'Só dá pra transformar tarefa em aberto.' };
  const win = String(dest).startsWith('w:') ? R.windows(S).find((w) => 'w:' + w.id === dest) : null, group = dest === 'boss' ? 'bs' : win ? win.base : R.GROUPS[dest] ? dest : 'bd';
  return commit(['quests'], () => {
    const title = t.text.replace(/\s*\(\d+\s*XP\)/i, '').replace(/^\s*(↳|>|⚔)\s*/, '').trim();
    const blk = { id: uid('k'), group, ...(win ? { win: win.id } : {}), title, color: 'green', st: t.st === 'wait' ? 'wait' : '', due: t.due || null, created: today(), ord: maxOrd() + 1 };
    for (const k of ['star', 'home', 'money', 'goal']) if (t[k]) blk[k] = true; // v10.7: os marcadores vão junto
    S.quests.blocks.push(blk);
    for (const k of S.quests.tasks.filter((x) => x.parent === t.id)) { k.block = blk.id; delete k.parent; k.text = k.text.replace(/^\s*(↳|>)\s*/, ''); }
    S.quests.tasks = S.quests.tasks.filter((x) => x !== t);
    if (group === 'bs') S.quests.bosses.push({ id: uid('b'), text: title, xp: R.C.XP_BOSS, st: '', ord: maxOrd() + 1, block: blk.id });
    return { block: blk, msg: `Virou ${group === 'bs' ? 'um BOSS' : 'bloco'} em ${win ? win.name : group === 'bs' ? 'BOSSES' : R.GROUPS[group].short}.` };
  });
}
/** v10.1: pedidos do bloco APP já feitos pelo Claude (ids das tarefas; ver o startup). A cada rodada, acrescente os novos aqui. */
const APP_FEITOS = [
  // v10.0
  'tmwzsha395lxc', 'tmwzshqws4wcg', 'tmwzsm1wzzqph', 'tmwzso35eo5h6', 'tmwzstl3svz38', 'tmx0ebyp854uh', 'tmx0ecncgwsjw', 'tmx0eec5wxgro', 'tmx0eg437uo4q',
  'tmx0egz0qchh9', 'tmx0ehwiqitn7', 'tmx0eigsylirq', 'tmx0emhiopwix', 'tmx0en9vc0jvj', 'tmx0fd6pa7v8a', 'tmx0fejp9ghq4', 'tmx0fg3gal2h2',
  // v10.1
  'tmwzsve7zfee7', 'tmx0rnkyomovn', 'tmx0l22gq8647', 'tmx0l57yknpde', 'tmx0ldve0ph7d', 'tmx0len44scuf', 'tmx0lhjq0hib4', 'tmx0ljfxkolpv', 'tmx0lmvftujf1',
  'tmx0loaod6if9', 'tmx0nc055wp48', 'tmx0nqmuqbdkv', 'tmx0nxnaofpg1', 'tmx0nymwunge3', 'tmx0rijhuvi6i',
  // v10.2
  'tmx0satu7u5o3', 'tmx2eda19ru7p', 'tmx3analyso8b', 'tmx3apuq4cspq', 'tmx3b8ie6uz2q', 'tmx3bb5t9m5nu', 'tmx3bbi59dvt6', 'tmx3rdnvcp3wh', 'tmx3u4gz453z1', 'tmx3udl38ivty',
  'tmx50sdpulhvu', 'tmx50ta8pigwn', 'tmx50vdawc3cb', 'tmx510tdq2v5m', 'tmx517jpv6cz9', 'tmx51blohmow6', 'tmx51qcj6lcie', 'tmx62b36ea923', 'tmx62ykhm1nf5', 'tmx63aa4r71f4',
  // v10.3
  'tmx663sz3mp6e', 'tmx50yrd3gdnv', 'tmx50zicmsf1i',
  // v10.4
  'tmx7rn47ftd1l', 'tmx7ru626dvwy', 'tmx7rxfjhizbe', 'tmx7s0dlfh7v6', 'tmx7shjt8p6v3', 'tmx7solc1okhu', 'tmx7uxmqfdkcx',
  // v10.5
  'tmx8b1gdtfffd', 'tmx8b3lwcp9eg', 'tmx8b90ln1g2b', 'tmx8bb2y1ulz4', 'tmx8bgcnuui20', 'tmx8bglp7gvgc', 'tmx8bhyld0sm1', 'tmx8bqcm2g2um', 'tmx8brggmrtxy', 'tmx8btym1m9e4', 'tmx8bvys2g0d1', 'tmx8bw6a09k2e', 'tmx8bz5k8a7p9', 'tmx8c6q5042yu',
  // v10.6
  'tmx8to09a8jgj', 'tmx0liixp29xb', 'tmwzq15pf31zh',
  // v10.7
  'tmx9pk4n9tadu', 'tmx9pqrx6bk2i', 'tmx9pxaqtc0j6', 'tmx9q233ng6e3', 'tmx9q9ul2967x', 'tmx9qcxikwjuu', 'tmx9qh789wh80', 'tmx9qkskgacot', 'tmx9qr4c3kjvc',
  'tmx9qsomy7fal', 'tmx9qw0hc2geb', 'tmx9r0t5x2or4', 'tmx9r2sash069', 'tmx9r4n8bfawc', 'tmx9rbnyte9pd', 'tmx9rfscjbpz5', 'tmx9rg6cy9tfz', 'tmx9rmci7ofj6',
  'tmx9rqz3gj963', 'tmx9sayxc5o8e', 'tmx9sd0r20x27', 'tmx9se391kl3o', 'tmx9sjduapc72', 'tmxadk2psse0e', 'tmxadnc2lno56', 'tmxaptcsrvs7a', 'tmxapucbm2mxn',
  'tmxav8exu82en',
  // v10.8
  'tmxb5l80cg3ey', 'tmxb5r8flnept', 'tmxb5te9kym6s', 'tmxb5x7oucuy7', 'tmxb5xn4eylp5', 'tmxb5zlz9gx5r', 'tmxb60fmd64jr', 'tmxb62cd0bw2w', 'tmxb67ui2bjyi',
  'tmxbxs00uoj7w', 'tmxc38pp15jd9', 'tmxc3d0saujgl', 'tmx9p2ve0rcq0',
  // v10.9 (economia: o dono escolheu manter 15 XP por 15 min)
  'tmx9phcdj0m69', 'tmx9p5p3iwdz4',
  // v10.10
  'tmxcknfaj2cyo', 'tmxckpnb03fhb', 'tmxckshiotyu2', 'tmxckvbvzzxch', 'tmxckwxp2hphc', 'tmxcl21p85m69', 'tmxcl3bu3xtue', 'tmxd690v9xaqh', 'tmxd6bra5fdpl', 'tmxd7yc83a3zf',
  // v10.13
  'tmxdwwu3fa04y', 'tmxdwxjhmau6g', 'tmxdx0svllq1a', 'tmxe05r536br9', 'tmxe07gk5d72l', 'tmxe09611ozsq', 'tmxe09kulbgpa', 'tmxe0b0lgo5tw', 'tmxe0c1q46o23',
  'tmxe0f0t6s3lx', 'tmxe0cdppzh8j', 'tmxe0fz5ear1n', 'tmxe0geyand19', 'tmxe0gxqq1jy2', 'tmxe0h6shdjaw', 'tmxe0pozi8q4w', 'tmxeuuvp4l662',
  // v10.14 (o PADRÃO EM TUDO tmxfcxycasfza fica aberto: nesta rodada foram só os passos)
  'tmxfcitci5kku', 'tmxfcx3wrtcoo', 'tmxfczllexycx', 'tmxfdl5ft51vn', 'tmxfdq03af3lo', 'tmxfdqlc6apq7', 'tmxfe4a9swals', 'tmxfe4sz477t4', 'tmxffvohl3nwd',
  'tmxffws6sicdw', 'tmxfhisq3g7uw',
];
/** v9.9: todo bloco na janela BOSSES tem o boss dele (antes, mandar um bloco pra lá não fazia ele aparecer). Roda dentro de um commit. */
function ensureBosses() {
  let n = 0;
  for (const b of S.quests.blocks) if (b.group === 'bs' && b.st !== 'done' && !S.quests.bosses.some((x) => x.block === b.id)) { S.quests.bosses.push({ id: uid('b'), text: b.title, xp: R.C.XP_BOSS, st: '', ord: b.ord || maxOrd() + 1, block: b.id }); n++; }
  return n;
}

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
    S.core.ritualLog.push({ id: uid('rl'), rid, date: td, xp: R.ritualXp(r), prevLast: r.last || null, ...(r.sd?.length ? { sd: r.sd } : {}), prev: { plan: r.plan, rs: r.rs, lambeBase: r.lambeBase } }); // v10.13: o ↺ devolve o dia marcado e as moscas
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
/** troca o nome de uma lista ou janela (vazio = volta ao padrão) */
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
/** leva um bloco pra uma janela: 'g:<tipo>' (de fábrica) ou 'w:<id>' (sua) */
function blockTo(b, dest) {
  const w = dest?.startsWith('w:') && R.windows(S).find((x) => x.id === dest.slice(2));
  if (w) { b.win = w.id; b.group = w.base; return true; }
  const g = dest?.startsWith('g:') && dest.slice(2);
  if (g && R.WINDOW_BASES.includes(g)) { delete b.win; b.group = g; return true; }
  return false;
}
/** v10.7: pra onde vão os blocos que ficaram sem janela visível (a 1ª janela que sobrou) */
const fallbackDest = (skip) => { const g = R.liveGroups(S).find((x) => x !== skip); if (g) return 'g:' + g; const w = R.windows(S).find((x) => 'w:' + x.id !== skip); return w ? 'w:' + w.id : null; };
/** v10.7: bloco de uma janela de fábrica apagada (criado por um caminho antigo) muda pra uma janela visível */
function rehomeBlocks() {
  const hid = S.core.hiddenGroups || [];
  if (!hid.length) return false;
  let ch = false;
  for (const b of S.quests.blocks) if (!b.win && hid.includes(b.group)) { const d = fallbackDest(); if (d && blockTo(b, d)) ch = true; }
  return ch;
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
/** v9.5: refaz as cores pelo prazo (virada do dia) sem entrar no desfazer */
export const resync = () => commit(['quests'], () => {}, { noUndo: true, quiet: true });
export function planRitual(id, date) {
  const r = S.core.rituals.find((x) => x.id === id);
  if (!r) return;
  const before = R.ritualStatus(r).next; // v9.5: empurrar o ritual pra depois junta uma mosca (zera quando faz)
  return commit(['core'], () => { if (date && before && date > before) r.rs = (r.rs || 0) + 1; if (date) r.plan = date; else delete r.plan; return { msg: !date ? `${r.name}: dia desmarcado.` : R.ritPush(r) >= R.LAMBE_RS ? `🐺 ${r.name}: ${r.rs}º adiamento. O LAMBEHOMI marcou esse ritual: se atrasar, vem a PRAGA.` : `📅 ${r.name}: marcado.` }; });
}
/** REVISADO de uma lista do QUESTS (selo de 2 dias) */
export function reviewList(k) {
  return commit(['core'], () => { S.core.rev ||= {}; if (R.listReviewed(S, k)) delete S.core.rev[k]; else S.core.rev[k] = Date.now(); });
}
/** REVISADO: você olhou o bloco e está tudo em ordem. Vale 2 dias (é só um selo: não dá XP). */
export function reviewBlock(id) {
  const b = B(id);
  if (!b) return;
  return commit(['quests'], () => { if (R.reviewed(b)) delete b.rev; else b.rev = Date.now(); });
}
export function deleteRitual(id) {
  commit(['core'], () => { S.core.rituals = S.core.rituals.filter((r) => r.id !== id); });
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

// ───────────────────────── DOMINGO ─────────────────────────
export function sundayTarget(td = today()) {
  const w = weekday(td);
  if (w === 0) return td;
  if (w === 1) return addDays(td, -1); // segunda: ainda dá pra abrir o baú de ontem
  return null;
}
export function openSunday({ notes, rit, text }) {
  const date = sundayTarget();
  if (!date) return { error: 'O baú só abre no domingo (ou na segunda, atrasado).' };
  if ((S.core.sundays || []).some((x) => x.date === date)) return { error: 'O baú desta semana já foi aberto.' };
  return commit(['core'], () => {
    const xp = R.sundayXp(notes, rit);
    S.core.sundays.push({ date, notes, rit, text: text || '', xp });
    return { feedback: { sunday: xp } };
  });
}

// ───────────────────────── AGENDA / CAPÍTULO / AJUSTES ─────────────────────────
export function planCost(plan) {
  let free = freeResched();
  return plan.reduce((a, p) => { const t = T(p.id); const b = t ? reschedBase({ ...t, due: p.from ?? t.due }, p.to) : 0; if (b && free) { free = false; return a; } return a + b; }, 0);
}
export function applyPlan(plan) {
  const total = planCost(plan);
  if (total > R.totals(S).balance) return { error: `As remarcações custam ${total} XP e o saldo não cobre.` };
  return commit(['quests', 'core', ...(total ? ['loja'] : [])], () => {
    const pids = []; let free = freeResched();
    for (const p of plan) {
      const t = T(p.id); if (!t) continue;
      const b = reschedBase({ ...t, due: p.from ?? t.due }, p.to);
      if (!p.from) t.dueSet = today(); // v8.8: ganhou prazo hoje: mudar hoje é de graça
      t.due = p.to;
      if (b && free) { free = false; useFree(); bumpRs(t); } else if (b) pids.push(chargeResched(t, b));
    }
    S.core.lastPlan = plan.map((p) => ({ id: p.id, from: p.from, to: p.to }));
    S.core.lastPlanPids = pids;
    return { msg: `📅 ${plan.length} prazo(s) distribuído(s)${total ? ` · −${total} XP em remarcações` : ''}.` };
  });
}
export function undoPlan() {
  const plan = S.core.lastPlan || [], pids = new Set(S.core.lastPlanPids || []);
  return commit(['quests', 'core', 'loja'], () => {
    for (const p of plan) { const t = T(p.id); if (t && t.due === p.to) { t.due = p.from || null; if (pids.size && t.rs) t.rs -= 1; } }
    S.loja.purchases = S.loja.purchases.filter((x) => !pids.has(x.id));
    delete S.core.lastPlan; delete S.core.lastPlanPids;
    return { msg: `↺ ${plan.length} prazo(s) voltaram como estavam${pids.size ? ' e o XP foi devolvido' : ''}.` };
  });
}
export function updateChapter(ch) {
  return commit(['core'], () => {
    const old = S.core.chapter || {}, n = +ch.n || old.n || 1;
    let closed = null;
    if (n > (old.n || 1)) { // fim de capítulo: guarda a carta e começa o próximo
      const start = old.start || S.core.startDate;
      closed = { n: old.n, title: old.title, mission: old.mission, why: old.why, start, end: today(), stats: R.chapterStats(S, start, today()) };
      S.core.chapters = [...(S.core.chapters || []), closed];
      ch.start = today();
      // v5.16 (1A): recomeçar XP, nível e tickets a partir de hoje (gold, compras, conquistas e histórico ficam)
      if (ch.reset) {
        S.core.season = { from: today(), n, tickets: 0, minus: R.idx(S).xpByDay[today()] || 0, spentMinus: S.loja.purchases.filter((p) => p.date === today()).reduce((a, p) => a + (p.xp || 0), 0), ladder: S.core.ladder || [] };
        S.core.ladder = []; S.core.seasonAch = {}; delete S.core.ladderDown;
        // v9.6 (bug: o capítulo novo dava ~870 XP de cara): as conquistas que JÁ estão batidas entram no capítulo novo como "trazidas", sem XP; só as novas pagam
        for (const a of R.newAchievements(S)) S.core.seasonAch[a.key] = { date: today(), xp: 0, carried: true }; // v6 (1B): escada, chama e conquistas recomeçam; o histórico fica
      }
    }
    delete ch.reset;
    S.core.chapter = { ...old, ...ch, n };
    return { feedback: { chapterClosed: closed } };
  });
}
/** 💰 guardei: a parte poupada (a outra metade do projeto) dá dano no boss do capítulo */
export function addSaving(amount, note) {
  if (!(+amount > 0)) return;
  return commit(['core'], () => { S.core.savings ||= []; S.core.savings.push({ id: uid('sv'), date: today(), amount: +amount, note: String(note || '').trim() }); return { msg: `💰 R$ ${(+amount).toLocaleString('pt-BR')} guardados: dano no boss!` }; });
}
/** retirada: você tirou dinheiro do que estava guardado. Fica no histórico com valor negativo e o boss do capítulo recupera essa vida. */
export function withdrawSaving(amount, note) {
  amount = +amount;
  if (!(amount > 0)) return;
  const got = R.chapterBoss(S)?.got ?? 0;
  if (amount > got) return { error: `Só dá pra retirar até R$ ${got.toLocaleString('pt-BR')}: é o que está guardado neste capítulo.` };
  return commit(['core'], () => { S.core.savings ||= []; S.core.savings.push({ id: uid('sv'), date: today(), amount: -amount, note: String(note || '').trim() }); return { msg: `💸 R$ ${amount.toLocaleString('pt-BR')} retirados: o boss recuperou vida.` }; });
}
/** apaga um lançamento do histórico (pra corrigir erro de digitação) */
export function deleteSaving(id) {
  return commit(['core'], () => { S.core.savings = (S.core.savings || []).filter((x) => x.id !== id); });
}
/** v10.14 BOSS DA SEMANA: escolhe (ou tira, com id vazio) o bloco da semana */
export function setWeekBoss(id, ws = weekStart(today())) {
  return commit(['core'], () => { S.core.wboss ||= {}; if (id) S.core.wboss[ws] = id; else delete S.core.wboss[ws]; for (const k of Object.keys(S.core.wboss)) if (k < addDays(today(), -60)) delete S.core.wboss[k];
    const b = id && S.quests.blocks.find((x) => x.id === id); return { msg: b ? `👹 Boss da semana: <b>${esc(R.blockName(b))}</b>. As tarefas dele valem x1,5 até domingo.` : 'Boss da semana tirado.' }; });
}
export function setWeekly(ids, ws = weekStart(today())) {
  return commit(['core'], () => { S.core.weekly ||= {}; S.core.weekly[ws] = ids.slice(0, 3); for (const k of Object.keys(S.core.weekly)) if (k < addDays(today(), -60)) delete S.core.weekly[k]; });
}
export function updateMilestones(list) {
  commit(['core'], () => { S.core.milestones = list.filter(Boolean); });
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
export function setNeuro(k, v) {
  commit(['core'], () => { S.core.settings ||= {}; S.core.settings.neuro = { ...(S.core.settings.neuro || {}), [k]: v }; }, { noUndo: true });
}
// ───── v7.5: PRESETS de ajustes (salvar o jeito atual com um nome) e VOLTAR AO PADRÃO ─────
// Os horários do corpo (acordar, dormir, refeições) são seus: nunca mudam com preset nem com o padrão.
const PERSONAL = ['wake', 'bed', 'meals'];
const personal = () => Object.fromEntries(PERSONAL.filter((k) => S.core.settings?.neuro?.[k] != null).map((k) => [k, S.core.settings.neuro[k]]));
export function savePreset(name) {
  const n = String(name || '').trim().toUpperCase().slice(0, 24);
  if (!n) return { error: 'Dê um nome ao preset (ex.: SEMANA PESADA).' };
  return commit(['core'], () => {
    const set = JSON.parse(JSON.stringify(S.core.settings || {}));
    if (set.neuro) for (const k of PERSONAL) delete set.neuro[k];
    S.core.presets = [...(S.core.presets || []).filter((p) => p.name !== n), { name: n, at: today(), settings: set }].slice(-8);
    return { msg: `💾 Preset ${n} guardado.` };
  });
}
export function applyPreset(name) {
  const p = (S.core.presets || []).find((x) => x.name === name);
  if (!p) return { error: 'Preset não encontrado.' };
  return commit(['core'], () => { const mine = personal(), set = JSON.parse(JSON.stringify(p.settings || {})); set.neuro = { ...(set.neuro || {}), ...mine }; S.core.settings = set; return { msg: `🎛 Agora vale o preset ${name}. O ↩ desfaz.` }; });
}
export function deletePreset(name) { return commit(['core'], () => { S.core.presets = (S.core.presets || []).filter((x) => x.name !== name); }); }
export function resetSettings() {
  return commit(['core'], () => { const mine = personal(); S.core.settings = Object.keys(mine).length ? { neuro: mine } : {}; return { msg: '↺ Ajustes de volta ao padrão (seus horários ficaram). O ↩ desfaz.' }; });
}
export function setSetting(k, v) {
  commit(['core'], () => { S.core.settings ||= {}; S.core.settings[k] = v; });
}

// ───────────────────────── NOVO JOGO ─────────────────────────
export function newGameDocs() {
  const td = today();
  const v = (name, xp) => ({ id: uid('v'), name, xp });
  return {
    core: {
      v: 1, startDate: td,
      chapter: { n: 1, title: 'O COMEÇO', mission: 'DEFINA A SUA MISSÃO PRINCIPAL', why: 'POR QUE ISSO IMPORTA', until: addDays(td, 90) },
      habits: [
        { id: 'bullet', icon: '📓', name: 'BULLET' }, { id: 'selfcare', icon: '🧴', name: 'AUTOCUIDADO' },
        { id: 'treino', icon: '💪', name: 'TREINO' }, { id: 'dieta', icon: '🍚', name: 'DIETA' },
        { id: 'leitura', icon: '📖', name: 'LEITURA' }, { id: 'sono', icon: '😴', name: 'SONO' },
        { id: 'casa', icon: '🧹', name: 'CASA' },
      ],
      milestones: ['RELACIONAMENTO', 'FAMÍLIA', 'AMIGOS', 'NETWORK', 'CONHECIMENTO', 'PRÁTICA', 'VÍCIOS', 'DINHEIRO', 'REDES SOCIAIS'],
      rituals: [], ritualLog: [], achievements: {}, weeks: {}, sundays: [], missions: {}, adjust: [], archiveMonths: [], settings: {},
    },
    quests: { v: 1, tasks: [], blocks: [], bosses: [] },
    marks: { v: 1, days: {} },
    loja: {
      v: 1,
      taverna: [v('1 HORA DE JOGO', 80), v('1 EPISÓDIO DE SÉRIE', 40), v('FILME', 120), v('DELIVERY', 180), v('SOBREMESA CAPRICHADA', 60), v('TARDE LIVRE SEM CULPA', 350), v('1 DIA DE FOLGA', 700), v('ANTIDOTO', 250)],
      ferreiro: [], cats: ['EU', 'CASA', 'TRABALHO'], purchases: [], goldIn: [],
    },
  };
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

// ───────────────────────── v2: SURVIVAL / ROTINA ─────────────────────────
/** 🏕 dia de descanso (viagem, doença): todos os hábitos viram folga, sem punição */
// ───────────────────────── VIAGEM / VISITAS ─────────────────────────
// core.trip = { from, until } enquanto você está fora; na volta vira um registro em core.trips = [{ from, to }].
// Nos dias fora: hábitos sem marca viram folga (–), a sequência da meta do dia não quebra e não há multa de atraso.
// Na volta: prazos que venceram durante a viagem andam o mesmo número de dias pra frente, sem custo.
/** marca como folga os hábitos sem marca, do início da viagem até `upTo`; devolve true se mudou algo */
function fillTrip(upTo) {
  const tr = R.tripNow(S);
  if (!tr) return false;
  let changed = false;
  for (let d = tr.from, guard = 0; d <= upTo && guard < 400; guard++, d = addDays(d, 1)) {
    const day = (S.marks.days[d] ||= { h: {}, xp: 0 });
    // só preenche o que estava em branco e NÃO recalcula o XP do dia: viajar não pode dar nem tirar XP
    for (const h of S.core.habits) if (!day.h[h.id]) { day.h[h.id] = '-'; changed = true; }
  }
  if (changed) S._epoch++;
  return changed;
}
export function startTrip(from, until) {
  const td = today();
  from = from && from <= td && from >= addDays(td, -30) ? from : td;
  until = until && until >= from ? until : null;
  return commit(['core', 'marks'], () => {
    S.core.trip = { from, until };
    fillTrip(td);
    return { msg: '✈ Modo viagem ligado: o jogo fica congelado até você voltar.' };
  }, { label: 'viagem' });
}
/** o que a volta vai fazer (pra mostrar antes de confirmar) */
export function tripPreview() {
  const tr = R.tripNow(S), td = today();
  if (!tr) return null;
  const days = Math.max(0, diffDays(tr.from, td));
  const late = days ? S.quests.tasks.filter((t) => R.isOpen(t) && t.due && t.due >= tr.from && t.due < td) : [];
  return { from: tr.from, until: tr.until, days, late: late.length };
}
/** voltei: fecha a viagem, empurra os prazos vencidos nela e cria as tarefas de volta escolhidas */
export function endTrip(texts = []) {
  const tr = R.tripNow(S), td = today();
  if (!tr) return null;
  const days = Math.max(0, diffDays(tr.from, td));
  return commit(['core', 'marks', 'quests'], () => {
    fillTrip(addDays(td, -1));
    let moved = 0;
    if (days) {
      for (const t of S.quests.tasks) if (R.isOpen(t) && t.due && t.due >= tr.from && t.due < td) { t.due = addDays(t.due, days); moved++; }
      for (const b of S.quests.blocks) if (b.st !== 'done' && b.due && b.due >= tr.from && b.due < td) b.due = addDays(b.due, days);
      S.core.trips = [...(S.core.trips || []), { from: tr.from, to: addDays(td, -1) }].slice(-20);
    }
    delete S.core.trip;
    let ord = maxOrd() + 1, made = 0;
    for (const raw of texts) { const text = normalizeText(raw); if (text) { S.quests.tasks.push({ id: uid('t'), area: 'imed', text, st: '', due: td, created: td, ord: ord++ }); made++; } }
    return { trip: { days, moved, made }, msg: `🏠 De volta! ${days} dia(s) fora${moved ? ` · ${moved} prazo(s) empurrado(s) ${days} dia(s), sem custo` : ''}${made ? ` · ${made} tarefa(s) de volta criada(s)` : ''}.` };
  }, { label: 'volta da viagem' });
}

export function restDay(d) {
  return commit(['marks'], () => {
    S.marks.days[d] ||= { h: {}, xp: 0 };
    for (const h of S.core.habits) if (!S.marks.days[d].h[h.id]) S.marks.days[d].h[h.id] = '-';
    S._epoch++;
    S.marks.days[d].xp = R.habitXpForDay(S, d);
    S.core.rests = [...new Set([...(S.core.rests || []), d])].slice(-60);
    touch('core');
    return { msg: '🏕 Dia de descanso na fogueira: nada quebra hoje. Amanhã: +20% nos hábitos.' };
  });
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
/** v10.2 LISTA RÁPIDA (pedido do dono): listas soltas (mercado, malas, o que levar…) que dá pra marcar e mandar no WhatsApp. core.listas = [{ id, t, itens: [{ x, ok }], at }] */
export function saveLista(l) {
  return commit(['core'], () => {
    S.core.listas ||= [];
    const itens = (l.itens || []).map((i) => ({ x: String(i.x || '').trim().slice(0, 120), ok: !!i.ok })).filter((i) => i.x).slice(0, 80);
    const old = l.id && S.core.listas.find((x) => x.id === l.id);
    if (old) Object.assign(old, { t: String(l.t || 'LISTA').trim().slice(0, 40), itens, at: today() });
    else S.core.listas.unshift({ id: uid('ls'), t: String(l.t || 'LISTA').trim().slice(0, 40) || 'LISTA', itens, at: today() });
    S.core.listas = S.core.listas.slice(0, 20);
    return { lista: old || S.core.listas[0] };
  }, { quiet: true });
}
export function delLista(id) { return commit(['core'], () => { S.core.listas = (S.core.listas || []).filter((x) => x.id !== id); return { msg: '🗑 Lista apagada. ↩ desfaz.' }; }); }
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

/** arrastar bloco: reordena na coluna ou muda de coluna (BREAKDOWN / TRABALHO / CAPTAÇÕES) */
export function dropBlock(id, { group, before, col, peers }) {
  const b = B(id);
  if (!b || !group) return;
  return commit(['quests'], () => {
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
// ───────────────────────── v3: COMPANHEIRO ─────────────────────────
export function renameCompanion(name) {
  return commit(['core'], () => { S.core.companion = { ...(S.core.companion || {}), name: String(name || '').trim().toUpperCase().slice(0, 12) || 'PRIMO' }; });
}
// ───────────────────────── v3: FOGUEIRA DE FOCO (estilo Forest) ─────────────────────────
export function focusDone(min, ok, taskId) {
  const td = today();
  return commit(['core'], () => {
    S.core.focus ||= [];
    S.core.focus.push({ date: td, min, ok, taskId: taskId || null });
    if (S.core.focus.length > 400) S.core.focus = S.core.focus.slice(-400);
    if (!ok) return { msg: '🪵 A fogueira apagou: você saiu do app. Sem XP desta vez.' };
    const today = (S.core.bonus || []).filter((b) => b.kind === 'foco' && b.date === td).reduce((a, b) => a + b.xp, 0);
    const xp = Math.min(Math.round((min / 25) * R.C.FOCUS_XP), Math.max(0, 60 - today));
    S.core.bonus ||= [];
    if (xp > 0) S.core.bonus.push({ id: uid('fc'), date: td, kind: 'foco', xp, label: `🔥 foco ${min} min` });
    return { msg: `🔥 ${min} min de foco com a fogueira acesa${xp ? ` · +${xp} XP` : ''}` };
  });
}

// ───────────────────────── v3: ARQUIVO ─────────────────────────
/** esvazia meses antigos do arquivo guardando XP e contagens num saldo histórico (nível e medalhas não caem) */
/** esvazia os meses escolhidos do arquivo (lista 'AAAA-MM') */
export function emptyArchive(list) {
  const months = list.filter((m) => S.arq[m]);
  if (!months.length) return { error: 'Nada pra esvaziar.' };
  return commit(['core'], () => {
    const L = (S.core.legacy ||= {});
    L.days ||= {}; // o XP de cada dia fica guardado (meta do dia, sequência, preços e gráficos continuam iguais)
    for (const m of months) {
      const d = S.arq[m];
      for (const t of d.tasks || []) {
        const cs = R.completions(t);
        for (const c of cs) { const k = c.doneAt; if (!k) continue; const x = (L.days[k] ||= [0, 0]); x[0] += c.xp || 0; x[1] += 1; }
        if (t.approved && t.bonusXp && t.doneAt) { const x = (L.days[t.doneAt] ||= [0, 0]); x[0] += t.bonusXp; }
        const p = R.parse(t);
        L.done = (L.done || 0) + cs.length; L.onTime = (L.onTime || 0) + cs.filter((c) => c.onTime).length; L.early = (L.early || 0) + cs.filter((c) => c.early).length;
        L.star = (L.star || 0) + (p.star ? cs.length : 0); L.home = (L.home || 0) + (p.home ? cs.length : 0); L.archived = (L.archived || 0) + 1;
      }
      for (const b of d.blocks || []) { if (b.st === 'done' && b.doneAt) { const x = (L.days[b.doneAt] ||= [0, 0]); x[0] += b.xp || 0; } if (b.group === 'bd') L.bdClosed = (L.bdClosed || 0) + 1; if (b.group === 'tr') L.trClosed = (L.trClosed || 0) + 1; }
    }
    for (const m of months) { delete S.arq[m]; deleteDocs('arq-' + m); }
    S.core.archiveMonths = (S.core.archiveMonths || []).filter((m) => !months.includes(m));
    return { msg: `🗑 ${months.length} mês(es) esvaziado(s). XP e medalhas mantidos.` };
  });
}

// ───────────────────────── v3.5: O PRIMO VIVO ─────────────────────────
/** amizade com o PRIMO: +1 por tipo de carinho por dia (afagar, conversar, responder a pergunta do dia) */
export function bondTouch(kind) {
  const td = today(), b = S.core.bond || { pts: 0, last: {} };
  if (b.last?.[kind] === td) return null;
  return commit(['core'], () => {
    S.core.bond = { pts: (b.pts || 0) + 1, last: { ...(b.last || {}), [kind]: td } };
    return { feedback: { bond: kind } };
  });
}
/** pergunta do dia: guarda a resposta (até 240 letras, últimas 200 respostas) e dá +5 XP uma vez por dia */
export function answerQuestion(q, a) {
  const td = today(), text = String(a || '').trim().slice(0, 240);
  if (!text) return null;
  return commit(['core'], () => {
    S.core.journal ||= {};
    S.core.journal[td] = { q, a: text };
    const keys = Object.keys(S.core.journal).sort();
    for (const k of keys.slice(0, Math.max(0, keys.length - 200))) delete S.core.journal[k];
    S.core.bonus ||= [];
    const b = S.core.bond || { pts: 0, last: {} };
    if (b.last?.journal !== td) S.core.bond = { pts: (b.pts || 0) + 1, last: { ...(b.last || {}), journal: td } };
    if (!S.core.bonus.some((x) => x.kind === 'journal' && x.date === td)) { S.core.bonus.push({ id: uid('j'), date: td, kind: 'journal', xp: 5, label: '📔 pergunta do dia' }); return { msg: '📔 Guardado no diário · +5 XP' }; }
    return { msg: '📔 Resposta atualizada' };
  });
}


// ───────────────────────── v4: REGRAS EDITÁVEIS, DIÁRIO E HISTÓRICOS ─────────────────────────
export function setRule(key, value) {
  const v = +value;
  if (!isFinite(v) || R.ruleDefault(key) === undefined || v < 0) return { error: 'Valor inválido.' };
  return commit(['core'], () => {
    S.core.settings ||= {};
    S.core.settings.rules ||= {};
    if (v === R.ruleDefault(key)) delete S.core.settings.rules[key]; else S.core.settings.rules[key] = v;
    R.applyRules(S);
  });
}
export function resetRules() {
  return commit(['core'], () => { if (S.core.settings) delete S.core.settings.rules; R.applyRules(S); });
}
export function editJournal(date, a) {
  const text = String(a || '').trim().slice(0, 240);
  if (!text || !S.core.journal?.[date]) return null;
  return commit(['core'], () => { S.core.journal[date].a = text; return { msg: '📔 Página corrigida' }; });
}
/** apagar a página tira também os +5 XP daquele dia (dá pra responder de novo) */
export function deleteJournal(date) {
  return commit(['core'], () => {
    delete S.core.journal?.[date];
    S.core.bonus = (S.core.bonus || []).filter((b) => !(b.kind === 'journal' && b.date === date));
    return { msg: '🗑 Página apagada (Ctrl+Z desfaz)' };
  });
}
export function deleteBonus(id) {
  return commit(['core'], () => { S.core.bonus = (S.core.bonus || []).filter((b) => b.id !== id); return { msg: '🗑 Bônus apagado' }; });
}
export function deleteSunday(date) {
  return commit(['core'], () => { S.core.sundays = (S.core.sundays || []).filter((x) => x.date !== date); return { msg: '🗑 Baú apagado' }; });
}

// ───────────────────────── v4.3: a VILA saiu (o XP e o gold das obras voltam pro saldo) ─────────────────────────
function dropVillage() {
  const had = !!S.core.village || (S.loja?.purchases || []).some((p) => p.kind === 'vila');
  if (!had) return false;
  const back = (S.loja.purchases || []).filter((p) => p.kind === 'vila');
  S.loja.purchases = S.loja.purchases.filter((p) => p.kind !== 'vila');
  const xp = back.reduce((a, p) => a + (p.xp || 0), 0), gold = back.reduce((a, p) => a + (p.gold || 0), 0), tk = back.reduce((a, p) => a + (p.tickets || 0), 0);
  delete S.core.village;
  if (S.core.settings) delete S.core.settings.vcat;
  (S.core.migrations ||= []).push('vila-off');
  if (xp || gold || tk) S.core.vilaRefund = { xp, gold, tickets: tk };
  S._lojaChanged = true;
  return true;
}
// ───────────────────────── PESO (REFLEXÃO) ─────────────────────────
export function saveWeight(date, kg) {
  const v = Math.round(+String(kg).replace(',', '.') * 10) / 10;
  if (!(v > 20 && v < 400)) return { error: 'Digite um peso válido (ex.: 78,4).' };
  return commit(['core'], () => { (S.core.weights ||= {})[date] = v; return { msg: `⚖ Peso de ${date.slice(8)}/${date.slice(5, 7)} anotado: ${String(v).replace('.', ',')} kg` }; });
}
export function deleteWeight(date) { return commit(['core'], () => { delete S.core.weights?.[date]; }); }

/** v5: o dono pediu pra apagar os dados antigos de PERGUNTA DO DIA e 3 MICRO-VITÓRIAS (os bônus de XP deles saem junto) */
function cleanOld() {
  S.core.migrations ||= [];
  if (S.core.migrations.includes('v5-clean')) return false;
  delete S.core.journal; delete S.core.wins;
  S.core.bonus = (S.core.bonus || []).filter((b) => b.kind !== 'journal' && b.kind !== 'wins');
  if (S.core.bond?.last) { delete S.core.bond.last.journal; delete S.core.bond.last.wins; }
  S.core.migrations.push('v5-clean');
  return true;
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
/** G) pato de borracha: o que eu tentei, o que funcionou, o que não funcionou (fica na tarefa) */
export function saveDuck(taskId, note) {
  const t = taskId && T(taskId), n = { date: today(), tried: String(note.tried || '').slice(0, 400), ok: String(note.ok || '').slice(0, 400), nok: String(note.nok || '').slice(0, 400) };
  if (!n.tried && !n.ok && !n.nok) return;
  return commit(t ? ['quests'] : ['core'], () => {
    if (t) { t.duck = [...(t.duck || []), n].slice(-5); return; }
    S.core.duck = [...(S.core.duck || []), n].slice(-20);
  });
}

// ───────────────────────── v5.16 (3A): REFLEXÃO — rascunho que some e mapa mental ─────────────────────────
export const SCRATCH_TTL = 48 * 3600e3; // o rascunho some sozinho em 2 dias: é só pra desatolar a cabeça
export function addScratch(text) {
  text = String(text || '').trim();
  if (!text) return;
  const now = Date.now();
  commit(['core'], () => { S.core.scratch = [...(S.core.scratch || []).filter((x) => now - x.at < SCRATCH_TTL), { id: uid('n'), at: now, text: text.slice(0, 2000) }]; }, { noUndo: true });
}
export function delScratch(id) {
  commit(['core'], () => { S.core.scratch = (S.core.scratch || []).filter((x) => x.id !== id); });
}
/** v6: o mapa é de balões e setas ({ nodes, links }); o formato antigo (texto) ainda é aceito e vira balões ao abrir */
/** v9.9 (pedido do dono: usar os MARCADORES que já existem): liga/desliga um marcador da tarefa.
 *  k = 'prio' (🐸 SAPO, fica em t.prio) · 'star' (⭐ chata x2) · 'home' (🛡 casa) · 'money' (💰 dinheiro); os 3 últimos moram no texto */
/** v10.8 (pedido do dono): os rituais também têm marcadores (campos no próprio ritual) */
export const RIT_MARKS = ['prio', 'star', 'quick', 'home', 'money', 'goal'];
export function toggleRitMark(id, k) { const r = S.core.rituals.find((x) => x.id === id); if (!r || !RIT_MARKS.includes(k)) return; return commit(['core'], () => { if (r[k]) delete r[k]; else r[k] = true; }); }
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
// v9.9 PAGAMENTOS NO BLOCO (pagamentos.js): b.pay = { total?, got: [{ id, d, v }] }
export function payAdd(bid, v, d = today()) { const b = B(bid); if (!b || !(+v > 0)) return; return commit(['quests'], () => { (b.pay ||= { got: [] }).got ||= []; b.pay.got.push({ id: uid('pg'), d, v: +v }); }); }
export function payDel(bid, id) { const b = B(bid); if (!b?.pay?.got) return; return commit(['quests'], () => { b.pay.got = b.pay.got.filter((x) => x.id !== id); }); }
export function payTotal(bid, v) { const b = B(bid); if (!b) return; return commit(['quests'], () => { (b.pay ||= { got: [] }); if (+v > 0) b.pay.total = +v; else delete b.pay.total; }); }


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
export function setPlanoMes(kind, id, mes) { const x = kind === 'b' ? B(id) : T(id); if (!x) return; return commit(['quests'], () => { x.plano = true; if (mes) x.mes = mes; else delete x.mes; }); }
/** plano ganhou um DIA = vira compromisso (de graça: ainda não tinha prazo pra adiar) */
export function planoToDia(kind, id, due) {
  const x = kind === 'b' ? B(id) : T(id); if (!x) return;
  return commit(['quests'], () => { delete x.plano; delete x.mes; x.due = due; if (kind === 't') x.dueSet = today(); return { msg: `📌 Virou COMPROMISSO pro dia ${fmtDM(due)}.` }; });
}
/** MIGRAÇÃO DO MÊS: marca o item como já visto neste mês (k = id da tarefa ou 'b:<id>') */
export function migraVisto(k, m = R.ym()) { return commit(['core'], () => { S.core.migra ||= {}; for (const key of Object.keys(S.core.migra)) if (key !== '_last' && key < R.addMes(m, -2)) delete S.core.migra[key]; (S.core.migra[m] ||= {})[k] = 1; }); }
export function migraFim(m = R.ym()) { return commit(['core'], () => { S.core.migra ||= {}; S.core.migra._last = m; }); }
