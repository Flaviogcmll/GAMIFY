// BUSCA RÁPIDA (🔍 no topo, Ctrl+K): acha tarefas, blocos, bosses e rituais; tocar vai até lá (find-go → jump no app.js).
// (saiu do app.js na faxina técnica)
import { S } from './store.js';
import * as R from './rules.js';
import { esc, fmtDM } from './util.js';
import { openModal } from './ui.js';

const norm = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function findHits(q) {
  const n = norm(q).trim(); if (n.length < 2) return [];
  const out = [];
  for (const t of S.quests.tasks) if (R.isOpen(t) && norm(t.text).includes(n)) out.push({ k: 'task', id: t.id, text: t.text.replace(/\s*\(\d+\s*XP\)/i, ''), sub: t.block ? R.findBlock(S, t.block)?.title || '' : R.COR_NAMES[R.corOf(S, t)] || '', due: t.due });
  for (const b of S.quests.blocks) if (b.st !== 'done' && norm(b.title).includes(n)) out.push({ k: 'block', id: b.id, text: '▣ ' + b.title, sub: R.winOf(S, b)?.name || R.GROUPS[b.group]?.short || 'bloco', due: b.due });
  for (const r of S.core.rituals || []) if (norm(r.name).includes(n)) out.push({ k: 'rit', id: r.id, text: '🔁 ' + r.name, sub: 'ritual', due: null });
  return out.sort((a, z) => (a.due || '9').localeCompare(z.due || '9')).slice(0, 14);
}
export function openFind() {
  const m = openModal(`<div class="find"><h2>🔍 ir direto pra…</h2><input class="inp" id="find-q" placeholder="digite parte do nome (tarefa, bloco, boss ou ritual)" autofocus data-kbd autocomplete="off"><div class="list" id="find-r"><div class="empty">digite pelo menos 2 letras</div></div>
    <p class="meta" style="margin:6px 0 0">Enter vai pro primeiro · Ctrl+K abre de qualquer aba</p></div>`);
  const q = m.querySelector('#find-q'), box = m.querySelector('#find-r');
  const draw = () => { const h = findHits(q.value); box.innerHTML = h.map((x) => `<button class="li rv-opt" data-act="find-go" data-k="${x.k}" data-id="${x.id}"><span class="lt">${esc(x.text)}<small>${esc(x.sub)}${x.due ? ' · ' + fmtDM(x.due) : ''}</small></span></button>`).join('') || `<div class="empty">${q.value.trim().length < 2 ? 'digite pelo menos 2 letras' : 'nada com esse nome'}</div>`; };
  q.addEventListener('input', draw);
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); box.querySelector('[data-act="find-go"]')?.click(); } });
}
