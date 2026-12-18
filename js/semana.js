// v12.9 (pedido do dono: "missões da semana e boss da semana podem pular pra AGENDA"): os dois cartões moram no MEU DIA
// (coluna da direita, embaixo dos HÁBITOS) e na SEMANA (faixa em cima das CAMADAS). Antes ficavam no topo das MISSÕES.
import { S } from './store.js';
import * as R from './rules.js';
import { esc, today, addDays } from './util.js';
import { taskRow, segBar } from './ui.js';

/** v10.14 BOSS DA SEMANA (pedido do dono: "igual às missões da semana, marco só UM"): no lugar do BOSS DO CAPÍTULO */
function wbCard(wb, sunday) {
  const b = wb.b, nm = sunday ? 'próxima semana' : 'semana';
  return `<div class="card pnote boss-r wboss ${wb.won ? 'won' : ''}" data-nocol><header><h2>👹 Boss da ${nm}</h2><span class="meta" title="as tarefas dele valem x${String(R.WBOSS_MULT).replace('.', ',')} · fechar o bloco até domingo = +${R.WBOSS_XP} XP e +1 🎟">${b ? `${wb.done}/${wb.items} ` : ''}<button class="btn sm" data-act="wboss-pick">${b ? 'TROCAR' : 'ESCOLHER'}</button></span></header>
    ${b ? `<button type="button" class="wb-name" data-act="jump-block" data-id="${b.id}" title="Ir até o bloco">${wb.won ? '🏆 ' : '◆ '}${esc(R.blockName(b))}</button>${segBar(wb.won ? 0 : 1 - wb.pct, 'hp')}
      <p class="meta" style="margin:6px 0 0">${wb.won ? `DERROTADO! +${R.WBOSS_XP} XP e +1 🎟` : `tarefas dele x${String(R.WBOSS_MULT).replace('.', ',')} · fechar o bloco até domingo = +${R.WBOSS_XP} XP e +1 🎟`}</p>`
    : `<div class="empty">Escolha UM bloco pra derrotar nesta ${nm}. As tarefas dele valem mais.</div>`}</div>`;
}
/** as duas juntas (MISSÕES e BOSS DA SEMANA). `faixa` = lado a lado (banner da SEMANA); sem = uma embaixo da outra (coluna do MEU DIA) */
export function semanaCards(faixa = false) {
  const sunday = new Date().getDay() === 0, wm = R.weeklyMissions(S, sunday ? addDays(today(), 1) : today()), wb = R.weekBoss(S, sunday ? addDays(today(), 1) : today());
  return `<div class="topstrip semana-cards ${faixa ? 'faixa' : 'col'}">
    <div class="card pnote pn-wk" data-nocol><header><h2>📌 Missões da ${sunday ? 'próxima semana' : 'semana'}</h2><span class="meta" title="cada uma vale x1,5 · as 3 feitas = +100 XP e +1 🎟">${wm.done}/3 <button class="btn sm" data-act="weekly-pick">ESCOLHER</button></span></header>
      ${wm.tasks.length ? `<ul class="tasks">${wm.tasks.map((t) => taskRow(t, { go: true, sub: t.block ? R.findBlock(S, t.block)?.title : R.areaName(t.area) })).join('')}</ul>` : '<div class="empty">Escolha as 3 pedras grandes da semana. O resto é backlog, sem culpa.</div>'}</div>
    ${wbCard(wb, sunday)}
  </div>`;
}

