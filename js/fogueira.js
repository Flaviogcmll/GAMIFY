// FOGUEIRA DE FOCO (estilo Forest): 15/25/50 min ou POMODORO; sair do app no modo estrito apaga a fogueira.
// (veio do v3.js na faxina técnica)
import * as R from './rules.js';
import { S } from './store.js';
import { openModal, closeModal, toast, ask } from './ui.js';
import { esc } from './util.js';
import { ambienceOn, startAmbience, sfx } from './audio.js';
import { mountPortraits, primoReact } from './primo.js';
import * as A from './actions.js';
import { confetti } from './fx.js';

let focus = null;
function focusModal() {
  const tasks = R.deadlineQueue(S).slice(0, 6);
  openModal(`<h2>🔥 fogueira de foco</h2><p class="muted">Se você sair do app no celular durante o foco, a fogueira apaga. Cada 25 min vale ${R.C.FOCUS_XP} XP (até 60 XP por dia) e tira 1 h da obra da vila.</p>
    <p class="meta fc-credit">🐸 Fogueira acesa pelo FROG LIPÊ, o único da vila que sabe fazer fogo. <i>"Calma, calabreso: um tiquinho de cada vez."</i></p>
    <label class="lbl" for="fc-task">Em quê?</label><select class="inp" id="fc-task"><option value="">— só foco —</option>${tasks.map((t) => `<option value="${t.id}">${esc(t.text)}</option>`).join('')}</select>
    <label style="display:block;margin-top:10px;font-size:12.5px"><input type="checkbox" id="fc-strict" checked> modo estrito (sair do app apaga a fogueira)</label>
    <div class="actions" style="justify-content:center;flex-wrap:wrap"><button class="btn pri" data-act="focus-go" data-min="25" data-pomo="1" title="25 min de foco, 5 de pausa; a cada 4 rodadas, pausa longa de 15">🍅 POMODORO</button>${[15, 25, 50].map((n) => `<button class="btn" data-act="focus-go" data-min="${n}">${n} MIN</button>`).join('')}</div>`);
}
function focusRun(min, pomo = false) {
  const taskId = document.getElementById('fc-task')?.value || null, strict = document.getElementById('fc-strict')?.checked;
  if (!ambienceOn()) startAmbience();
  const len = pomo ? 25 : min;
  focus = { min: len, pomo, phase: 'focus', round: 1, end: Date.now() + len * 60000, taskId, strict, ok: true };
  const m = openModal(`<div style="text-align:center"><div class="chip" id="fc-phase" style="margin:0 auto"></div><h2 id="fc-title">mantenha a fogueira acesa.</h2><div class="focus-fire"><canvas class="pcv" data-portrait="full" aria-label="PRIMO focado"></canvas><div class="fc-flames" aria-hidden="true">🔥</div></div>
    <div class="num" id="fc-clock" style="font-size:30px;color:var(--accent);margin:10px 0">${len}:00</div><p class="muted" id="fc-sub">${taskId ? esc(S.quests.tasks.find((t) => t.id === taskId)?.text || '') : 'foco livre'}</p>
    <p class="meta fc-credit">🐸 fogueira do FROG LIPÊ</p><div class="actions" style="justify-content:center"><button class="btn" data-act="focus-stop">${pomo ? 'ENCERRAR' : 'DESISTIR'}</button></div></div>`, { onClose: () => { if (focus) { clearInterval(focus.timer); focus = null; } } });
  mountPortraits(m); primoReact('foco_inicio');
  const paint = () => {
    const f = focus; if (!f) return;
    const ph = document.getElementById('fc-phase'), tt = document.getElementById('fc-title'), sub = document.getElementById('fc-sub');
    if (ph) ph.textContent = f.pomo ? (f.phase === 'focus' ? `🍅 FOCO ${f.round}/4` : f.long ? '🌿 PAUSA LONGA' : '☕ PAUSA CURTA') : '🔥 FOCO';
    if (tt) tt.textContent = f.phase === 'focus' ? 'mantenha a fogueira acesa.' : 'respire. levante, beba água, olhe pra longe.';
    if (sub && f.phase === 'break') sub.textContent = 'a próxima rodada começa sozinha';
  };
  paint();
  focus.timer = setInterval(() => {
    const f = focus; if (!f) return;
    const left = f.end - Date.now(), el = document.getElementById('fc-clock');
    if (el) el.textContent = `${String(Math.max(0, left / 60000 | 0)).padStart(2, '0')}:${String(Math.max(0, (left / 1000 | 0) % 60)).padStart(2, '0')}`;
    if (left > 0) return;
    if (f.phase === 'focus') {
      A.focusDone(f.min, true, f.taskId); sfx('bell'); confetti(60); primoReact('foco_fim');
      if (!f.pomo) { clearInterval(f.timer); focus = null; closeModal(); return; }
      f.phase = 'break'; f.long = f.round % 4 === 0; f.end = Date.now() + (f.long ? 15 : 5) * 60000; paint();
    } else {
      f.round = f.long ? 1 : f.round + 1; f.phase = 'focus'; f.long = false; f.end = Date.now() + 25 * 60000; sfx('ready'); paint();
    }
  }, 1000);
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && focus?.strict && focus.phase === 'focus') focus.hiddenAt = Date.now();
  else if (focus?.hiddenAt) { if (Date.now() - focus.hiddenAt > 15000) { const f = focus; clearInterval(f.timer); focus = null; closeModal(); sfx('error'); A.focusDone(f.min, false, f.taskId); } else focus.hiddenAt = null; }
});

export function extendFogueira(ACTIONS) {
  Object.assign(ACTIONS, {
    focus: () => focusModal(),
    'focus-go': (d) => focusRun(+d.min, d.pomo === '1'),
    'focus-stop': async () => {
      const f = focus; if (!f) return;
      if (f.phase === 'break' || (f.pomo && f.round > 1 && f.end - Date.now() > 24 * 60000)) { clearInterval(f.timer); focus = null; closeModal(); toast('🍅 Ciclo encerrado. Bom trabalho!', 'good'); return; }
      if (await ask('Desistir do foco?', 'A fogueira apaga e não conta XP desta rodada.', 'DESISTIR', true)) { const g = focus; if (g) { clearInterval(g.timer); focus = null; A.focusDone(g.min, false, g.taskId); } }
    },
  });
}
