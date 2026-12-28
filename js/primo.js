// O PRIMO — o centro do jogo. Rosto e busto desenhados (pdraw.js), expressões e um banco enorme de frases (falas.js),
// pedido do dia, a BRASINHA e diário (pstate.js). Aqui ficam a tela, as animações e as reações.
import { espiralCalor } from './espiral.js';
import { antidotoScreen } from './lobo.js';
import { fig } from './elenco.js';
import { S } from './store.js';
import * as R from './rules.js';
import * as A from './actions.js';
import { esc, today, fmtDM, lightNow } from './util.js';
import { openModal, closeModal, toast, segBar, statusChips } from './ui.js';
import { sfx } from './audio.js';
import { confetti } from './fx.js';
import { drawPortrait, drawMascot, PW, PH } from './pdraw.js';
import { walkPos, artOn, drawPortraitNew, drawFace, drawMascotNew, sceneUrl } from './pnew.js';
import { primoLine, lastExpr, bankSize, pragaLine, prazoLine } from './falas.js';
import { GROUPS, saberCount } from './saber.js';
import * as PS from './pstate.js';
import { say, bond } from './voz.js';
import { openClaude, claudeCount } from './claude.js';

const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } } };
const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); const h = (s / 3600) | 0; return `${h ? h + ':' : ''}${String(((s % 3600) / 60) | 0).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

// ───────────────────────── o que ele está fazendo (itens em uso na loja mudam a cara dele) ─────────────────────────
const ACT = [
  [/JOGO|GAME/i, 'jogando', 'animado'], [/EPIS[OÓ]DIO|S[EÉ]RIE|FILME|CINEMA/i, 'assistindo', 'neutro'], [/SONECA|DORMIR/i, 'dormindo', 'dormindo'], [/BANHO/i, 'tomando banho quente', 'feliz'],
  [/SCROLL|INSTA|TIKTOK|REDES/i, 'no celular', 'suspeito'], [/DELIVERY|SOBREMESA|LANCHE|PIZZA|DOCE/i, 'comendo', 'apaixonado'], [/AULA|RD|CURSO/i, 'estudando', 'pensativo'], [/FOLGA|TARDE LIVRE/i, 'de folga', 'feliz'],
];
export function primoState() {
  const now = Date.now(), p = (S.loja?.purchases || []).find((x) => x.status === 'using' && x.endsAt > now), c = R.companion(S);
  if (p) { const a = ACT.find(([re]) => re.test(p.item)); return { act: a ? a[1] : 'aproveitando', label: a ? a[1] : 'aproveitando', expr: a ? a[2] : 'feliz', item: p.item, left: p.endsAt - now }; }
  if (c.mood === 'dormindo') return { act: 'idle', label: 'dormindo', expr: 'dormindo' };
  return { act: 'idle', label: c.mood === 'feliz' ? 'feliz da vida' : c.mood === 'cansado' ? 'cansado' : c.mood === 'envenenado' ? 'envenenado' : 'de olho na fogueira', expr: null };
}
/** o visual muda com buffs e debuffs: envenenado = esverdeado, cansado = murcho, em chama = pegando fogo */
function statusMood() {
  const st = R.dayStatus(S, today());
  if (st.has('envenenado') || st.has('miasma')) return 'poison';
  if (st.has('neblina') || st.has('fatigado') || st.has('preguica')) return 'tired';
  if (st.has('emchama') || st.has('embalo') || st.has('lenda')) return 'fire';
  return null;
}
function baseExpr() {
  const c = R.companion(S), st = primoState();
  if (st.expr) return st.expr;
  if (c.mood === 'envenenado') return 'enjoado';
  return MOODS[primoMood()].expr; // v7.2: o rosto segue o humor (com a Praga ele fica PARANOICO, desconfiado; medo só na PRAGA)
}

// ───────────────────────── expressão e fala atuais ─────────────────────────
let rx = null, amb = null, talkUntil = 0;
const curExpr = () => {
  const now = Date.now();
  if (rx && now < rx.until) return rx.expr;
  if (amb && now - amb.shownAt < 25000) return amb.expr;
  return baseExpr();
};
// v6: de vez em quando o PRIMO dá uma dica de como usar o app (no banner do QUESTS)
// v10.24 (pedido do dono: "simplificar ao máximo os tutoriais"): dicas curtas e só do que existe hoje
const TIPS = ['Errou? O ↩ desfaz.', 'Botão direito no ☐ cancela sem castigo.', 'Shift + clique escolhe várias.',
  'O alfinete prende o bloco no começo.', 'Arraste pra uma hora no MEU DIA.', 'Travou? Toca em mim.'];
let ampl = null;
function ambient() {
  const now = Date.now();
  // v11.3 (pedido do dono: "sempre que abro ou fecho bloco o PRIMO tá falando"): a fala da Praga também fica 3 min (antes era sorteada a cada redesenho)
  if (ampl && now - ampl.at < 3 * 60000 && pragaLine()) return ampl;
  const pl = pragaLine(); if (pl && Math.random() < 0.75) return (ampl = { text: pl, expr: R.praga(S).noite ? 'preocupado' : 'suspeito', at: now }); // v7.3: paranoico (medo só na PRAGA)
  if (!amb || now - amb.at > 3 * 60000) { const pz = Math.random() < 0.5 ? prazoLine() : ''; if (pz) { amb = { text: pz, expr: 'suspeito', at: now }; return amb; } /* v10.24: fala mais dos prazos perto */ const tip = Math.random() < 0.2, text = tip ? TIPS[Math.floor(Math.random() * TIPS.length)] : primoLine('auto'); amb = { text, expr: tip ? 'piscada' : lastExpr(), at: now, shownAt: now, typed: false }; }
  return amb;
}
/** o PRIMO reage a algo (tarefa feita, compra, carinho…): muda o rosto e fala */
export function primoReact(kind, ctx) {
  const text = primoLine(kind, ctx);
  rx = { text, expr: lastExpr(), until: Date.now() + 14000, typed: false };
  paintSpeech();
}
/** liga as reações às recompensas que o app mostra */
const TREM_NOVO = ['Que trem é esse, sô? Anotei. Agora é resolver.', 'Uai, chegou mais um TREM. Tá com cara de TREM FEI ainda, sossega.', 'Que trem é esse, sô? Bota no prazo que a gente dá conta.'];
export function primoFeedback(fb) {
  if (fb.newTrem && !fb.xp && Math.random() < 0.4) return primoSay(TREM_NOVO[Math.floor(Math.random() * TREM_NOVO.length)], 'pensativo'); // v8: TREM novo (só às vezes, pra não cansar)
  if (fb.boss) return primoReact('boss');
  if (fb.levelUp) return primoReact('levelup');
  if (fb.achievements?.length) return primoReact('conquista');
  if (fb.bought) return primoReact('compra');
  if (fb.pedido) return primoReact('pedido_ok');
  if (fb.task && fb.xp > 0) {
    const t = fb.task, td = today(), n = { xp: fb.xp };
    if (t.due && t.due < td) return primoReact('atrasada_feita', n);
    if (fb.xp >= 60) return primoReact('tarefa_grande', n);
    return primoReact(t.due && t.due >= td && Math.random() < 0.35 ? 'tarefa_no_prazo' : 'tarefa', n);
  }
}
function saberSrc(el, g) {
  if (!el._saber) { const text = primoLine('saber', { group: g }); el._saber = { text, expr: lastExpr(), typed: false }; rx = { text, expr: lastExpr(), until: Date.now() + 14000, typed: true }; }
  return el._saber;
}
const tabCache = {};
function tabLine(route) {
  const c = tabCache[route], now = Date.now();
  if (c && now - c.at < 10 * 60000) return c;
  return (tabCache[route] = { text: primoLine('tab:' + route), expr: lastExpr(), at: now, typed: false });
}
/** escreve a fala nos lugares da tela que mostram o PRIMO (cartão, central, faixa de cada aba) */
const falou = new Map();
export function paintSpeech() {
  const els = [...document.querySelectorAll('[data-pspeech]')];
  if (!els.length) return;
  const live = rx && Date.now() < rx.until;
  for (const el of els) {
    const kind = el.dataset.pspeech;
    const src = kind.startsWith('saber:') ? saberSrc(el, kind.slice(6)) : live ? rx : kind.startsWith('tab:') ? tabLine(kind.slice(4)) : ambient();
    if (el.dataset.said === src.text) continue;
    el.dataset.said = src.text;
    // v11.3: redesenho (abrir/fechar bloco, trocar de aba) não faz ele falar de novo a mesma frase
    if (!src.typed && falou.get(src.text) > Date.now() - 10 * 60000) src.typed = true;
    if (!src.typed) { src.typed = true; falou.set(src.text, Date.now()); talkUntil = Date.now() + src.text.length * 26; say(el, src.text); } else if (!el.classList.contains('typing')) el.textContent = src.text;
    // v13.2 (pedido do dono: "a fala embaixo do PRIMO é temporária, some depois de um tempo"): o balão do painel some sozinho
    if (kind === 'ambient') {
      const left = (falou.get(src.text) || Date.now()) + src.text.length * 26 + 12000 - Date.now();
      el.classList.toggle('quiet', left <= 0); clearTimeout(el._q);
      if (left > 0) el._q = setTimeout(() => el.classList.add('quiet'), left);
    }
  }
}

// ───────────────────────── desenho e animação ─────────────────────────
// v5.16: o navegador avisa quando o desenho entra ou sai da tela (antes: medir a posição a cada quadro forçava recalcular a página)
const VIS = typeof IntersectionObserver === 'function' ? new IntersectionObserver((es) => { for (const e of es) e.target._vis = e.isIntersecting; }) : null;
const MOUNTED = new Set();
let looping = false, last = 0, frame = 0;
// K = quantas vezes a tela do desenho é maior que o espaço lógico (72 x 96). O clássico em pixel continua nítido; o novo ganha definição.
const K = 4;
const OFF = document.createElement('canvas'); OFF.width = PW * K; OFF.height = PH * K;
/** cenário atrás do PRIMO novo: o LUGAR segue o contexto (expedição, hora do dia) e a LUZ segue o relógio/modo do app */
function scenePick() {
  const d = new Date(), h = d.getHours() + d.getMinutes() / 60, wd = d.getDay();
  const light = lightNow(d), night = light === 'noite'; // v7.0: só o relógio (o tema escuro não vira noite)
  let place;
  if (night) place = 'fogueira';
  else if (h < 8 || (h >= 12 && h < 13.5)) place = 'cozinha'; // café da manhã e almoço
  else if (h >= 17.5) place = 'varanda';
  else place = wd === 0 || wd === 6 ? 'varanda' : 'escritorio';
  return { place, light };
}
function applyScenes() {
  const on = artOn(), sc = on ? scenePick() : null;
  document.documentElement.dataset.primo = on ? 'novo' : 'classico';
  document.querySelectorAll('.pstage').forEach((el) => {
    const url = on ? `url("${sceneUrl(sc.place, sc.light)}")` : '';
    if (el.dataset.scene !== url) { el.dataset.scene = url; el.style.backgroundImage = url; el.style.backgroundPosition = on && sc.place === 'fogueira' ? '22% 80%' : ''; el.classList.toggle('has-scene', on); } // na fogueira, o fogo fica à esquerda do quadro
  });
}
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
function paint(cv) {
  const kind = cv.dataset.portrait, ctx = cv.getContext('2d'), NEW = artOn();
  ctx.setTransform(K, 0, 0, K, 0, 0);
  if (cv.dataset.mascot != null) { const ps = PS.petState(), happy = R.dailyGoal(S).today >= R.dailyGoal(S).goal; if (NEW) drawMascotNew(ctx, ps.frame, frame, happy); else { ctx.imageSmoothingEnabled = false; drawMascot(ctx, ps.stage, frame, happy); } return; }
  const o = { tier: R.companion(S).tier, mood: statusMood(), expr: curExpr(), wear: PS.wearing(), talk: Date.now() < talkUntil, f: frame };
  // v6: no banner do QUESTS ele passeia pelo cenário (quando está reagindo, para e reage onde está)
  if (kind === 'walk') {
    const reacting = rx && Date.now() < rx.until, wp = walkPos(frame);
    if (!reacting && o.expr !== 'dormindo') { if (NEW) o.force = wp.pose; cv._x = wp.x; }
    cv.style.left = `${((cv._x ?? 0.5) * 100).toFixed(1)}%`;
  }
  if (kind === 'mini') {
    if (NEW) { drawFace(ctx, o.expr, 44, o.mood); return; }
    const oc = OFF.getContext('2d'); oc.setTransform(K, 0, 0, K, 0, 0); drawPortrait(oc, o);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, 44 * K, 44 * K); ctx.drawImage(OFF, 14 * K, 30 * K, 44 * K, 44 * K, 0, 0, 44 * K, 44 * K);
  } else if (NEW) drawPortraitNew(ctx, o); else drawPortrait(ctx, o);
}
export function mountPortraits(root = document) {
  root.querySelectorAll('canvas[data-portrait], canvas[data-mascot]').forEach((cv) => {
    if (cv._pm) return;
    cv._pm = true;
    if (cv.dataset.mascot != null) { cv.width = 32 * K; cv.height = 32 * K; } else if (cv.dataset.portrait === 'mini') { cv.width = 44 * K; cv.height = 44 * K; } else { cv.width = PW * K; cv.height = PH * K; }
    MOUNTED.add(cv); VIS?.observe(cv); paint(cv);
  });
  applyScenes();
  if (!looping && !still && MOUNTED.size) { looping = true; requestAnimationFrame(loop); }
  paintSpeech();
}
function loop(ts) {
  for (const c of [...MOUNTED]) if (!c.isConnected) { MOUNTED.delete(c); VIS?.unobserve(c); }
  if (!MOUNTED.size) { looping = false; return; }
  requestAnimationFrame(loop);
  if (document.hidden || ts - last < 110) return;
  last = ts; frame++;
  if (frame % 40 === 0) applyScenes(); // as artes novas podem ter acabado de carregar; e a luz muda com a hora
  for (const cv of MOUNTED) if (VIS ? cv._vis !== false : true) paint(cv);
}
/** roda depois de cada desenho da tela: liga os desenhos, evolui o mascote, avisa a volta da expedição, gera o diário */
export function primoAfterRender() {
  mountPortraits();
  // v7.3b/v8: o que aconteceu com a BRASINHA e com o LOBO (cresceu de manhã, perdeu fase no LAMBEHOMI, roubada na NOITE, antídoto)
  const evs = S._brasEv; S._brasEv = null;
  for (const e of evs || []) {
    if (e.k === 'up' || e.k === 'reborn') { toast(e.k === 'reborn' ? `🐣 Valeu a PENA! A MEGG DE FÁTIMA chocou e o ovo rachou: a BRASINHA renasceu! <b>${R.BRAS_NAMES[e.stage]}</b>, com um pouco de cinza na cabeça.` : `🐣 A BRASINHA cresceu: <b>${R.BRAS_NAMES[e.stage]}</b>! Bão demais da conta!`, 'gold'); sfx('level'); primoSay(e.k === 'reborn' ? 'Valeu a pena, sô. Cinza na cabeça e fogo no peito.' : 'Óia o tamanho dela! Tá ficando braba, uai.', 'orgulhoso'); }
    if (e.k === 'down') { toast(`🐺 O LAMBEHOMI chegou em <b>${esc(String(e.text).slice(0, 40))}</b>: a BRASINHA perdeu força (agora ${R.BRAS_NAMES[e.stage]}).`, 'bad'); sfx('error'); primoSay('Ele soprou forte. Fica atrás de mim, pequena.', 'suspeito'); }
    if (e.k === 'roubo' || e.k === 'egg') { toast('🌕 PRAGA: o LAMBEHOMI roubou a BRASINHA. A chama dela curou ele, que voltou a ser GUARANÁ (trégua até amanhã). Ela virou OVO e a MEGG DE FÁTIMA já tá chocando: com calor ela renasce.', 'bad'); primoSay('Ele levou a chama dela… e se curou. A MEGG tá chocando o ovo. A gente começa de novo, sô.', 'preocupado'); }
    if (e.k === 'chegando') { toast(`🌕 PRAGA: o LAMBEHOMI tá CHEGANDO. O PRIMO tem 1 dia pra resolver os BO antes dele levar a BRASINHA. Resolve, remarca ou cancela as atrasadas (▶ ESTOU RESOLVENDO acalma a tela por ${R.PRAGA_CALMA_MIN} min).`, 'bad'); sfx('error'); primoSay('Ele tá vindo, sô. Temos 1 dia. Bora resolver esses BO.', 'preocupado'); }
    if (e.k === 'lobo-vira') { toast('🐺 Uma tarefa apodreceu (passou do limite de TREM TRAPAIADO): o GUARANÁ se isolou e virou LAMBEHOMI. Resolve TODAS as atrasadas que a CAJULINA e a EVE LÃ acham o antídoto.', 'bad'); sfx('error'); primoSay('Uai… o GUARANÁ sumiu no mato. Quem voltou foi o outro.', 'suspeito'); }
    if (e.k === 'antidoto') { antidotoScreen(); primoSay('Ufa! O GUARANÁ voltou. Trem bão, sô.', 'feliz'); } // v9.2: a TELA DO ANTÍDOTO (lobo.js)
  }
  if (ls.get('gamify-ui:diary') !== today()) { ls.set('gamify-ui:diary', today()); PS.diarySync(); }
}

// ───────────────────────── o cartão e a central do PRIMO ─────────────────────────
function askHtml() {
  const a = PS.askInfo();
  return `<div class="pask ${a.done ? 'done' : a.ok ? 'ok' : ''}"><div class="pask-t">🎯 PEDIDO DO DIA</div><div>${esc(a.text)}</div>
    <div class="row" style="flex-wrap:nowrap;gap:8px;align-items:center">${segBar(a.target ? a.value / a.target : 0, 'sm')}<span class="meta">${a.value}/${a.target}</span>
    ${a.done ? '<span class="chip soon">✓ pego</span>' : `<button class="btn sm ${a.ok ? 'pri' : 'ghost'}" data-act="ask-claim" ${a.ok ? '' : 'disabled'}>+${a.xp} XP</button>`}</div></div>`;
}
/** v7.2: o HUMOR do PRIMO, um só, que manda no rosto, na cor do cartão e na frase.
 *  paranoico (Praga ou 3+ atrasadas) · orgulhoso (bateu a meta) · focado (tarefa ▶ fazendo) · cansado (debuff de cansaço) · satisfeito (o resto) */
export const MOODS = {
  medo: { label: 'com medo', ico: '😱', expr: 'preocupado', tip: 'PRAGA: tarefas demais no LAMBEHOMI. É a única hora em que ele tem medo de verdade.' },
  paranoico: { label: 'paranoico', ico: '👀', expr: 'suspeito', tip: 'Tem TREM TRAPAIADO rondando: tem coisa atrasada. Ele fica desconfiado, não com medo.' },
  orgulhoso: { label: 'orgulhoso', ico: '😤', expr: 'orgulhoso', tip: 'A meta do dia foi batida.' },
  focado: { label: 'focado', ico: '🎯', expr: 'pensativo', tip: 'Tem tarefa em ▶ FAZENDO.' },
  cansado: { label: 'cansado', ico: '😮‍💨', expr: 'cansado', tip: 'Cansaço, neblina ou preguiça no status do dia.' },
  satisfeito: { label: 'satisfeito', ico: '😌', expr: 'feliz', tip: 'Tudo nos trilhos.' },
};
/** v9.0 (pedido do dono): um pedaço da legenda aparece na frente do humor, do jeito do PRIMO falar */
const MOOD_SAY = {
  medo: () => 'é a PRAGA, sô! Trem demais virou LAMBEHOMI',
  paranoico: () => { const n = R.overdueTasks(S).length; return n > 1 ? `tem ${n} TREM TRAPAIADO rondando a casa, uai` : 'tem um TREM TRAPAIADO por perto, uai'; },
  orgulhoso: () => 'bateu a meta do dia. Trem bão!',
  focado: () => 'tá com a mão na massa, não atrapalha',
  cansado: () => 'o dia tá pesado. Vai com calma, sô',
  satisfeito: () => 'tudo nos trilhos, graças a Deus',
};
/** v9.1 (pedido do dono): o PRIMO e a BRASINHA com as ARTES NOVAS no painel (sem a animação antiga). A pose segue o humor:
 *  paranoico/com medo = bravo, com fumaça no nariz (4) · orgulhoso = com o haltere (2) · focado = andando com a planta (3) · resto = padrão (1) */
const HERO_POSE = { medo: 4, paranoico: 4, orgulhoso: 2, focado: 3, cansado: 1, satisfeito: 1 };
export function heroStage(c, pet, mk) {
  const st = Math.max(0, Math.min(4, S.core.brasinha?.stage ?? 0));
  return `<div class="pstage hero"><span class="p-hero" data-act="comp-poke" title="Toque no ${esc(c.name)}">${fig('primo', HERO_POSE[mk] || 1, '', c.name, false, 2)}</span><span class="b-hero" data-act="mascot-info" title="${esc(pet.title)}">${fig('brasinha', st + 1, '', 'BRASINHA', false, 2)}</span></div>`;
}
const moodLine = (mk, m, name) => `<span title="${esc(m.tip)}">${m.ico} ${esc(name)} está <b>${m.label}</b><span class="msay">: ${esc(MOOD_SAY[mk]?.() || '')}</span></span>`;
/** v9.0: as dicas do relógio do corpo (neurociência) viram fala do PRIMO, em cima dele (antes ficavam no FOCO AGORA) */
/** v9.9: o PRIMO cobra o SAPO (🐸 prioridade) do dia primeiro: a que vence hoje ou antes, senão a mais antiga sem prazo */
function sapoLine() {
  const td = today(), s = R.openTasks(S).filter((t) => t.prio && t.st !== 'wait' && t.color !== 'black').sort((a, b) => (a.due || '9').localeCompare(b.due || '9'))[0];
  if (!s) return `<div class="psapo vazio" data-act="sapo-escolher" title="Marque uma tarefa como 🐸 SAPO (a que importa)">🐸 Sem SAPO hoje. Qual é a que importa? <u>marcar</u></div>`;
  return `<div class="psapo" data-act="edit-task" data-id="${s.id}" title="Seu SAPO: engole primeiro, o resto desce fácil">🐸 <b>SAPO:</b> ${esc(String(s.text).replace(/\s*\(\d+\s*XP\)/i, '').replace(/^\s*(↳|>)\s*/, '').slice(0, 60))}${s.due && s.due < td ? ' <small>atrasado</small>' : ''}<button type="button" class="sapo-go" data-act="comecar5" data-id="${s.id}" title="Só começar: 5 minutos">▶ 5 MIN</button></div>`;
}
export function primoMood() {
  const g = R.dailyGoal(S), st = R.dayStatus(S, today());
  const pg = R.praga(S);
  if (pg.noite) return 'medo';
  if (pg.phase >= 1 || R.overdueTasks(S).length >= 3) return 'paranoico';
  if (g.today >= g.goal) return 'orgulhoso';
  if (S.quests.tasks.some((t) => t.st === 'doing')) return 'focado';
  if (st.has('neblina') || st.has('fatigado') || st.has('preguica') || R.companion(S).mood === 'cansado') return 'cansado';
  return 'satisfeito';
}
/** v7.2: os COMANDOS moram no cartão do PRIMO. Todo comando gera uma frase dele.
 *  v10.9 (pedido do dono: "botões do PRIMO bugados"): 3 grupos de 3, pelo momento (grade certinha, nada sobrando sozinho numa linha);
 *  4º grupo MANUTENÇÃO (REVISAR, ATUALIZAR, BACKUP), também 3 botões. */
const CMD_GROUPS = [
  ['TRAVEI', [['comecar-agora', '▶', '5 MIN', 'Só começar: 5 minutos no SAPO (ou na primeira pra hoje). Vale +XP'], ['focus', '🔥', 'FOCO', 'Fogueira de foco (pomodoro)'], ['sos', '🆘', 'SOS', 'Travou? Começa pelo menor pedaço']]],
  ['ORGANIZAR', [['plan-tomorrow', '🌙', 'AMANHÃ', 'Planejar amanhã: dar hora pro que importa (com o resumo da noite)'], ['distribute', '📅', 'ESPALHAR', 'Distribuir: dá dias novos às atrasadas e às sem prazo, pelo seu ritmo'], ['listas', '📝', 'LISTA', 'Lista rápida: mercado, mala, o que levar… e manda pro WhatsApp']]],
  ['DIA DIFERENTE', [['rest-day', '🏕', 'DESCANSO', 'Doença ou dia puxado: os hábitos de hoje viram folga'], ['trip', '✈', 'VIAGEM', 'Viagem ou visitas: congela o jogo enquanto você está fora'], ['saber', '📚', 'ME CONTA', 'Uma curiosidade verdadeira, com fonte']]],
  ['MANUTENÇÃO', [['plan-change', '⚡', 'PÔR EM DIA', 'Atrasadas, hoje, hábitos e ideias: um toque cada'], ['archive-now', '🔄', 'ATUALIZAR', 'Arquiva o que já foi feito e recalcula tudo'], ['backup-download', '⬇', 'BACKUP', 'Baixa um arquivo com todos os seus dados']]],
];
function cmdsHtml(trip) {
  const btn = ([k, i, l, t]) => `<button class="btn sm ${k === 'trip' && trip ? 'pri' : ''}" data-act="pcmd" data-k="${k}" title="${esc(t)}"><span>${i}</span>${k === 'trip' && trip ? 'VOLTEI' : l}</button>`;
  // v12.4 (pedido do dono): os 4 grupos voltam à vista, com os 3 botões de cada um
  return `<div class="pcmd-wrap">${CMD_GROUPS.map(([g, list]) => `<div class="pcmd-g"><small>${g}</small><div class="pcmds">${list.map(btn).join('')}</div></div>`).join('')}</div>`;
}
/** v12.9 (pedido do dono: "os botões podem ficar lá em cima, ao lado da caixa de entrada; um lugar só"): o ☰ do topo abre os 12 botões */
export function cmdMenu() {
  return `<details class="tmenu"><summary class="btn sm tmenu-b" title="Botões: travei, organizar, dia diferente, manutenção" aria-label="Botões">☰</summary><div class="tmenu-pop">${cmdsHtml(!!R.tripNow(S))}</div></details>`;
}
/** ▶ 5 MIN sem tarefa escolhida: o SAPO; senão a primeira atrasada/pra hoje; senão a de prazo mais perto */
function comecarAgora() {
  const td = today(), ok = R.openTasks(S).filter((t) => t.st !== 'wait' && t.color !== 'black' && t.st !== 'sent');
  const by = (a, b) => (a.due || '9').localeCompare(b.due || '9');
  const t = ok.filter((x) => x.prio).sort(by)[0] || ok.filter((x) => x.due && x.due <= td).sort(by)[0] || ok.filter((x) => x.due).sort(by)[0];
  if (!t) { toast('Nada com prazo pra começar. Marque um 🐸 SAPO ou anote uma tarefa.'); return; }
  window.__comecar5?.(t.id);
}
const CMD_LINES = {
  listas: ['Uma coisa por linha, primo. Depois manda pro grupo.', 'Lista feita é cabeça leve.'],
  focus: ['Fogueira acesa. Eu seguro a BRASINHA, cê segura o foco.', 'Vinte e cinco minutinhos, sô. O trem não se derruba sozinho.'],
  review: ['Bora revisar o dia, uai. Coisa rápida.', 'Senta aqui que a gente olha a lida de hoje.'],
  sos: ['Travou? Respira. Me fala o menor pedaço que a gente começa por ele.', 'Até casa de tijolo começa com um tijolo só, sô.'],
  distribute: ['Espalhei os trens pela semana. Um de cada vez, sô.', 'Cada dia com o seu tanto. Assim ninguém atola.'],
  trip: ['Vai com Deus. Eu fico de olho na casa e na BRASINHA.', 'Mala pronta? A casa fica de pé, pode ir sossegado.'],
  'rest-day': ['Descanso também é obra: tijolo assenta melhor com a massa curada.', 'Hoje é dia de rede. Amanhã a gente volta pra lida.'],
  'archive-now': ['Arrumei a mesa, sô. O que tá feito foi pro ARQUIVO.', 'Mesa limpa, cabeça limpa, uai.'],
  'comecar-agora': ['Cinco minutinhos só, sô. Começar é a parte mais difícil.', 'Bota a mão na massa. Se esquentar, continua; se não, tá valendo.'],
  'plan-change': ['Plano mudou? Sem drama, a gente rearruma.', 'Mudou o vento, muda a vela, uai.'],
  saber: ['Senta que lá vem curiosidade.', 'Essa eu aprendi na feira, mas tem fonte, viu?'],
  'backup-download': ['Cópia guardada. Casa de tijolo tem planta arquivada.', 'Backup feito. Lobo nenhum sopra isso aqui.'],
};
/** o PRIMO fala um texto pronto (sem sortear do banco) */
export function primoSay(text, expr) { rx = { text, expr: expr || lastExpr(), until: Date.now() + 14000, typed: false }; paintSpeech(); }
/** v7.3b: a BRASINHA e o CALOR 🔥 dela, numa linha */
function brasLine(p) {
  const st = Math.max(0, Math.min(4, S.core.brasinha?.stage ?? 0)); // v9.0: a arte da BRASINHA na fase dela (OVO → FÊNIX)
  return `<div class="pbras" title="${esc(p.title)}" data-act="mascot-info"><span>${fig('brasinha', st + 1, 'pmini')} <b>${esc(p.name)}</b></span>${p.max ? `${espiralCalor(1, 30, 'FÊNIX: calor no máximo')}<span class="meta">FÊNIX!</span>` : `${espiralCalor(Math.max(0, p.calor + p.hoje) / p.need, 30, `CALOR: ${Math.max(0, p.calor + p.hoje)} de ${p.need} pra crescer`)}<span class="meta">🔥 ${Math.max(0, p.calor + p.hoje)}/${p.need}</span>`}</div>`;
}
/** v8: o LOBO numa linha (GUARANÁ calmo · emburrado · de trégua · LAMBEHOMI). Tocar mostra o que é e ele fala uma. */
const LOBO_FALAS = {
  calmo: ['Tô na minha. Não me chama pra festa não.', 'Manga madura é a única coisa que presta nessa vila.', 'Repara nessas garras. Feitas à mão, sô.', 'Esse guaraná é Fanta, e daí?', 'Grrr… essa mosca de novo não.', 'Cheirei o chão inteiro. Tudo em dia. Que tédio.'],
  tregua: ['Não me olha assim. Eu tô curado… por enquanto.', 'Um dia de paz. Aproveita, que eu não prometo nada.', 'Essa cicatriz coça. Sinal de que a raiva tá dormindo.'],
  emburrado: ['Tô sentindo cheiro de coisa podre. Resolve isso antes que eu me irrite.', 'Me deixa quieto. Esse trem trapaiado tá me dando nos nervos.', 'Grrr. Mosca. Muita mosca. Isso nunca é bom sinal.'],
  lambehomi: ['…', 'Shhh. Tá sentindo o cheiro? Eu tô.', 'Fica tranquilo. É só a raiva falando. Bem baixinho.'],
};
function loboLine() {
  const l = R.lobo(S); if (!l.on) return '';
  const art = l.mood === 'lambehomi' ? fig('lambehomi', 4, 'pmini') : fig('guarana', { calmo: 4, tregua: 2, emburrado: 3 }[l.mood] || 4, 'pmini'); // v9.0: a arte do lobo no humor dele
  return `<div class="plobo" data-mood="${l.mood}" data-act="lobo-info" title="${esc(l.tip)}"><span>${art} <b>${l.name}</b> <span class="meta">${esc(l.sub)}</span></span></div>`;
}
function statusIcons() {
  const st = R.dayStatus(S, today()), al = R.alerts(S, today());
  const ic = [...(st.event ? [`<button class="sico event" data-act="explain" data-k="event" title="🎲 ${esc(st.event.name)}: ${esc(st.event.desc)}">🎲</button>`] : []),
    ...st.list.filter((x) => x.key !== 'sabado').map((x) => `<button class="sico ${x.kind}" data-act="explain" data-k="${x.key}" title="${esc(x.name)}: ${esc(x.desc || '')}">${x.icon}</button>`),
    ...al.map((a) => `<button class="sico alert" data-act="explain-text" data-n="${esc(a.icon + ' ' + a.name)}" data-d="${esc(a.desc)}" title="${esc(a.name)}">${a.icon}</button>`)];
  return ic.length ? `<div class="pstatus" title="Status do dia: toque num ícone pra ver o que é">${ic.join('')}</div>` : '';
}
function body(big, compact = false) {
  const c = R.companion(S), st = primoState(), pet = PS.petState(), mk = primoMood(), m = MOODS[mk];
  const status = st.act !== 'idle' ? `${esc(c.name)} está ${esc(st.label)}` : moodLine(mk, m, c.name);
  const trip = R.tripNow(S);
  // v8.5 (pedido do dono): a imagem, a fala e o "PRIMO está…" ficam juntos em .phead, preso no topo do painel; o resto rola por baixo
  const pstat = `<div class="meta pstat">${status}${st.left ? ` · <span data-countdown="${Date.now() + st.left}">${mmss(st.left)}</span>` : ''}</div>`;
  return `<div class="pcard ${big ? 'big' : ''} ${compact ? 'compact' : ''}" data-mood="${mk}">${compact ? '' : `<div class="phead">${heroStage(c, pet, mk)}
      <div class="speech" id="comp-speech" data-pspeech="ambient" data-act="comp-poke" title="toque pra ouvir outra"></div>${pstat}</div>`}
    <div class="pcol">
      ${statusIcons()}
      ${brasLine(pet)}
      ${loboLine()}
      ${askHtml()}</div></div>`; // v12.9: os botões saíram daqui (moram no ☰ do topo)
}
/** cartão da aba QUESTS */
/** v8.5 (pedido do dono): imagem, fala e "PRIMO está…" presos no topo do painel da direita; o cartão (status, BRASINHA, lobo, pedido, botões) rola por baixo */
export function primoHead() {
  const c = R.companion(S), pet = PS.petState(), mk = primoMood(), m = MOODS[mk], st = primoState();
  const status = st.act !== 'idle' ? `${esc(c.name)} está ${esc(st.label)}` : moodLine(mk, m, c.name);
  // v13.2 (pedido do dono: "esses textos saem da tela, tá poluindo"): a dica do relógio do corpo e o FREIO viram botõezinhos (🧠 / 🛑) que o PRIMO fala
  // quando você toca; a fala dele some sozinha depois de um tempo; o nome e os corações saíram; a BRASINHA e o GUARANÁ têm o cartão deles;
  // os status do dia (que moravam na JORNADA) ficam aqui, perto dele.
  const chips = statusChips(R.dayStatus(S, today()), R.alerts(S, today()));
  return `<div class="pcard side-head pfull" data-mood="${mk}">${sapoLine()}<div class="phead">${heroStage(c, pet, mk)}
      <div class="speech" id="comp-speech" data-pspeech="ambient" data-act="comp-poke" title="toque pra ouvir outra"></div>
      <div class="meta pstat">${status}${st.left ? ` · <span data-countdown="${Date.now() + st.left}">${mmss(st.left)}</span>` : ''}</div></div>
    <div class="pdicas">${dicaBtns()}</div>${chips ? `<div class="pchips">${chips}</div>` : ''}${askHtml()}</div>
    <div class="pcard pduo pbras-c">${brasLine(pet)}</div><div class="pcard pduo plobo-c">${loboLine()}</div>${window.__bolsaHtml?.() || ''}`; // v13.4 (pedido do dono): BRASINHA e GUARANÁ cada um no seu cartão, e a BOLSA embaixo
}
/** 🧠 a dica do relógio do corpo (neurociência) e 🛑 o FREIO: um toque e o PRIMO fala */
function dicaBtns() {
  const out = [];
  if (R.neuroOn(S, 'clock')) { const c = R.bodyClock(S); out.push(`<button type="button" class="pdica" data-act="primo-dica" data-k="clock" title="${esc(c.name)}: toque pra dica do relógio do corpo">🧠 <small>${esc(c.icon)} ${esc(c.name)}</small></button>`); }
  const f = R.freio(S); if (f) out.push(`<button type="button" class="pdica freio" data-act="primo-dica" data-k="freio" title="FREIO: ontem foi pico">🛑 <small>FREIO</small></button>`);
  return out.join('');
}
function dicaTexto(k) {
  if (k === 'freio') { const f = R.freio(S); return f ? `Ontem foi pico: ${f.ontem} feitas (seu normal é ${f.media}). Hoje o teto é ${f.teto}, vai com calma.` : ''; }
  const c = R.bodyClock(S);
  const h = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m} min`);
  const meta = [c.key === 'sono' ? `acordar ${c.wake}` : `dormir ${c.bed} (faltam ${h(c.toBed)})`, c.meal ? `comer ${c.meal.at}${c.meal.in ? ` (em ${h(c.meal.in)})` : ' (agora)'}` : ''].filter(Boolean).join(' · ');
  return `${c.icon} ${c.name}: ${c.tip}${meta ? ` (${meta})` : ''}`;
}
export function primoCard() {
  const c = R.companion(S);
  return `<div class="card comp-card"><header><h2>${esc(c.name)}</h2></header>${body(false, true)}</div>`; // v8.5: a imagem e a fala moram no primoHead void n; // v6.3: o PRIMO voltou pro cantinho dele (pedido do dono)
}
export function openPrimoHub() {
  const c = R.companion(S), b = bond(), pet = PS.petState();
  const m = openModal(`<h2>🔥 ${esc(c.name)} <small class="meta">· ${esc(b.name)}</small></h2>${body(true)}
    <div class="meta" style="margin-top:8px">BRASINHA: <b>${esc(pet.name)}</b>${pet.max ? ' · FÊNIX!' : ` · 🔥 ${Math.max(0, pet.calor + pet.hoje)}/${pet.need} de calor pra crescer`} · ${bankSize()} frases e ${saberCount()} curiosidades verificadas</div>
    <div class="actions"><button class="btn pri" data-close>FECHAR</button></div>`, { wide: true });
  mountPortraits(m);
  paintSpeech();
}
const rehub = () => { closeModal(); setTimeout(openPrimoHub, 40); };

// ───────────────────────── armário e diário ─────────────────────────
/** central das curiosidades: escolha o tema e o PRIMO conta uma (sem repetir até acabar) */
function openSaber(g = 'all') {
  const chips = [['all', '🎲 TUDO'], ...Object.entries(GROUPS).map(([k, v]) => [k, v[0]])].map(([k, n]) => `<button class="btn sm ${k === g ? 'pri' : 'ghost'}" data-act="saber-go" data-g="${k}">${n}</button>`).join('');
  openModal(`<h2>📚 o PRIMO conta</h2><div class="chips" style="flex-wrap:wrap">${chips}</div>
    <div class="pcard"><div class="pstage hero" style="min-height:150px"><span class="p-hero">${fig('primo', 3, '', 'PRIMO', false, 1)}</span></div><div class="speech" id="saber-say" data-pspeech="saber:${g}" style="font-size:13.5px;line-height:1.5"></div></div>
    <div class="actions"><button class="btn" data-act="saber-go" data-g="${g}">OUTRA ▶</button><button class="btn pri" data-close>FECHAR</button></div>`, { wide: true });
  mountPortraits(document.querySelector('.modal'));
}
function openDiary() {
  const list = [...PS.diarySync()].reverse();
  openModal(`<h2>📖 diário do PRIMO</h2><p class="muted">Todo domingo ele escreve como foi a semana que acabou. Nada sai do seu aparelho.</p>
    <div class="list" style="max-height:55vh;overflow:auto">${list.map((d) => `<div class="li"><div class="lt">${esc(d.text)}<small>semana de ${fmtDM(d.wk)}</small></div></div>`).join('') || '<div class="empty">Ainda sem páginas. A primeira aparece quando uma semana com atividade terminar.</div>'}</div>
    <div class="actions"><button class="btn pri" data-close>FECHAR</button></div>`, { wide: true });
}

export function extendPrimo(ACTIONS, FORMS) {
  FORMS['comp-rename'] = (f) => { A.renameCompanion(f.n.value); closeModal(); };
  Object.assign(ACTIONS, {
    'primo-dica': (d) => { const t = dicaTexto(d.k); if (t) primoSay(t); },
    'comp-poke': () => { if (R.neuroOn(S, 'ciencia') && Math.random() < 0.3) import('./ciencia.js').then((m) => import('./vila.js').then((v) => v.bark('primo', 2, m.lembrete(), true))); else primoReact('carinho'); }, // v10.2: às vezes, tocar no PRIMO = ele relembra uma da CIÊNCIA
    'comp-rename': () => openModal(`<form data-form="comp-rename"><h2>nome do companheiro</h2><input class="inp" name="n" value="${esc(R.companion(S).name)}" maxlength="12" autofocus aria-label="Nome"><div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">SALVAR</button></div></form>`),
    'claude-ok': (d) => { const r = A.claudeApprove(d.id); if (r?.error) toast(esc(r.error), 'bad'); else sfx('upgrade'); closeModal(); setTimeout(openClaude, 60); },
    'claude-no': (d) => { A.claudeReject(d.id); closeModal(); setTimeout(openClaude, 60); },
    saber: (d) => { primoReact('saber', { group: d.g || 'all' }); if (!document.querySelector('.modal')) openSaber(d.g || 'all'); },
    'saber-go': (d) => { closeModal(); setTimeout(() => { openSaber(d.g); }, 30); },
    diary: () => openDiary(),
    'mascot-info': () => { const p = PS.petState(); toast(`🐣 <b>${esc(p.title)}</b>. Tarefa no prazo esquenta, dia na meta esquenta mais; atrasada esfria. TREM no LAMBEHOMI tira 1 fase; na PRAGA o lobo rouba ela (vira ovo e a MEGG DE FÁTIMA choca de novo).`, 'gold'); primoReact('mascote'); },
    'lobo-info': () => { const l = R.lobo(S), F = LOBO_FALAS[l.mood], c = l.curas; toast(`${l.ico} <b>${l.name}</b> (${esc(l.sub)}): “${esc(F[Math.floor(Math.random() * F.length)])}”<br><small>${esc(l.tip)} Curas até hoje: ${c.noite || 0} pela NOITE, ${c.antidoto || 0} pelo ANTÍDOTO.</small>`, l.st === 'lambehomi' ? 'bad' : 'gold'); },
    'ask-claim': () => { const r = PS.claimAsk(); if (r?.error) { sfx('error'); toast(esc(r.error), 'bad'); return; } sfx('chest'); confetti(40); if (document.querySelector('.modal')) rehub(); },
    // v7.2: comando do cartão do PRIMO = o comando de sempre + uma frase dele
    'comecar-agora': () => comecarAgora(),
    pcmd: (d, e) => { document.querySelectorAll('details.tmenu[open]').forEach((x) => x.removeAttribute('open')); const f = ACTIONS[d.k]; if (!f) return; const r = f(d, e); const L = CMD_LINES[d.k]; if (L) setTimeout(() => primoSay(L[Math.floor(Math.random() * L.length)], MOODS[primoMood()].expr), 60); return r; },
  });
}
export { claudeCount };
// v12.9: o ☰ do topo fecha ao tocar fora dele
document.addEventListener('pointerdown', (e) => { if (!e.target.closest?.('details.tmenu')) document.querySelectorAll('details.tmenu[open]').forEach((x) => x.removeAttribute('open')); });
