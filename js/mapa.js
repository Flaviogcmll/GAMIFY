// ANOTAÇÕES (era o DESCARREGAR A CABEÇA da REFLEXÃO): post-its que somem sozinhos em 2 dias (desatolar a cabeça).
// v8.6 (pedido do dono): o MAPA MENTAL saiu de vez (código, estilos e dados: migração `v8-mapa-off` apaga `core.mapa`).
import { S } from './store.js';
import * as A from './actions.js';
import { esc } from './util.js';
import { sfx } from './audio.js';

/** v10.19 ANOTAÇÕES (pedido do dono): o descarregar a cabeça com cara de vários post-its colados na parede.
 *  Cada nota tem uma cor e um tortinho fixos (pelo id), pra não ficar pulando a cada redesenho. */
const PI_CORES = ['amarelo', 'rosa', 'verde', 'azul', 'laranja'];
export function anotacoesBody() {
  const now = Date.now(), list = (S.core.scratch || []).filter((x) => now - x.at < A.SCRATCH_TTL).sort((a, b) => b.at - a.at);
  const left = (x) => { const h = Math.max(1, Math.round((A.SCRATCH_TTL - (now - x.at)) / 3600e3)); return h >= 24 ? `${Math.round(h / 24)}d` : `${h}h`; };
  const seed = (id) => [...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  return `<div class="pi-wall">
    <form data-form="scratch" class="pi pi-new" data-pi="amarelo" autocomplete="off"><textarea name="text" rows="4" placeholder="escreva sem filtro…" title="Enter cola · Shift+Enter pula linha" aria-label="Anotação nova"></textarea><button class="btn sm pri">📌 COLAR</button></form>
    ${list.map((x) => { const h = seed(x.id); return `<div class="pi" data-pi="${PI_CORES[h % PI_CORES.length]}" style="--rot:${(h % 7) - 3}deg"><p>${esc(x.text)}</p><span class="pi-t" title="Some sozinho">⏳ ${left(x)}</span><button class="rx" data-act="scratch-del" data-id="${x.id}" title="Arrancar agora" aria-label="Apagar">×</button></div>`; }).join('')}
  </div>${list.length ? '' : '<p class="meta pi-vazio">Nada na parede. O que está rodando na cabeça? Escreve, cola e esquece: some em 2 dias.</p>'}`;
}

export function extendMapa(ACTIONS, FORMS) {
  // no rascunho, Enter solta e Shift+Enter pula linha
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.target.matches?.('form[data-form="scratch"] textarea')) { e.preventDefault(); e.target.closest('form').requestSubmit(); }
  });
  Object.assign(FORMS, { scratch: (f) => { const v = f.text.value.trim(); if (!v) return; f.text.value = ''; A.addScratch(v); sfx('swish'); } });
  Object.assign(ACTIONS, { 'scratch-del': (d) => { A.delScratch(d.id); sfx('tab'); } });
}
