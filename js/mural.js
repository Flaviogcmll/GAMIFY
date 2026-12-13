// MURAL DE POST-ITS (v10.19, pedido do dono): no PC os blocos das MISSÕES viram post-its soltos num mural.
// Segure o ⠿ e arraste pra qualquer lugar: eles podem ficar um por cima do outro (o que você mexeu por último fica em cima).
// No celular continuam uma lista (com a mesma cara de post-it). A posição mora no bloco: b.pos = { x: fração da largura, y: px }, b.z = camada.
// O 1º arrasto "congela" o desenho em colunas que já estava na tela (ninguém pula de lugar) e daí em diante vale o mural.
import * as A from './actions.js';
import { sfx } from './audio.js';
import { arrastoOn, arrastoOff } from './util.js';

const GAP = 16;
export const muralPc = () => matchMedia('(min-width: 900px) and (pointer: fine)').matches;

/** coloca cada post-it no lugar dele; quem ainda não tem lugar (bloco novo) entra embaixo de todos, em duas colunas */
export function layoutMural(root = document) {
  for (const m of root.querySelectorAll('.mural')) place(m);
}
function place(m) {
  if (!muralPc()) { m.style.height = ''; return; }
  const W = m.clientWidth, w = (W - GAP) / 2, items = [...m.querySelectorAll(':scope > .mitem')];
  let fundo = 0;
  for (const it of items) {
    it.style.width = w + 'px';
    if (it.dataset.x == null) continue;
    it.style.left = Math.max(0, Math.min(W - w, +it.dataset.x * W)) + 'px'; it.style.top = +it.dataset.y + 'px';
    fundo = Math.max(fundo, +it.dataset.y + it.offsetHeight);
  }
  const col = [fundo ? fundo + GAP : 0, fundo ? fundo + GAP : 0];
  for (const it of items) {
    if (it.dataset.x != null) continue;
    const c = col[0] <= col[1] ? 0 : 1;
    it.style.left = c * (w + GAP) + 'px'; it.style.top = col[c] + 'px'; col[c] += it.offsetHeight + GAP;
  }
  altura(m);
  if (!m._ro) { m._ro = new ResizeObserver(() => altura(m)); items.forEach((it) => m._ro.observe(it)); }
}
const altura = (m) => { m.style.height = Math.max(160, ...[...m.querySelectorAll(':scope > .mitem')].map((it) => it.offsetTop + it.offsetHeight)) + 40 + 'px'; };

/** o desenho em colunas vira mural sem mudar nada de lugar (mede onde cada post-it está agora) */
function congela(cols) {
  const base = cols.getBoundingClientRect(), W = cols.clientWidth;
  const its = [...cols.querySelectorAll('.mitem')].map((it) => { const r = it.getBoundingClientRect(); return [it, r.left - base.left, r.top - base.top]; });
  cols.classList.replace('mcols', 'mural');
  for (const [it, x, y] of its) { it.classList.add('mcol'); it.dataset.bid ||= it.querySelector('article.block[data-drop-block]')?.dataset.dropBlock || ''; it.dataset.x = x / W; it.dataset.y = Math.round(y); it.style.order = ''; cols.appendChild(it); }
  cols.querySelectorAll(':scope > .mcol[data-col]').forEach((c) => c.remove());
  place(cols);
  return cols;
}

let mv = null;
document.addEventListener('pointerdown', (e) => {
  const h = e.target.closest?.('[data-handle="block"]');
  if (!h || !muralPc() || e.button) return;
  let m = h.closest('.mural, .mcols[data-mural-key]');
  if (!m) return;
  e.preventDefault(); e.stopImmediatePropagation(); // o arrastar de colunas (arrastar.js) não entra
  const it0 = h.closest('.mitem');
  if (!it0) return;
  mv = { m, it: it0, x0: e.clientX, y0: e.clientY, on: false };
  h.setPointerCapture?.(e.pointerId);
}, true);
document.addEventListener('pointermove', (e) => {
  if (!mv) return;
  if (!mv.on) {
    if (Math.hypot(e.clientX - mv.x0, e.clientY - mv.y0) < 5) return;
    if (!mv.m.classList.contains('mural')) congela(mv.m);
    mv.on = true; arrastoOn(); mv.l0 = mv.it.offsetLeft; mv.t0 = mv.it.offsetTop;
    const top = Math.max(0, ...[...mv.m.querySelectorAll(':scope > .mitem')].map((x) => +x.style.zIndex || 1));
    mv.it.style.zIndex = top + 1; mv.it.classList.add('pi-solto'); sfx('pick');
  }
  const W = mv.m.clientWidth, w = mv.it.offsetWidth;
  mv.it.style.left = Math.max(0, Math.min(W - w, mv.l0 + e.clientX - mv.x0)) + 'px';
  mv.it.style.top = Math.max(0, mv.t0 + e.clientY - mv.y0) + 'px';
  altura(mv.m);
  { mv.it.style.visibility = 'hidden'; const capa = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-cad-drop]'); mv.it.style.visibility = ''; document.querySelectorAll('.cad-capa.over').forEach((x) => x !== capa && x.classList.remove('over')); capa?.classList.add('over'); }
  if (e.clientY < 70) scrollBy(0, -12); else if (e.clientY > innerHeight - 70) scrollBy(0, 12);
}, true);
function soltaMural(e) {
  if (!mv) return;
  const d = mv; mv = null;
  if (!d.on) return;
  arrastoOff();
  d.it.classList.remove('pi-solto');
  document.querySelectorAll('.cad-capa.over').forEach((x) => x.classList.remove('over'));
  // v10.24 📒 soltou em cima da CAPA de uma caderneta: guarda o bloco nela (não grava posição)
  if (e?.clientX != null) { d.it.style.visibility = 'hidden'; const capa = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-cad-drop]'); d.it.style.visibility = ''; if (capa && d.it.dataset.bid) { A.setBlockCad([d.it.dataset.bid], capa.dataset.cadDrop); sfx('drop'); return; } }
  if (!d.it.isConnected || !d.m.isConnected) { window.__render?.(); return; } // a tela mudou no meio: não grava posição de bloco que saiu da tela
  const W = d.m.clientWidth, its = [...d.m.querySelectorAll(':scope > .mitem[data-bid]')];
  // as camadas ficam 1, 2, 3… na ordem de agora (o que foi mexido por último no topo)
  const ord = [...its].sort((a, b) => (+a.style.zIndex || 1) - (+b.style.zIndex || 1));
  A.setBlockPos(its.map((it) => ({ id: it.dataset.bid, x: it.offsetLeft / W, y: it.offsetTop, z: ord.indexOf(it) + 1 })));
  sfx('drop');
}
document.addEventListener('pointerup', soltaMural, true);
document.addEventListener('pointercancel', soltaMural, true); // v10.23: o navegador cancelou o toque (ou a janela perdeu o foco): solta onde está
addEventListener('blur', soltaMural);
