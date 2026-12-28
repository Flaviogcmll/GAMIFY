// AÇÕES — INÍCIO: startup() (migrações que rodam ao abrir) e os pedidos do dono já feitos pelo Claude (APP_FEITOS).
import { S, save } from '../store.js';
import * as R from '../rules.js';
import { uid, today, addDays, diffDays } from '../util.js';
import { feedbackFn, brasinhaTick, semanaAuto, zeraSemana, tumbaSync, pragaWeek, commit, sync, syncLists } from './nucleo.js';
import { B, maxOrd, normalizeText, completeTask, ensureBosses, stripMarks } from './tarefas.js';
import { pushTask, pushBoss } from './blocos.js';
import { fillTrip } from './viagem.js';
import { cleanOld } from './diario.js';

// ───────────────────────── INÍCIO DO DIA ─────────────────────────
/** roda ao abrir o app: arquiva concluídas antigas, limpa missões velhas, atualiza desafios */
// itens novos da loja (nome, XP, ícone, minutos do cronômetro) · (categoria, nome, nível, ícone, recorrente)
const NEW_TAVERNA = [
  ['CLASH ROYALE (3 PARTIDAS)', 45, '⚔', 15], ['POE 2 / DIABLO (1H)', 130, '🗡', 60], ['AÇAÍ NO PARQUE', 60, '🍧', 0], ['SUSHI / TEMAKI', 190, '🍣', 0],
  ['JANTAR COM A HEVELIN', 260, '🍷', 0], ['CINEMA', 180, '🎬', 150], ['CAFÉ ESPECIAL', 45, '☕', 0], ['CERVEJA COM OS AMIGOS', 150, '🍺', 0],
  ['PASSEIO DE MOTO', 90, '🏍', 60], ['SPA / MASSAGEM', 260, '💆', 0], ['LIVRO NOVO (COMPRAR)', 140, '📖', 0], ['MARATONA DE SÉRIE (3 EPS)', 160, '📺', 150],
  ['PODCAST SEM CULPA', 50, '🎧', 45], ['COMPRINHA ONLINE (ATÉ R$ 100)', 200, '📦', 0], ['SKIN / GEMAS DO JOGO (ATÉ R$ 30)', 170, '💎', 0], ['DIA SEM NOTIFICAÇÃO', 120, '🔕', 0],
  ['DOMINGO SÓ DE SOFÁ', 300, '🛋', 0], ['VIAGEM CURTA DE FIM DE SEMANA', 600, '🧳', 0],
];
const NEW_FERREIRO = [
  ['PC', 'MONITOR ULTRAWIDE', 4, '🖥'], ['PC', 'TECLADO MECÂNICO', 2, '⌨'], ['PC', 'MOUSE ERGONÔMICO', 2, '🖱'], ['PC', 'MESA DIGITALIZADORA', 4, '🖊'], ['PC', 'PLACA DE VÍDEO NOVA', 8, '🎮'], ['PC', 'LICENÇA DE SOFTWARE (RENDER)', 5, '🔑', true],
  ['ARQUITETURA', 'CURSO DE VISUALIZAÇÃO (D5/ENSCAPE)', 3, '🏛'], ['ARQUITETURA', 'LIVRO DE ARQUITETURA', 1, '📚', true], ['ARQUITETURA', 'VIAGEM PRA VER UMA OBRA', 6, '✈'], ['ARQUITETURA', 'MAQUETE FÍSICA', 4, '🏗'],
  ['EU', 'TÊNIS DE TREINO', 3, '👟'], ['EU', 'ROUPAS NOVAS', 2, '👕'], ['EU', 'CONSULTA / EXAMES', 1, '🩺', true], ['EU', 'BARBEIRO', 1, '💈', true], ['EU', 'CURSO DE IDIOMA', 4, '🗣'], ['EU', 'PLANO TRIMESTRAL DA ACADEMIA', 2, '💪'], ['EU', 'RELÓGIO', 6, '⌚'],
  ['CASA', 'COLCHÃO / TRAVESSEIRO', 3, '🛏'], ['CASA', 'LUMINÁRIA DO ESCRITÓRIO', 2, '💡'], ['CASA', 'PLANTAS', 1, '🪴', true], ['CASA', 'QUADRO / OBRA DE ARTE', 2, '🖼'], ['CASA', 'CADEIRA ERGONÔMICA', 4, '🪑'], ['CASA', 'CAFETEIRA', 2, '☕'],
  ['MERCADO', 'ASSINATURA DE FERRAMENTA (ANO)', 3, '🧾'], ['MERCADO', 'IMPULSIONAR POST / ANÚNCIO', 3, '📣', true], ['MERCADO', 'IDENTIDADE VISUAL NOVA', 4, '🎨'], ['MERCADO', 'BOOK DE PORTFÓLIO IMPRESSO', 3, '📒'], ['MERCADO', 'FOTÓGRAFO PRA OBRA', 5, '📷'],
  ['MOTO', 'CAPACETE NOVO', 3, '🪖'], ['MOTO', 'REVISÃO DA MOTO', 1, '🔧', true], ['MOTO', 'JAQUETA DE MOTO', 4, '🧥'],
  ['JOGOS', 'JOGO NOVO (STEAM)', 2, '🎲', true], ['JOGOS', 'CONTROLE / HEADSET', 2, '🎧'], ['JOGOS', 'UPGRADE DO PC GAMER', 6, '🕹'],
];
export function startup() {
  const td = today();
  const limit = addDays(td, -7);
  const q = S.quests;
  const moved = new Set();
  const toArq = (month, kind, item) => {
    S.arq[month] ||= { v: 1, tasks: [], blocks: [] };
    S.arq[month][kind] ||= [];
    S.arq[month][kind].push({ ...item, archivedAt: td });
    moved.add('arq-' + month);
  };
  const end = (t) => t.doneAt || t.cancelAt || td;
  const closedBlocks = q.blocks.filter((b) => b.st === 'done' && (b.doneAt || td) < limit);
  for (const b of closedBlocks) {
    const m = (b.doneAt || td).slice(0, 7);
    toArq(m, 'blocks', b);
    for (const t of q.tasks.filter((t) => t.block === b.id)) toArq(m, 'tasks', { ...t, group: b.group, blockTitle: b.title });
  }
  const closedIds = new Set(closedBlocks.map((b) => b.id));
  const oldList = q.tasks.filter((t) => !t.block && (t.st === 'done' || t.st === 'cancel') && end(t) < limit);
  for (const t of oldList) toArq(end(t).slice(0, 7), 'tasks', t);
  const drop = new Set(oldList.map((t) => t.id));
  let changedQ = false, changedCore = false, changedCoreV4 = false;
  // última vez que o app foi aberto (vai junto nos dados, então vale entre celular e PC): a revisão de retorno usa a distância até hoje
  if (S.core.lastOpen !== td) {
    const lastMark = Object.keys(S.marks.days || {}).filter((d) => d < td && Object.keys(S.marks.days[d].h || {}).length).sort().at(-1);
    S._prevOpen = S.core.lastOpen && S.core.lastOpen < td ? S.core.lastOpen : lastMark || td;
    S._gap = Math.max(0, diffDays(S._prevOpen, td));
    if (S._gap >= R.WELCOME_GAP && !R.tripNow(S)) S.core.volta = { d: td, gap: S._gap }; // v9.7 BOAS-VINDAS: voltou depois de 2+ dias sem abrir
    S.core.lastOpen = td; changedCore = true;
  }
  if (closedBlocks.length || oldList.length) {
    q.tasks = q.tasks.filter((t) => !drop.has(t.id) && !closedIds.has(t.block));
    q.blocks = q.blocks.filter((b) => !closedIds.has(b.id));
    S.core.archiveMonths = [...new Set([...(S.core.archiveMonths || []), ...[...moved].map((x) => x.slice(4))])].sort();
    changedQ = changedCore = true;
  }
  for (const d of Object.keys(S.core.missions || {})) if (d < addDays(td, -14)) { delete S.core.missions[d]; changedCore = true; }
  R.applyRules(S); // v4: regras que você editou
  if (dropVillage()) changedCoreV4 = true;
  if (cleanOld()) changedCoreV4 = true;
  // v3.2: aba GESTÃO (blocos laranja do TRABALHO) + boss do capítulo (entrada do apê, R$ 100 mil)
  S.core.migrations ||= [];
  if (!S.core.migrations.includes('praga1')) { // v6.5: ANISTIA DE ESTREIA da Praga: o que já estava atrasado começa a contar hoje
    S.core.praga = { ...(S.core.praga || {}), start: td };
    S.core.migrations.push('praga1'); changedCore = true;
  }
  if (!S.core.migrations.includes('shop4')) { // v4.2: mais coisas na loja, no seu gosto
    const have = (l, n) => l.some((x) => x.name.toUpperCase() === n);
    for (const [name, xp, icon, min] of NEW_TAVERNA) if (!have(S.loja.taverna, name)) S.loja.taverna.push({ id: uid('v'), name, xp, icon, ...(min ? { min } : {}) });
    for (const [cat, name, nv, icon, repeat] of NEW_FERREIRO) { if (!have(S.loja.ferreiro, name)) S.loja.ferreiro.push({ id: uid('f'), name, cat, nv, icon, repeat: !!repeat }); if (!S.loja.cats.includes(cat)) S.loja.cats.push(cat); }
    S.core.migrations.push('shop4'); S._lojaChanged = true; changedCore = true;
  }
  if (!S.core.migrations.includes('chapeu5')) { // v5.10: o chapéu de palha é a identidade do PRIMO: volta pra cabeça uma vez (dá pra tirar no botão 🤠)
    (S.core.primo ||= {}).wear = { hat: 'palha' };
    S.core.migrations.push('chapeu5'); changedCore = true;
  }
  if (!S.core.migrations.includes('v7-primo')) { // v7.2: EXPEDIÇÃO e o tira/põe do chapéu saíram (o chapéu é parte do desenho). Limpa os restos; o XP que eles deram continua.
    const p = S.core.primo || {};
    delete p.exp; delete p.expN; delete p.wear;
    S.core.migrations.push('v7-primo'); changedCore = true;
  }
  if (!S.core.migrations.includes('v7-praga')) { // v7.3: sem vacina/CORPO FECHADO. O XP de reza que já foi ganho continua (fica em core.bonus).
    if (S.core.praga) delete S.core.praga.vac;
    S.core.migrations.push('v7-praga'); changedCore = true;
  }
  if (!S.core.migrations.includes('v7-bras')) { // v7.3b: nasce a BRASINHA (com o CALOR). Começa na fase que a FAÍSCA já tinha alcançado (8 quadros → 5 fases); quem já está no LAMBEHOMI não tira fase (anistia).
    const old = Math.max(0, Math.min(7, S.core.primo?.petMax || 0)), map = [1, 1, 1, 2, 2, 3, 3, 4];
    S.core.brasinha = { stage: map[old], calor: 0, upTo: addDays(td, -1), hit: R.praga(S).list.filter((x) => x.kind === 'task' && x.phase >= 4).map((x) => x.id), max: map[old], hist: [] };
    S.core.migrations.push('v7-bras'); changedCore = true;
  }
  if (!S.core.migrations.includes('v8-nomes')) { // v8 (vFINAL): REZA BRABA → BANHO DE SAL GROSSO e LUA DE SANGUE → PRAGA também nos dados salvos
    for (const t of q.tasks) if (t.reza != null) { t.sal = t.reza; delete t.reza; changedQ = true; }
    for (const [m, doc] of Object.entries(S.arq)) for (const t of doc.tasks || []) if (t.reza != null) { t.sal = t.reza; delete t.reza; moved.add('arq-' + m); }
    for (const h of S.core.praga?.hist || []) if ('reza' in h) { h.sal = h.reza; delete h.reza; }
    const b = S.core.brasinha; if (b && 'lua' in b) { if (b.lua) b.noite = b.lua; delete b.lua; }
    const n = S.core.settings?.neuro; if (n && 'luaN' in n) { if (n.noiteN == null) n.noiteN = n.luaN; delete n.luaN; }
    for (const p of S.core.presets || []) { const pn = p.settings?.neuro; if (pn && 'luaN' in pn) { if (pn.noiteN == null) pn.noiteN = pn.luaN; delete pn.luaN; } }
    S.core.migrations.push('v8-nomes'); changedCore = true;
  }
  if (!S.core.migrations.includes('v8-lobo')) { // v8: nasce o LOBO (GUARANÁ ⇄ LAMBEHOMI). Começa GUARANÁ; se já tem tarefa apodrecida, o tick vira ele na hora.
    S.core.lobo ||= { st: 'guarana', since: td, curas: { noite: 0, antidoto: 0 }, hist: [] };
    S.core.migrations.push('v8-lobo'); changedCore = true;
  }
  if (!S.core.migrations.includes('v8-cores')) { // v8.4: as listas viraram por COR. Quem não tinha cor ganha uma vez, pela data que tinha:
    // até amanhã (ou atrasada) = URGENTE · até 7 dias = CHEGANDO · mais longe = ESTÁVEL · sem prazo = A CLASSIFICAR (sem cor). Daí pra frente quem manda é a cor.
    const corDe = (due) => (!due ? '' : due <= addDays(td, 1) ? 'red' : due <= addDays(td, 7) ? 'yellow' : 'green');
    for (const t of q.tasks) {
      if (t.block || !R.isOpen(t) || t.st === 'wait' || t.who || t.dep) continue;
      const lb = t.link && q.blocks.find((b) => b.id === t.link);
      if (lb) { if (!lb.color && corDe(t.due || lb.due)) { lb.color = corDe(t.due || lb.due); changedQ = true; } continue; }
      if (!t.color && corDe(t.due)) { t.color = corDe(t.due); changedQ = true; }
    }
    S.core.migrations.push('v8-cores'); changedCore = true;
  }
  if (!S.core.migrations.includes('v9-subdue-off')) { // v9.3: desfaz a herança da v9.0 (o dono pediu): quem só tinha o prazo herdado volta a ficar sem prazo
    for (const t of S.quests.tasks) if (t.dueInh) { const b = t.block && q.blocks.find((x) => x.id === t.block); if (!b || t.due === b.due) { t.due = null; delete t.dueSet; } delete t.dueInh; changedQ = true; }
    S.core.migrations.push('v9-subdue-off'); changedCore = true;
  }
  // v10.1 (pedido do dono: "sempre que fizer o que está nas anotações do APP, marca como concluído"): os pedidos do bloco APP
  // que o Claude já fez ficam em APP_FEITOS, pelo código (id) de cada tarefa. Ao abrir, o app risca cada um UMA vez (sem XP:
  // quem fez foi a IA). Se o dono desmarcar, ele não marca de novo (os ids já vistos ficam em core.appFeitos).
  { const seen = (S.core.appFeitos ||= []); for (const id of APP_FEITOS) { if (seen.includes(id)) continue; seen.push(id); changedCore = true; const t = q.tasks.find((x) => x.id === id); if (t && R.isOpen(t)) { t.st = 'done'; t.doneAt = td; t.xp = 0; t.byClaude = true; changedQ = true; } } }
  if (!S.core.migrations.includes('v10-habitos')) { // v10.2 (pedido do dono): NO PH → BULLET, SUPLEMENTOS → LEITURA (os suplementos entram no AUTOCUIDADO, que era o SELFCARE)
    // ids novos pra BULLET e LEITURA: o histórico antigo (noph, suplementos) fica guardado e não mistura com o novo; o SELFCARE só muda de nome (mesmo id, mesmas conquistas)
    const hs = S.core.habits || [], has = (id) => hs.some((h) => h.id === id);
    S.core.habits = hs.map((h) => h.id === 'noph' && !has('bullet') ? { id: 'bullet', icon: '📓', name: 'BULLET' }
      : h.id === 'suplementos' && !has('leitura') ? { id: 'leitura', icon: '📖', name: 'LEITURA' }
      : h.id === 'selfcare' && /^SELF\s*CARE$/i.test(h.name) ? { ...h, name: 'AUTOCUIDADO' } : h);
    S.core.migrations.push('v10-habitos'); changedCore = true; S._epoch = (S._epoch || 0) + 1;
  }
  if (!S.core.migrations.includes('v10-link-off')) { for (const t of q.tasks) for (const k of ['link', 'linked', 'mother']) if (k in t) { delete t[k]; changedQ = true; } for (const b of q.blocks) if ('src' in b) { delete b.src; changedQ = true; } S.core.migrations.push('v10-link-off'); changedCore = true; } // v10.5 (código limpo): as marcas das tarefas ligadas (saíram na v9.7) somem até do histórico
  if (!S.core.migrations.includes('v10-semdata-off')) { for (const t of q.tasks) if ('semData' in t) { delete t.semData; changedQ = true; } S.core.migrations.push('v10-semdata-off'); changedCore = true; } // v10.5: o "SEM DATA de propósito" saiu (pedido do dono)
  if (!S.core.migrations.includes('v10-ritual-lambe')) { for (const r of S.core.rituals || []) if (r.rs) r.lambeBase = r.rs; S.core.migrations.push('v10-ritual-lambe'); changedCore = true; } // v10.5: adiamentos antigos dos rituais não contam pro LAMBEHOMI (anistia)
  if (!S.core.migrations.includes('v10-marks')) { // v10.7 (pedido do dono): ⭐ 🛡 💰 🎯 ⚔ saem do texto/título e viram campos (como o 🐸 SAPO)
    for (const x of [...q.tasks.map((t) => [t, 'text']), ...q.blocks.map((b) => [b, 'title'])]) {
      const [o, f] = x, r = stripMarks(o[f], { mini: f === 'text' }); // bloco não é mini-boss: o ⚔ no começo do título fica
      if (!Object.keys(r.mk).length) continue;
      Object.assign(o, r.mk); o[f] = r.text || o[f]; changedQ = true;
    }
    for (const bo of q.bosses || []) { const r = stripMarks(bo.text, { mini: false }), blk = q.blocks.find((b) => b.id === bo.block); if (!Object.keys(r.mk).length || !r.text) continue; bo.text = r.text; if (blk) Object.assign(blk, r.mk); changedQ = true; } // o nome do boss também
    S.core.migrations.push('v10-marks'); changedCore = true;
  }
  if (!S.core.migrations.includes('v10-youtube')) { // v10.7 (pedido do dono): VÍDEO NO YOUTUBE pela metade (ele vê vários no dia)
    const it = (S.loja?.taverna || []).find((x) => x.id === 'v008' || /V[IÍ]DEO NO YOUTUBE/i.test(x.name));
    if (it && it.xp >= 40) { it.xp = Math.round(it.xp / 2); S._lojaChanged = true; }
    S.core.migrations.push('v10-youtube'); changedCore = true;
  }
  if (!S.core.migrations.includes('v10-passos-soltos')) { // v10.11 (pedido do dono): 5 tarefas antigas estavam gravadas como passo sem a ↳ e sem parecer passo; o dono quis elas como tarefas normais
    for (const t of q.tasks) if (['t157', 't158', 't159', 't160', 'tmwzqnxyzhtjd'].includes(t.id) && t.parent && !/^\s*(↳|>)/.test(t.text)) { delete t.parent; changedQ = true; }
    S.core.migrations.push('v10-passos-soltos'); changedCore = true;
  }
  if (!S.core.migrations.includes('v10-lambe5')) { // v10.14 (pedido do dono: "quando adio pela 5ª vez a praga chega"): quem foi marcado na 4ª remarcação sai da marca
    for (const t of q.tasks) if (t.lambe && (t.rs || 0) < R.LAMBE_RS) { delete t.lambe; changedQ = true; }
    S.core.migrations.push('v10-lambe5'); changedCore = true;
  }
  if (!S.core.migrations.includes('v11-grade')) { // v11.1 (pedido do dono: "os blocos sempre seguem um grid"): o post-it solto (b.pos) vira coluna + ordem, do jeito que estava na tela
    const grupos = new Map();
    for (const b of q.blocks) { const k = (b.win ? 'w:' + b.win : b.group) + '|' + (b.cad || ''); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(b); }
    for (const bs of grupos.values()) {
      if (!bs.some((b) => b.pos)) continue;
      const ords = bs.map((b) => b.ord || 0).sort((a, z) => a - z);
      const lista = [...bs].sort((a, z) => (a.pos ? 0 : 1) - (z.pos ? 0 : 1) || (a.pos && z.pos ? a.pos.y - z.pos.y || a.pos.x - z.pos.x : (a.ord || 0) - (z.ord || 0)));
      lista.forEach((b, i) => { b.ord = ords[i] ?? i; if (b.pos) b.col = b.pos.x >= 0.4 ? 1 : 0; else delete b.col; });
      if (new Set(lista.map((b) => b.ord)).size !== lista.length) lista.forEach((b, i) => { b.ord = (ords[0] || 0) + i * 0.01; });
    }
    for (const b of q.blocks) if ('pos' in b || 'z' in b) { delete b.pos; delete b.z; }
    changedQ = true; S.core.migrations.push('v11-grade'); changedCore = true;
  }
  if (!S.core.migrations.includes('v11-espera')) { // v11.1: AGUARDANDO ganha a data em que começou (t.waitAt); sem registro, vale o dia em que a tarefa/bloco foi criada (o id guarda a hora)
    for (const x of [...q.tasks, ...q.blocks]) if (x.st === 'wait' && !x.waitAt) { x.waitAt = desdeQuando(x); changedQ = true; }
    S.core.migrations.push('v11-espera'); changedCore = true;
  }
  if (!S.core.migrations.includes('v11-bau-off')) { // v11.3 (pedido do dono: "remover baú de domingo dos rituais também, uma coisa a menos pra fazer")
    const n0 = (S.core.rituals || []).length;
    S.core.rituals = (S.core.rituals || []).filter((r) => !/ba[uú]\s+de\s+domingo/i.test(r.name || r.text || ''));
    S.core.migrations.push('v11-bau-off'); changedCore = true; if (S.core.rituals.length !== n0) S._epoch++;
  }
  // v12 (pedido do dono: "RITUAIS vira uma janela roxa como a de BOSSES, misturada com o VAI E VOLTA"): a janela RITUAIS existe sempre
  const wins = (S.core.windows ||= []);
  if (!wins.some((w) => w.id === R.RIT_WIN)) { wins.push({ id: R.RIT_WIN, name: 'RITUAIS', base: 'bd', rit: true }); changedCore = true; }
  if (!S.core.migrations.includes('v12-rituais')) { // v12: cada ritual antigo vira uma TAREFA 🔁 COBRADA num bloco por assunto da janela RITUAIS
    const td = today(), TIPO = { pessoa: 'PESSOAS', rotina: 'ROTINA', trabalho: 'TRABALHO' }, casa = {};
    const blocoDe = (tipo) => { const nome = TIPO[tipo] || 'RITUAIS'; if (casa[nome]) return casa[nome];
      const b = { id: uid('k'), group: 'bd', win: R.RIT_WIN, title: nome, st: '', due: null, created: td, ord: maxOrd() + 1 }; q.blocks.push(b); return (casa[nome] = b); };
    for (const r of S.core.rituals || []) {
      if (!r?.name) continue;
      const b = blocoDe(r.type), volta = r.every ? { every: +r.every } : r.wd?.length ? { wd: [...r.wd] } : r.doms?.length ? { doms: [...r.doms] } : r.dom ? { doms: [r.dom] } : { every: 7 };
      const xp = r.type === 'pessoa' ? R.C.RIT_PESSOA : R.C.RIT_OUTRO, rs = Math.max(0, (r.rs || 0) - (r.lambeBase || 0));
      const t = { id: uid('t'), area: 'block', block: b.id, text: `${r.name} (${xp}XP)`, st: '', ord: maxOrd() + 1, created: td, cycle: true, cobra: true, volta,
        due: R.ritualPlan(r) || R.ritualNext(r, td) || td, dueSet: td, ritFrom: r.id, ritTipo: r.type };
      if (r.at) t.at = r.at; if (r.horas?.length) t.horas = [...r.horas]; if (rs) t.rs = rs; if (rs >= R.LAMBE_RS) t.lambe = true;
      for (const k of ['prio', 'star', 'quick', 'home', 'money', 'goal']) if (r[k]) t[k] = true;
      if (r.notes) t.nota = r.notes;
      q.tasks.push(t);
      for (const st of r.steps || []) q.tasks.push({ id: uid('t'), area: 'block', block: b.id, parent: t.id, text: '↳ ' + st.text, st: '', ord: maxOrd() + 1, created: td });
    }
    // os antigos ficam guardados (o histórico do ritualLog continua apontando pra eles: nomes, PESSOAS, distritos da vila)
    if ((S.core.rituals || []).length) S.core.ritualsFundidos = [...(S.core.ritualsFundidos || []), ...S.core.rituals];
    S.core.rituals = [];
    S.core.migrations.push('v12-rituais'); changedCore = true; changedQ = true; S._epoch++;
  }
  if (!S.core.migrations.includes('v12-cobra-tudo')) { // v12.2 (pedido do dono: "remove COM DIA CERTO e SEM COBRANÇA, só complica"): todo 🔁 vira COBRADO (tem dia)
    for (const x of [...q.tasks, ...q.blocks]) {
      if (!x.cycle || x.cobra) continue;
      x.cobra = true; x.volta ||= { every: 7 };
      if (x.st === 'sent') { x.st = ''; x.due = x.backAt || R.nextVolta(x.volta, td) || td; for (const k of ['sentAt', 'sentDue', 'backAt']) delete x[k]; }
      if (x.st === 'done' || x.st === 'cancel') continue;
      if (!x.due) x.due = R.nextVolta(x.volta, td) || td;
      if (x.due < td) x.due = td; // anistia: o que era LIVRE e já tinha passado começa hoje (não chama a Praga de surpresa)
      x.dueSet = td;
    }
    S.core.migrations.push('v12-cobra-tudo'); changedCore = true; changedQ = true; S._epoch++;
  }
  if (ensureBosses()) changedQ = true; // v9.9: bloco nos BOSSES sem boss (mandado pra lá antes) ganha o boss dele
  if (!S.core.migrations.includes('v9-tres-off')) { delete S.core.tres; S.core.migrations.push('v9-tres-off'); changedCore = true; } // v9.9: o AS 3 DO DIA saiu (pedido do dono: usar os marcadores que já existem)
  // (v9-subdue, a herança do prazo do bloco, foi desfeita na v9.3: ver v9-subdue-off acima)
  if (!S.core.migrations.includes('v9-ligadas-off')) { // v9.7 (pedido do dono: "corrija as coisas antigas"): as tarefas ligadas a um bloco (tarefas-mãe da TODAS e tarefas que viraram bloco) eram cópias do bloco. Saem; o prazo e o "aguardando" passam pro bloco
    const gone = new Set();
    for (const t of q.tasks) {
      if (!t.link) continue;
      const b = q.blocks.find((x) => x.id === t.link);
      if (!b) { delete t.link; delete t.linked; delete t.mother; continue; } // bloco não existe mais: vira tarefa solta (a MUDANÇA pergunta onde mora)
      if (!R.isOpen(t)) continue; // feitas e canceladas ficam pro histórico
      if (b.st !== 'done') { if (t.due && !b.due) b.due = t.due; if (t.st === 'wait' && b.st !== 'wait') b.st = 'wait'; }
      gone.add(t.id);
    }
    q.tasks = q.tasks.filter((t) => !gone.has(t.id));
    for (const b of q.blocks) if (b.src && (gone.has(b.src) || !q.tasks.some((t) => t.id === b.src))) delete b.src;
    S.core.migrations.push('v9-ligadas-off'); changedQ = changedCore = true;
  }
  if (!S.core.migrations.includes('v8-mapa-off')) { // v8.6 (pedido do dono, 5B): o MAPA MENTAL saiu do app, e os dados dele também
    delete S.core.mapa;
    S.core.migrations.push('v8-mapa-off'); changedCore = true;
  }
  if (!S.core.migrations.includes('cores5')) { // v5.9: cores dos blocos = URGENTE, FAZENDO, ESTÁVEL, PARADO (o laranja saiu)
    for (const b of S.quests.blocks) if (b.color === 'orange') { b.color = 'green'; changedQ = true; }
    S.core.migrations.push('cores5'); changedCore = true;
  }
  if (!S.core.migrations.includes('shop5')) { // v5.6: itens pedidos pelo dono (preços provisórios até a análise da economia)
    const has = (l, re) => l.some((x) => re.test(x.name.toUpperCase()));
    if (!has(S.loja.taverna, /ACORDAR TARDE/)) S.loja.taverna.push({ id: uid('v'), name: 'ACORDAR TARDE (1H A MAIS)', xp: 90, icon: '😴' });
    if (!has(S.loja.ferreiro, /STEAM/)) S.loja.ferreiro.push({ id: uid('f'), name: 'JOGO NA STEAM', cat: 'JOGOS', nv: 2, icon: '🎮', repeat: true });
    if (!S.loja.cats.includes('JOGOS')) S.loja.cats.push('JOGOS');
    S.core.migrations.push('shop5'); S._lojaChanged = true; changedCore = true;
  }
  if (!S.core.migrations.includes('bossmae12')) { // v5.13: BOSSES não ganham tarefa-mãe nas LISTAS (são inimigos especiais, as próprias mães)
    const bs = new Set(q.blocks.filter((b) => b.group === 'bs').map((b) => b.id));
    q.tasks = q.tasks.filter((t) => !(t.mother && bs.has(t.link)));
    for (const b of q.blocks) if (bs.has(b.id) && b.src && !q.tasks.some((t) => t.id === b.src)) delete b.src;
    S.core.migrations.push('bossmae12'); changedQ = changedCore = true;
  }
  if (!S.core.migrations.includes('bosses4')) { // v4: cada boss ganha o seu bloco (grupo BOSSES) e sai do BREAKDOWN
    for (const boss of q.bosses) {
      let blk = boss.block ? B(boss.block) : R.bossBlock(S, boss);
      if (blk) { blk.group = 'bs'; blk.color = 'red'; }
      else { blk = { id: uid('k'), group: 'bs', title: boss.text.replace(/:\s*[\d.]+\s*XP.*$/i, ''), color: 'red', st: '', due: null, created: td, ord: maxOrd() + 1 }; q.blocks.push(blk); }
      boss.block = blk.id;
    }
    S.core.migrations.push('bosses4'); changedQ = changedCore = true;
  }
  if (!S.core.migrations.includes('gestao')) {
    for (const b of q.blocks) if (b.group === 'tr' && b.color === 'orange') { b.group = 'gs'; changedQ = true; }
    if (!S.core.chapter.goal) Object.assign(S.core.chapter, { goal: 100000, goalLabel: 'ENTRADA DO APÊ', start: S.core.chapter.start || S.core.startDate });
    S.core.migrations.push('gestao');
    changedCore = true;
  }
  // v3: área do baú MULHERES → HEVELIN (inclusive nos domingos já salvos)
  if ((S.core.milestones || []).includes('MULHERES')) {
    S.core.milestones = S.core.milestones.map((m) => (m === 'MULHERES' ? 'HEVELIN' : m));
    for (const x of S.core.sundays || []) if (x.notes && 'MULHERES' in x.notes) { x.notes.HEVELIN = x.notes.MULHERES; delete x.notes.MULHERES; }
    changedCore = true;
  }
  // caixa de entrada do Claude (core.inbox): o que ele combinou com você nas conversas. {text,area?,due?,block?} = tarefa nova ·
  // {op:'done', match} = concluir tarefa (XP normal) · {op:'note', text} = recado pro PRIMO. Tudo fica no histórico (core.claude.log).
  if (S.core.inbox?.length) {
    const c = (S.core.claude ||= { notes: [], log: [], suggest: [] }), logIt = (x) => c.log.push({ date: td, text: x });
    for (const it of S.core.inbox) {
      if (it.op === 'note') { c.notes.push({ id: uid('cn'), date: td, text: String(it.text || '').slice(0, 400), read: false }); logIt('📬 recado: ' + String(it.text || '').slice(0, 80)); continue; }
      if (it.op === 'done') { const t = q.tasks.find((x) => R.isOpen(x) && x.text.toLowerCase().includes(String(it.match || '').toLowerCase())); if (t) { completeTask(t, it.date || td); logIt('✅ concluiu: ' + t.text); } continue; }
      const text = normalizeText(it.text);
      if (!text || q.tasks.some((t) => t.text === text && R.isOpen(t))) continue;
      pushTask(it); logIt('➕ tarefa: ' + text);
    }
    c.log = c.log.slice(-60); c.notes = c.notes.slice(-30);
    delete S.core.inbox;
    changedQ = changedCore = true;
  }
  // as listas são pela data: ao abrir (e na virada do dia) cada tarefa vai pra lista certa
  { const ls0 = syncLists(); if (ls0.changed) changedQ = true; S._startFb = ls0; } // v10.7: o que liberou/voltou ao abrir também avisa na tela
  if (tumbaSync()) changedQ = changedCore = true; // v12.1: 🪦 CEMITÉRIO dos bosses (a 1ª vez enterra os que já estavam vencidos)
  S._epoch++;
  // 💥 prazos estourados: conta cada tarefa aberta que passou do prazo (uma vez por prazo; viagem não conta)
  S._blowNew = 0; S._blowHit = false;
  if (!S.core.migrations.includes('estouro5')) { // o que já estava atrasado antes desta regra não conta
    for (const t of q.tasks) if (R.isOpen(t) && t.due && t.due < td) t.lateSeen = t.due;
    S.core.migrations.push('estouro5'); changedQ = changedCore = true;
  } else if (!R.tripNow(S)) {
    for (const t of q.tasks) {
      if (!R.isOpen(t) || t.st === 'wait' || !t.due || t.due >= td || t.lateSeen === t.due) continue;
      t.lateSeen = t.due; const b = (S.core.blow ||= { n: 0, hits: [] });
      b.n++; S._blowNew++;
      if (b.n % R.BLOW_EVERY === 0) { b.hits = [...(b.hits || []), td].slice(-10); S._blowHit = true; }
      changedQ = changedCore = true;
    }
  }
  S._epoch++;
  const extra = sync();
  const docs = [...moved];
  if (changedQ) docs.push('quests');
  if (brasinhaTick()) changedCore = true; // v7.3b: fecha os dias da BRASINHA ao abrir
  if (semanaAuto()) changedCore = true; // v11.3: a nota da semana que passou, sozinha (o baú saiu)
  if (zeraSemana()) changedCore = true; // v12.1: o saldo da FEIRA vira na segunda (fica a POUPANÇA)
  { const d0 = []; pragaWeek(d0, R.praga(S).list.length > 0); if (d0.length) changedCore = true; } // v10.12: anota o dia com Praga mesmo sem mexer em nada (NOITE TRANQUILA e o 🎟 da semana)
  if (changedCore || changedCoreV4 || extra.changed) docs.push('core');
  if (S._lojaChanged) { docs.push('loja'); S._lojaChanged = false; }
  if (R.tripNow(S) && fillTrip(td)) docs.push('marks'); // ✈ em viagem: os dias fora entram como folga
  if (docs.length) save(...docs);
  if (extra.achievements.length) feedbackFn({ xp: 0, achievements: extra.achievements });
}
// ───────────────────────── CLAUDE COMO AUXILIAR ─────────────────────────
/** marca todos os recados do Claude como lidos (sem entrar no desfazer) */
export function claudeReadAll() {
  const c = S.core.claude;
  if (!c?.notes?.some((n) => !n.read)) return;
  commit(['core'], () => { c.notes.forEach((n) => { n.read = true; }); }, { noUndo: true });
}
/** aprova uma sugestão grande do Claude (boss, bloco ou tarefa) */
export function claudeApprove(id) {
  const c = S.core.claude, sg = c?.suggest?.find((x) => x.id === id);
  if (!sg) return { error: 'Essa sugestão não existe mais.' };
  return commit(['core', 'quests'], () => {
    const text = String(sg.text || '').trim().slice(0, 200);
    if (!text) return;
    if (sg.kind === 'boss') pushBoss(text, sg.xp);
    else if (sg.kind === 'block') S.quests.blocks.push({ id: uid('k'), group: R.GROUPS[sg.group] ? sg.group : 'bd', title: text, color: 'blue', st: '', due: sg.due || null, created: today(), ord: maxOrd() + 1 });
    else pushTask({ text, area: sg.area || 'imed', due: sg.due });
    c.suggest = c.suggest.filter((x) => x.id !== id);
    c.log.push({ date: today(), text: '✔ aprovado: ' + text.slice(0, 80) });
    c.log = c.log.slice(-60);
  });
}
/** recusa uma sugestão do Claude */
export function claudeReject(id) {
  const c = S.core.claude;
  if (!c?.suggest?.some((x) => x.id === id)) return;
  commit(['core'], () => { c.suggest = c.suggest.filter((x) => x.id !== id); c.log.push({ date: today(), text: '✖ recusado' }); c.log = c.log.slice(-60); });
}
/** v10.1: pedidos do bloco APP já feitos pelo Claude (ids das tarefas; ver o startup). A cada rodada, acrescente os novos aqui. */
const APP_FEITOS = [
  // v10.0
  'tmwzsha395lxc', 'tmwzshqws4wcg', 'tmwzsm1wzzqph', 'tmwzso35eo5h6', 'tmwzstl3svz38', 'tmx0ebyp854uh', 'tmx0ecncgwsjw', 'tmx0eec5wxgro', 'tmx0eg437uo4q',
  'tmx0egz0qchh9', 'tmx0ehwiqitn7', 'tmx0eigsylirq', 'tmx0emhiopwix', 'tmx0en9vc0jvj', 'tmx0fd6pa7v8a', 'tmx0fejp9ghq4', 'tmx0fg3gal2h2',
  // v10.1
  'tmwzsve7zfee7', 'tmx0rnkyomovn', 'tmx0l22gq8647', 'tmx0l57yknpde', 'tmx0ldve0ph7d', 'tmx0len44scuf', 'tmx0lhjq0hib4', 'tmx0ljfxkolpv', 'tmx0lmvftujf1',
  'tmx0loaod6if9', 'tmx0nc055wp48', 'tmx0nqmuqbdkv', 'tmx0nxnaofpg1', 'tmx0nymwunge3', 'tmx0rijhuvi6i',
  // v10.2
  'tmx0satu7u5o3', 'tmx2eda19ru7p', 'tmx3analyso8b', 'tmx3apuq4cspq', 'tmx3b8ie6uz2q', 'tmx3bb5t9m5nu', 'tmx3bbi59dvt6', 'tmx3rdnvcp3wh', 'tmx3u4gz453z1', 'tmx3udl38ivty',
  'tmx50sdpulhvu', 'tmx50ta8pigwn', 'tmx50vdawc3cb', 'tmx510tdq2v5m', 'tmx517jpv6cz9', 'tmx51blohmow6', 'tmx51qcj6lcie', 'tmx62b36ea923', 'tmx62ykhm1nf5', 'tmx63aa4r71f4',
  // v10.3
  'tmx663sz3mp6e', 'tmx50yrd3gdnv', 'tmx50zicmsf1i',
  // v10.4
  'tmx7rn47ftd1l', 'tmx7ru626dvwy', 'tmx7rxfjhizbe', 'tmx7s0dlfh7v6', 'tmx7shjt8p6v3', 'tmx7solc1okhu', 'tmx7uxmqfdkcx',
  // v10.5
  'tmx8b1gdtfffd', 'tmx8b3lwcp9eg', 'tmx8b90ln1g2b', 'tmx8bb2y1ulz4', 'tmx8bgcnuui20', 'tmx8bglp7gvgc', 'tmx8bhyld0sm1', 'tmx8bqcm2g2um', 'tmx8brggmrtxy', 'tmx8btym1m9e4', 'tmx8bvys2g0d1', 'tmx8bw6a09k2e', 'tmx8bz5k8a7p9', 'tmx8c6q5042yu',
  // v10.6
  'tmx8to09a8jgj', 'tmx0liixp29xb', 'tmwzq15pf31zh',
  // v10.7
  'tmx9pk4n9tadu', 'tmx9pqrx6bk2i', 'tmx9pxaqtc0j6', 'tmx9q233ng6e3', 'tmx9q9ul2967x', 'tmx9qcxikwjuu', 'tmx9qh789wh80', 'tmx9qkskgacot', 'tmx9qr4c3kjvc',
  'tmx9qsomy7fal', 'tmx9qw0hc2geb', 'tmx9r0t5x2or4', 'tmx9r2sash069', 'tmx9r4n8bfawc', 'tmx9rbnyte9pd', 'tmx9rfscjbpz5', 'tmx9rg6cy9tfz', 'tmx9rmci7ofj6',
  'tmx9rqz3gj963', 'tmx9sayxc5o8e', 'tmx9sd0r20x27', 'tmx9se391kl3o', 'tmx9sjduapc72', 'tmxadk2psse0e', 'tmxadnc2lno56', 'tmxaptcsrvs7a', 'tmxapucbm2mxn',
  'tmxav8exu82en',
  // v10.8
  'tmxb5l80cg3ey', 'tmxb5r8flnept', 'tmxb5te9kym6s', 'tmxb5x7oucuy7', 'tmxb5xn4eylp5', 'tmxb5zlz9gx5r', 'tmxb60fmd64jr', 'tmxb62cd0bw2w', 'tmxb67ui2bjyi',
  'tmxbxs00uoj7w', 'tmxc38pp15jd9', 'tmxc3d0saujgl', 'tmx9p2ve0rcq0',
  // v10.9 (economia: o dono escolheu manter 15 XP por 15 min)
  'tmx9phcdj0m69', 'tmx9p5p3iwdz4',
  // v10.10
  'tmxcknfaj2cyo', 'tmxckpnb03fhb', 'tmxckshiotyu2', 'tmxckvbvzzxch', 'tmxckwxp2hphc', 'tmxcl21p85m69', 'tmxcl3bu3xtue', 'tmxd690v9xaqh', 'tmxd6bra5fdpl', 'tmxd7yc83a3zf',
  // v10.13
  'tmxdwwu3fa04y', 'tmxdwxjhmau6g', 'tmxdx0svllq1a', 'tmxe05r536br9', 'tmxe07gk5d72l', 'tmxe09611ozsq', 'tmxe09kulbgpa', 'tmxe0b0lgo5tw', 'tmxe0c1q46o23',
  'tmxe0f0t6s3lx', 'tmxe0cdppzh8j', 'tmxe0fz5ear1n', 'tmxe0geyand19', 'tmxe0gxqq1jy2', 'tmxe0h6shdjaw', 'tmxe0pozi8q4w', 'tmxeuuvp4l662',
  // v10.14 (o PADRÃO EM TUDO tmxfcxycasfza fica aberto: nesta rodada foram só os passos)
  'tmxfcitci5kku', 'tmxfcx3wrtcoo', 'tmxfczllexycx', 'tmxfdl5ft51vn', 'tmxfdq03af3lo', 'tmxfdqlc6apq7', 'tmxfe4a9swals', 'tmxfe4sz477t4', 'tmxffvohl3nwd',
  'tmxffws6sicdw', 'tmxfhisq3g7uw',
  // v10.18
  'tmxhdbj8asrt9', 'tmxhdc3mt6tbu', 'tmxg1rqad81vl', 'tmxg9ozf3i0os', 'tmxgrhdlzwe8f', 'tmxg18nf17wjk', 'tmxhddjr9olao', 'tmxgrsiy3kezn', 'tmxi5a7x9p8uq',
  'tmxgrfp28amnk', 'tmxi59sng040x', 'tmxfcxycasfza',
  // v10.22 e v10.23 (bloco APP de 11/12): fita adesiva, pincelada de tinta, domingo primeiro, mexer na SEMANA/MÊS/ANO, bloco congelado, topo fixo da AGENDA, organizar os blocos
  'tmxjajz0xyaz4', 'tmxjaelh9hdm1', 'tmxjan4rkiceb', 'tmxjayf6z63tm', 'tmxjb06cian1r', 'tmxjb39egiwr9', 'tmxjb5nogh6dj',
  // v10.24
  'tmxkd5tt9qu06', 'tmxkd6n6rh3m4', 'tmxker00w7i1d', 'tmxkerqd2do7m', 'tmxketi2aomnl', 'tmxkevmzd6bud', 'tmxlxid76zgvu', 'tmxlxkkh002kh', 'tmxlxpsyt7gmj', 'tmxlxsxf7atsn',
  'tmxlxv3eij4kv', 'tmxlxx0zlig81', 'tmxlycmdly8ne', 'tmxlydw3jtj8a', 'tmxlyeybs2c7v', 'tmxlyga2lz8au', 'tmxlyhzph657e', 'tmxlyj5vte2kz', 'tmxlyqkgozrzh', 'tmxlyseljfaa6',
  // v11
  'tmxm0gmr800oi', 'tmxm0k06qopbj', 'tmxm0l7v5eit3', 'tmxm157d2omor', 'tmxm16y65c933', 'tmxm1836sahz4', 'tmxm19wfvo27q', 'tmxm3oy5lunxs', 'tmxm3pzqh2z13', 'tmxm3sqefxuc7',
  'tmxm3to53tnmx',
  // v11.1
  'tmxmcce2eg0ze', 'tmxmcdo6szkc1', 'tmxmcfoacavdc', 'tmxmck05cowfy', 'tmxmcox9atacc', 'tmxmcqmhhxuqe', 'tmxmcsd904e7g', 'tmxmcu5aiybqb', 'tmxmcvavept8b', 'tmxmcw9qq797p', 'tmxmcx9w10wgk', 'tmxmczftz8jwz', 'tmxmczpeoyc3q',
  'tmxmczvlsena3', 'tmxmd0b3s4toz', 'tmxmd115zdk5j', 'tmxmd1k93tro4', 'tmxmd1s4m23sw', 'tmxmd3659hd4p', 'tmxmd3ytp1lug', 'tmxmd45mlgtqi', 'tmxmd4mrojsxw', 'tmxmd4xd03hos', 'tmxmd51nw2rj0', 'tmxmd672k72ty', 'tmxmd747f6e8p',
  // v11.3
  'tmxmgxkknoua0', 'tmxmh5t2aw0vp', 'tmxn8erzr5hza', 'tmxn8f7f3th0x', 'tmxn8jzf9z9za', 'tmxn8ken1qhse', 'tmxn9dhfn4gxv', 'tmxn9fhjea3cw', 'tmxn9ngvbvv9g', 'tmxncxwbh60py',
  // v11.4
  'tmxnfljs3lsj6', 'tmxnfo8cab2fc', 'tmxnfpnplzlc9',
  // v11.5
  'tmxniek1k8o1h', 'tmxnya1loshu3', 'tmxo21jlw3olv', 'tmxo2418ze2zt', 'tmxo27p2r5ai4', 'tmxo29u8yooz6', 'tmxo2bfo1t0em', 'tmxo2bta1yboe', 'tmxo2d5sx4okx', 'tmxo2dikxeb7x', 'tmxo2drxttcwf', 'tmxo2e2t5k9mq', 'tmxo2e9ddfubb',
  // v12
  'tmxnyed9no932',
  // v12.1 (a rolagem mais suave, tmxoqs2p4wwu1 e tmxoqs4i8f06i, fica aberta: não deu pra reproduzir o tranco no teste)
  'tmxo4nq3615rw', 'tmxo4nw7hem58', 'tmxo4nyf56nl8', 'tmxo4pgmxtqzi', 'tmxontur5gtsi', 'tmxoqrng1bu9c', 'tmxoqvm2eakw9', 'tmxor26dn9nu3', 'tmxor4qjd876d', 'tmxor7l5clp6f', 'tmxor7pyousiz', 'tmxor8c0f8ljq', 'tmxor8wrbeokr', 'tmxor95d3xnh7', 'tmxorbjziqs75', 'tmxord83pbol8', 'tmxorj8tifb4m', 'tmxorl7m1ss9l', 'tmxormbz4jm31', 'tmxornznkv0gq', 'tmxorocgvc047', 'tmxorpri7mkdr', 'tmxorqxbiedaq', 'tmxorsdlx30ud', 'tmxoruz24hbld', 'tmxorx8wyjt9x', 'tmxorydtfkado', 'tmxorypqywz0q',
  // v12.2 (abertos: rolagem suave tmxoqs2p4wwu1/tmxoqs4i8f06i, a ideia de RECORRENTES tmxroid25lz0l e a arte do dono tmxb65d0rjfmm)
  'tmxozx8hox118', 'tmxp02rrtctmg', 'tmxp03hc80e8c', 'tmxp05gynnpk6', 'tmxp08z4tfm69', 'tmxp0avusp0jr', 'tmxp0dii29y3l', 'tmxp0ev1uxq41', 'tmxp0g9zdpujm', 'tmxp0ixbj19r4', 'tmxp0k5fbz75c', 'tmxp0l8d2frke', 'tmxp3210gg1fb', 'tmxp34kyu1lhh', 'tmxrocsjzodwh', 'tmxroeucmqz6a', 'tmxroj3y4swcm', 'tmxrokuhf6wfz',
  // v12.3: a LISTA ÚNICA dos rituais
  'tmxroid25lz0l',
  // v13.0: rolagem sem trancos (os 2 pedidos de rolagem)
  'tmxoqs2p4wwu1', 'tmxoqs4i8f06i',
  /* v13.4 (bloco GAMIFY de 28/12) */ 'tmxurk5crtwhk', 'tmxurl2oyye66', 'tmxurlx56ulhf', 'tmxurugmucdj5', 'tmy6byn32kaq0', 'tmy6c0ts00ncp', 'tmy6c3akep3b4', 'tmy6c7y109ica', 'tmy6cbewq8dmc', 'tmy6cc7xly6ft', 'tmy6cckipd7af', 'tmy6ce288ud0t', 'tmy6cj4qfrfxv', 'tmy6cmbxwftlz', 'tmy6cmvngogba', 'tmy6cu9k8bpq2', 'tmy6cubp3s92t', 'tmy6cyubo61hg', 'tmy6d0jwsxcsr', 'tmy6dqkwucbpm', 'tmy6ds9npf39z', 'tmy6cqptf5uo7',
];
// ───────────────────────── v4.3: a VILA saiu (o XP e o gold das obras voltam pro saldo) ─────────────────────────
function dropVillage() {
  const had = !!S.core.village || (S.loja?.purchases || []).some((p) => p.kind === 'vila');
  if (!had) return false;
  const back = (S.loja.purchases || []).filter((p) => p.kind === 'vila');
  S.loja.purchases = S.loja.purchases.filter((p) => p.kind !== 'vila');
  const xp = back.reduce((a, p) => a + (p.xp || 0), 0), gold = back.reduce((a, p) => a + (p.gold || 0), 0), tk = back.reduce((a, p) => a + (p.tickets || 0), 0);
  delete S.core.village;
  if (S.core.settings) delete S.core.settings.vcat;
  (S.core.migrations ||= []).push('vila-off');
  if (xp || gold || tk) S.core.vilaRefund = { xp, gold, tickets: tk };
  S._lojaChanged = true;
  return true;
}

/** v11.1: o dia em que a coisa nasceu (campo created, ou a hora que mora no id: uid = prefixo + Date.now em base 36) */
export function desdeQuando(x) {
  if (x.created) return x.created;
  const m = /^[a-z]([a-z0-9]{8})/.exec(x.id || ''), ms = m ? parseInt(m[1], 36) : NaN;
  return ms > 1.6e12 && ms < Date.now() + 864e5 ? new Date(ms - new Date(ms).getTimezoneOffset() * 6e4).toISOString().slice(0, 10) : today();
}
