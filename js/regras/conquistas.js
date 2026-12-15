// REGRAS — ESTATÍSTICAS, CONQUISTAS, DESAFIOS DA SEMANA, atributos, propostas e alertas.
import { addDays, diffDays, weekday, weekStart, range, today } from '../util.js';
import { parse, isOpen, allTasks, allBlocks, idx, tasksDoneOn, openTasks, overdueTasks, dailyGoal, bodyClock } from './base.js';
import { ritualStatus, reviewed } from './rituais.js';
import { praga } from './praga.js';
import { did, countX, isPerfect, dayStatus } from './habitos.js';
import { groupOf, totals, xpBetween, stats } from './xp.js';
import { bossHp, deadlineQueue } from './prazos.js';

export const ACHIEVEMENTS = [
  ['first', 'PRIMEIRO TREM', 'Resolva 1 tarefa', 'done', 1, 20],
  ['worker', 'OPERÁRIO', 'Conclua 25 tarefas', 'done', 25, 50],
  ['master', 'MESTRE DE OBRAS', 'Conclua 100 tarefas', 'done', 100, 150],
  ['breaker', 'QUEBRADOR', 'Feche 1 bloco da BREAKDOWN MACHINE', 'bdClosed', 1, 50],
  ['breaker5', 'MÁQUINA DE QUEBRAR', 'Feche 5 blocos da BREAKDOWN MACHINE', 'bdClosed', 5, 150],
  ['delivered', 'PROJETO ENTREGUE', 'Feche 1 bloco de TRABALHO inteiro', 'trClosed', 1, 100],
  ['bosskiller', 'RESOLVEDOR DE BOSS', 'Resolva 1 BOSS', 'bossDone', 1, 100],
  ['brave', 'CORAJOSO', 'Conclua 10 tarefas ⭐ (as que você adiava)', 'star', 10, 100],
  ['guardian', 'GUARDIÃO DA BASE', 'Conclua 10 missões 🛡 (casa e família)', 'home', 10, 100],
  ['planner', 'PLANEJADOR', 'Tenha 20 tarefas com prazo', 'withDue', 20, 50],
  ['schedule', 'CRONOGRAMA VIVO', 'Dê prazo pra 5 blocos', 'blocksWithDue', 5, 50],
  ['perfectweek', 'SEMANA PERFEITA', '7 dias perfeitos seguidos', 'perfectRun', 7, 150],
  ['combo', 'COMBO MÁXIMO', '14 dias seguidos num hábito (x2)', 'maxStreak', 14, 100],
  ['gym', 'RATO DE ACADEMIA', '30 treinos', 'treino', 30, 100],
  ['monster', 'MONSTRO', '100 treinos', 'treino', 100, 300],
  ['sleep', 'SONO DE PEDRA', '30 noites boas', 'sono', 30, 100],
  ['redeemed', 'REDIMIDO', 'Faça 1 ⚔ Missão de Redenção', 'rd', 1, 30],
  ['constant', 'CONSTANTE', '100 dias com hábito marcado', 'daysRegistered', 100, 200],
  ['reviewer', 'REVISOR', 'Feche 4 semanas com nota (era o BAÚ DE DOMINGO)', 'sundays', 4, 100],
  ['richchest', 'BAÚ CHEIO', 'Receba 5.000 de ouro', 'goldIn', 5000, 200],
  ['bonds', 'LAÇOS FORTES', '20 encontros com pessoas (RITUAIS)', 'people', 20, 150],
  ['punctual', 'PONTUAL', '10 tarefas feitas no prazo', 'onTime', 10, 100],
  ['legendweek', 'SEMANA LENDÁRIA', 'Cumpra todos os desafios numa semana', 'legendaryWeeks', 1, 150],
  ['earlybird', 'MADRUGADOR', 'Faça 10 tarefas 2+ dias antes do prazo', 'early', 10, 150],
  ['elite', 'PONTUALIDADE DE ELITE', '25 tarefas feitas no prazo', 'onTime', 25, 200],
  ['weekontime', 'SEMANA NO PRAZO', 'Uma semana com TODOS os prazos cumpridos', 'prazoWeeks', 1, 100],
  ['firstweek', 'PRIMEIRA SEMANA', '7 dias com hábito marcado', 'daysRegistered', 7, 30],
  ['legendday', 'DIA LENDÁRIO', 'Dia perfeito + 3 tarefas concluídas', 'legendaryDay', 1, 100],
  ['momentum', 'EMBALADO', 'Entre em 🚀 EMBALO (5 tarefas num dia)', 'maxDone', 5, 50],
  ['forger', 'FORJADOR', 'Forje 1 hábito (66 ✔ no mesmo hábito)', 'forged', 1, 150],
  ['forger4', 'MESTRE FORJADOR', 'Forje 4 hábitos', 'forged', 4, 400],
  ['unshaken', 'INABALÁVEL', '30 dias seguidos sem ☠ envenenado', 'noPoison', 30, 200],
  ['penitent', 'PENITENTE', '10 missões de ⚔ redenção', 'rd', 10, 100],
  ['cleaner', 'FAXINEIRO', '50 dias de 🧹 casa em ordem', 'casa', 50, 120],
  ['silk', 'PELE DE SEDA', '40 dias de 🧴 selfcare', 'selfcare', 40, 100],
  ['chef', 'CHEF DE COZINHA', '40 dias de 🍚 dieta', 'dieta', 40, 120],
  ['anticipator', 'ANTECIPADOR', '25 tarefas antecipadas 🐦', 'early', 25, 250],
  ['monthontime', 'MÊS NO PRAZO', '4 semanas 100% no prazo', 'prazoWeeks', 4, 250],
  ['archivist', 'ARQUIVISTA', '50 tarefas no ARQUIVO', 'archived', 50, 100],
  ['steelbonds', 'LAÇOS DE AÇO', '60 encontros com pessoas', 'people', 60, 300],
  ['magnate', 'MAGNATA', 'Receba 20.000 de ouro', 'goldIn', 20000, 500],
  ['oneyear', 'UM ANO DE JOGO', '365 dias com hábito marcado', 'daysRegistered', 365, 800],
  // v3
  ['level5', 'ARQUITETO DE VERDADE', 'Chegue ao nível 5', 'level', 5, 100], ['level10', 'VETERANO DE GUERRA', 'Chegue ao nível 10', 'level', 10, 300], ['level20', 'LENDA VIVA', 'Chegue ao nível 20', 'level', 20, 1000],
  ['focus1', 'PRIMEIRA CHAMA', 'Complete 1 fogueira de foco', 'focus', 1, 20], ['focus25', 'GUARDIÃO DO FOGO', '25 fogueiras de foco', 'focus', 25, 200], ['focus100', 'MONGE DA FOGUEIRA', '100 fogueiras de foco', 'focus', 100, 500],
  // v7.2: PÉ NA ESTRADA e CARTÓGRAFO (expedições) saíram; quem já tinha continua com o XP (fica em core.achievements)
  ['flame7', 'CHAMA ACESA', '7 dias seguidos batendo a meta diária de XP', 'flame', 7, 100], ['flame30', 'CHAMA ETERNA', '30 dias seguidos na meta diária', 'flame', 30, 400],
  ['attr5', 'ESPECIALISTA', 'Leve um atributo ao nível 5', 'maxAttr', 5, 100], ['attr10', 'MESTRE DE OFÍCIO', 'Leve um atributo ao nível 10', 'maxAttr', 10, 300], ['allattr3', 'EQUILIBRADO', 'Todos os atributos no nível 3', 'minAttr', 3, 150],
  ['approved1', 'DESPACHADO', 'Aprove 1 tarefa 🔁 vai e volta', 'approved', 1, 50], ['approved10', 'CARIMBO DE OURO', '10 aprovações de vai e volta', 'approved', 10, 200],
  ['cap1', 'NOVO CLIENTE', 'Feche 1 bloco de CAPTAÇÃO', 'capClosed', 1, 100], ['cap5', 'ÍMÃ DE CLIENTES', 'Feche 5 captações', 'capClosed', 5, 300],
  ['forge1', 'PRIMEIRA FORJA', 'Compre 1 item no ferreiro', 'ferreiro', 1, 30], ['forge10', 'ARSENAL', '10 itens do ferreiro', 'ferreiro', 10, 200],
  ['chapter2', 'NOVO CAPÍTULO', 'Comece o capítulo 2 da sua história', 'chapter', 2, 200],
  ['boss3', 'DESATA-NÓ', 'Resolva 3 bosses', 'bossDone', 3, 300], ['gold50k', 'BARÃO', 'Receba 50.000 de ouro', 'goldIn', 50000, 1000], ['people100', 'CORAÇÃO DA VILA', '100 encontros com pessoas', 'people', 100, 500],
  
  ['bond15', 'PARCEIRO DE FOGUEIRA', 'Chegue a 15 de amizade com o companheiro', 'bond', 15, 80], ['bond100', 'IRMÃOS DE ESTRADA', '100 de amizade com o companheiro', 'bond', 100, 300],
  ['allgreen', 'REINO EM FESTA', 'Todas as bandeiras dos distritos verdes (nota 8+) no mesmo domingo', 'allGreen', 1, 300],
  
  
  ['week700', 'SEMANA DE OURO', 'Faça 700 XP numa única semana', 'bestWeekXp', 700, 150], ['missions4', 'TRÊS PEDRAS', '4 semanas com as 3 missões da semana feitas', 'missionWeeks', 4, 200],
  
  ['pet3', 'CUIDADOR DA BRASINHA', 'Leve a BRASINHA até o PÁSSARO DE FOGO', 'petStage', 3, 200],
  // v5.13: com as mecânicas novas (bosses, castigo, revisado, viagem, janelas)
  ['mini1', 'PRIMEIRO TIJOLO', 'Resolva 1 mini-boss ⚔', 'miniDone', 1, 30], ['mini10', 'PEDREIRO DE MÃO CHEIA', 'Resolva 10 mini-bosses ⚔', 'miniDone', 10, 150], ['mini30', 'MESTRE DE OBRAS', 'Resolva 30 mini-bosses ⚔', 'miniDone', 30, 400],
  ['steps50', 'PASSO A PASSO', 'Conclua 50 passos ↳', 'stepsDone', 50, 120], ['bosshalf', 'MEIO CAMINHO', 'Resolva metade de um BOSS', 'bossHalf', 1, 80],
  ['gestor', 'GESTOR', 'Feche 1 bloco de GESTÃO', 'gsClosed', 1, 80], ['blocks10', 'EMPREITEIRO', 'Feche 10 blocos', 'blocksClosed', 10, 250], ['blocks25', 'CONSTRUTORA', 'Feche 25 blocos', 'blocksClosed', 25, 500],
  ['eyes10', 'OLHO DE ÁGUIA', 'Deixe 10 blocos 👁 REVISADOS ao mesmo tempo', 'reviewedNow', 10, 80], ['window1', 'DONO DA CASA', 'Crie uma janela sua no QUESTS', 'windows', 1, 40],
  ['trip1', 'MOCHILEIRO', 'Use o ✈ modo VIAGEM e volte', 'trips', 1, 50], ['clean30', 'FICHA LIMPA', '30 dias sem castigo 💥 de prazo estourado', 'cleanDays', 30, 200],
  ['storm10', 'FURACÃO', '10 tarefas num dia só', 'maxDone', 10, 150], ['clock100', 'RELÓGIO SUÍÇO', '100 tarefas feitas no prazo', 'onTime', 100, 400],
  ['exo', 'BANHO TOMADO', 'Resolva uma tarefa que já estava no LAMBEHOMI', 'pragaExo', 1, 150], ['calma7', 'NOITE TRANQUILA', '7 dias seguidos sem TREM TRAPAIADO', 'pragaCalm', 7, 120], ['alma10', 'XÔ, ASSOMBRAÇÃO', 'Toque na assombração que passa 10 vezes', 'pragaGhosts', 10, 80],
  ['imuno', 'BENZEDEIRA', 'Resolva 3 TREM TRAPAIADO no 1º ou 2º dia', 'pragaEarly', 3, 120], ['imuno10', 'CASA DE TIJOLO', 'Limpe 10 pragas', 'pragaCured', 10, 200], ['antidoto', 'RECEITA DA EVE LÃ', 'A CAJULINA e a EVE LÃ acharam o ANTÍDOTO: o lobo se curou e a BRASINHA ficou', 'antidoto', 1, 0],
  // v9.5: conquistas das mecânicas novas (ORGANIZAÇÃO)
  ['foco1', 'CABEÇA NO LUGAR', 'Termine 1 tarefa no MODO FOCO', 'focos', 1, 30], ['foco25', 'MONGE DA ROÇA', 'Termine 25 tarefas no MODO FOCO', 'focos', 25, 200],
  ['rev1', 'DOMINGO ARRUMADO', 'Faça 1 REVISÃO DA SEMANA', 'revisoes', 1, 40], ['rev8', 'CASA EM ORDEM', 'Faça 8 REVISÕES DA SEMANA', 'revisoes', 8, 250],
  ['rito20', 'DEVOTO', 'Cumpra 20 rituais', 'ritos', 20, 100], ['rito100', 'PROCISSÃO', 'Cumpra 100 rituais', 'ritos', 100, 300],
  ['mud1', 'MUDANÇA FEITA', 'Dê casa pras tarefas que ficaram soltas', 'mudanca', 1, 30], ['plan7', 'AS CARTAS APROVAM', 'Planeje o amanhã 7 vezes (BOA NOITE no PLANEJAR AMANHÃ)', 'planejados', 7, 120],
  ['nf1', 'FEIRA LIMPA', 'Esvazie a NOTA FISCAL', 'nfLimpa', 1, 20],
  ['done500', 'MÃO DE OBRA PESADA', 'Conclua 500 tarefas', 'done', 500, 500], ['done1000', 'MIL E UMA', 'Conclua 1.000 tarefas', 'done', 1000, 1000],
].map(([key, name, desc, metric, goal, xp]) => ({ key, name, desc, metric, goal, xp }));
/** números que as conquistas novas usam (nível, sequência, semana de ouro…) */
function extraMetrics(s) {
  const xpd = idx(s).xpByDay, weeks = {};
  for (const [d, x] of Object.entries(xpd)) { const w = weekStart(d); weeks[w] = (weeks[w] || 0) + x; }
  return {
    bestWeekXp: Math.max(0, ...Object.values(weeks)),
    missionWeeks: (s.core?.bonus || []).filter((b) => b.kind === 'missoes').length,
    petStage: s.core?.brasinha?.max || 0, // v7.3b: maior fase que a BRASINHA já alcançou
    pragaEarly: s.core?.praga?.early || 0, pragaCured: s.core?.praga?.cured || 0,
    focos: s.core?.stats?.foco || 0, revisoes: s.core?.stats?.revisao || 0, ritos: (s.core?.ritualLog || []).length + (s.quests?.tasks || []).filter((t) => t.cycle && t.cobra).reduce((a, t) => a + (t.rounds || []).length, 0), /* v12: + as rodadas dos rituais 🔁 */ mudanca: s.core?.stats?.mudanca || 0, planejados: s.core?.stats?.plan || 0, nfLimpa: s.core?.stats?.nf || 0,
    pragaExo: s.core?.praga?.exo || 0, antidoto: s.core?.lobo?.curas?.antidoto || 0, pragaGhosts: s.core?.praga?.ghosts || 0, pragaCalm: s.core?.praga?.start && !praga(s).list.length ? Math.max(0, diffDays(s.core.praga.lastSeen && s.core.praga.lastSeen > s.core.praga.start ? s.core.praga.lastSeen : s.core.praga.start, today())) : 0,
    ...(() => {
      const comps = idx(s).comps, closed = allBlocks(s).filter((b) => b.st === 'done' && !b.canceled), td = today();
      const lastHit = [...(s.core?.blow?.hits || [])].sort().at(-1) || s.core?.startDate || td;
      return {
        miniDone: comps.filter((x) => parse(x).mini).length, stepsDone: comps.filter((x) => parse(x).step).length,
        bossHalf: (s.quests?.bosses || []).filter((b) => b.st === 'done' || (bossHp(s, b)?.total && bossHp(s, b).pct <= 0.5)).length,
        gsClosed: closed.filter((b) => b.group === 'gs').length, blocksClosed: closed.length,
        reviewedNow: (s.quests?.blocks || []).filter((b) => b.st !== 'done' && reviewed(b)).length,
        windows: (s.core?.windows || []).length, trips: (s.core?.trips || []).length, cleanDays: Math.max(0, diffDays(lastHit, td)),
      };
    })(),
  };
}
/** v6: o "jogo" visto só a partir do começo do capítulo (pras conquistas recomeçarem sem apagar o histórico) */
export function seasonView(s) {
  const from = s.core?.season?.from;
  if (!from) return s;
  if (s._sv && s._sv.epoch === s._epoch) return s._sv.view;
  const keep = (d) => (d || '') >= from;
  const tasks = (s.quests?.tasks || []).map((t) => (t.st === 'done' && !keep(t.doneAt) ? null : t.rounds?.length ? { ...t, rounds: t.rounds.filter((r) => keep(r.doneAt)) } : t)).filter(Boolean);
  const view = {
    _epoch: s._epoch, arq: {},
    quests: { ...s.quests, tasks, blocks: (s.quests?.blocks || []).filter((b) => b.st !== 'done' || keep(b.doneAt)), bosses: (s.quests?.bosses || []).filter((b) => b.st !== 'done' || keep(b.doneAt)) },
    marks: { ...s.marks, days: Object.fromEntries(Object.entries(s.marks?.days || {}).filter(([d]) => keep(d))) },
    loja: { ...s.loja, purchases: (s.loja?.purchases || []).filter((p) => keep(p.date)), goldIn: (s.loja?.goldIn || []).filter((g) => keep(g.date)) },
    core: { ...s.core, achievements: s.core?.seasonAch || {}, seasonAch: {}, legacy: null, ladder: [], bonus: (s.core?.bonus || []).filter((b) => keep(b.date)), ritualLog: (s.core?.ritualLog || []).filter((r) => keep(r.date)),
      sundays: (s.core?.sundays || []).filter((x) => keep(x.date)), focus: (s.core?.focus || []).filter((f) => keep(f.date)), weeks: Object.fromEntries(Object.entries(s.core?.weeks || {}).filter(([w]) => keep(w))), season: null },
  };
  s._sv = { epoch: s._epoch, view };
  return view;
}
export function achievementList(s) {
  // v6 (1B): no capítulo novo as conquistas recomeçam: contam só o que aconteceu a partir dele e ficam em core.seasonAch
  const sv = seasonView(s), st = { ...stats(sv), ...extraMetrics(sv) }, got = (s.core?.season?.from ? s.core?.seasonAch : s.core?.achievements) || {};
  return ACHIEVEMENTS.map((a) => {
    const value = st[a.metric] || 0;
    return { ...a, value, pct: Math.min(1, value / a.goal), unlocked: !!got[a.key], date: got[a.key]?.date };
  });
}
/** conquistas que já bateram a meta mas ainda não foram registradas */
export const newAchievements = (s) => achievementList(s).filter((a) => !a.unlocked && a.value >= a.goal);
// ───────────────────────── DESAFIOS DA SEMANA ─────────────────────────
export const CHALLENGES = [
  { key: 'treino', icon: '💪', name: 'TREINOS', goal: 4, xp: 40 },
  { key: 'sono', icon: '😴', name: 'NOITES BOAS', goal: 5, xp: 30 },
  { key: 'casa', icon: '🧹', name: 'CASA', goal: 5, xp: 30 },
  { key: 'perfeito', icon: '🌟', name: 'DIAS PERFEITOS', goal: 1, xp: 30 },
  { key: 'prazo', icon: '⏰', name: 'SEMANA NO PRAZO', goal: 1, xp: 50 },
  { key: 'dieta', icon: '🍚', name: 'DIETA', goal: 4, xp: 30, from: '2026-11-30' }, // v10.7 (pedido do dono: 4 de cada lado); só vale da semana de 30/11 em diante (não muda semana fechada)
];
export function weekChallenges(s, ws, td = today()) {
  const days = range(ws, 7), end = days[6];
  const count = (h) => days.filter((d) => did(s, h, d)).length;
  const due = idx(s).tasks.filter((t) => t.due && t.due >= ws && t.due <= end && t.st !== 'cancel');
  const ok = due.filter((t) => t.st === 'done' && t.doneAt && t.doneAt <= t.due).length;
  const complete = td > end;
  const vals = {
    treino: count('treino'), sono: count('sono'), casa: count('casa'), dieta: count('dieta'),
    perfeito: days.filter((d) => isPerfect(s, d)).length,
    prazo: complete && due.length > 0 && ok === due.length ? 1 : 0,
  };
  const list = CHALLENGES.filter((c) => !c.from || ws >= c.from).map((c) => ({ ...c, value: vals[c.key], done: vals[c.key] >= c.goal }));
  if (!complete) {
    const p = list.find((c) => c.key === 'prazo');
    p.live = `${ok}/${due.length} no prazo`;
  }
  const n = list.filter((c) => c.done).length;
  return { list, n, legendary: complete && n === list.length, complete, dueTotal: due.length, dueOk: ok };
}
// ───────────────────────── ALERTAS ─────────────────────────
export function alerts(s, d = today()) {
  const out = [];
  const over = overdueTasks(s, d);
  if (over.length >= 3) out.push({ icon: '⏰', name: 'ATOLADO', desc: `${over.length} tarefas atrasadas: loja trancada até zerar (concluir ou remarcar).`, tone: 'bad' });
  const forgotten = over.filter((t) => diffDays(t.due, d) >= 7);
  if (forgotten.length) out.push({ icon: '🪰', name: 'ESQUECIDA', desc: `${forgotten.length} tarefa(s) atrasada(s) há 7+ dias. Resolva, quebre em pedaços ou remarque com honestidade.`, tone: 'bad' });
  const start = s.core?.startDate || d;
  if (diffDays(start, d) >= 5 && range(addDays(d, -4), 5).every((x) => !tasksDoneOn(s, x)))
    out.push({ icon: '🗿', name: 'ESTAGNADO', desc: '5 dias sem concluir nada. Pegue a menor subtarefa e faça 10 minutos.', tone: 'warn' });
  const miss = [...(s.core?.rituals || []).filter((r) => r.type === 'pessoa' && (ritualStatus(r, d).left ?? 0) <= -3).map((r) => r.name),
    ...(s.quests?.tasks || []).filter((t) => t.ritTipo === 'pessoa' && isOpen(t) && t.due && diffDays(t.due, d) >= 3).map((t) => String(t.text).replace(/\s*\(\d+\s*XP\)/i, ''))]; // v12: + os 🔁 de PESSOAS
  if (miss.length) out.push({ icon: '💔', name: 'SAUDADE', desc: `${miss.join(', ')}: atrasado há 3+ dias.`, tone: 'warn' });
  return out;
}
// ───────────────────────── v3: COMPANHEIRO (o aventureiro da fogueira) ─────────────────────────
export const TIERS = [[1, 'ANDARILHO'], [3, 'APRENDIZ'], [5, 'ARQUITETO'], [8, 'SÊNIOR'], [10, 'VETERANO'], [15, 'MESTRE'], [20, 'LENDA']];
export function companion(s, d = today(), hour = null) {
  const tot = totals(s), st = dayStatus(s, d), n = s.core?.habits?.length || 7;
  const energy = Math.round((countX(s, d) / n) * 100);
  const done = idx(s).doneByDay[d] || 0;
  let tier = 0;
  TIERS.forEach(([lv], i) => { if (tot.level >= lv) tier = i; });
  const asleep = hour == null ? bodyClock(s).key === 'sono' : hour >= 23 || hour < 6; // v5.14: dorme no SEU horário de dormir
  const mood = asleep ? 'dormindo' : st.has('envenenado') ? 'envenenado' : st.has('neblina') || st.has('fatigado') || st.has('preguica') ? 'cansado'
    : done >= 3 || isPerfect(s, d) ? 'feliz' : energy >= 50 ? 'bem' : 'parado';
  return { name: s.core?.companion?.name || 'PRIMO', tier, tierName: TIERS[tier][1], level: tot.level, mood, energy, done, chapter: s.core?.chapter?.n || 1 };
}
// ───────────────────────── v3.2: PROPOSTAS ─────────────────────────
/** boss do capítulo com vida em R$: cada gold que entra (sua metade) dá dano */
export function chapterBoss(s) {
  const ch = s.core?.chapter || {}, target = +ch.goal || 0;
  if (!target) return null;
  const since = ch.start || s.core?.startDate || '2000-01-01';
  // só o que você GUARDOU dá dano; retirada entra com valor negativo e devolve vida ao boss
  const moves = (s.core?.savings || []).filter((g) => g.date >= since);
  const got = Math.max(0, moves.reduce((a, g) => a + (+g.amount || 0), 0)), out = moves.reduce((a, g) => a + (g.amount < 0 ? -g.amount : 0), 0);
  return { label: ch.goalLabel || 'META DO CAPÍTULO', target, got, out, moves, left: Math.max(0, target - got), pct: Math.min(1, Math.max(0, 1 - got / target)) };
}
/** as 3 missões da semana (pedras grandes): cada uma x1,5; as 3 feitas = +100 XP e +1 🎟 */
export function weeklyMissions(s, d = today()) {
  const ws = weekStart(d), ids = s.core?.weekly?.[ws] || [];
  const all = allTasks(s), tasks = ids.map((id) => all.find((t) => t.id === id)).filter(Boolean);
  const done = tasks.filter((t) => t.st === 'done' || (t.rounds || []).length).length;
  return { ws, ids, tasks, done, complete: tasks.length === 3 && done === 3 };
}
export function weekBoss(s, d = today()) {
  const ws = weekStart(d), id = s.core?.wboss?.[ws], b = id ? (s.quests?.blocks || []).find((x) => x.id === id) : null;
  if (!b) return { ws, b: null };
  const items = (s.quests.tasks || []).filter((t) => t.block === b.id && t.st !== 'cancel'), done = items.filter((t) => t.st === 'done').length;
  const won = b.st === 'done' && !b.canceled && (b.doneAt || '') >= ws;
  return { ws, b, items: items.length, done, won, pct: items.length ? done / items.length : (won ? 1 : 0) };
}
/** o jogo pede descanso: 5 dias fortes seguidos (meta diária) e nenhum descanso nos últimos 5 dias */
export function restSuggest(s, d = today()) {
  const g = dailyGoal(s, d);
  const recent = (s.core?.rests || []).some((x) => x > addDays(d, -6));
  return g.streak >= 5 && !recent;
}
/** rotina ↔ tarefas: o que a ROTINA diz pra agora e uma tarefa que combina */
const SLOT_HINTS = [[/SOFTWARE|PROJETO/, (t, g) => g === 'tr' || g === 'bd'], [/ESTUD|CURSO|LEITURA/, (t, g) => g === 'bd' || t.area === 'depois' || t.area === 'sem'],
  [/LIMPAR|CASA/, (t) => parse(t).home], [/POSTAR|STORIES|REELS|FEED|YOUTUBE|GRAVAR|IG/, (t, g) => g === 'gs']];
export function routineNow(s, d = today(), hour = new Date().getHours()) {
  const r = s.core?.routine;
  if (!r?.plans?.length) return null;
  const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'], hh = String(hour).padStart(2, '0');
  const slot = r.plans[r.active || 0].grid[`${WD[weekday(d)]}|${hh}`];
  if (!slot) return null;
  const hint = SLOT_HINTS.find(([re]) => re.test(slot));
  const task = hint ? deadlineQueue(s, d).concat(openTasks(s)).find((t) => hint[1](t, groupOf(s, t))) : null;
  return { slot, hour: hh, task };
}
/** carta do capítulo: números do capítulo que terminou */
export function chapterStats(s, from, to = today()) {
  const comps = idx(s).comps.filter((c) => c.doneAt >= from && c.doneAt <= to);
  const gold = (s.loja?.goldIn || []).filter((g) => g.date >= from && g.date <= to).reduce((a, g) => a + (+g.amount || 0), 0);
  const habits = Object.entries(s.marks?.days || {}).filter(([d]) => d >= from && d <= to).reduce((a, [, v]) => a + Object.values(v.h || {}).filter((x) => x === 'x').length, 0);
  return { xp: xpBetween(s, from, to), tasks: comps.length, onTime: comps.filter((c) => c.onTime).length, gold, habits, level: totals(s).level };
}
