// v9.9 (pedido do dono: "os personagens precisam parecer vivos, como um jogo mesmo"): A VILA REAGE.
// Quando você faz alguma coisa, alguém do BARRANCO BAIXO aparece num balãozinho no canto e comenta (com a voz dele):
//  SAPO 🐸 = FROG LIPÊ · ⭐ chata = MEGG · dinheiro = EVE LÃ · casa 🛡 = TIA MIA · bloco fechado = BOI NILTON · boss = PRIMO ·
//  hábito = os CUMPADIS · e cada janela tem o seu morador (GERAL = BOI NILTON, TRABALHO = FROG, CAPTAÇÕES = ROSEMIA, GESTÃO = CAJULINA).
// De vez em quando (sem você fazer nada) um morador comenta o estado da vila (a mesma fala do dono da aba, vozes.js).
// Regras pra não virar barulho: um balão por vez, some sozinho em 5 s, tocar = ouvir a voz; tarefa comum fala só às vezes;
// nada com "reduzir movimento"? (o balão aparece, só não pula). Desliga junto com os sons? Não: é texto. Desliga em REGRAS → 🧠 (settings.neuro.vila).
import { S } from './store.js';
import * as R from './rules.js';
import { esc } from './util.js';
import { fig, NOMES, FALAS, RESPOSTA } from './elenco.js';
import { voz } from './audio.js';
import { vozDaAba } from './vozes.js';
import { lembrete } from './ciencia.js';
import { prazoLine } from './falas.js';
import { rara } from './bau.js';

const pick = (a) => a[Math.floor(Math.random() * a.length)];
const clean = (t) => String(t || '').replace(/\s*\(\d+\s*XP\)/i, '').replace(/^\s*(↳|>|⚔)\s*/, '').replace(/[⭐🛡💰]/g, '').trim();
const short = (t) => { const c = clean(t); return c.length > 34 ? c.slice(0, 32) + '…' : c; };

const LINES = {
  sapo: ['frog-lipe', 2, (t) => [`Ribbit! Engoliu o SAPO "${short(t)}". O resto do dia desce que é uma beleza.`, `Sapo engolido, sô! Esse era o que pesava.`, `"${short(t)}" já era. Tô orgulhoso, ribbit.`]],
  chata: ['megg', 2, (t) => [`Tá no livro: tarefa chata vale dobro. "${short(t)}" pagou bonito.`, `Fez a chata! Regra é regra: x2 pra você, meu filho.`, `Ninguém gosta de fazer "${short(t)}". Você fez. Anotado.`]],
  dinheiro: ['eve-la', 1, (t) => [`Trem que dá dinheiro feito! Vou anotar no caderninho.`, `"${short(t)}" pronto? Dinheiro na mão, calcinha no varal, sô!`, `Conta certa, amizade longa. Bom serviço.`]],
  casa: ['tia-mia', 2, (t) => [`Casa em ordem é alma em paz, meu fio.`, `"${short(t)}" feito. Agora senta e toma um café.`, `Devagar e sempre. A casa agradece.`]],
  bloco: ['boi-nilton', 3, (t) => [`OBRA ENTREGUE! "${short(t)}" fechado, sô. Bora pra próxima.`, `Bloco fechado é parede de pé. Muuuito bem.`, `Fechou "${short(t)}"! Até o galpão ficou mais bonito.`]],
  boss: ['primo', 3, (t) => [`DERRUBOU O BOSS! "${short(t)}" caiu! O BARRANCO BAIXO inteiro tá falando de você.`, `Boss no chão, primo! Hoje tem festa na varanda.`]],
  habito: ['cumpadi', 3, () => [`Isso aí, cumpadi! Hábito feito é semente plantada.`, `Mais um dia na roça. A plantação agradece.`, `Feito! A gente repara quando você cuida de si.`]],
  bd: ['boi-nilton', 2, (t) => [`Mais um tijolo na obra: "${short(t)}".`, `Trabalho bem feito, sô. Pode por na conta.`]],
  tr: ['frog-lipe', 1, (t) => [`Ferro batido! "${short(t)}" saiu da bigorna.`, `Bom serviço na forja, ribbit.`]],
  cap: ['rosemia', 2, (t) => [`As cartas já sabiam: "${short(t)}" ia sair hoje.`, `Captação feita. O futuro gostou disso, menino.`]],
  gs: ['cajulina', 2, (t) => [`Carimbado e arquivado: "${short(t)}".`, `Papelada em dia é paz no cartório.`]],
  // v10.8: reações novas (marcadores ⚡ ⚔ 🎯, ritual, compra, nível, troféu, parado que voltou, aguardando que chegou, Praga curada)
  rapida: ['brasinha', 1, (t) => [`Piu! "${short(t)}" foi num piscar de olhos.`, `(a BRASINHA nem viu: já tava feito)`, `Pegou no tranco! Piu piu!`]],
  mini: ['boi-nilton', 3, (t) => [`MINI-BOSS no chão! "${short(t)}" era uma viga mestra.`, `Muuu! Marco batido. A obra tá andando.`, `Isso é meio caminho, sô. Bora pro resto.`]],
  meta: ['rosemia', 2, (t) => [`As cartas tinham avisado: "${short(t)}" é passo de meta grande.`, `Uma meta se faz assim, menino: um passo por vez.`]],
  ritual: ['tia-mia', 2, (t) => [`Ritual feito: "${short(t)}". Igual chá da tarde, sem falta.`, `Isso, meu fio. Costume bom é o que se repete.`, `"${short(t)}" de novo em dia. Tô orgulhosa.`]],
  comprou: ['eve-la', 1, (t) => [`Bééé! "${short(t)}" na sacola. Aproveita sem culpa.`, `Comprou com XP suado. Esse é o melhor tipo de compra.`, `Prêmio merecido não pesa na consciência, sô.`]],
  nivel: ['primo', 3, () => [`SUBIU DE NÍVEL! O BARRANCO BAIXO inteiro ouviu o sino.`, `Nível novo, primo! Até o chapéu ficou mais bonito.`]],
  trofeu: ['boi-nilton', 2, () => [`Troféu novo na parede! Muuu, que bonito.`, `Mais um pra estante. Troféu não cai do céu não, sô.`]],
  voltou: ['cajulina', 2, () => [`Desarquivei! O que estava PARADO voltou pra mesa.`, `Voltou dos PARADOS. Carimbei a data de retorno.`]],
  chegou: ['rosemia', 1, () => [`O que você aguardava chegou. As cartas nunca falham.`, `Acabou a espera, menino: pode seguir.`]],
  curou: ['guarana', 1, () => [`Au au! Tudo em dia: virei GUARANÁ de novo.`, `(ele balançou o rabo e deitou no sol)`, `Ufa. Sem atraso eu nem lembro de uivar.`]],
  comum: ['primo', 1, (t) => [`Feito! "${short(t)}" saiu da lista.`, `Bão demais! Uma a menos.`, `Isso, primo. Uma de cada vez.`]],
};
const on = () => R.neuroOn ? R.neuroOn(S, 'vila') !== false : true;
let last = 0, timer = 0;

/** mostra um morador falando no cantinho (um por vez) */
export function bark(who, pose, text, force = false) {
  if (!S.core || (!force && Date.now() - last < 12000)) return;
  last = Date.now();
  let el = document.getElementById('vila-bark');
  if (!el) { el = document.createElement('button'); el.id = 'vila-bark'; el.type = 'button'; document.body.appendChild(el); el.addEventListener('click', () => { voz(el.dataset.who); if (!el.dataset.go && conversa(el)) return; el.classList.remove('on'); if (el.dataset.go) { location.hash = '#regras'; setTimeout(() => document.getElementById('v-perks-ciencia')?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 250); } }); } // v10.2: lembrete da CIÊNCIA leva até o capítulo
  el.dataset.who = who; el.dataset.n = '0'; el.dataset.go = String(text).startsWith('📚') ? '1' : '';
  el.innerHTML = `${fig(who, pose, 'vb-art', '', false)}<span class="vb-say"><b>${esc(NOMES[who] || who.toUpperCase())}</b> ${esc(text)}</span>`;
  el.title = el.dataset.go ? 'Toque pra ler mais na CIÊNCIA' : 'Toque pra ouvir';
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  clearTimeout(timer); timer = setTimeout(() => el.classList.remove('on'), 5200);
}

/** v10.8 (pedido do dono: mais interação): tocar no balão = o morador responde (2 vezes); na 3ª o balão fecha */
function conversa(el) {
  const who = el.dataset.who, n = +(el.dataset.n || 0), lst = n === 0 ? RESPOSTA[who] : FALAS[who];
  if (n >= 2 || !lst?.length) { el.dataset.n = '0'; return false; }
  el.dataset.n = String(n + 1);
  const say = el.querySelector('.vb-say'); if (say) say.innerHTML = `<b>${esc(NOMES[who] || who.toUpperCase())}</b> ${esc(pick(lst))}`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  clearTimeout(timer); timer = setTimeout(() => el.classList.remove('on'), 5200);
  return true;
}
/** v10.8: cumprimento pela hora do dia (de manhã, à tarde e à noite fala um morador diferente) */
function saudacao() {
  const h = new Date().getHours();
  if (h >= 5 && h < 11) return pick([['tia-mia', 'Bom dia, meu fio! Café passado e lista na mão?'], ['eve-la', 'Bééé, bom dia! Bebe uma água antes de tudo.'], ['frog-lipe', 'Bom dia, calabreso. O SAPO de hoje já tá esperando.']]);
  if (h >= 11 && h < 18) return pick([['boi-nilton', 'Boa tarde, sô! Obra parada não sobe parede.'], ['rosemia', 'As cartas da tarde dizem: mais uma antes do café.'], ['cajulina', 'Boa tarde! Hora boa pra carimbar umas pendências.']]);
  return pick([['tia-mia', 'Tá ficando tarde, meu fio. Planeja amanhã e descansa.'], ['guarana', '(ele bocejou) Noite boa é noite sem pendência.'], ['primo', 'Fecha o dia, primo. Amanhã a gente continua.']]);
}
/** chamado no onFeedback (depois de cada ação): escolhe quem comenta */
export function vilaReage(fb) {
  if (!on() || !fb || fb.parada) return; // v10.2: no BAÚ NA PARADA quem fala é o baú
  let k = null, txt = '';
  if (fb.boss) { k = 'boss'; txt = fb.boss.text; }
  else if (fb.closedBlock) { k = 'bloco'; txt = fb.closedBlock.title; }
  else if (fb.levelUp) k = 'nivel';
  else if (fb.praga) k = 'curou';
  else if (fb.task && fb.xp > 0) {
    const t = fb.task, b = t.block && R.findBlock(S, t.block);
    k = ((p) => (t.prio ? 'sapo' : p.mini ? 'mini' : p.star ? 'chata' : p.money ? 'dinheiro' : p.home ? 'casa' : p.quick ? 'rapida' : p.goal || (b && R.parse(b).goal) ? 'meta' : null))(R.parse(t));
    if (!k) { if (Math.random() > 0.4) return; k = b && LINES[b.group] ? b.group : 'comum'; }
    txt = t.text;
  } else if (fb.habit) { if (Math.random() > 0.5) return; k = 'habito'; }
  else if (fb.ritual) { k = 'ritual'; txt = fb.ritual; }
  else if (fb.bought) { if (Math.random() > 0.6) return; k = 'comprou'; txt = fb.bought; }
  else if (fb.achievements?.length) k = 'trofeu';
  else if (fb.voltou?.length) k = 'voltou';
  else if (fb.aguardou?.length) k = 'chegou';
  if (!k) return;
  const [who, pose, lines] = LINES[k];
  if (Math.random() < 0.06) { const [rw, rp, rf] = rara(); setTimeout(() => bark(rw, rp, '✨ ' + rf, true), 650); return; } // v10.2: FALA RARA (quase nunca aparece)
  setTimeout(() => bark(who, pose, pick(lines(txt)), ['boss', 'bloco', 'sapo'].includes(k)), 650);
}

/** de vez em quando, sem você fazer nada, um morador comenta o estado da vila */
const ABAS = ['survival', 'agenda', 'shop', 'conquistas', 'arquivo', 'regras'];
const ELENCO_FALA = ['primo', 'brasinha', 'boi-nilton', 'cajulina', 'cumpadi', 'eve-la', 'frog-lipe', 'megg', 'rosemia', 'tia-mia', 'guarana'];
export function vilaViva() {
  setInterval(() => {
    // v13.0 (pedido do dono: "os personagens aparecendo mais, todos eles"): a vila fala mais vezes (a cada ~1,5 min em vez de
    // 2,5) e às vezes é um morador QUALQUER do elenco falando do jeito dele (antes quase só o PRIMO e os donos das abas)
    if (!on() || document.hidden || document.querySelector('.overlay') || Date.now() - last < 90000) return;
    if (Math.random() < 0.35) { const quem = pick(ELENCO_FALA.filter((k) => FALAS[k]?.length)); if (quem) { bark(quem, 1 + Math.floor(Math.random() * 2), pick(FALAS[quem])); return; } }
    if (Math.random() < 0.4) { const pz = prazoLine(); if (pz) { bark('primo', 2, pz); return; } } // v10.24 (pedido do dono): o PRIMO lembra dos prazos perto
    if (R.neuroOn(S, 'ciencia') && Math.random() < 0.3) { bark('primo', 2, lembrete()); return; } // v10.2: de vez em quando o PRIMO relembra uma da CIÊNCIA
    if (Math.random() < 0.25) { const [w, t] = saudacao(); bark(w, 1, t); return; } // v10.8: cumprimento pela hora
    const v = vozDaAba(pick(ABAS)); if (v) bark(v.who, 1, v.text);
  }, 45000);
}
