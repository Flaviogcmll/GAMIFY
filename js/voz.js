// A voz do PRIMO (letra por letra, bipinho de RPG ou voz do aparelho) e a AMIZADE com ele.
// (veio do v35.js na faxina técnica)
import { S } from './store.js';
import { oinc } from './audio.js';

const ls = {
  get: (k, d = null) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* sem armazenamento */ } },
  del: (k) => { try { localStorage.removeItem(k); } catch { /* */ } },
};
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ───────────────────────── VOZ DO PRIMO ─────────────────────────
// blip = roinc de porco de verdade, arquivo CC0 (v11.3; antes bipes de RPG e roinc gerado; a chave 'blip' continua) · fala = voz de verdade do aparelho (pt-BR) · mudo
export const voiceMode = () => ls.get('gamify-ui:voice', 'blip');
export const setVoice = (m) => ls.set('gamify-ui:voice', m);
function speakReal(text) {
  const ss = window.speechSynthesis;
  if (!ss) return false;
  try {
    ss.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/[^\p{L}\p{N}\s.,!?…:;'"()%-]/gu, ' '));
    u.lang = 'pt-BR'; u.rate = 1.04; u.pitch = 1.08;
    const vs = ss.getVoices();
    const v = vs.find((x) => /pt[-_]BR/i.test(x.lang)) || vs.find((x) => /^pt/i.test(x.lang));
    if (v) u.voice = v;
    ss.speak(u);
    return true;
  } catch { return false; }
}
/** escreve a fala letra por letra (efeito de RPG) com a voz escolhida */
export function say(el, text, { voice = true } = {}) {
  if (!el) return;
  clearInterval(el._typer);
  const mode = voice ? voiceMode() : 'mudo';
  if (mode === 'fala') speakReal(text);
  if (reduced()) { el.textContent = text; return; }
  let i = 0;
  el.textContent = '';
  el.classList.add('typing');
  el._typer = setInterval(() => {
    i += 1;
    el.textContent = text.slice(0, i);
    const ch = text[i - 1];
    if (mode === 'blip' && i % 40 === 1 && /\p{L}/u.test(ch || '')) oinc(ch); // v11.3: roinc de verdade no começo da frase (e a cada ~1 s nas compridas)
    if (i >= text.length || !el.isConnected) { clearInterval(el._typer); el.classList.remove('typing'); el.textContent = text; }
  }, 26);
}

// ───────────────────────── AMIZADE ─────────────────────────
const BOND = [[0, 'CONHECIDO'], [5, 'COLEGA DE ESTRADA'], [15, 'PARCEIRO'], [40, 'AMIGO DE FOGUEIRA'], [100, 'IRMÃO DE ESTRADA'], [250, 'PRIMO DE CONSIDERAÇÃO']];
export function bond() {
  const pts = S.core?.bond?.pts || 0;
  let i = 0;
  BOND.forEach(([n], j) => { if (pts >= n) i = j; });
  const next = BOND[i + 1];
  return { pts, lvl: i, name: BOND[i][1], next: next?.[0] || null, pct: next ? (pts - BOND[i][0]) / (next[0] - BOND[i][0]) : 1, hearts: Math.min(5, i) };
}
