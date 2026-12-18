// O cenário no topo de cada aba (imagem de dia/tarde/noite, o PRIMO, o dono do lugar e a fala dele).
// (veio do v3.js na faxina técnica)
import * as R from './rules.js';
import { S } from './store.js';
import { lightNow, esc } from './util.js';
import { interiorOf, mountInterior } from './interiors.js';
import { fig, ANFITRIAO } from './elenco.js';
import { vozDaAba } from './vozes.js';

// ───────────── cenário no topo de cada aba ─────────────
const TITLES = {
  survival: ['sobrevivência.', 'a roça · hábitos, rituais e rotina'], agenda: ['agenda.', 'a mesa do mapa · prazos e rituais'], shop: ['feira.', 'a ALQUIMISTA, o ferreiro e quem mais aparecer'],
  ferreiro: ['ferreiro.', 'upgrades permanentes · XP + gold'], domingo: ['reflexão.', 'o baú da semana · peso · notas'], conquistas: ['conquistas.', 'salão dos troféus'],
  filtro: ['filtro.', 'tudo em aberto, numa tabela'], rotina: ['rotina.', 'a torre do relógio · semana-tipo'], regras: ['perks and rules.', 'o livro de regras'], arquivo: ['arquivo.', 'a biblioteca do que já foi'],
};
export function sceneBanner(route, ui, extra = '') {
  if (route === 'quests' || route === 'survival' || route === 'agenda' || route === 'conquistas' || route === 'regras') return ''; // v13.1 (pedido do dono): a JORNADA sem o banner grande (as conquistas viram um banner menor, junto dos outros) // v10.5 (pedido do dono): SOBREVIVÊNCIA e AGENDA sem o banner grande do topo (os banners de dentro ficaram maiores)
  const key = route === 'shop' && ui.ltab === 'ferreiro' ? 'ferreiro' : route;
  const [t, sub] = TITLES[key] || [route + '.', ''];
  // v5.14: cada aba tem a sua imagem (dia e noite); o desenho em código só aparece se a imagem não carregar
  const pph = R.praga(S).phase; // v6.7: A PRAGA força a noite; da fase 3 em diante usa o cenário assombrado (se a arte já existir)
  const lt = lightNow(), night = lt === 'noite' || pph >= 4, tarde = !night && lt === 'tarde'; // v7.0: pela hora real (o tema escuro não muda o cenário); fase 4 da Praga força a noite
  // v6: a SHOP virou FEIRA, com o cenário da feira (dia, tarde ou noite)
  const src = pph >= 3 && R.PRAGA_TOPOS.includes(key) ? `assets/topo/${key}-praga.webp` : key === 'shop' ? `assets/primo/cena/feira-${night ? 'noite' : tarde ? 'tarde' : 'dia'}.webp` : `assets/topo/${TOPOS.includes(key) ? key : 'survival'}-${night ? 'noite' : 'dia'}.webp`;
  return `<div class="scene pstrip ${tarde ? 'tarde' : ''}" style="--img:url('${new URL(src, document.baseURI).href}')"><canvas id="scene" data-interior="${interiorOf(key) || 'rotina'}" aria-hidden="true"></canvas><img class="topo" src="${src}" alt="" aria-hidden="true">${pph >= 2 ? '<span class="pg-fog" aria-hidden="true"></span><span class="pg-eyes" aria-hidden="true"></span>' : ''}${R.praga(S).noite ? '<span class="pg-moon" aria-hidden="true" title="PRAGA"></span>' : ''}
    <div class="pst-face" data-act="primo-hub" title="Falar com o PRIMO">${fig('primo', 1, '', 'PRIMO')}</div>${((h) => (h ? `<div class="pst-host" data-host="${h[0]}">${fig(h[0], h[1], '', h[2], true)}</div>` : ''))(ANFITRIAO[key])}
    <div class="pst-txt"><div class="scene-title">${esc(t)}</div><div class="scene-sub">${esc(sub.toUpperCase())}</div>${extra}${((v) => (v ? `<div class="pst-say host-say" data-act="voz" data-k="${v.who}" title="Toque pra ouvir"><b>${esc(v.nome)}:</b> ${esc(v.text)}</div>` : `<div class="pst-say" data-pspeech="tab:${key}"></div>`))(vozDaAba(key))}</div></div>`; // v9.6: quem fala é o dono do lugar
}
const TOPOS = ['survival', 'agenda', 'shop', 'ferreiro', 'domingo', 'conquistas', 'filtro', 'rotina', 'regras', 'arquivo'];
export function mountScenes() {
  const c = document.getElementById('scene'), img = document.querySelector('.pstrip img.topo');
  if (!c) return;
  if (img && !(img.complete && !img.naturalWidth)) { img.onerror = () => { img.remove(); mountInterior(c, c.dataset.interior); }; return; }
  img?.remove();
  mountInterior(c, c.dataset.interior);
}
