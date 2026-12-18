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
export function vportMount(modal, blockId, taskId) {
  cur = null;
  if (!blockId || !modal || visivel(blockId)) return;
  const ov = modal.closest('.overlay'); if (!ov) return;
  cur = { block: blockId, task: taskId };
  const vp = document.createElement('div');
  vp.className = 'vport';
  vp.innerHTML = '<div class="vport-h"><b>◆ O BLOCO DELA</b><small>mexa aqui mesmo · toque noutra tarefa pra abrir</small></div><div class="vport-in"></div>';
  ov.insertBefore(vp, modal);
  ov.classList.add('has-vport');
  paint();
  setTimeout(() => vp.querySelector('.vport-eu')?.scrollIntoView({ block: 'nearest' }), 30);
}
// depois de cada redesenho da tela (concluir, escrever passo…), o espelho se atualiza
window.__vportRefresh = () => { if (cur && document.querySelector('.overlay > .vport')) paint(); else cur = null; };
