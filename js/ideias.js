// v12.2 (pedidos do dono do bloco APP):
//  💡 CAIXA DE ENTRADA DE IDEIAS: "uma caixa de entrada que a gente escreve nossas ideias lá, e depois no fim do dia organiza".
//     Botão 💡 no topo = escreve rápido (sem dia, sem lugar). No fim do dia (ou se sobrou de ontem) a 📬 lembra de organizar:
//     cada ideia vira tarefa/bloco pelo anotar rápido de sempre (quickAdd) ou é apagada.
//  📅 NO MÁXIMO 7 NO MESMO DIA: "o app impede de ter mais de 7 no mesmo dia, fala pra escolher as prioridades".
//     Depois de cada mudança, se algum dia (de hoje a 60 dias) passou de 7, abre a janela de escolher as 7;
//     as outras vão pro próximo dia com vaga, sem custo e sem mosca (A.seteMove). Atrasada não sai (usa o adiar normal).
import { S } from './store.js';
import * as R from './rules.js';
import * as A from './actions.js';
import { esc, today, addDays, fmtDM, weekday } from './util.js';
import { openModal, closeModal, modalOpen, toast } from './ui.js';
import { quem, sorte } from './elenco.js';
import { sfx } from './audio.js';
import { quickAdd } from './bujo.js';

const DOW = ['DOMINGO', 'SEGUNDA', 'TERÇA', 'QUARTA', 'QUINTA', 'SEXTA', 'SÁBADO'];
const dayName = (d) => (d === today() ? 'HOJE' : d === addDays(today(), 1) ? 'AMANHÃ' : DOW[weekday(d)]);
const clean = (s) => String(s || '').replace(/^(↳|>)\s*/, '').replace(/\s*\(\d+\s*XP\)/i, '');
const ideias = () => S.core?.ideias || [];

/** o botão do topo (desenhado no header() de app.js) */
export function ideiaBtn() {
  const n = ideias().length;
  return `<button type="button" class="coin ideia-b" data-act="ideia-new" title="💡 Caixa de entrada: anote uma ideia agora e organize no fim do dia${n ? ` (${n} guardada${n > 1 ? 's' : ''})` : ''}" aria-label="Caixa de entrada de ideias">💡${n ? `<small class="num">${n}</small>` : ''}</button>`;
}
/** pra caixinha 📬: a partir das 18 h, ou se sobrou ideia de outro dia */
export function ideiasPending() {
  const l = ideias(); if (!l.length) return 0;
  return new Date().getHours() >= 18 || l.some((x) => x.at < today()) ? l.length : 0;
}
export function openIdeias(focus = true) {
  const l = ideias();
  openModal(`<form data-form="ideia-add" autocomplete="off">${quem('megg', 3, sorte(['Ideia boa se perde rápido. Escreve aqui e costura depois.', 'Guardou, esqueceu, organiza à noite. Cabeça leve, menina... menino.']))}
    <h2>💡 caixa de entrada <small class="meta">${l.length} ideia${l.length === 1 ? '' : 's'}</small></h2>
    <div class="row" style="gap:6px;flex-wrap:nowrap"><input class="inp" name="text" placeholder="o que veio na cabeça? (Enter guarda)" aria-label="Nova ideia" maxlength="300" ${focus ? 'autofocus data-kbd' : ''} style="flex:1;min-width:0"><button class="btn pri">GUARDAR</button></div>
    ${l.length ? `<p class="meta" style="margin:10px 0 4px">Organizar = virar tarefa ou bloco (pergunta o dia e onde mora). Não vale mais? 🗑.</p>
    <div class="list ideias-l">${l.map((x) => `<div class="li ideia-i"><span class="lt">${esc(x.text)}<small>${x.at === today() ? 'hoje' : fmtDM(x.at)}</small></span><span class="row" style="gap:4px;flex-wrap:nowrap"><button type="button" class="btn sm pri" data-act="ideia-org" data-id="${x.id}">→ ORGANIZAR</button><button type="button" class="icon-btn" data-act="ideia-del" data-id="${x.id}" title="Apagar a ideia" aria-label="Apagar ideia">🗑</button></span></div>`).join('')}</div>` : '<p class="meta" style="margin-top:10px">Vazia. Anote aqui o que surgir durante o dia, sem pensar em data nem lugar.</p>'}
    <div class="actions"><button type="button" class="btn" data-close>FECHAR</button></div></form>`);
}

// ───────────── 📅 NO MÁXIMO 7 POR DIA ─────────────
const fechou = new Set(); // dias/contagens que você fechou no ✕ (só nesta abertura; volta a perguntar se o dia encher mais)
export const setePending = () => { try { return R.diaLotado(S); } catch { return null; } };
/** depois de cada mudança: se algum dia passou de 7, abre a janela (uma de cada vez) */
export function seteCheck() {
  if (!S.core || modalOpen()) return false;
  const x = setePending(); if (!x || fechou.has(x.d + '|' + x.list.length)) return false;
  openSete(x); return true;
}
export function openSete(x = setePending()) {
  if (!x) { toast('📅 Nenhum dia passou de 7. Trem bão!', 'good'); return; }
  const td = today(), locked = (t) => !!(t.due && t.due < td);
  const marcadas = new Set(x.list.filter(locked).map((t) => t.id));
  for (const t of x.list) if (marcadas.size < R.SETE) marcadas.add(t.id);
  const m = openModal(`<form data-form="sete" data-d="${x.d}" data-n="${x.list.length}">${quem('rosemia', 4, sorte([`As cartas não mentem: ${x.list.length} num dia só não cabe. Escolhe as 7 que importam.`, 'Dia com mais de 7 vira dia nenhum, menino. Fica com as 7; o resto acha outro dia.']))}
    <h2>📅 ${esc(dayName(x.d))} ${fmtDM(x.d)}: ${x.list.length} coisas</h2>
    <p class="muted">No máximo <b>${R.SETE}</b> por dia. Marque as <b>${R.SETE} prioridades</b>; as outras vão pro <b>próximo dia com vaga</b>, sem custo e sem mosca.${x.list.some(locked) ? ' As atrasadas (🔒) ficam: elas usam o adiar normal.' : ''}</p>
    <p class="sete-n meta"><b class="num">0</b>/${R.SETE} escolhidas</p>
    <div class="list">${x.list.map((t) => `<label class="li"><input type="checkbox" name="fica" value="${t.id}" ${marcadas.has(t.id) ? 'checked' : ''} ${locked(t) ? 'disabled data-lock' : ''}> <span class="lt">${locked(t) ? '🔒 ' : ''}${t.prio ? '🐸 ' : ''}${t.star ? '⭐ ' : ''}${esc(clean(t.text))}<small>${t.at ? t.at + ' · ' : ''}${esc(R.findBlock(S, t.block) ? R.blockName(R.findBlock(S, t.block)) : '')}</small></span></label>`).join('')}</div>
    <div class="actions"><button type="button" class="btn" data-act="sete-fecha" data-k="${x.d}|${x.list.length}">DEPOIS</button><button class="btn pri" data-sete-ok>FICAM ESTAS ✓</button></div></form>`, { wide: true });
  const conta = () => { const n = m.querySelectorAll('[name=fica]:checked').length, ok = m.querySelector('[data-sete-ok]'); m.querySelector('.sete-n .num').textContent = n; m.querySelector('.sete-n').classList.toggle('bad', n > R.SETE); if (ok) ok.disabled = n > R.SETE; };
  m?.addEventListener('change', conta); if (m) conta();
}

export function extendIdeias(ACTIONS, FORMS) {
  Object.assign(ACTIONS, {
    'ideia-new': () => openIdeias(),
    'ideias-open': () => openIdeias(false),
    'ideia-org': (d) => { const x = ideias().find((i) => i.id === d.id); if (!x) return; closeModal(); setTimeout(() => quickAdd(x.text, '', 'task', x.id), 60); },
    'ideia-del': (d) => { A.delIdeia(d.id); sfx('trash'); openIdeias(false); },
    'sete-fecha': (d) => { fechou.add(d.k); closeModal(); toast('📅 Fica pra depois: a 📬 lembra desse dia cheio.'); },
    'sete-open': () => openSete(),
  });
  FORMS['ideia-add'] = (f) => { const t = f.text.value.trim(); if (!t) return; A.addIdeia(t); sfx('drop'); openIdeias(); };
  FORMS.sete = (f) => {
    const fica = new Set([...f.querySelectorAll('[name=fica]:checked')].map((x) => x.value));
    if (fica.size > R.SETE) { toast(`Escolha no máximo ${R.SETE}.`, 'bad'); return; }
    const sai = [...f.querySelectorAll('[name=fica]:not(:checked):not([data-lock])')].map((x) => x.value);
    closeModal(); if (sai.length) { A.seteMove(f.dataset.d, sai); sfx('tab'); }
    setTimeout(seteCheck, 500); // outro dia cheio? a próxima janela
  };
}
