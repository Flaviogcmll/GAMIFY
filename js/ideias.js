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
import { setDue } from './remarcar.js';
import { fixar, soltar, fixado } from './fixo.js';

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
// v13.4 (pedido do dono: "a janela FICAM PRA DEPOIS é confusa e remarcar não funciona direito, refaz"): agora é LINHA POR LINHA.
// Cada coisa do dia cheio tem os botões dela: ✓ FICA · → AMANHÃ · +3 · 📅 OUTRO DIA. Cada toque já resolve (sem marcar e confirmar).
// Sem cadeado: a atrasada também sai daqui, pelo adiar normal (setDue). Fechou no meio = aviso preso (fixo.js) até o dia caber.
const fechou = new Set(); // dias/contagens que você soltou no × do aviso (só nesta abertura)
const ficam = new Set(); // as que você disse ✓ FICA (só pra tela: elas descem pra parte de baixo)
let seteDia = '';
export const setePending = () => { try { return R.diaLotado(S); } catch { return null; } };
const seteLabel = () => { if (!S.core) return undefined; const x = setePending(); return x ? `📅 ${dayName(x.d)} ${fmtDM(x.d)}: ${x.list.length} coisas · cabem ${R.SETE}` : null; };
const prende = () => fixar('sete', { label: seteLabel, go: () => openSete() });
/** depois de cada mudança: se algum dia passou de 7, abre a janela (uma de cada vez) */
export function seteCheck() {
  if (!S.core || modalOpen()) return false;
  const x = setePending(); if (!x || fechou.has(x.d + '|' + x.list.length) || fixado('sete')) return false;
  openSete(x); return true;
}
const origem = (t) => { const b = t.block && R.findBlock(S, t.block); if (!b) return ''; const w = b.group === 'bs' ? 'BOSSES' : R.winOf(S, b)?.name || R.GROUPS[b.group]?.short || ''; const m = t.parent && S.quests.tasks.find((x) => x.id === t.parent); return `${w ? w + ' › ' : ''}◆ ${R.blockName(b)}${m ? ' › ' + clean(m.text) : ''}`; };
function seteHtml(x) {
  const td = today(), late = (t) => !!(t.due && t.due < td), sobra = x.list.length - R.SETE;
  const ord = [...x.list.filter((t) => !ficam.has(t.id)), ...x.list.filter((t) => ficam.has(t.id))];
  const row = (t) => { const fi = ficam.has(t.id);
    return `<div class="li sete-row ${fi ? 'fica' : ''} ${late(t) ? 'late' : ''}"><div class="lt"><b data-full="${esc(clean(t.text))}">${t.prio ? '🐸 ' : ''}${t.star ? '⭐ ' : ''}${esc(clean(t.text))}</b><small>${late(t) ? `⏰ atrasada desde ${fmtDM(t.due)} · ` : ''}${t.at ? '🕐 ' + t.at + ' · ' : ''}${esc(origem(t))}</small></div>
      <span class="sete-acts"><button type="button" class="btn sm ${fi ? 'good' : 'ghost'}" data-act="sete-fica" data-id="${t.id}" title="Fica neste dia">✓ FICA</button><button type="button" class="btn sm" data-act="sete-vai" data-id="${t.id}" data-n="1" title="Vai pra ${fmtDM(addDays(x.d < td ? td : x.d, 1))}">→ AMANHÃ</button><button type="button" class="btn sm" data-act="sete-vai" data-id="${t.id}" data-n="3" title="Vai pra ${fmtDM(addDays(x.d < td ? td : x.d, 3))}">+3</button><input type="date" class="inp sete-dia" data-sete-dia="${t.id}" min="${td}" placeholder="📅 OUTRO DIA" aria-label="Outro dia" title="📅 Outro dia"></span></div>`; };
  return `<div class="sete">${quem('rosemia', 4, sorte([`As cartas não mentem: ${x.list.length} num dia só não cabe. Uma por uma, menino.`, 'Dia com mais de 7 vira dia nenhum. Decide linha por linha.']))}
    <h2>📅 ${esc(dayName(x.d))} ${fmtDM(x.d)}: <b class="num">${x.list.length}</b> coisas</h2>
    <p class="sete-n ${sobra > 0 ? 'bad' : 'ok'}">${sobra > 0 ? `Cabem <b class="num">${R.SETE}</b>. Tire mais <b class="num">${sobra}</b>.` : '✓ Cabe!'} <small class="meta">Tirar daqui é de graça${x.list.some(late) ? ' (a atrasada usa o adiar de sempre)' : ''}.</small></p>
    <div class="list sete-l">${ord.map(row).join('')}</div>
    <div class="actions"><button type="button" class="btn" data-act="sete-resto" title="As que você não disse ✓ FICA vão pro próximo dia com vaga (as atrasadas ficam)">→ RESTO PRO PRÓXIMO DIA COM VAGA</button><button type="button" class="btn pri" data-close>DEPOIS</button></div></div>`;
}
export function openSete(x = setePending()) {
  if (!x) { soltar('sete'); toast('📅 Nenhum dia passou de 7. Trem bão!', 'good'); return; }
  if (seteDia !== x.d) { ficam.clear(); seteDia = x.d; }
  openModal(seteHtml(x), { wide: true, onClose: () => { if (setePending()) prende(); else soltar('sete'); } });
  soltar('sete');
}
/** redesenha no lugar; se o dia já cabe, passa pro próximo dia cheio (ou fecha) */
function seteRedraw() {
  setTimeout(() => {
    const x = setePending(), m = document.querySelector('.modal .sete');
    if (!x) { if (m) closeModal(); soltar('sete'); toast('📅 Pronto: nenhum dia passa de 7.', 'good'); window.__render?.(); return; }
    if (x.d !== seteDia) { toast(`📅 ${fmtDM(seteDia)} coube! Agora ${dayName(x.d)} ${fmtDM(x.d)}.`, 'good'); ficam.clear(); seteDia = x.d; }
    if (m) { m.outerHTML = seteHtml(x); window.__deaccent?.(document.querySelector('.modal')); } else if (!modalOpen()) openSete(x);
    window.__render?.();
  }, 80);
}
async function seteVai(id, day) {
  const t = S.quests.tasks.find((y) => y.id === id); if (!t) return;
  ficam.delete(id);
  if (t.due && t.due < today()) await setDue(id, day, { quick: true, reopen: () => seteRedraw() }); // atrasada: o adiar de sempre
  else A.seteMoveTo(seteDia, id, day);
  sfx('tab'); seteRedraw();
}

export function extendIdeias(ACTIONS, FORMS) {
  Object.assign(ACTIONS, {
    'ideia-new': () => openIdeias(),
    'ideias-open': () => openIdeias(false),
    'ideia-org': (d) => { const x = ideias().find((i) => i.id === d.id); if (!x) return; closeModal(); setTimeout(() => quickAdd(x.text, '', 'task', x.id), 60); },
    'ideia-del': (d) => { A.delIdeia(d.id); sfx('trash'); openIdeias(false); },
    'sete-open': () => openSete(),
    'sete-fica': (d) => { if (ficam.has(d.id)) ficam.delete(d.id); else ficam.add(d.id); sfx('tab'); seteRedraw(); },
    'sete-vai': (d) => { const td = today(); seteVai(d.id, addDays(seteDia < td ? td : seteDia, +d.n || 1)); },
    'sete-resto': () => { const x = setePending(); if (!x) return seteRedraw(); const td = today(), ids = x.list.filter((t) => !ficam.has(t.id) && !(t.due && t.due < td)).map((t) => t.id); if (!ids.length) { toast('Nada pra mover: marque ✓ FICA só nas que ficam.'); return; } const sobra = x.list.length - R.SETE, mv = ids.slice(-Math.max(sobra, 0)); if (!mv.length) return seteRedraw(); A.seteMove(x.d, mv); sfx('tab'); seteRedraw(); },
  });
  FORMS['ideia-add'] = (f) => { const t = f.text.value.trim(); if (!t) return; A.addIdeia(t); sfx('drop'); openIdeias(); };
}
// 📅 OUTRO DIA: o calendário de cada linha
addEventListener('change', (e) => { const i = e.target.closest?.('[data-sete-dia]'); if (i && i.value) seteVai(i.dataset.seteDia, i.value); });
