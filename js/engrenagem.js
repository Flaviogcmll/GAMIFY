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
  ['entrevista', '☀', 'ENTREVISTA DO DIA', 'perguntas do dia, na caixinha 📬', 'ls:gamify-ui:brief-off'],
  ['diaShare', '📸', 'MEU DIA NO WHATSAPP', 'de manhã, na 📬: mandar o MEU DIA', 'neuro'],
  ['avisos', '⏰', 'AVISO 10 MIN ANTES', 'um plim 10 min antes do que tem hora', 'neuro'],
  ['planAsk', '🌙', 'PLANEJAR AMANHÃ', 'à noite, na 📬: planejar amanhã', 'ls:gamify-ui:plan-ask-off'],
  ['organiza', '🗂', 'ORGANIZAÇÃO AUTOMÁTICA', 'na 📬: revisão da semana e o que está sem dia', 'neuro'],
  ['passo', '🪜', 'ADIAR PEDE O 1º PASSO', 'adiar pede o menor passo', 'neuro'],
  ['folga', '📅', 'PRAZO COM FOLGA', 'ao dar prazo: mostra o 1º dia com folga', 'neuro'],
  ['sugere', '🐷', 'O PRIMO SUGERE', 'na 📬: datas pelo seu ritmo pro que está sem prazo', 'neuro'],
  ['emdia', '⚡', 'PÔR EM DIA', 'voltou depois de 10 h: atrasadas, hoje, hábitos e ideias, um toque cada', 'neuro'],
  ['relat', '📊', 'RELATÓRIO DA SEMANA', 'toda semana, na 📬: suas horas, dias e o que ajustar', 'neuro'],
  ['espera', '⏳', 'AGUARDANDO HÁ 1 MÊS', 'pergunta se continua aguardando ou ganha prazo', 'neuro'],
  ['freio', '🛑', 'FREIO DEPOIS DO PICO', 'depois de um dia puxado, o teto desce', 'neuro'],
  ['decidir', '🔓', 'DECIDIR AO LIBERAR', 'liberou? já pede um dia', 'neuro'],
  ['fazedor', '🔨', 'DO APRENDEDOR AO FAZEDOR', 'acabou um estudo? o que vai aplicar', 'neuro'],
  ['praga', '🐺', 'A PRAGA', 'atrasadas viram TREM e LAMBEHOMI', 'neuro'],
  ['combo', '🎆', 'COMBO', 'concluir em sequência dá COMBO', 'neuro'],
  ['agora', '🌿', 'ABRIR NA TELA DO AGORA', 'abrir na tela calma (padrão: AGENDA)', 'neuro'],
  ['zera', '🐷', 'SALDO ZERA NA SEGUNDA', `o saldo da FEIRA vira toda segunda (20% fica na POUPANÇA)`, 'neuro'],
  ['pausa', '🧹', 'PAUSA DA CASA', 'depois de 50 min criando: uma tarefinha de casa e volta', 'neuro'],
  ['liga', '🏆', 'SEMANA vs SEMANA', 'bater a semana passada = baú', 'neuro'],
  ['album', '🃏', 'ÁLBUM DO ELENCO', 'figurinhas do elenco ao concluir', 'neuro'],
  ['vila', '🏡', 'A VILA FALA', 'os moradores comentam', 'neuro'],
  ['ciencia', '📚', 'O PRIMO RELEMBRA', 'o PRIMO relembra uma da CIÊNCIA', 'neuro'],
];
export function pecaOn(k) {
  const p = PECAS.find((x) => x[0] === k); if (!p) return true;
  if (k === 'agora') return S.core.settings?.neuro?.agora === true; // v10.24: desligada de fábrica (o app abre no MEU DIA)
  return p[4].startsWith('ls:') ? ls.get(p[4].slice(3)) !== '1' : R.neuroOn(S, k);
}
export function engrenagemCard() {
  return `<div class="card c12 engr" data-gk="engrenagem"><header><h2>⚙ A ENGRENAGEM</h2><span class="meta">configura uma vez, ela roda sozinha</span></header>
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
