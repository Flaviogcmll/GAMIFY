// v10.2 (pedido do dono): LISTA RÁPIDA. "Ferramenta de fazer listas rápidas, como a que compartilho no botão do MEU DIA."
// Escreve uma coisa por linha, marca o que já foi, e manda pro WhatsApp: como IMAGEM (igual ao MEU DIA) ou como TEXTO (☐ / ☑).
// Também vira tarefas num bloco, se precisar. Fica guardada no app (core.listas, vai no backup e no Drive), até 20 listas.
import { S } from './store.js';
import * as A from './actions.js';
import { esc, today, fmtDM } from './util.js';
import { openModal, closeModal, toast } from './ui.js';
import { sfx } from './audio.js';
import { quem } from './elenco.js';
import { destOptions, destBlock } from './organiza.js';

let cur = null; // a lista aberta (rascunho)
const listas = () => S.core.listas || [];
const texto = (l) => `📝 ${l.t}\n${l.itens.map((i) => `${i.ok ? '☑' : '☐'} ${i.x}`).join('\n')}`;

function home() {
  return `<div class="lista">${quem('brasinha', 2, 'Piu! Uma coisa por linha. Depois manda pro grupo e pronto.')}<h2>📝 listas rápidas</h2>
    <div class="row" style="gap:6px"><button class="btn pri" data-act="lista-nova">＋ NOVA LISTA</button></div>
    <div class="list" style="margin-top:10px">${listas().map((l) => `<div class="li"><div class="lt" data-act="lista-abrir" data-id="${l.id}" style="cursor:var(--cur-hand,pointer)"><b>${esc(l.t)}</b><small>${l.itens.filter((i) => i.ok).length}/${l.itens.length} · ${fmtDM(l.at)}</small></div><button class="icon-btn" data-act="lista-del" data-id="${l.id}" aria-label="Apagar lista">✕</button></div>`).join('') || '<div class="empty">nenhuma lista ainda.</div>'}</div>
    <div class="actions"><button class="btn" data-close>FECHAR</button></div></div>`;
}
function editor(l) {
  return `<form class="lista" data-form="lista-save" autocomplete="off"><h2>📝 ${l.id ? 'lista' : 'nova lista'}</h2>
    <input class="inp" name="t" value="${esc(l.t || '')}" placeholder="nome (ex.: MERCADO, MALA DA VIAGEM)" maxlength="40" aria-label="Nome da lista">
    ${l.itens.length ? `<div class="lista-itens">${l.itens.map((i, k) => `<label class="lista-i ${i.ok ? 'ok' : ''}"><input type="checkbox" data-lista-ok="${k}" ${i.ok ? 'checked' : ''}> ${esc(i.x)}</label>`).join('')}</div>` : ''}
    <label class="lbl" for="li-tx">${l.itens.length ? '＋ mais itens' : 'Itens'} <span class="meta">· uma coisa por linha</span></label>
    <textarea class="inp" id="li-tx" name="tx" rows="${l.itens.length ? 3 : 7}" placeholder="arroz&#10;feijão&#10;café" data-kbd ${l.itens.length ? '' : 'autofocus'}></textarea>
    <div class="row lista-share" style="gap:6px;flex-wrap:wrap;margin-top:8px"><button type="button" class="btn sm" data-act="lista-png">📸 IMAGEM</button><button type="button" class="btn sm" data-act="lista-txt">📋 TEXTO PRO WHATSAPP</button><button type="button" class="btn sm ghost" data-act="lista-tasks">✎ VIRAR TAREFAS</button>${l.itens.some((i) => i.ok) ? '<button type="button" class="btn sm ghost" data-act="lista-limpa">🧹 TIRAR AS MARCADAS</button>' : ''}</div>
    <div class="actions"><button type="button" class="btn" data-act="lista-home">← LISTAS</button><button class="btn pri">SALVAR</button></div></form>`;
}
/** junta o que está na tela (nome, marcados, linhas novas) e guarda */
function grab(save = true) {
  const f = document.querySelector('form.lista'); if (!f || !cur) return cur;
  cur.t = f.t.value.trim().toUpperCase() || cur.t || 'LISTA';
  f.querySelectorAll('[data-lista-ok]').forEach((c) => { const i = cur.itens[+c.dataset.listaOk]; if (i) i.ok = c.checked; });
  const novos = f.tx.value.split('\n').map((x) => x.replace(/^\s*[-•☐☑*]\s*/, '').trim()).filter(Boolean);
  cur.itens.push(...novos.map((x) => ({ x, ok: false }))); f.tx.value = '';
  if (save && cur.itens.length) { const r = A.saveLista(cur); if (r?.lista) cur = JSON.parse(JSON.stringify(r.lista)); }
  return cur;
}
const show = (html) => { const m = document.querySelector('.modal .lista'); if (m) { m.outerHTML = html; window.__deaccent?.(document.querySelector('.modal')); } else openModal(html); };
export function openListas() { cur = null; show(home()); }

/** imagem 1080 px (mesma cara do MEU DIA) */
async function png(l) {
  const W = 1080, pad = 56, lh = 58, H = 260 + l.itens.length * lh + 90;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
  const font = (px, w = 700) => `${w} ${px}px "Roboto Mono", ui-monospace, monospace`;
  const fit = (txt, max) => { let s = txt; while (g.measureText(s).width > max && s.length > 4) s = s.slice(0, -2); return s === txt ? s : s.trimEnd() + '…'; };
  g.fillStyle = '#fbf3e4'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#2e2430'; g.fillRect(0, 0, W, 180);
  g.fillStyle = '#eeb35a'; g.font = font(28); g.fillText('GAMIFY · LISTA RÁPIDA', pad, 64);
  g.fillStyle = '#fffaf1'; g.font = font(60, 800); g.fillText(fit(`📝 ${l.t}`, W - 2 * pad), pad, 140);
  let y = 250;
  for (const i of l.itens) {
    g.fillStyle = i.ok ? '#3f8a55' : '#2e2430'; g.font = font(36, 700); g.fillText(i.ok ? '☑' : '☐', pad, y);
    g.fillStyle = i.ok ? '#8c7b6b' : '#2e2430'; g.font = font(34, 600); const tx = fit(i.x, W - pad * 2 - 60); g.fillText(tx, pad + 60, y);
    if (i.ok) { g.fillRect(pad + 60, y - 11, g.measureText(tx).width, 3); }
    y += lh;
  }
  g.fillStyle = '#8c7b6b'; g.font = font(22, 600); g.fillText(`${l.itens.filter((i) => i.ok).length} de ${l.itens.length} · ${fmtDM(today())}`, pad, H - 36);
  return new Promise((res) => cv.toBlob(res, 'image/png'));
}
async function sharePng(l) {
  try {
    const blob = await png(l), name = `lista-${l.t.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`, file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: l.t }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast('📸 Imagem da lista baixada. No celular o botão abre o WhatsApp.', 'good');
  } catch (err) { if (err?.name !== 'AbortError') toast('Não deu pra gerar a imagem agora.', 'bad'); }
}
async function shareTxt(l) {
  const t = texto(l);
  try { if (navigator.share) { await navigator.share({ text: t }); return; } } catch (err) { if (err?.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(t); toast('📋 Lista copiada: é só colar no WhatsApp.', 'good'); } catch { toast('Não deu pra copiar agora.', 'bad'); }
}

export function extendLista(ACTIONS, FORMS) {
  Object.assign(ACTIONS, {
    listas: () => { closeModal(); setTimeout(openListas, 30); },
    'lista-home': () => { grab(); cur = null; show(home()); },
    'lista-nova': () => { cur = { t: '', itens: [] }; show(editor(cur)); },
    'lista-abrir': (d) => { const l = listas().find((x) => x.id === d.id); if (!l) return; cur = JSON.parse(JSON.stringify(l)); show(editor(cur)); },
    'lista-del': (d) => { A.delLista(d.id); sfx('tab'); show(home()); },
    'lista-png': () => { const l = grab(); if (!l?.itens.length) { toast('Escreva pelo menos um item.'); return; } show(editor(l)); sharePng(l); },
    'lista-txt': () => { const l = grab(); if (!l?.itens.length) { toast('Escreva pelo menos um item.'); return; } show(editor(l)); shareTxt(l); },
    'lista-limpa': () => { const l = grab(false); l.itens = l.itens.filter((i) => !i.ok); A.saveLista(l); show(editor(l)); sfx('tab'); },
    'lista-tasks': () => {
      const l = grab(); if (!l?.itens.length) return;
      show(`<form class="lista" data-form="lista-tasks" autocomplete="off"><h2>✎ virar tarefas</h2><p class="meta">${l.itens.filter((i) => !i.ok).length} itens (os não marcados) viram tarefas sem prazo.</p>
        <label class="lbl">Onde moram</label><select class="inp" name="dest">${destOptions('new:bd')}</select>
        <div class="actions"><button type="button" class="btn" data-act="lista-abrir" data-id="${l.id || ''}">← VOLTAR</button><button class="btn pri">CRIAR TAREFAS</button></div></form>`);
    },
  });
  FORMS['lista-save'] = () => { const l = grab(); closeModal(); if (l?.itens.length) { sfx('tab'); toast(`📝 Lista <b>${esc(l.t)}</b> guardada.`, 'good'); } };
  FORMS['lista-tasks'] = (f) => {
    const block = destBlock(f.dest.value); let n = 0;
    for (const i of cur?.itens || []) if (!i.ok && A.addTask({ text: i.x, block, area: 'block' })?.task) n++;
    closeModal(); sfx('tab'); toast(`✎ ${n} tarefa${n > 1 ? 's' : ''} criada${n > 1 ? 's' : ''} (sem prazo).`, 'good');
  };
  document.addEventListener('change', (e) => { const c = e.target.closest?.('[data-lista-ok]'); if (c) c.closest('.lista-i')?.classList.toggle('ok', c.checked); });
}
