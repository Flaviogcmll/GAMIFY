// v11.1 ⏳ AGUARDANDO HÁ 1 MÊS (pedido do dono): todo AGUARDANDO tem prazo de um mês. Passou disso, abre uma janela com TODOS os que
// estão aguardando há 30 dias ou mais (os mais antigos primeiro) e pergunta, um por um: continua aguardando (a contagem recomeça)
// ou já tem um prazo? A data de começo mora em t.waitAt / b.waitAt (gravada no syncLists; os antigos pegaram o dia em que nasceram).
// Abre sozinha no máximo 1 vez por dia (porta.js) e também fica na caixinha 📬. Liga/desliga na ENGRENAGEM (neuro.espera).
import { S } from './store.js';
import * as R from './rules.js';
import * as A from './actions.js';
import { esc, today, addDays, diffDays, fmtDM } from './util.js';
import { openModal, closeModal, toast } from './ui.js';
import { sfx } from './audio.js';
import { quem, sorte } from './elenco.js';
import { setDue } from './remarcar.js';

export const ESPERA_DIAS = 30;
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } } };
const nome = (x) => String(x.text || R.blockName(x) || '').replace(/^(↳|>)\s*/, '').replace(/\s*\(\d+\s*XP\)/i, '');

/** os aguardando há ESPERA_DIAS ou mais, do mais antigo pro mais novo: [{ k: 't'|'b', x, dias }] */
export function esperaLista() {
  const td = today(), lim = addDays(td, -ESPERA_DIAS), out = [];
  for (const t of S.quests.tasks) if (t.st === 'wait' && t.waitAt && t.waitAt <= lim && !(t.block && R.findBlock(S, t.block)?.st === 'done')) out.push({ k: 't', x: t, dias: diffDays(t.waitAt, td) });
  for (const b of S.quests.blocks) if (b.st === 'wait' && b.waitAt && b.waitAt <= lim) out.push({ k: 'b', x: b, dias: diffDays(b.waitAt, td) });
  return out.sort((a, z) => z.dias - a.dias);
}
export const esperaPending = () => R.neuroOn(S, 'espera') && esperaLista().length > 0;
/** porta.js: abre sozinha 1 vez por dia quando tem alguém há 1 mês ou mais */
export function maybeEspera() {
  if (!esperaPending() || ls.get('gamify-ui:espera') === today()) return false;
  ls.set('gamify-ui:espera', today());
  setTimeout(() => { if (!document.querySelector('.overlay')) openEspera(); }, 700); return true;
}

export function openEspera() {
  ls.set('gamify-ui:espera', today());
  const l = esperaLista();
  if (!l.length) { closeModal(); toast('⏳ Ninguém aguardando há mais de um mês. Trem bão!', 'good'); return; }
  const td = today();
  openModal(`${quem('tia-mia', 2, sorte([`Tem trem aguardando há ${l[0].dias} dias, sô. Ainda vale esperar?`, 'Um mês esperando é muito tempo. Decide um por um, sem pressa.', 'Aguardar não é esquecer. Me diz: continua ou já tem dia?']))}
    <h2>⏳ aguardando há 1 mês</h2>
    <p class="muted">Os mais antigos primeiro. Continua aguardando ou já tem um prazo?</p>
    <div class="list esp-list">${l.map(({ k, x, dias }) => {
    const b = k === 't' && x.block && R.findBlock(S, x.block);
    return `<div class="li esp-row" data-esp="${k}:${x.id}"><div class="lt">${k === 'b' ? '◆ ' : ''}${esc(nome(x))}<small>⏳ há <b>${dias} dias</b>${x.who ? ` · esperando: ${esc(x.who)}` : ''}${b ? ` · ${esc(R.blockName(b))}` : ''}${x.due ? ` · prazo ${fmtDM(x.due)}` : ''}</small></div>
      <div class="row esp-acts"><button class="btn sm" data-act="esp-ir" data-k="${k}" data-id="${x.id}" title="Fecha esta janela e mostra onde está no app">📍 IR ATÉ</button><button class="btn sm" data-act="esp-ok" data-k="${k}" data-id="${x.id}" title="A contagem recomeça: pergunto de novo daqui a um mês">⏳ CONTINUA</button><input type="date" class="inp esp-d" min="${td}" value="${x.due && x.due >= td ? x.due : addDays(td, 7)}" aria-label="Prazo"><button class="btn sm pri" data-act="esp-prazo" data-k="${k}" data-id="${x.id}" title="Sai do AGUARDANDO com este prazo">📅 DAR PRAZO</button></div></div>`;
  }).join('')}</div>
    <div class="actions"><button class="btn" data-close>DEPOIS</button><button class="btn" data-act="esp-tudo" title="Todos continuam aguardando (a contagem recomeça)">⏳ TODOS CONTINUAM (${l.length})</button></div>`);
  sfx('tab');
}

const tira = (k, id) => { document.querySelector(`[data-esp="${k}:${id}"]`)?.remove(); if (!document.querySelector('[data-esp]')) closeModal(); };
export function extendEspera(ACT) {
  Object.assign(ACT, {
    'esp-ir': (d) => { closeModal(); ACT[d.k === 'b' ? 'jump-block' : 'jump']?.({ id: d.id }); }, // v11.2: ver a tarefa/bloco (a janela volta amanhã ou pela 📬)
    'esp-ok': (d) => { A.esperaRenova(d.k, d.id); tira(d.k, d.id); sfx('stamp'); },
    'esp-prazo': async (d, e, el) => {
      const row = (el || document.querySelector(`[data-act="esp-prazo"][data-id="${d.id}"]`))?.closest('.esp-row'), due = row?.querySelector('.esp-d')?.value;
      if (!due) { toast('Escolha o dia do prazo.', 'bad'); return; }
      const x = d.k === 'b' ? R.findBlock(S, d.id) : S.quests.tasks.find((t) => t.id === d.id);
      if (!x) return;
      const tinha = x.due;
      A.esperaPrazo(d.k, d.id, due);
      if (tinha && tinha !== due) { if (d.k === 'b') A.updateBlock(d.id, { due }); else await setDue(d.id, due, { quick: true }); } // já tinha prazo: muda pelo caminho de sempre
      tira(d.k, d.id); sfx('stamp');
    },
    'esp-tudo': () => { const l = esperaLista(); A.batch('todos continuam aguardando', () => { for (const { k, x } of l) A.esperaRenova(k, x.id); }, `⏳ ${l.length} continuam aguardando: pergunto de novo daqui a um mês.`); closeModal(); sfx('stamp'); },
  });
}
