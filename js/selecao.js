// v10.7 (pedido do dono): SELECIONAR VÁRIAS, igual arquivo no computador.
// Shift + clique no ☐ seleciona do último clicado até este (não conclui mais); Ctrl/⌘ + clique põe ou tira uma.
// No celular: segure numa tarefa e passe o dedo por cima das outras.
// Com tarefas selecionadas aparece a barra de baixo: ✓ CONCLUIR, 📅 DATA (v11.3: a mesma data pra todas), 📦 MOVER PRA, ↳ VIRAR PASSO DE, ✨ VIRAR BLOCO, 📅 AMANHÃ.
// E arrastar (⠿) uma das selecionadas leva TODAS juntas (arrastar.js). Cada ação é um ↩ só (A.batch).
// v11.4 (pedido do dono): BLOCOS também: Ctrl/⌘ + clique na FITA põe ou tira o bloco da seleção; a barra vira a dos blocos
// (📦 MOVER pra uma caderneta ou janela, 📅 DATA, ✓ CONCLUIR, 💥 EXPLODIR). Tarefas e blocos não se misturam: escolher um limpa o outro.
import { S } from './store.js';
import * as R from './rules.js';
import * as A from './actions.js';
import { esc, today, addDays } from './util.js';
import { openModal, closeModal, toast, ask } from './ui.js';
import { sfx } from './audio.js';
import { destOptions, destBlock } from './organiza.js';

const SEL = new Set(), BSEL = new Set();
const BL = (id) => S.quests?.blocks.find((b) => b.id === id);
const bOpen = (id) => { const b = BL(id); return b && b.st !== 'done'; };
const T = (id) => S.quests?.tasks.find((t) => t.id === id);
/** a ordem da tela (de cima pra baixo) */
const screenOrder = () => [...document.querySelectorAll('#main li.task[data-id]')].map((li) => li.dataset.id);
/** as selecionadas na ordem da tela; sem as que são passo de outra também selecionada (o passo já vai junto com o pai) */
/** v11.3: quantas das selecionadas vão pra DEPOIS do prazo que tinham (é adiar: custa e junta mosca) e o preço somado */
function custoData(ids, due) {
  let adia = 0, xp = 0;
  for (const id of ids) { const t = T(id); if (!t || !t.due || (due && due <= t.due)) continue; adia++; xp += A.reschedCost(t, due) || 0; }
  return { adia, xp };
}
export function selIds() {
  const ord = screenOrder(), list = [...SEL].filter((id) => T(id) && selOk(T(id)));
  const inSel = (t) => { for (let p = t.parent && T(t.parent), n = 0; p && n < 20; p = p.parent && T(p.parent), n++) if (SEL.has(p.id)) return true; return false; };
  return list.filter((id) => !inSel(T(id))).sort((a, b) => (ord.indexOf(a) + 1 || 1e6) - (ord.indexOf(b) + 1 || 1e6));
}
export const selHas = (id) => SEL.has(id);
export const selCount = () => SEL.size;
/** v12.1 (pedido do dono): o 🔁 vai e volta 📨 enviado também entra na seleção (Ctrl/Shift), pra mover junto */
const selOk = (t) => R.isOpen(t) || t.st === 'sent';
export function selAdd(id) { if (id && T(id) && selOk(T(id))) { SEL.add(id); BSEL.clear(); } }
export function selToggle(id) { if (SEL.has(id)) SEL.delete(id); else selAdd(id); selPaint(true); }
/** Shift + clique: do `from` até o `to`, na ordem que a tela tinha (`boxes`) */
export function selRange(from, to, boxes) {
  const i = boxes.indexOf(from), j = boxes.indexOf(to);
  if (i < 0 || j < 0) { selToggle(to); return; }
  if (!SEL.size) selAdd(from);
  for (const id of boxes.slice(Math.min(i, j), Math.max(i, j) + 1)) selAdd(id);
  sfx('pick'); selPaint(true);
}
export function selClear() { SEL.clear(); BSEL.clear(); selPaint(); }
/** v11.4: Ctrl/⌘ + clique na fita */
export function bselToggle(id) { if (BSEL.has(id)) BSEL.delete(id); else if (bOpen(id)) { BSEL.add(id); SEL.clear(); } selPaint(true); }
const bselIds = () => [...BSEL].filter(bOpen);

/** depois de cada redesenho: marca as linhas e mostra/esconde a barra */
export function selPaint(pop) {
  for (const id of [...SEL]) if (!T(id) || !R.isOpen(T(id))) SEL.delete(id);
  document.querySelectorAll('li.task.sel-on').forEach((li) => { if (!SEL.has(li.dataset.id)) li.classList.remove('sel-on'); });
  let k = 0;
  for (const id of SEL) document.querySelectorAll(`li.task[data-id="${id}"]`).forEach((li) => { if (!li.classList.contains('sel-on')) { li.classList.add('sel-on'); if (pop) { li.style.setProperty('--sel-i', k++); li.classList.add('sel-pop'); } } });
  for (const id of [...BSEL]) if (!bOpen(id)) BSEL.delete(id);
  document.querySelectorAll('.mitem.bsel-on').forEach((m) => { if (!BSEL.has(m.querySelector(':scope > .fita')?.dataset.id)) m.classList.remove('bsel-on'); });
  for (const id of BSEL) document.querySelectorAll(`.fita[data-id="${id}"]`).forEach((f) => { const m = f.closest('.mitem'); if (m && !m.classList.contains('bsel-on')) { m.classList.add('bsel-on'); if (pop) m.classList.add('sel-pop'); } });
  let bar = document.getElementById('selbar');
  if (BSEL.size) return blockBar(bar, pop);
  if (!SEL.size) { if (bar) { bar.classList.add('out'); setTimeout(() => { if (!SEL.size) bar.remove(); }, 220); } document.body.classList.remove('has-sel'); return; }
  document.body.classList.add('has-sel');
  if (!bar) { bar = document.createElement('div'); bar.id = 'selbar'; bar.setAttribute('role', 'toolbar'); bar.setAttribute('aria-label', 'tarefas selecionadas'); document.body.appendChild(bar); }
  bar.classList.remove('out');
  const n = SEL.size, hoje = [...SEL].some((id) => T(id)?.due === today());
  bar.innerHTML = `<b class="sel-n" title="tarefas selecionadas">${n}</b><span class="sel-l">selecionada${n > 1 ? 's' : ''}</span>
    <button class="btn sm pri" data-act="sel-done" title="Conclui todas (↩ desfaz)">✓ CONCLUIR</button>
    <button class="btn sm" data-act="sel-date" title="Dá a mesma data pra todas de uma vez">📅 DATA</button>
    <button class="btn sm" data-act="sel-move" title="Leva todas pra outro bloco (os passos ↳ vão junto)">📦 MOVER</button>
    <button class="btn sm" data-act="sel-step" title="Todas viram passos ↳ de uma tarefa">↳ PASSO DE</button>
    ${[...SEL].some((id) => S.quests.tasks.find((t) => t.id === id)?.parent) ? '<button class="btn sm" data-act="sel-unnest" title="As que são passo ↳ viram tarefas normais">↰ TAREFA</button>' : ''}
    <button class="btn sm" data-act="sel-block" title="Junta todas num bloco novo">✨ BLOCO</button>
    ${hoje ? '<button class="btn sm" data-act="sel-tomorrow" title="As de HOJE vão pra AMANHÃ (sem custo)">📅 AMANHÃ</button>' : ''}
    <button class="btn sm ghost" data-act="sel-clear" title="Tirar a seleção (Esc)">✕</button>
    <small class="sel-dica">arraste uma pelo ⠿: vão todas juntas</small>`;
  if (pop) { bar.classList.remove('bump'); void bar.offsetWidth; bar.classList.add('bump'); }
}

/** v11.4: a barra de baixo quando há BLOCOS selecionados */
function blockBar(bar, pop) {
  document.body.classList.add('has-sel');
  if (!bar) { bar = document.createElement('div'); bar.id = 'selbar'; bar.setAttribute('role', 'toolbar'); document.body.appendChild(bar); }
  bar.setAttribute('aria-label', 'blocos selecionados'); bar.classList.remove('out');
  const ids = bselIds(), n = ids.length, abertas = ids.some((id) => S.quests.tasks.some((t) => t.block === id && R.isOpen(t)));
  bar.innerHTML = `<b class="sel-n" title="blocos selecionados">${n}</b><span class="sel-l">bloco${n > 1 ? 's' : ''}</span>
    <button class="btn sm pri" data-act="bsel-move" title="Guarda numa caderneta ou manda pra outra janela">📦 MOVER</button>
    <button class="btn sm" data-act="bsel-date" title="Dá o mesmo prazo pra todos">📅 DATA</button>
    ${abertas ? '<button class="btn sm" data-act="bsel-done" title="Conclui todas as tarefas abertas deles (↩ desfaz)">✓ CONCLUIR</button>' : ''}
    ${abertas ? '<button class="btn sm" data-act="bsel-explode" title="Cada tarefa aberta vira um bloco; os blocos escolhidos são concluídos e somem">💥 EXPLODIR</button>' : ''}
    <button class="btn sm ghost" data-act="sel-clear" title="Tirar a seleção (Esc)">✕</button>
    <small class="sel-dica">Ctrl + clique na fita põe ou tira</small>`;
  if (pop) { bar.classList.remove('bump'); void bar.offsetWidth; bar.classList.add('bump'); }
}
/** destinos do MOVER dos blocos: as cadernetas (por janela) e as janelas soltas */
function blockDests() {
  const wins = [...R.assuntos(S).slice(1), ['bs', '👹 BOSSES']];
  const cads = S.quests.cadernetas || [];
  return `<optgroup label="Solto na janela">${wins.map(([k, nm]) => `<option value="${k}">${esc(nm)}</option>`).join('')}</optgroup>`
    + (cads.length ? `<optgroup label="Numa caderneta">${cads.map((c) => `<option value="cad:${c.id}">📒 ${esc(c.name)} · ${esc((wins.find(([k]) => k === c.win) || [, ''])[1])}</option>`).join('')}</optgroup>` : '');
}
const bdone = (msg) => { BSEL.clear(); sfx('drop'); selPaint(); if (msg) toast(msg, 'good'); };
// ───── o que fazer com as selecionadas ─────
const done = (msg) => { SEL.clear(); sfx('drop'); selPaint(); if (msg) toast(msg, 'good'); };
/** tarefas abertas que podem receber passos: as dos mesmos blocos primeiro */
function parentOptions(ids) {
  const blocks = [...new Set(ids.map((id) => T(id)?.block).filter(Boolean))];
  const fam = new Set(ids.flatMap((id) => [id, ...A.descendants(T(id)).map((x) => x.id)]));
  const ok = (t) => t.block && R.isOpen(t) && !fam.has(t.id);
  const grp = (bid) => { const b = R.findBlock(S, bid); const ts = S.quests.tasks.filter((t) => t.block === bid && ok(t)).sort((a, z) => a.ord - z.ord); return ts.length ? `<optgroup label="${esc(R.blockName(b || { title: '?' }))}">${ts.map((t) => `<option value="${t.id}">${esc(t.text.replace(/\s*\(\d+\s*XP\)/i, '').slice(0, 70))}</option>`).join('')}</optgroup>` : ''; };
  const others = S.quests.blocks.filter((b) => b.st !== 'done' && !blocks.includes(b.id)).map((b) => b.id);
  return blocks.map(grp).join('') + others.map(grp).join('');
}
function moveTo(blockId, ids = selIds()) {
  if (!blockId || !ids.length) return;
  A.batch('mover várias', () => { for (const id of ids) if (T(id)?.block !== blockId) A.moveToBlock(id, blockId); });
  const b = R.findBlock(S, blockId);
  done(`📦 ${ids.length} tarefa(s) foram pra <b>${esc(R.blockName(b || { title: '' }))}</b>. ↩ desfaz.`);
}
export function stepInto(parentId, ids = selIds()) {
  const p = T(parentId), list = ids.filter((id) => id !== parentId);
  if (!p || !list.length) return;
  let err = null;
  A.batch('virar passos', () => { for (const id of list) { const r = A.nestTask(id, parentId); if (r?.error) err = r.error; } });
  if (err && list.length === 1) { toast(esc(err), 'bad'); return; }
  done(`↳ ${list.length} tarefa(s) viraram passos de <b>${esc(p.text.replace(/^↳\s*/, '').slice(0, 50))}</b>. ↩ desfaz.`);
}
/** junta as selecionadas num BLOCO novo. `key` = janela já escolhida (soltou fora dos blocos) */
export function blockModal(key = '', ids = selIds()) {
  if (!ids.length) return;
  const first = T(ids[0]), fb = first && R.findBlock(S, first.block);
  key ||= fb ? (fb.win ? 'w:' + fb.win : fb.group === 'bs' ? 'bd' : fb.group) : 'bd';
  const wins = R.assuntos(S).slice(1);
  openModal(`<form data-form="sel-block" data-ids="${ids.join(',')}" autocomplete="off"><h2>✨ juntar num bloco novo</h2>
    <p class="muted">${ids.length} tarefa(s) viram as tarefas de um bloco novo (os passos ↳ vão junto).</p>
    <label class="lbl" for="sb-name">Nome do bloco</label><input class="inp" id="sb-name" name="name" required maxlength="80" data-kbd value="${esc((first?.text || '').replace(/^↳\s*/, '').replace(/\s*\(\d+\s*XP\)/i, '').slice(0, 60))}">
    <label class="lbl" for="sb-win">Janela</label><select class="inp" id="sb-win" name="win">${wins.map(([k, n]) => `<option value="${k}" ${k === key ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>
    <div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">✨ CRIAR BLOCO</button></div></form>`);
}

export function extendSelecao(ACTIONS, FORMS) {
  Object.assign(ACTIONS, {
    'sel-clear': () => { selClear(); sfx('tab'); },
    'sel-done': () => { const ids = selIds(); if (!ids.length) return; const r = A.doneMany(ids); if (r?.error) { sfx('error'); toast(esc(r.error), 'bad'); return; } SEL.clear(); sfx('ready'); selPaint(); },
    'sel-tomorrow': () => { const ids = selIds().filter((id) => T(id)?.due === today()); if (!ids.length) return; A.pushTomorrow(ids); done(`📅 ${ids.length} tarefa(s) pra AMANHÃ (${addDays(today(), 1).slice(8)}/${addDays(today(), 1).slice(5, 7)}).`); },
    'sel-move': () => {
      const ids = selIds(); if (!ids.length) return;
      openModal(`<form data-form="sel-move" autocomplete="off"><h2>📦 mover ${ids.length} tarefa(s)</h2>
        <label class="lbl" for="sm-d">Pra qual bloco</label><select class="inp" id="sm-d" name="dest">${destOptions('')}</select>
        <div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">📦 MOVER</button></div></form>`);
    },
    'sel-unnest': () => { const ids = [...SEL].filter((id) => S.quests.tasks.find((t) => t.id === id)?.parent); A.batch('virar tarefas', () => { for (const id of ids) A.unnestTask(id); }, `↰ ${ids.length} virou(aram) tarefa normal.`); SEL.clear(); sfx('drop'); selPaint(); },
    'sel-step': () => {
      const ids = selIds(); if (!ids.length) return;
      const opts = parentOptions(ids);
      if (!opts) { toast('Não achei uma tarefa aberta pra receber os passos.', 'bad'); return; }
      openModal(`<form data-form="sel-step" autocomplete="off"><h2>↳ virar passos</h2><p class="muted">${ids.length} tarefa(s) viram passos ↳ (na ordem da tela) de:</p>
        <select class="inp" name="parent" size="8" required>${opts}</select>
        <div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">↳ VIRAR PASSOS</button></div></form>`);
    },
    'sel-block': () => blockModal(),
    // v11.3 (pedido do dono): "selecionar várias com Shift e dar a mesma data pra todas de uma vez"
    'sel-date': () => {
      const ids = selIds(); if (!ids.length) return;
      const td = today(), tm = addDays(td, 1);
      openModal(`<form data-form="sel-date" autocomplete="off"><h2>📅 data pra ${ids.length} tarefa${ids.length > 1 ? 's' : ''}</h2>
        <label class="lbl" for="sd-d">Nova data</label><input class="inp" type="date" id="sd-d" name="due" value="${tm}" min="${td}">
        <p class="muted sd-cost" style="margin-top:8px"></p>
        <div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">📅 DAR A DATA</button></div></form>`);
      const f = document.querySelector('form[data-form="sel-date"]'), out = f?.querySelector('.sd-cost');
      const conta = () => { const c = custoData(ids, f.due.value || null); out.innerHTML = c.adia ? `${c.adia} delas vão pra depois do prazo que tinham: custa <b>${c.xp} XP</b> e cada uma ganha uma mosca (como adiar uma por uma).` : 'Nenhuma é adiada: sem custo.'; };
      f?.due.addEventListener('change', conta); f?.due.addEventListener('input', conta); conta();
    },
  });
  Object.assign(ACTIONS, {
    // v11.4: BLOCOS selecionados
    'bsel-move': () => {
      const ids = bselIds(); if (!ids.length) return;
      openModal(`<form data-form="bsel-move" autocomplete="off"><h2>📦 mover ${ids.length} bloco${ids.length > 1 ? 's' : ''}</h2>
        <label class="lbl" for="bm-d">Pra onde</label><select class="inp" id="bm-d" name="dest">${blockDests()}</select>
        <div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">📦 MOVER</button></div></form>`);
    },
    'bsel-date': () => {
      const ids = bselIds(); if (!ids.length) return;
      openModal(`<form data-form="bsel-date" autocomplete="off"><h2>📅 prazo pra ${ids.length} bloco${ids.length > 1 ? 's' : ''}</h2>
        <label class="lbl" for="bd-d">Novo prazo</label><input class="inp" type="date" id="bd-d" name="due" value="${addDays(today(), 7)}">
        <p class="muted" style="margin-top:8px">Muda só o prazo dos blocos (as tarefas de dentro ficam como estão).</p>
        <div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">📅 DAR O PRAZO</button></div></form>`);
    },
    'bsel-done': () => {
      const ids = bselIds().filter((id) => S.quests.tasks.some((t) => t.block === id && R.isOpen(t))); if (!ids.length) return;
      A.batch('concluir blocos', () => { for (const id of ids) A.doneAll(id); });
      BSEL.clear(); sfx('ready'); selPaint(); toast(`✓ ${ids.length} bloco${ids.length > 1 ? 's' : ''} concluído${ids.length > 1 ? 's' : ''}. ↩ desfaz.`, 'good');
    },
    'bsel-explode': () => {
      const ids = bselIds().filter((id) => S.quests.tasks.some((t) => t.block === id && R.isOpen(t))); if (!ids.length) return;
      ask('💥 Explodir os blocos?', `${ids.length} bloco(s): cada tarefa aberta vira um bloco novo e eles são concluídos e somem. Dá pra desfazer no ↩.`, '💥 EXPLODIR', false).then((ok) => {
        if (!ok) return;
        sfx('explode'); A.batch('explodir blocos', () => { for (const id of ids) A.explodeBlock(id); });
        bdone(`💥 ${ids.length} bloco(s) explodido(s). ↩ desfaz.`);
      });
    },
  });
  Object.assign(FORMS, {
    'bsel-move': (f) => { const ids = bselIds(), dest = f.dest.value; closeModal(); if (!ids.length || !dest) return; A.moveBlocks(ids, dest); bdone(); },
    'bsel-date': (f) => { const ids = bselIds(), due = f.due.value || null; closeModal(); if (!ids.length) return; A.batch('prazo pra vários blocos', () => { for (const id of ids) A.updateBlock(id, { due }); }); bdone(`📅 ${ids.length} bloco(s) ${due ? `com prazo ${due.slice(8)}/${due.slice(5, 7)}` : 'sem prazo'}. ↩ desfaz.`); },
    'sel-date': (f) => {
      const ids = selIds(), due = f.due.value || null; if (!ids.length || !due) return;
      const c = custoData(ids, due), bal = R.totals(S).balance;
      if (c.xp > bal) { sfx('error'); toast(`Faltam ${c.xp - bal} XP pra adiar todas (custa ${c.xp} XP).`, 'bad'); return; }
      closeModal();
      const r = A.batch('data pra várias', () => { for (const id of ids) { const t = T(id); if (t && t.due !== due) A.updateTask(id, { due }); } });
      if (r?.error) { sfx('error'); toast(esc(r.error), 'bad'); return; }
      done(`📅 ${ids.length} tarefa(s) pra ${due.slice(8)}/${due.slice(5, 7)}${c.xp ? ` · −${c.xp} XP` : ''}. ↩ desfaz.`);
    },
    'sel-move': (f) => { const b = destBlock(f.dest.value); closeModal(); moveTo(b); },
    'sel-step': (f) => { const p = f.parent.value; closeModal(); stepInto(p); },
    'sel-block': (f) => {
      const ids = f.dataset.ids.split(',').filter(Boolean), name = f.name.value.trim(), key = f.win.value;
      if (!name) return;
      const w = key.startsWith('w:') && R.windows(S).find((x) => 'w:' + x.id === key);
      closeModal();
      let bid = null;
      A.batch('juntar num bloco', () => { const r = A.addBlock(w ? w.base : key, name, w ? { win: w.id } : {}); bid = r?.block?.id; if (bid) for (const id of ids) A.moveToBlock(id, bid); });
      if (!bid) return;
      done(`✨ Bloco novo <b>${esc(name)}</b> com ${ids.length} tarefa(s). ↩ desfaz.`);
    },
  });
  // v11.4: Ctrl/⌘ + clique na fita de um bloco = seleciona (o arrastar ignora o Ctrl: arrastar.js e mural.js)
  document.addEventListener('click', (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    const f = e.target.closest?.('.fita[data-handle="block"][data-id]'); if (!f) return;
    e.preventDefault(); e.stopPropagation(); bselToggle(f.dataset.id); sfx('pick');
  }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && (SEL.size || BSEL.size) && !document.querySelector('.overlay')) selClear(); });
}
/** arrastar várias (arrastar.js): soltar num bloco / antes de uma tarefa */
export function dropMany(ids, { block, before }) {
  if (!block) return false;
  A.batch('mover várias', () => { for (const id of ids) if (id !== before) A.dropTask(id, { block, before }); });
  done(ids.length > 1 ? `📦 ${ids.length} tarefas mudaram juntas. ↩ desfaz.` : '');
  return true;
}
