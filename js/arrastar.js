// ARRASTAR com dedo ou mouse: tarefas e blocos nas MISSÕES, tarefa da fila pra um dia (PC) e a ordem das janelas.
// (veio do v3.js e do v4.js na faxina técnica)
import { sfx } from './audio.js';
import { selHas, selCount, selIds, blockModal, stepInto, dropMany } from './selecao.js';
import { S } from './store.js';
import * as A from './actions.js';
import * as R from './rules.js';
import { toast, ask } from './ui.js';
import { quem } from './elenco.js';
import { esc, today, fmtN, arrastoOn, arrastoOff } from './util.js';
import { setDue } from './remarcar.js';

const ls = {
  get: (k, d = null) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } },
  del: (k) => { try { localStorage.removeItem(k); } catch { /* */ } },
};
let renderFn = () => {};

// ───────────── arrastar com dedo ou mouse (tarefas e blocos) ─────────────
let drag = null;
function targetAt(x, y, kind) {
  const el = document.elementFromPoint(x, y);
  if (!el) return null;
  if (kind !== 'task') { const t = blockTarget(el, x, y); if (t) { t.inCad = el.closest('.caderneta[data-cad]')?.dataset.cad || null; if (t.inCad && !t.li && !t.after && !t.merge) t.hl = el.closest('.cad-folhas'); } return t; } // v11.1: solto no papel da caderneta = guarda nela
  if (kind === 'task') {
    const li = el.closest('li.task'), zone = el.closest('[data-drop-cat],[data-drop-area],[data-drop-block],[data-drop-cor]');
    if (!zone) { const grp = el.closest('.group[data-win]'); return grp && !el.closest('article.block') ? { toBlock: grp, zone: el.closest('.cad-folhas, .cad-capa') || grp, cad: el.closest('.caderneta[data-cad]')?.dataset.cad || null } : null; } // v11.1: dentro de uma caderneta, o bloco novo nasce nela // v9.9: solta fora de qualquer bloco = vira bloco nesta janela
    const other = li && li.dataset.id !== drag.id && !drag.multi?.includes(li.dataset.id) ? li : null; // v10.7: nem em cima de uma das selecionadas
    // v9.0 (pedido do dono): soltar EM CIMA de outra subtarefa do bloco (metade de baixo da linha) = vira passo ↳ dela
    // v10.7 (pedido do dono): soltar em cima de um PASSO também vale (passo do passo do passo, arrastando)
    if (other && zone.dataset.dropBlock) { const r = other.getBoundingClientRect(); if (y > r.top + r.height * 0.4) return { nest: other, zone }; }
    return { li: other, zone };
  }
  return null;
}
function blockTarget(el, x, y) {
  const art = el.closest('article.block'), col = el.closest('.group[data-group]');
  // v10.24 📒 CADERNETA: soltar na CAPA guarda o bloco nela (dentro dela aberta também vale; fora de qualquer caderneta = sai dela)
  const capa = el.closest('[data-cad-drop]');
  if (capa && col) return { cad: capa, zone: capa, grp: col };
  // v7.0: a coluna (0 a 2) onde o bloco vai cair. No celular as colunas viram uma só: aí não muda a coluna, só a ordem
  const mc = matchMedia('(max-width: 860px)').matches ? null : el.closest('.mcol[data-col]');
  // v10.1 (pedido do dono): dá pra soltar ABAIXO de um bloco: a faixa de baixo do bloco (os últimos 30 px, ou a metade de baixo
  // de um bloco recolhido) põe o bloco depois dele, não por cima
  if (art && art.dataset.dropBlock !== drag.id) {
    const r = art.getBoundingClientRect(), low = art.classList.contains('collapsed') ? y > r.top + r.height / 2 : y > r.bottom - 30;
    if (low) { // o bloco de baixo (cada bloco mora numa caixinha .mitem): pula o próprio bloco que está sendo arrastado
      const artOf = (n) => (n?.matches?.('article.block') ? n : n?.querySelector?.('article.block')) || null;
      let nx = (art.closest('.mitem') || art).nextElementSibling;
      while (nx && (!artOf(nx) || artOf(nx).dataset.dropBlock === drag.id)) nx = nx.nextElementSibling;
      return col ? { li: artOf(nx), after: art, zone: col, mc } : null;
    }
  }
  // v9.0 (pedido do dono): soltar um bloco DENTRO de outro bloco aberto (na lista de tarefas dele) = vira subtarefa dele
  const body = el.closest('article.block:not(.collapsed) .bbody'), host = body?.closest('article.block[data-drop-block]');
  if (host && host.dataset.dropBlock !== drag.id) return { merge: host, zone: col }; // v10.7: nos BOSSES também (pedido do dono: mesmas funções em todas as janelas)
  return col ? { li: art && art.dataset.dropBlock !== drag.id ? art : null, zone: col, mc } : null;
}
document.addEventListener('pointerdown', (e) => {
  const h = e.target.closest('[data-handle]');
  if (!h || (h.dataset.handle !== 'task' && h.dataset.handle !== 'block')) return;
  if (h.dataset.handle === 'block' && (e.ctrlKey || e.metaKey)) return; // v11.4: Ctrl + clique na fita = selecionar o bloco (selecao.js)
  e.preventDefault();
  if (drag) limpaArrasto(); // sobrou um arrasto de antes (o soltar se perdeu): começa limpo
  const src = h.dataset.handle === 'task' ? h.closest('li.task') : h.closest('article.block') || h.closest('.mitem')?.querySelector(':scope > article.block'); // v10.22: a FITA mora fora do bloco
  if (!src) return;
  drag = { kind: h.dataset.handle, id: h.dataset.id, src, x0: e.clientX, y0: e.clientY, on: false };
  h.setPointerCapture?.(e.pointerId);
});
document.addEventListener('pointermove', (e) => {
  if (!drag) return;
  if (!drag.on) {
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6) return;
    drag.on = true; arrastoOn();
    sfx('pick');
    drag.ghost = drag.src.cloneNode(true); drag.ghost.className += ' drag-ghost'; drag.ghost.style.width = drag.src.offsetWidth + 'px';
    // v10.7 (pedido do dono): arrastar uma das SELECIONADAS leva todas: o fantasma vira uma pilha com o número
    if (drag.kind === 'task' && selHas(drag.id) && selCount() > 1) {
      drag.multi = selIds(); if (!drag.multi.includes(drag.id)) drag.multi.unshift(drag.id);
      drag.ghost.classList.add('multi'); drag.ghost.dataset.n = drag.multi.length;
      drag.multi.forEach((id) => document.querySelectorAll(`li.task[data-id="${id}"]`).forEach((li) => li.classList.add('dragging', 'gather')));
    }
    document.body.appendChild(drag.ghost); drag.src.classList.add('dragging');
  }
  drag.ghost.style.left = e.clientX - 20 + 'px'; drag.ghost.style.top = e.clientY - 14 + 'px';
  document.querySelectorAll('.drop-before,.drop-zone,.drop-nest,.drop-after').forEach((x) => x.classList.remove('drop-before', 'drop-zone', 'drop-nest', 'drop-after'));
  drag.ghost.style.display = 'none';
  const t = targetAt(e.clientX, e.clientY, drag.kind);
  drag.ghost.style.display = '';
  drag.target = t;
  if (t) { if (t.after) t.after.classList.add('drop-after'); else (t.nest || t.merge || t.li || t.hl || t.mc || t.zone).classList.add(t.nest || t.merge ? 'drop-nest' : t.li ? 'drop-before' : 'drop-zone'); }
  if (e.clientY < 70) scrollBy(0, -12); else if (e.clientY > innerHeight - 70) scrollBy(0, 12);
});
/** v10.23 (bug do dono: "bugou na tela um bloco que eu ia arrastar, congelou ele ali"): cancelado pelo navegador = limpa tudo sem soltar em lugar nenhum */
function limpaArrasto() {
  if (!drag) return;
  const d = drag; drag = null; if (d.on) arrastoOff();
  d.ghost?.remove(); d.src?.classList.remove('dragging');
  document.querySelectorAll('.drag-ghost').forEach((g) => g.remove());
  document.querySelectorAll('li.task.gather, .dragging').forEach((x) => x.classList.remove('dragging', 'gather'));
  document.querySelectorAll('.drop-before,.drop-zone,.drop-nest,.drop-after').forEach((x) => x.classList.remove('drop-before', 'drop-zone', 'drop-nest', 'drop-after'));
}
document.addEventListener('pointercancel', limpaArrasto);
addEventListener('blur', limpaArrasto);
document.addEventListener('pointerup', () => {
  if (!drag) return;
  const d = drag; drag = null; if (d.on) arrastoOff();
  d.ghost?.remove(); d.src?.classList.remove('dragging'); document.querySelectorAll('.drag-ghost').forEach((g) => g.remove());
  document.querySelectorAll('li.task.gather').forEach((li) => li.classList.remove('dragging', 'gather'));
  document.querySelectorAll('.drop-before,.drop-zone,.drop-nest,.drop-after').forEach((x) => x.classList.remove('drop-before', 'drop-zone', 'drop-nest', 'drop-after'));
  if (!d.on || !d.target) return;
  const z = d.target.zone;
  // v9.4: TODAS: soltar num grupo = muda o ASSUNTO; trocar de coluna = AGORA vira ESQUENTANDO, DEPOIS vira ESTÁVEL; AGUARDANDO/PARADO = a cor deles
  if (d.kind === 'task' && (z.dataset.dropCat != null || z.dataset.dropCor)) {
    const t = S.quests.tasks.find((x) => x.id === d.id);
    if (t && !t.block) {
      if (z.dataset.dropCat != null) { if ((t.cat || '') !== z.dataset.dropCat) A.setCat(t.id, z.dataset.dropCat); const now = R.isAgora(S, t); if (z.dataset.dropCol === 'agora' && !now) A.setCor(t.id, 'chega'); else if (z.dataset.dropCol === 'depois' && now) A.setCor(t.id, 'estavel'); }
      else A.setCor(t.id, z.dataset.dropCor);
      sfx('drop'); return;
    }
  }
  if (d.multi) { // v10.7: várias juntas
    if (d.target.toBlock) blockModal(d.target.toBlock.dataset.win, d.multi);
    else if (d.target.nest) stepInto(d.target.nest.dataset.id, d.multi);
    else if (z.dataset.dropBlock) dropMany(d.multi, { block: z.dataset.dropBlock, before: d.target.li?.dataset.id });
    else { sfx('error'); toast('Várias juntas: solte num bloco, em cima de uma tarefa (vira passo) ou fora dos blocos (vira bloco).', 'bad'); }
    return;
  }
  if (d.target.toBlock) {
    const t = S.quests.tasks.find((x) => x.id === d.id), key = d.target.toBlock.dataset.win;
    ask('Virar um bloco?', `"${String(t?.text || '').replace(/\s*\(\d+\s*XP\)/i, '')}" vira um BLOCO nesta janela (os passos ↳ dela viram as tarefas). Dá pra desfazer no ↩.`, 'VIRAR BLOCO', false, quem('boi-nilton', 2, 'Tarefa que cresceu vira obra, sô.')).then((ok) => { if (!ok) return; const r = A.taskToBlock(d.id, key, d.target.cad); if (r?.error) toast(esc(r.error), 'bad'); else { sfx('upgrade'); toast(esc(r.msg), 'good'); } });
    return;
  }
  if (d.target.nest) { const r = A.nestTask(d.id, d.target.nest.dataset.id); if (r?.error) toast(esc(r.error), 'bad'); sfx('drop'); return; }
  if (d.target.merge) {
    const src = R.findBlock(S, d.id), dst = R.findBlock(S, d.target.merge.dataset.dropBlock);
    ask('Juntar os blocos?', `"${src?.title}" vira uma subtarefa de "${dst?.title}" e as tarefas dele viram passos ↳. Dá pra desfazer no ↩.`, 'JUNTAR').then((ok) => { if (ok) { const r = A.mergeBlockInto(d.id, dst.id); if (r?.error) toast(esc(r.error), 'bad'); else sfx('drop'); } });
    return;
  }
  if (d.kind === 'task') dropTaskSmart(d.id, { area: z.dataset.dropArea, block: z.dataset.dropBlock, before: d.target.li?.dataset.id });
  else {
    // v7.0: guarda a coluna de destino e "congela" a coluna dos vizinhos (assim ninguém troca de lugar sozinho)
    if (d.target.cad) { const r = A.setBlockCad([d.id], d.target.cad.dataset.cadDrop); if (r?.msg) toast(esc(r.msg), 'good'); sfx('drop'); return; } // v10.24 📒
    const mc = d.target.mc, peers = mc ? [...mc.parentElement.querySelectorAll(':scope > .mcol[data-col]')].flatMap((c) => [...c.querySelectorAll('article.block[data-drop-block]')].map((a) => [a.dataset.dropBlock, +c.dataset.col])) : null;
    A.dropBlock(d.id, { group: z.dataset.group, before: d.target.li?.dataset.dropBlock, col: mc ? +mc.dataset.col : undefined, peers, cad: d.target.inCad });
  }
  sfx('drop');
});

// ───────────────────────── ARRASTAR TAREFA DA FILA PARA UM DIA DA FAIXA (PC) ─────────────────────────
let dragTid = null;
document.addEventListener('dragstart', (e) => {
  const li = e.target.closest?.('[data-tid]');
  if (!li) return;
  dragTid = li.dataset.tid; e.dataTransfer.setData('text/plain', dragTid); e.dataTransfer.effectAllowed = 'move'; sfx('pick');
});
document.addEventListener('dragover', (e) => { if (!dragTid) return; const d = e.target.closest?.('.day[data-d]'); document.querySelectorAll('.day.over').forEach((x) => x !== d && x.classList.remove('over')); if (d) { e.preventDefault(); d.classList.add('over'); } });
document.addEventListener('dragend', () => { dragTid = null; document.querySelectorAll('.day.over').forEach((x) => x.classList.remove('over')); });
document.addEventListener('drop', (e) => {
  if (!dragTid) return;
  const d = e.target.closest?.('.day[data-d]');
  if (!d) return;
  e.preventDefault();
  const id = dragTid; dragTid = null;
  const due = d.dataset.d;
  setDue(id, due); // v9.1: o caminho único de remarcar
});

// ───────────────────────── ORDEM DAS JANELAS DO QUESTS (arrastar o nome da janela) ─────────────────────────
let dragTab = null;
document.addEventListener('dragstart', (e) => { const b = e.target.closest?.('[data-act="qtab"]'); if (b) { dragTab = b.dataset.tab; e.dataTransfer.setData('text/plain', dragTab); e.dataTransfer.effectAllowed = 'move'; sfx('pick'); } });
document.addEventListener('dragover', (e) => { if (dragTab && e.target.closest?.('[data-act="qtab"]') && !e.target.closest('.fixas')) e.preventDefault(); }); // v12.9: as 3 fixas não mudam de lugar
document.addEventListener('drop', (e) => {
  const t = dragTab && e.target.closest?.('[data-act="qtab"]');
  if (!t || t.closest('.fixas')) return;
  e.preventDefault();
  if (t.dataset.tab !== dragTab) {
    const ids = [...document.querySelectorAll('.qbar .seg:not(.fixas) [data-act="qtab"]')].map((x) => x.dataset.tab).filter((i) => i !== dragTab);
    ids.splice(ids.indexOf(t.dataset.tab), 0, dragTab);
    ls.set('gamify-ui:qtabs', JSON.stringify(ids)); sfx('drop'); renderFn();
  }
  dragTab = null;
});
document.addEventListener('dragend', () => { dragTab = null; });

/** empurrar o prazo custa XP: mostra o preço e pergunta antes (devolve true se pode seguir) */
/** arrastar pra uma lista mais distante é remarcar: pergunta antes quando custa XP */
export async function dropTaskSmart(id, { area, block, before }) {
  const t = S.quests.tasks.find((x) => x.id === id);
  if (!t) return;
  if (!block && area && area !== 'wait' && (t.block || t.area !== area) && !(await confirmResched(t, R.dueForList(area, today(), t.due)))) return;
  const r = A.dropTask(id, { area, block, before });
  if (r?.error) { sfx('error'); toast(esc(r.error), 'bad'); }
}
export async function confirmResched(t, due) {
  const cost = A.reschedCost(t, due || null);
  if (!cost) return true;
  const bal = R.totals(S).balance;
  if (bal < cost) { sfx('error'); toast(`Faltam ${cost - bal} XP pra remarcar (custa ${cost} XP).`, 'bad'); return false; }
  return ask('Remarcar custa XP', `Empurrar o prazo de "${String(t.text).replace(/\s*\(\d+\s*XP\)/i, '')}" custa ${cost} XP (a próxima vez custa ${Math.min(cost * 2, R.C.RESCHED * R.RESCHED_CAP)}). Seu saldo: ${fmtN(bal)} XP. Dar prazo realista evita isso.`, `PAGAR ${cost} XP`);
}

export function extendArrastar(render) { renderFn = render; }
