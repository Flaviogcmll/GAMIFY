// v10.2 (pedido do dono, ideia E): BAÚ NA PARADA + FALAS RARAS.
// Quando você conclui um MARCO ⚔ (ou um bloco grande passa da METADE), cai um baú pequeno na hora (A.toggleDone → feedback.parada).
// Quem entrega é alguém da vila, e às vezes com uma FALA RARA (as que quase nunca aparecem: o dono gosta de achar essas).
// As falas raras também aparecem, bem de vez em quando, nos balões da vila (vila.js: rara()).
import { esc } from './util.js';
import { openModal, toast } from './ui.js';
import { sfx } from './audio.js';
import { fig, NOMES } from './elenco.js';
import { confetti } from './fx.js';

/** falas raras: [quem, pose, fala]. Tom mineiro, do BARRANCO BAIXO, nunca nojento. */
export const RARAS = [
  ['primo', 3, 'Sabe o que meu avô falava? Quem anda devagar chega. Quem não anda, nem sai. Tá andando, primo.'],
  ['primo', 2, 'Uma vez eu esqueci o chapéu em casa. Voltei. Chapéu de palha não se abandona, igual meta.'],
  ['primo', 4, 'Psiu. Ninguém conta pra MEGG, mas eu guardei um biscoito de polvilho pra você.'],
  ['brasinha', 4, 'Piu! (a BRASINHA tentou cuspir fogo e saiu uma faísca em forma de coração)'],
  ['brasinha', 5, 'PIIIU! (por um segundo, ela pareceu uma fênix de verdade)'],
  ['megg', 3, 'Vou confessar: o livro de regras tem uma página em branco no fim. É pra você escrever a sua.'],
  ['megg', 2, 'Na minha época a gente anotava tudo em caderno de capa dura. Você tá indo bem, meu filho.'],
  ['eve-la', 3, 'Guardei um trocadinho na lata de biscoito. Pra quando você precisar de um café no meio da semana.'],
  ['eve-la', 4, 'Dizem que quem cuida do corpo cuida do bolso. Eu digo: quem cuida dos dois cuida de mim também.'],
  ['tia-mia', 3, 'Vem cá que eu fiz bolo de fubá. Marco alcançado é dia de bolo na varanda.'],
  ['tia-mia', 4, 'Sua avó ia gostar de ver você assim, organizadinho. Ia falar que puxou ela.'],
  ['boi-nilton', 3, 'MUUUU! Desculpa. É que fazia tempo que eu não via uma parede subir tão reta.'],
  ['boi-nilton', 4, 'Obra boa é a que a gente olha e não lembra do sufoco. Essa tá ficando assim.'],
  ['frog-lipe', 3, 'Ribbit... vou te contar um segredo da forja: o ferro mais forte é o que esquentou mais vezes.'],
  ['frog-lipe', 4, 'Um dia eu vou forjar uma medalha com o seu nome. Não conta pra ninguém, ribbit.'],
  ['rosemia', 3, 'As cartas viraram sozinhas. Saiu O CAMINHO. Faz tempo que não sai essa, menino.'],
  ['rosemia', 4, 'Vi no fundo da xícara: uma porta abrindo e sol de manhã. Só tô falando o que vi.'],
  ['cajulina', 3, 'Carimbei com o carimbo dourado. Só uso esse em documento importante, viu?'],
  ['cajulina', 4, 'Arquivei na gaveta de cima, a das coisas que deram certo. Ela tá enchendo.'],
  ['cumpadi', 5, 'Os CUMPADIS fizeram uma rodinha e cantaram uma moda de viola pra você. Desafinada, mas de coração.'],
  ['cumpadi', 7, 'Cumpadi, a horta deu abóbora do tamanho de um boi. Coincidência? A gente acha que não.'],
  ['guarana', 3, 'Hoje eu tô calmo. Calmo de verdade. É bom quando você cuida das coisas, sabia?'],
];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
/** uma fala rara (pra vila de vez em quando) */
export const rara = () => pick(RARAS);

/** mostra o baú (janela quando não tem outra aberta; senão, um aviso dourado) */
export function showParada(p) {
  if (!p) return;
  const [who, pose, fala] = Math.random() < 0.6 ? rara() : [p.kind === 'marco' ? 'boi-nilton' : 'primo', 2, p.kind === 'marco' ? 'Parada no caminho! Marco alcançado é hora de abrir o baú.' : 'Passou da METADE! Daqui pra frente a ladeira é pra baixo.'];
  const head = p.kind === 'marco' ? `⚔ MARCO ALCANÇADO` : `🏁 METADE DO BLOCO (${p.done}/${p.total})`;
  sfx('loot');
  if (document.querySelector('.overlay')) { toast(`🎁 <b>BAÚ NA PARADA</b> · ${esc(head)} · ${esc(p.loot.label)}${p.loot.itemId ? ' (foi pra SACOLA)' : ''}`, 'gold'); return; }
  openModal(`<div class="bau-parada"><div class="px muted" style="font-size:9px">🎁 BAÚ NA PARADA</div>
    <h2>${esc(head)}</h2><p class="bp-t">${esc(p.title || '')}</p>
    <div class="bp-chest" aria-hidden="true">🎁</div>
    <p class="bp-prize"><b>${esc(p.loot.label)}</b>${p.loot.itemId ? ' <small>foi pra SACOLA</small>' : ''}</p>
    <div class="bp-who">${fig(who, pose, 'bp-art', NOMES[who])}<p class="speech"><b>${esc(NOMES[who] || '')}</b> ${esc(fala)}</p></div>
    <div class="actions" style="justify-content:center"><button class="btn pri" data-close autofocus>BORA PRO PRÓXIMO</button></div></div>`);
  confetti(30);
}
