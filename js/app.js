// APP — liga tudo: abas (como na planilha), dia/noite, cliques, janelas, PRIMO, SOS, arrastar e soltar, sons.
import { extendOrganiza, moveOptions, destBlock } from './organiza.js';
import { porta, openInbox, inboxBtn } from './porta.js';
import { extendLobo } from './lobo.js';
import { extendPagamentos, isMoney, valorField, askCarteira } from './pagamentos.js';
import { extendQuebrar } from './quebrar.js';
import { showParada } from './bau.js';
import { festa, comboPill, stickerZoom } from './festa.js';
import { extendLista } from './lista.js';
import { ateField, diasField, ligarCampos } from './campos.js';
import { maybeFazedor, extendFazedor } from './fazedor.js';
import { vilaReage, vilaViva } from './vila.js';
import { checkAvisos } from './planos.js';
import { setDue } from './remarcar.js';
import { FALAS, NOMES, quem, sorte, fig } from './elenco.js';
import { S, status, init, onChange, replaceAll, exportAll } from './store.js';

import * as A from './actions.js';
import * as R from './rules.js';
import { esc, today, addDays, weekday, fmtDM, fmtN, uid, DOW, diffDays, lightNow, weekStart } from './util.js';

import { openModal, closeModal, ask, toast, modalOpen, segBar, toggleRitSteps, passosEd, wirePassos } from './ui.js';

import { px } from './icons.js';

import { embers, confetti, floatXp, fireworks, poof } from './fx.js';
import { sfx, startAmbience, stopAmbience, ambienceOn, prefs, setVol, toggleMute, voz } from './audio.js';

import { viewQuests, togglePin, curfewSkip, qsortOf, filaCard } from './views/quests.js';

import { viewSurvival, RD_OPTS } from './views/survival.js';

import { viewAgenda } from './views/agenda.js';

import { viewShop, mmss } from './views/shop.js';

import { viewConquistas, viewRegras, conqCatOf } from './views/extras.js';


import { sceneBanner, mountScenes, extend, viewArquivo3, chapterCard, isCollapsed, toggleCollapse } from './v3.js';

import { afterRender, extend35 } from './v35.js';

import { extend4, afterRender4, captureFocus, checkMilestones, dropTaskSmart } from './v4.js';

import { extendPrimo, openPrimoHub, primoFeedback, primoReact } from './primo.js';

import { extendDrive, driveSoon, drivePill } from './drive.js';
import { extendImgs, imgSection, fillImgs } from './imgs.js';
import { autoSnapshot, backupBanner, extendBackup, markBackup, restoreDocs } from './backup.js';
import { tripBanner, tripCheck, extendTrip } from './trip.js';
import { extendReview } from './review.js';
import { extendPlanos, diaCard } from './planos.js';
import { viewAgora } from './views/agora.js';
import { extendBujo, afterRenderBujo } from './bujo.js';
import { extendSelecao, selPaint, selRange, selToggle } from './selecao.js';
import { perksGo, applyCursor, CURSOR_KEY } from './telas.js';
import { extendMapa } from './mapa.js';
import { ROT, rotParts } from './views/rotina.js';
import { extendPraga, extendPraga2, pragaPaint, pragaBanner, banhoSal, pragaGuide, salToast } from './praga.js';
import { renderPostit } from './postit.js';


// abas na mesma ordem da planilha
const ROUTES = [
  ['agora', 'AGORA', 'quests', viewAgora, ''], // v10.16: a tela calma que abre o app (só o de hoje + 1 plano)
  ['quests', 'MISSÕES', 'quests', viewQuests, 'q'], ['survival', 'SOBREVIVÊNCIA', 'survival', viewSurvival, 's'], ['agenda', 'AGENDA', 'agenda', viewAgenda, 'a'],
  ['shop', 'FEIRA', 'shop', viewShop, 'l'], ['domingo', 'REFLEXÃO', 'domingo', (u) => { setTimeout(() => { history.replaceState(null, '', '#survival'); document.getElementById('reflexao')?.scrollIntoView({ block: 'start' }); }, 80); return viewSurvival(u); }, 'b'], ['conquistas', 'CONQUISTAS', 'conquistas', viewConquistas, ''],
  ['filtro', 'FILTRO', 'filtro', (u) => { setTimeout(() => { history.replaceState(null, '', '#agenda'); document.getElementById('filtro-v')?.scrollIntoView({ block: 'start' }); }, 80); return viewAgenda(u); }, 'f'], ['rotina', 'ROTINA', 'rotina', (u) => { setTimeout(() => { history.replaceState(null, '', '#survival'); document.getElementById('v-rotina')?.scrollIntoView({ block: 'start' }); }, 80); return viewSurvival(u); }, 'r'],
  ['arquivo', 'ARQUIVO', 'arquivo', viewArquivo3, ''], ['regras', 'PERKS AND RULES', 'regras', viewRegras, 'p'], // v10.2: a ordem segue o caminho do dia (pedido do dono): MISSÕES → SOBREVIVÊNCIA → AGENDA → FEIRA → CONQUISTAS → ARQUIVO → PERKS
  // v8.5: a FILA DE PRAZOS sozinha numa tela (atalho do app instalado: segure o ícone no celular, ou clique com o direito na barra do PC)
  ['fila', 'FILA', 'agenda', () => `<div class="page-title"><div><h1><em>fila de prazos</em>.</h1></div></div>${filaCard(today())}`, ''],
  // v10 (pedido do dono: "um gadget mostrando meu dia"): página leve só com o MEU DIA de hoje (atalho no ícone do app: segure o ícone → Meu dia)
  ['hoje', 'MEU DIA', 'agenda', () => `<div class="page-title"><div><h1><em>meu dia</em>.</h1></div><div class="page-actions"><button class="btn pri" data-act="dia-png" data-d="${today()}">📸 MANDAR PRO WHATSAPP</button><button class="btn" data-act="listas">📝 LISTA RÁPIDA</button><a class="btn" href="#quests">ABRIR O APP ▸</a></div></div>${diaCard({ agDay: 0 }, false)}`, ''],
];
/** a ordem das abas de cima é sua: arraste uma aba sobre outra */
const HIDDEN_TABS = ['agora', 'filtro', 'fila', 'hoje', 'domingo', 'rotina']; // v9.5: a ROTINA mora dentro da SOBREVIVÊNCIA
 // v6.1: o FILTRO mora dentro da AGENDA · v8.5: a FILA é só pelo atalho
function tabOrder() {
  let saved = [];
  try { if (!localStorage.getItem('gamify-ui:tabs-v102')) { localStorage.removeItem('gamify-ui:tabs'); localStorage.setItem('gamify-ui:tabs-v102', '1'); } } catch { /* */ } // v10.2: a ordem nova vale uma vez (depois, arrastar continua mudando)
  try { saved = JSON.parse(localStorage.getItem('gamify-ui:tabs')) || []; } catch { /* */ }
  const ids = ROUTES.map((r) => r[0]);
  return [...saved.filter((i) => ids.includes(i)), ...ids.filter((i) => !saved.includes(i))].filter((i) => !HIDDEN_TABS.includes(i)).map((i) => ROUTES.find((r) => r[0] === i));
}
let dragTabK = null;
document.addEventListener('dragstart', (e) => { const a = e.target.closest?.('#tabs a[data-tabk]'); if (a) { dragTabK = a.dataset.tabk; e.dataTransfer.effectAllowed = 'move'; } });
document.addEventListener('dragover', (e) => { if (dragTabK && e.target.closest?.('#tabs a[data-tabk]')) e.preventDefault(); });
document.addEventListener('drop', (e) => {
  const a = e.target.closest?.('#tabs a[data-tabk]');
  if (!dragTabK || !a) return;
  e.preventDefault();
  const ord = tabOrder().map((r) => r[0]).filter((k) => k !== dragTabK);
  ord.splice(ord.indexOf(a.dataset.tabk), 0, dragTabK);
  try { localStorage.setItem('gamify-ui:tabs', JSON.stringify(ord)); } catch { /* */ }
  dragTabK = null; render();
});
const ui = { ltab: 'taverna', fcat: null, showDone: false, showStalled: (() => { try { return localStorage.getItem('gamify-ui:stalled') === '1'; } catch { return false; } })(), hweek: 0, tlWeek: 0, arqLimit: 80 };
const $main = document.getElementById('main');
let started = false;
const route = () => { const h = location.hash.replace('#', ''); return ROUTES.find((r) => r[0] === h) ? h : 'quests'; };

// ───────────────────────── DIA (papel) / NOITE (fogueira) ─────────────────────────
function modePref() { try { return localStorage.getItem('gamify-ui:mode') || 'auto'; } catch { return 'auto'; } }
function applyMode() {
  const p = modePref(), h = new Date().getHours();
  const m = p === 'auto' ? (h >= 6 && h < 18 ? 'day' : 'night') : p;
  if (document.documentElement.dataset.mode !== m) document.documentElement.dataset.mode = m;
  const lt = lightNow(); if (document.documentElement.dataset.light !== lt) document.documentElement.dataset.light = lt; // v7.0: cenário pela hora real
  embers(m === 'night');
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', m === 'night' ? '#0e0c0a' : '#f7f5f0');
}
function setMode(p) { try { localStorage.setItem('gamify-ui:mode', p); } catch { /* */ } applyMode(); render(); }

// ───────────────────────── RENDER ─────────────────────────
function header() {
  const tot = R.totals(S), ch = S.core.chapter || {};
  const using = S.loja.purchases.filter((p) => p.status === 'using');
  const night = document.documentElement.dataset.mode === 'night';
  // v5.16: GAMIFY como logo; onde os dados estão vira um iconezinho com legenda (sem textinho)
  const where = status.mode === 'local' ? ['💻', 'Seus dados estão só neste aparelho. Conecte o Google Drive em PERKS pra sincronizar.'] : status.error ? ['⚠', 'Erro ao salvar: ' + status.error] : status.saving ? ['⏳', 'Salvando…'] : ['☁', 'Salvo no Google Drive'];
  return `<span class="brand"><a class="logo" href="#quests" title="GAMIFY">${px('fire', 20)}<span class="lgo">GAMIFY</span></a><span class="savewhere ${status.error ? 'bad' : ''}" title="${esc(where[1])}" aria-label="${esc(where[1])}">${where[0]}</span></span>
    <div class="hero"><div class="lv"><span>NV</span><b>${tot.level}</b></div>
      <div class="who"><div class="t">⚔ ${esc(tot.title)}</div>${segBar(tot.pct, 'sm')}<div class="x">${fmtN(tot.into)}/${fmtN(tot.need)} XP · CAP. ${esc(ch.n)} ${esc(ch.title)}</div></div></div>
    <div class="row" style="gap:6px;flex-wrap:nowrap">
      <div class="wallet">${inboxBtn()}${drivePill()}<div class="coin"><small>XP</small><b class="acc">${fmtN(tot.balance)}</b></div><div class="coin"><small>FERRO</small><b class="gold">${fmtN(tot.gold)}</b></div><div class="coin" style="min-width:52px"><small>🎟</small><b class="tk">${tot.tickets}</b></div></div>
      <div class="tools">${using.map((p) => `<button class="timer-chip" data-act="goto-bag" title="${esc(p.item)}" data-countdown="${p.endsAt}">${mmss(p.endsAt - Date.now())}</button>`).join('')}
        <button class="btn sm" data-act="undo" data-undo-btn ${A.undoState().undo ? '' : 'disabled'} title="Desfazer (Ctrl+Z)" aria-label="Desfazer">↩</button><button class="btn sm" data-act="redo" data-redo-btn ${A.undoState().redo ? '' : 'disabled'} title="Refazer (Ctrl+Y)" aria-label="Refazer">↪</button>
        <button class="btn sm" data-act="find" title="Buscar e ir direto (Ctrl+K)" aria-label="Buscar">🔍</button>
        <button class="btn sm" data-act="mode" title="Dia/noite (N)">${px(night ? 'moon' : 'sun', 12)}</button>
        <button class="btn sm ${ambienceOn() ? 'pri' : ''}" data-act="music" title="Lo-fi da fogueira">${px('music', 12)}</button>
        <button class="btn sm ${prefs.mute ? 'pri' : ''}" data-act="mute" title="${prefs.mute ? 'Som desligado: toque pra ligar' : 'Desligar todo o som do app'}" aria-label="Som">${prefs.mute ? '🔇' : '🔊'}</button>
        <button class="btn sm" data-act="fullscreen" title="Tela cheia (F11)" aria-label="Tela cheia">⛶</button></div></div>`;
}
// v10.7 (pedido do dono: animações mais fluidas): FLIP. Antes do redesenho guarda onde cada linha de tarefa e cada bloco estava;
// depois, quem mudou de LUGAR desliza do lugar velho pro novo.
// v10.8 (bug do dono: "os blocos dão um pulo ao abrir/recolher e ao dar Enter"): só anima quem trocou de VIZINHANÇA (outro pai ou
// outra posição entre os irmãos). Quem só foi empurrado porque algo acima cresceu ou encolheu fica parado. Tarefa nova não anima.
let flipRoute = '';
const flipKey = (el) => el.dataset.id || 'b' + el.dataset.dropBlock;
/** "onde ele mora": o pai (bloco/lista) e quem vem antes dele */
function flipSlot(el) {
  const host = el.parentElement?.closest('[data-drop-block], .group, .lists, .side') || null;
  let prev = el.previousElementSibling; while (prev && !prev.matches('li.task[data-id], article.block[data-drop-block], .mitem')) prev = prev.previousElementSibling;
  const pk = prev ? (prev.matches('.mitem') ? flipKey(prev.querySelector('article.block') || prev) : flipKey(prev)) : '';
  return (host ? (host.dataset.dropBlock || host.dataset.win || host.className) : '') + '|' + pk;
}
function flipCapture(cur) {
  if (cur !== flipRoute || matchMedia('(prefers-reduced-motion: reduce)').matches) { flipRoute = cur; return null; }
  const m = new Map(), vh = innerHeight;
  for (const el of $main.querySelectorAll('li.task[data-id], article.block[data-drop-block]')) {
    const r = el.getBoundingClientRect();
    if (r.bottom < -200 || r.top > vh + 200 || !r.height) continue;
    m.set(flipKey(el), { r, slot: flipSlot(el.closest('.mitem') && el.matches('article.block') ? el.closest('.mitem') : el) });
    if (m.size > 160) break;
  }
  return m.size ? m : null;
}
function flipPlay(m) {
  if (!m) return;
  const vh = innerHeight;
  for (const el of $main.querySelectorAll('li.task[data-id], article.block[data-drop-block]')) {
    const old = m.get(flipKey(el));
    if (!old) continue;
    if (old.slot === flipSlot(el.closest('.mitem') && el.matches('article.block') ? el.closest('.mitem') : el)) continue; // não mudou de lugar: nada de pulo
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh || !r.height) continue;
    const dx = old.r.left - r.left, dy = old.r.top - r.top;
    if ((Math.abs(dx) < 2 && Math.abs(dy) < 2) || Math.abs(dy) > vh) continue;
    el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
  }
}
function recolherView(c) {
  const bal = R.totals(S).balance;
  return `<section class="recolher card"><div class="rc-ceu" aria-hidden="true"></div>
    ${fig('primo', 4, 'rc-primo', 'PRIMO com sono')}
    <h2>🌙 TOQUE DE RECOLHER</h2>
    <p>Já passou das <b>${esc(c.bed)}</b>. A casa dormiu, sô. Pra ver o app agora, custa <b>${R.RECOLHER_XP} XP a cada ${R.RECOLHER_MIN} min</b>.</p>
    <p class="meta">${c.bought ? '😴 Hoje o app já comprou <b>DORMIR ATÉ TARDE</b> pra você (tá na SACOLA).' : `Se ainda estiver aqui às <b>${esc(c.autoAt)}</b>, a loja compra <b>DORMIR ATÉ TARDE</b> sozinha, mesmo sem saldo.`}</p>
    <p class="meta">Saldo: <b class="${bal < 0 ? 'bad' : ''}">${fmtN(bal)} XP</b>${bal < 0 ? ' (devendo)' : ''}</p>
    <div class="row rc-btns"><button class="btn pri" data-act="curfew-pay">PAGAR ${R.RECOLHER_XP} XP · +${R.RECOLHER_MIN} MIN</button><button class="btn" data-act="plan-tomorrow">🌙 PLANEJAR AMANHÃ</button><button class="btn ghost" data-act="boa-noite">😴 BOA NOITE</button></div></section>`;
}
function render() {
  if (!status.loaded) return;
  let cur = route();
  if (status.empty) { $main.innerHTML = welcome(); return; }
  if (!S.core || !S.quests || !S.marks || !S.loja) { $main.innerHTML = '<div class="empty px" style="padding:60px;text-align:center">carregando…</div>'; return; }
  if (!started) {
    started = true;
    autoSnapshot(); // cópia de segurança do dia, antes de o app ajustar qualquer coisa sozinho
    A.startup();
    if ((!location.hash || location.hash === '#') && R.neuroOn(S, 'agora')) { history.replaceState(null, '', '#agora'); cur = 'agora'; } // v10.16 TELA DO AGORA
    { const sf = S._startFb; S._startFb = null; if (sf && (sf.released?.length || sf.voltou?.length || sf.aguardou?.length || sf.voltouCiclo?.length)) setTimeout(() => A.notify?.({ released: sf.released, voltou: sf.voltou, aguardou: sf.aguardou, voltouCiclo: sf.voltouCiclo }), 1800); } // v10.7: liberou/voltou enquanto o app estava fechado
    if (S._ladderUp) toast(`🪜 <b>7 dias seguidos na meta!</b> Ela subiu um degrau: agora é ${R.dailyGoal(S).goal} XP. O difícil está virando fácil.`, 'good');
    if (S._ladderDown) toast(`🪜 Semana mais fraca: a meta desceu um degrau (${R.dailyGoal(S).goal} XP). Sem culpa: ela volta a subir com 7 dias bons.`, 'good');
    if (S._blowHit && R.blowState(S).mode !== 'nenhum') toast(`💥 <b>${R.BLOW_EVERY} prazos estourados</b>: a loja fica ${Math.round((R.BLOW_MULT - 1) * 100)}% mais cara por ${R.BLOW_DAYS} dias.`, 'bad');
    else if (S._blowNew) toast(`💥 ${S._blowNew} prazo(s) estourou(aram). Faltam ${R.blowState(S).left} pro castigo.`);
    try { if (!localStorage.getItem('gamify-ui:tour')) setTimeout(tour, 600); else tripCheck(); } catch { /* */ }
  }
  document.getElementById('top').innerHTML = header(); window.__drivePill?.();
  document.getElementById('tabs').innerHTML = tabOrder().map(([k, n, ic]) => `<a href="#${k}" draggable="true" data-tabk="${k}" class="${k === cur ? 'on' : ''}">${px(ic, 12)}${n}</a>`).join('');
  const bn = (k, n, ic, cls = '') => `<a href="#${k}" class="${cls} ${k === cur ? 'on' : ''}">${px(ic, 18)}${n}</a>`;
  document.getElementById('bottom').innerHTML = bn('quests', 'MISSÕES', 'quests') + bn('survival', 'SOBREVIVÊNCIA', 'survival') + bn('agenda', 'AGENDA', 'agenda') + bn('shop', 'FEIRA', 'shop', 'primo-btn') + `<a href="#" data-act="more">${px('regras', 18)}MAIS</a>`;
  const banners = [];
  const calma = cur === 'agora'; // v10.16 TELA DO AGORA: sem avisos de backup, viagem e Praga por cima (eles continuam nas outras abas)
  if (status.error) banners.push(`<div class="banner bad">${esc(status.error)}</div>`);
  if (status.stale) banners.push('<div class="banner info">Ainda não consegui confirmar os dados com o servidor. Pode estar desatualizado.</div>');
  if (status.mode === 'local' && !localStorage.getItem('gamify-ui:localok')) setTimeout(() => { try { localStorage.setItem('gamify-ui:localok', '1'); } catch { /* */ } }, 20000);
  if (status.mode === 'local' && !status.error && !calma && !localStorage.getItem('gamify-ui:localok')) banners.push(typeof window.claude === 'undefined' ? '<div class="banner info">📱 Modo app: seus dados ficam neste aparelho. Conecte o Google Drive em PERKS AND RULES para sincronizar celular e PC, ou baixe um backup. <button class="btn sm ghost" data-act="local-ok">ENTENDI</button></div>' : '<div class="banner info">Modo local: os dados ficam só neste navegador. Abra pelo link do claude.ai pra sincronizar celular e PC.</div>');
  if (!status.error && !calma) banners.push(backupBanner());
  if (!calma) banners.push(tripBanner());
  try { pragaPaint(); if (!calma) banners.push(pragaBanner()); } catch (err) { console.error(err); }
  const y = scrollY, refocus = captureFocus(), sideY = $main.querySelector('.side')?.scrollTop || 0, redraft = captureDrafts();
  const flip = flipCapture(cur); // v10.7: onde cada tarefa estava, pra ela deslizar até o lugar novo
  let bodyHtml;
  $main.dataset.route = cur; // v10.5: o CSS sabe em que aba está
  try { bodyHtml = (calma ? '' : sceneBanner(cur, ui)) + ROUTES.find((r) => r[0] === cur)[3](ui); } catch (err) {
    console.error(err);
    bodyHtml = `<div class="banner bad"><b>Erro ao desenhar esta aba:</b> ${esc(String(err?.message || err))}<br><small>${esc(String(err?.stack || '').split('\n').slice(1, 4).join(' · '))}</small><br>Recarregue com Ctrl+Shift+R. Se continuar, me mande esta mensagem.</div>`;
  }
  // v10.7 TOQUE DE RECOLHER pago: depois da hora de dormir, sem os 15 min pagos, todas as abas mostram a tela de dormir (PERKS continua aberto pra ajustar a hora)
  const cf = R.curfewState(S);
  if (cf && !cf.paid && cur !== 'regras') bodyHtml = recolherView(cf);
  if (cf?.auto && !document.hidden) setTimeout(() => { if (R.curfewState(S)?.auto && !document.hidden) A.autoSleepLate(); }, 1500);
  $main.innerHTML = banners.join('') + bodyHtml;
  setStick();
  scrollTo(0, y);
  flipPlay(flip);
  try { mountScenes(); } catch (err) { console.error(err); }
  deaccent(document.body);
  try { comboPill(); } catch { /* */ } // v10.12: a chama do combo no canto
  try { porta(); } catch (err) { console.error(err); } // v10.9 UMA PORTA SÓ: no máximo 1 janela sozinha ao abrir; o resto na caixinha 📬
  try { afterRender(cur); } catch (err) { console.error(err); }
  try { afterRender4(cur); } catch (err) { console.error(err); }
  try { afterRenderBujo(); } catch (err) { console.error(err); }
  try { selPaint(); } catch (err) { console.error(err); } // v10.7: as tarefas selecionadas continuam marcadas depois do redesenho
  try { renderPostit(); } catch (err) { console.error(err); }
  try { pragaGuide(); } catch (err) { console.error(err); }
  document.getElementById('lobo-termo')?.remove(); // v10.1 (pedido do dono): o lobo-termômetro do canto saiu (o lugar é do post-it no celular)
  try { tabTools(cur); } catch (err) { console.error(err); }
  tips($main); // v6.1: os afterRender acima ainda acrescentam botões; eles também ganham legenda
  refocus();
  redraft();
  const side = $main.querySelector('.side'); // o painel da direita tem rolagem própria: volta pra onde estava
  if (side && sideY) side.scrollTop = sideY;
}
/** v7.1: RECOLHER TUDO discreto nas outras abas (em cima do banner). Vale para todos os cartões recolhíveis da aba. */
const tabKeys = () => [...new Set([...$main.querySelectorAll('[data-act="collapse"][data-k]')].filter((x) => !x.closest('.modal, .side')).map((x) => x.dataset.k))];
function tabTools(cur) {
  if (cur === 'quests') return;
  const keys = tabKeys();
  if (keys.length < 2) return;
  const all = keys.every(isCollapsed);
  const el = document.createElement('div'); el.className = 'tab-tools';
  el.innerHTML = `<button class="btn sm ghost" data-act="collapse-tab" title="Recolhe ou abre todos os cartões desta aba">${all ? '▾ ABRIR TUDO' : '▸ RECOLHER TUDO'}</button>`;
  const at = $main.querySelector('.scene.pstrip'); if (at) at.before(el); else $main.prepend(el);
}
/** onde termina o topo (cabeçalho + abas) na tela agora: a barra das janelas do QUESTS e o painel da direita ficam presos logo abaixo.
 *  O topo só acompanha a primeira tela de rolagem; quando ele sai, os dois sobem e aproveitam o espaço. */
let stickV = -1, stickRaf = 0;
function setStick() {
  const v = Math.max(0, Math.round(document.getElementById('tabs').getBoundingClientRect().bottom || document.getElementById('top').getBoundingClientRect().bottom));
  if (v !== stickV) { stickV = v; document.documentElement.style.setProperty('--stick', v + 'px'); }
}
const stickSoon = () => { if (!stickRaf) stickRaf = requestAnimationFrame(() => { stickRaf = 0; setStick(); }); };
addEventListener('resize', stickSoon);
addEventListener('scroll', stickSoon, { passive: true });

// ───────────────────────── TEXTO NÃO SE PERDE ─────────────────────────
// 1) o que está digitado nas linhas "+ adicionar" sobrevive quando a tela é redesenhada;
// 2) sair do campo com texto (sem dar Enter) já adiciona; 3) na janela da tarefa/bloco/boss o texto salva ao sair do campo.
const ADD_SEL = 'form[data-form="add-task"], form[data-form="add-block"], form[data-form="add-boss"]';
const addKey = (f) => `form[data-form="${f.dataset.form}"]` + (f.dataset.block ? `[data-block="${f.dataset.block}"]` : f.dataset.area ? `[data-area="${f.dataset.area}"]` : f.dataset.win ? `[data-win="${f.dataset.win}"]` : f.dataset.group ? `[data-group="${f.dataset.group}"]` : '');
function captureDrafts() {
  const act = document.activeElement, list = [];
  for (const f of $main.querySelectorAll(ADD_SEL)) { const i = f.querySelector('input'); if (i && (i.value || i === act)) list.push([addKey(f), i.value, i === act]); }
  return () => { for (const [k, v, focus] of list) { const i = $main.querySelector(k + ' input'); if (!i) continue; if (v) i.value = v; if (focus && document.activeElement !== i && !modalOpen()) { i.focus(); try { i.setSelectionRange(v.length, v.length); } catch { /* */ } } } };
}
let pendingAdd = null, pendingT = null;
function flushAdd() {
  clearTimeout(pendingT);
  if (!pendingAdd) return;
  const f = document.querySelector(pendingAdd), inp = f?.querySelector('input');
  pendingAdd = null;
  // ignora quando o foco voltou pro campo ou quando só trocou de janela do computador (o texto continua no campo)
  if (!f || !inp || !inp.value.trim() || document.activeElement === inp || !document.hasFocus()) return;
  FORMS[f.dataset.form]?.(f, true);
}
document.addEventListener('focusout', (e) => {
  const f = e.target.closest?.(ADD_SEL);
  if (!f || !e.target.value?.trim()) return;
  // não adiciona na hora: espera o clique terminar (senão o redesenho da tela engole o clique)
  pendingAdd = addKey(f); clearTimeout(pendingT); pendingT = setTimeout(flushAdd, 300);
});
function saveModalText(el) {
  const f = el?.closest?.('form[data-form="task"], form[data-form="block"], form[data-form="boss"]');
  if (!f || !['text', 'title'].includes(el.name)) return;
  const v = el.value.trim(), id = f.dataset.id;
  if (!v) return;
  if (f.dataset.form === 'task') {
    const t = S.quests.tasks.find((x) => x.id === id), text = t && rebuildText(v, { star: f.star.checked, home: f.home.checked, money: f.money.checked, xp: +f.xp.value || null });
    if (t && text !== t.text) A.updateTask(id, { text });
  } else if (f.dataset.form === 'block') { const b = S.quests.blocks.find((x) => x.id === id); if (b && v !== b.title) A.updateBlock(id, { title: v }); }
  else { const b = S.quests.bosses.find((x) => x.id === id); if (b && v !== b.text) A.updateBoss(id, { text: v }); }
}
document.addEventListener('change', (e) => saveModalText(e.target));
// v7.1: Shift + clique no quadradinho não pinta o texto da tela (só conclui o intervalo)
document.addEventListener('mousedown', (e) => { if (e.shiftKey && e.target.closest?.('.check[data-act="toggle"]')) e.preventDefault(); });
// botão direito no quadradinho (ou segurar o dedo, no celular) = CANCELAR a tarefa; de novo = reabrir. O ↩ desfaz.
document.addEventListener('contextmenu', (e) => {
  const c = e.target.closest?.('.check[data-act="toggle"]');
  if (!c) return;
  e.preventDefault();
  const t = S.quests.tasks.find((x) => x.id === c.dataset.id);
  if (!t) return;
  const back = t.st === 'cancel';
  A.setStatus(t.id, back ? '' : 'cancel');
  sfx(back ? 'tab' : 'undo');
  toast(back ? '↺ Tarefa reaberta.' : '✕ Cancelada (sem XP e sem punição). ↩ desfaz.');
});
document.addEventListener('change', async (e) => { // arquivo de backup escolhido: o conteúdo vai pra caixa de texto
  const el = e.target;
  if (!el.matches?.('[data-import-file]') || !el.files?.[0]) return;
  try { el.closest('form').json.value = await el.files[0].text(); } catch { toast('Não consegui ler esse arquivo.', 'bad'); }
});
const PX_SEL = 'h1,h2,h3,.btn,.px,.tabs a,.chip,.lv,.coin small,.rar,.band,.seg button,.stat small,label.lbl,.hab .hn,.bottom a,.logo,.item .ip,.k,.timer-chip,.ftab th,.tl th,.rot th,.medal .mn';
const plain = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const ACT_TIP = { check: 'Marcar como feita', 'edit-task': 'Abrir a tarefa', 'edit-block': 'Abrir o bloco', 'edit-boss': 'Abrir o boss', jump: 'Ir até a tarefa', explain: 'O que é isso? Toque pra ver', del: 'Apagar', close: 'Fechar', 'go-block': 'Ir até o bloco', habit: 'Toque: ✓ fiz → − folga → vazio', collapse: 'Recolher ou abrir', 'rot-cell': 'Escrever o que fazer nesse horário', 'day-status': 'Ver os buffs e debuffs desse dia' };
function tips(root) {
  for (const el of root.querySelectorAll('[data-act], button, .chip')) {
    if (el.title) continue;
    const t = el.getAttribute('aria-label') || ACT_TIP[el.dataset.act] || (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (t && t.length <= 60) el.title = t;
  }
}
function deaccent(root) {
  tips(root);
  // v9.5 (pedido do dono): o GOLD se chama FERRO na tela (material raro que o FERREIRO gasta pra forjar); a chave nos dados continua 'gold'
  const wv = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (/gold|breakdown|survival/i.test(n.nodeValue) && !n.parentElement?.closest('textarea,input,[contenteditable]') ? 1 : 3) });
  const lv = []; for (let n = wv.nextNode(); n; n = wv.nextNode()) lv.push(n);
  for (const n of lv) n.nodeValue = n.nodeValue.replace(/\bGOLD\b/g, 'FERRO').replace(/\bGold\b/g, 'Ferro').replace(/\bgold\b/g, 'ferro').replace(/\bBREAKDOWN( MACHINE)?\b/g, 'GERAL').replace(/\bSURVIVAL\b/g, 'SOBREVIVÊNCIA');
  for (const el of root.querySelectorAll(PX_SEL)) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) if (/[\u00C0-\u017F]/.test(n.nodeValue)) n.nodeValue = plain(n.nodeValue);
  }
  // v5.16: dinheiro aparece como "$" no app todo (o 💰 continua guardado nos dados, é o marcador)
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeValue.includes('💰') ? 1 : 3) });
  const list = []; for (let n = w.nextNode(); n; n = w.nextNode()) list.push(n);
  for (const n of list) n.nodeValue = n.nodeValue.replace(/\s?💰/g, '$');
}
function welcome() {
  return `<div style="max-width:560px;margin:10vh auto;text-align:center"><h1 class="acc" style="font-size:26px">GAMIFY</h1><p class="muted">Metas, tarefas e hábitos como um jogo de verdade.</p>
    <div class="row" style="justify-content:center;margin-top:20px"><button class="btn pri" data-act="new-game">▶ JOGO NOVO</button><button class="btn" data-act="backup-import">IMPORTAR BACKUP</button></div></div>`;
}

// ───────────────────────── RECOMPENSAS NA TELA ─────────────────────────
A.onFeedback((fb) => {
  driveSoon(render);
  if (S._autoStar) { const t = S._autoStar; S._autoStar = null; setTimeout(() => toast(`⭐ <b>${esc(String(t.text).replace(/^(↳|>)\s*/, '').slice(0, 50))}</b> foi adiada ${t.rs}x: virou CHATA (vale x2). Tirar: abra a tarefa e desmarque a ⭐.`, 'gold'), 400); } // v10.7
  if (fb.task?.st === 'done' && fb.task.valor?.v) askCarteira(fb.task); // v10.13: entrou dinheiro? a EVE LÃ pergunta se lança na CARTEIRA
  try { vilaReage(fb); } catch (err) { console.error(err); } // v9.9: a vila reage ao que você fez // v8.3: toda mudança vai pro Drive uns segundos depois (o celular não perde mais o que foi feito)
  // 🧠 dopamina sob controle: tarefa fácil (menos de 20 XP, sem ⭐ ⚔) ganha só o "tic"; o número voando e os fogos ficam pro que custou
  const easy = R.neuroOn(S, 'calm') && fb.task && fb.xp < 20 && !((p) => p.mini || p.star)(R.parse(fb.task));
  if (fb.task && fb.xp > 0 && fb.task.due) poof(fb.at); // v7.3b/v8: o TREM se resolveu (nuvenzinha de poeira e palha)
  if (fb.xp > 0) { if (!easy) floatXp(`+${fmtN(fb.xp)} XP`, fb.at); sfx(fb.task ? 'check' : 'xp'); setTimeout(checkMilestones, 400); }
  // 🎆 fogos pra coisa demorada: boss, bloco fechado, mini-boss ⚔, tarefa chata ⭐ ou tarefa que rendeu 60 XP ou mais
  if (fb.boss || fb.closedBlock || (fb.task && fb.xp > 0 && (fb.xp >= 60 || ((p) => p.mini || p.star)(R.parse(fb.task))))) setTimeout(() => { fireworks(); sfx('fireworks'); }, 250);
  // 🧠 recompensa do processo (aulas 021 e 153): cada passo feito num boss mostra o dano, a recompensa longe fica perto
  if (fb.task && fb.xp > 0 && !fb.boss && R.neuroOn(S, 'proc')) { const bk = fb.task.block && S.quests.blocks.find((x) => x.id === fb.task.block), bo = bk?.group === 'bs' && S.quests.bosses.find((x) => x.block === bk.id), hp = bo && R.bossHp(S, bo); if (hp?.total && hp.left > 0) toast(`👹 Dano no boss <b>${esc(bo.text.replace(/:\s*[\d.]+\s*XP.*$/i, '').slice(0, 40))}</b>: faltam ${Math.round(hp.pct * 100)}% da vida.`, 'good'); }
  if (fb.combo || fb.sticker) { try { festa(fb); } catch (err) { console.error(err); } } // v10.12 🎆 COMBO e 🃏 figurinha
  if (fb.sent) toast(`✉ Rodada concluída e enviada: <b>${esc(fb.task.text)}</b>. Fica aguardando retorno.`, 'good');
  if (fb.loot) setTimeout(() => { sfx('loot'); toast(`${px('chest', 16)} <b>LOOT!</b> ${esc(fb.loot.label)}${fb.loot.itemId ? ' (foi pra SACOLA)' : ''}`, 'gold'); }, 350);
  if (!fb.parada) maybeFazedor(fb); // v10.3: tarefa de estudo feita → "e o que você vai FAZER com isso?"
  if (fb.parada) setTimeout(() => showParada(fb.parada), fb.closedBlock || fb.boss ? 1400 : 600); // v10.2 BAÚ NA PARADA (marco ⚔ ou metade do bloco)
  if (fb.closedBlock) { toast(`🏁 BLOCO FECHADO: <b>${esc(R.blockName(fb.closedBlock))}</b> · +${fb.closedBlock.xp} XP`, 'good'); confetti(60); }
  if (fb.boss) { toast(`👹 BOSS RESOLVIDO: <b>${esc(fb.boss.text)}</b> · +${fmtN(fb.boss.xp)} XP · +1 🎟`, 'good'); confetti(); sfx('level'); }
  if (fb.sunday) { toast(`🎁 Baú aberto: <b>+${fb.sunday} XP</b>`, 'good'); sfx('chest'); }
  if (fb.built) sfx('ready');
  if (fb.building) sfx('upgrade');
  if (fb.autoSleep) { sfx('buy'); toast(`😴 Passou da hora e você ainda tá aqui: a loja comprou <b>DORMIR ATÉ TARDE</b> (−${fmtN(fb.autoSleep)} XP)${R.totals(S).balance < 0 ? '. Saldo negativo: você tá devendo' : ''}.`, 'bad'); fb.bought = null; }
  if (fb.bought) { sfx('buy'); toast(`🛒 <b>${esc(fb.bought)}</b>${fb.bag ? ' foi pra SACOLA. Use quando for aproveitar.' : ''}`, 'gold'); }
  if (fb.using) { sfx('xp'); toast(`⏱ <b>${esc(fb.using.item)}</b>: aproveite sem culpa.`, 'gold'); }
  for (const a of fb.achievements || []) { toast(`🏆 CONQUISTA: <b>${esc(a.name)}</b>${a.xp ? ` · +${a.xp} XP` : ''}${a.desc ? `<br><small>${esc(a.desc)}</small>` : ''}${a.key ? ` <button class="btn sm" data-act="conq-ver" data-k="${esc(a.key)}">VER</button>` : ''}`, 'gold'); sfx('chest'); } // v10.13 (pedido do dono): o aviso diz O QUE é o troféu e leva até ele
  if (fb.msg) toast(esc(fb.msg));
  if (fb.voltouCiclo?.length) { toast(`🔁 Voltou pra você (vai e volta): <b>${esc(fb.voltouCiclo.map((x) => x.text.replace(/\s*\(\d+\s*XP\)/i, '')).join(' · ').slice(0, 140))}</b> · prazo hoje, sem custo.`, 'gold'); sfx('ready'); }
  if (fb.aguardou?.length) { toast(`⏳ Parou de aguardar (chegou a data): <b>${esc(fb.aguardou.map((x) => R.blockName({ title: x.text })).join(' · ').slice(0, 140))}</b>. Voltou pra fila.`, 'gold'); sfx('ready'); } // v10.7 (pedido do dono)
  if (fb.voltou?.length) { toast(`▶ Voltou dos PARADOS (chegou a data): <b>${esc(fb.voltou.map((x) => R.blockName({ title: x.text })).join(' · ').slice(0, 140))}</b>`, 'gold'); sfx('ready'); } // v10.4
  if (fb.released?.length) { toast(`🔓 Liberada${fb.released.length > 1 ? 's' : ''}: <b>${esc(fb.released.map((x) => x.text.replace(/\s*\(\d+\s*XP\)/i, '')).join(' · ').slice(0, 140))}</b>. Saiu do AGUARDANDO.`, 'good'); sfx('ready');  const lib = fb.released.map((x) => S.quests.tasks.find((t) => t.id === x.id)).find((t) => t && !t.due && R.isOpen(t)); if (lib && R.neuroOn(S, 'decidir')) setTimeout(() => import('./organiza.js').then((m) => m.openDecidir(lib.id)), 1500); } // v10.2: liberou sem prazo = decide na hora (ou a mosca leva depois)
  primoFeedback(fb);
  if (fb.levelUp) levelUp(fb.levelUp);
  if (fb.chapterClosed) chapterCard(fb.chapterClosed);
  if (S._pragaWeek) { S._pragaWeek = false; toast('🌙 Uma semana inteira sem TREM TRAPAIADO: +1 🎟', 'gold'); }
  if (fb.praga) { banhoSal(fb.praga); toast(`🧂 ${salToast(`<b>${esc(fb.praga.names[0].slice(0, 40))}</b>`)}${fb.praga.clean ? ' A casa tá limpa: o PRIMO desfranziu a testa.' : ''}`, 'good'); } // v7.3
  if (!fb.quiet || fb.xp || fb.achievements?.length || fb.levelUp) render();
});
function levelUp(t) {
  confetti(); sfx('level');
  openModal(`<div class="levelup"><div class="px muted" style="font-size:9px">LEVEL UP!</div><div class="big">${t.level}</div><h2>⚔ ${esc(t.title)}</h2><p class="muted">+1 🎟 ticket. Próximo nível em ${fmtN(t.need - t.into)} XP.</p><div class="actions" style="justify-content:center"><button class="btn pri" data-close autofocus>BORA!</button></div></div>`);
}

// ───────────────────────── JANELAS ─────────────────────────
const MARK_RE = { star: /⭐\s*/g, home: /🛡\s*/g, money: /\s*💰/g, xp: /\s*\(\d+\s*XP\)/gi };
/** v10.7: o texto guarda só o tipo (↳ passo) e o XP fixo "(NXP)"; os marcadores moram em campos (A.stripMarks tira os símbolos digitados) */
function rebuildText(text, { xp, kind }) {
  let t = A.stripMarks(A.normalizeMoney(text)).text.replace(MARK_RE.xp, '').trim();
  if (kind != null) t = (kind === 'step' ? '↳ ' : '') + t.replace(/^(⚔|↳|>)\s*/, '');
  if (xp) t += ` (${xp}XP)`;
  return t.trim();
}
// v9.5 (pedido do dono): a COR vem do PRAZO sozinha. Na janela só dá pra escolher AUTOMÁTICA, AGUARDANDO ou PARADO
const swatches = (cur, due = null) => { const auto = R.autoCor(S, due), nm = { red: 'PRA HOJE', yellow: 'ESSA SEMANA', green: 'MAIS PRA FRENTE', '': 'SEM PRAZO' }[auto], tone = { red: 'urg', yellow: 'atencao', green: 'ok', '': 'none' }[auto];
  const k0 = cur === 'wait' || cur === 'black' ? cur : '';
  return `<div class="swatches">${[['', `AUTOMÁTICA: ${nm}`, tone, 'A cor sai do prazo: hoje ou atrasada PRA HOJE, até 7 dias ESSA SEMANA, depois MAIS PRA FRENTE'], ['wait', 'AGUARDANDO', 'espera', 'Depende de outra pessoa ou de outra coisa'], ['black', 'PARADO', 'neutro', 'Parado de propósito']].map(([k, n, tn, tip]) => `<label class="csw" title="${tip}"><input type="radio" name="color" value="${k}" ${k0 === k ? 'checked' : ''}><i data-tone="${tn}"></i><span>${n}</span></label>`).join('')}</div>`; };
/** marcador redondo (checkbox ou radio) com legenda ao passar o mouse */
const pill = (type, name, value, on, label, tip) => `<label class="pill" title="${tip}"><input type="${type}" name="${name}" ${value != null ? `value="${value}"` : ''} ${on ? 'checked' : ''}><span>${label}</span></label>`;
/** v10.8 FICHA SIMPLES (pedido do dono: janelas mais visuais): marcador grande = ícone + nome curto; atalhos de prazo; o resto em ⚙ MAIS OPÇÕES */
const mkb = (name, on, icon, label, tip) => `<label class="mkb" title="${tip}"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}><b>${icon}</b><small>${label}</small></label>`;
/** v10.16 📌 COMPROMISSO × 🌱 PLANO: a natureza da tarefa/bloco. PLANO esconde o prazo e mostra o MÊS (ou algum dia) */
const natuField = (x, kind) => { const pl = !!x.plano; return `<div class="natu" role="radiogroup" aria-label="Compromisso ou plano">
  <label class="natu-o ${pl ? '' : 'on'}" title="Tem dia e é cobrado: prazo, moscas, Praga, custo de adiar"><input type="radio" name="natu" value="comp" ${pl ? '' : 'checked'}><span>📌 COMPROMISSO</span></label>
  <label class="natu-o plano ${pl ? 'on' : ''}" title="Meta futura, algo que quero fazer: só um MÊS (ou algum dia), sem cobrança"><input type="radio" name="natu" value="plano" ${pl ? 'checked' : ''}><span>🌱 PLANO</span></label>
  <span class="natu-mes"><input class="inp" type="month" name="mes" value="${esc(x.mes || '')}" aria-label="Mês do plano" style="width:auto"><small class="meta">vazio = algum dia</small></span></div>`; };
document.addEventListener('change', (e) => { const r = e.target.closest?.('[name=natu]'); if (!r) return; const f = r.closest('form'); f?.classList.toggle('is-plano', r.value === 'plano'); f?.querySelectorAll('.natu-o').forEach((l) => l.classList.toggle('on', l.querySelector('input').checked)); });
const quickDue = (td) => [['HOJE', td], ['AMANHÃ', addDays(td, 1)], ['+7', addDays(td, 7)], ['SEM', '']].map(([n, d]) => `<button type="button" class="pill" data-act="due-quick" data-d="${d}"><span>${n}</span></button>`).join('');
const mais = (hint, body) => `<details class="mais" ${localStorage.getItem('gamify-ui:mais') === '1' ? 'open' : ''}><summary>⚙ MAIS OPÇÕES${hint ? ` <span class="meta">${hint}</span>` : ''}</summary>${body}</details>`;
addEventListener('toggle', (e) => { if (e.target.matches?.('details.mais')) localStorage.setItem('gamify-ui:mais', e.target.open ? '1' : '0'); }, true);
/** v10.7 (pedido do dono: "não consigo pôr por que um BLOCO está aguardando; padronizar"): a MESMA caixa de AGUARDANDO na tarefa e no bloco.
 *  x = tarefa ou bloco. Quem segura (pessoa/órgão) e/ou de quem depende (tarefa ou bloco inteiro: libera sozinho quando ele termina). */
function waitBox(x) {
  const own = x.title != null ? new Set(S.quests.tasks.filter((t) => t.block === x.id).map((t) => t.id)) : new Set([x.id]);
  return `<div class="waitbox"><label class="lbl" for="w-who">⏳ Aguardando quem ou o quê</label><div class="row">
      <input class="inp grow" id="w-who" name="who" value="${esc(x.who || '')}" list="who-list" placeholder="PREFEITURA, CLIENTE, FULANO…" autocomplete="off"><datalist id="who-list">${R.people(S).map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      <div class="dep-box"><input class="inp dep-q" data-dep-q placeholder="🔍 depende de… (digite pra achar tarefa ou bloco)" aria-label="Procurar a tarefa ou o bloco" autocomplete="off"><select class="inp" name="dep" aria-label="Depende de outra tarefa ou de um bloco inteiro"><option value="">— não depende de outra tarefa —</option><optgroup label="TAREFAS">${R.openTasks(S).filter((y) => !own.has(y.id) && y.dep !== x.id).sort((y, z) => (y.block === (x.block || x.id) ? 0 : 1) - (z.block === (x.block || x.id) ? 0 : 1) || y.text.localeCompare(z.text)).map((y) => `<option value="${y.id}" ${x.dep === y.id ? 'selected' : ''}>🔗 ${esc(y.text.replace(/\s*\(\d+\s*XP\)/i, '').slice(0, 60))}</option>`).join('')}</optgroup><optgroup label="BLOCOS INTEIROS (libera quando o bloco fechar)">${S.quests.blocks.filter((b) => b.st !== 'done' && b.id !== (x.block || x.id)).sort((a, z) => a.title.localeCompare(z.title)).map((b) => `<option value="${b.id}" ${x.dep === b.id ? 'selected' : ''}>▣ ${esc(b.title.slice(0, 60))}</option>`).join('')}</optgroup></select></div></div></div>`;
}
/** v10.7 🔁 VOLTA SOZINHA (pedido do dono): o vai e volta pode voltar num dia certo depois de feito (a cada N dias, toda quarta, dia 10 e 20).
 *  Aparece quando o 🔁 está marcado. Mesmo formato dos rituais (every · wd · doms). */
function voltaField(t, on) {
  const v = t.volta || {}, mode = v.every ? 'n' : v.wd?.length ? 'wd' : v.doms?.length ? 'dom' : '', DW = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
  return `<div class="volta-box" ${on ? '' : 'hidden'}><label class="lbl">🔁 Depois de feita, volta sozinha <span class="meta">· enquanto espera fica sem prazo (sem mosca); no dia ela volta com prazo grátis</span></label>
    <div class="pills">${[['', 'NÃO (eu aviso: ↩ VOLTOU)'], ['n', 'EM N DIAS'], ['wd', 'DIA DA SEMANA'], ['dom', 'DIAS DO MÊS']].map(([k, n]) => pill('radio', 'volta_mode', k, mode === k, n, '')).join('')}</div>
    <div class="row volta-opts" style="gap:6px;flex-wrap:wrap;margin-top:6px"><label class="volta-n">a cada <input class="inp" type="number" name="volta_n" min="1" max="90" value="${v.every || 3}" style="width:70px;display:inline-block"> dias</label>
      <span class="volta-wd">${DW.map((n, i) => `<label class="pill"><input type="checkbox" name="volta_wd" value="${i}" ${v.wd?.includes(i) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</span>
      <label class="volta-dom">dias <input class="inp" name="volta_doms" value="${esc((v.doms || []).join(', '))}" placeholder="10, 20" style="width:110px;display:inline-block"></label></div></div>`;
}
const voltaOf = (f) => { const m = f.querySelector('[name=volta_mode]:checked')?.value || ''; if (!f.cycle?.checked || !m) return undefined;
  if (m === 'n') return +f.volta_n.value > 0 ? { every: +f.volta_n.value } : undefined;
  if (m === 'wd') { const wd = [...f.querySelectorAll('[name=volta_wd]:checked')].map((x) => +x.value); return wd.length ? { wd } : undefined; }
  const doms = String(f.volta_doms.value).split(/[^\d]+/).map(Number).filter((n) => n >= 1 && n <= 31); return doms.length ? { doms } : undefined; };
/** v10.7: o mesmo jeito de salvar o AGUARDANDO da tarefa e do bloco (escolher outra cor tira do AGUARDANDO e apaga o "quem") */
function waitPatch(x, f, col, patch) {
  const who = f.who?.value.trim().toUpperCase() || undefined, dep = f.dep?.value || undefined, open = !x.st || x.st === 'doing' || x.st === 'wait', wasWait = x.st === 'wait';
  patch.who = who; patch.dep = dep;
  if (col === 'wait' || (!wasWait && (who || dep))) { if (open) patch.st = 'wait'; }
  else { patch.color = col || undefined; if (wasWait) { patch.st = ''; patch.who = undefined; patch.dep = undefined; } }
  if (f.ate) patch.ate = (col === 'black' || col === 'wait' || patch.st === 'wait') && f.ate.value ? f.ate.value : undefined; // ⏸ PARADO ATÉ / ⏳ AGUARDANDO ATÉ
  return patch;
}
function editTask(id) {
  const t = S.quests.tasks.find((x) => x.id === id);
  if (!t) return;
  const p = R.parse(t), now = R.taskXp(S, t), td = today();
  const st = t.st === 'done' || t.st === 'cancel' ? t.st : '';
  const color = t.st === 'wait' ? 'wait' : t.color || '';
  const suggestCycle = t.cycle === undefined && /PREFEITURA|APROVA|AN[AÁ]LISE|PROTOCOLO/i.test(t.text);
  const where = t.block ? R.findBlock(S, t.block)?.title || '' : R.areaName(t.area);
  openModal(`<form data-form="task" data-id="${id}" autocomplete="off" class="mform ${t.plano ? 'is-plano' : ''}">
    <div class="mhead"><span class="mtype">${p.mini ? '⚔ mini-boss' : p.step ? '↳ passo' : 'tarefa'}</span><span class="mwhere">${esc(where)}</span>
      <span class="chip xp" title="${now.parts.length ? esc(now.parts.join(' · ')) : 'XP desta tarefa'}">${t.st === 'done' ? `+${t.xp}` : now.xp} XP</span></div>
    <textarea class="inp mtitle" id="t-text" name="text" rows="2" aria-label="Texto" autofocus>${esc(t.text.replace(MARK_RE.star, '').replace(MARK_RE.home, '').replace(MARK_RE.xp, '').replace(/💰/g, '$').replace(/^(⚔|↳|>)\s*/, '').trim())}</textarea>${(t.pragaLog || []).length ? `<p class="meta" title="Motivos que você escreveu ao remarcar um TREM TRAPAIADO">🐛 ${t.pragaLog.map((x) => `${esc(x.d.slice(8))}/${esc(x.d.slice(5, 7))}: ${esc(x.why)}`).join(' · ')}</p>` : ''}
    <div class="ficha">
    <div class="msplit">
      <div><label class="lbl">Status</label><div class="pills">${[['', '○ ABERTA', 'Ainda por fazer'], ['done', '✓ FEITA', 'Concluída (ganha o XP)'], ['cancel', '✕ CANCELADA', 'Não vale mais: sem XP e sem punição']].map(([k, n, tip]) => `<button type="button" class="pill ${st === k ? 'on' : ''}" data-act="set-status" data-id="${id}" data-st="${k}" title="${tip}"><span>${n}</span></button>`).join('')}</div></div>
      <div><label class="lbl">Cor</label>${swatches(color, t.due)}</div></div>
    ${R.isOpen(t) ? natuField(t, 't') : ''}
    <label class="lbl" for="t-due">📅 Prazo <span class="meta">· ⏰ horário opcional (aparece no MEU DIA)</span></label><div class="row"><input class="inp" type="date" id="t-due" name="due" value="${t.due || ''}" style="width:auto"><input class="inp" type="time" name="at" value="${esc(t.at || '')}" style="width:auto" aria-label="Horário"><select class="inp" name="aviso" style="width:auto" aria-label="Aviso antes do horário" title="Quando o app avisa antes do horário (só com o app aberto)">${[['', '⏰ 10 min antes'], ['30', '⏰ 30 min antes'], ['60', '⏰ 1 h antes'], ['1440', '⏰ 1 dia antes'], ['0', '🔕 sem aviso']].map(([v, n]) => `<option value="${v}" ${String(t.aviso ?? '') === v ? 'selected' : ''}>${n}</option>`).join('')}</select>
      ${quickDue(td)}
      ${t.due ? `<span class="minfo" title="${t.due < td ? `Atrasada: concluir agora paga ${Math.round(Math.max(R.C.LATE_MIN, 1 - R.C.LATE_DAY * diffDays(t.due, td)) * 100)}% do XP. ` : ''}Empurrar o prazo custa ${A.reschedBase({ ...t, due: '0' }, '9')} XP${A.freeResched() ? ' (a 1ª da semana é grátis)' : ''}. Antecipar é de graça.">${t.due < td ? '⏰' : 'ⓘ'}${t.rs ? ` remarcada ${t.rs}x` : ''}</span>` : ''}${t.due && R.isOpen(t) ? `<button type="button" class="btn sm adiar-sem" data-act="adiar-sem" data-id="${id}" title="Tira a data e deixa pra depois. Conta como adiar: custa XP, junta mosca e pede o 1º passo">⏸ ADIAR SEM DATA</button>` : ''}</div>
    <label class="lbl">Marcadores <span class="meta">· toque pra ligar</span></label><div class="mkrow">${mkb('prio', t.prio, '🐸', 'SAPO', 'A que importa: sobe pro topo da fila e o PRIMO cobra ela primeiro')}${mkb('star', p.star, '⭐', 'CHATA', 'Tarefa que você vive adiando: vale x2 (2 adiamentos e ela vira chata sozinha)')}${mkb('quick', p.quick, '⚡', '15 MIN', 'Menos de 15 min: sobe pro topo do bloco e aparece no ⚡ PEGAR NO TRANCO do MEU DIA')}${mkb('home', p.home, '🛡', 'CASA', 'Casa e família: vale mais')}${mkb('money', p.money, '$', 'DINHEIRO', 'Traz dinheiro: vale x1,5')}${mkb('mini', p.mini, '⚔', 'MINI-BOSS', 'Uma vitória no meio do caminho: vale mais XP, solta fogos e dá o BAÚ NA PARADA')}</div>${valorField(t, p.money)}</div>
    ${waitBox(t)}
    ${R.isOpen(t) ? ateField(t, color, 'ela') : ''}
    ${R.reschedLocked(S, t) && R.isOpen(t) ? `<div class="boxlock"><b>🔒 Já remarcada ${t.rs}x.</b> Pra empurrar de novo, marque um horário e quanto tempo (time box). Ou cancele: se não vale fazer, tudo bem.
      <div class="row" style="margin-top:6px"><label>⏰ às <input class="inp" type="time" name="box_at" value="${esc(t.box?.at || t.at || '')}" style="width:auto;display:inline-block"></label>
      ${['08:00', '10:00', '14:00', '16:00', '19:00'].map((h) => `<button type="button" class="pill" data-act="set-field" data-name="box_at" data-v="${h}"><span>${h}</span></button>`).join('')}</div><div class="row" style="margin-top:6px">
      <label>por <select class="inp" name="box_min" style="width:auto;display:inline-block">${[15, 25, 50, 90].map((m) => `<option value="${m}" ${(t.box?.min || 25) === m ? 'selected' : ''}>${m} min</option>`).join('')}</select></label></div></div>` : t.box ? `<p class="meta" style="margin:4px 0 0">⏰ time box: ${esc(t.box.at)} · ${t.box.min} min</p>` : ''}
    ${mais(`${[t.cycle && '🔁 vai e volta', t.dias?.length && `📅 ${t.dias.length} dia(s)`, t.imgs?.length && `🖼 ${t.imgs.length}`, p.xpFix && `${p.xpFix} XP fixo`, p.step && '↳ passo', t.cat && !t.block && 'assunto'].filter(Boolean).join(' · ')}`, `
  ${t.block ? '' : `<label class="lbl" for="t-cat">Assunto <span class="meta">· o grupo dela na TODAS (sem assunto = CAIXA DE ENTRADA)</span></label><select class="inp" id="t-cat" name="cat">${R.assuntos(S).map(([k, n]) => `<option value="${k}" ${R.catOf(S, t) === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`}
    ${R.isOpen(t) ? diasField(t) : ''}
    ${R.isOpen(t) ? `<label class="lbl" for="t-move">📦 Mudar de lugar <span class="meta">· outro bloco (de qualquer janela) ou virar um bloco novo</span></label><select class="inp" id="t-move" name="move">${moveOptions(t)}</select>` : ''}
    <label class="lbl">Tipo</label><div class="pills">${pill('radio', 'kind', '', !p.step, '• tarefa', 'Tarefa comum')}${pill('radio', 'kind', 'step', p.step, '↳ passo', 'Ação pequena embaixo de outra')}${pill('checkbox', 'cycle', null, t.cycle || suggestCycle, `🔁 vai e volta${suggestCycle ? ' ✨' : ''}`, 'Prefeitura, aprovação, cliente revisando: cada rodada dá XP')}</div>
    ${voltaField(t, t.cycle || suggestCycle)}
    <label class="lbl">XP</label><div class="pills xpset">${[['', 'AUTO'], [5, '5'], [10, '10'], [30, '30'], [60, '60'], [100, '100']].map(([v, n]) => `<button type="button" class="pill ${String(p.xpFix ?? '') === String(v) ? 'on' : ''}" data-act="xp-preset" data-v="${v}"><span>${n}</span></button>`).join('')}<input class="inp" type="number" min="1" name="xp" value="${p.xpFix ?? ''}" placeholder="outro" aria-label="XP fixo" style="width:76px"></div>
    ${(t.duck || []).length ? `<p class="meta" style="margin:8px 0 0">🦆 ${esc([t.duck.at(-1).tried, t.duck.at(-1).nok].filter(Boolean).join(' · ').slice(0, 140))} <a href="#" data-act="duck" data-id="${id}">explicar de novo</a></p>` : ''}
    ${imgSection(t)}`)}
    <div class="actions"><div class="left">
      ${R.isOpen(t) ? `<button type="button" class="btn sm pri" data-act="comecar5" data-id="${id}" title="Só começar: 5 minutos e pronto. Aguentou = vitória pequena (+${R.COMECO_XP} XP). Continuar é escolha.">▶ COMEÇAR 5 MIN</button>` : ''}${R.isOpen(t) ? `<button type="button" class="btn sm" data-act="foco-open" data-id="${id}" title="Esconde o resto do app: só esta tarefa, os passos e o cronômetro">▶ MODO FOCO</button>` : ''}${t.block && !p.step ? `<button type="button" class="btn sm" data-act="add-step" data-id="${id}">+ ↳ PASSO</button>` : ''}${t.parent ? `<button type="button" class="btn sm" data-act="unnest" data-id="${id}" title="Deixa de ser passo e vira uma tarefa normal do bloco (os passos dela vão junto)">↰ VIRAR TAREFA</button>` : ''}<button type="button" class="btn sm" data-act="sos" data-id="${id}">${px('sos', 10)} TRAVEI</button><button type="button" class="btn sm goto" data-act="jump" data-id="${id}" title="Fecha a janela, vai até ela nas MISSÕES e faz piscar">📍 IR ATÉ</button><button type="button" class="btn sm danger" data-act="del-task" data-id="${id}">APAGAR</button></div>
      <button type="button" class="btn" data-close>FECHAR</button><button class="btn pri">SALVAR</button></div></form>`, { wide: true });
  fillImgs();
}
function editBlock(id) {
  const b = S.quests.blocks.find((x) => x.id === id);
  if (!b) return;
  // v10 (pedido do dono: "a janela do bloco tá muito diferente da da tarefa"): MESMA ordem e as MESMAS peças da janela da tarefa:
  // cabeçalho → título → [andamento | cor] → prazo com atalhos → marcadores → XP → mudar de lugar → ações
  const color = b.st === 'wait' ? 'wait' : b.color, td = today();
  const items = S.quests.tasks.filter((t) => t.block === b.id && t.st !== 'cancel'), open = items.filter(R.isOpen), done = items.length - open.length;
  const p = R.parse(b), xpFix = p.xpFix ?? '';
  const where = R.winOf(S, b)?.name || R.GROUPS[b.group]?.name || '';
  openModal(`<form data-form="block" data-id="${id}" autocomplete="off" class="mform ${b.plano ? 'is-plano' : ''}">
    <div class="mhead"><span class="mtype">${b.group === 'bs' ? '👹 boss' : '▣ bloco'}</span><span class="mwhere">${esc(where)}</span>
      <span class="chip xp" title="Fechar o bloco vale isso${R.projectValue(b.title) ? ` · projeto de ${fmtN(R.projectValue(b.title))}` : ''}">${R.blockXp(b)} XP</span></div>
    <textarea class="inp mtitle" id="b-title" name="title" rows="2" aria-label="Título" autofocus>${esc(b.title.replace(/💰/g, '$').replace(/\s*\(\d+\s*XP\)/i, '').replace(/^(\s*(?:🎯|⭐|🛡)\uFE0F?\s*)+/u, ''))}</textarea>
    ${b.pronto ? `<p class="qb-pronto" title="Definido no 🧩 QUEBRAR">🏁 <b>PRONTO QUANDO:</b> ${esc(b.pronto)}</p>` : ''}${b.why ? `<p class="qb-pronto" title="Definido no 🧩 QUEBRAR">💡 <b>POR QUE IMPORTA:</b> ${esc(b.why)}</p>` : ''}
    <div class="ficha">
    <div class="msplit">
      <div><label class="lbl">Andamento</label>${segBar(items.length ? done / items.length : 0, 'good sm')}<p class="meta" style="margin:6px 0 0">${done}/${items.length} feitas${open.length ? ` · ${open.length} em aberto` : ''}</p>
        ${open.length && b.st !== 'done' ? `<button type="button" class="btn sm" data-act="done-all" data-id="${id}" title="Concluir todas as tarefas deste bloco" style="margin-top:6px">✓ CONCLUIR TUDO</button>` : ''}</div>
      <div><label class="lbl">Cor</label>${swatches(color, R.blockDue(S, b))}</div></div>
    ${b.st !== 'done' && b.group !== 'bs' ? natuField(b, 'b') : ''}
    <label class="lbl" for="b-due">📅 Prazo final <span class="meta">· só do bloco (as subtarefas têm o prazo delas)</span></label><div class="row"><input class="inp" type="date" id="b-due" name="due" value="${b.due || ''}" style="width:auto">
      ${quickDue(td)}</div>
    <label class="lbl">Marcadores <span class="meta">· toque pra ligar</span></label><div class="mkrow">${mkb('prio', !!b.prio, '🐸', 'SAPO', 'O bloco que importa agora: o PRIMO cobra ele primeiro')}${mkb('star', p.star, '⭐', 'CHATO', 'O bloco que você vive adiando')}${mkb('home', p.home, '🛡', 'CASA', 'Casa e família')}${mkb('money', p.money || R.projectValue(b.title) > 0, '$', 'DINHEIRO', 'Mexe com dinheiro: ganha o 💰 PAGAMENTOS (quanto entrou e quanto falta)')}${mkb('goal', p.goal, '🎯', 'META', 'Uma meta grande (vale mais XP)')}</div><p class="meta valor-box" ${p.money || R.projectValue(b.title) > 0 ? '' : 'hidden'} style="margin:6px 0 0">💰 O valor do bloco, o que já entrou e o que falta ficam em <b>💰 PAGAMENTOS</b> (botão aqui embaixo${isMoney(b) ? '' : ', aparece depois de SALVAR'}). Valor de uma tarefa só: ligue o $ na janela dela.</p></div>
    ${b.st !== 'done' ? waitBox(b) : ''}
    ${b.st !== 'done' ? ateField(b, color, 'ele') : ''}
    ${mais(`${[xpFix && `${xpFix} XP fixo`, b.imgs?.length && `🖼 ${b.imgs.length}`].filter(Boolean).join(' · ')}`, `
  <label class="lbl">XP <span class="meta">· quanto vale FECHAR o bloco (AUTO = pelo tipo da janela)</span></label><div class="pills xpset">${[['', 'AUTO'], [50, '50'], [100, '100'], [200, '200'], [300, '300'], [500, '500']].map(([v, n]) => `<button type="button" class="pill ${String(xpFix) === String(v) ? 'on' : ''}" data-act="xp-preset" data-v="${v}"><span>${n}</span></button>`).join('')}<input class="inp" type="number" min="1" name="xp" value="${xpFix}" placeholder="outro" aria-label="XP fixo" style="width:76px"></div>
    <label class="lbl" for="b-group">📦 Mudar de lugar <span class="meta">· a janela onde o bloco mora (BOSSES = vira boss)</span></label><select class="inp" id="b-group" name="group">${Object.entries(R.GROUPS).map(([g, i]) => `<option value="${g}" ${b.group === g && !R.winOf(S, b) ? 'selected' : ''}>${i.name}</option>`).join('')}${R.windows(S).map((w) => `<option value="win:${w.id}" ${b.win === w.id ? 'selected' : ''}>▣ ${esc(w.name)}</option>`).join('')}</select>
    ${imgSection(b)}
    ${b.group !== 'bs' ? `<details class="merge-b"><summary class="meta">↘ virar subtarefa de outro bloco <span class="meta">(ou arraste o bloco pelo ⠿ pra dentro de outro bloco aberto)</span></summary><div class="row" style="margin-top:6px"><select class="inp grow" data-merge-into="${id}" aria-label="Bloco de destino"><option value="">— escolha o bloco —</option>${S.quests.blocks.filter((x) => x.id !== id && x.st !== 'done' && x.group !== 'bs').sort((a, z) => a.title.localeCompare(z.title)).map((x) => `<option value="${x.id}">${esc(x.title)}${R.winOf(S, x) ? ' · ' + esc(R.winOf(S, x).name) : ''}</option>`).join('')}</select></div><p class="meta" style="margin:4px 0 0">O título vira uma tarefa lá dentro e as tarefas daqui viram passos ↳ dela. Dá pra desfazer no ↩.</p></details>` : ''}`)}
    <div class="actions"><div class="left">${isMoney(b) ? `<button type="button" class="btn sm" data-act="pay-open" data-id="${id}" title="Quanto entrou e quanto falta">💰 PAGAMENTOS</button>` : ''}${b.st !== 'done' ? `<button type="button" class="btn sm" data-act="quebrar" data-id="${id}" title="O PRIMO te ajuda a quebrar em marcos ⚔ e no próximo passo">🧩 QUEBRAR</button>` : ''}${b.st !== 'done' ? `<button type="button" class="btn sm" data-act="review-block" data-id="${id}" title="Olhei e está tudo em ordem (2 dias)">👁 ${R.reviewed(b) ? 'REVISADO ✓' : 'REVISAR'}</button>` : ''}<button type="button" class="btn sm goto" data-act="jump-block" data-id="${id}" title="Fecha a janela, vai até ele nas MISSÕES e faz piscar">📍 IR ATÉ</button><button type="button" class="btn sm danger" data-act="del-block" data-id="${id}">APAGAR</button></div>
      <button type="button" class="btn" data-close>FECHAR</button><button class="btn pri">SALVAR</button></div></form>`, { wide: true });
  fillImgs(); // v10.14 (pedido do dono): imagens também nos blocos
}
function distribute() {
  let scope = 'dated';
  const SC = [['dated', 'SÓ AS QUE JÁ TINHAM PRAZO'], ['new', 'SÓ DAR DATA ÀS SEM PRAZO DOS BLOCOS'], ['all', 'TODAS']];
  const draw = () => {
    const plan = R.distributePlan(S, { scope });
    const m = document.querySelector('.modal');
    const moved = plan.filter((p) => p.from).length, cost = A.planCost(plan), pace = R.weekdayPace(S), max = S.core.settings?.maxPerDay || R.C.MAX_PER_DAY;
    const paceTxt = pace.some((p) => p != null) ? [1, 2, 3, 4, 5, 6, 0].map((w) => `${DOW[w]} ${pace[w] == null ? '–' : String(Math.round(pace[w] * 10) / 10).replace('.', ',')}`).join(' · ') : '';
    m.innerHTML = `${quem('tia-mia', 4, 'Deixa comigo, meu fio: um tanto por dia, sem afobação.')}<h2>📅 distribuir prazos</h2>
      <div class="seg" style="margin:8px 0;flex-wrap:wrap">${SC.map(([k, n]) => `<button type="button" class="${scope === k ? 'on' : ''}" data-scope="${k}">${n}</button>`).join('')}</div>
      <p class="meta" style="margin:0">${scope === 'dated' ? 'Remarca só as tarefas que JÁ TINHAM prazo e atrasaram. Quem não tinha data continua sem.' : scope === 'new' ? 'Dá data só à próxima ação de cada bloco que está sem prazo. Não mexe nas atrasadas nem na lista SEM PRAZO.' : 'Remarca as atrasadas e também dá data à próxima ação de cada bloco. A lista SEM PRAZO não é mexida.'}</p>
      <p class="meta" style="margin:6px 0 0">${paceTxt ? `Seu ritmo (tarefas concluídas por dia, últimas 8 semanas): ${paceTxt}. Cada dia recebe até 80% do seu ritmo (a folga cobre imprevisto), no máximo ${max}. ` : `Ainda há pouco histórico: uso o máximo de ${max} por dia útil. `}Ordem: ! prioridade, ⭐, depois a mais atrasada primeiro. Feriado não entra.</p>
      <p><b>${plan.length - moved}</b> ganham data nova · <b>${moved}</b> remarcadas${cost ? ` · <b class="${cost > R.totals(S).balance ? 'bad' : 'acc'}">custo ${cost} XP</b> <span class="meta">(saldo ${fmtN(R.totals(S).balance)})</span>` : ''}</p>
      <div class="list" style="max-height:42vh;overflow:auto">${plan.map((p) => `<div class="li"><div class="lt">${esc(p.text)}<small>${esc(p.why)}</small></div><span class="chip ${p.from ? 'today' : 'soon'}">${p.from ? fmtDM(p.from) + ' → ' : ''}${DOW[weekday(p.to)]} ${fmtDM(p.to)}</span></div>`).join('') || '<div class="empty">nada pra distribuir aqui. 👏</div>'}</div>
      <div class="actions"><button class="btn" data-close>CANCELAR</button>${plan.length ? `<button class="btn pri" id="dist-apply" ${cost > R.totals(S).balance ? 'disabled' : ''}>APLICAR ${plan.length}${cost ? ` · −${cost} XP` : ''}</button>` : ''}</div>`;
    m.querySelectorAll('[data-scope]').forEach((b) => { b.onclick = () => { scope = b.dataset.scope; draw(); }; });
    const ap = m.querySelector('#dist-apply');
    if (ap) ap.onclick = () => { const r = A.applyPlan(plan); if (r?.error) { toast(esc(r.error), 'bad'); return; } closeModal(); toast(`📅 ${plan.length} prazo(s) aplicados. <button class="btn sm" data-act="undo-plan">↺ DESFAZER</button>`, 'good'); };
    window.__deaccent?.(m);
  };
  openModal('', { wide: true });
  draw();
}
function editRitual(id) {
  const r = id ? S.core.rituals.find((x) => x.id === id) : { type: 'pessoa', name: '', every: 7, last: today() }, td = today();
  const TY = [['pessoa', '👥', 'PESSOA'], ['rotina', '🔁', 'ROTINA'], ['trabalho', '💼', 'TRABALHO']];
  // v10.8 FICHA SIMPLES: nome grande, tipo em ícones, repetição, dia marcado com atalhos e os MARCADORES (pedido do dono); última vez e notas em ⚙ MAIS OPÇÕES
  openModal(`<form data-form="ritual" data-id="${id || ''}" autocomplete="off" class="mform">
    <div class="mhead"><span class="mtype">🔁 ${id ? 'ritual' : 'novo ritual'}</span><span class="mwhere">${id ? esc(R.ritualRepete?.(r) || '') : 'o que se repete'}</span></div>
    ${quem('tia-mia', 2, sorte(['Ritual é igual chá da tarde: todo dia, sem falta.', 'O que volta sempre merece hora marcada.', 'Marca o SAPO no ritual que pesa: eu cobro ele primeiro.', 'Ritual pequeno feito vale mais que ritual grande sonhado.']))}
    <input class="inp mtitle" id="r-name" name="name" value="${esc(r.name)}" required autofocus placeholder="o quê / quem" aria-label="O quê / quem">
    <div class="ficha">
    <label class="lbl">Tipo</label><div class="mkrow">${TY.map(([k, ic, n]) => `<label class="mkb"><input type="radio" name="type" value="${k}" ${r.type === k ? 'checked' : ''}><b>${ic}</b><small>${n}</small></label>`).join('')}</div>
    <div class="row"><div><label class="lbl" for="r-mode">Repete</label><select class="inp" id="r-mode" name="mode"><option value="every" ${r.every || (!r.dom && !r.doms && !r.wd) ? 'selected' : ''}>A CADA N DIAS</option><option value="wd" ${r.wd ? 'selected' : ''}>DIAS DA SEMANA</option><option value="dom" ${r.dom || r.doms ? 'selected' : ''}>DIAS DO MÊS</option></select></div>
      <div class="rp-every" style="width:96px"><label class="lbl" for="r-every">N dias</label><input class="inp" id="r-every" name="every" type="number" min="1" value="${r.every || 7}"></div>
      <div class="rp-dom" style="width:120px"><label class="lbl" for="r-dom">Dias do mês</label><input class="inp" id="r-dom" name="dom" placeholder="5, 15" value="${esc((r.doms || (r.dom ? [r.dom] : [5])).join(', '))}"></div></div>
    <div class="row wd-pick" title="Escolha os dias (vale quando REPETE = DIAS DA SEMANA)">${['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'].map((n, i) => `<label class="btn sm ghost"><input type="checkbox" name="wd" value="${i}" ${r.wd?.includes(i) ? 'checked' : ''}> ${n}</label>`).join('')}</div>
    <label class="lbl" for="r-plan">📅 Vou fazer em <span class="meta">· opcional: o dia que você escolheu (aparece na AGENDA)</span></label><div class="row"><input class="inp" id="r-plan" name="plan" type="date" value="${(id && R.ritualPlan(r)) || ''}" style="width:auto">${[['HOJE', td], ['AMANHÃ', addDays(td, 1)], ['+7', addDays(td, 7)], ['SEM', '']].map(([n, d]) => `<button type="button" class="pill" data-act="set-field" data-name="plan" data-v="${d}"><span>${n}</span></button>`).join('')}</div>
    <label class="lbl">🪜 Passos <span class="meta">· opcional · ＋ PASSO ou Enter abre outro · voltam a ☐ toda vez que você faz o ritual</span></label>${passosEd('steps', (r.steps || []).map((x) => x.text), { max: 15, ph: 'mais um passo', first: 'ex.: banheiro' })}${modeloFill('steps')}
    <label class="lbl">Marcadores <span class="meta">· toque pra ligar</span></label><div class="mkrow">${mkb('prio', r.prio, '🐸', 'SAPO', 'O ritual que importa: o PRIMO cobra ele primeiro')}${mkb('star', r.star, '⭐', 'CHATO', 'O ritual que você vive adiando')}${mkb('quick', r.quick, '⚡', '15 MIN', 'Rapidinho: menos de 15 minutos')}${mkb('home', r.home, '🛡', 'CASA', 'Casa e família')}${mkb('money', r.money, '$', 'DINHEIRO', 'Mexe com dinheiro')}${mkb('goal', r.goal, '🎯', 'META', 'Faz parte de uma meta grande')}</div></div>
    ${mais(r.notes ? '📝 tem nota' : '', `
    <label class="lbl" for="r-last">Última vez</label><input class="inp" id="r-last" name="last" type="date" value="${r.last || ''}" style="width:auto">
    <label class="lbl" for="r-notes">Notas</label><input class="inp" id="r-notes" name="notes" value="${esc(r.notes || '')}">`)}
    <div class="actions">${id ? `<div class="left"><button type="button" class="btn sm goto" data-act="jump-rit" data-id="${id}" title="Fecha a janela, vai até ele nas SOBREVIVÊNCIA e faz piscar">📍 IR ATÉ</button><button type="button" class="btn sm danger" data-act="del-ritual" data-id="${id}">APAGAR</button></div>` : ''}<button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">SALVAR</button></div></form>`);
}
function editItem(kind, id, cat) {
  const it = id ? S.loja[kind].find((x) => x.id === id) : { name: '', xp: 100, nv: 1, cat: cat || S.loja.cats[0] || 'EU' };
  const m = R.itemMeta(it);
  openModal(`<form data-form="item" data-kind="${kind}" data-id="${id || ''}" autocomplete="off"><h2>${kind === 'taverna' ? 'recompensa da ALQUIMISTA' : 'item do ferreiro'}</h2>
    <div class="row"><div style="width:80px"><label class="lbl" for="i-icon">Ícone</label><input class="inp" id="i-icon" name="icon" value="${esc(it.icon || m.icon)}" style="text-align:center;font-size:20px"></div>
      <div class="grow"><label class="lbl" for="i-name">Nome</label><input class="inp" id="i-name" name="name" value="${esc(it.name)}" required autofocus></div></div>
    ${kind === 'taverna' ? `<div class="row"><div class="grow"><label class="lbl" for="i-xp">Preço (XP)</label><input class="inp" id="i-xp" name="xp" type="number" min="1" value="${it.xp}"></div><div class="grow"><label class="lbl" for="i-min">Cronômetro (min, 0 = sem)</label><input class="inp" id="i-min" name="min" type="number" min="0" value="${m.min}"></div></div>`
    : `<div class="row"><div class="grow"><label class="lbl" for="i-cat">Categoria</label><input class="inp" id="i-cat" name="cat" list="cats" value="${esc(it.cat)}"><datalist id="cats">${S.loja.cats.map((c) => `<option value="${esc(c)}">`).join('')}</datalist></div><div style="width:100px"><label class="lbl" for="i-nv">Nível</label><input class="inp" id="i-nv" name="nv" type="number" min="1" value="${it.nv}"></div></div>
      <label style="display:block;margin-top:10px;font-size:12.5px"><input type="checkbox" name="repeat" ${it.repeat ? 'checked' : ''}> recorrente (pode comprar várias vezes)</label>`}
    <div class="actions">${id ? `<div class="left"><button type="button" class="btn sm danger" data-act="del-item" data-kind="${kind}" data-id="${id}">APAGAR</button></div>` : ''}<button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">SALVAR</button></div></form>`);
}
function editHabits() {
  const row = (h) => `<div class="row hrow" style="margin-bottom:6px" data-id="${esc(h.id)}"><input class="inp" name="icon" value="${esc(h.icon)}" style="width:60px;text-align:center" aria-label="Ícone"><input class="inp grow" name="name" value="${esc(h.name)}" aria-label="Nome"><button type="button" class="icon-btn" data-act="hab-row-del" aria-label="Remover">×</button></div>`;
  openModal(`<form data-form="habits" autocomplete="off"><h2>hábitos</h2><p class="meta" style="margin:0 0 10px">O histórico fica guardado. NO PH, TREINO, SONO e CASA têm regras de buff/debuff ligadas a eles.</p>
    <div id="hab-rows">${S.core.habits.map(row).join('')}</div><button type="button" class="btn sm" data-act="hab-row-add">+ HÁBITO</button>
    <div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">SALVAR</button></div></form>`);
}
function editBoss(id) {
  const b = S.quests.bosses.find((x) => x.id === id), td = today(), paused = R.bossPaused(b);
  if (!b) return;
  const hp = R.bossHp(S, b), st = paused ? 'pause' : b.st === 'wait' ? 'wait' : b.st === 'done' ? 'done' : '';
  const blk = b.st !== 'done' && R.findBlock(S, b.block), p = blk ? R.parse(blk) : {};
  // v10.8 FICHA SIMPLES: situação, prazo e marcadores à vista; XP, janela, pausa e o "por quê" em ⚙ MAIS OPÇÕES
  openModal(`<form data-form="boss" data-id="${id}" autocomplete="off" class="mform">
    <div class="mhead"><span class="mtype">👹 boss</span><span class="mwhere" title="A vida (HP) é o que falta fazer no boss: cada subtarefa feita tira vida. Zerou, ele se resolve.">${hp?.total ? `HP ${fmtN(hp.left)}/${fmtN(hp.total)}` : 'quebre em subtarefas'}</span>
      <span class="chip xp" title="Resolver o boss vale isso + 1 ticket">${fmtN(b.xp)} XP</span></div>
    <input class="inp mtitle" id="bo-text" name="text" value="${esc(b.text)}" aria-label="Meta" autofocus>
    <div class="ficha">
    <label class="lbl">Situação</label><div class="pills">${b.st === 'done' ? pill('radio', 'st', 'done', true, '✓ RESOLVIDO', 'Já se resolveu') : ''}${pill('radio', 'st', '', st === '', '○ EM ABERTO', 'Na luta')}${pill('radio', 'st', 'wait', st === 'wait', '⏳ AGUARDANDO', 'Depende de outra pessoa')}${b.st !== 'done' ? pill('radio', 'st', 'pause', st === 'pause', '⏸ PAUSADO', `Pausa de até ${R.BOSS_PAUSE_MAX} dias: os prazos andam junto, sem custo, e ele volta sozinho`) : ''}</div>
    ${blk ? `<label class="lbl" for="bo-due">📅 Prazo final <span class="meta">· a cor do boss vem dele</span></label><div class="row"><input class="inp" type="date" id="bo-due" name="due" value="${blk.due || ''}" style="width:auto">${[['HOJE', td], ['+7', addDays(td, 7)], ['+30', addDays(td, 30)], ['SEM', '']].map(([n, d]) => `<button type="button" class="pill" data-act="due-quick" data-d="${d}"><span>${n}</span></button>`).join('')}</div>
    <label class="lbl">Marcadores <span class="meta">· toque pra ligar</span></label><div class="mkrow">${mkb('prio', !!blk.prio, '🐸', 'SAPO', 'O boss que importa agora')}${mkb('star', p.star, '⭐', 'CHATO', 'O boss que você vive adiando')}${mkb('home', p.home, '🛡', 'CASA', 'Casa e família')}${mkb('money', p.money, '$', 'DINHEIRO', 'Mexe com dinheiro: ganha o 💰 PAGAMENTOS')}${mkb('goal', p.goal, '🎯', 'META', 'Uma meta grande')}</div>` : ''}</div>
    ${blk ? waitBox(blk) : ''}
    ${b.st !== 'done' ? `<div class="pausef"><label class="lbl" for="bo-pause">⏸ volta em</label><input class="inp" type="date" id="bo-pause" name="pause" value="${paused ? b.pause : addDays(td, 7)}" min="${addDays(td, 1)}" max="${addDays(td, R.BOSS_PAUSE_MAX)}" style="width:auto"></div>` : ''}
    ${blk ? `<div class="row ficha-btns"><button type="button" class="btn sm" data-act="quebrar" data-id="${blk.id}" title="O PRIMO te ajuda a quebrar em marcos ⚔ e no próximo passo">🧩 QUEBRAR COM O PRIMO</button>${R.reviewed(blk) ? '<span class="chip rev">👁 REVISADO</span>' : `<button type="button" class="btn sm" data-act="review-block" data-id="${blk.id}">👁 MARCAR REVISADO</button>`}${S.quests.tasks.some((t) => t.block === blk.id && R.isOpen(t)) ? `<button type="button" class="btn sm" data-act="done-all" data-id="${blk.id}" title="Concluir todas as subtarefas">✓ CONCLUIR TUDO</button>` : ''}</div>` : ''}
    ${mais(b.why || b.fear ? '💡 tem o seu porquê' : '', `
    <label class="lbl" for="bo-xp">XP</label><input class="inp" id="bo-xp" name="xp" type="number" min="1" value="${b.xp}" style="width:120px">
    ${blk ? `<label class="lbl" for="bo-group">📦 Janela <span class="meta">· tirar dos BOSSES = vira um bloco comum</span></label><select class="inp" id="bo-group" name="group"><option value="bs" selected>👹 BOSSES</option>${Object.entries(R.GROUPS).filter(([g]) => g !== 'bs').map(([g, i]) => `<option value="${g}">${i.name}</option>`).join('')}${R.windows(S).map((w) => `<option value="win:${w.id}">▣ ${esc(w.name)}</option>`).join('')}</select>` : ''}
    ${R.neuroOn(S, 'why') ? `<label class="lbl" for="bo-why">💡 Por que isso importa pra mim?</label><textarea class="inp" id="bo-why" name="why" rows="2" maxlength="300" placeholder="opcional">${esc(b.why || '')}</textarea>
    <label class="lbl" for="bo-fear" title="Quando o boss ficar ${R.BOSS_IDLE_DAYS} dias parado, o PRIMO te lembra destas respostas">⚠ O que acontece se eu NÃO fizer?</label><textarea class="inp" id="bo-fear" name="fear" rows="2" maxlength="300" placeholder="opcional">${esc(b.fear || '')}</textarea>` : ''}`)}
    <div class="actions"><div class="left">${b.block ? `<button type="button" class="btn sm goto" data-act="jump-block" data-id="${b.block}" title="Fecha a janela, vai até ele nas MISSÕES e faz piscar">📍 IR ATÉ</button>` : ''}<button type="button" class="btn sm danger" data-act="del-boss" data-id="${id}">APAGAR</button></div><button type="button" class="btn" data-close>FECHAR</button><button class="btn pri">SALVAR</button></div></form>`);
}
function redemption() {
  const td = today(), done = S.marks.days[td]?.h?.rd === 'x';
  const opts = RD_OPTS; // v10.7: YOGA e ALONGAMENTO também valem (pedido do dono)
  openModal(`<h2>⚔ missão de redenção</h2><p class="muted">+${R.C.RD_XP} XP e cura ☠ envenenado e 🌫 neblina. Escolha a sua:</p>
    <div class="list">${opts.map((o) => `<button class="li" style="width:100%;text-align:left;border:0;background:none;cursor:var(--cur-hand,pointer)" data-act="rd-do" data-o="${esc(o)}"><span class="lt">⚔ ${esc(o)}</span><span class="chip xp">+${R.C.RD_XP}</span></button>`).join('')}</div>
    <div class="actions">${done ? '<button class="btn danger" data-act="rd-undo">DESFAZER A DE HOJE</button>' : ''}<button class="btn" data-close>FECHAR</button></div>`);
}
function tour(step = 0) {
  const steps = [
    ['bem-vindo ao gamify v2.', 'Igual à planilha, com as mesmas abas: QUESTS é a casa e o painel. De dia ele é papel; à noite vira acampamento com fogueira. O ♪ liga o lo-fi.'],
    ['quests.', 'Listas e BOSS em cima; BREAKDOWN, TRABALHO e CAPTAÇÕES embaixo. Toque no quadradinho pra concluir, no texto pra editar (prazo, cor, ! prioridade, 🔁 vai e volta). No PC dá pra arrastar tarefas.'],
    ['o primo.', 'O PRIMO é o centro do jogo: porco arquiteto, de chapéu de palha, que protege a BRASINHA (filhote de fênix) dos TRENS, os inimigos que nascem de cada tarefa. Ele reage ao que você faz, pede uma missão por dia e guarda os comandos no cartão dele.'],
    ['shop.', 'Compre ANTES de aproveitar: vai pra SACOLA; na hora, USAR liga o cronômetro. Fez sem comprar? Paga 50% a mais. Gold é a sua metade: o app pergunta quando entra.'],
    ['travou?', 'O botão SOS guia uma respiração de 1 minuto, escolhe o menor passo e acende 10 minutos de fogueira. Vale +5 XP de coragem.'],
  ];
  const [t, d] = steps[step];
  openModal(`<div style="text-align:center">${px(['fire', 'quests', 'fire', 'shop', 'sos'][step], 60)}<h2 style="margin-top:12px">${t}</h2><p class="muted">${d}</p><p class="px dim" style="font-size:8px">${step + 1}/${steps.length}</p>
    <div class="actions" style="justify-content:center">${step ? `<button class="btn" data-act="tour" data-s="${step - 1}">◄</button>` : ''}${step < steps.length - 1 ? `<button class="btn pri" data-act="tour" data-s="${step + 1}" autofocus>PRÓXIMO ►</button>` : '<button class="btn pri" data-close autofocus>JOGAR!</button>'}</div></div>`, { onClose: () => { try { localStorage.setItem('gamify-ui:tour', '1'); } catch { /* */ } } });
}

// ───────────────────────── SOS TRAVEI ─────────────────────────
let sosTimer = null;
function sos(taskId) {
  closeModal();
  clearInterval(sosTimer);
  const td = today();
  const t = taskId ? S.quests.tasks.find((x) => x.id === taskId) : null;
  // v10 (pedido do dono): o MENOR PASSO = os passos ↳ (mini-tarefas) das tarefas em aberto com prazo mais perto; sem passo nenhum, as menores tarefas
  const TT = (id) => S.quests.tasks.find((x) => x.id === id), dueOf = (x) => x.due || TT(x.parent)?.due || R.findBlock(S, x.block)?.due || '9';
  const passos = R.openTasks(S).filter((x) => x.st !== 'wait' && (x.parent || /^\s*(↳|>)/.test(x.text)) && (!x.parent || R.isOpen(TT(x.parent) || {}))).sort((a, b) => dueOf(a).localeCompare(dueOf(b))).slice(0, 5);
  const smallest = passos.length ? passos : R.openTasks(S).filter((x) => x.st !== 'wait').sort((a, b) => R.taskBaseXp(S, a) - R.taskBaseXp(S, b) || (a.due || '9').localeCompare(b.due || '9')).slice(0, 3);
  const m = openModal(`<div style="text-align:center" id="sos"><h2>🆘 travei.</h2><p class="muted">Não é falta de força de vontade: é o corpo em modo "congelar". Primeiro a gente desliga o alarme.</p>
    <div class="sos-ring" id="sos-ring">toque pra<br>começar</div><p class="px" id="sos-step" style="font-size:9px">3 suspiros fisiológicos</p>
    <div class="actions" style="justify-content:center"><button class="btn pri" id="sos-go">RESPIRAR</button><button class="btn ghost" id="sos-skip">PULAR</button></div></div>`, { onClose: () => clearInterval(sosTimer) });
  const ring = m.querySelector('#sos-ring'), stepEl = m.querySelector('#sos-step');
  const phase2 = () => {
    clearInterval(sosTimer);
    m.innerHTML = `<h2>o menor passo.</h2><p class="muted">${passos.length ? 'Os passinhos (↳) das tarefas com prazo mais perto. ' : ''}Escolha UMA coisa e combine só 10 minutos. Não precisa terminar.</p>
      <div class="list">${(t ? [t] : smallest).map((x) => `<button class="li" style="width:100%;text-align:left;border:0;background:none;cursor:var(--cur-hand,pointer)" data-act="sos-pick" data-id="${x.id}"><span class="lt">${esc(x.text.replace(/^\s*(↳|>)\s*/, '↳ '))}<small>${esc(x.parent && TT(x.parent) ? 'passo de: ' + TT(x.parent).text.replace(/\s*\(\d+\s*XP\)/i, '') : x.block ? R.findBlock(S, x.block)?.title : R.AREAS[x.area])}${dueOf(x) !== '9' ? ' · ' + fmtDM(dueOf(x)) : ''}</small></span><span class="chip">10 MIN</span></button>`).join('')}</div>
      ${R.neuroOn(S, 'pato') ? `<p class="meta" style="margin:10px 0 0">Nem sabe por onde começar? <a href="#" data-act="duck" data-id="${t?.id || ''}">🦆 explique pro PRIMO</a>: o que tentou, o que funcionou, o que não.</p>` : ''}
      <form data-form="sos-tiny" class="row" style="margin-top:10px"><input class="inp grow" name="text" placeholder="ou escreva um micro-passo (ex.: abrir o arquivo)" aria-label="Micro-passo"><button class="btn">OK</button></form>
      <div class="actions"><button class="btn" data-close>FECHAR</button></div>`;
  };
  let cycle = 0;
  const breathe = () => {
    const seq = [['inspira…', 1.15, 2000, 'breathIn'], ['…mais um pouco', 1.3, 1000, null], ['solta devagar', 0.85, 6000, 'breathOut']];
    let i = 0;
    const run = () => {
      if (!document.getElementById('sos')) return;
      if (i >= seq.length) { cycle++; if (cycle >= 3) return phase2(); i = 0; }
      const [label, sc, ms, snd] = seq[i++];
      ring.innerHTML = label; ring.style.transform = `scale(${sc})`; ring.style.transitionDuration = ms + 'ms';
      stepEl.textContent = `suspiro ${cycle + 1}/3`;
      if (snd) sfx(snd);
      sosTimer = setTimeout(run, ms);
    };
    run();
  };
  m.querySelector('#sos-go').onclick = breathe;
  ring.onclick = breathe;
  m.querySelector('#sos-skip').onclick = phase2;
  void td;
}
function sosTimerFor(text, taskId) {
  let left = 600;
  if (!ambienceOn() && prefs.on !== false) startAmbience();
  const m = openModal(`<div style="text-align:center"><h2>10 minutos na fogueira.</h2><p>${esc(text)}</p><div class="num" id="sos-clock" style="font-size:36px;margin:20px 0;color:var(--accent)">10:00</div>
    <div class="actions" style="justify-content:center"><button class="btn good" id="sos-done">CONSEGUI COMEÇAR</button><button class="btn" data-close>PARAR</button></div></div>`, { onClose: () => clearInterval(sosTimer) });
  clearInterval(sosTimer);
  sosTimer = setInterval(() => { left--; const c = m.querySelector('#sos-clock'); if (c) c.textContent = mmss(left * 1000); if (left <= 0) { clearInterval(sosTimer); sfx('bell'); toast('⏰ 10 minutos! Quer continuar? Já está andando.', 'good'); } }, 1000);
  m.querySelector('#sos-done').onclick = () => { clearInterval(sosTimer); closeModal(); const r = A.sosDone(taskId); toast(r === null ? 'Coragem registrada (o bônus de hoje já foi).' : '🆘 Coragem: +5 XP. Agora é só seguir.', 'good'); };
}

// ───────────────────────── IA: QUEBRAR META ─────────────────────────
async function askClaude(prompt) {
  const sample = typeof window.claude?.use === 'function' ? await window.claude.use('sample') : null;
  if (!sample) throw { code: 'not_granted' };
  if (typeof sample.json === 'function') return await sample.json(prompt, { modelTier: 'default' });
  const res = await sample(prompt, { modelTier: 'default' });
  const mm = String(res.text || '').match(/\{[\s\S]*\}/);
  return JSON.parse(mm ? mm[0] : res.text);
}
function aiBreakdown() {
  openModal(`<form data-form="ai" autocomplete="off"><h2>🤖 quebrar meta com IA</h2><p class="meta" style="margin:0">A IA devolve um bloco 🎯 com ⚔ mini-bosses (escritos como a vitória) e ↳ passos de até 2h. Você revisa antes de criar.</p>
    <label class="lbl" for="ai-goal">Meta</label><input class="inp" id="ai-goal" name="goal" placeholder="EX.: COMPRAR O APARTAMENTO EM POÇOS" required autofocus>
    <label class="lbl" for="ai-ctx">Contexto (opcional)</label><textarea class="inp" id="ai-ctx" name="ctx" rows="3" placeholder="prazo, quanto já tem, o que trava, quem está envolvido…"></textarea>
    <div id="ai-out"></div><div class="actions"><button type="button" class="btn" data-close>FECHAR</button><button class="btn pri" id="ai-go">GERAR PLANO</button></div></form>`, { wide: true });
}
async function runAi(form) {
  const goal = form.goal.value.trim(), ctx = form.ctx.value.trim(), out = form.querySelector('#ai-out'), go = form.querySelector('#ai-go');
  if (!goal) return;
  go.disabled = true;
  out.innerHTML = '<p class="px muted" style="font-size:8px">🤖 pensando…</p>';
  const ch = S.core.chapter || {};
  const prompt = `Você é a "BREAKDOWN MACHINE" de um app brasileiro de produtividade gamificada.
O jogador está no capítulo "${ch.title}" com a missão "${ch.mission}" (por quê: ${ch.why}).
META GRANDE: ${goal}
CONTEXTO: ${ctx || '(nenhum)'}
Regras: 3 a 5 mini-bosses (⚔) em ordem cronológica, cada um um marco verificável ESCRITO COMO A VITÓRIA (ex.: "SEI QUANTO POSSO FINANCIAR"). Cada mini-boss com 2 a 4 passos (↳) de até 2 horas, começando com verbo no infinitivo. Detalhe mais o primeiro. XP de 30 a 60. Tudo em MAIÚSCULAS, português do Brasil, até 60 caracteres por item.
Responda SOMENTE com JSON: {"title":"TÍTULO CURTO","minis":[{"text":"VITÓRIA","xp":30,"steps":["PASSO","PASSO"]}]}`;
  try {
    const r = await askClaude(prompt);
    const plan = { title: String(r.title || goal).toUpperCase().slice(0, 80), minis: (r.minis || []).slice(0, 6).map((x) => ({ text: String(x.text || '').toUpperCase().slice(0, 90), xp: Math.min(100, Math.max(10, +x.xp || 30)), steps: (x.steps || []).slice(0, 5).map((s) => String(s).toUpperCase().slice(0, 90)) })) };
    if (!plan.minis.length) throw new Error('vazio');
    out.innerHTML = `<div class="card" style="margin-top:12px"><h3 class="px" style="font-size:9px">🎯 ${esc(plan.title)}</h3><ul class="tasks" style="margin-top:8px">${plan.minis.map((x) => `<li class="task mini" style="grid-template-columns:1fr auto"><div class="txt">⚔ ${esc(x.text)}</div><span class="chip xp">${x.xp}</span></li>${x.steps.map((s) => `<li class="task step" style="grid-template-columns:1fr auto"><div class="txt">↳ ${esc(s)}</div><span class="chip xp">3</span></li>`).join('')}`).join('')}</ul>
      <div class="row" style="justify-content:flex-end;margin-top:10px"><button type="button" class="btn" id="ai-again">↻ OUTRA</button><button type="button" class="btn pri" id="ai-create">CRIAR NA BREAKDOWN</button></div></div>`;
    out.querySelector('#ai-create').onclick = () => { A.addGoalBlock(plan.title, plan.minis); closeModal(); location.hash = '#quests'; toast('🎯 Meta criada na BREAKDOWN MACHINE', 'good'); };
    out.querySelector('#ai-again').onclick = () => runAi(form);
  } catch (e) {
    out.innerHTML = `<p class="bad">${e?.code === 'not_granted' ? 'A IA só funciona com o app aberto pelo claude.ai (e com a permissão aceita).' : e?.code === 'rate_limited' ? 'Muitos pedidos seguidos. Espere um minuto.' : 'Não consegui gerar agora. Tente de novo.'}</p>`;
  }
  go.disabled = false;
}

// ───────────────────────── LOJA: baú misterioso ─────────────────────────
function mystery(ticket) {
  const r = A.buyMystery(ticket);
  if (r?.error) { sfx('error'); return toast(esc(r.error), 'bad'); }
  const m = R.itemMeta(r.prize);
  const md = openModal(`<div class="levelup"><div class="px muted" style="font-size:9px">BAÚ MISTERIOSO</div><div id="chest" style="margin:20px auto;width:120px;animation:shake .15s steps(2) 8">${px('chest', 120)}</div><div id="prize" style="visibility:hidden"><div style="font-size:48px">${m.icon}</div><h2>${esc(r.prize.name)}</h2><p class="muted">${m.rarity.name} · foi pra MOCHILA</p></div><div class="actions" style="justify-content:center"><button class="btn pri" data-close>VALEU!</button></div></div>`);
  sfx('chest');
  setTimeout(() => { const p = md.querySelector('#prize'); if (p) { p.style.visibility = 'visible'; md.querySelector('#chest').style.opacity = '.4'; confetti(80); } }, 1300);
}

// ───────────────────────── CLIQUES ─────────────────────────
const at = (e) => ({ x: e.clientX || innerWidth / 2, y: e.clientY || innerHeight / 2 });
const goldByKey = (k) => [...R.goldPrompts(S)].find((p) => p.key === k);
/** v5.16: abre o que estiver recolhido (janela, bloco, lista) pra o item aparecer */
function openUp(keys) { for (const k of keys) if (k && isCollapsed(k)) toggleCollapse(k); }
/** rola até o elemento e faz ele brilhar (com a cor do que ele é: urgente, aguardando…) */
function glow(sel, tries = 0) {
  // v9.1: espera a tela nova aparecer (trocar de aba redesenha depois); tenta por até ~2 s
  setTimeout(() => { const el = [].concat(sel).map((x) => document.querySelector(x)).find(Boolean); if (!el) { if (tries < 12) glow(sel, tries + 1); return; } el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.remove('glow'); void el.offsetWidth; el.classList.add('glow'); setTimeout(() => el.classList.remove('glow'), 5200); }, tries ? 160 : 90);
}
/** v9.0 (pedido do dono): tocar num ritual (fila de prazos, busca, moscas) leva até ele no SURVIVAL, como acontece com os blocos */
function jumpRit(id) {
  closeModal();
  openUp(['c:survival:rituais']);
  if (route() !== 'survival') location.hash = '#survival'; else render();
  setTimeout(() => glow(`[data-rit="${CSS.escape(id)}"]`), 250);
}
function jump(id) {
  const t = S.quests.tasks.find((x) => x.id === id);
  if (!t) return;
  const b = t.block && R.findBlock(S, t.block);
  if (!R.isOpen(t) || b?.color === 'black') ui.showDone = true;
  closeModal(); ui.mm = false;
  // v9.1 (pedido do dono): abre TUDO no caminho (a lista da cor dela, o bloco, o boss) e a janela certa, depois pisca a tarefa
  const bo = b && S.quests.bosses.find((x) => x.block === b.id);
  openUp(b ? ['b:' + b.id, 'g:' + b.group, 'g:bs', bo && 'b:' + b.id] : ['l:' + R.corOf(S, t)]);
  if (t.color === 'black' || b?.color === 'black') ui.showStalled = true;
  ui.qtab = b ? tabOfBlock(b) : 'listas';
  if (route() !== 'quests') location.hash = '#quests'; else render();
  glow([`.board :is(.list-card, .block) li.task[data-id="${id}"]`, `.board li.task[data-id="${id}"]`]);
}
const norm = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function findHits(q) {
  const n = norm(q).trim(); if (n.length < 2) return [];
  const out = [];
  for (const t of S.quests.tasks) if (R.isOpen(t) && norm(t.text).includes(n)) out.push({ k: 'task', id: t.id, text: t.text.replace(/\s*\(\d+\s*XP\)/i, ''), sub: t.block ? R.findBlock(S, t.block)?.title || '' : R.COR_NAMES[R.corOf(S, t)] || '', due: t.due });
  for (const b of S.quests.blocks) if (b.st !== 'done' && norm(b.title).includes(n)) out.push({ k: 'block', id: b.id, text: '▣ ' + b.title, sub: R.winOf(S, b)?.name || R.GROUPS[b.group]?.short || 'bloco', due: b.due });
  for (const r of S.core.rituals || []) if (norm(r.name).includes(n)) out.push({ k: 'rit', id: r.id, text: '🔁 ' + r.name, sub: 'ritual', due: null });
  return out.sort((a, z) => (a.due || '9').localeCompare(z.due || '9')).slice(0, 14);
}
function openFind() {
  const m = openModal(`<div class="find"><h2>🔍 ir direto pra…</h2><input class="inp" id="find-q" placeholder="digite parte do nome (tarefa, bloco, boss ou ritual)" autofocus data-kbd autocomplete="off"><div class="list" id="find-r"><div class="empty">digite pelo menos 2 letras</div></div>
    <p class="meta" style="margin:6px 0 0">Enter vai pro primeiro · Ctrl+K abre de qualquer aba</p></div>`);
  const q = m.querySelector('#find-q'), box = m.querySelector('#find-r');
  const draw = () => { const h = findHits(q.value); box.innerHTML = h.map((x) => `<button class="li rv-opt" data-act="find-go" data-k="${x.k}" data-id="${x.id}"><span class="lt">${esc(x.text)}<small>${esc(x.sub)}${x.due ? ' · ' + fmtDM(x.due) : ''}</small></span></button>`).join('') || `<div class="empty">${q.value.trim().length < 2 ? 'digite pelo menos 2 letras' : 'nada com esse nome'}</div>`; };
  q.addEventListener('input', draw);
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); box.querySelector('[data-act="find-go"]')?.click(); } });
}
function jumpBlock(bid) {
  const b = S.quests.blocks.find((x) => x.id === bid);
  if (!b) return;
  closeModal();
  openUp(['b:' + b.id, 'g:' + b.group, 'g:bs']);
  if (b.st === 'done') ui.showDone = true; if (b.color === 'black') ui.showStalled = true;
  ui.qtab = tabOfBlock(b);
  if (route() !== 'quests') location.hash = '#quests'; else render();
  glow(`[data-drop-block="${bid}"]`);
}
let lastCheck = null, lastBoxes = []; // v7.1: a última tarefa clicada e a ordem da tela naquela hora (pro Shift + clique)
const ACTIONS = {
  toggle: (d, e) => {
    // v10.7 (pedido do dono): Shift + clique SELECIONA o intervalo (da última clicada até esta), igual arquivo no Windows; não conclui mais.
    // Ctrl/⌘ + clique põe ou tira uma da seleção. Com a seleção, a barra de baixo (selecao.js) conclui, move, vira passo ou bloco.
    const prev = lastCheck, boxes = lastBoxes.length ? lastBoxes : [];
    lastCheck = d.id; lastBoxes = [...$main.querySelectorAll('li.task .check[data-act="toggle"]')].map((c) => c.dataset.id);
    if (e?.shiftKey) { selRange(prev && prev !== d.id ? prev : d.id, d.id, prev && prev !== d.id ? boxes : [d.id]); return; }
    if (e?.ctrlKey || e?.metaKey) { selToggle(d.id); sfx('pick'); return; }
    const r = A.toggleDone(d.id, at(e)); if (r?.error) { sfx('error'); toast(esc(r.error), 'bad'); }
  },
  // v7.1: menu ≡ do QUESTS
  qsort: (d) => { const tab = $main.querySelector('.qbar .seg button.on')?.dataset.tab || 'listas'; qsortOf(ui, tab); ui.qsort[tab] = ui.qsort[tab] === d.v ? '' : d.v; try { localStorage.setItem('gamify-ui:qsort', JSON.stringify(ui.qsort)); } catch { /* */ } sfx('tab'); render(); },

  'edit-task': (d) => editTask(d.id),
  'set-status': (d) => { A.setStatus(d.id, d.st); closeModal(); },
  'due-quick': (d, e, el) => { el.closest('form').due.value = d.d; },
  'move-task': (d) => A.moveTask(d.id, +d.dir),
  'modelo-use': (d) => { const r = A.useModelo(d.id, d.m); if (r?.error) { toast(esc(r.error), 'bad'); return; } sfx('ready'); const t = S.quests.tasks.find((x) => x.id === d.id); closeModal(); if (t) stepPrompt(t); },
  'modelo-del': async (d) => { const m = (S.core.modelos || []).find((x) => x.id === d.m); if (!m || !(await ask('Apagar o modelo?', `"${esc(m.name)}" (${m.passos.length} passos). As tarefas que já usaram ele não mudam.`, 'APAGAR', true))) return; A.delModelo(d.m); const t = S.quests.tasks.find((x) => x.id === d.id); if (t) stepPrompt(t); },
  'modelo-save': (d) => {
    const t = S.quests.tasks.find((x) => x.id === d.id); if (!t) return;
    const passos = A.descendants(t).filter((x) => x.st !== 'cancel').map((x) => x.text.replace(/^\s*(↳|>)+\s*/, ''));
    openModal(`<form data-form="modelo-save" data-id="${t.id}" autocomplete="off"><h2>💾 Guardar como modelo</h2><p class="meta" style="margin:0 0 6px">${passos.map((x) => `↳ ${esc(x)}`).join('<br>')}</p><label class="lbl" for="md-name">Nome do modelo</label><input class="inp" id="md-name" name="name" required maxlength="40" placeholder="ex.: VIAGEM, MUDANÇA, OBRA NOVA" value="${esc(t.text.replace(/^\s*(↳|>)\s*/, '').replace(/[⭐🛡💰🐸]/g, '').trim().slice(0, 30))}"><div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">GUARDAR</button></div></form>`);
  },
  'add-step': (d) => { const t = S.quests.tasks.find((x) => x.id === d.id); closeModal(); stepPrompt(t); },
  'del-task': async (d) => { closeModal(); if (await ask('Apagar tarefa?', 'Ela some de vez (e os passos ↳ dela também).', 'APAGAR', true, quem('megg', 1, 'Apagar é pra sempre, viu? Se não vale mais, CANCELAR deixa registrado.'))) A.deleteTask(d.id); },
  'cycle-back': (d) => { // v10.7 (pedido do dono): VOLTOU = escolhe o prazo novo, de graça
    const td = today(), t = S.quests.tasks.find((x) => x.id === d.id); if (!t) return;
    const nextMon = addDays(td, ((8 - weekday(td)) % 7) || 7);
    openModal(`<form data-form="cycle-back" data-id="${t.id}" autocomplete="off"><h2>↩ voltou: ${(t.rounds || []).length + 1}ª rodada</h2><p class="muted">${esc(t.text.replace(/\s*\(\d+\s*XP\)/i, ''))}</p><p class="meta">Prazo novo <b>grátis</b>: não conta como adiamento (sem mosca, sem custo).</p>
      <div class="row" style="gap:6px;flex-wrap:wrap"><input class="inp" type="date" name="due" value="${addDays(td, 2)}" min="${td}" style="width:auto" aria-label="Prazo novo">${[['HOJE', td], ['AMANHÃ', addDays(td, 1)], ['+3', addDays(td, 3)], ['PRÓX. SEG', nextMon]].map(([n, x]) => `<button type="button" class="pill" data-act="due-quick" data-d="${x}"><span>${n}</span></button>`).join('')}</div>
      <div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">↩ VOLTOU</button></div></form>`);
  },
  'cycle-ok': (d) => { A.cycleApprove(d.id); sfx('level'); confetti(50); },
  prio: (d) => { const t = S.quests.tasks.find((x) => x.id === d.id); A.updateTask(d.id, { prio: !t.prio }); },
  sort: (d) => { if (d.area) { (ui.lsort ||= {})[d.area] = ui.lsort[d.area] === 'win' ? 'date' : 'win'; toast(ui.lsort[d.area] === 'win' ? '⇅ Agrupado por janela (toque de novo: por data).' : '⇅ Por data.'); render(); } else A.sortContainer({ area: d.area, block: d.block }); sfx('tab'); },
  jump: (d) => { if (ui.mm) ui.mm = false; jump(d.id); },
  'cancel-block': async (d) => { const b = S.quests.blocks.find((x) => x.id === d.id), n = S.quests.tasks.filter((t) => t.block === d.id && R.isOpen(t)).length;
    if (b && await ask('Cancelar o bloco?', `"${R.blockName(b)}" fecha sem XP${n ? ` e as ${n} tarefa(s) abertas dele viram canceladas` : ''}. Vai pro ARQUIVO como cancelado. Dá pra desfazer com ↩.`, '✕ CANCELAR O BLOCO', true, quem('boi-nilton', 4, 'Parar a obra? Fica registrado que foi decisão, não esquecimento.'), 'VOLTAR')) { A.cancelBlock(d.id); sfx('tab'); } },
  'done-all': async (d) => { const b = S.quests.blocks.find((x) => x.id === d.id), n = S.quests.tasks.filter((t) => t.block === d.id && R.isOpen(t)).length;
    if (b && n && await ask('Concluir tudo?', `Marca as ${n} tarefa(s) abertas de "${b.title}" como feitas (dá pra desfazer com ↩).`, 'CONCLUIR TUDO')) A.doneAll(d.id); },
  'jump-block': (d) => jumpBlock(d.id),
  'wboss-pick': () => { // v10.14 BOSS DA SEMANA: escolher UM bloco (qualquer janela, BOSSES inclusive)
    const sunday = new Date().getDay() === 0, ws = weekStart(sunday ? addDays(today(), 1) : today()), cur = S.core.wboss?.[ws];
    const blocks = S.quests.blocks.filter((b) => b.st !== 'done' && b.color !== 'black').sort((a, b) => (b.id === cur) - (a.id === cur) || (b.group === 'bs') - (a.group === 'bs') || (a.due || '9').localeCompare(b.due || '9'));
    const win = (b) => R.winOf(S, b)?.name || R.GROUPS[b.group]?.name || '';
    openModal(`${quem('primo', 2, 'Um só, primo. O que derrubar esse, a semana já valeu.')}<h2>👹 boss da ${sunday ? 'próxima semana' : 'semana'}</h2>
      <p class="meta">As tarefas dele valem x${String(R.WBOSS_MULT).replace('.', ',')} até domingo. Fechar o bloco na semana = +${R.WBOSS_XP} XP e +1 🎟.</p>
      <input class="inp" data-v4filter=".wb-list" placeholder="🔍 buscar bloco…" aria-label="Buscar bloco" style="margin-bottom:8px">
      <div class="list wb-list" style="max-height:52vh;overflow:auto">${blocks.map((b) => { const n = S.quests.tasks.filter((t) => t.block === b.id && R.isOpen(t)).length; return `<button type="button" class="li ${b.id === cur ? 'on' : ''}" data-act="wboss-set" data-id="${b.id}" data-ws="${ws}"><div class="lt">${b.group === 'bs' ? '👹' : '◆'} ${esc(R.blockName(b))}<small>${esc(win(b))} · ${n} em aberto${b.due ? ` · prazo ${fmtDM(b.due)}` : ''}</small></div>${b.id === cur ? '<span class="chip ok">✓</span>' : ''}</button>`; }).join('') || '<div class="empty">nenhum bloco aberto</div>'}</div>
      <div class="actions">${cur ? `<button type="button" class="btn" data-act="wboss-set" data-id="" data-ws="${ws}">TIRAR</button>` : ''}<button type="button" class="btn pri" data-close>FECHAR</button></div>`, { wide: true });
  },
  'wboss-set': (d) => { closeModal(); A.setWeekBoss(d.id, d.ws); sfx(d.id ? 'level' : 'tab'); },
  // v10.11 (pedido do dono): desfazer um passo
  unnest: (d) => { closeModal(); const r = A.unnestTask(d.id); if (r?.error) { toast(esc(r.error), 'bad'); sfx('error'); return; } sfx('drop'); toast('↰ Virou tarefa normal (↩ desfaz).'); },
  // v10.11 (pedido do dono): adiar SEM DATA num botão claro; passa pelo setDue (custo, mosca e 1º passo, igual a qualquer adiamento)
  'adiar-sem': async (d) => { closeModal(); if (await setDue(d.id, '', { reopen: () => ACTIONS['edit-task']({ id: d.id }) })) toast('⏸ Ficou sem data. Ela mora na lista SEM DATA até você decidir.'); },
  'jump-rit': (d) => jumpRit(d.id),
  'album-trade': () => { if (!A.albumTrade()) { sfx('error'); toast('Ainda não tem repetidas suficientes pra trocar.', 'bad'); } },
  // v10.12 🃏 abre o ÁLBUM (banner no topo das CONQUISTAS)
  'conq-ver': (d) => { const c = conqCatOf(d.k); if (c && isCollapsed('c:conq:' + c)) toggleCollapse('c:conq:' + c); if (location.hash !== '#conquistas') location.hash = '#conquistas'; else render(); setTimeout(() => glow(`[data-ach="${CSS.escape(d.k)}"]`), 450); },
  'stk-zoom': (d) => stickerZoom(d.s),
  'album-open': () => { document.querySelector('.stk-drop')?.remove(); if (isCollapsed('c:conq:album')) toggleCollapse('c:conq:album'); if (location.hash !== '#conquistas') location.hash = '#conquistas'; else render(); setTimeout(() => document.getElementById('v-conq-album')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350); },
  // v9.4 (H2): a linha única de escrever da TODAS abre o anotar rápido já com o texto (pergunta cor, dia e assunto)

  voz: (d) => { voz(d.k); const f = FALAS[d.k]; if (f) toast(`<b>${esc(NOMES[d.k] || '')}:</b> ${esc(f[Math.floor(Math.random() * f.length)])}`); }, // v9.0: tocar num personagem = a voz e uma fala dele
  'edit-block': (d) => editBlock(d.id),
  'move-block': (d) => A.moveBlock(d.id, +d.dir),
  'del-block': async (d) => { closeModal(); if (await ask('Apagar bloco inteiro?', 'O bloco e todas as subtarefas somem de vez.', 'APAGAR', true, quem('boi-nilton', 4, 'Derrubar a obra inteira? Pensa bem antes, sô.'))) A.deleteBlock(d.id); },
  'boss-toggle': (d, e) => A.toggleBoss(d.id, at(e)),
  'edit-boss': (d) => editBoss(d.id),
  'del-boss': async (d) => { closeModal(); if (await ask('Apagar boss?', 'Essa meta some da lista.', 'APAGAR', true)) A.deleteBoss(d.id); },
  habit: (d, e) => { A.cycleHabit(d.d, d.h, at(e)); sfx('habit'); if (Math.random() < 0.3) primoReact('habito_feito'); },
  redemption: () => redemption(),
  'rd-do': (d) => { closeModal(); if (S.marks.days[today()]?.h?.rd !== 'x') { A.setHabit(today(), 'rd', 'x'); toast(`⚔ Redenção: ${esc(d.o)}. +${R.C.RD_XP} XP e debuffs curados.`, 'good'); } else toast('A redenção de hoje já foi feita.'); },
  'rd-undo': () => { closeModal(); A.setHabit(today(), 'rd', ''); },
  'rest-day': async () => { if (await ask('Dia de descanso?', 'Doença ou dia ruim: todos os hábitos de HOJE viram folga (–), sem punição. Dia ruim passa: hoje só o essencial, nada de decisão grande, longe de notícias e álcool; um treino leve ou um chá ajudam, e dormir cedo resolve muito. Vai ficar fora mais dias? Use o botão ✈ VIAGEM.', 'DESCANSAR')) A.restDay(today()); },
  hweek: (d) => { ui.hweek = Math.min(0, (ui.hweek || 0) + +d.dir); render(); },
  'tl-week': (d) => { ui.tlWeek = +d.dir === 0 ? 0 : (ui.tlWeek || 0) + +d.dir; render(); },
  'ag-filter': (d) => { ui.agB = d.b; render(); },
  'ritual-done': (d, e) => { A.ritualDone(d.id, at(e)); },
  'rit-step': (d) => { A.ritualStep(d.id, d.s); sfx('tab'); }, // v10.13: passos do ritual
  'rit-steps': (d) => { toggleRitSteps(d.id); sfx('tab'); render(); },
  'ritual-undo': (d) => A.ritualUndo(d.id),
  'edit-ritual': (d) => editRitual(d.id),
  'ritual-plan': (d) => {
    const r = S.core.rituals.find((x) => x.id === d.id);
    if (!r) return;
    const td = today(), sat = addDays(td, ((6 - weekday(td) + 7) % 7) || 7), sun = addDays(td, ((7 - weekday(td)) % 7) || 7), cur = R.ritualPlan(r) || '';
    openModal(`<form data-form="ritual-plan" data-id="${r.id}" autocomplete="off"><h2>📅 quando vou fazer</h2><p class="muted">${esc(r.name)} · o aviso automático seria ${fmtDM(R.ritualNext(r, td))}. Marque o dia que você quer; ele aparece na AGENDA e vale até você fazer.</p>
      <div class="row"><input class="inp" type="date" name="plan" value="${cur}" min="${td}" style="width:auto" autofocus>${[['HOJE', td], ['AMANHÃ', addDays(td, 1)], ['SÁBADO', sat], ['DOMINGO', sun], ['LIMPAR', '']].map(([n, v]) => `<button type="button" class="btn sm ghost" data-act="plan-quick" data-d="${v}">${n}</button>`).join('')}</div>
      <div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">MARCAR</button></div></form>`);
  },
  'plan-quick': (d, e, el) => { el.closest('form').plan.value = d.d; },
  'review-block': (d) => { A.reviewBlock(d.id); sfx('tab'); },
  'review-list': (d) => { A.reviewList(d.k); sfx('tab'); },
  'curfew-skip': () => { curfewSkip(); render(); },
  'curfew-pay': () => { A.payCurfew(); sfx('buy'); render(); },
  'boa-noite': () => { sfx('tab'); toast('😴 Boa noite! Amanhã o jogo continua.', 'good'); setTimeout(() => { try { window.close(); } catch { /* */ } }, 900); },
  'pin-block': (d) => { toast(togglePin(d.id) ? '📌 Virou post-it: ele acompanha você em todas as abas.' : '📌 Post-it guardado.'); render(); sfx('tab'); },
  fullscreen: () => { try { if (document.fullscreenElement) { navigator.keyboard?.unlock?.(); document.exitFullscreen(); } else document.documentElement.requestFullscreen().then(() => navigator.keyboard?.lock?.(['Escape'])).catch(() => {}); } /* v9.1: Esc fecha só a janela; sair da tela cheia é no botão (no Chrome; segurar Esc ainda sai) */ catch { toast('Este navegador não deixou abrir em tela cheia.', 'bad'); } },
  'win-new': () => windowModal(),
  'win-edit': (d) => windowModal(d.id),
  'win-del': async (d) => {
    const g = d.id?.startsWith('g:') ? d.id.slice(2) : null, w = !g && R.windows(S).find((x) => x.id === d.id);
    if (!g && !w) return;
    const dest = document.querySelector('#w-dest')?.value || '', nome = g ? R.GROUPS[g].short : w.name;
    const destNome = dest.startsWith('w:') ? R.windows(S).find((x) => 'w:' + x.id === dest)?.name : R.GROUPS[dest.slice(2)]?.short;
    closeModal();
    if (!await ask(`Apagar a janela ${nome}?`, `Os blocos dela não são apagados: vão pra ${destNome || 'outra janela'}.${g ? ' Dá pra trazer a janela de volta no ＋.' : ''}`, 'APAGAR', true)) return;
    const r = g ? A.hideGroup(g, dest) : A.deleteWindow(w.id, dest);
    if (r?.error) { toast(esc(r.error), 'bad'); return; }
    ui.qtab = dest.startsWith('g:') ? dest.slice(2) : dest || ''; render();
  },
  'win-back': (d) => { A.showGroup(d.g); closeModal(); ui.qtab = d.g; sfx('tab'); render(); },
  'del-ritual': async (d) => { closeModal(); if (await ask('Apagar ritual?', 'O histórico de XP continua valendo.', 'APAGAR', true)) A.deleteRitual(d.id); },
  'edit-habits': () => editHabits(),
  'hab-row-add': (d, e, el) => { el.closest('form').querySelector('#hab-rows').insertAdjacentHTML('beforeend', '<div class="row hrow" style="margin-bottom:6px" data-id=""><input class="inp" name="icon" value="⭐" style="width:60px;text-align:center" aria-label="Ícone"><input class="inp grow" name="name" placeholder="NOVO HÁBITO" aria-label="Nome"><button type="button" class="icon-btn" data-act="hab-row-del" aria-label="Remover">×</button></div>'); },
  'hab-row-del': (d, e, el) => el.closest('.hrow').remove(),
  ltab: (d) => { ui.ltab = d.tab; render(); sfx('tab'); },
  fcat: (d) => { ui.fcat = d.cat; render(); },
  fsort: (d) => { const f = ui.filtro; if (f.sort === d.k) f.dir *= -1; else { f.sort = d.k; f.dir = 1; } render(); },
  fpick: (d) => { const f = (ui.filtro ||= { q: '', cat: '', bucket: '', status: '', type: '', who: '', sort: 'date', dir: 1 }); f[d.k] = f[d.k] === d.v ? '' : d.v; if (d.go && isCollapsed('c:agenda:filtro')) toggleCollapse('c:agenda:filtro'); sfx('tab'); render(); if (d.go) setTimeout(() => document.getElementById('filtro-v')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); }, // quadrinho liga/desliga o filtro (na AGENDA, rola até a tabela)
  fclear: () => { Object.assign(ui.filtro, { q: '', cat: '', bucket: '', status: '', type: '', who: '' }); sfx('tab'); render(); },
  cq: (d) => { ui.cq = ui.cq === d.v ? 'todas' : d.v; sfx('tab'); render(); }, // v6.4: tocar de novo no escolhido volta pro padrão // v5.16: filtro das CONQUISTAS
  'perks-go': (d) => perksGo(d.i),
  'new-chapter': () => {
    const ch = S.core.chapter || {};
    openModal(`<form data-form="new-chapter" autocomplete="off" class="mform"><div class="mhead"><span class="mtype">🌅 novo capítulo</span><span class="mwhere">capítulo ${(+ch.n || 1) + 1}</span></div>
      <p class="muted">Recomeçar numa data marcante funciona (é o "efeito do recomeço"). O capítulo atual vira uma carta guardada, com tudo o que você fez.</p>
      <label class="lbl" for="nc-t">Título do capítulo</label><input class="inp mtitle" id="nc-t" name="title" required autofocus placeholder="ex.: FAZENDO DIREITO">
      <label class="lbl" for="nc-m">A missão (uma só)</label><input class="inp" id="nc-m" name="mission" value="${esc(ch.mission || '')}">
      <label class="pill" style="margin-top:14px" title="Gold, compras da loja, conquistas e histórico ficam"><input type="checkbox" name="reset" checked><span>↺ recomeçar XP, nível e tickets do zero</span></label>
      <div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">COMEÇAR</button></div></form>`);
  },
  // v5.16 (2E) FOCO AGORA: concluir, pular pra outra sugestão, ir até a tarefa
  'focus-skip': (d) => { (ui.focusSkip ||= []).push(d.id); sfx('tab'); render(); },
  'focus-reset': () => { ui.focusSkip = []; sfx('tab'); render(); },
  'rot-chip-del': (d) => { const l = [...(S.core.routine?.[d.k] || [])]; l.splice(+d.i, 1); A.setRoutineList(d.k, l); sfx('tab'); },
  credits: () => openModal(`<h2>ⓘ créditos</h2><p class="muted">PRIMO, rostos, BRASINHA, cenários e ícone: arte gerada por IA com direção do autor do app.</p>
    <p class="muted">Porquinho clássico em pixel: "Free Pets Pack" por <a href="https://frakassets.itch.io/free-pets-pack" target="_blank" rel="noopener">Frakassets</a> (CC BY 4.0). Ícones da loja: Kenney (CC0). Fogueira: "Fireplace sound loop" (CC0). Lo-fi: gerado no aparelho. Fontes: Press Start 2P e Roboto Mono (licença aberta).</p>
    <div class="actions"><button class="btn" data-close>FECHAR</button></div>`),
  'toggle-done': () => { ui.showDone = !ui.showDone; render(); },
  'toggle-stalled': () => { ui.showStalled = !ui.showStalled; try { localStorage.setItem('gamify-ui:stalled', ui.showStalled ? '1' : '0'); } catch { /* */ } render(); sfx('tab'); },
  // v7.5: presets do PERKS
  'preset-apply': async (d) => { if (await ask(`Usar o preset ${d.n}?`, 'Os ajustes de PERKS viram os desse preset (seus horários ficam). O ↩ desfaz.', 'USAR')) { const r = A.applyPreset(d.n); if (r?.error) toast(esc(r.error), 'bad'); else sfx('tab'); } },
  'preset-del': async (d) => { if (await ask(`Apagar o preset ${d.n}?`, 'Os ajustes de agora não mudam.', 'APAGAR', true)) A.deletePreset(d.n); },
  'settings-reset': async () => { if (await ask('Voltar ao padrão?', 'Todos os ajustes de PERKS voltam ao padrão do app. Seus horários (acordar, dormir, comer) ficam. Dica: salve antes um preset com o jeito atual. O ↩ desfaz.', 'VOLTAR AO PADRÃO', true)) { A.resetSettings(); sfx('tab'); } },
  'collapse-tab': () => { const keys = tabKeys(), close = keys.some((k) => !isCollapsed(k)); for (const k of keys) if (isCollapsed(k) !== close) toggleCollapse(k); render(); sfx('swish'); },
  'collapse-all': () => {
    const keys = [...new Set([...$main.querySelectorAll('.board [data-act="collapse"][data-k]')].map((x) => x.dataset.k).filter((k) => /^([bl]:|c:quests:)/.test(k)))]; // v6.4: inclui MISSÕES e BOSS DO CAPÍTULO
    const close = keys.some((k) => !isCollapsed(k));
    for (const k of keys) if (isCollapsed(k) !== close) toggleCollapse(k);
    render(); sfx('swish');
  },
  'arq-more': () => { ui.arqLimit = (ui.arqLimit || 80) + 100; render(); },
  'arq-st': (d) => { ui.arqF.st = ui.arqF.st === d.v ? '' : d.v; sfx('tab'); render(); },
  'archive-now': async () => {
    // v9.0 (pedido do dono): a pergunta já diz QUANTAS coisas vão pro ARQUIVO
    const p = A.archivePreview(), n = p.tasks + p.canceled + p.blocks;
    if (!n) { toast('🔄 Nada pra arquivar: o quadro já está em dia.'); return; }
    const parts = [p.tasks && `${p.tasks} tarefa${p.tasks > 1 ? 's' : ''} feita${p.tasks > 1 ? 's' : ''}`, p.canceled && `${p.canceled} cancelada${p.canceled > 1 ? 's' : ''}`, p.blocks && `${p.blocks} bloco${p.blocks > 1 ? 's' : ''} fechado${p.blocks > 1 ? 's' : ''}${p.inBlocks ? ` (com ${p.inBlocks} subtarefa${p.inBlocks > 1 ? 's' : ''})` : ''}`].filter(Boolean);
    if (await ask(`Arquivar ${n} item${n > 1 ? 'ns' : ''}?`, `Vão pro ARQUIVO: ${parts.join(', ')}. O XP continua valendo.`, `ARQUIVAR ${n}`, false, quem('cajulina', 4, 'Feito vai pro CARTÓRIO, bem guardadinho. Carimbo na mão.'))) A.archiveNow();
  },
  distribute: () => distribute(),
  'undo-plan': () => A.undoPlan(),
  'day-status': (d) => {
    const st = R.dayStatus(S, d.d);
    const rows = st.list.filter((x) => x.key !== 'sabado').map((x) => `<div class="li"><div class="lt">${x.icon} <b>${esc(x.name)}</b> <span class="chip ${x.kind === 'buff' ? 'soon' : 'late'}">${x.kind === 'buff' ? 'BUFF' : 'DEBUFF'}</span><small style="white-space:normal">${esc(x.desc || '')}${x.cure ? ' · Cura: ' + esc(x.cure) : ''}</small></div></div>`).join('');
    openModal(`<h2>🎭 status de ${fmtDM(d.d)}</h2><div class="list">${rows || '<div class="empty">Nenhum buff nem debuff nesse dia.</div>'}</div><div class="actions"><button class="btn pri" data-close>FECHAR</button></div>`);
  },
  explain: (d) => {
    const st = R.dayStatus(S, today());
    const x = d.k === 'event' ? { icon: '🎲', name: 'EVENTO DO DIA: ' + st.event.name, desc: st.event.desc, cure: 'Muda todo dia à meia-noite.' } : R.STATUS_INFO[d.k];
    openModal(`<h2>${x.icon} ${esc(x.name)}</h2><p>${esc(x.desc)}</p>${x.cure ? `<p class="muted">Cura: ${esc(x.cure)}</p>` : ''}<div class="actions"><button class="btn pri" data-close autofocus>OK</button></div>`);
  },
  buy: (d, e) => { const r = A.buyTaverna(d.id, false, at(e)); if (r?.error) { sfx('error'); toast(esc(r.error), 'bad'); } },
  // v8.8 (pedido do dono): USAR AGORA = compra e já começa a usar (sem passar pela SACOLA)
  'buy-now': (d, e) => { const r = A.buyTaverna(d.id, false, at(e)); if (r?.error) { sfx('error'); toast(esc(r.error), 'bad'); return; } const p = [...S.loja.purchases].reverse().find((x) => x.itemId === d.id && x.status === 'bag'); if (p) A.useItem(p.id); },
  'buy-ticket': (d, e) => { const r = A.buyTaverna(d.id, true, at(e)); if (r?.error) { sfx('error'); toast(esc(r.error), 'bad'); } },
  confess: async (d) => { const it = S.loja.taverna.find((x) => x.id === d.id); if (await ask('Fiz sem comprar…', `${it.name} sai por ${Math.round((R.tavernaPrice(S, it) * R.DEBT_MULT) / 5) * 5} XP (x${String(R.DEBT_MULT).replace('.', ',')}). Da próxima vez, compre antes.`, 'PAGAR A DÍVIDA', true)) A.confessItem(d.id); },
  'shop-goal': (d) => A.setShopGoal(d.id),
  'use-item': (d) => A.useItem(d.id),
  'finish-item': (d) => A.finishItem(d.id),
  'goto-bag': () => { ui.ltab = 'mochila'; location.hash = '#shop'; render(); },
  mystery: () => mystery(false),
  'mystery-ticket': () => mystery(true),
  forge: (d) => { const it = S.loja.ferreiro.find((x) => x.id === d.id); openModal(`<form data-form="forge" data-id="${d.id}"><h2>⚒ ${esc(it.name)}</h2><p class="muted">Custa <b class="acc">${R.ferreiroXp(it)} XP</b> + o gold (dinheiro real) que você gastou.</p><label class="lbl" for="fg-gold">Quanto gastou (R$ = gold)?</label><input class="inp" id="fg-gold" name="gold" type="number" min="0" value="0" autofocus><div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">FORJAR</button></div></form>`); },
  'edit-item': (d) => editItem(d.kind, d.id, d.cat),
  'del-item': async (d) => { closeModal(); if (await ask('Apagar item?', 'O histórico de compras continua.', 'APAGAR', true)) A.deleteShopItem(d.kind, d.id); },
  'undo-buy': async (d) => { if (await ask('Devolver?', 'O produto volta pra barraca e o XP, o ferro ou o ticket volta pro seu bolso.', 'DEVOLVER', false, quem('eve-la', 1, 'Não gostou, sô? Pode devolver, que aqui é feira de confiança.'))) A.undoPurchase(d.id); },
  'nf-esvaziar': async () => { if (await ask('Esvaziar a nota fiscal?', 'As compras já usadas com mais de 7 dias viram uma linha por mês. O saldo não muda; a última semana, a sacola e os forjados ficam.', 'ESVAZIAR', false, quem('eve-la', 4, 'Papel demais pesa a feira. Eu junto tudo num resuminho.'))) { const r = A.compactPurchases(); if (r?.msg) toast(r.msg); } },
  'del-gold': async (d) => { if (await ask('Apagar entrada de gold?', 'O valor sai do baú de ouro.', 'APAGAR', true)) A.deleteGold(d.id); },
  'gold-yes': (d) => { const p = goldByKey(d.key); if (p) { A.confirmGold(p, p.amount); sfx('coin'); } },
  // v8.3: atalhos que preenchem um campo do formulário (ex.: horário do time box; o relógio do navegador era ruim de usar)
  // v8.5: BUSCA RÁPIDA (🔍 no topo ou Ctrl+K): digita e vai direto pra tarefa, bloco, boss ou ritual (pedido do dono: velocidade pra se mover no app)
  find: () => openFind(),
  'find-go': (d) => { closeModal(); if (d.k === 'task') jump(d.id); else if (d.k === 'block') jumpBlock(d.id); else if (d.k === 'rit') jumpRit(d.id); },
  'to-top': () => scrollTo({ top: 0, behavior: 'smooth' }),
  mute: () => { const m = toggleMute(); toast(m ? '🔇 Som desligado (efeitos, música e a bagunça dos TREM).' : '🔊 Som de volta.', 'gold'); render(); },
  'set-field': (d, e, el) => { const f = el?.closest('form'), i = f?.elements?.[d.name]; if (!i) return; i.value = d.v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); f.querySelectorAll(`[data-act="set-field"][data-name="${d.name}"]`).forEach((b) => b.classList.toggle('on', b === el)); },
  'gold-edit': (d) => { const p = goldByKey(d.key); if (p) openModal(`<form data-form="gold-edit" data-key="${esc(p.key)}"><h2>💰 ${esc(p.title)}</h2><label class="lbl" for="ge-v">Quanto entrou (sua parte)</label><input class="inp" id="ge-v" name="v" type="number" min="1" value="${p.amount}" autofocus><div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">GUARDAR</button></div></form>`); },
  'gold-later': (d) => { const p = goldByKey(d.key); if (p) A.snoozeGold(p); },
  'gold-never': (d) => { const p = goldByKey(d.key); if (p) A.snoozeGold(p, true); },
  'rot-plan': (d) => { ui.rplan = +d.i; render(); },
  'rot-active': (d) => A.setRoutinePlan(+d.i),
  'rot-add': (d) => openModal(`<form data-form="rot-add" data-i="${d.i}" autocomplete="off"><h2>＋ nova rotina</h2><label class="lbl" for="ra-n">Nome</label><input class="inp" id="ra-n" name="n" maxlength="20" placeholder="ex.: TARDE, FÉRIAS, OBRA" autofocus data-kbd>
    <label class="row" style="gap:6px;margin-top:8px"><input type="checkbox" name="copy" checked> começar com uma cópia da <b>${esc(S.core.routine.plans[+d.i]?.name || '')}</b></label><div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">CRIAR</button></div></form>`),
  'rot-ren': (d) => openModal(`<form data-form="rot-ren" data-i="${d.i}" autocomplete="off"><h2>✎ renomear rotina</h2><input class="inp" name="n" maxlength="20" value="${esc(S.core.routine.plans[+d.i]?.name || '')}" autofocus data-kbd aria-label="Nome"><div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">SALVAR</button></div></form>`),
  'rot-del': async (d) => { const p = S.core.routine.plans[+d.i]; if (!p) return; if (!(await ask('Excluir rotina', `Apagar a rotina ${p.name}? (↩ desfaz)`, 'EXCLUIR', true))) return; const r = A.delRoutinePlan(+d.i); if (r?.error) toast(esc(r.error), 'bad'); ui.rplan = 0; render(); },
  'rot-cell': (d) => {
    const r = S.core.routine, pi = Math.min(ui.rplan ?? r.active ?? 0, r.plans.length - 1), v = r.plans[pi].grid[d.key] || '';
    if (ROT.sel.length) { if (A.joinRoutineCell(pi, d.key, ROT.sel.map((x) => x.v))) sfx('pick'); else { sfx('tab'); toast('Essa hora já tem isso.'); } return; } // v10.9: balões escolhidos: tocar na hora põe todos
    if (ROT.paint && ROT.clip != null) { A.setRoutineCell(pi, d.key, ROT.clip); sfx('pick'); return; } // v10.8: modo colar: tocar já cola
    const sugg = [...new Set([...(r.atividades || []), ...Object.values(r.plans[pi].grid).flatMap(rotParts)].map((x) => x.toUpperCase()))].sort();
    const has = new Set(rotParts(v).map((x) => x.toUpperCase()));
    // v6: as sugestões aparecem na hora, como balõezinhos. v10.8: toque = só ela; ＋ = junta com a que já está (várias na mesma hora)
    openModal(`<form data-form="rot-cell" data-key="${d.key}" data-p="${pi}" class="mform"><div class="mhead"><span class="mtype">${esc(d.key.replace('|', ' · '))}${d.key.includes(':') ? '' : 'H'}</span></div><input class="inp mtitle" name="v" value="${esc(v)}" autofocus aria-label="Atividade" placeholder="escreva ou toque numa abaixo">
      <p class="meta" style="margin:8px 0 0">Toque = só ela nesta hora · <b>＋</b> = junta com a que já está (dá pra pôr várias: "A + B")</p>
      <div class="pills rot-sugg" style="margin-top:8px">${sugg.map((x) => `<span class="pill rp ${has.has(x) ? 'on' : ''}"><button type="button" data-act="rot-pick" data-v="${esc(x)}">${esc(x)}</button><button type="button" class="rp-add" data-act="rot-join" data-v="${esc(x)}" title="Juntar com a que já está" aria-label="Juntar ${esc(x)}">＋</button></span>`).join('')}<button type="button" class="pill" data-act="rot-pick" data-v="" title="Deixar este horário vazio"><span>✕ VAZIO</span></button></div>
      <div class="actions"><div class="left"><button type="button" class="btn sm" data-act="rot-copy" data-v="${esc(v)}" title="Copia esta hora: depois é só tocar nas outras horas pra colar">📋 COPIAR</button>${ROT.clip != null && ROT.clip !== v ? `<button type="button" class="btn sm" data-act="rot-pick" data-v="${esc(ROT.clip)}" title="Cola o que você copiou">📥 COLAR: ${esc(ROT.clip || 'VAZIO')}</button>` : ''}</div><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">SALVAR</button></div></form>`);
  },
  'rot-join': (d, e, el) => { // v10.8: ＋ junta (ou tira, se já estava) sem fechar a janela
    const f = el.closest('form'), ps = rotParts(f.v.value), i = ps.findIndex((x) => x.toUpperCase() === d.v.toUpperCase());
    if (i >= 0) ps.splice(i, 1); else ps.push(d.v);
    f.v.value = ps.join(' + '); el.closest('.pill')?.classList.toggle('on', i < 0); sfx('pick');
  },
  'rot-copy': (d) => { ROT.clip = d.v || ''; ROT.paint = true; closeModal(); sfx('pick'); render(); toast(`📋 Copiado <b>${esc(d.v || 'VAZIO')}</b>. Toque nas horas pra colar; ✓ PRONTO pra parar.`, 'good'); },
  'rot-clip-off': () => { ROT.paint = false; sfx('tab'); render(); },
  // v10.9 MONTAR A ROTINA COM LIBERDADE: tocar nos balões escolhe (vários), ✎ renomeia ali mesmo, → copia pra outra lista
  'rot-chip': (d) => { const i = ROT.sel.findIndex((x) => x.k === d.k && x.v === d.v); if (i >= 0) ROT.sel.splice(i, 1); else ROT.sel.push({ k: d.k, v: d.v }); ROT.paint = false; ROT.edit = null; sfx('pick'); render(); },
  'rot-chip-edit': (d) => { ROT.edit = { k: d.k, i: +d.i }; sfx('tab'); render(); requestAnimationFrame(() => { const el = document.querySelector('.rchip-ren input'); el?.focus(); el?.select(); }); },
  'rot-chip-noedit': () => { ROT.edit = null; render(); },
  'rot-sel-to': (d) => { const r = A.routineListAdd(d.k, ROT.sel.map((x) => x.v)); sfx(r ? 'drop' : 'tab'); toast(r ? `→ ${r.n} copiado(s) pra ${d.k === 'controle' ? 'CONTROLE' : 'ATIVIDADES'}.` : 'Já estavam lá.'); },
  'rot-sel-off': () => { ROT.sel = []; sfx('tab'); render(); },
  'rot-import': () => importRotina(),
  'routine-new': () => A.initRoutine(),
  inbox: () => openInbox(), // v10.9 a caixinha 📬 do topo
  'rot-neuro': () => { A.addNeuroRoutine(); ui.rplan = S.core.routine.plans.length - 1; sfx('upgrade'); render(); toast('🧠 Criei a rotina NEURO (a sua continua igual). Compare e, se gostar, toque em ★ USAR ESTA COMO PRINCIPAL.', 'good'); },
  'rot-pick': (d, e, el) => { const f = el.closest('form'); f.v.value = d.v; f.requestSubmit(); },
  'rot-hours': () => {
    const hs = S.core.routine?.hours || [];
    openModal(`<form data-form="rot-hours" class="mform" autocomplete="off"><div class="mhead"><span class="mtype">🕐 horários da rotina</span></div>
      <p class="muted">Toque no × pra tirar um horário. Pra meia em meia hora, adicione 07:30, 08:30…</p>
      <div class="pills" id="rh-list">${hs.map((h) => `<span class="pill"><span>${h}${h.includes(':') ? '' : 'H'}</span><button type="button" class="rx" data-act="rot-hour-del" data-h="${h}" aria-label="Tirar ${h}">×</button></span>`).join('')}</div>
      <div class="row" style="margin-top:12px"><input class="inp" type="time" name="h" step="1800" style="width:auto" aria-label="Novo horário"><button class="btn sm pri">+ ADICIONAR</button></div>
      <div class="actions"><button type="button" class="btn" data-close>PRONTO</button></div></form>`);
  },
  'rot-hour-del': (d) => { A.setRoutineHours((S.core.routine?.hours || []).filter((h) => h !== d.h)); ACTIONS['rot-hours'](); },
  'ai-breakdown': () => aiBreakdown(),
  'primo-hub': () => openPrimoHub(),
  sos: (d) => { sos(d.id); },
  'sos-pick': (d) => { const t = S.quests.tasks.find((x) => x.id === d.id); A.setStatus(d.id, 'doing'); sosTimerFor(t.text, d.id); },
  music: () => { if (ambienceOn()) stopAmbience(); else startAmbience(); render(); },
  'local-ok': () => { try { localStorage.setItem('gamify-ui:localok', '1'); } catch { /* */ } render(); },
  mode: () => { const cur = document.documentElement.dataset.mode; setMode(cur === 'night' ? 'day' : 'night'); sfx('tab'); },
  tour: (d) => tour(+d.s || 0),
  more: () => openModal(`<h2>mais</h2><div class="list">${ROUTES.filter((r) => !['quests', 'survival', 'shop', 'agenda', ...HIDDEN_TABS].includes(r[0])).map(([k, n, ic]) => `<a class="li" href="#${k}" data-close style="text-decoration:none;color:var(--ink)"><span class="lt">${px(ic, 16)} ${n}</span><span class="dim">→</span></a>`).join('')}</div>`),
  'backup-copy': async () => {
    const json = JSON.stringify(exportAll());
    try { await navigator.clipboard.writeText(json); markBackup(); render(); toast('Backup copiado. Cole num e-mail ou nota.', 'good'); }
    catch { openModal(`<h2>backup</h2><textarea class="inp" rows="10" readonly>${esc(json)}</textarea><div class="actions"><button class="btn pri" data-close>FECHAR</button></div>`); }
  },
  'backup-import': () => openModal(`<form data-form="import"><h2>importar backup</h2><p class="muted">Escolha o arquivo que o BAIXAR BACKUP gerou (gamify-backup-….json) ou cole o texto dele. Isso SUBSTITUI os dados atuais.</p><input class="inp" type="file" accept=".json,application/json" data-import-file aria-label="Arquivo de backup" style="margin-bottom:8px"><textarea class="inp" name="json" rows="8" required placeholder="…ou cole o texto aqui"></textarea><div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">IMPORTAR</button></div></form>`),
  'new-game': () => { replaceAll(A.newGameDocs()); render(); },
};
extend(ACTIONS, () => render());
extend35(ACTIONS, () => render());
extend4(ACTIONS, () => render());
extendPrimo(ACTIONS);
extendDrive(ACTIONS, () => render());
extendImgs();
wirePassos(); // v10.14: o editor de passos igual em toda janela
extendBackup(ACTIONS, () => render());
extendTrip(ACTIONS);
extendReview(ACTIONS);
window.__ui = ui;
window.__render = () => render();
window.__editTask = (id) => editTask(id); // v10.7: a HORDA do MEU DIA abre a tarefa
/** em qual janela do QUESTS um bloco aparece */
function tabOfBlock(b) { return !b ? 'listas' : b.group === 'bs' ? 'boss' : R.winOf(S, b) ? 'w:' + b.win : b.group; }
function windowModal(id) {
  // v10.7 (pedido do dono): as de fábrica (GERAL, TRABALHO, CAPTAÇÕES, GESTÃO) também renomeiam e apagam; BOSSES não
  const g = id?.startsWith('g:') ? id.slice(2) : null;
  if (g && !R.WINDOW_BASES.includes(g)) return;
  const w = !g && id ? R.windows(S).find((x) => x.id === id) : null;
  const key = g ? 'g:' + g : w ? 'w:' + w.id : '';
  const nome = g ? R.GROUPS[g].short : w?.name || '';
  const n = g ? S.quests.blocks.filter((b) => !b.win && b.group === g && b.st !== 'done').length : w ? S.quests.blocks.filter((b) => b.win === w.id && b.st !== 'done').length : 0;
  const dests = [...R.liveGroups(S).map((x) => ['g:' + x, R.GROUPS[x].short]), ...R.windows(S).map((x) => ['w:' + x.id, x.name])].filter(([k]) => k !== key);
  const sozinha = (g || w) && !dests.length;
  const hid = (S.core.hiddenGroups || []).filter((x) => R.WINDOW_BASES.includes(x));
  openModal(`<form data-form="window" data-id="${esc(id || '')}" autocomplete="off"><h2>${g || w ? 'janela' : 'nova janela'}</h2>
    <p class="muted">${g ? 'Janela de fábrica: dá pra trocar o nome ou apagar. O tipo dela (quanto vale fechar um bloco) continua o mesmo.' : 'Uma janela é uma gaveta de blocos. Ela precisa de um tipo, que define quanto vale fechar um bloco: as regras do jogo continuam as mesmas.'}</p>
    <label class="lbl" for="w-name">Nome</label><input class="inp" id="w-name" name="name" value="${esc(nome)}" maxlength="18" ${g ? '' : 'required'} autofocus placeholder="${g ? esc(R.labelFields().find(([k]) => k === 'group:' + g)?.[1] || '') + ' (vazio = nome de fábrica)' : 'ex.: ESTUDOS, CASA, CLIENTE X'}">
    ${g ? '' : `<label class="lbl" for="w-base">Funciona como</label><select class="inp" id="w-base" name="base">${R.WINDOW_BASES.map((b) => `<option value="${b}" ${(w?.base || 'bd') === b ? 'selected' : ''}>${esc(R.GROUPS[b].short)} · fechar bloco vale ${R.C.XP_BLOCK[b] ?? 100} XP${b === 'tr' || b === 'cap' ? ' · tarefas contam como 💰' : ''}</option>`).join('')}</select>`}
    ${(g || w) && !sozinha ? `<label class="lbl" for="w-dest">Se apagar, os ${n} bloco(s) daqui vão pra</label><select class="inp" id="w-dest" name="dest">${dests.map(([k, t]) => `<option value="${k}" ${w && k === 'g:' + w.base ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : ''}
    ${!g && !w && hid.length ? `<p class="meta">Janelas apagadas: ${hid.map((x) => `<button type="button" class="btn sm ghost" data-act="win-back" data-g="${x}">↺ trazer ${esc(R.GROUPS[x].short)} de volta</button>`).join(' ')}</p>` : ''}
    <div class="actions">${(g || w) && !sozinha ? `<div class="left"><button type="button" class="btn sm danger" data-act="win-del" data-id="${esc(id)}">APAGAR JANELA</button></div>` : ''}<button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">${g || w ? 'SALVAR' : 'CRIAR'}</button></div>
    ${sozinha ? '<p class="meta" style="margin:8px 0 0">É a única janela que sobrou (fora os BOSSES): não dá pra apagar.</p>' : g || w ? '<p class="meta" style="margin:8px 0 0">Apagar a janela não apaga os blocos: eles mudam pra janela escolhida acima.</p>' : ''}</form>`);
}
/** v10.15 MODELOS DE PASSOS (ideia do goblin.tools): na janela "+ ↳ passo", usar um modelo guardado ou guardar os passos desta tarefa como modelo */
function modelosBar(t) {
  const ms = S.core.modelos || [], kids = S.quests.tasks.filter((x) => x.parent === t.id && x.st !== 'cancel');
  if (!ms.length && !kids.length) return '';
  return `<div class="modelos"><label class="lbl">🧩 Modelos de passos <span class="meta">· passos que se repetem (mudança, viagem, obra…)</span></label>
    ${ms.length ? `<div class="mod-list">${ms.map((m) => `<span class="mod"><button type="button" class="btn sm" data-act="modelo-use" data-id="${t.id}" data-m="${m.id}" title="${esc(m.passos.join(' · '))}">＋ ${esc(m.name)} <small>${m.passos.length}</small></button><button type="button" class="dia-x" data-act="modelo-del" data-id="${t.id}" data-m="${m.id}" aria-label="Apagar o modelo ${esc(m.name)}" title="Apagar o modelo">×</button></span>`).join('')}</div>` : ''}
    ${kids.length ? `<button type="button" class="btn sm ghost" data-act="modelo-save" data-id="${t.id}" title="Guardar os ${kids.length} passos desta tarefa pra usar em outras">💾 GUARDAR OS ${kids.length} PASSOS COMO MODELO</button>` : ''}</div>`;
}
/** o mesmo, no editor de passos do ritual: escolher um modelo preenche os campos */
function modeloFill(name) {
  const ms = S.core.modelos || []; if (!ms.length) return '';
  return `<select class="inp" data-modelo-fill="${esc(name)}" style="width:auto;margin:4px 0" aria-label="Preencher com um modelo de passos"><option value="">🧩 usar um modelo de passos…</option>${ms.map((m) => `<option value="${m.id}">${esc(m.name)} (${m.passos.length})</option>`).join('')}</select>`;
}
document.addEventListener('change', (e) => {
  const sel = e.target.closest?.('[data-modelo-fill]'); if (!sel || !sel.value) return;
  const m = (S.core.modelos || []).find((x) => x.id === sel.value), ed = sel.closest('form')?.querySelector(`.passos-ed input[type=hidden][name="${sel.dataset.modeloFill}"]`)?.closest('.passos-ed');
  if (!m || !ed) return;
  const cur = ed.querySelector('input[type=hidden]').value.split('\n').filter(Boolean);
  ed.outerHTML = passosEd(sel.dataset.modeloFill, [...cur, ...m.passos].slice(0, 15), { max: 15 }); sel.value = ''; sfx('tab');
});
function stepPrompt(t) {
  openModal(`<form data-form="step" data-id="${t.id}" autocomplete="off"><h2>+ ↳ passo</h2><p class="meta" style="margin:0">dentro de: ${esc(t.text)}</p><label class="lbl" for="st-text">Passo (até 2h)</label><input class="inp" id="st-text" name="text" required autofocus>${modelosBar(t)}<div class="actions"><button type="button" class="btn" data-close>FECHAR</button><button class="btn pri">ADICIONAR</button></div></form>`);
}
document.addEventListener('click', (e) => {
  const close = e.target.closest('[data-close]');
  if (close) { if (close.tagName === 'A') setTimeout(closeModal, 0); else { e.preventDefault(); closeModal(); } }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = ACTIONS[el.dataset.act];
  if (!fn) return;
  if (!(el.tagName === 'A' && el.getAttribute('href') && el.getAttribute('href') !== '#')) e.preventDefault();
  fn(el.dataset, e, el);
});

// ───────────────────────── FORMULÁRIOS ─────────────────────────
const FORMS = {
  'preset-save': (f) => { const r = A.savePreset(f.name.value); if (r?.error) { toast(esc(r.error), 'bad'); return; } f.name.value = ''; sfx('tab'); },
  'add-task': (f, blur) => {
    const text = f.text.value.trim();
    if (!text) return;
    f.text.value = '';
    const cor = f.dataset.cor, COR_AREA = { urg: 'hoje', chega: 'sem', estavel: 'sem', semcor: 'sem', wait: 'wait', parado: 'sem' };
    if (f.dataset.block) A.addTask({ text, block: f.dataset.block }); else if (cor) A.addTask({ text, area: COR_AREA[cor], color: R.COR_COLOR[cor] || null }); else A.addTask({ text, area: f.dataset.area });
    sfx('tab');
    const key = f.dataset.block ? 'block' : cor ? 'cor' : 'area';
    if (!blur) requestAnimationFrame(() => document.querySelector(`form[data-form="add-task"][data-${key}="${f.dataset.block || cor || f.dataset.area}"] input`)?.focus());
  },
  'add-block': (f) => { const v = f.title.value.trim(); f.title.value = ''; if (v) A.addBlock(f.dataset.group, v, f.dataset.win ? { win: f.dataset.win } : {}); },
  window: (f) => { if (f.dataset.id?.startsWith('g:')) { const g = f.dataset.id.slice(2); A.setLabel('group:' + g, f.name.value === R.labelFields().find(([k]) => k === 'group:' + g)?.[1] ? '' : f.name.value); ui.qtab = g; closeModal(); sfx('tab'); render(); return; } const r = A.saveWindow({ id: f.dataset.id, name: f.name.value, base: f.base.value }); if (r?.error) { toast(esc(r.error), 'bad'); return; } ui.qtab = 'w:' + r.window.id; closeModal(); sfx('tab'); render(); },
  'add-boss': (f) => { const v = f.text.value.trim(); f.text.value = ''; if (!v) return; const m = /([\d.]+)\s*XP/i.exec(v); A.addBoss(v, m ? +m[1].replace(/\./g, '') : 500); },
  task: async (f) => {
    const t = S.quests.tasks.find((x) => x.id === f.dataset.id);
    const text = rebuildText(f.text.value, { xp: +f.xp.value || null, kind: f.kind.value }), typed = A.stripMarks(A.normalizeMoney(f.text.value)).mk;
    const mk = {}; for (const k of ['star', 'home', 'money', 'mini', 'quick']) mk[k] = f[k]?.checked || typed[k] || undefined; // v10.7: marcadores = campos
    if (t.star && !mk.star) mk.starOff = true; // tirou a ⭐ na mão: o adiamento não põe de novo
    const patch = { ...mk, text, due: f.due.value || null, at: f.at?.value || undefined, aviso: f.aviso?.value ? +f.aviso.value : undefined, prio: f.prio.checked || undefined, cycle: f.cycle.checked, volta: voltaOf(f) };
    if (t.st === 'sent' && patch.volta && JSON.stringify(patch.volta) !== JSON.stringify(t.volta || null)) patch.backAt = R.nextVolta(patch.volta, t.sentAt || today()) || undefined; // mudou a regra com ela fora: recalcula a volta
    if (f.box_at?.value && patch.due && t.due && patch.due > t.due) patch.box = { at: f.box_at.value, min: +f.box_min.value || 25 }; // v5.16 E) time box destrava a remarcação
    const col = f.querySelector('[name=color]:checked')?.value ?? (t.color || '');
    // v10.4 (bug do dono): se ela JÁ estava aguardando e você escolheu outra cor, sai do AGUARDANDO (o "quem" é apagado)
    waitPatch(t, f, col, patch);
    if (f.querySelector('[name=dias]')) { const ds = [...f.querySelectorAll('[name=dias]:checked')].map((x) => x.value); patch.dias = ds.length ? ds : undefined; } // v10.4: vários dias no MEU DIA
    if (f.pin) patch.pin = f.pin.value || undefined;
    if (f.valor) { const v = +String(f.valor.value).replace(/\./g, '').replace(',', '.') || 0; patch.valor = mk.money && v > 0 ? { v, dir: f.querySelector('[name=valdir]:checked')?.value === 'out' ? 'out' : 'in', ...(t.valor?.lanc ? { lanc: t.valor.lanc } : {}) } : undefined; } // v10.13: 💰 valor
    // v9.1: o prazo passa pelo caminho único de remarcar (remarcar.js): ele resolve bloco, time box e custo numa janela só
    if (f.cat && (f.cat.value || '') !== (t.cat || '')) A.setCat(t.id, f.cat.value); // v9.4: assunto
    const { due, box, ...rest } = patch;
    // v10.16 🌱 PLANO: sem dia. Virar plano tirando um prazo = adiar sem data (compromisso cobra); plano não tem custo
    const natu = f.querySelector('[name=natu]:checked')?.value;
    if (natu === 'plano') { delete rest.at; delete rest.dias; }
    const r = A.updateTask(t.id, rest);
    if (r?.error) { toast(esc(r.error), 'bad'); return; }
    closeModal();
    // v9.9: MUDAR DE LUGAR (outro bloco/janela, ou virar bloco novo/BOSS)
    const mv = f.move?.value;
    if (mv) { const m = mv.startsWith('blk:') ? A.taskToBlock(t.id, mv.slice(4)) : A.moveToBlock(t.id, destBlock(mv)); if (m?.error) { toast(esc(m.error), 'bad'); return; } sfx('upgrade'); toast(m?.msg ? esc(m.msg) : '📦 Mudou de lugar.', 'good'); if (mv.startsWith('blk:')) return; }
    if (natu === 'plano') { if (t.due && !(await setDue(t.id, '', { reopen: () => editTask(t.id) }))) return; A.setPlano('t', t.id, true, f.mes?.value || ''); return; }
    if (natu === 'comp' && t.plano) { if (due) { A.planoToDia('t', t.id, due); return; } A.setPlano('t', t.id, false); }
    if ((due || null) !== (t.due || null) || box) { const cost = A.reschedCost(t, due || null); if (await setDue(t.id, due, { extra: box ? { box } : {}, reopen: () => editTask(t.id) }) && cost) primoReact('remarcou', { xp: cost }); }
  },
  block: (f) => {
    const b = S.quests.blocks.find((x) => x.id === f.dataset.id);
    const gv = f.group.value, gw = gv.startsWith('win:') ? R.windows(S).find((w) => 'win:' + w.id === gv) : null;
    const col = f.querySelector('[name=color]:checked')?.value ?? b.color;
    // v10.7 (pedido do dono): os marcadores (⭐ 🛡 $ 🎯) moram em campos, não no título; o título guarda só o XP fixo "(NXP)"
    const sm = A.stripMarks(A.normalizeMoney(f.title.value.trim()) || b.title, { mini: false });
    let title = sm.text.replace(/\s*\(\d+\s*XP\)/i, '');
    if (+f.xp?.value > 0) title += ` (${+f.xp.value}XP)`;
    const mk = {}; for (const k of ['star', 'home', 'money', 'goal']) mk[k] = f[k]?.checked || sm.mk[k] || undefined;
    if (b.star && !mk.star) mk.starOff = true;
    const patch = { ...mk, title: title.trim(), due: f.due.value || null, group: gw ? gw.base : gv, win: gw ? gw.id : undefined, prio: f.prio?.checked || undefined };
    if (b.st !== 'done') { waitPatch(b, f, col, patch); if (patch.st !== 'wait' && b.st !== 'wait') patch.st = b.st === 'doing' ? 'doing' : ''; } // v10.7: o mesmo AGUARDANDO da tarefa
    const natu = f.querySelector('[name=natu]:checked')?.value; // v10.16 🌱 PLANO
    if (natu === 'plano') { patch.due = null; patch.plano = true; patch.mes = f.mes?.value || undefined; patch.at = undefined; patch.dias = undefined; }
    else if (natu === 'comp' && b.plano) { patch.plano = undefined; patch.mes = undefined; }
    A.updateBlock(b.id, patch);
    closeModal();
  },
  'cycle-back': (f) => { closeModal(); A.cycleBack(f.dataset.id, f.due.value || today()); sfx('tab'); },
  boss: (f) => {
    const b = S.quests.bosses.find((x) => x.id === f.dataset.id), st = f.st.value;
    const patch = { text: f.text.value.trim() || b.text, xp: +f.xp.value || 200 }; // a vida vem sempre do próprio bloco do boss
    if (f.why) { patch.why = f.why.value.trim() || undefined; patch.fear = f.fear.value.trim() || undefined; }
    if (st !== 'done') patch.st = st === 'pause' ? '' : st;
    A.updateBoss(b.id, patch);
    // v9.9: prazo final e janela do boss moram no bloco dele (tirar dos BOSSES = vira bloco comum)
    const blk = R.findBlock(S, b.block);
    if (blk && f.prio) { // v10.7 (pedido do dono: padronizar): marcadores e AGUARDANDO do boss moram no bloco dele, igual aos outros blocos
      const mk = { prio: f.prio.checked || undefined }; for (const k of ['star', 'home', 'money', 'goal']) mk[k] = f[k].checked || undefined;
      mk.who = st === 'wait' ? f.who?.value.trim().toUpperCase() || undefined : undefined; mk.dep = st === 'wait' ? f.dep?.value || undefined : undefined;
      if (st !== 'wait' && (f.who?.value.trim() || f.dep?.value) && st !== 'done') { mk.who = f.who.value.trim().toUpperCase() || undefined; mk.dep = f.dep.value || undefined; A.updateBoss(b.id, { st: 'wait' }); }
      A.updateBlock(blk.id, mk);
    }
    if (blk && f.due && (f.due.value || null) !== (blk.due || null)) A.updateBlock(blk.id, { due: f.due.value || null });
    if (blk && f.group && f.group.value !== 'bs') { const gv = f.group.value, gw = gv.startsWith('win:') ? R.windows(S).find((w) => 'win:' + w.id === gv) : null; A.updateBlock(blk.id, { group: gw ? gw.base : gv, win: gw ? gw.id : undefined }); closeModal(); toast('📦 Saiu dos BOSSES: agora é um bloco comum.', 'good'); return; }
    if (st === 'pause' && f.pause?.value && f.pause.value !== b.pause) A.pauseBoss(b.id, f.pause.value);
    else if (st !== 'pause' && R.bossPaused(b)) A.resumeBoss(b.id);
    closeModal();
  },
  ritual: (f) => { A.saveRitual({ id: f.dataset.id, type: f.type.value, name: f.name.value, mode: f.mode.value, every: f.every.value, dom: f.dom.value, wd: [...f.querySelectorAll('[name=wd]:checked')].map((x) => x.value), last: f.last.value, plan: f.plan.value, notes: f.notes.value, marks: Object.fromEntries(A.RIT_MARKS.map((k) => [k, !!f[k]?.checked])), steps: f.steps ? f.steps.value.split('\n') : undefined }); closeModal(); },
  'ritual-plan': (f) => { A.planRitual(f.dataset.id, f.plan.value || null); closeModal(); sfx('tab'); },
  item: (f) => {
    const k = f.dataset.kind;
    A.saveShopItem(k, k === 'taverna' ? { id: f.dataset.id, name: f.name.value, xp: f.xp.value, icon: f.icon.value, min: f.min.value } : { id: f.dataset.id, name: f.name.value, cat: f.cat.value.trim().toUpperCase() || 'EU', nv: f.nv.value, repeat: f.repeat.checked, icon: f.icon.value });
    closeModal();
  },
  forge: (f) => { const r = A.buyFerreiro(f.dataset.id, f.gold.value); closeModal(); if (r?.error) { sfx('error'); toast(esc(r.error), 'bad'); } },
  gold: (f) => { A.addGold({ date: f.date.value, from: f.from.value, amount: f.amount.value }); sfx('coin'); },
  'gold-edit': (f) => { const p = goldByKey(f.dataset.key); if (p) A.confirmGold(p, +f.v.value); closeModal(); sfx('coin'); },
  sunday: (f) => {
    const notes = {};
    (S.core.milestones || []).forEach((m, i) => { const v = +f['n' + i].value; if (v) notes[m] = Math.min(10, Math.max(1, v)); });
    const r = A.openSunday({ notes, rit: { prazos: f.prazos.checked, pessoas: f.pessoas.checked, quests: f.quests.checked }, text: f.text.value });
    if (r?.error) { sfx('error'); toast(esc(r.error), 'bad'); } else { confetti(); setTimeout(() => window.__weeklyPick?.(), 1200); }
  },
  chapter: (f) => { A.updateChapter({ n: f.n.value, title: f.title.value.trim().toUpperCase(), mission: f.mission.value.trim().toUpperCase(), why: f.why.value.trim().toUpperCase(), until: f.until.value }); toast('📖 Capítulo salvo', 'good'); },
  habits: (f) => {
    const list = [...f.querySelectorAll('.hrow')].map((r) => { const name = r.querySelector('[name=name]').value.trim().toUpperCase(); return { id: r.dataset.id || name.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '').slice(0, 16) || uid('h'), icon: r.querySelector('[name=icon]').value.trim() || '⭐', name }; }).filter((h) => h.name);
    A.updateHabits(list);
    closeModal();
  },
  'modelo-save': (f) => { const t = S.quests.tasks.find((x) => x.id === f.dataset.id); if (!t) return; const r = A.saveModelo(f.querySelector('[name=name]').value, A.descendants(t).filter((x) => x.st !== 'cancel').map((x) => x.text)); if (r?.error) { toast(esc(r.error), 'bad'); return; } sfx('ready'); closeModal(); stepPrompt(t); },
  step: (f) => { const t = S.quests.tasks.find((x) => x.id === f.dataset.id); A.addTask({ text: '↳ ' + f.text.value.replace(/^(↳|>)\s*/, ''), block: t.block, parent: t.id }); f.text.value = ''; f.text.focus(); },
  'rot-cell': (f) => { A.setRoutineCell(+f.dataset.p, f.dataset.key, f.v.value.trim()); closeModal(); },
  'sos-tiny': (f) => { const v = f.text.value.trim(); if (!v) return; const r = A.addTask({ text: v, area: 'imed', due: today() }); A.setStatus(r.task.id, 'doing'); sosTimerFor(v, r.task.id); },
  ai: (f) => runAi(f),
  import: async (f) => {
    let data;
    try { data = JSON.parse(f.json.value); } catch { toast('Texto inválido: não é um backup.', 'bad'); return; }
    const docs = data.docs || data;
    if (!docs.core || !docs.quests) { toast('Backup incompleto.', 'bad'); return; }
    closeModal();
    if (status.empty || await ask('Substituir tudo?', 'Os dados atuais serão trocados pelos do backup.', 'SUBSTITUIR', true)) { restoreDocs(docs); render(); toast('Backup importado', 'good'); }
  },
};
FORMS['rot-chip-ren'] = (f) => {
  const k = f.dataset.k, i = +f.dataset.i, old = S.core.routine?.[k]?.[i], nu = f.v.value.trim().toUpperCase().slice(0, 40), keep = ROT.sel;
  ROT.edit = null;
  ROT.sel = keep.map((x) => (x.v === old ? { ...x, v: nu } : x)); // antes do commit: o redesenho já acha o balão com o nome novo
  const r = A.renameRoutineItem(k, i, nu);
  if (r) { sfx('drop'); toast(`✎ <b>${esc(old)}</b> → <b>${esc(nu)}</b>${r.cells ? ` · trocado em ${r.cells} hora(s) da tabela` : ''}`, 'good'); }
  else { ROT.sel = keep; render(); }
};
FORMS['rot-chip-add'] = (f) => { const v = f.v.value.trim().toUpperCase(); if (!v) return; A.setRoutineList(f.dataset.k, [...(S.core.routine?.[f.dataset.k] || []), v]); sfx('tab'); requestAnimationFrame(() => document.querySelector(`form[data-form="rot-chip-add"][data-k="${f.dataset.k}"] input`)?.focus()); };
FORMS['new-chapter'] = (f) => { const ch = S.core.chapter || {}; closeModal(); A.updateChapter({ n: (+ch.n || 1) + 1, title: f.title.value.trim().toUpperCase(), mission: f.mission.value.trim(), reset: f.reset.checked }); sfx('level'); };
FORMS['rot-ren'] = (f) => { closeModal(); A.renameRoutinePlan(+f.dataset.i, f.n.value); sfx('tab'); };
FORMS['rot-add'] = (f) => { const r = A.addRoutinePlan(f.n.value, f.copy.checked ? +f.dataset.i : null); if (r?.error) { toast(esc(r.error), 'bad'); return; } closeModal(); ui.rplan = S.core.routine.plans.length - 1; sfx('tab'); render(); };
FORMS['rot-hours'] = (f) => { const v = f.h.value; if (!v) return; A.setRoutineHours([...(S.core.routine?.hours || []), v]); ACTIONS['rot-hours'](); };
extendBujo(ACTIONS, FORMS);
extendSelecao(ACTIONS, FORMS);
extendMapa(ACTIONS, FORMS);
extendPlanos(ACTIONS, FORMS);
extendLobo(ACTIONS);
extendPagamentos(ACTIONS); // v9.9 pagamentos no bloco
extendQuebrar(ACTIONS, FORMS); // v10.2 QUEBRAR A META COM O PRIMO
extendLista(ACTIONS, FORMS); // v10.2 LISTA RÁPIDA
ligarCampos(); // v10.5: PARADO ATÉ e APARECE NO MEU DIA EM
extendFazedor(FORMS); // v10.3 DO APRENDEDOR AO FAZEDOR
vilaViva(); // v9.9: de vez em quando um morador comenta o estado da vila
extendOrganiza(ACTIONS, FORMS); // depois do extendPrimo: a linha do lobo abre a janela do termômetro
extendPraga(ACTIONS, FORMS, jump);
extendPraga2(ACTIONS, jump);
document.addEventListener('submit', (e) => { const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault(); FORMS[f.dataset.form]?.(f); });
document.addEventListener('click', () => flushAdd()); // depois do clique tratado: adiciona o texto que ficou numa linha "+ adicionar"
document.addEventListener('change', (e) => {
  const el = e.target.closest('[data-change]');
  if (!el) return;
  const k = el.dataset.k, c = el.dataset.change;
  if (c === 'setting') A.setSetting(k, el.tagName === 'SELECT' && isNaN(+el.value) ? el.value : +el.value);
  if (c === 'engr-ls') { try { localStorage.setItem(k, el.checked ? '0' : '1'); } catch { /* */ } render(); return; } // v10.2: peças da ENGRENAGEM que moram no aparelho
  if (c === 'neuro') A.setNeuro(k, el.type === 'checkbox' ? el.checked : k === 'meals' ? el.value.split(/[\s,;]+/).filter((x) => /^\d{1,2}:\d{2}$/.test(x)) : el.value);
  if (c === 'label') A.setLabel(k, el.value);
  if (c === 'primo-art') { try { localStorage.setItem('gamify-ui:primo-art', el.value); } catch { /* */ } render(); }
  if (c === 'milestones') A.updateMilestones(el.value.split(',').map((s) => s.trim().toUpperCase()));
  if (c === 'mode') setMode(el.value);
  if (c === 'vol') setVol(k, +el.value);
  if (c === 'filtro') { ui.filtro[k] = el.value; render(); }
  if (c === 'cursor') { try { localStorage.setItem(CURSOR_KEY, el.value); } catch { /* */ } applyCursor(); }
  if (c === 'routine-list') A.setRoutineList(k, el.value.split('\n'));
});
let inputT = null;
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.input) {
    clearTimeout(inputT);
    inputT = setTimeout(() => {
      const path = el.dataset.input.split('.'), pos = el.selectionStart;
      if (path.length === 2) ui[path[0]][path[1]] = el.value; else ui[path[0]] = el.value;
      render();
      const again = document.querySelector(`[data-input="${el.dataset.input}"]`);
      if (again) { again.focus(); again.setSelectionRange(pos, pos); }
    }, 220);
    return;
  }
  const f = el.closest('form[data-form="sunday"]');
  if (f) {
    const notes = {};
    (S.core.milestones || []).forEach((m, i) => { notes[m] = +f['n' + i].value || 0; });
    const out = f.querySelector('#sun-preview');
    if (out) out.textContent = R.sundayXp(notes, { prazos: f.prazos.checked, pessoas: f.pessoas.checked, quests: f.quests.checked });
  }
});

// ───────────────────────── ARRASTAR E SOLTAR (PC) ─────────────────────────
let dragId = null;
document.addEventListener('dragstart', (e) => { const li = e.target.closest?.('li.task[draggable]'); if (!li) return; dragId = li.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); li.style.opacity = '.4'; });
document.addEventListener('dragend', (e) => { const li = e.target.closest?.('li.task'); if (li) li.style.opacity = ''; document.querySelectorAll('.drag-over').forEach((x) => x.classList.remove('drag-over')); dragId = null; });
document.addEventListener('dragover', (e) => {
  if (!dragId) return;
  const zone = e.target.closest('[data-drop-area],[data-drop-block],[data-drop-cor]');
  if (!zone) return;
  e.preventDefault();
  document.querySelectorAll('.drag-over').forEach((x) => x.classList.remove('drag-over'));
  (e.target.closest('li.task') || zone).classList.add('drag-over');
});
document.addEventListener('drop', (e) => {
  if (!dragId) return;
  const zone = e.target.closest('[data-drop-area],[data-drop-block],[data-drop-cor]');
  if (!zone) return;
  e.preventDefault();
  const before = e.target.closest('li.task')?.dataset.id;
  if (zone.dataset.dropCor) { const t = S.quests.tasks.find((x) => x.id === dragId); if (t && !t.block) { A.setCor(dragId, zone.dataset.dropCor, before !== dragId ? before : undefined); sfx('tab'); return; } } // v8.4: listas por cor
  dropTaskSmart(dragId, { area: zone.dataset.dropArea, block: zone.dataset.dropBlock, before: before !== dragId ? before : undefined });
  sfx('tab');
});

// ───────────────────────── ATALHOS ─────────────────────────
// v9.9: digitar no "depende de…" filtra a lista (tarefas e blocos) e já escolhe a 1ª que bate
document.addEventListener('input', (e) => {
  if (!e.target.matches?.('[data-dep-q]')) return;
  const q = e.target.value.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), sel = e.target.parentElement.querySelector('select');
  let first = null;
  for (const o of sel.options) { if (!o.value) continue; const ok = !q || o.text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(q); o.hidden = !ok; if (ok && !first) first = o; }
  if (q && first) sel.value = first.value;
});
document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) navigator.keyboard?.lock?.(['Escape']).catch?.(() => {}); }); // v9.9: entrou na tela cheia (botão ou F11) = o Esc fica com o app
// v10.8 ROTINA no PC (pedido do dono): arrastar uma hora pra outra COPIA; Ctrl+C / Ctrl+V com o mouse em cima de uma hora
let rotHover = null;
const rotPlan = () => { const r = S.core.routine; return Math.min(ui.rplan ?? r.active ?? 0, r.plans.length - 1); };
document.addEventListener('mouseover', (e) => { rotHover = e.target.closest?.('.rot td[data-key]')?.dataset.key || null; });
// v10.9: os balões de ATIVIDADES/CONTROLE também arrastam: pra uma hora (junta: "A + B"), pra outra lista (copia) ou pra antes de outro balão (muda a ordem).
// Uma hora arrastada pra outra continua COPIANDO (troca); arrastada pra uma lista, as atividades dela entram na lista.
const RDT = 'application/x-gamify-rot';
document.addEventListener('dragstart', (e) => {
  const chip = e.target.closest?.('.rchip[data-v]');
  if (chip) {
    const vals = ROT.sel.some((x) => x.k === chip.dataset.k && x.v === chip.dataset.v) ? ROT.sel.map((x) => x.v) : [chip.dataset.v];
    e.dataTransfer.setData(RDT, JSON.stringify({ from: 'chip', k: chip.dataset.k, i: +chip.dataset.i, vals }));
    e.dataTransfer.setData('text/plain', vals.join(' + ')); e.dataTransfer.effectAllowed = 'copyMove'; chip.classList.add('rot-src'); return;
  }
  const td = e.target.closest?.('.rot td[data-key]'); if (!td) return;
  const v = S.core.routine.plans[rotPlan()].grid[td.dataset.key] || '';
  e.dataTransfer.setData(RDT, JSON.stringify({ from: 'cell', vals: rotParts(v), v })); e.dataTransfer.setData('text/plain', v); e.dataTransfer.effectAllowed = 'copy'; td.classList.add('rot-src');
});
document.addEventListener('dragend', () => document.querySelectorAll('.rot-src, .rot-over').forEach((x) => x.classList.remove('rot-src', 'rot-over')));
const rotTarget = (e) => e.target.closest?.('.rot td[data-key]') || e.target.closest?.('.rchips[data-k]');
document.addEventListener('dragover', (e) => {
  const el = rotTarget(e); if (!el || ![...e.dataTransfer.types].includes(RDT)) return;
  e.preventDefault(); e.dataTransfer.dropEffect = 'copy';
  document.querySelectorAll('.rot-over').forEach((x) => x !== el && x.classList.remove('rot-over')); el.classList.add('rot-over');
});
document.addEventListener('drop', (e) => {
  const el = rotTarget(e); if (!el) return;
  let d; try { d = JSON.parse(e.dataTransfer.getData(RDT) || 'null'); } catch { d = null; }
  if (!d) return;
  e.preventDefault(); el.classList.remove('rot-over');
  if (el.matches('td[data-key]')) { // numa hora
    if (d.from === 'cell') { if (d.v) { A.setRoutineCell(rotPlan(), el.dataset.key, d.v); sfx('drop'); } }
    else if (A.joinRoutineCell(rotPlan(), el.dataset.key, d.vals)) sfx('drop');
    return;
  }
  const k = el.dataset.k, over = e.target.closest?.('.rchip[data-i]');
  if (d.from === 'chip' && d.k === k) { if (over && d.vals.length === 1 && A.routineListMove(k, d.i, +over.dataset.i)) sfx('drop'); return; } // mesma lista: muda a ordem
  const r = A.routineListAdd(k, d.vals); sfx(r ? 'drop' : 'tab'); toast(r ? `→ ${r.n} copiado(s) pra ${k === 'controle' ? 'CONTROLE' : 'ATIVIDADES'}.` : 'Já estavam lá.');
});
document.addEventListener('dblclick', (e) => { const chip = e.target.closest?.('.rchip[data-i]'); if (chip) { e.preventDefault(); ACTIONS['rot-chip-edit']({ k: chip.dataset.k, i: chip.dataset.i }); } });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ROT.edit && e.target.closest?.('.rchip-ren')) { e.stopImmediatePropagation(); ROT.edit = null; render(); } }, true);
/** 📥 COLAR ROTINA: abre um .json só de rotina e cria uma rotina NOVA (a sua não muda) */
function importRotina() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = async () => {
    const file = inp.files?.[0]; if (!file) return;
    let data; try { data = JSON.parse(await file.text()); } catch { toast('Esse arquivo não é uma rotina (JSON inválido).', 'bad'); return; }
    data = data?.gamifyRotina ? data : data?.rotina || data;
    if (!data?.grid) { toast('Esse arquivo não tem uma rotina dentro.', 'bad'); return; }
    const n = Object.keys(data.grid).length, body = data.wake || data.bed;
    openModal(`<form data-form="rot-import" autocomplete="off"><h2>📥 colar rotina</h2><p class="muted">Vai criar a rotina <b>${esc(String(data.name || 'NOVA').toUpperCase())}</b> (${n} horas preenchidas). A sua continua igual: compare e, se gostar, toque em ★ USAR ESTA COMO PRINCIPAL.</p>
      ${data.nota ? `<p class="meta">${esc(String(data.nota).slice(0, 400))}</p>` : ''}
      ${body ? `<label class="row" style="gap:6px;margin-top:8px"><input type="checkbox" name="body"> usar também ${data.wake ? `acordar <b>${esc(data.wake)}</b>` : ''}${data.wake && data.bed ? ' e ' : ''}${data.bed ? `dormir <b>${esc(data.bed)}</b>` : ''} no relógio do corpo (o TOQUE DE RECOLHER segue a hora de dormir)</label>` : ''}
      <div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">📥 CRIAR ROTINA</button></div></form>`);
    FORMS['rot-import'] = (f) => { const r = A.importRoutinePlan(data, { body: !!f.body?.checked }); closeModal(); if (r?.error) { toast(esc(r.error), 'bad'); return; } ui.rplan = r.i; sfx('upgrade'); render(); toast(`📥 Rotina <b>${esc(r.name)}</b> criada. Compare com a sua.`, 'good'); };
  };
  inp.click();
}
document.addEventListener('keydown', (e) => {
  if (!rotHover || !(e.ctrlKey || e.metaKey) || !/^[cv]$/i.test(e.key) || modalOpen() || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || getSelection()?.toString()) return;
  if (!document.querySelector(`.rot td[data-key="${rotHover}"]`)) return;
  e.preventDefault();
  if (e.key.toLowerCase() === 'c') { ROT.clip = S.core.routine.plans[rotPlan()].grid[rotHover] || ''; sfx('pick'); toast(`📋 Copiado <b>${esc(ROT.clip || 'VAZIO')}</b> (Ctrl+V cola onde o mouse estiver)`); }
  else if (ROT.clip != null) { A.setRoutineCell(rotPlan(), rotHover, ROT.clip); sfx('drop'); }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (modalOpen()) { document.activeElement?.blur?.(); closeModal(); } return; } // blur antes: salva o texto em edição
  // v9.9: F11 usa a tela cheia do APP (a do navegador não deixa o app segurar o Esc: o Esc saía da tela cheia em vez de fechar a janela)
  if (e.key === 'F11') { e.preventDefault(); ACTIONS.fullscreen(); return; }
  // v9.9: Enter no título de uma janela (bloco, tarefa) salva e fecha; Shift+Enter quebra a linha
  if (e.key === 'Enter' && !e.shiftKey && e.target.matches?.('.modal textarea.mtitle')) { e.preventDefault(); e.target.form?.requestSubmit(); return; }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openFind(); return; } // v8.5: busca rápida
  if (modalOpen() || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable) return; // v6: escrevendo num balão do mapa, as letras não viram atalho
  const r = ROUTES.find((x) => x[4] && x[4] === e.key.toLowerCase());
  if (r) { location.hash = '#' + r[0]; return; }
  if (e.key === ' ') { e.preventDefault(); openPrimoHub(); }
  if (e.key === 'n') ACTIONS.mode();
  if (e.key === '/') { e.preventDefault(); location.hash = '#quests'; setTimeout(() => document.querySelector('form[data-cor="urg"] input, form[data-area="hoje"] input')?.focus(), 60); }
});

// ───────────────────────── RELÓGIO: cronômetros, virada do dia, dia/noite ─────────────────────────
let lastDay = today();
setInterval(() => {
  const now = Date.now();
  document.querySelectorAll('[data-countdown]').forEach((el) => { el.textContent = mmss(+el.dataset.countdown - now); });
  document.querySelectorAll('[data-clock]').forEach((el) => { el.textContent = new Date().toLocaleTimeString('pt-BR'); }); // v6 memento mori
  if (S.loja) for (const p of S.loja.purchases.filter((p) => p.status === 'using' && p.endsAt <= now)) {
    A.finishItem(p.id); sfx('bell'); toast(`⏰ Acabou: <b>${esc(p.item)}</b>. De volta pra fogueira.`, 'gold');
  }
}, 1000);
setInterval(() => { applyMode(); if (today() !== lastDay) { lastDay = today(); started = false; A.resync?.(); render(); } }, 60000);
setInterval(() => { try { if (S.quests) checkAvisos(); } catch { /* */ } }, 20000); // v9.2: aviso 10 min antes do que tem horário
setTimeout(() => { try { if (S.quests) checkAvisos(); } catch { /* */ } }, 4000);

window.addEventListener('hashchange', () => { closeModal(); render(); scrollTo(0, 0); sfx('tab'); });
let pendingRender = false;
const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && $main.contains(document.activeElement);
document.addEventListener('focusout', () => setTimeout(() => { if (pendingRender && !typing()) { pendingRender = false; render(); } }, 0));
onChange((why) => {
  if (why === 'status') { if (status.loaded && S.core) { document.getElementById('top').innerHTML = header(); window.__drivePill?.(); } else render(); return; }
  if (why === 'remote' && started && typing()) { pendingRender = true; return; }
  render();
});
// lo-fi volta sozinho no primeiro toque, se estava ligado
document.addEventListener('pointerdown', () => { if (prefs.on && !ambienceOn()) { startAmbience(); render(); } }, { once: true });
window.__deaccent = deaccent;
// v8.3: no celular, ao tocar num campo, a tela rola até ele depois que o teclado abre (o teclado cobria o último bloco)
document.addEventListener('focusin', (e) => {
  const el = e.target;
  if (!/INPUT|TEXTAREA/.test(el?.tagName) || innerWidth > 860 || el.closest('.overlay, aside.postit')) return;
  setTimeout(() => { try { const vv = window.visualViewport, r = el.getBoundingClientRect(), h = vv ? vv.height : innerHeight; if (r.bottom > h - 12 || r.top < 60) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch { /* */ } }, 380);
});
// v10.7 TOQUE DE RECOLHER: a cada 30 s confere se os 15 min pagos acabaram (volta a tela de dormir) e a compra automática
{ let lastCf = null; setInterval(() => { if (!S.core || document.hidden) return; const c = R.curfewState(S); if (c?.auto) A.autoSleepLate(); const k = c ? (c.paid ? 'p' : 'l') : ''; if (lastCf !== null && k !== lastCf && !document.querySelector('.overlay')) render(); lastCf = k; }, 30000); }
// v10.7 (pedido do dono: "a barra de rolagem da janela rola muito e pula o meio"): na roda do mouse, a janela anda passos menores
// e macios (um alvo que soma os giros, sem perder nenhum), e o que sobra não vaza pra página de trás. Touchpad continua nativo.
document.addEventListener('wheel', (e) => {
  const m = e.target.closest?.('.modal');
  if (!m || e.ctrlKey || e.shiftKey) return;
  const inner = e.target.closest('textarea, select, .list, .qpop');
  if (inner && inner !== m && inner.scrollHeight > inner.clientHeight + 2) return;
  const max = m.scrollHeight - m.clientHeight;
  if (max <= 2) { e.preventDefault(); return; }
  const dy = e.deltaMode === 1 ? e.deltaY * 18 : e.deltaMode === 2 ? e.deltaY * m.clientHeight : e.deltaY;
  if (Math.abs(dy) < 40) return; // touchpad: rolagem fina, deixa o navegador
  e.preventDefault();
  const step = Math.sign(dy) * Math.min(m.clientHeight * 0.22, 90, Math.abs(dy) * 0.6);
  m._ty = Math.max(0, Math.min(max, (m._tyAt && Date.now() - m._tyAt < 260 ? m._ty : m.scrollTop) + step));
  m._tyAt = Date.now();
  m.scrollTo({ top: m._ty, behavior: 'smooth' });
}, { passive: false });
// v8.8: ↘ virar subtarefa de outro bloco (escolhe na janela do bloco e confirma)
document.addEventListener('change', async (e) => {
  const sel = e.target.closest?.('[data-merge-into]'); if (!sel || !sel.value) return;
  const src = S.quests.blocks.find((b) => b.id === sel.dataset.mergeInto), dst = S.quests.blocks.find((b) => b.id === sel.value);
  if (!src || !dst || !(await ask('Virar subtarefa?', `"${src.title}" vira uma tarefa dentro de "${dst.title}", e as tarefas dele viram passos ↳. Dá pra desfazer no ↩.`, 'VIRAR SUBTAREFA'))) { sel.value = ''; return; }
  closeModal(); const r = A.mergeBlockInto(src.id, dst.id); if (r?.error) { toast(esc(r.error), 'bad'); return; } sfx('ready'); setTimeout(() => jumpBlock(dst.id), 60);
});
// v8.5: setinha bem pequena pra voltar ao topo (aparece depois de rolar)
{ const b = document.createElement('button'); b.id = 'totop'; b.type = 'button'; b.dataset.act = 'to-top'; b.title = 'Voltar ao topo'; b.setAttribute('aria-label', 'Voltar ao topo'); b.textContent = '▲'; document.body.appendChild(b);
  addEventListener('scroll', () => b.classList.toggle('on', scrollY > 600), { passive: true }); }
// v9 (guia de interface, etapa 2): BRASINHAS VERMELHAS NO AR à noite. Só CSS anima; aparecem com o tema escuro (html[data-mode="night"])
if (!document.getElementById('brasas')) {
  const b = document.createElement('div'); b.id = 'brasas'; b.setAttribute('aria-hidden', 'true');
  b.innerHTML = Array.from({ length: 10 }, (_, i) => `<i style="left:${((i * 9.7 + 4) % 96).toFixed(1)}%;animation-delay:${(-i * 1.7).toFixed(1)}s;animation-duration:${12 + (i % 4) * 2}s"></i>`).join('');
  document.body.prepend(b);
}
applyMode();
applyCursor();
init();
