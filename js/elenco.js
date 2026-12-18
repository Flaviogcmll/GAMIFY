// v9.0 ELENCO: as artes aprovadas dos personagens (folhas do dono recortadas por tools/elenco_artes.py → assets/elenco/<nome>/<pose>.webp).
// Ainda não são as versões finais do Photoshop: quando chegarem, rode o script de novo (mesmos nomes) e troque a versão do sw.js.
// NUNCA espelhe as poses (transform: scaleX(-1)): os personagens têm lado fixo.
import { esc } from './util.js';

/** quantas poses cada um tem (na ordem da folha, da esquerda pra direita) */
export const POSES = { 'boi-nilton': 4, brasinha: 5, cajulina: 4, cumpadi: 8, 'eve-la': 4, 'frog-lipe': 4, guarana: 4, lambehomi: 4, megg: 4, primo: 4, rosemia: 4, 'tia-mia': 4, 'trem-1': 4, 'trem-2': 4, 'trem-3': 4 };
export const NOMES = { 'boi-nilton': 'BOI NILTON', brasinha: 'BRASINHA', cajulina: 'CAJULINA', cumpadi: 'CUMPADIS', 'eve-la': 'EVE LÃ', 'frog-lipe': 'FROG LIPÊ', guarana: 'GUARANÁ', lambehomi: 'LAMBEHOMI', megg: 'MEGG DE FÁTIMA', primo: 'PRIMO', rosemia: 'ROSEMIA', 'tia-mia': 'TIA MIA', 'trem-1': 'TREM FEI', 'trem-2': 'TREM CUSTOSO', 'trem-3': 'TREM TRAPAIADO' };
/** largura e altura de cada pose (1 pixel = 1 pixel de arte; tools/elenco_artes.py gera assets/elenco/elenco.json) */
export const SIZES = {"boi-nilton":[[87,130],[83,128],[89,130],[103,114]],"brasinha":[[48,44],[40,44],[50,60],[76,83],[135,115]],"cajulina":[[82,135],[70,135],[128,117],[89,138]],"cumpadi":[[94,94],[91,91],[88,92],[81,91],[79,79],[102,72],[83,92],[85,98]],"eve-la":[[92,151],[88,146],[79,152],[111,102]],"frog-lipe":[[90,140],[91,145],[86,147],[109,142]],"guarana":[[87,192],[74,192],[135,186],[87,127]],"lambehomi":[[82,197],[78,197],[129,197],[84,154]],"megg":[[105,127],[79,116],[94,116],[99,110]],"primo":[[91,125],[101,120],[79,126],[106,91]],"rosemia":[[100,144],[77,144],[88,143],[107,145]],"tia-mia":[[79,131],[76,132],[92,133],[108,102]],"trem-1":[[93,106],[86,113],[99,104],[94,109]],"trem-2":[[86,122],[87,133],[97,117],[107,132]],"trem-3":[[93,138],[90,149],[94,130],[104,132]]};
export const elencoSrc = (nome, pose = 1) => `assets/elenco/${nome}/${Math.min(POSES[nome] || 1, Math.max(1, pose))}.webp`;
/** a figura (<img>): cls muda o tamanho pelo CSS; title vira legenda */
/** k = escala INTEIRA (guia de arte: pixel nítido, nunca suavizado). O CSS pode limitar a altura nos lugares pequenos. */
export const fig = (nome, pose = 1, cls = '', title = '', voz = false, k = 1) => { const [w, h] = SIZES[nome]?.[Math.min(POSES[nome] || 1, Math.max(1, pose)) - 1] || [0, 0]; return `<img class="elenco ${cls}" ${w ? `width="${w * k}" height="${h * k}"` : ''} ${voz ? `data-act="voz" data-k="${nome}"` : ''} src="${elencoSrc(nome, pose)}" alt="${esc(title || NOMES[nome] || '')}" ${title ? `title="${esc(title)}"` : ''} loading="lazy" decoding="async" draggable="false">`; };

/** o dono de cada lugar (lore: FOLHINHA, CARTÓRIO, GALPÃO…): aparece no banner da aba, do lado do PRIMO */
export const ANFITRIAO = {
  survival: ['cumpadi', 7, 'os CUMPADIS da roça'], agenda: ['rosemia', 2, 'ROSEMIA lê o futuro da FOLHINHA'], shop: ['eve-la', 1, 'EVE LÃ, do BARZINHO'], ferreiro: ['frog-lipe', 1, 'FROG LIPÊ, o ferreiro'],
  conquistas: ['boi-nilton', 3, 'BOI NILTON cuida do GALPÃO DOS TROFÉUS'], filtro: ['cajulina', 2, 'CAJULINA peneira tudo'], arquivo: ['cajulina', 4, 'CAJULINA guarda tudo no CARTÓRIO'],
  rotina: ['tia-mia', 3, 'TIA MIA e a lida de todo dia'], regras: ['megg', 1, 'MEGG DE FÁTIMA, dona das REGRAS'], domingo: ['tia-mia', 2, 'TIA MIA na varanda'],
};
/** v13.0 (pedido do dono: "os personagens aparecendo mais, todos eles"): o morador do banner da AGENDA muda a cada dia,
 *  passando pelo elenco inteiro (salt = cada vista um diferente no mesmo dia) */
const DO_DIA = [['primo', 3, 'PRIMO com a lista do dia'], ['rosemia', 2, 'ROSEMIA lê o futuro da FOLHINHA'], ['tia-mia', 3, 'TIA MIA e a lida de todo dia'], ['boi-nilton', 2, 'BOI NILTON e a obra da semana'],
  ['eve-la', 1, 'EVE LÃ com o caderninho'], ['frog-lipe', 1, 'FROG LIPÊ e o SAPO do dia'], ['cajulina', 2, 'CAJULINA carimbando a agenda'], ['megg', 1, 'MEGG DE FÁTIMA de olho nas regras'], ['cumpadi', 7, 'os CUMPADIS da roça'], ['brasinha', 3, 'a BRASINHA esquentando o dia']];
export function anfDoDia(salt = 0) { const d = new Date(), n = Math.floor((d.getTime() - d.getTimezoneOffset() * 60e3) / 864e5); return DO_DIA[(n + salt) % DO_DIA.length]; }
/** os TREM por nível (1 FEI · 2 CUSTOSO · 3 TRAPAIADO); a pose 4 é ele resolvido (desmontado) */
export const trem = (n, pose = 1, cls = '', title = '') => fig('trem-' + Math.min(3, Math.max(1, n)), pose, cls, title);

/** v9.0: banner recolhível (vitrine) com cenário e um personagem à direita. shut = recolhido (isCollapsed(k) de quem chama) */
export function vitrine({ k, v, title, sub = '', topo, host, shut, body, extra = '' }) {
  const img = new URL(topo, document.baseURI).href;
  return `<section class="vitrine elv ${shut ? 'shut' : ''}" data-v="${v}" id="v-${v}"><header class="vit-h" data-act="collapse" data-k="${k}" title="Toque pra recolher ou abrir" style="--img:url('${img}')"><div><h2><span class="chev">${shut ? '▸' : '▾'}</span> ${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${host ? `<span class="vit-host">${fig(host[0], host[1], '', host[2] || '', true)}</span>` : ''}${extra}</header>
    ${shut ? '' : `<div class="vit-b">${body}</div>`}</section>`;
}

/** v9.0: o que cada um fala quando você toca nele (tom mineiro, nunca nojento) */
export const FALAS = {
  // v10.8 (pedido do dono: "frases novas e interações pra todos os personagens"): mais falas pra cada um, no jeito de cada um
  primo: ['Bora, sô. Uma coisa de cada vez.', 'Trem bão é trem resolvido.', 'Tô de olho, uai.', 'Planta baixa primeiro, parede depois. Começa pelo menor passo.', 'Meu chapéu de palha já viu obra pior que essa. A gente dá conta.',
    'Respira, primo. Lista grande se come pelas beiradas.', 'Quem termina uma vale mais que quem começa dez.', 'Se travar, me chama no SOS que eu seguro a lanterna.', 'Hoje é dia de fazer o chato primeiro e o gostoso depois.'],
  brasinha: ['Piu! (a BRASINHA esquentou um tiquinho)', 'Ela pula de alegria quando você resolve um trem.', 'Piu piu! (ela quer ver um ✓ hoje)', '(a BRASINHA estala igual lenha boa)',
    'Piu? (ela tá perguntando qual é a próxima)', '(ela se enrolou no seu cachecol pra esquentar)', 'PIU! (isso foi um elogio, pode acreditar)'],
  cajulina: ['Tudo carimbado e no lugar, viu?', 'Papel solto é TREM FEI esperando acontecer.', 'Uma gaveta por coisa e uma coisa por gaveta.', 'Arquivo em ordem, cabeça em paz. Já carimbei.',
    'Tarefa sem data é carta sem selo: não chega em lugar nenhum.', 'Protocolo número mil e um: respira e organiza.', 'Se não sabe onde mora, eu acho uma casa pra ela.'],
  rosemia: ['As cartas tão dizendo: faz hoje que amanhã tá cheio.', 'Vejo um prazo no seu futuro... e ele tá chegando.', 'A bola de cristal ficou nublada: é tarefa sem prazo demais.',
    'Tirei a carta do SOL: dia bom pra resolver pendência.', 'O futuro é sempre mais leve quando o presente tá em dia.', 'Menino, nem precisa de cartas: tá escrito na sua lista.', 'Vejo um descanso merecido... depois do SAPO.'],
  'tia-mia': ['Ritual é igual chá da tarde: todo dia, sem falta.', 'Devagar se vai ao longe, meu fio.', 'Pão de queijo não assa com o forno desligado. Começa.',
    'Casa arrumada, coração sossegado.', 'Faz com carinho, mesmo o que é chato.', 'Um tiquinho todo dia vale mais que um tantão uma vez só.', 'Senta, toma uma água e volta. A tarefa espera um minutinho.'],
  'eve-la': ['Bééé. Cuidar de si também é tarefa, sô.', 'Uma água, um alongamento e segue o baile.', 'Lã boa vem de ovelha descansada. Dormiu bem?',
    'Bééé! Dinheiro contado, sono tranquilo.', 'Tricô e trabalho: ponto por ponto, sem pular.', 'Já tomou sol hoje? Bééé, vai lá cinco minutinhos.', 'Hábito é novelo: um fio de cada vez e no fim vira blusa.'],
  'frog-lipe': ['Calma, calabreso.', 'Engole esse sapo e faz logo, uai.', 'Croac. Bora forjar um upgrade?', 'O SAPO do dia é aquele que dá frio na barriga. Esse mesmo.',
    'Ferro quente se bate na hora. Tarefa também.', 'Ribbit. Quem adia o sapo come dois amanhã.', 'Na forja não tem atalho: é martelada por martelada.', 'Croac croac. Isso foi um "bom trabalho" em sapo.'],
  'boi-nilton': ['Põe a mão na massa que o resto vem.', 'Troféu não cai do céu não, sô.', 'Muuu. Obra boa é a que fica de pé.', 'Primeiro a fundação, depois o telhado. Quebra em passos.',
    'Cada tarefa é um tijolo. Hoje quantos a gente assenta?', 'Bloco fechado é parede subindo, sô.', 'Ninguém vê a fundação, mas é ela que segura tudo.'],
  megg: ['Regra é regra, meu filho.', 'Quem avisa amiga é.', 'Tá no livro, página tal: quem adia paga juros.', 'Eu não invento regra, eu só leio pra você.',
    'Tarefa chata vale dobro. É a regra mais justa do livro.', 'Psiu: a primeira remarcada da semana é de graça. Usa com sabedoria.', 'Leu as letras miúdas? Eu li. Tá tudo a seu favor.'],
  guarana: ['Tá tudo em dia? Então eu fico calminho.', 'Esse guaraná é Fanta.', 'Au! (ele abanou o rabo: nada atrasado)', 'Se ficar tudo em dia, eu nem lembro que sei uivar.',
    'Cochilo bom é cochilo sem pendência.', 'Me dá um carinho e resolve a mais velha, combinado?'],
  lambehomi: ['AUUUU... (tem trem apodrecendo por aí)', 'GRRR... cada dia de atraso me deixa maior.', 'AUUU! Resolve as atrasadas que eu volto a ser GUARANÁ.',
    '(ele farejou um prazo vencido)', 'Quem empurra muito, me acorda. AUUUU.'],
  cumpadi: ['Os CUMPADIS tão aqui pra ajudar!', 'Piu piu! Um passo de cada vez.', 'Cumpadi que planta hoje, colhe amanhã!', 'Bora capinar essa lista juntos!',
    'Hábito feito, horta regada. Piu!', 'Se faltar um dia, tudo bem: costura e segue.'],
  'trem-1': ['TREM FEI: ainda dá tempo, mas não esquece de mim.', 'TREM FEI: tô quietinho... por enquanto.'],
  'trem-2': ['TREM CUSTOSO: vence já já, hein!', 'TREM CUSTOSO: cada dia que passa eu fico mais pesado.'],
  'trem-3': ['TREM TRAPAIADO: passei do prazo e tô fazendo bagunça!', 'TREM TRAPAIADO: derrubei as latas de novo. Resolve eu!'],
};
/** v10.8: respostas quando você toca no balão de quem está falando (a conversa continua) */
export const RESPOSTA = {
  primo: ['Que foi, sô? Tô trabalhando aqui também.', 'Tô contigo, primo. Bora.', 'Me cutucou? Então faz uma tarefinha que eu sossego.'],
  brasinha: ['Piu! (ela bicou seu dedo de leve)', '(ela deu uma voltinha no ar)'],
  cajulina: ['Pois não? Quer um carimbo?', 'Não mexe na pilha, que eu acabei de arrumar!'],
  rosemia: ['Quer que eu tire mais uma carta? Custa uma tarefa feita.', 'Hmm... vejo você clicando em mim de novo.'],
  'tia-mia': ['Oi, meu fio. Já comeu?', 'Tô aqui, tô aqui. Faz com calma.'],
  'eve-la': ['Bééé? (ela quer saber se você bebeu água)', 'Bééé! Cuidado com o novelo!'],
  'frog-lipe': ['Ribbit? Já engoliu o sapo?', 'Croac. Para de me cutucar e vai forjar.'],
  'boi-nilton': ['Muuu. Tô carregando tijolo, sô.', 'Opa! Quer ajuda com o bloco?'],
  megg: ['Página 42: quem cutuca a bibliotecária lê mais um capítulo.', 'Shhh. Biblioteca.'],
  guarana: ['Au! (ele deitou de barriga pra cima)', '(ele trouxe uma bolinha)'],
  lambehomi: ['GRRR. Toca nas atrasadas, não em mim.', 'AUUU... (ele não gostou)'],
  cumpadi: ['Piu piu piu! (todos ao mesmo tempo)', 'Cumpadi! Que bom te ver!'],
};

/** v9.3 (pedido do dono): o personagem certo aparece nas janelas, com uma fala da lore dele. Tocar nele = a voz.
 *  Use no começo do conteúdo da janela: quem('megg', 1, 'Regra é regra.') */
export const quem = (nome, pose, fala) => `<div class="quem" data-who="${nome}">${fig(nome, pose, '', NOMES[nome] || '', true)}<p class="quem-fala"><b>${esc(NOMES[nome] || '')}:</b> ${esc(fala)}</p></div>`;
/** uma fala sorteada da lista */
export const sorte = (arr) => arr[Math.floor(Math.random() * arr.length)];
