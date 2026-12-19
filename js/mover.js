// v13.2 (pedido do dono: "organizar as tarefas dentro do bloco tá ruim, e entre blocos ainda pior")
// MOVER SEM ARRASTAR: com o mouse em cima de uma tarefa (ou com a janela dela aberta):
//   Alt + ↑ / ↓          sobe / desce dentro do bloco (leva os passos junto)
//   Alt + →  /  ←         vira passo da tarefa de cima / deixa de ser passo
//   Alt + Shift + ↑ / ↓   vai pro bloco de cima / de baixo (na ordem da tela), no fim dele
// Na janela da tarefa: ▲ ▼ (no celular é o jeito). Depois de mover, a linha pisca pra você não perder ela de vista.
import * as A from './actions.js';
import { S } from './store.js';
import { sfx } from './audio.js';
import { toast } from './ui.js';

let hov = '';
document.addEventListener('mouseover', (e) => { const li = e.target.closest?.('#main li.task[data-id], .modal li.task[data-id]'); if (li) hov = li.dataset.id; }, { passive: true });
const T = (id) => S.quests.tasks.find((t) => t.id === id);
function pisca(id) {
  requestAnimationFrame(() => setTimeout(() => {
    const li = document.querySelector(`#main li.task[data-id="${CSS.escape(id)}"]`) || document.querySelector(`.vport li.task[data-id="${CSS.escape(id)}"]`);
    if (!li) return;
    const r = li.getBoundingClientRect(); if (r.top < 80 || r.bottom > innerHeight - 20) li.scrollIntoView({ block: 'center', behavior: 'smooth' });
    li.classList.remove('mov-flash'); void li.offsetWidth; li.classList.add('mov-flash');
  }, 30));
}
const irmas = (t) => S.quests.tasks.filter((x) => x.block === t.block && (t.parent ? x.parent === t.parent : !x.parent) && x.st !== 'done' && x.st !== 'cancel').sort((a, z) => a.ord - z.ord);
/** o bloco de cima / de baixo, na ordem em que aparecem na tela (os abertos e visíveis) */
function blocoVizinho(t, dir) {
  const arts = [...document.querySelectorAll('#main article.block[data-drop-block]')].filter((a) => a.checkVisibility?.() !== false);
  const ids = [...new Set(arts.map((a) => a.dataset.dropBlock))], i = ids.indexOf(t.block);
  if (i < 0) return null;
  return ids[i + dir] || null;
}
export function mover(id, k) {
  const t = T(id); if (!t || !t.block) return false;
  let r;
  if (k === 'up' || k === 'down') {
    const l = irmas(t), i = l.indexOf(t);
    if ((k === 'up' && i <= 0) || (k === 'down' && i >= l.length - 1)) { toast(k === 'up' ? '▲ Ela já é a primeira.' : '▼ Ela já é a última.'); return true; }
    r = A.moveTask(id, k === 'up' ? -1 : 1);
  } else if (k === 'in') {
    const l = irmas(t), i = l.indexOf(t);
    if (i <= 0) { toast('→ Não tem tarefa em cima pra ela virar passo.'); return true; }
    r = A.nestTask(id, l[i - 1].id);
  } else if (k === 'out') {
    if (!t.parent) { toast('← Ela já é uma tarefa normal.'); return true; }
    r = A.unnestTask(id);
  } else if (k === 'bup' || k === 'bdown') {
    const b = blocoVizinho(t, k === 'bup' ? -1 : 1);
    if (!b) { toast(k === 'bup' ? '▲ Não tem bloco em cima.' : '▼ Não tem bloco embaixo.'); return true; }
    r = A.moveToBlock(id, b);
  } else return false;
  if (r?.error) toast(r.error, 'bad'); else { sfx('drop'); pisca(id); }
  return true;
}
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowRight: 'in', ArrowLeft: 'out' };
document.addEventListener('keydown', (e) => {
  if (!e.altKey || e.ctrlKey || e.metaKey || !KEYS[e.key]) return;
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable) return;
  const modalId = document.querySelector('.overlay .modal form[data-form="task"]')?.dataset.id;
  const id = modalId || (document.querySelector(`#main li.task[data-id="${CSS.escape(hov || '-')}"]`) ? hov : '');
  if (!id) return;
  let k = KEYS[e.key]; if (e.shiftKey && (k === 'up' || k === 'down')) k = k === 'up' ? 'bup' : 'bdown';
  if (mover(id, k)) e.preventDefault();
});
export function extendMover(ACTIONS) {
  Object.assign(ACTIONS, { 'mov-t': (d) => mover(d.id, d.k) });
}
/** os botões da janela da tarefa */
export const moverBtns = (t) => (!t?.block || !(t.st !== 'done' && t.st !== 'cancel') ? '' : `<span class="mov-btns" role="group" aria-label="Mover a tarefa">${[['up', '▲', 'Subir no bloco (Alt + ↑)'], ['down', '▼', 'Descer no bloco (Alt + ↓)'], ['bup', '⤒', 'Pro bloco de cima (Alt + Shift + ↑)'], ['bdown', '⤓', 'Pro bloco de baixo (Alt + Shift + ↓)']].map(([k, ic, tip]) => `<button type="button" class="btn sm" data-act="mov-t" data-id="${t.id}" data-k="${k}" title="${tip}" aria-label="${tip}">${ic}</button>`).join('')}</span>`);
