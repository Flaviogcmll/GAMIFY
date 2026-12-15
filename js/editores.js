// Editores de LIVRO: XP e multiplicadores, itens e preços da loja, e o cartão de visual e voz.
// (veio do v4.js e do v35.js na faxina técnica)
import { S } from './store.js';
import * as R from './rules.js';
import { esc } from './util.js';
import { voiceMode, setVoice, say } from './voz.js';
import { COLOR_MEANING } from './tema.js';
import * as A from './actions.js';
import { sfx } from './audio.js';
import { toast, ask } from './ui.js';

const ls = {
  get: (k, d = null) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } },
};
// ───────────────────────── EDITORES (LIVRO) ─────────────────────────
export function rulesEditor() {
  const custom = Object.keys(S.core.settings?.rules || {}).length;
  return `<div class="card c12" data-gk="xp-regras"><header><h2>⚙ XP e multiplicadores</h2><button class="btn sm ghost" data-act="rules-reset" ${custom ? '' : 'disabled'}>↺ VOLTAR AO PADRÃO${custom ? ` (${custom})` : ''}</button></header>
    <div class="rgrid">${R.RULE_FIELDS.map(([g, fs]) => `<div><label class="lbl">${esc(g)}</label>${fs.map(([k, n]) => {
      const v = R.ruleValue(k), d = R.ruleDefault(k), dec = k.startsWith('M_') || k === 'OFFER';
      return `<label class="rrow ${v !== d ? 'chg' : ''}"><span>${esc(n)}</span><input class="inp" type="number" min="0" step="${dec ? 0.05 : 1}" value="${v}" data-v4rule="${k}" aria-label="${esc(n)}"><small title="padrão">${d}</small></label>`;
    }).join('')}</div>`).join('')}</div></div>`;
}
const fld = (kind, it, f, { type = 'text', w = '', ph = '', val } = {}) => `<input class="inp" ${w ? `style="width:${w}"` : ''} type="${type}" ${type === 'number' ? 'min="0"' : ''} value="${esc(val ?? it[f] ?? '')}" placeholder="${esc(ph)}" aria-label="${esc(f)}" data-v4item="${kind}" data-id="${it.id}" data-f="${f}">`;
export function shopEditor() {
  const tav = [...S.loja.taverna].sort((a, b) => a.xp - b.xp);
  const fer = [...S.loja.ferreiro].sort((a, b) => (a.cat || '').localeCompare(b.cat || '') || a.nv - b.nv);
  return `<div class="card c12" data-gk="loja-itens"><header><h2>🛒 Loja · itens e preços</h2><div class="row"><button class="btn sm" data-act="shop-add" data-kind="taverna">+ ALQUIMISTA</button><button class="btn sm" data-act="shop-add" data-kind="ferreiro">+ FERREIRO</button></div></header>
    <label class="lbl">ALQUIMISTA · preço em XP · cronômetro (min) · 🎟 tickets (vazio = automático)</label>
    <div class="srows">${tav.map((it) => `<div class="srow">${fld('taverna', it, 'icon', { w: '54px' })}${fld('taverna', it, 'name')}${fld('taverna', it, 'xp', { type: 'number', w: '84px' })}${fld('taverna', it, 'min', { type: 'number', w: '72px', ph: 'min', val: it.min ?? '' })}${fld('taverna', it, 'tk', { type: 'number', w: '62px', ph: R.ticketCost(it) + '🎟', val: it.tk ?? '' })}<button class="icon-btn" data-act="shop-del" data-kind="taverna" data-id="${it.id}" aria-label="Apagar ${esc(it.name)}">🗑</button></div>`).join('')}</div>
    <label class="lbl" style="margin-top:14px">Ferreiro · categoria · nível (XP = nível × ${R.C.FERREIRO_XP}) · recorrente</label>
    <div class="srows">${fer.map((it) => `<div class="srow">${fld('ferreiro', it, 'icon', { w: '54px' })}${fld('ferreiro', it, 'name')}${fld('ferreiro', it, 'cat', { w: '110px' })}${fld('ferreiro', it, 'nv', { type: 'number', w: '62px' })}<label class="chk" title="recorrente"><input type="checkbox" ${it.repeat ? 'checked' : ''} data-v4item="ferreiro" data-id="${it.id}" data-f="repeat"> ↻</label><button class="icon-btn" data-act="shop-del" data-kind="ferreiro" data-id="${it.id}" aria-label="Apagar ${esc(it.name)}">🗑</button></div>`).join('')}</div></div>`;
}

// v11.5 (pedido do dono: "letra das coisas meio pequenas"): P (como era) · M (padrão, ~12% maior) · G (~25% maior). Vale neste aparelho.
const letra = () => { const v = ls.get('gamify-ui:letra'); return ['p', 'm', 'g'].includes(v) ? v : 'm'; };
const setLetra = (v) => { ls.set('gamify-ui:letra', v); document.documentElement.dataset.letra = v; };
document.documentElement.dataset.letra = letra();
/** cartão de visual, voz e atalhos (LIVRO) */
export function settingsVisual() {
  const v = voiceMode();
  return `<div class="card c12"><header><h2>🎨 Visual, voz e integrações</h2></header>
    <div class="grid3">
      <div><label class="lbl">O que cada cor quer dizer</label><div class="colormean">${COLOR_MEANING.map(([c, n, d]) => `<div><i style="background:var(${c})"></i><b>${n}</b> <span class="meta">${d}</span></div>`).join('')}</div></div>
      <div><label class="lbl" for="v35-voice">Voz do ${esc(R.companion(S).name)}</label><select class="inp" id="v35-voice" data-v35="voice"><option value="blip" ${v === 'blip' ? 'selected' : ''}>roinc de porquinho (8-bit)</option><option value="fala" ${v === 'fala' ? 'selected' : ''}>voz real do aparelho (pt-BR)</option><option value="mudo" ${v === 'mudo' ? 'selected' : ''}>mudo</option></select>
        <div class="speech" id="voice-test" style="margin-top:8px">Oi, primo!</div></div>
      <div><label class="lbl" for="v35-letra">🔠 Tamanho da letra <span class="meta">· neste aparelho</span></label><div class="row seg" id="v35-letra">${[['p', 'P'], ['m', 'M'], ['g', 'G']].map(([k, n]) => `<label class="btn sm ${letra() === k ? 'pri' : 'ghost'}"><input type="radio" name="letra" value="${k}" data-v35="letra" ${letra() === k ? 'checked' : ''} hidden> ${n}</label>`).join('')}</div>
        <label class="lbl" style="margin-top:10px">Atalhos</label><div class="row"><button class="btn sm" data-act="brief">☀ ABERTURA DO DIA</button></div>
        <label style="display:block;margin-top:8px;font-size:12.5px"><input type="checkbox" data-v35="brief-on" ${ls.get('gamify-ui:brief-off') === '1' ? '' : 'checked'}> mostrar a abertura do dia</label></div></div></div>`;
}

// campos que salvam ao sair
document.addEventListener('change', (e) => {
  const rule = e.target.closest?.('[data-v4rule]');
  if (rule) { const r = A.setRule(rule.dataset.v4rule, rule.value); if (r?.error) { sfx('error'); toast(esc(r.error), 'bad'); } return; }
  const it = e.target.closest?.('[data-v4item]');
  if (it) {
    const kind = it.dataset.v4item, cur = S.loja[kind].find((x) => x.id === it.dataset.id);
    if (!cur) return;
    A.saveShopItem(kind, { ...cur, id: cur.id, [it.dataset.f]: it.type === 'checkbox' ? it.checked : it.value });
  }
  const el = e.target;
    if (el.dataset?.v35 === 'brief-off') ls.set('gamify-ui:brief-off', el.checked ? '1' : '0');
    if (el.dataset?.v35 === 'ai') ls.set('gamify-ui:ai', el.value);
    if (el.dataset?.v35 === 'voice') { setVoice(el.value); say(document.getElementById('voice-test'), 'Oi, primo! É assim que eu falo.'); }
    if (el.dataset?.v35 === 'letra') { setLetra(el.value); document.querySelectorAll('#v35-letra label').forEach((l) => { const on = l.querySelector('input').checked; l.classList.toggle('pri', on); l.classList.toggle('ghost', !on); }); }
    if (el.dataset?.v35 === 'brief-on') ls.set('gamify-ui:brief-off', el.checked ? '0' : '1');
});

export function extendEditores(ACTIONS) {
  Object.assign(ACTIONS, {
    'rules-reset': async () => { if (await ask('Voltar as regras ao padrão?', 'XP e multiplicadores voltam aos valores originais. A loja não muda. (Ctrl+Z desfaz.)', 'VOLTAR')) A.resetRules(); },
    'shop-add': (d) => {
      const first = S.loja.cats?.[0] || 'EU';
      const r = d.kind === 'taverna' ? A.saveShopItem('taverna', { name: 'NOVO ITEM', xp: 100, icon: '🎁', min: 0 }) : A.saveShopItem('ferreiro', { name: 'NOVO ITEM', cat: first, nv: 1, icon: '🛠' });
      setTimeout(() => { const el = r?.id && document.querySelector(`[data-v4item="${d.kind}"][data-id="${r.id}"][data-f="name"]`); if (el) { el.scrollIntoView({ block: 'center' }); el.focus(); el.select(); } }, 30);
    },
    'shop-del': async (d) => {
      const it = S.loja[d.kind]?.find((x) => x.id === d.id);
      if (it && await ask(`Apagar "${it.name}"?`, 'O item some da loja. O histórico de compras continua. (Ctrl+Z desfaz.)', 'APAGAR', true)) A.deleteShopItem(d.kind, d.id);
    },
    'goal-apply': (d) => { A.setRule('DAILY_GOAL', +d.v); sfx('coin'); },
    'xp-preset': (d, e, el) => {
      const f = el.closest('form'); f.xp.value = d.v;
      f.querySelectorAll('[data-act="xp-preset"]').forEach((b) => b.classList.toggle('on', b === el));
    },
  });
}
