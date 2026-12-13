// ARQUIVO: tudo que você já fechou, por dia, com filtro, resumo, histórico de bônus e o ESVAZIAR.
// (veio do v3.js e do v4.js na faxina técnica)
import * as R from '../rules.js';
import { S } from '../store.js';
import { tiles } from '../telas.js';
import { fmtN, fmtDM, esc } from '../util.js';
import { isCollapsed } from '../recolher.js';
import { segBar, toast, openModal, ask, closeModal } from '../ui.js';
import * as A from '../actions.js';
import { sfx } from '../audio.js';

export function viewArquivo(ui) {
  const f = (ui.arqF ||= { q: '', m: '', a: '', st: '' });
  let all = R.allTasks(S).filter((t) => t.st === 'done' || t.st === 'cancel' || (t.rounds || []).length);
  const months = [...new Set(all.map((t) => (t.doneAt || t.cancelAt || t.sentAt || '').slice(0, 7)).filter(Boolean))].sort().reverse();
  all = all.filter((t) => (!f.q || (t.text + ' ' + (t.blockTitle || '')).toLowerCase().includes(f.q.toLowerCase())) && (!f.m || (t.doneAt || t.cancelAt || '').startsWith(f.m)) && (!f.a || (f.a === 'block' ? t.block || t.blockTitle : t.area === f.a)))
    .sort((a, b) => ((b.doneAt || b.cancelAt || '') > (a.doneAt || a.cancelAt || '') ? 1 : -1));
  // v5.16: resumo do que está filtrado (o mês escolhido, ou tudo)
  const xpOf = (t) => (t.xp || 0) + (t.rounds || []).reduce((a, r) => a + r.xp, 0) + (t.bonusXp || 0);
  const ctxOf = (t) => t.blockTitle || (t.block ? R.findBlock(S, t.block)?.title : R.areaName(t.area)) || '';
  const dayOf = (t) => t.doneAt || t.cancelAt || t.sentAt || '';
  const done = all.filter((t) => t.st !== 'cancel'), canc = all.length - done.length, xpSum = done.reduce((a, t) => a + xpOf(t), 0);
  const perDay = {}; for (const t of done) { const d = dayOf(t); if (d) perDay[d] = (perDay[d] || 0) + 1; }
  const best = Object.entries(perDay).sort((a, b) => b[1] - a[1])[0];
  const rounds = all.reduce((a, t) => a + (t.rounds || []).length, 0);
  const shown = f.st ? all.filter((t) => (f.st === 'cancel' ? t.st === 'cancel' : t.st !== 'cancel')) : all;
  const strip = tiles([
    { label: '✓ Concluídas', value: fmtN(done.length), tone: 'ok', act: 'arq-st', data: { v: 'done' }, on: f.st === 'done', sub: f.m ? `${f.m.slice(5)}/${f.m.slice(0, 4)}` : 'todos os meses' },
    { label: '✕ Canceladas', value: fmtN(canc), tone: 'neutro', act: 'arq-st', data: { v: 'cancel' }, on: f.st === 'cancel', sub: 'largar também é decidir' },
    { label: '✨ XP', value: fmtN(xpSum), cls: 'gold', tone: 'premio' },
    best && { label: '🔥 Melhor dia', value: `${best[1]} <small class="u">tarefas</small>`, sub: `em ${fmtDM(best[0])}`, tone: 'ok', tip: `O dia em que você mais concluiu tarefas: ${best[1]} em ${fmtDM(best[0])}` },
    rounds && { label: '🔁 Vai e volta', value: rounds, sub: 'rodadas enviadas', tone: 'espera' },
    ((c) => (c.noite || c.antidoto ? { label: '🐺 Ciclos do lobo', value: (c.noite || 0) + (c.antidoto || 0), sub: `${c.noite || 0} pela NOITE · ${c.antidoto || 0} antídoto`, tone: 'calma', tip: 'Quantas vezes o LAMBEHOMI voltou a ser GUARANÁ: roubando a BRASINHA na PRAGA ou pelo ANTÍDOTO da CAJULINA e da EVE LÃ. É um ciclo, como a lua.' } : null))(R.lobo(S).curas),
  ]);
  const ctx = {}; for (const t of done) { const c = ctxOf(t) || '—'; ctx[c] = (ctx[c] || 0) + 1; }
  const top = Object.entries(ctx).sort((a, b) => b[1] - a[1]).slice(0, 8), max = top[0]?.[1] || 1;
  const lim = ui.arqLimit || 80, page = shown.slice(0, lim);
  // agrupa por dia: um cabeçalho com o total do dia, e as tarefas embaixo
  // v6: cada dia é um cartão (data grande, dia da semana, total do dia) e as tarefas dentro
  const DOWN = ['DOMINGO', 'SEGUNDA', 'TERÇA', 'QUARTA', 'QUINTA', 'SEXTA', 'SÁBADO'];
  const groups = []; for (const t of page) { const d = dayOf(t); if (groups.at(-1)?.d !== d) groups.push({ d, items: [] }); groups.at(-1).items.push(t); }
  const rows = groups.map(({ d, items }) => {
    const dd = shown.filter((x) => dayOf(x) === d), nDone = dd.filter((x) => x.st !== 'cancel').length, xpD = dd.reduce((a, x) => a + (x.st === 'cancel' ? 0 : xpOf(x)), 0);
    return `<section class="arq-daycard ${isCollapsed('a:' + d) ? 'shut' : ''}"><div class="arq-day" data-act="collapse" data-k="a:${d}" title="Toque pra recolher ou abrir este dia" style="cursor:var(--cur-hand,pointer)"><span class="ad-n">${d ? d.slice(8) : '—'}</span><span class="ad-m">${d ? `${DOWN[new Date(d + 'T12:00').getDay()]} · ${R.MESES_LONGO[+d.slice(5, 7) - 1].slice(0, 3)}` : 'sem data'}</span><span class="ad-s"><b>${nDone}</b> feita(s)<br><span class="gold">+${fmtN(xpD)} XP</span></span></div>
      <div class="list">${items.map((t) => `<div class="li ${t.st === 'cancel' ? 'canc' : ''}"><div class="lt">${t.st === 'cancel' ? '✕' : '✓'} ${esc(t.text)}${(t.sal ?? t.reza) ? ' <span title="Resolvida com BANHO DE SAL GROSSO (estava em ' + R.PRAGA_NAMES[t.sal ?? t.reza] + ')">🧂</span>' : ''}<small>${esc(ctxOf(t))}${(t.rounds || []).length ? ` · 🔁 ${t.rounds.length}` : ''}</small></div><span class="chip xp">+${xpOf(t)}</span></div>`).join('')}</div></section>`;
  }).join('');
  const L = S.core.legacy;
  return `<div class="page-title"><div><h1><em>arquivo</em>.</h1><p>Tudo que você já fechou mora aqui. Toque num quadrinho pra filtrar.</p></div></div>
    ${strip}${historyCard()}<div class="grid" style="margin-bottom:14px">${top.length ? `<div class="card c12"><header><h2>📊 Onde você mais fechou</h2></header><div class="arq-top">${top.map(([n, c]) => `<div class="bar-row"><span>${esc(n.slice(0, 34))}</span><b class="num" style="font-size:8px">${c}</b>${segBar(c / max, 'good sm')}</div>`).join('')}</div></div>` : ''}</div><div class="card" style="margin-bottom:14px"><div class="row">
      <input class="inp grow" data-input="arqF.q" value="${esc(f.q)}" placeholder="🔍 buscar no arquivo" aria-label="Buscar">
      <select class="inp" style="width:auto" data-v3change="arqF.m" aria-label="Mês"><option value="">TODOS OS MESES</option>${months.map((m) => `<option ${f.m === m ? 'selected' : ''} value="${m}">${m.slice(5)}/${m.slice(0, 4)}</option>`).join('')}</select>
      <select class="inp" style="width:auto" data-v3change="arqF.a" aria-label="Área"><option value="">TODAS</option>${[...Object.entries(R.AREAS), ['block', 'BLOCOS']].map(([k, n]) => `<option ${f.a === k ? 'selected' : ''} value="${k}">${n}</option>`).join('')}</select>
      <button class="btn" data-act="archive-now">🔄 ATUALIZAR</button><button class="btn danger" data-act="arq-empty" ${Object.keys(S.arq).length ? '' : 'disabled'} title="Escolha os meses; XP e medalhas ficam">🗑 ESVAZIAR…</button></div>
      ${L ? `<p class="meta" style="margin:8px 0 0">saldo histórico guardado: ${fmtN(L.done || 0)} concluídas · ${fmtN(L.onTime || 0)} no prazo</p>` : ''}</div>
    <div class="grid">
      <div class="c12 arq-list">${rows || '<div class="card"><div class="empty">nada encontrado.</div></div>'}${shown.length > lim ? '<button class="more" data-act="arq-more">mostrar mais</button>' : ''}</div></div>`;
}

// ───────────────────────── DIÁRIO E HISTÓRICOS ─────────────────────────
export function historyCard() {
  const bonus = [...(S.core.bonus || [])].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 25);
  const suns = [...(S.core.sundays || [])].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 10);
  const jr = Object.entries(S.core.journal || {}).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 15);
  const del = (k, id) => `<button class="icon-btn" data-act="hist-del" data-k="${k}" data-id="${esc(id)}" aria-label="Apagar">🗑</button>`;
  return `<details class="card hist" style="margin-bottom:14px"><summary class="px">🧹 CORRIGIR HISTÓRICOS</summary>
    <label class="lbl">Bônus de XP</label><div class="list">${bonus.map((b) => `<div class="li"><div class="lt">${esc(b.label || b.kind)}<small>${fmtDM(b.date)} · +${b.xp || 0} XP${b.tickets ? ` · +${b.tickets}🎟` : ''}</small></div>${del('bonus', b.id)}</div>`).join('') || '<div class="empty">nada.</div>'}</div>
    <label class="lbl">Baús de domingo</label><div class="list">${suns.map((x) => `<div class="li"><div class="lt">${fmtDM(x.date)}<small>+${x.xp} XP</small></div>${del('sunday', x.date)}</div>`).join('') || '<div class="empty">nada.</div>'}</div>
    <label class="lbl">Diário</label><div class="list">${jr.map(([d, x]) => `<div class="li"><div class="lt">${esc(x.a)}<small>${fmtDM(d)} · ${esc(x.q)}</small></div>${del('journal', d)}</div>`).join('') || '<div class="empty">nada.</div>'}</div></details>`;
}

export function extendArquivo(ACTIONS, FORMS, render) {
  Object.assign(ACTIONS, {
    'arq-empty': () => {
      const ms = Object.keys(S.arq).sort();
      if (!ms.length) { toast('O arquivo já está vazio.'); return; }
      openModal(`<form data-form="arq-empty"><h2>🗑 esvaziar o arquivo</h2><p class="muted">Escolha os meses. As tarefas desses meses somem da lista do ARQUIVO, mas o XP, o nível, as medalhas, a meta do dia e as sequências continuam iguais (ficam guardados dia a dia). Baixe um backup antes, se quiser guardar a lista.</p>
        <div class="list">${ms.map((m) => `<label class="li" style="cursor:var(--cur-hand,pointer)"><span class="lt"><input type="checkbox" name="m" value="${m}" checked> ${m.slice(5)}/${m.slice(0, 4)}<small>${(S.arq[m].tasks || []).length} tarefa(s)</small></span></label>`).join('')}</div>
        <div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn danger">ESVAZIAR</button></div></form>`);
    },
    'hist-del': async (d) => {
      if (d.k === 'bonus') A.deleteBonus(d.id);
      else if (d.k === 'journal') A.deleteJournal(d.id);
      else if (d.k === 'sunday' && await ask('Apagar este baú de domingo?', 'O XP dele sai da conta e você pode abrir outro nesse domingo. (Ctrl+Z desfaz.)', 'APAGAR', true)) A.deleteSunday(d.id);
    },
  });
  FORMS['arq-empty'] = (f) => { const ms = [...f.querySelectorAll('[name=m]:checked')].map((x) => x.value); closeModal(); if (!ms.length) return; const r = A.emptyArchive(ms); if (r?.error) toast(esc(r.error), 'bad'); else sfx('swish'); };
  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-v3change]');
    if (!el) return;
    const [a, b] = el.dataset.v3change.split('.');
    window.__ui[a][b] = el.value;
    render();
  });
}
