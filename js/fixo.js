// v13.4 (pedido do dono: "as janelas de PÔR EM DIA e de reorganizar somem e eu me perco; elas devem ficar fixas como
// notificação até resolver tudo e continuar de onde parei"). Uma janela de várias etapas que foi fechada (ou que você largou pra
// ir resolver uma tarefa) vira um AVISO PRESO na tela: "⚡ PÔR EM DIA · 2 de 4 · CONTINUAR". Tocar continua de onde parou.
// Some sozinho quando não sobra nada pra resolver. O × solta o aviso até você abrir o app de novo.
// Quem usa: emdia.js (PÔR EM DIA), ideias.js (MÁXIMO 7 POR DIA), organiza.js (REVISÃO DA SEMANA e ORGANIZAR).
// Cada um chama fixar(id, { label, go }) ao fechar no meio e soltar(id) ao terminar. label() = texto ou null (null = acabou).
import { esc } from './util.js';
import { modalOpen } from './ui.js';

const FLOWS = new Map(), fora = new Set();
let el = null, last = '';

export function fixar(id, f) { fora.delete(id); FLOWS.set(id, f); paint(); }
export function soltar(id) { FLOWS.delete(id); paint(); }
export const fixado = (id) => FLOWS.has(id);

function itens() {
  const out = [];
  for (const [id, f] of FLOWS) {
    let l = null; try { l = f.label(); } catch { l = null; }
    if (l === undefined) continue; // ainda carregando: guarda, mas não mostra
    if (!l) { FLOWS.delete(id); continue; } // resolveu tudo: o aviso some sozinho
    if (!fora.has(id)) out.push([id, l]);
  }
  return out;
}
export function paint() {
  const l = modalOpen() ? [] : itens(); // com a janela aberta, o aviso esconde (ela é o aviso)
  const html = l.map(([id, t]) => `<div class="fixo-i" role="status"><button type="button" class="fixo-go" data-fixo="${esc(id)}" title="Continuar de onde parou">${esc(t)} <b>· CONTINUAR ▸</b></button><button type="button" class="fixo-x" data-fixo-x="${esc(id)}" aria-label="Esconder este aviso" title="Esconder até abrir o app de novo">×</button></div>`).join('');
  if (html === last) return;
  last = html;
  if (!el) {
    el = document.createElement('div'); el.id = 'fixos'; document.body.appendChild(el);
    el.addEventListener('click', (e) => {
      const go = e.target.closest('[data-fixo]'), x = e.target.closest('[data-fixo-x]');
      if (x) { fora.add(x.dataset.fixoX); paint(); return; }
      if (go) { const f = FLOWS.get(go.dataset.fixo); if (f) f.go(); setTimeout(paint, 50); }
    });
  }
  el.innerHTML = html; el.hidden = !html;
  window.__deaccent?.(el);
}
setInterval(paint, 1000); // barato: só refaz quando o texto muda
window.__fixo = paint;
