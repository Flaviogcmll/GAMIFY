// v11 O PRIMO SUGERE (pedido do dono: "automações que analisam meus dados e meu ritmo e propõem datas").
// Olha as tarefas SEM PRAZO que são compromisso (🌱 PLANO fica de fora: plano não é cobrado), o seu ritmo de cada dia da semana
// (R.weekdayPace → R.dayCapacity, até o teto) e o que cada dia já tem (R.cargaDia), e propõe o dia mais LEVE dos próximos 7.
// Nada muda sozinho: cada proposta só vale quando você toca em ACEITAR (sempre pelo setDue, o caminho de sempre).
// Mora na caixinha 📬 (porta.js): sugerePending() + openSugere(); nunca abre sozinha.
import { S } from './store.js';
import * as R from './rules.js';
import { esc, today, addDays, weekday, fmtDM } from './util.js';
import { openModal, closeModal, toast } from './ui.js';
import { sfx } from './audio.js';
import { quem, sorte } from './elenco.js';
import { setDue } from './remarcar.js';

const MAX = 8, JANELA = 7, ADIA = 7;
const DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } } };
/** "agora não" esconde a tarefa das sugestões por ADIA dias (só nesta tela; não mexe nos dados) */
const pulos = () => { try { return JSON.parse(ls.get('gamify-ui:sugere-pulo')) || {}; } catch { return {}; } };
const pular = (id) => { const p = pulos(); p[id] = addDays(today(), ADIA); for (const k of Object.keys(p)) if (p[k] < today()) delete p[k]; ls.set('gamify-ui:sugere-pulo', JSON.stringify(p)); };
const clean = (t) => String(t.text || '').replace(/^(↳|>)\s*/, '').replace(/\s*\(\d+\s*XP\)/i, '');

/** as candidatas: abertas, sem prazo, não são plano, não estão aguardando/paradas, não são passo (o passo segue a mãe) */
function candidatas() {
  const p = pulos(), td = today();
  return S.quests.tasks.filter((t) => R.isOpen(t) && !t.due && !t.parent && t.st !== 'wait' && t.color !== 'black' && !R.waiting(S, t) && !R.isPlano(S, t) && !(p[t.id] >= td))
    .sort((a, b) => (!!b.prio - !!a.prio) || (!!R.parse(b).star - !!R.parse(a).star) || String(a.created || '').localeCompare(String(b.created || '')));
}

/** as propostas: cada tarefa vai pro dia mais folgado (de amanhã até JANELA dias), contando as que já foram propostas antes dela */
export function sugestoes() {
  const td = today(), pace = R.weekdayPace(S, td), base = R.tetoBase(S), extra = {}, out = [];
  const dias = Array.from({ length: JANELA }, (_, i) => addDays(td, i + 1));
  const carga = Object.fromEntries(dias.map((d) => [d, R.cargaDia(S, d, td).length]));
  for (const t of candidatas().slice(0, MAX)) {
    let best = null;
    for (const d of dias) {
      const cap = R.dayCapacity(S, d, pace, base), n = carga[d] + (extra[d] || 0), livre = cap - n;
      if (livre > 0 && (!best || livre > best.livre)) best = { d, livre, n, cap };
    }
    if (!best) break; // a semana toda está cheia: o PRIMO não empurra mais nada
    extra[best.d] = (extra[best.d] || 0) + 1;
    out.push({ t, ...best });
  }
  return out;
}
const motivo = (x) => (x.n === 0 ? 'tá livre' : x.livre >= 3 ? 'tá leve' : 'ainda cabe');

export const sugerePending = () => R.neuroOn(S, 'sugere') && ls.get('gamify-ui:sugere') !== today() && sugestoes().length > 0;

export function openSugere() {
  ls.set('gamify-ui:sugere', today());
  const sg = sugestoes();
  if (!sg.length) { toast('🐷 Nada sem prazo pra sugerir agora. Trem bão!', 'good'); return; }
  const x0 = sg[0];
  openModal(`${quem('primo', 1, sorte([`Olhei teu ritmo, sô. "${clean(x0.t).slice(0, 40)}" vai pra ${DIAS[weekday(x0.d)]}, que ${motivo(x0)}.`, 'Fiz as contas do teu ritmo. Aceita o que fizer sentido, o resto fica como tá.', 'Nada muda sem você tocar em ACEITAR. Prometo.']))}
    <h2>🐷 O PRIMO SUGERE</h2>
    <p class="muted">Dias pelo seu ritmo de cada dia da semana (sem passar do teto).</p>
    <div class="list sug-list">${sg.map((x) => {
    const b = x.t.block && R.findBlock(S, x.t.block);
    return `<div class="li sug-row" data-sug="${x.t.id}"><div class="lt">${esc(clean(x.t))}${R.parse(x.t).star ? ' ⭐' : ''}${x.t.prio ? ' 🐸' : ''}<small>${b ? esc(R.blockName(b)) + ' · ' : ''}→ <b>${DIAS[weekday(x.d)]} ${fmtDM(x.d)}</b> · ${motivo(x)} (${x.n} de ${x.cap})</small></div>
      <div class="row sug-acts"><button class="btn sm pri" data-act="sug-ok" data-id="${x.t.id}" data-d="${x.d}">✓ ACEITAR</button><button class="btn sm ghost" data-act="sug-pula" data-id="${x.t.id}" title="Some daqui por ${ADIA} dias (não muda nada na tarefa)">agora não</button></div></div>`;
  }).join('')}</div>
    <div class="actions"><button class="btn" data-close>FECHAR</button><button class="btn pri" data-act="sug-tudo">✓ ACEITAR TODAS (${sg.length})</button></div>`);
  sfx('tab');
}

const tira = (id) => { const row = document.querySelector(`[data-sug="${id}"]`); row?.remove(); if (!document.querySelector('[data-sug]')) closeModal(); };
export function extendSugere(ACT) {
  Object.assign(ACT, {
    'sug-ok': async (d) => { if (await setDue(d.id, d.d, { quick: true })) { tira(d.id); sfx('stamp'); } },
    'sug-pula': (d) => { pular(d.id); tira(d.id); },
    'sug-tudo': async () => {
      const sg = sugestoes(); let n = 0;
      closeModal();
      for (const x of sg) if (await setDue(x.t.id, x.d, { quick: true })) n++;
      if (n) toast(`🐷 ${n} tarefa(s) com dia pelo seu ritmo. ↩ desfaz uma por uma.`, 'good');
    },
  });
}
