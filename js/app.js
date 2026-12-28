// APP — liga tudo: abas (como na planilha), dia/noite, cliques, janelas, PRIMO, SOS, arrastar e soltar, sons.
import { layoutMural } from './mural.js';
import { extendOrganiza, destBlock } from './organiza.js';
import { porta, openInbox, inboxBtn } from './porta.js';
import { natuBtn, natuCycle, natuMsg } from './natu.js'; // v13.1
import { momentoBtn, momentoTroca, momentoMsg, agendaZoom } from './momento.js'; // v13.2
import { ideiaBtn, seteCheck, extendIdeias } from './ideias.js'; // v12.2 💡 caixa de entrada · 📅 máximo 7 por dia
import { extendLobo } from './lobo.js';
import { extendPagamentos, askCarteira } from './pagamentos.js';
import { extendQuebrar } from './quebrar.js';
import { showParada } from './bau.js';
import { festa, comboPill, stickerZoom, chapterCard } from './festa.js';
import { extendLista } from './lista.js';
import { ligarCampos } from './campos.js';
import { maybeFazedor, extendFazedor } from './fazedor.js';
import { vilaReage, vilaViva, bark } from './vila.js';
import { diaLimpoNovo } from './estat.js';
import { extendRelatorio } from './relatorio.js';
import { checkAvisos } from './planos.js';
import { setDue } from './remarcar.js';
import { FALAS, NOMES, quem, fig } from './elenco.js';
import { S, status, init, onChange, replaceAll, exportAll } from './store.js';
import * as A from './actions.js';
import * as R from './rules.js';
import { esc, today, addDays, weekday, fmtDM, fmtN, uid, lightNow, weekStart } from './util.js';
import { openModal, closeModal, ask, toast, modalOpen, segBar, toggleRitSteps, passosEd, wirePassos } from './ui.js';
import { px } from './icons.js';
import { embers, confetti, floatXp, fireworks, poof } from './fx.js';
import { sfx, startAmbience, stopAmbience, ambienceOn, prefs, setVol, toggleMute, voz } from './audio.js';
import { viewQuests, togglePin, curfewSkip, qsortOf, filaCard, extendQuests } from './views/quests.js';
import { jornadaPartes } from './views/survival.js';
import { viewAgenda } from './views/agenda.js';
import { viewShop, mmss, feiraMoedas } from './views/shop.js';
import { viewConquistas, viewRegras, conqCatOf, extendExtras } from './views/extras.js';
import { sceneBanner, mountScenes } from './cenas.js';
import { isCollapsed, toggleCollapse, enhance, extendRecolher } from './recolher.js';
import { viewArquivo, extendArquivo } from './views/arquivo.js';
import { applyTheme } from './tema.js';
import { maybeBrief, extendAbertura } from './abertura.js';
import { primoThink } from './claude.js';
import { extendConforto, animateProgress, captureFocus, checkMilestones } from './conforto.js';
import { gridOrder, extendPainel } from './painel.js';
import { dropTaskSmart, extendArrastar } from './arrastar.js';
import { extendFogueira } from './fogueira.js';
import { extendEditores } from './editores.js';
import { extendPrimo, openPrimoHub, primoFeedback, primoReact, primoAfterRender, cmdMenu } from './primo.js';
import { extendEmdia } from './emdia.js';
import { extendDrive, driveSoon, drivePill, driveWelcome } from './drive.js';
import { extendImgs } from './imgs.js';
import { autoSnapshot, backupBanner, extendBackup, markBackup, restoreDocs } from './backup.js';
import { tripBanner, tripCheck, extendTrip } from './trip.js';
import { extendReview } from './review.js';
import { extendPlanos, diaCard } from './planos.js';
import { extendModelos } from './modelos.js';
import { extendEspera } from './espera.js';
import { viewAgora } from './views/agora.js';
import { extendBujo, afterRenderBujo } from './bujo.js';
import { extendSelecao, selPaint, selRange, selToggle } from './selecao.js';
import { extendMover } from './mover.js';
import { extendRitLista } from './ritlista.js'; // v13.4 +1 +3 +7 · ↻ ZERAR · ⇄ // v13.2 Alt + setas
import { perksGo, applyCursor, CURSOR_KEY } from './telas.js';
import { extendMapa } from './mapa.js';
import { ROT, rotParts } from './views/rotina.js';
import { extendPraga, extendPraga2, pragaPaint, pragaBanner, banhoSal, pragaGuide, salToast } from './praga.js';
import { renderPostit } from './postit.js';
import { rebuildText, voltaOf, cobraOf, waitPatch, editTask, editBlock, distribute, editRitual, editHabits, editBoss, tour, mystery, windowModal, stepPrompt } from './janelas.js';
import { openFind } from './busca.js';
import { sos, sosTimerFor, runAi } from './sos.js';
import { pausaCheck } from './pausa.js'; // v12.1: 🧹 pausa da casa
import './nativos.js'; // v10.20: legenda, lista de escolha e calendário no papel do app

// abas na mesma ordem da planilha
/** v13.0 (pedido do dono: "só 5 abas"): ESTATÍSTICAS e CONQUISTAS viraram UMA página, a JORNADA (#conquistas).
 *  #survival, #domingo e #rotina continuam funcionando (atalhos, IR ATÉ, links antigos): trocam o endereço e rolam até o pedaço. */
const viewJornada = (u) => viewConquistas(u, jornadaPartes(u));
function jornadaVai(u, id, topo = false) {
  setTimeout(() => { history.replaceState(null, '', '#conquistas'); render(); setTimeout(() => { const el = document.getElementById(id); if (el && !topo) el.scrollIntoView({ block: 'start' }); else scrollTo(0, 0); }, 120); }, 0);
  return viewJornada(u);
}
const ROUTES = [
  ['agora', 'AGORA', 'quests', viewAgora, ''], // v10.16: a tela calma que abre o app (só o de hoje + 1 plano)
  ['quests', 'MISSÕES', 'quests', viewQuests, 'q'], ['agenda', 'AGENDA', 'agenda', viewAgenda, 'a'], /* v13.1 (pedido do dono): MISSÕES antes da AGENDA */ ['survival', 'ESTATÍSTICAS', 'survival', (u) => jornadaVai(u, 'v-ritmo', true), 's'], // v10.24 (pedido do dono): a AGENDA (MEU DIA) é a 1ª aba e abre o app
  ['shop', 'FEIRA', 'shop', viewShop, 'l'], ['domingo', 'REFLEXÃO', 'domingo', (u) => { openUp(['c:survival:ritmo']); return jornadaVai(u, 'v-ritmo'); }, 'b'], ['conquistas', 'JORNADA', 'conquistas', viewJornada, ''],
  ['filtro', 'FILTRO', 'filtro', (u) => { setTimeout(() => history.replaceState(null, '', '#agenda'), 80); return viewAgenda(u); }, 'f'], ['rotina', 'ROTINA', 'rotina', (u) => jornadaVai(u, 'v-rotina'), 'r'],
  ['arquivo', 'ARQUIVO', 'arquivo', viewArquivo, ''], ['regras', 'REGRAS', 'regras', viewRegras, 'p'], // v10.2: a ordem segue o caminho do dia (pedido do dono): MISSÕES → SOBREVIVÊNCIA → AGENDA → FEIRA → CONQUISTAS → ARQUIVO → PERKS
  // v8.5: a FILA DE PRAZOS sozinha numa tela (atalho do app instalado: segure o ícone no celular, ou clique com o direito na barra do PC)
  ['fila', 'FILA', 'agenda', () => `<div class="page-title"><div><h1><em>fila de prazos</em>.</h1></div></div>${filaCard(today())}`, ''],
  // v10 (pedido do dono: "um gadget mostrando meu dia"): página leve só com o MEU DIA de hoje (atalho no ícone do app: segure o ícone → Meu dia)
  ['hoje', 'MEU DIA', 'agenda', () => `<div class="page-title"><div><h1><em>meu dia</em>.</h1></div><div class="page-actions"><button class="btn pri" data-act="dia-png" data-d="${today()}">📸 MANDAR PRO WHATSAPP</button><button class="btn" data-act="listas">📝 LISTA RÁPIDA</button><a class="btn" href="#quests">ABRIR O APP ▸</a></div></div>${diaCard({ agDay: 0 }, false)}`, ''],
];
/** a ordem das abas de cima é sua: arraste uma aba sobre outra */
const HIDDEN_TABS = ['agora', 'filtro', 'fila', 'hoje', 'domingo', 'rotina', 'survival', 'arquivo']; // v11: SOBREVIVÊNCIA e ARQUIVO viraram sub-abas (SUBS) // v9.5: a ROTINA mora dentro da SOBREVIVÊNCIA
 // v6.1: o FILTRO mora dentro da AGENDA · v8.5: a FILA é só pelo atalho
/** v11 (pedido do dono: juntar abas): 5 abas em cima; a AGENDA tem AGENDA | SOBREVIVÊNCIA e o LIVRO tem LIVRO | ARQUIVO. v11.4 (pedido do dono): o LIVRO se chama REGRAS (aba e sub-aba).
 *  As rotas #survival e #arquivo continuam existindo (atalhos, IR ATÉ, links antigos): só não têm aba própria.
 *  A aba de cima lembra a última sub-aba aberta (gamify-ui:sub:<aba>). */
// v12.1 (pedido do dono): a SOBREVIVÊNCIA (as análises do app) saiu da AGENDA e virou ESTATÍSTICAS na JORNADA (era CONQUISTAS); os hábitos do dia ficam também no MEU DIA
const SUBS = { regras: [['regras', 'REGRAS', 'regras'], ['arquivo', 'ARQUIVO', 'arquivo']] };
const mainOf = (k) => Object.keys(SUBS).find((m) => SUBS[m].some(([s]) => s === k)) || k;
const subHref = (m) => { try { const s = localStorage.getItem('gamify-ui:sub:' + m); return SUBS[m]?.some(([k]) => k === s) ? s : m; } catch { return m; } };
const subBar = (cur) => { const m = mainOf(cur); if (!SUBS[m]) return ''; try { localStorage.setItem('gamify-ui:sub:' + m, cur); } catch { /* */ } return `<nav class="subtabs" aria-label="Sub-abas">${SUBS[m].map(([k, n, ic]) => `<a href="#${k}" class="${k === cur ? 'on' : ''}" ${k === cur ? 'aria-current="page"' : ''}>${px(ic, 12)}${n}</a>`).join('')}</nav>`; };
function tabOrder() {
  let saved = [];
  try { if (!localStorage.getItem('gamify-ui:tabs-v131')) { localStorage.removeItem('gamify-ui:tabs'); localStorage.setItem('gamify-ui:tabs-v131', '1'); } } catch { /* */ } // v10.2: a ordem nova vale uma vez (depois, arrastar continua mudando)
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
// v12.6 (pedido do dono: "a logo com a fogueirinha está estranha"): fogueirinha desenhada (chama em duas camadas sobre dois troncos cruzados)
const LOGO_SVG = `<svg class="logo-fogo" viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><path d="M16 2.5c3.2 5 8.6 8.4 8.6 14.6a8.6 8.6 0 0 1-17.2 0c0-4.3 2.2-6.8 4.4-8.6 0 3 1 5.1 3.1 5.4-1-4.2-.2-8.2 1.1-11.4z" fill="#e0783b"/><path d="M16.2 11.5c2 3 4.2 5.1 4.2 8.3a4.4 4.4 0 0 1-8.8 0c0-2.1 1-3.4 2.2-4.3 0 1.3.6 2.3 1.6 2.5-.4-2.2 0-4.5.8-6.5z" fill="#f2c25a"/><rect x="4" y="24.2" width="24" height="4.2" rx="2.1" fill="#8a5a3a" transform="rotate(-13 16 26.3)"/><rect x="4" y="24.2" width="24" height="4.2" rx="2.1" fill="#6e4630" transform="rotate(13 16 26.3)"/></svg>`;
function header() {
  const tot = R.totals(S), ch = S.core.chapter || {};
  const using = S.loja.purchases.filter((p) => p.status === 'using');
  const night = document.documentElement.dataset.mode === 'night';
  // v5.16: GAMIFY como logo; onde os dados estão vira um iconezinho com legenda (sem textinho)
  const where = status.mode === 'local' ? ['💻', 'Seus dados estão só neste aparelho. Conecte o Google Drive em PERKS pra sincronizar.'] : status.error ? ['⚠', 'Erro ao salvar: ' + status.error] : status.saving ? ['⏳', 'Salvando…'] : ['☁', 'Salvo no Google Drive'];
  return `<span class="brand"><a class="logo" href="#agenda" title="GAMIFY">${LOGO_SVG}<span class="lgo">GAMIFY</span></a><span class="savewhere ${status.error ? 'bad' : ''}" title="${esc(where[1])}" aria-label="${esc(where[1])}">${where[0]}</span></span>
    <!-- v12.5 (pedido do dono): o NÍVEL saiu do topo (mora na FEIRA); no lugar, a BUSCA grande: achar qualquer tarefa, bloco ou ritual -->
    <button type="button" class="busca-top" data-act="find" title="Buscar e ir direto (Ctrl+K)" aria-label="Buscar"><span class="bt-i">🔍</span><span class="bt-ph">procurar tarefa, bloco, ritual…</span><kbd>Ctrl K</kbd></button>
    <div class="row" style="gap:6px;flex-wrap:nowrap">
      <div class="wallet"><button type="button" class="btn sm colpage" data-act="collapse-page" title="Recolher ou abrir tudo desta página" aria-label="Recolher ou abrir tudo">▸ <span class="m-hide">RECOLHER</span></button>${cmdMenu()}${momentoBtn()}${natuBtn()}${ideiaBtn()}${inboxBtn()}${drivePill()}</div><!-- v12.6 (pedido do dono): XP, FERRO e 🎟 saíram do topo; moram só na FEIRA -->
      <div class="tools">${using.map((p) => `<button class="timer-chip" data-act="goto-bag" title="${esc(p.item)}" data-countdown="${p.endsAt}">${mmss(p.endsAt - Date.now())}</button>`).join('')}
        <button class="btn sm" data-act="undo" data-undo-btn ${A.undoState().undo ? '' : 'disabled'} title="Desfazer (Ctrl+Z)" aria-label="Desfazer">↩</button><button class="btn sm" data-act="redo" data-redo-btn ${A.undoState().redo ? '' : 'disabled'} title="Refazer (Ctrl+Y)" aria-label="Refazer">↪</button>
        <button class="btn sm" data-act="mode" title="Dia/noite (N)">${px(night ? 'moon' : 'sun', 12)}</button>
        <button class="btn sm ${ambienceOn() ? 'pri' : ''}" data-act="music" title="Música da aba">${px('music', 12)}</button>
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
  if (window.__arrastando && Date.now() - window.__arrastando < 60000) { window.__renderDepois = true; return; } // v10.23 (bug do dono: "o bloco congelou na tela"): redesenhar no meio do arrasto deixava o bloco segurado solto e parado; espera soltar
  let cur = route();
  if (status.empty) { $main.innerHTML = welcome(); return; }
  if (!S.core || !S.quests || !S.marks || !S.loja) { $main.innerHTML = '<div class="empty px" style="padding:60px;text-align:center">carregando…</div>'; return; }
  if (!started) {
    started = true;
    autoSnapshot(); // cópia de segurança do dia, antes de o app ajustar qualquer coisa sozinho
    A.startup();
    // v10.24 (pedido do dono): abrir o app SEM # cai na AGENDA, no MEU DIA de hoje (a TELA DO AGORA virou escolha na ENGRENAGEM, desligada de fábrica)
    if (!location.hash || location.hash === '#') { const ag = S.core.settings?.neuro?.agora === true; history.replaceState(null, '', ag ? '#agora' : '#agenda'); cur = ag ? 'agora' : 'agenda'; if (!ag) { try { localStorage.setItem('gamify-ui:dia-sem', agendaZoom()); } catch { /* */ } ui.agDay = 0; } /* v13.1 (pedido do dono): a AGENDA abre na SEMANA */ }
    { const sf = S._startFb; S._startFb = null; if (sf && (sf.released?.length || sf.voltou?.length || sf.aguardou?.length || sf.voltouCiclo?.length)) setTimeout(() => A.notify?.({ released: sf.released, voltou: sf.voltou, aguardou: sf.aguardou, voltouCiclo: sf.voltouCiclo }), 1800); } // v10.7: liberou/voltou enquanto o app estava fechado
    if (S._ladderUp) toast(`🪜 <b>7 dias seguidos na meta!</b> Ela subiu um degrau: agora é ${R.dailyGoal(S).goal} XP. O difícil está virando fácil.`, 'good');
    if (S._ladderDown) toast(`🪜 Semana mais fraca: a meta desceu um degrau (${R.dailyGoal(S).goal} XP). Sem culpa: ela volta a subir com 7 dias bons.`, 'good');
    if (S._blowHit && R.blowState(S).mode !== 'nenhum') toast(`💥 <b>${R.BLOW_EVERY} prazos estourados</b>: a loja fica ${Math.round((R.BLOW_MULT - 1) * 100)}% mais cara por ${R.BLOW_DAYS} dias.`, 'bad');
    else if (S._blowNew) toast(`💥 ${S._blowNew} prazo(s) estourou(aram). Faltam ${R.blowState(S).left} pro castigo.`);
    try { if (!localStorage.getItem('gamify-ui:tour')) setTimeout(tour, 600); else tripCheck(); } catch { /* */ }
  }
  { const aberto = !!document.querySelector('details.tmenu[open]'); document.getElementById('top').innerHTML = header(); window.__drivePill?.(); if (aberto) document.querySelector('details.tmenu')?.setAttribute('open', ''); } // v12.9: o ☰ continua aberto se a tela redesenhar
  document.getElementById('tabs').innerHTML = tabOrder().map(([k, n, ic]) => `<a href="#${SUBS[k] ? subHref(k) : k}" draggable="true" data-tabk="${k}" class="${k === mainOf(cur) ? 'on' : ''}">${px(ic, 12)}${n}</a>`).join('');
  const bn = (k, n, ic, cls = '') => `<a href="#${SUBS[k] ? subHref(k) : k}" class="${cls} ${k === mainOf(cur) ? 'on' : ''}">${px(ic, 18)}${n}</a>`;
  document.getElementById('bottom').innerHTML = bn('quests', 'MISSÕES', 'quests') + bn('agenda', 'AGENDA', 'agenda') + bn('shop', 'FEIRA', 'shop', 'primo-btn') + bn('conquistas', 'JORNADA', 'conquistas') + bn('regras', 'REGRAS', 'regras');
  const banners = [];
  const calma = cur === 'agora'; // v10.16 TELA DO AGORA: sem avisos de backup, viagem e Praga por cima (eles continuam nas outras abas)
  if (status.error) banners.push(`<div class="banner bad">${esc(status.error)}</div>`);
  if (status.stale) banners.push('<div class="banner info">Ainda não consegui confirmar os dados com o servidor. Pode estar desatualizado.</div>');
  if (status.mode === 'local' && !localStorage.getItem('gamify-ui:localok')) setTimeout(() => { try { localStorage.setItem('gamify-ui:localok', '1'); } catch { /* */ } }, 20000);
  if (status.mode === 'local' && !status.error && !calma && !localStorage.getItem('gamify-ui:localok')) banners.push(typeof window.claude === 'undefined' ? '<div class="banner info">📱 Dados só neste aparelho. Drive: REGRAS → AJUSTES.<button class="btn sm ghost" data-act="local-ok">ENTENDI</button></div>' : '<div class="banner info">Modo local: os dados ficam só neste navegador. Abra pelo link do claude.ai pra sincronizar celular e PC.</div>');
  if (!status.error && !calma) banners.push(backupBanner());
  if (!calma) banners.push(tripBanner());
  try { pragaPaint(); if (!calma) banners.push(pragaBanner()); } catch (err) { console.error(err); }
  const y = scrollY, refocus = captureFocus(), sideY = $main.querySelector('.side')?.scrollTop || 0, redraft = captureDrafts();
  const flip = flipCapture(cur); // v10.7: onde cada tarefa estava, pra ela deslizar até o lugar novo
  let bodyHtml;
  $main.dataset.route = cur; // v10.5: o CSS sabe em que aba está
  try { bodyHtml = subBar(cur) + (calma ? '' : sceneBanner(cur, ui, cur === 'shop' ? feiraMoedas() : '')) + ROUTES.find((r) => r[0] === cur)[3](ui); } catch (err) {
    console.error(err);
    bodyHtml = `<div class="banner bad"><b>Erro ao desenhar esta aba:</b> ${esc(String(err?.message || err))}<br><small>${esc(String(err?.stack || '').split('\n').slice(1, 4).join(' · '))}</small><br>Recarregue com Ctrl+Shift+R. Se continuar, me mande esta mensagem.</div>`;
  }
  // v10.7 TOQUE DE RECOLHER pago: depois da hora de dormir, sem os 15 min pagos, todas as abas mostram a tela de dormir (PERKS continua aberto pra ajustar a hora)
  const cf = R.curfewState(S);
  if (cf && !cf.paid && cur !== 'regras') bodyHtml = recolherView(cf);
  if (cf?.auto && !document.hidden) setTimeout(() => { if (R.curfewState(S)?.auto && !document.hidden) A.autoSleepLate(); }, 1500);
  $main.innerHTML = banners.join('') + bodyHtml;
  $main.style.removeProperty('--wfill'); // v12.9: a cor da janela não pinta mais a página (fica só no quadro da janela, .qjan)
  setStick();
  scrollTo(0, y);
  try { layoutMural($main); window.__vportRefresh?.(); } catch (err) { console.error(err); } // v11.3: o MURAL voltou (post-its soltos no PC)
  flipPlay(flip);
  try { mountScenes(); } catch (err) { console.error(err); }
  deaccent(document.body);
  try { comboPill(); } catch { /* */ } // v10.12: a chama do combo no canto
  try { porta(); } catch (err) { console.error(err); } // v10.9 UMA PORTA SÓ: no máximo 1 janela sozinha ao abrir; o resto na caixinha 📬
  try { afterDraw(cur); } catch (err) { console.error(err); }
  try { animateProgress(); gridOrder(cur); } catch (err) { console.error(err); }
  try { afterRenderBujo(); } catch (err) { console.error(err); }
  try { selPaint(); } catch (err) { console.error(err); } // v10.7: as tarefas selecionadas continuam marcadas depois do redesenho
  try { renderPostit(); } catch (err) { console.error(err); }
  try { pragaGuide(); } catch (err) { console.error(err); }
  document.getElementById('lobo-termo')?.remove(); // v10.1 (pedido do dono): o lobo-termômetro do canto saiu (o lugar é do post-it no celular)
  try { tabTools(); } catch (err) { console.error(err); }
  tips($main); // v6.1: os afterRender acima ainda acrescentam botões; eles também ganham legenda
  refocus();
  redraft();
  const side = $main.querySelector('.side'); // o painel da direita tem rolagem própria: volta pra onde estava
  if (side && sideY) side.scrollTop = sideY;
}
/** v13.2 (pedido do dono: "o RECOLHER sai de todos os lugares e fica fixo na barrinha lá em cima"): um botão só no topo,
 *  à esquerda do ☰, que recolhe ou abre TUDO o que dá pra recolher na página de agora (cartões, banners, blocos, grupos da LISTA…). */
const tabKeys = () => [...new Set([...$main.querySelectorAll('[data-act="collapse"][data-k]')].filter((x) => !x.closest('.modal, .side, .postit') && x.checkVisibility?.() !== false).map((x) => x.dataset.k))];
const shutK = (k) => (k.startsWith('cadopen:') ? !isCollapsed(k) : isCollapsed(k)); /* a caderneta guarda o contrário: a chave marca ABERTA */
function tabTools() {
  const b = document.querySelector('#top .colpage'); if (!b) return;
  const keys = tabKeys(), all = keys.length > 0 && keys.every(shutK);
  b.disabled = !keys.length;
  b.innerHTML = `${all ? '▾' : '▸'} <span class="m-hide">${all ? 'ABRIR' : 'RECOLHER'}</span>`;
  b.title = all ? 'Abrir tudo desta página' : 'Recolher tudo desta página';
}
/** onde termina o topo (cabeçalho + abas) na tela agora: a barra das janelas do QUESTS e o painel da direita ficam presos logo abaixo.
 *  O topo só acompanha a primeira tela de rolagem; quando ele sai, os dois sobem e aproveitam o espaço. */
let stickV = -1, stickRaf = 0;
const phoneMQ = matchMedia('(max-width: 860px)');
function setStick() {
  // v10.24 (pedido do dono: "celular com FPS baixo"): no celular o topo rola junto, então quem gruda gruda no alto da tela (0).
  // Antes a variável mudava a cada quadro da rolagem e o celular recalculava o estilo da página INTEIRA (2,3 s a cada 3 s rolando).
  const v = phoneMQ.matches ? 0 : Math.max(0, Math.round(document.getElementById('tabs').getBoundingClientRect().bottom || document.getElementById('top').getBoundingClientRect().bottom));
  if (v !== stickV) { stickV = v; document.documentElement.style.setProperty('--stick', v + 'px'); }
}
const stickSoon = (e) => { if (e?.type === 'scroll' && phoneMQ.matches && stickV === 0) return; if (!stickRaf) stickRaf = requestAnimationFrame(() => { stickRaf = 0; setStick(); }); };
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
const ACT_TIP = { check: 'Marcar como feita', 'edit-task': 'Abrir a tarefa', 'edit-block': 'Abrir o bloco', 'edit-boss': 'Abrir o boss', jump: 'Ir até a tarefa', explain: 'O que é isso? Toque pra ver', del: 'Apagar', close: 'Fechar', 'go-block': 'Ir até o bloco', habit: 'Toque: ✓ fiz → − folga → vazio', collapse: 'Recolher ou abrir', 'rot-cell': 'Escrever o que fazer nesse horário', 'day-status': 'Ver os buffs e debuffs desse dia' };
function tips(root) {
  for (const el of root.querySelectorAll('[data-act], button, .chip')) {
    if (el.title || el.dataset.tip) continue;
    const t = el.getAttribute('aria-label') || ACT_TIP[el.dataset.act] || (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (t && t.length <= 60) el.title = t;
  }
}
function deaccent(root) {
  tips(root);
  // v9.5 (pedido do dono): o GOLD se chama FERRO na tela (material raro que o FERREIRO gasta pra forjar); a chave nos dados continua 'gold'
  const wv = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (/gold|breakdown|survival/i.test(n.nodeValue) && !n.parentElement?.closest('textarea,input,[contenteditable]') ? 1 : 3) });
  const lv = []; for (let n = wv.nextNode(); n; n = wv.nextNode()) lv.push(n);
  for (const n of lv) n.nodeValue = n.nodeValue.replace(/\bGOLD\b/g, 'FERRO').replace(/\bGold\b/g, 'Ferro').replace(/\bgold\b/g, 'ferro').replace(/\bBREAKDOWN( MACHINE)?\b/g, 'GERAL').replace(/\bSURVIVAL\b/g, 'JORNADA');
  // v11: a fonte nova (Pixelify Sans) desenha acento: os rótulos não perdem mais os acentos (MISSÕES, SOBREVIVÊNCIA…)
  // v5.16: dinheiro aparece como "$" no app todo (o 💰 continua guardado nos dados, é o marcador)
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.nodeValue.includes('💰') ? 1 : 3) });
  const list = []; for (let n = w.nextNode(); n; n = w.nextNode()) list.push(n);
  for (const n of list) n.nodeValue = n.nodeValue.replace(/\s?💰/g, '$');
}
function welcome() {
  return `<div style="max-width:560px;margin:10vh auto;text-align:center"><h1 class="acc" style="font-size:26px">GAMIFY</h1><p class="muted">Metas, tarefas e hábitos como um jogo de verdade.</p>
    <div class="row" style="justify-content:center;margin-top:20px"><button class="btn pri" data-act="new-game">▶ JOGO NOVO</button><button class="btn" data-act="backup-import">IMPORTAR BACKUP</button></div>${driveWelcome()}</div>`; // v12.7: e BAIXAR DO DRIVE
}
// ───────────────────────── RECOMPENSAS NA TELA ─────────────────────────
A.onFeedback((fb) => {
  driveSoon(render);
  if (S._autoStar) { const t = S._autoStar; S._autoStar = null; setTimeout(() => toast(`⭐ <b>${esc(String(t.text).replace(/^(↳|>)\s*/, '').slice(0, 50))}</b> foi adiada ${t.rs}x: virou CHATA (vale x2). Tirar: abra a tarefa e desmarque a ⭐.`, 'gold'), 400); } // v10.7
  const soConcluir = Date.now() - (window.__soConcluir || 0) < 2000; // v11.2: arrastou pra FEITA no MEU DIA = só conclui, sem janela depois
  if (fb.task?.st === 'done' && fb.task.valor?.v && !soConcluir) askCarteira(fb.task); // v10.13: entrou dinheiro? a EVE LÃ pergunta se lança na CARTEIRA
  try { vilaReage(fb); } catch (err) { console.error(err); }
  try { pausaCheck(fb); } catch (err) { console.error(err); } // v12.1 🧹 PAUSA DA CASA
  setTimeout(() => { try { seteCheck(); } catch (err) { console.error(err); } }, 450); // v12.2: dia com mais de 7 = escolher as prioridades
  // v11.5 (pedido do dono): o MEU DIA ficou limpo (fez e não sobrou nada) = o PRIMO parabeniza, uma vez por dia
  if (fb.task?.st === 'done' || fb.ritual) { const n = diaLimpoNovo(); if (n) setTimeout(() => { confetti(); fireworks(2); sfx('level'); const ls = [`DIA LIMPO! ${n} coisa${n > 1 ? 's' : ''} feita${n > 1 ? 's' : ''} e nenhuma sobrando. Bão demais, primo!`, 'Num sobrou um TREM no dia. Pode descansar com a consciência limpa, sô!', 'Dia zerado! Isso é que é capricho. Vai curtir que você merece.']; bark('primo', 4, ls[n % ls.length], true); toast(`✨ <b>DIA LIMPO!</b> O MEU DIA de hoje zerou: ${n} feita${n > 1 ? 's' : ''}, nada sobrando.`, 'gold'); }, 1100); } // v9.9: a vila reage ao que você fez // v8.3: toda mudança vai pro Drive uns segundos depois (o celular não perde mais o que foi feito)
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
  if (!fb.parada && !soConcluir) maybeFazedor(fb); // v10.3: tarefa de estudo feita → "e o que você vai FAZER com isso?"
  if (fb.parada) setTimeout(() => showParada(fb.parada), fb.closedBlock || fb.boss ? 1400 : 600); // v10.2 BAÚ NA PARADA (marco ⚔ ou metade do bloco)
  if (fb.closedBlock) { toast(`🏁 BLOCO FECHADO: <b>${esc(R.blockName(fb.closedBlock))}</b> · +${fb.closedBlock.xp} XP`, 'good'); confetti(60); if (fb.closedBlock.premio) setTimeout(() => { toast(`🎁 RECOMPENSA LIBERADA: <b>${esc(fb.closedBlock.premio)}</b>! Tá na SACOLA (FEIRA). Aproveita, cê mereceu.`, 'gold'); sfx('level'); confetti(80); }, 1200); }
  if (fb.boss) { toast(`👹 BOSS RESOLVIDO: <b>${esc(fb.boss.text)}</b> · +${fmtN(fb.boss.xp)} XP · +1 🎟`, 'good'); confetti(); sfx('level'); }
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
  const tr = !S.core.rituals.some((r) => r.id === id) && S.quests.tasks.find((t) => t.ritFrom === id && t.cycle); // v12: ritual antigo virou tarefa 🔁
  if (tr) return jump(tr.id);
  closeModal();
  ui.qtab = 'w:' + R.RIT_WIN; ui.mm = false; // v12.9: os rituais moram só na janela RITUAIS das MISSÕES
  if (route() !== 'quests') location.hash = '#quests'; else render();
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
function jumpBlock(bid) {
  const b = S.quests.blocks.find((x) => x.id === bid);
  if (!b) return;
  closeModal();
  openUp(['b:' + b.id, 'g:' + b.group, 'g:bs']);
  if (b.st === 'done') ui.showDone = true; if (b.color === 'black') ui.showStalled = true;
  ui.qtab = tabOfBlock(b);
  try { localStorage.setItem('gamify-ui:qvista:' + ui.qtab, 'blocos'); } catch { /* */ } // v12.9: ir até um BLOCO mostra a janela em ▦ BLOCOS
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
  'due-quick': (d, e, el) => { const f = el.closest('form'); f.due.value = d.d; f.due.dispatchEvent(new Event('change', { bubbles: true })); },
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
    if (b && !n) { A.doneAll(d.id); return; } // v13.2: tudo feito = o ✓ só fecha o bloco
    if (b && n && await ask('Concluir tudo?', `Marca as ${n} tarefa(s) abertas de "${b.title}" como feitas e fecha o bloco (dá pra desfazer com ↩).`, 'CONCLUIR TUDO')) A.doneAll(d.id); },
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
  'rit-janela': () => { closeModal(); ui.qtab = 'w:' + R.RIT_WIN; ui.mm = false; if (route() !== 'quests') location.hash = '#quests'; else render(); }, // v12: a janela RITUAIS das MISSÕES
  'album-trade': () => { if (!A.albumTrade()) { sfx('error'); toast('Ainda não tem repetidas suficientes pra trocar.', 'bad'); } },
  // v10.12 🃏 abre o ÁLBUM (banner no topo das CONQUISTAS)
  'conq-ver': (d) => { const c = conqCatOf(d.k); if (isCollapsed('c:conq:todas')) toggleCollapse('c:conq:todas'); if (c && isCollapsed('c:conq:' + c)) toggleCollapse('c:conq:' + c); if (location.hash !== '#conquistas') location.hash = '#conquistas'; else render(); setTimeout(() => glow(`[data-ach="${CSS.escape(d.k)}"]`), 450); },
  'stk-zoom': (d) => stickerZoom(d.s),
  'album-open': () => { document.querySelector('.stk-drop')?.remove(); if (isCollapsed('c:conq:album')) toggleCollapse('c:conq:album'); if (location.hash !== '#conquistas') location.hash = '#conquistas'; else render(); setTimeout(() => document.getElementById('v-conq-album')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 350); },
  // v9.4 (H2): a linha única de escrever da TODAS abre o anotar rápido já com o texto (pergunta cor, dia e assunto)

  voz: (d) => { voz(d.k); const f = FALAS[d.k]; if (f) toast(`<b>${esc(NOMES[d.k] || '')}:</b> ${esc(f[Math.floor(Math.random() * f.length)])}`); }, // v9.0: tocar num personagem = a voz e uma fala dele
  'edit-block': (d) => editBlock(d.id),
  'del-block': async (d) => { closeModal(); if (await ask('Apagar bloco inteiro?', 'O bloco e todas as subtarefas somem de vez.', 'APAGAR', true, quem('boi-nilton', 4, 'Derrubar a obra inteira? Pensa bem antes, sô.'))) A.deleteBlock(d.id); },
  'boss-toggle': (d, e) => A.toggleBoss(d.id, at(e)),
  'edit-boss': (d) => editBoss(d.id),
  'del-boss': async (d) => { closeModal(); if (await ask('Apagar boss?', 'Essa meta some da lista.', 'APAGAR', true)) A.deleteBoss(d.id); },
  habit: (d, e) => { A.cycleHabit(d.d, d.h, at(e)); sfx('habit'); if (Math.random() < 0.3) primoReact('habito_feito'); },
  'rd-do': (d) => { closeModal(); if (S.marks.days[today()]?.h?.rd !== 'x') { A.setHabit(today(), 'rd', 'x'); toast(`⚔ Redenção: ${esc(d.o)}. +${R.C.RD_XP} XP e debuffs curados.`, 'good'); } else toast('A redenção de hoje já foi feita.'); },
  'rd-undo': () => { closeModal(); A.setHabit(today(), 'rd', ''); },
  'rest-day': async () => { if (await ask('Dia de descanso?', 'Doença ou dia ruim: todos os hábitos de HOJE viram folga (–), sem punição. Dia ruim passa: hoje só o essencial, nada de decisão grande, longe de notícias e álcool; um treino leve ou um chá ajudam, e dormir cedo resolve muito. Vai ficar fora mais dias? Use o botão ✈ VIAGEM.', 'DESCANSAR')) A.restDay(today()); },
  hweek: (d) => { ui.hweek = Math.min(0, (ui.hweek || 0) + +d.dir); render(); },
  'ritual-done': (d, e) => { A.ritualDone(d.id, at(e)); },
  'mural-arrumar': (d) => { A.clearBlockPos(String(d.ids || '').split(',').filter(Boolean)); sfx('swish'); },
  'rit-sug': (d) => { try { A.setRitualRepete(d.id, JSON.parse(d.sug)); sfx('ready'); } catch { /* sugestão quebrada: não faz nada */ } }, // v10.19 MELHORES DATAS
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
  'curfew-skip': () => { curfewSkip(); render(); },
  'curfew-pay': () => { A.payCurfew(); sfx('buy'); render(); },
  'boa-noite': () => { sfx('tab'); toast('😴 Boa noite! Amanhã o jogo continua.', 'good'); setTimeout(() => { try { window.close(); } catch { /* */ } }, 900); },
  'pin-block': (d) => { toast(togglePin(d.id) ? '📌 Virou post-it: ele acompanha você em todas as abas.' : '📌 Post-it guardado.'); render(); sfx('tab'); },
  fullscreen: () => { try { if (document.fullscreenElement) { navigator.keyboard?.unlock?.(); document.exitFullscreen(); } else document.documentElement.requestFullscreen().then(() => navigator.keyboard?.lock?.(['Escape'])).catch(() => {}); } /* v9.1: Esc fecha só a janela; sair da tela cheia é no botão (no Chrome; segurar Esc ainda sai) */ catch { toast('Este navegador não deixou abrir em tela cheia.', 'bad'); } },
  'win-new': () => windowModal(),
  'win-edit': (d) => windowModal(d.id),
  'boss-renasce': (d) => { const r = A.renascerBoss(d.id); if (r?.error) { toast(esc(r.error), 'bad'); return; } sfx('level'); if (r?.block) setTimeout(() => jumpBlock(r.block.id), 80); }, // v12.1 🪦
  'tumba-del': async (d) => { if (await ask('Apagar o túmulo?', 'Ele some do CEMITÉRIO. O XP e as conquistas que ele deu ficam.', 'APAGAR', true)) A.delTumba(d.id); },
  'win-cor': (d, e) => { A.setWinCor(d.k, d.c); e?.target?.closest('.win-cor')?.querySelectorAll('.wc-sw').forEach((x) => x.classList.toggle('on', x.dataset.c === d.c)); sfx('tab'); }, // v12.1
  'win-del': async (d) => {
    const g = d.id?.startsWith('g:') ? d.id.slice(2) : null, w = !g && R.windows(S).find((x) => x.id === d.id);
    if (!g && !w) return;
    if (w?.id === R.RIT_WIN) { closeModal(); toast('🔁 A janela RITUAIS não se apaga (é a casa dos rituais). Dá pra renomear.'); return; } // v12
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
  'rot-chip-del': (d) => { const l = [...(S.core.routine?.[d.k] || [])]; l.splice(+d.i, 1); A.setRoutineList(d.k, l); sfx('tab'); },
  credits: () => openModal(`<h2>ⓘ créditos</h2><p class="muted">PRIMO, rostos, BRASINHA, cenários e ícone: arte gerada por IA com direção do autor do app.</p>
    <p class="muted">Porquinho clássico em pixel: "Free Pets Pack" por <a href="https://frakassets.itch.io/free-pets-pack" target="_blank" rel="noopener">Frakassets</a> (CC BY 4.0). Ícones da loja: Kenney (CC0). Fogueira: "Fireplace sound loop" (CC0). Músicas (CC0, OpenGameArt): "Apple Cider" (Zane Little Music), "Chill lofi inspired" (omfgdude, loop de qubodup), "Bossa Town" (KarateStudios) e "Meadow Thoughts" (Écrivain). Mosca: "fly01.wav" (Kneedless, Freesound, CC0). Fontes: Jersey 10 (The Soft Type Project Authors) e Roboto Mono, licença SIL OFL 1.1.</p>
    <div class="actions"><button class="btn" data-close>FECHAR</button></div>`),
  'toggle-done': () => { ui.showDone = !ui.showDone; render(); },
  'toggle-stalled': () => { ui.showStalled = !ui.showStalled; try { localStorage.setItem('gamify-ui:stalled', ui.showStalled ? '1' : '0'); } catch { /* */ } render(); sfx('tab'); },
  // v7.5: presets do PERKS
  'preset-apply': async (d) => { if (await ask(`Usar o preset ${d.n}?`, 'Os ajustes de PERKS viram os desse preset (seus horários ficam). O ↩ desfaz.', 'USAR')) { const r = A.applyPreset(d.n); if (r?.error) toast(esc(r.error), 'bad'); else sfx('tab'); } },
  'preset-del': async (d) => { if (await ask(`Apagar o preset ${d.n}?`, 'Os ajustes de agora não mudam.', 'APAGAR', true)) A.deletePreset(d.n); },
  'settings-reset': async () => { if (await ask('Voltar ao padrão?', 'Todos os ajustes de PERKS voltam ao padrão do app. Seus horários (acordar, dormir, comer) ficam. Dica: salve antes um preset com o jeito atual. O ↩ desfaz.', 'VOLTAR AO PADRÃO', true)) { A.resetSettings(); sfx('tab'); } },
  'collapse-page': () => { const keys = tabKeys(), close = keys.some((k) => !shutK(k)); for (const k of keys) if (shutK(k) !== close) toggleCollapse(k); render(); sfx('swish'); },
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
  natu: () => { natuCycle(); sfx('tab'); toast(natuMsg()); render(); }, // v13.1 botão do topo: TUDO → 📌 → 🌱
  momento: () => { momentoTroca(); sfx('swish'); toast(momentoMsg()); render(); }, // v13.2 ⚡ FAZER / 🧭 PLANEJAR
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
  'primo-hub': () => openPrimoHub(),
  sos: (d) => { sos(d.id); },
  'sos-pick': (d) => { const t = S.quests.tasks.find((x) => x.id === d.id); A.setStatus(d.id, 'doing'); sosTimerFor(t.text, d.id); },
  music: () => { if (ambienceOn()) stopAmbience(); else startAmbience(); render(); },
  'local-ok': () => { try { localStorage.setItem('gamify-ui:localok', '1'); } catch { /* */ } render(); },
  mode: () => { const cur = document.documentElement.dataset.mode; setMode(cur === 'night' ? 'day' : 'night'); sfx('tab'); },
  tour: (d) => tour(+d.s || 0),
  'backup-copy': async () => {
    const json = JSON.stringify(exportAll());
    try { await navigator.clipboard.writeText(json); markBackup(); render(); toast('Backup copiado. Cole num e-mail ou nota.', 'good'); }
    catch { openModal(`<h2>backup</h2><textarea class="inp" rows="10" readonly>${esc(json)}</textarea><div class="actions"><button class="btn pri" data-close>FECHAR</button></div>`); }
  },
  'backup-import': () => openModal(`<form data-form="import"><h2>importar backup</h2><p class="muted">Escolha o arquivo que o BAIXAR BACKUP gerou (gamify-backup-….json) ou cole o texto dele. Isso SUBSTITUI os dados atuais.</p><input class="inp" type="file" accept=".json,application/json" data-import-file aria-label="Arquivo de backup" style="margin-bottom:8px"><textarea class="inp" name="json" rows="8" required placeholder="…ou cole o texto aqui"></textarea><div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">IMPORTAR</button></div></form>`),
  'new-game': () => { replaceAll(A.newGameDocs()); render(); },
};
window.__ui = ui;
window.__render = () => render();
window.__editTask = (id) => editTask(id); // v10.7: a HORDA do MEU DIA abre a tarefa
/** em qual janela do QUESTS um bloco aparece */
function afterDraw(route) {
  const main = document.getElementById('main');
  if (main) { main.dataset.route = route; enhance(main, route); }
  document.body.dataset.route = route;
  const sp = document.getElementById('comp-speech');
  primoAfterRender();
  if (S._zerou) { const z = S._zerou; S._zerou = null; setTimeout(() => toast(`🐷 Semana nova! O saldo da FEIRA virou: ${fmtN(z.perde)} XP sumiram e ${fmtN(z.poupa)} ficaram na POUPANÇA. Gaste com você esta semana.`, 'gold'), 900); }
  if (sp) primoThink(sp);
  maybeBrief();
}
function tabOfBlock(b) { return !b ? 'listas' : b.group === 'bs' ? 'boss' : R.winOf(S, b) ? 'w:' + b.win : b.group; }
document.addEventListener('change', (e) => { if (e.target.matches?.('[data-win-cor]')) { A.setWinCor(e.target.dataset.winCor, e.target.value); e.target.closest('.win-cor')?.querySelectorAll('.wc-sw').forEach((x) => x.classList.remove('on')); } }); // v12.1 cor de fundo da janela
document.addEventListener('change', (e) => {
  const sel = e.target.closest?.('[data-modelo-fill]'); if (!sel || !sel.value) return;
  const m = (S.core.modelos || []).find((x) => x.id === sel.value), ed = sel.closest('form')?.querySelector(`.passos-ed input[type=hidden][name="${sel.dataset.modeloFill}"]`)?.closest('.passos-ed');
  if (!m || !ed) return;
  const cur = ed.querySelector('input[type=hidden]').value.split('\n').filter(Boolean);
  ed.outerHTML = passosEd(sel.dataset.modeloFill, [...cur, ...m.passos].slice(0, 15), { max: 15 }); sel.value = ''; sfx('tab');
});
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
    const patch = { ...mk, text, due: f.due.value || null, at: f.at?.value || undefined, aviso: f.aviso?.value ? +f.aviso.value : undefined, prio: f.prio.checked || undefined, cycle: f.cycle.checked || undefined, volta: voltaOf(f), cobra: cobraOf(f) };
    if (patch.cobra && t.st === 'sent') { patch.st = ''; patch.due = t.backAt || R.nextVolta(patch.volta, today()) || today(); patch.backAt = undefined; patch.sentAt = undefined; patch.sentDue = undefined; } // v12: LIVRE enviado virou COBRADO = volta já com o dia
    else if (patch.cobra && !t.cobra && !patch.due) patch.due = R.nextVolta(patch.volta, today()) || today(); // v12: COBRADO sempre tem dia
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
    if (mv) { const m = mv.startsWith('blk:') ? A.taskToBlock(t.id, ...mv.slice(4).split('|cad:')) : A.moveToBlock(t.id, destBlock(mv)); if (m?.error) { toast(esc(m.error), 'bad'); return; } sfx('upgrade'); toast(m?.msg ? esc(m.msg) : '📦 Mudou de lugar.', 'good'); if (mv.startsWith('blk:')) return; }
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
    if (f.cycle) { patch.cycle = f.cycle.checked || undefined; patch.volta = voltaOf(f); patch.cobra = cobraOf(f); if (patch.cobra && !patch.due) patch.due = R.nextVolta(patch.volta, today()) || today(); } // v12 🔁 bloco ritual
    if (f.premio) patch.premio = f.premio.value.trim().replace(/^🎁\s*/u, '') || undefined; // v10.18 🎁 recompensa do bloco
    if (f.conta) patch.conta = f.conta.checked ? { log: [], ...(b.conta || {}), preco: +f.conta_preco?.value > 0 ? +f.conta_preco.value : undefined } : undefined; // v12.5 🧮 CONTAGEM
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
// peças que eram do v3/v35/v4 (faxina técnica): cada uma no arquivo do seu assunto
extendRecolher(ACTIONS, () => render());
extendQuests(ACTIONS, FORMS, () => render());
extendRelatorio(ACTIONS); // v11.5 📊 RELATÓRIO DA SEMANA
extendFogueira(ACTIONS);
extendArquivo(ACTIONS, FORMS, () => render());
extendPainel(ACTIONS, () => render());
extendAbertura(ACTIONS);
extendConforto(ACTIONS, () => render());
extendEditores(ACTIONS);
extendArrastar(() => render());
extendExtras(ACTIONS, FORMS);
applyTheme();
extendPrimo(ACTIONS, FORMS);
extendDrive(ACTIONS, () => render()); extendRitLista(ACTIONS); try { ['gamify-ui:gcal', 'gamify-ui:gcal-on', 'gamify-ui:gcal-off'].forEach((k) => localStorage.removeItem(k)); } catch { /* */ } /* v13.4: o Google Agenda saiu (os eventos guardados no aparelho também) */
extendImgs();
wirePassos(); // v10.14: o editor de passos igual em toda janela
extendBackup(ACTIONS, () => render());
extendTrip(ACTIONS);
extendReview(ACTIONS);
extendBujo(ACTIONS, FORMS);
extendSelecao(ACTIONS, FORMS);
extendMover(ACTIONS);
extendMapa(ACTIONS, FORMS);
extendPlanos(ACTIONS, FORMS);
extendModelos(ACTIONS, FORMS, () => render());
extendIdeias(ACTIONS, FORMS);
extendEspera(ACTIONS); // v11.1 ⏳ aguardando há 1 mês
extendLobo(ACTIONS);
extendPagamentos(ACTIONS); // v9.9 pagamentos no bloco
extendQuebrar(ACTIONS, FORMS); // v10.2 QUEBRAR A META COM O PRIMO
extendLista(ACTIONS, FORMS); // v10.2 LISTA RÁPIDA
ligarCampos(); // v10.5: PARADO ATÉ e APARECE NO MEU DIA EM
extendFazedor(FORMS); // v10.3 DO APRENDEDOR AO FAZEDOR
vilaViva(); // v9.9: de vez em quando um morador comenta o estado da vila
extendOrganiza(ACTIONS, FORMS); // depois do extendPrimo: a linha do lobo abre a janela do termômetro
extendPraga(ACTIONS, FORMS, jump);
extendEmdia(ACTIONS); // v12.8 ⚡ PÔR EM DIA (depois do extendPlanos: o 'plan-change' do REVISAR passa a abrir ele)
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
let lastRoute = route();
window.addEventListener('hashchange', () => { closeModal(); { const r = route(); if (r === 'agenda' && lastRoute !== 'agenda') { try { localStorage.setItem('gamify-ui:dia-sem', agendaZoom()); } catch { /* */ } } lastRoute = r; } /* v13.1: entrar na AGENDA vindo de outra aba = SEMANA */ render(); scrollTo(0, 0); sfx('tab'); });
let pendingRender = false;
const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) && $main.contains(document.activeElement);
document.addEventListener('focusout', () => setTimeout(() => { if (pendingRender && !typing()) { pendingRender = false; render(); } }, 0));
onChange((why) => {
  if (why === 'status') { if (status.loaded && S.core) { const aberto = !!document.querySelector('details.tmenu[open]'); document.getElementById('top').innerHTML = header(); window.__drivePill?.(); if (aberto) document.querySelector('details.tmenu')?.setAttribute('open', ''); } else render(); return; }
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
// v13.0 ("rolagem sem trancos"): o ouvinte que bloqueia a roda mora só na janela aberta (antes era na página toda, e o PC
// esperava o JavaScript a cada giro da roda antes de rolar a página)
function modalWheel(e) {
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
}
new MutationObserver((ms) => { for (const r of ms) for (const n of r.addedNodes) if (n.classList?.contains('overlay')) n.addEventListener('wheel', modalWheel, { passive: false }); }).observe(document.body, { childList: true });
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
