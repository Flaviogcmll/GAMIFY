// SOS TRAVEI (o menor passo, cronômetro) e QUEBRAR META com a IA (só dentro do claude.ai).
// (saiu do app.js na faxina técnica)
import { S } from './store.js';
import * as A from './actions.js';
import * as R from './rules.js';
import { esc, today, fmtDM } from './util.js';
import { openModal, closeModal, toast } from './ui.js';
import { sfx, startAmbience, ambienceOn, prefs } from './audio.js';
import { mmss } from './views/shop.js';

// ───────────────────────── SOS TRAVEI ─────────────────────────
let sosTimer = null;
export function sos(taskId) {
  closeModal();
  clearInterval(sosTimer);
  const td = today();
  const t = taskId ? S.quests.tasks.find((x) => x.id === taskId) : null;
  // v10 (pedido do dono): o MENOR PASSO = os passos ↳ (mini-tarefas) das tarefas em aberto com prazo mais perto; sem passo nenhum, as menores tarefas
  const TT = (id) => S.quests.tasks.find((x) => x.id === id), dueOf = (x) => x.due || TT(x.parent)?.due || R.findBlock(S, x.block)?.due || '9';
  const passos = R.openTasks(S).filter((x) => x.st !== 'wait' && (x.parent || /^\s*(↳|>)/.test(x.text)) && (!x.parent || R.isOpen(TT(x.parent) || {}))).sort((a, b) => dueOf(a).localeCompare(dueOf(b))).slice(0, 5);
  const smallest = passos.length ? passos : R.openTasks(S).filter((x) => x.st !== 'wait').sort((a, b) => R.taskBaseXp(S, a) - R.taskBaseXp(S, b) || (a.due || '9').localeCompare(b.due || '9')).slice(0, 3);
  const m = openModal(`<div style="text-align:center" id="sos"><h2>🆘 travei.</h2><p class="muted">Não é falta de força de vontade: é o corpo em modo "congelar". Primeiro a gente desliga o alarme.</p>
    <div class="sos-ring" id="sos-ring">toque pra<br>começar</div><p class="px" id="sos-step" style="font-size:9px">3 suspiros fisiológicos</p>
    <div class="actions" style="justify-content:center"><button class="btn pri" id="sos-go">RESPIRAR</button><button class="btn ghost" id="sos-skip">PULAR</button></div></div>`, { onClose: () => clearInterval(sosTimer) });
  const ring = m.querySelector('#sos-ring'), stepEl = m.querySelector('#sos-step');
  const phase2 = () => {
    clearInterval(sosTimer);
    m.innerHTML = `<h2>o menor passo.</h2><p class="muted">${passos.length ? 'Os passinhos (↳) das tarefas com prazo mais perto. ' : ''}Escolha UMA coisa e combine só 10 minutos. Não precisa terminar.</p>
      <div class="list">${(t ? [t] : smallest).map((x) => `<button class="li" style="width:100%;text-align:left;border:0;background:none;cursor:var(--cur-hand,pointer)" data-act="sos-pick" data-id="${x.id}"><span class="lt">${esc(x.text.replace(/^\s*(↳|>)\s*/, '↳ '))}<small>${esc(x.parent && TT(x.parent) ? 'passo de: ' + TT(x.parent).text.replace(/\s*\(\d+\s*XP\)/i, '') : x.block ? R.findBlock(S, x.block)?.title : R.AREAS[x.area])}${dueOf(x) !== '9' ? ' · ' + fmtDM(dueOf(x)) : ''}</small></span><span class="chip">10 MIN</span></button>`).join('')}</div>
      ${R.neuroOn(S, 'pato') ? `<p class="meta" style="margin:10px 0 0">Nem sabe por onde começar? <a href="#" data-act="duck" data-id="${t?.id || ''}">🦆 explique pro PRIMO</a>: o que tentou, o que funcionou, o que não.</p>` : ''}
      <form data-form="sos-tiny" class="row" style="margin-top:10px"><input class="inp grow" name="text" placeholder="ou escreva um micro-passo (ex.: abrir o arquivo)" aria-label="Micro-passo"><button class="btn">OK</button></form>
      <div class="actions"><button class="btn" data-close>FECHAR</button></div>`;
  };
  let cycle = 0;
  const breathe = () => {
    const seq = [['inspira…', 1.15, 2000, 'breathIn'], ['…mais um pouco', 1.3, 1000, null], ['solta devagar', 0.85, 6000, 'breathOut']];
    let i = 0;
    const run = () => {
      if (!document.getElementById('sos')) return;
      if (i >= seq.length) { cycle++; if (cycle >= 3) return phase2(); i = 0; }
      const [label, sc, ms, snd] = seq[i++];
      ring.innerHTML = label; ring.style.transform = `scale(${sc})`; ring.style.transitionDuration = ms + 'ms';
      stepEl.textContent = `suspiro ${cycle + 1}/3`;
      if (snd) sfx(snd);
      sosTimer = setTimeout(run, ms);
    };
    run();
  };
  m.querySelector('#sos-go').onclick = breathe;
  ring.onclick = breathe;
  m.querySelector('#sos-skip').onclick = phase2;
  void td;
}
export function sosTimerFor(text, taskId) {
  let left = 600;
  if (!ambienceOn() && prefs.on !== false) startAmbience();
  const m = openModal(`<div style="text-align:center"><h2>10 minutos na fogueira.</h2><p>${esc(text)}</p><div class="num" id="sos-clock" style="font-size:36px;margin:20px 0;color:var(--accent)">10:00</div>
    <div class="actions" style="justify-content:center"><button class="btn good" id="sos-done">CONSEGUI COMEÇAR</button><button class="btn" data-close>PARAR</button></div></div>`, { onClose: () => clearInterval(sosTimer) });
  clearInterval(sosTimer);
  sosTimer = setInterval(() => { left--; const c = m.querySelector('#sos-clock'); if (c) c.textContent = mmss(left * 1000); if (left <= 0) { clearInterval(sosTimer); sfx('bell'); toast('⏰ 10 minutos! Quer continuar? Já está andando.', 'good'); } }, 1000);
  m.querySelector('#sos-done').onclick = () => { clearInterval(sosTimer); closeModal(); const r = A.sosDone(taskId); toast(r === null ? 'Coragem registrada (o bônus de hoje já foi).' : '🆘 Coragem: +5 XP. Agora é só seguir.', 'good'); };
}
// ───────────────────────── IA: QUEBRAR META ─────────────────────────
async function askClaude(prompt) {
  const sample = typeof window.claude?.use === 'function' ? await window.claude.use('sample') : null;
  if (!sample) throw { code: 'not_granted' };
  if (typeof sample.json === 'function') return await sample.json(prompt, { modelTier: 'default' });
  const res = await sample(prompt, { modelTier: 'default' });
  const mm = String(res.text || '').match(/\{[\s\S]*\}/);
  return JSON.parse(mm ? mm[0] : res.text);
}
export async function runAi(form) {
  const goal = form.goal.value.trim(), ctx = form.ctx.value.trim(), out = form.querySelector('#ai-out'), go = form.querySelector('#ai-go');
  if (!goal) return;
  go.disabled = true;
  out.innerHTML = '<p class="px muted" style="font-size:8px">🤖 pensando…</p>';
  const ch = S.core.chapter || {};
  const prompt = `Você é a "BREAKDOWN MACHINE" de um app brasileiro de produtividade gamificada.
O jogador está no capítulo "${ch.title}" com a missão "${ch.mission}" (por quê: ${ch.why}).
META GRANDE: ${goal}
CONTEXTO: ${ctx || '(nenhum)'}
Regras: 3 a 5 mini-bosses (⚔) em ordem cronológica, cada um um marco verificável ESCRITO COMO A VITÓRIA (ex.: "SEI QUANTO POSSO FINANCIAR"). Cada mini-boss com 2 a 4 passos (↳) de até 2 horas, começando com verbo no infinitivo. Detalhe mais o primeiro. XP de 30 a 60. Tudo em MAIÚSCULAS, português do Brasil, até 60 caracteres por item.
Responda SOMENTE com JSON: {"title":"TÍTULO CURTO","minis":[{"text":"VITÓRIA","xp":30,"steps":["PASSO","PASSO"]}]}`;
  try {
    const r = await askClaude(prompt);
    const plan = { title: String(r.title || goal).toUpperCase().slice(0, 80), minis: (r.minis || []).slice(0, 6).map((x) => ({ text: String(x.text || '').toUpperCase().slice(0, 90), xp: Math.min(100, Math.max(10, +x.xp || 30)), steps: (x.steps || []).slice(0, 5).map((s) => String(s).toUpperCase().slice(0, 90)) })) };
    if (!plan.minis.length) throw new Error('vazio');
    out.innerHTML = `<div class="card" style="margin-top:12px"><h3 class="px" style="font-size:9px">🎯 ${esc(plan.title)}</h3><ul class="tasks" style="margin-top:8px">${plan.minis.map((x) => `<li class="task mini" style="grid-template-columns:1fr auto"><div class="txt">⚔ ${esc(x.text)}</div><span class="chip xp">${x.xp}</span></li>${x.steps.map((s) => `<li class="task step" style="grid-template-columns:1fr auto"><div class="txt">↳ ${esc(s)}</div><span class="chip xp">3</span></li>`).join('')}`).join('')}</ul>
      <div class="row" style="justify-content:flex-end;margin-top:10px"><button type="button" class="btn" id="ai-again">↻ OUTRA</button><button type="button" class="btn pri" id="ai-create">CRIAR NA BREAKDOWN</button></div></div>`;
    out.querySelector('#ai-create').onclick = () => { A.addGoalBlock(plan.title, plan.minis); closeModal(); location.hash = '#quests'; toast('🎯 Meta criada na BREAKDOWN MACHINE', 'good'); };
    out.querySelector('#ai-again').onclick = () => runAi(form);
  } catch (e) {
    out.innerHTML = `<p class="bad">${e?.code === 'not_granted' ? 'A IA só funciona com o app aberto pelo claude.ai (e com a permissão aceita).' : e?.code === 'rate_limited' ? 'Muitos pedidos seguidos. Espere um minuto.' : 'Não consegui gerar agora. Tente de novo.'}</p>`;
  }
  go.disabled = false;
}
