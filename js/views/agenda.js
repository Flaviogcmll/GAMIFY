// AGENDA — v10.19 (pedido do dono: "reduzir interfaces e cliques"): o FILTRO e o CALENDÁRIO (carga do dia + linha do tempo) saíram.
// A AGENDA agora É o MEU DIA (DIA · SEMANA · MÊS · ANO), sempre aberto, com os botões de planejar em cima.
import { diaCard } from '../planos.js';

export function viewAgenda(ui) {
  const main = diaCard(ui, false).replace(' data-act="collapse" data-k="c:agenda:meu-dia" title="Toque pra recolher ou abrir"', '').replace(/<span class="chev">[^<]*<\/span>\s*/, '');
  return `<div class="page-actions"><button class="btn pri" data-act="distribute">📅 DISTRIBUIR PRAZOS</button><button class="btn" data-act="plan-change">🔀 MUDANÇA DE PLANOS</button><button class="btn" data-act="plan-tomorrow">🌙 PLANEJAR AMANHÃ</button></div>
    <div class="agenda-main">${main}</div>`;
}
