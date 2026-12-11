// AÇÕES — AGENDA, CAPÍTULO, AJUSTES (PERKS), presets, regras editáveis e novo jogo.
import { S } from '../store.js';
import * as R from '../rules.js';
import { uid, today, addDays, weekStart } from '../util.js';
import { commit } from './nucleo.js';
import { T, reschedBase, freeResched, useFree, bumpRs, chargeResched } from './tarefas.js';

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
export function setWeekly(ids, ws = weekStart(today())) {
  return commit(['core'], () => { S.core.weekly ||= {}; S.core.weekly[ws] = ids.slice(0, 3); for (const k of Object.keys(S.core.weekly)) if (k < addDays(today(), -60)) delete S.core.weekly[k]; });
}
export function updateMilestones(list) {
  commit(['core'], () => { S.core.milestones = list.filter(Boolean); });
}
/** v10.18 (pedido do dono) ▶ ESTOU RESOLVENDO: a tela vermelha e os sons da Praga somem por R.PRAGA_CALMA_MIN minutos (on = false: volta já) */
export function pragaResolvendo(on) {
  return commit(['core'], () => { const pv = (S.core.praga ||= {}); if (on) pv.calma = { until: Date.now() + R.PRAGA_CALMA_MIN * 60e3, n: (pv.calma?.n || 0) + 1 }; else delete pv.calma; }, { noUndo: true });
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
/** MIGRAÇÃO DO MÊS: marca o item como já visto neste mês (k = id da tarefa ou 'b:<id>') */
export function migraVisto(k, m = R.ym()) { return commit(['core'], () => { S.core.migra ||= {}; for (const key of Object.keys(S.core.migra)) if (key !== '_last' && key < R.addMes(m, -2)) delete S.core.migra[key]; (S.core.migra[m] ||= {})[k] = 1; }); }
export function migraFim(m = R.ym()) { return commit(['core'], () => { S.core.migra ||= {}; S.core.migra._last = m; }); }
