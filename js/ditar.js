// v12.1 (pedido do dono: "digitar por voz dentro do app, vou falando e o app escreve") — 🎤 DITAR
// Usa o reconhecimento de voz do próprio navegador (Chrome no celular e no PC; precisa de internet).
// Aparece um 🎤 ao lado das linhas de escrever (+ escrever, + subtarefa, anotar rápido) e do título das janelas.
// Toque no 🎤, fale; toque de novo (ou pare de falar) pra terminar. O texto entra no campo, sem apagar o que já tinha.
import { toast } from './ui.js';
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const ALVOS = '.addline .inp[name="text"], textarea.mtitle, .modal textarea[name="text"], .modal input[name="text"]';
let rec = null, alvo = null, btnOn = null;

function parar() { try { rec?.stop(); } catch { /* já parou */ } }
function fim() { btnOn?.classList.remove('on'); btnOn?.setAttribute('aria-pressed', 'false'); rec = null; alvo = null; btnOn = null; }

function ouvir(campo, btn) {
  if (rec) { const mesmo = btn === btnOn; parar(); if (mesmo) return; }
  rec = new SR(); alvo = campo; btnOn = btn;
  rec.lang = 'pt-BR'; rec.interimResults = true; rec.continuous = true;
  const base = campo.value ? campo.value.replace(/\s*$/, ' ') : '';
  let final = '';
  rec.onresult = (e) => {
    let parcial = '';
    for (let i = e.resultIndex; i < e.results.length; i++) { const r = e.results[i]; if (r.isFinal) final += r[0].transcript; else parcial += r[0].transcript; }
    alvo.value = (base + final + parcial).replace(/\s+/g, ' ').trimStart();
    alvo.dispatchEvent(new Event('input', { bubbles: true }));
  };
  rec.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') toast('🎤 O navegador não deixou usar o microfone. Libere nas permissões do site.', 'bad'); };
  rec.onend = () => { const c = alvo; fim(); c?.focus(); };
  btn.classList.add('on'); btn.setAttribute('aria-pressed', 'true');
  try { rec.start(); } catch { fim(); }
}

function enfeita(root) {
  if (!SR || !root?.querySelectorAll) return;
  const campos = root.matches?.(ALVOS) ? [root] : [...root.querySelectorAll(ALVOS)];
  for (const c of campos) {
    if (c.dataset.mic || c.type === 'hidden') continue;
    c.dataset.mic = '1';
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'mic'; b.textContent = '🎤'; b.title = 'Ditar: fale e o app escreve'; b.setAttribute('aria-label', 'Ditar por voz'); b.setAttribute('aria-pressed', 'false');
    c.insertAdjacentElement('afterend', b);
    c.parentElement?.classList.add('tem-mic');
  }
}

if (SR) {
  document.documentElement.classList.add('voz-ok');
  document.addEventListener('click', (e) => {
    const b = e.target.closest?.('button.mic'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const c = b.previousElementSibling; if (c) ouvir(c, b);
  }, true);
  new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) enfeita(n); }).observe(document.body, { childList: true, subtree: true });
  enfeita(document.body);
  addEventListener('hashchange', parar);
}
