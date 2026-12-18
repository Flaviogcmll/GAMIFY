// v10.9 UMA PORTA SÓ (pedido do dono: "quando abro o app tem muitas perguntas e janelas pop-up").
// Ao abrir o app, no máximo UMA janela abre sozinha: o BOM DIA (até 3 passos) ou, à noite, se o BOM DIA já foi, o PLANEJAR AMANHÃ.
// Todo o resto (migração do mês, boss parado, mosca morta, revisão de domingo, limite de URGENTE, sem rumo, MEU DIA pro WhatsApp…)
// fica na caixinha 📬 do topo, com número: você abre quando quiser. Base: PDF de gamificação (no máximo 3 perguntas,
// "pular" sem culpa, avisos agrupados em lotes) e a aula 016 (olhar a agenda é um hábito seu, não uma cobrança do app).
import { sugerePending, openSugere } from './sugere.js';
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
  // v11: O PRIMO SUGERE datas pelo seu ritmo (quando tem sugestão, ela entra no lugar do "sem prazo há dias", que é a mesma pilha)
  if (sugerePending()) add('sugere', '🐷', 'O PRIMO sugere', 'dias pelo seu ritmo pro que está sem prazo', openSugere);
  else { const n = rumoPending(); if (n) add('rumo', '🗂', 'Sem prazo há dias', `${n} pra dar um dia`, openRumo); }
  { const n = diaSharePending(); if (n) add('share', '📸', 'MEU DIA pro WhatsApp', `${n} coisa(s) hoje`, openDiaShare); }
  return out;
}

/** o botão do topo (header() de app.js desenha; paintInbox atualiza depois de cada render) */
let memo = { at: 0, ep: 0, n: 0 }; // v13.1 (velocidade): o topo e o fim do redesenho pediam a mesma conta duas vezes seguidas
export function inboxBtn() {
  let n = 0;
  if (memo.ep === S._epoch && Date.now() - memo.at < 400) n = memo.n;
  else { try { n = S.core ? inboxItems().length : 0; } catch (err) { console.error(err); } memo = { at: Date.now(), ep: S._epoch, n }; }
  return `<button type="button" id="inbox" class="coin inbox" data-act="inbox" ${n ? '' : 'hidden'} title="${n ? `${n} coisa${n > 1 ? 's' : ''} esperando você (nada abre sozinho: toque quando quiser)` : ''}"><small>📬</small><b>${n}</b></button>`;
}
export function paintInbox() {
  const el = document.getElementById('inbox');
  if (el) el.outerHTML = inboxBtn();
}

export function openInbox() {
  const it = inboxItems();
  openModal(`<div class="inbox-w">${quem('primo', 1, it.length ? sorte(['Guardei aqui pra não te encher de janela, sô. Abre o que quiser, na hora que quiser.', 'Uma coisa de cada vez. O resto espera quietinho na caixinha.']) : 'Caixinha vazia. Trem bão!')}
    <h2>📬 caixinha</h2>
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
