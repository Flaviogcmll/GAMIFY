// COMPONENTES DE TELA: janela (modal), pergunta sim/não, avisos e pedaços de HTML reaproveitados.
import { esc, fmtDM, diffDays, today, fmtN } from './util.js';
import * as R from './rules.js';
import * as A from './actions.js';
import { S } from './store.js';
import { moscasHtml, quedaHtml, moscaMortaHtml } from './moscas.js';

// ───── modal ─────
let modalClose = null;
const coarse = () => { try { return matchMedia('(pointer: coarse)').matches; } catch { return false; } };
export function openModal(html, { onClose, wide } = {}) {
  closeModal();
  if (coarse() && !/data-kbd/.test(html)) html = html.replace(/\sautofocus(?=[\s>])/g, ''); // v8.3: no celular o teclado não pula na frente de tudo
  const ov = document.createElement('div');
  ov.className = 'overlay';
  ov.innerHTML = `<div class="modal" role="dialog" aria-modal="true" ${wide ? 'style="width:min(820px,100%)"' : ''}>${html}</div>`;
  ov.addEventListener('mousedown', (e) => { if (e.target === ov) { document.activeElement?.blur?.(); closeModal(); } }); // blur antes: o texto em edição é salvo
  document.body.appendChild(ov);
  modalClose = () => { ov.remove(); modalClose = null; onClose?.(); };
  setTimeout(() => { if (!coarse() || ov.querySelector('[data-kbd]')) ov.querySelector('[autofocus]')?.focus(); window.__deaccent?.(ov); }, 0);
  return ov.querySelector('.modal');
}
export function closeModal() {
  // sai do campo antes de fechar: o texto que estava sendo editado é salvo (evento "change"), feche como fechar
  const a = document.activeElement;
  if (modalClose && a && a !== document.body && a.closest?.('.overlay')) a.blur();
  modalClose?.();
}
export const modalOpen = () => !!modalClose;

/** pergunta sim/não dentro da página (o claude.ai bloqueia confirm()) */
export function ask(title, text, okLabel = 'CONFIRMAR', danger = false, who = '', noLabel = 'CANCELAR') { // v9.3: who = um personagem falando (quem() de elenco.js)
  return new Promise((resolve) => {
    let answered = false;
    const m = openModal(`${who}<h2>${esc(title)}</h2><p class="muted">${esc(text)}</p>
      <div class="actions"><button class="btn" data-x="no">${esc(noLabel)}</button><button class="btn ${danger ? 'danger' : 'pri'}" data-x="yes" autofocus>${esc(okLabel)}</button></div>`,
    { onClose: () => { if (!answered) resolve(false); } });
    m.addEventListener('click', (e) => {
      const b = e.target.closest('[data-x]');
      if (!b) return;
      answered = true;
      closeModal();
      resolve(b.dataset.x === 'yes');
    });
  });
}

// ───── avisos ─────
// v5.16 (Q3): um aviso por vez. Os iguais se juntam (×2, ×3…), os outros esperam na fila e, se a fila crescer,
// os avisos simples saem primeiro (conquista, loot e erro nunca se perdem). Tocar no aviso fecha.
let toastBox = null, cur = null, curT = 0, curEnd = 0;
const queue = [], MAX_QUEUE = 3;
const lifeOf = (kind) => (kind ? 3600 : 2600);
function showNext() {
  cur = null;
  const n = queue.shift();
  if (!n) return;
  if (!toastBox) { toastBox = document.createElement('div'); toastBox.className = 'toasts'; toastBox.setAttribute('aria-live', 'polite'); document.body.appendChild(toastBox); }
  const t = document.createElement('div');
  t.className = 'toast ' + n.kind;
  t.innerHTML = n.html + (n.n > 1 ? ` <b class="tx">×${n.n}</b>` : '');
  t.addEventListener('click', () => hide(t));
  toastBox.appendChild(t);
  cur = { el: t, html: n.html, kind: n.kind, n: n.n };
  arm(queue.length ? 1600 : lifeOf(n.kind));
}
function arm(ms, onlySooner = false) {
  if (onlySooner && Date.now() + ms >= curEnd) return;
  clearTimeout(curT); curEnd = Date.now() + ms;
  const el = cur?.el; curT = setTimeout(() => hide(el), ms);
}
function hide(el) {
  if (!el || el !== cur?.el) return;
  clearTimeout(curT);
  el.style.transition = 'opacity .25s'; el.style.opacity = '0';
  setTimeout(() => { el.remove(); showNext(); }, 250);
}
export function toast(html, kind = '') {
  if (cur && cur.html === html) { // igual ao que está na tela: só conta
    cur.n++; let b = cur.el.querySelector('.tx');
    if (!b) { b = document.createElement('b'); b.className = 'tx'; cur.el.append(' ', b); }
    b.textContent = '×' + cur.n; arm(lifeOf(kind)); return;
  }
  const same = queue.find((q) => q.html === html);
  if (same) { same.n++; return; }
  queue.push({ html, kind, n: 1 });
  while (queue.length > MAX_QUEUE) { const i = queue.findIndex((q) => !q.kind); queue.splice(i >= 0 ? i : 0, 1); }
  if (!cur) showNext(); else arm(1200, true); // tem fila: o atual sai mais cedo
}

// ───── pedaços de HTML ─────
export function dueChip(due, done = false, colored = false) {
  if (!due) return '';
  const d = diffDays(today(), due);
  let cls = '', label = fmtDM(due);
  if (!done) {
    if (d < 0) { cls = 'late'; label = `${fmtDM(due)} -${-d}D`; }
    else if (d === 0) { cls = 'today'; label = 'HOJE'; }
    else if (d === 1) { cls = 'tomorrow'; label = 'AMANHÃ'; }
    else if (d <= 3) cls = 'near';
    else if (d <= 7) cls = 'week';
    else cls = 'later';
  }
  // v5.14: a cor do prazo é a mesma da lista onde a tarefa cai (HOJE vermelho, AMANHÃ laranja, SEMANA amarelo, DEPOIS azul)
  void colored;
  return `<span class="chip ${cls}">${label}</span>`;
}
const CHECK = { doing: '▶', wait: '…', sent: '✉' };
/** v10.24 (pedido do dono: símbolos do BULLET JOURNAL no quadradinho, com cara de caneta):
 *  • a fazer · × feita · > adiada · < pro MEU DIA (tem hora ou está marcada pra hoje) · ― cancelada · ○ ritual */
const BJ = {
  dot: '<path d="M12 9.2c1.8-.1 3 1.2 2.9 2.9-.1 1.6-1.4 2.8-3 2.7-1.6-.1-2.8-1.4-2.7-3 .1-1.5 1.2-2.5 2.8-2.6z" fill="currentColor" stroke="none"/>',
  x: '<path d="M6.5 6.8c3.6 3.3 7.2 7 11 10.6M17.3 6.4c-3.4 3.7-7 7.3-10.6 11.1"/>',
  adia: '<path d="M8.2 5.8c3 2 5.8 4 8.6 6.1-2.9 2.1-5.8 4.2-8.8 6.3"/>',
  dia: '<path d="M15.8 5.8c-3 2-5.8 4-8.6 6.1 2.9 2.1 5.8 4.2 8.8 6.3"/>',
  risca: '<path d="M5 12.4c4.6-.6 9.3-.5 14 .1"/>',
  rit: '<path d="M12 5.6c3.6-.1 6.4 2.6 6.4 6.2.1 3.7-2.8 6.6-6.5 6.6-3.6 0-6.3-2.9-6.3-6.4 0-3.4 2.5-6.2 5.9-6.6"/>',
};
export const bjSvg = (k) => `<svg class="bj-i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${BJ[k]}</svg>`;
export function bjOf(t, td = today()) {
  if (t.st === 'done') return 'x';
  if (t.st === 'cancel') return 'risca';
  if (t.at || t.box?.at || (t.dias || []).includes(td)) return 'dia';
  if (t.rs > 0) return 'adia';
  return 'dot';
}
const BJ_TIP = { x: 'feita', risca: 'cancelada', dia: 'no MEU DIA', adia: 'adiada', dot: 'a fazer' };

/** v10.7: os marcadores (campos) desenhados junto do nome: ⚔ ⭐ 🛡 ⚡ 🎯 antes, $ depois (antes eles moravam no texto) */
/** v10.18 PADRÃO EM TUDO (pedido do dono): os marcadores aparecem SEMPRE depois do nome, na mesma ordem, em tarefa, passo, bloco, boss e ritual
 *  (🐸 SAPO · ⚔ mini-boss · ⭐ chata · ⚡ 15 min · 🛡 casa · 🎯 meta · $ dinheiro). O mesmo jeito no MEU DIA (markIcons em meudia.js, em texto). */
export const marcas = (x, p = R.parse(x)) => {
  const tx = x.text ?? x.title ?? '', done = x.st === 'done' || x.st === 'cancel';
  const ks = ['mini', 'star', 'quick', 'home', 'goal'].filter((k) => p[k] && !(k === 'mini' && /^\s*⚔/.test(tx)));
  return `${x.prio && !done ? '<i class="tmk tmk-prio" title="SAPO: a que importa (engole primeiro)">🐸</i>' : ''}${ks.map((k) => `<i class="tmk tmk-${k}" title="${MK_TIP[k]}">${MK_ICON[k]}</i>`).join('')}${p.money && !/💰/.test(tx) ? '<i class="tmk tmk-money" title="dinheiro: x1,5">$</i>' : ''}`;
};
export const mkPre = () => '';
export const mkPost = (x, p = R.parse(x)) => { const m = marcas(x, p); return m ? ` ${m}` : ''; };
/** v10.13: o 💰 VALOR da tarefa na linha: "+$ 900" (entra) ou "−$ 300" (sai) */
export const valorChip = (t) => (t.valor?.v && R.parse(t).money ? ` <span class="chip valor ${t.valor.dir === 'out' ? 'out' : 'in'}" title="${t.valor.dir === 'out' ? 'Sai' : 'Entra'} $ ${fmtN(t.valor.v)}${t.valor.lanc ? ' · já lançado na CARTEIRA' : ''}">${t.valor.dir === 'out' ? '−' : '+'}$ ${fmtN(t.valor.v)}${t.valor.lanc ? ' ✓' : ''}</span>` : '');
const MK_ICON = { mini: '⚔', star: '⭐', home: '🛡', quick: '⚡', goal: '🎯' };
/** v10.8: marcadores de um RITUAL (🐸 ⭐ ⚡ 🛡 🎯 $), pra pôr depois do nome */
export const ritMk = (r) => marcas(r);
/** v10.13 (pedido do dono): os PASSOS de um ritual (checklist que zera quando ele é feito). "▸ 1/3 passos" abre a lista (lembrado em gamify-ui:rit-steps) */
const RS_KEY = 'gamify-ui:rit-steps';
export const ritStepsOpen = () => { try { return new Set(JSON.parse(localStorage.getItem(RS_KEY) || '[]')); } catch { return new Set(); } };
export function toggleRitSteps(id) { const o = ritStepsOpen(); o.has(id) ? o.delete(id) : o.add(id); try { localStorage.setItem(RS_KEY, JSON.stringify([...o].slice(-40))); } catch { /* */ } }
/** v10.14 PASSOS IGUAIS EM TUDO: a MESMA lista recolhível de passos (▸ N passos · ☐ texto) na tarefa e no bloco do MEU DIA e no ritual.
 *  tog = { act, id, what } (o botão de abrir/recolher) · items = [{ ok, check: 'data-…' (atributos do ☐), open: 'data-…' (atributos do nome), hour, text }] */
export function passosHtml({ open, tog, items, count, cls = '' }) {
  if (!items.length) return '';
  return `<span class="dia-kids ${cls} ${open ? 'open' : ''}"><button type="button" class="dia-kt" data-act="${tog.act}" data-id="${tog.id}" title="${open ? 'Recolher' : 'Mostrar'} ${tog.what}">${open ? '▾' : '▸'} ${count || items.length}</button>${open ? items.map((x) => `<span class="dia-k ${x.ok ? 'ok' : ''}"><button type="button" class="dia-kc" ${x.check} aria-label="${x.ok ? 'Desmarcar' : 'Concluir'}" title="${x.ok ? 'Feito (toque pra desmarcar)' : 'Feito!'}">${x.ok ? '☑' : '☐'}</button>${x.pick ? `<button type="button" class="dia-kh dia-drag" ${x.pick} aria-label="Dar uma hora" title="Arraste pra uma hora (no celular: toque aqui e depois na hora). Na hora, o ＋ faz ele durar mais horas">🕐</button>` : ''}${x.open ? `<button type="button" class="dia-kn" ${x.open} data-full="${esc(x.full || x.text)}">` : '<span class="dia-kn">'}${x.hour ? `<b>${esc(x.hour)}</b> ` : ''}${esc(x.text)}${x.open ? '</button>' : '</span>'}</span>`).join('') : ''}</span>`;
}
export function ritSteps(r) {
  if (!r.steps?.length) return '';
  const sd = new Set(r.sd || []), n = r.steps.filter((x) => sd.has(x.id)).length, N = r.steps.length;
  return passosHtml({ open: ritStepsOpen().has(r.id), cls: 'rit-steps', tog: { act: 'rit-steps', id: r.id, what: 'os passos do ritual' }, count: `${n}/${N} passo${N > 1 ? 's' : ''}`,
    items: r.steps.map((x) => ({ ok: sd.has(x.id), check: `data-act="rit-step" data-id="${r.id}" data-s="${x.id}"`, text: x.text })) });
}
const MK_TIP = { mini: 'mini-boss: vale mais XP', star: 'chata: vale x2', home: 'casa e família', quick: 'menos de 15 min', goal: 'meta' };
/** uma linha de tarefa: [check] texto [prazo] [xp] — arrastável no PC */
export function taskRow(t, opts = {}) {
  const p = R.parse(t);
  const cls = ['task', t.st, (p.step || t.parent) && !opts.flat ? 'step' : '', p.mini ? 'mini' : ''].filter(Boolean).join(' '); // v10.11: quem tem mãe é passo na tela (recuado), com ou sem ↳ no texto
  let dep = 0; for (let y = t; y?.parent && dep < 8; dep++) y = S.quests.tasks.find((x) => x.id === y.parent); // v10.2: passo do passo: recuo pela profundidade
  const rounds = (t.rounds || []).length;
  // v9.3 (pedido do dono): o XP saiu da linha da tarefa (aparece na janela dela, ao tocar); nos blocos continua no cabeçalho
  const sub = opts.sub ? `<small>${esc(opts.sub)}</small>` : '';
  const sent = t.st === 'sent' ? `<small class="info">📨 enviada ${fmtDM(t.sentAt)} · ${t.backAt ? `volta sozinha ${fmtDM(t.backAt)}` : 'aguardando retorno'}</small>
    <span class="row" style="gap:6px;margin-top:5px"><button class="btn sm" data-act="cycle-back" data-id="${t.id}">↩ VOLTOU</button><button class="btn sm good" data-act="cycle-ok" data-id="${t.id}">✓ APROVADO</button></span>` : '';
  const col = t.st === 'wait' || (t.parent && R.isOpen(t) && R.waiting(S, t)) ? 'purple' : t.color; // v10.2: passo de quem aguarda também fica roxo // v5.16: AGUARDANDO = roxo (a mesma cor da lista)
  const pg = R.isOpen(t) ? R.pragaOf(S, t.id) : null; // v6.5: A PRAGA
  // v9.0 (pedido do dono): as moscas ficam NA LINHA, antes do prazo (no canto de cima elas pareciam soltas). O montinho do TREM saiu da linha
  // (mostrava os adiamentos, e isso confundia com o atraso): agora só a janela da tarefa diz quantas vezes ela foi adiada.
  // v9: moscas = podridão, no próprio card (0 em dia · 1 FEI · 2 CUSTOSO · 3 TRAPAIADO · auréola = LAMBEHOMI). Os dias são do dono (REGRAS → 🧠).
  const ms = R.moscasOf(S, t);
  // v9.4: na TODAS (opts.lite) a linha mostra só texto, data, horário e moscas (pedido do dono)
  const planoC = t.plano ? ((f) => `<span class="plano-chip" data-broto="${f.k}" title="${f.icon} PLANO (${f.name}: ${f.dica}). Meta futura, sem cobrança">${f.icon} ${esc(R.mesNome(t.mes) || 'ALGUM DIA')}</span>`)(R.planoFase(S, t)) : ''; // v10.16
  const lite = () => `${t.color === 'black' && R.isOpen(t) ? moscaMortaHtml() : moscasHtml(ms.n, ms.title)}${t.at || t.box?.at ? `<span class="chip box">${esc(t.at || t.box.at)}</span>` : ''}${dueChip(t.due, !R.isOpen(t))}${planoC}`;
  const full = () => `${planoC}${t.color === 'black' && R.isOpen(t) ? moscaMortaHtml() : moscasHtml(ms.n, ms.title)}${t.who || t.dep ? `<span class="chip wait" title="aguardando: ${esc(R.waitingOn(S, t).label)}">⏳ ${esc((t.who || '🔗').slice(0, 14))}</span>` : ''}${t.box && R.isOpen(t) ? `<span class="chip box" title="time box: ${esc(t.box.at || '')}${t.box.min ? ' por ' + t.box.min + ' min' : ''}">${esc(t.box.at || t.box.min + 'min')}</span>` : ''}${t.cycle ? `<span class="chip cyc" data-full title="${t.cobra ? '🔁 ritual' : '↩ vai e volta'} · ${esc(t.volta ? R.ritualRepete(t.volta) : t.cobra ? 'a cada 7 dias' : 'volta quando você disser')}${rounds ? ` · feito ${rounds}x` : ''}">${t.cobra ? '🔁' : '↩'} ${voltaCurta(t.volta) || (t.cobra ? '' : 'vai e volta')}</span>` : ''}${t.imgs?.length ? `<span class="chip" title="${t.imgs.length} imagem(ns): abra a tarefa pra ver">🖼${t.imgs.length > 1 ? ' ' + t.imgs.length : ''}</span>` : ''}${dueChip(t.due, !R.isOpen(t))}`;
  return `<li class="${cls}" data-id="${t.id}" ${dep > 1 && !opts.flat ? `style="--dep:${dep}"` : ''} ${col ? `data-color="${col}"` : ''} ${ms.n ? `data-moscas="${ms.n}"` : ''} ${pg ? `data-praga="${pg.phase}" title="🪰 ${R.PRAGA_NAMES[pg.phase]}: atrasada há ${pg.days} dia(s) · fase ${pg.phase} de 4"` : ''}>${pg ? quedaHtml(t.id, today()) : ''}<span class="handle" data-handle="task" data-id="${t.id}" title="Segure e arraste">⠿</span>
    ${R.feitoHoje(t) ? `<button class="check rit-hoje" data-act="toggle" data-id="${t.id}" aria-label="Desfazer a rodada de hoje" data-bj="done" title="🔁 Feito hoje (volta ${fmtDM(t.due)}). Toque pra desfazer">✓</button>` : `<button class="check${CHECK[t.st] ? '' : ' bj'}" data-act="toggle" data-id="${t.id}" aria-label="Concluir ${esc(t.text)}" data-bj="${CHECK[t.st] ? t.st : bjOf(t)}" title="${CHECK[t.st] ? '' : BJ_TIP[bjOf(t)]}">${CHECK[t.st] || bjSvg(bjOf(t))}</button>`}
    <div class="txt" data-act="${opts.go ? 'jump' : 'edit-task'}" data-id="${t.id}" ${opts.go ? 'title="Toque pra ir até a tarefa"' : ''}>${mkPre(t, p)}${esc(t.text.replace(/\s*\(\d+\s*XP\)/i, ''))}${mkPost(t, p)}${valorChip(t)}${p.mini ? miniProg(t) : ''}${opts.kids ? `<button type="button" class="tkids" data-act="collapse" data-k="t:${t.id}" title="${opts.kidsShut ? 'Mostrar' : 'Recolher'} os passos">${opts.kidsShut ? '▸' : '▾'} ${opts.kids} passo${opts.kids > 1 ? 's' : ''}</button>` : ''}${sub}${sent}</div>
    <div class="info">${opts.lite ? lite() : full()}</div>
  </li>`;
}

/** v10.7: ⚔ mini-boss com passos mostra quantos já foram (o marco fica à vista) */
function miniProg(t) {
  const kids = S.quests.tasks.filter((x) => x.parent === t.id && x.st !== 'cancel'); if (!kids.length) return '';
  const done = kids.filter((x) => !R.isOpen(x)).length;
  return ` <span class="mini-prog" title="passos deste mini-boss"><i style="width:${Math.round((done / kids.length) * 100)}%"></i><b>${done}/${kids.length}</b></span>`;
}
export const segBar = (pct, cls = '') => `<div class="seg-bar ${cls}"><i style="width:${Math.max(0, Math.min(100, pct * 100)).toFixed(1)}%"></i></div>`;

export function statusChips(st, alerts = []) {
  const chips = [];
  if (st.event) chips.push(`<button class="st-chip event" data-act="explain" data-k="event">🎲 ${esc(st.event.desc)}</button>`);
  for (const x of st.list) chips.push(`<button class="st-chip ${x.kind}" data-act="explain" data-k="${x.key}">${x.icon} ${esc(x.name)}</button>`);
  for (const a of alerts) chips.push(`<button class="st-chip alert" data-act="explain-text" data-n="${esc(a.icon + ' ' + a.name)}" data-d="${esc(a.desc)}">${a.icon} ${esc(a.name)}</button>`);
  return chips.join('');
}

/** gráfico de linha simples */
export function spark(values) {
  const w = 300, h = 56, max = Math.max(10, ...values), n = values.length;
  if (n < 2) return '';
  const pts = values.map((v, i) => [(i / (n - 1)) * (w - 8) + 4, h - 6 - (v / max) * (h - 14)]);
  const line = pts.map((p) => p.map((x) => x.toFixed(1)).join(',')).join(' ');
  const last = pts[n - 1];
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="width:100%;height:56px;display:block" aria-hidden="true">
    <line x1="0" x2="${w}" y1="${h - 6}" y2="${h - 6}" stroke="var(--line)" stroke-width="1"/>
    <polyline points="${line}" fill="none" stroke="var(--accent)" stroke-width="2" vector-effect="non-scaling-stroke" shape-rendering="crispEdges"/>
    <rect x="${last[0] - 3}" y="${last[1] - 3}" width="6" height="6" fill="var(--accent)"/></svg>`;
}

/** v10.14 PASSOS IGUAIS EM TUDO (pedido do dono: "passo se usa igual em tudo"): o MESMO editor de passos em toda janela
 *  (ritual, adiar…): uma linha ↳ por passo, × tira, ＋ PASSO ou Enter abre o próximo. Os passos vão juntos, um por linha,
 *  no campo escondido `name` (o formulário lê igual a antes). Quem precisa saber da mudança escuta 'change' nesse campo. */
const passoRow = (v, ph, req) => `<div class="rs-step"><span>↳</span><input class="inp" data-passo maxlength="120" value="${esc(v)}" placeholder="${esc(ph)}"${req ? ' required' : ''} aria-label="Passo"><button type="button" class="rs-x" data-passo-x aria-label="Tirar este passo" title="Tirar este passo">×</button></div>`;
export function passosEd(name, vals = [], { max = 15, ph = 'mais um passo', first = '', req = false } = {}) {
  const rows = vals.length ? vals.map((v) => passoRow(v, ph, false)).join('') : passoRow('', first || ph, req);
  return `<div class="passos-ed" data-max="${max}" data-ph="${esc(ph)}"><div class="rs-steps">${rows}</div><button type="button" class="btn sm ghost rs-add" data-passo-add>＋ PASSO</button><input type="hidden" name="${esc(name)}" value="${esc(vals.join('\n'))}"></div>`;
}
let passosOn = false;
export function wirePassos() {
  if (passosOn) return; passosOn = true;
  const edOf = (el) => el.closest?.('.passos-ed');
  const sync = (ed) => { const hid = ed.querySelector('input[type=hidden]'); hid.value = [...ed.querySelectorAll('[data-passo]')].map((i) => i.value.trim()).filter(Boolean).join('\n'); hid.dispatchEvent(new Event('change', { bubbles: true })); };
  const add = (ed) => {
    const box = ed.querySelector('.rs-steps');
    if (box.children.length >= (+ed.dataset.max || 15)) { toast(`No máximo ${ed.dataset.max} passos.`); return; }
    box.insertAdjacentHTML('beforeend', passoRow('', ed.dataset.ph || 'mais um passo', false));
    box.lastElementChild.querySelector('input').focus();
  };
  document.addEventListener('input', (e) => { const ed = e.target.matches?.('[data-passo]') && edOf(e.target); if (ed) sync(ed); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || !e.target.matches?.('[data-passo]')) return;
    e.preventDefault(); const ed = edOf(e.target); if (!e.target.value.trim()) return;
    const ins = [...ed.querySelectorAll('[data-passo]')], next = ins[ins.indexOf(e.target) + 1];
    if (next) next.focus(); else add(ed);
    sync(ed);
  });
  document.addEventListener('click', (e) => {
    const a = e.target.closest?.('[data-passo-add]'), x = e.target.closest?.('[data-passo-x]');
    if (a) { const ed = edOf(a); add(ed); sync(ed); }
    if (x) { const ed = edOf(x), row = x.closest('.rs-step'); if (ed.querySelectorAll('.rs-step').length > 1) row.remove(); else row.querySelector('input').value = ''; sync(ed); }
  });
}

// v10.16 (pedido do dono: "os títulos cortam no MEU DIA"): NOME INTEIRO AO TOCAR. Tudo que tem data-full e está cortado
// (reticências, linha presa ou texto encurtado) mostra o nome todo num balão: no PC ao passar o mouse, no celular ao tocar.
let fullEl = null, fullT = 0;
const cut = (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2 || (el.dataset.full || '').replace(/\s+/g, ' ').trim().length > el.textContent.replace(/\s+/g, ' ').trim().length + 1;
function showFull(el, ms = 0) {
  const txt = el?.dataset?.full; if (!txt || !cut(el)) return;
  let b = document.getElementById('fulltip'); if (!b) { b = document.createElement('div'); b.id = 'fulltip'; b.className = 'etq'; b.setAttribute('role', 'tooltip'); document.body.appendChild(b); }
  if (fullEl && fullEl !== el) hideFull();
  if (el.title) { el.dataset.ttl = el.title; el.removeAttribute('title'); } // sem o balão nativo por cima
  b.textContent = txt; b.classList.add('on'); fullEl = el;
  const r = el.getBoundingClientRect(), w = Math.min(320, innerWidth - 16); b.style.maxWidth = w + 'px';
  const bw = b.offsetWidth, bh = b.offsetHeight, x = Math.max(8, Math.min(innerWidth - bw - 8, r.left + r.width / 2 - bw / 2)), up = r.top - bh - 8;
  b.style.left = x + 'px'; b.style.top = (up > 8 ? up : r.bottom + 8) + 'px';
  clearTimeout(fullT); if (ms) fullT = setTimeout(hideFull, ms);
}
function hideFull() { clearTimeout(fullT); if (fullEl?.dataset.ttl) { fullEl.title = fullEl.dataset.ttl; delete fullEl.dataset.ttl; } fullEl = null; document.getElementById('fulltip')?.classList.remove('on'); }
let hovT = 0;
addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const el = e.target.closest?.('[data-full]'); clearTimeout(hovT); if (!el) { if (fullEl) hideFull(); return; } if (el !== fullEl) hovT = setTimeout(() => showFull(el), 350); });
addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { hideFull(); return; } const el = e.target.closest?.('[data-full]'); if (el) showFull(el, 2600); else hideFull(); }, true);
addEventListener('scroll', () => { if (fullEl) hideFull(); }, { passive: true, capture: true });

/** botões de marcador (🐸 ⭐ ⚡ 🛡 💰) que ligam e desligam na hora (anotar rápido, ORGANIZAR, PLANEJAR AMANHÃ) */
export const markBtns = (t, ks = ['prio', 'star', 'quick', 'home', 'money']) => `<span class="mk-btns">${ks.map((k) => `<button type="button" class="mk ${A.hasMark(t, k) ? 'on' : ''}" data-act="mark" data-id="${t.id}" data-k="${k}" title="${esc(A.MARKS[k])}">${A.MARKS[k].split(' ')[0]}</button>`).join('')}</span>`;

/** v12.2 (pedido do dono: "em RITUAIS, aparecer de quanto em quanto é o ritual sem precisar abrir"): 7d · SEG/QUA · dia 5/20 */
export function voltaCurta(v) {
  const DW = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
  if (!v || +v.every > 0) { const n = +(v?.every) || 7; return n === 7 ? 'semanal' : n === 1 ? 'todo dia' : n % 30 === 0 ? (n === 30 ? 'mensal' : `${n / 30} meses`) : `${n}d`; }
  if (v.wd?.length) return [...v.wd].sort((a, b) => a - b).map((x) => DW[x]).join('/');
  const ds = v.doms?.length ? v.doms : v.dom ? [v.dom] : [];
  return ds.length ? 'dia ' + ds.join('/') : '';
}
