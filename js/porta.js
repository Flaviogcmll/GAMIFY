// v10.9 UMA PORTA SÓ (pedido do dono: "quando abro o app tem muitas perguntas e janelas pop-up").
// Ao abrir o app, no máximo UMA janela abre sozinha: o BOM DIA (até 3 passos) ou, à noite, se o BOM DIA já foi, o PLANEJAR AMANHÃ.
// Todo o resto (migração do mês, boss parado, mosca morta, revisão de domingo, limite de URGENTE, sem rumo, MEU DIA pro WhatsApp…)
// fica na caixinha 📬 do topo, com número: você abre quando quiser. Base: PDF de gamificação (no máximo 3 perguntas,
// "pular" sem culpa, avisos agrupados em lotes) e a aula 016 (olhar a agenda é um hábito seu, não uma cobrança do app).
import { ideiasPending, openIdeias, setePending, openSete } from './ideias.js';
import { relatorioPending, openRelatorio } from './relatorio.js';
import { esperaPending, openEspera, maybeEspera, esperaLista } from './espera.js';
import { S } from './store.js';
import * as R from './rules.js';
import { esc, today, fmtDM } from './util.js';
import { cheioModal } from './bujo.js';
import { openModal, closeModal, modalOpen } from './ui.js';
import { sfx } from './audio.js';
import { quem, sorte } from './elenco.js';
import { maybeReview, reviewPending, reviewInbox } from './review.js';
import { maybePlanAsk, planPending, openPlanTomorrow } from './planos.js';
import { rumoPending, openRumo, revisaoPending, openRevisaoHoje } from './organiza.js';
import { diaSharePending, openDiaShare } from './engrenagem.js';
import { emdiaPending, maybeEmdia, openEmdia } from './emdia.js';

let used = false; // já decidiu a porta nesta abertura do app (depois disso nada abre sozinho)

/** chamada no fim de cada render(): só a 1ª decide; as outras só atualizam o número da caixinha */
export function porta() {
  if (!used && S.core && !R.tripNow(S) && !modalOpen()) {
    used = true;
    try { if (!maybeEmdia() && !maybeReview()) maybeEspera(); } /* v12.8: voltou depois de 10 h+ = ⚡ PÔR EM DIA primeiro */ catch (err) { console.error(err); } // v11.1: ou o ⏳ AGUARDANDO HÁ 1 MÊS (pedido do dono), 1 vez por dia // v10.24: só a BOAS-VINDAS abre sozinha; PLANEJAR AMANHÃ e o resto ficam na caixinha 📬
  }
  paintInbox();
}

/** [chave, ícone, título, detalhe, abrir] */
export function inboxItems() {
  const out = [];
  const add = (k, ic, t, d, fn) => out.push([k, ic, t, d, fn]);
  if (emdiaPending()) add('emdia', '⚡', 'Pôr em dia', 'atrasadas, hoje, hábitos e ideias: um toque cada', openEmdia); // v12.8
  if (reviewPending()) add('bomdia', '☀', 'Bom dia', 'a entrevista curta do dia', () => window.__review?.());
  else for (const [k, ic, t, d] of reviewInbox()) add(k, ic, t, d, () => window.__review?.(k));
  if (R.migraPending(S)) add('migra', '🗓', 'Migração do mês', `${R.migraBujo(S).n} pra decidir: ainda vale?`, () => window.__migra?.()); // v10.16 bullet journal
  if (esperaPending()) add('espera', '⏳', 'Aguardando há 1 mês', `${esperaLista().length} pra decidir: continua ou ganha prazo?`, openEspera);
  { const n = ideiasPending(); if (n) add('ideias', '💡', 'Organizar as ideias', `${n} na caixa de entrada: virar tarefa ou apagar`, () => openIdeias(false)); } // v12.2
  { const x = setePending(); if (x) add('sete', '📅', 'Dia com mais de 7', `${fmtDM(x.d)}: ${x.list.length} coisas, escolha as 7`, () => openSete(x)); } // v12.2
  if (planPending()) add('plan', '🌙', 'Planejar amanhã', 'dar hora pro que importa', openPlanTomorrow);
  if (relatorioPending()) add('relat', '📊', 'Relatório da semana', 'suas melhores horas e o que ajustar (1 toque)', openRelatorio); // v11.5
  if (revisaoPending()) add('revisao', '🧭', 'Revisão da semana', 'domingo: 10 minutinhos', openRevisaoHoje);
  { const o = R.hojeOverflow(S); let seen = ''; try { seen = localStorage.getItem('gamify-ui:teto') || ''; } catch { /* */ } if (o && seen !== `${today()}|${o.count}`) add('teto', '🌿', 'Dia cheio', `${o.count} pra hoje, cabem ${o.max}: escolha o que vai amanhã, sem custo`, cheioModal); } // v10.14 TETO DO DIA (no lugar do PRA HOJE demais)
  /* v13.2: O PRIMO SUGERE saiu (pedido do dono: "não vou usar, deixa o app enxuto") */
  { const n = rumoPending(); if (n) add('rumo', '🗂', 'Sem prazo há dias', `${n} pra dar um dia`, openRumo); }
  { const n = diaSharePending(); if (n) add('share', '📸', 'MEU DIA pro WhatsApp', `${n} coisa(s) hoje`, openDiaShare); }
  return out;
}

/** o botão do topo (header() de app.js desenha; paintInbox atualiza depois de cada render) */
let memo = { at: 0, ep: 0, n: 0 }; // v13.1 (velocidade): o topo e o fim do redesenho pediam a mesma conta duas vezes seguidas
/** v13.4 (pedido do dono: "a 📬 vira a BOLSA de couro do PRIMO"): a bolsinha desenhada em código (couro, aba, fivela) */
export const BOLSA_SVG = `<svg class="bolsa-ic" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M7 7.5 C7 3.5 17 3.5 17 7.5" fill="none" stroke="#5a3523" stroke-width="2.2" stroke-linecap="round"/><rect x="3" y="7" width="18" height="13.5" rx="3" fill="#a0643c" stroke="#4a2a1c" stroke-width="1.6"/><path d="M3.8 9.5 Q12 14.5 20.2 9.5 L20.2 8.6 Q20.2 7.8 19 7.8 L5 7.8 Q3.8 7.8 3.8 8.6 Z" fill="#7a4a2c" stroke="#4a2a1c" stroke-width="1.2"/><rect x="10.3" y="11" width="3.4" height="3.2" rx=".7" fill="#e3b450" stroke="#4a2a1c" stroke-width="1"/><path d="M5 17.5 H19" stroke="#c9875a" stroke-width="1" stroke-dasharray="1.4 1.2"/></svg>`;
export function inboxBtn() {
  let n = 0;
  if (memo.ep === S._epoch && Date.now() - memo.at < 400) n = memo.n;
  else { try { n = S.core ? inboxItems().length : 0; } catch (err) { console.error(err); } memo = { at: Date.now(), ep: S._epoch, n }; }
  return `<button type="button" id="inbox" class="coin inbox bolsa ${n ? 'tem' : 'vazia'}" data-act="inbox" title="${n ? `🎒 BOLSA DO PRIMO: ${n} aviso${n > 1 ? 's' : ''} esperando você (nada abre sozinho: toque quando quiser)` : '🎒 BOLSA DO PRIMO: vazia'}" aria-label="Bolsa do PRIMO">${BOLSA_SVG}${n ? `<b class="num">${n}</b>` : ''}</button>`;
}
/** o painel de avisos da BOLSA (no cartão do PRIMO, embaixo da BRASINHA e do GUARANÁ) */
export function bolsaHtml() {
  let it = []; try { it = S.core ? inboxItems() : []; } catch (err) { console.error(err); }
  return `<div class="pcard pbolsa"><header>${BOLSA_SVG}<b>BOLSA DO PRIMO</b><small class="num">${it.length}</small></header>
    ${it.length ? `<div class="pbolsa-l">${it.map(([k, ic, t, d]) => `<button type="button" class="pbolsa-i" data-inbox="${k}" title="${esc(d)}"><span>${ic}</span><b data-full="${esc(t)}">${esc(t)}</b><small>${esc(d)}</small></button>`).join('')}</div>` : '<p class="meta pbolsa-v">vazia: nenhum aviso. Trem bão!</p>'}</div>`;
}
window.__bolsaHtml = bolsaHtml; // primo.js desenha (sem import circular)
export function paintInbox() {
  const el = document.getElementById('inbox');
  if (el) el.outerHTML = inboxBtn();
}

export function openInbox() {
  const it = inboxItems();
  openModal(`<div class="inbox-w">${quem('primo', 1, it.length ? sorte(['Guardei na bolsa pra não te encher de janela, sô. Abre o que quiser, na hora que quiser.', 'Uma coisa de cada vez. O resto espera quietinho na bolsa.']) : 'Bolsa vazia. Trem bão!')}
    <h2 class="bolsa-h">${BOLSA_SVG} bolsa do PRIMO</h2>
    <div class="list">${it.map(([k, ic, t, d]) => `<button class="li inbox-i" data-inbox="${k}"><span class="ib-ic">${ic}</span><span class="lt">${esc(t)}<small>${esc(d)}</small></span><span class="ib-go">abrir ▸</span></button>`).join('') || '<div class="empty">nada esperando. 👏</div>'}</div>
    <div class="actions"><button class="btn" data-close>FECHAR</button></div></div>`);
  sfx('tab');
}

addEventListener('click', (e) => {
  const b = e.target.closest?.('[data-inbox]');
  if (!b) return;
  const item = inboxItems().find((x) => x[0] === b.dataset.inbox);
  closeModal();
  if (item) setTimeout(() => { try { item[4](); } catch (err) { console.error(err); } paintInbox(); }, 80);
});
