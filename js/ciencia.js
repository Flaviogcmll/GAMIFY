// v10.2 (pedido do dono): CIÊNCIA. Tudo o que está por trás do app num lugar só, pra lembrar:
// como quebrar uma meta, as dicas dos estoicos (Marco Aurélio, Sêneca, Epiteto) e cada mecânica do jogo com o estudo que a sustenta.
// Mora no LIVRO DA MEGG (REGRAS → 📚 CIÊNCIA) e, de vez em quando, o PRIMO relembra uma (vila.js → vilaViva, e ao tocar nele).
// Os textos são resumos com palavras nossas; as fontes ficam embaixo de cada item pra quem quiser ir atrás.
import { esc } from './util.js';

/** [título, texto, onde está no app, fonte] */
export const CIENCIA = [
  ['meta', '🎯 COMO QUEBRAR UMA META', 'Três andares. Só o próximo andar precisa de detalhe.', [
    ['3 andares', 'META (o bloco ou o boss) → MARCOS (3 a 7, um a cada 2 a 4 semanas) → PASSOS (25 min a 2 h cada).', 'Bloco = meta · ⚔ = marco · ↳ = passo. O botão 🧩 QUEBRAR COM O PRIMO, na janela do bloco, monta isso pra você.', 'Bandura e Schunk, 1981 (submetas próximas)'],
    ['"Pronto quando…"', 'Toda meta precisa de uma frase que diz como você sabe que acabou. "Organizar o PC" não acaba nunca; "PC com 3 pastas e nada na área de trabalho" acaba.', 'No QUEBRAR, a 1ª pergunta é essa. Ela vira a descrição do bloco.', 'Locke e Latham, 2002 (metas específicas rendem mais que "faça o seu melhor")'],
    ['Marco é resultado, não tarefa', 'Marco bom é uma coisa que EXISTE no fim ("contrato assinado"), não uma ação ("ver contrato").', '⚔ no começo da subtarefa = marco (mini-boss, vale 40 XP).', 'Amabile e Kramer, 2011 (o princípio do progresso)'],
    ['Detalhe só o próximo marco', 'Os passos dos marcos distantes você escreve quando chegar lá. Planejar tudo de uma vez cansa e envelhece.', 'O QUEBRAR pede os passos só do 1º marco.', 'Buehler, Griffin e Ross, 1994 (falácia do planejamento)'],
    ['O 1º passo com dia e hora', '"Quando der X, eu faço Y" dobra a chance de sair do papel. Com dia e hora, o cérebro solta o assunto.', 'O 1º ↳ já nasce com prazo e HORÁRIO e aparece no MEU DIA.', 'Gollwitzer e Sheeran, 2006 (intenções de implementação, efeito grande: d ≈ 0,65)'],
    ['Remarcou 3 vezes? Está grande demais', 'Tarefa que volta sempre não é preguiça: é um passo do tamanho errado. Quebre em pedaços de 25 minutos.', '3 moscas = a tarefa trava e pede hora marcada. "GRANDE DEMAIS" na revisão da noite vira passo.', 'Buehler, Griffin e Ross, 1994'],
    ['Revisão da semana', 'Uma olhada por semana em cada meta: o marco está no prazo? Qual é o próximo passo?', 'REVISÃO DA SEMANA (domingo) e o selo REVISADO (2 dias).', 'Harkin e colegas, 2016 (acompanhar o progresso ajuda a cumprir a meta)'],
  ]],
  ['estoicos', '🏛 MARCO AURÉLIO E OS ESTOICOS', 'O imperador escrevia pra ele mesmo, todo dia, num caderno. Virou o livro "Meditações".', [
    ['Ao acordar', 'Quando custar a levantar, lembre: você levanta pra fazer o trabalho de gente. Foi pra isso que nasceu, não pra ficar quentinho debaixo da coberta.', 'A entrevista do dia, quando você abre o app.', 'Marco Aurélio, Meditações, livro 5, 1'],
    ['O dia vai ter gente chata', 'Logo cedo, já conte: hoje vou encontrar gente apressada, ingrata, grosseira. Esperar isso tira o susto e a raiva.', 'Rituais e PLANEJAR AMANHÃ: prever o atrito antes.', 'Marco Aurélio, Meditações, livro 2, 1 (e a "premeditação dos males" dos estoicos)'],
    ['O que depende de mim', 'Separe: o que está na sua mão (seu esforço, sua resposta) e o que não está (o cliente, a prefeitura, o tempo). Só o 1º merece sua preocupação.', 'AGUARDANDO: o que depende dos outros sai da sua frente, com o nome de quem.', 'Epiteto, Manual, 1'],
    ['Faça poucas coisas', 'Quer paz? Faça menos, e faça o necessário. A maior parte do que fazemos e falamos não é necessária.', 'Limite de URGENTES e o 🐸 SAPO: uma coisa que importa por dia.', 'Marco Aurélio, Meditações, livro 4, 24'],
    ['Não carregue a vida inteira de uma vez', 'Não deixe a imagem de tudo o que falta te esmagar. Pergunte só: o que é insuportável AGORA, neste pedaço?', 'MEU DIA mostra só hoje. O resto espera na AGENDA.', 'Marco Aurélio, Meditações, livro 8, 36'],
    ['Cada ação como se fosse a última', 'Faça o que está na mão com atenção inteira, sem pressa e sem fingimento.', 'MODO FOCO (uma tarefa só na tela).', 'Marco Aurélio, Meditações, livro 2, 5'],
    ['O exame da noite', 'Sêneca, antes de dormir, perguntava: que mal eu curei hoje? Onde falhei? Onde melhorei? Sem se chicotear: só olhando.', 'Revisão da noite sem culpa ("o que travou?") e a REFLEXÃO.', 'Sêneca, Sobre a Ira, livro 3, 36'],
    ['Escrever pra si mesmo', 'Marco Aurélio não escrevia pra ninguém ler. Escrever o que sente organiza a cabeça e, com o tempo, até melhora a saúde.', 'DESCARREGAR A CABEÇA (some em 2 dias) e o seu BULLET no papel.', 'Pennebaker e Beall, 1986 (escrita expressiva)'],
  ]],
  ['acao', '🔨 AÇÃO E AMBIENTE', 'Saber não é fazer. E quem decide muita coisa por você é o lugar onde você está.', [
    ['Controle o que te controla', 'A força de vontade começa a mudança, mas não segura ela sozinha. Mude o ambiente pra que o certo fique fácil e o errado fique chato.', 'A ENGRENAGEM (o app lembra por você), o celular longe na hora do SAPO.', 'Wood e Neal, 2007 (hábito e contexto)'],
    ['Do aprendedor ao fazedor', 'Aula, livro e vídeo dão sensação de progresso sem o desconforto de errar. O que vira habilidade é aplicar. Pra cada coisa aprendida, uma coisa feita.', 'Concluiu algo de estudo? O app pergunta: "e o que você vai FAZER com isso?" e cria a tarefa.', 'Kolb, 1984 (aprender pela experiência) · Ericsson, 1993 (prática deliberada)'],
    ['Os 20% que fazem 80%', 'Pouca coisa dá a maior parte do resultado. Priorizar é deixar de lado, sem culpa, o que pesa pouco.', '🐸 SAPO e a REVISÃO DA SEMANA (o que realmente move a meta?).', 'Princípio de Pareto (Juran, 1951)'],
    ['Pele em jogo', 'Quando a decisão tem consequência pra você, você decide com mais cuidado.', 'Remarcar custa XP, PAGAMENTOS no bloco, a BRASINHA em risco.', 'Taleb, 2018 (Arriscando a Própria Pele)'],
    ['Não lute com o pensamento', 'Tentar não pensar numa coisa mantém ela viva. Reconheça, anote e volte pro que está fazendo.', 'DESCARREGAR A CABEÇA: escreve e deixa ir.', 'Wegner e colegas, 1987 (o urso branco)'],
    ['O corpo avisa', 'Emoção e sensação do corpo entram na decisão. Aquele aperto antes de uma tarefa é informação: o que está travando?', 'Revisão da noite: "o que travou?" sem culpa.', 'Damásio, 1994 (O Erro de Descartes, marcadores somáticos)'],
    ['Motivo claro, menos esforço', 'Disciplina sem motivo cansa rápido. Saber POR QUE você faz deixa a constância mais leve.', '🧩 QUEBRAR pergunta "por que isso importa?"; o boss também.', 'Sheldon e Elliot, 1999 (metas alinhadas com você)'],
    ['Sono e estresse atrapalham decidir', 'Cansado ou estressado, você até sabe o que é certo, mas faz o contrário. Cuidar da base (sono, comida) é cuidar da decisão.', 'Relógio do corpo, hábito SONO, PLANEJAR AMANHÃ antes de dormir.', 'Killgore, 2010 (privação de sono e decisão)'],
    ['Não copie a rotina dos outros', 'A rotina de quem você admira foi feita pra vida dele. Pegue o princípio e adapte pra sua.', 'Rotinas suas: criar, renomear e excluir em SOBREVIVÊNCIA → ROTINA.', 'Gollwitzer, 1999 (planos de ação são pessoais)'],
  ]],
  ['mecanicas', '⚙ POR QUE O APP É ASSIM', 'Cada regra do jogo tem um porquê. Se uma parar de funcionar pra você, dá pra mudar em PERKS.', [
    ['A cor é só a data', 'O cérebro corre atrás do que é URGENTE mesmo quando o importante paga mais. Por isso a cor vem só do prazo, e a importância é outra marca.', 'Cores PRA HOJE / ESSA SEMANA / MAIS PRA FRENTE + o 🐸 SAPO separado.', 'Zhu, Yang e Hsee, 2018 (efeito da mera urgência)'],
    ['🐸 SAPO: a que importa primeiro', 'Quem sempre escolhe a tarefa fácil primeiro produz menos com o tempo. A difícil cedo, com energia, rende mais.', 'Marcador 🐸 e a linha do SAPO no topo do PRIMO.', 'Ibanez, Clark, Huckman e Staats, 2018 (ordem das tarefas)'],
    ['Poucas coisas na frente', 'A memória de trabalho segura uns 4 itens. Lista enorme na frente trava a escolha.', 'Limite de 5 URGENTES, blocos recolhíveis, MEU DIA só com hoje.', 'Cowan, 2001 · Chernev, Böckenholt e Goodman, 2015 (excesso de escolhas)'],
    ['Escrever tira da cabeça', 'Tarefa aberta fica martelando a cabeça. Fazer um plano pra ela (quando e onde) já acalma, mesmo antes de fazer.', 'Anotar rápido (+), PLANEJAR AMANHÃ, DESCARREGAR A CABEÇA.', 'Masicampo e Baumeister, 2011'],
    ['Remarcar custa um pouquinho', 'A gente sempre acha que vai dar tempo. Um custo pequeno ao empurrar faz você pensar 2 segundos antes.', 'Moscas e o custo em XP ao remarcar (a 1ª da semana é de graça).', 'Buehler, Griffin e Ross, 1994'],
    ['Nunca duas seguidas', 'Perder UM dia não estraga um hábito. O que estraga é a sequência quebrada desanimar e você largar de vez.', 'COSTURA 🧵 nos hábitos: uma falta sozinha não zera a sequência.', 'Lally e colegas, 2010 (hábito leva em média 66 dias) · Silverman e Barasch, 2023 (sequência quebrada desanima)'],
    ['Voltar vale mais', 'Num estudo com 60 mil pessoas, o que mais fez gente voltar pra academia foi um bônus por VOLTAR depois de faltar.', 'BOAS-VINDAS: 2+ dias sem abrir o app = bônus na 1ª coisa feita.', 'Milkman e colegas, 2021 (megaestudo, revista Nature)'],
    ['Começos limpos', 'Segunda-feira, começo de mês, aniversário: datas de "recomeço" dão um empurrão natural.', 'NOVO CAPÍTULO, REVISÃO DA SEMANA no domingo.', 'Dai, Milkman e Riis, 2014 (efeito do recomeço)'],
    ['Perto do fim, acelera', 'Quanto mais perto do prêmio, mais rápido a gente vai. E começar com um pedaço já preenchido faz terminar mais.', 'Barra do bloco, 🧩 QUEBRAR (o 1º marco já vem meio andado) e o 🎁 BAÚ NA PARADA.', 'Kivetz, Urminsky e Zheng, 2006 · Nunes e Drèze, 2006'],
    ['Pequenas vitórias', 'O que mais anima no trabalho é sentir que andou, nem que seja um pouco, num trabalho que importa.', 'Baú na parada, falas da vila, o ✓ de cada passo.', 'Amabile e Kramer, 2011'],
    ['Prêmio pequeno e de vez em quando', 'Surpresa pequena e frequente anima; prêmio gigante e raro vira loteria e desanima.', 'BAÚ NA PARADA: sempre pequeno, nunca jackpot.', 'Volpp e colegas, 2008 (incentivo por sorteio)'],
    ['Prêmio só pro que é chato', 'Pagar pelo que você já gosta de fazer pode matar o gosto. Prêmio serve pro que é chato.', '⭐ chata vale x2; a FEIRA é pra descansar, não pra pagar o que você ama.', 'Deci, Koestner e Ryan, 1999'],
    ['Sem chicote', 'Ser gentil com você depois de falhar faz tentar de novo. Se culpar faz evitar.', 'Revisão da noite "sem culpa", o ANTÍDOTO, a costura.', 'Breines e Chen, 2012 · Wohl, Pychyl e Bennett, 2010 (perdoar-se reduz a procrastinação)'],
    ['Força de vontade não é bateria', 'A ideia de que a força de vontade "acaba" não se confirmou nos estudos grandes. O que funciona é o ambiente fazer o trabalho por você.', 'A ENGRENAGEM: lembretes, entrevista e avisos automáticos (configura uma vez).', 'Vohs e colegas, 2021 (estudo em 36 laboratórios)'],
    ['Falar de fora', 'Falar consigo mesmo pelo próprio nome ("fulano, calma") ou ouvir de outro personagem ajuda a pensar com mais calma.', 'O PRIMO e a vila falando com você.', 'Kross e colegas, 2014 (autodistanciamento)'],
    ['Gratidão anotada', 'Anotar coisas boas da semana melhorou o humor e até o sono de quem fez.', 'A NOTA DA SEMANA e as ANOTAÇÕES.', 'Emmons e McCullough, 2003'],
  ]],
];

/** cartões do capítulo CIÊNCIA no LIVRO DA MEGG */
export function cienciaHtml() {
  return CIENCIA.map(([k, t, sub, items]) => `<div class="card c12 ciencia" data-gk="ciencia-${k}"><header><h2>${esc(t)}</h2><span class="meta">${esc(sub)}</span></header>
    <div class="cie-list">${items.map(([n, txt, app, src]) => `<details class="cie"><summary><b>${esc(n)}</b></summary><p>${esc(txt)}</p><p class="cie-app">🎮 <b>No app:</b> ${esc(app)}</p><p class="cie-src">📚 ${esc(src)}</p></details>`).join('')}</div></div>`).join('');
}

/** o PRIMO relembra: uma frase curta de qualquer seção (pro balão da vila) */
export function lembrete() {
  const all = CIENCIA.flatMap(([, , , items]) => items);
  const [n, txt] = all[Math.floor(Math.random() * all.length)];
  const curto = txt.split(/(?<=[.!?])\s/)[0];
  return `📚 ${n}: ${curto} (REGRAS → CIÊNCIA)`;
}
