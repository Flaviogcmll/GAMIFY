// MURAL DE POST-ITS (v10.19, pedido do dono): no PC os blocos das MISSÕES viram post-its soltos num mural.
// Segure o ⠿ e arraste pra qualquer lugar: eles podem ficar um por cima do outro (o que você mexeu por último fica em cima).
// v11.1 tirou e a v11.3 devolveu (pedido do dono). Soltar na capa OU na folha de uma caderneta guarda o bloco nela.
// No celular continuam uma lista (com a mesma cara de post-it). A posição mora no bloco: b.pos = { x: fração da largura, y: px }, b.z = camada.
// O 1º arrasto "congela" o desenho em colunas que já estava na tela (ninguém pula de lugar) e daí em diante vale o mural.
import * as A from './actions.js';
import { sfx } from './audio.js';
import { arrastoOn, arrastoOff, esc } from './util.js';
import { S } from './store.js';
import { ask, toast } from './ui.js';

const GAP = 24; // v11: 24 (cabe a bolinha do alfinete em cima da fita)
export const muralPc = () => matchMedia('(min-width: 900px) and (pointer: fine)').matches;

/** coloca cada post-it no lugar dele; quem ainda não tem lugar (bloco novo) entra embaixo de todos, em duas colunas */
export function layoutMural(root = document) {
  for (const m of root.querySelectorAll('.mural')) place(m);
}
/** v11 (pedido do dono: "quando abro um bloco, os de baixo acompanham"): cada post-it lembra a altura que tinha quando a posição foi
 *  gravada (b.pos.h; sem ela, a 1ª altura vista nesta sessão). Quem estava EMBAIXO dele (e na mesma faixa) desce o quanto ele cresceu
 *  e sobe de volta quando ele fecha, em cascata. Sobrepor de propósito continua valendo: só anda quem estava embaixo da borda dele. */
const H0 = new Map();
function place(m) {
  if (!muralPc()) { m.style.height = ''; return; }
  const W = m.clientWidth, w = (W - GAP) / 2, items = [...m.querySelectorAll(':scope > .mitem')];
  const ps = [];
  for (const it of items) {
    it.style.width = w + 'px';
    if (it.dataset.x == null) continue;
    const id = it.dataset.bid || '', h = it.offsetHeight;
    if (!H0.has(id)) H0.set(id, +it.dataset.h || h);
    ps.push({ it, x: Math.max(0, Math.min(W - w, +it.dataset.x * W)), y: +it.dataset.y, h, h0: +it.dataset.h || H0.get(id), off: 0 });
  }
  ps.sort((a, z) => a.y - z.y);
  // posição antiga sem altura gravada: supõe que, quando foi posta, ela não cobria o post-it de baixo (o dono viu eles se cobrindo depois que cresceram)
  ps.forEach((p, i) => { if (+p.it.dataset.h) return; const nx = ps.slice(i + 1).find((k) => Math.abs(k.x - p.x) < w - 24 && k.y > p.y + 24); if (nx) p.h0 = Math.max(40, Math.min(p.h0, nx.y - p.y - GAP)); });
  ps.forEach((p, i) => {
    const em = ps.slice(0, i).filter((k) => Math.abs(k.x - p.x) < w - 24 && p.y >= k.y + k.h0 - 12);
    if (em.length) p.off = Math.max(...em.map((k) => k.off + k.h - k.h0));
  });
  // v12.5: caderneta que ainda não tem lugar no mural fica EM CIMA (como era antes de virar item do quadro); os outros descem junto
  const cadTop = [0, 0];
  for (const it of items) {
    if (it.dataset.x != null || !it.classList.contains('cad-item')) continue;
    const c = cadTop[0] <= cadTop[1] ? 0 : 1;
    it.style.left = c * (w + GAP) + 'px'; it.style.top = cadTop[c] + 'px'; cadTop[c] += it.offsetHeight + GAP;
  }
  const topo = Math.max(...cadTop);
  let fundo = topo;
  for (const p of ps) {
    const top = Math.max(0, p.y + p.off) + topo;
    p.it.style.left = p.x + 'px'; p.it.style.top = top + 'px';
    fundo = Math.max(fundo, top + p.h);
  }
  const col = [fundo ? fundo + GAP : 0, fundo ? fundo + GAP : 0];
  for (const it of items) {
    if (it.dataset.x != null || it.classList.contains('cad-item')) continue;
    const c = col[0] <= col[1] ? 0 : 1;
    it.style.left = c * (w + GAP) + 'px'; it.style.top = col[c] + 'px'; col[c] += it.offsetHeight + GAP;
  }
  altura(m);
  if (!m._ro) {
    // imagem que carrega, bloco que abre/fecha sem redesenho: refaz as posições (menos durante um arrasto)
    let raf = 0; m._ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (!mv && m.isConnected) place(m); }); });
    items.forEach((it) => m._ro.observe(it));
  }
}
const altura = (m) => { m.style.height = Math.max(160, ...[...m.querySelectorAll(':scope > .mitem')].map((it) => it.offsetTop + it.offsetHeight)) + 40 + 'px'; };

/** o desenho em colunas vira mural sem mudar nada de lugar (mede onde cada post-it está agora) */
function congela(cols) {
  const base = cols.getBoundingClientRect(), W = cols.clientWidth;
  const its = [...cols.querySelectorAll(':scope > .mcol > .mitem')].map((it) => { const r = it.getBoundingClientRect(); return [it, r.left - base.left, r.top - base.top]; });
  cols.classList.replace('mcols', 'mural');
  for (const [it, x, y] of its) { it.classList.add('mcol'); it.dataset.bid ||= it.querySelector('article.block[data-drop-block]')?.dataset.dropBlock || ''; it.dataset.x = x / W; it.dataset.y = Math.round(y); it.dataset.h = it.offsetHeight; it.style.order = ''; cols.appendChild(it); }
  cols.querySelectorAll(':scope > .mcol[data-col]').forEach((c) => c.remove());
  place(cols);
  return cols;
}

let mv = null;
document.addEventListener('pointerdown', (e) => {
  const h = e.target.closest?.('[data-handle="block"]');
  if (!h || !muralPc() || e.button || e.ctrlKey || e.metaKey) return; // v11.4: Ctrl + clique = selecionar (selecao.js)
  if (h.closest('.cad-folhas')) return; // v12.5: bloco DENTRO de uma caderneta se arrasta pelo arrastar.js (sai dela ou muda de lugar lá dentro)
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
  if (!mv.it.classList.contains('cad-item')) { mv.it.style.visibility = 'hidden'; const capa = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-cad-drop], .caderneta[data-cad]'); mv.it.style.visibility = ''; document.querySelectorAll('.cad-capa.over').forEach((x) => x !== capa && x.classList.remove('over')); capa?.classList.add('over'); }
  if (!mv.it.classList.contains('cad-item')) { mv.it.style.visibility = 'hidden'; const alvo = alvoBloco(e, mv.it); mv.it.style.visibility = ''; document.querySelectorAll('article.block.merge-over').forEach((x) => x !== alvo && x.classList.remove('merge-over')); alvo?.classList.add('merge-over'); }
  if (e.clientY < 70) scrollBy(0, -12); else if (e.clientY > innerHeight - 70) scrollBy(0, 12);
}, true);
/** v12.1 (pedido do dono): soltar um bloco no CORPO de outro bloco aberto = vira subtarefa dele (pergunta antes) */
function alvoBloco(e, it) {
  const el = document.elementFromPoint(e.clientX, e.clientY);
  const art = el?.closest?.('article.block[data-drop-block]:not(.collapsed)');
  if (!art || art.closest('.mitem') === it || !el.closest('.bbody')) return null;
  return art;
}
function soltaMural(e) {
  if (!mv) return;
  const d = mv; mv = null;
  if (!d.on) return;
  arrastoOff();
  d.it.classList.remove('pi-solto');
  document.querySelectorAll('.cad-capa.over').forEach((x) => x.classList.remove('over'));
  // v10.24 📒 soltou em cima da CAPA de uma caderneta: guarda o bloco nela (não grava posição)
  const ehCad = d.it.classList.contains('cad-item'); // v12.5: a caderneta anda como um bloco (não entra em outra nem vira subtarefa)
  if (e?.clientX != null && !ehCad) { d.it.style.visibility = 'hidden'; const capa = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-cad-drop], .caderneta[data-cad]'); d.it.style.visibility = ''; if (capa && d.it.dataset.bid) { A.setBlockCad([d.it.dataset.bid], (capa.dataset.cadDrop || capa.dataset.cad)); sfx('drop'); return; } }
  if (e?.clientX != null && d.it.dataset.bid && !ehCad) {
    d.it.style.visibility = 'hidden'; const alvo = alvoBloco(e, d.it); d.it.style.visibility = '';
    document.querySelectorAll('article.block.merge-over').forEach((x) => x.classList.remove('merge-over'));
    if (alvo) { juntar(d.it.dataset.bid, alvo.dataset.dropBlock); return; }
  }
  if (!d.it.isConnected || !d.m.isConnected) { window.__render?.(); return; } // a tela mudou no meio: não grava posição de bloco que saiu da tela
  const W = d.m.clientWidth, its = [...d.m.querySelectorAll(':scope > .mitem[data-bid]')];
  // as camadas ficam 1, 2, 3… na ordem de agora (o que foi mexido por último no topo)
  const ord = [...its].sort((a, b) => (+a.style.zIndex || 1) - (+b.style.zIndex || 1));
  A.setBlockPos(its.map((it) => ({ id: it.dataset.bid, x: it.offsetLeft / W, y: it.offsetTop, h: it.offsetHeight, z: ord.indexOf(it) + 1 })));
  sfx('drop');
}
document.addEventListener('pointerup', soltaMural, true);
document.addEventListener('pointercancel', soltaMural, true); // v10.23: o navegador cancelou o toque (ou a janela perdeu o foco): solta onde está
addEventListener('blur', soltaMural);

async function juntar(src, dst) {
  const a = S.quests.blocks.find((b) => b.id === src), b = S.quests.blocks.find((x) => x.id === dst);
  if (!a || !b) { window.__render?.(); return; }
  if (!(await ask('Juntar os blocos?', `"${esc(a.title)}" vira uma subtarefa de "${esc(b.title)}" e as tarefas dele viram passos ↳. Dá pra desfazer no ↩.`, 'JUNTAR'))) { window.__render?.(); return; }
  const r = A.mergeBlockInto(src, dst); if (r?.error) { toast(esc(r.error), 'bad'); window.__render?.(); return; }
  sfx('drop');
}
