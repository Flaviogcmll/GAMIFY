// QUESTS — a casa e o painel (como na planilha): listas + BOSS em cima, blocos embaixo, painel à direita.
import { sfx } from '../audio.js';
import { openModal, toast, closeModal, ask } from '../ui.js';
import * as A from '../actions.js';

import { S } from '../store.js';
import * as R from '../rules.js';
import { esc, fmtDM, fmtN, today, weekday, addDays } from '../util.js';
import { taskRow, segBar, dueChip, mkPre, mkPost, ritMk } from '../ui.js';
import { px } from '../icons.js';
import { explosao } from '../fx.js';
import { isCollapsed, toggleCollapse } from '../recolher.js';
import { primoHead } from '../primo.js';
import { arrange } from '../painel.js';
import { moscasHtml, moscaMortaHtml } from '../moscas.js';
import { soltas } from '../organiza.js';
import { payChip } from '../pagamentos.js';
import { muralPc } from '../mural.js';
import { fig, NOMES } from '../elenco.js';
import { ritLista } from '../ritlista.js';
import { natuMode, natuOk } from '../natu.js';
import { habitosJanela, habFaltam, melhoresDatasRit } from './survival.js'; // v12.9: HÁBITOS virou janela fixa das MISSÕES

const sortOrd = (a, b) => a.ord - b.ord;
/** v7.1: ORDENAR pelo menu ≡ (só na tela: a ordem guardada não muda). Uma escolha por janela, lembrada no aparelho.
 *  'date' = prazo mais perto em cima · 'urg' = pela cor da urgência (vermelho, laranja, amarelo, verde, cinza, roxo) */
export function qsortOf(ui, tab) {
  if (!ui.qsort) { try { ui.qsort = JSON.parse(localStorage.getItem('gamify-ui:qsort')) || {}; } catch { ui.qsort = {}; } }
  return ui.qsort[tab] === 'urg' ? 'urg' : ''; // v9.9 (pedido do dono): voltou o ORDENAR POR URGÊNCIA (só ele; a data já está na cor). Desligado = a ordem que você arrasta
}
/** v7.7: nas janelas de blocos o ≡ ORDENAR mexe nos BLOCOS inteiros (as subtarefas ficam na ordem delas). Só na tela. */
const taskSorter = () => sortOrd;
/** v10.11 (bug do dono): cada passo aparece LOGO ABAIXO da tarefa-mãe (antes, um passo com ord antigo ficava solto no meio do bloco
 *  e o "▸ N passos" da mãe escondia tarefas que pareciam normais). Mantém a ordem de cada nível. */
function treeOrder(items) {
  const ids = new Set(items.map((t) => t.id)), out = [], seen = new Set();
  const put = (t) => { if (seen.has(t.id)) return; seen.add(t.id); out.push(t); for (const k of items) if (k.parent === t.id) put(k); };
  for (const t of items) if (!t.parent || !ids.has(t.parent)) put(t);
  for (const t of items) put(t); // sobra (ciclo): no fim
  return out;
}
/** v10.7 ⚡ MENOS DE 15 MIN (pedido do dono): as rápidas em aberto sobem pro topo do bloco, levando os passos junto */
function liftQuick(items) {
  const ids = new Set(items.map((t) => t.id)), fams = [];
  for (const t of items) if (!t.parent || !ids.has(t.parent) || !fams.length) fams.push([t]); else fams[fams.length - 1].push(t);
  const q = (f) => (f[0].quick && R.isOpen(f[0]) ? 0 : 1);
  return fams.sort((a, b) => q(a) - q(b)).flat();
}
const blockDate = (b) => { const ds = S.quests.tasks.filter((t) => t.block === b.id && R.isOpen(t) && t.due).map((t) => t.due); if (b.due) ds.push(b.due); return ds.sort()[0] || '9999'; };
const BLOCK_URG = { red: 1, yellow: 2, green: 3, purple: 4, black: 5 };
const blockRank = (b, td) => (S.quests.tasks.some((t) => t.block === b.id && R.isOpen(t) && t.due && t.due < td) ? 0 : b.st === 'wait' ? 4 : BLOCK_URG[b.color] ?? 3);
function sortBlocks(list, mode, td = today()) {
  if (mode === 'date') return [...list].sort((a, b) => blockDate(a).localeCompare(blockDate(b)) || a.ord - b.ord);
  if (mode === 'urg') return [...list].sort((a, b) => blockRank(a, td) - blockRank(b, td) || blockDate(a).localeCompare(blockDate(b)) || a.ord - b.ord);
  return list;
}
/** blocos em 3 colunas fixas: abrir um bloco só empurra os de baixo dele.
 *  v7.0: o bloco guarda a coluna (b.col, 0 a 2) quando você arrasta ele pra outra; sem isso, fica na coluna i % 3 (como antes) */
// v9.2 (resposta do dono, 11): 3 colunas sempre; os blocos ficaram maiores na VERTICAL (linhas mais altas e letra um pouco maior, no CSS)
/** v13.2 (pedido do dono): os blocos que nasceram de um 💥 EXPLODIR ganham número (1, 2, 3…), na ordem em que estavam */
const NCOL = () => 2; // v10 (pedido do dono): 2 colunas, 3 ficava apertado pra ler
const colOf = (b, i, n = NCOL(), solto) => (!solto && Number.isInteger(b?.col) && b.col >= 0 ? b.col % n : i % n);
/** v10.22 (pedido do dono): o post-it se arrasta pela FITA ADESIVA de cima (no lugar do ⠿).
 *  v11 (pedido do dono): a fita NUNCA some; o ALFINETE é uma bolinha logo acima dela (apagadinha = solto; vermelha fincada = fixado) */
const fita = (b, boss) => (!b ? '' : `<span class="fita" data-handle="block" data-id="${b.id}" title="Segure a fita e arraste${b.cad === true ? ' a caderneta' : ' o post-it'}" aria-label="Arrastar"></span>${boss || b.st === 'done' || b.cad === true ? '' : alfinete(b)}`);
/** v11 📍 FIXAR: o bloco fixado fica no LUGAR em que estava (mesmo com ≡ ORDENAR) e continua arrastável pela fita */
const alfinete = (b) => `<button type="button" class="alfinete ${b.fixo ? 'on' : ''}" data-act="fixar" data-id="${b.id}" title="${b.fixo ? 'Fixado com alfinete: fica neste lugar mesmo ordenando (toque pra soltar)' : 'Fixar com alfinete: o post-it fica neste lugar mesmo ordenando'}" aria-label="${b.fixo ? 'Soltar o alfinete' : 'Fixar com alfinete'}"><i></i></button>`;
/** v11: ordenado (≡), os fixados ficam no lugar deles e só os soltos se reordenam nas outras vagas */
const pinSort = (orig, sorted) => { const pins = new Set(orig.filter((b) => b.fixo)); if (!pins.size) return sorted; const rest = sorted.filter((b) => !pins.has(b)); return orig.map((b) => (pins.has(b) ? b : rest.shift())); };
const cols3 = (items, blocks = [], ordenado = false) => {
  const n = NCOL(), cs = Array.from({ length: n }, () => []);
  // v10.24: ordenado (≡) ignora a coluna guardada, mas a FITA continua (antes sumia: o dono achou que ela não existia no PC)
  items.forEach((h, i) => cs[colOf(blocks[i], i, n, ordenado)].push(`<div class="mitem ${blocks[i]?.cad === true ? 'cad-item' : ''}" style="order:${i}" ${blocks[i] ? `data-bid="${blocks[i].id}" data-i="${i}" data-ord="${blocks[i].ord ?? 0}"` : ''}>${fita(blocks[i])}${h}</div>`));
  return cs.map((c, k) => `<div class="mcol" data-col="${k}">${c.join('')}</div>`).join('');
};
/** v10.19 MURAL (pedido do dono; saiu na v11.1 e VOLTOU na v11.3): no PC, se algum bloco desta janela já tem lugar (b.pos), os post-its ficam
 *  soltos (mural.js posiciona); senão, as colunas de sempre (o 1º arrasto pela fita congela as colunas e vira mural). Ordenado (≡) sempre usa colunas. */
function board(htmls, blocks, key, qs) {
  if (!(muralPc() && !qs && blocks.some((b) => b?.pos))) return `<div class="mcols" data-mural-key="${key}">${cols3(htmls, blocks, !!qs)}</div>`;
  return `<div class="mural" data-mural-key="${key}">${htmls.map((h, i) => { const b = blocks[i], p = b?.pos; return `<div class="mitem mcol ${b?.cad === true ? 'cad-item' : ''}" ${b ? `data-bid="${b.id}" data-i="${i}" data-ord="${b.ord ?? 0}"` : ''} ${p ? `data-x="${p.x}" data-y="${p.y}"${p.h ? ` data-h="${p.h}"` : ''}` : ''} style="z-index:${b?.z || 1}">${fita(b)}${h}</div>`; }).join('')}</div>`;
}
/** ▦ ARRUMAR: aparece no PC quando os post-its estão soltos; volta tudo pras colunas */
const muralArrumar = (blocks) => (muralPc() && blocks.some((b) => b?.pos) ? `<button class="btn sm" data-act="mural-arrumar" data-ids="${blocks.filter((b) => b?.pos).map((b) => b.id).join(',')}" title="Os post-its soltos voltam pras colunas (dá pra desfazer no ↩)">▦ ARRUMAR</button>` : '');
/** sem MOSTRAR FEITAS: some tudo que foi feito ou cancelado (o ↩ desfaz um clique errado) */
const visible = (t) => (R.isOpen(t) || t.st === 'sent') && natuOk(t);
/** v13.1 botão do topo (📌/🌱): o bloco aparece se ele mesmo combina ou se tem tarefa aberta que combina */
const natuBlk = (b) => !natuMode() || natuOk(b) || S.quests.tasks.some((t) => t.block === b.id && R.isOpen(t) && natuOk(t));
/** botão REVISADO (selo de 2 dias) no fim de uma lista ou bloco */
/** ⬛ parado: só aparece com MOSTRAR PARADOS ligado */
const stalledOff = (ui) => (t) => t.color !== 'black' || ui.showStalled;

function bossPanel(ui) {
  const ordOf = (b) => R.findBlock(S, b.block)?.ord ?? b.ord, list = [...S.quests.bosses].filter((b) => (ui.showStalled || R.findBlock(S, b.block)?.color !== 'black') && (!R.findBlock(S, b.block) || natuBlk(R.findBlock(S, b.block)))).sort( /* v10.4: ≡ PARADOS esconde também os bosses parados */(a, z) => ordOf(a) - ordOf(z)).sort((a, z) => (a.st === 'done') - (z.st === 'done'));
  const bqs = qsortOf(ui, 'boss'); if (bqs) { const blk = (b) => R.findBlock(S, b.block) || { id: b.id, ord: b.ord, color: 'red' }; const sorted = sortBlocks(list.map(blk), bqs); list.sort((a, z) => (a.st === 'done') - (z.st === 'done') || sorted.indexOf(blk(a)) - sorted.indexOf(blk(z))); }
  // v10.7 (pedido do dono: "os BOSSES têm que ter as mesmas funções das outras janelas, e mais"): o cartão do boss É o cartão do bloco
  // (parados, feitas, cancelar, fixar, escrever recolhido, arrastar pra fora…) com as peças de boss por cima (vida, XP + 🎟, por que importa).
  const card = (b) => { const blk = R.findBlock(S, b.block); return blk ? blockCard(blk, ui, { boss: b }) : `<article class="block boss-b"><div class="bh"><div class="bt" data-act="edit-boss" data-id="${b.id}"><h3>👹 ${esc(b.text)}</h3></div></div></article>`; };
  const hidden = S.quests.bosses.length - list.length;
  // v11.5 (pedido do dono: "o BOSS é só mais uma janela de MISSÕES: tudo que as outras têm, ele tem; só tem coisas A MAIS"):
  // mesma barra do topo (📒 CADERNETA, escrever, ORGANIZAR, 🔥), cadernetas e mural. As cadernetas dos bosses usam a chave 'bs'.
  const cads = A.cadernetas('bs'), cadIds = new Set(cads.map((c) => c.id)), blkOf = (b) => R.findBlock(S, b.block);
  const solto = list.filter((b) => !cadIds.has(blkOf(b)?.cad)), active = list.map(blkOf).filter(Boolean);
  const urg = S.quests.tasks.filter((t) => t.block && R.isOpen(t) && t.st !== 'wait' && t.color === 'red' && R.findBlock(S, t.block)?.group === 'bs').length;
  const mx = mixCads(cads, active, solto.map(blkOf), solto.map(card), (b) => card(S.quests.bosses.find((x) => x.block === b.id) || { block: b.id, text: b.title }), bqs);
  return `<div class="group" data-group="bs" data-win="boss"><!-- v11.5: sem "wide" (igual às outras janelas) · v10.4 (pedido do dono): a faixa vermelha "BOSSES" saiu; a aba já diz onde você está -->
    <p class="bhelp">👹 Meta grande. Cada tarefa feita tira vida; zerou, ele cai.</p>
    <div class="todas-top"><button class="cad-novo" data-act="cad-new" data-win="bs" title="Nova caderneta: junta os bosses de um tema e recolhe como um banner"><span class="cad-elastico" aria-hidden="true"></span>📒 + CADERNETA</button><form class="addline todas-add" data-form="win-add" data-win="bs" autocomplete="off"><input class="inp" name="text" placeholder="+ novo boss ou tarefa" aria-label="Novo boss ou tarefa nos BOSSES"></form><button class="btn sm" data-act="organizar" data-win="boss" title="Dar prazo pro que está sem, nos BOSSES">🗂 ORGANIZAR</button><button class="btn sm ${urg ? 'urg-n' : ''}" data-act="urg-open" data-win="boss" title="As PRA HOJE dos BOSSES">🔥 ${urg}</button><!--qtools-->${bqs ? '' : muralArrumar(mx.blocks)}</div>
    ${mx.blocks.length ? board(mx.htmls, mx.blocks, 'boss', bqs) : '<div class="empty">nenhum boss. Dê um nome à meta grande e quebre em subtarefas.</div>'}
    ${hidden > 0 ? `<button class="more" data-act="toggle-stalled">⬛ ${hidden} parado(s) · mostrar</button>` : ''}
    ${cemiterio()}</div>`;
}
/** v12.1 (pedido do dono): 🪦 CEMITÉRIO: os bosses que caíram. ⚰ RENASCEU traz de volta pra luta (ex.: um boss que volta todo ano) */
function cemiterio() {
  const vivo = (e) => e.vivo && S.quests.blocks.some((b) => b.id === e.vivo && b.st !== 'done');
  const list = (S.core.tumulos || []).filter((e) => !vivo(e)).sort((a, z) => (z.d || '').localeCompare(a.d || ''));
  if (!list.length) return '';
  const k = 'cemiterio', shut = !isCollapsed('open:' + k);
  return `<section class="cemiterio ${shut ? 'shut' : ''}"><h3 class="tg-h" data-act="collapse" data-k="open:${k}"><span class="chev">${shut ? '▸' : '▾'}</span> 🪦 CEMITÉRIO DOS BOSSES <small class="meta">${list.length}</small></h3>
    ${shut ? '' : `<p class="meta">Boss que caiu descansa aqui. Voltou a assombrar? ⚰ RENASCEU e ele volta pra luta, com as mesmas tarefas.</p><div class="tumbas">${list.map((e) => `<div class="tumba"><span class="tumba-rip" aria-hidden="true">RIP</span><b data-full="${esc(e.title)}">${esc(R.blockName({ title: e.title }))}</b><small class="meta">caiu ${e.d ? fmtDM(e.d) : ''}${e.vezes > 1 ? ` · ${e.vezes}x` : ''} · ${(e.tasks || []).length} tarefas</small><span class="row" style="gap:6px;justify-content:center"><button class="btn sm pri" data-act="boss-renasce" data-id="${e.id}" title="Ele volta pros BOSSES com as tarefas reabertas">⚰ RENASCEU</button><button class="icon-btn" data-act="tumba-del" data-id="${e.id}" title="Apagar o túmulo (o XP e as conquistas ficam)" aria-label="Apagar túmulo">✕</button></span></div>`).join('')}</div>`}</section>`;
}

/** v12.1 (pedido do dono): o TREM do bloco no canto de baixo à direita: o pior TREM entre as tarefas abertas COM data (sem data = sem trem, não aparece) */
const TREM_TXT = ['', 'TREM FEI: tem coisa com data aqui', 'TREM CUSTOSO: já adiaram coisa daqui', 'TREM TRAPAIADO: atrasada ou adiada 3x'];
function bTrem(open) {
  const td = today(), n = Math.min(3, Math.max(0, ...open.filter((t) => t.due && !R.livre(t) && !R.isPlano(S, t)).map((t) => R.tremOf(S, t, td)?.nivel || 0)));
  return n ? `<span class="b-trem" title="${TREM_TXT[n]}">${fig('trem-' + n, 1, 'b-trem-i', '')}</span>` : '';
}
function blockCard(b, ui, opts = {}) {
  const boss = opts.boss || null, hp = boss ? R.bossHp(S, boss) : null, bdone = boss?.st === 'done', paused = boss && R.bossPaused(boss), idle = boss ? R.bossIdle(S, boss) : 0;
  const items = liftQuick(treeOrder(S.quests.tasks.filter((t) => t.block === b.id).sort(taskSorter(ui))));
  const open = items.filter(R.isOpen), done = items.filter((t) => t.st === 'done'), counted = items.filter((t) => t.st !== 'cancel');
  const closed = b.st === 'done' || bdone;
  const shown = (ui.showDone || closed ? items : items.filter(visible)).filter(natuOk);
  const show0 = shown.filter(stalledOff(ui)), stalled = shown.length - show0.length; // a conta do bloco (feitas/total) não muda ao ocultar parados
  // v10.10 (pedido do dono): tarefa com passos ↳ recolhe os passos dela (▸ N passos), pra o bloco ficar enxuto
  const kidsOf = (id) => show0.filter((x) => x.parent === id).length;
  const hide = new Set(); for (const t of show0) if (hide.has(t.parent) || (t.parent && isCollapsed('t:' + t.parent) && show0.some((x) => x.id === t.parent))) hide.add(t.id);
  const show = show0.filter((t) => !hide.has(t.id));
  const shownIds = new Set(show0.map((t) => t.id)); // v10.11: passo cuja mãe está escondida (PARADO, feita) aparece sem recuo, como tarefa
  const dues = open.map((t) => t.due).filter(Boolean).sort();
  const xpLeft = open.reduce((a, t) => a + R.taskXp(S, t).xp, 0) + (b.st === 'done' ? 0 : R.blockXp(b));
  const rev = R.reviewed(b), shut = !opts.open && isCollapsed('b:' + b.id);
  const stIcon = b.st === 'wait' || boss?.st === 'wait' ? `<span class="chip wait" title="aguardando: ${esc(R.waitingOn(S, b).label)}">⏳ ${esc((b.who || (b.dep ? '🔗' : 'aguardando')).slice(0, 14))}</span>` : '';
  const head = boss
    ? `<h3>👹 ${mkPre(b)}${esc(boss.text.replace(/:\s*[\d.]+\s*XP.*$/i, ''))}${mkPost(b)}</h3>
        <div class="bm">${stIcon}<span class="acc">${fmtN(boss.xp)} XP + 1🎟</span>${hp && hp.total ? `<span>HP ${fmtN(hp.left)}/${fmtN(hp.total)}</span>` : '<span>quebre em subtarefas ↓</span>'}<span>${b.due ? '◆ ' + fmtDM(b.due) : dues[0] ? 'próx. ' + fmtDM(dues[0]) : 'sem prazo'}</span>${bdone ? `<span class="good">RESOLVIDO ${fmtDM(boss.doneAt)}</span>` : paused ? `<span class="info">⏸ volta ${fmtDM(boss.pause)}</span>` : idle >= R.BOSS_IDLE_DAYS && R.neuroOn(S, 'why') ? `<span class="warn">💤 ${idle} dias parado</span>` : ''}${payChip(b)}</div>
        ${!bdone && boss.why && R.neuroOn(S, 'why') ? `<p class="bwhy">💡 ${esc(boss.why)}</p>` : ''}
        ${hp && hp.total && !bdone ? segBar(hp.pct, 'hp') : ''}`
    : `<h3${b.pronto ? ` title="🏁 PRONTO QUANDO: ${esc(b.pronto)}"` : ''}>${mkPre(b)}${esc(R.blockName(b))}${mkPost(b)}</h3>
        <div class="bm">${b.color === 'black' && b.st !== 'done' ? moscaMortaHtml('Mosca morta: este bloco está PARADO (o PRIMO lembra dele a cada 7 dias)') : ''}${stIcon}<span>${done.length}/${counted.length}</span>${b.st === 'done' ? `<span class="good">FECHADO ${fmtDM(b.doneAt)} · +${b.xp}</span>` : `${b.plano ? ((f) => `<span class="plano-chip" data-broto="${f.k}" title="${f.icon} PLANO (${f.name}: ${f.dica}). Meta futura, sem cobrança (o mês aparece no ANO da AGENDA)">${f.icon} ${esc(R.mesNome(b.mes) || 'ALGUM DIA')}</span>`)(R.planoFase(S, b)) : ''}<span>${b.due ? '◆ ' + fmtDM(b.due) : dues[0] ? 'próx. ' + fmtDM(dues[0]) : b.plano ? '' : 'sem prazo'}</span><span class="acc">${fmtN(xpLeft)} XP</span>${payChip(b)}${b.premio ? `<span class="chip premio" title="🎁 Recompensa ao fechar o bloco todo: ${esc(b.premio)}" data-full="🎁 ${esc(b.premio)}">🎁</span>` : ''}`}</div>
        ${segBar(counted.length ? done.length / counted.length : 0, 'good sm')}`;
  // v10.7 (pedido do dono: "como no post-it, digitar no bloco FECHADO"): o bloco recolhido ganha a linha de escrever embaixo da barra
  const addLine = (cls) => `<form class="addline ${cls}" data-form="add-task" data-block="${b.id}" autocomplete="off"><input class="inp" name="text" placeholder="${shut ? '+ anotar aqui (Enter)' : '+ subtarefa'}" aria-label="Adicionar subtarefa"></form>`;
  const pronto = R.prontoFechar(S, b); // v13.2: o bloco não fecha sozinho; tudo feito = o ✓ pisca
  return `<article class="block ${closed ? 'closed' : ''} ${pronto ? 'pronto-fechar' : ''} ${boss ? 'boss-b' : ''} ${paused ? 'paused' : ''} ${shut ? 'collapsed' : ''} ${rev ? 'reviewed' : ''}" data-color="${b.st === 'wait' ? 'purple' : b.color === 'black' ? 'black' : b.plano ? 'plano' : b.color || 'none'}" data-drop-block="${b.id}">
    <div class="bh"><div class="stripe"></div>
      <button class="icon-btn bchev" data-act="collapse" data-k="b:${b.id}" aria-label="Recolher bloco"><span class="chev">${shut ? '▸' : '▾'}</span></button><div class="bt" data-act="${boss ? 'edit-boss' : 'edit-block'}" data-id="${boss ? boss.id : b.id}">${head}</div>
      ${b.conta && !closed ? contaCtl(b) : ''}<div class="bbtns">${boss ? `<button class="icon-btn" data-act="boss-toggle" data-id="${boss.id}" aria-label="${bdone ? 'Reabrir' : 'Resolver'} boss" title="${bdone ? 'Reabrir' : 'Resolver na hora'}">${bdone ? '↺' : '⚔'}</button>` : ''}${!closed && (open.length || pronto) ? `<button class="icon-btn done-all ${pronto ? 'pronto' : ''}" data-act="done-all" data-id="${b.id}" title="${pronto ? 'Tudo feito: toque pra FECHAR o bloco' : 'Concluir todas as tarefas e fechar o bloco'}" aria-label="Concluir tudo">✓</button>` : ''}${!closed ? `<button class="icon-btn cancel-all" data-act="cancel-block" data-id="${b.id}" title="Cancelar o bloco inteiro (sem XP; dá pra desfazer)" aria-label="Cancelar bloco">✕</button>` : ''}${!closed && open.length ? `<button class="icon-btn explode-ic" data-act="explodir" data-id="${b.id}" title="💥 Explodir: o bloco é concluído e some, e cada tarefa vira um bloco novo aqui" aria-label="Explodir bloco">💥</button>` : ''}${closed ? '' : `<button class="icon-btn rev-ic ${rev ? 'on' : ''}" data-act="review-block" data-id="${b.id}" title="${rev ? 'Revisado (o selo dura 7 dias): toque pra tirar' : 'Marcar como revisado: olhei e está tudo em ordem (o selo dura 7 dias)'}" aria-label="Revisado">👁</button>`}<button class="icon-btn" data-act="sort" data-block="${b.id}" title="Organizar por data">⇅</button><button class="icon-btn ${pinned.includes(b.id) ? 'on' : ''}" data-act="pin-block" data-id="${b.id}" title="${pinned.includes(b.id) ? 'Tirar o post-it da tela' : 'Virar post-it na tela (fica sempre à mão, em qualquer aba)'}" aria-label="Post-it na tela">🗒</button></div>${closed ? '' : bTrem(open)}
    </div>
    ${shut && !closed ? addLine('shut-add') : ''}
    <div class="bbody">${shut ? '' : addLine('')}
      <ul class="tasks">${show.map((t) => taskRow(t, { showPin: true, kids: kidsOf(t.id), kidsShut: isCollapsed('t:' + t.id), flat: !!t.parent && !shownIds.has(t.parent) })).join('') || `<div class="empty">${boss ? 'sem subtarefas.' : 'sem itens.'}</div>`}</ul>
      ${!ui.showDone && !closed && items.length > shown.length ? `<button class="more" data-act="toggle-done">✓ ${items.length - shown.length} feitas · mostrar</button>` : ''}
      ${stalled ? `<button class="more" data-act="toggle-stalled">⬛ ${stalled} parada(s) · mostrar</button>` : ''}</div>
  </article>`;
}

/** v13.1 VIEWPORT (pedido do dono: "na janela de um passo, um espelho do bloco em cima, como a viewport do CAD"):
 *  o cartão do bloco, sempre aberto, pra mexer nele sem sair da janela (vport.js) */
export function blocoHtml(id) {
  const b = R.findBlock(S, id); if (!b) return '';
  const boss = b.group === 'bs' ? S.quests.bosses.find((x) => x.block === b.id) : null;
  return blockCard(b, { showDone: false, showStalled: false }, { boss, open: true });
}
/** v12.5 🧮 CONTAGEM no cabeçalho: − N ＋ (quantas vezes neste mês) e, com preço, quanto deu */
function contaCtl(b) {
  const mes = today().slice(0, 7), n = (b.conta.log || []).filter((x) => x.d.slice(0, 7) === mes).length, pr = b.conta.preco || 0;
  return `<div class="conta-ctl" title="🧮 Contagem deste mês${pr ? ` · $ ${pr.toLocaleString('pt-BR')} cada` : ''} (abra o bloco pra ver os outros meses)"><button type="button" class="icon-btn" data-act="conta-menos" data-id="${b.id}" aria-label="Tirar uma">−</button><b class="num">${n}</b><small>${pr ? `$ ${(n * pr).toLocaleString('pt-BR')}` : 'no mês'}</small><button type="button" class="icon-btn conta-mais" data-act="conta-mais" data-id="${b.id}" aria-label="Contar mais uma">＋</button></div>`;
}
/** v10.24 📒 CADERNETAS (pedido do dono): capa de couro e elástico; toque na capa abre/fecha; dentro, os blocos dela.
 *  Arraste um bloco pela fita até a capa pra guardar; arraste pra fora (pros blocos soltos) pra tirar. Começa fechada.
 *  v12.5 (pedido do dono: "a caderneta tem que se comportar igual um bloco"): ela mora NO MEIO dos blocos (mesma ordem, coluna e lugar
 *  no mural: c.ord, c.col, c.pos), com fita pra arrastar; ▲▼ troca com o vizinho. Toda revisada = contorno verde (como o bloco). */
function cadHtml(c, active, cardOf) {
  const bs = active.filter((b) => b.cad === c.id), open = isCollapsed('cadopen:' + c.id), urg = bs.filter((b) => b.color === 'red').length;
  const viv = bs.filter((b) => b.st !== 'done' && b.color !== 'black'), rev = viv.length > 0 && viv.every((b) => R.reviewed(b));
  return `<section class="caderneta ${open ? 'open' : ''} ${rev ? 'cad-revisada' : ''}" data-cad="${c.id}" ${rev ? 'title="Todos os blocos desta caderneta foram revisados (vale 7 dias)"' : ''}>
      <header class="cad-capa" data-cad-drop="${c.id}" data-act="collapse" data-k="cadopen:${c.id}" title="Toque pra ${open ? 'fechar' : 'abrir'} a caderneta · arraste um bloco pela fita até aqui pra guardar">
        <span class="cad-elastico" aria-hidden="true"></span><span class="chev">${open ? '▾' : '▸'}</span><b class="cad-nome" data-full="${esc(c.name)}">${esc(c.name)}</b><small class="cad-n">${bs.length} bloco${bs.length === 1 ? '' : 's'}${urg ? ` · <span class="bad">${urg} pra hoje</span>` : ''}</small>
        <span class="cad-btns"><button type="button" class="icon-btn" data-act="cad-rename" data-id="${c.id}" title="Renomear" aria-label="Renomear caderneta">✎</button><button type="button" class="icon-btn cad-mais" data-act="cad-bloco" data-id="${c.id}" title="Bloco novo já dentro desta caderneta" aria-label="Novo bloco na caderneta">＋</button><button type="button" class="icon-btn" data-act="cad-del" data-id="${c.id}" title="Explodir a caderneta: os blocos ficam soltos na janela" aria-label="Explodir caderneta">💥</button></span></header>
      ${open ? `<div class="cad-folhas">${bs.length ? `<div class="mcols cad-in"><div class="mcol" data-col="0">${bs.map((b, i) => `<div class="mitem" style="order:${i}" data-bid="${b.id}">${fita(b)}${cardOf(b)}</div>`).join('')}</div></div>` : '<div class="empty">caderneta vazia: arraste um bloco pela fita até a capa.</div>'}</div>` : ''}</section>`;
}
/** junta blocos soltos e cadernetas num quadro só, na ordem guardada (caderneta sem ordem ainda = em cima, como era) */
function mixCads(cads, active, blocks, htmls, cardOf, qs) {
  const base = Math.min(0, ...blocks.map((b) => b?.ord ?? 0));
  const its = blocks.map((b, i) => ({ o: b, h: htmls[i] }));
  const cs = cads.map((c, i) => ({ o: { id: 'cad:' + c.id, cad: true, ord: c.ord ?? base - (cads.length - i), col: c.col, pos: c.pos, z: c.z }, h: cadHtml(c, active, cardOf) }));
  const all = qs ? [...cs, ...its] : [...cs, ...its].sort((a, z) => (a.o?.ord ?? 0) - (z.o?.ord ?? 0));
  return { blocks: all.map((x) => x.o), htmls: all.map((x) => x.h) };
}

/** `g` = tipo-base (bd, tr, cap, gs). `win` = janela criada pelo dono (só os blocos guardados nela) */
function group(g, ui, win = null) {
  const blocks = R.tabBlocks(S, win ? 'w:' + win.id : g).filter((b) => !b.exploded && natuBlk(b)).sort(sortOrd); // v11.3 (pedido do dono): o explodido é concluído e SOME na hora (os outros fechados esperam o ATUALIZAR)
  const qs = qsortOf(ui, win ? 'w:' + win.id : g), active = pinSort(blocks.filter(stalledOff(ui)), sortBlocks(blocks.filter(stalledOff(ui)), qs)); // v7.7: ordenado = em sequência nas 3 colunas (a coluna guardada vale sem ordenar)
  // v9.5 (pedido do dono): toda janela tem no topo a linha de escrever (pergunta o dia e o bloco), o ORGANIZAR e o 🔥 das urgentes
  const cads = A.cadernetas(win ? 'w:' + win.id : g), cadIds = new Set(cads.map((c) => c.id)), solto = active.filter((b) => !cadIds.has(b.cad));
  const key = win ? 'w:' + win.id : g, urg = S.quests.tasks.filter((t) => t.block && R.isOpen(t) && t.st !== 'wait' && t.color === 'red' && R.catOf(S, t) === key).length;
  const mx = mixCads(cads, active, solto, solto.map((b) => blockCard(b, ui)), (b) => blockCard(b, ui), qs);
  return `<div class="group" data-group="${g}" data-win="${key}">
    <div class="todas-top"><button class="cad-novo" data-act="cad-new" data-win="${key}" title="Nova caderneta: junta os blocos de um tema e recolhe como um banner"><span class="cad-elastico" aria-hidden="true"></span>📒 + CADERNETA</button><form class="addline todas-add" data-form="win-add" data-win="${key}" autocomplete="off"><input class="inp" name="text" placeholder="+ escrever" aria-label="Nova tarefa ou bloco nesta janela"></form><button class="btn sm" data-act="organizar" data-win="${key}" title="Dar prazo pro que está sem, só nesta janela">🗂 ORGANIZAR</button><button class="btn sm ${urg ? 'urg-n' : ''}" data-act="urg-open" data-win="${key}" title="As PRA HOJE desta janela (vencem hoje ou já passaram)">🔥 ${urg}</button><!--qtools-->${qs ? '' : muralArrumar(mx.blocks)}</div>
    ${mx.blocks.length ? board(mx.htmls, mx.blocks, key, qs) : '<div class="empty">nenhum bloco.</div>'}
    ${blocks.length > active.length ? `<button class="more" data-act="toggle-stalled">⬛ ${blocks.length - active.length} parado(s) · mostrar</button>` : ''}</div>`;
}


export function filaCard(td) {
  const q = R.deadlineQueue(S, td); // v6.1: completa (antes eram só 12); o cartão rola
  const where = (t) => (t.block ? R.findBlock(S, t.block)?.title : R.areaName(t.area)) || '';
  // v8.3 (pedido do dono): os RITUAIS dos próximos 14 dias também entram na fila, na ordem da data (são coisas a fazer)
  const rits = (S.core.rituals || []).map((r) => ({ r, s: R.ritualStatus(r, td) })).filter((x) => x.s.next && x.s.left != null && x.s.left <= 14);
  const rows = [...q.map((t) => ({ t, k: t.due || '9999' })), ...rits.map((x) => ({ ...x, k: x.s.next }))].sort((a, b) => a.k.localeCompare(b.k));
  const taskLi = (t) => `<div class="li" data-act="edit-task" data-id="${t.id}" data-list="${R.listOf(t, td)}" style="cursor:var(--cur-hand,pointer)" title="Abrir a tarefa (📍 IR ATÉ fica na janela)"><div class="lt">${t.st === 'doing' ? '▶ ' : ''}${esc(t.text.replace(/\s*\(\d+\s*XP\)/i, ''))}${mkPost(t)}<small>${esc(where(t))}</small></div><div class="row" style="flex-wrap:nowrap;gap:4px">${((m) => moscasHtml(m.n, m.title))(R.moscasOf(S, t, td))}${dueChip(t.due, false, true)}</div></div>`;
  const ritLi = (r, st) => { const pg = R.pragaOf(S, r.id); return `<div class="li rit" data-rit="${r.id}" ${pg ? `data-praga="${pg.phase}"` : ''} data-act="edit-ritual" data-id="${r.id}" style="cursor:var(--cur-hand,pointer)" title="Abrir o ritual (📍 IR ATÉ fica na janela)"><div class="lt">${esc(r.name)}${ritMk(r)}<small>ritual${st.plan ? ' · dia marcado' : ''}</small></div><div class="row" style="flex-wrap:nowrap;gap:4px">${((m) => moscasHtml(m.n, m.title))(R.moscasRit(r))}<span class="chip ${st.left < 0 ? 'late' : st.left <= 1 ? 'week' : 'rit'}">${esc(st.label)}</span></div></div>`; };
  return `<div class="card fila-q"><header><h2 title="Tudo que tem prazo, do mais perto pro mais longe (rituais incluídos)">⏰ Fila de prazos</h2><span class="meta">${rows.length}</span></header>
    <div class="list">${rows.map((x) => (x.t ? taskLi(x.t) : ritLi(x.r, x.s))).join('') || '<div class="empty">nenhuma tarefa com prazo.</div>'}</div></div>`;
}

function goldCard(td) {
  const prs = R.goldPrompts(S, td);
  if (!prs.length) return '';
  return `<div class="card" style="background:var(--warn-soft)"><header><h2>💰 Carteira</h2></header>${prs.map((p) => `<div class="li"><div class="lt"><b>${esc(p.title)}</b><small>${esc(p.label)} · sua metade</small></div>
    <div class="row" style="gap:4px;flex-wrap:nowrap"><button class="btn sm pri" data-act="gold-yes" data-key="${esc(p.key)}">RECEBI ${fmtN(p.amount)}</button><button class="btn sm" data-act="gold-later" data-key="${esc(p.key)}">AINDA NÃO</button></div></div>`).join('')}</div>`;
}

// ───── bloco fixado no painel da direita (preferência deste aparelho) ─────
const PIN_KEY = 'gamify-ui:pinblock';
// v7.5: VÁRIOS post-its (até PIN_MAX blocos fixados). Antes era um id só; o formato antigo (texto) vira lista sozinho.
const PIN_MAX = 4;
let pinned = (() => { try { const v = localStorage.getItem(PIN_KEY); if (!v) return []; return v.startsWith('[') ? JSON.parse(v) : [v]; } catch { return []; } })();
export function togglePin(id) {
  pinned = pinned.includes(id) ? pinned.filter((x) => x !== id) : [...pinned, id].slice(-PIN_MAX);
  try { if (pinned.length) localStorage.setItem(PIN_KEY, JSON.stringify(pinned)); else localStorage.removeItem(PIN_KEY); } catch { /* */ }
  return pinned.includes(id);
}
export const pinnedBlockIds = () => pinned;
export function sidePanel(ui) {
  const td = today();
  // v3.5: cada cartão do painel pode ser recolhido (toque no título), arrastado (alça ⠿) e escondido (⚙ PERSONALIZAR)
  // um bloco fixado (📌) fica sempre no topo do painel, à mão enquanto você mexe no resto
  // v6: o bloco fixado virou um post-it flutuante (postit.js), visível em todas as abas (v7.5: vários)
  return `<aside class="side">${primoHead()}${arrange('side', [
    // v8 (pedido do dono, sem redundância): o relógio do corpo entrou no FOCO AGORA (a fase do dia e a dica); ele não sugere mais tarefa
    // v7.2: STATUS DO DIA (em ícones) e COMANDOS moram dentro do cartão do PRIMO
    ['ouro', '💰 Carteira (quando tem)', goldCard(td)],
    // v10.24 (pedido do dono): a FILA DE PRAZOS saiu das MISSÕES (ela mora na AGENDA → 📅 PRAZOS e na rota #fila)
  ])}
    <p class="meta" style="text-align:center">${weekday(td) === 5 ? '⚠ sexta-feira: o dia em que mais se quebra sequência. marque os hábitos!' : ''}</p>
  </aside>`;
}

/** janelas do QUESTS: LISTAS é a janela mãe; depois as fixas e, por fim, as que você criou (chave "w:<id>") */
const RITK = 'w:' + R.RIT_WIN;
// v12.6 (pedido do dono: "só de ver a cor eu já sei onde estou"): toda janela tem uma cor própria, bem desbotada, na aba e no fundo da página.
// A escolhida no ✎ vale; sem escolha, a de fábrica (as das abas) ou uma da roda pelas janelas criadas; 'none' = sem cor.
const WT_FAB = { bd: '#3f9e94', tr: '#c07a3e', cap: '#a8577f', gs: '#7f9a4a', boss: '#c0504a', [RITK]: '#8d7fae', hab: '#5f9a72' };
const WT_RODA = ['#4a6e8f', '#c4687e', '#8a6abf', '#c9a23c', '#5f9a72', '#8a6a4a', '#3f8fae'];
export function winTint(k) {
  const v = S.core.winCor?.[k] ?? S.core.winCor?.['g:' + k];
  if (v === 'none') return '';
  if (/^#[0-9a-f]{6}$/i.test(v || '')) return v;
  if (WT_FAB[k]) return WT_FAB[k];
  if (!k.startsWith('w:')) return '';
  const i = R.windows(S).filter((w) => !w.rit).findIndex((w) => 'w:' + w.id === k);
  return i < 0 ? '' : WT_RODA[i % WT_RODA.length];
}
// v12.9 (pedido do dono): 3 janelas FIXAS do app (BOSSES, RITUAIS, HÁBITOS) na fileira de cima; as do dono (GERAL, ARQUITETURA…) embaixo
const FIXAS = () => { const rw = R.ritWin(S); return [['boss', R.TAB_NAMES.boss], ...(rw ? [[RITK, rw.name]] : []), ['hab', 'HÁBITOS']]; };
const qtAll = () => [...R.liveGroups(S).map((g) => [g, R.GROUPS[g].short]), ...R.windows(S).filter((w) => w.id !== R.RIT_WIN).map((w) => ['w:' + w.id, w.name])];
/** v12 🪞 ESPELHOS (pedido do dono: "o vai e volta continua onde está e ganha um espelho dele na RITUAIS, com um título dizendo de onde vem"):
 *  os 🔁 que moram fora da janela RITUAIS aparecem aqui, agrupados pelo bloco de origem. Tocar no título vai até o lugar de verdade. */
function espelhos(ui) {
  const inRit = (b) => b?.win === R.RIT_WIN, wn = (b) => (b?.group === 'bs' ? R.TAB_NAMES.boss : R.winOf(S, b)?.name || R.GROUPS[b?.group]?.short || '');
  const ts = S.quests.tasks.filter((t) => t.cycle && (R.isOpen(t) || t.st === 'sent') && t.block && !inRit(R.findBlock(S, t.block)) && (ui.showStalled || t.color !== 'black'));
  const bs = S.quests.blocks.filter((b) => b.cycle && b.st !== 'done' && !b.exploded && !inRit(b));
  if (!ts.length && !bs.length) return '';
  const byB = new Map(); for (const t of ts) { if (!byB.has(t.block)) byB.set(t.block, []); byB.get(t.block).push(t); }
  const cards = [...[...byB].map(([bid, l]) => { const b = R.findBlock(S, bid);
    const shut = isCollapsed('esp:' + bid);
    return `<article class="block espelho ${shut ? 'collapsed' : ''}" data-color="rit"><div class="bh"><div class="stripe"></div><button class="icon-btn bchev" data-act="collapse" data-k="esp:${bid}" aria-label="Recolher espelho"><span class="chev">${shut ? '▸' : '▾'}</span></button><div class="bt" data-act="jump-block" data-id="${bid}" title="Ir até o lugar de verdade (o bloco de origem)"><h3>↗ ${esc(b ? R.blockName(b) : '—')}</h3><div class="bm"><span>🪞 espelho · de ${esc(wn(b))}</span><span>${l.length} 🔁</span></div></div></div>
      ${shut ? '' : `<div class="bbody"><ul class="tasks">${l.sort((a, z) => (a.due || '9').localeCompare(z.due || '9')).map((t) => taskRow(t, { flat: true })).join('')}</ul></div>`}</article>`; }),
    ...bs.map((b) => { const it = S.quests.tasks.filter((t) => t.block === b.id && t.st !== 'cancel'), dn = it.filter((t) => t.st === 'done').length;
      return `<article class="block espelho" data-color="rit"><div class="bh"><div class="stripe"></div><div class="bt" data-act="edit-block" data-id="${b.id}" title="Abrir o bloco"><h3>↩ ${esc(R.blockName(b))}</h3><div class="bm"><span>↩ bloco · de ${esc(wn(b))}</span><span>${dn}/${it.length}</span><span>${b.due ? '◆ ' + fmtDM(b.due) : 'sem prazo'}</span></div></div>
        <div class="bbtns"><button class="icon-btn" data-act="jump-block" data-id="${b.id}" title="Ir até o bloco">📍</button></div></div></article>`; })];
  return `<section class="espelhos"><h3 class="esp-h">↩ VAI E VOLTA <small class="meta">tarefas dos outros blocos (moram lá; aqui é só o reflexo)</small></h3><div class="mcols">${cols3(cards)}</div></section>`;
}
/** v12.5 📋 POR PRAZO (pedido do dono: "não consigo achar nada"): todas as tarefas abertas da janela numa lista só, pelo prazo
 *  (ATRASADAS, HOJE, AMANHÃ, ESSA SEMANA, MAIS PRA FRENTE, SEM DATA, AGUARDANDO, PLANOS), cada uma dizendo onde mora (📒 caderneta › ◆ bloco › mãe) */
const QV = 'gamify-ui:qvista';
const QMK = 'gamify-ui:qminhas';
const qMinhasAb = () => { try { return localStorage.getItem(QMK) !== '0'; } catch { return true; } };
/** v12.9 (pedido do dono): 📋 LISTA ou ▦ BLOCOS em TODA janela (era só nos RITUAIS), cada janela lembra a sua */
const vistaOf = (tab) => { let v = ''; try { v = localStorage.getItem(QV + ':' + tab) || (tab === RITK ? localStorage.getItem('gamify-ui:rit-vista') : localStorage.getItem(QV) === 'lista' ? 'lista' : '') || ''; } catch { /* */ } return v || (tab === RITK ? 'lista' : 'blocos'); };
const vistaTog = (tab, v) => `<div class="row qv-tog">${[['lista', '📋 LISTA'], ['blocos', '▦ BLOCOS']].map(([k, n]) => `<button class="btn sm ${v === k ? 'pri' : 'ghost'}" data-act="qvista" data-tab="${tab}" data-v="${k}">${n}</button>`).join('')}<small class="meta">${tab === RITK ? (v === 'lista' ? 'os rituais e, embaixo, as tarefas vai e volta dos blocos' : 'os blocos daqui e os 🪞 espelhos') : v === 'lista' ? 'todas as tarefas daqui, pelo prazo, dizendo de onde cada uma vem' : 'os blocos e as cadernetas'}</small></div>`;
const limpa = (x) => String(x || '').replace(/^(↳|>|⚔)\s*/, '').replace(/\s*\(\d+\s*XP\)/i, '').trim();
function prazoLista(key, g, ui) {
  const td = today(), in7 = addDays(td, 7), cads = S.quests.cadernetas || [];
  const mine = (t) => { const b = t.block && R.findBlock(S, t.block); if (!b || b.st === 'done' || b.exploded) return false; return key === 'boss' ? b.group === 'bs' : R.catOf(S, t) === key; };
  const ts = S.quests.tasks.filter((t) => R.isOpen(t) && mine(t) && natuOk(t) && (ui.showStalled || t.color !== 'black'));
  const kOf = (t) => (t.st === 'wait' || R.waiting(S, t) ? 'wait' : R.isPlano(S, t) ? 'plano' : !t.due ? 'sem' : t.due < td ? 'late' : t.due === td ? 'hoje' : t.due === addDays(td, 1) ? 'amanha' : t.due <= in7 ? 'sem7' : 'depois');
  const by = {}; for (const t of ts) (by[kOf(t)] ||= []).push(t);
  // v13.4 (pedido do dono: "a LISTA mostra só as tarefas, quero ver os blocos também"): cada bloco da janela entra no grupo do prazo DELE, em cima das tarefas
  const bKey = (b) => (b.group === 'bs' ? 'boss' : b.win ? 'w:' + b.win : b.group);
  const bks = S.quests.blocks.filter((b) => b.st !== 'done' && !b.exploded && !b.canceled && bKey(b) === key && natuOk(b) && (ui.showStalled || b.color !== 'black'));
  const byB = {}; for (const b of bks) (byB[b.st === 'wait' ? 'wait' : kOf({ ...b, block: null, parent: null })] ||= []).push(b);
  const blkRow = (b) => { const ab = S.quests.tasks.filter((t) => t.block === b.id && !t.parent && R.isOpen(t)).length, c = b.cad && cads.find((x) => x.id === b.cad);
    return `<li class="pl-blk" data-color="${esc(b.st === 'wait' ? 'purple' : b.color || 'none')}"><button type="button" class="pl-blk-b" data-act="edit-block" data-id="${b.id}" title="Abrir o bloco"><b data-full="${esc(R.blockName(b))}">${b.group === 'bs' ? '👹' : '◆'} ${esc(R.blockName(b))}</b><small>${ab} aberta${ab === 1 ? '' : 's'}${c ? ' · 📒 ' + esc(c.name) : ''}</small></button>${b.due ? `<span class="chip num">${fmtDM(b.due)}</span>` : ''}<button type="button" class="btn sm ghost" data-act="jump-block" data-id="${b.id}" title="Ver no quadro (▦ BLOCOS)">📍</button></li>`; };
  const onde = (t) => { const b = R.findBlock(S, t.block), c = b?.cad && cads.find((x) => x.id === b.cad), m = t.parent && S.quests.tasks.find((x) => x.id === t.parent); return `${c ? '📒 ' + c.name + ' › ' : ''}◆ ${b ? R.blockName(b) : ''}${m ? ' › ' + limpa(m.text) : ''}`; };
  const G = [['late', '🔴 ATRASADAS'], ['hoje', '📌 HOJE'], ['amanha', '☀ AMANHÃ'], ['sem7', '📆 ESSA SEMANA'], ['depois', '🗓 MAIS PRA FRENTE'], ['sem', '◌ SEM DATA'], ['wait', '⏳ AGUARDANDO'], ['plano', '🌱 PLANOS']];
  const secs = G.filter(([k]) => by[k] || byB[k]).map(([k, n]) => { const lb = byB[k] || [], l = (by[k] || []).sort((a, z) => (a.due || '9').localeCompare(z.due || '9') || (a.at || '99').localeCompare(z.at || '99')), ck = 'pl:' + k, shut = isCollapsed(ck);
    return `<section class="pl-g ${shut ? 'collapsed' : ''}" data-k="${k}"><h3 data-act="collapse" data-k="${ck}"><span class="chev">${shut ? '▸' : '▾'}</span> ${n} <small class="num">${l.length}${lb.length ? ' · ◆' + lb.length : ''}</small></h3>${shut ? '' : `${lb.length ? `<ul class="pl-blks">${lb.map(blkRow).join('')}</ul>` : ''}${l.length ? `<ul class="tasks">${l.map((t) => taskRow(t, { flat: true, sub: onde(t) })).join('')}</ul>` : ''}`}</section>`; });
  return `<div class="plista-g" data-group="${key === 'boss' ? 'bs' : g}" data-win="${key === 'boss' ? 'boss' : key}"><div class="todas-top"><form class="addline todas-add" data-form="win-add" data-win="${key === 'boss' ? 'bs' : key}" autocomplete="off"><input class="inp" name="text" placeholder="+ escrever" aria-label="Nova tarefa ou bloco nesta janela"></form><!--qtools--></div>
    ${secs.length ? `<div class="plista">${secs.join('')}</div>` : '<div class="empty">nenhuma tarefa aberta nesta janela.</div>'}</div>`;
}
/** v12.3 (pedido do dono: "não tô gostando de como está RECORRENTES e RITUAIS"): a janela RITUAIS abre numa LISTA ÚNICA
 *  (todos os 🔁, daqui e de outros blocos, pelo próximo dia). ▦ BLOCOS mostra o jeito de antes (blocos + espelhos). */
function ritVista(ui, win, v) {
  if (v === 'blocos') return group(win.base, ui, win).replace('class="group ', 'class="group wide ') + espelhos(ui);
  return `<div class="rit-lista-g">${ritLista({ add: `<div class="todas-top"><form class="addline todas-add" data-form="win-add" data-win="w:${win.id}" autocomplete="off"><input class="inp" name="text" placeholder="+ novo ritual" aria-label="Novo ritual"></form></div>` })}${melhoresDatasRit()}</div>`;
}
/** a ordem das janelas é sua: arraste um nome de janela sobre outro (PC). LISTAS fica sempre na frente: é dela que tudo deriva. */
function qtabs() {
  let saved = [];
  try { saved = JSON.parse(localStorage.getItem('gamify-ui:qtabs')) || []; } catch { /* */ }
  const all = qtAll(), ids = all.map((x) => x[0]), order = [...saved.filter((i) => ids.includes(i)), ...ids.filter((i) => !saved.includes(i))];
  return order.map((id) => all.find((x) => x[0] === id)).filter(Boolean); // v9.5: a TODAS saiu (só as janelas)
}
// ───────────── v5.14: relógio do corpo e toque de recolher (neurociência) ─────────────
const CURFEW_KEY = 'gamify-ui:curfew-off';
/** "ver as listas mesmo assim" vale 15 minutos */
const curfewOff = () => { try { return +localStorage.getItem(CURFEW_KEY) > Date.now(); } catch { return false; } };
export const curfewSkip = () => { try { localStorage.setItem(CURFEW_KEY, String(Date.now() + 15 * 60e3)); } catch { /* */ } };
export const inCurfew = () => R.neuroOn(S, 'curfew') && ['recolher', 'sono'].includes(R.bodyClock(S).key) && !curfewOff() && !R.curfewState(S); // v10.7: depois da hora, quem manda é o TOQUE DE RECOLHER pago (app.js)
/** depois da hora: no lugar das listas, o fechamento do dia (o que fiz, o que fica pra amanhã, hábitos) */
function closingView() {
  const td = today(), c = R.bodyClock(S), done = S.quests.tasks.filter((t) => t.st === 'done' && t.doneAt === td);
  const xp = R.idx(S).xpByDay[td] || 0, tom = R.openTasks(S).filter((t) => !t.block && t.due === addDays(td, 1));
  const habits = (S.core.habits || []).filter((h) => !S.marks.days[td]?.h?.[h.id]).length;
  return `<div class="closing card"><header><h2>${c.icon} ${c.name}: fechamento do dia</h2></header>
    <p class="clock-tip">${esc(c.tip)}</p>
    <div class="closing-grid">
      <div><h3>✓ Hoje você fez ${done.length} · +${fmtN(xp)} XP</h3><ul class="tasks">${done.slice(0, 8).map((t) => `<li class="task done"><span></span><div class="txt">${esc(t.text.replace(/\s*\(\d+\s*XP\)/i, ''))}</div></li>`).join('') || '<div class="empty">nada concluído hoje. Amanhã é outro jogo.</div>'}</ul></div>
      <div><h3>☀ Amanhã · ${tom.length}</h3><ul class="tasks">${tom.slice(0, 6).map((t) => `<li class="task"><span></span><div class="txt">${esc(t.text.replace(/\s*\(\d+\s*XP\)/i, ''))}</div></li>`).join('') || '<div class="empty">nada marcado pra amanhã.</div>'}</ul>
        ${habits ? `<p class="meta">✓ ${habits} hábito(s) de hoje sem marcar · <a href="#quests" data-act="qtab" data-tab="hab">marcar agora</a></p>` : '<p class="meta">✓ hábitos de hoje marcados.</p>'}</div>
    </div>
    <p class="meta">😴 Deitar às ${c.bed} e acordar às ${c.wake} = ${String(c.sleepH).replace('.', ',')} h de sono. ${c.sleepH < 7 ? '<b class="bad">Menos de 7 h: ajuste em PERKS.</b>' : 'Dentro dos 7 a 9 h.'}</p>
    <div class="row"><button class="btn sm pri" data-act="plan-tomorrow">🌙 PLANEJAR AMANHÃ</button><button class="btn sm ghost" data-act="curfew-skip">VER AS LISTAS MESMO ASSIM (15 MIN)</button></div></div>`;
}

export function viewQuests(ui) {
  if (inCurfew()) return `<div class="quests"><div class="board">${closingView()}</div>${sidePanel(ui)}</div>`;
  const MINHAS = qtabs(), FIX = FIXAS(), QTABS = [...FIX, ...MINHAS];
  const tab = QTABS.some(([k]) => k === ui.qtab) ? ui.qtab : (MINHAS[0] || FIX[0])[0]; // v9.5: sem a TODAS, a janela padrão é a GERAL
  const win = tab.startsWith('w:') ? R.windows(S).find((w) => 'w:' + w.id === tab) : null;
  // v13.2 (pedido do dono): o número na aba segue o 👁 TUDO · 📌 COMPROMISSOS · 🌱 PLANOS do topo (nenhum = 0)
  const n = { listas: S.quests.tasks.filter((t) => !t.block && R.isOpen(t) && natuOk(t)).length, boss: S.quests.bosses.filter((b) => b.st !== 'done' && (!b.block || natuBlk(R.findBlock(S, b.block) || {}))).length, hab: habFaltam() };
  for (const [k] of QTABS) if (!(k in n)) n[k] = R.tabBlocks(S, k).filter((b) => b.st !== 'done' && natuBlk(b)).length;
  const qs = qsortOf(ui, tab);
  const sem = soltas().length; // v9.5: tarefas sem casa (eram da TODAS): o app pergunta pra onde vão
  const mudanca = sem ? `<div class="banner info mud-b">📦 <b>${sem} tarefa${sem === 1 ? '' : 's'} sem casa</b> (eram da janela TODAS, que saiu). <button class="btn sm pri" data-act="mudanca">ESCOLHER PRA ONDE VÃO</button></div>` : '';
  const vista = tab === 'hab' ? '' : vistaOf(tab), lista = vista === 'lista' && win?.id !== R.RIT_WIN;
  const body = tab === 'hab' ? habitosJanela(ui)
    : (vista ? vistaTog(tab, vista) : '') + (lista ? prazoLista(tab === 'boss' ? 'boss' : win ? 'w:' + win.id : tab, win ? win.base : tab, ui)
    : tab === 'boss' ? bossPanel(ui)
    : win?.id === R.RIT_WIN ? ritVista(ui, win, vista)
    : group(win ? win.base : tab, ui, win).replace('class="group ', 'class="group wide '));
  const wfill = winTint(tab); // v12.1: cor escolhida no ✎ · v12.6: ou a de fábrica
  // v12.1 (pedido do dono): RECOLHER e ≡ (ordenar por urgência) moram ao lado do ORGANIZAR e da linha de escrever
  // v12.4 (pedido do dono): volta o RECOLHER e o ≡ à vista, como na v12.1
  const qtools = `<details class="qmenu"><summary class="btn sm ghost qham" title="Ordenar e o que aparece">≡${qs ? `<small class="qh-m">${qs === 'urg' ? 'URGÊNCIA' : 'DATA'}</small>` : ''}${ui.showDone || ui.showStalled ? '<small class="qh-m">👁</small>' : ''}</summary><div class="qpop">
            <small class="qpop-h">ORDENAR OS BLOCOS</small>
            <button class="btn sm ${qs === 'urg' ? 'pri' : 'ghost'}" data-act="qsort" data-v="urg" title="Atrasado, PRA HOJE, ESQUENTANDO… primeiro. Toque de novo pra voltar à sua ordem">${qs === 'urg' ? '☑' : '☐'} POR URGÊNCIA</button>
            <small class="qpop-h">MOSTRAR</small>
            <button class="btn sm ${ui.showDone ? 'pri' : 'ghost'}" data-act="toggle-done">${ui.showDone ? '☑' : '☐'} FEITAS</button>
            <button class="btn sm ${ui.showStalled ? 'pri' : 'ghost'}" data-act="toggle-stalled" title="⬛ parados: blocos e tarefas com a cor PARADO">${ui.showStalled ? '☑' : '☐'} PARADOS</button></div></details>`;
  // v12.2 (pedido do dono): a cor da janela vai na ABA e no FUNDO DA PÁGINA (bem desbotada, tudo a mesma folha), não nos blocos
  const FIXA_IC = { boss: '👹', hab: '✓', [RITK]: '🔁' }; // v13.1 (pedido do dono): as 3 janelas fixas do app com destaque e ícone
  const aba = (k, t, fixa) => `<button class="${tab === k ? 'on' : ''} filha ${fixa ? 'fixa' : ''} ${k === RITK ? 'ritab' : ''} ${k === 'hab' ? 'habtab' : ''} ${R.tabReviewed(S, k) ? 'allrev' : ''}" data-act="qtab" data-tab="${k}" ${winTint(k) ? `style="--wfill:${winTint(k)}"` : ''} ${fixa ? 'title="Janela fixa do app"' : 'draggable="true" title="arraste pra mudar a ordem"'}>${fixa ? `<span class="fx-ic" aria-hidden="true">${FIXA_IC[k] || ''}</span>` : ''}${esc(t)}${n[k] != null ? ` · <b class="num">${n[k]}</b>` : ''}</button>`;
  // v13.2 (pedido do dono): uma BOLINHA depois das janelas fixas esconde/mostra a fileira das suas janelas (lembra; recolhida mostra só a aberta)
  const minAb = qMinhasAb(), totM = MINHAS.reduce((a, [k]) => a + (n[k] || 0), 0);
  const bola = MINHAS.length ? `<button class="qbola ${minAb ? 'on' : ''}" data-act="qminhas" aria-expanded="${minAb}" title="${minAb ? 'Esconder suas janelas' : 'Mostrar suas janelas'} (${MINHAS.length})"><span class="qb-dot">${minAb ? '−' : '+'}</span><span class="qb-n num">${MINHAS.length}</span>${!minAb && totM ? `<small class="num">${totM}</small>` : ''}</button>` : '';
  // v12.9 (pedido do dono): a cor da janela fica SÓ no quadro da janela aberta (com borda e margem), não na tela inteira
  // v13.0 (pedido do dono): o quadro ENCOSTA na fileira de abas e se funde com a aba aberta (sem o vão em cima); a fileira com a aba
  // v13.1 (pedido do dono): as abas NÃO mudam de lugar ao tocar (só arrastando): fixas sempre primeiro, as do dono depois
  return `<div class="quests"><div class="board">
      <div class="band qbar" ${wfill ? `style="--wfill:${wfill}"` : ''}><div class="seg fixas">${FIX.map(([k, t]) => aba(k, t, true)).join('')}${bola}</div>${minAb ? `<div class="seg minhas">${MINHAS.map(([k, t]) => aba(k, t)).join('')}<button class="qadd" data-act="win-new" title="Criar uma janela nova">＋</button></div>` : MINHAS.some(([k]) => k === tab) ? `<div class="seg minhas so1">${MINHAS.filter(([k]) => k === tab).map(([k, t]) => aba(k, t)).join('')}</div>` : ''}
        <div class="qtools"><button class="btn sm ghost" data-act="win-edit" data-id="${tab === 'boss' ? 'boss' : tab === 'hab' ? 'hab' : win ? win.id : 'g:' + tab}" title="${tab === 'boss' ? 'Cor da janela BOSSES' : tab === 'hab' ? 'Cor da janela e os hábitos' : `Renomear, mudar a cor ou apagar esta janela (${esc(win ? win.name : R.GROUPS[tab]?.short || '')})`}">✎</button></div>${moradorHtml(tab, win)}</div>
      ${ui.mm ? mementoCard(ui) : `<div class="qjan ${wfill ? 'has-wfill' : ''}" ${wfill ? `style="--wfill:${wfill}"` : ''}>${chapterDue()}${mudanca}${body.replace('<!--qtools-->', qtools)}</div>`}
    </div>${sidePanel(ui)}</div>`;
}

function chapterDue() {
  const ch = S.core.chapter || {}, td = today();
  return ch.until && ch.until < td ? `<div class="banner info" style="margin-bottom:12px">📖 O capítulo <b>${esc(ch.title)}</b> venceu em ${fmtDM(ch.until)}. Em <a href="#regras">REGRAS</a> troque o número, o título, a missão e a data pra começar o próximo (a carta do capítulo é guardada).</div>` : '';
}
// v9.0 (pedido do dono): o FOCO AGORA saiu (confundia: o que fazer está na FILA DE PRAZOS e no FILTRO). As dicas do relógio do corpo viraram fala do PRIMO (primo.js → primoTip).
/** v6 MEMENTO MORI: tocar de novo na janela aberta recolhe tudo e mostra o tempo passando (lembra de parar de procrastinar) */
const MM_LINES = ['Memento mori: o tempo não volta. Faça hoje o que importa.', 'Cada minuto aqui é um minuto a menos lá fora. Escolha UMA coisa.', 'O dia está passando agora, enquanto você lê isto.', 'Você não tem todo o tempo do mundo. Tem o de hoje.'];
function mementoCard(ui) {
  const c = R.bodyClock(S), n = R.neuro(S), now = new Date(), wake = R.hm(n.wake), bed = R.hm(n.bed), t = now.getHours() * 60 + now.getMinutes();
  const awake = (bed - wake + 1440) % 1440 || 960, gone = Math.min(awake, (t - wake + 1440) % 1440), pct = gone / awake;
  const h = (m) => `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`;
  // v7.1: o FOCO AGORA é o grande (é o que fazer com o tempo que resta); o relógio fica pequeno, embaixo
  return `<div class="memento v71 card" data-act="mm-off" title="Toque pra voltar">
    <div class="mm-row"><span class="mm-art">${px('hourglass', 56)}</span>
    <div class="mm-col"><div class="mm-clock" data-clock>${now.toLocaleTimeString('pt-BR')}</div>
      <div class="mm-bar">${segBar(pct, 'sm')}</div>
      <p class="mm-k">${c.key === 'sono' ? 'Hora de dormir.' : `Já se foi ${Math.round(pct * 100)}% do seu dia acordado. Faltam <b>${h(Math.max(0, awake - gone))}</b> pra dormir.`}</p>
      <p class="mm-l">${MM_LINES[now.getDate() % MM_LINES.length]}</p><p class="meta">toque pra voltar</p></div></div></div>`;
}
function cadNome(name, win, id = '') {
  openModal(`<form data-form="cad-nome" data-id="${id}" data-win="${esc(win)}" autocomplete="off"><h2>📒 ${id ? 'renomear caderneta' : 'nova caderneta'}</h2><p class="meta" style="margin:0 0 8px">Um tema que junta vários blocos (ex.: CLIENTES, OBRA DA CASA, CURSOS). Depois é só arrastar os blocos pela fita até a capa.</p>
    <input class="inp" name="name" value="${esc(name)}" maxlength="40" required autofocus placeholder="nome da caderneta" aria-label="Nome da caderneta">
    <div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">${id ? 'SALVAR' : 'CRIAR'}</button></div></form>`);
}
/** v12.5 (v12.6: os botões ▲▼ saíram; fica pra quem chamar): ▲▼ da caderneta = troca de lugar com o item vizinho do quadro (bloco ou caderneta), na ordem em que aparecem */
function trocaVizinho(cid, dir) {
  const it = document.querySelector(`.mitem[data-bid="cad:${cid}"]`), q = it?.closest('.mcols, .mural'); if (!it || !q) return;
  const l = [...q.querySelectorAll(':scope > .mitem[data-bid], :scope > .mcol > .mitem[data-bid]')].sort((a, z) => +a.dataset.i - +z.dataset.i);
  const i = l.indexOf(it), o = l[i + dir]; if (!o) return;
  A.swapItems(it.dataset.bid, +it.dataset.ord, o.dataset.bid, +o.dataset.ord);
}
export function extendQuests(ACTIONS, FORMS, render) {
  FORMS['cad-nome'] = (f) => { const r = A.saveCaderneta({ id: f.dataset.id || null, name: f.name.value, win: f.dataset.win }); if (r?.error) { toast(esc(r.error), 'bad'); return; } closeModal(); if (r?.cad) { toggleCollapse('cadopen:' + r.cad); render(); } if (r?.msg) toast(esc(r.msg), 'good'); sfx('upgrade'); };
  FORMS['cad-bloco'] = (f) => {
    const c = (S.quests.cadernetas || []).find((x) => x.id === f.dataset.id), name = f.name.value.trim(); if (!c || !name) return;
    const w = c.win.startsWith('w:') ? R.windows(S).find((x) => 'w:' + x.id === c.win) : null;
    closeModal();
    const r = A.addBlock(w ? w.base : c.win, name, { win: w?.id, cad: c.id });
    if (!r?.block) return;
    if (!isCollapsed('cadopen:' + c.id)) { toggleCollapse('cadopen:' + c.id); render(); }
    toast(`＋ Bloco <b>${esc(R.blockName(r.block))}</b> na caderneta ${esc(c.name)}.`, 'good'); sfx('upgrade');
  };
  window.__weeklyPick = () => ACTIONS['weekly-pick']();
  Object.assign(ACTIONS, {
    qtab: (d) => { const ui = window.__ui; if (location.hash.replace('#', '') !== 'quests') { ui.mm = false; ui.qtab = d.tab; location.hash = '#quests'; return; } if ((document.querySelector('.qbar .seg button.on')?.dataset.tab || ui.qtab || 'listas') === d.tab && !ui.mm) ui.mm = true; else { ui.mm = false; ui.qtab = d.tab; } render(); sfx('tab'); }, // v6: tocar de novo na janela aberta = memento mori
    'mm-off': () => { window.__ui.mm = false; render(); sfx('tab'); },
    // v10.24 📍 FIXAR e 📒 CADERNETAS (pedidos do dono)
    fixar: (d) => { const r = A.toggleFixo(d.id); if (r?.msg) toast(esc(r.msg)); sfx('tab'); },
    'cad-new': (d) => cadNome('', d.win),
    // v11.4 (pedido do dono): criar um bloco JÁ DENTRO da caderneta (botão ＋ na capa, entre o ✎ e o 💥)
    'cad-bloco': (d) => { const c = (S.quests.cadernetas || []).find((x) => x.id === d.id); if (!c) return;
      openModal(`<form data-form="cad-bloco" data-id="${c.id}" autocomplete="off"><h2>＋ bloco novo em 📒 ${esc(c.name)}</h2>
        <input class="inp" name="name" maxlength="80" required autofocus placeholder="nome do bloco" aria-label="Nome do bloco">
        <div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">＋ CRIAR</button></div></form>`); },
    qminhas: () => { try { localStorage.setItem(QMK, qMinhasAb() ? '0' : '1'); } catch { /* */ } sfx('swish'); render(); },
    qvista: (d) => { try { localStorage.setItem(QV + ':' + (d.tab || RITK), d.v); } catch { /* */ } sfx('tab'); render(); },
    'rit-vista': (d) => { try { localStorage.setItem(QV + ':' + RITK, d.v); } catch { /* */ } render(); },
    'conta-mais': (d) => { A.contaAdd(d.id, 1); sfx('coin'); }, 'conta-menos': (d) => A.contaAdd(d.id, -1),
    'cad-up': (d) => trocaVizinho(d.id, -1), 'cad-down': (d) => trocaVizinho(d.id, 1), // v12.2: ordem das cadernetas
    'cad-rename': (d) => { const c = (S.quests.cadernetas || []).find((x) => x.id === d.id); if (c) cadNome(c.name, c.win, c.id); },
    'cad-del': (d) => { const c = (S.quests.cadernetas || []).find((x) => x.id === d.id); if (!c) return; ask('💥 Explodir a caderneta?', `"${esc(c.name)}" some e os blocos dela ficam soltos na janela (nada é apagado). Dá pra desfazer no ↩.`, '💥 EXPLODIR', false).then((ok) => { if (!ok) return; const el = document.querySelector(`.caderneta[data-cad="${c.id}"]`), n = S.quests.blocks.filter((b) => b.cad === c.id && b.st !== 'done').length; explosao(el, n, () => { const r = A.explodeCaderneta(c.id); if (r?.msg) toast(esc(r.msg), 'good'); }); }); },
    explodir: (d) => { const b = R.findBlock(S, d.id); if (!b) return; const n = S.quests.tasks.filter((t) => t.block === b.id && (R.isOpen(t) || t.st === 'sent') && !(t.parent && S.quests.tasks.some((p) => p.id === t.parent && p.block === b.id && R.isOpen(p)))).length;
      ask('💥 Explodir o bloco?', `"${esc(R.blockName(b))}" é concluído e some, e cada tarefa em aberto vira um bloco novo aqui mesmo (${n}). Os passos delas viram as tarefas. As feitas e canceladas vão pro ARQUIVO. Dá pra desfazer no ↩.`, '💥 EXPLODIR', false).then((ok) => { if (!ok) return; closeModal(); const el = document.querySelector(`article.block[data-drop-block="${b.id}"]`)?.closest('.mitem'); explosao(el, n, () => { const r = A.explodeBlock(b.id); if (r?.error) toast(esc(r.error), 'bad'); else if (r?.msg) toast(esc(r.msg), 'good'); }); }); },
    'weekly-pick': () => { // v10.8 (bug do dono: "as avulsas não aparecem"): entram também as AGUARDANDO e as do VAI E VOLTA enviadas
      const sunday = new Date().getDay() === 0, target = sunday ? addDays(today(), 1) : today();
      const cur = new Set(R.weeklyMissions(S, target).ids), list = [...R.openTasks(S), ...S.quests.tasks.filter((t) => t.st === 'sent')].sort((a, b) => (cur.has(b.id) - cur.has(a.id)) || (R.parse(b).star - R.parse(a).star) || (a.due || '9').localeCompare(b.due || '9'));
      openModal(`<form data-form="weekly" data-target="${target}"><h2>📌 3 missões da ${sunday ? 'próxima semana' : 'semana'}</h2><input class="inp" data-v4filter=".wk-list" placeholder="🔍 buscar missão…" aria-label="Buscar missão" style="margin-bottom:8px"><div class="list wk-list" style="max-height:52vh;overflow:auto">${list.map((t) => `<label class="li" style="cursor:var(--cur-hand,pointer)"><span class="lt"><input type="checkbox" name="w" value="${t.id}" ${cur.has(t.id) ? 'checked' : ''}> ${esc(t.text)}<small>${esc(t.block ? R.findBlock(S, t.block)?.title || '' : R.AREAS[t.area])}${t.due ? ' · ' + fmtDM(t.due) : ''}</small></span></label>`).join('')}</div><div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">SALVAR</button></div></form>`, { wide: true });
    },
  });
  FORMS.weekly = (f) => { const ids = [...f.querySelectorAll('[name=w]:checked')].map((x) => x.value); if (ids.length > 3) { toast('Só 3. Foco é escolher o que fica de fora.', 'bad'); return; } A.setWeekly(ids, R.weeklyMissions(S, f.dataset.target).ws); closeModal(); };
}

/** v13.0 (pedido do dono: "quero que os personagens apareçam mais, todos eles"): cada janela das MISSÕES tem o seu MORADOR,
 *  em pé na quina do quadro (tocar = a voz e uma fala dele). As de fábrica têm o morador da lore (o mesmo da vila.js);
 *  as janelas que você cria ganham um morador fixo, sorteado pelo id (sempre o mesmo pra mesma janela). */
const MORADOR = { bd: ['boi-nilton', 2], tr: ['frog-lipe', 1], cap: ['rosemia', 2], gs: ['cajulina', 2], boss: ['primo', 3], hab: ['cumpadi', 3] };
const RODA_EL = [['eve-la', 1], ['megg', 2], ['brasinha', 3], ['tia-mia', 1], ['rosemia', 1], ['frog-lipe', 2], ['cajulina', 1], ['boi-nilton', 1], ['cumpadi', 6], ['megg', 3], ['eve-la', 2]];
function moradorHtml(tab, win) {
  let m = MORADOR[tab];
  if (!m && win?.id === R.RIT_WIN) m = ['tia-mia', 2];
  if (!m) { const id = String(win?.id || tab); let h = 0; for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0; m = RODA_EL[h % RODA_EL.length]; }
  return `<span class="qhost">${fig(m[0], m[1], '', `${NOMES[m[0]] || ''} mora nesta janela (toque pra ouvir)`, true)}</span>`;
}
