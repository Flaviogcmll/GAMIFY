// v11.5 ESTATÍSTICAS DO DIA A DIA (pedidos do dono: "estatísticas e neurociência no MEU DIA", "o PRIMO parabeniza quando o dia fica limpo").
// Só leitura (nada aqui muda dados). A hora em que cada coisa foi feita é gravada desde a v11.5 (t.doneH, rodada.h, ritualLog.h):
// antes disso o app só sabia o DIA, então as "horas que rendem" começam a aparecer depois de alguns dias de uso.
import { S } from './store.js';
import * as R from './rules.js';
import { today, addDays } from './util.js';

/** quantas coisas você concluiu em cada hora do dia, nos últimos `dias` dias (tarefas, rodadas do vai e volta e rituais) */
export function porHora(s = S, dias = 28, ate = today()) {
  const de = addDays(ate, -dias + 1), n = Array(24).fill(0);
  const conta = (d, h) => { if (d && d >= de && d <= ate && Number.isInteger(h) && h >= 0 && h < 24) n[h]++; };
  for (const t of R.allTasks(s)) { if (t.st === 'done' && !t.auto && !t.byClaude) conta(t.doneAt, t.doneH); for (const r of t.rounds || []) conta(r.doneAt, r.h); }
  for (const l of s.core?.ritualLog || []) conta(l.date, l.h);
  return n;
}
/** as horas que mais rendem: a melhor janela de 2 horas seguidas (precisa de pelo menos `min` registros) */
export function horasQueRendem(s = S, dias = 28, min = 8) {
  const n = porHora(s, dias), total = n.reduce((a, b) => a + b, 0);
  if (total < min) return { total, falta: min - total };
  let best = 0; for (let h = 1; h < 24; h++) if (n[h] + n[h - 1] > n[best] + n[(best + 23) % 24]) best = h;
  const de = (best + 23) % 24, qtd = n[de] + n[best];
  const fraca = n.map((v, h) => ({ v, h })).filter((x) => x.h >= 8 && x.h <= 20).sort((a, b) => a.v - b.v)[0];
  return { total, de, ate: best + 1, qtd, pct: Math.round((qtd / total) * 100), fraca: fraca?.h, n };
}
/** o que ainda está em aberto no MEU DIA de hoje (o mesmo critério da faixa ✓ N/M) */
export function pendentesHoje(s = S, d = today()) {
  const t = R.openTasks(s).filter((x) => ((x.due && x.due <= d) || (x.dias || []).includes(d)) && !R.waiting(s, x) && !R.isPlano(s, x));
  const r = (s.core?.rituals || []).filter((x) => { const nx = R.ritualStatus(x, d).next; return nx && nx <= d; });
  return t.length + r.length;
}
/** DIA LIMPO: fez alguma coisa hoje e não sobrou nada no MEU DIA */
export function diaLimpo(s = S, d = today()) {
  const feitas = s.quests.tasks.filter((t) => t.st === 'done' && t.doneAt === d && !t.byClaude).length + (s.core?.ritualLog || []).filter((l) => l.date === d).length + s.quests.tasks.filter((t) => t.cycle && t.rounds?.some((r) => r.doneAt === d)).length; // v12: rodadas dos 🔁
  return feitas > 0 && pendentesHoje(s, d) === 0 ? feitas : 0;
}
const LIMPO_KEY = 'gamify-ui:dia-limpo';
/** a festa do dia limpo sai UMA vez por dia (devolve quantas coisas foram feitas, ou 0) */
export function diaLimpoNovo(d = today()) {
  const n = diaLimpo(S, d); if (!n) return 0;
  try { if (localStorage.getItem(LIMPO_KEY) === d) return 0; localStorage.setItem(LIMPO_KEY, d); } catch { /* */ }
  return n;
}
export const diaLimpoHoje = (d = today()) => { try { return localStorage.getItem(LIMPO_KEY) === d; } catch { return false; } };
