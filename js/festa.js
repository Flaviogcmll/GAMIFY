// v10.12 (pedido do dono: "tô enjoado do app, quero um hit de dopamina de novidades"):
import { confetti } from './fx.js';
import { fmtN, fmtDM } from './util.js';

// 🎆 COMBO = concluir uma atrás da outra sobe o combo (x2, x3, x5…): número grande, tremidinha, fogos e som subindo.
// 🃏 ÁLBUM DO ELENCO = às vezes concluir solta uma figurinha (cada pose de cada morador). As regras moram em rules.js
// (R.comboNow, R.stickerRoll, R.album) e as mudanças em actions.js (comboStep, stickerDrop, dentro do toggleDone).
import { S } from './store.js';
import * as R from './rules.js';
import { esc } from './util.js';
import { fig, NOMES } from './elenco.js';
import { sfxCombo, sfxSticker, sfx } from './audio.js';
import { fireworks } from './fx.js';
import { openModal } from './ui.js';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** chamado no onFeedback depois de concluir */
export function festa(fb) {
  if (fb.combo?.n >= 2) comboPop(fb.combo, fb.at);
  comboPill();
  if (fb.sticker) setTimeout(() => stickerCard(fb.sticker), fb.combo?.n >= 2 ? 650 : 250);
}

function comboPop(c, at) {
  sfxCombo(c.n);
  document.querySelectorAll('.combo-pop').forEach((x) => x.remove());
  const el = document.createElement('div');
  el.className = 'combo-pop'; el.setAttribute('aria-hidden', 'true');
  el.dataset.lv = c.n >= 7 ? 3 : c.n >= 5 ? 2 : c.n >= 3 ? 1 : 0;
  el.style.left = Math.min(innerWidth - 90, Math.max(90, at?.x ?? innerWidth / 2)) + 'px';
  el.style.top = Math.max(70, (at?.y ?? innerHeight / 2) - 40) + 'px';
  el.innerHTML = `<b>COMBO x${c.n}</b><small>${R.comboName(c.n)}${c.xp ? ` · +${c.xp} XP` : ''}</small>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1500);
  if (reduced()) return;
  if (c.n >= 3) { const m = document.getElementById('main'); if (m) { m.classList.remove('shake'); void m.offsetWidth; m.classList.add('shake'); setTimeout(() => m.classList.remove('shake'), 420); } }
  if (c.n >= 4) setTimeout(() => { fireworks(Math.min(6, c.n - 2)); sfx('fireworks'); }, 200);
}

/** a chama do combo no canto: mostra o x e esvazia até apagar (12 min). Some sozinha. */
let pillT = 0;
export function comboPill() {
  clearTimeout(pillT);
  const c = R.neuroOn(S, 'combo') ? R.comboNow(S) : null;
  let el = document.getElementById('combo-pill');
  if (!c || c.n < 2) { el?.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'combo-pill'; el.title = 'COMBO: conclua outra antes da chama apagar pra subir'; document.body.appendChild(el); }
  el.dataset.lv = c.n >= 7 ? 3 : c.n >= 5 ? 2 : c.n >= 3 ? 1 : 0;
  el.innerHTML = `<b>🔥 x${c.n}</b><i style="--dur:${Math.round(c.left)}ms;--from:${(c.left / R.COMBO_GAP).toFixed(3)}"></i>`;
  pillT = setTimeout(comboPill, c.left + 50);
}

/** a figurinha que caiu: um cartão que vira no canto (tocar abre o álbum). Nova rara, brilhante ou página completa = maior. */
function stickerCard(st) {
  const [nome, pose] = st.id.split(':');
  sfxSticker(st.rare || st.shiny);
  document.querySelector('.stk-drop')?.remove();
  document.getElementById('vila-bark')?.classList.remove('on'); // a figurinha tem a vez (o balão da vila ocupa o mesmo canto)
  const big = st.page || st.full || (st.nova && (st.rare || st.shiny));
  const el = document.createElement('button');
  el.type = 'button'; el.className = `stk-drop ${big ? 'big' : ''}`; el.dataset.act = 'album-open';
  el.innerHTML = `<div class="stk-flip"><div class="stk ${st.rare ? 'rare' : ''} ${st.shiny ? 'shiny' : ''}">${fig(nome, +pose, '', NOMES[nome] || '')}</div></div>
    <div class="stk-tx"><b>${st.trade ? 'TROCA FEITA!' : st.nova ? 'FIGURINHA NOVA!' : 'REPETIDA'}</b><span>${esc(NOMES[nome] || nome)} · ${st.shiny ? '✨ BRILHANTE' : st.rare ? 'RARA' : 'COMUM'}</span>
    <small>${st.full ? `🃏 ÁLBUM COMPLETO! +${R.ALBUM_FULL_XP} XP +3 🎟` : st.page ? `📖 página de ${esc(NOMES[st.page] || st.page)} completa! +${R.ALBUM_PAGE_XP} XP +1 🎟` : `álbum ${st.n}/${st.total} · toque pra ver`}</small></div>`;
  document.body.appendChild(el);
  if (big && !reduced()) setTimeout(() => fireworks(st.full ? 6 : 3), 300);
  setTimeout(() => el.classList.add('out'), big ? 6500 : 4200);
  setTimeout(() => el.remove(), big ? 7000 : 4700);
}

/** o álbum (banner no topo das CONQUISTAS): uma página por morador; a que falta aparece como sombra */
export function albumBody() {
  const a = R.album(S);
  const pages = R.ALBUM_PAGES.map(([nome, k], i) => {
    const pg = a.pages[i], done = pg[1] === k;
    const slots = Array.from({ length: k }, (_, j) => {
      const id = `${nome}:${j + 1}`, g = a.got[id], rare = R.stickerRare(id);
      return g ? `<div class="stk ${rare ? 'rare' : ''} ${g.shiny ? 'shiny' : ''}" data-act="stk-zoom" data-s="${id}" role="button" tabindex="0" title="${esc(NOMES[nome] || nome)} ${j + 1} · ${g.shiny ? 'BRILHANTE' : rare ? 'RARA' : 'COMUM'}${g.n > 1 ? ` · tem ${g.n}` : ''} · toque pra ver grande">${fig(nome, j + 1, '', '')}${g.n > 1 ? `<em>×${g.n}</em>` : ''}</div>`
        : `<div class="stk off ${rare ? 'rare' : ''}" title="Ainda não tem${rare ? ' (RARA)' : ''}">${fig(nome, j + 1, 'sil', '')}<em>?</em></div>`;
    }).join('');
    return `<div class="alb-pg ${done ? 'done' : ''}"><h3>${esc(NOMES[nome] || nome)} <span class="meta">${pg[1]}/${k}${done ? ' ✓' : ''}</span></h3><div class="alb-slots">${slots}</div></div>`;
  }).join('');
  const shiny = Object.values(a.got).filter((g) => g.shiny).length, sobra = Object.values(a.got).reduce((n, g) => n + g.n - 1, 0);
  const troca = a.n < a.total ? `<button class="btn sm ${sobra >= R.ALBUM_TRADE ? 'pri' : ''}" data-act="album-trade" ${sobra >= R.ALBUM_TRADE ? '' : 'disabled'} title="${R.ALBUM_TRADE} repetidas viram 1 figurinha que você ainda não tem">🔄 TROCAR ${R.ALBUM_TRADE} REPETIDAS <span class="meta">(${sobra})</span></button>` : '';
  return `<p class="meta alb-how">Concluir tarefa às vezes solta uma figurinha (o COMBO aumenta a chance; até ${R.ALBUM_DAY_MAX} por dia). Página completa: +${R.ALBUM_PAGE_XP} XP e 1 🎟. Álbum completo: +${R.ALBUM_FULL_XP} XP e 3 🎟. ✨ brilhante nova: +${R.ALBUM_SHINY_XP} XP.</p>
    <div class="alb-sum"><b>${a.n}/${a.total}</b> figurinhas · ${a.pages.filter((p) => p[1] === p[2]).length}/${a.pages.length} páginas · ✨ ${shiny} brilhante${shiny === 1 ? '' : 's'} ${troca}</div>
    <div class="alb">${pages}</div>`;
}

/** v10.13 (pedido do dono: "consigo abrir a figurinha pra ver melhor?"): a figurinha grande, com nome, raridade e quantas você tem */
export function stickerZoom(id) {
  const a = R.album(S), g = a.got[id]; if (!g) return;
  const [nome, pose] = id.split(':'), rare = R.stickerRare(id), pg = R.ALBUM_PAGES.find((x) => x[0] === nome);
  const first = (S.core.album?.log || []).find((x) => x.s === id);
  sfxSticker(rare || g.shiny);
  openModal(`<div class="stk-zoom"><div class="stk big ${rare ? 'rare' : ''} ${g.shiny ? 'shiny' : ''}">${fig(nome, +pose, '', NOMES[nome] || '', true, 4)}</div>
    <h2>${esc(NOMES[nome] || nome)} <small class="meta">${pose}/${pg?.[1] || '?'}</small></h2>
    <p class="meta">${g.shiny ? '✨ BRILHANTE' : rare ? '💎 RARA' : 'COMUM'}${g.n > 1 ? ` · você tem ${g.n} (${g.n - 1} repetida${g.n > 2 ? 's' : ''})` : ''}${first?.d ? ` · primeira em ${first.d.slice(8, 10)}/${first.d.slice(5, 7)}` : ''}</p>
    <div class="actions" style="justify-content:center"><button class="btn pri" data-close>FECHAR</button></div></div>`);
}

/** carta do capítulo: a cerimônia de fim de temporada */
export function chapterCard(ch) {
  const st = ch.stats || {};
  confetti(120); sfx('level');
  openModal(`<div class="levelup"><div class="px muted" style="font-size:9px">FIM DO CAPÍTULO ${esc(ch.n)}</div><h2 style="margin:12px 0">📖 ${esc(ch.title)}</h2><p class="muted">${esc(ch.mission)}</p>
    <div class="stats" style="margin-top:14px"><div class="stat"><small>XP</small><b class="acc">${fmtN(st.xp || 0)}</b></div><div class="stat"><small>Tarefas</small><b>${st.tasks || 0}</b><span>${st.onTime || 0} no prazo</span></div>
    <div class="stat"><small>Hábitos</small><b>${st.habits || 0}</b></div><div class="stat"><small>Gold</small><b class="gold">${fmtN(st.gold || 0)}</b></div></div>
    <p>${fmtDM(ch.start)} → ${fmtDM(ch.end)} · ${esc(R.companion(S).name)} chegou ao nível ${st.level}. Um novo capítulo começa agora.</p><div class="actions" style="justify-content:center"><button class="btn pri" data-close>VIRAR A PÁGINA</button></div></div>`);
}
