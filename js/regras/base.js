// REGRAS — BASE: constantes, nomes e janelas, cores, leitura do texto, cache, nível, relógio do corpo, plano × compromisso.
import { addDays, diffDays, weekday, today, isWorkday, holidayName } from '../util.js';

// ───────────────────────── CONSTANTES (as mesmas da planilha) ─────────────────────────
export const C = {
  XP_LIST: 15, XP_SUB: 8, XP_STEP: 4, XP_HOME: 50, XP_MINI: 40, // v5.8: tarefas valem mais (o trabalho de verdade pagava pouco perto dos preços)
  XP_BLOCK: { bd: 100, tr: 300, cap: 150, gs: 100, bs: 0 }, XP_GOAL: 200, XP_BOSS: 200,
  M_STAR: 2, M_ONTIME: 1.5, M_EARLY: 2, M_MONEY: 1.5,
  HABIT_XP: 5, RD_XP: 40, FORGE: 66,
  LVL_BASE: 500, LVL_CURVE: 150,
  RIT_PESSOA: 15, RIT_OUTRO: 20,
  BAU_BASE: 50, BAU_NOTE: 10,
  FERREIRO_XP: 150, /* v9.5: forjar pede mais suor (era 100 por nível) */ MYSTERY: 150, OFFER: 0.3, MAX_PER_DAY: 6, DAILY_GOAL: 80, LOOT_PER_DAY: 2, FOCUS_XP: 10,
  X_TASK: 3, X_FOCUS: 60, LATE_DAY: 0.2, LATE_MIN: 0.4, RESCHED: 5,
  // v9.5 (economia rebalanceada: o dono ganhava ~240 XP/dia e gastava quase tudo; as conquistas davam 37% do XP):
  PRICE_MULT: 1.3, // a vida no BARRANCO BAIXO encareceu: preços da feira x1,3
  REPEAT_MULT: 0.3, // levar o MESMO prêmio de novo no mesmo dia: +30% a cada vez (o prazer repetido vale menos)
  ACH_MULT: 0.5, // conquista nova paga a metade do valor escrito (é espelho do progresso, não salário)
};
// v4: valores editáveis em LIVRO (guardados em core.settings.rules). Padrões ficam em DEFAULT_C.
export const DEFAULT_C = JSON.parse(JSON.stringify(C));
export const RULE_FIELDS = [
  ['XP das tarefas', [['XP_STEP', '↳ passo'], ['XP_SUB', 'subtarefa'], ['XP_LIST', 'tarefa de lista'], ['XP_MINI', '⚔ mini-boss'], ['XP_HOME', '🛡 casa/família']]],
  ['XP ao fechar', [['XP_BLOCK.bd', 'bloco BREAKDOWN'], ['XP_BLOCK.tr', 'bloco TRABALHO'], ['XP_BLOCK.cap', 'bloco CAPTAÇÃO'], ['XP_BLOCK.gs', 'bloco GESTÃO'], ['XP_GOAL', '🎯 meta'], ['XP_BOSS', 'boss (padrão)']]],
  ['Multiplicadores', [['M_STAR', '⭐ chata'], ['M_ONTIME', '📅 no prazo'], ['M_EARLY', '🐦 2+ dias antes'], ['M_MONEY', '💰 dinheiro']]],
  ['Rotina e foco', [['HABIT_XP', 'hábito'], ['RD_XP', '⚔ redenção'], ['FOCUS_XP', 'foco 25 min'], ['DAILY_GOAL', 'meta do dia (XP)'], ['RIT_PESSOA', 'ritual 👥'], ['RIT_OUTRO', 'ritual 🔁']]],
  ['Expedições · aceleração', [['X_TASK', 'minutos por tarefa concluída'], ['X_FOCUS', 'minutos por 25 min de foco']]],
  ['Prazos · consequências', [['LATE_DAY', 'XP perdido por dia de atraso (0–1)'], ['LATE_MIN', 'mínimo de XP ao concluir atrasada (0–1)'], ['RESCHED', 'XP da 1ª remarcação (dobra a cada nova)']]],
  ['Economia', [['PRICE_MULT', 'preços da feira (x)'], ['REPEAT_MULT', 'repetir o prêmio no dia (+ por vez)'], ['ACH_MULT', 'conquistas pagam (x)']]],
  ['Loja', [['MYSTERY', 'baú misterioso'], ['FERREIRO_XP', 'ferreiro (XP por nível)'], ['OFFER', 'oferta do dia (desconto 0–1)'], ['MAX_PER_DAY', 'teto do dia (coisas por dia)']]],
];
const getPath = (o, k) => k.split('.').reduce((a, x) => a?.[x], o);
function setPath(o, k, v) { const ks = k.split('.'), last = ks.pop(); const t = ks.reduce((a, x) => a[x], o); t[last] = v; }
export const ruleValue = (k) => getPath(C, k);
export const ruleDefault = (k) => getPath(DEFAULT_C, k);
/** põe os valores que você editou em cima dos padrões (chamar ao abrir o app e ao editar) */
export function applyRules(s) {
  for (const [k] of RULE_FIELDS.flatMap((g) => g[1])) setPath(C, k, getPath(DEFAULT_C, k));
  applyLabels(s);
  for (const [k, v] of Object.entries(s?.core?.settings?.rules || {})) { try { if (typeof v === 'number' && isFinite(v) && getPath(DEFAULT_C, k) !== undefined) setPath(C, k, v); } catch { /* chave velha */ } }
}
export const TITLES = [
  [1, 'INICIANTE'], [3, 'APRENDIZ DE OBRA'], [5, 'ARQUITETO'], [8, 'SÊNIOR'],
  [10, 'VETERANO'], [15, 'MESTRE CONSTRUTOR'], [20, 'LENDA'],
];
export const GROUPS = {
  bd: { name: 'GERAL', short: 'GERAL' }, // v9.5: BREAKDOWN virou GERAL (pedido do dono; a chave continua 'bd')
  tr: { name: 'TRABALHO', short: 'TRABALHO' },
  cap: { name: 'CAPTAÇÕES', short: 'CAPTAÇÕES' },
  gs: { name: 'GESTÃO', short: 'GESTÃO' },
  bs: { name: 'BOSSES', short: 'BOSSES' }, // v4: cada boss é um bloco com subtarefas (vida = o que falta)
};
// LISTAS (a janela mãe): são automáticas. A DATA da tarefa decide em qual lista ela aparece; AGUARDANDO junta o que está parado por alguém ou por outra tarefa.
export const AREAS = {
  hoje: 'HOJE', amanha: 'AMANHÃ', semana: 'ESTA SEMANA', depois: 'DEPOIS', sem: 'SEM PRAZO', wait: 'AGUARDANDO',
};
export const AREA_KEYS = ['hoje', 'amanha', 'semana', 'depois', 'sem', 'wait'];
// v8.4 (escolha do dono): as listas do QUESTS são pela COR, não pelo prazo. A data continua decidindo `t.area` por dentro
// (HOJE cheio, fechamento do dia, fila…), mas a tela mostra URGENTE · CHEGANDO · ESTÁVEL · A CLASSIFICAR · AGUARDANDO · PARADO.
// A cor da tarefa-mãe é a do bloco ligado (mexeu num, muda no outro). Quando o prazo chega, ela sobe sozinha pra URGENTE (syncLists).
export const COR_KEYS = ['urg', 'chega', 'estavel', 'semcor', 'wait', 'parado'];
export const COR_NAMES = { urg: 'PRA HOJE', chega: 'ESSA SEMANA', estavel: 'MAIS PRA FRENTE', semcor: 'SEM DATA', wait: 'AGUARDANDO', parado: 'PARADO' };
export const COR_COLOR = { urg: 'red', chega: 'yellow', estavel: 'green', semcor: '', parado: 'black' };
const COLOR_COR = { red: 'urg', yellow: 'chega', green: 'estavel', black: 'parado', purple: 'wait' };
/** a cor que vale pra uma tarefa das listas: a do bloco ligado (tarefa-mãe) ou a dela */
export function colorOfTask(s, t) { return t?.color || ''; }
/** v10.2 (pedido do dono): está aguardando? A própria tarefa (AGUARDANDO, alguém, dependência) OU qualquer "pai" dela: passo de subtarefa aguardando também aguarda */
export function waiting(s, t) {
  for (let x = t, n = 0; x && n < 12; n++) {
    if (x.st === 'wait' || x.who || x.dep || x.area === 'wait') return true;
    x = x.parent && (s.quests?.tasks || []).find((y) => y.id === x.parent);
  }
  return false;
}
/** em que lista (por cor) a tarefa mora */
export function corOf(s, t) {
  if (waiting(s, t)) return 'wait';
  return COLOR_COR[colorOfTask(s, t)] || 'semcor';
}
// ───── NOMES PERSONALIZÁVEIS: só o texto muda; as chaves (hoje, bd, tr…) e as regras continuam as mesmas ─────
const NAMES_DEFAULT = { 'tab:listas': 'TODAS', 'tab:boss': 'BOSSES' };
export const TAB_NAMES = { listas: 'TODAS', boss: 'BOSSES' }; // v9.1: a aba QUESTS virou MISSÕES e a janela-mãe dela virou TODAS // v8.4: LISTAS virou MISSÕES (pedido do dono; a chave continua 'listas')
/** tudo que dá pra renomear: [chave, nome padrão] */
export function labelFields() {
  return [['tab:listas', NAMES_DEFAULT['tab:listas']], ...AREA_KEYS.map((k) => ['area:' + k, NAMES_DEFAULT['area:' + k]]), ['tab:boss', NAMES_DEFAULT['tab:boss']], ...['bd', 'tr', 'cap', 'gs'].map((g) => ['group:' + g, NAMES_DEFAULT['group:' + g]])];
}
/** aplica os nomes escolhidos pelo dono (core.labels) por cima dos padrões. Roda ao abrir e quando ele edita. */
export function applyLabels(s) {
  if (!NAMES_DEFAULT['area:hoje']) { // guarda os padrões na primeira vez
    for (const k of AREA_KEYS) NAMES_DEFAULT['area:' + k] = AREAS[k];
    for (const g of Object.keys(GROUPS)) { NAMES_DEFAULT['group:' + g] = GROUPS[g].short; NAMES_DEFAULT['groupname:' + g] = GROUPS[g].name; }
  }
  const L = s?.core?.labels || {}, val = (k) => String(L[k] || '').trim().toUpperCase().slice(0, 24);
  for (const k of AREA_KEYS) AREAS[k] = val('area:' + k) || NAMES_DEFAULT['area:' + k];
  for (const g of Object.keys(GROUPS)) { const v = val('group:' + g); GROUPS[g].short = v || NAMES_DEFAULT['group:' + g]; GROUPS[g].name = v || NAMES_DEFAULT['groupname:' + g]; }
  TAB_NAMES.listas = val('tab:listas') || NAMES_DEFAULT['tab:listas'];
  TAB_NAMES.boss = val('tab:boss') || NAMES_DEFAULT['tab:boss'];
}
// ───── JANELAS CRIADAS PELO DONO: uma janela nova é só uma "gaveta" de blocos. Cada bloco continua tendo um tipo-base
// (bd, tr, cap ou gs), então XP, 💰 e conquistas funcionam igual: nada das regras muda. ─────
export const WINDOW_BASES = ['bd', 'tr', 'cap', 'gs'];
export const windows = (s) => (s.core?.windows || []).filter((w) => w && w.id && w.name);
/** v10.7: as janelas de fábrica (GERAL, TRABALHO…) também podem ser apagadas: somem da barra, o tipo-base continua valendo por dentro. BOSSES nunca */
export const liveGroups = (s) => WINDOW_BASES.filter((g) => !(s.core?.hiddenGroups || []).includes(g));
/** a janela própria de um bloco (ou null se ele está na janela do tipo dele) */
export const winOf = (s, b) => (b?.win && windows(s).find((w) => w.id === b.win)) || null;
/** nomes das listas antigas (só para mostrar tarefas já arquivadas) e conversão ao criar tarefa com nome antigo */
const AREAS_OLD = { imed: 'IMEDIATOS', curto: 'CURTO PRAZO', longo: 'LONGO PRAZO' };
export const AREA_FROM_OLD = { imed: 'hoje', curto: 'semana', longo: 'depois' };
export const areaName = (k) => AREAS[k] || AREAS_OLD[k] || '';
/** em qual lista uma tarefa (fora de bloco) aparece hoje */
export function listOf(t, td = today()) {
  if (t.st === 'wait' || t.st === 'sent') return 'wait';
  if (!t.due) return 'sem';
  const d = diffDays(td, t.due);
  return d <= 0 ? 'hoje' : d === 1 ? 'amanha' : d <= 7 ? 'semana' : 'depois'; // atrasada fica em HOJE
}
/** que data uma tarefa ganha ao entrar numa lista (adicionar ali ou arrastar pra lá). `cur` = data atual dela */
export function dueForList(k, td = today(), cur = null) {
  if (k === 'hoje') return td;
  if (k === 'amanha') return addDays(td, 1);
  if (k === 'semana') {
    if (cur && diffDays(td, cur) >= 2 && diffDays(td, cur) <= 7) return cur;
    const win = [2, 3, 4, 5, 6, 7].map((n) => addDays(td, n));
    return win.find((d) => weekday(d) === 5) || win.find((d) => isWorkday(d)) || win[0]; // a sexta da janela; sem sexta, o 1º dia útil
  }
  if (k === 'depois') return cur && diffDays(td, cur) > 7 ? cur : addDays(td, 14);
  if (k === 'wait') return cur;
  return null; // SEM PRAZO
}
/** quem/o quê está segurando a tarefa, pra mostrar na tela */
export function waitingOn(s, t) {
  const dep = t.dep ? allTasks(s).find((x) => x.id === t.dep) : null, depB = t.dep && !dep ? findBlock(s, t.dep) : null; // v9.9: pode depender de um BLOCO inteiro
  return { who: t.who || '', dep: dep || depB, label: [t.who, dep && '🔗 ' + dep.text.replace(/\s*\(\d+\s*XP\)/i, ''), depB && '🔗 ▣ ' + depB.title].filter(Boolean).join(' · ') };
}
/** todas as pessoas já usadas em "aguardando quem" */
export const people = (s) => [...new Set(allTasks(s).map((t) => t.who).filter(Boolean))].sort();
// ───────────────────────── CACHE (recalcula quando o estado muda) ─────────────────────────
// O estado carrega um contador `_epoch` que sobe a cada alteração.
const CACHE = new WeakMap();
export function cache(s) {
  let c = CACHE.get(s);
  if (!c || c.epoch !== s._epoch) {
    c = { epoch: s._epoch, status: {}, streak: {}, idx: null, event: {}, totals: null, stats: null, attrs: null };
    CACHE.set(s, c);
  }
  return c;
}
// ───────────────────────── LEITURA DO TEXTO DA TAREFA ─────────────────────────
/** Lê os marcadores de uma tarefa ou de um bloco. v10.7 (pedido do dono: "o marcador de meta ou dinheiro não fica preso ao título"):
 *  ⭐ chata · 🛡 casa · $ dinheiro · 🎯 meta · ⚔ mini-boss · ⚡ rápida moram em CAMPOS (t.star, t.home, t.money, t.goal, t.mini, t.quick).
 *  Aceita o texto puro também (as tarefas antigas do ARQUIVO ainda têm os símbolos no texto, e "3000💰" no texto continua valendo dinheiro). */
export function parse(x = '') {
  const o = x && typeof x === 'object' ? x : null;
  const t = String(o ? (o.text ?? o.title ?? '') : x).trim();
  const m = t.match(/\((\d+)\s*XP\)/i);
  return {
    star: !!o?.star || t.includes('⭐'),
    home: !!o?.home || t.includes('🛡'),
    money: !!o?.money || t.includes('💰'),
    xpFix: m ? +m[1] : null,
    step: /^(↳|>)/.test(t),
    mini: !!o?.mini || t.startsWith('⚔'),
    goal: !!o?.goal || t.includes('🎯'),
    quick: !!o?.quick,
  };
}
/** os marcadores que moram em campos (v10.7) */
export const MARK_KEYS = ['star', 'home', 'money', 'goal', 'mini', 'quick'];
// ───────────────────────── ÍNDICE (tudo concluído, por dia) ─────────────────────────
export function allTasks(s) {
  const arq = Object.values(s.arq || {}).flatMap((d) => d.tasks || []);
  return [...(s.quests?.tasks || []), ...arq];
}
export function allBlocks(s) {
  const arq = Object.values(s.arq || {}).flatMap((d) => d.blocks || []);
  return [...(s.quests?.blocks || []), ...arq];
}
/** cada conclusão conta: tarefa feita, ou cada rodada de uma tarefa 🔁 VAI E VOLTA */
export function completions(t) {
  const mk = {}; for (const k of MARK_KEYS) if (t[k]) mk[k] = true; // v10.7: os marcadores vão junto (moram em campos)
  const out = (t.rounds || []).map((r) => ({ ...r, ...mk, id: t.id, text: t.text, block: t.block, blockTitle: t.blockTitle }));
  if (t.st === 'done' && t.doneAt && !t.approved) out.push({ doneAt: t.doneAt, xp: t.xp || 0, onTime: t.onTime, early: t.early, ...mk, id: t.id, text: t.text, block: t.block, blockTitle: t.blockTitle });
  return out;
}
export function idx(s) {
  const c = cache(s);
  if (c.idx) return c.idx;
  const doneByDay = {}, buysByDay = {}, xpByDay = {}, onTimeByDay = {}, lateByDay = {};
  const addXp = (d, v) => { if (d && v) xpByDay[d] = (xpByDay[d] || 0) + v; };
  const tasks = allTasks(s);
  const comps = tasks.flatMap(completions);
  for (const c of comps) {
    doneByDay[c.doneAt] = (doneByDay[c.doneAt] || 0) + 1;
    addXp(c.doneAt, c.xp || 0);
  }
  for (const t of tasks) if (t.approved && t.bonusXp) addXp(t.doneAt, t.bonusXp);
  for (const t of tasks) if (t.st === 'done' && t.doneAt && t.due) { const m = t.doneAt <= t.due ? onTimeByDay : lateByDay; m[t.doneAt] = (m[t.doneAt] || 0) + 1; } // v7.3b: CALOR da BRASINHA
  for (const b of allBlocks(s)) if (b.st === 'done') addXp(b.doneAt, b.xp || 0);
  for (const b of s.quests?.bosses || []) if (b.st === 'done') addXp(b.doneAt, b.xp || 0);
  for (const [d, v] of Object.entries(s.marks?.days || {})) addXp(d, v.xp || 0);
  for (const [d, v] of Object.entries(s.core?.legacy?.days || {})) { addXp(d, v[0] || 0); if (v[1]) doneByDay[d] = (doneByDay[d] || 0) + v[1]; } // meses esvaziados do arquivo
  for (const r of s.core?.ritualLog || []) addXp(r.date, r.xp);
  for (const b of s.core?.bonus || []) addXp(b.date, b.xp || 0);
  for (const x of s.core?.sundays || []) addXp(x.date, x.xp);
  for (const a of Object.values(s.core?.achievements || {})) addXp(a.date, a.xp);
  for (const a of Object.values(s.core?.seasonAch || {})) addXp(a.date, a.xp); // v6: conquistas do capítulo novo
  for (const [ws, w] of Object.entries(s.core?.weeks || {})) {
    for (const [k, v] of Object.entries(w)) if (typeof v === 'number') addXp(w._at?.[k] || addDays(ws, 6), v);
  }
  for (const p of s.loja?.purchases || []) {
    if (p.kind === 'taverna' || p.kind === 'bau') buysByDay[p.date] = (buysByDay[p.date] || 0) + (p.qty || 1);
    else if (p.kind === 'resumo') buysByDay[p.date] = (buysByDay[p.date] || 0) + (p.buys || 0); // v9.5: meses antigos da NOTA FISCAL juntados num só
  }
  c.idx = { tasks, comps, doneByDay, buysByDay, xpByDay, onTimeByDay, lateByDay };
  return c.idx;
}
export const tasksDoneOn = (s, d) => idx(s).doneByDay[d] || 0;
// ───────────────────────── NÍVEL ─────────────────────────
export const levelStart = (n) => C.LVL_CURVE * (n - 1) ** 2 + C.LVL_BASE * (n - 1);
export function titleFor(level) {
  let t = TITLES[0][1];
  for (const [n, name] of TITLES) if (level >= n) t = name;
  return t;
}
export function levelInfo(xp) {
  let n = 1;
  while (levelStart(n + 1) <= xp) n++;
  const start = levelStart(n), end = levelStart(n + 1);
  const next = TITLES.find(([lv]) => lv > n);
  return {
    level: n, start, end, into: xp - start, need: end - start, pct: (xp - start) / (end - start),
    title: titleFor(n), nextTitle: next ? { level: next[0], name: next[1] } : null,
  };
}
export const findBlock = (s, id) => allBlocks(s).find((b) => b.id === id);
// ───────────────────────── PRAZOS ─────────────────────────
/** aberta = ainda precisa de ação sua (📨 enviada aguardando retorno não conta) */
export const isOpen = (t) => t.st !== 'done' && t.st !== 'cancel' && t.st !== 'sent';
export function openTasks(s) {
  const closed = new Set((s.quests?.blocks || []).filter((b) => b.st === 'done').map((b) => b.id));
  return (s.quests?.tasks || []).filter((t) => isOpen(t) && !(t.block && closed.has(t.block)));
}
export const overdueTasks = (s, d = today()) => openTasks(s).filter((t) => t.due && t.due < d && !livre(t)); // v12: o 🔁 LIVRE nunca atrasa
// ───── v12 🔁 RITUAIS = TAREFAS (pedido do dono: "o marcador RITUAL, misturado com o VAI E VOLTA") ─────
// Ritual = tarefa (ou bloco) com x.cycle (o 🔁 de sempre) + x.volta (a cada N dias · dias da semana · dias do mês).
// COBRADO (x.cobra): feito = já ganha o próximo prazo; atrasar chama a Praga e adiar junta mosca, como os rituais antigos.
// LIVRE (sem x.cobra): feito = 📨 enviada, volta sozinha no dia (o VAI E VOLTA); nunca atrasa, não chama a Praga, adiar é grátis.
// A janela RITUAIS (roxa) é uma janela das MISSÕES (core.windows, id RIT_WIN, rit: true): mostra quem mora nela e um ESPELHO dos 🔁 de fora.
export const RIT_WIN = 'writuais';
export const isRit = (x) => !!x?.cycle;
export const livre = (x) => !!x?.cycle && !x.cobra;
export const feitoHoje = (t, td = today()) => !!t?.cycle && !!t.cobra && t.rounds?.at(-1)?.doneAt === td;
export const ritWin = (s) => windows(s).find((w) => w.id === RIT_WIN) || null;
// ───────────────────────── v3: META DIÁRIA E DIAS EM CHAMA (estilo Duolingo) ─────────────────────────
// ───────────────────────── VIAGEM / VISITAS: o jogo fica congelado nesses dias ─────────────────────────
/** a viagem em andamento (ou null) */
export const tripNow = (s) => s.core?.trip || null;
/** o dia d caiu dentro de uma viagem (a de agora ou uma já encerrada)? */
export function tripDay(s, d) {
  const cur = s.core?.trip;
  if (cur && d >= cur.from && d <= today()) return true;
  return (s.core?.trips || []).some((t) => d >= t.from && d <= t.to);
}
// ───────────────────────── v5.14: ESCADA DO ESFORÇO ─────────────────────────
// Neurociência (limiar de percepção de esforço): o difícil vira fácil quando sobe em degraus. A cada 7 dias seguidos
// batendo a meta, ela sobe um degrau (+5%). Errar não desce: o degrau fica. Cada dia é medido com a meta que valia NAQUELE dia.
export const LADDER_STEP = 0.05, LADDER_MAX = 10;
export const ladderSteps = (s) => (s.core?.ladder || []).slice(0, LADDER_MAX);
export function goalAt(s, d = today()) {
  const base = s.core?.settings?.dailyGoal || C.DAILY_GOAL, n = ladderSteps(s).filter((x) => x <= d).length;
  return n ? Math.round((base * (1 + LADDER_STEP) ** n) / 5) * 5 : base;
}
/** v5.16 (2C): fração da meta que mantém a chama acesa (sem somar dia) */
export const FLAME_MIN = 0.5;
export function dailyGoal(s, d = today()) {
  const goal = goalAt(s, d), xp = idx(s).xpByDay;
  let streak = 0, x = (xp[d] || 0) >= goal ? d : addDays(d, -1), skips = 0;
  const from = s.core?.season?.from || '';
  for (let i = 0; i < 400; i++, x = addDays(x, -1)) {
    if (from && x < from) break; // v6: a chama recomeça no capítulo novo
    if ((xp[x] || 0) >= goalAt(s, x)) streak++;
    else if (tripDay(s, x)) { /* ✈ viagem: não conta e não quebra a sequência */ }
    else if (x !== d && (xp[x] || 0) >= goalAt(s, x) * FLAME_MIN) { /* v5.16 (2C): metade da meta segura a chama, mas não soma */ }
    else if ((weekday(x) === 0 || weekday(x) === 6) && skips < 1) skips++; // 1 fim de semana perdoado por vez
    else break;
    if (weekday(x) === 1) skips = 0;
  }
  return { goal, today: xp[d] || 0, pct: Math.min(1, (xp[d] || 0) / goal), streak, steps: ladderSteps(s).filter((x) => x <= d).length };
}
export { holidayName };
// ───────────────────────── v5.14: NEUROCIÊNCIA — o relógio do corpo ─────────────────────────
// Base: ciclo circadiano (luz da manhã acerta o relógio; pico de alerta nas primeiras horas; vale depois do almoço;
// segundo pico no fim da tarde; luz baixa e desaceleração antes de dormir), "sono é inegociável" (7 a 9 h),
// "coma nos mesmos horários" (comida é sinal para o relógio do corpo) e "não deixe a dopamina mimada".
// Tudo liga/desliga em PERKS (settings.neuro). Os horários são do dono.
export const NEURO_DEFAULT = { clock: true, curfew: true, calm: true, ladder: true, wake: '07:00', bed: '23:00', meals: ['08:00', '12:30', '19:30'],
  // v5.16: Bullet Journal e praticidade (cada um liga/desliga em REGRAS → 🧠)
  mig: true, why: true, box: true, cheio: true, pato: true, quick: true, swipe: true, proc: true, foco: true, praga: true };
export const neuro = (s) => ({ ...NEURO_DEFAULT, ...(s.core?.settings?.neuro || {}) });
export const neuroOn = (s, k) => neuro(s)[k] !== false;
export const hm = (x) => { const [h, m] = String(x || '0:0').split(':').map(Number); return ((h || 0) * 60 + (m || 0)) % 1440; };
const hhmm = (m) => `${String(Math.floor(((m + 1440) % 1440) / 60)).padStart(2, '0')}:${String((m + 1440) % 60).padStart(2, '0')}`;
export const PHASES = {
  despertar: { icon: '🌅', name: 'DESPERTAR', tip: 'Luz natural nos olhos por 20 a 30 min (rua ou janela), água e nada de celular na cama: é o que acerta o relógio do corpo pro dia todo.' },
  foco: { icon: '🧠', name: 'PICO DE FOCO', tip: 'As primeiras horas acordado são as de mais alerta. Faça AGORA a tarefa mais pesada do dia.' },
  vale: { icon: '🍃', name: 'VALE DA TARDE', tip: 'Depois do almoço a energia cai: hora de tarefas leves, mensagens, ligações e reuniões. Sem cochilo longo: ele rouba o sono da noite.' },
  pico2: { icon: '💪', name: 'SEGUNDO PICO', tip: 'Fim de tarde: corpo quente e força alta. Ótimo pra treinar (sempre no mesmo horário, e até 4 h antes de dormir) ou fechar pendências.' },
  desacelerar: { icon: '🌆', name: 'DESACELERAR', tip: 'Pare de trabalhar e estudar: faltam 3 h pra dormir. Luz laranja e baixa, telas fracas, jantar leve. O cérebro precisa descer o ritmo pra dormir bem.' },
  recolher: { icon: '🌙', name: 'TOQUE DE RECOLHER', tip: 'Falta menos de 1 hora pra dormir. Feche o dia e largue as listas: amanhã elas continuam aqui.' },
  sono: { icon: '😴', name: 'HORA DE DORMIR', tip: 'Sono é inegociável: 7 a 9 horas, no mesmo horário até no fim de semana. Se acordar no meio da noite, não olhe o relógio. Cama é só pra dormir.' },
};
/** em que fase do dia o corpo está, pelos horários de acordar e dormir do dono */
// v10.7 (pedido do dono) TOQUE DE RECOLHER PAGO: depois da hora de dormir, ver o app custa RECOLHER_XP a cada RECOLHER_MIN minutos;
// RECOLHER_AUTO minutos depois da hora, com o app aberto, a loja compra DORMIR ATÉ TARDE sozinha (uma vez por noite, mesmo sem saldo:
// fica devendo). Vale até 2 h antes da hora de acordar (quem acorda cedo não paga). Liga/desliga junto do toque de recolher (neuro.curfew).
// v10.9 ANTI-ADIAR (pedido do dono, base Fogg/Tiny Habits e PDF 044): ▶ COMEÇAR 5 MIN. Aguentar os 5 min já é uma vitória pequena:
// COMECO_XP por vez, no máximo COMECO_MAX por dia e 1 por tarefa por dia (começar não pode virar a fábrica de XP).
export const STEP_OFF = 0.25, STEP_MIN = 0.25; // v10.10: ADIAR COM PASSO: −25% do preço por passo novo, paga no mínimo 25%
export const COMECO_XP = 5, COMECO_MAX = 3, COMECO_MIN = 5;
export const comecoHoje = (s, td = today()) => (s.core?.bonus || []).filter((b) => b.kind === 'comeco' && b.date === td);
export const RECOLHER_XP = 15, RECOLHER_MIN = 15, RECOLHER_AUTO = 60, RECOLHER_ITEM = 'v013';
export function curfewState(s, now = new Date()) {
  if (!neuroOn(s, 'curfew')) return null;
  const n = neuro(s), t = now.getHours() * 60 + now.getMinutes(), wake = hm(n.wake), bed = hm(n.bed);
  const since = (t - bed + 1440) % 1440, len = (wake - bed + 1440) % 1440;
  if (since >= len - 120) return null;
  const d = new Date(now.getTime() - since * 60e3), pad = (x) => String(x).padStart(2, '0');
  const night = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const rec = s.core?.recolher || {}, paid = rec.night === night && +rec.until > now.getTime();
  return { since, night, paid, until: paid ? +rec.until : 0, bought: rec.auto === night, auto: since >= RECOLHER_AUTO && rec.auto !== night, bed: n.bed, autoAt: hhmm((bed + RECOLHER_AUTO) % 1440) };
}
export function bodyClock(s, now = new Date()) {
  const n = neuro(s), t = now.getHours() * 60 + now.getMinutes(), wake = hm(n.wake), bed = hm(n.bed);
  const since = (t - wake + 1440) % 1440, awake = (bed - wake + 1440) % 1440 || 960, toBed = awake - since;
  const key = since >= awake ? 'sono' : toBed <= 60 ? 'recolher' : toBed <= 180 ? 'desacelerar' : since < 60 ? 'despertar' : since < 300 ? 'foco' : since < 480 ? 'vale' : 'pico2';
  const meal = (n.meals || []).map(hm).map((m) => ({ at: m, in: (m - t + 1440) % 1440 })).filter((m) => m.in <= 180).sort((a, b) => a.in - b.in)[0];
  // v10.18 (pedido do dono, horários 22h/6h): cada fase diz as horas DELA, calculadas pelos horários do dono (REGRAS → 🧠)
  const W = { despertar: [wake, wake + 60], foco: [wake + 60, wake + 300], vale: [wake + 300, wake + 480], pico2: [wake + 480, bed - 180], desacelerar: [bed - 180, bed - 60], recolher: [bed - 60, bed], sono: [bed, wake] }[key];
  const when = `${hhmm(W[0])} às ${hhmm(W[1])}`;
  return { key, ...PHASES[key], when, tip: `${PHASES[key].tip} (Pros seus horários: das ${when}.)`, toBed: key === 'sono' ? 0 : toBed, bed: n.bed, wake: n.wake, sleepH: Math.round(((wake - bed + 1440) % 1440) / 6) / 10,
    meal: meal ? { at: hhmm(meal.at), in: meal.in } : null, coffeeUntil: hhmm(Math.min(wake + 8 * 60, 15 * 60)), trainUntil: hhmm(bed - 4 * 60) };
}
/** v11.5 (pedido do dono: "no MEU DIA as dicas de neurociência: o horário do dia bom pra fazer tal coisa"): a fase do relógio do corpo
 *  de uma hora qualquer ('14' ou '14:30'), pelos horários de acordar e dormir do dono. Mesma conta do bodyClock. */
export function faseAt(s, h) {
  const n = neuro(s), [a, b] = String(h).split(':'), t = (+a * 60 + (+b || 0)) % 1440, wake = hm(n.wake), bed = hm(n.bed);
  const since = (t - wake + 1440) % 1440, awake = (bed - wake + 1440) % 1440 || 960, toBed = awake - since;
  return since >= awake ? 'sono' : toBed <= 60 ? 'recolher' : toBed <= 180 ? 'desacelerar' : since < 60 ? 'despertar' : since < 300 ? 'foco' : since < 480 ? 'vale' : 'pico2';
}
/** o que combina com cada fase (curto, pra caber ao lado da hora) */
export const FASE_BOM = { despertar: 'luz, água, sem tela', foco: 'a tarefa mais pesada', vale: 'mensagens, ligações, leve', pico2: 'treino, fechar pendências', desacelerar: 'parar de trabalhar', recolher: 'fechar o dia', sono: 'dormir' };
// ───────────────────────── v5.16: BULLET JOURNAL (Ryder Carroll) ─────────────────────────
// A) MIGRAÇÃO DO MÊS: "se não vale reescrever, não vale fazer". Candidatas: tarefas das LISTAS abertas, sem prazo
// ou antigas (criadas há 30+ dias e com prazo a mais de 7 dias). Atrasadas ficam com a revisão de "o que ficou pra trás".
export const ym = (d = today()) => d.slice(0, 7);
/** v9: moscas = podridão ("onde tem mosca, tem coisa podre"). Os dias de cada nível são do dono (REGRAS → 🧠, settings.neuro):
 *  `mosca1` = 1 mosca (TREM FEI) quando faltam até N dias (mais que isso = em dia, 0 moscas) · `mosca2` = 2 moscas (TREM CUSTOSO)
 *  quando faltam até N dias (0 = só hoje, 1 = hoje e amanhã) · `podre` = dias de atraso como TREM TRAPAIADO (3 moscas); passou disso,
 *  apodreceu: LAMBEHOMI (auréola de 2 moscas). O `podre` também decide quando a Praga chega na fase 4. */
export const MOSCA_PADRAO = { mosca1: 7, mosca2: 1, podre: 3 };
const clampN = (v, d, a, b) => { const n = Math.round(+v); return Number.isFinite(n) && v !== '' && v != null ? Math.max(a, Math.min(b, n)) : d; };
export function moscaCfg(s) {
  const n = s.core?.settings?.neuro || {};
  const mosca2 = clampN(n.mosca2, MOSCA_PADRAO.mosca2, 0, 7);
  return { mosca2, mosca1: Math.max(mosca2, clampN(n.mosca1, MOSCA_PADRAO.mosca1, 0, 60)), podre: clampN(n.podre, MOSCA_PADRAO.podre, 1, 10) };
}
// ───────────────────────── v9.4: a TODAS em AGORA | DEPOIS, agrupada por ASSUNTO ─────────────────────────
/** os assuntos: CAIXA DE ENTRADA (sem assunto: o que foi jogado e ainda não foi organizado) + as janelas (fixas e as suas) */
export const assuntos = (s) => [['', 'CAIXA DE ENTRADA'], ...liveGroups(s).map((g) => [g, GROUPS[g].short]), ...windows(s).map((w) => ['w:' + w.id, w.name])];
/** o assunto de uma tarefa: a da janela do bloco (subtarefa) ou o que você escolheu (t.cat) */
export function catOf(s, t) {
  if (t.block) { const b = findBlock(s, t.block); return b ? (b.win ? 'w:' + b.win : b.group === 'bs' ? '' : b.group) : ''; }
  const c = t.cat || ''; return !c || assuntos(s).some(([k]) => k === c) ? c : '';
}
/** AGORA = atrasada, vence até amanhã, URGENTE, ESQUENTANDO ou ▶ fazendo · DEPOIS = o resto (ESTÁVEL, sem cor, prazo longe) */
export function isAgora(s, t, td = today()) {
  const c = colorOfTask(s, t);
  return t.st === 'doing' || c === 'red' || c === 'yellow' || (!!t.due && t.due <= addDays(td, 1));
}
/** v10.7 🔁 VAI E VOLTA que VOLTA SOZINHA (pedido do dono): t.volta = { every } (a cada N dias) · { wd: [3] } (toda quarta) ·
 *  { doms: [10, 20] } (todo dia 10 e 20), o mesmo formato dos rituais. Devolve o dia em que ela volta, contando a partir de `from` (o dia do envio). */
export function nextVolta(v, from) {
  if (!v) return null;
  if (+v.every > 0) return addDays(from, +v.every);
  for (let i = 1; i <= 62; i++) { const d = addDays(from, i); if (v.wd?.length ? v.wd.includes(weekday(d)) : (v.doms || []).includes(+d.slice(8))) return d; }
  return null;
}
/** v9.4: "a cada 7 dias" · "toda TER e DOM" · "todo dia 5 e 15" (pra mostrar na tela) */
export function ritualRepete(r) {
  const DW = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
  if (r.every) return `a cada ${r.every} dia${r.every > 1 ? 's' : ''}`;
  if (r.wd?.length) return `toda ${[...r.wd].sort((a, b) => a - b).map((x) => DW[x]).join(', ')}`;
  const ds = r.doms?.length ? r.doms : r.dom ? [r.dom] : [];
  return ds.length ? `todo dia ${ds.join(' e ')}` : 'sem frequência';
}
// ───────────────────────── v9.5: COR AUTOMÁTICA PELO PRAZO (pedido do dono) ─────────────────────────
/** a cor de uma tarefa (ou bloco) sai do prazo: vence até amanhã (ou atrasada) = URGENTE · até 7 dias = ESQUENTANDO · mais longe = ESTÁVEL ·
 *  sem prazo = sem cor. AGUARDANDO (st 'wait') e PARADO (cor preta) são escolhas suas e ficam. Os dias são os mesmos das moscas (REGRAS → 🧠). */
export function autoCor(s, due, td = today()) {
  if (!due) return '';
  const cfg = moscaCfg(s), left = diffDays(td, due);
  return left <= 0 ? 'red' : left <= cfg.mosca1 ? 'yellow' : 'green'; // v10 (pedido do dono): vermelho = PRA HOJE (hoje ou atrasada) · amarelo = ESSA SEMANA · verde = MAIS PRA FRENTE
}
/** o prazo que manda na cor do bloco: o dele, ou a subtarefa aberta com prazo mais perto */
export function blockDue(s, b) {
  const ds = (s.quests?.tasks || []).filter((t) => t.block === b.id && isOpen(t) && t.due).map((t) => t.due);
  if (b.due) ds.push(b.due);
  return ds.sort()[0] || null;
}
// ───── v10.16 📌 COMPROMISSO × 🌱 PLANO (pedido do dono + o Future Log do bullet journal) ─────
// PLANO = meta futura, algo que quero fazer: tem só um MÊS (x.mes = 'AAAA-MM') ou nada. Sem dia não há atraso: sem moscas, Praga,
// cor de prazo, custo nem cobrança de "sem prazo". COMPROMISSO = o resto (tem dia, cobra como sempre).
// Tarefa sem prazo dentro de um bloco PLANO também é plano; com prazo, é um compromisso a caminho do plano.
export function isPlano(s, x) {
  if (!x) return false;
  if (x.plano) return true;
  if (x.title !== undefined) return false; // é bloco
  const b = x.block && (s.quests?.blocks || []).find((y) => y.id === x.block);
  return !x.due && !!b?.plano;
}
/** o mês do plano (o dele, ou o do bloco plano) */
export const planoMes = (s, x) => x?.mes || (x?.block && (s.quests?.blocks || []).find((y) => y.id === x.block)?.mes) || '';
/** v11.5 (pedido do dono: "planos são como sementes, têm todo o potencial"): o plano cresce conforme chega perto.
 *  SEMENTE 🌰 = algum dia (sem mês) · BROTO 🌱 = mês que ainda vai chegar · MUDA 🌿 = este mês ou o próximo (já dá pra plantar num dia). */
export function planoFase(s, x, td = today()) {
  const m = planoMes(s, x); if (!m) return { k: 'semente', icon: '🌰', name: 'SEMENTE', dica: 'algum dia: guardada, com todo o potencial' };
  const cur = td.slice(0, 7), prox = addMes(cur, 1);
  return m <= prox ? { k: 'muda', icon: '🌿', name: 'MUDA', dica: 'tá chegando: já dá pra plantar num dia' } : { k: 'broto', icon: '🌱', name: 'BROTO', dica: 'brotando pro mês dele' };
}
export const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
export const MESES_LONGO = ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];
export const mesNome = (m, longo = false) => (m ? `${(longo ? MESES_LONGO : MESES)[+m.slice(5, 7) - 1]}${longo ? ' DE ' : '/'}${longo ? m.slice(0, 4) : m.slice(2, 4)}` : '');
/** soma n meses a 'AAAA-MM' */
export const addMes = (m, n) => { const y = +m.slice(0, 4), mo = +m.slice(5, 7) - 1 + n, yy = y + Math.floor(mo / 12), mm = ((mo % 12) + 12) % 12; return `${yy}-${String(mm + 1).padStart(2, '0')}`; };
/** o mesmo dia em outro mês (31/01 → 28/02) */
export const diaNoMes = (d, m) => { const last = new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate(); return `${m}-${String(Math.min(+d.slice(8, 10), last)).padStart(2, '0')}`; };
/** v10.16 MIGRAÇÃO DO MÊS (bullet journal): o que ficou do mês que passou e os planos marcados pra este mês (ou antes) */
export function migraBujo(s, td = today()) {
  const m = ym(td), feito = s.core?.migra?.[m] || {};
  const blocks = (s.quests?.blocks || []).filter((b) => b.st !== 'done' && b.group !== 'bs' && b.st !== 'wait' && !feito['b:' + b.id] && (b.plano ? !b.mes || b.mes <= m : b.due && b.due < m + '-01'));
  const tasks = openTasks(s).filter((t) => !t.parent && t.st !== 'wait' && !feito[t.id] && (t.plano ? !t.mes || t.mes <= m : t.due && t.due < m + '-01' && !(blocks.some((b) => b.id === t.block))));
  return { m, blocks, tasks, n: blocks.length + tasks.length };
}
export const migraPending = (s, td = today()) => neuroOn(s, 'mig') && s.core?.migra?._last !== ym(td) && migraBujo(s, td).n > 0;
/** v13.2: o bloco NÃO fecha sozinho. PRONTO PRA FECHAR = aberto, com tarefas, nenhuma aberta e pelo menos uma feita (o ✓ do cabeçalho fecha) */
export function prontoFechar(s, b) {
  if (!b || b.st === 'done') return false;
  const items = s.quests.tasks.filter((t) => t.block === b.id);
  return items.length > 0 && items.every((t) => t.st === 'done' || t.st === 'cancel') && items.some((t) => t.st === 'done');
}
