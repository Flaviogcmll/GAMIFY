// REGRAS — HÁBITOS: marcas, sequências, evento/oferta do dia, STATUS DO DIA (buffs e debuffs) e a escada do esforço.
import { addDays, diffDays, weekday, weekStart, range, hash, today } from '../util.js';
import { C, cache, idx, tasksDoneOn, openTasks, dailyGoal } from './base.js';
import { praga } from './praga.js';

// ───────────────────────── HÁBITOS ─────────────────────────
const marksOf = (s, d) => s.marks?.days?.[d]?.h || {};
export const habitIds = (s) => (s.core?.habits || []).map((h) => h.id);
/** dia registrado = pelo menos um hábito marcado (x ou -). Dia todo em branco não pune. */
export const registered = (s, d) => habitIds(s).some((h) => marksOf(s, d)[h]);
export const did = (s, h, d) => marksOf(s, d)[h] === 'x';
export const countX = (s, d) => habitIds(s).filter((h) => did(s, h, d)).length;
/** falhou = dia registrado, hábito em branco. Sábado blindado: falha não conta. */
export const failed = (s, h, d) => weekday(d) !== 6 && registered(s, d) && !marksOf(s, d)[h];
/** 🛡 a 1ª falha da semana (seg-dom) de cada hábito é perdoada (combo e debuff) */
export function forgiven(s, h, d) {
  if (!failed(s, h, d)) return false;
  const ws = weekStart(d);
  for (let x = ws; x < d; x = addDays(x, 1)) if (failed(s, h, x)) return false;
  return true;
}
export const failedCounted = (s, h, d) => failed(s, h, d) && !forgiven(s, h, d);
export function totalX(s, h, upTo = null) {
  let n = 0;
  for (const [d, v] of Object.entries(s.marks?.days || {})) if ((!upTo || d <= upTo) && v.h?.[h] === 'x') n++;
  return n;
}
/** sequência (🔥) do hábito até o dia d (se d ainda não foi marcado, conta até ontem) */
export function streak(s, h, d = today()) {
  const c = cache(s), key = h + '|' + d;
  if (c.streak[key]) return c.streak[key];
  const start = s.core?.startDate || '2000-01-01';
  // v9.7 (pesquisa L, escolha D do dono) NUNCA DUAS SEGUIDAS: uma falta sozinha vira COSTURA 🧵 (a sequência continua e o
  // multiplicador desce um degrau por costura dos últimos 7 dias); só duas faltas seguidas quebram. Faltar uma vez não atrapalha
  // formar hábito (Lally 2010); quebrar tudo de uma vez é o que dá o "já era, que se dane".
  let n = 0, x = d, lastFail = false, lf = d, cost = 0, cost7 = 0;
  if (!marksOf(s, d)[h]) x = addDays(d, -1);
  for (let guard = 0; guard < 800 && x >= start; guard++, x = addDays(x, -1)) {
    const m = marksOf(s, x)[h];
    if (m === 'x') { n++; lastFail = false; continue; }
    if (m === '-' || !registered(s, x) || !failed(s, h, x)) continue;
    const fz = forgiven(s, h, x); // 🛡 a 1ª falta da semana é perdoada: não baixa o bônus, mas conta pra "duas seguidas"
    if (lastFail) { if (lastFail === 'c') { cost--; if (diffDays(lf, d) <= 7) cost7--; } break; } // 2ª falta seguida: quebra aqui (a 1ª deixa de ser costura)
    lastFail = fz ? 'p' : 'c'; lf = x;
    if (!fz) { cost++; if (diffDays(x, d) <= 7) cost7++; }
  }
  if (!n) cost = cost7 = 0; // sem nenhum ✓ não há o que costurar
  const total = totalX(s, h, d);
  const forged = total >= C.FORGE;
  const step = Math.max(0, (n >= 14 ? 2 : n >= 7 ? 1 : 0) - cost7);
  let mult = [1, 1.5, 2][step];
  if (forged) mult = Math.max(mult, 1.5);
  return (c.streak[key] = { streak: n, total, forged, mult, cost, cost7 });
}
/** recorde: a maior sequência que o hábito já teve (mesma regra da sequência atual: folga, sábado e falha perdoada não quebram) */
export function bestStreak(s, h, d = today()) {
  const c = cache(s), key = 'best|' + h + '|' + d;
  if (c.streak[key] != null) return c.streak[key];
  let n = 0, best = 0, fail = false; // v9.7: mesma regra do NUNCA DUAS SEGUIDAS (uma falta costura, duas seguidas zeram)
  for (let x = s.core?.startDate || d, guard = 0; x <= d && guard < 4000; guard++, x = addDays(x, 1)) {
    const m = marksOf(s, x)[h];
    if (m === 'x') { n++; fail = false; if (n > best) best = n; }
    else if (m === '-' || !registered(s, x) || !failed(s, h, x)) continue;
    else if (fail) n = 0; else fail = true;
  }
  return (c.streak[key] = Math.max(best, streak(s, h, d).streak));
}
export function isPerfect(s, d) {
  const ids = habitIds(s);
  if (!ids.length) return false;
  const m = marksOf(s, d);
  const blanks = ids.filter((h) => !m[h]).length;
  return blanks === 0 && countX(s, d) >= ids.length - 2;
}
export function habitXpForDay(s, d) {
  const st = dayStatus(s, d), ev = eventOfDay(s, d);
  let sum = 0;
  for (const h of habitIds(s)) {
    if (!did(s, h, d)) continue;
    const sk = streak(s, h, d);
    let x = C.HABIT_XP * sk.mult;
    if (sk.forged) x *= 0.5; // v9.5 (PDF de gamificação: hábito formado fica insensível à recompensa): FORJADO vale a metade, vira peça de coleção
    if (ev?.type === 'habit' && ev.habit === h) x *= 3;
    sum += x;
  }
  sum *= st.habitMult;
  if (isPerfect(s, d)) sum *= 2;
  if (did(s, 'rd', d)) sum += C.RD_XP;
  return Math.round(sum);
}
// ───────────────────────── EVENTO DO DIA / OFERTA ─────────────────────────
const HABIT_EVENT_NAMES = {
  noph: 'MONGE', selfcare: 'ESPELHO', treino: 'GLADIADOR', dieta: 'BANQUETE',
  suplementos: 'ALQUIMISTA', sono: 'SONHADOR', casa: 'FAXINA', bullet: 'ESCRIBA', leitura: 'LEITOR',
};
export function eventOfDay(s, d) {
  const c = cache(s);
  if (c.event[d] !== undefined) return c.event[d];
  const habits = s.core?.habits || [];
  const pool = [
    ...habits.map((h) => ({ type: 'habit', habit: h.id, icon: h.icon,
      name: `${HABIT_EVENT_NAMES[h.id] || 'BÔNUS'} · ${h.name}`, desc: `${h.icon} ${h.name} vale x3 hoje` })),
    { type: 'happy', icon: '🍺', name: 'HAPPY HOUR', desc: 'ALQUIMISTA pela metade do preço hoje' },
    { type: 'star', icon: '⭐', name: 'DIA DO CORAJOSO', desc: 'Tarefas ⭐ valem x3 (em vez de x2)' },
    { type: 'money', icon: '💰', name: 'DIA DO OURO', desc: 'Bônus 💰 vale x2 (em vez de x1,5)' },
    { type: 'early', icon: '🐦', name: 'MADRUGADOR', desc: 'Tarefa antecipada vale x3 (em vez de x2)' },
    { type: 'mini', icon: '⚔', name: 'CAÇADOR', desc: 'Mini-boss ⚔ vale o dobro hoje' },
  ];
  return (c.event[d] = pool.length ? pool[hash('evt' + d) % pool.length] : null);
}
/** v4: a oferta do dia (-30%) é escolhida pelo seu contexto (cansaço, meta batida, dinheiro, dia da semana…) */
const REST = /SONECA|BANHO|DORMIR|FOLGA|TARDE LIVRE/, FUN = /JOGO|EPIS[OÓ]DIO|S[EÉ]RIE|FILME|SCROLL|AULA/, TREAT = /SOBREMESA|DELIVERY|DOCE|LANCHE|PIZZA/;
export function offerPick(s, d) {
  const c = cache(s);
  if (c.offer?.[d]) return c.offer[d];
  const items = (s.loja?.taverna || []).filter((i) => !/ANT[IÍ]DOTO/i.test(i.name));
  if (!items.length) return (c.offer ||= {})[d] = { item: null, why: '' };
  const st = dayStatus(s, d), wd = weekday(d), g = dailyGoal(s, d), done = tasksDoneOn(s, d);
  const sc = items.map((it) => {
    let v = (hash('offer' + d + it.id) % 1000) / 1000, why = 'sorteio do dia';
    const bump = (n, w) => { if (n > 0 && n >= v) { why = w; } v += n; };
    if ((st.has('fatigado') || st.has('neblina') || st.has('cansado')) && REST.test(it.name)) bump(2, 'você está cansado: descanso em oferta');
    if ((wd === 0 || wd === 6) && FUN.test(it.name)) bump(1, 'é fim de semana: lazer em oferta');
    if (g.today >= g.goal && (TREAT.test(it.name) || (FUN.test(it.name) && it.xp <= 160))) bump(1.6, 'você bateu a meta de hoje: mimo em oferta');
    if ((st.has('poupador') || st.has('noazul') || st.has('lenda')) && it.xp >= 250) bump(1.2, 'fase boa: um prêmio grande em oferta');
    if (st.has('procrastinacao') && it.xp < 80) bump(1.2, 'pra tirar você do lugar: algo leve em oferta');
    if (st.has('procrastinacao') && FUN.test(it.name) && it.xp >= 100) v -= 2;
    if (!done && it.xp >= 300) v -= 0.8;
    return { it, v, why };
  }).sort((a, z) => z.v - a.v)[0];
  return ((c.offer ||= {})[d] = { item: sc.it, why: sc.why });
}
export const offerOfDay = (s, d) => offerPick(s, d).item;
export const offerWhy = (s, d) => offerPick(s, d).why;
// ───────────────────────── STATUS DO DIA (buffs e debuffs) ─────────────────────────
const isAntidote = (p) => /ANT[IÍ]DOTO/i.test(p.item || '');
const antidoteOn = (s, d) => (s.loja?.purchases || []).some((p) => p.date === d && isAntidote(p));
export function lastSunday(s, d) {
  const list = (s.core?.sundays || []).filter((x) => x.date <= d && diffDays(x.date, d) < 7);
  if (!list.length) return null;
  const sun = list.sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const vals = Object.values(sun.notes || {}).map(Number).filter((n) => !isNaN(n));
  return { ...sun, avg: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null };
}
/** 💥 PRAZOS ESTOURADOS: cada tarefa que passa do prazo aberta conta 1 (contado ao abrir o app, core.blow = { n, hits }).
 *  A cada BLOW_EVERY, a loja fica BLOW_MULT mais cara por BLOW_DAYS dias. Viagem não conta. */
export const BLOW_EVERY = 5, BLOW_DAYS = 3, BLOW_MULT = 1.2;
export const STATUS_INFO = {
  envenenado: { icon: '☠', name: 'ENVENENADO', kind: 'debuff', desc: 'Falhou o NO PH: ALQUIMISTA x2 por 48h.', cure: '⚔ Redenção ou ANTÍDOTO.' },
  neblina: { icon: '🌫', name: 'NEBLINA', kind: 'debuff', desc: '2 dias sem treino: hábitos -50%.', cure: 'Treinar hoje, ⚔ redenção ou ANTÍDOTO.' },
  fatigado: { icon: '😵', name: 'FATIGADO', kind: 'debuff', desc: '2 noites ruins: multa x2 na loja.', cure: '1 noite boa (😴 hoje) ou ANTÍDOTO.' },
  sobrecarga: { icon: '🧱', name: 'SOBRECARGA', kind: 'debuff', desc: '3 dias sem 🧹 CASA: TRABALHO perde o bônus 💰.', cure: 'Fazer 🧹 CASA hoje.' },
  ressaca: { icon: '🍺', name: 'RESSACA', kind: 'debuff', desc: '3+ compras na ALQUIMISTA ontem: hábitos -25% hoje.', cure: 'Passa amanhã.' },
  procrastinacao: { icon: '🐌', name: 'PROCRASTINAÇÃO', kind: 'debuff', desc: '2 dias sem concluir tarefa: ALQUIMISTA x1,5.', cure: 'Concluir 1 tarefa hoje.' },
  preguica: { icon: '🦥', name: 'PREGUIÇA', kind: 'debuff', desc: '3 dias com menos de 3 hábitos: hábitos -30%.', cure: 'Fazer 5+ hábitos hoje.' },
  cansado: { icon: '😩', name: 'CANSADO', kind: 'debuff', desc: 'Média do baú de domingo < 5: hábitos -10%.', cure: '2 noites boas seguidas.' },
  inspirado: { icon: '✨', name: 'INSPIRADO', kind: 'buff', desc: 'Média do baú de domingo ≥ 8: hábitos +20% na semana.' },
  embalo: { icon: '🚀', name: 'EMBALO', kind: 'buff', desc: '5+ tarefas concluídas ontem: hábitos +20% hoje.' },
  maquina: { icon: '🦾', name: 'MÁQUINA', kind: 'buff', desc: '4+ treinos nos últimos 7 dias: hábitos +15%.' },
  zen: { icon: '🧘', name: 'ZEN', kind: 'buff', desc: '7 noites boas seguidas e nenhum ☠ na semana: ALQUIMISTA -20%.' },
  lenda: { icon: '👑', name: 'LENDA DA SEMANA', kind: 'buff', desc: 'Semana passada foi LENDÁRIA: hábitos +25%.' },
  sabado: { icon: '🛡', name: 'SÁBADO BLINDADO', kind: 'buff', desc: 'Falha hoje não conta. Hábitos +50%.' },
  descansado: { icon: '🏕', name: 'DESCANSADO', kind: 'buff', desc: 'Ontem foi dia de descanso: hábitos +20% hoje.' },
  // v4: o jogo reage ao seu momento (vila, foco, dinheiro, diário)
  poupador: { icon: '🏦', name: 'POUPADOR', kind: 'buff', desc: 'Você guardou dinheiro (💰 GUARDEI) nos últimos 7 dias: ALQUIMISTA -10%.' },
  focado: { icon: '🎯', name: 'FOCADO', kind: 'buff', desc: '3+ fogueiras de foco na semana: tarefas +10% XP.' },
  cronista: { icon: '📔', name: 'CRONISTA', kind: 'buff', desc: 'Diário respondido 3 dias seguidos: tarefas +5% XP.' },
  emchama: { icon: '🔥', name: 'EM CHAMA', kind: 'buff', desc: '3+ dias seguidos batendo a meta diária: tarefas +10% XP.' },
  noazul: { icon: '💙', name: 'NO AZUL', kind: 'buff', desc: 'O último mês fechou com sobra (planilha de gastos): ALQUIMISTA -10%.' },
  disperso: { icon: '🌀', name: 'DISPERSO', kind: 'debuff', desc: '4+ tarefas ▶ FAZENDO ao mesmo tempo: tarefas -10% XP.', cure: 'Conclua ou pause até sobrarem 3.' },
  estourado: { icon: '💥', name: 'CASTIGO', kind: 'debuff', desc: `${BLOW_EVERY} prazos estourados: loja ${Math.round((BLOW_MULT - 1) * 100)}% mais cara por ${BLOW_DAYS} dias.`, cure: 'Passa sozinho. Pra não voltar: prazo realista e DISTRIBUIR.' },
  devendo: { icon: '💸', name: 'DEVENDO', kind: 'debuff', desc: '2+ compras "fiz sem comprar" na semana: ALQUIMISTA x1,25.', cure: 'Compre ANTES de aproveitar por 7 dias.' },
  vazando: { icon: '🕳', name: 'VAZANDO', kind: 'debuff', desc: 'Mês passado: besteira acima de 40% ou crédito acima de 70% do gasto (planilha): ALQUIMISTA x1,15.', cure: 'Passa quando o mês virar com números melhores.' },
  // v6.7: A PRAGA no STATUS DO DIA (o castigo de XP já vem do praga(); aqui é pra explicar ao tocar)
  // v8: a Praga é o SOPRO DO LAMBEHOMI contra a casa do PRIMO. Ele quase nunca tem medo: fica PARANOICO. Medo de verdade só na PRAGA.
  paranoico: { icon: '👀', name: 'PARANOICO', kind: 'debuff', desc: 'Tem TREM TRAPAIADO rondando: uma tarefa ou ritual estourou o prazo. Ela vira o FOCO AGORA e o PRIMO fica desconfiado, olhando de lado.', cure: '🧂 BANHO DE SAL GROSSO: resolva a tarefa (ou remarque com motivo, ou cancele). Siga a mosca: ela pousa onde o trem está.' },
  trapaiado: { icon: '🪰', name: 'TREM TRAPAIADO', kind: 'debuff', desc: 'O TREM TRAPAIADO tá soltando chorume e chamando mosca. A faixa ERRO NA FITA aparece em todas as abas e a janela pula a cada 7 min. Se ficar, a tarefa apodrece: vira LAMBEHOMI e a BRASINHA perde uma fase.', cure: '🧂 BANHO DE SAL GROSSO na tarefa que a mosca mostra.' },
  lambehomi: { icon: '🐺', name: 'LAMBEHOMI', kind: 'debuff', desc: 'Uma tarefa apodreceu (passou dos dias de TREM TRAPAIADO, padrão 3) e o GUARANÁ virou LAMBEHOMI: ele sopra a casa, a BRASINHA perde uma fase, a loja tranca e a tela fica vermelha e preta.', cure: '🧂 BANHO DE SAL GROSSO. Resolvendo TODAS as atrasadas, a CAJULINA e a EVE LÃ acham o ANTÍDOTO e ele volta a ser GUARANÁ (sem XP: ninguém fabrica Praga pra ganhar ponto).' },
  noitedisgrama: { icon: '🌕', name: 'PRAGA', kind: 'debuff', desc: 'Tarefas demais no LAMBEHOMI ao mesmo tempo: a noite fica vermelha, três lobisomens nos morros, a tela treme. É a única hora em que o PRIMO tem medo de verdade. O LAMBEHOMI rouba a BRASINHA: a chama dela cura ele (volta a ser GUARANÁ), ela vira OVO e a MEGG DE FÁTIMA choca de novo.', cure: '🧂 BANHO DE SAL GROSSO até ficar abaixo do limite (PERKS → 🧠).' },
};
export function dayStatus(s, d) {
  const c = cache(s);
  if (c.status[d]) return c.status[d];
  const list = [];
  const add = (key, fx = {}) => list.push({ key, ...STATUS_INFO[key], ...fx });
  const y1 = addDays(d, -1), y2 = addDays(d, -2), y3 = addDays(d, -3);
  const fc = (h, x) => failedCounted(s, h, x);
  const start = s.core?.startDate || '2000-01-01';
  const ids = habitIds(s);

  if (ids.includes('noph')) {
    const fail = [y1, y2].find((x) => fc('noph', x));
    if (fail) {
      let cured = false;
      for (let x = fail; x <= d; x = addDays(x, 1)) if (did(s, 'rd', x) || antidoteOn(s, x)) cured = true;
      if (!cured) add('envenenado', { shop: 2 });
    }
  }
  if (ids.includes('treino') && fc('treino', y1) && fc('treino', y2) && !(did(s, 'treino', d) || did(s, 'rd', d) || antidoteOn(s, d)))
    add('neblina', { habit: -50 });
  if (ids.includes('sono') && fc('sono', y1) && fc('sono', y2) && !(did(s, 'sono', d) || antidoteOn(s, d)))
    add('fatigado', { shop: 2 });
  if (ids.includes('casa') && [y1, y2, y3].every((x) => fc('casa', x)) && !did(s, 'casa', d)) add('sobrecarga');
  if ((idx(s).buysByDay[y1] || 0) >= 3) add('ressaca', { habit: -25 });
  if (d >= addDays(start, 2) && !tasksDoneOn(s, y1) && !tasksDoneOn(s, y2) && !tasksDoneOn(s, d))
    add('procrastinacao', { shop: 1.5 });
  if ([y1, y2, y3].every((x) => registered(s, x) && countX(s, x) < 3) && countX(s, d) < 5) add('preguica', { habit: -30 });
  const sun = lastSunday(s, d);
  if (sun?.avg != null && sun.avg < 5 && !(did(s, 'sono', y1) && did(s, 'sono', d))) add('cansado', { habit: -10 });
  if (sun?.avg != null && sun.avg >= 8) add('inspirado', { habit: 20 });
  if (tasksDoneOn(s, y1) >= 5) add('embalo', { habit: 20 });
  if (range(addDays(d, -6), 7).filter((x) => did(s, 'treino', x)).length >= 4) add('maquina', { habit: 15 });
  const sleepRun = (end) => range(addDays(end, -6), 7).every((x) => did(s, 'sono', x));
  const noPoison = range(addDays(d, -6), 7).every((x) => !fc('noph', x));
  if (ids.includes('sono') && (sleepRun(d) || sleepRun(y1)) && noPoison) add('zen', { shop: 0.8 });
  if (s.core?.weeks?.[addDays(weekStart(d), -7)]?.lendaria) add('lenda', { habit: 25 });
  if (weekday(d) === 6) add('sabado', { habit: 50 });
  if ((s.core?.rests || []).includes(y1)) add('descansado', { habit: 20 });
  // v4: ecossistema
  const week = range(addDays(d, -6), 7);
  if ((s.core?.savings || []).some((g) => g.amount > 0 && week.includes(g.date))) add('poupador', { shop: 0.9 }); // só guardar conta; retirada não dá o bônus
  if ((s.core?.focus || []).filter((f) => f.ok && week.includes(f.date)).length >= 3) add('focado', { task: 10 });
  // v7.2: o buff EXPLORADOR saiu junto com a EXPEDIÇÃO
  if ([y1, y2, y3].every((x) => s.core?.journal?.[x])) add('cronista', { task: 5 });
  if (dailyGoal(s, d).streak >= 3) add('emchama', { task: 10 });
  if (openTasks(s).filter((t) => t.st === 'doing').length >= 4) add('disperso', { task: -10 });
  if ((s.loja?.purchases || []).filter((p) => p.debt && p.date >= addDays(d, -6) && p.date <= d).length >= 2) add('devendo', { shop: 1.25 });
  if (blowState(s, d).active) add('estourado', { shop: BLOW_MULT });
  const closed = (s.core?.cofre?.months || []).filter((m) => m.m < d.slice(0, 7)).at(-1);
  if (closed && closed.gua > 0 && !(closed.bes > 0.4 || closed.cred > 0.7)) add('noazul', { shop: 0.9 });
  if (closed && (closed.bes > 0.4 || closed.cred > 0.7)) add('vazando', { shop: 1.15 });

  const ev = eventOfDay(s, d);
  let habitMult = 1, shopMult = 1, taskMult = 1;
  if (d === today()) { const pg = praga(s, d); if (pg.noite) add('noitedisgrama'); else if (pg.phase >= 2) add(pg.phase >= 4 ? 'lambehomi' : pg.phase >= 3 ? 'trapaiado' : 'paranoico'); } // v8: nomes da vFINAL (as chaves antigas não ficam salvas: o status é calculado)
  for (const x of list) {
    if (x.habit) habitMult *= 1 + x.habit / 100;
    if (x.shop) shopMult *= x.shop;
    if (x.task) taskMult *= 1 + x.task / 100;
  }
  if (ev?.type === 'happy') shopMult *= 0.5;
  const res = {
    list, event: ev, habitMult, shopMult, taskMult,
    has: (k) => list.some((x) => x.key === k),
    buffs: list.filter((x) => x.kind === 'buff'),
    debuffs: list.filter((x) => x.kind === 'debuff'),
  };
  return (c.status[d] = res);
}
export function blowState(s, d = today()) {
  const b = s.core?.blow || {}, n = b.n || 0, hit = (b.hits || []).filter((h) => h <= d).sort().at(-1);
  // v5.16 (2F): o castigo tem saída (resolver ou remarcar 1 atrasada depois dele cancela) e intensidade escolhida em PERKS
  const mode = s.core?.settings?.castigo || 'loja', rescued = !!hit && (s.core?.rescue || '') >= hit;
  const on = !!hit && diffDays(hit, d) < BLOW_DAYS && !rescued && praga(s, d).phase < 3; // v6.5: com a Praga ativa o castigo não soma
  return { n, left: BLOW_EVERY - (n % BLOW_EVERY), active: on && mode === 'loja', warn: on && mode === 'aviso', mode, rescued: !!hit && rescued && diffDays(hit, d) < BLOW_DAYS };
}
// ───── v10.15 SEMANA vs SEMANA (ideia do Duolingo, pedido do dono): bater o XP da semana passada abre um baú (uma vez por semana) ─────
export const LIGA_XP = 50, LIGA_MIN = 30; // a semana passada precisa ter pelo menos LIGA_MIN XP (senão qualquer coisa "ganha")
export function ligaSemana(s, d = today()) {
  const ws = weekStart(d), prev = addDays(ws, -7), x = idx(s).xpByDay, liga = (s.core?.bonus || []).filter((b) => b.kind === 'liga');
  const sum = (a, n) => { let t = 0; for (let i = 0; i < n; i++) t += x[addDays(a, i)] || 0; return t; };
  const dias = Math.min(7, diffDays(ws, d) + 1), own = liga.find((b) => b.week === ws);
  const cur = sum(ws, 7) - (own?.xp || 0), last = sum(prev, 7) - (liga.find((b) => b.week === prev)?.xp || 0), lastSame = sum(prev, dias);
  return { ws, cur, last, lastSame, dias, won: !!own, beat: last >= LIGA_MIN && cur > last, falta: Math.max(0, last + 1 - cur) };
}
