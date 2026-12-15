// REGRAS — A PRAGA (sopro do LAMBEHOMI), a BRASINHA, o LOBO e as moscas.
import { addDays, today, holidayName } from '../util.js';
import { waiting, listOf, cache, idx, findBlock, isOpen, openTasks, tripNow, tripDay, goalAt, neuroOn, moscaCfg, livre } from './base.js';
import { ritualStatus } from './rituais.js';

// ───────────────────────── A PRAGA = o SOPRO DO LAMBEHOMI (v6.5; v8 com os nomes da vFINAL) ─────────────────────────
// Cada tarefa é um TREM: TREM FEI (prazo longe) › TREM CUSTOSO (vence hoje ou amanhã) › estourou = Praga, 4 fases, 1 por dia de atraso:
// 1-3 TREM TRAPAIADO (os efeitos crescem por dentro: 2 = FOCO AGORA e PRIMO paranoico; 3 = faixa nas abas e janelas a cada 7 min)
// · 4 LAMBEHOMI (a tarefa apodreceu: tela vermelha e preta, a BRASINHA perde 1 fase, loja trancada). Castigos não somam (sem −XP).
// PRAGA = noiteN(s) ou mais no LAMBEHOMI ao mesmo tempo (o PRIMO com medo de verdade; o lobo rouba a BRASINHA).
// Cada atrasada tem a sua fase; o app mostra a PIOR. Feriado, dia de DESCANSO e VIAGEM não contam.
// Cura (BANHO DE SAL GROSSO): resolver, remarcar (custa o de sempre) ou cancelar. Limpar NÃO dá XP. Sem CORPO FECHADO e sem vacina.
export const PRAGA_POP_MS = 7 * 60e3;
export const PRAGA_NAMES = ['', 'TREM TRAPAIADO', 'TREM TRAPAIADO', 'TREM TRAPAIADO', 'LAMBEHOMI']; // v8: compare sempre pelo NÚMERO da fase, nunca pelo nome
/** v8: quantas tarefas no LAMBEHOMI ao mesmo tempo viram PRAGA. Ajustável em REGRAS → 🧠. */
export const NOITE_N = 3;
export const noiteN = (s) => Math.max(1, Math.min(10, Math.round(+(s.core?.settings?.neuro?.noiteN) || NOITE_N)));
export function praga(s, td = today()) {
  const c = cache(s), key = td + '|' + Math.floor(Date.now() / 60e3);
  if (c.praga?.key === key) return c.praga.v;
  const v = pragaCalc(s, td);
  c.praga = { key, v };
  return v;
}
function pragaCalc(s, td) {
  const none = { list: [], phase: 0, worst: null, mult: 1, n4: 0, noite: false };
  if (!neuroOn(s, 'praga') || tripNow(s)) return none;
  const pv = s.core?.praga || {};
  const rests = s.core?.rests || [];
  const born = pv.start || td; // anistia de estreia: nada conta antes do dia em que a Praga chegou
  const daysLate = (start) => { // start = 1º dia de atraso
    if (start < born) start = born;
    let n = 0;
    for (let d = start < addDays(td, -40) ? addDays(td, -40) : start; d <= td; d = addDays(d, 1)) {
      if (holidayName(d) || rests.includes(d) || tripDay(s, d)) continue;
      n++;
    }
    return n;
  };
  const list = [], podre = moscaCfg(s).podre;
  const add = (id, kind, text, start, extra = 0) => {
    const days = daysLate(start);
    if (start < born) start = born;
    const phase = days + extra > podre ? 4 : Math.min(3, Math.max(1, days + extra)); // v9: apodrece depois de `podre` dias (padrão 3)
    list.push({ id, kind, text, days: Math.max(1, days), phase });
  };
  for (const t of openTasks(s)) {
    if (!t.due || t.due >= td || waiting(s, t) || livre(t)) continue; // v12: 🔁 LIVRE não chama a Praga
    if (t.block && findBlock(s, t.block)?.color === 'black') continue;
    add(t.id, 'task', String(t.text).replace(/\s*\(\d+\s*XP\)/i, ''), addDays(t.due, 1), t.lambe ? 99 : 0); // v10.2: remarcada 4+ vezes (depois da v10.2) e atrasou = LAMBEHOMI na hora
    if (t.lambe) list[list.length - 1].marcada = true;
  }
  for (const r of s.core?.rituals || []) {
    const st = ritualStatus(r, td);
    if (st.left == null || st.left >= 0) continue;
    const push = ritPush(r); // v10.5 (pedido do dono): no ritual, adiamento e dia de atraso contam igual; somou 4 = LAMBEHOMI e PRAGA
    add(r.id, 'ritual', '🔁 ' + r.name, addDays(st.next, 1), push);
    if (list[list.length - 1].phase >= 4) list[list.length - 1].marcada = true;
  }
  if (!list.length) return none;
  list.sort((a, b) => b.phase - a.phase || b.days - a.days);
  const phase = list[0].phase;
  const n4 = list.filter((x) => x.phase >= 4).length;
  return { list, phase, worst: list[0], mult: 1, n4, noite: n4 >= noiteN(s) || list.some((x) => x.marcada || (x.kind === 'task' && x.days >= PRAGA_DIAS)) }; // v10.18: 5 dias de atraso também chamam a PRAGA // v7.3b: sem −10%/−20% de XP: o castigo é a BRASINHA perder fase (escolha do dono: castigos não somam). A loja ainda tranca no LAMBEHOMI.
}
// v10.18 (pedido do dono): "remarco a 5ª vez OU atraso 5 dias, a PRAGA vem, o LAMBEHOMI tá CHEGANDO e o PRIMO tem 1 DIA pra resolver os BO
// antes dele levar a BRASINHA". A BRASINHA só é roubada LOBO_PRAZO_MS depois que a PRAGA começou (core.brasinha.noiteAt; levou = já roubou).
export const PRAGA_DIAS = 5, LOBO_PRAZO_MS = 24 * 3600e3;
export function loboChega(s, now = Date.now()) {
  const b = s.core?.brasinha;
  if (!b?.noite || b.levou || !b.noiteAt || !praga(s).noite) return null;
  const at = b.noiteAt + LOBO_PRAZO_MS; return { at, left: Math.max(0, at - now) };
}
// v10.18 (pedido do dono): ▶ ESTOU RESOLVENDO: a tela vermelha e os sons saem por PRAGA_CALMA_MIN minutos (a Praga fica sutil); depois ela volta perguntando
export const PRAGA_CALMA_MIN = 60;
export const pragaCalma = (s, now = Date.now()) => +(s.core?.praga?.calma?.until || 0) > now;
export const pragaOf = (s, id) => praga(s).list.find((x) => x.id === id) || null;
/** v6.7: em que dia uma tarefa com prazo `due` chega na fase `phase` da Praga se ninguém fizer nada (feriado, descanso e viagem não contam).
 *  v7.0: phase = 1 é o dia em que ela vira TREM TRAPAIADO ("estourou"); o padrão (4) é o LAMBEHOMI. */
export function pragaDay(s, due, phase = 4) {
  if (!due) return null;
  const rests = s.core?.rests || [], born = s.core?.praga?.start || today();
  let d = due < born ? addDays(born, -1) : due, n = 0;
  const need = phase >= 4 ? moscaCfg(s).podre + 1 : phase; // v9: o LAMBEHOMI chega depois de `podre` dias (REGRAS → 🧠)
  for (let i = 0; i < 40 && n < need; i++) { d = addDays(d, 1); if (!holidayName(d) && !rests.includes(d) && !tripDay(s, d)) n++; }
  return d;
}
/** v6.7: cenários assombrados que já existem (o dono gera no Higgsfield, #101). Nome da aba → assets/topo/<aba>-praga.webp */
export const PRAGA_TOPOS = [];
/** v6.7: onde a tarefa infectada está (pra mosca guiar): 'listas' (área) ou a janela do bloco */
export function pragaWhere(s, id) {
  const t = (s.quests?.tasks || []).find((x) => x.id === id);
  if (!t) return null;
  if (!t.block) return { tab: 'listas', area: listOf(t, today()) || t.area };
  const b = findBlock(s, t.block);
  if (!b) return { tab: 'listas' };
  const boss = (s.quests?.bosses || []).some((x) => x.block === b.id);
  return { tab: boss ? 'boss' : b.win ? 'w:' + b.win : b.group, block: b.id };
}
// ───────────────────────── v7.3b: a BRASINHA (pintinho vermelho de fênix) e o CALOR 🔥 ─────────────────────────
// Cada tarefa é um TREM atrás da BRASINHA. Ela cresce com o CALOR: tarefa feita NO PRAZO esquenta, dia na meta esquenta mais
// (e a sequência mais ainda), tarefa feita atrasada esfria. O dia é fechado na virada (o crescimento aparece de manhã).
// Perde 1 fase por TREM que chega no LAMBEHOMI (nunca abaixo de PINTINHO) e só vira OVO na PRAGA (o lobo rouba). Os números ficam aqui pra ajustar.
export const BRAS_NAMES = ['OVO', 'PINTINHO', 'CRISTA DE FOGO', 'PÁSSARO DE FOGO', 'FÊNIX'];
export const BRAS_FRAME = [0, 1, 3, 6, 7]; // quadro da arte de 8 quadros (até chegar a arte nova da BRASINHA)
export const BRAS_NEED = [15, 45, 80, 110]; // calor pra sair de cada fase: ~1 mês do OVO à FÊNIX num ritmo bom (escolha do dono)
export const CAL = { task: 1, goal: 3, streak: 1, streakMax: 4, late: 1 };
/** o calor que um dia rendeu (viagem não conta: o jogo está congelado) */
export function calorOfDay(s, d) {
  if (tripDay(s, d)) return { gain: 0, onTime: 0, late: 0, met: false, streak: 0 };
  const ix = idx(s), onTime = ix.onTimeByDay[d] || 0, late = ix.lateByDay[d] || 0, met = (ix.xpByDay[d] || 0) >= goalAt(s, d);
  let streak = 0;
  for (let x = d, i = 0; i < 30 && (ix.xpByDay[x] || 0) >= goalAt(s, x); x = addDays(x, -1), i++) streak++;
  const gain = onTime * CAL.task + (met ? CAL.goal + Math.min(CAL.streakMax, Math.max(0, streak - 1)) * CAL.streak : 0) - late * CAL.late;
  return { gain, onTime, late, met, streak };
}
/** o que a tela mostra: fase, nome, calor guardado + o de hoje (ainda não fechado), quanto falta */
export function brasinha(s, td = today()) {
  const b = s.core?.brasinha || { stage: 1, calor: 0 }, stage = Math.max(0, Math.min(4, b.stage | 0));
  const hoje = calorOfDay(s, td).gain, need = BRAS_NEED[stage] || 0, cal = Math.max(0, (b.calor || 0) + hoje);
  return { stage, frame: BRAS_FRAME[stage], name: BRAS_NAMES[stage], calor: b.calor || 0, hoje, need, pct: need ? Math.min(1, cal / need) : 1, left: need ? Math.max(0, need - cal) : 0, max: stage >= 4, egg: stage === 0 };
}
/** v8: que tipo de TREM cada tarefa é (só nome da história; a lista continua dizendo "tarefa").
 *  TREM FEI (prazo longe) › TREM CUSTOSO (vence hoje ou amanhã) › TREM TRAPAIADO (estourou, até `podre` dias) › LAMBEHOMI (apodreceu).
 *  Tarefa de BOSS segue a mesma escada com o selo 👹 (boss: true). moscas = quantas moscas a tarefa já atrai. */
export function tremOf(s, t, td = today()) {
  // v10.2 (pedido do dono: "no MEU DIA só aparece TREM CUSTOSO, o TREM FEI devia aparecer mais"): o TREM agora é pelas REMARCAÇÕES,
  // igual às moscas: 0 = TREM FEI (o básico) · 1 ou 2 = TREM CUSTOSO · 3 = TREM TRAPAIADO · 4 ou mais = LAMBEHOMI à espreita
  // (se ela passar do prazo, vem a PRAGA e ele rouba a BRASINHA). Atrasada continua subindo pela Praga (fases 1-3 TRAPAIADO, 4 LAMBEHOMI).
  if (!t || !isOpen(t)) return null;
  const b = t.block && findBlock(s, t.block), boss = !!(b && (s.quests?.bosses || []).some((x) => x.block === b.id));
  const pg = pragaOf(s, t.id), rs = t.rs || 0;
  if (pg) return { k: 'praga', name: PRAGA_NAMES[pg.phase], phase: pg.phase, boss, moscas: pg.phase >= 4 ? 'aur' : 3, aureola: pg.phase >= 4, nivel: pg.phase >= 4 ? 4 : 3 };
  if (t.lambe) return { k: 'lambe', name: 'LAMBEHOMI À ESPREITA', boss, moscas: 'aur', aureola: true, nivel: 4 };
  if (rs >= 3) return { k: 'trapaiado', name: 'TREM TRAPAIADO', boss, moscas: 3, nivel: 3 };
  if (rs >= 1) return { k: 'custoso', name: 'TREM CUSTOSO', boss, moscas: rs, nivel: 2 };
  return { k: 'fei', name: 'TREM FEI', boss, moscas: 0, nivel: 1 };
}
/** v10.2: na 4ª remarcação a tarefa fica marcada pelo LAMBEHOMI: se ela atrasar, é PRAGA na hora (a BRASINHA corre risco) */
export const LAMBE_RS = 5; // v10.14 (pedido do dono): era 4
/** v9: as moscas de uma tarefa pra tela: n (0, 1, 2, 3 ou 'aur') e a legenda. Tarefa sem prazo, feita ou esperando alguém não tem mosca. */
export function moscasOf(s, t, td = today()) {
  // v9.5 (pedido do dono): as moscas contam quantas vezes a tarefa foi REMARCADA (1, 2, 3+). A pressa agora é a COR (sai do prazo).
  // A auréola do LAMBEHOMI continua: tarefa apodrecida (passou de `podre` dias de atraso).
  if (!t || !isOpen(t) || waiting(s, t)) return { n: 0, title: '' };
  const pg = neuroOn(s, 'praga') ? pragaOf(s, t.id) : null;
  if (pg && pg.phase >= 4) return { n: 'aur', title: `🪰 LAMBEHOMI: apodreceu (${pg.days} dias de atraso). Onde tem mosca, tem coisa podre.` };
  if (t.lambe) return { n: 'aur', title: `🪰 LAMBEHOMI À ESPREITA: remarcada ${t.rs} vezes. Se passar do prazo de novo, vem a PRAGA e ele rouba a BRASINHA.` };
  const n = Math.min(3, t.rs || 0);
  return n ? { n, title: `🪰 Remarcada ${t.rs} vez${t.rs > 1 ? 'es' : ''}: cada remarcação junta uma mosca${t.rs >= 3 ? ' (travou: pra empurrar de novo precisa de time box)' : ''}.` } : { n: 0, title: '' };
}
/** v9.5: as moscas de um ritual (quantas vezes você empurrou o dia dele; zera quando faz) */
/** v10.5: adiamentos do ritual que contam pro LAMBEHOMI (os de antes da v10.5 ficaram de fora: anistia em r.lambeBase) */
export const ritPush = (r) => Math.max(0, (r?.rs || 0) - (r?.lambeBase || 0));
export const moscasRit = (r) => { if (ritPush(r) >= LAMBE_RS) return { n: 'aur', title: `🪰 LAMBEHOMI À ESPREITA: ritual empurrado ${r.rs} vezes. Se atrasar, vem a PRAGA.` }; const n = Math.min(3, r?.rs || 0); return n ? { n, title: `🪰 Ritual empurrado ${r.rs} vez${r.rs > 1 ? 'es' : ''}: cada adiamento conta como um dia de atraso` } : { n: 0, title: '' }; };
// ───────────────────────── v8: o LOBO (GUARANÁ ⇄ LAMBEHOMI, o mesmo bicho em dois estados) ─────────────────────────
// O ciclo infinito, como a lua: GUARANÁ calmo (tudo em dia) → emburrado/isolado (existe TREM TRAPAIADO: é o aviso)
// → LAMBEHOMI (1 tarefa apodreceu, passou de `podre` dias, padrão 3). Ele volta a ser GUARANÁ de dois jeitos:
//   1) PRAGA: rouba a BRASINHA, a chama dela o cura, ela vira OVO e a MEGG DE FÁTIMA choca de novo
//      (se a BRASINHA já é OVO, não tem o que roubar: ele continua LAMBEHOMI);
//   2) ANTÍDOTO: todas as atrasadas resolvidas → a CAJULINA e a EVE LÃ acham o antídoto, a BRASINHA fica (sem XP).
// TRÉGUA: depois de qualquer cura ele fica GUARANÁ até o fim do dia seguinte. Dados: core.lobo = { st, since, tregua, curas: { noite, antidoto }, hist[] }.
// As mudanças ficam em actions.js (loboTick, no commit e ao abrir); aqui só a leitura (o estado de AGORA, mesmo antes do próximo commit).
export const LOBO_STATES = {
  calmo: { ico: '🥭', name: 'GUARANÁ', sub: 'chupando manga', tip: 'Tudo em dia. O GUARANÁ tá na dele: solitário, cheirando o chão, chupando manga.' },
  tregua: { ico: '🥭', name: 'GUARANÁ', sub: 'de trégua', tip: 'Acabou de se curar: fica GUARANÁ até o fim de amanhã, aconteça o que acontecer.' },
  emburrado: { ico: '😒', name: 'GUARANÁ', sub: 'emburrado, se isolando', tip: 'Tem TREM TRAPAIADO. Ele tá se isolando e a raiva tá voltando. Se uma tarefa apodrecer, ele vira LAMBEHOMI.' },
  lambehomi: { ico: '🐺', name: 'LAMBEHOMI', sub: 'à solta', tip: 'A raiva tomou conta. Resolva TODAS as atrasadas e a CAJULINA e a EVE LÃ acham o ANTÍDOTO. Se chegar a PRAGA, ele rouba a BRASINHA.' },
};
export function lobo(s, td = today()) {
  const L = s.core?.lobo || { st: 'guarana' }, pg = praga(s, td);
  const tregua = !!(L.tregua && L.tregua >= td);
  let st = L.st === 'lambehomi' ? 'lambehomi' : 'guarana';
  if (st === 'guarana' && !tregua && pg.n4 >= 1) st = 'lambehomi'; // vira na hora em que a tarefa apodrece (o tick grava depois)
  const mood = st === 'lambehomi' ? 'lambehomi' : tregua ? 'tregua' : pg.phase >= 1 ? 'emburrado' : 'calmo';
  return { st, mood, tregua, ...LOBO_STATES[mood], curas: L.curas || { noite: 0, antidoto: 0 }, since: L.since || null, on: neuroOn(s, 'praga') };
}
/** v8: 🪰 MOSCA MORTA. Bloco ou tarefa PARADO (cor preta) fica parado até o dono mudar, mas o PRIMO lembra dele
 *  na entrevista do dia a cada MOSCA_DIAS (core.moscaMorta = { id: último lembrete }). Pedido do dono: o parado sumia de todo aviso. */
export const MOSCA_DIAS = 7;
export function moscaMorta(s, td = today()) {
  const seen = s.core?.moscaMorta || {}, due = (id) => !seen[id] || seen[id] <= addDays(td, -MOSCA_DIAS);
  const blocks = (s.quests?.blocks || []).filter((b) => b.color === 'black' && b.st !== 'done' && due(b.id)).map((b) => ({ id: b.id, kind: 'block', text: b.title, last: seen[b.id] || null }));
  const tasks = openTasks(s).filter((t) => t.color === 'black' && !(t.block && findBlock(s, t.block)?.color === 'black') && due(t.id)).map((t) => ({ id: t.id, kind: 'task', text: t.text, last: seen[t.id] || null }));
  return [...blocks, ...tasks];
}
