// v13.0 GOOGLE AGENDA DE VERDADE (pedido do dono, a ideia "A" da lista do Google Agenda da v10.15).
// Só LÊ: os eventos da sua agenda do Google aparecem no MEU DIA (na hora certa) e na SEMANA, numa camada 📆 GOOGLE que dá pra
// esconder. Usa o MESMO ID de acesso do Drive (REGRAS → ☁ Google Drive); ligar pede uma permissão nova ao Google uma vez.
// No projeto do Google Cloud do ID é preciso LIGAR a "Google Calendar API" (uma vez). O app nunca muda nada na sua agenda.
// Mandar uma tarefa PRO Google é pelo link de "criar evento" do próprio Google (gcalLink): abre lá já preenchido, sem permissão.
// Os eventos ficam guardados só neste aparelho (gamify-ui:gcal), fora do backup. O Claude testa com um Google simulado.
import { esc, today, addDays } from './util.js';
import { toast } from './ui.js';
import { googleApi, googleId, esqueceChave } from './drive.js';

const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } }, del: (k) => { try { localStorage.removeItem(k); } catch { /* */ } } };
const ON = 'gamify-ui:gcal-on', DATA = 'gamify-ui:gcal', OFF = 'gamify-ui:gcal-off', API = 'https://www.googleapis.com/calendar/v3';
const DIAS_ANTES = 7, DIAS_DEPOIS = 62, CADA = 15 * 60e3; // janela de eventos e de quanto em quanto tempo atualiza
export const gcalOn = () => ls.get(ON) === '1';
const dados = () => { try { return JSON.parse(ls.get(DATA) || 'null') || { at: 0, cals: [], ev: [] }; } catch { return { at: 0, cals: [], ev: [] }; } };
const desligadas = () => { try { return new Set(JSON.parse(ls.get(OFF) || '[]')); } catch { return new Set(); } };
const pad = (n) => String(n).padStart(2, '0');
const ymd = (dt) => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
const hm = (dt) => `${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
let busy = false, erro = '';

/** os eventos de um dia: { timed: [{ id, t, h, hf, link, cor, cal }], allDay: [...] } (da memória deste aparelho) */
export function gEventos(d) {
  if (!gcalOn()) return { timed: [], allDay: [] };
  const off = desligadas(), timed = [], allDay = [];
  for (const e of dados().ev) {
    if (off.has(e.cal)) continue;
    if (e.allDay) { if (e.ini <= d && d < e.fim) allDay.push(e); continue; }
    const a = new Date(e.ini), b = new Date(e.fim);
    if (ymd(a) === d) timed.push({ ...e, h: hm(a), hf: ymd(b) === d ? hm(b) : '24:00' });
    else if (ymd(a) < d && ymd(b) >= d && ymd(b) !== ymd(a)) { if (ymd(b) > d || hm(b) !== '00:00') allDay.push({ ...e, cont: true }); } // evento de vários dias: nos do meio aparece no topo
  }
  timed.sort((x, y) => (x.h < y.h ? -1 : 1));
  return { timed, allDay };
}
/** um evento como cartão (MEU DIA e SEMANA): tocar abre no Google Agenda */
export function gChip(e, cls = 'dia-t') {
  const quando = e.h ? `${e.h}–${e.hf}` : 'dia todo';
  return `<a class="${cls} gcal" href="${esc(e.link || 'https://calendar.google.com/')}" target="_blank" rel="noopener" style="--gc:${esc(e.cor || '#4285f4')}" data-full="${esc(e.t)}" title="📆 Do Google Agenda (${esc(e.calNome || 'agenda')}) · ${esc(quando)}: ${esc(e.t)}. Toque pra abrir lá (aqui é só pra ver)">${e.h ? `<b>${esc(e.h)}–${esc(e.hf)}</b> ` : ''}📆 ${esc(e.t)}</a>`;
}

/** baixa os eventos de agora (−7 dias até +2 meses) de todas as agendas marcadas */
export async function gcalBaixar({ interactive = false, render = () => {}, quiet = false } = {}) {
  if (!gcalOn() || busy) return false;
  busy = true;
  try {
    const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    const min = new Date(t0.getTime() - DIAS_ANTES * 864e5).toISOString(), max = new Date(t0.getTime() + DIAS_DEPOIS * 864e5).toISOString();
    const lista = await googleApi(`${API}/users/me/calendarList?minAccessRole=reader&maxResults=100`, interactive);
    const cals = (lista.items || []).filter((c) => !c.deleted).map((c) => ({ id: c.id, nome: c.summaryOverride || c.summary || 'agenda', cor: c.backgroundColor || '#4285f4', prim: !!c.primary }));
    const off = desligadas(), ev = [];
    for (const c of cals) {
      if (off.has(c.id)) continue;
      const r = await googleApi(`${API}/calendars/${encodeURIComponent(c.id)}/events?timeMin=${encodeURIComponent(min)}&timeMax=${encodeURIComponent(max)}&singleEvents=true&orderBy=startTime&maxResults=500`, interactive);
      for (const x of r.items || []) {
        if (x.status === 'cancelled' || !x.start) continue;
        const allDay = !!x.start.date;
        ev.push({ id: x.id, cal: c.id, calNome: c.nome, cor: c.cor, t: x.summary || '(sem título)', link: x.htmlLink || '', allDay, ini: allDay ? x.start.date : x.start.dateTime, fim: allDay ? (x.end?.date || addDays(x.start.date, 1)) : (x.end?.dateTime || x.start.dateTime) });
      }
    }
    ls.set(DATA, JSON.stringify({ at: Date.now(), cals, ev })); erro = '';
    if (interactive && !quiet) toast(`📆 Google Agenda: ${ev.length} evento${ev.length === 1 ? '' : 's'} trazido${ev.length === 1 ? '' : 's'}`, 'good');
    render(); return true;
  } catch (e) {
    if (e.needLogin) { erro = 'toque em ATUALIZAR pra entrar no Google'; return false; }
    erro = e.status === 403 ? 'o Google recusou: ligue a "Google Calendar API" no projeto do Google Cloud do seu ID' : e.message || 'falhou';
    if (interactive) toast('📆 ' + esc(erro), 'bad');
    return false;
  } finally { busy = false; }
}

/** REGRAS → o cartão do Google Agenda (logo abaixo do Drive) */
export function gcalCard() {
  const on = gcalOn(), d = dados(), off = desligadas(), id = googleId();
  const quando = d.at ? new Date(d.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
  const cals = on && d.cals.length ? `<div class="gcal-cals">${d.cals.map((c) => `<label class="gcal-cal"><input type="checkbox" data-gcal-cal="${esc(c.id)}" ${off.has(c.id) ? '' : 'checked'}><i style="--gc:${esc(c.cor)}"></i>${esc(c.nome)}${c.prim ? ' <small class="meta">(principal)</small>' : ''}</label>`).join('')}</div>` : '';
  return `<div class="card c12" data-gk="gcal"><header><h2>📆 Google Agenda · ver seus eventos no MEU DIA</h2><span class="meta">${on ? (d.at ? `${d.ev.length} eventos · atualizado ${esc(quando)}` : 'ligado') : 'desligado'}</span></header>
    ${on ? `${cals}<div class="row" style="margin-top:8px"><button class="btn sm pri" data-act="gcal-baixar">↻ ATUALIZAR AGORA</button><button class="btn sm ghost" data-act="gcal-off">DESLIGAR</button></div>`
      : `<button class="btn sm pri" data-act="gcal-on" ${id ? '' : 'disabled'}>📆 LIGAR O GOOGLE AGENDA</button>${id ? '' : ' <small class="meta">cole antes o ID de acesso no cartão do Drive, logo acima</small>'}`}
    ${erro ? `<p class="meta" style="margin:8px 0 0;color:var(--c-urg)">⚠ ${esc(erro)}</p>` : ''}
    <p class="meta" style="margin:8px 0 0">Só lê: o app nunca muda a sua agenda. Usa o mesmo ID do Drive; no Google Cloud desse ID, ligue uma vez a "Google Calendar API". Pra pôr uma tarefa lá: 📆 GOOGLE na janela da tarefa.</p></div>`;
}

/** link do próprio Google pra CRIAR um evento já preenchido (não precisa de permissão nenhuma) */
export function gcalLink(t, nome) {
  if (!t?.due) return '';
  const d = t.due.replace(/-/g, ''), at = t.at || t.box?.at;
  let dates;
  if (at) { const [h, m] = at.split(':').map(Number), fim = h * 60 + m + 60, fd = fim >= 1440 ? addDays(t.due, 1).replace(/-/g, '') : d, fm = fim % 1440; dates = `${d}T${pad(h)}${pad(m)}00/${fd}T${pad(Math.floor(fm / 60))}${pad(fm % 60)}00`; }
  else dates = `${d}/${addDays(t.due, 1).replace(/-/g, '')}`;
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(nome)}&dates=${dates}&details=${encodeURIComponent('Do GAMIFY')}`;
}

export function extendGcal(ACTIONS, render) {
  Object.assign(ACTIONS, {
    'gcal-on': async () => { ls.set(ON, '1'); esqueceChave(); const ok = await gcalBaixar({ interactive: true, render }); if (!ok && !gcalOn()) render(); render(); },
    'gcal-off': () => { ls.del(ON); ls.del(DATA); esqueceChave(); erro = ''; toast('📆 Google Agenda desligado neste aparelho'); render(); },
    'gcal-baixar': () => gcalBaixar({ interactive: true, render }),
  });
  document.addEventListener('change', (e) => {
    const c = e.target.closest?.('[data-gcal-cal]'); if (!c) return;
    const off = desligadas(); if (c.checked) off.delete(c.dataset.gcalCal); else off.add(c.dataset.gcalCal);
    ls.set(OFF, JSON.stringify([...off])); gcalBaixar({ interactive: true, render, quiet: true });
  });
  // atualiza sozinho: ao abrir, a cada 15 min com o app na tela e ao voltar pro app (sem abrir janela do Google: se a chave
  // venceu, espera o próximo toque seu no ATUALIZAR ou a sincronização do Drive renovar a chave)
  const auto = () => { if (gcalOn() && !document.hidden && Date.now() - dados().at > CADA) gcalBaixar({ render }); };
  setTimeout(auto, 5000); setInterval(auto, 60e3);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(auto, 1500); });
  void today;
}
