// v10.16 (pedido do dono: "eu usava muito bullet journal… organizar o mês e o ano, arrastar os blocos pelos meses e pelos anos")
// A AGENDA virou um ZOOM: ANO → MÊS → SEMANA → DIA (o mesmo banner do MEU DIA, botões em cima).
// 🗺 ANO = o Future Log do bullet: 12 meses, cada um com os blocos que vencem nele e os 🌱 PLANOS marcados pra ele.
// 🗓 MÊS = o Monthly Log: o calendário dos dias + "🌱 planos deste mês" (sem dia) do lado.
// Arrastar (ou tocar e tocar, no celular): PLANO muda de mês ou ganha um dia DE GRAÇA (é só planejamento);
// COMPROMISSO empurrado cobra como adiar (o caminho único setDue). Bloco não tem custo de prazo (igual no resto do app).
import { S } from './store.js';
import * as R from './rules.js';
import * as A from './actions.js';
import { esc, today, addDays, fmtDM, weekday, calStart, diffDays, lightNow } from './util.js';
import { toast, openModal, closeModal } from './ui.js';
import { sfx } from './audio.js';
import { vitrine, quem } from './elenco.js';
import { setDue } from './remarcar.js';

const clean = (t) => String(t || '').replace(/\s*\(\d+\s*XP\)/i, '').replace(/^\s*(↳|>)+\s*/, '').replace(/[⭐🛡💰]/g, '').replace(/\s+/g, ' ').trim();
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } } };
const VIEW_KEY = 'gamify-ui:dia-sem';
const DOW2 = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB']; // v10.23: domingo primeiro
/** em qual zoom a AGENDA está: '0' dia · '1' semana · 'mes' · 'ano' */
export const viewToggle = (cur) => `<span class="seg dia-seg" role="group" aria-label="Ver o dia, a semana, o mês ou o ano">${[['0', '☀ DIA'], ['1', '📆 SEMANA'], ['mes', '🗓 MÊS'], ['ano', '🗺 ANO']].map(([v, n]) => `<button type="button" class="btn sm ${cur === v ? 'on' : 'ghost'}" data-act="dia-sem" data-v="${v}" aria-pressed="${cur === v}">${n}</button>`).join('')}</span>${planosBtn()}`;
// v10.18 (pedido do dono: "botão de esconder o que é plano, pra ver só os compromissos"): vale no DIA, SEMANA, MÊS e ANO
const PLANOS_OFF = 'gamify-ui:planos-off';
export const planosOff = () => ls.get(PLANOS_OFF) === '1';
export const togglePlanos = () => ls.set(PLANOS_OFF, planosOff() ? '0' : '1');
const planosBtn = () => { const off = planosOff(); return `<button type="button" class="btn sm ${off ? 'ghost' : 'on'} planos-vis" data-act="planos-vis" aria-pressed="${!off}" title="${off ? 'Os 🌱 PLANOS estão escondidos: toque pra mostrar' : 'Toque pra esconder os 🌱 PLANOS e ver só os 📌 compromissos'}">${off ? '◌ 🌱 PLANOS' : '🌱 PLANOS'}</button>`; };

// camadas (as mesmas do MEU DIA): janelas escondidas somem daqui também
const camHidden = () => { try { return new Set(JSON.parse(ls.get('gamify-ui:dia-camadas') || '[]')); } catch { return new Set(); } };
const blockOf = (t) => t.block && S.quests.blocks.find((b) => b.id === t.block);
const camOfB = (b) => 'w:' + (b?.win || b?.group || 'solto');
const winName = (b) => R.winOf(S, b)?.name || R.GROUPS[b?.group]?.name || '';

/** as coisas da agenda (sem os passos ↳ e sem o que está aguardando): blocos ativos e tarefas abertas */
function itens() {
  const hid = camHidden();
  const blocks = S.quests.blocks.filter((b) => b.st !== 'done' && b.group !== 'bs' && b.title !== A.AVULSAS && !hid.has(camOfB(b)));
  const tasks = R.openTasks(S).filter((t) => !t.parent && !R.waiting(S, t) && !hid.has(camOfB(blockOf(t))));
  if (planosOff()) return { blocks: blocks.filter((b) => !isPl(b)), tasks: tasks.filter((t) => !isPl(t)) };
  return { blocks, tasks };
}
const isPl = (x) => R.isPlano(S, x);

/** um cartãozinho arrastável. from = de onde ele sai (dia ou mês), pra saber se mudou */
function pill(x, kind, from, picked, short = false) {
  const key = kind === 'b' ? 'b:' + x.id : x.id, pl = isPl(x), name = kind === 'b' ? R.blockName(x) : clean(x.text);
  const td = today(), late = !pl && kind === 't' && x.due && x.due < td;
  const fz = pl ? R.planoFase(S, x, td) : null; // v11.5: o plano é semente 🌰 → broto 🌱 → muda 🌿 (com raizinha embaixo)
  const label = `${kind === 'b' ? '◆ ' : ''}${pl ? fz.icon + ' ' : ''}${esc(name)}`;
  const tip = `${pl ? `${fz.icon} PLANO (${fz.name}: ${fz.dica})` : '📌 COMPROMISSO'}: ${name}${kind === 'b' ? ` · ${winName(x)}` : blockOf(x) ? ` · ${R.blockName(blockOf(x))}` : ''}${x.due ? ` · prazo ${fmtDM(x.due)}` : ''}`;
  return `<button type="button" class="cal-p dia-drag ${pl ? 'plano' : ''} ${kind === 'b' ? 'blk' : ''} ${picked === key ? 'picked' : ''} ${short ? 'short' : ''}" data-act="dia-pick" ${kind === 'b' ? `data-blk="${x.id}"` : `data-id="${x.id}"`} data-sem-from="${from}" ${pl ? `data-broto="${fz.k}"` : ''} data-color="${kind === 'b' ? x.color || '' : R.colorOfTask(S, x) || ''}" ${late ? 'data-podre="1"' : ''} data-full="${esc(name)}" title="${esc(tip)}">${label}</button>`;
}

const ancora = (ui) => addDays(today(), ui.agDay || 0);
const navBtns = (unit, label) => `<button class="btn sm" data-act="cal-nav" data-u="${unit}" data-dir="-1" aria-label="${unit === 'ano' ? 'Ano' : 'Mês'} anterior">◄</button><span class="meta dia-n"><b>${label}</b></span><button class="btn sm" data-act="cal-nav" data-u="${unit}" data-dir="1" aria-label="Próximo ${unit === 'ano' ? 'ano' : 'mês'}">►</button>`;

// ───── 🗓 MÊS ─────
export function mesCard(ui, shut, picked) {
  const td = today(), m = ancora(ui).slice(0, 7), first = m + '-01', last = R.diaNoMes('2000-01-31', m), start = calStart(first), { blocks, tasks } = itens();
  const days = []; for (let d = start; d <= last || weekday(d) !== 0; d = addDays(d, 1)) days.push(d);
  const byDay = {};
  for (const b of blocks) if (!b.plano && b.due && b.due >= start && b.due <= days[days.length - 1]) (byDay[b.due] ||= []).push(['b', b]);
  for (const t of tasks) if (!isPl(t) && t.due && t.due >= start && t.due <= days[days.length - 1]) (byDay[t.due] ||= []).push(['t', t]);
  const MAX = 6; // v10.18 (pedido do dono: "o mês tá muito comprimido"): dias maiores, cabem mais
  const cells = days.map((d) => {
    const its = (byDay[d] || []).sort((a, b) => (a[0] === 'b' ? 0 : 1) - (b[0] === 'b' ? 0 : 1)), out = d.slice(0, 7) !== m, more = its.length - MAX;
    return `<div class="cal-d ${out ? 'out' : ''} ${d === td ? 'hoje' : ''} ${d < td ? 'past' : ''}" data-cal-drop="dia" data-d="${d}">
      <button type="button" class="cal-dn" data-act="cal-open" data-v="0" data-d="${d}" title="Abrir o dia ${fmtDM(d)}">${+d.slice(8)}</button>
      ${its.slice(0, MAX).map(([k, x]) => pill(x, k, d, picked, true)).join('')}${more > 0 ? `<button type="button" class="cal-more" data-act="cal-open" data-v="0" data-d="${d}" title="Ver o dia inteiro">+${more}</button>` : ''}</div>`;
  }).join('');
  const planos = [...blocks.filter((b) => b.plano && b.mes === m).map((b) => ['b', b]), ...tasks.filter((t) => isPl(t) && R.planoMes(S, t) === m && t.plano).map((t) => ['t', t])];
  const pend = R.migraBujo(S, td);
  const nav = `<!--agnav--><div class="row dia-nav">${navBtns('mes', R.mesNome(m, true))}${m !== td.slice(0, 7) ? '<button class="btn sm ghost" data-act="ag-dia" data-dir="0">HOJE</button>' : ''}<span class="grow"></span>${viewToggle('mes')}</div><!--/agnav-->`;
  const tip = `<p class="meta sem-tip">${picked ? '<b>Agora toque num dia (ou em 🌱 PLANOS DO MÊS).</b>' : 'Arraste (no celular: toque e depois toque no destino). 🌱 Plano muda de mês ou ganha dia de graça; 📌 compromisso empurrado cobra como adiar. Toque no número pra abrir o dia.'}</p>`;
  // v10.18 (pedido do dono): os planos do mês saíram da direita (apertavam o calendário) e foram pra uma faixa EMBAIXO
  const side = planosOff() ? (pend.n && m === td.slice(0, 7) ? `<div class="row" style="margin-top:8px"><button type="button" class="btn sm" data-act="migra-open">🗓 MIGRAÇÃO DO MÊS (${pend.n})</button></div>` : '') : `<aside class="cal-side cal-below" data-cal-drop="plano" data-m="${m}"><header><b>🌱 PLANOS DE ${esc(R.mesNome(m, true))}</b><small class="meta">sem dia, sem cobrança. Arraste pra um dia quando virar compromisso.</small></header>
    <div class="cal-plist">${planos.map(([k, x]) => pill(x, k, m, picked)).join('') || '<p class="meta">Nenhum plano pra este mês. Solte aqui um plano (ou um compromisso que pode esperar).</p>'}</div>
    ${pend.n && m === td.slice(0, 7) ? `<button type="button" class="btn sm" data-act="migra-open" title="O ritual do bullet: o que ficou do mês passado ainda vale?">🗓 MIGRAÇÃO DO MÊS (${pend.n})</button>` : ''}</aside>`;
  const grid = `<div class="cal-wrap mes"><div class="cal-m">${DOW2.map((x) => `<span class="cal-wd">${x}</span>`).join('')}${cells}</div>${side}</div>`;
  return vitrine({ k: 'c:agenda:meu-dia', v: 'meu-dia', title: `🗓 MEU MÊS · ${R.mesNome(m, true)}`, sub: 'os dias e os planos', topo: `assets/topo/rotina-${lightNow() === 'noite' ? 'noite' : 'dia'}.webp`, host: ['primo', 3, 'PRIMO com o caderno'], shut, body: `${nav}${tip}${grid}` });
}

// ───── 🗺 ANO ─────
export function anoCard(ui, shut, picked) {
  const td = today(), y = ancora(ui).slice(0, 4), cur = td.slice(0, 7), { blocks, tasks } = itens();
  const meses = [...Array(12)].map((_, i) => `${y}-${String(i + 1).padStart(2, '0')}`);
  const cards = meses.map((m) => {
    const bl = blocks.filter((b) => (b.plano ? b.mes === m : b.due && b.due.slice(0, 7) === m)).sort((a, b) => (a.plano ? 1 : 0) - (b.plano ? 1 : 0) || (a.due || '').localeCompare(b.due || ''));
    const pt = tasks.filter((t) => t.plano && t.mes === m);
    const tc = tasks.filter((t) => !isPl(t) && t.due && t.due.slice(0, 7) === m && !bl.some((b) => b.id === t.block));
    const carga = bl.filter((b) => !b.plano).length + tc.length, dots = Math.min(5, Math.ceil(carga / 4));
    return `<section class="ano-m ${m === cur ? 'now' : ''} ${m < cur ? 'past' : ''}" data-cal-drop="mes" data-m="${m}">
      <header><button type="button" class="ano-h" data-act="cal-open" data-v="mes" data-d="${m}-01" title="Abrir ${esc(R.mesNome(m, true))}">${R.MESES[+m.slice(5) - 1]}</button><span class="ano-carga" title="${carga} compromisso(s) com prazo neste mês">${'●'.repeat(dots)}${'○'.repeat(5 - dots)}</span></header>
      <div class="ano-l">${bl.map((b) => pill(b, 'b', m, picked)).join('')}${pt.map((t) => pill(t, 't', m, picked)).join('')}
        ${tc.length ? `<button type="button" class="cal-more" data-act="cal-open" data-v="mes" data-d="${m}-01" title="${esc(tc.slice(0, 8).map((t) => clean(t.text)).join(' · '))}">+ ${tc.length} tarefa${tc.length > 1 ? 's' : ''} com prazo</button>` : ''}
        ${!bl.length && !pt.length && !tc.length ? '<small class="meta">livre</small>' : ''}</div></section>`;
  }).join('');
  const algum = [...blocks.filter((b) => b.plano && !b.mes).map((b) => ['b', b]), ...tasks.filter((t) => t.plano && !t.mes).map((t) => ['t', t])];
  const nav = `<!--agnav--><div class="row dia-nav">${navBtns('ano', y)}${y !== td.slice(0, 4) ? '<button class="btn sm ghost" data-act="ag-dia" data-dir="0">HOJE</button>' : ''}<span class="grow"></span>${viewToggle('ano')}</div><!--/agnav-->`;
  const tip = `<p class="meta sem-tip">${picked ? '<b>Agora toque num mês (ou em 🌱 ALGUM DIA).</b>' : 'Arraste um bloco ou plano pra outro mês (◄ ► troca o ano). 🌱 Plano muda de graça; 📌 compromisso vai pro mesmo dia do outro mês (empurrar tarefa cobra como adiar). Toque no nome do mês pra abrir ele.'}</p>`;
  const side = planosOff() ? '' : `<aside class="cal-side ano-algum" data-cal-drop="algum"><header><b>🌱 ALGUM DIA</b><small class="meta">planos sem mês. Arraste pra um mês quando der vontade.</small></header>
    <div class="cal-plist">${algum.map(([k, x]) => pill(x, k, 'algum', picked)).join('') || '<p class="meta">Vazio. Marque algo como 🌱 PLANO (na janela da tarefa ou do bloco) e ele aparece aqui.</p>'}</div></aside>`;
  return vitrine({ k: 'c:agenda:meu-dia', v: 'meu-dia', title: `🗺 MEU ANO · ${y}`, sub: 'os 12 meses', topo: `assets/topo/rotina-${lightNow() === 'noite' ? 'noite' : 'dia'}.webp`, host: ['primo', 3, 'PRIMO com o caderno'], shut, body: `${nav}${tip}<div class="cal-wrap ano ${planosOff() ? 'solo' : ''}"><div class="ano-g">${cards}</div>${side}</div>` });
}

// ───── soltar ─────
/** key = id da tarefa ou 'b:<id>'; from = dia/mês de onde saiu; tgt = { kind: dia|mes|plano|algum, d, m } */
export async function calDrop(key, from, tgt) {
  const td = today(), kind = key.startsWith('b:') ? 'b' : 't', id = kind === 'b' ? key.slice(2) : key;
  const x = kind === 'b' ? S.quests.blocks.find((b) => b.id === id) : S.quests.tasks.find((t) => t.id === id); if (!x) return;
  const pl = isPl(x), name = kind === 'b' ? R.blockName(x) : clean(x.text), done = () => { sfx('drop'); window.__render?.(); };
  if (tgt.kind === 'dia') {
    if (tgt.d < td) { toast('Esse dia já passou. Escolha hoje ou depois.'); window.__render?.(); return; }
    if (pl) { A.planoToDia(kind, id, tgt.d); return done(); }
    if (kind === 'b') { if (x.due !== tgt.d) { A.updateBlock(id, { due: tgt.d }); toast(`◆ ${esc(name.slice(0, 40))} → ${fmtDM(tgt.d)}.`); } return done(); }
    if (x.due !== tgt.d && (await setDue(id, tgt.d))) toast(`📌 → ${fmtDM(tgt.d)}.`);
    return done();
  }
  if (tgt.kind === 'mes') { // ANO: muda de mês
    if (pl) { A.setPlanoMes(kind, id, tgt.m); toast(`🌱 ${esc(name.slice(0, 40))} → ${R.mesNome(tgt.m)} (de graça).`); return done(); }
    const nd = R.diaNoMes(x.due || td, tgt.m);
    if (nd < td) { toast('Esse mês já passou.'); window.__render?.(); return; }
    if (kind === 'b') { A.updateBlock(id, { due: nd }); toast(`◆ ${esc(name.slice(0, 40))} → ${fmtDM(nd)}.`); return done(); }
    if (await setDue(id, nd)) toast(`📌 → ${fmtDM(nd)}.`);
    return done();
  }
  // plano (MÊS: "planos deste mês") ou algum (ANO: sem mês) = vira/continua PLANO. Compromisso: tarefa com prazo paga o adiar antes.
  const mes = tgt.kind === 'plano' ? tgt.m : '';
  if (pl) { A.setPlanoMes(kind, id, mes); toast(`🌱 ${mes ? 'Plano de ' + R.mesNome(mes) : 'Plano pra algum dia'}.`); return done(); }
  if (kind === 't' && x.due && !(await setDue(id, ''))) { window.__render?.(); return; }
  A.setPlano(kind, id, true, mes); return done();
}

/** v12.5 (pedido do dono: "navegar mais fluido"): DOIS CLIQUES num dia do MÊS ou da SEMANA abre o MEU DIA dele; num mês do ANO abre o MÊS */
document.addEventListener('dblclick', (e) => {
  const ui = window.__ui; if (!ui || e.target.closest?.('button, a, input, select, textarea, .dia-drag, [data-act="dia-pick"]')) return;
  const dia = e.target.closest?.('.cal-d[data-d], [data-sem-d]'), mes = e.target.closest?.('.ano-m[data-m]');
  if (dia) { ui.agDay = diffDays(today(), dia.dataset.d || dia.dataset.semD); ls.set(VIEW_KEY, '0'); }
  else if (mes) { ui.agDay = diffDays(today(), R.diaNoMes(ancora(ui), mes.dataset.m)); ls.set(VIEW_KEY, 'mes'); }
  else return;
  e.preventDefault(); getSelection?.()?.removeAllRanges?.(); sfx('tab'); window.__render?.(); scrollTo({ top: 0, behavior: 'smooth' });
});
export function extendMes(ACTIONS) {
  extendMigra(ACTIONS);
  Object.assign(ACTIONS, {
    'planos-vis': () => { togglePlanos(); sfx('tab'); toast(planosOff() ? '◌ 🌱 Planos escondidos: só os 📌 compromissos.' : '🌱 Planos de volta.'); window.__render?.(); },
    'cal-nav': (d) => { const ui = window.__ui; if (!ui) return; const a = ancora(ui), m = R.addMes(a.slice(0, 7), d.u === 'ano' ? 12 * +d.dir : +d.dir); ui.agDay = diffDays(today(), R.diaNoMes(a, m)); sfx('tab'); window.__render?.(); },
    'cal-open': (d) => { const ui = window.__ui; if (!ui) return; ui.agDay = diffDays(today(), d.d); ls.set(VIEW_KEY, d.v); sfx('tab'); window.__render?.(); },
  });
}

// ───── 🗓 MIGRAÇÃO DO MÊS (o ritual do bullet journal: "se não vale reescrever, não vale fazer") ─────
// O que ficou do mês que passou e os 🌱 planos marcados pra este mês (ou sem mês). Pra cada um:
// › ESTE MÊS · 📅 NUM DIA · ‹ MÊS FUTURO · ✕ NÃO VALE MAIS · ⏭ depois. Abre pela caixinha 📬 e pelo MÊS da AGENDA.
const migRow = (k, x, td, mNext) => {
  const kind = k === 'b' ? 'b' : 't', key = kind === 'b' ? 'b:' + x.id : x.id, pl = isPl(x), name = kind === 'b' ? R.blockName(x) : clean(x.text);
  const info = pl ? `🌱 plano ${x.mes ? 'de ' + R.mesNome(x.mes) : 'pra algum dia'}` : `📌 prazo ${fmtDM(x.due)} (ficou do mês passado)`;
  return `<div class="li mig-row" data-mig="${esc(key)}"><div class="lt">${kind === 'b' ? '◆ ' : ''}${esc(name)}<small>${info}${kind === 't' && blockOf(x) ? ' · ' + esc(R.blockName(blockOf(x))) : kind === 'b' ? ' · ' + esc(winName(x)) : ''}</small></div>
    <div class="row mig-acts">${pl ? `<button type="button" class="btn sm" data-act="mig-este" data-k="${esc(key)}" title="Fica como plano deste mês">› ESTE MÊS</button>` : ''}
      <span class="mig-pick"><input class="inp" type="date" data-mig-dia value="${td}" min="${td}" aria-label="Dia" style="width:auto"><button type="button" class="btn sm" data-act="mig-dia" data-k="${esc(key)}" title="${pl ? 'Vira compromisso nesse dia (de graça)' : 'Novo prazo (adiar cobra como sempre)'}">📅 NUM DIA</button></span>
      <span class="mig-pick"><input class="inp" type="month" data-mig-mes value="${mNext}" aria-label="Mês" style="width:auto"><button type="button" class="btn sm ghost" data-act="mig-futuro" data-k="${esc(key)}" title="Vira 🌱 plano desse mês${pl || kind === 'b' ? ' (de graça)' : ' (tirar o prazo cobra como adiar)'}">‹ MÊS FUTURO</button></span>
      <button type="button" class="btn sm danger" data-act="mig-nao" data-k="${esc(key)}" title="Risca: não vale mais (cancela, sem castigo)">✕ NÃO VALE MAIS</button>
      <button type="button" class="btn sm ghost" data-act="mig-pula" data-k="${esc(key)}" title="Decide depois (some até o mês que vem)">⏭</button></div></div>`;
};
export function openMigra() {
  const td = today(), mg = R.migraBujo(S, td), mNext = R.addMes(mg.m, 1);
  if (!mg.n) { A.migraFim(mg.m); toast('🗓 Caderno limpo: nada pra migrar este mês.', 'good'); return; }
  openModal(`<div class="migra">${quem('primo', 2, 'Mês novo, página nova, sô. No caderno a gente reescreve à mão: se não vale reescrever, não vale fazer.')}
      <h2>🗓 Migração de ${esc(R.mesNome(mg.m, true))} <small class="meta">${mg.n} pra decidir</small></h2>
      <p class="meta">Plano: grátis. Compromisso: cobra como adiar.</p>
      <div class="list mig-list">${[...mg.blocks.map((b) => migRow('b', b, td, mNext)), ...mg.tasks.map((t) => migRow('t', t, td, mNext))].join('')}</div>
      <div class="actions"><button class="btn pri" data-act="mig-fim">PRONTO</button></div></div>`, { wide: true });
}
async function migAct(kind, d, el) {
  const key = d.k, isB = key.startsWith('b:'), id = isB ? key.slice(2) : key, k = isB ? 'b' : 't', row = el?.closest('.mig-row');
  const x = isB ? S.quests.blocks.find((b) => b.id === id) : S.quests.tasks.find((t) => t.id === id); if (!x) return;
  const td = today(), m = R.ym(td), pl = isPl(x);
  if (kind === 'este') A.setPlanoMes(k, id, m);
  else if (kind === 'dia') { const v = row?.querySelector('[data-mig-dia]')?.value || td; if (pl) A.planoToDia(k, id, v); else if (isB) A.updateBlock(id, { due: v }); else if (!(await setDue(id, v, { reopen: openMigra }))) return; }
  else if (kind === 'futuro') { const v = row?.querySelector('[data-mig-mes]')?.value || R.addMes(m, 1); if (pl) A.setPlanoMes(k, id, v); else { if (!isB && x.due && !(await setDue(id, '', { reopen: openMigra }))) return; A.setPlano(k, id, true, v); } }
  else if (kind === 'nao') { if (isB) A.cancelBlock(id); else A.setStatus(id, 'cancel'); }
  A.migraVisto(key, m); sfx(kind === 'nao' ? 'undo' : 'tab');
  if (document.querySelector('.modal .mig-list')) { const r = document.querySelector(`.modal .mig-row[data-mig="${CSS.escape(key)}"]`); r?.remove(); if (!document.querySelector('.modal .mig-row')) { A.migraFim(m); toast('🗓 Página do mês pronta. O que ficou é o que vale.', 'good'); closeModal(); } }
  else openMigra();
}
export function extendMigra(ACTIONS) {
  window.__migra = openMigra;
  Object.assign(ACTIONS, {
    'migra-open': () => openMigra(),
    'mig-este': (d, e, el) => migAct('este', d, el), 'mig-dia': (d, e, el) => migAct('dia', d, el), 'mig-futuro': (d, e, el) => migAct('futuro', d, el),
    'mig-nao': (d, e, el) => migAct('nao', d, el), 'mig-pula': (d, e, el) => migAct('pula', d, el),
    'mig-fim': () => { A.migraFim(); closeModal(); sfx('ready'); window.__render?.(); },
  });
}
