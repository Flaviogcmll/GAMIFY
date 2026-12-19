// v8.7 (pedidos do dono, rodada 6): o DIA POR HORAS na AGENDA (tipo Google Agenda: as horas, a rotina daquela hora
// e as tarefas com horário), o PLANEJAR AMANHÃ (o app pergunta à noite, antes de dormir) e a MUDANÇA DE PLANOS
// (hoje → amanhã: concluir, empurrar, mudar a cor ou cancelar, tudo numa janela só, rápido).
import { S } from './store.js';
import * as R from './rules.js';
import * as A from './actions.js';
import { esc, today, addDays, fmtDM, weekday, DOW, lightNow, diffDays, calStart, arrastoOn, arrastoOff } from './util.js';
import { openModal, closeModal, modalOpen, toast, ritMk, ritSteps, passosHtml, markBtns, ask } from './ui.js';
import { sfx } from './audio.js';
import { vitrine, fig, NOMES, quem, sorte, anfDoDia } from './elenco.js';
import { gEventos, gChip, gcalOn } from './gagenda.js';
import { askDestino } from './organiza.js';
import { setDue } from './remarcar.js';
import { tone } from './views/rotina.js';
import { markIcons, shareDia } from './meudia.js';
import { mesCard, anoCard, calDrop, viewToggle, extendMes } from './mes.js';
import { horasQueRendem, diaLimpo } from './estat.js';
import { semanaCards } from './semana.js'; // v12.9: MISSÕES e BOSS DA SEMANA moram na AGENDA
import { natuOk } from './natu.js';
const hh = (h) => String(h).padStart(2, '0') + 'h';
/** v11.5 (pedido do dono: "dicas de neurociência e estatísticas no MEU DIA"): a fase de agora + as SUAS horas que mais rendem */
function neuroLinha() {
  const c = R.bodyClock(S), hr = horasQueRendem(S), limpo = diaLimpo(S);
  const stat = hr.falta ? `<span class="nl-stat" title="O app começou a anotar a hora em que você conclui as coisas. Com mais uns registros ele mostra as suas melhores horas.">📊 suas melhores horas: faltam ${hr.falta} conclusões pra saber</span>`
    : `<span class="nl-stat" title="Pelo que você concluiu nos últimos 28 dias (${hr.total} coisas)">📊 você rende mais das <b class="num">${hh(hr.de)}</b> às <b class="num">${hh(hr.ate)}</b> (${hr.pct}% do que fez)</span>`;
  return `<div class="neuro-linha ${limpo ? 'limpo' : ''}" data-fase="${c.key}">${limpo ? `<span class="nl-agora">✨ <b>DIA LIMPO!</b> Não sobrou nada. O PRIMO tá orgulhoso.</span>` : `<span class="nl-agora" title="${esc(c.tip)}">${c.icon} <b>${esc(c.name)}</b> (${esc(c.when)}) · bom pra: ${esc(R.FASE_BOM[c.key])}</span>`}${stat}</div>`;
}
/** v10: nome da tarefa sem os marcadores no começo, e os ícones deles (🐸 ⭐ 🛡 $) no FIM do nome (pedido do dono) */
const nomeMk = (t) => { const mk = markIcons(t); return `${esc(clean(t.text).replace(/[⭐🛡💰]/g, '').replace(/\s+/g, ' ').trim())}${mk ? ` <i class="dia-mk">${mk}</i>` : ''}`; };

const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } } };
const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
const clean = (t) => String(t || '').replace(/\s*\(\d+\s*XP\)/i, '');
const toMin = (h) => { const [a, b] = String(h).split(':'); return +a * 60 + (+b || 0); };
const hourOf = (t) => t.at || t.box?.at || '';
const dayName = (d) => (d === today() ? 'HOJE' : d === addDays(today(), 1) ? 'AMANHÃ' : d === addDays(today(), -1) ? 'ONTEM' : DOW[weekday(d)]);

/** as tarefas abertas de um dia (com horário e sem), mais os rituais marcados pra ele */
function dayItems(d, all = false) {
  const td = today(), hoje = d === td, hid = all ? new Set() : camHidden(); // v9.0: HOJE também traz o que está atrasado (é do dia: precisa de um horário)
  const tasks = R.openTasks(S).filter((t) => ((t.due && (hoje ? t.due <= d : t.due === d)) || (t.dias || []).includes(d)) && !R.waiting(S, t) && !hid.has(camOf(t)) && (all || natuOk(t))); // v10.4: + os dias de trabalho (t.dias) · v10.15: camadas
  const rits = hid.has('rit') ? [] : (S.core.rituals || []).filter((r) => { const n = R.ritualStatus(r, td).next; return n && (hoje ? n <= d : n === d); });
  // v10.10 (pedido do dono): passo ↳ cuja tarefa-mãe também é do dia mora DENTRO do cartão dela ("▸ 2 passos"), não solto na grade
  const ids = new Set(tasks.map((t) => t.id)), kids = {};
  const topOf = (t) => { let y = t; for (let i = 0; i < 8 && y.parent && ids.has(y.parent); i++) y = tasks.find((x) => x.id === y.parent); return y; };
  const main = [];
  for (const t of tasks) { const top = topOf(t); if (top === t || hourOf(t)) main.push(t); else (kids[top.id] ||= []).push(t); } // v10.18 (pedido do dono): passo COM hora sai do cartão da mãe e vai pra hora dele
  // v10.14 (pedido do dono: "LIMPAR CASA INTEIRA não mostra os passos no MEU DIA"): os passos SEM prazo também moram no cartão da mãe
  // (antes só entravam os que tinham prazo no dia). Passo com prazo em outro dia fica de fora.
  for (const t of [...main]) for (const k of A.descendants(t)) if (R.isOpen(k) && !k.due && !(k.dias || []).length && !R.waiting(S, k) && !(kids[t.id] || []).includes(k) && !main.includes(k)) (hourOf(k) ? main : (kids[t.id] ||= [])).push(k);
  // v10.10 (pedido do dono: "o bloco CARRO não aparece no MEU DIA"): bloco com prazo no dia aparece como ◆ (tocar abre o bloco)
  // v10.13 (pedido do dono: "no MEU DIA só consigo pôr tarefas, quero pôr BLOCOS também"): + os blocos trazidos pro dia (b.dias), e com hora (b.at)
  const blocks = (S.quests.blocks || []).filter((b) => b.st !== 'done' && b.st !== 'wait' && b.color !== 'black' && !hid.has(camOfB(b)) && (all || natuOk(b)) && ((b.due && (hoje ? b.due <= d : b.due === d)) || (b.dias || []).includes(d)));
  // v10.14 BLOCO VIRA PASTA (pedido do dono: "bloco às 21h e um passo dele às 12h, como resolver?"): o bloco que está no dia mostra
  // "▸ N tarefas" dentro dele. As tarefas dele SEM hora moram dentro do bloco (saem da bagunça); as COM hora continuam na hora
  // delas (com "◆ BLOCO") e, dentro do bloco, aparecem com a hora. As sem prazo do bloco também aparecem dentro, pra ver o que falta.
  const bIds = new Set(blocks.map((b) => b.id)), blkKids = {};
  for (const b of blocks) {
    const own = S.quests.tasks.filter((t) => t.block === b.id && R.isOpen(t) && !R.waiting(S, t) && !(t.parent && S.quests.tasks.some((y) => y.id === t.parent && R.isOpen(y))));
    const list = own.filter((t) => ids.has(t.id) || (!t.due && !(t.dias || []).length));
    for (const t of list) if (hourOf(t) && !ids.has(t.id) && !main.includes(t)) main.push(t); // v10.18: tarefa do bloco que ganhou hora aparece na hora também
    blkKids[b.id] = list.sort((x, y) => (hourOf(x) ? 0 : 1) - (hourOf(y) ? 0 : 1) || toMin(hourOf(x) || '0') - toMin(hourOf(y) || '0') || (x.ord || 0) - (y.ord || 0)).slice(0, 25);
  }
  const loose = main.filter((t) => !hourOf(t) && !(t.block && bIds.has(t.block))), tucked = main.filter((t) => !hourOf(t) && t.block && bIds.has(t.block));
  return { timed: main.filter(hourOf).sort((a, b) => toMin(hourOf(a)) - toMin(hourOf(b))), loose, tucked, kids, blkKids, blocks: blocks.filter((b) => !b.at), blocksAt: blocks.filter((b) => b.at), rits: rits.filter((r) => !r.at), ritsAt: rits.filter((r) => r.at) };
}
/** v10.10 (pedido do dono, "repetir em cada hora"): as horas a mais em que a tarefa também aparece (t.horas), além da principal */
/** v10.13 (pedido do dono: "não consigo saber de onde vem o ATUALIZAR CNPJ, fico perdido"): de onde a tarefa vem (bloco e janela; passo: a mãe) */
const winName = (b) => R.winOf(S, b)?.name || R.GROUPS[b?.group]?.name || '';
export function origemOf(t) {
  const p = t.parent && S.quests.tasks.find((x) => x.id === t.parent), b = t.block && S.quests.blocks.find((x) => x.id === t.block);
  const bn = b ? (b.title === A.AVULSAS ? `📥 avulsa · ${winName(b)}` : `◆ ${R.blockName(b)}`) : '';
  return { short: p ? `de: ${clean(p.text).replace(/^\s*(↳|>)\s*/, '').slice(0, 30)}` : bn.slice(0, 34), full: [b && `${winName(b)} › ${R.blockName(b)}`, p && clean(p.text).replace(/^\s*(↳|>)\s*/, '')].filter(Boolean).join(' › ') };
}
const repHoras = (t) => (hourOf(t) ? (t.horas || []).filter((h) => h && h !== hourOf(t)) : []);
const KIDS_KEY = 'gamify-ui:dia-kids'; // passos abertos no MEU DIA (ids das tarefas-mãe)
// v10.15 F) CAMADAS (ideia do Google Agenda: ligar/desligar agendas): cada janela, os 🔁 RITUAIS e a ROTINA podem sumir do MEU DIA e da SEMANA
const CAM_KEY = 'gamify-ui:dia-camadas', SEM_KEY = 'gamify-ui:dia-sem';
const camHidden = () => { try { return new Set(JSON.parse(ls.get(CAM_KEY) || '[]')); } catch { return new Set(); } };
const camOfB = (b) => 'w:' + (b?.win || b?.group || 'solto');
const camOf = (t) => camOfB(t.block && S.quests.blocks.find((x) => x.id === t.block));
const camName = (k) => { if (k === 'gcal') return '📆 GOOGLE'; if (k === 'rit') return '🔁 RITUAIS'; if (k === 'rot') return '🗓 ROTINA'; const id = k.slice(2); return (R.windows(S).find((w) => w.id === id)?.name || R.GROUPS[id]?.name || 'SOLTAS').toUpperCase(); };
const kidsOpen = () => { try { return new Set(JSON.parse(ls.get(KIDS_KEY) || '[]')); } catch { return new Set(); } };

/** v9.0 (pedido do dono): o MEU DIA virou BANNER, com o visual da ROTINA (cada hora com a cor da atividade) e, do lado,
 *  a BAGUNÇA: o que é do dia e ainda não tem horário fica solto, meio torto, esperando ser arrumado. Arraste (mouse) ou
 *  toque e depois toque na hora (celular) pra encaixar; arrastar de volta pra bagunça tira o horário. Os TREM do dia
 *  (FEI, CUSTOSO, TRAPAIADO) ficam ali, um por tarefa, cada um numa pose. */
const seed = (str) => [...String(str)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const tremLevel = (t, td) => Math.min(3, R.tremOf(S, t, td)?.nivel || 0); // v10.2: FEI (0 remarcações) · CUSTOSO (1-2) · TRAPAIADO (3+ ou atrasada)
let picked = null; // celular: a tarefa escolhida esperando a hora
/** v10.7 (pedido do dono: "as atrasadas dos dias anteriores aparecem no MEU DIA como se estivessem apodrecendo"): 1 a 4 = dias de atraso */
const podre = (t, td) => { const n = t.due && t.due < td ? diffDays(t.due, td) : 0; return n ? ` data-podre="${Math.min(4, n)}" data-podre-n="${n}"` : ''; };
const podreTip = (t, td) => (t.due && t.due < td ? `\n🍂 apodrecendo há ${diffDays(t.due, td)} dia(s)` : ''); // v13.2: legenda em linhas (era tudo numa linha só, com ·)
/** v10.7 ⚡ PEGAR NO TRANCO (pedido do dono): as tarefas de menos de 15 min em aberto, pra fazer em sequência num tempinho livre */
export function trancoHtml(td = today()) {
  const list = R.openTasks(S).filter((t) => t.quick && !R.waiting(S, t)).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || a.ord - b.ord);
  if (!list.length) return '';
  return `<div class="tranco" title="⚡ Menos de 15 min: faz uma atrás da outra quando sobrar um tempinho, ou pra esquentar o dia"><b>⚡ PEGAR NO TRANCO</b><span class="tranco-l">${list.slice(0, 8).map((t) => `<span class="tranco-i"${podre(t, td)}><button type="button" class="tranco-ok" data-act="toggle" data-id="${t.id}" aria-label="Concluir" title="Feita!">✓</button><button type="button" class="tranco-t" data-act="edit-task" data-id="${t.id}">${esc(clean(t.text).replace(/^\s*(↳|>)\s*/, '').slice(0, 42))}</button></span>`).join('')}${list.length > 8 ? `<small class="meta">+${list.length - 8}</small>` : ''}</span></div>`;
}
/** v10.7 (pedido do dono: "4 TRAPAIADO, 4 CUSTOSO, 5 FEI no dia… queria que acontecesse algo, o PRIMO falar da horda"): com 5+ TREM no dia
 *  vira uma HORDA. O PRIMO comenta e o ⚔ ENFRENTAR A HORDA passa um por um (feita, amanhã, abrir); limpou a horda = bônus 1x por dia. */
const HORDA_MIN = 5;
const HORDA_FALA = (n, t3) => (t3 >= 3 ? `Sô, ${n} TREM no dia e ${t3} já TRAPAIADO. Isso é uma HORDA! Bora um de cada vez que a gente vence.` : n >= 10 ? `${n} TREM?! Tá parecendo procissão. Pega o menor primeiro, que o resto desanima.` : `Uai, juntou ${n} TREM pra hoje. Uma horda pequena: dá pra enfrentar numa sentada.`);
const hordaList = (td) => { const { timed, loose, tucked } = dayItems(td); return [...timed, ...loose, ...tucked].map((t) => ({ t, n: tremLevel(t, td) })).filter((x) => x.n).sort((a, b) => b.n - a.n || (a.t.due || '').localeCompare(b.t.due || '')).map((x) => x.t); };
let horda = null;
export function openHorda() {
  const td = today(), list = hordaList(td);
  if (!list.length) return;
  horda = horda?.d === td ? horda : { d: td, start: list.length, skip: [] };
  const t = list.find((x) => !horda.skip.includes(x.id)) || list[0], n = tremLevel(t, td), feitos = Math.max(0, horda.start - list.length);
  openModal(`<div class="horda-m"><h2>⚔ A HORDA DE TREM <small class="meta">${feitos} de ${horda.start} resolvidos</small></h2>
    <div class="horda-bar"><i style="width:${Math.round((feitos / horda.start) * 100)}%"></i></div>
    <div class="horda-card">${fig('trem-' + n, 2, 'horda-trem', NOMES['trem-' + n])}<div><b>${esc(NOMES['trem-' + n] || 'TREM')}</b><p class="horda-t"${podre(t, td)}>${esc(clean(t.text).replace(/^\s*(↳|>)\s*/, ''))}</p><small class="meta">${t.due ? `prazo ${fmtDM(t.due)}${podreTip(t, td)}` : 'sem prazo'}${t.rs ? ` · adiada ${t.rs}x` : ''}</small></div></div>
    <div class="actions"><button type="button" class="btn good" data-act="horda-do" data-k="feita" data-id="${t.id}">✓ FEITA</button><button type="button" class="btn" data-act="horda-do" data-k="amanha" data-id="${t.id}">→ AMANHÃ</button><button type="button" class="btn" data-act="horda-do" data-k="abrir" data-id="${t.id}">ABRIR</button><button type="button" class="btn ghost" data-act="horda-do" data-k="pular" data-id="${t.id}">PULAR</button><button type="button" class="btn" data-close>PARAR</button></div></div>`);
}
async function hordaDo(d) {
  const td = today();
  if (d.k === 'abrir') { closeModal(); window.__editTask?.(d.id); return; }
  if (d.k === 'pular') horda?.skip.push(d.id);
  if (d.k === 'feita') { A.setStatus(d.id, 'done'); sfx('ready'); }
  if (d.k === 'amanha') { closeModal(); if (!(await viaDias(d.id, td, addDays(td, 1))) && !(await setDue(d.id, addDays(td, 1)))) return; }
  const left = hordaList(td);
  if (!left.length) { closeModal(); const r = A.hordaVencida(horda?.start || 0); horda = null; if (r?.xp) { toast(`⚔ <b>HORDA VENCIDA!</b> Nenhum TREM sobrou no dia. +${r.xp} XP`, 'gold'); sfx('level'); } window.__render?.(); return; }
  if (horda && left.every((x) => horda.skip.includes(x.id))) horda.skip = [];
  window.__render?.(); openHorda();
}
export function diaCard(ui, shut = false) {
  const zoom = ls.get(SEM_KEY); // v10.15 B) SEMANA · v10.16 MÊS e ANO (o zoom da AGENDA: ANO → MÊS → SEMANA → DIA)
  if (zoom === '1') return semCard(ui, shut);
  if (zoom === 'mes') return mesCard(ui, shut, picked);
  if (zoom === 'ano') return anoCard(ui, shut, picked);
  const td = today(), d = addDays(td, ui.agDay || 0), r = S.core.routine, plan = r?.plans?.[Math.min(r.active ?? 0, (r.plans?.length || 1) - 1)];
  const hours = r?.hours?.length ? r.hours : ['07', '08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22'];
  const wd = WD[weekday(d)], { timed, loose, tucked, rits, ritsAt, kids, blkKids, blocks, blocksAt } = dayItems(d), kOpen = kidsOpen();
  const now = new Date(), nowM = now.getHours() * 60 + now.getMinutes();
  const slotOf = (hm) => [...hours].reverse().find((h) => toMin(h) <= toMin(hm)) || hours[0];
  // v10.15 D) DURAÇÃO DE VERDADE (pedido do dono, ideia do Google Agenda): as horas SEGUIDAS depois da principal viram UM bloco comprido
  // (nome em cima com "10:00–17:00", uma faixa contínua embaixo; v10.24: × na última hora encurta). Horas soltas (não seguidas) continuam como cópia ↻.
  const runOf = (main, extra) => { const i0 = hours.indexOf(slotOf(main)), set = new Set((extra || []).map(hhmm)), run = []; for (let i = i0 + 1; i0 >= 0 && i < hours.length && set.has(hhmm(hours[i])); i++) run.push(hours[i]); return run; };
  const endOf = (main, run) => toHM(toMin(hhmm(run.length ? run[run.length - 1] : slotOf(main))) + 60);
  const runs = new Map(), bySlot = {};
  for (const t of timed) { const run = runOf(hourOf(t), repHoras(t)), rs = new Set(run.map(hhmm)); runs.set(t.id, run); (bySlot[slotOf(hourOf(t))] ||= []).push(t);
    run.forEach((h, i) => (bySlot[h] ||= []).push({ cont: h, t, last: i === run.length - 1 })); for (const h of repHoras(t)) if (!rs.has(hhmm(h))) (bySlot[slotOf(h)] ||= []).push({ rep: h, t }); }
  for (const r of ritsAt) { const ex = (r.horas || []).filter((x) => x !== r.at), run = runOf(r.at, ex), rs = new Set(run.map(hhmm)); runs.set('r:' + r.id, run); (bySlot[slotOf(r.at)] ||= []).push({ rit: r });
    run.forEach((h, i) => (bySlot[h] ||= []).push({ cont: h, rit: r, last: i === run.length - 1 })); for (const h of ex) if (!rs.has(hhmm(h))) (bySlot[slotOf(h)] ||= []).push({ rit: r, rep: h }); } // v10.13: ritual em várias horas
  for (const b of blocksAt) (bySlot[slotOf(b.at)] ||= []).push({ blk: b });
  const gev = camHidden().has('gcal') ? { timed: [], allDay: [] } : gEventos(d); // v13.0: eventos do Google Agenda (só pra ver)
  for (const e of gev.timed) (bySlot[slotOf(e.h)] ||= []).push({ g: e });
  const cur = d === td ? [...hours].reverse().find((h) => toMin(h) <= nowM) : null;
  // v9.1: tarefas E rituais funcionam igual: tocar abre (PC) ou escolhe (celular), arrastar muda a hora
  // v10.10: os passos ↳ moram dentro do cartão da mãe (▸ N passos, toque abre); passo cuja mãe não é do dia mostra "de: MÃE"
  const mae = (t) => { const o = origemOf(t); return o.short ? `<small class="dia-mae">${esc(o.short)}</small>` : ''; };
  const origTip = (t) => { const o = origemOf(t); return o.full ? `\n📍 ${esc(o.full)}` : ''; };
  const blkChip = (b, solto) => `<span class="dia-fam ${solto ? 'solto-f' : ''}"${solto ? ` style="--r:${(seed(b.id) % 7) - 3}deg"` : ''}><button type="button" class="dia-t dia-drag blk ${solto ? 'solto' : ''} ${picked === 'b:' + b.id ? 'picked' : ''}" data-act="dia-pick" data-blk="${b.id}" data-full="${esc(R.blockName(b))}" data-color="${b.color || ''}" title="Bloco ${esc(winName(b))} › ${esc(R.blockName(b))}${b.due ? ` · prazo ${fmtDM(b.due)}` : ''}: toque pra abrir · arraste pra uma hora, pra bagunça ou pra AMANHÃ">${b.at && !solto ? `<b>${esc(b.at)}</b> ` : ''}◆ ${esc(R.blockName(b).slice(0, 40))}${b.due && b.due < td ? ' <small class="dia-mae">atrasado</small>' : `<small class="dia-mae">${esc(winName(b))}</small>`}</button>${(b.dias || []).includes(d) && !(b.due && (d === td ? b.due <= d : b.due === d)) ? `<button type="button" class="dia-x" data-act="dia-blk-del" data-id="${b.id}" data-d="${d}" aria-label="Tirar do dia" title="Tirar este bloco deste dia">×</button>` : ''}${blkFolder(b)}</span>`;
  const blkFolder = (b) => { const ks = blkKids[b.id] || []; // v10.14 BLOCO VIRA PASTA: o mesmo "▸ N" dos passos
    return passosHtml({ open: kOpen.has(b.id), tog: { act: 'dia-kids', id: b.id, what: 'as tarefas deste bloco' }, count: `${ks.length} tarefa${ks.length > 1 ? 's' : ''}`,
      items: ks.map((k) => ({ check: `data-act="toggle" data-id="${k.id}"`, open: `data-act="edit-task" data-id="${k.id}"`, pick: `data-act="dia-pick" data-id="${k.id}"`, hour: hourOf(k), text: clean(k.text).replace(/^\s*(↳|>)\s*/, '').slice(0, 50), full: clean(k.text).replace(/^\s*(↳|>)\s*/, '') })) }); };
  const kidsHtml = (t) => { const ks = kids[t.id]; if (!ks?.length) return ''; // v10.14: o mesmo desenho de passos do ritual e do bloco (passosHtml)
    return passosHtml({ open: kOpen.has(t.id), tog: { act: 'dia-kids', id: t.id, what: 'os passos desta tarefa' }, count: `${ks.length} passo${ks.length > 1 ? 's' : ''}`,
      items: ks.map((k) => ({ check: `data-act="toggle" data-id="${k.id}"`, open: `data-act="edit-task" data-id="${k.id}"`, pick: `data-act="dia-pick" data-id="${k.id}"`, hour: hourOf(k), text: clean(k.text).replace(/^\s*(↳|>)\s*/, '').slice(0, 50), full: clean(k.text).replace(/^\s*(↳|>)\s*/, '') })) }); };
  const contChip = (c) => { const isR = !!c.rit, id = isR ? c.rit.id : c.t.id, main = isR ? c.rit.at : hourOf(c.t), run = runs.get(isR ? 'r:' + id : id) || [];
    return `<span class="dia-fam cont ${c.last ? 'end' : ''}"><button type="button" class="dia-t dia-cont ${isR ? 'rit' : ''}" data-full="${esc(isR ? c.rit.name : clean(c.t.text))}" ${isR ? `data-act="jump-rit" data-id="${id}"` : `data-act="edit-task" data-id="${id}"`} data-color="${isR ? '' : R.colorOfTask(S, c.t) || ''}" title="Continua (de ${esc(main)} até ${endOf(main, run)}). Pra durar mais: ＋ e toque nas horas · pra durar menos: × na última hora">${isR ? '🔁 ' + esc(c.rit.name) : nomeMk(c.t)}${c.last ? ` <small>até ${endOf(main, run)}</small>` : ''}</button>${c.last ? `<button type="button" class="dia-x" data-act="dia-cont-del" ${isR ? `data-rit="${id}"` : `data-id="${id}"`} data-h="${esc(c.cont)}" aria-label="Tirar esta hora" title="Tirar esta hora (dura 1 hora a menos)">×</button>` : ''}</span>`; };
  // v10.18 (pedido do dono: "horas picadas, um pouco cedo e um pouco de tarde"): ＋ e depois tocar em outras horas (no celular também; Alt + arrastar continua no PC)
  const plusBtn = (k) => { const on = picked === (k.startsWith('r:') ? 'rrep:' + k.slice(2) : 'rep:' + k); return `<button type="button" class="dia-plus ${on ? 'on' : ''}" data-act="dia-plus" data-k="${esc(k)}" aria-label="${on ? 'Parar de pôr em outras horas' : 'Pôr em outra hora também'}" title="${on ? 'Pronto: toque pra parar' : 'Horas picadas: toque aqui e depois em outras horas (um pouco cedo, um pouco de tarde)'}">${on ? '✓' : '＋'}</button>`; };
  const runLbl = (k, main) => { const run = runs.get(k) || []; return run.length ? `${esc(main)}–${endOf(main, run)}` : esc(main); };
  const chip = (t) => (t.g ? `<span class="dia-fam">${gChip(t.g)}</span>` : t.cont ? contChip(t) : t.blk ? blkChip(t.blk, false) : t.rit && t.rep ? `<span class="dia-fam"><button class="dia-t dia-drag rit rep" data-act="dia-pick" data-rit="${t.rit.id}" data-full="${esc(t.rit.name)}" data-rep="${esc(t.rep)}" title="Continua aqui (o mesmo ritual). Arraste pra outra hora; pra bagunça tira desta hora"><b>${esc(t.rep)}</b> ↻ 🔁 ${esc(t.rit.name)}</button><button type="button" class="dia-x" data-act="dia-rep-del" data-rit="${t.rit.id}" data-h="${esc(t.rep)}" aria-label="Tirar desta hora" title="Tirar desta hora">×</button></span>`
    : t.rit ? `<span class="dia-fam"><button class="dia-t dia-drag rit ${picked === 'r:' + t.rit.id ? 'picked' : ''}" data-act="dia-pick" data-rit="${t.rit.id}" data-full="${esc(t.rit.name)}" title="Ritual: toque pra ir até ele · arraste pra outra hora ou de volta pra bagunça"><b>${runLbl('r:' + t.rit.id, t.rit.at)}</b> 🔁 ${esc(t.rit.name)}${ritMk(t.rit)}</button>${plusBtn('r:' + t.rit.id)}${ritSteps(t.rit)}</span>`
    : t.rep ? `<span class="dia-fam"><button class="dia-t dia-drag rep" data-act="dia-pick" data-id="${t.t.id}" data-full="${esc(clean(t.t.text))}" data-rep="${esc(t.rep)}" data-color="${R.colorOfTask(S, t.t) || ''}" title="Continua aqui (mesma tarefa). Arraste pra outra hora; pra bagunça tira desta hora"><b>${esc(t.rep)}</b> ↻ ${nomeMk(t.t)}</button><button type="button" class="dia-x" data-act="dia-rep-del" data-id="${t.t.id}" data-h="${esc(t.rep)}" aria-label="Tirar desta hora" title="Tirar desta hora">×</button></span>`
    : `<span class="dia-fam"><button class="dia-t dia-drag ${picked === t.id || picked === 'rep:' + t.id ? 'picked' : ''}" data-act="dia-pick" data-id="${t.id}" data-full="${esc(clean(t.text))}" data-color="${R.colorOfTask(S, t) || ''}"${podre(t, td)} title="Toque pra abrir · arraste pra outra hora, pra AMANHÃ, pra FEITA ou de volta pra bagunça${podreTip(t, td)}${origTip(t)}"><b>${runLbl(t.id, hourOf(t))}</b> ${nomeMk(t)}${mae(t)}</button>${plusBtn(t.id)}${kidsHtml(t)}</span>`);
  // v10.15 C) LINHA DO AGORA (ideia do Google Agenda): uma linha atravessando a hora atual, na altura dos minutos (anda sozinha, agoraTick)
  const agoraLine = () => { const i = hours.indexOf(cur), a0 = toMin(hhmm(cur)), a1 = i >= 0 && hours[i + 1] ? toMin(hhmm(hours[i + 1])) : a0 + 60; return `<i class="dia-agora" data-agora="${a0}|${a1}" style="--p:${Math.min(1, Math.max(0, (nowM - a0) / Math.max(1, a1 - a0))).toFixed(3)}" aria-hidden="true"><b>${toHM(nowM)}</b></i>`; };
  // v11.5 (pedido do dono): o relógio do corpo nas horas: onde começa cada fase aparece o nome e o que combina com ela
  const neuroH = R.neuroOn(S, 'clock'); let faseAnt = '';
  const faseTag = (h) => { if (!neuroH) return ''; const k = R.faseAt(S, h); if (k === faseAnt) return ''; faseAnt = k; const f = R.PHASES[k]; return `<span class="dia-fase" data-fase="${k}" title="${esc(f.name)}: ${esc(f.tip)}">${f.icon} ${esc(f.name)} · <i>${esc(R.FASE_BOM[k])}</i></span>`; };
  const rotOff = camHidden().has('rot'), rows = hours.map((h) => { const rot = rotOff ? '' : plan?.grid?.[`${wd}|${h}`] || '', items = bySlot[h] || [], past = d < td || (d === td && cur && toMin(h) < toMin(cur));
    return `<div class="dia-h ${h === cur ? 'now' : ''} ${past ? 'past' : ''} ${items.length ? 'has' : ''}" data-dia-h="${esc(h)}" ${neuroH ? `data-fase="${R.faseAt(S, h)}"` : ''}><span class="dia-hh">${esc(h)}${String(h).includes(':') ? '' : 'h'}</span>${faseTag(h)}<span class="dia-rot" style="${rot ? tone(rot) : ''}" title="${esc(rot)}" data-full="${esc(rot)}">${esc(rot)}</span><span class="dia-ts">${items.map(chip).join('')}</span>${h === cur ? agoraLine() : ''}</div>`; }).join('');
  // a bagunça: posição e inclinação "aleatórias" mas fixas por tarefa (não pulam a cada redesenho)
  const mess = loose.map((t, i) => { const k = seed(t.id), rot = (k % 9) - 4, dx = (k >> 4) % 9, dy = (k >> 9) % 7;
    return `<span class="dia-fam solto-f" style="--r:${rot}deg;--dx:${i % 2 ? dx : -dx}px;--dy:${dy}px"><button class="dia-t dia-drag solto ${picked === t.id ? 'picked' : ''}" data-act="dia-pick" data-id="${t.id}" data-full="${esc(clean(t.text))}" data-color="${R.colorOfTask(S, t) || ''}"${podre(t, td)} title="Arraste até uma hora (no celular: toque aqui e depois na hora)${podreTip(t, td)}${origTip(t)}">${nomeMk(t)}${mae(t)}</button>${kidsHtml(t)}</span>`; }).join('');
  const blocksH = `<div class="dia-blocos">${blocks.map((b) => blkChip(b, true)).join('')}<button type="button" class="btn sm ghost dia-blk-add" data-act="dia-blk-pick" data-d="${d}" title="Trazer um bloco inteiro pra este dia (ex.: FACHADA pra hoje). Depois arraste ele pra uma hora">◆ ＋ BLOCO</button><button type="button" class="btn sm ghost dia-blk-add" data-act="dia-task-pick" data-d="${d}" title="Trazer uma tarefa que já existe pra este dia (o prazo dela não muda)">☐ ＋ TAREFA</button></div>`;
  const ritsH = rits.map((x) => `<span class="dia-fam solto-f" style="--r:${(seed(x.id) % 7) - 3}deg"><button class="dia-t dia-drag rit solto ${picked === 'r:' + x.id ? 'picked' : ''}" data-act="dia-pick" data-rit="${x.id}" data-full="${esc(x.name)}" title="Ritual do dia: arraste até uma hora (no celular: toque e depois na hora)">🔁 ${esc(x.name)}${ritMk(x)}</button>${ritSteps(x)}</span>`).join('');
  const lv = [...timed, ...loose, ...tucked].map((t) => tremLevel(t, td)).filter(Boolean);
  const nT = [1, 2, 3].map((n) => lv.filter((x) => x === n).length);
  // v10.13 (pedido do dono): cada TREM é uma tarefa: passar o mouse mostra QUAL é e de onde vem; tocar abre ela
  // v13.1 (pedido do dono: "os trens mais espaçados, com uma leve descrição: qual o nome do TREM e por que ele está ali"): cartãozinho por TREM
  const TREM_NM = ['', 'FEI', 'CUSTOSO', 'TRAPAIADO'];
  const tremPor = (t, n) => (t.due && t.due < td ? `atrasada há ${diffDays(t.due, td)} dia${diffDays(t.due, td) > 1 ? 's' : ''}` : t.rs ? `adiada ${t.rs}x${n === 3 ? ': virou bagunça' : ''}` : n === 1 ? 'tem prazo: ainda dá tempo' : 'já foi adiada');
  // v13.2 (pedido do dono): o TREM tem o tamanho do nível (FEI pequeno · CUSTOSO médio · TRAPAIADO grande), o cartão diz de onde vem
  // e a legenda vem em linhas (nome · 📍 de onde · por quê). Embaixo, os TREM de AMANHÃ, com a data, pra adiantar.
  const tremCard = ({ t, n }, i, dd) => { const nome = clean(t.text).replace(/^\s*(↳|>)\s*/, ''), o = origemOf(t), por = dd ? (t.at ? `amanhã às ${t.at}` : 'pra amanhã') + (t.rs ? ` · adiada ${t.rs}x` : '') : tremPor(t, n);
    return `<button type="button" class="trem-c" data-n="${n}" data-act="edit-task" data-id="${t.id}" title="${esc(NOMES['trem-' + n])}: ${esc(nome.slice(0, 90))}${o.full ? `\n📍 ${esc(o.full)}` : ''}\n⏰ ${esc(por)}"><span class="trem-fig">${fig('trem-' + n, (i % 3) + 1, 'dia-trem', '')}</span><span class="trem-i"><b>TREM ${TREM_NM[n]}</b><span class="trem-t" data-full="${esc(nome)}">${esc(nome)}</span><small>${esc(por)}</small>${o.short ? `<small class="trem-de" data-full="${esc(o.full)}">${esc(o.short)}</small>` : ''}</span></button>`; };
  const trens0 = [...timed, ...loose, ...tucked].map((t) => ({ t, n: tremLevel(t, td) })).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 8).map((x, i) => tremCard(x, i));
  const trens = trens0.slice(0, 4).join('') + (trens0.length > 4 ? `<details class="trem-mais"><summary class="btn sm ghost">+ ${trens0.length - 4} TREM</summary><div class="trem-cards">${trens0.slice(4).join('')}</div></details>` : '');
  const am = addDays(d, 1), hj = new Set([...timed, ...loose, ...tucked].map((t) => t.id)), amI = dayItems(am);
  const amL = [...amI.timed, ...amI.loose, ...amI.tucked].filter((t) => !hj.has(t.id)).map((t) => ({ t, n: Math.max(1, tremLevel(t, td)) })).sort((a, b) => b.n - a.n || (a.t.at || '99').localeCompare(b.t.at || '99'));
  const amH = amL.length ? `<details class="trem-amanha" ${ls.get('gamify-ui:trem-am') === '1' ? 'open' : ''} data-ls="gamify-ui:trem-am"><summary><b>🌙 AMANHÃ · ${WD[weekday(am)].toUpperCase()} ${fmtDM(am)}</b><small class="meta">${amL.length} pra adiantar</small></summary><div class="dia-trens trem-cards am">${amL.slice(0, 6).map((x, i) => tremCard(x, i, am)).join('')}</div>${amL.length > 6 ? `<small class="meta">+ ${amL.length - 6} no dia de amanhã (◄ ► lá em cima)</small>` : ''}</details>` : '';
  const resumo = [nT[2] && `${nT[2]} TRAPAIADO`, nT[1] && `${nT[1]} CUSTOSO`, nT[0] && `${nT[0]} FEI`].filter(Boolean).join(' · ');
  const nTot = nT[0] + nT[1] + nT[2], hordaH = d === td && nTot >= HORDA_MIN ? `<div class="horda">${fig('primo', 4, 'horda-primo', 'PRIMO', true)}<p class="horda-say">${esc(HORDA_FALA(nTot, nT[2]))}</p><button type="button" class="btn sm pri" data-act="horda">⚔ ENFRENTAR A HORDA</button></div>` : '';
  const nav = `<!--agnav--><div class="row dia-nav"><button class="btn sm" data-act="ag-dia" data-dir="-1" aria-label="Dia anterior">◄</button><span class="meta dia-n"><b>${dayName(d)}</b> ${fmtDM(d)}</span><button class="btn sm" data-act="ag-dia" data-dir="1" aria-label="Próximo dia">►</button>${ui.agDay ? '<button class="btn sm ghost" data-act="ag-dia" data-dir="0">HOJE</button>' : ''}<span class="grow"></span>${semToggle(false)}</div><!--/agnav-->`;
  // v10: faixa de resumo do dia (feitas, a próxima com hora, o SAPO) + 📸 COMPARTILHAR (PNG pro WhatsApp)
  const feitasD = S.quests.tasks.filter((t) => t.st === 'done' && t.doneAt === d).length, totD = feitasD + timed.length + loose.length + tucked.length;
  const nowHM = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const prox = d === td ? [...timed.map((t) => ({ h: hourOf(t), txt: clean(t.text) })), ...ritsAt.map((r) => ({ h: r.at, txt: '🔁 ' + r.name }))].filter((x) => toMin(x.h) >= toMin(nowHM)).sort((a, b) => toMin(a.h) - toMin(b.h))[0] : null;
  const sapoD = [...timed, ...loose, ...tucked].find((t) => t.prio);
  // v10.14 TETO DO DIA + DIA DE RESPIRO (pedido do dono: "me sinto sobrecarregado")
  const carga = d === td ? R.hojeCarga(S, td).length : 0, teto = R.tetoOf(S), over = d === td && carga > teto && R.neuroOn(S, 'cheio');
  const tetoH = d === td ? `<span class="dia-teto ${over ? 'over' : ''}" title="Teto do dia: quantas coisas cabem no seu dia (AJUSTES). Passou, dá pra mandar o excesso pra amanhã sem custo">🌿 ${carga}/${teto}</span>${over ? `<button type="button" class="btn sm" data-act="cheio" title="Escolher o que vai pra amanhã, sem custo">ALIVIAR ${carga - teto}</button>` : ''}${R.respiroOk(S, td) && R.respiroList(S, td).length ? '<button type="button" class="btn sm ghost" data-act="respiro" title="1 vez por semana: tudo que não é 🐸 nem ⭐ vai pra amanhã, sem custo">🌬<span class="m-hide"> RESPIRO</span></button>' : ''}` : '';
  const top = `<div class="dia-top"><div class="dia-prog" title="Feitas hoje: ${feitasD} de ${totD} (as do MEU DIA deste dia). A barra verde enche conforme você conclui"><b>✓ ${feitasD}/${totD}</b><small class="dia-prog-l">feitas</small><span class="dia-bar"><i style="width:${totD ? Math.round((feitasD / totD) * 100) : 0}%"></i></span></div>${prox ? `<span class="dia-prox">⏭ <b>${esc(prox.h)}</b> ${esc(prox.txt.slice(0, 40))}</span>` : ''}${sapoD ? `<span class="dia-sapo">🐸 ${esc(clean(sapoD.text).replace(/[⭐🛡💰]/g, '').slice(0, 36))}</span>` : ''}${tetoH}<button type="button" class="btn sm" data-act="dia-png" data-d="${d}" title="Gera uma imagem do dia pra mandar no WhatsApp (no PC, baixa o arquivo)">📸<span class="m-hide"> COMPARTILHAR</span></button></div>`;
  const gTodo = gev.allDay.length ? `<div class="gcal-dia">${gev.allDay.map((e) => gChip(e, 'gcal-todo')).join('')}</div>` : '';
  const body = `${nav}${top}${gTodo}${d === td && neuroH ? neuroLinha() : ''}${camBar([d])}${d === td ? trancoHtml(td) : ''}<div class="dia-wrap"><div class="dia-grid rot-look">${rows}</div>
    <aside class="dia-mess" data-dia-mess="1">${habMini(d)}<header><b>🧺 BAGUNÇA DO DIA</b><small class="meta">${loose.length + rits.length ? `${loose.length + rits.length} sem horário: arraste pra uma hora${picked ? ' · <b>agora toque na hora (ou em AMANHÃ / FEITA)</b>' : ''}` : 'tudo encaixado. Trem bão!'}</small></header>
      <form class="addline" data-form="dia-add" data-d="${d}" autocomplete="off"><input class="inp" name="text" placeholder="+ o que fazer ${dayName(d) === 'HOJE' ? 'hoje' : 'nesse dia'}" aria-label="Nova tarefa nesse dia"></form>
      <div class="dia-zones"><span class="dia-zone" data-dia-zone="amanha" data-act="dia-zone" data-z="amanha" title="Solte aqui (ou toque, no celular) pra passar pro dia seguinte">→ ${d === td ? 'AMANHÃ' : 'DIA SEGUINTE'}</span><span class="dia-zone sem" data-dia-zone="sem" data-act="dia-zone" data-z="sem" title="Solte aqui pra adiar SEM DATA (custa como adiar e pede o 1º passo)">⏸ SEM DATA</span><span class="dia-zone ok" data-dia-zone="feita" data-act="dia-zone" data-z="feita" title="Solte aqui pra marcar como feita">✓ FEITA</span></div>
      ${blocksH}<div class="mess-pile">${mess}${ritsH}</div>
      ${trens ? `<div class="dia-trens-h"><b>🚂 OS TREM DO DIA</b><small class="meta">${resumo}</small></div><div class="dia-trens trem-cards" title="Quanto mais vezes remarcado, mais feio (FEI · CUSTOSO 1-2 · TRAPAIADO 3+ ou atrasada)">${trens}</div>` : ''}${amH}${hordaH}${semanaCards()}</aside></div>`;
  return vitrine({ k: 'c:agenda:meu-dia', v: 'meu-dia', title: `🗓 MEU DIA · ${dayName(d)} ${fmtDM(d)}`, sub: `${timed.length} com hora · ${loose.length} na bagunça${rits.length ? ` · ${rits.length} ritual(is)` : ''}`, topo: `assets/topo/rotina-${lightNow() === 'noite' ? 'noite' : 'dia'}.webp`, host: anfDoDia(1), shut, body });
}

// ───── v10.15 B) VISÃO DA SEMANA (ideia do Google Agenda) + F) CAMADAS ─────
const semToggle = (sem) => viewToggle(sem ? '1' : '0');
/** chips das camadas que existem nesses dias (as escondidas aparecem apagadas, pra poder ligar de volta) */
function camBar(days) {
  const hid = camHidden(), ks = new Set();
  for (const d of days) { const it = dayItems(d, true); [...it.timed, ...it.loose, ...it.tucked].forEach((t) => ks.add(camOf(t))); [...it.blocks, ...it.blocksAt].forEach((b) => ks.add(camOfB(b))); if (it.rits.length || it.ritsAt.length) ks.add('rit'); }
  if (S.core.routine?.plans?.length) ks.add('rot');
  if (gcalOn() && days.some((d) => { const g = gEventos(d); return g.timed.length || g.allDay.length; })) ks.add('gcal'); // v13.0
  hid.forEach((k) => ks.add(k));
  if (ks.size < 2) return '';
  const order = [...ks].sort((a, b) => (a === 'gcal') - (b === 'gcal') || (a === 'rot') - (b === 'rot') || (a === 'rit') - (b === 'rit') || camName(a).localeCompare(camName(b)));
  return `<div class="cam-bar" role="group" aria-label="Camadas: o que aparece"><small class="meta">CAMADAS</small>${order.map((k) => `<button type="button" class="cam ${hid.has(k) ? 'off' : ''}" data-act="dia-cam" data-k="${esc(k)}" aria-pressed="${!hid.has(k)}" title="${hid.has(k) ? 'Escondida: toque pra mostrar' : 'Toque pra esconder'} ${esc(camName(k))}">${hid.has(k) ? '◌' : '●'} ${esc(camName(k))}</button>`).join('')}</div>`;
}
function semCard(ui, shut) {
  const td = today(), d = addDays(td, ui.agDay || 0), ws = calStart(d), days = [...Array(7)].map((_, i) => addDays(ws, i)), r = S.core.routine, plan = r?.plans?.[Math.min(r.active ?? 0, (r.plans?.length || 1) - 1)];
  const hours = r?.hours?.length ? r.hours : ['07', '08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22'];
  const slotOf = (hm) => [...hours].reverse().find((h) => toMin(h) <= toMin(hm)) || hours[0];
  const now = new Date(), nowM = now.getHours() * 60 + now.getMinutes(), cur = [...hours].reverse().find((h) => toMin(h) <= nowM), rotOff = camHidden().has('rot');
  const cells = {}, head = [], origTip = (t) => { const o = origemOf(t); return o.full ? `\n📍 ${esc(o.full)}` : ''; };
  const put = (day, h, html) => ((cells[day + '|' + slotOf(h)] ||= []).push(html));
  for (const day of days) {
    const it = day < td ? { timed: [], loose: [], tucked: [], rits: [], ritsAt: [], blocks: [], blocksAt: [] } : dayItems(day), pk = (k) => (picked === k ? 'picked' : ''); // dia que passou: vazio (as atrasadas moram em HOJE)
    for (const t of it.timed) {
      put(day, hourOf(t), `<button type="button" class="sem-t dia-drag ${pk(t.id)}" data-act="dia-pick" data-id="${t.id}" data-full="${esc(clean(t.text))}" data-sem-from="${day}" data-color="${R.colorOfTask(S, t) || ''}"${podre(t, td)} title="${esc(clean(t.text))}${origTip(t)} · arraste pra outro dia ou hora"><b>${esc(hourOf(t))}</b> ${nomeMk(t)}</button>`);
      for (const h of repHoras(t)) put(day, h, `<button type="button" class="sem-t cont" data-act="edit-task" data-id="${t.id}" data-full="${esc(clean(t.text))}" data-color="${R.colorOfTask(S, t) || ''}" title="Continua: ${esc(clean(t.text))}">┆ ${esc(clean(t.text).slice(0, 18))}</button>`);
    }
    for (const x of it.ritsAt) { put(day, x.at, `<button type="button" class="sem-t dia-drag rit ${pk('r:' + x.id)}" data-act="dia-pick" data-rit="${x.id}" data-full="${esc(x.name)}" data-sem-from="${day}" title="Ritual: ${esc(x.name)}"><b>${esc(x.at)}</b> 🔁 ${esc(x.name)}</button>`); for (const h of (x.horas || []).filter((y) => y !== x.at)) put(day, h, `<button type="button" class="sem-t cont rit" data-act="jump-rit" data-id="${x.id}" data-full="${esc(x.name)}" title="Continua: ${esc(x.name)}">┆ 🔁 ${esc(x.name.slice(0, 16))}</button>`); }
    if (day >= td && !camHidden().has('gcal')) { const g = gEventos(day); for (const e of g.timed) put(day, e.h, gChip(e, 'sem-t')); for (const e of g.allDay) put(day, hours[0], gChip(e, 'sem-t')); } // v13.0: Google Agenda
    for (const b of it.blocksAt) put(day, b.at, `<button type="button" class="sem-t dia-drag blk ${pk('b:' + b.id)}" data-act="dia-pick" data-blk="${b.id}" data-full="${esc(R.blockName(b))}" data-sem-from="${day}" data-color="${b.color || ''}" title="Bloco ${esc(R.blockName(b))}"><b>${esc(b.at)}</b> ◆ ${esc(R.blockName(b).slice(0, 30))}</button>`);
    const solto = it.loose.length + it.rits.length + it.blocks.length + it.tucked.length;
    head.push(`<button type="button" class="sem-hd ${day === td ? 'hoje' : ''} ${day < td ? 'past' : ''}" data-act="sem-dia" data-n="${diffDays(td, day)}" title="Abrir este dia${solto ? ` · ${solto} sem horário na bagunça` : ''}"><b>${esc(DOW[weekday(day)] || '')}</b> ${fmtDM(day)}${day <= td ? habIcons(day) : ''}${solto ? `<small>🧺 ${solto}</small>` : ''}</button>`);
  }
  const grid = `<div class="sem-scroll"><div class="sem-grid"><span class="sem-corner"></span>${head.join('')}${hours.map((h) => `<span class="sem-hh">${esc(h)}${String(h).includes(':') ? '' : 'h'}</span>${days.map((day) => { const rot = rotOff ? '' : plan?.grid?.[`${WD[weekday(day)]}|${h}`] || '', now = day === td && h === cur;
    return `<div class="sem-c ${day < td || (day === td && cur && toMin(h) < toMin(cur)) ? 'past' : ''} ${now ? 'now' : ''} ${day === td ? 'hoje' : ''}" data-sem-d="${day}" data-sem-h="${esc(h)}"${rot ? ` style="${tone(rot)}" title="${esc(rot)}"` : ''}>${rot ? `<small class="sem-rot" data-full="${esc(rot)}">${esc(rot.slice(0, 22))}</small>` : ''}${(cells[day + '|' + h] || []).join('')}</div>`; }).join('')}`).join('')}</div></div>`;
  const nav = `<!--agnav--><div class="row dia-nav"><button class="btn sm" data-act="ag-dia" data-dir="-7" aria-label="Semana anterior">◄</button><span class="meta dia-n"><b>SEMANA</b> ${fmtDM(days[0])} a ${fmtDM(days[6])}</span><button class="btn sm" data-act="ag-dia" data-dir="7" aria-label="Próxima semana">►</button>${ui.agDay ? '<button class="btn sm ghost" data-act="ag-dia" data-dir="0">HOJE</button>' : ''}<span class="grow"></span>${semToggle(true)}</div><!--/agnav-->`;
  const tip = `<p class="meta sem-tip">${picked ? '<b>Agora toque num dia e numa hora.</b>' : coarse() ? 'Toque numa tarefa e depois num quadrinho pra mudar o dia ou a hora. Toque no dia lá em cima pra abrir ele.' : 'Arraste uma tarefa pra outro dia ou hora. Clique no dia lá em cima pra abrir ele (e a bagunça 🧺 sem horário).'}</p>`;
  const body = `${nav}${semanaCards(true)}${camBar(days.some((x) => x >= td) ? days.filter((x) => x >= td) : days)}${tip}${grid}`;
  return vitrine({ k: 'c:agenda:meu-dia', v: 'meu-dia', title: `📆 MINHA SEMANA · ${fmtDM(days[0])} a ${fmtDM(days[6])}`, sub: '7 dias lado a lado', topo: `assets/topo/rotina-${lightNow() === 'noite' ? 'noite' : 'dia'}.webp`, host: anfDoDia(2), shut, body });
}
/** soltar numa casinha da SEMANA: mesmo dia = só a hora; outro dia = prazo novo (o caminho único setDue) com a hora junto */
let pickedFrom = null;
async function semDrop(key, from, day, h) {
  picked = null; pickedFrom = null;
  const td = today(), at = hhmm(h);
  if (day < td) { toast('Esse dia já passou. Escolha hoje ou depois.'); window.__render?.(); return; }
  if (!from || from === day) { placeAt(key, h); return; }
  if (key.startsWith('b:')) {
    const b = S.quests.blocks.find((x) => x.id === key.slice(2)); if (!b) return;
    const viaDia = (b.dias || []).includes(from) && !(b.due && (from === td ? b.due <= from : b.due === from));
    A.updateBlock(b.id, viaDia ? { dias: [...new Set([...b.dias.filter((x) => x !== from), day])].sort(), at } : { due: day, at });
    sfx('drop'); toast(`◆ Bloco → ${fmtDM(day)} às ${at}.`); window.__render?.(); return;
  }
  if (key.startsWith('r:')) { const id = key.slice(2); A.planRitual(id, day); A.setRitualAt(id, at); sfx('drop'); toast(`🔁 Ritual → ${fmtDM(day)} às ${at}.`); window.__render?.(); return; }
  const t = S.quests.tasks.find((x) => x.id === key); if (!t) return;
  const viaDias = (t.dias || []).includes(from) && !(t.due && (from === td ? t.due <= from : t.due === from));
  const extra = { at }; if (t.horas?.length && hourOf(t)) extra.horas = shiftHoras(t.horas, hourOf(t), at); // a duração vai junto (o time box o setDue resolve)
  if (viaDias) { A.updateTask(key, { dias: [...new Set([...t.dias.filter((x) => x !== from), day])].sort(), ...extra }); sfx('drop'); toast(`📅 Trabalhar nela ${fmtDM(day)} às ${at} (o prazo continua o mesmo).`); window.__render?.(); return; }
  if (await setDue(key, day, { extra })) toast(`🗓 → ${fmtDM(day)} às ${at}.`);
  window.__render?.();
}

/** v12.1 (pedido do dono): trazer uma TAREFA que já existe pro dia, sem mexer no prazo (entra em t.dias) */
function openTaskPick(d) {
  const td = today(), inDay = (t) => (t.dias || []).includes(d) || (t.due && (d === td ? t.due <= d : t.due === d));
  const list = S.quests.tasks.filter((t) => R.isOpen(t) && !inDay(t)).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  const ond = (t) => { const b = t.block && S.quests.blocks.find((x) => x.id === t.block); return b ? R.blockName(b) : ''; };
  const m = openModal(`${quem('rosemia', 0, sorte(['Qual delas entra no dia? O prazo dela não muda, só aparece aqui.', 'Puxa pra cá o que você quer fazer nesse dia.']))}<h2>☐ Trazer uma tarefa pro dia <small class="meta">${dayName(d)} ${fmtDM(d)}</small></h2>
    <input class="inp" data-task-q placeholder="buscar tarefa…" aria-label="Buscar tarefa" style="margin:0 0 8px">
    <div class="list blk-pick">${list.slice(0, 300).map((t) => `<button type="button" class="li blk-pick-i" data-act="dia-task-add" data-id="${t.id}" data-d="${d}" data-q="${esc((clean(t.text) + ' ' + ond(t)).toLowerCase())}" data-color="${R.colorOfTask(S, t) || ''}"><span class="lt">${esc(clean(t.text))}<small>${esc(ond(t))}${t.due ? ` · prazo ${fmtDM(t.due)}` : ' · sem prazo'}</small></span></button>`).join('') || '<div class="empty">nenhuma tarefa aberta fora deste dia.</div>'}</div>
    <div class="actions"><button class="btn" data-close>FECHAR</button></div>`, { wide: true });
  m?.querySelector('[data-task-q]')?.addEventListener('input', (e) => { const q = e.target.value.trim().toLowerCase(); m.querySelectorAll('.blk-pick-i').forEach((x) => { x.hidden = !!q && !x.dataset.q.includes(q); }); });
}
/** v12.1 (pedido do dono): os hábitos de HOJE numa telinha no canto do MEU DIA (embaixo dos TREM). Tocar = feito; tocar de novo = desfaz. */
/** v12.2 (pedido do dono): os HÁBITOS aparecem todo dia no MEU DIA (dias que passaram também); ◄ ONTEM mostra e marca os de ontem */
let habOntem = false;
function habMini(dia) {
  const td = today(); if (dia > td) return '';
  const d = dia === td && habOntem ? addDays(td, -1) : dia, m = S.marks.days[d]?.h || {}, hs = S.core.habits || [];
  if (!hs.length) return '';
  const feitos = hs.filter((h) => m[h.id] === 'x').length;
  const tg = dia === td ? `<button type="button" class="btn sm ghost hab-ontem" data-act="hab-ontem" title="${habOntem ? 'Voltar pros de hoje' : 'Ver e marcar os hábitos de ontem'}">${habOntem ? 'HOJE ►' : '◄ ONTEM'}</button>` : '';
  return `<div class="dia-habs" aria-label="Hábitos de ${d === td ? 'hoje' : fmtDM(d)}"><header><b>🌱 HÁBITOS${d !== td ? ` <small class="meta">${d === addDays(td, -1) ? 'ONTEM' : fmtDM(d)}</small>` : ''}</b><small class="meta">${feitos}/${hs.length}</small>${tg}</header><div class="dia-habs-l">${hs.map((h) => { const v = m[h.id] || ''; return `<button type="button" class="dia-hab ${v === 'x' ? 'ok' : v === '-' ? 'folga' : ''}" data-act="hab-set" data-d="${d}" data-h="${h.id}" data-v="${v === 'x' ? '' : 'x'}" title="${esc(h.name)}: ${v === 'x' ? 'feito (toque pra desfazer)' : v === '-' ? 'folga (toque = fiz)' : 'toque quando fizer'}"><span>${h.icon}</span><small>${esc(h.name)}</small></button>`; }).join('')}</div></div>`;
}
/** v12.2: os hábitos FEITOS no dia, só os ícones (cabeçalho da SEMANA) */
const habIcons = (d) => { const m = S.marks.days[d]?.h || {}, hs = (S.core.habits || []).filter((h) => m[h.id] === 'x'); return hs.length ? `<span class="sem-habs" title="Hábitos feitos: ${esc(hs.map((h) => h.name).join(', '))}">${hs.map((h) => h.icon).join('')}</span>` : ''; };
/** v10.13: escolher um bloco pra trazer pro dia (com busca) */
function openBlkPick(d) {
  const td = today(), list = S.quests.blocks.filter((b) => b.st !== 'done' && b.group !== 'bs' && b.title !== A.AVULSAS && !(b.dias || []).includes(d) && !(b.due && (d === td ? b.due <= d : b.due === d))) // os que já estão no dia (pelo prazo) não aparecem.sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || winName(a).localeCompare(winName(b)));
  const m = openModal(`${quem('boi-nilton', 1, sorte(['Bloco inteiro no dia? Bão. Obra boa é a que tem dia marcado.', 'Escolhe o bloco que hoje a gente levanta parede.']))}<h2>◆ Trazer um bloco pro dia <small class="meta">${dayName(d)} ${fmtDM(d)}</small></h2>
    <input class="inp" data-blk-q placeholder="buscar bloco…" aria-label="Buscar bloco" style="margin:0 0 8px">
    <div class="list blk-pick">${list.map((b) => `<button type="button" class="li blk-pick-i" data-act="dia-blk-add" data-id="${b.id}" data-d="${d}" data-q="${esc((R.blockName(b) + ' ' + winName(b)).toLowerCase())}" data-color="${b.color || ''}"><span class="lt">◆ ${esc(R.blockName(b))}<small>${esc(winName(b))}${b.due ? ` · prazo ${fmtDM(b.due)}` : ''}</small></span></button>`).join('') || '<div class="empty">nenhum bloco aberto.</div>'}</div>
    <div class="actions"><button class="btn" data-close>FECHAR</button></div>`, { wide: true });
  m?.querySelector('[data-blk-q]')?.addEventListener('input', (e) => { const q = e.target.value.trim().toLowerCase(); m.querySelectorAll('.blk-pick-i').forEach((x) => { x.hidden = !!q && !x.dataset.q.includes(q); }); });
}
const hhmm = (h) => (h ? (String(h).includes(':') ? String(h).padStart(5, '0') : String(h).padStart(2, '0') + ':00') : '');
const toHM = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
/** v10.15 D: mudou a hora principal = as horas a mais andam junto (a duração não quebra) */
const shiftHoras = (hs, from, to) => { const dl = toMin(to) - toMin(from); return [...new Set((hs || []).map((h) => toMin(h) + dl).filter((m) => m >= 0 && m < 1440).map(toHM))].filter((h) => h !== to).sort((a, b) => toMin(a) - toMin(b)); };
/** v9.1: soltar numa zona: AMANHÃ (o caminho único de remarcar) ou FEITA. key = id da tarefa ou 'r:<id>' do ritual */
/** v11.2: zona presa embaixo, vinda do DIA: as mesmas regras das zonas do cartão (CANCELAR usa o menuzinho da SEMANA) */
function zonaDia(key, z) { if (z === 'cancel') agDo(key, 'cancel', null); else dropZone(key, z); }
async function dropZone(key, z) {
  picked = null; pickedDia = false; agZonas(false);
  const ui = window.__ui || {}, d = addDays(today(), ui.agDay || 0), nx = addDays(d, 1);
  if (key.startsWith('b:')) { blkZone(key.slice(2), d, z, nx); window.__render?.(); return; }
  if (key.startsWith('r:') && z === 'sem') { toast('Ritual não fica sem data: ele repete sozinho. Use → AMANHÃ.'); window.__render?.(); return; }
  if (key.startsWith('r:')) { const id = key.slice(2); if (z === 'feita') { A.ritualDone(id); sfx('ready'); } else { A.planRitual(id, nx); sfx('drop'); toast(`📅 Ritual pro dia ${fmtDM(nx)}.`); } window.__render?.(); return; }
  if (z === 'feita') { window.__soConcluir = Date.now(); A.setStatus(key, 'done'); window.__render?.(); return; }
  if (await viaDias(key, d, z === 'sem' ? null : nx)) { window.__render?.(); return; }
  if (z === 'sem') { if (await setDue(key, '')) toast('⏸ Ficou sem data.'); window.__render?.(); return; }
  await setDue(key, nx); window.__render?.();
}
/** v11.2 (pedido do dono: "arrasto pra FEITA e aparece janela em vez de só concluir"): bloco solto em FEITA conclui tudo dele direto
 *  (um commit só, o ↩ desfaz). Só abre a janela se o bloco não tiver nenhuma tarefa aberta (aí não tem o que concluir por aqui). */
function blkFeito(id) {
  const n = S.quests.tasks.filter((t) => t.block === id && R.isOpen(t)).length;
  if (!n) { ACTS?.['edit-block']?.({ id }); return; }
  window.__soConcluir = Date.now(); A.doneAll(id); sfx('ready');
}
/** v10.13: bloco solto numa zona do MEU DIA. AMANHÃ: se ele veio por ◆ ＋ BLOCO passa o dia; se veio pelo prazo, empurra o prazo do bloco.
 *  FEITA conclui o bloco inteiro direto (blkFeito). SEM DATA tira do dia (ou do prazo). */
function blkZone(id, d, z, nx) {
  const b = S.quests.blocks.find((x) => x.id === id); if (!b) return;
  if (z === 'feita') { blkFeito(id); return; }
  const viaDia = (b.dias || []).includes(d) && !(b.due && (d === today() ? b.due <= d : b.due === d));
  if (viaDia) { let ds = b.dias.filter((x) => x !== d); if (z === 'amanha' && !ds.includes(nx)) ds = [...ds, nx].sort(); A.updateBlock(id, { dias: ds.length ? ds : undefined }); sfx('drop'); toast(z === 'amanha' ? `◆ Bloco pro dia ${fmtDM(nx)}.` : '◆ Bloco saiu deste dia.'); return; }
  A.updateBlock(id, { due: z === 'amanha' ? nx : null }); sfx('drop'); toast(z === 'amanha' ? `◆ Prazo do bloco → ${fmtDM(nx)}.` : '◆ Bloco ficou sem prazo.');
}
/** v10.13 (bug do dono: "as de vários dias não somem do MEU DIA quando remarco pra amanhã"): se a tarefa só está neste dia
 *  por 📅 APARECE NO MEU DIA EM (o prazo é outro dia), → AMANHÃ muda só o dia de trabalho (não mexe no prazo nem cobra);
 *  ⏸ SEM DATA tira ela deste dia. Devolve true se resolveu aqui. */
async function viaDias(id, d, nx) {
  const t = S.quests.tasks.find((x) => x.id === id), td = today();
  if (!t || !(t.dias || []).includes(d) || (t.due && (d === td ? t.due <= d : t.due === d))) return false;
  let ds = t.dias.filter((x) => x !== d);
  if (nx && (!t.due || nx < t.due) && !ds.includes(nx)) ds = [...ds, nx].sort();
  A.updateTask(id, { dias: ds.length ? ds : undefined }); sfx('drop');
  toast(nx && (!t.due || nx < t.due) ? `📅 Fica pro dia ${fmtDM(nx)} (o prazo continua ${t.due ? fmtDM(t.due) : 'sem data'}).` : '📅 Saiu deste dia (o prazo continua o mesmo).');
  return true;
}
/** encaixa a tarefa (ou o ritual, 'r:<id>') numa hora (ou tira a hora, h = '') */
function placeAt(id, h, rep = null) {
  pickedDia = false; agZonas(false); // v11.2
  const at = hhmm(h) || undefined;
  // v10.10: horas a mais (a tarefa CONTINUA ali). rep = a hora a mais que está sendo arrastada (ou 'novo', pelo ⧉)
  if (!id.startsWith('r:') && (id.startsWith('rep:') || rep)) { // v10.18: ritual não entra aqui (o Alt + arrastar de ritual caía aqui e não fazia nada)
    const tid = id.replace(/^rep:/, ''), t = S.quests.tasks.find((x) => x.id === tid); if (!t) return;
    let hs = (t.horas || []).filter((x) => x !== rep);
    if (at && at !== hourOf(t) && !hs.includes(at)) hs = [...hs, at].sort((a, b) => toMin(a) - toMin(b));
    A.updateTask(tid, { horas: hs }); sfx('tab');
    if (!rep && at) toast(`⧉ Copiada: ela também ocupa ${at}.`);
    else toast(at ? `↻ Agora continua às ${at}.` : '🧺 Tirada daquela hora.');
    window.__render?.(); return;
  }
  if (id.startsWith('b:')) { A.updateBlock(id.slice(2), { at: at || undefined }); picked = null; sfx('tab'); toast(at ? `◆ Bloco às ${at}.` : '🧺 Bloco voltou pra bagunça.'); window.__render?.(); return; }
  if (id.startsWith('r:') && rep) { // v10.13: hora a mais do ritual (ele CONTINUA ali)
    const r = (S.core.rituals || []).find((x) => x.id === id.slice(2)); if (!r) return;
    let hs = (r.horas || []).filter((x) => x !== rep); if (at && at !== r.at && !hs.includes(at)) hs = [...hs, at];
    A.setRitualHoras(r.id, hs); sfx('tab'); toast(at ? (rep === 'novo' ? `⧉ O ritual também ocupa ${at}.` : `↻ Agora continua às ${at}.`) : '🧺 Tirado daquela hora.'); window.__render?.(); return;
  }
  if (id.startsWith('r:')) { const rr = (S.core.rituals || []).find((x) => x.id === id.slice(2)); const nh = at && rr?.at && rr.horas?.length ? shiftHoras(rr.horas, rr.at, at) : null; A.setRitualAt(id.slice(2), at || ''); if (nh) A.setRitualHoras(rr.id, nh); picked = null; sfx('tab'); toast(at ? `🕐 Ritual às ${at} (todo dia que ele cair).` : '🧺 Ritual voltou pra bagunça.'); window.__render?.(); return; }
  const t = S.quests.tasks.find((x) => x.id === id); if (!t) return;
  const patch = { at }; if (t.box) patch.box = { ...t.box, at: at || '' }; // v10.8: mudar a hora no MEU DIA muda o time box junto
  if (!at && t.horas?.length) patch.horas = []; // sem hora principal, as horas a mais saem também
  else if (at && t.horas?.length && hourOf(t)) patch.horas = shiftHoras(t.horas, hourOf(t), at); // v10.15: a duração vai junto
  else if (at && t.horas?.includes(at)) patch.horas = t.horas.filter((x) => x !== at);
  const r = A.updateTask(id, patch); picked = null;
  if (r?.error) { toast(esc(r.error), 'bad'); sfx('error'); } else { sfx('tab'); toast(at ? `🕐 Encaixada às ${at}.` : '🧺 Voltou pra bagunça (sem horário).'); }
  window.__render?.();
}
// v10.11 (pedido do dono): no PC, Ctrl+C com o mouse em cima de uma tarefa do MEU DIA e Ctrl+V com o mouse em cima de uma hora = ela também ocupa aquela hora
let clip = null;
function onClip(e) {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
  const k = String(e.key).toLowerCase(); if (k !== 'c' && k !== 'v') return;
  const sel = getSelection?.(); if (modalOpen() || document.activeElement?.matches?.('input, textarea, select, [contenteditable]') || (sel && !sel.isCollapsed && !sel.anchorNode?.parentElement?.closest?.('.dia-wrap'))) return; // texto selecionado FORA do MEU DIA: deixa o Ctrl+C normal
  if (k === 'c') { const el = document.querySelector('.dia-t[data-id]:hover'); const t = el && S.quests.tasks.find((x) => x.id === el.dataset.id); if (!t) return; e.preventDefault(); clip = t.id; sfx('pick'); toast(`📋 Copiada: "${esc(clean(t.text).slice(0, 40))}". Passe o mouse numa hora e aperte Ctrl+V.`); return; }
  if (!clip) return;
  const row = document.querySelector('.dia-grid [data-dia-h]:hover'); if (!row) return;
  const t = S.quests.tasks.find((x) => x.id === clip); if (!t || !R.isOpen(t)) { clip = null; return; }
  e.preventDefault(); placeAt(hourOf(t) ? 'rep:' + clip : clip, row.dataset.diaH);
}
// arrastar com o mouse (no celular: tocar e depois tocar na hora; o dedo continua rolando a tela normalmente)
let drag = null, pickedDia = false; // pickedDia: a tarefa foi escolhida (toque) no DIA, não na SEMANA/MÊS
// v9.4 (sugestão 13): no celular, SEGURAR o dedo meio segundo "pega" a tarefa (vibra) e aí dá pra arrastar até a hora ou a zona
/** o clique que vem logo depois de soltar não pode abrir a tarefa; se ele não vier, a trava sai sozinha (antes ficava presa e comia o próximo clique) */
function eatClick() { const f = (c) => { c.stopPropagation(); c.preventDefault(); removeEventListener('click', f, true); }; addEventListener('click', f, true); setTimeout(() => removeEventListener('click', f, true), 350); }
// v10.24 (pedido do dono): a alça ⇣ de puxar saiu; a duração se faz pelo ＋ HORAS PICADAS (horas seguidas viram faixa) e pelo × da última hora
function onDown(e) {
  const el = e.target.closest?.('.dia-drag'); if (!el || (e.pointerType === 'mouse' && e.button !== 0)) return;
  drag = { el, id: el.dataset.id || (el.dataset.rit ? 'r:' + el.dataset.rit : 'b:' + el.dataset.blk), rep: el.dataset.rep || null, x: e.clientX, y: e.clientY, on: false, touch: e.pointerType !== 'mouse', armed: e.pointerType === 'mouse', ag: inAg(el) };
  if (drag.touch) { const d = drag; d.timer = setTimeout(() => { if (drag === d) { d.armed = true; el.classList.add('armed'); try { navigator.vibrate?.(15); } catch { /* */ } } }, 450); }
}
// pegou: a tela não rola enquanto arrasta. v13.0: o ouvinte que bloqueia mora só nos cartões que se arrastam (antes era na página
// toda e o celular esperava o JavaScript a cada toque antes de rolar)
{ const segura = (e) => { if (drag?.armed && drag.touch) e.preventDefault(); };
  const liga = () => document.querySelectorAll('.dia-drag:not([data-tm])').forEach((el) => { el.dataset.tm = '1'; el.addEventListener('touchmove', segura, { passive: false }); });
  new MutationObserver(liga).observe(document.body, { childList: true, subtree: true }); liga(); }
addEventListener('pointercancel', () => { if (!drag) return; clearTimeout(drag.timer); bordaFim(drag); const d = drag; drag = null; d.el.classList.remove('armed', 'dragging'); if (d.on) { arrastoOff(); d.ghost?.remove(); agZonas(false); document.querySelectorAll('.over').forEach((x) => x.classList.remove('over')); } }); // v10.23: cancelado pelo navegador: nada fica preso na tela
function onMove(e) {
  if (!drag) return;
  if (drag.touch && !drag.armed) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) { clearTimeout(drag.timer); drag = null; } return; } // mexeu antes: é rolagem
  if (!drag.on) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return; drag.on = true; arrastoOn(); drag.ghost = drag.el.cloneNode(true); drag.ghost.classList.add('dia-ghost'); { const r = drag.el.getBoundingClientRect(); drag.ghost.style.width = Math.min(r.width, 260) + 'px'; drag.ghost.style.height = Math.min(r.height, 120) + 'px'; } document.body.appendChild(drag.ghost); /* v10.19 (pedido do dono): a sombra tem o tamanho do cartão (solta no body, ela esticava até a borda da tela) */ drag.el.classList.add('dragging'); closeAgMenu(); agZonas(true); } /* v11.2: no DIA também (as zonas do cartão ficavam lá em cima, fora da tela no celular) */
  drag.ghost.classList.toggle('copy', !!e.altKey && !drag.id.startsWith('b:')); // v10.11: Alt = copiar pra outra hora
  drag.ghost.style.left = e.clientX + 8 + 'px'; drag.ghost.style.top = e.clientY + 8 + 'px';
  document.querySelectorAll('.dia-h.over,.dia-mess.over,.dia-zone.over,.sem-c.over,[data-cal-drop].over,.ag-z.over').forEach((x) => x.classList.remove('over'));
  document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.ag-z,[data-cal-drop],.dia-zone,.dia-h,.dia-mess,.sem-c')?.classList.add('over');
  if (e.clientY < 80) scrollBy(0, -14); else if (e.clientY > innerHeight - 60) scrollBy(0, 14); // perto da borda, a tela rola
  bordaVira(e);
}
/** v13.1 (pedido do dono: "arrastar a tarefa até a borda da tela e a semana ir voltando, como numa planilha do Excel"):
 *  na SEMANA, no MÊS e no ANO, segurar o que está sendo arrastado na borda esquerda/direita da tela vira a página
 *  (semana, mês ou ano) depois de 0,6 s, e continua virando enquanto segurar. Soltar num dia da página nova vale normalmente. */
const BORDA = 44, BORDA_MS = 600, BORDA_DE_NOVO = 900;
function bordaVira(e) {
  if (!drag?.on || !drag.ag) return;
  const lado = e.clientX < BORDA ? -1 : e.clientX > innerWidth - BORDA ? 1 : 0;
  if (lado !== drag.bLado) { clearTimeout(drag.bT); drag.bLado = lado; document.body.classList.toggle('borda-esq', lado < 0); document.body.classList.toggle('borda-dir', lado > 0); if (lado) { const d = drag; d.bT = setTimeout(() => virar(d), BORDA_MS); } }
}
function virar(d) {
  if (drag !== d || !d.bLado) return;
  const ui = window.__ui; if (!ui) return;
  const v = ls.get('gamify-ui:dia-sem') || '0';
  if (v === '1') ui.agDay = (ui.agDay || 0) + 7 * d.bLado;
  else if (v === 'mes' || v === 'ano') { const a = addDays(today(), ui.agDay || 0), m = R.addMes(a.slice(0, 7), (v === 'ano' ? 12 : 1) * d.bLado); ui.agDay = diffDays(today(), R.diaNoMes(a, m)); }
  else return;
  sfx('tab'); try { navigator.vibrate?.(10); } catch { /* */ }
  const a = window.__arrastando; window.__arrastando = 0; window.__renderDepois = false; window.__render?.(); window.__arrastando = a; // redesenha AGORA (no meio do arrasto o redesenho normal espera)
  d.bT = setTimeout(() => virar(d), BORDA_DE_NOVO);
}
const bordaFim = (d) => { if (!d) return; clearTimeout(d.bT); document.body.classList.remove('borda-esq', 'borda-dir'); };
function onUp(e) {
  const d = drag; drag = null; if (d) { clearTimeout(d.timer); d.el.classList.remove('armed'); bordaFim(d); } if (!d?.on) return;
  arrastoOff(); d.ghost.remove(); d.el.classList.remove('dragging'); document.querySelectorAll('.dia-h.over,.dia-mess.over,.dia-zone.over,.sem-c.over,[data-cal-drop].over').forEach((x) => x.classList.remove('over'));
  const tgt = document.elementFromPoint(e.clientX, e.clientY), cell = tgt?.closest?.('[data-sem-d]'), cal = tgt?.closest?.('[data-cal-drop]'), az = tgt?.closest?.('[data-ag-zone]');
  agZonas(false);
  if (az) { eatClick(); if (d.ag || inAg(d.el)) agDo(d.id, az.dataset.agZone, d.el.dataset.semFrom || null); else zonaDia(d.id, az.dataset.agZone); return; } // v10.23: zonas da SEMANA/MÊS/ANO
  if (cal) { eatClick(); calDrop(d.id, d.el.dataset.semFrom || null, { kind: cal.dataset.calDrop, d: cal.dataset.d, m: cal.dataset.m }); return; } // v10.16 MÊS/ANO
  if (cell) { eatClick(); semDrop(d.id, d.el.dataset.semFrom || null, cell.dataset.semD, cell.dataset.semH); return; } // v10.15: SEMANA
  const row = tgt?.closest?.('[data-dia-h]'), mess = tgt?.closest?.('[data-dia-mess]'), zone = tgt?.closest?.('[data-dia-zone]');
  // o clique que vem depois de soltar não pode abrir a tarefa
  eatClick();
  // v10.11 (pedido do dono): arrastar com ALT = copia pra outra hora (a tarefa continua onde estava e também ocupa a nova)
  if (e.altKey && row && d.id.startsWith('r:')) { const r = (S.core.rituals || []).find((x) => x.id === d.id.slice(2)); if (r?.at) { placeAt(d.id, row.dataset.diaH, 'novo'); return; } }
  if (e.altKey && row && !d.id.startsWith('r:') && !d.id.startsWith('b:')) { const t = S.quests.tasks.find((x) => x.id === d.id); if (t && hourOf(t)) { placeAt('rep:' + d.id, row.dataset.diaH); return; } }
  if (d.rep) { if (row) placeAt(d.id, row.dataset.diaH, d.rep); else if (mess) placeAt(d.id, '', d.rep); else if (zone) dropZone(d.id, zone.dataset.diaZone); return; }
  if (zone) dropZone(d.id, zone.dataset.diaZone); else if (row) placeAt(d.id, row.dataset.diaH); else if (mess) placeAt(d.id, '');
}

// ───── v10.23 (pedido do dono): SEMANA, MÊS e ANO com o mesmo manuseio do MEU DIA ─────
// Tocar num TREM abre um menuzinho (✓ CONCLUIR · ✕ CANCELAR · → AMANHÃ · +7 · 📅 OUTRO DIA · ⏸ SEM DATA · ✋ MOVER · ABRIR);
// arrastar mostra as zonas (✓ FEITA · → AMANHÃ · ⏸ SEM DATA · ✕ CANCELAR) presas embaixo da tela. Tudo passa pelos caminhos de sempre (setDue cobra como adiar).
const inAg = (el) => !!el?.closest?.('.sem-scroll, .cal-wrap');
const agKey = (k) => { const isB = k.startsWith('b:'), isR = k.startsWith('r:'), id = isB || isR ? k.slice(2) : k;
  const x = isB ? S.quests.blocks.find((b) => b.id === id) : isR ? (S.core.rituals || []).find((r) => r.id === id) : S.quests.tasks.find((t) => t.id === id);
  return { isB, isR, id, x, pl: !!x && !isR && R.isPlano(S, x), name: !x ? '' : isB ? R.blockName(x) : isR ? x.name : clean(x.text) }; };
const isDia = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '');
let agPop = null;
function closeAgMenu() { agPop?.remove(); agPop = null; }
function openAgMenu(el, key, from) {
  closeAgMenu();
  const { isB, isR, x, pl, name } = agKey(key); if (!x) return;
  const td = today(), tm = addDays(td, 1), mais7 = addDays(isDia(from) && from > td ? from : td, 7), boss = isB && x.group === 'bs';
  const b = (k, t, tip, cls = '') => `<button type="button" class="btn sm ${cls}" data-agm="${k}" title="${esc(tip)}">${t}</button>`;
  const pop = document.createElement('div'); pop.className = 'ag-menu etq'; pop.setAttribute('role', 'menu');
  pop.innerHTML = `<b class="ag-m-t" data-full="${esc(name)}">${isB ? '◆ ' : isR ? '🔁 ' : ''}${esc(name.slice(0, 60))}</b>
    <div class="ag-m-row">${b('feita', '✓ CONCLUIR', isB ? 'Conclui o bloco inteiro (o ↩ desfaz)' : 'Marcar como feita', 'good')}${isR || boss ? '' : b('cancel', '✕ CANCELAR', isB ? 'Cancelar o bloco inteiro (as tarefas abertas também)' : 'Cancelar: não vale mais (sem castigo)', 'danger')}</div>
    <small class="meta">${pl ? '🌱 plano: dar um dia é de graça' : isR ? '🔁 remarcar o ritual' : '📅 remarcar (adiar cobra como sempre)'}</small>
    <div class="ag-m-row">${b('amanha', '→ AMANHÃ', 'Para ' + fmtDM(tm))}${b('mais7', '+7', 'Para ' + fmtDM(mais7))}<label class="ag-m-dia"><input class="inp" type="date" data-agm-dia min="${td}" value="" placeholder="outro dia" aria-label="Outro dia"></label>${pl || isR ? '' : b('sem', '⏸ SEM DATA', 'Tirar o prazo (conta como adiar)')}</div>
    <div class="ag-m-row">${coarse() ? b('mover', '✋ MOVER', 'Depois toque no dia (ou na hora) de destino', 'ghost') : ''}${b('abrir', 'ABRIR', 'Abrir a janela', 'ghost')}</div>`;
  document.body.appendChild(pop); agPop = pop; window.__deaccent?.(pop);
  const r = el.getBoundingClientRect(), w = Math.min(320, innerWidth - 16); pop.style.width = w + 'px';
  const left = Math.max(8, Math.min(r.left, innerWidth - w - 8)), below = r.bottom + 6, h = pop.offsetHeight;
  pop.style.left = left + 'px'; pop.style.top = (below + h > innerHeight - 8 && r.top - h - 6 > 8 ? r.top - h - 6 : Math.min(below, innerHeight - h - 8)) + 'px';
  pop.addEventListener('click', (e) => { const bt = e.target.closest('[data-agm]'); if (!bt) return; e.stopPropagation(); e.preventDefault(); const k = bt.dataset.agm; closeAgMenu(); agDo(key, k, from); });
  pop.addEventListener('change', (e) => { if (e.target.matches('[data-agm-dia]') && e.target.value) { const v = e.target.value; closeAgMenu(); agDo(key, 'dia', from, v); } });
  sfx('tab');
}
addEventListener('pointerdown', (e) => { if (agPop && !agPop.contains(e.target) && !e.target.closest?.('.gx-pop')) closeAgMenu(); }, true);
addEventListener('keydown', (e) => { if (agPop && e.key === 'Escape' && !document.querySelector('.gx-pop')) { e.stopImmediatePropagation(); closeAgMenu(); } }, true);
addEventListener('hashchange', () => { closeAgMenu(); if (picked) { picked = null; pickedFrom = null; } agZonas(false); });
/** remarcar pra um dia (o caminho de cada tipo); devolve true se mudou */
async function agDia(key, from, day) {
  const td = today(), { isB, isR, id, x, pl, name } = agKey(key); if (!x) return false;
  if (day < td) { toast('Esse dia já passou. Escolha hoje ou depois.'); return false; }
  if (isR) { A.planRitual(id, day); toast(`🔁 Ritual → ${fmtDM(day)}.`); return true; }
  if (pl) { A.planoToDia(isB ? 'b' : 't', id, day); toast(`🌱 ${esc(name.slice(0, 40))} → ${fmtDM(day)} (virou compromisso, de graça).`); return true; }
  const viaD = isDia(from) && (x.dias || []).includes(from) && !(x.due && (from === td ? x.due <= from : x.due === from)); // está no dia só por 📅 APARECE NO MEU DIA EM: troca o dia de trabalho, não o prazo
  if (viaD) { const ds = [...new Set([...x.dias.filter((v) => v !== from), day])].sort(); if (isB) A.updateBlock(id, { dias: ds }); else A.updateTask(id, { dias: ds }); toast(`📅 Trabalhar nele ${fmtDM(day)} (o prazo continua o mesmo).`); return true; }
  if (isB) { A.updateBlock(id, { due: day }); toast(`◆ ${esc(name.slice(0, 40))} → ${fmtDM(day)}.`); return true; }
  if (x.due === day) return false;
  const ok = await setDue(id, day); if (ok) toast(`📌 → ${fmtDM(day)}.`); return ok;
}
async function agDo(key, k, from, v) {
  const { isB, isR, id, x, name } = agKey(key); if (!x) return;
  picked = null; pickedFrom = null; pickedDia = false; agZonas(false);
  const td = today(), done = () => { sfx('drop'); window.__render?.(); };
  if (k === 'abrir') { if (isB) ACTS?.['edit-block']?.({ id }); else if (isR) ACTS?.['jump-rit']?.({ id }); else ACTS?.['edit-task']?.({ id }); return; }
  if (k === 'mover') { picked = key; pickedFrom = from || null; agZonas(true); toast('✋ Agora toque no dia (ou na hora) de destino, ou numa zona lá embaixo.'); window.__render?.(); return; }
  if (k === 'feita') { if (isB) { blkFeito(id); window.__render?.(); return; } if (isR) A.ritualDone(id); else { window.__soConcluir = Date.now(); A.setStatus(id, 'done'); } sfx('ready'); window.__render?.(); return; }
  if (k === 'cancel') {
    if (isR) return;
    if (isB) { if (x.group === 'bs') { toast('BOSS não se cancela: abra ele pra mudar.'); return; } if (!(await ask('✕ Cancelar o bloco inteiro?', `"${name.slice(0, 60)}": as tarefas abertas dele também saem (sem castigo).`, 'CANCELAR BLOCO', true, quem('boi-nilton', 1, 'Obra parada de vez? Então a gente desmonta o andaime.'), 'VOLTAR'))) return; A.cancelBlock(id); toast('✕ Bloco cancelado.'); return done(); }
    A.setStatus(id, 'cancel'); toast('✕ Cancelada. Não vale mais, sem castigo.'); return done();
  }
  if (k === 'sem') {
    if (isB) { const viaD = isDia(from) && (x.dias || []).includes(from); A.updateBlock(id, viaD ? { dias: x.dias.filter((d) => d !== from) } : { due: null }); toast(viaD ? '◆ Saiu deste dia.' : '◆ Bloco ficou sem prazo.'); return done(); }
    if (isDia(from) && (await viaDias(id, from, null))) return done();
    if (await setDue(id, '')) toast('⏸ Ficou sem data.'); return done();
  }
  const day = k === 'amanha' ? addDays(td, 1) : k === 'mais7' ? addDays(isDia(from) && from > td ? from : td, 7) : v;
  if (day && (await agDia(key, from, day))) return done();
  window.__render?.();
}
/** as zonas presas embaixo da tela (aparecem enquanto arrasta, ou com um TREM escolhido no celular) */
function agZonas(on) {
  let bar = document.getElementById('ag-zonas');
  if (!on) { bar?.remove(); return; }
  if (bar) return;
  bar = document.createElement('div'); bar.id = 'ag-zonas'; bar.className = 'ag-zonas';
  bar.innerHTML = [['feita', '✓ FEITA'], ['amanha', '→ AMANHÃ'], ['sem', '⏸ SEM DATA'], ['cancel', '✕ CANCELAR']].map(([z, t]) => `<div class="ag-z" data-ag-zone="${z}" role="button" tabindex="0">${t}</div>`).join('');
  document.body.appendChild(bar);
}

// ───── 🌙 PLANEJAR AMANHÃ: o que vai pra amanhã, com horário, e o que sobrou de hoje ─────
/** botõezinhos de marcador (🐸 SAPO, ⭐ CHATA…) que ligam/desligam na hora */
// v9.7/v9.9 REVISÃO DA NOITE SEM CULPA: os SAPOS (🐸 prioridade) de hoje que não saíram ganham "o que travou?" com 4 saídas. Quem se perdoa procrastina menos (Wohl 2010).
const PERDAO = ['Acontece, sô. Amanhã começa pelo passo pequeno.', 'Não saiu hoje? A gente costura amanhã. Sem drama.', 'Travar é normal. O importante é saber onde travou.'];
function travouHtml() {
  const td = today(), tm = addDays(td, 1), left = R.openTasks(S).filter((t) => t.prio && t.st !== 'wait' && t.due && t.due <= td);
  if (!left.length) return '';
  return `<div class="travou"><h3 class="px" style="font-size:8px;margin:0 0 6px">🐸 O QUE TRAVOU HOJE?</h3><p class="meta" style="margin:0 0 6px">${esc(PERDAO[new Date().getDate() % PERDAO.length])}</p>
    ${left.map((t) => `<div class="li trav-row"><div class="lt">${esc(clean(t.text))}</div><span class="row trav-acts">
      <button class="btn sm" data-act="trav-grande" data-id="${t.id}" title="Quebrar em passos pequenos">🧩 GRANDE DEMAIS</button>
      <button class="btn sm" data-act="trav-tempo" data-id="${t.id}" data-d="${tm}" title="Vai pra amanhã">⏳ FALTOU TEMPO</button>
      <button class="btn sm" data-act="trav-alguem" data-id="${t.id}" title="Vira AGUARDANDO">🙋 DEPENDO DE ALGUÉM</button>
      <button class="btn sm ghost" data-act="trav-nao" data-id="${t.id}" title="Tudo bem: fica onde está">🤷 NÃO QUIS</button></span></div>`).join('')}</div>`;
}
function planHtml() {
  const td = today(), tm = addDays(td, 1), items = R.openTasks(S).filter((t) => t.due === tm && t.st !== 'wait').sort((a, b) => (hourOf(a) || '99').localeCompare(hourOf(b) || '99'));
  const left = R.openTasks(S).filter((t) => t.due && t.due <= td && t.st !== 'wait');
  // v9.4 (sugestão 11): RESUMO DA NOITE: o que você fez hoje, o que sobrou, e empurrar tudo que sobrou de uma vez
  const feitas = S.quests.tasks.filter((t) => t.st === 'done' && t.doneAt === td), xpHoje = R.idx(S).xpByDay[td] || 0;
  const resumo = `<div class="noite-res"><b>✓ Hoje: ${feitas.length} feita${feitas.length === 1 ? '' : 's'} · +${xpHoje} XP</b>${feitas.length ? `<small>${feitas.slice(0, 5).map((t) => esc(clean(t.text))).join(' · ')}${feitas.length > 5 ? ' …' : ''}</small>` : '<small>Amanhã é outro jogo.</small>'}</div>`;
  return `<div class="planos">${resumo}${travouHtml()}${quem('rosemia', 1, sorte(['As cartas querem saber: o que vem amanhã? Dá um horário pro que importa.', 'Amanhã a gente vê? Não. Amanhã a gente PLANEJA hoje.']))}<h2>🌙 planejar amanhã <small class="meta">${DOW[weekday(tm)]} ${fmtDM(tm)}</small></h2>
    <p class="meta" style="margin:0 0 8px">Dê um horário pro que importa: amanhã cedo é só seguir o MEU DIA na AGENDA.</p>
    <p class="meta" style="margin:0 0 6px">🐸 Marque o <b>SAPO</b> (a que importa: o PRIMO cobra ela primeiro) e o que é ⭐ chata (vale x2).</p>
    <div class="list">${items.map((t) => `<div class="li"><div class="lt">${esc(clean(t.text))}<small>${esc(R.COR_NAMES[R.corOf(S, t)] || '')}</small></div>${markBtns(t, ['prio', 'star'])}<input class="inp" type="time" value="${esc(hourOf(t))}" data-plan-at="${t.id}" aria-label="Horário" style="width:auto"></div>`).join('') || '<div class="empty">nada marcado pra amanhã ainda.</div>'}</div>
    <form class="addline" data-form="plan-add" autocomplete="off" style="margin-top:8px"><input class="inp" name="text" placeholder="+ mais uma pra amanhã" aria-label="Nova tarefa pra amanhã"></form>
    ${left.length ? `<div class="row" style="justify-content:space-between;align-items:center;margin:14px 0 6px"><h3 class="px" style="font-size:8px;margin:0">SOBROU DE HOJE (${left.length})</h3><button class="btn sm" data-act="plan-push-all" title="Passa tudo que sobrou pra amanhã (o custo e o time box são perguntados, se precisar)">→ TUDO PRA AMANHÃ</button></div><div class="list">${left.map((t) => `<div class="li"><div class="lt">${esc(clean(t.text))}<small>${t.due < td ? 'atrasada' : 'hoje'}</small></div><span class="row" style="gap:4px;flex-wrap:nowrap"><button class="btn sm good" data-act="plan-done" data-id="${t.id}" title="Já fiz">✓</button><button class="btn sm" data-act="plan-move" data-id="${t.id}" data-d="${tm}" title="Vai pra amanhã">→ AMANHÃ</button></span></div>`).join('')}</div>` : ''}
    <div class="actions"><button class="btn pri" data-act="plan-ok">BOA NOITE ▸</button></div></div>`;
}
export function openPlanTomorrow() { lastPlan = 'tomorrow'; ls.set('gamify-ui:plan-ask', today()); openModal(planHtml(), { wide: true }); }
/** à noite (DESACELERAR ou TOQUE DE RECOLHER), uma vez por dia, o app pergunta o plano de amanhã (pedido do dono).
 *  v10.9 UMA PORTA SÓ: só abre sozinho se for a ÚNICA janela desta abertura (porta.js); senão fica na caixinha 📬 */
export const planPending = () => R.neuroOn(S, 'clock') && ls.get('gamify-ui:plan-ask') !== today() && ls.get('gamify-ui:plan-ask-off') !== '1' && ['desacelerar', 'recolher'].includes(R.bodyClock(S).key);
export function maybePlanAsk() {
  if (modalOpen() || !planPending()) return false;
  setTimeout(() => { if (!modalOpen()) openPlanTomorrow(); }, 1500);
  return true;
}

// ───── 🔀 MUDANÇA DE PLANOS: HOJE e AMANHÃ numa janela; cada tarefa com ✓, empurrar, cor e ✕ ─────
let pcTab = 'hoje';
// v10.24 (pedido do dono: "REVISAR e MUDANÇA DE PLANOS são a mesma coisa"): UMA janela só, 🔀 REVISAR, com 4 abas:
// ⏰ ATRASADAS · ☀ HOJE · 🌙 AMANHÃ · ✓ HÁBITOS. Abre pelo PRIMO (🔀 REVISAR), pela AGENDA e pela caixinha 📬.
const PC_TABS = [['atras', '⏰', 'ATRASADAS'], ['hoje', '☀', 'HOJE'], ['amanha', '🌙', 'AMANHÃ'], ['hab', '✓', 'HÁBITOS']];
function changeHtml() {
  const td = today(), tm = addDays(td, 1), base = R.openTasks(S).filter((t) => t.st !== 'wait' && t.due);
  const late = base.filter((t) => t.due < td), habFalta = (S.core.habits || []).filter((h) => !(S.marks.days[td]?.h || {})[h.id]).length;
  const cnt = { atras: late.length, hoje: base.filter((t) => t.due === td).length, amanha: base.filter((t) => t.due === tm).length, hab: habFalta };
  const list = (pcTab === 'atras' ? late : base.filter((t) => t.due === (pcTab === 'hoje' ? td : tm))).sort((a, b) => (a.due || '').localeCompare(b.due || '') || (hourOf(a) || '99').localeCompare(hourOf(b) || '99'));
  const row = (t) => `<div class="li pc-row"><div class="lt">${esc(clean(t.text))}<small>${t.due < td ? `⏰ desde ${fmtDM(t.due)} · ` : ''}${esc(R.COR_NAMES[R.corOf(S, t)] || '')}${hourOf(t) ? ' · ' + esc(hourOf(t)) : ''}</small></div>
      <span class="row pc-acts">
        <button class="btn sm good" data-act="plan-done" data-id="${t.id}" title="Feita">✓</button>
        ${pcTab === 'amanha' ? `<button class="btn sm" data-act="plan-move" data-id="${t.id}" data-d="${td}" title="Trazer pra hoje">← HOJE</button>` : `${pcTab === 'atras' ? `<button class="btn sm" data-act="plan-move" data-id="${t.id}" data-d="${td}" title="Fazer hoje">HOJE</button>` : ''}<button class="btn sm" data-act="plan-move" data-id="${t.id}" data-d="${tm}" title="Empurrar pra amanhã">→ AMANHÃ</button>`}
        <input class="inp pc-date" type="date" value="${t.due < td ? '' : t.due}" min="${td}" data-pc-due="${t.id}" aria-label="Outro dia">
        ${pcTab === 'atras' ? `<button class="btn sm" data-act="plan-wait" data-id="${t.id}" title="Está aguardando alguém">⏳</button>` : ''}
        <button class="btn sm ghost" data-act="plan-cancel" data-id="${t.id}" title="Não vale mais: cancelar">✕</button></span></div>`;
  const body = pcTab === 'hab' ? habList()
    : `<div class="list">${list.map(row).join('') || `<div class="empty">${pcTab === 'atras' ? 'nada atrasado' : `nada ${pcTab === 'hoje' ? 'pra hoje' : 'pra amanhã'}`}. 👏</div>`}</div>
      ${pcTab === 'atras' ? (late.length > 3 ? '<p class="meta" style="margin:8px 0 0">Muita coisa? <a href="#" data-act="distribute">📅 PRAZOS</a> remarca tudo de uma vez pelo seu ritmo.</p>' : '')
        : `<form class="addline" data-form="plan-add" data-d="${pcTab === 'hoje' ? td : tm}" autocomplete="off" style="margin-top:8px"><input class="inp" name="text" placeholder="+ coisa nova pra ${pcTab === 'hoje' ? 'hoje' : 'amanhã'} " aria-label="Nova tarefa"></form>`}`;
  return `<div class="planos">${quem('rosemia', 2, sorte(['Mudou o plano? Eu já tinha visto isso na bola de cristal.', 'O futuro mudou, menino. Arruma aqui que eu leio de novo.', 'Bora passar o pente fino: o que ficou, o que é hoje, o que é amanhã.']))}<h2>🔀 revisar</h2>
    <div class="seg pc-tabs" style="margin:6px 0 10px">${PC_TABS.map(([k, ic, n]) => `<button class="${pcTab === k ? 'on' : ''}" data-act="pc-tab" data-v="${k}">${ic} ${n}${cnt[k] ? ` <small class="pc-n ${k === 'atras' ? 'bad' : ''}">${cnt[k]}</small>` : ''}</button>`).join('')}</div>
    ${body}
    <p class="meta" style="margin:8px 0 0">${pcTab === 'hab' ? 'Os hábitos de ontem ficam em MISSÕES → HÁBITOS.' : ''}</p>
    <div class="actions"><button class="btn pri" data-close>PRONTO</button></div></div>`;
}
export function openPlanChange(tab) {
  lastPlan = 'change';
  const td = today(); pcTab = tab || (R.openTasks(S).some((t) => t.st !== 'wait' && t.due && t.due < td) ? 'atras' : 'hoje');
  openModal(changeHtml(), { wide: true });
}
/** reabre a janela de planos que estava aberta (depois de uma pergunta do remarcar) */
let lastPlan = 'change';
const reopenPlanos = () => (lastPlan === 'change' ? openPlanChange(pcTab) : openPlanTomorrow());
const redraw = () => { const m = document.querySelector('.modal .planos'); if (!m) return; m.outerHTML = m.querySelector('.pc-tabs') ? changeHtml() : planHtml(); window.__deaccent?.(document.querySelector('.modal')); };

const coarse = () => { try { return matchMedia('(pointer: coarse)').matches; } catch { return false; } };
let ACTS = null;
export function extendPlanos(ACTIONS, FORMS) {
  ACTS = ACTIONS;
  extendMes(ACTIONS); // v10.16 MÊS e ANO
  const backToPlan = () => setTimeout(openPlanTomorrow, 60);
  Object.assign(ACTIONS, {
    // v9.9: marcador liga/desliga na hora, em qualquer lugar (o botão muda sozinho; a tela de trás se redesenha no commit)
    'sapo-escolher': () => {
      const td = today(), rank = (t) => (t.due && t.due < td ? 0 : t.due === td ? 1 : t.due === addDays(td, 1) ? 2 : t.due ? 3 : 4);
      const list = R.openTasks(S).filter((t) => t.st !== 'wait' && t.color !== 'black').sort((a, b) => rank(a) - rank(b) || (a.due || '9').localeCompare(b.due || '9')).slice(0, 25);
      openModal(`${quem('frog-lipe', 2, sorte(['Ribbit. Qual é o sapo de hoje? A que importa, não a que tá gritando.', 'Engole o sapo primeiro, sô. O resto desce fácil.']))}<h2>🐸 Qual é o SAPO?</h2><p class="meta" style="margin:0 0 8px">Marque 🐸 na que importa (pode ser mais de uma, mas poucas). ⭐ = chata, vale x2.</p>
        <div class="list">${list.map((t) => `<div class="li"><div class="lt">${esc(clean(t.text))}<small>${t.due ? fmtDM(t.due) : 'sem prazo'}</small></div>${markBtns(t, ['prio', 'star'])}</div>`).join('') || '<div class="empty">nada em aberto. 👏</div>'}</div>
        <div class="actions"><button class="btn pri" data-close>PRONTO</button></div>`, { wide: true });
    },
    'dia-png': (d) => shareDia(d.d), // v10: PNG do MEU DIA pro WhatsApp
    mark: (d, e, el) => { A.toggleMark(d.id, d.k); sfx('tab'); el?.classList.toggle('on'); },
    'trav-grande': (d) => ACTIONS['add-step']?.(d), // a janela de escrever o 1º passo ↳
    'trav-tempo': async (d) => { closeModal(); await setDue(d.id, d.d, { reopen: backToPlan }); backToPlan(); },
    'trav-alguem': (d) => { A.setStatus(d.id, 'wait'); sfx('tab'); toast('🙋 Foi pra AGUARDANDO. Quando a pessoa responder, ela volta.'); closeModal(); backToPlan(); },
    'trav-nao': (d) => { sfx('tab'); toast('🤷 Tudo bem. Ela fica onde está, sem castigo.'); const r = document.querySelector(`.modal [data-act="trav-nao"][data-id="${d.id}"]`)?.closest('.trav-row'); if (r) r.style.display = 'none'; },
    // v9.0: na BAGUNÇA, tocar escolhe (e tocar de novo abre a tarefa); depois tocar numa hora encaixa
    // no PC (mouse) tocar ABRE (tarefa: a janela dela; ritual: vai até ele); no celular tocar escolhe e o 2º toque abre
    'dia-pick': (d, e, el) => {
      const key = d.id || (d.rit ? 'r:' + d.rit : 'b:' + d.blk);
      if (inAg(el) && !d.rep) { picked = null; pickedFrom = null; agZonas(false); openAgMenu(el, key, d.semFrom || null); return; } // v10.23: SEMANA/MÊS/ANO = menuzinho
      const open = () => (d.blk ? ACTIONS['edit-block']?.({ id: d.blk }) : d.rit ? ACTIONS['jump-rit']?.({ id: d.rit }) : ACTIONS['edit-task']?.({ id: d.id }));
      if (!coarse() || picked === key || d.rep) { picked = null; pickedFrom = null; pickedDia = false; agZonas(false); open(); return; }
      picked = key; pickedFrom = d.semFrom || null; pickedDia = true; agZonas(true); sfx('tab'); window.__render?.();
    },
    // v10.10: ▸ N passos dentro do cartão da tarefa no MEU DIA
    'dia-kids': (d) => { const o = kidsOpen(); o.has(d.id) ? o.delete(d.id) : o.add(d.id); ls.set(KIDS_KEY, JSON.stringify([...o].slice(-60))); sfx('tab'); window.__render?.(); },
    // v10.10 (pedido do dono: "tarefas que levam mais de 1 hora"): ⧉ e depois tocar nas horas = a mesma tarefa aparece em cada uma
    // v10.24 (pedido do dono): a alça ⇣ saiu; a faixa encurta pelo × da última hora (e cresce pelo ＋ HORAS PICADAS)
    'dia-cont-del': (d) => { const same = (h) => hhmm(h) === hhmm(d.h); if (d.rit) { const r = (S.core.rituals || []).find((x) => x.id === d.rit); if (r) A.setRitualHoras(r.id, (r.horas || []).filter((h) => !same(h))); } else { const t = S.quests.tasks.find((x) => x.id === d.id); if (t) A.updateTask(d.id, { horas: (t.horas || []).filter((h) => !same(h)) }); } sfx('tab'); window.__render?.(); },
    'dia-rep-del': (d) => { if (d.rit) { const r = (S.core.rituals || []).find((x) => x.id === d.rit); if (r) A.setRitualHoras(r.id, (r.horas || []).filter((h) => h !== d.h)); sfx('tab'); window.__render?.(); return; } const t = S.quests.tasks.find((x) => x.id === d.id); if (!t) return; A.updateTask(d.id, { horas: (t.horas || []).filter((h) => h !== d.h) }); sfx('tab'); window.__render?.(); },
    'dia-plus': (d) => { const key = d.k.startsWith('r:') ? 'rrep:' + d.k.slice(2) : 'rep:' + d.k; if (picked === key) { picked = null; toast('✓ Pronto.'); } else { picked = key; toast('＋ Agora toque nas outras horas em que ela também acontece (cada toque = mais uma hora). Toque no ✓ pra parar.'); } sfx('tab'); window.__render?.(); },
    'dia-blk-pick': (d) => openBlkPick(d.d),
    'dia-task-pick': (d) => openTaskPick(d.d),
    'dia-task-add': (d) => { const t = S.quests.tasks.find((x) => x.id === d.id); if (!t) return; A.updateTask(d.id, { dias: [...new Set([...(t.dias || []), d.d])].sort() }); closeModal(); sfx('drop'); toast(`☐ ${esc(clean(t.text).slice(0, 40))} no dia ${fmtDM(d.d)}. Arraste pra uma hora.`, 'good'); },
    'dia-blk-add': (d) => { const b = S.quests.blocks.find((x) => x.id === d.id); if (!b) return; const ds = [...new Set([...(b.dias || []), d.d])].sort(); A.updateBlock(d.id, { dias: ds }); closeModal(); sfx('drop'); toast(`◆ ${esc(R.blockName(b).slice(0, 40))} no dia ${fmtDM(d.d)}. Arraste pra uma hora, se quiser.`); window.__render?.(); },
    'dia-blk-del': (d) => { const b = S.quests.blocks.find((x) => x.id === d.id); if (!b) return; const ds = (b.dias || []).filter((x) => x !== d.d); A.updateBlock(d.id, { dias: ds.length ? ds : undefined, ...(ds.length ? {} : { at: undefined }) }); sfx('tab'); window.__render?.(); },
    'dia-zone': (d) => { if (picked) dropZone(picked, d.z); else toast('Arraste uma tarefa até aqui (no celular: toque na tarefa e depois aqui).'); },
    'wb-tog': () => { ls.set('gamify-ui:wb-open', ls.get('gamify-ui:wb-open') === '1' ? '0' : '1'); sfx('tab'); window.__render?.(); }, /* v13.3 recolher o BOSS DA SEMANA */
    'mp-tog': () => { ls.set('gamify-ui:mp-shut', ls.get('gamify-ui:mp-shut') === '1' ? '0' : '1'); sfx('tab'); window.__render?.(); }, /* v13.3 recolher as MISSÕES DA SEMANA */
    'hab-ontem': () => { habOntem = !habOntem; window.__render?.(); },
    'hab-set': (d) => { A.setHabit(d.d || today(), d.h, d.v); sfx(d.v === 'x' ? 'habit' : 'tab'); const m = document.querySelector('.modal .hab-list'); if (m) { m.outerHTML = habList(); window.__deaccent?.(document.querySelector('.modal')); } else window.__render?.(); },
    horda: () => openHorda(),
    'horda-do': (d) => hordaDo(d),
    // v10.15: DIA | SEMANA, camadas e abrir um dia da semana
    'dia-sem': (d) => { ls.set(SEM_KEY, ['1', 'mes', 'ano'].includes(d.v) ? d.v : '0'); picked = null; sfx('tab'); window.__render?.(); },
    'dia-cam': (d) => { const h = camHidden(); h.has(d.k) ? h.delete(d.k) : h.add(d.k); ls.set(CAM_KEY, JSON.stringify([...h])); sfx('tab'); window.__render?.(); },
    'sem-dia': (d) => { const ui = window.__ui; if (!ui) return; ui.agDay = +d.n; ls.set(SEM_KEY, '0'); sfx('tab'); window.__render?.(); },
    'ag-dia': (d) => { const ui = window.__ui; if (!ui) return; ui.agDay = +d.dir === 0 ? 0 : (ui.agDay || 0) + +d.dir; window.__render?.(); },
    'plan-tomorrow': () => openPlanTomorrow(),
    'plan-ok': () => { A.stat('plan'); closeModal(); sfx('ready'); toast('🌙 Amanhã planejado. As cartas aprovam. Boa noite, sô.'); },
    'plan-push-all': async () => { const td = today(), tm = addDays(td, 1), ids = R.openTasks(S).filter((t) => t.due && t.due <= td && t.st !== 'wait').map((t) => t.id); let ok = 0; for (const id of ids) if (await setDue(id, tm, { quick: true })) ok++; toast(`🌙 ${ok} de ${ids.length} foram pra amanhã.`, 'good'); openPlanTomorrow(); },
    'plan-change': () => openPlanChange(),
    'plan-wait': (d) => { A.setStatus(d.id, 'wait'); setTimeout(redraw, 30); },
    'pc-tab': (d) => { pcTab = d.v; redraw(); },
    'pc-cor': (d) => { A.setCor(d.id, d.cor); redraw(); },
    'plan-done': (d) => { A.setStatus(d.id, 'done'); setTimeout(redraw, 30); },
    'plan-cancel': (d) => { A.setStatus(d.id, 'cancel'); setTimeout(redraw, 30); },
    'plan-move': async (d) => { await setDue(d.id, d.d, { reopen: reopenPlanos }); redraw(); }, // v9.1: caminho único (bloco junto, time box e custo na mesma hora)
  });
  // v9.1 (pedido do dono): escrever no MEU DIA o que fazer. Sempre pergunta a COR (assim nada fica sem rumo) e já aparece em TODAS
  FORMS['dia-add'] = async (f) => {
    const text = f.text.value.trim(); if (!text) return;
    const d = f.dataset.d || today();
    // v9.5: a cor vem do prazo (sozinha); o app pergunta ONDE a tarefa mora (janela e bloco)
    const block = await askDestino(text); if (!block) return;
    f.text.value = '';
    A.addTask({ text, block, due: d, area: 'block' });
    sfx('tab'); toast(`🧺 "${esc(text.slice(0, 40))}" entrou na BAGUNÇA de ${fmtDM(d)}.`); window.__render?.();
  };
  FORMS['plan-add'] = async (f) => {
    const text = f.text.value.trim(); if (!text) return; f.text.value = '';
    const d = f.dataset.d || addDays(today(), 1), back = lastPlan;
    const block = await askDestino(text); // fecha a janela de planos pra perguntar; depois ela volta
    if (block) { A.addTask({ text, block, due: d, area: 'block' }); sfx('tab'); }
    setTimeout(() => (back === 'change' ? openPlanChange(pcTab) : openPlanTomorrow()), 60);
  };
  addEventListener('keydown', onClip);
  addEventListener('pointerdown', onDown); addEventListener('pointermove', onMove); addEventListener('pointerup', onUp);
  // celular: com uma tarefa escolhida na bagunça, tocar numa hora encaixa ela ali
  document.addEventListener('click', (e) => {
    if (!picked) return;
    const az = e.target.closest?.('[data-ag-zone]'); if (az) { e.stopPropagation(); e.preventDefault(); const k = picked, fr = pickedFrom; if (pickedDia) zonaDia(k, az.dataset.agZone); else agDo(k, az.dataset.agZone, fr); return; } // v10.23
    if (/^r?rep:/.test(picked)) { const row = e.target.closest?.('[data-dia-h]'); if (!row || e.target.closest('.dia-t, .dia-plus')) return; e.stopPropagation(); const k = picked; if (k.startsWith('rrep:')) placeAt('r:' + k.slice(5), row.dataset.diaH, 'novo'); else placeAt(k, row.dataset.diaH); picked = k; window.__render?.(); return; } // v10.18: horas picadas
    const cal = e.target.closest?.('[data-cal-drop]'); if (cal && !e.target.closest('.dia-drag')) { e.stopPropagation(); e.preventDefault(); const k = picked, fr = pickedFrom; picked = null; pickedFrom = null; calDrop(k, fr, { kind: cal.dataset.calDrop, d: cal.dataset.d, m: cal.dataset.m }); return; } // v10.16 MÊS/ANO
    const cell = e.target.closest?.('[data-sem-d]'); if (cell && !e.target.closest('.sem-t.dia-drag')) { e.stopPropagation(); e.preventDefault(); semDrop(picked, pickedFrom, cell.dataset.semD, cell.dataset.semH); return; }
    const row = e.target.closest?.('[data-dia-h]'); if (!row || e.target.closest('.dia-t')) return;
    e.stopPropagation(); placeAt(picked, row.dataset.diaH);
  }, true);
  // horário digitado no PLANEJAR AMANHÃ e outro dia escolhido na MUDANÇA DE PLANOS
  document.addEventListener('change', (e) => {
    const at = e.target.closest?.('[data-plan-at]');
    if (at) { A.updateTask(at.dataset.planAt, { at: at.value || undefined }); sfx('tab'); return; }
    const pd = e.target.closest?.('[data-pc-due]');
    if (pd && pd.value) setDue(pd.dataset.pcDue, pd.value, { reopen: reopenPlanos }).then(redraw);
  });
}

// ───── v9.2 (pedido do dono, 5B): AVISO 10 MIN ANTES do que tem horário (tarefas e rituais de hoje), dentro do app ─────
const AVISO_MIN = 10, AV_KEY = 'gamify-ui:lembrei';
let avisos = null;
/** v10.15: a linha do AGORA anda sem redesenhar a tela (chamada junto do checkAvisos, a cada 20 s) */
function agoraTick(now = new Date()) {
  const m = now.getHours() * 60 + now.getMinutes();
  for (const el of document.querySelectorAll('.dia-agora[data-agora]')) { const [a0, a1] = el.dataset.agora.split('|').map(Number); if (m >= a1) { if (!drag && !modalOpen()) window.__render?.(); return; } el.style.setProperty('--p', Math.min(1, Math.max(0, (m - a0) / Math.max(1, a1 - a0))).toFixed(3)); const b = el.querySelector('b'); if (b) b.textContent = toHM(m); }
}
export function checkAvisos(now = new Date()) {
  agoraTick(now);
  if (!R.neuroOn(S, 'avisos')) return; // v10.2: peça da ENGRENAGEM
  const td = today(), tm = addDays(td, 1);
  // v10.15 E) AVISO ESCOLHIDO POR TAREFA (ideia do Google Agenda): t.aviso = minutos antes (padrão AVISO_MIN; 0 = sem aviso; 1440 = 1 dia antes).
  // Olha hoje E amanhã (o aviso de 1 dia antes cai no dia anterior). Chave id@data: cada um avisa uma vez só.
  if (!avisos) { try { avisos = JSON.parse(ls.get(AV_KEY) || 'null'); } catch { avisos = null; } }
  if (!avisos || !Array.isArray(avisos.ids)) avisos = { ids: [] };
  const keep = avisos.ids.filter((k) => String(k).includes('@') && String(k).split('@')[1] >= td); if (keep.length !== avisos.ids.length) avisos = { ids: keep };
  const nowM = now.getHours() * 60 + now.getMinutes(), items = [];
  for (const [d, off] of [[td, 0], [tm, 1440]]) {
    const { timed, ritsAt } = dayItems(d, true);
    for (const t of timed) if (d === td || t.due === d || (t.dias || []).includes(d)) items.push({ k: `${t.id}@${d}`, at: hourOf(t), m: toMin(hourOf(t)) + off, lead: t.aviso ?? AVISO_MIN, name: clean(t.text), act: `data-act="edit-task" data-id="${t.id}"` });
    for (const r of ritsAt) items.push({ k: `r:${r.id}@${d}`, at: r.at, m: toMin(r.at) + off, lead: AVISO_MIN, name: '🔁 ' + r.name, act: `data-act="jump-rit" data-id="${r.id}"` });
  }
  for (const x of items) {
    const left = x.m - nowM;
    if (!x.lead || left > x.lead || left < 0 || avisos.ids.includes(x.k)) continue;
    avisos.ids.push(x.k); ls.set(AV_KEY, JSON.stringify(avisos));
    import('./audio.js').then((a) => a.somArq('k-plim', 0.7));
    const quando = x.m >= 1440 ? `<b>Amanhã às ${esc(x.at)}</b>` : left >= 60 ? `Daqui a <b>${Math.round(left / 6) / 10} h</b> (${esc(x.at)})`.replace('.', ',') : left ? `Daqui a <b>${left} min</b> (${esc(x.at)})` : `<b>Agora</b> (${esc(x.at)})`;
    toast(`⏰ ${quando}: ${esc(x.name.slice(0, 60))} <button class="btn sm" ${x.act}>ABRIR</button>`, 'gold');
  }
}

// ───── v9.3 (pedido do dono): os HÁBITOS saíram do painel das MISSÕES; toda vez que o app abre, a EVE LÃ pergunta dos de hoje ─────
// (só se ainda tiver hábito sem marcar, uma vez por abertura do app, depois da entrevista do dia se ela aparecer)
/** v9.9: a lista dos hábitos de hoje (✓ FIZ / – FOLGA). Mora num passo da ENTREVISTA DO DIA (a mesma janela do ☀ REVISAR do PRIMO) */
export function habList() {
  const td = today(), m = S.marks.days[td]?.h || {}, hs = S.core.habits || [];
  const falta = hs.filter((h) => !m[h.id]).length;
  return `<div class="hab-list"><div class="list">${hs.map((h) => { const v = m[h.id] || ''; return `<div class="li hab-row ${v === 'x' ? 'ok' : v === '-' ? 'folga' : ''}"><div class="lt">${h.icon} ${esc(h.name)}</div><span class="row" style="gap:6px;flex-wrap:nowrap">
      <button class="btn sm ${v === 'x' ? 'good' : ''}" data-act="hab-set" data-h="${h.id}" data-v="x">✓ FIZ</button><button class="btn sm ${v === '-' ? 'pri' : 'ghost'}" data-act="hab-set" data-h="${h.id}" data-v="-">– FOLGA</button>${v ? `<button class="btn sm ghost" data-act="hab-set" data-h="${h.id}" data-v="" title="Desmarcar">↺</button>` : ''}</span></div>`; }).join('')}</div>
    <p class="meta" style="margin:8px 0 0">${falta ? `Faltam ${falta}. Dá pra marcar depois no MEU DIA.` : '🌟 Todos marcados hoje.'}</p></div>`;
}
 // v9.9/v10 (pedido do dono): a MESMA janela do ☀ REVISAR do PRIMO, inteira (hábitos de ontem e de hoje, atrasadas…)

// v13.2: <details data-ls="chave"> lembra se ficou aberto (os TREM de AMANHÃ)
document.addEventListener('toggle', (e) => { const d = e.target; if (d?.matches?.('details[data-ls]')) ls.set(d.dataset.ls, d.open ? '1' : '0'); }, true);
