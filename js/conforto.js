// Conforto: clique exato, desfazer/refazer (Ctrl+Z / Ctrl+Y), sons em tudo, som ao rolar, foco que não se perde
// ao redesenhar, o XP do topo contando e os marcos da meta do dia.
// (veio do v4.js e do v3.js na faxina técnica)
import * as A from './actions.js';
import { sfx, sfxNav, setLofiTheme, sfxMilestone } from './audio.js';
import { toast, openModal } from './ui.js';
import { esc, fmtN, today } from './util.js';
import * as R from './rules.js';
import { S } from './store.js';
import { primoReact } from './primo.js';

const ls = {
  get: (k, d = null) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } },
  del: (k) => { try { localStorage.removeItem(k); } catch { /* */ } },
};

// ───────────────────────── CLIQUE EXATO ─────────────────────────
// Texto clicável que ocupa a linha inteira "vazava": clicar no vazio à direita contava. Agora só vale perto do texto.
const BOXED = /^(BUTTON|A|INPUT|SELECT|TEXTAREA|LABEL|SUMMARY|OPTION)$/;
function hasBox(el) {
  const cs = getComputedStyle(el);
  return cs.backgroundImage !== 'none' || (cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent') || parseFloat(cs.borderTopWidth) + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderBottomWidth) > 0;
}
function textRects(el) {
  const out = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (!n.nodeValue.trim()) continue;
    const r = document.createRange(); r.selectNodeContents(n); out.push(...r.getClientRects());
  }
  return out;
}
document.addEventListener('click', (e) => {
  const el = e.target.closest?.('[data-act]');
  if (!el || BOXED.test(el.tagName) || e.detail === 0 || hasBox(el)) return;
  const rs = textRects(el), pad = 10;
  if (!rs.length) return;
  if (!rs.some((b) => e.clientX >= b.left - pad && e.clientX <= b.right + pad && e.clientY >= b.top - pad && e.clientY <= b.bottom + pad)) { e.stopImmediatePropagation(); e.preventDefault(); }
}, true);

// ───────────────────────── DESFAZER ─────────────────────────
// Os botões ↩ ↪ ficam no cabeçalho (não flutuam mais por cima do conteúdo, principalmente no celular).
let renderFn = () => {};
function pillUpdate(st = A.undoState()) {
  document.querySelectorAll('[data-undo-btn]').forEach((b) => { b.disabled = !st.undo; b.title = st.undo ? `Desfazer: ${st.next} (Ctrl+Z)` : 'nada a desfazer'; });
  document.querySelectorAll('[data-redo-btn]').forEach((b) => { b.disabled = !st.redo; b.title = st.redo ? `Refazer: ${st.nextRedo} (Ctrl+Y)` : 'nada a refazer'; });
}
function doUndo() {
  const l = A.undo();
  if (l === null) { sfx('error'); return; }
  sfx('undo'); toast(`↩ Desfeito: <b>${esc(l)}</b>`); renderFn();
}
function doRedo() {
  const l = A.redo();
  if (l === null) { sfx('error'); return; }
  sfx('redo'); toast(`↪ Refeito: <b>${esc(l)}</b>`); renderFn();
}
document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  const t = document.activeElement;
  if (/INPUT|TEXTAREA|SELECT/.test(t?.tagName) || t?.isContentEditable) return; // dentro de um campo vale o desfazer do próprio campo
  const k = e.key.toLowerCase();
  if (k === 'z' && !e.shiftKey) { e.preventDefault(); doUndo(); } else if ((k === 'z' && e.shiftKey) || k === 'y') { e.preventDefault(); doRedo(); }
});

// ───────────────────────── SONS EM TUDO ─────────────────────────
const ACT_SOUND = [
  [/^(del|undo-buy|arq-empty|shop-del|journal-del|hist-del)/, 'trash'],
  [/^(ltab|qtab|fcat|tl-week|ag-filter|collapse|arrange|vtab|xp-preset)/, 'tick'],
];
let lastClick = 0;
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest?.('button,[data-act],a[href],summary');
  if (!el || el.disabled) return;
  const now = performance.now();
  if (now - lastClick < 35) return;
  lastClick = now;
  const hit = ACT_SOUND.find(([re]) => re.test(el.dataset.act || ''));
  sfx(hit ? hit[1] : 'click');
}, true);
document.addEventListener('change', (e) => { if (e.target.matches?.('input[type=checkbox],input[type=radio],select')) sfx('tick'); });
new MutationObserver((muts) => {
  for (const m of muts) {
    for (const n of m.addedNodes) if (n.classList?.contains('overlay')) sfx('open');
    for (const n of m.removedNodes) if (n.classList?.contains('overlay')) sfx('close');
  }
}).observe(document.body, { childList: true });
const TABS = ['agenda', 'survival', 'quests', 'shop', 'conquistas', 'regras', 'arquivo']; // v11: a ordem das abas novas (o tom do clique sobe da esquerda pra direita)
window.addEventListener('hashchange', () => { const r = location.hash.replace('#', '') || 'agenda'; sfxNav(Math.max(0, TABS.indexOf(r))); setLofiTheme(r); });
setLofiTheme(location.hash.replace('#', '') || 'agenda');

// ───────────────────────── NÃO PERDER O FOCO AO REDESENHAR ─────────────────────────
export function captureFocus() {
  const a = document.activeElement;
  const sel = a?.dataset && (a.dataset.v4rule ? `[data-v4rule="${a.dataset.v4rule}"]` : a.dataset.v4vil ? `[data-v4vil="${a.dataset.v4vil}"][data-k="${a.dataset.k}"][data-i="${a.dataset.i}"]` : a.dataset.v4item ? `[data-v4item="${a.dataset.v4item}"][data-id="${a.dataset.id}"][data-f="${a.dataset.f}"]` : '');
  return () => { if (sel) { const el = document.querySelector(sel); if (el && el !== document.activeElement) { el.focus(); try { el.select?.(); } catch { /* */ } } } };
}

// ───────────── som suave ao rolar ─────────────
let lastScrollSfx = 0, lastY = 0;
const onScroll = (y) => { const now = Date.now(); if (Math.abs(y - lastY) > 90 && now - lastScrollSfx > 140) { lastScrollSfx = now; lastY = y; sfx('scroll'); } };
addEventListener('scroll', () => onScroll(scrollY), { passive: true });
document.addEventListener('scroll', (e) => { const el = e.target; if (el?.classList?.contains('daystrip') || el?.classList?.contains('feed')) onScroll(el.scrollLeft + el.scrollTop); }, { capture: true, passive: true });

let lastBal = null;
export function animateProgress() {
  // o XP do topo conta até o valor novo
  const el = document.querySelector('.coin .acc');
  if (el) {
    const to = +el.textContent.replace(/\D/g, '') || 0;
    if (lastBal != null && lastBal !== to && Math.abs(to - lastBal) < 5000) {
      const from = lastBal, t0 = performance.now(), dur = 600; let n = 0;
      const step = (now) => { const k = Math.min(1, (now - t0) / dur); el.textContent = fmtN(Math.round(from + (to - from) * k)); if (to > from && (n++ % 4) === 0) sfx('count'); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }
    lastBal = to;
  }
}
/** marcos da meta do dia (25 · 50 · 75 · 100%): toca, avisa e não repete no mesmo dia */
export function checkMilestones() {
  const g = R.dailyGoal(S), td = today(); let st = { d: td, hit: [] };
  try { const o = JSON.parse(ls.get('gamify-ui:ms')); if (o?.d === td) st = o; } catch { /* */ }
  const marks = [0.25, 0.5, 0.75, 1];
  // v5.16 (Q3): se pulou várias marcas de uma vez (ex.: 75% e 100%), avisa só a maior
  const fresh = marks.filter((m) => g.pct >= m && !st.hit.includes(m)); st.hit.push(...fresh);
  const top = fresh.at(-1), i = marks.indexOf(top);
  if (top != null && g.today > 0 && !st.first) { const m = top; sfxMilestone(i); setTimeout(() => primoReact(m >= 1 ? 'meta_batida' : m >= 0.75 ? 'meta_perto' : 'meta_meio'), 900); toast(`🔥 ${Math.round(m * 100)}% da meta de hoje · ${fmtN(g.today)}/${fmtN(g.goal)} XP`, 'good'); }
  // v6 (2B): bateu a meta → o PRIMO sugere UMA recompensa que cabe no saldo (a ★ meta, se der). Opcional e só 1 vez por dia.
  if (top === 1 && g.today > 0 && !st.reward && !R.shopState(S).locked) {
    st.reward = true;
    const bal = R.totals(S).balance, price = (it) => R.tavernaPrice(S, it);
    const goal = S.loja.taverna.find((i) => i.id === S.loja.goal && price(i) <= bal);
    const ok = S.loja.taverna.filter((i) => price(i) <= bal && !/ANT[IÍ]DOTO/i.test(i.name)).sort((a, b) => price(b) - price(a));
    const it = goal || ok[Math.floor(Math.random() * Math.min(5, ok.length))];
    if (it) setTimeout(() => toast(`🎁 Meta batida, sô! Merece: <b>${esc(it.name)}</b> (${fmtN(price(it))} XP). <button class="btn sm pri" data-act="buy" data-id="${it.id}">PEGAR</button>`, 'gold'), 1600);
  }
  st.first = false; ls.set('gamify-ui:ms', JSON.stringify(st));
}

// ───────────── busca nas listas (missão da semana etc.) ─────────────
document.addEventListener('input', (e) => {
  const el = e.target.closest?.('[data-v4filter]');
  if (!el) return;
  const q = el.value.trim().toLowerCase();
  document.querySelectorAll(`${el.dataset.v4filter} > *`).forEach((x) => { x.style.display = q && !x.textContent.toLowerCase().includes(q) ? 'none' : ''; });
});

export function extendConforto(ACTIONS, render) {
  renderFn = render;
  A.onUndoChange(pillUpdate);
  Object.assign(ACTIONS, {
    undo: () => doUndo(),
    redo: () => doRedo(),
    'explain-text': (d) => openModal(`<h2>${esc(d.n)}</h2><p>${esc(d.d)}</p><div class="actions"><button class="btn pri" data-close autofocus>OK</button></div>`),
  });
}
