// v10.3 (dos livros que o dono mandou pra ler: "do aprendedor ao fazedor"): consumir conteúdo dá sensação de progresso,
// mas o que vira habilidade é aplicar. Quando você conclui uma tarefa de ESTUDO (aula, curso, livro, leitura…), o FROG LIPÊ
// pergunta: "e o que você vai FAZER com isso?". Uma linha e um dia: vira uma tarefa 🔨 no mesmo bloco. Dá pra pular.
// Liga/desliga em REGRAS → ⚙ A ENGRENAGEM (settings.neuro.fazedor).
import { S } from './store.js';
import * as R from './rules.js';
import * as A from './actions.js';
import { esc, today, addDays, fmtDM } from './util.js';
import { openModal, closeModal, modalOpen, toast } from './ui.js';
import { sfx } from './audio.js';
import { quem, sorte } from './elenco.js';

const ESTUDO = /\b(ESTUD|CURSO|AULA|LIVRO|LER\b|LEITURA|APRENDER|TUTORIAL|V[IÍ]DEO\s*AULA|PALESTRA|WORKSHOP|MENTORIA)/i;
const clean = (t) => String(t || '').replace(/\s*\(\d+\s*XP\)/i, '').replace(/^\s*(↳|>|⚔)\s*/, '').replace(/[⭐🛡💰]/g, '').trim();
/** é uma tarefa de estudo? (pelo texto dela ou pelo nome do bloco) */
export function ehEstudo(t) { const b = t?.block && R.findBlock(S, t.block); return !!t && !/^\s*🔨/.test(t.text) && (ESTUDO.test(t.text) || ESTUDO.test(b?.title || '')); }

/** chamado depois de concluir uma tarefa */
export function maybeFazedor(fb) {
  const t = fb?.task;
  if (!t || t.st !== 'done' || !R.neuroOn(S, 'fazedor') || !ehEstudo(t)) return;
  setTimeout(() => {
    if (modalOpen() || document.querySelector('.overlay')) return;
    const td = today();
    openModal(`<form data-form="fazedor" data-id="${t.id}" autocomplete="off" class="fazedor">${quem('frog-lipe', 2, sorte(['Aprendeu? Bão. Agora bate o ferro: o que você vai FAZER com isso?', 'Ferro que só esquenta e não bate vira enfeite, ribbit. Qual é a primeira coisa que você aplica?', 'Saber é metade. A outra metade é fazer.']))}
      <h2>🔨 do aprendedor ao fazedor</h2><p class="meta">"${esc(clean(t.text))}" feita. Uma coisa pra aplicar, pequena:</p>
      <input class="inp" name="txt" placeholder="ex.: usar a técnica X no projeto Y" maxlength="160" data-kbd autofocus>
      <div class="row" style="gap:6px;margin-top:8px;flex-wrap:wrap">${[['HOJE', td], ['AMANHÃ', addDays(td, 1)], ['+3 DIAS', addDays(td, 3)]].map(([n, d], i) => `<label class="pill"><input type="radio" name="d" value="${d}" ${i === 1 ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div>
      <div class="actions"><button type="button" class="btn" data-close>AGORA NÃO</button><button class="btn pri">🔨 VOU FAZER</button></div></form>`);
  }, 900);
}
export function extendFazedor(FORMS) {
  FORMS.fazedor = (f) => {
    const t = S.quests.tasks.find((x) => x.id === f.dataset.id), txt = f.txt.value.trim();
    if (!txt) { closeModal(); return; }
    const due = f.querySelector('[name=d]:checked')?.value || addDays(today(), 1);
    const r = A.addTask({ text: '🔨 ' + txt, block: t?.block || null, due, area: 'block' });
    closeModal(); sfx('tab');
    if (r?.task) toast(`🔨 Anotado: <b>${esc(txt.slice(0, 50))}</b> · ${fmtDM(due)}. Aprendeu, aplicou.`, 'good');
  };
}
