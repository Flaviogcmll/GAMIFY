// v10.12 (pedido do dono: "tô enjoado do app, quero um hit de dopamina de novidades"):
// 🎆 COMBO = concluir uma atrás da outra sobe o combo (x2, x3, x5…): número grande, tremidinha, fogos e som subindo.
// 🃏 ÁLBUM DO ELENCO = às vezes concluir solta uma figurinha (cada pose de cada morador). As regras moram em rules.js
// (R.comboNow, R.stickerRoll, R.album) e as mudanças em actions.js (comboStep, stickerDrop, dentro do toggleDone).
import { S } from './store.js';
import * as R from './rules.js';
import { esc } from './util.js';
import { fig, NOMES } from './elenco.js';
import { sfxCombo, sfxSticker, sfx } from './audio.js';
import { fireworks } from './fx.js';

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
      return g ? `<div class="stk ${rare ? 'rare' : ''} ${g.shiny ? 'shiny' : ''}" title="${esc(NOMES[nome] || nome)} ${j + 1} · ${g.shiny ? 'BRILHANTE' : rare ? 'RARA' : 'COMUM'}${g.n > 1 ? ` · tem ${g.n}` : ''}">${fig(nome, j + 1, '', '')}${g.n > 1 ? `<em>×${g.n}</em>` : ''}</div>`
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
