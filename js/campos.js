// v10.5 (pedidos do dono): dois campos das janelas da TAREFA e do BLOCO.
//  ⏸ PARADO ATÉ: só aparece quando a cor PARADO está escolhida; dá a data em que volta sozinho ou fica SEM PRAZO (parado até você mudar).
//  📅 APARECE NO MEU DIA EM: um calendário pra marcar quantos dias quiser, seguidos ou não (t.dias).
import { esc, today, addDays, weekday, fmtDM } from './util.js';

const MES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
const SEMANAS = 9; // o calendário mostra as próximas 9 semanas

/** ⏸ PARADO ATÉ / ⏳ AGUARDANDO ATÉ (x = tarefa ou bloco; cor = a cor marcada agora: 'black' PARADO ou 'wait' AGUARDANDO).
 *  v10.7 (pedido do dono): o AGUARDANDO também ganhou data: chegou o dia, para de aguardar sozinho e avisa na tela. */
const ateLbl = (cor, quem) => `${cor === 'wait' ? '⏳ Aguardando até' : `⏸ Parad${quem === 'ela' ? 'a' : 'o'} até`} <span class="meta">· ${quem} volta sozinh${quem === 'ela' ? 'a' : 'o'} no dia escolhido</span>`;
export const ateField = (x, cor, quem = 'ela') => `<div class="ate-box" data-quem="${quem}" ${cor === 'black' || cor === 'wait' ? '' : 'hidden'}>
  <label class="lbl">${ateLbl(cor, quem)}</label>
  <div class="row" style="gap:6px;flex-wrap:wrap"><input class="inp" type="date" name="ate" value="${x.ate || ''}" min="${addDays(today(), 1)}" style="width:auto" aria-label="Parado até"><button type="button" class="btn sm ghost ate-sem ${x.ate ? '' : 'on'}" title="Fica parado até você mudar a cor">∞ SEM PRAZO</button></div></div>`;

const chips = (ds) => ds.length ? ds.map((d) => `<span class="chip">${fmtDM(d)}</span>`).join('') : '<span class="meta">só no dia do prazo</span>';

/** 📅 APARECE NO MEU DIA EM (só tarefa) */
export function diasField(t) {
  const td = today(), sel = (t.dias || []).filter((d) => d >= td).sort();
  const ini = addDays(td, -((weekday(td) + 6) % 7)); // começa na segunda desta semana
  const cells = Array.from({ length: SEMANAS * 7 }, (_, i) => addDays(ini, i)).map((d) => d < td ? '<span class="dc-d off"></span>'
    : `<label class="dc-d ${d === td ? 'hoje' : ''}" title="${fmtDM(d)}"><input type="checkbox" name="dias" value="${d}" ${sel.includes(d) ? 'checked' : ''}><span>${+d.slice(8)}${d.slice(8) === '01' || d === td ? `<small>${MES[+d.slice(5, 7) - 1]}</small>` : ''}</span></label>`).join('');
  return `<label class="lbl">📅 Aparece no MEU DIA em <span class="meta">· além do dia do prazo (tarefa de vários dias)</span></label>
  <div class="dias-box"><span class="dias-sel">${chips(sel)}</span><button type="button" class="btn sm ghost dias-cal-btn">📅 ESCOLHER DIAS</button></div>
  <div class="dias-cal" hidden><div class="dc-grid">${['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'].map((w) => `<b>${w}</b>`).join('')}${cells}</div></div>`;
}

/** liga os dois campos (uma vez, no documento) */
export function ligarCampos() {
  document.addEventListener('change', (e) => {
    const f = e.target.form; if (!f) return;
    if (e.target.name === 'color') { const box = f.querySelector('.ate-box'); if (box) { box.hidden = e.target.value !== 'black' && e.target.value !== 'wait'; box.querySelector('.lbl').innerHTML = ateLbl(e.target.value, box.dataset.quem); } }
    if (e.target.name === 'cycle') { const vb = f.querySelector('.volta-box'); if (vb) vb.hidden = !e.target.checked; } // v10.7 🔁 volta sozinha
    if (e.target.name === 'ate') f.querySelector('.ate-sem')?.classList.toggle('on', !e.target.value);
    if (e.target.name === 'dias') { const s = f.querySelector('.dias-sel'); if (s) s.innerHTML = chips([...f.querySelectorAll('[name=dias]:checked')].map((x) => esc(x.value))); }
  });
  document.addEventListener('click', (e) => {
    const sem = e.target.closest?.('.ate-sem'); if (sem) { const i = sem.form?.querySelector('[name=ate]'); if (i) i.value = ''; sem.classList.add('on'); return; }
    const cal = e.target.closest?.('.dias-cal-btn'); if (cal) { const c = cal.form?.querySelector('.dias-cal'); if (c) { c.hidden = !c.hidden; cal.classList.toggle('on', !c.hidden); } }
  });
}
