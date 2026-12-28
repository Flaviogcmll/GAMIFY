// AGENDA — v10.19 (pedido do dono: "reduzir interfaces e cliques"): o FILTRO e o CALENDÁRIO (carga do dia + linha do tempo) saíram.
// A AGENDA agora É o MEU DIA (DIA · SEMANA · MÊS · ANO), sempre aberto, com os botões de planejar em cima.
import { diaCard } from '../planos.js';

export function viewAgenda(ui) {
  const main = diaCard(ui, false).replace(' data-act="collapse" data-k="c:agenda:meu-dia" title="Toque pra recolher ou abrir"', '').replace(/<span class="chev">[^<]*<\/span>\s*/, '');
  // v10.23 (pedido do dono): DIA · SEMANA · MÊS · ANO (e ◄ ►) numa faixa PRESA no topo enquanto rola
  let nav = ''; const body = main.replace(/<!--agnav-->([\s\S]*?)<!--\/agnav-->/, (m, x) => { nav = x; return ''; });
  // v11.2 (pedido do dono: "enxaixar melhor na tela, menos rolar"): PRAZOS · REVISAR · AMANHÃ moram na MESMA faixa presa do DIA · SEMANA · MÊS · ANO
  // (antes eram uma fileira grande em cima e o DIA repetia PLANEJAR AMANHÃ e REVISAR)
  const acts = `<span class="ag-acts"><button class="btn sm pri" data-act="distribute" title="Distribuir os prazos pelos dias, sem lotar nenhum">📅 PRAZOS</button><button class="btn sm" data-act="plan-change" title="Pôr em dia: atrasadas, hoje, hábitos e ideias, um toque cada">⚡ PÔR EM DIA</button><button class="btn sm" data-act="plan-tomorrow" title="Planejar amanhã (com o resumo da noite)">🌙 AMANHÃ</button></span>`;
  // v13.4 (pedido do dono: "DIA SEMANA MÊS ANO ficam perto da seta de mudar o dia, na esquerda"): o seletor vai pro começo, colado no ◄ ►
  let seg = ''; nav = nav.replace(/<span class="seg dia-seg"[\s\S]*?<\/span>/, (m) => { seg = m; return ''; });
  const fixo = nav ? nav.replace('<div class="row dia-nav">', '<div class="row dia-nav">' + seg).replace(/<\/div>\s*$/, acts + '</div>') : `<div class="row dia-nav">${acts}</div>`;
  return `<div class="ag-fixo">${fixo}</div><div class="agenda-main">${body}</div>`;
}
