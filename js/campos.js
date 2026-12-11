// v10.5 (pedidos do dono): dois campos das janelas da TAREFA e do BLOCO.
//  ⏸ PARADO ATÉ: só aparece quando a cor PARADO está escolhida; dá a data em que volta sozinho ou fica SEM PRAZO (parado até você mudar).
//  📅 APARECE NO MEU DIA EM: o campo de data padrão + ＋, quantos dias quiser, seguidos ou não (t.dias).
import { esc, today, addDays, fmtDM } from './util.js';
import { S } from './store.js';
import * as R from './rules.js';

/** v10.18 PRAZO COM FOLGA (pedido do dono): ao escolher um dia, mostra quantos compromissos ele já tem, quantos cabem
 *  (o seu ritmo naquele dia da semana, até o teto do dia) e, se estiver cheio, o 1º dia com folga num toque. */
const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const diaNome = (d) => (d === today() ? 'hoje' : d === addDays(today(), 1) ? 'amanhã' : `${WD[new Date(d + 'T12:00').getDay()]} ${fmtDM(d)}`);
export function folgaTxt(d, ex = '') {
  if (!d || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return '';
  const f = R.folga(S, d, ex || null); if (!f) return '';
  const usar = f.livre && f.livre !== d ? ` <button type="button" class="pill folga-use" data-d="${f.livre}" title="Mudar o prazo pro 1º dia com folga"><span>→ ${diaNome(f.livre)} tem folga</span></button>` : '';
  if (!f.cap) return `<span class="folga-t cheio">📅 ${diaNome(d)}: você costuma não render nesse dia${f.n ? ` (já tem ${f.n})` : ''}.</span>${usar}`;
  return `<span class="folga-t ${f.cheio ? 'cheio' : 'ok'}" title="Quantos cabem = o seu ritmo nesse dia da semana (últimas 8 semanas), até o teto do dia (${R.tetoBase(S)})">📅 ${diaNome(d)}: ${f.n} de ${f.cap} compromisso${f.cap > 1 ? 's' : ''}${f.cheio ? ' · <b>cheio</b>' : ' · tem folga ✓'}</span>${f.cheio ? usar : ''}`;
}
export const folgaBox = (d, ex = '') => (R.neuroOn(S, 'folga') ? `<div class="folga" data-ex="${esc(ex)}">${folgaTxt(d, ex)}</div>` : '');
const dueDe = (f) => f.dia?.value || f.querySelector('[name=due]:checked')?.value || (f.due?.type === 'date' ? f.due.value : '') || '';
export const folgaUpd = (f) => { const b = f?.querySelector('.folga'); if (b) b.innerHTML = folgaTxt(dueDe(f), b.dataset.ex); };


/** ⏸ PARADO ATÉ / ⏳ AGUARDANDO ATÉ (x = tarefa ou bloco; cor = a cor marcada agora: 'black' PARADO ou 'wait' AGUARDANDO).
 *  v10.7 (pedido do dono): o AGUARDANDO também ganhou data: chegou o dia, para de aguardar sozinho e avisa na tela. */
const ateLbl = (cor, quem) => `${cor === 'wait' ? '⏳ Aguardando até' : `⏸ Parad${quem === 'ela' ? 'a' : 'o'} até`} <span class="meta">· ${quem} volta sozinh${quem === 'ela' ? 'a' : 'o'} no dia escolhido</span>`;
export const ateField = (x, cor, quem = 'ela') => `<div class="ate-box" data-quem="${quem}" ${cor === 'black' || cor === 'wait' ? '' : 'hidden'}>
  <label class="lbl">${ateLbl(cor, quem)}</label>
  <div class="row" style="gap:6px;flex-wrap:wrap"><input class="inp" type="date" name="ate" value="${x.ate || ''}" min="${addDays(today(), 1)}" style="width:auto" aria-label="Parado até"><button type="button" class="btn sm ghost ate-sem ${x.ate ? '' : 'on'}" title="Fica parado até você mudar a cor">∞ SEM PRAZO</button></div></div>`;

/** 📅 APARECE NO MEU DIA EM (só tarefa).
 *  v10.10 (pedido do dono: "o calendário tá ruim, usa o padrão que já usa em outras coisas"): o mesmo campo de data do PRAZO;
 *  cada dia escolhido vira uma etiqueta com × (por dentro continua um checkbox marcado `name=dias`, que a janela já lê). */
const diaChip = (d) => `<span class="chip dia-chip"><input type="checkbox" name="dias" value="${esc(d)}" checked hidden>${fmtDM(d)} <button type="button" class="dia-rm" aria-label="Tirar ${fmtDM(d)}" title="Tirar este dia">×</button></span>`;
export function diasField(t) {
  const td = today(), sel = (t.dias || []).filter((d) => d >= td).sort();
  // v10.13 (pedido do dono: "o texto do APARECE NO MEU DIA EM tá estranho"): texto direto, tudo alinhado à esquerda numa linha só
  return `<label class="lbl">📅 Trabalhar nela também em</label><p class="meta dias-hint">Ela aparece no MEU DIA desses dias, além do dia do prazo (o prazo não muda).</p>
  <div class="dias-box"><span class="dias-sel">${sel.map(diaChip).join('') || '<span class="meta dias-vazio">nenhum dia a mais</span>'}</span>
  <span class="row" style="gap:6px"><input class="inp dias-new" type="date" placeholder="escolher dia" min="${td}" style="width:auto" aria-label="Escolher mais um dia"><button type="button" class="btn sm ghost dias-add" title="Escolha a data e toque aqui (ou só escolha a data)">＋ DIA</button></span></div>`;
}
function addDia(f, d) {
  const s = f.querySelector('.dias-sel'); if (!s || !d) return;
  const have = [...f.querySelectorAll('[name=dias]')].map((x) => x.value);
  if (have.includes(d)) return;
  s.querySelector('.dias-vazio')?.remove();
  const tmp = document.createElement('span'); tmp.innerHTML = diaChip(d);
  const chip = tmp.firstElementChild, after = [...s.querySelectorAll('.dia-chip')].find((c) => c.querySelector('input').value > d);
  s.insertBefore(chip, after || null);
}

/** liga os dois campos (uma vez, no documento) */
export function ligarCampos() {
  document.addEventListener('change', (e) => {
    const f = e.target.form; if (!f) return;
    if (e.target.name === 'color') { const box = f.querySelector('.ate-box'); if (box) { box.hidden = e.target.value !== 'black' && e.target.value !== 'wait'; box.querySelector('.lbl').innerHTML = ateLbl(e.target.value, box.dataset.quem); } }
    if (e.target.name === 'money') { const vb = f.querySelector('.valor-box'); if (vb) vb.hidden = !e.target.checked; } // v10.13: 💰 valor aparece com o marcador $
    if (e.target.name === 'cycle') { const vb = f.querySelector('.volta-box'); if (vb) vb.hidden = !e.target.checked; } // v10.7 🔁 volta sozinha
    if (e.target.name === 'due' || e.target.name === 'dia') folgaUpd(f);
    if (e.target.name === 'ate') f.querySelector('.ate-sem')?.classList.toggle('on', !e.target.value);
    if (e.target.matches?.('.dias-new') && e.target.value) { addDia(f, e.target.value); e.target.value = ''; }
  });
  document.addEventListener('click', (e) => {
    const fu = e.target.closest?.('.folga-use'); if (fu) { const f = fu.form; if (f.dia) { f.dia.value = fu.dataset.d; const o = f.querySelector('[name=due][value=outro]'); if (o) o.checked = true; } else if (f.due) f.due.value = fu.dataset.d; folgaUpd(f); return; }
    const sem = e.target.closest?.('.ate-sem'); if (sem) { const i = sem.form?.querySelector('[name=ate]'); if (i) i.value = ''; sem.classList.add('on'); return; }
    const rm = e.target.closest?.('.dia-rm'); if (rm) { const s = rm.closest('.dias-sel'); rm.closest('.dia-chip').remove(); if (s && !s.querySelector('.dia-chip')) s.innerHTML = '<span class="meta dias-vazio">nenhum dia a mais</span>'; return; }
    const add = e.target.closest?.('.dias-add'); if (add) { const i = add.form?.querySelector('.dias-new'); if (i?.value) { addDia(add.form, i.value); i.value = ''; } else { try { i?.showPicker(); } catch { i?.focus(); } } }
  });
}
