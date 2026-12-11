// v10.2 (pedido do dono): A ENGRENAGEM. "Quero que o app seja uma máquina que eu configuro uma vez e boto pra rodar,
// e ele fica me lembrando das coisas sem eu gastar energia do cérebro." Tudo o que o app faz SOZINHO num lugar só (PERKS),
// cada peça com liga/desliga, dizendo QUANDO ela roda. E uma peça nova: de manhã, o app oferece mandar o MEU DIA pro WhatsApp.
import { S } from './store.js';
import * as R from './rules.js';
import { esc, today } from './util.js';
import { openModal, closeModal } from './ui.js';
import { quem } from './elenco.js';

const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } } };
/** [chave, ícone, nome, quando roda, de onde vem o liga/desliga] · neuro = settings.neuro (vai junto no backup) · ls = só neste aparelho (true = desligado) */
export const PECAS = [
  ['entrevista', '☀', 'ENTREVISTA DO DIA', 'na 1ª vez que você abre o app no dia, uma janela só (até 3 passos): hábitos, atrasadas, a 1ª coisa do dia. Desligada, fica na caixinha 📬', 'ls:gamify-ui:brief-off'],
  ['diaShare', '📸', 'MEU DIA NO WHATSAPP', 'de manhã, na caixinha 📬: "manda o MEU DIA pro grupo?"', 'neuro'],
  ['avisos', '⏰', 'AVISO 10 MIN ANTES', 'tarefas e rituais com horário hoje: um plim 10 minutos antes', 'neuro'],
  ['planAsk', '🌙', 'PLANEJAR AMANHÃ', 'à noite (3 h antes de dormir): abre sozinho se for a 1ª janela do app; senão, na caixinha 📬', 'ls:gamify-ui:plan-ask-off'],
  ['organiza', '🗂', 'ORGANIZAÇÃO AUTOMÁTICA', 'na caixinha 📬: domingo, REVISÃO DA SEMANA · mais de 5 urgentes, escolher quais descem · sem prazo há 3 dias, dar um dia', 'neuro'],
  ['passo', '🪜', 'ADIAR PEDE O 1º PASSO', 'ao adiar uma tarefa: escreva o menor passo (vira ↳ com o prazo novo); da 2ª vez, quebre em pedaços com um dia pra cada. Ou ▶ COMEÇAR 5 MIN', 'neuro'],
  ['folga', '📅', 'PRAZO COM FOLGA', 'ao escolher um prazo: quantos compromissos o dia já tem, quantos cabem no seu ritmo e o 1º dia com folga', 'neuro'],
  ['freio', '🛑', 'FREIO DEPOIS DO PICO', 'depois de um dia muito acima do seu normal, o teto de hoje desce e o PRIMO sugere ir com calma', 'neuro'],
  ['decidir', '🔓', 'DECIDIR AO LIBERAR', 'quando aquilo que a tarefa esperava termina, abre na hora a janela pra dar um dia (ou deixar sem data)', 'neuro'],
  ['fazedor', '🔨', 'DO APRENDEDOR AO FAZEDOR', 'concluiu uma tarefa de estudo (aula, curso, livro)? o FROG pergunta o que você vai aplicar e anota', 'neuro'],
  ['praga', '🐺', 'A PRAGA', 'atrasadas viram TREM TRAPAIADO e LAMBEHOMI, com moscas guiando até elas', 'neuro'],
  ['combo', '🎆', 'COMBO', 'concluir uma atrás da outra (até 12 min entre elas) sobe o COMBO: x2, x3, x5… com festa e um bônus pequeno', 'neuro'],
  ['agora', '🌿', 'TELA DO AGORA', 'ao abrir o app aparece só o de hoje (compromissos e rituais) e um 🌱 plano pra avançar, em vez da lista inteira', 'neuro'],
  ['liga', '🏆', 'SEMANA vs SEMANA', 'passar o XP da semana passada abre um baú (+50 XP e 1 🎟), uma vez por semana. A barra fica nos HÁBITOS', 'neuro'],
  ['album', '🃏', 'ÁLBUM DO ELENCO', 'às vezes concluir uma tarefa solta uma figurinha do elenco; página completa dá XP e 🎟 (CONQUISTAS)', 'neuro'],
  ['vila', '🏡', 'A VILA FALA', 'os moradores comentam o que você faz (e às vezes uma fala rara)', 'neuro'],
  ['ciencia', '📚', 'O PRIMO RELEMBRA', 'de vez em quando, uma da CIÊNCIA (como quebrar meta, Marco Aurélio, os estudos)', 'neuro'],
];
export function pecaOn(k) {
  const p = PECAS.find((x) => x[0] === k); if (!p) return true;
  return p[4].startsWith('ls:') ? ls.get(p[4].slice(3)) !== '1' : R.neuroOn(S, k);
}
export function engrenagemCard() {
  return `<div class="card c12 engr" data-gk="engrenagem"><header><h2>⚙ A ENGRENAGEM</h2><span class="meta">configura uma vez, ela roda sozinha</span></header>
    <p class="meta" style="margin:0 0 8px">Tudo o que o app lembra por você, sem você precisar lembrar. Desligou uma, ela para; o resto continua girando.</p>
    <div class="engr-list">${PECAS.map(([k, ic, n, quando, src]) => `<label class="engr-p ${pecaOn(k) ? 'on' : ''}"><input type="checkbox" ${src.startsWith('ls:') ? `data-change="engr-ls" data-k="${src.slice(3)}"` : `data-change="neuro" data-k="${k}"`} ${pecaOn(k) ? 'checked' : ''}><span class="engr-i">${ic}</span><span><b>${esc(n)}</b><small>${esc(quando)}</small></span></label>`).join('')}</div></div>`;
}

/** 📸 de manhã: uma vez por dia, antes do meio-dia, oferece mandar o MEU DIA (o toque no botão é o que deixa o celular abrir o WhatsApp)
 *  v10.9 UMA PORTA SÓ: não abre mais sozinho; fica na caixinha 📬 do topo (porta.js) */
const diaN = () => R.openTasks(S).filter((t) => t.due && t.due <= today() && !R.waiting(S, t)).length;
export const diaSharePending = () => (pecaOn('diaShare') && ls.get('gamify-ui:dia-share') !== today() && new Date().getHours() < 12 ? diaN() : 0);
export function openDiaShare() {
  const n = diaN();
  ls.set('gamify-ui:dia-share', today());
  openModal(`<div class="dshare">${quem('primo', 2, `Bom dia, primo! Hoje tem ${n} coisa${n > 1 ? 's' : ''} no MEU DIA. Manda pro grupo pra ver sem abrir o app?`)}
    <div class="actions"><button class="btn" data-close>AGORA NÃO</button><button class="btn pri" data-act="dia-png" data-d="${today()}">📸 MANDAR O MEU DIA</button></div></div>`);
  document.querySelector('.dshare [data-act="dia-png"]')?.addEventListener('click', () => setTimeout(closeModal, 50));
}
