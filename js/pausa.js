// 🧹 PAUSA DA CASA (v12.1, pedido do dono): "gosto de intercalar o trabalho criativo com uma tarefa rápida de casa e depois voltar".
// Depois de A.PAUSA.MIN minutos concluindo coisas que não são da casa, o PRIMO sugere UMA tarefinha da casa (🛡 ou janela/bloco CASA; ⚡ rápida primeiro).
// Fez uma 🛡 até 40 min depois da sugestão = +A.PAUSA.XP (A.pausaBonus) e o aviso lembra de voltar pro que você estava criando.
// Só aviso (nunca janela solta: regra UMA PORTA SÓ). Liga/desliga: REGRAS → ⚙ A ENGRENAGEM (neuro.pausa).
import { S } from './store.js';
import * as R from './rules.js';
import * as A from './actions.js';
import { toast } from './ui.js';
import { esc } from './util.js';

const K = 'gamify-ui:pausa', MIN = 60e3;
const get = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch { return {}; } };
const put = (v) => { try { localStorage.setItem(K, JSON.stringify(v)); } catch { /* */ } };
const clean = (x) => String(x || '').replace(/\s*\(\d+\s*XP\)/i, '').replace(/^\s*(↳|>)\s*/, '');
/** é da casa: marcador 🛡 OU mora numa janela/bloco com CASA no nome (ex.: janela CASA E CARRO) */
const casa = (t) => { if (A.hasMark(t, 'home')) return true; const b = t.block && S.quests.blocks.find((x) => x.id === t.block); return !!b && /\bCASA\b/i.test(`${R.winOf(S, b)?.name || ''} ${b.title || ''}`); };
/** a tarefinha da casa da vez: aberta, não aguardando; ⚡ rápida primeiro, depois a de prazo mais perto */
function rapidinha() {
  return S.quests.tasks.filter((t) => R.isOpen(t) && casa(t) && !R.waiting(S, t))
    .sort((a, z) => (A.hasMark(z, 'quick') - A.hasMark(a, 'quick')) || (a.due || '9999').localeCompare(z.due || '9999'))[0];
}
export function pausaCheck(fb) {
  if (!R.neuroOn(S, 'pausa') || fb?.task?.st !== 'done' || fb.task.byClaude) return;
  const t = fb.task, p = get(), now = Date.now();
  if (casa(t)) {
    if (p.offer && now - p.offer.at < 40 * MIN) {
      const xp = A.pausaBonus(t.id);
      put({ since: now });
      setTimeout(() => toast(`🧹 Pausa feita${xp ? `! +${xp} XP` : ''}. Agora volta pro <b>${esc(p.offer.volta || 'que você estava criando')}</b>.${p.offer.blk ? ` <button class="btn sm" data-act="jump-block" data-id="${esc(p.offer.blk)}">VOLTAR</button>` : ''}`, 'good'), 900);
    } else put({ ...p, since: now });
    return;
  }
  if (!p.since || now - p.since > 3 * 60 * MIN) { put({ since: now }); return; } // começou uma leva de trabalho agora
  if (now - p.since < A.PAUSA.MIN * MIN || (p.offer && now - p.offer.at < 60 * MIN)) return;
  const r = rapidinha(); if (!r) return;
  put({ since: p.since, offer: { at: now, id: r.id, volta: clean(t.text).slice(0, 40), blk: t.block || '' } });
  setTimeout(() => toast(`🧹 ${A.PAUSA.MIN} min criando. Pausa da casa? Faz UMA rapidinha: <b>${esc(clean(r.text).slice(0, 50))}</b> (+${A.PAUSA.XP} XP) e volta. <button class="btn sm" data-act="edit-task" data-id="${esc(r.id)}">ABRIR</button>`, 'gold'), 1500);
}
