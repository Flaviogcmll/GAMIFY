// Cartões que você organiza: o painel com a alça ⠿ (QUESTS) e a ordem dos cartões nas outras abas.
// (veio do v35.js e do v4.js na faxina técnica)
import { toast } from './ui.js';
import { sfx } from './audio.js';

const ls = {
  get: (k, d = null) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } },
  del: (k) => { try { localStorage.removeItem(k); } catch { /* */ } },
};
let rerender = () => {};

// ───────────────────────── PAINEL QUE VOCÊ ORGANIZA ─────────────────────────
/** todos os cartões de cada lista, também os que estão vazios agora (não perdem o lugar ao arrastar) */
const LABELS = {};
const orderOf = (key) => { try { return JSON.parse(ls.get('gamify-ui:order:' + key)) || { order: [], hidden: [] }; } catch { return { order: [], hidden: [] }; } };
const saveOrder = (key, o) => ls.set('gamify-ui:order:' + key, JSON.stringify(o));
/** monta seções na ordem que você escolheu (arrastando pela alça ⠿) */
/** cartões arrumáveis. Com `cols`, ficam em colunas FIXAS: o item i vai sempre pra coluna i % cols (abrir um cartão só empurra a própria coluna) */
export function arrange(key, sections, { cols = 0 } = {}) {
  const pref = orderOf(key), ids = sections.map((s) => s[0]);
  LABELS[key] = ids;
  const order = [...pref.order.filter((id) => ids.includes(id)), ...ids.filter((id) => !pref.order.includes(id))];
  const items = order.filter((id) => !(pref.hidden || []).includes(id)).map((id) => sections.find((x) => x[0] === id)).filter((s) => s[2])
    .map((s, i) => `<div class="sitem" data-sitem="${s[0]}" data-slist="${key}" data-ord="${i}" style="order:${i}"><span class="shandle" data-handle="sort" title="Segure e arraste pra mudar a ordem" aria-label="Arrastar">⠿</span>${s[2]}</div>`);
  return cols ? inColumns(items, cols) : items.join('');
}
/** distribui os itens em colunas fixas; no celular viram uma coluna só, na ordem original (estilo `order` de cada item) */
export function inColumns(items, cols = 3) {
  const cs = Array.from({ length: cols }, () => []);
  items.forEach((h, i) => cs[i % cols].push(h));
  return cs.map((c, k) => `<div class="mcol" data-col="${k}">${c.join('')}</div>`).join('');
}
let sdrag = null;
document.addEventListener('pointerdown', (e) => {
  const h = e.target.closest('[data-handle="sort"]');
  if (!h) return;
  e.preventDefault();
  const src = h.closest('.sitem');
  sdrag = { src, list: src.dataset.slist, x0: e.clientX, y0: e.clientY, on: false };
  h.setPointerCapture?.(e.pointerId);
});
document.addEventListener('pointermove', (e) => {
  if (!sdrag) return;
  if (!sdrag.on) {
    if (Math.hypot(e.clientX - sdrag.x0, e.clientY - sdrag.y0) < 6) return;
    sdrag.on = true; sfx('pick');
    sdrag.ghost = sdrag.src.cloneNode(true); sdrag.ghost.classList.add('drag-ghost'); sdrag.ghost.style.width = sdrag.src.offsetWidth + 'px';
    document.body.appendChild(sdrag.ghost); sdrag.src.classList.add('dragging');
  }
  sdrag.ghost.style.left = e.clientX - 30 + 'px'; sdrag.ghost.style.top = e.clientY - 12 + 'px';
  sdrag.ghost.style.display = 'none';
  const under = document.elementFromPoint(e.clientX, e.clientY)?.closest(`.sitem[data-slist="${sdrag.list}"]`);
  sdrag.ghost.style.display = '';
  document.querySelectorAll('.sitem.drop-before,.sitem.drop-after').forEach((x) => x.classList.remove('drop-before', 'drop-after'));
  sdrag.target = null;
  if (under && under !== sdrag.src) { const r = under.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2; under.classList.add(after ? 'drop-after' : 'drop-before'); sdrag.target = { el: under, after }; }
  if (e.clientY < 70) scrollBy(0, -12); else if (e.clientY > innerHeight - 70) scrollBy(0, 12);
});
document.addEventListener('pointerup', () => {
  if (!sdrag) return;
  const d = sdrag; sdrag = null;
  d.ghost?.remove(); d.src.classList.remove('dragging');
  document.querySelectorAll('.sitem.drop-before,.sitem.drop-after').forEach((x) => x.classList.remove('drop-before', 'drop-after'));
  if (!d.on || !d.target) return;
  const ids = [...document.querySelectorAll(`.sitem[data-slist="${d.list}"]`)].sort((a, b) => (+a.dataset.ord || 0) - (+b.dataset.ord || 0)).map((x) => x.dataset.sitem).filter((id) => id !== d.src.dataset.sitem); // ordem lógica, não a da tela (colunas)
  let at = ids.indexOf(d.target.el.dataset.sitem) + (d.target.after ? 1 : 0);
  ids.splice(at, 0, d.src.dataset.sitem);
  const pref = orderOf(d.list);
  const rest = (LABELS[d.list] || []).filter((id) => !ids.includes(id));
  saveOrder(d.list, { order: [...ids, ...rest], hidden: pref.hidden || [] });
  sfx('drop');
  rerender();
});

// ───────────────────────── CARTÕES ARRASTÁVEIS EM TODAS AS ABAS ─────────────────────────
const unitsOf = (g) => [...g.children].filter((c) => c.nodeType === 1 && (c.classList.contains('card') || c.dataset.gk || c.querySelector(':scope > .card')));
// v10.7 (pedido do dono: "baú de domingo e reflexão se movendo sozinhos ao abrir e recolher"): o nome do cartão levava junto a setinha
// ▾/▸ e a alça ⠿ (mudavam ao recolher) e a chave da grade era a posição dela na página (mudava quando outra janela recolhia).
// Com isso o cartão "virava outro" e ia pro fim. Agora o nome ignora esses símbolos e a grade se chama pela janela onde mora.
const unitId = (u) => u.dataset.gk || (u.querySelector('h2')?.textContent || '').replace(/[▾▸⠿]/g, '').trim().slice(0, 40);
const gridKey = (cur, g, gi) => { const v = g.closest('[data-v]')?.dataset.v; return v ? `${cur}:${v}:${[...g.closest('[data-v]').querySelectorAll('.grid')].indexOf(g)}` : `${cur}:${gi}`; };
const visualOrder = (g) => unitsOf(g).filter((u) => u.dataset.gid).sort((a, b) => (+a.style.order || 0) - (+b.style.order || 0));
/** depois de cada desenho: dá a alça ⠿ e a ordem salva aos cartões das grades (menos no QUESTS, que tem a própria) */
export function gridOrder(cur) {
  if (cur === 'quests') return; // o QUESTS já tem a própria organização
  document.querySelectorAll('#main .grid').forEach((g, gi) => {
    const units = unitsOf(g);
    if (units.length < 2 || g.querySelector('.sitem')) return;
    let saved = [];
    const gk = gridKey(cur, g, gi);
    try { saved = JSON.parse(ls.get(`gamify-ui:gorder:${gk}`, '[]')) || []; } catch { /* */ }
    units.forEach((u, i) => {
      const id = unitId(u);
      u.dataset.gid = id; u.dataset.gkey = gk;
      const si = saved.indexOf(id);
      u.style.order = si >= 0 ? si : saved.length + i;
      const h = u.querySelector('header') || u.querySelector('h2')?.parentElement;
      if (h && !h.querySelector('.ghandle')) h.insertAdjacentHTML('afterbegin', '<span class="ghandle" data-handle="grid" title="Arraste pra reordenar" aria-label="Arrastar">⠿</span>');
    });
  });
}
let gd = null;
document.addEventListener('pointerdown', (e) => {
  const h = e.target.closest?.('[data-handle="grid"]');
  if (!h) return;
  const src = h.closest('[data-gid]');
  if (!src) return;
  e.preventDefault();
  gd = { src, grid: src.parentElement, x0: e.clientX, y0: e.clientY, on: false, target: null };
  h.setPointerCapture?.(e.pointerId);
});
document.addEventListener('pointermove', (e) => {
  if (!gd) return;
  if (!gd.on) {
    if (Math.hypot(e.clientX - gd.x0, e.clientY - gd.y0) < 6) return;
    gd.on = true; sfx('pick');
    gd.ghost = gd.src.cloneNode(true); gd.ghost.classList.add('drag-ghost'); gd.ghost.style.width = Math.min(gd.src.offsetWidth, 340) + 'px'; gd.ghost.style.maxHeight = '130px'; gd.ghost.style.overflow = 'hidden'; gd.ghost.style.order = '';
    document.body.appendChild(gd.ghost); gd.src.classList.add('dragging');
  }
  gd.ghost.style.left = e.clientX - 20 + 'px'; gd.ghost.style.top = e.clientY - 14 + 'px';
  gd.ghost.style.display = 'none';
  const under = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-gid]');
  gd.ghost.style.display = '';
  document.querySelectorAll('.gdrop-before,.gdrop-after').forEach((x) => x.classList.remove('gdrop-before', 'gdrop-after'));
  gd.target = null;
  if (under && under !== gd.src && under.parentElement === gd.grid) {
    const r = under.getBoundingClientRect(), after = (e.clientY - r.top) / r.height + (e.clientX - r.left) / r.width > 1;
    under.classList.add(after ? 'gdrop-after' : 'gdrop-before');
    gd.target = { el: under, after };
  }
  if (e.clientY < 70) scrollBy(0, -12); else if (e.clientY > innerHeight - 70) scrollBy(0, 12);
});
document.addEventListener('pointerup', () => {
  if (!gd) return;
  const d = gd; gd = null;
  d.ghost?.remove(); d.src.classList.remove('dragging');
  document.querySelectorAll('.gdrop-before,.gdrop-after').forEach((x) => x.classList.remove('gdrop-before', 'gdrop-after'));
  if (!d.on || !d.target) return;
  const units = visualOrder(d.grid).filter((u) => u !== d.src);
  units.splice(units.indexOf(d.target.el) + (d.target.after ? 1 : 0), 0, d.src);
  units.forEach((u, i) => { u.style.order = i; });
  ls.set(`gamify-ui:gorder:${d.src.dataset.gkey}`, JSON.stringify(units.map((u) => u.dataset.gid)));
  sfx('drop');
});

export function extendPainel(ACTIONS, render) {
  rerender = render;
  Object.assign(ACTIONS, {
    'gorder-reset': () => { for (let i = localStorage.length - 1; i >= 0; i--) { const k = localStorage.key(i); if (k?.startsWith('gamify-ui:gorder:')) ls.del(k); } render(); toast('Ordem dos cartões restaurada'); },
  });
}
