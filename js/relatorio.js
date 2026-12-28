// v11.5 📊 RELATÓRIO DA SEMANA (pedidos do dono: "me ajuda a otimizar meu trabalho e rotina com base nos dados e estatísticas do app",
// "uma forma do app fazer isso periodicamente por mim", "sempre se adaptando aos momentos", "me ajudar a entrar no flow").
// Toda semana ele aparece UMA vez na caixinha 📬 (nada abre sozinho). Lê só os SEUS dados das últimas 4 semanas (a conta anda junto
// com você: mudou o ritmo, o relatório muda) e cada sugestão tem um botão de 1 toque. Nada muda sem você tocar.
// Também abre pelo botão 📊 RELATÓRIO no MEU RITMO (SOBREVIVÊNCIA). Liga/desliga: REGRAS → ⚙ A ENGRENAGEM (neuro.relat).
import { S } from './store.js';
import * as R from './rules.js';
import * as A from './actions.js';
import { esc, today, addDays, weekStart, weekday, DOW, fmtDM } from './util.js';
import { openModal, closeModal, toast } from './ui.js';
import { quem } from './elenco.js';
import { sfx } from './audio.js';
import { horasQueRendem } from './estat.js';
import { openFoco } from './organiza.js';

const KEY = 'gamify-ui:relat';
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } } };
const hh = (h) => String(h).padStart(2, '0') + 'h';
const clean = (t) => String(t?.text || '').replace(/\s*\(\d+\s*XP\)/i, '').replace(/^\s*(↳|>)\s*/, '').trim();
const n1 = (x) => (x == null ? '–' : x >= 10 ? Math.round(x) : Math.round(x * 10) / 10);

/** aparece na 📬 uma vez por semana (a partir da segunda), se tiver histórico pra falar alguma coisa */
export function relatorioPending() {
  if (!S.core || !R.neuroOn(S, 'relat')) return false;
  if (ls.get(KEY) === weekStart(today())) return false;
  return R.ritmoMedio(S, today(), 14) != null;
}

/** soma de uma semana (seg a dom) a partir de `ws` */
function semana(ws) {
  const I = R.idx(S); let feitas = 0, xp = 0, ok = 0, late = 0;
  for (let i = 0; i < 7; i++) { const d = addDays(ws, i); feitas += I.doneByDay[d] || 0; xp += I.xpByDay[d] || 0; ok += I.onTimeByDay[d] || 0; late += I.lateByDay[d] || 0; }
  return { feitas, xp, ok, late };
}

/** tudo que o relatório diz (só leitura) */
export function relatorio(td = today()) {
  const ws = weekStart(td), pas = addDays(ws, -7), ant = addDays(ws, -14);
  const a = semana(pas), b = semana(ant), nota = R.notaSemana(S, addDays(ws, -1));
  const hr = horasQueRendem(S), pace = R.weekdayPace(S, td), ritmo = R.ritmoMedio(S, td, 28), teto = R.tetoBase(S);
  const dias = [1, 2, 3, 4, 5, 6, 0].filter((w) => pace[w] != null).sort((x, y) => pace[y] - pace[x]);
  // onde você mais adia: soma das remarcações das abertas, por janela
  const nomes = Object.fromEntries(R.assuntos(S)), adia = {};
  for (const t of R.openTasks(S)) if (t.rs) { const k = R.catOf(S, t) || ''; adia[k] = (adia[k] || 0) + t.rs; }
  const adiaTop = Object.entries(adia).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k, n]) => ({ nome: k ? nomes[k] || k : '👹 BOSSES / soltas', n }));
  const voltam = R.openTasks(S).filter((t) => (t.rs || 0) >= 3).sort((x, y) => y.rs - x.rs).slice(0, 4);
  // rituais com uma data melhor (pelo que você FAZ de verdade)
  const rits = [...(S.core.rituals || []), ...R.ritTarefas(S)].map((r) => ({ r, s: R.ritSugestaoT(S, r, td) })).filter((x) => x.s && !x.s.igual);
  // teto do dia × o que você faz de verdade (o teto bom fica perto do seu ritmo: nem cobra demais, nem sobra)
  const tetoSug = ritmo ? Math.max(3, Math.round(ritmo * 1.1)) : null;
  const tetoMuda = tetoSug && Math.abs(tetoSug - teto) >= 2 ? tetoSug : null;
  // o SAPO sem hora, pra pôr na sua melhor hora
  const sapos = R.openTasks(S).filter((t) => t.prio && !t.at && t.st !== 'wait' && (!t.due || t.due <= addDays(td, 1))).slice(0, 3);
  return { ws, a, b, nota, hr, pace, dias, ritmo, teto, tetoMuda, adiaTop, voltam, rits, sapos };
}

const seta = (x, y) => (x > y ? `<b class="good">▲ ${x - y}</b>` : x < y ? `<b class="bad">▼ ${y - x}</b>` : '<b>=</b>');

export function openRelatorio() {
  ls.set(KEY, weekStart(today()));
  const r = relatorio(), td = today();
  const fala = r.a.feitas > r.b.feitas ? 'Semana passada rendeu mais que a outra. Bão demais! Olha o que os números contam:' : r.a.feitas < r.b.feitas ? 'Semana mais devagar. Sem culpa: os números mostram onde dá pra ajustar.' : 'Olha o que os seus números contam desta vez:';
  const sec = (ic, t, body) => `<section class="rel-s"><h3>${ic} ${t}</h3>${body}</section>`;
  const hrs = r.hr.falta
    ? `<p class="meta">O app começou a anotar a HORA em que você conclui as coisas (v11.5). Faltam ${r.hr.falta} conclusões pra ele saber as suas melhores horas.</p>`
    : `<p>Você rende mais das <b class="num">${hh(r.hr.de)}</b> às <b class="num">${hh(r.hr.ate)}</b> (${r.hr.pct}% do que fez nas últimas 4 semanas)${r.hr.fraca != null ? `; a hora mais fraca é às <b class="num">${hh(r.hr.fraca)}</b>: boa pra coisa leve` : ''}.</p>
      <div class="rel-horas">${r.hr.n.slice(6, 24).map((v, i) => `<i style="--h:${Math.round((v / Math.max(1, ...r.hr.n)) * 100)}%" class="${i + 6 >= r.hr.de && i + 6 < r.hr.ate ? 'top' : ''}" title="${hh(i + 6)}: ${v}"></i>`).join('')}</div><div class="rel-hx"><span>06h</span><span>12h</span><span>18h</span><span>23h</span></div>
      ${r.sapos.length ? `<p class="meta">Pôr o 🐸 SAPO na sua melhor hora:</p>${r.sapos.map((t) => `<div class="li"><div class="lt">🐸 ${esc(clean(t).slice(0, 60))}</div><button class="btn sm" data-act="relat-sapo" data-id="${t.id}" data-h="${String(r.hr.de).padStart(2, '0')}:00">🕐 ÀS ${hh(r.hr.de)}</button></div>`).join('')}` : ''}`;
  const flow = `<p>Flow aparece quando a tarefa é UMA, o objetivo é claro e o desafio é um pouco maior que o fácil. Receita:</p>
    <ol class="rel-ol"><li>Escolha o 🐸 SAPO de amanhã à noite (🌙 PLANEJAR AMANHÃ).</li><li>${r.hr.falta ? 'Na sua fase de PICO DE FOCO' : `Das ${hh(r.hr.de)} às ${hh(r.hr.ate)}`}: 50 a 90 min, celular em outro cômodo, uma aba só.</li><li>Escreva antes o "pronto quando…" (1 linha) e comece pelo menor passo.</li><li>Travou? 5 minutinhos só pra começar (▶ 5 MIN): o resto vem.</li></ol>
    ${r.sapos[0] || R.openTasks(S).find((t) => t.prio) ? `<button class="btn sm pri" data-act="relat-foco" data-id="${(r.sapos[0] || R.openTasks(S).find((t) => t.prio)).id}">🎯 50 MIN DE FOCO NO SAPO AGORA</button>` : ''}`;
  const dias = r.dias.length >= 2 ? `<p>Seu melhor dia é <b>${DOW[r.dias[0]]}</b> (${n1(r.pace[r.dias[0]])} por dia) e o mais fraco é <b>${DOW[r.dias[r.dias.length - 1]]}</b> (${n1(r.pace[r.dias[r.dias.length - 1]])}). Ponha as entregas grandes no começo da lista e deixe o dia fraco pras leves (o 🐷 O PRIMO SUGERE já usa isso).</p>` : '<p class="meta">Ainda pouco histórico por dia da semana.</p>';
  const teto = r.tetoMuda ? `<p>Seu teto do dia é <b class="num">${r.teto}</b>, mas você faz uns <b class="num">${n1(r.ritmo)}</b> por dia. Teto perto do ritmo = dia que cabe (nem cobra demais, nem sobra).</p><button class="btn sm" data-act="relat-teto" data-v="${r.tetoMuda}">🌿 TETO = ${r.tetoMuda}</button>` : `<p>Teto do dia <b class="num">${r.teto}</b> e ritmo de ${n1(r.ritmo)} por dia: tá na medida.</p>`;
  const adia = r.adiaTop.length ? `<p>Onde você mais adia: ${r.adiaTop.map((x) => `<b>${esc(x.nome)}</b> (${x.n}x)`).join(' · ')}.</p>${r.voltam.length ? `<p class="meta">As que mais voltam (grandes demais? quebre em passos):</p>${r.voltam.map((t) => `<div class="li"><div class="lt">${esc(clean(t).slice(0, 60))}<small>adiada ${t.rs}x</small></div><button class="btn sm" data-act="edit-task" data-id="${t.id}">ABRIR</button></div>`).join('')}` : ''}` : '<p>Nenhuma remarcação nas abertas. Trem bão!</p>';
  const rits = r.rits.length ? r.rits.map(({ r: x, s }) => `<div class="li"><div class="lt">🔁 ${esc(x.name)}<small>hoje: ${esc(s.atual)} · você faz: ${esc(s.txt)} (média ${String(s.media).replace('.', ',')} dias, ${s.n} vezes)</small></div><button class="btn sm" data-act="relat-rit" data-id="${x.tarefa || x.id}" data-sug="${esc(JSON.stringify(s.sug))}">APLICAR</button></div>`).join('') : '<p>Os rituais já batem com o que você faz.</p>';
  openModal(`<div class="relat">${quem('primo', 2, fala)}<h2>📊 relatório da semana</h2>
    <div class="rel-tiles"><div><small>feitas</small><b class="num">${r.a.feitas}</b>${seta(r.a.feitas, r.b.feitas)}</div><div><small>XP</small><b class="num">${r.a.xp}</b>${seta(r.a.xp, r.b.xp)}</div><div><small>no prazo</small><b class="num">${r.a.ok + r.a.late ? Math.round((r.a.ok / (r.a.ok + r.a.late)) * 100) + '%' : '–'}</b></div><div><small>nota</small><b class="num">${r.nota.nota == null ? '–' : String(r.nota.nota).replace('.', ',')}</b></div></div>
    <p class="meta" style="text-align:center">semana de ${fmtDM(addDays(r.ws, -7))} a ${fmtDM(addDays(r.ws, -1))} · comparada com a anterior</p>
    ${sec('⏰', 'suas melhores horas', hrs)}${sec('🎯', 'pra entrar no flow', flow)}${sec('🗓', 'dias da semana', dias)}${sec('🌿', 'tamanho do dia', teto)}${sec('🐌', 'onde você adia', adia)}${sec('🔁', 'rituais com datas melhores', rits)}
    <p class="meta">Toda semana sai um novo na 🎒 BOLSA do PRIMO, sempre com as últimas 4 semanas: ele acompanha a sua fase. Nada muda sem você tocar.</p>
    <div class="actions"><button class="btn pri" data-close>FECHAR</button></div></div>`, { wide: true });
}

export function extendRelatorio(ACTIONS) {
  Object.assign(ACTIONS, {
    'relat-open': () => openRelatorio(),
    'relat-rit': (d, e) => { let sug = null; try { sug = JSON.parse(d.sug); } catch { /* */ } const r = A.setRitualRepete(d.id, sug); if (r?.msg) toast(esc(r.msg), 'good'); sfx('upgrade'); e?.target?.closest('.li')?.classList.add('rel-ok'); },
    'relat-teto': (d, e) => { A.setSetting('maxPerDay', +d.v); toast(`🌿 Teto do dia: ${d.v}.`, 'good'); sfx('upgrade'); e?.target?.closest('.rel-s')?.classList.add('rel-ok'); },
    'relat-sapo': (d, e) => { A.updateTask(d.id, { at: d.h }); toast(`🐸 SAPO às ${esc(d.h)}: aparece no MEU DIA.`, 'good'); sfx('drop'); e?.target?.closest('.li')?.classList.add('rel-ok'); },
    'relat-foco': (d) => { closeModal(); openFoco(d.id, 50); },
  });
}
