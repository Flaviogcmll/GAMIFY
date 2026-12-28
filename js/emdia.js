// v12.8 ⚡ PÔR EM DIA (pedido do dono: "fico 1 dia, 2 dias, 10 horas sem mexer e rapidinho já consigo pôr tudo em ordem").
// Um passo a passo curto, numa janela só: 1) ATRASADAS, uma por vez, um toque decide · 2) HOJE: no máximo 7 e o SAPO ·
// 3) HÁBITOS dos dias que você não abriu · 4) IDEIAS 💡 · 5) PRONTO (prêmio pequeno, 1 vez por dia).
// Abre SOZINHO quando você volta depois de 10 h sem abrir o app (pela porta.js, a única janela daquela abertura) e pelo ⚡ do topo.
// O 🔀 REVISAR (PRIMO e AGENDA) virou este passo a passo. Liga/desliga: REGRAS → ⚙ A ENGRENAGEM (`neuro.emdia`).
import { S } from './store.js';
import * as R from './rules.js';
import * as A from './actions.js';
import { esc, today, addDays, fmtDM } from './util.js';
import { openModal, closeModal, modalOpen, toast, markBtns } from './ui.js';
import { sfx } from './audio.js';
import { quem, sorte } from './elenco.js';
import { setDue } from './remarcar.js';
import { fixar, soltar } from './fixo.js'; // v13.4: largou no meio = aviso preso até terminar
import { vportInl, vportInlFoco } from './vport.js'; // v13.2: tocar na tarefa mostra o bloco dela

const VISTO = 'gamify-ui:visto', FORA_MS = 10 * 3600e3, DIAS_MAX = 3;
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } } };

// ───── quanto tempo você ficou fora ─────
// "visto" = a última vez que o app esteve aberto NA TELA (anotado a cada minuto e ao esconder). Ao abrir, o anterior diz se você ficou 10 h+ fora.
let volta = +(ls.get(VISTO) || 0); // o "visto" de antes desta abertura (0 = 1ª vez neste aparelho: não abre sozinho)
let pendente = !!volta && Date.now() - volta >= FORA_MS, desde = volta;
const anota = () => { if (!document.hidden) ls.set(VISTO, String(Date.now())); };
anota();
setInterval(anota, 60e3);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { ls.set(VISTO, String(Date.now())); return; }
  const antes = +(ls.get(VISTO) || 0);
  if (antes && Date.now() - antes >= FORA_MS) { pendente = true; desde = antes; setTimeout(() => { if (S.core && !modalOpen()) maybeEmdia(); }, 900); } // voltou pro app aberto depois de 10 h+ (o celular deixa a aba aberta)
  anota();
});

// ───── o que tem pra pôr em dia ─────
const aberta = (t) => R.isOpen(t) && t.st !== 'wait';
const atrasadas = () => { const td = today(); return R.openTasks(S).filter((t) => aberta(t) && t.due && t.due < td && !R.livre(t) && !R.isPlano(S, t)).sort((a, b) => a.due.localeCompare(b.due)); };
const deHoje = () => { const td = today(); return R.openTasks(S).filter((t) => aberta(t) && t.due === td && !R.isPlano(S, t)); };
const ideias = () => S.core?.ideias || [];
/** os dias que você não abriu (até 3 pra trás) + hoje, só os que têm hábito sem marcar */
function diasHab() {
  const hs = S.core?.habits || []; if (!hs.length) return [];
  const td = today(), ini = desde ? new Date(desde).toISOString().slice(0, 10) : addDays(td, -1);
  const out = [];
  for (let i = DIAS_MAX; i >= 0; i--) { const d = addDays(td, -i); if (d < ini && i > 1) continue; const m = S.marks.days[d]?.h || {}; if (hs.some((h) => !m[h.id])) out.push(d); }
  return out;
}

// ───── o passo a passo ─────
let E = null; // { steps, k, fila, i, feitas, t0 }
const PASSOS = { atras: ['⏰', 'ATRASADAS'], hoje: ['☀', 'HOJE'], hab: ['🌱', 'HÁBITOS'], ideias: ['💡', 'IDEIAS'], fim: ['✅', 'PRONTO'] };
function monta() {
  const steps = [];
  if (atrasadas().length) steps.push('atras');
  if (deHoje().length) steps.push('hoje');
  if (diasHab().length) steps.push('hab');
  if (ideias().length) steps.push('ideias');
  steps.push('fim');
  return { steps, k: 0, fila: atrasadas().map((t) => t.id), i: 0, feitas: 0, t0: Date.now() };
}
const temCoisa = () => atrasadas().length || deHoje().length > R.SETE || diasHab().length || ideias().length;
export const emdiaPending = () => !!S.core && pendente && R.neuroOn(S, 'emdia') && !!temCoisa();

/** porta.js chama ao abrir o app: abre sozinho se você ficou 10 h+ fora e tem o que decidir. Devolve se abriu. */
export function maybeEmdia() {
  if (modalOpen() || !emdiaPending()) return false;
  setTimeout(() => { if (!modalOpen()) openEmdia(); }, 700);
  return true;
}
export function openEmdia() {
  pendente = false;
  // v13.4 (pedido do dono: "continuar de onde parei"): se tem um PÔR EM DIA de hoje pela metade, continua dele
  if (!E) { try { const g = JSON.parse(ls.get(ESTADO) || 'null'); if (g && g.d === today() && g.steps?.[g.k] !== 'fim') E = g; } catch { /* */ } }
  if (!E || E.steps[E.k] === 'fim') E = monta();
  draw(true);
}
const ESTADO = 'gamify-ui:emdia-st';
const guarda = () => { if (E) ls.set(ESTADO, JSON.stringify({ ...E, d: today(), ver: '' })); else ls.set(ESTADO, ''); };
/** o texto do aviso preso: null = não sobrou nada (o aviso some) */
function fixoLabel() {
  if (!S.core) return undefined;
  if (!E || E.steps[E.k] === 'fim' || !temCoisa()) { E = null; guarda(); return null; }
  const k = E.steps[E.k], n = k === 'atras' ? atrasadas().length : k === 'hoje' ? deHoje().length : k === 'hab' ? diasHab().length : ideias().length;
  return `⚡ PÔR EM DIA · ${E.k + 1} de ${E.steps.length} · ${PASSOS[k][1]}${n ? ' (' + n + ')' : ''}`;
}
const fechou = () => { guarda(); if (E && E.steps[E.k] !== 'fim') fixar('emdia', { label: fixoLabel, go: openEmdia }); else { E = null; guarda(); soltar('emdia'); } };
// abriu o app com um PÔR EM DIA de hoje pela metade (fechou o app no meio): o aviso já aparece
try { const g = JSON.parse(ls.get(ESTADO) || 'null'); if (g && g.d === today() && g.steps?.[g.k] !== 'fim') { E = g; fixar('emdia', { label: fixoLabel, go: openEmdia }); } } catch { /* */ }

const onde = (t) => { const b = R.findBlock(S, t.block); if (!b) return ''; const w = R.winOf(S, b); return `◆ ${R.blockName ? R.blockName(b) : b.title}${w ? ' · ' + w.name : ''}`; };
const nome = (t) => String(t.text || '').replace(/^\s*(↳|>)+\s*/, '').replace(/\s*\(\d+\s*XP\)/i, '');
const diasAtras = (d) => Math.max(1, Math.round((new Date(today()) - new Date(d)) / 864e5));

function barra() {
  return `<div class="ed-passos">${E.steps.map((k, i) => `<span class="${i === E.k ? 'on' : i < E.k ? 'ok' : ''}">${PASSOS[k][0]} ${PASSOS[k][1]}</span>`).join('')}</div>`;
}
function corpo() {
  const k = E.steps[E.k], td = today();
  if (k === 'atras') {
    while (E.i < E.fila.length && !atrasadas().some((t) => t.id === E.fila[E.i])) E.i++; // resolvida por fora (ou já pulou)
    const t = S.quests.tasks.find((x) => x.id === E.fila[E.i]);
    if (!t) return null;
    return `${quem('rosemia', 2, sorte(['Uma de cada vez, menino. Um toque e passa.', 'O que ficou pra trás? Decide e solta.', 'Sem culpa: hoje, amanhã, depois… ou não vale mais.']))}
      <p class="meta ed-n">${E.i + 1} de ${E.fila.length}</p>
      <div class="ed-card ${t.block ? 'tem-vp' : ''}" data-full="${esc(nome(t))}" ${t.block ? `data-act="ed-ver" data-id="${t.id}" role="button" tabindex="0" title="Ver o bloco dela"` : ''}><small>⏰ atrasada há <b class="num">${diasAtras(t.due)}</b> dia${diasAtras(t.due) > 1 ? 's' : ''} · era pra ${fmtDM(t.due)}</small><h3>${esc(nome(t))}</h3><small class="meta">${esc(onde(t))}${t.block ? ` · <b class="ed-ver-l">${E.ver === t.id ? '▾ esconder o bloco' : '🔭 ver no bloco'}</b>` : ''}</small></div>
      ${E.ver === t.id && t.block ? vportInl(t.block, t.id, '◆ O BLOCO DELA', 'ed-vp') : ''}
      <div class="ed-acts">
        <button class="btn good" data-act="ed-do" data-v="done" data-id="${t.id}">✓ FEITA</button>
        <button class="btn pri" data-act="ed-do" data-v="${td}" data-id="${t.id}">☀ HOJE</button>
        <button class="btn" data-act="ed-do" data-v="${addDays(td, 1)}" data-id="${t.id}">🌙 AMANHÃ</button>
        <button class="btn" data-act="ed-do" data-v="${addDays(td, 7)}" data-id="${t.id}">+7 DIAS</button>
        <button class="btn" data-act="ed-do" data-v="plano" data-id="${t.id}" title="Vira PLANO: sai da frente, sem cobrança">🌱 PLANO</button>
        <button class="btn" data-act="ed-do" data-v="wait" data-id="${t.id}" title="Depende de alguém: vai pro AGUARDANDO">⏳ ESPERANDO</button>
        <button class="btn ghost" data-act="ed-do" data-v="cancel" data-id="${t.id}" title="Cancela a tarefa (o ↩ desfaz)">✕ NÃO VALE MAIS</button>
        <button class="btn ghost" data-act="ed-do" data-v="pula" data-id="${t.id}">⏭ PULAR</button></div>`;
  }
  if (k === 'hoje') {
    const l = deHoje(), sobra = l.length - R.SETE, sapo = l.some((t) => t.prio);
    return `${quem('frog-lipe', 2, sorte(['Ribbit. Qual é o SAPO de hoje? Toca no 🐸 dele.', 'Hoje é dia de quê? No máximo 7, e um SAPO.']))}
      <p class="meta" style="margin:0 0 8px"><b class="num">${l.length}</b> pra hoje${sobra > 0 ? ` · <b class="bad">cabem ${R.SETE}: mande ${sobra} pra amanhã</b>` : ''}${sapo ? '' : ' · toque no 🐸 da que mais importa'}</p>
      <div class="list ed-hoje">${l.map((t) => `<div class="li"><div class="lt ${t.block ? 'tem-vp' : ''}" ${t.block ? `data-act="ed-ver" data-id="${t.id}" title="Ver o bloco dela"` : ''}>${esc(nome(t))}<small>${esc(onde(t))}${t.block ? ` · <b class="ed-ver-l">${E.ver === t.id ? '▾' : '🔭'}</b>` : ''}</small></div><span class="row" style="gap:4px;flex-wrap:nowrap">${markBtns(t, ['prio'])}<button class="btn sm good" data-act="ed-do" data-v="done" data-id="${t.id}" data-lista="1" title="Feita">✓</button><button class="btn sm" data-act="ed-do" data-v="${addDays(td, 1)}" data-id="${t.id}" data-lista="1" title="Pra amanhã">→ AMANHÃ</button></span></div>${E.ver === t.id && t.block ? vportInl(t.block, t.id, '◆ O BLOCO DELA', 'ed-vp') : ''}`).join('') || '<div class="empty">nada pra hoje. 👏</div>'}</div>`;
  }
  if (k === 'hab') {
    const hs = S.core.habits || [];
    return `${quem('eve-la', 1, sorte(['E os hábitos desses dias? Toca no que você fez.', 'Marca o que fez. O que não fez, deixa: nunca duas seguidas.']))}
      ${diasHab().map((d) => { const m = S.marks.days[d]?.h || {}; return `<div class="ed-hab"><b>${d === td ? 'HOJE' : d === addDays(td, -1) ? 'ONTEM' : fmtDM(d)}</b><div class="ed-hab-l">${hs.map((h) => `<button class="btn sm ${m[h.id] === 'x' ? 'good' : m[h.id] === '-' ? 'pri' : 'ghost'}" data-act="ed-hab" data-d="${d}" data-h="${h.id}" data-v="${m[h.id] === 'x' ? '' : 'x'}" title="${esc(h.name)}">${h.icon} ${esc(h.name)}</button>`).join('')}</div></div>`; }).join('') || '<div class="empty">todos marcados. 🌟</div>'}
      <p class="meta" style="margin:8px 0 0">O que não fez, deixa sem marcar: uma falta sozinha não quebra a sequência.</p>`;
  }
  if (k === 'ideias') {
    return `${quem('megg', 3, sorte(['As ideias que você guardou. Vira tarefa ou solta.', 'Cabeça leve: cada ideia ganha um dia ou vai embora.']))}
      <div class="list ed-ideias">${ideias().map((x) => `<div class="li"><div class="lt">${esc(x.text)}<small>${x.at === td ? 'hoje' : fmtDM(x.at)}</small></div><span class="row" style="gap:4px;flex-wrap:wrap;justify-content:flex-end"><button class="btn sm" data-act="ed-ideia" data-id="${x.id}" data-v="${td}">☀ HOJE</button><button class="btn sm" data-act="ed-ideia" data-id="${x.id}" data-v="${addDays(td, 1)}">🌙 AMANHÃ</button><button class="btn sm" data-act="ed-ideia" data-id="${x.id}" data-v="plano">🌱 PLANO</button><button class="btn sm ghost" data-act="ed-ideia" data-id="${x.id}" data-v="del" title="Apagar">🗑</button></span></div>`).join('') || '<div class="empty">nenhuma ideia guardada.</div>'}</div>
      <p class="meta" style="margin:8px 0 0">Vira tarefa no 📥 AVULSAS da GERAL. Pra escolher o bloco, abra a 💡 do topo depois.</p>`;
  }
  // fim
  const seg = Math.round((Date.now() - E.t0) / 1000), xp = E.feitas ? A.emdiaBonus() : 0;
  const sapo = deHoje().find((t) => t.prio), atr = atrasadas().length;
  return `${quem('primo', 1, sorte(['Tudo em ordem, uai. Agora é só seguir o dia.', 'Pronto! Casa arrumada, cabeça leve.']))}
    <div class="ed-fim"><b>✅ Tudo em dia</b><span><b class="num">${E.feitas}</b> decisões em <b class="num">${seg < 60 ? seg + ' s' : Math.round(seg / 60) + ' min'}</b>${xp ? ` · <b class="acc">+${xp} XP</b>` : ''}</span>
      ${sapo ? `<span>🐸 SAPO de hoje: <b>${esc(nome(sapo))}</b></span>` : ''}${atr ? `<span class="meta">${atr} atrasada${atr > 1 ? 's' : ''} ficou pra depois (você pulou).</span>` : ''}</div>`;
}
function draw(first = false) {
  if (!E) return;
  let html = corpo();
  while (html === null) { E.k++; html = corpo(); } // passo que acabou: vai pro próximo
  const k = E.steps[E.k], ult = k === 'fim';
  const m = `<div class="emdia">${barra()}<h2>⚡ pôr em dia</h2>${html}
    <div class="actions">${ult ? `${document.querySelector('#inbox:not([hidden])') ? '<button class="btn" data-act="ed-inbox">🎒 BOLSA</button>' : ''}<button class="btn pri" data-close>PRONTO ▸</button>` : `<button class="btn ghost" data-close>SAIR</button>${k === 'atras' ? '' : '<button class="btn pri" data-act="ed-prox">PRÓXIMO ▸</button>'}${k === 'atras' ? '<button class="btn pri" data-act="ed-passo">PULAR TODAS ▸</button>' : ''}`}</div></div>`;
  const cur = document.querySelector('.modal .emdia');
  if (cur && !first) { cur.outerHTML = m; window.__deaccent?.(document.querySelector('.modal')); }
  else openModal(m, { wide: true, onClose: fechou });
  soltar('emdia'); guarda();
  vportInlFoco(document.querySelector('.modal .emdia') || document);
}
/** depois de uma ação que pode ter aberto outra janela (o adiar pergunta às vezes), volta pro passo a passo */
const volta2 = () => setTimeout(() => { if (!E) return; if (document.querySelector('.modal .emdia')) draw(); else if (!modalOpen()) draw(true); }, 60);

export function extendEmdia(ACTIONS) {
  Object.assign(ACTIONS, {
    emdia: () => openEmdia(),
    'plan-change': () => openEmdia(), // o 🔀 REVISAR (PRIMO e AGENDA) virou o PÔR EM DIA
    'ed-ver': (d) => { E.ver = E.ver === d.id ? '' : d.id; sfx('tab'); draw(); }, // v13.2 (pedido do dono): tocar na tarefa mostra o bloco dela ali mesmo
    'ed-prox': () => { E.k++; E.i = 0; sfx('tab'); draw(); },
    'ed-passo': () => { E.k++; E.i = 0; sfx('tab'); draw(); },
    'ed-inbox': () => { closeModal(); setTimeout(() => ACTIONS.inbox?.(), 80); },
    'ed-hab': (d) => { A.setHabit(d.d, d.h, d.v || ''); sfx(d.v === 'x' ? 'habit' : 'tab'); draw(); },
    'ed-do': async (d) => {
      const id = d.id, v = d.v, lista = !!d.lista;
      if (v === 'pula') { E.i++; sfx('tab'); return draw(); }
      if (v === 'done') { A.setStatus(id, 'done'); sfx('check'); }
      else if (v === 'wait') { A.setStatus(id, 'wait'); sfx('tab'); }
      else if (v === 'cancel') { A.setStatus(id, 'cancel'); sfx('trash'); }
      else if (v === 'plano') { const ok = await setDue(id, '', { quick: true, reopen: volta2 }); if (ok !== false) A.setPlano('t', id, true, ''); sfx('tab'); }
      else { const ok = await setDue(id, v, { quick: true, reopen: volta2 }); if (ok === false) return volta2(); sfx('tab'); }
      E.feitas++;
      if (!lista) E.i++;
      volta2();
    },
    'ed-ideia': (d) => {
      const x = ideias().find((i) => i.id === d.id); if (!x) return;
      if (d.v === 'del') { A.delIdeia(x.id, true); sfx('trash'); E.feitas++; return draw(); }
      A.batch('ideia virou tarefa', () => {
        const bid = A.avulsasBlock('bd'), antes = new Set(S.quests.tasks.map((t) => t.id));
        A.addTask({ text: x.text, block: bid, due: d.v === 'plano' ? null : d.v });
        const nova = S.quests.tasks.find((t) => !antes.has(t.id));
        if (nova && d.v === 'plano') A.setPlano('t', nova.id, true, '');
        A.delIdeia(x.id, true);
      }, d.v === 'plano' ? '🌱 Ideia virou PLANO na GERAL.' : `☐ Ideia virou tarefa pra ${fmtDM(d.v)} na GERAL.`);
      sfx('tab'); E.feitas++; draw();
    },
  });
}
void toast;
