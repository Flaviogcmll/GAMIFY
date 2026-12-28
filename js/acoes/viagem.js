// AÇÕES — VIAGEM/VISITAS e dia de descanso.
import { S } from '../store.js';
import * as R from '../rules.js';
import { uid, today, addDays, diffDays } from '../util.js';
import { touch, commit } from './nucleo.js';
import { maxOrd, normalizeText } from './tarefas.js';
import { avulsasBlock } from './blocos.js';

/** v13.4: as tarefas sugeridas na CHEGADA (VOLTEI e VIAJEI de/até). Dá pra desmarcar ou escrever outra na hora. */
export const CHEGADA = ['DESFAZER E GUARDAR AS MALAS', 'LAVAR A ROUPA DA VIAGEM', 'ORGANIZAR O APP (PÔR EM DIA)', 'RESPONDER MENSAGENS E PENDÊNCIAS QUE FICARAM', 'REVISAR AGENDA E PRAZOS DA SEMANA'];
/** cria as tarefas de chegada pra hoje, no 📥 AVULSAS da GERAL (toda tarefa mora num bloco). Chame DENTRO do commit, com o bloco já criado. */
function chegada(texts, bid, td) { let ord = maxOrd() + 1, made = 0; for (const raw of texts || []) { const text = normalizeText(raw); if (text) { S.quests.tasks.push({ id: uid('t'), area: 'imed', text: '✈ ' + text.replace(/^✈\s*/, ''), st: '', due: td, dueSet: td, created: td, ord: ord++, ...(bid ? { block: bid } : {}) }); made++; } } return made; }

// ───────────────────────── v2: SURVIVAL / ROTINA ─────────────────────────
/** 🏕 dia de descanso (viagem, doença): todos os hábitos viram folga, sem punição */
// ───────────────────────── VIAGEM / VISITAS ─────────────────────────
// core.trip = { from, until } enquanto você está fora; na volta vira um registro em core.trips = [{ from, to }].
// Nos dias fora: hábitos sem marca viram folga (–), a sequência da meta do dia não quebra e não há multa de atraso.
// Na volta: prazos que venceram durante a viagem andam o mesmo número de dias pra frente, sem custo.
/** marca como folga os hábitos sem marca, do início da viagem até `upTo`; devolve true se mudou algo */
export function fillTrip(upTo) {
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
  const bid = texts.length ? avulsasBlock('bd') : null;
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
    const made = chegada(texts, bid, td);
    return { trip: { days, moved, made }, msg: `🏠 De volta! ${days} dia(s) fora${moved ? ` · ${moved} prazo(s) empurrado(s) ${days} dia(s), sem custo` : ''}${made ? ` · ${made} tarefa(s) de volta criada(s)` : ''}.` };
  }, { label: 'volta da viagem' });
}
/** v10.24 (pedido do dono): VIAGEM QUE JÁ PASSOU, escolhida na BOAS-VINDAS (de/até). Faz tudo da volta de uma vez:
 *  os dias de/até viram folga nos hábitos, os prazos que venceram neles andam (até − de + 1) dias, sem custo, e fica no histórico core.trips */
export function pastTrip(from, to, texts = []) {
  const td = today();
  if (!from || !to || to < from || to >= td || from < addDays(td, -30) || R.tripNow(S)) return null;
  const days = diffDays(from, to) + 1, bid = texts.length ? avulsasBlock('bd') : null; // v13.4 (pedido do dono): VIAJEI também cria as tarefas de chegada
  return commit(['core', 'marks', 'quests'], () => {
    S.core.trip = { from, until: to };
    fillTrip(to);
    delete S.core.trip;
    let moved = 0;
    const nd = (d) => { let n = addDays(d, days); if (n < td) n = td; return n; };
    for (const t of S.quests.tasks) if (R.isOpen(t) && t.due && t.due >= from && t.due <= to) { t.due = nd(t.due); moved++; }
    for (const b of S.quests.blocks) if (b.st !== 'done' && b.due && b.due >= from && b.due <= to) b.due = nd(b.due);
    S.core.trips = [...(S.core.trips || []), { from, to }].slice(-20);
    const made = chegada(texts, bid, td);
    return { trip: { days, moved, made }, msg: `✈ Viagem de ${days} dia(s) anotada${moved ? ` · ${moved} prazo(s) andaram pra frente, sem custo` : ''}${made ? ` · ${made} tarefa(s) de chegada pra hoje` : ''}.` };
  }, { label: 'viagem que passou' });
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
