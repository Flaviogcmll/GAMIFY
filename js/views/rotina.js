// ROTINA — a semana-tipo hora a hora (dois planos: CEDO e TARDE), ATIVIDADES e CONTROLE. Clique na célula pra editar.
import { S } from '../store.js';
import { esc, today, weekday } from '../util.js';
import { segBar } from '../ui.js';

const DAYS = [['seg', 'SEGUNDA'], ['ter', 'TERÇA'], ['qua', 'QUARTA'], ['qui', 'QUINTA'], ['sex', 'SEXTA'], ['sab', 'SÁBADO'], ['dom', 'DOMINGO']];
const WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
// v5.16: cores suaves da paleta do app (antes eram cores fortes). Azul = sono e descanso, verde = corpo e saúde,
// madeira = trabalho, estudo e conteúdo (a "casa" do app), cinza claro = refeições e o resto.
const TONES = [
  [/DORM/, 'c-calma', 34], [/DESCANSO|MEDITA|SPA|LAZER/, 'c-calma', 18],
  [/ACADEMIA|CARDIO|CORRIDA|ALONGAMENTO|TREINO|SKINCARE/, 'c-ok', 26],
  [/SOFTWARE|PROJETO|ESTUD|CURSO|LEITURA|DETOX|STORIES|REELS|YOUTUBE|FEED|POSTAR|GRAVAR|IG|ANALISE|GAMIFY/, 'c-acao', 20],
  [/ALMO|CAF|MARMITA|BULLET|CASA|LIMPAR/, 'c-neutro', 18],
];
/** v10.8 (pedido do dono): mais de uma atividade na mesma hora, guardadas como "A + B" */
export const rotParts = (v) => String(v || '').split(/\s*\+\s*/).map((x) => x.trim()).filter(Boolean);
/** v10.8 copiar/colar: o que foi copiado (`clip`) e se tocar na célula cola direto (`paint`) */
export const ROT = { clip: null, paint: false, sel: [], edit: null }; // v10.9: `sel` = balões escolhidos ({ k, v }) · `edit` = balão sendo renomeado ({ k, i })
const isSel = (k, v) => ROT.sel.some((x) => x.k === k && x.v === v);
export const tone = (t) => { const m = TONES.find(([re]) => re.test(t || '')); return m ? `background:color-mix(in srgb, var(--${m[1]}) ${m[2]}%, var(--panel));color:var(--ink)` : 'background:var(--panel-2)'; };

/** v9.5 (pedido do dono): a ROTINA virou um banner dentro da SOBREVIVÊNCIA, embaixo dos RITUAIS (este é o miolo dele) */
export function rotinaBody(ui) {
  const r = S.core.routine;
  if (!r?.plans?.length) return `<div class="card"><p>Sem rotina cadastrada ainda.</p><button class="btn pri" data-act="routine-new">CRIAR ROTINA</button></div>`;
  const pi = Math.min(ui.rplan ?? r.active ?? 0, r.plans.length - 1), plan = r.plans[pi];
  ROT.sel = ROT.sel.filter((x) => (r[x.k] || []).includes(x.v)); // tirou o balão: sai da escolha
  const now = new Date(), wd = WD[weekday(today())];
  // v6: horários podem ter minutos ("07:30"); a linha de agora é o último horário que já começou
  const toMin = (h) => { const [a, b] = String(h).split(':'); return +a * 60 + (+b || 0); }, nowM = now.getHours() * 60 + now.getMinutes();
  const hh = [...r.hours].reverse().find((h) => toMin(h) <= nowM) || r.hours[0];
  const rows = r.hours.map((h) => `<tr><td class="h">${h}${h.includes(':') ? '' : 'H'}</td>${DAYS.map(([d]) => {
    const v = plan.grid[`${d}|${h}`] || '', ps = rotParts(v);
    const inner = ps.length > 1 ? `<div class="rot-multi">${ps.map((x) => `<span style="${tone(x)}">${esc(x)}</span>`).join('')}</div>` : esc(v);
    return `<td style="${ps.length > 1 ? 'background:var(--panel-2)' : tone(v)}" class="${d === wd ? 'today-col' : ''} ${DAYS.findIndex(([x]) => x === d) < DAYS.findIndex(([x]) => x === wd) ? 'past-col' : ''} ${d === wd && h === hh ? 'now' : ''} ${ps.length > 1 ? 'multi' : ''}" data-act="rot-cell" data-key="${d}|${h}" ${v ? 'draggable="true"' : ''} title="${esc(v)}${v ? ' · arraste pra copiar em outra hora' : ''}">${inner}</td>`;
  }).join('')}</tr>`).join('');
  const cur = plan.grid[`${wd}|${hh}`], nxt = r.hours.filter((h) => toMin(h) > toMin(hh)).map((h) => [h, plan.grid[`${wd}|${h}`]]).find(([, v]) => v && v !== cur);
  // v5.16: o dia de hoje numa faixa (blocos iguais seguidos viram um só) + quanto falta do bloco atual
  const segs = [];
  const endOf = (i) => (r.hours[i + 1] ? toMin(r.hours[i + 1]) : toMin(r.hours[i]) + 60);
  r.hours.forEach((h, i) => { const v = plan.grid[`${wd}|${h}`] || ''; const lastSeg = segs.at(-1); if (lastSeg && lastSeg.v === v) lastSeg.to = endOf(i); else segs.push({ v, from: toMin(h), to: endOf(i) }); });
  const curSeg = segs.find((g) => nowM >= g.from && nowM < g.to);
  const leftM = curSeg ? curSeg.to - nowM : 0, pct = curSeg ? (nowM - curSeg.from) / (curSeg.to - curSeg.from) : 0;
  const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}${m % 60 ? ':' + String(m % 60).padStart(2, '0') : 'h'}`;
  const hm = (m) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}` : `${m} min`);
  const strip = `<div class="rot-day">${segs.filter((g) => g.v).map((g) => `<span class="rd ${g === curSeg ? 'cur' : g.to <= nowM ? 'past' : ''}" style="${tone(g.v)};flex-grow:${Math.max(1, Math.round((g.to - g.from) / 60))}" title="${hhmm(g.from)}–${hhmm(g.to)} ${esc(g.v)}"><small>${hhmm(g.from)}</small>${esc(g.v)}</span>`).join('')}</div>`;
  // v5.16: balõezinhos com × pra tirar e + pra pôr (sem a caixa de texto)
  // v10.9 (pedido do dono): tocar ESCOLHE (vários de uma vez; depois é tocar nas horas) · arrastar leva pra tabela ou pra outra lista ·
  // ✎ (ou dois cliques no PC) renomeia ali mesmo, e o nome novo vale em todas as horas
  const chips = (list, k) => `<div class="chips rchips" data-k="${k}">${(list || []).map((x, i) => (ROT.edit?.k === k && ROT.edit.i === i
    ? `<form class="rchip-ren" data-form="rot-chip-ren" data-k="${k}" data-i="${i}" autocomplete="off"><input class="inp" name="v" value="${esc(x)}" maxlength="40" aria-label="Novo nome" data-kbd autofocus><button class="btn sm pri" title="Salvar (Enter)">✓</button><button type="button" class="btn sm ghost" data-act="rot-chip-noedit" title="Desistir (Esc)">✕</button></form>`
    : `<span class="chip rchip ${isSel(k, x) ? 'on' : ''}" data-act="rot-chip" data-k="${k}" data-i="${i}" data-v="${esc(x)}" draggable="true" title="Toque pra escolher (depois toque nas horas) · arraste pra tabela ou pra outra lista · dois cliques renomeia">${esc(x)}${isSel(k, x) && ROT.sel.length === 1 ? `<button type="button" class="rx" data-act="rot-chip-edit" data-k="${k}" data-i="${i}" aria-label="Renomear ${esc(x)}" title="Renomear (muda em todas as horas)">✎</button>` : ''}<button type="button" class="rx" data-act="rot-chip-del" data-k="${k}" data-i="${i}" aria-label="Tirar ${esc(x)}" title="Tirar">×</button></span>`)).join('')}
    <form class="rchip-add" data-form="rot-chip-add" data-k="${k}" autocomplete="off"><input class="inp" name="v" placeholder="+" aria-label="Adicionar" maxlength="40"></form></div>`;
  const selVals = ROT.sel.map((x) => x.v), selK = [...new Set(ROT.sel.map((x) => x.k))];
  const bar = ROT.sel.length ? `<div class="rot-clip rot-selbar">🎯 <b>${esc(selVals.join(' + '))}</b><span class="meta">toque nas horas pra pôr (junta com o que já tem)</span>
      <span class="row" style="gap:6px;flex-wrap:wrap">${selK.includes('atividades') ? '<button class="btn sm" data-act="rot-sel-to" data-k="controle" title="Copia pro CONTROLE">→ CONTROLE</button>' : ''}${selK.includes('controle') ? '<button class="btn sm" data-act="rot-sel-to" data-k="atividades" title="Copia pras ATIVIDADES">→ ATIVIDADES</button>' : ''}<button class="btn sm pri" data-act="rot-sel-off">✓ PRONTO</button></span></div>`
    : ROT.paint && ROT.clip != null ? `<div class="rot-clip">📋 <b>${esc(ROT.clip || 'VAZIO')}</b><span class="meta">toque nas horas pra colar</span><button class="btn sm pri" data-act="rot-clip-off">✓ PRONTO</button></div>`
    : '<p class="meta rot-dica">Toque numa hora pra editar · toque nos balões de ATIVIDADES/CONTROLE (vários) e depois nas horas pra pôr · no PC: arraste os balões ou uma hora pra outra, ou Ctrl+C / Ctrl+V com o mouse em cima</p>';
  return `<div class="grid">
      <div class="card c12" data-gk="rot-agora"><header><h2>⏱ Agora · ${hh}${hh.includes(':') ? '' : 'h'}</h2><span class="meta">${plan.name}${pi === r.active ? ' ★' : ''}</span></header>
        <div class="rot-now"><b style="${tone(cur)}">${esc(cur || 'livre')}</b><div class="rn-info">${curSeg ? `<span class="meta">até ${hhmm(curSeg.to)} · falta${leftM > 1 ? 'm' : ''} <b>${hm(leftM)}</b></span>${segBar(pct, 'sm')}` : ''}${nxt ? `<span class="meta">depois, às ${nxt[0]}h: <b>${esc(nxt[1])}</b></span>` : ''}</div></div>
        ${strip}</div>
      <div class="card c12 rot" data-gk="rot-grade"><header><h2>🗓 Semana-tipo</h2><div class="row" style="gap:8px"><div class="seg">${r.plans.map((p, i) => `<button class="${i === pi ? 'on' : ''}" data-act="rot-plan" data-i="${i}">${esc(p.name)}${i === r.active ? ' ★' : ''}</button>`).join('')}</div><button class="btn sm" data-act="rot-hours" title="Adicionar ou tirar horários (dá pra usar meia hora)">🕐 HORÁRIOS</button>${r.plans.some((p) => p.name === 'NEURO') ? '' : '<button class="btn sm pri" data-act="rot-neuro" title="Cria uma cópia da sua rotina ajustada pela neurociência (luz da manhã, trabalho pesado no pico de foco, jantar fixo). A sua continua igual.">🧠 VERSÃO NEURO</button>'}</div></header>
        ${bar}
        <div class="rot-wrap"><table><thead><tr><th></th>${DAYS.map(([d, n]) => `<th style="${d === wd ? 'color:var(--accent)' : ''}">${n.slice(0, 3)}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>
        <div class="row" style="margin-top:10px;gap:6px;flex-wrap:wrap">${pi !== r.active ? `<button class="btn sm" data-act="rot-active" data-i="${pi}">★ USAR ESTA COMO PRINCIPAL</button>` : ''}<button class="btn sm" data-act="rot-add" data-i="${pi}" title="Nova rotina: em branco ou cópia desta">＋ NOVA ROTINA</button><button class="btn sm ghost" data-act="rot-ren" data-i="${pi}">✎ RENOMEAR</button><button class="btn sm ghost" data-act="rot-import" title="Abre um arquivo só de rotina (.json) e cria uma rotina NOVA com ele. Nada mais muda.">📥 COLAR ROTINA</button>${r.plans.length > 1 ? `<button class="btn sm ghost danger" data-act="rot-del" data-i="${pi}">🗑 EXCLUIR ${esc(plan.name)}</button>` : ''}</div></div>
      <div class="card c6" data-gk="rot-ativ"><header><h2>Atividades</h2><span class="meta">toque · arraste · ✎</span></header>${chips(r.atividades, 'atividades')}</div>
      <div class="card c6" data-gk="rot-ctrl"><header><h2 title="O que manter sob controle">Controle</h2></header>${chips(r.controle, 'controle')}</div></div>`;
}

export const viewRotina = rotinaBody;
