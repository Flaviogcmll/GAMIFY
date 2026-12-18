// v10.16 (pedido do dono: "deixar o app mais relaxante… o que me estressa são as muitas coisas que tenho que fazer")
// TELA DO AGORA: ao abrir o app, em vez da lista enorme, só o que é de HOJE (os 📌 compromissos e os rituais do dia),
// o próximo com hora e UM 🌱 plano pra dar um passinho. Sem moscas, sem números de castigo, sem vermelho.
// Desliga na ENGRENAGEM (peça `agora`): aí o app abre direto nas MISSÕES, como antes.
import { S } from '../store.js';
import * as R from '../rules.js';
import { esc, today, fmtDM } from '../util.js';
import { fig } from '../elenco.js';
import { mkPost, bjSvg, bjOf } from '../ui.js';

const clean = (t) => String(t || '').replace(/\s*\(\d+\s*XP\)/i, '').replace(/^\s*(↳|>)+\s*/, '').replace(/\s+/g, ' ').trim();
const hourOf = (t) => t.at || t.box?.at || '';
const toMin = (h) => { const [a, b] = String(h || '99:99').split(':'); return +a * 60 + (+b || 0); };
const MAX = 7;

function saudacao(h) { return h < 5 ? 'Madrugada, sô. Só o essencial.' : h < 12 ? 'Bom dia. Uma coisa de cada vez.' : h < 18 ? 'Boa tarde. Respira e pega a próxima.' : 'Boa noite. O que dá pra fechar hoje?'; }

/** o plano da vez: o deste mês primeiro, depois o mais antigo (um só, pra não pesar) */
function planoDaVez(td) {
  const m = td.slice(0, 7), bl = S.quests.blocks.filter((b) => b.plano && b.st !== 'done'), ts = R.openTasks(S).filter((t) => t.plano && !R.waiting(S, t));
  const all = [...bl.map((b) => ({ k: 'b', x: b, mes: b.mes || '9999', name: R.blockName(b) })), ...ts.map((t) => ({ k: 't', x: t, mes: t.mes || '9999', name: clean(t.text) }))];
  all.sort((a, b) => (a.mes === m ? 0 : 1) - (b.mes === m ? 0 : 1) || a.mes.localeCompare(b.mes));
  return all[0] || null;
}

export function viewAgora() {
  const td = today(), now = new Date(), nowHM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const comp = R.hojeCarga(S, td).filter((t) => !R.isPlano(S, t)).sort((a, b) => (b.prio ? 1 : 0) - (a.prio ? 1 : 0) || toMin(hourOf(a)) - toMin(hourOf(b)));
  const rits = (S.core.rituals || []).filter((r) => { const n = R.ritualStatus(r, td).next; return n && n <= td; });
  const prox = [...comp.filter((t) => hourOf(t)).map((t) => ({ h: hourOf(t), txt: clean(t.text) })), ...rits.filter((r) => r.at).map((r) => ({ h: r.at, txt: '🔁 ' + r.name }))].filter((x) => toMin(x.h) >= toMin(nowHM)).sort((a, b) => toMin(a.h) - toMin(b.h))[0];
  const feitas = S.quests.tasks.filter((t) => t.st === 'done' && t.doneAt === td).length;
  const pl = planoDaVez(td);
  const row = (t) => { const late = t.due && t.due < td; return `<div class="ag-row"><button type="button" class="ag-ck" data-act="toggle" data-id="${t.id}" aria-label="Concluir: ${esc(clean(t.text))}">${bjSvg(bjOf(t))}</button>
    <button type="button" class="ag-t" data-act="edit-task" data-id="${t.id}">${esc(clean(t.text))}${mkPost(t)}<small>${hourOf(t) ? `⏰ ${esc(hourOf(t))} · ` : ''}${late ? `desde ${fmtDM(t.due)}` : t.due === td ? 'hoje' : 'também hoje'}${t.block ? ` · ${esc(R.blockName(R.findBlock(S, t.block) || {}))}` : ''}</small></button></div>`; };
  const ritRow = (r) => `<div class="ag-row"><button type="button" class="ag-ck rit" data-act="ritual-done" data-id="${r.id}" aria-label="Fiz: ${esc(r.name)}">${bjSvg('rit')}</button><button type="button" class="ag-t" data-act="jump-rit" data-id="${r.id}">🔁 ${esc(r.name)}<small>${r.at ? `⏰ ${esc(r.at)} · ` : ''}ritual</small></button></div>`;
  const mais = comp.length - MAX;
  return `<div class="agora">
    <div class="ag-head">${fig('primo', 1, 'ag-primo', 'PRIMO', true)}<div><h1 class="ag-h">${esc(saudacao(now.getHours()))}</h1>
      <p class="meta">${comp.length ? `Hoje tem <b>${comp.length}</b> compromisso${comp.length > 1 ? 's' : ''}${rits.length ? ` e ${rits.length} ${rits.length > 1 ? 'rituais' : 'ritual'}` : ''}. O resto pode esperar.` : 'Nada cobrando hoje. Trem bão.'}${feitas ? ` Já foram ${feitas} hoje. 👏` : ''}</p></div></div>
    ${prox ? `<div class="ag-prox">⏭ <b>${esc(prox.h)}</b> ${esc(prox.txt)}</div>` : ''}
    <section class="ag-sec"><h2 class="ag-s">📌 HOJE</h2>${comp.slice(0, MAX).map(row).join('')}${rits.map(ritRow).join('')}${!comp.length && !rits.length ? '<p class="meta">Livre. Se quiser, dá um passinho no plano aí embaixo.</p>' : ''}
      ${mais > 0 ? `<a class="btn sm ghost" href="#agenda">+ ${mais} no MEU DIA</a>` : ''}</section>
    ${pl ? `<section class="ag-sec plano"><h2 class="ag-s">🌱 UM PASSINHO NUM PLANO</h2><button type="button" class="ag-pl" data-act="${pl.k === 'b' ? 'edit-block' : 'edit-task'}" data-id="${pl.x.id}">${pl.k === 'b' ? '◆ ' : ''}${esc(pl.name)}<small>${pl.x.mes ? `plano de ${esc(R.mesNome(pl.x.mes))}` : 'plano pra algum dia'} · sem pressa, sem cobrança</small></button></section>` : ''}
    <nav class="ag-go"><a class="btn pri" href="#quests">⚔ MISSÕES</a><a class="btn" href="#agenda">🗓 MEU DIA</a><a class="btn ghost" href="#quests" data-act="qtab" data-tab="hab">✓ HÁBITOS</a></nav>
    <p class="meta ag-off">Essa tela aparece quando o app abre. Dá pra desligar em REGRAS → ⚙ A ENGRENAGEM.</p></div>`;
}
