// AÇÕES — DIÁRIO e cantinhos: domingo, PRIMO, fogueira de foco, arquivo, peso, rascunho, listas rápidas.
import { S, deleteDocs } from '../store.js';
import * as R from '../rules.js';
import { uid, today, addDays, weekday } from '../util.js';
import { commit } from './nucleo.js';

/** v9.5: contadores das mecânicas novas (pras conquistas): foco, revisao, mudanca, plan, nf */
export const stat = (k, n = 1) => commit(['core'], () => { S.core.stats ||= {}; S.core.stats[k] = (S.core.stats[k] || 0) + n; }, { noUndo: true, quiet: true });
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
// ───────────────────────── PESO (REFLEXÃO) ─────────────────────────
export function saveWeight(date, kg) {
  const v = Math.round(+String(kg).replace(',', '.') * 10) / 10;
  if (!(v > 20 && v < 400)) return { error: 'Digite um peso válido (ex.: 78,4).' };
  return commit(['core'], () => { (S.core.weights ||= {})[date] = v; return { msg: `⚖ Peso de ${date.slice(8)}/${date.slice(5, 7)} anotado: ${String(v).replace('.', ',')} kg` }; });
}
export function deleteWeight(date) { return commit(['core'], () => { delete S.core.weights?.[date]; }); }
/** v5: o dono pediu pra apagar os dados antigos de PERGUNTA DO DIA e 3 MICRO-VITÓRIAS (os bônus de XP deles saem junto) */
export function cleanOld() {
  S.core.migrations ||= [];
  if (S.core.migrations.includes('v5-clean')) return false;
  delete S.core.journal; delete S.core.wins;
  S.core.bonus = (S.core.bonus || []).filter((b) => b.kind !== 'journal' && b.kind !== 'wins');
  if (S.core.bond?.last) { delete S.core.bond.last.journal; delete S.core.bond.last.wins; }
  S.core.migrations.push('v5-clean');
  return true;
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
// ───────────────────────── v12.2 💡 CAIXA DE ENTRADA DE IDEIAS (pedido do dono) ─────────────────────────
// Escreve a ideia na hora, sem dia nem lugar; no fim do dia a 📬 pede pra organizar (virar tarefa/bloco ou apagar). S.core.ideias = [{ id, text, at }]
export function addIdeia(text) {
  text = String(text || '').trim().slice(0, 300); if (!text) return;
  return commit(['core'], () => { (S.core.ideias ||= []).push({ id: uid('i'), text, at: today() }); return { msg: '💡 Ideia guardada na caixa de entrada. No fim do dia a gente organiza.' }; }, { label: 'ideia' });
}
export function delIdeia(id, quiet = false) {
  return commit(['core'], () => { S.core.ideias = (S.core.ideias || []).filter((x) => x.id !== id); return { msg: quiet ? null : '🗑 Ideia apagada. ↩ desfaz.' }; }, { label: 'apagar ideia' });
}
