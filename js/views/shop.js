import { isCollapsed } from '../recolher.js';
// SHOP — taverna (XP), mochila (comprou → usa com cronômetro), ferreiro (XP + gold), baú de ouro e registro.
// Regra de ouro da loja: COMPRE ANTES DE FAZER. Fez sem comprar? Paga depois com multa (R.DEBT_MULT).
import { S } from '../store.js';
import * as R from '../rules.js';
import { esc, today, fmtDM, fmtN, lightNow, addDays, weekStart, diffDays } from '../util.js';
import { segBar } from '../ui.js';
import { tiles } from '../telas.js';
import { px } from '../icons.js';

const kspr = (i, sheet = 'dungeon') => `<span class="kicon" style="background-image:url(assets/${sheet}.png);background-position:${-(i % 12) * 48}px ${-Math.floor(i / 12) * 48}px"></span>`;
const RAR_ICON = { comum: 113, raro: 116, epico: 115, lendario: 114 };
// v5.16: ícone de cada item: o do cadastro; sem ícone, um pelo nome; sem nada, o baú da raridade. (As artes do Higgsfield entram aqui depois.)
const NAME_ICON = [[/JOGO|GAME|CLASH/, '🎮'], [/BANHO/, '🛁'], [/FOLGA|F[ÉE]RIAS/, '🏖'], [/ANT[IÍ]DOTO/, '🧪'], [/SCROLL|CELULAR|INSTA/, '📱'], [/SONECA|COCHILO/, '😴'], [/V[ÍI]DEO|YOUTUBE|S[ÉE]RIE|MARATONA/, '📺'],
  [/DELIVERY|IFOOD|PEDIR/, '🛵'], [/SOBREMESA|DOCE|BOLO/, '🍰'], [/AULA|CURSO/, '🧠'], [/FILME|CINEMA/, '🍿'], [/DORMIR|ACORDAR/, '🛏'], [/WEED|ERVA/, '🌿'], [/TARDE|LIVRE|DESCANSO/, '🌴'], [/CAF[ÉE]/, '☕'], [/CERVEJA|BAR/, '🍺']];
const iconOf = (it) => it.icon || NAME_ICON.find(([re]) => re.test(it.name || ''))?.[1] || '';
const kTav = (it, m) => (iconOf(it) ? `<span class="eico">${iconOf(it)}</span>` : kspr(RAR_ICON[m.rarity.key] || 113));
const CAT_ICON = { EU: [101, 'dungeon'], PC: [130, 'dungeon'], MERCADO: [107, 'town'], CASA: [85, 'town'], ARQUITETURA: [117, 'dungeon'] };
const FER_ICON = { ARQUITETURA: '📐', CASA: '🏠', EU: '🪞', JOGOS: '🎮', MERCADO: '🧺', MOTO: '🏍', PC: '🖥' };
const kFer = (it) => (it.icon || FER_ICON[it.cat] ? `<span class="eico">${it.icon || FER_ICON[it.cat]}</span>` : (() => { const [i, sh] = CAT_ICON[it.cat] || [102, 'dungeon']; return kspr(i, sh); })());
// v7.4: SACOLA (era MOCHILA), CARTEIRA (era BAÚ DE OURO), NOTA FISCAL (era REGISTRO). As chaves internas não mudam.
// v12.1 (pedido do dono: "muita opção, deixa mais fácil de achar"): 3 botões. COMPRAR (com busca) · SACOLA · CONTAS (CARTEIRA, FORJADOS e NOTA FISCAL juntos).
const TABS = [['loja', '🎪 COMPRAR'], ['mochila', '🛍 SACOLA'], ['contas', '📒 CONTAS']];
const CONTAS = [['ouro', '$ CARTEIRA'], ['forjados', '⚒ FORJADOS'], ['hist', '🧾 NOTA FISCAL']];
const norm = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
// busca da FEIRA: filtra os produtos na tela, sem redesenhar (abre as barracas que têm o que você procura)
// v13.2 (pedido do dono): a busca mora no banner, perto da EVE LÃ. Tocar nela em SACOLA/CONTAS volta pro COMPRAR.
document.addEventListener('focusin', (e) => {
  if (!e.target.matches?.('[data-feira-q]') || document.querySelector('#main .shop .item')) return;
  document.querySelector('#main [data-act="ltab"][data-tab="loja"]')?.click();
  setTimeout(() => document.querySelector('#main [data-feira-q]')?.focus(), 60);
});
document.addEventListener('input', (e) => {
  const inp = e.target.closest?.('[data-feira-q]'); if (!inp) return;
  const q = norm(inp.value.trim()), root = document.getElementById('main'); if (!root) return;
  root.classList.toggle('feira-buscando', !!q);
  for (const it of root.querySelectorAll('.shop .item')) it.hidden = !!q && !norm(it.querySelector('.in')?.textContent).includes(q);
  for (const c of root.querySelectorAll('.card.barraca, .vitrine')) {
    const tem = [...c.querySelectorAll('.shop .item')].some((x) => !x.hidden);
    c.hidden = !!q && !tem;
    if (q && tem) { c.classList.remove('collapsed', 'shut'); }
  }
  const nada = root.querySelector('.feira-nada'); if (nada) nada.hidden = !q || [...root.querySelectorAll('.shop .item')].some((x) => !x.hidden);
});
/** v10.6 (pedido do dono): os botões da FEIRA no mesmo estilo dos quadrinhos das outras abas, cada um com o seu número */
const mmss = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return `${String((s / 60) | 0).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

function taverna(tot, shop) {
  const td = today(), offer = R.offerOfDay(S, td);
  const items = [...S.loja.taverna].sort((a, b) => a.xp - b.xp).map((it) => {
    const m = R.itemMeta(it), price = R.tavernaPrice(S, it, td), can = !shop.locked && tot.balance >= price;
    const n = R.timesBought(S, it.id), goal = S.loja.goal === it.id;
    return `<div class="item ${m.rarity.key} ${offer?.id === it.id ? 'offer' : ''} ${goal ? 'goal' : ''}">
      <span class="rar">${offer?.id === it.id ? 'OFERTA -30%' : m.rarity.name}</span>
      <div class="ic">${kTav(it, m)}</div><div class="in">${esc(it.name)}</div>
      <div class="ip">${fmtN(price)} XP${price !== it.xp ? `<s>${it.xp}</s>` : ''}</div>
      <div class="itags">${m.min ? `<span title="Ao usar, liga um cronômetro de ${m.min} minutos">⏱ ${m.min}m</span>` : ''}<span title="Ou pegue com ${R.ticketCost(it)} ticket(s), sem gastar XP">🎟 ${R.ticketCost(it)}</span>${n ? `<span title="Você já comprou ${n} vez(es)">×${n}</span>` : ''}${offer?.id === it.id ? `<span class="offer-why" title="${esc(R.offerWhy(S, td))}">🎁</span>` : ''}</div>
      ${R.neuroOn(S, 'calm') && R.boughtLast7(S, it.id, td) >= R.HABIT_BUY ? `<small class="warn" title="Habituação: o cérebro se acostuma com a mesma recompensa e ela perde o efeito">🔁 ${R.boughtLast7(S, it.id, td)}x em 7 dias: varie a recompensa</small>` : ''}
      ${goal && !can ? segBar(tot.balance / price, 'sm') : ''}
      <div class="ia">${can ? `<button class="btn sm pri" data-act="buy-now" data-id="${it.id}" title="Compra e já começa a aproveitar (liga o cronômetro, se tiver)">⚡ USAR AGORA</button><button class="btn sm" data-act="buy" data-id="${it.id}" title="Compra e guarda na SACOLA pra usar depois">🎒 SACOLA</button>` : `<button class="btn sm" disabled>${shop.locked ? 'TRANCADA' : `FALTA ${fmtN(price - tot.balance)}`}</button>`}
</div>
      <details class="imais"><summary title="Mais opções: ticket, meta, fiz sem comprar">⋯</summary><div class="imais-b">
        ${tot.tickets >= R.ticketCost(it) && !shop.locked ? `<button class="btn sm" data-act="buy-ticket" data-id="${it.id}" title="Pegar com ${R.ticketCost(it)} ticket(s)">${R.ticketCost(it)}${px('ticket', 12)} PEGAR COM TICKET</button>` : ''}
        <button class="btn sm ghost" data-act="shop-goal" data-id="${it.id}" title="Marcar como meta">${goal ? '★ É A META' : '☆ VIRAR META'}</button>
        <button class="btn sm ghost" data-act="confess" data-id="${it.id}" title="Aproveitou sem comprar antes? Paga agora com multa de x${String(R.DEBT_MULT).replace('.', ',')}">FIZ SEM COMPRAR</button></div></details></div>`;
  }).join('');
  const canM = !shop.locked && tot.balance >= R.C.MYSTERY;
  const myst = `<div class="item lendario"><span class="rar">SURPRESA</span><div class="ic">${kspr(92)}</div><div class="in">BAÚ MISTERIOSO</div><div class="ip" title="Sorteia 1 recompensa da ALQUIMISTA">${R.C.MYSTERY} XP</div>
    <div class="ia"><button class="btn sm ${canM ? 'pri' : ''}" data-act="mystery" ${canM ? '' : 'disabled'}>ABRIR</button>${tot.tickets > 0 && !shop.locked ? `<button class="btn sm" data-act="mystery-ticket">${px('ticket', 12)}</button>` : ''}</div></div>`;
  return `<div class="shop">${myst}${items}</div>`;
}

function mochila() {
  const now = Date.now();
  const bag = R.bag(S).sort((a, b) => (a.status === 'using' ? -1 : 1) - (b.status === 'using' ? -1 : 1));
  const used = S.loja.purchases.filter((p) => p.status === 'used').slice(-8).reverse();
  const card = (p) => {
    const it = S.loja.taverna.find((x) => x.id === p.itemId) || { name: p.item, xp: p.xp };
    const m = R.itemMeta(it);
    const using = p.status === 'using';
    return `<div class="item ${m.rarity.key}" ${using ? 'style="background:var(--accent-soft)"' : ''}><span class="rar">${p.kind === 'loot' ? 'LOOT' : p.kind === 'bau' ? 'BAÚ' : p.kind === 'premio' ? '🎁 PRÊMIO' : m.rarity.name}</span>
      <div class="ic">${m.icon}</div><div class="in">${esc(p.item)}</div>
      ${using ? `<div class="ip" data-countdown="${p.endsAt}">${mmss(p.endsAt - now)}</div>${segBar((p.endsAt - now) / (p.endsAt - p.startedAt), 'sm')}` : `<small class="dim">${m.min ? `⏱ ${m.min} min` : 'sem tempo'} · desde ${fmtDM(p.date)}</small>`}
      <div class="ia">${using ? `<button class="btn sm" data-act="finish-item" data-id="${p.id}">ENCERRAR</button>` : `<button class="btn sm pri" data-act="use-item" data-id="${p.id}">USAR AGORA</button>`}</div></div>`;
  };
  return `${bag.length ? `<div class="shop">${bag.map(card).join('')}</div>` : `<div class="card"><p>Sacola vazia. Compre na ALQUIMISTA antes de aproveitar: o prazer comprado tem outro gosto.</p></div>`}
    <div class="card" style="margin-top:16px"><header><h2>Usados recentemente</h2></header><div class="list">${used.map((p) => `<div class="li"><div class="lt">${esc(p.item)}<small>${fmtDM(p.usedAt || p.date)}${p.debt ? ' · 🧾 dívida x2' : ''}</small></div><span class="chip">${p.debt ? 'X2' : 'OK'}</span></div>`).join('') || '<div class="empty">nada ainda.</div>'}</div></div>`;
}

/** v7.7: as BARRACAS do FERREIRO são linhas simples (recolhem como os outros cartões), dentro do banner do FERREIRO */
function barracas(tot, shop, ui) {
  return S.loja.cats.filter((c) => S.loja.ferreiro.some((f) => f.cat === c)).map((c) => {
    const n = S.loja.ferreiro.filter((f) => f.cat === c), open = n.filter((f) => f.nv <= tot.level && !(S.loja.purchases.some((p) => p.kind === 'ferreiro' && p.itemId === f.id) && !f.repeat)).length;
    return `<div class="card barraca" data-gk="barraca"><header><h2>${FER_ICON[c] || '⚒'} BARRACA ${esc(c)}</h2><span class="meta">${n.length} itens · ${open} no seu nível</span></header>${ferreiro(tot, shop, ui, c)}</div>`;
  }).join('');
}
/** itens do FERREIRO de UMA categoria (v7.4: cada categoria era uma banca; v7.7: uma BARRACA, numa linha) */
function ferreiro(tot, shop, ui, only) {
  const cats = S.loja.cats.filter((c) => S.loja.ferreiro.some((f) => f.cat === c));
  const cat = only || (cats.includes(ui.fcat) ? ui.fcat : cats[0]);
  const items = S.loja.ferreiro.filter((f) => f.cat === cat).sort((a, b) => a.nv - b.nv);
  const buys = S.loja.purchases.filter((p) => p.kind === 'ferreiro');
  return `${only ? '' : `<div class="pills fcats">${cats.map((c) => `<button class="pill ${c === cat ? 'on' : ''}" data-act="fcat" data-cat="${esc(c)}"><span>${FER_ICON[c] || '⚒'} ${esc(c)}</span></button>`).join('')}</div>`}
    <div class="shop">${items.map((it) => {
      const xp = R.ferreiroXp(it), locked = it.nv > tot.level, got = buys.filter((p) => p.itemId === it.id), bought = got.length && !it.repeat;
      const can = !locked && !bought && !shop.locked && tot.balance >= xp, m = R.itemMeta({ ...it, xp });
      return `<div class="item ${m.rarity.key} ${locked ? 'locked' : ''} ${bought ? 'bought' : ''}"><span class="rar">NV ${it.nv}</span>
        <div class="ic">${kFer(it)}</div><div class="in">${locked ? '🔒 ' : ''}${esc(it.name)}</div>
        <div class="ip" title="Forjar custa XP + o gold (o dinheiro de verdade)">${fmtN(xp)} XP</div>${bought ? `<div class="itags"><span class="good">✓ ${fmtDM(got[0].date)}</span></div>` : it.repeat && got.length ? `<div class="itags"><span title="Recorrente: dá pra forjar de novo">🔁 ×${got.length}</span></div>` : ''}
        <div class="ia">${bought ? '' : `<button class="btn sm ${can ? 'pri' : ''}" data-act="forge" data-id="${it.id}" ${can ? '' : 'disabled'}>${locked ? 'NV ' + it.nv : can ? 'FORJAR' : shop.locked ? 'TRANCADA' : 'FALTA ' + fmtN(xp - tot.balance)}</button>`}
</div></div>`;
    }).join('')}
</div>`;
}

function ouro() {
  const list = [...S.loja.goldIn].sort((a, b) => (a.date < b.date ? 1 : -1));
  const total = list.reduce((a, g) => a + (+g.amount || 0), 0);
  const prs = R.goldPrompts(S);
  return `<div class="grid"><div class="card c5"><header><h2>Registrar entrada</h2></header>
      ${prs.map((p) => `<div class="banner"><b>${esc(p.title)}</b><br>${esc(p.label)} → sua metade: <b>${fmtN(p.amount)}</b><div class="row" style="margin-top:8px"><button class="btn sm pri" data-act="gold-yes" data-key="${esc(p.key)}">RECEBI</button><button class="btn sm" data-act="gold-edit" data-key="${esc(p.key)}">OUTRO VALOR</button><button class="btn sm" data-act="gold-later" data-key="${esc(p.key)}">AINDA NÃO</button><button class="btn sm ghost" data-act="gold-never" data-key="${esc(p.key)}">NÃO VEM</button></div></div>`).join('')}
      <form data-form="gold" autocomplete="off"><label class="lbl" for="g-from">De onde (cliente / projeto)</label><input class="inp" id="g-from" name="from" required>
        <div class="row"><div class="grow"><label class="lbl" for="g-amount">Valor (R$ = gold)</label><input class="inp" id="g-amount" name="amount" type="number" min="1" required></div><div class="grow"><label class="lbl" for="g-date">Data</label><input class="inp" id="g-date" name="date" type="date" value="${today()}"></div></div>
        <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn pri">GUARDAR NO BAÚ</button></div></form>
      </div>
    <div class="card c7"><header><h2>Entradas</h2><span class="meta gold">total ${fmtN(total)}</span></header>
      <div class="list">${list.map((g) => `<div class="li"><div class="lt">${fmtDM(g.date)} · ${esc(g.from || '—')}</div><div class="row" style="flex-wrap:nowrap"><b class="gold num" style="font-size:9px">+${fmtN(g.amount)}</b><button class="icon-btn" data-act="del-gold" data-id="${g.id}" aria-label="Apagar">×</button></div></div>`).join('') || '<div class="empty">nenhuma entrada ainda.</div>'}</div></div></div>`;
}

/** arquivo de tudo que já foi forjado (conquistas de verdade, compradas com XP + gold) */
function forjados() {
  const list = S.loja.purchases.filter((p) => p.kind === 'ferreiro').sort((a, b) => (a.date < b.date ? 1 : -1));
  const xp = list.reduce((a, p) => a + (p.xp || 0), 0), gold = list.reduce((a, p) => a + (p.gold || 0), 0);
  const catOf = (p) => S.loja.ferreiro.find((f) => f.id === p.itemId)?.cat || '';
  return `<div class="card" style="max-width:860px"><header><h2>⚒ Tudo que você já forjou</h2><span class="meta">${list.length} ${list.length === 1 ? 'item' : 'itens'} · ${fmtN(xp)} XP · ${fmtN(gold)} gold</span></header>
    <div class="list">${list.map((p) => `<div class="li"><div class="lt">⚒ ${esc(p.item)}<small>${fmtDM(p.date)}${catOf(p) ? ' · ' + esc(catOf(p)) : ''} · ${fmtN(p.xp || 0)} XP${p.gold ? ` · ${fmtN(p.gold)} gold` : ''}</small></div><span class="chip soon">FORJADO</span></div>`).join('') || '<div class="empty">nada forjado ainda. Vá ao FERREIRO: cada item daqui é uma conquista da vida real.</div>'}</div></div>`;
}
// v9.5 (pedido do dono): NOTA FISCAL como o ARQUIVO: recolhível por mês, ESVAZIAR junta os meses velhos numa linha e o ↺ chama DEVOLVER
function hist() {
  const list = [...S.loja.purchases].sort((a, b) => (a.date < b.date ? 1 : -1)), cur = today().slice(0, 7), months = [...new Set(list.map((p) => p.date.slice(0, 7)))];
  const row = (p) => `<div class="li"><div class="lt">${fmtDM(p.date)} · ${esc(p.item)}<small>${p.kind === 'resumo' ? `${p.n} compras juntadas` : p.kind}${p.tickets ? ` · ${p.tickets > 1 ? p.tickets + ' ' : ''}🎟` : ''}${p.xp ? ` · -${fmtN(p.xp)} XP` : ''}${p.gold ? ` · -${fmtN(p.gold)} ferro` : ''}${p.debt ? ' · fiado' : ''}${p.status ? ' · ' + p.status : ''}</small></div>
      ${p.kind === 'resumo' ? '' : `<button class="btn sm ghost" data-act="undo-buy" data-id="${p.id}" title="Devolver: o produto volta pra barraca e o XP/ferro/ticket volta pro bolso">↺ DEVOLVER</button>`}</div>`;
  return `<div class="card" style="max-width:860px"><header><h2>🧾 Nota fiscal</h2><span class="row" style="gap:6px"><span class="meta">${list.length} linhas</span><button class="btn sm" data-act="nf-esvaziar" title="Junta as compras já usadas dos meses que passaram numa linha por mês (o saldo não muda)">🧹 ESVAZIAR</button></span></header>
    ${months.map((m) => { const k = 'nf:' + m, shut = m === cur ? isCollapsed(k) : !isCollapsed('nf-open:' + m), items = list.filter((p) => p.date.startsWith(m)); return `<div class="nf-m"><h3 class="tg-h" data-act="collapse" data-k="${m === cur ? k : 'nf-open:' + m}"><span class="chev">${shut ? '▸' : '▾'}</span> ${m.slice(5)}/${m.slice(0, 4)} <small>${items.length}</small></h3>${shut ? '' : `<div class="list">${items.map(row).join('')}</div>`}</div>`; }).join('') || '<div class="empty">nenhuma compra.</div>'}</div>`;
}

/** v12.1: o saldo vira toda segunda (R.POUPA fica). Mostra quanto tem, quando vira e o que fica. */
/** v12.5 (pedido do dono: "o nível sai do topo e mora na FEIRA, junto do XP"): NÍVEL, título, barra e capítulo */
/** v13.1 (pedido do dono: "tira a linha do saldo e a barra de nível; junta isso ao banner da FEIRA, um bannerzão"):
 *  o NÍVEL e as moedas (XP pra gastar, FERRO, 🎟) moram dentro do banner grande do topo (cenas.js → sceneBanner, 3º parâmetro).
 *  Quando o saldo vira e o capítulo ficam na legenda (segurar ou passar o mouse). */
export function feiraMoedas() {
  const tot = R.totals(S), ch = S.core.chapter || {};
  let vira = '';
  if (R.neuroOn(S, 'zera')) { const td = today(), seg = addDays(weekStart(td), 7), dias = diffDays(td, seg); vira = ` · o saldo vira ${dias <= 1 ? 'amanhã' : `em ${dias} dias`} (${Math.round(R.POUPA * 100)}% fica na poupança${tot.balance > 0 ? `: ${fmtN(Math.max(0, Math.round(tot.balance * R.POUPA)))}` : ''})`; }
  const nivTip = `Nível ${tot.level} · ${tot.title}: ${fmtN(tot.into)}/${fmtN(tot.need)} XP pro próximo${ch.n ? ` · CAP. ${ch.n} ${ch.title || ''}` : ''}`;
  return `<div class="fh-moedas"><span class="fh-m lv" title="${esc(nivTip)}"><small>NÍVEL</small><b class="num">${tot.level}</b><i>${esc(tot.title)}</i></span><span class="fh-m xp" title="XP pra gastar na FEIRA${esc(vira)}"><small>XP</small><b class="num">${fmtN(tot.balance)}</b></span><span class="fh-m fe" title="FERRO: a moeda do FERREIRO"><small>FERRO</small><b class="num">${fmtN(tot.gold)}</b></span><span class="fh-m tk" title="tickets 🎟 (as recompensas grandes)"><small>🎟 TICKETS</small><b class="num">${tot.tickets}</b></span></div><div class="feira-q fq-ban"><input class="inp" type="search" data-feira-q placeholder="🔍 procurar na feira (ex.: banho, jogo, pc)" aria-label="Procurar na feira" autocomplete="off"></div>`;
}
export function viewShop(ui) {
  const tot = R.totals(S), shop = R.shopState(S), sub = CONTAS.some(([k]) => k === ui.ltab) ? ui.ltab : ui.ltab === 'contas' ? 'ouro' : '';
  const tab = sub ? 'contas' : TABS.some(([k]) => k === ui.ltab) ? ui.ltab : 'loja';
  const dn = lightNow() === 'noite' ? 'noite' : 'dia'; // v7.0: pela hora real
  const fx = shop.mult === 1 ? 'x1' : 'x' + shop.mult.toFixed(2).replace('.', ',');
  // v6: a FEIRA tem barracas (ALQUIMISTA em cima, FERREIRO embaixo), cada uma com o seu banner; outros vendedores entram aqui
  const vitrine = (key, title, sub, body) => { const ck = 'c:shop:' + key, shut = isCollapsed(ck); return `<section class="vitrine ${shut ? 'shut' : ''}" data-v="${key}"><header class="vit-h" data-act="collapse" data-k="${ck}" title="Toque pra recolher ou abrir" style="--img:url('${new URL(`assets/topo/${key === 'tav' ? 'shop' : 'ferreiro'}-${dn}.webp`, document.baseURI).href}')"><div><h2><span class="chev">${shut ? '▸' : '▾'}</span> ${title}</h2><p>${sub}</p></div><span class="vit-fx ${shop.mult > 1 ? 'caro' : ''}" title="Preço de hoje: índice x${shop.econ.toFixed(2).replace('.', ',')} (sua média de 14 dias)${shop.status.list.filter((x) => x.shop).map((x) => ' · ' + x.name).join('')}">${fx}</span></header><div class="vit-b">${body}</div></section>`; }; /* v12.1: o corpo sempre vem (a busca acha dentro do recolhido); o CSS esconde */ // v10.5: o PREÇO DE HOJE mora discreto no banner
  const contas = () => `<div class="pills feira-contas">${CONTAS.map(([k, n]) => `<button class="pill ${k === sub ? 'on' : ''}" data-act="ltab" data-tab="${k}"><span>${n}</span></button>`).join('')}</div>` + (sub === 'forjados' ? forjados() : sub === 'hist' ? hist() : ouro());
  const body = tab === 'mochila' ? mochila() : tab === 'contas' ? contas()
    : `<div class="empty feira-nada" hidden>nada com esse nome.</div>` + vitrine('tav', '🧪 ALQUIMISTA', 'Os prazeres do dia a dia. Compre ANTES de aproveitar: vai pra SACOLA.', taverna(tot, shop))
      + vitrine('fer', '⚒ FERREIRO', 'Conquistas da vida real: XP + gold. Cada nível destrava itens novos. Uma BARRACA por categoria.', barracas(tot, shop, ui));
  return `${shop.locked ? `<div class="banner bad">🔒 Loja trancada: ${shop.overdue} tarefas atrasadas. Resolva ou remarque TODAS e ela abre. <a href="#agenda">ver prazos →</a></div>` : ''}
    ${tiles(TABS.map(([k, n]) => ({ label: '', value: n + (k === 'mochila' && R.bag(S).length ? ` · ${R.bag(S).length}` : ''), cls: 'gold', act: 'ltab', data: { tab: k }, on: tab === k, tone: k === 'loja' ? 'premio' : 'neutro' }))).replace('stats tiles', 'stats tiles feira-tiles')}
    ${body}`;
}
export { mmss };
