// v10.18 MODELOS DE PASSOS num LUGAR FIXO (pedido do dono: "a ideia é boa, mas não gostei de como foi feito": era difícil de achar
// e ele quer criar a tarefa JÁ com o modelo). Aqui: o capítulo 🧩 MODELOS DE PASSOS no PERKS (ver, criar, editar e apagar todos)
// e o seletor usado no anotar rápido e na janela da tarefa. Os dados continuam em core.modelos = [{ id, name, passos, at }].
import { S } from './store.js';
import * as A from './actions.js';
import { esc } from './util.js';
import { openModal, closeModal, toast, passosEd, ask } from './ui.js';
import { sfx } from './audio.js';

const list = () => S.core.modelos || [];

/** o cartão do PERKS: todos os modelos, cada um com os passos à vista */
export function modelosCard() {
  const ms = list();
  return `<div class="card c12 mod-card" data-gk="modelos"><header><h2>🧩 Modelos de passos</h2><span class="meta">${ms.length} de 20</span></header>
    <p class="meta" style="margin:0 0 8px">Passos que se repetem (viagem, obra nova, limpar a casa…). Crie aqui e use no <b>✎ anotar rápido</b> (a tarefa já nasce com os passos), na janela da tarefa (<b>🧩 MODELO</b>) e nos passos do ritual.</p>
    <div class="mod-grid">${ms.map((m) => `<div class="mod-i"><header><b>${esc(m.name)}</b><span class="row" style="gap:4px"><button type="button" class="btn sm" data-act="modelo-edit" data-m="${m.id}">✎ EDITAR</button><button type="button" class="btn sm ghost" data-act="modelo-apagar" data-m="${m.id}" aria-label="Apagar o modelo ${esc(m.name)}">✕</button></span></header>
      <ol>${m.passos.map((p) => `<li>${esc(p)}</li>`).join('')}</ol></div>`).join('') || '<p class="meta">Nenhum modelo ainda. Crie o primeiro.</p>'}</div>
    <div class="row" style="margin-top:8px"><button type="button" class="btn sm pri" data-act="modelo-edit" ${ms.length >= 20 ? 'disabled' : ''}>＋ NOVO MODELO</button></div></div>`;
}
/** janela de criar/editar um modelo (o mesmo editor de passos do resto do app) */
export function openModelo(id) {
  const m = list().find((x) => x.id === id);
  openModal(`<form data-form="modelo-edit" data-m="${m ? m.id : ''}" autocomplete="off"><h2>🧩 ${m ? 'editar modelo' : 'novo modelo'}</h2>
    <label class="lbl" for="mo-name">Nome</label><input class="inp" id="mo-name" name="name" required maxlength="40" value="${esc(m?.name || '')}" placeholder="ex.: VIAGEM, OBRA NOVA, LIMPAR A CASA">
    <label class="lbl">Passos <span class="meta">· ＋ PASSO ou Enter abre outro (até 15)</span></label>${passosEd('passos', m?.passos || [], { max: 15, first: 'o 1º passo' })}
    <div class="actions"><button type="button" class="btn" data-close>CANCELAR</button><button class="btn pri">SALVAR</button></div></form>`);
}
/** o seletor de modelo (anotar rápido e janela da tarefa) */
export const modeloSelect = (name = 'modelo', label = '🧩 já com os passos de um modelo…') => (list().length ? `<select class="inp" name="${name}" aria-label="Modelo de passos" style="width:auto"><option value="">${esc(label)}</option>${list().map((m) => `<option value="${m.id}">${esc(m.name)} (${m.passos.length} passos)</option>`).join('')}</select>` : '');

export function extendModelos(ACTIONS, FORMS, rerender) {
  Object.assign(ACTIONS, {
    'modelo-edit': (d) => openModelo(d.m),
    'modelos-open': () => { location.hash = '#regras'; setTimeout(() => document.querySelector('[data-gk="modelos"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 400); },
    'modelo-apagar': async (d) => { const m = list().find((x) => x.id === d.m); if (!m || !(await ask('Apagar o modelo?', `"${esc(m.name)}" (${m.passos.length} passos). As tarefas que já usaram ele não mudam.`, 'APAGAR', true))) return; A.delModelo(d.m); sfx('tab'); rerender(); },
    'modelo-aplicar': (d) => { const sel = document.querySelector(`.modal select[name="modelo-t"]`); if (!sel?.value) { toast('Escolha um modelo na lista.'); return; } const r = A.useModelo(d.id, sel.value); if (r?.error) { toast(esc(r.error), 'bad'); return; } closeModal(); sfx('ready'); rerender(); },
  });
  FORMS['modelo-edit'] = (f) => {
    const name = f.name.value.trim(), passos = f.querySelector('[name=passos]').value.split('\n').map((x) => x.trim()).filter(Boolean), id = f.dataset.m;
    const old = id && list().find((x) => x.id === id);
    if (old && old.name.toLowerCase() !== name.toLowerCase()) A.delModelo(id); // trocou o nome: guarda com o nome novo
    const r = A.saveModelo(name, passos); if (r?.error) { toast(esc(r.error), 'bad'); return; }
    closeModal(); sfx('ready'); rerender();
  };
}
