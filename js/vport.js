// v13.1 VIEWPORT DO BLOCO (pedido do dono: "abrir a tarefa que é um passo, lá do VAI E VOLTA, e ver em cima um espelho do bloco dela,
// como a viewport do CAD, pra organizar o bloco e a tarefa juntos; a janela da tarefa desce um pouco").
// Em cima da janela da tarefa aparece o cartão do bloco dela, de verdade: marcar ☐, escrever passo novo, tocar noutra tarefa abre ela.
// Só aparece quando o bloco NÃO está à vista na tela (abrir de dentro das MISSÕES, com o bloco ali, não repete ele).
import { blocoHtml } from './views/quests.js';

let cur = null; // { block, task }
function paint() {
  const vp = document.querySelector('.overlay > .vport');
  if (!vp || !cur) return;
  const html = blocoHtml(cur.block);
  if (!html) { vp.remove(); return; }
  const y = vp.scrollTop;
  vp.querySelector('.vport-in').innerHTML = html;
  vp.querySelector(`li.task[data-id="${CSS.escape(cur.task)}"]`)?.classList.add('vport-eu');
  vp.scrollTop = y;
  window.__deaccent?.(vp);
}
const visivel = (blockId) => { const el = document.querySelector(`#main article.block[data-drop-block="${CSS.escape(blockId)}"]`); if (!el) return false; const r = el.getBoundingClientRect(); return r.height > 0 && r.bottom > 60 && r.top < innerHeight - 60; };
/** chamado logo depois de abrir a janela da tarefa */
export function vportMount(modal, blockId, taskId, titulo = '◆ O BLOCO DELA') {
  cur = null;
  if (!blockId || !modal || visivel(blockId)) return;
  const ov = modal.closest('.overlay'); if (!ov) return;
  cur = { block: blockId, task: taskId };
  const vp = document.createElement('div');
  vp.className = 'vport' + (shutOf('janela') ? ' vp-shut' : ''); vp.dataset.vk = 'janela';
  vp.innerHTML = `<div class="vport-h"><b>${titulo}</b><small>mexa aqui mesmo · toque aqui pra recolher</small></div><div class="vport-in"></div>`;
  ov.insertBefore(vp, modal);
  ov.classList.add('has-vport');
  paint();
  setTimeout(() => vp.querySelector('.vport-eu')?.scrollIntoView({ block: 'nearest' }), 30);
}
// depois de cada redesenho da tela (concluir, escrever passo…), o espelho se atualiza
window.__vportRefresh = () => { if (cur && document.querySelector('.overlay > .vport')) paint(); else cur = null; pintaInl(); };
/** v13.2 (pedido do dono: "mais lugares com o viewport"): o bloco de verdade DENTRO de outra tela (PÔR EM DIA, BOSS DA SEMANA, janela do bloco).
 *  `titulo` = o cabeçalho; `taskId` = a tarefa que fica marcada. Depois de cada redesenho ele se atualiza sozinho. */
export function vportInl(blockId, taskId = '', titulo = '◆ O BLOCO', cls = '') {
  const html = blocoHtml(blockId); if (!html) return '';
  const vk = cls || 'inl';
  return `<div class="vport inl ${cls} ${shutOf(vk) ? 'vp-shut' : ''}" data-vk="${vk}" data-vb="${blockId}" data-vt="${taskId}"><div class="vport-h"><b>${titulo}</b><small>toque aqui pra recolher</small></div><div class="vport-in">${marca(html, taskId)}</div></div>`;
}
const marca = (html, t) => (t ? html.replace(`data-id="${t}"`, `data-id="${t}" data-vport-eu="1"`) : html);
function pintaInl() {
  for (const vp of document.querySelectorAll('.vport.inl[data-vb]')) {
    const html = blocoHtml(vp.dataset.vb); if (!html) continue;
    const y = vp.scrollTop, inn = vp.querySelector('.vport-in'); inn.innerHTML = marca(html, vp.dataset.vt);
    inn.querySelector('[data-vport-eu]')?.classList.add('vport-eu'); vp.scrollTop = y; window.__deaccent?.(vp);
  }
}
/** marca a tarefa e rola até ela depois que o HTML entrou na tela */
export function vportInlFoco(root = document) { for (const el of root.querySelectorAll('.vport.inl [data-vport-eu]')) { el.classList.add('vport-eu'); const vp = el.closest('.vport'); vp.scrollTop = Math.max(0, el.offsetTop - vp.clientHeight / 3); } }

// v13.2 (pedido do dono: "consigo recolher as viewports"): tocar no cabeçalho recolhe/abre; cada lugar lembra (janela, PÔR EM DIA, BOSS DA SEMANA)
const VK = 'gamify-ui:vp-shut:';
function shutOf(k) { try { return localStorage.getItem(VK + k) === '1'; } catch { return false; } }
document.addEventListener('click', (e) => {
  const h = e.target.closest?.('.vport > .vport-h'); if (!h) return;
  const vp = h.parentElement, on = !vp.classList.contains('vp-shut');
  vp.classList.toggle('vp-shut', on);
  try { localStorage.setItem(VK + (vp.dataset.vk || 'inl'), on ? '1' : '0'); } catch { /* */ }
  e.stopPropagation();
}, true);
