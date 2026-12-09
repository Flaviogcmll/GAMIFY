// ABERTURA DO DIA: o PRIMO dá bom dia com a meta, os prazos e uma frase do SABER (desliga na ENGRENAGEM).
// (veio do v35.js na faxina técnica)
import { today, weekday, esc } from './util.js';
import { modalOpen, openModal } from './ui.js';
import * as R from './rules.js';
import { S } from './store.js';
import { kingdomData } from './kingdom.js';
import { fig } from './elenco.js';
import { SEASON_NAME, WEATHER_NAME } from './sky.js';
import { pickSaber } from './saber.js';
import { primoLine } from './falas.js';
import { mountPortraits } from './primo.js';
import { say } from './voz.js';

const ls = {
  get: (k, d = null) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } },
  del: (k) => { try { localStorage.removeItem(k); } catch { /* */ } },
};
const clean = (t) => String(t || '').replace(/\s*\(\d+\s*XP\)/i, '').replace(/^(↳|>)\s*/, '');

export function maybeBrief() {
  const td = today();
  if (ls.get('gamify-ui:brief') === td || ls.get('gamify-ui:brief-off') === '1' || !ls.get('gamify-ui:tour') || modalOpen()) return;
  ls.set('gamify-ui:brief', td);
  setTimeout(() => brief(), 700);
}
export function brief() {
  const td = today(), g = R.dailyGoal(S), k = kingdomData(S), hr = new Date().getHours();
  const open = R.openTasks(S), over = open.filter((t) => t.due && t.due < td).length, hoje = open.filter((t) => t.due === td).length;
  const wk = R.weeklyMissions(S, td), sunday = weekday(td) === 0 && !(S.core.sundays || []).some((x) => x.date === td);
  const hi = hr < 5 ? 'madrugada acordado, primo?' : hr < 12 ? 'bom dia, primo.' : hr < 18 ? 'boa tarde, primo.' : 'boa noite, primo.';
  const m = openModal(`<div class="brief">${fig('primo', 1, 'pav', 'PRIMO')}
    <h2>${hi}</h2><div class="speech" id="brief-say"></div>
    <div class="brief-grid">
      <div><small>HOJE</small><b>${SEASON_NAME[k.season]} · ${esc(WEATHER_NAME[k.weather])}</b></div>
      <div><small>META DO DIA</small><b>${g.today}/${g.goal} XP · ${g.streak} 🔥</b></div>
      <div><small>PRAZOS</small><b class="${over ? 'bad' : ''}">${hoje} hoje${over ? ` · ${over} atrasadas` : ''}</b></div>
      <div><small>MISSÕES DA SEMANA</small><b>${wk.tasks.length ? `${wk.done}/3 feitas` : 'escolher 📌'}</b></div></div>
    ${(() => { const x = pickSaber('all'); return `<div class="li" style="margin:8px 0"><div class="lt">${x.label}<small style="white-space:normal">${esc(x.text)} — ${esc(x.by)}</small></div></div>`; })()}
    ${sunday ? '<p class="meta" style="text-align:center">🎁 é domingo: o baú da semana está esperando as suas notas.</p>' : ''}
    <div class="actions" style="justify-content:center"><button class="btn" data-act="primo-hub" data-close>🔥 FALAR COM O PRIMO</button>${sunday ? '<a class="btn" href="#domingo" data-close>🎁 ABRIR O BAÚ</a>' : ''}<button class="btn pri" data-close autofocus>BORA ▶</button></div>
    <label class="meta" style="display:block;text-align:center;margin-top:8px"><input type="checkbox" data-v35="brief-off"> não mostrar a abertura do dia</label></div>`);
  const line = sunday ? 'Domingo! Dia de olhar a semana, dar as notas e escolher as 3 pedras grandes.' : over >= 3 ? `Temos ${over} atrasadas. Começa pela menor que o resto destrava.` : wk.tasks.length && !wk.complete ? `Foco da semana: ${clean(wk.tasks.find((t) => t.st !== 'done')?.text || '')}.` : primoLine();
  mountPortraits(m);
  setTimeout(() => say(m.querySelector('#brief-say'), line), 300);
  window.__deaccent?.(m);
}

export function extendAbertura(ACTIONS) {
  ACTIONS.brief = () => brief();
}
