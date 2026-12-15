// As cores com significado fixo (legenda em PERKS) e o céu que acompanha a hora.
// (veio do v35.js na faxina técnica)
import { skyAt, sceneHour } from './sky.js';

// ───────────────────────── TEMA E CÉU ─────────────────────────
/** v5.14 — psicologia das cores: cada cor tem UM significado no app inteiro (a mesma cor = a mesma família de coisa) */
export const COLOR_MEANING = [
  ['--c-urg', 'VERMELHO', 'urgente, perigo, inimigo: HOJE, atrasada, URGENTE, BOSS, vida, castigo, apagar. O vermelho acelera e chama a ação imediata.'],
  ['--c-quase', 'LARANJA', 'quase urgente: AMANHÃ. Alerta sem pânico.'],
  ['--c-atencao', 'AMARELO', 'chegando, atenção: ESQUENTANDO, ritual pra amanhã.'],
  ['--c-ok', 'VERDE', 'feito, estável, tranquilo: concluída, ESTÁVEL, DEPOIS, hábito feito, REVISADO, buff. O verde acalma e diz "está tudo bem".'],
  ['--c-calma', 'AZUL', 'descanso: fim de semana, feriado, sono, noite, pausa, falha perdoada. O azul baixa a ansiedade.'],
  ['--c-espera', 'ROXO', 'o que VOLTA e o que depende de alguém: a janela RITUAIS, tarefas 🔁 (v12), AGUARDANDO (tarefa e bloco).'],
  ['--c-neutro', 'CINZA', 'SEM PRAZO e PARADO.'],
  ['--cat-bd', 'COR DA JANELA', 'o símbolo colorido nas abas das MISSÕES diz qual janela é: ◆ GERAL (verde-água), ▲ TRABALHO (cobre), ● CAPTAÇÃO (ameixa), ■ GESTÃO (oliva), ✖ BOSS, ▣ janelas suas (lilás). É só categoria: não é urgência.'],
  ['--c-premio', 'DOURADO', 'recompensa: XP, gold, 🎟, conquistas, loja. Dourado = valor.'],
  ['--c-acao', 'MADEIRA', 'a casa do app: botões, títulos e janelas. Neutro, pra não competir com as cores que avisam.'],
];
export function applyTheme() {
  const root = document.documentElement;
  // v5.14: as cores têm significado fixo (ver COLOR_MEANING); paletas e "cada aba com a sua cor" saíram
  delete root.dataset.theme; delete root.dataset.tabhue;
  const sky = skyAt(sceneHour());
  root.style.setProperty('--sky-a', sky.top); root.style.setProperty('--sky-b', sky.hor); root.style.setProperty('--sky-m', sky.mid);
}
setInterval(applyTheme, 60000);
