// Recolher e abrir (fica salvo neste aparelho): cartões, blocos, dias do ARQUIVO… e a página que não "pula" ao recolher.
// (veio do v3.js e do v35.js na faxina técnica)
import { sfx } from './audio.js';

const ls = {
  get: (k, d = null) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } },
  del: (k) => { try { localStorage.removeItem(k); } catch { /* */ } },
};

const CK = 'gamify-ui:collapsed';
let collapsed = new Set((() => { try { return JSON.parse(localStorage.getItem(CK)) || []; } catch { return []; } })());
export const isCollapsed = (k) => collapsed.has(k);
export function toggleCollapse(k) { collapsed.has(k) ? collapsed.delete(k) : collapsed.add(k); try { localStorage.setItem(CK, JSON.stringify([...collapsed])); } catch { /* */ } }
/** v13.2: o ⚡ FAZER / 🧭 PLANEJAR guarda e devolve o que estava recolhido em cada momento */
export const collapsedList = () => [...collapsed];
export function setCollapsedList(arr) { collapsed = new Set(arr || []); try { localStorage.setItem(CK, JSON.stringify([...collapsed])); } catch { /* */ } }

// ───────────────────────── RECOLHER QUALQUER CARTÃO ─────────────────────────
const slug = (t) => t.normalize('NFD').replace(/[^A-Za-z ]/g, '').trim().toLowerCase().replace(/\s+/g, '-').slice(0, 30);
/** todo cartão com título vira recolhível (o título ganha a setinha ▾/▸) */
export function enhance(root, route) {
  for (const card of root.querySelectorAll('.card')) {
    const h = card.querySelector(':scope > header > h2');
    if (!h || h.dataset.act || card.closest('.modal') || card.hasAttribute('data-nocol')) continue; // v12.2: data-nocol = nunca recolhe
    const key = `c:${route}:${slug(h.textContent)}`;
    // cartões só de consulta (referência e legenda) e o editor da loja (v5.16: o mais pesado) começam recolhidos; depois vale a sua escolha
    const gk = card.dataset.gk;
    if ((gk === 'ref' || gk === 'legenda' || gk === 'loja-itens') && !ls.get('gamify-ui:cinit:' + gk)) { ls.set('gamify-ui:cinit:' + gk, '1'); if (!isCollapsed(key)) toggleCollapse(key); }
    // v11.3 (pedido do dono: "rolar menos"): cada BARRACA do FERREIRO começa recolhida (uma vez por barraca; depois vale a sua escolha)
    if (gk === 'barraca' && !ls.get('gamify-ui:cinit:' + key)) { ls.set('gamify-ui:cinit:' + key, '1'); if (!isCollapsed(key)) toggleCollapse(key); }
    h.dataset.act = 'collapse'; h.dataset.k = key; h.classList.add('colh');
    h.insertAdjacentHTML('afterbegin', `<span class="chev">${isCollapsed(key) ? '▸' : '▾'}</span> `);
    card.classList.toggle('collapsed', isCollapsed(key));
  }
}

/** toque no título: recolhe/abre e segura o título no mesmo lugar da tela */
export function collapseAt(d, el, render) { // v6.3: o título que você tocou fica parado no mesmo lugar da tela (o cartão não "pula")
      const y0 = (el || document.querySelector(`[data-k="${CSS.escape(d.k)}"]`))?.getBoundingClientRect().top;
      // v6.4: a página não encolhe enquanto você está na aba (senão, perto do fim, o navegador puxa a tela e o cartão "vai pra baixo")
      const mn = document.getElementById('main'); if (mn) { mn.style.minHeight = mn.offsetHeight + 'px'; mn.dataset.keepFor = location.hash; }
      const box = (x) => x?.closest('.cemiterio, .nf-m, .vitrine, article.block, .card, .group, .cad, .caderneta, section, li');
      const h0 = box(el || document.querySelector(`[data-k="${CSS.escape(d.k)}"]`))?.getBoundingClientRect().height;
      toggleCollapse(d.k); render(); sfx('swish');
      // v12.1 (pedido do dono: "abrir e recolher num fluxo, não duro"): a caixa cresce/encolhe macio da altura velha pra nova
      if (h0 != null && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const nb = box(document.querySelector(`[data-k="${CSS.escape(d.k)}"]`)), h1 = nb?.getBoundingClientRect().height;
        if (nb && Math.abs(h1 - h0) > 6) {
          const ms = Math.min(420, 200 + Math.abs(h1 - h0) / 6), ease = 'cubic-bezier(.22,.8,.24,1)';
          nb.style.overflow = 'clip';
          nb.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: ms, easing: ease }).finished.then(() => { nb.style.overflow = ''; }, () => { nb.style.overflow = ''; });
          if (h1 > h0) for (const c of nb.children) if (!c.querySelector?.(`[data-k="${CSS.escape(d.k)}"]`) && !c.matches?.(`[data-k="${CSS.escape(d.k)}"]`)) c.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: ms + 60, easing: ease });
        }
      }
      // v7.7: corrige já e de novo quando imagens, gráficos e o mapa terminam de assentar (eles mudam a altura DEPOIS do redesenho e empurravam o cartão)
      const fix = () => { const h = document.querySelector(`[data-k="${CSS.escape(d.k)}"]`); if (!h || y0 == null) return; const dy = h.getBoundingClientRect().top - y0; if (Math.abs(dy) > 1) window.scrollBy(0, dy); };
      fix(); let moved = false; const off = () => { moved = true; }; addEventListener('wheel', off, { once: true, passive: true }); addEventListener('touchmove', off, { once: true, passive: true });
      // v9.0 (pedido do dono: linhas pulando, mais no PERKS): em vez de corrigir em 150/450/900 ms (cada correção era um pulo visível),
      // um ResizeObserver corrige ANTES de a tela ser pintada sempre que a altura muda, durante 1,2 s
      const ro = new ResizeObserver(() => { if (!moved) fix(); }); ro.observe(document.body); const mn2 = document.getElementById('main'); if (mn2) ro.observe(mn2);
      setTimeout(() => { ro.disconnect(); trimKeep(); }, 1200);
    }

// v6.4: ao trocar de aba, a página volta a ter a altura do conteúdo
window.addEventListener('hashchange', () => { const mn = document.getElementById('main'); if (mn && mn.dataset.keepFor !== location.hash) { mn.style.minHeight = ''; delete mn.dataset.keepFor; } });
// v10.6 (pedidos do dono: "ao recolher a FILA no celular sobe o resto" e o "espaço vazio" no fim): a altura guardada não fica mais pra sempre.
// Ela encolhe até o conteúdo de verdade, mas nunca acima do que está na tela agora (então nada pula); rolar pra cima vai soltando o resto.
function trimKeep() {
  const mn = document.getElementById('main'); if (!mn?.style.minHeight) return;
  const top = mn.getBoundingClientRect().top, pad = parseFloat(getComputedStyle(mn).paddingBottom) || 0;
  const content = Math.max(0, ...[...mn.children].map((c) => c.getBoundingClientRect().bottom - top)) + pad, need = innerHeight - top;
  const keep = Math.max(content, need);
  if (keep < mn.offsetHeight - 1) { if (keep <= content + 1) { mn.style.minHeight = ''; delete mn.dataset.keepFor; } else mn.style.minHeight = keep + 'px'; }
}
let trimRaf = 0;
window.addEventListener('scroll', () => { if (trimRaf || !document.getElementById('main')?.style.minHeight) return; trimRaf = requestAnimationFrame(() => { trimRaf = 0; trimKeep(); }); }, { passive: true });

export function extendRecolher(ACTIONS, render) {
  ACTIONS.collapse = (d, e, el) => collapseAt(d, el, render);
}
