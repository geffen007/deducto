/* Deducto UI. Uses solve, deckInfo and CLASSIC_DECK from engine.js and DEMO from demo.js. */
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const num = n => Math.round(n).toLocaleString('it-IT');
const pct = n => (100 * n).toLocaleString('it-IT', {maximumFractionDigits: 1}) + '%';
const clone = x => JSON.parse(JSON.stringify(x));
const STORAGE_KEY = 'deducto-v1';
// Characters that can appear in the different editions; a game always uses 6 of them.
const SUSPECT_CATALOG = ['Scarlett', 'Plum', 'Peacock', 'Mustard', 'Green', 'Orchid', 'White', 'Rose', 'Peach', 'Brunette', 'Azure', 'Grey', 'Rusty', 'Sherlock', 'Watson', 'Moriarty', 'Adler', 'Meadow-Brook'];
const SUSPECTS = 6;
// Colours of the character cards, as in the game.
const SUSPECT_COLORS = {
  Scarlett: '#d32f2f', Plum: '#9c27b0', Peacock: '#1e63d6', Mustard: '#e0a020', Green: '#2e9e44', Orchid: '#e0368f',
  White: '#e8e8e8', Rose: '#c2185b', Peach: '#ee7046', Brunette: '#7a5232', Azure: '#2347e0', Grey: '#8a8f96',
  Rusty: '#c0612b', Sherlock: '#b07a3c', Watson: '#6f9a34', Moriarty: '#4d4d55', Adler: '#16a7a0', 'Meadow-Brook': '#2bb3e6',
};
const colorOf = name => SUSPECT_COLORS[name] || '#e4b46c';
const dot = name => `<span class="dot" style="--c:${colorOf(name)}"></span>`;
// Original line icons for the classic weapons and rooms (24×24, drawn with the current colour).
const CARD_ICONS = {
  'Pugnale': '<path d="M12 2l2 3v9h-4V5z"/><path d="M7 14h10M12 14v5"/><circle cx="12" cy="20.5" r="1.5"/>',
  'Candeliere': '<path d="M12 2c1.6 2 1.6 3.2 0 4.4-1.6-1.2-1.6-2.4 0-4.4z"/><path d="M10.5 7h3v6h-3zM7 13h10M12 13v6M8 21h8M10 19h4"/>',
  'Corda': '<circle cx="12" cy="10" r="7"/><circle cx="12" cy="10" r="3.5"/><path d="M12 17c0 2.5 2 4.5 6 4.5"/>',
  'Tubo di piombo': '<path d="M4 17.5L15.5 6l2.5 2.5L6.5 20z"/><path d="M14 4.5l5.5 5.5M5 16l3 3"/>',
  'Chiave inglese': '<path d="M14.5 3.2a5 5 0 0 0-4.3 6.6L3.6 16.4a2 2 0 0 0 2.9 2.9l6.6-6.6a5 5 0 0 0 6.6-4.3l-3.2 1.4-2.4-2.4z"/>',
  'Pistola': '<path d="M3 6.5h17v4.5H3zM7 11l-2.5 9h4.5l2-9"/><path d="M10.5 11c0 2.2 1.2 3.5 3.5 3.5M20 6.5V5"/>',
  'Cucina': '<path d="M5 10h14v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM2.5 11H5M19 11h2.5"/><path d="M9.5 3c-1 1.2 1 2.3 0 4.5M14 3c-1 1.2 1 2.3 0 4.5"/>',
  'Sala da ballo': '<path d="M9 18V5.5l11-2.5v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  'Serra': '<path d="M7 14h10l-1.6 7H8.6zM12 14V7"/><path d="M12 9.5C8 9.5 6 7.5 6 4c4 0 6 2 6 5.5zM12 7c0-3.5 2-5 6-5 0 3.5-2 5-6 5z"/>',
  'Sala da biliardo': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="10.6" r="1.2"/><circle cx="12" cy="13.5" r="1.5"/>',
  'Biblioteca': '<path d="M3.5 4h4v16h-4zM9.5 4h4v16h-4zM15.5 5.2l3.8-1 3.4 14.8-3.8 1z"/><path d="M3.5 8h4M9.5 16h4"/>',
  'Studio': '<path d="M5 21h10M10 21l-2.5-7.5 6-6"/><path d="M12.5 4.5l6 6-3.5 1-3.5-3.5z"/>',
  'Ingresso': '<path d="M6 21V3h12v18M3 21h18"/><circle cx="15" cy="12" r="1"/>',
  'Salotto': '<path d="M4.5 11V8a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v3"/><path d="M2 12.5a2 2 0 0 1 4 0V14h12v-1.5a2 2 0 0 1 4 0V18H2zM5 18v2M19 18v2"/>',
  'Sala da pranzo': '<path d="M6 3v6a2.5 2.5 0 0 0 5 0V3M8.5 3v18"/><path d="M16 21V3c2.5 2 3.5 5.5 3.5 10H16"/>',
};
const icon = name => CARD_ICONS[name] ? `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${CARD_ICONS[name]}</svg>` : '';
const LIMITS = {weapons: [6, 9], rooms: [9, 12], players: [3, 6]};
const CATEGORY_TITLES = ['Personaggi', 'Armi', 'Stanze'], CATEGORY_SINGULAR = ['Personaggio', 'Arma', 'Stanza'];

const dealCounts = (n, cards) => Array.from({length: n}, (_, i) => Math.floor(cards / n) + (i < cards % n ? 1 : 0));
// Pieces of a new game (the engine's CLASSIC_DECK keeps the demo's characters).
const DEFAULT_SUSPECTS = ['Scarlett', 'Plum', 'Peacock', 'Mustard', 'Green', 'Orchid'];
const defaults = () => ({
  players: DEFAULT_SUSPECTS.slice(), pieces: [0, 1, 2, 3, 4, 5], me: 0,
  counts: dealCounts(6, 18), own: [], turns: [], rooms: [], focus: 2, discreet: true, preferRepeats: true, behavior: false, weights: [1, .9, .8, .02], deck: {...clone(CLASSIC_DECK), suspects: DEFAULT_SUSPECTS.slice()},
});
// Older saves have `labels` (21 fixed cards) and no pieces.
function migrate(g) {
  g = {...defaults(), ...g};
  if (!g.deck || !g.deck.suspects) {
    const l = g.labels || CLASSIC_DECK.suspects.concat(CLASSIC_DECK.weapons, CLASSIC_DECK.rooms);
    g.deck = {suspects: l.slice(0, 6), weapons: l.slice(6, 12), rooms: l.slice(12, 21)};
  }
  delete g.labels;
  if (!Array.isArray(g.pieces) || g.pieces.length !== g.players.length) g.pieces = g.players.map(p => g.deck.suspects.indexOf(p));
  // Every player is a character of the game: give a free character to anyone without one.
  const pieces = [];
  g.pieces.forEach(k => pieces.push(k >= 0 && k < g.deck.suspects.length && !pieces.includes(k) ? k : -1));
  for (let i = 0; i < pieces.length; i++) if (pieces[i] < 0) pieces[i] = freeSlot(g.deck.suspects, pieces);
  g.pieces = pieces;
  g.players = g.pieces.map(k => g.deck.suspects[k]);
  return g;
}
// First character slot not used by a player.
function freeSlot(suspects, pieces) {
  for (let k = 0; k < suspects.length; k++) if (!pieces.includes(k)) return k;
  return -1;
}

let setupStep = 'players';
let game = defaults(), result = null, tab = 'dashboard', edit = -1, revision = 0, worker = null, setupDraft = null, recordDraft = null, storageOK = true;
try { const saved = localStorage.getItem(STORAGE_KEY); if (saved) game = migrate(JSON.parse(saved)); } catch (e) {}
const save = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(game)); } catch (e) { storageOK = false; } };

const D = () => deckInfo(game);
const cardName = c => D().names[c];
const mark = (c, n = cardName(c)) => (D().catOf(c) === 0 ? dot(n) : icon(n));
const label = c => mark(c) + esc(cardName(c));
const cardList = cs => cs.map(label).join(' · ');
// Card illustrations in img/<folder>/<slug>.webp; cards without one (custom names) keep the line icon or the dot.
const ART = {};
for (const k of ['scarlett', 'plum', 'peacock', 'mustard', 'green', 'orchid', 'white', 'rose', 'peach', 'brunette', 'azure', 'grey', 'rusty', 'sherlock', 'watson', 'moriarty', 'adler', 'meadow-brook']) ART[k] = 'personaggi';
for (const k of ['pugnale', 'candeliere', 'corda', 'tubo-di-piombo', 'chiave-inglese', 'pistola']) ART[k] = 'armi';
for (const k of ['cucina', 'sala-da-ballo', 'serra', 'sala-da-biliardo', 'biblioteca', 'studio', 'ingresso', 'salotto', 'sala-da-pranzo']) ART[k] = 'stanze';
const slug = name => String(name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const artSrc = name => { const k = slug(name); return ART[k] ? `img/${ART[k]}/${k}.webp` : null; };
const art = (name, cls = 'art') => { const src = artSrc(name); return src ? `<img class="${cls}" src="${src}" alt="" loading="lazy" decoding="async">` : ''; };
// Big cards for the move to play or the solution: picture and name, or the icon when there is no picture.
const cardRow = cs => `<div class="cardrow">${cs.map(c => { const n = cardName(c); return `<figure class="card">${art(n) || `<span class="noart">${mark(c, n)}</span>`}<figcaption>${esc(n)}</figcaption></figure>`; }).join('')}</div>`;

// "Marco (Scarlett)"; just "Scarlett" when the player is named after the piece.
function playerName(p, g = game) {
  if (p < 0) return 'Nessuno';
  const piece = g.pieces?.[p] ?? -1;
  return piece >= 0 ? g.deck.suspects[piece] : g.players[p];
}
const pl = p => (p >= 0 ? dot(playerName(p)) : '') + esc(playerName(p));
function opts(items, selected) { return items.map(([i, s]) => `<option value="${i}" ${String(i) === String(selected) ? 'selected' : ''}>${esc(s)}</option>`).join(''); }

// ---------- Dialogs (in place of the browser's confirm/alert) ----------
function ask(message, {title = '', ok = 'Conferma', cancel = 'Annulla', danger = false} = {}) {
  return new Promise(resolve => {
    const d = $('dialog');
    d.innerHTML = `<form method="dialog">${title ? `<h2>${esc(title)}</h2>` : ''}<p class="msg">${esc(message)}</p><div class="row actions">${cancel ? `<button value="no">${esc(cancel)}</button>` : ''}<button value="yes" class="${danger ? 'danger' : 'primary'}" autofocus>${esc(ok)}</button></div></form>`;
    d.onclose = () => resolve(d.returnValue === 'yes');
    d.returnValue = '';
    d.showModal();
  });
}
const notify = (message, title = '') => ask(message, {title, ok: 'Ho capito', cancel: null});

function show(t) {
  tab = t;
  document.querySelectorAll('main>section').forEach(e => e.classList.toggle('hidden', e.id !== t));
  document.querySelectorAll('[data-tab]').forEach(e => e.classList.toggle('active', e.dataset.tab === t));
  // Turno and Partita have their own bar (summary + main action) above the navigation.
  const form = t === 'record' || t === 'setup';
  $('recordFoot').classList.toggle('hidden', !form);
  document.body.classList.toggle('recording', form);
  ({record: renderRecord, setup: renderSetup, history: renderHistory, notebook: renderNotebook, dashboard: renderDashboard})[t]();
}

// ---------- Calculation (in a worker) ----------
// keep = true: only the move suggestions change (reachable rooms), so the current result stays on screen meanwhile.
function calculate(keep = false) {
  save();
  if (!keep) result = null;
  const id = ++revision;
  if (worker) worker.terminate();
  if (game.own.length !== game.counts[game.me]) {
    $('status').className = 'panel muted'; $('status').textContent = 'Seleziona le tue carte nella sezione Partita.';
    renderDashboard(); renderNotebook(); return;
  }
  $('status').className = 'panel muted'; $('status').textContent = keep ? 'Aggiorno la prossima mossa…' : 'Calcolo delle distribuzioni compatibili…';
  if (keep) $('dashboard').classList.add('updating'); else { renderDashboard(); renderNotebook(); }
  const fallback = () => setTimeout(() => {
    if (id !== revision) return;
    try { applyResult({ok: true, result: solve(game)}); } catch (e) { applyResult({ok: false, error: e.message, turn: e.turn, fixable: e.fixable, reasons: e.reasons}); }
  }, 20);
  try {
    const code = $('engine-code').textContent;
    worker = new Worker(URL.createObjectURL(new Blob([code + '\nonmessage=e=>{try{postMessage({ok:true,result:solve(e.data)})}catch(e){postMessage({ok:false,error:e.message,turn:e.turn,fixable:e.fixable,reasons:e.reasons})}}'], {type: 'text/javascript'})));
    worker.onmessage = e => { if (id !== revision) return; applyResult(e.data); worker.terminate(); worker = null; };
    worker.onerror = () => { if (id !== revision) return; worker.terminate(); worker = null; fallback(); };
    worker.postMessage(game);
  } catch (e) { fallback(); }
}
function applyResult(r) {
  $('status').className = 'panel ' + (r.ok ? 'muted' : 'error');
  if (!r.ok) {
    $('status').textContent = r.error;
    if (r.reasons?.length) {
      const why = document.createElement('div');
      why.className = 'why';
      why.innerHTML = `<b>Perché:</b><ul>${r.reasons.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` +
        (r.turn > 0 && game.turns[r.turn - 1] ? `<p class="tiny">Evento #${r.turn}: ${((t, {title, body, note}) => typeOf(t) === 'suggest' ? `${pl(t.ask)} chiede ${body} · ${note}` : `${title}: ${body}`)(game.turns[r.turn - 1], describe(game.turns[r.turn - 1]))}</p>` : '');
      $('status').append(why);
    }
    if (r.turn > 0 && game.turns[r.turn - 1]) {
      // If the turn cannot be remembered, deleting it is the same as a skipped turn: the deductions stay correct.
      const i = r.turn - 1, row = document.createElement('div');
      row.className = 'row'; row.style.marginTop = '8px';
      row.innerHTML = `<button type="button">Correggi evento #${r.turn}</button><button type="button" class="danger">Elimina evento #${r.turn}</button>
        <p class="muted tiny" style="flex-basis:100%">${r.fixable
          ? "Se non ricordi bene quel turno, eliminalo: l'app va avanti come se fosse stato saltato."
          : "Eliminarlo non basta: l'errore è anche in un turno precedente. Controlla lo Storico; eliminare un turno di cui non sei sicuro è sempre corretto, come se fosse stato saltato."}</p>`;
      const [fix, del] = row.querySelectorAll('button');
      fix.onclick = () => editTurn(i); del.onclick = () => deleteTurn(i);
      $('status').append(row);
    }
    result = null;
  } else {
    const wasCertain = result?.solutions?.length === 1 || lastCertain;
    result = r.result; lastCertain = result.solutions.length === 1;
    if (lastCertain && !wasCertain && tab !== 'dashboard') toast(`Soluzione certa: ${cardList(result.solutions[0].cards)} · <button type="button" class="link" onclick="show('dashboard');window.scrollTo(0,0)">Accusa</button>`, 8000);
    const extra = game.turns.length - suggestions().length;
    $('status').textContent = suggestions().length + ' ipotesi' + (extra ? ' e ' + extra + (extra === 1 ? ' altro indizio' : ' altri indizi') : '') + ' · ' + num(result.total) + ' distribuzioni valide' + (storageOK ? '' : ' · Salvataggio locale non disponibile');
  }
  renderDashboard(); renderNotebook(); renderHistory();
}

// ---------- Dashboard ----------
// Information in bits as something a player understands: combinations expected to remain after the answer.
const after = (r, gain) => r.solutions.length / Math.pow(2, gain);
const fmtCombos = c => (c < 1.5 ? '1' : c < 10 ? c.toLocaleString('it-IT', {maximumFractionDigits: 1}) : num(c));
function renderDashboard() {
  const d = $('dashboard');
  if (!result) { d.innerHTML = `<div class="panel"><h2>Il caso</h2><p class="muted">Il taccuino si aggiorna automaticamente dopo ogni ipotesi.</p><button onclick="show('setup')">Configura partita</button></div>`; return; }
  const r = result, den = r.totalW, deck = D();
  const known = deck.names.filter((_, c) => r.envCount[c] === r.total || r.ownCounts.some(x => x[c] === r.total)).length;
  let html = `<div class="grid"><div class="stat"><small>Carte certe</small><b>${known}/${deck.total}</b></div><div class="stat"><small>Soluzioni possibili</small><b>${r.solutions.length}</b></div></div>`;
  html += accuseAdvice(r, den);
  if (r.solutions.length > 1) html += rivalsPanel(r);
  html += '<div class="panel"><h2>Carte nella busta</h2><p class="muted tiny">' + (r.weighted ? 'Stime pesate dal comportamento; certezza basata sui vincoli.' : 'Probabilità esatte con distribuzioni compatibili equiprobabili.') + '</p>';
  for (let j = 0; j < 3; j++) {
    html += `<h3 class="gold" style="margin-top:15px">${['Colpevole', 'Arma', 'Stanza'][j]}</h3>`;
    const ids = deck.cats[j].map((_, i) => deck.offsets[j] + i).filter(c => r.envCount[c] > 0).sort((a, b) => r.envWeight[b] - r.envWeight[a]);
    for (const c of ids) {
      const p = r.envWeight[c] / den;
      html += `<div class="prob"><span class="${r.envCount[c] === r.total ? 'yes' : ''}">${label(c)}</span><b style="text-align:right">${pct(p)}</b><div class="bar"><span style="width:${100 * p}%"></span></div></div>`;
    }
  }
  html += '</div>';
  const replyModel = game.preferRepeats === false
    ? 'Chi risponde sceglie a caso tra le carte disponibili.'
    : 'Chi risponde tende a mostrarti di nuovo le stesse carte.';
  const rooms = deck.cats[2].map((_, i) => deck.offsets[2] + i);
  html += '<div class="panel"><h2>' + (r.solutions.length === 1 ? 'Se devi aspettare prima di accusare' : 'Prossima mossa') + '</h2><p class="muted tiny">Seleziona le stanze raggiungibili. Nessuna selezione = tutte le stanze.</p><div class="checkgrid">' +
    rooms.map(c => `<label><input type="checkbox" onchange="roomChange(${c},this.checked)" ${game.rooms.includes(c) ? 'checked' : ''}>${label(c)}</label>`).join('') +
    '</div>' + (r.solutions.length === 1 ? decoyAdvice(r) : focusPicker(r) + blockAdvice(r, den) + '<p class="muted tiny">' + (r.exactStrategy ? 'Tutte le distribuzioni considerate per le tue risposte' : 'Le tue risposte sono stimate su ' + num(r.sampleCount) + ' distribuzioni campionate') + '. Ipotesi sulle risposte · ' + replyModel + ' La probabilità di risolvere include tutti gli esiti che lasciano una sola soluzione, anche quando nessuno risponde.</p>');
  if (r.solutions.length > 1 && r.tieCount > 1 && !game.discreet) html += `<p class="notice tiny">${r.tieCount} ipotesi con guadagno informativo simile${r.exactStrategy ? '' : ' (le differenze sono sotto il margine di stima)'}. A parità di informazione si preferisce la domanda che ha più probabilità di risolvere il caso subito.</p>`;
  if (r.solutions.length > 1) for (const [i, s] of r.strategy.entries())
    html += `<div class="strategy"><small>${i === 0 ? 'MOSSA CONSIGLIATA' : s.tie ? 'Informazione simile' : 'Alternativa'}</small>${i === 0 ? cardRow(s.cards) : `<h3>${cardList(s.cards)}</h3>`}<div class="row spread tiny"><span>${focusLine(r, s)}${s.impact ? '' : leakLine(s)}${s.gain < 0.005 ? 'Non riduce le combinazioni' : `Da ${r.solutions.length} a circa ${fmtCombos(after(r, s.gain))} combinazioni`}</span><span>Probabilità di risolvere · ${r.exactStrategy ? '' : '≈'}${pct(s.resolve)}</span></div>${exposureDetails(s, r)}<button style="margin-top:7px" onclick="useMove(${s.cards.join(',')})">Usa ipotesi</button></div>`;
  html += '</div><div class="panel"><h2>Soluzioni più probabili</h2>' + r.solutions.slice(0, 10).map(s => `<div class="row spread turn"><span>${cardList(s.cards)}</span><b>${pct(s.weight / den)}</b></div>`).join('') + '</div>';
  const y = window.scrollY;
  d.innerHTML = html; d.classList.remove('updating');
  window.scrollTo(0, y);
}
// When to accuse: the chance that the most likely combination is right, with a plain-language verdict.
const ACCUSE_SAFE = 0.9, ACCUSE_RISKY = 0.6;
// The opponent closest to the solution, and whether he may be about to win.
function leadingRival(r) {
  const active = (r.rivals || []).filter(x => !x.eliminated && x.combos != null).sort((a, b) => a.combos - b.combos);
  const lead = active[0];
  return lead ? {...lead, danger: lead.know >= 0.5 || lead.combos <= 2, ahead: lead.combos < r.solutions.length} : null;
}
// Checklist before accusing: one line per condition, ticked when it holds.
function accuseChecks(r, lead) {
  const n = r.solutions.length, cats = [0, 1, 2].map(k => candidates(r, k));
  const item = (ok, text, warn = false) => `<li class="${ok ? 'ok' : warn ? 'warn' : 'todo'}">${text}</li>`;
  return `<ul class="checks">${item(n === 1, n === 1 ? 'C’è un’unica combinazione possibile' : `Restano ${num(n)} combinazioni possibili`)}
    ${['Colpevole', 'Arma', 'Stanza'].map((t, k) => item(cats[k] === 1, cats[k] === 1 ? `${t}: ${k ? 'certa' : 'certo'}` : `${t}: ${cats[k]} candidat${k ? 'e' : 'i'}`)).join('')}
    ${item(true, 'Nessuna contraddizione negli eventi')}
    ${lead ? item(!lead.danger, lead.danger ? `${pl(lead.player)} potrebbe saperla già` : 'Nessun avversario sembra vicino alla soluzione', lead.danger) : ''}</ul>`;
}
function accuseAdvice(r, den) {
  const [best, second] = r.solutions, p = best.weight / den, lead = leadingRival(r);
  if (r.solutions.length === 1)
    return `<div class="panel advice go"><div class="eyebrow">Accusa ora</div>${cardRow(best.cards)}${accuseChecks(r, lead)}${accuseHelp(best.cards, true)}</div>`;
  const who = lead ? pl(lead.player) : '';
  const [kind, eyebrow, text] = p >= ACCUSE_SAFE
    ? ['go', 'Puoi accusare', `Sbagli circa una volta su ${Math.max(2, Math.round(1 / (1 - p)))}. ` + (lead?.danger ? `${who} potrebbe già sapere la soluzione: non aspettare.` : 'Nessun avversario sembra vicino: un altro turno può darti la certezza.')]
    : p >= ACCUSE_RISKY
      ? (lead?.danger ? ['risky', 'Valuta di rischiare', `${who} potrebbe arrivarci prima di te. Un'accusa sbagliata ti elimina, ma aspettare può farti perdere.`]
        : ['risky', 'Rischioso', 'Nessun avversario sembra vicino: meglio un altro turno, perché un\'accusa sbagliata ti elimina.'])
      : ['wait', 'Continua a indagare', 'Troppa incertezza: un\'accusa ora sarebbe quasi una scommessa.' + (lead?.danger ? ` Attenzione: ${who} potrebbe essere vicino.` : '')];
  return `<div class="panel advice ${kind}"><div class="row spread nowrap"><div class="eyebrow">${eyebrow}</div><b class="big">${pct(p)}</b></div>
    <h3>${cardList(best.cards)}</h3><div class="bar"><span style="width:${100 * p}%"></span></div>
    <p class="tiny">${text}</p>${accuseChecks(r, lead)}<p class="muted tiny">Seconda ipotesi: ${cardList(second.cards)} · ${pct(second.weight / den)}${r.weighted ? ' · stime pesate' : ''}</p>${kind === 'wait' ? '' : accuseHelp(best.cards, false)}</div>`;
}
// How many envelopes each player can still not exclude: me exactly, opponents estimated from their point of view.
function rivalsPanel(r) {
  if (!r.rivals?.length) return '';
  const start = Math.log2(D().sizes.reduce((a, b) => a * b, 1));
  const closeness = combos => Math.max(0, Math.min(1, 1 - Math.log2(Math.max(1, combos)) / start));
  const rows = [{player: game.me, combos: r.solutions.length, me: true}, ...r.rivals].sort((a, b) => (a.eliminated - b.eliminated) || a.combos - b.combos);
  const tag = x => x.me ? '<span class="tag">tu</span>' : x.eliminated ? '<span class="tag">eliminato</span>'
    : x.know >= 0.5 || x.combos < 1.5 ? '<span class="tag hot">sa la soluzione?</span>'
    : x.combos <= 3 ? '<span class="tag hot">vicino</span>' : x.combos < r.solutions.length ? '<span class="tag warm">più avanti di te</span>' : '';
  return `<div class="panel"><h2>Chi è più vicino</h2><p class="muted tiny">Combinazioni ancora possibili per ciascuno. Per gli avversari è una stima: rifaccio il calcolo dal loro punto di vista, con le carte che hanno visto.</p>
    ${rows.map(x => `<div class="prob rival${x.eliminated ? ' out' : ''}"><span>${pl(x.player)} ${tag(x)}</span><b style="text-align:right">${x.eliminated ? '—' : (x.me ? '' : '≈') + fmtCombos(x.combos)}</b><div class="bar"><span style="width:${x.eliminated ? 0 : 100 * closeness(x.combos)}%"></span></div></div>`).join('')}</div>`;
}
// Classic board: approximate room centres (columns, rows of the 24×25 board) and secret passages.
const BOARD = {
  pos: {'Cucina': [3, 4], 'Sala da ballo': [12, 5], 'Serra': [21, 3], 'Sala da pranzo': [4, 12], 'Sala da biliardo': [21, 10],
    'Biblioteca': [20, 16], 'Salotto': [3, 21], 'Ingresso': [12, 21], 'Studio': [21, 22]},
  passages: [['Cucina', 'Studio'], ['Salotto', 'Serra']],
};
// Steps between two rooms on the classic board (a secret passage costs one turn ≈ 7 steps); null for other boards.
function roomDistance(a, b) {
  const P = BOARD.pos;
  if (!P[a] || !P[b]) return null;
  const walk = (x, y) => Math.abs(P[x][0] - P[y][0]) + Math.abs(P[x][1] - P[y][1]);
  let d = walk(a, b);
  for (const [x, y] of BOARD.passages) for (const [u, v] of [[x, y], [y, x]]) if (u === a) d = Math.min(d, 7 + walk(v, b));
  return a === b ? 0 : d;
}
// Naming a suspect moves that pawn into my room. When an opponent is close to the solution, naming his character
// from a room far from the likely crime room keeps him from checking it there.
const BLOCK_ROOM_MAX = 0.05;
function blockAdvice(r, den) {
  if (r.solutions.length === 1 || !r.moves) return '';
  const lead = leadingRival(r);
  if (!lead || !(lead.danger || lead.combos <= 3 || lead.ahead)) return '';
  const deck = D(), suspect = game.pieces?.[lead.player] ?? -1;
  if (suspect < 0) return '';
  const roomP = c => r.envWeight[c] / den;
  const allRooms = deck.cats[2].map((_, i) => deck.offsets[2] + i);
  const target = allRooms.reduce((a, b) => (roomP(b) > roomP(a) ? b : a));
  const known = roomP(target) >= 0.8;
  // Expected distance from the crime room, weighted by how likely each room is; null when the board is not the classic one.
  const expDist = c => { let d = 0; for (const t of allRooms) { const x = roomDistance(cardName(c), cardName(t)); if (x == null) return null; d += roomP(t) * x; } return d; };
  const options = r.moves.filter(m => m.cards[0] === suspect && roomP(m.cards[2]) <= BLOCK_ROOM_MAX)
    .map(m => ({...m, dist: expDist(m.cards[2])}));
  const who = pl(lead.player);
  const head = `<div class="strategy block"><small>ALLONTANA ${esc(playerName(lead.player)).toUpperCase()}</small>`;
  if (!options.length) return head + `<p class="tiny">${who} è vicino alla soluzione, ma tra le stanze selezionate non ce n'è una sicuramente sbagliata dove portarlo.</p></div>`;
  // Far from the likely crime room first (when the board is known), then the most informative.
  options.sort((a, b) => (a.dist != null && b.dist != null ? Math.round(b.dist) - Math.round(a.dist) : 0) || b.gain - a.gain);
  const m = options[0], recommended = r.strategy[0].gain, loss = recommended - m.gain, room = label(m.cards[2]);
  const crime = `${label(target)}${roomP(target) > 0.999 ? '' : ', ' + pct(roomP(target))}`;
  const many = game.rooms.length > 1 && options.length > 1 ? ' tra quelle selezionate' : '';
  const where = m.dist != null
    ? (known ? `la più lontana dalla stanza del delitto (${crime})${many}` : `la più lontana dalle stanze più probabili del delitto${many}`)
    : (known ? `lontano dalla stanza del delitto (${crime})` : 'una stanza che non è quella del delitto');
  const cost = Math.abs(loss) < 0.01 ? 'Ti fa scoprire quanto la mossa consigliata.'
    : `Dopo la risposta ti restano in media circa ${fmtCombos(after(r, m.gain))} combinazioni, contro ${fmtCombos(after(r, recommended))} con la mossa consigliata.`;
  const pick = game.rooms.length ? '' : '<p class="muted tiny">Seleziona le stanze raggiungibili per sapere da dove farlo.</p>';
  return head + `<h3>${cardList(m.cards)}</h3>
    <p class="tiny">Nominando ${who}, la sua pedina viene spostata nella tua stanza: ${room}, ${where}. Al suo turno dovrà fare l'ipotesi da lì o camminare per tornare indietro.</p>
    <p class="muted tiny">${cost} ${lead.know >= 0.5
      ? `Attenzione: ${esc(playerName(lead.player))} probabilmente sa già la soluzione e può accusare da qualunque stanza; spostarlo serve solo se nella vostra edizione si accusa dalla stanza del delitto.`
      : `Serve finché a ${esc(playerName(lead.player))} manca qualcosa: chi conosce già la soluzione può accusare da qualunque stanza.`}</p>${pick}
    <button style="margin-top:7px" onclick="useMove(${m.cards.join(',')})">Usa ipotesi</button></div>`;
}
// ---------- Accusation, end of game, archive ----------
function accuseHelp(cards, certain) {
  return `<details class="howto"${certain ? ' open' : ''}><summary>Come fare l'accusa</summary><ol class="tiny">
    <li>Al tuo turno, anche dopo aver fatto un'ipotesi, dichiara l'accusa: <b>${cardList(cards)}</b>. Nelle regole classiche puoi accusare da qualunque stanza; alcune edizioni chiedono di trovarsi in una stanza precisa. Nelle versioni digitali c'è il pulsante dell'accusa.</li>
    <li>Guarda in segreto le tre carte della busta.</li>
    <li>Se sono quelle, hai vinto: mostrale a tutti. Se è sbagliata rimettile senza mostrarle: sei eliminato, ma continui a mostrare le tue carte quando te le chiedono.</li>
  </ol><div class="row"><button type="button" class="primary" onclick="finishGame('won')">Era giusta: ho vinto</button><button type="button" onclick="finishGame('wrong')">Era sbagliata</button></div></details>`;
}
const ARCHIVE_KEY = 'deducto-archive';
const loadArchive = () => { try { return JSON.parse(localStorage.getItem(ARCHIVE_KEY)) || []; } catch (e) { return []; } };
const saveArchive = a => { try { localStorage.setItem(ARCHIVE_KEY, JSON.stringify(a)); return true; } catch (e) { return false; } };
// End of game: true solution, winner, kind of opponents. 'won' / 'wrong' come from my accusation; null from the Partita tab.
function finishGame(outcome = null) {
  const deck = D(), N = game.players.length, sols = result?.solutions || [];
  const accused = sols[0]?.cards || null;
  const f = {
    solution: (outcome === 'wrong' ? sols[1]?.cards : sols[0]?.cards)?.slice() || [deck.offsets[0], deck.offsets[1], deck.offsets[2]],
    winner: outcome === 'won' ? game.me : -1, opponents: game.opponents || 'bot',
  };
  const d = $('dialog');
  const chip = (k, v, html, on) => `<button type="button" class="chip${on ? ' active' : ''}" data-f="${k}" data-v="${v}">${html}</button>`;
  const draw = () => {
    const title = outcome === 'won' ? 'Hai vinto!' : outcome === 'wrong' ? 'Accusa sbagliata' : 'Fine partita';
    const intro = outcome === 'won' ? 'Salva la partita nell’archivio: servirà per controllare e migliorare le previsioni.'
      : outcome === 'wrong' ? `Hai accusato ${cardList(accused)}. Indica la soluzione che hai visto nella busta.`
      : 'Indica la soluzione e chi ha vinto, poi salva la partita nell’archivio.';
    const winners = outcome === 'won' ? '' : `<label>Chi ha vinto</label><div class="chips grid3">${game.players.map((_, p) => p === game.me && outcome === 'wrong' ? '' : chip('winner', p, pl(p), f.winner === p)).join('')}${chip('winner', -1, 'Nessuno / non so', f.winner === -1)}</div>`;
    d.innerHTML = `<form method="dialog"><h2>${title}</h2><p class="msg">${intro}</p>
      ${deck.cats.map((cat, j) => `<label>${CATEGORY_SINGULAR[j]} nella busta</label><div class="chips grid3">${cat.map((n, i) => { const c = deck.offsets[j] + i; return chip('s' + j, c, label(c), f.solution[j] === c); }).join('')}</div>`).join('')}
      ${winners}
      <label>Avversari</label><div class="chips grid3">${[['bot', 'Bot'], ['persone', 'Persone'], ['misti', 'Misti']].map(([v, t]) => chip('opp', v, t, f.opponents === v)).join('')}</div>
      <p class="muted tiny" id="finishWarn"></p>
      <div class="row actions"><button value="no">Annulla</button><button value="yes" class="primary">Salva partita</button></div></form>`;
    const sol = f.solution.join(), okSol = !sols.length || sols.some(x => x.cards.join() === sol);
    $('finishWarn').textContent = outcome === 'wrong' && accused && accused.join() === sol ? 'La soluzione deve essere diversa da quella che hai accusato.'
      : okSol ? '' : 'Attenzione: questa soluzione non è compatibile con gli eventi registrati, quindi qualche turno è sbagliato. Puoi salvarla comunque.';
    d.querySelectorAll('[data-f]').forEach(b => b.onclick = () => {
      const k = b.dataset.f, v = b.dataset.v;
      if (k === 'winner') f.winner = +v; else if (k === 'opp') f.opponents = v; else f.solution[+k[1]] = +v;
      draw();
    });
  };
  draw();
  d.returnValue = '';
  d.onclose = async () => {
    if (d.returnValue !== 'yes') return;
    if (outcome === 'wrong' && accused && accused.join() === f.solution.join()) return notify('La soluzione deve essere diversa da quella che hai accusato.', 'Soluzione non valida');
    const turns = outcome === 'wrong' && accused ? [...game.turns, {type: 'accuse', ask: game.me, cards: accused.slice()}] : game.turns;
    const {players, pieces, me, counts, own, deck: dk} = game;
    const entry = {date: new Date().toISOString(), players, pieces, me, counts, own, deck: dk, turns, solution: f.solution, winner: f.winner,
      myAccusation: outcome ? {cards: accused, correct: outcome === 'won'} : null, opponents: f.opponents,
      consistent: !sols.length || sols.some(x => x.cards.join() === f.solution.join())};
    const archive = loadArchive(); archive.push(entry);
    game.opponents = f.opponents; save();
    if (!saveArchive(archive)) return notify('Non è stato possibile salvare l’archivio su questo dispositivo.', 'Archivio non disponibile');
    if (await ask(`Partita salvata (${archive.length} nell’archivio). Vuoi iniziarne una nuova con gli stessi giocatori?`, {title: 'Partita salvata', ok: 'Nuova partita', cancel: 'Non ora'}))
      newGame();
    else if (tab === 'setup') renderSetup();
  };
  d.showModal();
}
function newGame() { game = {...game, turns: [], own: [], rooms: []}; setupDraft = null; setupStep = 'players'; recordDraft = null; edit = -1; calculate(); show('setup'); window.scrollTo(0, 0); }
function archivePanel() {
  const a = loadArchive(), name = (g, p) => (p >= 0 ? g.players[p] : 'nessuno');
  const names = g => [...g.deck.suspects, ...g.deck.weapons, ...g.deck.rooms];
  return `<div class="panel"><h2>Partite giocate (${a.length})</h2><p class="muted tiny">Salvate solo su questo dispositivo. Esportale per tenerne una copia o per analizzarle.</p>
    ${a.slice(-8).reverse().map(g => `<div class="turn tiny"><b>${new Date(g.date).toLocaleDateString('it-IT')}</b> · vince ${esc(name(g, g.winner))} · ${g.solution.map(c => esc(names(g)[c])).join(' · ')} · ${g.turns.length} eventi${g.consistent ? '' : ' · <span class="gold">incoerente</span>'}</div>`).join('') || '<p class="muted tiny">Nessuna partita salvata.</p>'}
    <div class="row" style="margin-top:8px"><button type="button" onclick="finishGame()">Registra fine partita</button><button type="button" onclick="exportArchive()" ${a.length ? '' : 'disabled'}>Esporta archivio</button><button type="button" class="danger" onclick="clearArchive()" ${a.length ? '' : 'disabled'}>Svuota</button></div></div>`;
}
function exportArchive() {
  const blob = new Blob([JSON.stringify(loadArchive(), null, 2)], {type: 'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'deducto-archivio.json'; a.click(); URL.revokeObjectURL(a.href);
}
async function clearArchive() {
  if (!await ask(`Le ${loadArchive().length} partite salvate verranno cancellate da questo dispositivo. Esportale prima se vuoi tenerle.`, {title: 'Svuotare l’archivio?', ok: 'Svuota', danger: true})) return;
  saveArchive([]); renderSetup();
}
// When the solution is certain but the accusation must wait: suggestions that teach the others nothing about the envelope.
function decoyAdvice(r) {
  const deck = D(), env = r.solutions[0].cards, mine = c => game.own.includes(c);
  const maybeEnv = c => r.envCount[c] > 0;
  const held = c => r.ownCounts.some((row, q) => q !== game.me && row[c] === r.total);
  const all = j => deck.cats[j].map((_, i) => deck.offsets[j] + i);
  const rooms = game.rooms.length ? game.rooms : all(2);
  const best = list => list.filter(c => !maybeEnv(c)).sort((a, b) => (mine(b) - mine(a)) || (held(b) - held(a)))[0];
  const note = '<p class="notice tiny">Se puoi accusare in questo turno, accusa. Queste ipotesi servono solo se devi aspettare, per esempio perché devi ancora raggiungere una stanza: non nominano mai le carte della soluzione, così chi ascolta non impara niente sulla busta.</p>';
  const pick = game.rooms.length ? '' : '<p class="muted tiny">Seleziona le stanze raggiungibili: nell’ipotesi la stanza è quella in cui ti trovi.</p>';
  const room = best(rooms);
  if (room == null) return note + `<p class="tiny">Tra le stanze selezionate c'è solo ${label(env[2])}, la stanza del delitto: un'ipotesi lì senza risposta la tradirebbe. Accusa subito o spostati in un'altra stanza.</p>`;
  const card = (cards, title, text) => `<div class="strategy"><small>${title}</small><h3>${cardList(cards)}</h3><p class="tiny">${text}</p><button style="margin-top:7px" onclick="useMove(${cards.join(',')})">Usa ipotesi</button></div>`;
  const bluff = [best(all(0)), best(all(1)), room];
  const n = bluff.filter(mine).length;
  let html = note + pick + card(bluff, 'DEPISTAGGIO · BLUFF', n === 3
    ? 'Sono tutte carte tue: nessuno potrà rispondere. Chi non conosce la tua mano può pensare che siano nella busta.'
    : n ? `${n === 1 ? 'Una carta è tua' : 'Due carte sono tue'}: risponderà solo chi ha le altre, e la busta resta un segreto. Chi non conosce la tua mano può pensare che le tue carte siano nella busta.`
      : 'Nessuna di queste carte è nella busta: chi risponde non rivela niente di utile agli altri.');
  const lead = leadingRival(r), sus = lead ? game.pieces?.[lead.player] ?? -1 : -1;
  if (sus >= 0 && !maybeEnv(sus)) {
    const far = rooms.filter(c => !maybeEnv(c)).map(c => ({c, d: roomDistance(cardName(c), cardName(env[2])) ?? 0})).sort((a, b) => b.d - a.d)[0].c;
    const move = [sus, bluff[1], far];
    if (move.join() !== bluff.join()) html += card(move, `DEPISTAGGIO · ALLONTANA ${esc(playerName(lead.player)).toUpperCase()}`,
      `${pl(lead.player)} è l'avversario più vicino alla soluzione: nominandolo, la sua pedina finisce in ${label(far)}, lontano da ${label(env[2])}. Nessuna carta della soluzione viene nominata.`);
  }
  return html;
}
// What to find first: the whole solution (default) or one category. The room often matters most on a board:
// suggestions can only name the room you are in, so knowing it early saves walking.
const FOCUS = [[null, 'Tutto'], [2, 'Stanza'], [1, 'Arma'], [0, 'Colpevole']];
const FOCUS_HINT = {
  null: 'Massimizza l’informazione su tutta la soluzione.',
  2: 'Scopri prima la stanza: le ipotesi si fanno solo dalla stanza in cui sei, quindi saperla presto ti fa smettere di girare per la plancia.',
  1: 'Scopri prima l’arma: puoi nominarla da qualunque stanza.',
  0: 'Scopri prima il colpevole: puoi nominarlo da qualunque stanza, e nominare un personaggio sposta anche la sua pedina.',
};
// How many candidates are left in a category, and how many after a move on average.
const candidates = (r, k) => { const d = D(); return d.cats[k].filter((_, i) => r.envCount[d.offsets[k] + i] > 0).length; };
// All rivals see who answered, but they started with different private information.
function exposureDetails(move, r) {
  if (!move.impact?.length) return '';
  const runs = r.rivals.find(x => x.player === move.impact[0].player).runs;
  const bits = n => n.toLocaleString('it-IT', {minimumFractionDigits: 2, maximumFractionDigits: 2});
  const risk = move.risk > 0 ? '≈ ' + pct(move.risk) : 'nessun caso osservato';
  return `<details class="howto"><summary>Rischio che un rivale risolva prima di te · ${risk}</summary>
    <p class="tiny">Stima su ${runs} scenari in cui simuliamo la tua domanda. Il rischio è che un rivale scopra la soluzione grazie alla risposta pubblica mentre tu resti nel dubbio. Alcuni casi possono sfuggire alla simulazione.</p>
    <p class="tiny">Quanto scopre ciascuno, in bit. Un valore più alto indica che riveli di più. Il rivale più vicino è in cima.</p>
    ${move.impact.map(x => `<div class="turn tiny"><b>${pl(x.player)}</b><br>Colpevole ${bits(x.gains[0])} · Arma ${bits(x.gains[1])} · Stanza ${bits(x.gains[2])}</div>`).join('')}
  </details>`;
}

function focusPicker(r) {
  const f = [0, 1, 2].includes(game.focus) ? game.focus : null;
  const settled = f != null && candidates(r, f) === 1;
  return `<label>Cosa scoprire prima</label><div class="seg seg4">${FOCUS.map(([v, t]) => `<button type="button" class="${f === v ? 'active' : ''}" onclick="setFocus(${v})">${t}</button>`).join('')}</div>
    <label><input type="checkbox" onchange="setDiscreet(this.checked)" ${game.discreet ? 'checked' : ''}> Proteggi gli indizi</label>
    ${game.discreet ? '<p class="tiny muted">Il motore valuta cosa scopre ciascun avversario e dà più peso a chi è vicino alla soluzione.' + (f === 2 ? ' Con Stanza cerca di tenere nascosti anche il colpevole e l’arma.' : '') + '</p>' : ''}
    ${settled && f === 2 ? roomFoundTip(r) : ''}
    <p class="muted tiny">${settled ? `${['Il colpevole', 'L’arma', 'La stanza'][f]} è già ${f === 1 || f === 2 ? 'certa' : 'certo'}: le mosse puntano a tutta la soluzione.` : f == null && game.discreet ? 'Considera l’intera soluzione.' : FOCUS_HINT[f]}${f != null && !settled && !game.discreet ? ` Tra le mosse entro il 10% dalla migliore, l’app privilegia la probabilità di risolvere subito. A parità, sceglie quella che al tavolo rivela meno ${['sul colpevole', 'sull’arma', 'sulla stanza'][f]} (chi risponde lo vedono tutti). Il segnale più forte è un’ipotesi a cui nessuno risponde: per evitarla l’app preferisce un <b>tappo</b>, una carta che sai in mano a un avversario, così qualcuno risponde sempre.` : ''}</p>`;
}
// Room known: ask from a room that is one of my cards, so nobody can show it and every answer is about the rest.
function roomFoundTip(r) {
  const d = D(), rooms = d.cats[2].map((_, i) => d.offsets[2] + i), crime = rooms.find(c => r.envCount[c] === r.total);
  const mine = rooms.filter(c => game.own.includes(c));
  return `<p class="notice tiny"><b>Stanza trovata: ${label(crime)}.</b> ${mine.length
    ? `Ora fai le ipotesi da ${mine.map(label).join(' o ')}: ${mine.length > 1 ? 'sono carte tue' : 'è una tua carta'}, nessuno può mostrarla, quindi ogni risposta riguarda arma o colpevole e gli altri non capiscono che la stanza ti è già nota.`
    : 'Non hai carte stanza: fai le ipotesi da una stanza qualunque tranne quella del delitto, così chi ascolta non la scopre.'}</p>`;
}
function focusLine(r, s) {
  const f = r.focus;
  if (f == null || candidates(r, f) === 1) return '';
  const n = candidates(r, f), left = n / Math.pow(2, s.gains[f]);
  const disc = s.plug ? ` · tappo: ${label(s.plug.card)} (ce l’ha ${esc(game.players[s.plug.player])}), qualcuno risponde di sicuro`
    : s.mine ? ` · ${s.mine === 1 ? '1 carta tua' : s.mine + ' carte tue'}` : '';
  const silent = !s.plug && s.noAnswer >= 0.005 ? ` · ${pct(s.noAnswer)} che nessuno risponda (lo vedono tutti)` : '';
  return `${['Colpevoli', 'Armi', 'Stanze'][f]}: ${s.gains[f] < 0.005 ? 'nessun aiuto' : `da ${n} a circa ${fmtCombos(left)}`}${disc}${silent} · `;
}
// What the table learns from who answers: everyone sees it, so it helps the others too.
// With a target, what the table learns about that category (the room, say); otherwise about the whole solution.
const leakLine = s => {
  const v = s.hide ?? s.leak, what = s.hide == null ? '' : ` ${['sul colpevole', 'sull’arma', 'sulla stanza'][game.focus]}`;
  const [lo, hi] = s.hide == null ? [0.5, 1] : [0.25, 0.6];
  return v == null ? '' : `al tavolo rivela ${v < lo ? 'poco' : v < hi ? 'abbastanza' : 'molto'}${what} · `;
};
function setDiscreet(v) { game.discreet = v; calculate(true); }
function setFocus(v) { game.focus = v; calculate(true); }
function roomChange(c, v) { game.rooms = v ? [...new Set([...game.rooms, c])] : game.rooms.filter(x => x !== c); calculate(true); }

// ---------- Events: suggestions, wrong accusations, cards seen ----------
// typeOf comes from engine.js.
const suggestions = () => game.turns.filter(t => typeOf(t) === 'suggest');
function describe(t, html = true) {
  const P = html ? pl : p => playerName(p), C = html ? cardList : cs => cs.map(cardName).join(' · '), L = html ? label : cardName;
  if (typeOf(t) === 'accuse') return {title: 'Accusa sbagliata · ' + P(t.ask), body: C(t.cards), note: 'Combinazione esclusa dalla busta'};
  if (typeOf(t) === 'seen') return {title: 'Carta vista · ' + P(t.reply), body: L(t.card), note: 'Carta certa in mano'};
  return {title: P(t.ask), body: C(t.cards), note: 'Risposta: ' + P(t.reply) + (t.card != null ? ' · ' + L(t.card) : '')};
}

// ---------- Recording a turn ----------
// From a suggested move: the cards are set, so the form opens on "who answers".
function useMove(a, b, c) { recordDraft = {type: 'suggest', ask: game.me, reply: -1, cards: [a, b, c], card: null}; edit = -1; focusReply = true; show('record'); }
let focusReply = false, toastTimer = 0, lastCertain = false;
function toast(msg, ms = 3500) {
  const e = $('toast'); e.innerHTML = msg; e.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => e.classList.remove('on'), ms);
}
// Last distinct combinations asked, most recent first.
function recentCombos(n = 4) {
  const seen = new Set(), out = [];
  for (let i = game.turns.length - 1; i >= 0 && out.length < n; i--) {
    const t = game.turns[i];
    if (!t.cards || seen.has(t.cards.join())) continue;
    seen.add(t.cards.join()); out.push(t.cards);
  }
  return out;
}
function defaultRecord() {
  const last = suggestions().at(-1), o = D().offsets;
  return {type: 'suggest', ask: last ? (last.ask + 1) % game.players.length : game.me, reply: -1, cards: [o[0], o[1], o[2]], card: null};
}
function renderRecord() {
  const t = recordDraft || defaultRecord(); recordDraft = t;
  t.type = typeOf(t);
  // A seen card has no combination: give it one, used if the type is switched.
  if (!Array.isArray(t.cards)) t.cards = defaultRecord().cards;
  if (t.ask == null) t.ask = defaultRecord().ask;
  const d = $('record'), N = game.players.length, deck = D();
  const chip = (k, v, text, on, color, card = k[0] === 'c' || k === 'seen') => { const pic = card ? art(text, 'thumb') : ''; return `<button type="button" class="chip${on ? ' active' : ''}${pic ? ' pic' : ''}" data-k="${k}" data-v="${v}" aria-pressed="${on}">${pic || (color ? dot(text) : icon(text))}<span>${esc(text)}</span></button>`; };
  const playerChips = (k, list, sel) => list.map(i => chip(k, i, playerName(i), i === sel, true)).join('');
  const cardChips = (j, k, sel, skip = () => false) => deck.cats[j].map((_, i) => { const c = deck.offsets[j] + i; return skip(c) ? '' : chip(k, c, cardName(c), sel === c, j === 0); }).join('');
  const recent = recentCombos().filter(cs => cs.join() !== t.cards.join());
  const recentHtml = recent.length ? `<label>Ripeti una combinazione recente</label><div class="chips">${recent.map(cs => `<button type="button" class="chip recent" data-combo="${cs.join(',')}">${cardList(cs)}</button>`).join('')}</div>` : '';
  const kinds = [['suggest', 'Ipotesi'], ['accuse', 'Accusa sbagliata'], ['seen', 'Carta vista']];
  let body = '', ready = true;
  if (t.type === 'suggest') {
    if (t.reply === t.ask) t.reply = -1;
    const order = Array.from({length: N - 1}, (_, k) => (t.ask + k + 1) % N);
    const choices = t.reply < 0 ? [] : t.reply === game.me ? t.cards.filter(c => game.own.includes(c)) : t.cards.filter(c => !game.own.includes(c));
    const mustKnow = t.reply >= 0 && (t.ask === game.me || t.reply === game.me);
    if (t.card != null && !choices.includes(t.card)) t.card = null;
    if (mustKnow && t.card == null && choices.length === 1) t.card = choices[0];
    const skips = []; for (const p of order) { if (p === t.reply) break; skips.push(pl(p)); }
    let shownHtml = '';
    const tip = t.reply === game.me ? showAdvice(t.ask, choices, edit) : null;
    if (t.reply >= 0) shownHtml = `<label>Carta mostrata${mustKnow ? '' : ' (se conosciuta)'}</label>${tip ? `<p class="notice tiny">Consiglio: mostra <b>${label(tip.card)}</b>. ${tip.why}</p>` : ''}<div class="chips">${mustKnow ? '' : chip('card', -1, 'Sconosciuta', t.card == null)}${choices.map(c => chip('card', c, (tip?.card === c ? '★ ' : '') + cardName(c), t.card === c, deck.catOf(c) === 0)).join('')}</div><p class="muted tiny">${!choices.length ? 'Nessuna carta compatibile: controlla chi ha risposto.' : mustKnow ? (t.reply === game.me ? 'Indica la carta che hai mostrato.' : 'Hai visto la carta: selezionala.') : 'Se non hai visto la carta, lascia “Sconosciuta”.'}</p>`;
    ready = !(mustKnow && t.card == null);
    // Impossible answers caught before recording: I pass while holding an asked card; a reply nobody can give.
    const mine = t.cards.filter(c => game.own.includes(c));
    const iPass = t.ask !== game.me && mine.length && skips.length && order.slice(0, order.indexOf(t.reply) < 0 ? order.length : order.indexOf(t.reply)).includes(game.me);
    let problem = '';
    if (iPass) problem = `Hai ${mine.map(label).join(', ')}: nell'ordine di gioco rispondi tu ${t.reply < 0 ? 'e non “Nessuno”' : 'prima di ' + pl(t.reply)}. Seleziona te come primo che risponde.`;
    else if (t.reply >= 0 && !choices.length) problem = t.reply === game.me ? 'Non hai nessuna delle carte chieste: non puoi essere tu a rispondere.' : `Le carte chieste sono tutte tue: ${pl(t.reply)} non può rispondere.`;
    if (problem) { ready = false; shownHtml = `<p class="notice tiny error-note">${problem}</p>` + shownHtml; }
    body = `<label>Chi formula l'ipotesi?</label><div class="chips grid3">${playerChips('ask', game.players.map((_, i) => i), t.ask)}</div>
      ${recentHtml}
      ${deck.cats.map((_, j) => `<label>${CATEGORY_SINGULAR[j]}</label><div class="chips grid3">${cardChips(j, 'c' + j, t.cards[j])}</div>`).join('')}
      <label id="replyLabel">Primo giocatore che risponde</label><div class="chips grid3">${playerChips('reply', order, t.reply)}${chip('reply', -1, 'Nessuno', t.reply === -1)}</div>
      <p class="muted tiny">Non rispondono: ${skips.join(', ') || 'nessuno'}</p>${shownHtml}`;
  } else if (t.type === 'accuse') {
    body = `<p class="notice tiny">Un giocatore ha accusato e ha sbagliato: quella combinazione non è nella busta.</p>
      <label>Chi ha accusato?</label><div class="chips grid3">${playerChips('ask', game.players.map((_, i) => i), t.ask)}</div>
      ${recentHtml}
      ${deck.cats.map((_, j) => `<label>${CATEGORY_SINGULAR[j]}</label><div class="chips grid3">${cardChips(j, 'c' + j, t.cards[j])}</div>`).join('')}`;
  } else {
    const opponents = game.players.map((_, i) => i).filter(i => i !== game.me);
    if (!opponents.includes(t.reply)) t.reply = opponents[0];
    // Several cards of the same player can be recorded at once: one event per card.
    t.seen = (t.seen || (t.card != null ? [t.card] : [])).filter(c => !game.own.includes(c));
    ready = t.seen.length > 0;
    const seenChips = j => deck.cats[j].map((_, i) => { const c = deck.offsets[j] + i; return game.own.includes(c) ? '' : chip('seen', c, cardName(c), t.seen.includes(c), j === 0); }).join('');
    body = `<p class="notice tiny">Hai visto per caso carte di un avversario (mano scoperta, carta caduta…): da ora sono certe. Puoi selezionarne più di una.</p>
      <label>Di chi sono le carte?</label><div class="chips grid3">${playerChips('reply', opponents, t.reply)}</div>
      ${deck.cats.map((_, j) => `<label>${CATEGORY_SINGULAR[j]}</label><div class="chips grid3">${seenChips(j)}</div>`).join('')}
      <p class="muted tiny">${t.seen.length ? 'Selezionate: ' + t.seen.length + (t.seen.length > 1 ? ' carte, registrate come eventi separati.' : ' carta.') : 'Tocca le carte che hai visto.'}</p>`;
  }
  const y = window.scrollY;
  d.innerHTML = `<div class="panel"><h2>${edit >= 0 ? 'Modifica evento #' + (edit + 1) : 'Registra'}</h2>
    <div class="seg" role="tablist">${kinds.map(([v, s]) => `<button type="button" role="tab" data-type="${v}" class="${t.type === v ? 'active' : ''}" aria-selected="${t.type === v}">${s}</button>`).join('')}</div>
    ${body}
</div>`;
  window.scrollTo(0, y);
  // The bottom bar replaces the global one on this tab: what will be recorded, and a single button to record it.
  const who = p => (p >= 0 ? pl(p) : 'nessuno');
  const summary = t.type === 'accuse' ? `${pl(t.ask)} accusa ${cardList(t.cards)}`
    : t.type === 'seen' ? `${pl(t.reply)} ha ${t.seen.length ? cardList([...t.seen].sort((a, b) => a - b)) : 'tocca le carte viste'}`
    : `${pl(t.ask)} chiede ${cardList(t.cards)} → ${t.reply < 0 ? 'nessuno risponde' : 'risponde ' + who(t.reply) + (t.card != null ? ' (' + label(t.card) + ')' : '')}`;
  $('recordFoot').innerHTML = `<div class="sum tiny">${summary}</div><div class="row nowrap"><button class="primary" id="submitTurn" ${ready ? '' : 'disabled'}>${edit >= 0 ? 'Salva modifica' : 'Registra'}</button>${edit >= 0 ? '<button id="deleteTurn" class="danger">Elimina</button>' : ''}<button id="cancelTurn">Annulla</button></div>`;
  $('cancelTurn').onclick = cancelRecord;
  if ($('deleteTurn')) $('deleteTurn').onclick = () => deleteTurn(edit);
  if (focusReply) { focusReply = false; $('replyLabel')?.scrollIntoView({block: 'start'}); window.scrollBy(0, -70); }
  d.querySelectorAll('[data-combo]').forEach(b => b.onclick = () => { t.cards = b.dataset.combo.split(',').map(Number); t.card = null; renderRecord(); });
  d.querySelectorAll('[data-type]').forEach(b => b.onclick = () => { t.type = b.dataset.type; t.card = null; t.seen = null; renderRecord(); });
  d.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
    const k = b.dataset.k, v = +b.dataset.v;
    if (k === 'ask') { t.ask = v; if (t.type === 'suggest') t.card = null; } else if (k === 'reply') { t.reply = v; if (t.type === 'suggest') t.card = null; } else if (k === 'card') t.card = v < 0 ? null : v; else if (k === 'seen') t.seen = t.seen.includes(v) ? t.seen.filter(x => x !== v) : [...t.seen, v]; else t.cards[+k[1]] = v;
    renderRecord();
  });
  $('submitTurn').onclick = () => {
    const events = t.type === 'accuse' ? [{type: 'accuse', ask: t.ask, cards: t.cards.slice()}]
      : t.type === 'seen' ? [...t.seen].sort((a, b) => a - b).map(card => ({type: 'seen', reply: t.reply, card}))
      : [{ask: t.ask, reply: t.reply, cards: t.cards.slice(), card: t.reply < 0 ? null : t.card}];
    const editing = edit >= 0;
    if (editing) game.turns.splice(edit, 1, ...events); else game.turns.push(...events);
    edit = -1; recordDraft = null; calculate();
    // A new suggestion by an opponent: stay here, ready for the next player. On my turn, show the recommended move.
    const next = (t.ask + 1) % N;
    if (!editing && t.type === 'suggest' && next !== game.me) {
      show('record'); window.scrollTo(0, 0);
      toast(`#${game.turns.length} registrato · ora tocca a ${pl(next)}`);
    } else {
      show('dashboard'); window.scrollTo(0, 0);
      const n = game.turns.length, nums = events.length > 1 ? `#${n - events.length + 1}–#${n} registrati` : `#${n} registrato`;
      if (!editing) toast(t.type === 'suggest' ? `${nums} · tocca a te: ecco la mossa consigliata` : nums);
    }
  };
}
// Which of my cards to show: one the asker has already seen reveals nothing new; otherwise one already shown to others
// keeps the rest of my hand secret; otherwise a card from the largest category says the least.
function showAdvice(asker, choices, skip = -1) {
  if (choices.length < 2) return null;
  const seenBy = new Map(choices.map(c => [c, new Set()]));
  game.turns.forEach((t, i) => { if (i !== skip && typeOf(t) === 'suggest' && t.reply === game.me && seenBy.has(t.card)) seenBy.get(t.card).add(t.ask); });
  const deck = D(), size = c => deck.sizes[deck.catOf(c)];
  const score = c => (seenBy.get(c).has(asker) ? 1000 : 0) + seenBy.get(c).size * 10 + size(c);
  const card = [...choices].sort((a, b) => score(b) - score(a))[0], who = seenBy.get(card);
  const why = who.has(asker) ? `${pl(asker)} l'ha già vista: non gli dai informazioni nuove.`
    : who.size ? `L'hai già mostrata a ${[...who].map(pl).join(', ')}: così le altre tue carte restano segrete.`
    : size(card) > Math.min(...choices.map(size)) ? `Ci sono più ${CATEGORY_TITLES[deck.catOf(card)].toLowerCase()} che carte delle altre categorie: rivela meno.`
    : 'Nessuna è mai stata mostrata: va bene una qualsiasi.';
  return {card, why};
}
function cancelRecord() { edit = -1; recordDraft = null; show('dashboard'); }

// ---------- Notebook ----------
function renderNotebook() {
  const d = $('notebook');
  if (!result) { d.innerHTML = '<div class="panel muted">Nessun risultato disponibile.</div>'; return; }
  const r = result, deck = D(), N = game.players.length;
  let h = '<div class="panel"><h2>Taccuino</h2><p class="muted tiny">✓ certezza · × esclusione · numeri = gruppi aperti · percentuali logiche o pesate.</p><div class="scroll"><table><thead><tr><th>Carta</th><th>Busta</th>' + game.players.map((_, p) => `<th>${pl(p)}</th>`).join('') + '</tr></thead><tbody>';
  deck.cats.forEach((cat, j) => {
    h += `<tr class="cat"><td colspan="${N + 2}">${CATEGORY_TITLES[j]}</td></tr>`;
    cat.forEach((_, i) => {
      const c = deck.offsets[j] + i;
      h += `<tr><td>${label(c)}</td><td class="env ${r.envCount[c] === r.total ? 'yes' : r.envCount[c] === 0 ? 'no' : ''}">${r.envCount[c] === r.total ? '✓' : r.envCount[c] === 0 ? '×' : pct(r.envWeight[c] / r.totalW)}</td>`;
      for (let p = 0; p < N; p++) {
        const count = r.ownCounts[p][c];
        const groups = r.groups[p].filter(g => g.cards.includes(c) && !g.cards.some(x => r.ownCounts[p][x] === r.total)).map(g => g.num);
        const prob = pct(r.ownWeights[p][c] / r.totalW);
        h += `<td class="${count === r.total ? 'yes' : count === 0 ? 'no' : ''}">${count === r.total ? '✓' : count === 0 ? '×' : groups.length ? groups.join(',') + ' · ' + prob : prob}</td>`;
      }
      h += '</tr>';
    });
  });
  h += '</tbody></table></div></div><div class="panel"><h2>Mani certe e gruppi aperti</h2>';
  for (let p = 0; p < N; p++) {
    const known = deck.names.map((_, c) => c).filter(c => r.ownCounts[p][c] === r.total);
    const groups = r.groups[p].filter(g => !g.cards.some(c => r.ownCounts[p][c] === r.total));
    h += `<div class="turn"><h3>${pl(p)} · ${known.length}/${game.counts[p]}</h3><p class="yes">${cardList(known) || '—'}</p>${groups.map(g => `<p class="tiny">#${g.num}: ${cardList(g.cards.filter(c => r.ownCounts[p][c] > 0))}</p>`).join('')}${r.shown[p].length ? `<p class="muted tiny">Carte che gli abbiamo mostrato: ${cardList(r.shown[p])}</p>` : ''}</div>`;
  }
  d.innerHTML = h + '</div>';
}

// ---------- History, import, export ----------
function renderHistory() {
  let h = '<div class="panel"><div class="row spread"><h2>Storico</h2><div class="row nowrap"><button onclick="undoLast()"' + (game.turns.length ? '' : ' disabled') + '>↶ Annulla ultimo</button><button onclick="exportGame()">Esporta</button></div></div><p class="muted tiny">Ipotesi, accuse sbagliate e carte viste, dalla più recente. Puoi correggerle o eliminarle.</p>';
  if (!game.turns.length) h += '<p>Nessun evento registrato.</p>';
  for (let i = game.turns.length - 1; i >= 0; i--) {
    const t = game.turns[i];
    const x = describe(t);
    h += `<div class="turn ${typeOf(t)}"><div class="row spread nowrap"><h3>#${i + 1} · ${x.title}</h3><div class="row nowrap"><button class="icon" onclick="editTurn(${i})" aria-label="Modifica evento ${i + 1}">✎</button><button class="icon" onclick="deleteTurn(${i})" aria-label="Elimina evento ${i + 1}">×</button></div></div><p>${x.body}</p><small>${x.note}</small></div>`;
  }
  h += '</div><div class="panel"><h2>Importa partita o turni</h2><p class="muted tiny">Incolla un JSON esportato da Deducto oppure un array di turni. Le foto non vengono ancora riconosciute automaticamente.</p><textarea id="jsonImport" placeholder="JSON..."></textarea><button onclick="importGame()">Importa</button></div>';
  $('history').innerHTML = h;
}
function editTurn(i) { edit = i; recordDraft = clone(game.turns[i]); show('record'); }
async function deleteTurn(i) {
  const x = describe(game.turns[i], false);
  if (!await ask(x.title + '\n' + x.body, {title: 'Eliminare l’evento #' + (i + 1) + '?', ok: 'Elimina', danger: true})) return;
  game.turns.splice(i, 1);
  if (edit === i) { edit = -1; recordDraft = null; }
  else if (edit > i) edit--;
  calculate();
  if (tab === 'record' && edit < 0) show('dashboard'); else if (tab === 'history') renderHistory();
  toast(`Evento #${i + 1} eliminato`);
}
function exportGame() {
  const blob = new Blob([JSON.stringify(game, null, 2)], {type: 'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'deducto-partita.json'; a.click(); URL.revokeObjectURL(a.href);
}
const validCards = cs => Array.isArray(cs) && cs.length === 3 && cs.every(Number.isInteger);
const validTurn = t => t && typeof t === 'object' && (
  t.type === 'accuse' ? Number.isInteger(t.ask) && validCards(t.cards)
  : t.type === 'seen' ? Number.isInteger(t.reply) && Number.isInteger(t.card)
  : Number.isInteger(t.ask) && Number.isInteger(t.reply) && validCards(t.cards) && (t.card == null || Number.isInteger(t.card)));
async function importGame() {
  let v, next;
  try { v = JSON.parse($('jsonImport').value); } catch (e) { return notify(e.message, 'JSON non leggibile'); }
  if (Array.isArray(v)) {
    const turns = v.map(t => (t?.type ? t : {ask: t?.ask, reply: t?.reply, cards: t?.cards, card: t?.card ?? null}));
    const bad = turns.findIndex(t => !validTurn(t));
    if (bad >= 0) return notify('Servono ask, reply, cards (3 carte) e card.', 'Evento ' + (bad + 1) + " dell'import non valido");
    next = {...game, turns: [...game.turns, ...turns]};
  } else {
    if (!v || !Array.isArray(v.players) || !Array.isArray(v.turns) || !Array.isArray(v.own) || !Array.isArray(v.counts)) return notify('Servono players, counts, own e turns.', 'Formato non valido');
    const bad = v.turns.findIndex(t => !validTurn(t));
    if (bad >= 0) return notify('Controlla il file esportato.', 'Evento ' + (bad + 1) + ' non valido');
    next = migrate(v);
  }
  try { solve(next); } catch (e) { return notify(e.message, 'Import rifiutato'); }
  if (!Array.isArray(v) && !await ask('La partita corrente verrà sostituita da quella importata.', {title: 'Sostituire la partita?', ok: 'Sostituisci', danger: true})) return;
  game = next; calculate(); show('dashboard');
}

// ---------- Setup ----------
// The draft keeps `orig[i]` = index of row i in the saved game (-1 for a new row), so reordering can remap the turns.
function newDraft() { const s = clone(game); s.orig = s.players.map((_, i) => i); return s; }
// Index shift for own cards / rooms when a card is added to or removed from the deck.
function remapCards(s, fn) { s.own = s.own.map(fn).filter(c => c >= 0); s.rooms = (s.rooms || []).map(fn).filter(c => c >= 0); }
function deckEdit(s, cat, op, i) {
  const info = deckInfo(s), list = s.deck[['suspects', 'weapons', 'rooms'][cat]], at = info.offsets[cat] + (op === 'add' ? list.length : i);
  if (op === 'add') { list.push(defaultName(s, cat)); remapCards(s, c => (c >= at ? c + 1 : c)); }
  else { list.splice(i, 1); remapCards(s, c => (c === at ? -1 : c > at ? c - 1 : c)); }
  s.counts = dealCounts(s.players.length, deckInfo(s).total - 3);
}
function defaultName(s, cat) {
  const list = s.deck[['suspects', 'weapons', 'rooms'][cat]], base = cat === 1 ? 'Arma' : 'Stanza';
  let n = list.length + 1; while (list.includes(base + ' ' + n)) n++;
  return base + ' ' + n;
}
function renderSetup() {
  const s = setupDraft || newDraft(); setupDraft = s;
  const info = deckInfo(s), N = s.players.length, toDeal = info.total - 3, dealt = s.counts.reduce((a, b) => a + b, 0);
  const catalog = [...new Set([...SUSPECT_CATALOG, ...s.deck.suspects.filter(Boolean)])];
  const extras = s.deck.suspects.filter((n, k) => n && !s.pieces.includes(k));
  const needExtras = SUSPECTS - N;
  const tile = (name, attr, badge, state) => `<button type="button" class="tile ${state}" style="--c:${colorOf(name)}" ${attr}="${esc(name)}" aria-pressed="${state !== 'off'}">${art(name, 'avatar')}<span>${esc(name)}</span>${badge ? `<b>${badge}</b>` : ''}</button>`;
  const listEditor = (cat, key, [min, max]) => `<fieldset><legend>${CATEGORY_TITLES[cat]} (${s.deck[key].length})</legend>
    ${s.deck[key].map((n, i) => `<div class="row editrow"><input data-deck="${key}" data-i="${i}" value="${esc(n)}" aria-label="${CATEGORY_SINGULAR[cat]} ${i + 1}"><button type="button" class="icon" data-del="${cat}" data-i="${i}" ${s.deck[key].length <= min ? 'disabled' : ''} aria-label="Rimuovi ${esc(n)}">×</button></div>`).join('')}
    <button type="button" data-add="${cat}" ${s.deck[key].length >= max ? 'disabled' : ''}>＋ Aggiungi</button><p class="muted tiny">Da ${min} a ${max}.</p></fieldset>`;
  const step = (n, title) => `<h2>${title}</h2>`;
  let j = 0;
  // One step at a time, like a wizard: Giocatori → Personaggi (when fewer than six play) → Le tue carte → Altro.
  const steps = [
    {key: 'players', title: 'Giocatori', done: N >= 3 && dealt === toDeal, html: `  <div class="panel">${step(1, 'Chi gioca', N >= 3)}
    <p class="muted tiny">Tocca le pedine <b>nell'ordine di gioco</b> (chi risponde dopo chi). Tocca di nuovo una pedina per toglierla. Da 3 a 6 giocatori: il numero si controlla al salvataggio.</p>
    <div class="tiles">${catalog.map(n => { const k = s.deck.suspects.indexOf(n), seat = k >= 0 ? s.pieces.indexOf(k) : -1; return tile(n, 'data-player', seat >= 0 ? seat + 1 : '', seat >= 0 ? 'on' : 'off'); }).join('')}</div>
    ${N ? `<label>Ordine di gioco · trascina ⠿ per spostare, tocca “Tu” sulla tua pedina</label><div id="prows">${s.players.map((p, i) => `<div class="prow">
      <span class="handle" data-drag="${i}" aria-hidden="true" title="Trascina per spostare">⠿</span><span class="seat">${i + 1}</span><span class="pname">${dot(p)}${esc(p)}</span>
      <button type="button" class="chip${i === s.me ? ' active' : ''}" data-me="${i}" aria-pressed="${i === s.me}">${i === s.me ? 'Sei tu' : 'Tu'}</button>
      <div class="moves"><button type="button" class="icon" data-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Sposta su ${esc(p)}">↑</button><button type="button" class="icon" data-down="${i}" ${i === N - 1 ? 'disabled' : ''} aria-label="Sposta giù ${esc(p)}">↓</button></div>
    </div>`).join('')}</div>` : ''}
    <details ${dealt === toDeal ? '' : 'open'}><summary>Carte per giocatore: ${dealt === toDeal ? s.counts.join(' · ') : '<span class="error">' + dealt + '/' + toDeal + '</span>'}</summary>
      <p class="muted tiny">Calcolate in automatico: cambiale solo se la distribuzione è diversa.</p>
      <div class="counts">${s.players.map((p, i) => `<label>${dot(p)}${esc(p)}<input type="number" min="0" max="${toDeal}" data-count="${i}" value="${s.counts[i]}"></label>`).join('')}</div>
      ${dealt === toDeal ? '' : '<button type="button" id="autoDeal">Distribuisci automaticamente</button>'}
    </details>
  </div>`},
    ...(needExtras > 0 ? [{key: 'extras', title: 'Personaggi', done: extras.length === needExtras, html: `<div class="panel">${step(2, 'Gli altri personaggi', extras.length === needExtras)}
    <p class="muted tiny">Il mazzo ha sempre ${SUSPECTS} personaggi. Scegli i ${needExtras} che non sono giocatori: ${extras.length}/${needExtras}.</p>
    <div class="tiles">${catalog.filter(n => !s.players.includes(n)).map(n => tile(n, 'data-extra', '', extras.includes(n) ? 'on' : 'off')).join('')}</div></div>`}] : []),
    {key: 'own', title: 'Le tue carte', done: N > 0 && s.own.length === s.counts[s.me], html: `  <div class="panel">${step(needExtras > 0 ? 3 : 2, 'Le tue carte', s.own.length === s.counts[s.me])}
    <p class="muted tiny">${N ? 'Sei ' + dot(s.players[s.me]) + esc(s.players[s.me]) + ': ' : ''}seleziona le ${s.counts[s.me] ?? 0} carte che hai in mano (${s.own.length}/${s.counts[s.me] ?? 0}).</p>
    ${info.cats.map((cat, k) => `<label>${CATEGORY_TITLES[k]}</label><div class="chips grid3">${cat.map(n => { const c = j++; return n ? `<button type="button" class="chip${s.own.includes(c) ? ' active' : ''}${artSrc(n) ? ' pic' : ''}" data-own="${c}" aria-pressed="${s.own.includes(c)}">${art(n, 'thumb') || (k === 0 ? dot(n) : icon(n))}<span>${esc(n)}</span></button>` : ''; }).join('')}</div>`).join('')}
  </div>`},
    {key: 'other', title: 'Altro', done: false, html: `  <details class="panel"><summary>Armi e stanze</summary>
    <p class="muted tiny">Cambia nomi e numero di armi e stanze se la tua edizione è diversa.</p>
    ${listEditor(1, 'weapons', LIMITS.weapons)}
    ${listEditor(2, 'rooms', LIMITS.rooms)}
    <button type="button" id="classicDeck">Ripristina armi e stanze classiche</button>
  </details>
  <details class="panel"><summary>Modello comportamentale (sperimentale)</summary>
    <label><input id="preferRepeats" type="checkbox" ${game.preferRepeats === false ? '' : 'checked'}> Gli avversari preferiscono ripetere una carta già mostrata a te</label>
    <p class="muted tiny">Tra una carta già mostrata e una nuova, il motore stima il 90% di probabilità per la prima. Disattiva per simulare una scelta casuale. Cambia solo la valutazione delle domande.</p>
    <label><input id="beh" type="checkbox" ${game.behavior ? 'checked' : ''}> Usa pesi comportamentali</label><p class="muted tiny">Le ipotesi che contengono molte carte proprie possono ricevere un peso minore. Nessun peso annulla una distribuzione logicamente possibile. Le ripetizioni identiche contano una volta.</p>${[0, 1, 2, 3].map(i => `<label>${i} carte proprie — peso relativo (0,001–1)</label><input id="w${i}" type="number" min="0.001" max="1" step="0.001" value="${game.weights[i]}">`).join('')}<button id="saveBehavior">Applica modello</button></details>
  ${archivePanel()}
  <div class="panel"><h2>Nuova partita</h2><p class="muted tiny">Cancella eventi e carte in mano e rimette le sei pedine classiche; armi e stanze restano. Per salvare prima la partita usa “Registra fine partita”.</p><button onclick="resetGame()">Azzera</button></div>`},
  ];
  let cur = steps.findIndex(x => x.key === setupStep);
  if (cur < 0) { cur = 0; setupStep = steps[0].key; }
  const next = steps[cur + 1], prev = steps[cur - 1];
  $('setup').innerHTML = `<div class="stepper" role="tablist">${steps.map((x, i) => `<button type="button" role="tab" data-step="${x.key}" class="${i === cur ? 'on' : ''}${x.done ? ' done' : ''}" aria-selected="${i === cur}"><span class="num">${x.done ? '✓' : i + 1}</span><span>${x.title}</span></button>`).join('')}</div>
  ${steps[cur].html}
  <div class="row stepnav">${prev ? `<button type="button" data-step="${prev.key}">‹ ${prev.title}</button>` : ''}${next ? `<button type="button" class="next" data-step="${next.key}">Avanti: ${next.title} ›</button>` : ''}</div>`;

  const root = $('setup'), rerender = () => { const y = window.scrollY; renderSetup(); window.scrollTo(0, y); };
  root.querySelectorAll('[data-step]').forEach(e => e.onclick = () => { setupStep = e.dataset.step; renderSetup(); window.scrollTo(0, 0); });
  const sync = () => { s.players = s.pieces.map(k => s.deck.suspects[k]); };
  const dropOwn = k => { s.own = s.own.filter(c => c !== k); };
  // Moves the player at seat a to seat b, shifting the others.
  const move = (a, b) => {
    if (a === b) return;
    for (const key of ['players', 'pieces', 'counts', 'orig']) s[key].splice(b, 0, s[key].splice(a, 1)[0]);
    const seats = s.players.map((_, i) => i); seats.splice(b, 0, seats.splice(a, 1)[0]);
    s.me = seats.indexOf(s.me);
    rerender();
  };
  // Drag and drop with pointer events: works with mouse and touch; the row follows the finger.
  root.querySelectorAll('[data-drag]').forEach(h => h.onpointerdown = ev => {
    ev.preventDefault();
    const from = +h.dataset.drag, rows = [...root.querySelectorAll('#prows .prow')], row = rows[from];
    const tops = rows.map(r => r.getBoundingClientRect()), y0 = ev.clientY, height = tops[from].height;
    let to = from;
    h.setPointerCapture(ev.pointerId); row.classList.add('dragging');
    h.onpointermove = e => {
      const dy = e.clientY - y0, mid = tops[from].top + height / 2 + dy;
      // Target seat: the original row whose centre is nearest to the dragged row's centre.
      const dist = t => Math.abs(t.top + t.height / 2 - mid);
      to = tops.reduce((best, t, i) => (dist(t) < dist(tops[best]) ? i : best), 0);
      row.style.transform = `translateY(${dy}px)`;
      rows.forEach((r, i) => { if (i === from) return; const shift = from < to && i > from && i <= to ? -height : from > to && i >= to && i < from ? height : 0; r.style.transform = shift ? `translateY(${shift}px)` : ''; });
    };
    h.onpointerup = h.onpointercancel = () => {
      h.onpointermove = h.onpointerup = h.onpointercancel = null;
      rows.forEach(r => { r.style.transform = ''; r.classList.remove('dragging'); });
      move(from, to);
    };
  });
  root.querySelectorAll('[data-player]').forEach(e => e.onclick = () => {
    const name = e.dataset.player, k = s.deck.suspects.indexOf(name), seat = k >= 0 ? s.pieces.indexOf(k) : -1;
    if (seat >= 0) {
      for (const key of ['pieces', 'orig']) s[key].splice(seat, 1);
      if (s.me === seat) { s.me = 0; s.own = []; } else if (s.me > seat) s.me--;
      // The freed character becomes an extra: prefer a classic one that is missing from the deck.
      const missing = DEFAULT_SUSPECTS.find(n => !s.deck.suspects.includes(n));
      if (missing && !DEFAULT_SUSPECTS.includes(name)) { dropOwn(k); s.deck.suspects[k] = missing; }
    } else {
      if (N >= LIMITS.players[1]) return notify('Al massimo 6 giocatori: togline uno prima.');
      let slot = k;
      if (slot < 0) slot = s.deck.suspects.indexOf(null);
      // Otherwise replace an extra, a non-classic one first.
      if (slot < 0) { const free = s.deck.suspects.map((_, x) => x).filter(x => !s.pieces.includes(x)); slot = free.find(x => !DEFAULT_SUSPECTS.includes(s.deck.suspects[x])) ?? free.pop(); }
      if (s.deck.suspects[slot] !== name) { dropOwn(slot); s.deck.suspects[slot] = name; }
      s.pieces.push(slot); s.orig.push(-1);
    }
    s.counts = dealCounts(s.pieces.length, toDeal); sync(); rerender();
  });
  root.querySelectorAll('[data-extra]').forEach(e => e.onclick = () => {
    const name = e.dataset.extra, k = s.deck.suspects.indexOf(name);
    if (k >= 0) { s.deck.suspects[k] = null; dropOwn(k); }
    else {
      const slot = s.deck.suspects.indexOf(null);
      if (slot < 0) return notify('Hai già ' + SUSPECTS + ' personaggi: tocca prima quello da togliere.');
      s.deck.suspects[slot] = name;
    }
    rerender();
  });
  root.querySelectorAll('[data-me]').forEach(e => e.onclick = () => { const i = +e.dataset.me; if (i !== s.me) { s.me = i; s.own = []; } rerender(); });
  root.querySelectorAll('[data-count]').forEach(e => e.onchange = () => { s.counts[+e.dataset.count] = +e.value; rerender(); });
  root.querySelectorAll('[data-up]').forEach(e => e.onclick = () => move(+e.dataset.up, +e.dataset.up - 1));
  root.querySelectorAll('[data-down]').forEach(e => e.onclick = () => move(+e.dataset.down, +e.dataset.down + 1));
  $('autoDeal') && ($('autoDeal').onclick = () => { s.counts = dealCounts(N, toDeal); rerender(); });
  root.querySelectorAll('[data-deck]').forEach(e => e.onchange = () => { s.deck[e.dataset.deck][+e.dataset.i] = e.value.trim(); rerender(); });
  root.querySelectorAll('[data-add]').forEach(e => e.onclick = () => { deckEdit(s, +e.dataset.add, 'add'); rerender(); });
  root.querySelectorAll('[data-del]').forEach(e => e.onclick = () => { deckEdit(s, +e.dataset.del, 'del', +e.dataset.i); rerender(); });
  if ($('classicDeck')) $('classicDeck').onclick = () => {
    const o = deckInfo(s).offsets[1];
    s.deck.weapons = CLASSIC_DECK.weapons.slice(); s.deck.rooms = CLASSIC_DECK.rooms.slice();
    s.own = s.own.filter(c => c < o); s.rooms = []; s.counts = dealCounts(N, deckInfo(s).total - 3); rerender();
  };
  root.querySelectorAll('[data-own]').forEach(e => e.onclick = () => { const c = +e.dataset.own; s.own = s.own.includes(c) ? s.own.filter(x => x !== c) : [...s.own, c]; rerender(); });
  // Bottom bar: what is still missing, and the single save button.
  const missing = [];
  if (N < LIMITS.players[0]) missing.push(`giocatori ${N}/${LIMITS.players[0]}+`);
  if (needExtras > 0 && extras.length !== needExtras) missing.push(`altri personaggi ${extras.length}/${needExtras}`);
  if (dealt !== toDeal) missing.push(`carte distribuite ${dealt}/${toDeal}`);
  if (N && s.own.length !== s.counts[s.me]) missing.push(`le tue carte ${s.own.length}/${s.counts[s.me]}`);
  const ok = !missing.length;
  $('recordFoot').innerHTML = `<div class="sum tiny">${ok
      ? `${N} giocatori · sei ${dot(s.players[s.me])}${esc(s.players[s.me])} · ${s.own.map(c => (info.catOf(c) === 0 ? dot(info.names[c]) : icon(info.names[c])) + esc(info.names[c])).join(' · ')}`
      : '<span class="gold">Manca:</span> ' + missing.join(' · ')}</div>
    <div class="row nowrap"><button class="primary" id="saveSetup">Salva e inizia</button><button id="cancelSetup">Annulla</button></div>`;
  $('saveSetup').onclick = () => saveSetup(s);
  $('cancelSetup').onclick = () => { setupDraft = null; show('dashboard'); };
  if ($('saveBehavior')) $('saveBehavior').onclick = () => {
    const weights = [0, 1, 2, 3].map(i => +$('w' + i).value);
    if (weights.some(x => !(x >= .001 && x <= 1))) return notify('Ogni peso deve essere tra 0,001 e 1.', 'Pesi non validi');
    game.preferRepeats = $('preferRepeats').checked;
    game.weights = weights; game.behavior = $('beh').checked; setupDraft = null; calculate(); show('dashboard');
  };
}
async function saveSetup(s) {
  const info = deckInfo(s), names = info.names.map(n => (n || '').trim().toLowerCase());
  const problems = [];
  if (s.pieces.length < LIMITS.players[0]) problems.push('scegli almeno ' + LIMITS.players[0] + ' giocatori');
  if (s.deck.suspects.some(n => !n)) problems.push('scegli ' + (SUSPECTS - s.pieces.length) + ' altri personaggi');
  else if (names.some(n => !n)) problems.push('ogni arma e stanza deve avere un nome');
  if (new Set(names.filter(Boolean)).size !== names.filter(Boolean).length) problems.push('ci sono carte con lo stesso nome');
  if (s.counts.some(x => !Number.isInteger(x) || x < 0) || s.counts.reduce((a, b) => a + b, 0) !== info.total - 3) problems.push('le carte distribuite devono essere ' + (info.total - 3));
  else if (s.own.length !== s.counts[s.me]) problems.push('seleziona ' + s.counts[s.me] + ' carte tue (ora ' + s.own.length + ')');
  if (problems.length) return notify('• ' + problems.join('\n• '), 'Manca ancora qualcosa');
  // Renaming and reordering keep the events (reordering remaps the players); anything else resets them.
  const sizes = g => deckInfo(g).sizes.join(',');
  const sameStructure = sizes(s) === sizes(game) && s.players.length === game.players.length && s.orig.every(o => o >= 0) &&
    JSON.stringify([...s.own].sort((a, b) => a - b)) === JSON.stringify([...game.own].sort((a, b) => a - b)) &&
    s.orig[s.me] === game.me && s.counts.every((c, i) => c === game.counts[s.orig[i]]);
  let turns = [];
  if (sameStructure) {
    const newIndex = new Map(s.orig.map((o, i) => [o, i])), map = p => (p == null ? p : p < 0 ? -1 : newIndex.get(p));
    turns = game.turns.map(t => ({...t, ...('ask' in t ? {ask: map(t.ask)} : {}), ...('reply' in t ? {reply: map(t.reply)} : {})}));
  } else if (game.turns.length && !await ask('Giocatori, carte o numero di carte sono cambiati: gli eventi registrati (' + game.turns.length + ') verranno cancellati.', {title: 'Ricominciare gli eventi?', ok: 'Salva e azzera', danger: true})) return;
  s.players = s.pieces.map(k => s.deck.suspects[k]);
  const {orig, ...clean} = s;
  game = {...clean, turns, rooms: sameStructure ? s.rooms : [], behavior: game.behavior, weights: game.weights};
  setupDraft = null; recordDraft = null; calculate(); show('dashboard');
}
async function resetGame() {
  if (!await ask(`Eventi registrati e carte in mano verranno cancellati. Le pedine tornano ${DEFAULT_SUSPECTS.join(', ')}; armi e stanze restano.`, {title: 'Nuova partita?', ok: 'Azzera', danger: true})) return;
  // Keep my character if it is one of the default pieces.
  const mine = game.players[game.me], me = Math.max(0, DEFAULT_SUSPECTS.indexOf(mine));
  const deck = {...game.deck, suspects: DEFAULT_SUSPECTS.slice()};
  game = {...game, deck, players: DEFAULT_SUSPECTS.slice(), pieces: [0, 1, 2, 3, 4, 5], me,
    counts: dealCounts(6, deckInfo({deck}).total - 3), turns: [], own: [], rooms: []};
  setupDraft = null; recordDraft = null; edit = -1; calculate(); show('setup'); window.scrollTo(0, 0);
}

// ---------- Global buttons ----------
$('demoButton').onclick = async () => {
  if (game.turns.length && !await ask('La partita corrente verrà sostituita dalla demo.', {title: 'Caricare la demo?', ok: 'Carica demo', danger: true})) return;
  game = migrate({...clone(DEMO), deck: clone(CLASSIC_DECK), turns: clone(DEMO.turns.slice(0, 28))});
  setupDraft = null; recordDraft = null; calculate(); show('dashboard');
};
async function undoLast() {
  const t = game.turns.at(-1); if (!t) return notify('Non ci sono eventi da annullare.');
  const x = describe(t, false);
  if (!await ask(x.title + '\n' + x.body, {title: 'Annullare l’evento #' + game.turns.length + '?', ok: 'Annulla evento', cancel: 'Tieni', danger: true})) return;
  game.turns.pop(); calculate(); show('dashboard');
}
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
  if (b.dataset.tab === 'setup') { setupDraft = null; setupStep = 'players'; }
  if (b.dataset.tab === 'record') { edit = -1; recordDraft = null; }
  show(b.dataset.tab);
});
calculate();
show(game.own.length ? 'dashboard' : 'setup');

if ((location.protocol === 'https:' || location.hostname === 'localhost') && 'serviceWorker' in navigator) {
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
