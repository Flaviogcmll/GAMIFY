// AGENDA — v10.19 (pedido do dono: "reduzir interfaces e cliques"): o FILTRO e o CALENDÁRIO (carga do dia + linha do tempo) saíram.
// A AGENDA agora É o MEU DIA (DIA · SEMANA · MÊS · ANO), sempre aberto, com os botões de planejar em cima.
import { diaCard } from '../planos.js';

export function viewAgenda(ui) {
  const main = diaCard(ui, false).replace(' data-act="collapse" data-k="c:agenda:meu-dia" title="Toque pra recolher ou abrir"', '').replace(/<span class="chev">[^<]*<\/span>\s*/, '');
  // v10.23 (pedido do dono): DIA · SEMANA · MÊS · ANO (e ◄ ►) numa faixa PRESA no topo enquanto rola
  let nav = ''; const body = main.replace(/<!--agnav-->([\s\S]*?)<!--\/agnav-->/, (m, x) => { nav = x; return ''; });
  return `<div class="page-actions ag-acts"><button class="btn pri" data-act="distribute" title="Distribuir os prazos pelos dias, sem lotar nenhum">📅 PRAZOS</button><button class="btn" data-act="plan-change" title="Revisar: atrasadas, hoje, amanhã e hábitos numa janela só">🔀 REVISAR</button><button class="btn" data-act="plan-tomorrow" title="Planejar amanhã (com o resumo da noite)">🌙 AMANHÃ</button></div>
    ${nav ? `<div class="ag-fixo">${nav}</div>` : ''}<div class="agenda-main">${body}</div>`;
}
