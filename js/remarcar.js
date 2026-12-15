// v9.1 (pedido do dono: "tudo tem que ter um padrão e ser interligado"): UM caminho só pra mudar o prazo de uma tarefa,
// usado por TODAS as telas (janela da tarefa, MEU DIA, PLANEJAR AMANHÃ, MUDANÇA DE PLANOS, CALENDÁRIO, entrevista do dia…).
// Em vez de cada lugar dar um erro diferente, ele resolve na hora, numa janela só:
//  (v9.7: bloco e subtarefa têm prazos independentes; o "empurrar o bloco junto" saiu)
//  2) tarefa já remarcada 3x (travada) → pede o time box (horário + duração) ali mesmo;
//  3) remarcar custa XP → mostra o preço e pergunta.
import { S } from './store.js';
import * as R from './rules.js';
import * as A from './actions.js';
import { esc, fmtDM, fmtN, today, addDays } from './util.js';
import { openModal, closeModal, toast, passosEd } from './ui.js';
import { sfx } from './audio.js';
import { quem, sorte } from './elenco.js';

const clean = (t) => String(t?.text || '').replace(/\s*\(\d+\s*XP\)/i, '').replace(/^\s*(↳|>)\s*/, '');
const dayTxt = (d) => (!d ? 'sem prazo' : d === today() ? 'HOJE' : d === addDays(today(), 1) ? 'AMANHÃ' : fmtDM(d));

/** janela com botões; devolve a chave do botão escolhido (ou null se fechou) e os valores do formulário */
function choose(html, buttons) {
  return new Promise((resolve) => {
    let done = false;
    const m = openModal(`<form class="resched" autocomplete="off">${html}<div class="actions">${buttons.map(([k, label, cls]) => `<button type="${k === 'no' ? 'button' : 'submit'}" class="btn ${cls || ''}" data-x="${k}">${label}</button>`).join('')}</div></form>`, { onClose: () => { if (!done) resolve(null); } });
    const f = m.querySelector('form');
    let pick = buttons.find((b) => b[0] !== 'no')?.[0];
    m.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-set]'); if (chip) { e.preventDefault(); const [n, v] = chip.dataset.set.split('='); if (f[n]) f[n].value = v; m.querySelectorAll(`[data-set^="${n}="]`).forEach((x) => x.classList.toggle('on', x === chip)); return; }
      const b = e.target.closest('[data-x]'); if (!b) return;
      if (b.dataset.x === 'no') { done = true; closeModal(); resolve(null); return; }
      pick = b.dataset.x;
    });
    f.addEventListener('submit', (e) => { e.preventDefault(); if (!f.reportValidity()) return; done = true; const vals = Object.fromEntries(new FormData(f)); closeModal(); resolve({ k: pick, vals }); });
  });
}

/**
 * Muda o prazo de uma tarefa resolvendo tudo no caminho. Devolve true se mudou.
 * extra = outros campos que vão junto (ex.: { box }) · reopen = função pra reabrir a janela de quem chamou, se uma pergunta precisou aparecer
 */
/** v10.9 ANTI-ADIAR (pedido do dono): adiar uma tarefa pede o MENOR passo (vira ↳ com o prazo novo). Quando NÃO pergunta:
 *  tarefa que já é passo, ⚡ rápida, prazo posto hoje (mudar no mesmo dia não é adiar), sem bloco, ou `quick` (empurrar várias de uma vez). */
const openKids = (t) => A.descendants(t).filter((x) => R.isOpen(x)); // v10.13: todos os passos abertos (passo do passo também)
/** quantos níveis abaixo da tarefa adiada o passo está (pra recuar na lista) */
const depth = (k, t) => { let n = 0, y = k; while (y?.parent && y.parent !== t.id && n < 6) { y = S.quests.tasks.find((x) => x.id === y.parent); n++; } return n; };
function wantsStep(t, due, quick) {
  if (quick || !t.due || (due && due <= t.due) || !R.isOpen(t) || !t.block || t.parent || /^\s*↳/.test(t.text) || R.parse(t).quick || t.dueSet === today()) return false;
  return R.neuroOn(S, 'passo');
}

/** v10.18 TAREFA GRANDE = QUEBRAR: cada passo ganha o 1º dia com folga a partir de amanhã (nunca depois do prazo novo da tarefa) */
function spreadDays(n, due) {
  const out = [], asg = {}; let d = addDays(today(), 1);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 60 && (!due || d < due); k++, d = addDays(d, 1)) { const f = R.folga(S, d); if (f.n + (asg[d] || 0) < f.cap) break; }
    if (due && d > due) d = due;
    out.push(d || null); asg[d] = (asg[d] || 0) + 1; if (!due || d < due) d = addDays(d, 1);
  }
  return out;
}
/** v10.10: os campos de passo do ADIAR COM PASSO: ＋/Enter abre outro, o preço cai a cada passo escrito */
function wireSteps(t, due) { // v10.14: o editor é o passosEd de ui.js (o mesmo do ritual); aqui só recalcula o preço
  const m = document.querySelector('.modal form.resched'); if (!m) return;
  const hid = m.querySelector('[name=passos]');
  hid.addEventListener('change', () => {
    const c = A.reschedCost(t, due, A.stepMult(hid.value.split('\n').filter(Boolean).length));
    m.querySelectorAll('[data-rs-cost]').forEach((x) => { x.textContent = `${c} XP`; });
  });
}
export async function setDue(id, due, { extra = {}, reopen, quick = false } = {}) {
  const t = S.quests.tasks.find((x) => x.id === id);
  if (!t) return false;
  due = due || null;
  let asked = false;
  const back = (ok) => { if (!ok && asked && reopen) setTimeout(reopen, 60); return ok; }; // v9.7: salvou = a janela NÃO volta (parecia que não tinha salvo); desistiu = volta pra você continuar
  if ((t.due || null) === due && !extra.box) return true;
  // 2) travada (remarcada 3x ou mais): só empurra com time box. Pede aqui mesmo.
  // v10.8 (pedido do dono): se ela JÁ tem time box combinado, remarcar de qualquer lugar reaproveita o mesmo horário (sem perguntar de novo)
  if (due && t.due && due > t.due && R.reschedLocked(S, t) && !extra.box && t.box?.at) extra = { ...extra, box: { ...t.box }, at: t.box.at };
  if (due && t.due && due > t.due && R.reschedLocked(S, t) && !extra.box) {
    asked = true;
    const hours = ['08:00', '10:00', '14:00', '16:00', '19:00'];
    const r = await choose(`${quem('tia-mia', 3, sorte(['Remarcou de novo, meu fio? Então marca a hora. Devagar, mas marca.', 'Quem marca a hora não esquece. Quem não marca, remarca.']))}<h2>🔒 Combinar a hora</h2><p class="muted">"<b>${esc(clean(t))}</b>" já foi remarcada ${t.rs}x. Pra empurrar ${due ? `pra <b>${dayTxt(due)}</b>` : 'pra <b>sem data</b>'}, combine QUANDO e POR QUANTO TEMPO você faz (time box). Aparece no MEU DIA.</p>
      <label class="lbl">⏰ às</label><div class="row"><input class="inp" type="time" name="at" required value="${esc(t.box?.at || t.at || '')}" style="width:auto">${hours.map((h) => `<button type="button" class="pill" data-set="at=${h}"><span>${h}</span></button>`).join('')}</div>
      <label class="lbl">⏳ por</label><div class="row">${[15, 25, 50, 90].map((m) => `<button type="button" class="pill ${m === (t.box?.min || 25) ? 'on' : ''}" data-set="min=${m}"><span>${m} min</span></button>`).join('')}<input type="hidden" name="min" value="${t.box?.min || 25}"></div>`,
      [['no', 'CANCELAR'], ['box', 'REMARCAR COM TIME BOX', 'pri']]);
    if (!r) return back(false);
    extra = { ...extra, box: { at: r.vals.at, min: +r.vals.min || 25 }, at: r.vals.at };
  }
  // v10.9 ANTI-ADIAR: uma janela só com o MENOR PASSO (e, se for o caso, o aviso do LAMBEHOMI e o preço juntos)
  let steps = null, paid = false, spread = false;
  if (wantsStep(t, due, quick)) {
    asked = true;
    const n = (t.rs || 0) + 1, kids = openKids(t), cost0 = A.reschedCost(t, due), bal = R.totals(S).balance, lambe = n >= R.LAMBE_RS;
    const costMin = A.reschedCost(t, due, R.STEP_MIN); // com passos fica mais barato: só barra se nem o mais barato cabe
    if (costMin && bal < costMin) { sfx('error'); toast(`Faltam ${costMin - bal} XP pra adiar "${esc(clean(t))}" (custa ${cost0} XP). Que tal ▶ COMEÇAR 5 MIN?`, 'bad'); return back(false); }
    const many = n >= 2; // v10.18 (pedido do dono: tarefa que trava costuma ser grande e vaga): já na 2ª vez pede pra quebrar
    const fol = due && R.neuroOn(S, 'folga') ? R.folga(S, due, t.id) : null, folOk = fol?.cheio && fol.livre && fol.livre !== due;
    const fala = many ? sorte(['De novo, sô? Ela tá grande demais: quebra em pedacinho que cabe na mão.', 'Tarefa que volta é tarefa grande. Pica ela e dá um dia pra cada pedaço.', 'Quem adia três vezes não tá com preguiça, tá com tarefa grande. Bora picar.'])
      : sorte(['Adiar pode. Mas me fala o pedacinho mais bobo dela: 5 minutinho só.', 'Qual o primeiro passo, tão pequeno que dá até vergonha de adiar?', 'Tarefa grande assusta. Passo pequeno, não. Qual é o primeiro?']);
    // v10.10 (pedido do dono): um campo por passo, ＋ (ou Enter) abre o próximo, e cada passo deixa o adiar mais barato (−25%, até 25%)
    const pr = choose(`${quem(many ? 'primo' : 'frog-lipe', 2, fala)}<h2>${many ? '🧩 Grande demais?' : '🪜'} ${n}ª vez adiando</h2>
      <p class="muted">"<b>${esc(clean(t))}</b>" ${due ? `vai pra <b>${dayTxt(due)}</b>` : 'fica <b>sem data</b>'}. Se quiser, escreva o <b>menor passo</b> dela (opcional: em branco, só adia). Cada passo vira um ↳ ${due ? 'com o prazo novo' : '(sem data, igual a ela)'}${cost0 ? ' e deixa o adiar mais barato' : ''}.</p>
      ${kids.length ? `<div class="rs-old"><small class="meta">Passos que ela já tem (${kids.length}) <span>· vão junto pro dia novo, sem pagar</span></small>${kids.slice(0, 12).map((k) => `<span class="rs-old-i" style="--dep:${Math.min(3, depth(k, t))}">↳ ${esc(clean(k))}${k.due ? ` <small class="meta">${dayTxt(k.due)}</small>` : ''}</span>`).join('')}${kids.length > 12 ? `<small class="meta">+${kids.length - 12}</small>` : ''}</div>` : ''}
      <label class="lbl">Passos <small class="meta">(Enter confirma e abre o próximo)</small></label>
      ${passosEd('passos', [], { max: 8, req: false, ph: 'mais um passo (opcional)', first: kids.length ? 'outro passo (opcional)' : 'ex.: abrir o arquivo e ler a 1ª página' })}
      ${many && due ? `<label class="row rs-spread" style="gap:6px;margin-top:6px"><input type="checkbox" name="espalhar" checked> 📆 um passo por dia <small class="meta">(cada passo ganha o 1º dia com folga a partir de amanhã${due ? `, até ${dayTxt(due)}` : ''})</small></label>` : ''}
      ${fol ? `<p class="meta rs-folga">📅 ${dayTxt(due)} já tem ${fol.n} de ${fol.cap} compromisso${fol.cap === 1 ? '' : 's'}${fol.cheio ? ' · <b>cheio</b>' : ' · tem folga ✓'}</p>` : ''}
      ${lambe ? '<p class="muted">🐺 É a ' + n + 'ª remarcação: ela fica marcada pelo <b>LAMBEHOMI</b>. Se passar do prazo de novo, vem a <b>PRAGA</b> na hora.</p>' : ''}
      ${cost0 ? `<p class="muted rs-cost">💸 Adiar custa <b data-rs-cost>${cost0} XP</b> <small class="meta">(sem passo: ${cost0} XP · saldo ${fmtN(bal)})</small></p>` : ''}
      <p class="meta">Ou nem adia: ▶ COMEÇAR 5 MIN agora (aguentou = +${R.COMECO_XP} XP).</p>`,
      [['no', 'CANCELAR'], ['go', '▶ COMEÇAR 5 MIN'], ...(folOk ? [['folga', `📅 → ${dayTxt(fol.livre)} (tem folga)`]] : []), ['push', `ADIAR${cost0 ? ` · <span data-rs-cost>${cost0} XP</span>` : ''}`, 'pri']]); // v12.1 (pedido do dono: "adiar sem ter que criar passo"): o passo é opcional; em branco, só adia
    wireSteps(t, due);
    const r = await pr;
    if (!r) return back(false);
    if (r.k === 'go') { setTimeout(() => window.__comecar5?.(t.id), 80); return false; }
    if (r.k === 'folga') due = fol.livre;
    spread = many && !!due && !!r.vals.espalhar;
    steps = String(r.vals.passos || '').split('\n').map((x) => x.replace(/^\s*(↳|>|-|\*|\d+[.)])\s*/, '').trim()).filter(Boolean).slice(0, 8);
    extra = { ...extra, _mult: A.stepMult(steps.length) };
    paid = true;
  }
  // v10.2 (pedido do dono): a 5ª remarcação (era a 4ª até a v10.13) chama o LAMBEHOMI. Avisa antes: se atrasar de novo, é PRAGA na hora e a BRASINHA corre risco.
  if (!paid && t.due && (!due || due > t.due) && (t.rs || 0) + 1 >= R.LAMBE_RS) {
    asked = true;
    const r = await choose(`${quem('lambehomi', 2, `${(t.rs || 0) + 1}ª vez, é? Agora essa é MINHA.`)}<h2>🐺 ${(t.rs || 0) + 1}ª remarcação</h2><p class="muted">"<b>${esc(clean(t))}</b>" vai ficar marcada pelo <b>LAMBEHOMI</b>. Se ela passar do prazo de novo, vem a <b>PRAGA</b> na hora e ele rouba a BRASINHA. Talvez ela esteja grande demais: quebrar em passos menores ajuda.</p>`,
      [['no', 'CANCELAR'], ['ok', 'REMARCAR MESMO ASSIM', 'pri']]);
    if (!r) return back(false);
  }
  // 3) custa XP: mostra o preço
  const cost = A.reschedCost(t, due);
  if (cost && !paid) {
    const bal = R.totals(S).balance;
    if (bal < cost) { sfx('error'); toast(`Faltam ${cost - bal} XP pra remarcar "${esc(clean(t))}" (custa ${cost} XP). Conclua algo antes, ou mantenha o prazo.`, 'bad'); return back(false); }
    asked = true;
    const r = await choose(`${quem('megg', 1, sorte(['Regra é regra, meu filho: remarcar custa XP.', 'Prazo é promessa. Quebrou, paga. Tá no livro.']))}<h2>💸 Remarcar custa XP</h2><p class="muted">Empurrar "<b>${esc(clean(t))}</b>" ${due ? `pra <b>${dayTxt(due)}</b>` : 'pra <b>sem data</b>'} custa <b>${cost} XP</b> (a próxima custa ${Math.min(cost * 2, R.C.RESCHED * R.RESCHED_CAP)}). Seu saldo: ${fmtN(bal)} XP. A 1ª da semana é grátis; prazo posto hoje muda hoje de graça.</p>`,
      [['no', 'CANCELAR'], ['pay', `PAGAR ${cost} XP`, 'pri']]);
    if (!r) return back(false);
  }
  const follow = t.due && (!due || due > t.due) ? openKids(t).filter((k) => k.due && k.due <= t.due && (!due || k.due < due)).length : 0; // v10.13: passos que vão junto, de graça
  let res;
  const days = steps?.length ? (spread ? spreadDays(steps.length, due) : steps.map(() => due)) : [];
  if (steps?.length) res = A.batch('adiar com passo', () => { const r0 = A.updateTask(id, { due, ...extra }); if (!r0?.error) steps.forEach((p, i) => A.addTask({ text: '↳ ' + p, block: t.block, parent: t.id, due: days[i] })); return r0; });
  else res = A.updateTask(id, { due, ...extra });
  if (res?.error) { sfx('error'); toast(esc(res.error), 'bad'); return back(false); }
  const paidCost = steps ? A.reschedCost(t, due, extra._mult ?? 1) : cost;
  sfx('drop'); toast(`📅 ${esc(clean(t).slice(0, 40))} → <b>${dayTxt(due)}</b>${paidCost ? ` · −${paidCost} XP` : ''}${steps?.length ? ` · ${steps.length} passo${steps.length > 1 ? 's' : ''} ↳${spread && steps.length > 1 ? ` (${[...new Set(days)].map(dayTxt).join(', ')})` : ''}` : ''}${follow ? ` · ${follow} passo${follow > 1 ? 's foram' : ' foi'} junto` : ''}`);
  return back(true);
}
