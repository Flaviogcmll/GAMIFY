// v10.2 (pedido do dono, ideia B): QUEBRAR A META COM O PRIMO. Uma janela só, rápida (o dono não quer ficar muito tempo organizando):
//   1. PRONTO QUANDO… (como você sabe que acabou)
//   2. MARCOS ⚔ (3 a 7, com data; as datas já vêm espalhadas até o prazo do bloco). As subtarefas que o bloco já tem aparecem
//      como fichinhas: tocar = "essa é um marco" (ele faz muito bloco com subtarefa, então aproveita o que já existe).
//   3. O 1º PASSO do 1º marco, com DIA e HORA (intenção de implementação), e até mais 2 passos.
// Ao salvar (A.breakGoal, um ↩ desfaz tudo), o 1º marco já nasce com um passo feito ("quebrar a meta"): começar com um pedaço andado.
// Funciona em qualquer bloco e nos BOSSES (o boss mora num bloco). Método completo: REGRAS → 📚 CIÊNCIA.
import { S } from './store.js';
import * as R from './rules.js';
import * as A from './actions.js';
import { esc, today, addDays, fmtDM } from './util.js';
import { openModal, closeModal, toast } from './ui.js';
import { sfx } from './audio.js';
import { quem, sorte } from './elenco.js';

const clean = (t) => String(t || '').replace(/^\s*(⚔|↳|>)\s*/, '').replace(/\s*\(\d+\s*XP\)/i, '').trim();
const dateIn = (name, v, min) => `<input class="inp qb-d" type="date" name="${name}" value="${v || ''}" min="${min}" aria-label="Data">`;

/** datas sugeridas: espalha os marcos até o prazo do bloco (ou a cada 2 semanas) */
function spread(b, n) {
  const td = today(), end = b.due && b.due > td ? b.due : null;
  if (!end) return Array.from({ length: n }, (_, i) => addDays(td, 14 * (i + 1)));
  const days = Math.max(n, Math.round((new Date(end) - new Date(td)) / 864e5));
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? end : addDays(td, Math.round((days * (i + 1)) / n))));
}

function html(b) {
  const td = today(), open = S.quests.tasks.filter((t) => t.block === b.id && R.isOpen(t) && !t.parent).sort((a, z) => a.ord - z.ord);
  const marcos = open.filter((t) => /^\s*⚔/.test(t.text)), soltas = open.filter((t) => !/^\s*⚔/.test(t.text));
  const n = Math.max(3, marcos.length), ds = spread(b, n);
  const row = (i, m) => `<div class="row qb-m" data-i="${i}"><b class="qb-n">⚔ ${i + 1}</b><input class="inp grow" name="m${i}" value="${esc(m ? clean(m.text) : '')}" placeholder="${['ex.: contrato assinado', 'ex.: projeto aprovado', 'ex.: obra entregue'][i] || 'resultado (não tarefa)'}" aria-label="Marco ${i + 1}">${m ? `<input type="hidden" name="m${i}from" value="${m.id}">` : ''}${dateIn('m' + i + 'd', m?.due || ds[i], td)}</div>`;
  return `<form data-form="quebrar" data-id="${b.id}" autocomplete="off" class="mform qb">
    ${quem('primo', 2, sorte(['Meta grande se come em pedaço, primo. Bora fatiar.', 'Três andares: a meta, os marcos e o próximo passo. Só isso.', 'Não precisa planejar tudo. Só o próximo marco.']))}
    <div class="mhead"><span class="mtype">🧩 quebrar a meta</span><span class="mwhere">${esc(R.blockName(b))}</span>${b.due ? `<span class="chip">◆ ${fmtDM(b.due)}</span>` : ''}</div>
    <label class="lbl" for="qb-pronto">1 · PRONTO QUANDO… <span class="meta">· como você sabe que ACABOU?</span></label>
    <input class="inp" id="qb-pronto" name="pronto" value="${esc(b.pronto || '')}" placeholder="ex.: contrato assinado e chave na mão" maxlength="200">
    <label class="lbl" for="qb-why">💡 POR QUE ISSO IMPORTA? <span class="meta">· opcional · motivo claro deixa a constância mais leve</span></label>
    <input class="inp" id="qb-why" name="why" value="${esc(b.why || '')}" placeholder="ex.: tranquilidade pra família" maxlength="200">
    <label class="lbl">2 · MARCOS ⚔ <span class="meta">· 3 a 7 resultados, um a cada 2 a 4 semanas</span></label>
    <div id="qb-ms">${Array.from({ length: n }, (_, i) => row(i, marcos[i])).join('')}</div>
    <button type="button" class="btn sm ghost" data-act="qb-more" data-id="${b.id}">+ marco</button>
    ${soltas.length ? `<p class="meta" style="margin:10px 0 4px">Já tem subtarefa que é marco? Toque nela (vira ⚔ e entra na lista):</p><div class="pills qb-soltas">${soltas.slice(0, 14).map((t) => `<button type="button" class="chip" data-act="qb-pick" data-k="${t.id}" data-t="${esc(clean(t.text))}" data-d="${t.due || ''}">${esc(clean(t.text).slice(0, 40))}</button>`).join('')}</div>` : ''}
    <label class="lbl">3 · O 1º PASSO do 1º marco <span class="meta">· 25 min a 2 h · com DIA e HORA ele sai do papel</span></label>
    <div class="row qb-p"><input class="inp grow" name="p0" placeholder="ex.: ligar pro corretor e marcar visita" aria-label="Primeiro passo" data-kbd>${dateIn('p0d', addDays(td, 1), td)}<input class="inp qb-h" type="time" name="p0h" aria-label="Hora"></div>
    <details class="qb-more"><summary class="meta">+ mais passos do 1º marco (opcional)</summary>
      ${[1, 2].map((i) => `<div class="row qb-p"><input class="inp grow" name="p${i}" placeholder="passo ${i + 1}" aria-label="Passo ${i + 1}">${dateIn('p' + i + 'd', '', td)}</div>`).join('')}</details>
    <p class="meta" style="margin:8px 0 0">Os passos dos outros marcos você escreve quando chegar neles. O 1º marco já começa com um passo feito: esse aqui. 😉</p>
    <div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">🧩 QUEBRAR</button></div></form>`;
}
export function openQuebrar(blockId) { const b = R.findBlock(S, blockId); if (b) openModal(html(b), { wide: true }); }

export function extendQuebrar(ACTIONS, FORMS) {
  Object.assign(ACTIONS, {
    quebrar: (d) => { closeModal(); setTimeout(() => openQuebrar(d.id), 30); },
    'qb-more': (d, e, el) => {
      const box = el.closest('form').querySelector('#qb-ms'), i = box.querySelectorAll('.qb-m').length;
      if (i >= 7) { toast('7 marcos é o máximo: mais que isso, vira outra meta.'); return; }
      const b = R.findBlock(S, d.id), ds = spread(b, i + 1);
      box.insertAdjacentHTML('beforeend', `<div class="row qb-m" data-i="${i}"><b class="qb-n">⚔ ${i + 1}</b><input class="inp grow" name="m${i}" placeholder="resultado (não tarefa)" aria-label="Marco ${i + 1}">${dateIn('m' + i + 'd', ds[i], today())}</div>`);
      box.querySelector(`[name="m${i}"]`).focus();
    },
    'qb-pick': (d, e, el) => {
      const f = el.closest('form'), rows = [...f.querySelectorAll('.qb-m')];
      let r = rows.find((x) => !x.querySelector('input.grow').value.trim());
      if (!r) { ACTIONS['qb-more']({ id: f.dataset.id }, e, f.querySelector('[data-act="qb-more"]')); r = [...f.querySelectorAll('.qb-m')].find((x) => !x.querySelector('input.grow').value.trim()); }
      if (!r) return;
      const i = r.dataset.i;
      r.querySelector('input.grow').value = el.dataset.t;
      r.insertAdjacentHTML('beforeend', `<input type="hidden" name="m${i}from" value="${el.dataset.k}">`);
      if (el.dataset.d) r.querySelector('.qb-d').value = el.dataset.d;
      el.remove(); sfx('tab');
    },
  });
  FORMS.quebrar = (form) => {
    const fd = new FormData(form), id = form.dataset.id, get = (k) => String(fd.get(k) || '').trim();
    const marcos = [], passos = [];
    for (let i = 0; i < 7; i++) if (get('m' + i) || get('m' + i + 'from')) marcos.push({ text: get('m' + i), due: get('m' + i + 'd') || null, from: get('m' + i + 'from') || null });
    for (let i = 0; i < 3; i++) if (get('p' + i)) passos.push({ text: get('p' + i), due: get('p' + i + 'd') || null, at: i === 0 ? get('p0h') || null : null });
    if (!marcos.length) { toast('Escreva pelo menos um marco ⚔.', 'bad'); return false; }
    const r = A.breakGoal(id, { pronto: get('pronto'), why: get('why'), marcos, passos });
    if (r?.error) { toast(r.error, 'bad'); return false; }
    A.stat('quebrar');
    closeModal(); sfx('ready');
    toast(`🧩 Meta quebrada: <b>${marcos.length} marco${marcos.length > 1 ? 's' : ''}</b>${passos[0] ? ` · 1º passo ${passos[0].due ? fmtDM(passos[0].due) : ''}${passos[0].at ? ' às ' + passos[0].at : ''}` : ''}. ${marcos.length < 3 ? 'Meta de 1 ou 2 marcos é pequena: tudo bem ser só um bloco.' : 'Agora é só o próximo passo.'}`, 'good');
  };
}
