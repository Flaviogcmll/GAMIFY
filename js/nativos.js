// v10.20 (pedido do dono: "essa janela do hover é feia, nada a ver com o app"): as peças que o NAVEGADOR desenhava
// viram peças do app, no papel do caderno:
//  1. LEGENDA (etiqueta de papel): todo `title` (e o <title> dos ícones em SVG) aparece numa etiqueta nossa.
//     No PC ao passar o mouse; no celular ao SEGURAR o dedo (fora do que arrasta). O `title` vira `data-tip`
//     na 1ª vez (assim o balão do navegador nunca aparece); quem ler a legenda leia `title || data-tip`.
//  2. LISTA DE ESCOLHA: cada <select> ganha um botão `.gx-btn` ao lado e fica escondido (`.gx-nat`), mas continua
//     sendo o dono do valor: formulários, `change` e `name` funcionam igual. Lista comprida ganha busca.
//  3. CALENDÁRIO: <input type="date"> e <input type="month"> idem, com HOJE · AMANHÃ · +7 e a carga de cada dia
//     (bolinha pela quantidade de compromissos, `R.cargaDia` × `R.tetoBase`).
// Mudar o valor por código (`el.value = …`, `selectedIndex`, `option.selected`) atualiza o botão sozinho
// (os "setters" são embrulhados abaixo). Elemento novo na tela é achado por um MutationObserver.
import * as R from './rules.js';
import { S } from './store.js';
import { today, addDays, parseDS, toDS, pad, weekday, DOW, holidayName } from './util.js';

const plain = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
const coarse = () => { try { return matchMedia('(pointer: coarse)').matches; } catch { return false; } };

/* ───────────── 1. LEGENDA ───────────── */
let tipEl = null, tipFor = null, tipT = 0, warmUntil = 0;
function tipBox() {
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.id = 'etq'; tipEl.className = 'etq'; tipEl.setAttribute('role', 'tooltip'); document.body.appendChild(tipEl); }
  return tipEl;
}
/** o texto da legenda de um elemento (e tira o `title`, pra o navegador não desenhar o dele) */
function tipOf(el) {
  if (el.hasAttribute('title')) { const t = el.getAttribute('title'); el.removeAttribute('title'); if (t) el.dataset.tip = t; else delete el.dataset.tip; }
  if (el.tagName === 'svg' || el instanceof SVGElement) {
    const t = el.querySelector(':scope > title'); if (t) { if (t.textContent) el.dataset.tip = t.textContent; t.remove(); }
  }
  return el.dataset.tip || '';
}
const tipTarget = (n) => {
  for (let el = n; el && el !== document.body && el.nodeType === 1; el = el.parentNode) {
    if (el.id === 'etq' || el.classList?.contains('gx-pop')) return null;
    if (el.hasAttribute('title') || el.dataset?.tip || (el.tagName === 'svg' && el.querySelector(':scope > title'))) return el;
  }
  return null;
};
/** "SEX 27/11: 46 feitas · PICO" → cabeçalho "SEX 27/11" + corpo; o resto vira linhas */
function fillTip(b, txt) {
  b.textContent = '';
  const m = /^([^:\n]{1,28}):\s+([\s\S]+)$/.exec(txt);
  if (m && !/https?$/i.test(m[1])) { const h = document.createElement('b'); h.textContent = m[1]; b.append(h); txt = m[2]; }
  const s = document.createElement('span'); s.textContent = txt; b.append(s);
}
export function showTip(el, txt) {
  const b = tipBox(); if (!txt) return hideTip();
  fillTip(b, txt); tipFor = el;
  b.style.maxWidth = Math.min(280, innerWidth - 16) + 'px';
  b.classList.remove('on'); b.style.left = '0px'; b.style.top = '0px';
  const r = el.getBoundingClientRect(), bw = b.offsetWidth, bh = b.offsetHeight;
  const cx = r.left + r.width / 2, x = Math.max(8, Math.min(innerWidth - bw - 8, cx - bw / 2));
  const up = r.top - bh - 12 > 6;
  b.dataset.side = up ? 'up' : 'down';
  b.style.setProperty('--seta', Math.max(12, Math.min(bw - 12, cx - x)) + 'px');
  b.style.left = x + 'px'; b.style.top = (up ? r.top - bh - 10 : r.bottom + 10) + 'px';
  requestAnimationFrame(() => b.classList.add('on'));
}
export function hideTip() { clearTimeout(tipT); if (tipFor) warmUntil = Date.now() + 500; tipFor = null; tipEl?.classList.remove('on'); }

addEventListener('pointerover', (e) => {
  if (e.pointerType && e.pointerType !== 'mouse') return;
  const el = tipTarget(e.target);
  if (el === tipFor) return;
  clearTimeout(tipT);
  if (!el) { if (tipFor) hideTip(); return; }
  const txt = tipOf(el); if (!txt) { if (tipFor) hideTip(); return; }
  if (document.querySelector('.gx-pop')) return; // com a lista/calendário aberto, nada de etiqueta por cima
  // o NOME INTEIRO (ui.js, #fulltip) tem a vez quando o texto está cortado
  const go = () => { if (el.isConnected && el.matches(':hover') && !document.getElementById('fulltip')?.classList.contains('on')) showTip(el, el.dataset.tip); };
  if (tipFor || Date.now() < warmUntil) go(); else tipT = setTimeout(go, 420);
}, true);
addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') hideTip(); }, true);
addEventListener('keydown', () => hideTip(), true);
addEventListener('scroll', () => { if (tipFor) hideTip(); }, { passive: true, capture: true });
addEventListener('blur', () => hideTip());

// celular: SEGURAR o dedo mostra a legenda (não vale no que arrasta, pra não brigar com o "segurar e arrastar")
const DRAGGY = '.handle, [data-handle], [draggable="true"], li.task, .dia-t, .dia-blk, .rchip, .rot td, .mitem, .pi, textarea, input, select, [contenteditable]';
let press = null;
addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse') return;
  clearTimeout(press?.t); press = null;
  if (tipFor) hideTip();
  const el = tipTarget(e.target); if (!el || e.target.closest?.(DRAGGY)) return;
  const x = e.clientX, y = e.clientY;
  press = { x, y, el, t: setTimeout(() => { const txt = tipOf(el); if (!txt || !el.isConnected) return; showTip(el, txt); press.shown = Date.now(); }, 550) };
}, true);
addEventListener('pointermove', (e) => { if (press && !press.shown && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) { clearTimeout(press.t); press = null; } }, true);
addEventListener('pointerup', () => { if (!press) return; clearTimeout(press.t); if (press.shown) setTimeout(hideTip, 2400); else press = null; }, true);
addEventListener('pointercancel', () => { if (press && !press.shown) { clearTimeout(press.t); press = null; } }, true);
// depois de segurar pra ler, soltar o dedo NÃO aperta o botão
addEventListener('click', (e) => { if (press?.shown && Date.now() - press.shown < 3000) { e.preventDefault(); e.stopImmediatePropagation(); press = null; } }, true);
addEventListener('contextmenu', (e) => { if (press && tipTarget(e.target)) e.preventDefault(); }, true);

/* ───────────── 2 e 3. LISTA E CALENDÁRIO ───────────── */
const NAT = 'select:not([multiple]):not([size]), input[type="date"], input[type="month"], input[type="time"]';
const isSel = (n) => n.tagName === 'SELECT';
const MES3 = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

function label(nat) {
  if (isSel(nat)) { const o = nat.options[nat.selectedIndex]; return o ? o.textContent.trim() : '—'; }
  const v = nat.value;
  if (nat.type === 'time') return v ? v.slice(0, 5) : (nat.getAttribute('placeholder') || 'sem hora');
  if (nat.type === 'month') return v ? `${MES3[+v.slice(5) - 1]} ${v.slice(0, 4)}` : (nat.getAttribute('placeholder') || 'algum dia');
  if (!v) return nat.getAttribute('placeholder') || 'sem data';
  const td = today(), dd = parseDS(v);
  const nome = v === td ? 'hoje' : v === addDays(td, 1) ? 'amanhã' : v === addDays(td, -1) ? 'ontem' : '';
  return `${DOW[weekday(v)]} ${pad(dd.getDate())}/${pad(dd.getMonth() + 1)}${v.slice(0, 4) !== td.slice(0, 4) ? '/' + v.slice(2, 4) : ''}${nome ? ' · ' + nome : ''}`;
}
function refresh(nat) {
  const b = nat.__gx; if (!b) return;
  const t = label(nat);
  b.querySelector('.gx-v').textContent = t;
  b.disabled = nat.disabled;
  b.classList.toggle('vazio', !isSel(nat) && !nat.value);
  const st = nat.getAttribute('style') || ''; if (b.__st !== st) { b.__st = st; b.setAttribute('style', st); }
  b.hidden = nat.hidden;
}
function enhance(nat) {
  if (nat.__gx || nat.closest('.gx-pop')) return;
  const b = document.createElement('button');
  b.type = 'button';
  b.className = [...new Set(['inp', 'gx-btn', 'gx-' + (isSel(nat) ? 'sel' : nat.type === 'month' ? 'mes' : nat.type === 'time' ? 'hora' : 'dia'), ...nat.classList])].join(' ');
  b.innerHTML = `<span class="gx-v"></span><i class="gx-i" aria-hidden="true">${isSel(nat) ? '▾' : nat.type === 'time' ? '🕐' : '📅'}</i>`;
  const lab = nat.getAttribute('aria-label') || (nat.id && document.querySelector(`label[for="${CSS.escape(nat.id)}"]`)?.textContent.trim()) || '';
  b.setAttribute('aria-haspopup', isSel(nat) ? 'listbox' : 'dialog');
  if (lab) b.setAttribute('aria-label', lab);
  const al = nat.getAttribute('aria-label'), oque = isSel(nat) ? 'escolher' : nat.type === 'time' ? 'escolher a hora' : nat.type === 'month' ? 'escolher o mês' : 'escolher o dia';
  b.dataset.tip = nat.getAttribute('title') || nat.dataset.tip || (al ? `${al}: ${oque}` : oque[0].toUpperCase() + oque.slice(1)); // o texto do <label> é comprido demais pra legenda
  b.__nat = nat; nat.__gx = b;
  nat.classList.add('gx-nat'); nat.tabIndex = -1; nat.setAttribute('aria-hidden', 'true');
  nat.after(b);
  refresh(nat);
  if (nat.hasAttribute('autofocus') && document.activeElement === nat) b.focus();
}
function scan(root) {
  if (root.nodeType !== 1) return;
  if (root.matches(NAT)) enhance(root);
  for (const n of root.querySelectorAll(NAT)) enhance(n);
}
// o valor mudou por código → o botão acompanha
const wrap = (proto, prop, after) => {
  const d = Object.getOwnPropertyDescriptor(proto, prop); if (!d?.set) return;
  Object.defineProperty(proto, prop, { ...d, set(v) { d.set.call(this, v); after(this); } });
};
wrap(HTMLSelectElement.prototype, 'value', (el) => el.__gx && refresh(el));
wrap(HTMLSelectElement.prototype, 'selectedIndex', (el) => el.__gx && refresh(el));
wrap(HTMLInputElement.prototype, 'value', (el) => el.__gx && refresh(el));
wrap(HTMLOptionElement.prototype, 'selected', (o) => { const s = o.parentNode?.closest?.('select'); if (s?.__gx) refresh(s); });
{ // quem chama showPicker() (＋ DIA em campos.js) abre o nosso
  const sp = HTMLInputElement.prototype.showPicker;
  HTMLInputElement.prototype.showPicker = function () { if (this.__gx) return openFor(this.__gx); return sp?.call(this); };
}
document.addEventListener('reset', (e) => setTimeout(() => e.target.querySelectorAll?.('.gx-nat').forEach(refresh), 0), true);
document.addEventListener('change', (e) => { if (e.target.__gx) refresh(e.target); }, true);
document.addEventListener('focusin', (e) => { if (e.target.__gx) e.target.__gx.focus(); }); // label[for] e autofocus caem no botão

function observe() {
  scan(document.body);
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'attributes') { if (m.target.__gx) refresh(m.target); continue; }
      const sel = m.target.closest?.('select'); if (sel?.__gx) refresh(sel);
      for (const n of m.addedNodes) scan(n);
      if (pop && !pop.btn.isConnected) closePop(false);
      for (const n of m.removedNodes) if (n.nodeType === 1) for (const x of [n, ...n.querySelectorAll('.gx-nat')]) if (x.__gx?.isConnected && x.__gx.previousElementSibling !== x) x.__gx.remove();
    }
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'hidden', 'style', 'min', 'max', 'required'] });
}

/* janelinha (lista ou calendário) presa ao botão */
let pop = null;
export function closePop(focus = true) {
  if (!pop) return;
  const { el, btn } = pop; pop = null;
  el.remove(); btn.classList.remove('aberto'); btn.setAttribute('aria-expanded', 'false');
  if (focus && btn.isConnected) btn.focus({ preventScroll: true });
}
function place(el, btn) {
  const r = btn.getBoundingClientRect(), w = Math.min(Math.max(r.width, el.dataset.min ? +el.dataset.min : 220), innerWidth - 16);
  el.style.width = w + 'px';
  const h = el.offsetHeight, below = innerHeight - r.bottom - 8, above = r.top - 8;
  const down = below >= h || below >= above;
  el.style.maxHeight = Math.max(160, (down ? below : above) - 6) + 'px';
  el.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left)) + 'px';
  el.style.top = (down ? r.bottom + 6 : Math.max(8, r.top - 6 - Math.min(h, above))) + 'px';
  el.dataset.side = down ? 'down' : 'up';
}
function pick(nat, v) {
  nat.value = v;
  nat.dispatchEvent(new Event('input', { bubbles: true }));
  nat.dispatchEvent(new Event('change', { bubbles: true }));
  refresh(nat); closePop();
}
function openFor(btn) {
  const nat = btn.__nat; if (!nat || nat.disabled) return;
  if (pop?.btn === btn) return closePop();
  closePop(false); hideTip();
  const el = document.createElement('div');
  el.className = 'gx-pop ' + (isSel(nat) ? 'gx-lista' : 'gx-cal');
  el.setAttribute('role', isSel(nat) ? 'listbox' : 'dialog');
  document.body.appendChild(el);
  pop = { el, btn, nat };
  btn.classList.add('aberto'); btn.setAttribute('aria-expanded', 'true');
  if (isSel(nat)) lista(el, nat); else if (nat.type === 'time') relogio(el, nat); else if (nat.type === 'month') meses(el, nat, +(nat.value || today()).slice(0, 4)); else cal(el, nat, (nat.value || nat.min && nat.min > today() && nat.min || today()).slice(0, 7));
  place(el, btn);
}

/* 2. LISTA */
function lista(el, nat) {
  const opts = [...nat.querySelectorAll('option, optgroup')];
  const longa = nat.options.length > 8;
  el.dataset.min = 240;
  el.innerHTML = `${longa ? '<input class="inp gx-q" type="search" placeholder="buscar…" aria-label="Buscar na lista" autocomplete="off">' : ''}<div class="gx-opts"></div>`;
  const box = el.querySelector('.gx-opts');
  for (const o of opts) {
    if (o.tagName === 'OPTGROUP') { const h = document.createElement('div'); h.className = 'gx-grp'; h.textContent = plain(o.label); box.append(h); continue; }
    if (o.hidden) continue;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'gx-o' + (o.selected ? ' on' : ''); b.disabled = o.disabled;
    b.setAttribute('role', 'option'); b.setAttribute('aria-selected', o.selected ? 'true' : 'false');
    b.dataset.v = o.value; b.textContent = o.textContent.trim() || '—';
    box.append(b);
  }
  const q = el.querySelector('.gx-q');
  if (q) {
    q.addEventListener('input', () => {
      const s = plain(q.value).toLowerCase().trim();
      for (const b of box.querySelectorAll('.gx-o')) b.hidden = !!s && !plain(b.textContent).toLowerCase().includes(s);
      for (const g of box.querySelectorAll('.gx-grp')) { let n = g.nextElementSibling, vis = false; while (n && !n.classList.contains('gx-grp')) { if (!n.hidden) vis = true; n = n.nextElementSibling; } g.hidden = !vis; }
    });
    if (!coarse()) setTimeout(() => q.focus(), 0);
  }
  const on = box.querySelector('.gx-o.on');
  setTimeout(() => { if (on) box.scrollTop = on.offsetTop - box.offsetTop - box.clientHeight / 2 + on.offsetHeight / 2; if (!q || coarse()) (on || box.querySelector('.gx-o:not(:disabled)'))?.focus({ preventScroll: true }); }, 0);
  el.addEventListener('click', (e) => { const b = e.target.closest('.gx-o'); if (b && !b.disabled) pick(nat, b.dataset.v); });
}

/* 3. CALENDÁRIO */
function carga(d, td) {
  if (d < td) return null;
  const n = R.cargaDia(S, d, td).length; if (!n) return null;
  const teto = Math.max(1, R.tetoBase(S) || 8);
  return { n, tom: n >= teto ? 'urg' : n >= teto * 0.6 ? 'atencao' : 'ok' };
}
const okDia = (nat, d) => (!nat.min || d >= nat.min) && (!nat.max || d <= nat.max);
function cal(el, nat, ym) {
  const td = today(), [y, m] = ym.split('-').map(Number);
  const first = `${ym}-01`, start = addDays(first, -weekday(first)); // v10.23: a semana começa no domingo (pedido do dono)
  const prevM = toDS(new Date(y, m - 2, 1)).slice(0, 7), nextM = toDS(new Date(y, m, 1)).slice(0, 7);
  const atalhos = [['HOJE', td], ['AMANHÃ', addDays(td, 1)], ['+7', addDays(td, 7)]];
  let cells = '';
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i);
    if (i === 35 && d.slice(0, 7) !== ym) break;
    const c = d.slice(0, 7) === ym ? carga(d, td) : null, fer = holidayName?.(d);
    const tip = [d === td ? 'HOJE' : '', fer || '', c ? `${c.n} compromisso${c.n > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · ');
    cells += `<button type="button" class="gx-d${d.slice(0, 7) !== ym ? ' fora' : ''}${d === td ? ' hoje' : ''}${d === nat.value ? ' on' : ''}${d < td ? ' passou' : ''}${fer ? ' fer' : ''}" data-v="${d}"${okDia(nat, d) ? '' : ' disabled'}${tip ? ` data-tip="${tip}"` : ''}>${+d.slice(8)}${c ? `<i class="gx-c" data-tone="${c.tom}"></i>` : ''}</button>`;
  }
  el.dataset.min = 268;
  el.innerHTML = `<header class="gx-h"><button type="button" class="gx-nav" data-m="${prevM}" aria-label="Mês anterior">◄</button><b>${plain(R.MESES_LONGO[m - 1])} ${y}</b><button type="button" class="gx-nav" data-m="${nextM}" aria-label="Próximo mês">►</button></header>
    <div class="gx-atalhos">${atalhos.map(([t, d]) => `<button type="button" class="gx-a${d === nat.value ? ' on' : ''}" data-v="${d}"${okDia(nat, d) ? '' : ' disabled'}>${t}</button>`).join('')}${nat.required ? '' : '<button type="button" class="gx-a gx-limpa" data-v="">SEM DATA</button>'}</div>
    <div class="gx-sem">${['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((x) => `<span>${x}</span>`).join('')}</div>
    <div class="gx-grade">${cells}</div>
    <p class="gx-leg"><i class="gx-c" data-tone="ok"></i> tranquilo <i class="gx-c" data-tone="atencao"></i> enchendo <i class="gx-c" data-tone="urg"></i> cheio</p>`;
  el.onclick = (e) => {
    const nv = e.target.closest('.gx-nav'); if (nv) { cal(el, nat, nv.dataset.m); place(el, pop.btn); return; }
    const b = e.target.closest('[data-v]'); if (b && !b.disabled) pick(nat, b.dataset.v);
  };
  setTimeout(() => el.querySelector('.gx-d.on, .gx-d.hoje, .gx-d:not(:disabled)')?.focus({ preventScroll: true }), 0);
}
/* v10.21 RELÓGIO (campo de hora): as 24 horas numa grade (as do sono, entre a hora de dormir e a de acordar, ficam
   apagadinhas) + os minutos. Tocar na hora guarda a hora e fica aberto; tocar no minuto fecha. Sempre 24 h ("14:30"). */
const toMin = (v) => { const m = /^(\d{1,2}):(\d{2})/.exec(v || ''); return m ? +m[1] * 60 + +m[2] : null; };
function relogio(el, nat, hSel) {
  const cur = toMin(nat.value), step = Math.max(60, +nat.step || 300) / 60; // step em segundos (1800 = de 30 em 30)
  const passo = step >= 60 ? 60 : step >= 30 ? 30 : step >= 15 ? 15 : 5;
  const h0 = hSel ?? (cur != null ? Math.floor(cur / 60) : null), m0 = cur != null ? cur % 60 : null;
  const n = S.core?.settings?.neuro || {}, acorda = toMin(n.wake || '07:00'), dorme = toMin(n.bed || '23:00');
  const sono = (h) => { const a = h * 60; return dorme > acorda ? (a >= dorme || a + 59 < acorda) : (a >= dorme && a + 59 < acorda); };
  const okT = (v) => (!nat.min || v >= nat.min) && (!nat.max || v <= nat.max);
  const agora = new Date(), hh = agora.getHours();
  const horas = Array.from({ length: 24 }, (_, i) => (i + 5) % 24); // começa às 05h: o dia do dono, a madrugada no fim
  const mins = []; for (let m = 0; m < 60; m += passo) mins.push(m);
  const v = (h, m) => `${pad(h)}:${pad(m)}`;
  el.dataset.min = 272;
  el.innerHTML = `<header class="gx-h gx-h-hora"><b>${h0 != null ? v(h0, m0 != null && hSel == null ? m0 : 0) : '--:--'}</b><span class="gx-dica">${h0 == null ? 'toque na hora' : 'agora o minuto'}</span></header>
    <div class="gx-horas">${horas.map((h) => `<button type="button" class="gx-d gx-hh${h === h0 ? ' on' : ''}${h === hh ? ' hoje' : ''}${sono(h) ? ' sono' : ''}" data-h="${h}"${okT(v(h, 59)) || okT(v(h, 0)) ? '' : ' disabled'}${sono(h) ? ' data-tip="Hora de dormir"' : ''}>${pad(h)}</button>`).join('')}</div>
    ${passo < 60 ? `<div class="gx-mins">${mins.map((m) => `<button type="button" class="gx-d gx-mm${h0 != null && m === m0 && hSel == null ? ' on' : ''}" data-m="${m}"${h0 == null || !okT(v(h0, m)) ? ' disabled' : ''}>:${pad(m)}</button>`).join('')}</div>` : ''}
    <div class="gx-atalhos">${[['AGORA', v(hh, Math.ceil(agora.getMinutes() / passo) * passo % 60)]].map(([t, x]) => `<button type="button" class="gx-a" data-v="${x}"${okT(x) ? '' : ' disabled'}>${t}</button>`).join('')}${nat.required ? '' : '<button type="button" class="gx-a gx-limpa" data-v="">SEM HORA</button>'}</div>`;
  el.onclick = (e) => {
    const bh = e.target.closest('.gx-hh'); if (bh && !bh.disabled) { const h = +bh.dataset.h; if (passo >= 60) pick(nat, v(h, 0)); else { relogio(el, nat, h); el.querySelector('.gx-mm:not(:disabled)')?.focus({ preventScroll: true }); } return; }
    const bm = e.target.closest('.gx-mm'); if (bm && !bm.disabled) { pick(nat, v(h0, +bm.dataset.m)); return; }
    const b = e.target.closest('[data-v]'); if (b && !b.disabled) pick(nat, b.dataset.v);
  };
  if (hSel == null) setTimeout(() => el.querySelector('.gx-hh.on, .gx-hh.hoje')?.focus({ preventScroll: true }), 0);
}
function meses(el, nat, y) {
  const cur = today().slice(0, 7);
  const okM = (v) => (!nat.min || v >= nat.min.slice(0, 7)) && (!nat.max || v <= nat.max.slice(0, 7));
  el.dataset.min = 240;
  el.innerHTML = `<header class="gx-h"><button type="button" class="gx-nav" data-y="${y - 1}" aria-label="Ano anterior">◄</button><b>${y}</b><button type="button" class="gx-nav" data-y="${y + 1}" aria-label="Próximo ano">►</button></header>
    <div class="gx-meses">${MES3.map((n, i) => { const v = `${y}-${pad(i + 1)}`; return `<button type="button" class="gx-d gx-m${v === cur ? ' hoje' : ''}${v === nat.value ? ' on' : ''}${v < cur ? ' passou' : ''}" data-v="${v}"${okM(v) ? '' : ' disabled'}>${n}</button>`; }).join('')}</div>
    ${nat.required ? '' : `<div class="gx-atalhos"><button type="button" class="gx-a gx-limpa" data-v="">${nat.getAttribute('placeholder') ? 'LIMPAR' : 'ALGUM DIA'}</button></div>`}`;
  el.onclick = (e) => {
    const nv = e.target.closest('.gx-nav'); if (nv) { meses(el, nat, +nv.dataset.y); return; }
    const b = e.target.closest('[data-v]'); if (b && !b.disabled) pick(nat, b.dataset.v);
  };
  setTimeout(() => el.querySelector('.gx-m.on, .gx-m.hoje')?.focus({ preventScroll: true }), 0);
}

/* abrir, fechar e teclado */
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('.gx-btn'); if (b) { e.preventDefault(); openFor(b); return; }
  if (pop && !e.target.closest?.('.gx-pop')) closePop(false);
}, true);
document.addEventListener('pointerdown', (e) => { if (pop && !e.target.closest?.('.gx-pop, .gx-btn')) closePop(false); }, true);
document.addEventListener('keydown', (e) => {
  const b = e.target.closest?.('.gx-btn');
  if (b && !pop && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openFor(b); return; }
  if (!pop) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); closePop(); return; } // fecha só a lista, não a janela
  if (e.key === 'Tab') { closePop(false); return; }
  const list = [...pop.el.querySelectorAll(pop.el.classList.contains('gx-lista') ? '.gx-o:not([hidden]):not(:disabled)' : '.gx-grade .gx-d:not(:disabled), .gx-meses .gx-d:not(:disabled), .gx-horas .gx-d:not(:disabled), .gx-mins .gx-d:not(:disabled)')];
  if (!list.length) return;
  const i = list.indexOf(document.activeElement);
  const cal7 = pop.el.querySelector('.gx-grade') ? 7 : pop.el.querySelector('.gx-horas') ? 6 : pop.el.querySelector('.gx-meses') ? 3 : 1;
  const mv = { ArrowDown: cal7, ArrowUp: -cal7, ArrowRight: cal7 > 1 ? 1 : 0, ArrowLeft: cal7 > 1 ? -1 : 0 }[e.key];
  if (mv) { e.preventDefault(); list[Math.max(0, Math.min(list.length - 1, (i < 0 ? 0 : i + mv)))]?.focus(); return; }
  if (e.key === 'Enter' && e.target.classList?.contains('gx-q')) { e.preventDefault(); list[0]?.click(); }
}, true);
addEventListener('resize', () => { if (pop) place(pop.el, pop.btn); }); // o teclado do celular abrindo não fecha a lista
addEventListener('scroll', (e) => { if (pop && !pop.el.contains(e.target) && !document.activeElement?.classList?.contains('gx-q')) closePop(false); }, { passive: true, capture: true });

if (document.body) observe(); else addEventListener('DOMContentLoaded', observe);
