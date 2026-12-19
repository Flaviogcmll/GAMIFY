// v12.9 (pedido do dono: "missões da semana e boss da semana podem pular pra AGENDA"): os dois cartões moram no MEU DIA
// (coluna da direita, embaixo dos HÁBITOS) e na SEMANA (faixa em cima das CAMADAS). Antes ficavam no topo das MISSÕES.
import { S } from './store.js';
import * as R from './rules.js';
import { esc, today, addDays } from './util.js';
import { segBar } from './ui.js';
import { vportInl } from './vport.js'; // v13.2: o BOSS DA SEMANA é o cartão de verdade do boss
/* v13.3 (pedido do dono: "uma forma de recolher o boss da semana, ele está fixo lá"): MISSÕES e BOSS DA SEMANA recolhem pelo ▸ do título.
   O boss começa RECOLHIDO (só a linha com o nome e a contagem); as missões começam abertas. Guardado no aparelho. */
const lsG = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
export const wbAberto = () => lsG('gamify-ui:wb-open') === '1';
export const mpAberto = () => lsG('gamify-ui:mp-shut') !== '1';
const chev = (open, act, nome) => `<button type="button" class="sm-chev" data-act="${act}" aria-expanded="${open}" title="${open ? 'Recolher' : 'Abrir'} ${nome}">${open ? '▾' : '▸'}</button>`;

/** v10.14 BOSS DA SEMANA (pedido do dono: "igual às missões da semana, marco só UM"): no lugar do BOSS DO CAPÍTULO
 *  v13.1 (pedido do dono: "missões e boss da semana ocupam menos espaço, mais minimalista"): uma linha com a vida embaixo
 *  v13.2 (pedido do dono: "o boss da semana podia ser uma viewport do boss"): embaixo da linha, o cartão de verdade do bloco (marcar, escrever, abrir) */
function wbCard(wb, sunday) {
  const b = wb.b, nm = sunday ? 'próxima semana' : 'semana', open = wbAberto();
  const tip = `Boss da ${nm}: as tarefas dele valem x${String(R.WBOSS_MULT).replace('.', ',')} · fechar o bloco até domingo = +${R.WBOSS_XP} XP e +1 🎟`;
  return `<div class="wb-mini ${wb.won ? 'won' : ''} ${open ? '' : 'shut'}" data-nocol title="${tip}">${b ? chev(open, 'wb-tog', 'o boss da semana') : ''}<span class="wb-ic" aria-hidden="true">👹</span>
    ${b ? `<button type="button" class="wb-name" data-act="jump-block" data-id="${b.id}" data-full="${esc(R.blockName(b))}">${wb.won ? '🏆 ' : ''}${esc(R.blockName(b))}</button><small class="num">${wb.done}/${wb.items}</small>` : `<span class="meta wb-name">boss da ${nm}: escolha um bloco</span>`}
    <button class="btn sm ghost" data-act="wboss-pick">${b ? 'TROCAR' : 'ESCOLHER'}</button>
    ${b && open ? `<span class="wb-hp">${segBar(wb.won ? 0 : 1 - wb.pct, 'hp')}</span>` : ''}
    ${b && open && !wb.won ? vportInl(b.id, '', '👹 O BOSS, DE VERDADE', 'wb-vp') : ''}</div>`;
}
/** v13.1 (pedido do dono): as MISSÕES DA SEMANA viram 3 POST-ITS quadradinhos (☐ conclui, tocar no texto abre a tarefa) */
const PN_COR = ['var(--t-mel-3)', 'color-mix(in srgb, var(--t-rosa) 45%, var(--t-papel-2))', 'color-mix(in srgb, var(--t-musgo-2) 40%, var(--t-papel-2))']; // papel de post-it, tirado da paleta das artes
function missaoPostit(t, i) {
  if (!t) return `<button type="button" class="mp-it vazio" data-act="weekly-pick" style="--pn:${PN_COR[i]}" title="Escolher as pedras grandes da semana">＋<small>missão ${i + 1}</small></button>`;
  const feita = t.st === 'done' || (t.rounds || []).length, nome = String(t.text || '').replace(/\s*\(\d+\s*XP\)/i, '').replace(/^\s*(↳|>)\s*/, '');
  const b = t.block && R.findBlock(S, t.block);
  return `<div class="mp-it ${feita ? 'ok' : ''}" style="--pn:${PN_COR[i]};--r:${[-2, 1.5, -1][i]}deg"><button type="button" class="mp-ck" data-act="toggle" data-id="${t.id}" aria-label="${feita ? 'Desfazer' : 'Concluir'} ${esc(nome)}">${feita ? '✓' : ''}</button>
    <button type="button" class="mp-tx" data-act="edit-task" data-id="${t.id}" data-full="${esc(nome)}">${esc(nome)}</button>${t.due ? `<small class="mp-d num">${t.due.slice(8, 10)}/${t.due.slice(5, 7)}</small>` : ''}${b ? `<small class="mp-b" data-full="${esc(R.blockName(b))}">◆ ${esc(R.blockName(b))}</small>` : ''}</div>`;
}
/** as duas juntas (MISSÕES e BOSS DA SEMANA). `faixa` = lado a lado (banner da SEMANA); sem = uma embaixo da outra (coluna do MEU DIA) */
export function semanaCards(faixa = false) {
  const sunday = new Date().getDay() === 0, wm = R.weeklyMissions(S, sunday ? addDays(today(), 1) : today()), wb = R.weekBoss(S, sunday ? addDays(today(), 1) : today());
  return `<div class="semana-mini ${faixa ? 'faixa' : 'col'}" data-nocol>
    <div class="mp-wrap ${mpAberto() ? '' : 'shut'}"><header class="mp-h">${chev(mpAberto(), 'mp-tog', 'as missões da semana')}<b>📌 MISSÕES DA ${sunday ? 'PRÓXIMA SEMANA' : 'SEMANA'}</b><small class="num" title="cada uma vale x1,5 · as 3 feitas = +100 XP e +1 🎟">${wm.done}/3</small><button class="btn sm ghost" data-act="weekly-pick">ESCOLHER</button></header>
      ${mpAberto() ? `<div class="mp-row">${[0, 1, 2].map((i) => missaoPostit(wm.tasks[i], i)).join('')}</div>` : ''}</div>
    ${wbCard(wb, sunday)}
  </div>`;
}
