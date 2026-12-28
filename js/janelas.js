// JANELAS das coisas: tarefa, bloco, boss, ritual, hábitos, distribuir, modelos de passos, baú misterioso e o tour.
// (saiu do app.js na faxina técnica; os cliques continuam no ACTIONS/FORMS do app.js)
import { moverBtns } from './mover.js'; // v13.2
import { moveOptions } from './organiza.js';
import { isMoney, valorField } from './pagamentos.js';
import { ateField, diasField, folgaBox } from './campos.js';
import { quem, sorte } from './elenco.js';
import { S } from './store.js';
import * as A from './actions.js';
import * as R from './rules.js';
import { esc, today, addDays, weekday, fmtDM, fmtN, DOW, diffDays } from './util.js';
import { openModal, closeModal, toast, segBar, passosEd } from './ui.js';
import { px } from './icons.js';
import { confetti } from './fx.js';
import { sfx } from './audio.js';
import { imgSection, fillImgs } from './imgs.js';
import { vportMount, vportInl, vportInlFoco } from './vport.js'; // v13.1: o bloco da tarefa em cima da janela

// ───────────────────────── JANELAS ─────────────────────────
const MARK_RE = { star: /⭐\s*/g, home: /🛡\s*/g, money: /\s*💰/g, xp: /\s*\(\d+\s*XP\)/gi };
/** v10.7: o texto guarda só o tipo (↳ passo) e o XP fixo "(NXP)"; os marcadores moram em campos (A.stripMarks tira os símbolos digitados) */
export function rebuildText(text, { xp, kind }) {
  let t = A.stripMarks(A.normalizeMoney(text)).text.replace(MARK_RE.xp, '').trim();
  if (kind != null) t = (kind === 'step' ? '↳ ' : '') + t.replace(/^(⚔|↳|>)\s*/, '');
  if (xp) t += ` (${xp}XP)`;
  return t.trim();
}
// v9.5 (pedido do dono): a COR vem do PRAZO sozinha. Na janela só dá pra escolher AUTOMÁTICA, AGUARDANDO ou PARADO
const swatches = (cur, due = null) => { const auto = R.autoCor(S, due), nm = { red: 'PRA HOJE', yellow: 'ESSA SEMANA', green: 'MAIS PRA FRENTE', '': 'SEM PRAZO' }[auto], tone = { red: 'urg', yellow: 'atencao', green: 'ok', '': 'none' }[auto];
  const k0 = cur === 'wait' || cur === 'black' ? cur : '';
  return `<div class="swatches">${[['', `AUTOMÁTICA: ${nm}`, tone, 'A cor sai do prazo: hoje ou atrasada PRA HOJE, até 7 dias ESSA SEMANA, depois MAIS PRA FRENTE'], ['wait', 'AGUARDANDO', 'espera', 'Depende de outra pessoa ou de outra coisa'], ['black', 'PARADO', 'neutro', 'Parado de propósito']].map(([k, n, tn, tip]) => `<label class="csw" title="${tip}"><input type="radio" name="color" value="${k}" ${k0 === k ? 'checked' : ''}><i data-tone="${tn}"></i><span>${n}</span></label>`).join('')}</div>`; };
/** marcador redondo (checkbox ou radio) com legenda ao passar o mouse */
const pill = (type, name, value, on, label, tip) => `<label class="pill" title="${tip}"><input type="${type}" name="${name}" ${value != null ? `value="${value}"` : ''} ${on ? 'checked' : ''}><span>${label}</span></label>`;
/** v10.8 FICHA SIMPLES (pedido do dono: janelas mais visuais): marcador grande = ícone + nome curto; atalhos de prazo; o resto em ⚙ MAIS OPÇÕES */
const mkb = (name, on, icon, label, tip) => `<label class="mkb" title="${tip}"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}><b>${icon}</b><small>${label}</small></label>`;
/** v12.5 🧮 CONTAGEM: preço de cada vez (opcional) e quantas foram nos últimos meses */
const contaBox = (b) => { const log = b.conta?.log || [], pr = b.conta?.preco || 0, td = today(), meses = [0, 1, 2, 3, 4, 5].map((i) => { const d = new Date(td.slice(0, 7) + '-15T12:00'); d.setMonth(d.getMonth() - i); return d.toISOString().slice(0, 7); });
  const nOf = (m) => log.filter((x) => x.d.slice(0, 7) === m).length;
  return `<div class="conta-box" ${b.conta ? '' : 'hidden'}><label class="lbl">🧮 Contagem <span class="meta">· o ＋ fica no cabeçalho do bloco</span></label>
    <div class="row"><label>$ por vez <input class="inp" type="number" min="0" step="0.01" name="conta_preco" value="${pr || ''}" placeholder="opcional" style="width:110px;display:inline-block"></label></div>
    <p class="meta conta-hist">${meses.map((m) => { const n = nOf(m); return `<span><b>${m.slice(5)}/${m.slice(2, 4)}</b> ${n}x${pr && n ? ` = $ ${(n * pr).toLocaleString('pt-BR')}` : ''}</span>`; }).join(' · ')}</p></div>`; };
document.addEventListener('change', (e) => { if (e.target.name !== 'conta') return; const box = e.target.closest('form')?.querySelector('.conta-box'); if (box) box.hidden = !e.target.checked; });
/** v10.16 📌 COMPROMISSO × 🌱 PLANO: a natureza da tarefa/bloco. PLANO esconde o prazo e mostra o MÊS (ou algum dia) */
const natuField = (x, kind) => { const pl = !!x.plano; return `<div class="natu" role="radiogroup" aria-label="Compromisso ou plano">
  <label class="natu-o ${pl ? '' : 'on'}" title="Tem dia e é cobrado: prazo, moscas, Praga, custo de adiar"><input type="radio" name="natu" value="comp" ${pl ? '' : 'checked'}><span>📌 COMPROMISSO</span></label>
  <label class="natu-o plano ${pl ? 'on' : ''}" title="Meta futura, algo que quero fazer: só um MÊS (ou algum dia), sem cobrança"><input type="radio" name="natu" value="plano" ${pl ? 'checked' : ''}><span>🌱 PLANO</span></label>
  <span class="natu-mes"><input class="inp" type="month" name="mes" value="${esc(x.mes || '')}" aria-label="Mês do plano" style="width:auto"><small class="meta">vazio = algum dia</small></span></div>`; };
document.addEventListener('change', (e) => { const r = e.target.closest?.('[name=natu]'); if (!r) return; const f = r.closest('form'); f?.classList.toggle('is-plano', r.value === 'plano'); f?.querySelectorAll('.natu-o').forEach((l) => l.classList.toggle('on', l.querySelector('input').checked)); });
const quickDue = (td) => [['HOJE', td], ['AMANHÃ', addDays(td, 1)], ['+7', addDays(td, 7)], ['SEM', '']].map(([n, d]) => `<button type="button" class="pill" data-act="due-quick" data-d="${d}"><span>${n}</span></button>`).join('');
/* v13.2 (pedido do dono): na janela do BLOCO e do BOSS o ⚙ MAIS OPÇÕES abre sempre recolhido (fechado = true) */
const mais = (hint, body, fechado) => `<details class="mais" ${!fechado && localStorage.getItem('gamify-ui:mais2') === '1' ? 'open' : ''}><summary>⚙ MAIS OPÇÕES${hint ? ` <span class="meta">${hint}</span>` : ''}</summary>${body}</details>`;
addEventListener('toggle', (e) => { if (e.target.matches?.('details.mais')) localStorage.setItem('gamify-ui:mais2', e.target.open ? '1' : '0'); }, true);
/** v10.7 (pedido do dono: "não consigo pôr por que um BLOCO está aguardando; padronizar"): a MESMA caixa de AGUARDANDO na tarefa e no bloco.
 *  x = tarefa ou bloco. Quem segura (pessoa/órgão) e/ou de quem depende (tarefa ou bloco inteiro: libera sozinho quando ele termina). */
function waitBox(x) {
  const own = x.title != null ? new Set(S.quests.tasks.filter((t) => t.block === x.id).map((t) => t.id)) : new Set([x.id]);
  return `<div class="waitbox"><label class="lbl" for="w-who">⏳ Aguardando quem ou o quê</label><div class="row">
      <input class="inp grow" id="w-who" name="who" value="${esc(x.who || '')}" list="who-list" placeholder="PREFEITURA, CLIENTE, FULANO…" autocomplete="off"><datalist id="who-list">${R.people(S).map((n) => `<option value="${esc(n)}">`).join('')}</datalist>
      <div class="dep-box"><input class="inp dep-q" data-dep-q placeholder="🔍 depende de…" aria-label="Procurar a tarefa ou o bloco" autocomplete="off"><select class="inp" name="dep" aria-label="Depende de outra tarefa ou de um bloco inteiro"><option value="">— não depende de outra tarefa —</option><optgroup label="TAREFAS">${R.openTasks(S).filter((y) => !own.has(y.id) && y.dep !== x.id).sort((y, z) => (y.block === (x.block || x.id) ? 0 : 1) - (z.block === (x.block || x.id) ? 0 : 1) || y.text.localeCompare(z.text)).map((y) => `<option value="${y.id}" ${x.dep === y.id ? 'selected' : ''}>🔗 ${esc(y.text.replace(/\s*\(\d+\s*XP\)/i, '').slice(0, 60))}</option>`).join('')}</optgroup><optgroup label="BLOCOS INTEIROS (libera quando o bloco fechar)">${S.quests.blocks.filter((b) => b.st !== 'done' && b.id !== (x.block || x.id)).sort((a, z) => a.title.localeCompare(z.title)).map((b) => `<option value="${b.id}" ${x.dep === b.id ? 'selected' : ''}>▣ ${esc(b.title.slice(0, 60))}</option>`).join('')}</optgroup></select></div></div></div>`;
}
/** v10.7 🔁 VOLTA SOZINHA (pedido do dono): o vai e volta pode voltar num dia certo depois de feito (a cada N dias, toda quarta, dia 10 e 20).
 *  Aparece quando o 🔁 está marcado. Mesmo formato dos rituais (every · wd · doms). */
export function voltaField(t, on) {
  const v = t.volta || {}, mode = v.wd?.length ? 'wd' : v.doms?.length ? 'dom' : 'n', DW = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
  // v12.2 (pedido do dono: "remove isso de COM DIA CERTO e SEM COBRANÇA, só complica"): todo 🔁 tem dia e é cobrado como tarefa
  return `<div class="volta-box" ${on ? '' : 'hidden'}>
    <label class="lbl">🔁 Repete <span class="meta">· depois de feito, volta</span></label>
    <div class="pills">${[['n', 'A CADA N DIAS'], ['wd', 'DIA DA SEMANA'], ['dom', 'DIAS DO MÊS']].map(([k, n]) => pill('radio', 'volta_mode', k, mode === k, n, '')).join('')}</div>
    <div class="row volta-opts" style="gap:6px;flex-wrap:wrap;margin-top:6px"><label class="volta-n">a cada <input class="inp" type="number" name="volta_n" min="1" max="90" value="${v.every || 7}" style="width:70px;display:inline-block"> dias</label>
      <span class="volta-wd">${DW.map((n, i) => `<label class="pill"><input type="checkbox" name="volta_wd" value="${i}" ${v.wd?.includes(i) ? 'checked' : ''}><span>${n}</span></label>`).join('')}</span>
      <label class="volta-dom">dias <input class="inp" name="volta_doms" value="${esc((v.doms || []).join(', '))}" placeholder="10, 20" style="width:110px;display:inline-block"></label></div></div>`;
}
/** v12: o 🔁 RITUAL (tarefa e bloco): liga e mostra o jeito de repetir */
/** v12.1 (pedido do dono): o 🔁 RITUAL é um botão da fileira dos marcadores; ligado, mostra embaixo o jeito de repetir (voltaField) */
// v12.4 (pedido do dono): na janela RITUAIS o marcador é 🔁 RITUAL (cobrado: tem dia, atrasar chama a Praga);
// em qualquer outro bloco é ↩ VAI E VOLTA (sem cobrança: fez, ela sai e volta sozinha no dia; aparece separada na janela RITUAIS)
const naRit = (b) => b?.win === R.RIT_WIN;
const ritMkb = (on, rit) => rit ? mkb('cycle', on, '🔁', 'RITUAL', 'Se repete sozinho, com dia certo: atrasar chama a Praga')
  : mkb('cycle', on, '↩', 'VAI E VOLTA', 'Fez, ela sai e volta sozinha no dia. Sem cobrança. Aparece na janela RITUAIS, na parte VAI E VOLTA');
// v12.4: cobrado = mora na janela RITUAIS (ritual); fora dela é VAI E VOLTA (sem cobrança). O syncLists acerta se mudar de lugar.
export const cobraOf = (f) => { if (!f.cycle?.checked) return undefined; const t = S.quests.tasks.find((x) => x.id === f.dataset.id), b = t ? R.findBlock(S, t.block) : R.findBlock(S, f.dataset.id); return naRit(b) || undefined; };
export const voltaOf = (f) => { const m = f.querySelector('[name=volta_mode]:checked')?.value || ''; if (!f.cycle?.checked) return undefined; if (!m) return cobraOf(f) ? { every: 7 } : undefined; /* v12: COBRADO sempre tem um jeito de repetir */
  if (m === 'n') return { every: +f.volta_n.value > 0 ? +f.volta_n.value : 7 };
  if (m === 'wd') { const wd = [...f.querySelectorAll('[name=volta_wd]:checked')].map((x) => +x.value); return wd.length ? { wd } : { every: 7 }; }
  const doms = String(f.volta_doms.value).split(/[^\d]+/).map(Number).filter((n) => n >= 1 && n <= 31); return doms.length ? { doms } : { every: 7 }; };
/** v10.7: o mesmo jeito de salvar o AGUARDANDO da tarefa e do bloco (escolher outra cor tira do AGUARDANDO e apaga o "quem") */
export function waitPatch(x, f, col, patch) {
  const who = f.who?.value.trim().toUpperCase() || undefined, dep = f.dep?.value || undefined, open = !x.st || x.st === 'doing' || x.st === 'wait', wasWait = x.st === 'wait';
  patch.who = who; patch.dep = dep;
  if (col === 'wait' || (!wasWait && (who || dep))) { if (open) patch.st = 'wait'; }
  else { patch.color = col || undefined; if (wasWait) { patch.st = ''; patch.who = undefined; patch.dep = undefined; } }
  if (f.ate) patch.ate = (col === 'black' || col === 'wait' || patch.st === 'wait') && f.ate.value ? f.ate.value : undefined; // ⏸ PARADO ATÉ / ⏳ AGUARDANDO ATÉ
  return patch;
}
export function editTask(id) {
  const t = S.quests.tasks.find((x) => x.id === id);
  if (!t) return;
  const p = R.parse(t), now = R.taskXp(S, t), td = today();
  const st = t.st === 'done' || t.st === 'cancel' ? t.st : '';
  const color = t.st === 'wait' ? 'wait' : t.color || '';
  const suggestCycle = t.cycle === undefined && /PREFEITURA|APROVA|AN[AÁ]LISE|PROTOCOLO/i.test(t.text);
  const where = t.block ? R.findBlock(S, t.block)?.title || '' : R.areaName(t.area);
  const mdl = openModal(`<form data-form="task" data-id="${id}" autocomplete="off" class="mform ${t.plano ? 'is-plano' : ''}">
    <div class="mhead"><span class="mtype">${p.mini ? '⚔ mini-boss' : p.step ? '↳ passo' : 'tarefa'}</span><span class="mwhere">${esc(where)}</span>
      <span class="chip xp" title="${now.parts.length ? esc(now.parts.join(' · ')) : 'XP desta tarefa'}">${t.st === 'done' ? `+${t.xp}` : now.xp} XP</span></div>
    <textarea class="inp mtitle" id="t-text" name="text" rows="2" aria-label="Texto" autofocus>${esc(t.text.replace(MARK_RE.star, '').replace(MARK_RE.home, '').replace(MARK_RE.xp, '').replace(/💰/g, '$').replace(/^(⚔|↳|>)\s*/, '').trim())}</textarea>${(t.pragaLog || []).length ? `<p class="meta" title="Motivos que você escreveu ao remarcar um TREM TRAPAIADO">🐛 ${t.pragaLog.map((x) => `${esc(x.d.slice(8))}/${esc(x.d.slice(5, 7))}: ${esc(x.why)}`).join(' · ')}</p>` : ''}
    ${(() => { const b = [R.isOpen(t) && `<button type="button" class="btn sm pri" data-act="comecar5" data-id="${id}" title="Só começar: 5 minutos e pronto. Aguentou = vitória pequena (+${R.COMECO_XP} XP). Continuar é escolha.">▶ COMEÇAR 5 MIN</button>`, R.isOpen(t) && `<button type="button" class="btn sm" data-act="foco-open" data-id="${id}" title="Esconde o resto do app: só esta tarefa, os passos e o cronômetro">🔥 MODO FOCO</button>`, t.block && !p.step && `<button type="button" class="btn sm" data-act="add-step" data-id="${id}">+ ↳ PASSO</button>`, t.parent && `<button type="button" class="btn sm" data-act="unnest" data-id="${id}" title="Deixa de ser passo e vira uma tarefa normal do bloco (os passos dela vão junto)">↰ VIRAR TAREFA</button>`, moverBtns(t)].filter(Boolean); return b.length ? `<div class="macts">${b.join('')}</div>` : ''; })()}
    <div class="ficha">
    ${R.isOpen(t) ? natuField(t, 't') : ''}
    <label class="lbl" for="t-due">📅 Prazo</label><div class="row qd-row">${quickDue(td)}<input class="inp" type="date" id="t-due" name="due" value="${t.due || ''}" style="width:auto">
      ${t.due ? `<span class="minfo" title="${t.due < td ? `Atrasada: concluir agora paga ${Math.round(Math.max(R.C.LATE_MIN, 1 - R.C.LATE_DAY * diffDays(t.due, td)) * 100)}% do XP. ` : ''}Adiar é grátis, mas junta mosca (2ª vez: ⭐ CHATA · 5ª: LAMBEHOMI). Antecipar é de graça.">${t.due < td ? '⏰' : 'ⓘ'}${t.rs ? ` remarcada ${t.rs}x` : ''}</span>` : ''}${t.due && R.isOpen(t) ? `<button type="button" class="btn sm adiar-sem" data-act="adiar-sem" data-id="${id}" title="Tira a data e deixa pra depois. Conta como adiar: junta mosca">⏸ ADIAR SEM DATA</button>` : ''}</div>
    <label class="lbl">Cor</label>${swatches(color, t.due)}
    <label class="lbl">Marcadores <span class="meta">· toque pra ligar</span></label><div class="mkrow">${mkb('prio', t.prio, '🐸', 'SAPO', 'A que importa: sobe pro topo da fila e o PRIMO cobra ela primeiro')}${mkb('star', p.star, '⭐', 'CHATA', 'Tarefa que você vive adiando: vale x2 (2 adiamentos e ela vira chata sozinha)')}${mkb('quick', p.quick, '⚡', '15 MIN', 'Menos de 15 min: sobe pro topo do bloco e aparece no ⚡ PEGAR NO TRANCO do MEU DIA')}${mkb('home', p.home, '🛡', 'CASA', 'Casa e família: vale mais')}${mkb('money', p.money, '$', 'DINHEIRO', 'Traz dinheiro: vale x1,5')}${mkb('mini', p.mini, '⚔', 'MINI-BOSS', 'Uma vitória no meio do caminho: vale mais XP, solta fogos e dá o BAÚ NA PARADA')}${ritMkb(!!t.cycle || suggestCycle, naRit(R.findBlock(S, t.block)))}</div>${valorField(t, p.money)}
    ${voltaField(t, !!t.cycle || suggestCycle)}</div>
    ${waitBox(t)}
    ${R.isOpen(t) ? ateField(t, color, 'ela') : ''}
    ${R.reschedLocked(S, t) && R.isOpen(t) ? `<div class="boxlock"><b>🔒 Já remarcada ${t.rs}x.</b> Pra empurrar de novo, marque um horário e quanto tempo (time box). Ou cancele: se não vale fazer, tudo bem.
      <div class="row" style="margin-top:6px"><label>⏰ às <input class="inp" type="time" name="box_at" value="${esc(t.box?.at || t.at || '')}" style="width:auto;display:inline-block"></label>
      ${['08:00', '10:00', '14:00', '16:00', '19:00'].map((h) => `<button type="button" class="pill" data-act="set-field" data-name="box_at" data-v="${h}"><span>${h}</span></button>`).join('')}</div><div class="row" style="margin-top:6px">
      <label>por <select class="inp" name="box_min" style="width:auto;display:inline-block">${[15, 25, 50, 90].map((m) => `<option value="${m}" ${(t.box?.min || 25) === m ? 'selected' : ''}>${m} min</option>`).join('')}</select></label></div></div>` : t.box ? `<p class="meta" style="margin:4px 0 0">⏰ time box: ${esc(t.box.at)} · ${t.box.min} min</p>` : ''}
    ${mais(`${[t.dias?.length && `📅 ${t.dias.length} dia(s)`, t.imgs?.length && `🖼 ${t.imgs.length}`, p.xpFix && `${p.xpFix} XP fixo`, p.step && '↳ passo', t.at && `⏰ ${t.at}`, t.plano && '🌱 plano', t.cat && !t.block && 'assunto'].filter(Boolean).join(' · ')}`, `
    <label class="lbl">Status</label><div class="pills">${[['', '○ ABERTA', 'Ainda por fazer'], ['done', '✓ FEITA', 'Concluída (ganha o XP)'], ['cancel', '✕ CANCELADA', 'Não vale mais: sem XP e sem punição']].map(([k, n, tip]) => `<button type="button" class="pill ${st === k ? 'on' : ''}" data-act="set-status" data-id="${id}" data-st="${k}" title="${tip}"><span>${n}</span></button>`).join('')}</div>
    <label class="lbl">⏰ Horário <span class="meta">· aparece no MEU DIA, com aviso antes</span></label><div class="row"><input class="inp" type="time" name="at" value="${esc(t.at || '')}" style="width:auto" aria-label="Horário"><select class="inp" name="aviso" style="width:auto" aria-label="Aviso antes do horário" title="Quando o app avisa antes do horário (só com o app aberto)">${[['', '⏰ 10 min antes'], ['30', '⏰ 30 min antes'], ['60', '⏰ 1 h antes'], ['1440', '⏰ 1 dia antes'], ['0', '🔕 sem aviso']].map(([v, n]) => `<option value="${v}" ${String(t.aviso ?? '') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    ${R.isOpen(t) ? folgaBox(t.due, id) : ''}
  ${t.block ? '' : `<label class="lbl" for="t-cat">Assunto <span class="meta">· o grupo dela na TODAS (sem assunto = CAIXA DE ENTRADA)</span></label><select class="inp" id="t-cat" name="cat">${R.assuntos(S).map(([k, n]) => `<option value="${k}" ${R.catOf(S, t) === k ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`}
    ${R.isOpen(t) ? diasField(t) : ''}
    ${R.isOpen(t) ? `<label class="lbl" for="t-move">📦 Mudar de lugar <span class="meta">· outro bloco (de qualquer janela) ou virar um bloco novo</span></label><select class="inp" id="t-move" name="move">${moveOptions(t)}</select>` : ''}
    <label class="lbl">Tipo</label><div class="pills">${pill('radio', 'kind', '', !p.step, '• tarefa', 'Tarefa comum')}${pill('radio', 'kind', 'step', p.step, '↳ passo', 'Ação pequena embaixo de outra')}</div>
    <label class="lbl">XP</label><div class="pills xpset">${[['', 'AUTO'], [5, '5'], [10, '10'], [30, '30'], [60, '60'], [100, '100']].map(([v, n]) => `<button type="button" class="pill ${String(p.xpFix ?? '') === String(v) ? 'on' : ''}" data-act="xp-preset" data-v="${v}"><span>${n}</span></button>`).join('')}<input class="inp" type="number" min="1" name="xp" value="${p.xpFix ?? ''}" placeholder="outro" aria-label="XP fixo" style="width:76px"></div>
    ${(t.duck || []).length ? `<p class="meta" style="margin:8px 0 0">🦆 ${esc([t.duck.at(-1).tried, t.duck.at(-1).nok].filter(Boolean).join(' · ').slice(0, 140))} <a href="#" data-act="duck" data-id="${id}">explicar de novo</a></p>` : ''}
    ${imgSection(t)}`)}
    <div class="actions"><div class="left">
      <button type="button" class="btn sm goto" data-act="jump" data-id="${id}" title="Fecha a janela, vai até ela nas MISSÕES e faz piscar">📍 IR ATÉ</button><button type="button" class="btn sm danger" data-act="del-task" data-id="${id}">APAGAR</button></div>
      <button type="button" class="btn" data-close>FECHAR</button><button class="btn pri">SALVAR</button></div></form>`, { wide: true });
  fillImgs();
  if (t.block) vportMount(mdl, t.block, id);
}
export function editBlock(id) {
  const b = S.quests.blocks.find((x) => x.id === id);
  if (!b) return;
  // v10 (pedido do dono: "a janela do bloco tá muito diferente da da tarefa"): MESMA ordem e as MESMAS peças da janela da tarefa:
  // cabeçalho → título → [andamento | cor] → prazo com atalhos → marcadores → XP → mudar de lugar → ações
  const color = b.st === 'wait' ? 'wait' : b.color, td = today();
  const items = S.quests.tasks.filter((t) => t.block === b.id && t.st !== 'cancel'), open = items.filter(R.isOpen), done = items.length - open.length;
  const p = R.parse(b), xpFix = p.xpFix ?? '';
  const where = R.winOf(S, b)?.name || R.GROUPS[b.group]?.name || '';
  openModal(`<form data-form="block" data-id="${id}" autocomplete="off" class="mform ${b.plano ? 'is-plano' : ''}">
    <div class="mhead"><span class="mtype">${b.group === 'bs' ? '👹 boss' : '▣ bloco'}</span><span class="mwhere">${esc(where)}</span>
      <span class="chip xp" title="Fechar o bloco vale isso${R.projectValue(b.title) ? ` · projeto de ${fmtN(R.projectValue(b.title))}` : ''}">${R.blockXp(b)} XP</span></div>
    <textarea class="inp mtitle" id="b-title" name="title" rows="2" aria-label="Título" autofocus>${esc(b.title.replace(/💰/g, '$').replace(/\s*\(\d+\s*XP\)/i, '').replace(/^(\s*(?:🎯|⭐|🛡)\uFE0F?\s*)+/u, ''))}</textarea>
    ${b.pronto ? `<p class="qb-pronto" title="Definido no 🧩 QUEBRAR">🏁 <b>PRONTO QUANDO:</b> ${esc(b.pronto)}</p>` : ''}${b.why ? `<p class="qb-pronto" title="Definido no 🧩 QUEBRAR">💡 <b>POR QUE IMPORTA:</b> ${esc(b.why)}</p>` : ''}
    ${(() => { const x = [b.st !== 'done' && `<button type="button" class="btn sm pri" data-act="quebrar" data-id="${id}" title="O PRIMO te ajuda a quebrar em marcos ⚔ e no próximo passo">🧩 QUEBRAR</button>`, isMoney(b) && `<button type="button" class="btn sm" data-act="pay-open" data-id="${id}" title="Quanto entrou e quanto falta">💰 PAGAMENTOS</button>`, b.st !== 'done' && `<button type="button" class="btn sm" data-act="review-block" data-id="${id}" title="Olhei e está tudo em ordem (2 dias)">👁 ${R.reviewed(b) ? 'REVISADO ✓' : 'REVISAR'}</button>`, b.st !== 'done' && `<button type="button" class="btn sm" data-act="explodir" data-id="${id}" title="Cada tarefa em aberto vira um bloco; o bloco morre (as feitas vão pro ARQUIVO)">💥 EXPLODIR</button>`].filter(Boolean); return x.length ? `<div class="macts">${x.join('')}</div>` : ''; })()}
    <div class="ficha">
    ${b.st !== 'done' && b.group !== 'bs' ? natuField(b, 'b') : ''}
    <div class="msplit">
      <div><label class="lbl">Andamento</label>${segBar(items.length ? done / items.length : 0, 'good sm')}<p class="meta" style="margin:6px 0 0">${done}/${items.length} feitas${open.length ? ` · ${open.length} em aberto` : ''}</p>
        ${open.length && b.st !== 'done' ? `<button type="button" class="btn sm" data-act="done-all" data-id="${id}" title="Concluir todas as tarefas deste bloco" style="margin-top:6px">✓ CONCLUIR TUDO</button>` : ''}</div>
      <div><label class="lbl">Cor</label>${swatches(color, R.blockDue(S, b))}</div></div>
    <label class="lbl" for="b-due">📅 Prazo final <span class="meta">· só do bloco (as subtarefas têm o prazo delas)</span></label><div class="row">${quickDue(td)}<input class="inp" type="date" id="b-due" name="due" value="${b.due || ''}" style="width:auto"></div>
    <label class="lbl">Marcadores <span class="meta">· toque pra ligar</span></label><div class="mkrow">${mkb('prio', !!b.prio, '🐸', 'SAPO', 'O bloco que importa agora: o PRIMO cobra ele primeiro')}${mkb('star', p.star, '⭐', 'CHATO', 'O bloco que você vive adiando')}${mkb('home', p.home, '🛡', 'CASA', 'Casa e família')}${mkb('money', p.money || R.projectValue(b.title) > 0, '$', 'DINHEIRO', 'Mexe com dinheiro: ganha o 💰 PAGAMENTOS (quanto entrou e quanto falta)')}${mkb('goal', p.goal, '🎯', 'META', 'Uma meta grande (vale mais XP)')}${b.st !== 'done' && b.group !== 'bs' ? ritMkb(!!b.cycle, naRit(b)) : ''}${mkb('conta', !!b.conta, '🧮', 'CONTAGEM', 'Conta quantas vezes no mês (ex.: marmitas): ＋1 no cabeçalho do bloco; com preço, mostra quanto deu')}</div>${contaBox(b)}<p class="meta valor-box" ${p.money || R.projectValue(b.title) > 0 ? '' : 'hidden'} style="margin:6px 0 0">💰 O valor do bloco, o que já entrou e o que falta ficam em <b>💰 PAGAMENTOS</b> (botão aqui embaixo${isMoney(b) ? '' : ', aparece depois de SALVAR'}). Valor de uma tarefa só: ligue o $ na janela dela.</p></div>
    ${b.st !== 'done' && b.group !== 'bs' ? voltaField(b, !!b.cycle) : ''}
    ${b.st !== 'done' ? waitBox(b) : ''}
    ${b.st !== 'done' ? ateField(b, color, 'ele') : ''}
    ${mais(`${[b.premio && '🎁 ' + b.premio, xpFix && `${xpFix} XP fixo`, b.imgs?.length && `🖼 ${b.imgs.length}`].filter(Boolean).join(' · ')}`, `
  <label class="lbl" for="b-premio">🎁 Recompensa ao fechar o bloco <span class="meta">· ex.: delivery, filme, açaí. Fechou tudo = vai pra SACOLA de graça</span></label><input class="inp" id="b-premio" name="premio" maxlength="60" value="${esc(b.premio || '')}" placeholder="opcional: o prêmio que você ganha no fim">
  <label class="lbl">XP <span class="meta">· quanto vale FECHAR o bloco (AUTO = pelo tipo da janela)</span></label><div class="pills xpset">${[['', 'AUTO'], [50, '50'], [100, '100'], [200, '200'], [300, '300'], [500, '500']].map(([v, n]) => `<button type="button" class="pill ${String(xpFix) === String(v) ? 'on' : ''}" data-act="xp-preset" data-v="${v}"><span>${n}</span></button>`).join('')}<input class="inp" type="number" min="1" name="xp" value="${xpFix}" placeholder="outro" aria-label="XP fixo" style="width:76px"></div>
    <label class="lbl" for="b-group">📦 Mudar de lugar <span class="meta">· a janela onde o bloco mora (BOSSES = vira boss)</span></label><select class="inp" id="b-group" name="group">${Object.entries(R.GROUPS).map(([g, i]) => `<option value="${g}" ${b.group === g && !R.winOf(S, b) ? 'selected' : ''}>${i.name}</option>`).join('')}${R.windows(S).map((w) => `<option value="win:${w.id}" ${b.win === w.id ? 'selected' : ''}>▣ ${esc(w.name)}</option>`).join('')}</select>
    ${imgSection(b)}
    ${b.st !== 'done' ? mergeBox(id) : ''}`, true)}
    <div class="actions"><div class="left"><button type="button" class="btn sm goto" data-act="jump-block" data-id="${id}" title="Fecha a janela, vai até ele nas MISSÕES e faz piscar">📍 IR ATÉ</button><button type="button" class="btn sm danger" data-act="del-block" data-id="${id}">APAGAR</button></div>
      <button type="button" class="btn" data-close>FECHAR</button><button class="btn pri">SALVAR</button></div></form>`, { wide: true });
  fillImgs(); // v10.14 (pedido do dono): imagens também nos blocos
  vportMount(document.querySelector('.overlay .modal form[data-form="block"]')?.closest('.modal'), id, '', '◆ O BLOCO, DE VERDADE'); // v13.2: aberto de fora (AGENDA, busca…), mostra o cartão dele em cima
}
/** v13.4 (pedido do dono: "o PRAZOS mostra PREFEITURA mas não de quem; mostra de onde vem"): JANELA › 📒 CADERNETA › ◆ BLOCO › mãe */
export function caminho(t) {
  const b = t?.block && R.findBlock(S, t.block); if (!b) return '';
  const w = b.group === 'bs' ? 'BOSSES' : R.winOf(S, b)?.name || R.GROUPS[b.group]?.short || '', c = b.cad && (S.quests.cadernetas || []).find((x) => x.id === b.cad);
  const m = t.parent && S.quests.tasks.find((x) => x.id === t.parent), limpa = (x) => String(x || '').replace(/^\s*(↳|>)\s*/, '').replace(/\s*\(\d+\s*XP\)/i, '');
  return [w, c && '📒 ' + c.name, (b.group === 'bs' ? '👹 ' : '◆ ') + R.blockName(b), m && limpa(m.text)].filter(Boolean).join(' › ');
}
export function distribute() {
  let scope = 'dated', ver = '';
  const SC = [['dated', 'SÓ AS QUE JÁ TINHAM PRAZO'], ['new', 'SÓ DAR DATA ÀS SEM PRAZO DOS BLOCOS'], ['all', 'TODAS']];
  const draw = () => {
    const plan = R.distributePlan(S, { scope });
    const m = document.querySelector('.modal');
    const moved = plan.filter((p) => p.from).length, cost = A.planCost(plan), pace = R.weekdayPace(S), max = S.core.settings?.maxPerDay || R.C.MAX_PER_DAY;
    const paceTxt = pace.some((p) => p != null) ? [1, 2, 3, 4, 5, 6, 0].map((w) => `${DOW[w]} ${pace[w] == null ? '–' : String(Math.round(pace[w] * 10) / 10).replace('.', ',')}`).join(' · ') : '';
    m.innerHTML = `${quem('tia-mia', 4, 'Deixa comigo, meu fio: um tanto por dia, sem afobação.')}<h2>📅 distribuir prazos</h2>
      <div class="seg" style="margin:8px 0;flex-wrap:wrap">${SC.map(([k, n]) => `<button type="button" class="${scope === k ? 'on' : ''}" data-scope="${k}">${n}</button>`).join('')}</div>
      <p class="meta" style="margin:0">${scope === 'dated' ? 'Remarca só as tarefas que JÁ TINHAM prazo e atrasaram. Quem não tinha data continua sem.' : scope === 'new' ? 'Dá data só à próxima ação de cada bloco que está sem prazo. Não mexe nas atrasadas nem na lista SEM PRAZO.' : 'Remarca as atrasadas e também dá data à próxima ação de cada bloco. A lista SEM PRAZO não é mexida.'}</p>
      <p class="meta" style="margin:6px 0 0">${paceTxt ? `Seu ritmo (tarefas concluídas por dia, últimas 8 semanas): ${paceTxt}. Cada dia recebe até 80% do seu ritmo (a folga cobre imprevisto), no máximo ${max}. ` : `Ainda há pouco histórico: uso o máximo de ${max} por dia útil. `}Ordem: ! prioridade, ⭐, depois a mais atrasada primeiro. Feriado não entra.</p>
      <p><b>${plan.length - moved}</b> ganham data nova · <b>${moved}</b> remarcadas${cost ? ` · <b class="${cost > R.totals(S).balance ? 'bad' : 'acc'}">custo ${cost} XP</b> <span class="meta">(saldo ${fmtN(R.totals(S).balance)})</span>` : ''}</p>
      <div class="list" style="max-height:42vh;overflow:auto">${plan.map((p) => { const t = S.quests.tasks.find((x) => x.id === p.id), cm = caminho(t);
        return `<div class="li dist-i ${t?.block ? 'tem-vp' : ''}" ${t?.block ? `data-dist-ver="${p.id}" role="button" tabindex="0" title="Ver o bloco dela"` : ''}><div class="lt">${esc(String(p.text).replace(/\s*\(\d+\s*XP\)/i, ''))}<small class="dist-de">${cm ? '📍 ' + esc(cm) : ''}</small><small>${esc(p.why)}${t?.block ? ` · <b class="ed-ver-l">${ver === p.id ? '▾ fechar' : '▸ ver o bloco'}</b>` : ''}</small></div><span class="chip ${p.from ? 'today' : 'soon'}">${p.from ? fmtDM(p.from) + ' → ' : ''}${DOW[weekday(p.to)]} ${fmtDM(p.to)}</span></div>${ver === p.id && t?.block ? vportInl(t.block, t.id, '◆ DE ONDE ELA VEM', 'dist-vp') : ''}`; }).join('') || '<div class="empty">nada pra distribuir aqui. 👏</div>'}</div>
      <div class="actions"><button class="btn" data-close>CANCELAR</button>${plan.length ? `<button class="btn pri" id="dist-apply" ${cost > R.totals(S).balance ? 'disabled' : ''}>APLICAR ${plan.length}${cost ? ` · −${cost} XP` : ''}</button>` : ''}</div>`;
    m.querySelectorAll('[data-scope]').forEach((b) => { b.onclick = () => { scope = b.dataset.scope; draw(); }; });
    m.querySelectorAll('[data-dist-ver]').forEach((b) => { b.onclick = (e) => { if (e.target.closest('.vport')) return; ver = ver === b.dataset.distVer ? '' : b.dataset.distVer; sfx('tab'); const sc = m.querySelector('.list')?.scrollTop || 0; draw(); const l = m.querySelector('.list'); if (l) l.scrollTop = sc; }; });
    vportInlFoco(m);
    const ap = m.querySelector('#dist-apply');
    if (ap) ap.onclick = () => { const r = A.applyPlan(plan); if (r?.error) { toast(esc(r.error), 'bad'); return; } closeModal(); toast(`📅 ${plan.length} prazo(s) aplicados. <button class="btn sm" data-act="undo-plan">↺ DESFAZER</button>`, 'good'); };
    window.__deaccent?.(m);
  };
  openModal('', { wide: true });
  draw();
}
export function editRitual(id) {
  const r = id ? S.core.rituals.find((x) => x.id === id) : { type: 'pessoa', name: '', every: 7, last: today() }, td = today();
  const TY = [['pessoa', '👥', 'PESSOA'], ['rotina', '🔁', 'ROTINA'], ['trabalho', '💼', 'TRABALHO']];
  // v10.8 FICHA SIMPLES: nome grande, tipo em ícones, repetição, dia marcado com atalhos e os MARCADORES (pedido do dono); última vez e notas em ⚙ MAIS OPÇÕES
  openModal(`<form data-form="ritual" data-id="${id || ''}" autocomplete="off" class="mform">
    <div class="mhead"><span class="mtype">🔁 ${id ? 'ritual' : 'novo ritual'}</span><span class="mwhere">${id ? esc(R.ritualRepete?.(r) || '') : 'o que se repete'}</span></div>
    ${quem('tia-mia', 2, sorte(['Ritual é igual chá da tarde: todo dia, sem falta.', 'O que volta sempre merece hora marcada.', 'Marca o SAPO no ritual que pesa: eu cobro ele primeiro.', 'Ritual pequeno feito vale mais que ritual grande sonhado.']))}
    <input class="inp mtitle" id="r-name" name="name" value="${esc(r.name)}" required autofocus placeholder="o quê / quem" aria-label="O quê / quem">
    <div class="ficha">
    <label class="lbl">Tipo</label><div class="mkrow">${TY.map(([k, ic, n]) => `<label class="mkb"><input type="radio" name="type" value="${k}" ${r.type === k ? 'checked' : ''}><b>${ic}</b><small>${n}</small></label>`).join('')}</div>
    <div class="row"><div><label class="lbl" for="r-mode">Repete</label><select class="inp" id="r-mode" name="mode"><option value="every" ${r.every || (!r.dom && !r.doms && !r.wd) ? 'selected' : ''}>A CADA N DIAS</option><option value="wd" ${r.wd ? 'selected' : ''}>DIAS DA SEMANA</option><option value="dom" ${r.dom || r.doms ? 'selected' : ''}>DIAS DO MÊS</option></select></div>
      <div class="rp-every" style="width:96px"><label class="lbl" for="r-every">N dias</label><input class="inp" id="r-every" name="every" type="number" min="1" value="${r.every || 7}"></div>
      <div class="rp-dom" style="width:120px"><label class="lbl" for="r-dom">Dias do mês</label><input class="inp" id="r-dom" name="dom" placeholder="5, 15" value="${esc((r.doms || (r.dom ? [r.dom] : [5])).join(', '))}"></div></div>
    <div class="row wd-pick" title="Escolha os dias (vale quando REPETE = DIAS DA SEMANA)">${['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'].map((n, i) => `<label class="btn sm ghost"><input type="checkbox" name="wd" value="${i}" ${r.wd?.includes(i) ? 'checked' : ''}> ${n}</label>`).join('')}</div>
    <label class="lbl" for="r-plan">📅 Vou fazer em <span class="meta">· opcional: o dia que você escolheu (aparece na AGENDA)</span></label><div class="row"><input class="inp" id="r-plan" name="plan" type="date" value="${(id && R.ritualPlan(r)) || ''}" style="width:auto">${[['HOJE', td], ['AMANHÃ', addDays(td, 1)], ['+7', addDays(td, 7)], ['SEM', '']].map(([n, d]) => `<button type="button" class="pill" data-act="set-field" data-name="plan" data-v="${d}"><span>${n}</span></button>`).join('')}</div>
    <label class="lbl">🪜 Passos <span class="meta">· opcional · ＋ PASSO ou Enter abre outro · voltam a ☐ toda vez que você faz o ritual</span></label>${passosEd('steps', (r.steps || []).map((x) => x.text), { max: 15, ph: 'mais um passo', first: 'ex.: banheiro' })}${modeloFill('steps')}
    <label class="lbl">Marcadores <span class="meta">· toque pra ligar</span></label><div class="mkrow">${mkb('prio', r.prio, '🐸', 'SAPO', 'O ritual que importa: o PRIMO cobra ele primeiro')}${mkb('star', r.star, '⭐', 'CHATO', 'O ritual que você vive adiando')}${mkb('quick', r.quick, '⚡', '15 MIN', 'Rapidinho: menos de 15 minutos')}${mkb('home', r.home, '🛡', 'CASA', 'Casa e família')}${mkb('money', r.money, '$', 'DINHEIRO', 'Mexe com dinheiro')}${mkb('goal', r.goal, '🎯', 'META', 'Faz parte de uma meta grande')}</div></div>
    ${mais(r.notes ? '📝 tem nota' : '', `
    <label class="lbl" for="r-last">Última vez</label><input class="inp" id="r-last" name="last" type="date" value="${r.last || ''}" style="width:auto">
    <label class="lbl" for="r-notes">Notas</label><input class="inp" id="r-notes" name="notes" value="${esc(r.notes || '')}">`)}
    <div class="actions">${id ? `<div class="left"><button type="button" class="btn sm goto" data-act="jump-rit" data-id="${id}" title="Fecha a janela, vai até ele e faz piscar">📍 IR ATÉ</button><button type="button" class="btn sm danger" data-act="del-ritual" data-id="${id}">APAGAR</button></div>` : ''}<button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">SALVAR</button></div></form>`);
}
export function editHabits() {
  const row = (h) => `<div class="row hrow" style="margin-bottom:6px" data-id="${esc(h.id)}"><input class="inp" name="icon" value="${esc(h.icon)}" style="width:60px;text-align:center" aria-label="Ícone"><input class="inp grow" name="name" value="${esc(h.name)}" aria-label="Nome"><button type="button" class="icon-btn" data-act="hab-row-del" aria-label="Remover">×</button></div>`;
  openModal(`<form data-form="habits" autocomplete="off"><h2>hábitos</h2><p class="meta" style="margin:0 0 10px">O histórico fica guardado. NO PH, TREINO, SONO e CASA têm regras de buff/debuff ligadas a eles.</p>
    <div id="hab-rows">${S.core.habits.map(row).join('')}</div><button type="button" class="btn sm" data-act="hab-row-add">+ HÁBITO</button>
    <div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">SALVAR</button></div></form>`);
}
export function editBoss(id) {
  const b = S.quests.bosses.find((x) => x.id === id), td = today(), paused = R.bossPaused(b);
  if (!b) return;
  const hp = R.bossHp(S, b), st = paused ? 'pause' : b.st === 'wait' ? 'wait' : b.st === 'done' ? 'done' : '';
  const blk = b.st !== 'done' && R.findBlock(S, b.block), p = blk ? R.parse(blk) : {};
  // v10.8 FICHA SIMPLES: situação, prazo e marcadores à vista; XP, janela, pausa e o "por quê" em ⚙ MAIS OPÇÕES
  openModal(`<form data-form="boss" data-id="${id}" autocomplete="off" class="mform">
    <div class="mhead"><span class="mtype">👹 boss</span><span class="mwhere" title="A vida (HP) é o que falta fazer no boss: cada subtarefa feita tira vida. Zerou, ele se resolve.">${hp?.total ? `HP ${fmtN(hp.left)}/${fmtN(hp.total)}` : 'quebre em subtarefas'}</span>
      <span class="chip xp" title="Resolver o boss vale isso + 1 ticket">${fmtN(b.xp)} XP</span></div>
    <input class="inp mtitle" id="bo-text" name="text" value="${esc(b.text)}" aria-label="Meta" autofocus>
    ${blk ? `<div class="macts"><button type="button" class="btn sm pri" data-act="quebrar" data-id="${blk.id}" title="O PRIMO te ajuda a quebrar em marcos ⚔ e no próximo passo">🧩 QUEBRAR</button>${R.reviewed(blk) ? '<span class="chip rev">👁 REVISADO</span>' : `<button type="button" class="btn sm" data-act="review-block" data-id="${blk.id}">👁 REVISAR</button>`}${S.quests.tasks.some((t) => t.block === blk.id && R.isOpen(t)) ? `<button type="button" class="btn sm" data-act="done-all" data-id="${blk.id}" title="Concluir todas as subtarefas">✓ CONCLUIR TUDO</button><button type="button" class="btn sm" data-act="explodir" data-id="${blk.id}" title="Cada tarefa em aberto vira um boss novo; este some (as feitas vão pro ARQUIVO)">💥 EXPLODIR</button>` : ''}</div>` : ''}
    <div class="ficha">
    <label class="lbl">Situação</label><div class="pills">${b.st === 'done' ? pill('radio', 'st', 'done', true, '✓ RESOLVIDO', 'Já se resolveu') : ''}${pill('radio', 'st', '', st === '', '○ EM ABERTO', 'Na luta')}${pill('radio', 'st', 'wait', st === 'wait', '⏳ AGUARDANDO', 'Depende de outra pessoa')}${b.st !== 'done' ? pill('radio', 'st', 'pause', st === 'pause', '⏸ PAUSADO', `Pausa de até ${R.BOSS_PAUSE_MAX} dias: os prazos andam junto, sem custo, e ele volta sozinho`) : ''}</div>
    ${blk ? `<label class="lbl" for="bo-due">📅 Prazo final <span class="meta">· a cor do boss vem dele</span></label><div class="row"><input class="inp" type="date" id="bo-due" name="due" value="${blk.due || ''}" style="width:auto">${[['HOJE', td], ['+7', addDays(td, 7)], ['+30', addDays(td, 30)], ['SEM', '']].map(([n, d]) => `<button type="button" class="pill" data-act="due-quick" data-d="${d}"><span>${n}</span></button>`).join('')}</div>
    <label class="lbl">Marcadores <span class="meta">· toque pra ligar</span></label><div class="mkrow">${mkb('prio', !!blk.prio, '🐸', 'SAPO', 'O boss que importa agora')}${mkb('star', p.star, '⭐', 'CHATO', 'O boss que você vive adiando')}${mkb('home', p.home, '🛡', 'CASA', 'Casa e família')}${mkb('money', p.money, '$', 'DINHEIRO', 'Mexe com dinheiro: ganha o 💰 PAGAMENTOS')}${mkb('goal', p.goal, '🎯', 'META', 'Uma meta grande')}</div>` : ''}</div>
    ${blk ? waitBox(blk) : ''}
    ${blk && blk.st !== 'done' ? mergeBox(blk.id) : ''}
    ${b.st !== 'done' ? `<div class="pausef"><label class="lbl" for="bo-pause">⏸ volta em</label><input class="inp" type="date" id="bo-pause" name="pause" value="${paused ? b.pause : addDays(td, 7)}" min="${addDays(td, 1)}" max="${addDays(td, R.BOSS_PAUSE_MAX)}" style="width:auto"></div>` : ''}
    ${mais(b.why || b.fear ? '💡 tem o seu porquê' : '', `
    <label class="lbl" for="bo-xp">XP</label><input class="inp" id="bo-xp" name="xp" type="number" min="1" value="${b.xp}" style="width:120px">
    ${blk ? `<label class="lbl" for="bo-group">📦 Janela <span class="meta">· tirar dos BOSSES = vira um bloco comum</span></label><select class="inp" id="bo-group" name="group"><option value="bs" selected>👹 BOSSES</option>${Object.entries(R.GROUPS).filter(([g]) => g !== 'bs').map(([g, i]) => `<option value="${g}">${i.name}</option>`).join('')}${R.windows(S).map((w) => `<option value="win:${w.id}">▣ ${esc(w.name)}</option>`).join('')}</select>` : ''}
    ${R.neuroOn(S, 'why') ? `<label class="lbl" for="bo-why">💡 Por que isso importa pra mim?</label><textarea class="inp" id="bo-why" name="why" rows="2" maxlength="300" placeholder="opcional">${esc(b.why || '')}</textarea>
    <label class="lbl" for="bo-fear" title="Quando o boss ficar ${R.BOSS_IDLE_DAYS} dias parado, o PRIMO te lembra destas respostas">⚠ O que acontece se eu NÃO fizer?</label><textarea class="inp" id="bo-fear" name="fear" rows="2" maxlength="300" placeholder="opcional">${esc(b.fear || '')}</textarea>` : ''}`, true)}
    <div class="actions"><div class="left">${b.block ? `<button type="button" class="btn sm goto" data-act="jump-block" data-id="${b.block}" title="Fecha a janela, vai até ele nas MISSÕES e faz piscar">📍 IR ATÉ</button>` : ''}<button type="button" class="btn sm danger" data-act="del-boss" data-id="${id}">APAGAR</button></div><button type="button" class="btn" data-close>FECHAR</button><button class="btn pri">SALVAR</button></div></form>`);
  if (b.block) vportMount(document.querySelector('.overlay .modal form[data-form="boss"]')?.closest('.modal'), b.block, '', '👹 O BOSS, DE VERDADE'); // v13.2
}
export function tour(step = 0) {
  // v10.24 (pedido do dono: "simplificar ao máximo os tutoriais"): 3 cartões de uma linha
  const steps = [
    ['AGENDA', 'O seu dia. Arraste as coisas pras horas.'],
    ['MISSÕES', 'Tudo mora num bloco. ☐ conclui, toque no texto pra abrir.'],
    ['PRIMO', 'Travou? Toque nele.'],
  ];
  const [t, d] = steps[step];
  openModal(`<div style="text-align:center">${px(['fire', 'quests', 'sos'][step], 60)}<h2 style="margin-top:12px">${t}</h2><p class="muted">${d}</p><p class="px dim" style="font-size:8px">${step + 1}/${steps.length}</p>
    <div class="actions" style="justify-content:center">${step ? `<button class="btn" data-act="tour" data-s="${step - 1}">◄</button>` : ''}${step < steps.length - 1 ? `<button class="btn pri" data-act="tour" data-s="${step + 1}" autofocus>PRÓXIMO ►</button>` : '<button class="btn pri" data-close autofocus>JOGAR!</button>'}</div></div>`, { onClose: () => { try { localStorage.setItem('gamify-ui:tour', '1'); } catch { /* */ } } });
}
// ───────────────────────── LOJA: baú misterioso ─────────────────────────
export function mystery(ticket) {
  const r = A.buyMystery(ticket);
  if (r?.error) { sfx('error'); return toast(esc(r.error), 'bad'); }
  const m = R.itemMeta(r.prize);
  const md = openModal(`<div class="levelup"><div class="px muted" style="font-size:9px">BAÚ MISTERIOSO</div><div id="chest" style="margin:20px auto;width:120px;animation:shake .15s steps(2) 8">${px('chest', 120)}</div><div id="prize" style="visibility:hidden"><div style="font-size:48px">${m.icon}</div><h2>${esc(r.prize.name)}</h2><p class="muted">${m.rarity.name} · foi pra MOCHILA</p></div><div class="actions" style="justify-content:center"><button class="btn pri" data-close>VALEU!</button></div></div>`);
  sfx('chest');
  setTimeout(() => { const p = md.querySelector('#prize'); if (p) { p.style.visibility = 'visible'; md.querySelector('#chest').style.opacity = '.4'; confetti(80); } }, 1300);
}
/** v12.1: fundo colorido da janela (qualquer cor; aparece transparente atrás dos blocos). Muda na hora, sem precisar salvar. */
const COR_SUG = ['#c0504a', '#e0783b', '#c19548', '#629068', '#4a6e8f', '#8d7fae', '#c95d74', '#8a6a4a'];
/** v12.1: ↘ virar subtarefa de outro bloco (bloco comum E boss) */
const mergeBox = (id) => `<details class="merge-b"><summary class="meta">↘ virar subtarefa de outro bloco <span class="meta">(ou arraste o bloco pela fita pra dentro de outro bloco aberto)</span></summary><div class="row" style="margin-top:6px"><select class="inp grow" data-merge-into="${id}" aria-label="Bloco de destino"><option value="">— escolha o bloco —</option>${S.quests.blocks.filter((x) => x.id !== id && x.st !== 'done' && !x.exploded).sort((a, z) => a.title.localeCompare(z.title)).map((x) => `<option value="${x.id}">${esc(x.title)}${R.winOf(S, x) ? ' · ' + esc(R.winOf(S, x).name) : ''}</option>`).join('')}</select></div><p class="meta" style="margin:4px 0 0">O título vira uma tarefa lá dentro e as tarefas daqui viram passos ↳ dela. Dá pra desfazer no ↩.</p></details>`;
export const corJanela = (key) => { const cur = S.core.winCor?.[String(key).replace(/^g:/, '')] || S.core.winCor?.[key] || '';
  return `<label class="lbl">🎨 Cor da janela <span class="meta">· pinta a aba e o fundo da página, bem desbotada</span></label><div class="row win-cor" style="gap:6px;flex-wrap:wrap">${COR_SUG.map((c) => `<button type="button" class="wc-sw ${cur === c ? 'on' : ''}" data-act="win-cor" data-k="${esc(key)}" data-c="${c}" style="--sw:${c}" aria-label="Cor ${c}"></button>`).join('')}
    <label class="wc-any" title="Qualquer cor"><input type="color" data-win-cor="${esc(key)}" value="${cur || '#8d7fae'}"> 🎨 OUTRA</label><button type="button" class="btn sm ghost" data-act="win-cor" data-k="${esc(key)}" data-c="">SEM COR</button></div>`; };
export function windowModal(id) {
  if (id === 'hab') { openModal(`<div class="mform"><h2>✓ HÁBITOS</h2>${corJanela('hab')}<div class="actions"><button type="button" class="btn" data-act="edit-habits">✎ EDITAR HÁBITOS</button><button type="button" class="btn pri" data-close>PRONTO</button></div></div>`); return; } // v12.9: janela fixa HÁBITOS
  if (id === 'boss') { openModal(`<div class="mform"><h2>👹 BOSSES</h2>${corJanela('boss')}<div class="actions"><button type="button" class="btn pri" data-close>PRONTO</button></div></div>`); return; } // v12.1: os BOSSES também ganham cor
  // v10.7 (pedido do dono): as de fábrica (GERAL, TRABALHO, CAPTAÇÕES, GESTÃO) também renomeiam e apagam; BOSSES não
  const g = id?.startsWith('g:') ? id.slice(2) : null;
  if (g && !R.WINDOW_BASES.includes(g)) return;
  const w = !g && id ? R.windows(S).find((x) => x.id === id) : null;
  const key = g ? 'g:' + g : w ? 'w:' + w.id : '';
  const nome = g ? R.GROUPS[g].short : w?.name || '';
  const n = g ? S.quests.blocks.filter((b) => !b.win && b.group === g && b.st !== 'done').length : w ? S.quests.blocks.filter((b) => b.win === w.id && b.st !== 'done').length : 0;
  const dests = [...R.liveGroups(S).map((x) => ['g:' + x, R.GROUPS[x].short]), ...R.windows(S).map((x) => ['w:' + x.id, x.name])].filter(([k]) => k !== key);
  const sozinha = (g || w) && !dests.length;
  const hid = (S.core.hiddenGroups || []).filter((x) => R.WINDOW_BASES.includes(x));
  openModal(`<form data-form="window" data-id="${esc(id || '')}" autocomplete="off"><h2>${g || w ? 'janela' : 'nova janela'}</h2>
    <p class="muted">${g ? 'Janela de fábrica: dá pra trocar o nome ou apagar. O tipo dela (quanto vale fechar um bloco) continua o mesmo.' : 'Uma janela é uma gaveta de blocos. Ela precisa de um tipo, que define quanto vale fechar um bloco: as regras do jogo continuam as mesmas.'}</p>
    <label class="lbl" for="w-name">Nome</label><input class="inp" id="w-name" name="name" value="${esc(nome)}" maxlength="18" ${g ? '' : 'required'} autofocus placeholder="${g ? esc(R.labelFields().find(([k]) => k === 'group:' + g)?.[1] || '') + ' (vazio = nome de fábrica)' : 'ex.: ESTUDOS, CASA, CLIENTE X'}">
    ${g ? '' : `<label class="lbl" for="w-base">Funciona como</label><select class="inp" id="w-base" name="base">${R.WINDOW_BASES.map((b) => `<option value="${b}" ${(w?.base || 'bd') === b ? 'selected' : ''}>${esc(R.GROUPS[b].short)} · fechar bloco vale ${R.C.XP_BLOCK[b] ?? 100} XP${b === 'tr' || b === 'cap' ? ' · tarefas contam como 💰' : ''}</option>`).join('')}</select>`}
    ${(g || w) && !sozinha ? `<label class="lbl" for="w-dest">Se apagar, os ${n} bloco(s) daqui vão pra</label><select class="inp" id="w-dest" name="dest">${dests.map(([k, t]) => `<option value="${k}" ${w && k === 'g:' + w.base ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>` : ''}
    ${!g && !w && hid.length ? `<p class="meta">Janelas apagadas: ${hid.map((x) => `<button type="button" class="btn sm ghost" data-act="win-back" data-g="${x}">↺ trazer ${esc(R.GROUPS[x].short)} de volta</button>`).join(' ')}</p>` : ''}
    ${g || w ? corJanela(g || 'w:' + w.id) : ''}
    <div class="actions">${(g || w) && !sozinha ? `<div class="left"><button type="button" class="btn sm danger" data-act="win-del" data-id="${esc(id)}">APAGAR JANELA</button></div>` : ''}<button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">${g || w ? 'SALVAR' : 'CRIAR'}</button></div>
    ${sozinha ? '<p class="meta" style="margin:8px 0 0">É a única janela que sobrou (fora os BOSSES): não dá pra apagar.</p>' : g || w ? '<p class="meta" style="margin:8px 0 0">Apagar a janela não apaga os blocos: eles mudam pra janela escolhida acima.</p>' : ''}</form>`);
}
/** v10.15 MODELOS DE PASSOS (ideia do goblin.tools): na janela "+ ↳ passo", usar um modelo guardado ou guardar os passos desta tarefa como modelo */
function modelosBar(t) {
  const ms = S.core.modelos || [], kids = S.quests.tasks.filter((x) => x.parent === t.id && x.st !== 'cancel');
  if (!ms.length && !kids.length) return `<p class="meta" style="margin:8px 0 0">🧩 Passos que se repetem? <button type="button" class="btn sm ghost" data-act="modelo-edit">＋ CRIAR UM MODELO</button></p>`;
  return `<div class="modelos"><label class="lbl">🧩 Modelos de passos <span class="meta">· passos que se repetem (mudança, viagem, obra…)</span> <button type="button" class="btn sm ghost" data-act="modelos-open" title="Ver, criar e editar todos os modelos (REGRAS → 🧩 MODELOS)">✎ TODOS OS MODELOS</button></label>
    ${ms.length ? `<div class="mod-list">${ms.map((m) => `<span class="mod"><button type="button" class="btn sm" data-act="modelo-use" data-id="${t.id}" data-m="${m.id}" title="${esc(m.passos.join(' · '))}">＋ ${esc(m.name)} <small>${m.passos.length}</small></button><button type="button" class="dia-x" data-act="modelo-del" data-id="${t.id}" data-m="${m.id}" aria-label="Apagar o modelo ${esc(m.name)}" title="Apagar o modelo">×</button></span>`).join('')}</div>` : ''}
    ${kids.length ? `<button type="button" class="btn sm ghost" data-act="modelo-save" data-id="${t.id}" title="Guardar os ${kids.length} passos desta tarefa pra usar em outras">💾 GUARDAR OS ${kids.length} PASSOS COMO MODELO</button>` : ''}</div>`;
}
/** o mesmo, no editor de passos do ritual: escolher um modelo preenche os campos */
function modeloFill(name) {
  const ms = S.core.modelos || []; if (!ms.length) return '';
  return `<select class="inp" data-modelo-fill="${esc(name)}" style="width:auto;margin:4px 0" aria-label="Preencher com um modelo de passos"><option value="">🧩 usar um modelo de passos…</option>${ms.map((m) => `<option value="${m.id}">${esc(m.name)} (${m.passos.length})</option>`).join('')}</select>`;
}
export function stepPrompt(t) {
  openModal(`<form data-form="step" data-id="${t.id}" autocomplete="off"><h2>+ ↳ passo</h2><p class="meta" style="margin:0">dentro de: ${esc(t.text)}</p><label class="lbl" for="st-text">Passo (até 2h)</label><input class="inp" id="st-text" name="text" required autofocus>${modelosBar(t)}<div class="actions"><button type="button" class="btn" data-close>FECHAR</button><button class="btn pri">ADICIONAR</button></div></form>`);
}
