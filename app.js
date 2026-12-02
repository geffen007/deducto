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
const LIMITS = {weapons: [6, 9], rooms: [9, 12], players: [3, 6]};
const CATEGORY_TITLES = ['Personaggi', 'Armi', 'Stanze'], CATEGORY_SINGULAR = ['Personaggio', 'Arma', 'Stanza'];

const dealCounts = (n, cards) => Array.from({length: n}, (_, i) => Math.floor(cards / n) + (i < cards % n ? 1 : 0));
const defaults = () => ({
  players: CLASSIC_DECK.suspects.slice(), pieces: [0, 1, 2, 3, 4, 5], me: 0,
  counts: dealCounts(6, 18), own: [], turns: [], rooms: [], behavior: false, weights: [1, .9, .8, .02], deck: clone(CLASSIC_DECK),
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

let game = defaults(), result = null, tab = 'dashboard', edit = -1, revision = 0, worker = null, setupDraft = null, recordDraft = null, storageOK = true;
try { const saved = localStorage.getItem(STORAGE_KEY); if (saved) game = migrate(JSON.parse(saved)); } catch (e) {}
const save = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(game)); } catch (e) { storageOK = false; } };

const D = () => deckInfo(game);
const cardName = c => D().names[c];
const label = c => esc(cardName(c));
const cardList = cs => cs.map(label).join(' · ');
// "Marco (Scarlett)"; just "Scarlett" when the player is named after the piece.
function playerName(p, g = game) {
  if (p < 0) return 'Nessuno';
  const piece = g.pieces?.[p] ?? -1;
  return piece >= 0 ? g.deck.suspects[piece] : g.players[p];
}
const pl = p => esc(playerName(p));
function opts(items, selected) { return items.map(([i, s]) => `<option value="${i}" ${String(i) === String(selected) ? 'selected' : ''}>${esc(s)}</option>`).join(''); }

function show(t) {
  tab = t;
  document.querySelectorAll('main>section').forEach(e => e.classList.toggle('hidden', e.id !== t));
  document.querySelectorAll('[data-tab]').forEach(e => e.classList.toggle('active', e.dataset.tab === t));
  ({record: renderRecord, setup: renderSetup, history: renderHistory, notebook: renderNotebook, dashboard: renderDashboard})[t]();
}

// ---------- Calculation (in a worker) ----------
function calculate() {
  save(); result = null;
  const id = ++revision;
  if (worker) worker.terminate();
  if (game.own.length !== game.counts[game.me]) {
    $('status').className = 'panel muted'; $('status').textContent = 'Seleziona le tue carte nella sezione Partita.';
    renderDashboard(); renderNotebook(); return;
  }
  $('status').className = 'panel muted'; $('status').textContent = 'Calcolo delle distribuzioni compatibili…';
  renderDashboard(); renderNotebook();
  const fallback = () => setTimeout(() => {
    if (id !== revision) return;
    try { applyResult({ok: true, result: solve(game)}); } catch (e) { applyResult({ok: false, error: e.message, turn: e.turn}); }
  }, 20);
  try {
    const code = $('engine-code').textContent;
    worker = new Worker(URL.createObjectURL(new Blob([code + '\nonmessage=e=>{try{postMessage({ok:true,result:solve(e.data)})}catch(e){postMessage({ok:false,error:e.message,turn:e.turn})}}'], {type: 'text/javascript'})));
    worker.onmessage = e => { if (id !== revision) return; applyResult(e.data); worker.terminate(); worker = null; };
    worker.onerror = () => { if (id !== revision) return; worker.terminate(); worker = null; fallback(); };
    worker.postMessage(game);
  } catch (e) { fallback(); }
}
function applyResult(r) {
  $('status').className = 'panel ' + (r.ok ? 'muted' : 'error');
  if (!r.ok) {
    $('status').textContent = r.error;
    if (r.turn > 0 && game.turns[r.turn - 1]) {
      const b = document.createElement('button');
      b.textContent = 'Correggi turno #' + r.turn; b.style.marginTop = '8px'; b.style.display = 'block';
      b.onclick = () => editTurn(r.turn - 1);
      $('status').append(b);
    }
    result = null;
  } else {
    result = r.result;
    $('status').textContent = game.turns.length + ' ipotesi registrate · ' + num(result.total) + ' distribuzioni valide' + (storageOK ? '' : ' · Salvataggio locale non disponibile');
  }
  renderDashboard(); renderNotebook(); renderHistory();
}

// ---------- Dashboard ----------
function renderDashboard() {
  const d = $('dashboard');
  if (!result) { d.innerHTML = `<div class="panel"><h2>Il caso</h2><p class="muted">Il taccuino si aggiorna automaticamente dopo ogni ipotesi.</p><button onclick="show('setup')">Configura partita</button></div>`; return; }
  const r = result, den = r.totalW, deck = D();
  const known = deck.names.filter((_, c) => r.envCount[c] === r.total || r.ownCounts.some(x => x[c] === r.total)).length;
  let html = `<div class="grid"><div class="stat"><small>Carte certe</small><b>${known}/${deck.total}</b></div><div class="stat"><small>Soluzioni possibili</small><b>${r.solutions.length}</b></div></div>`;
  if (r.solutions.length === 1) html += `<div class="panel winner"><div class="eyebrow">Soluzione certa</div><h2 class="yes">${cardList(r.solutions[0].cards)}</h2><p>Unica combinazione compatibile con gli indizi.</p></div>`;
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
  const rooms = deck.cats[2].map((_, i) => deck.offsets[2] + i);
  html += '<div class="panel"><h2>Prossima mossa</h2><p class="muted tiny">Seleziona le stanze raggiungibili. Nessuna selezione = tutte le stanze.</p><div class="checkgrid">' +
    rooms.map(c => `<label><input type="checkbox" onchange="roomChange(${c},this.checked)" ${game.rooms.includes(c) ? 'checked' : ''}>${label(c)}</label>`).join('') +
    '</div><p class="muted tiny">' + (r.exactStrategy ? 'Strategia calcolata esattamente' : 'Strategia stimata su ' + num(r.sampleCount) + ' distribuzioni campionate') + '; ipotesi di scelta casuale tra carte mostrabili.</p>';
  if (r.solutions.length > 1 && r.tieCount > 1) html += `<p class="notice tiny">${r.tieCount} ipotesi equivalenti${r.exactStrategy ? '' : ' entro il margine di stima (±' + r.tieMargin.toLocaleString('it-IT') + ' bit)'}: tra queste è consigliata quella con più probabilità di vittoria diretta.</p>`;
  if (r.solutions.length > 1) for (const [i, s] of r.strategy.entries())
    html += `<div class="strategy"><small>${i === 0 ? 'MOSSA CONSIGLIATA' : s.tie ? 'Equivalente' : 'Alternativa'}</small><h3>${cardList(s.cards)}</h3><div class="row spread tiny"><span>Informazione: ${r.exactStrategy ? '' : '≈'}${s.gain.toFixed(2)} bit</span><span>Vittoria diretta: ${pct(s.win)}</span></div><button style="margin-top:7px" onclick="useMove(${s.cards.join(',')})">Usa ipotesi</button></div>`;
  html += '</div><div class="panel"><h2>Soluzioni più probabili</h2>' + r.solutions.slice(0, 10).map(s => `<div class="row spread turn"><span>${cardList(s.cards)}</span><b>${pct(s.weight / den)}</b></div>`).join('') + '</div>';
  d.innerHTML = html;
}
function roomChange(c, v) { game.rooms = v ? [...new Set([...game.rooms, c])] : game.rooms.filter(x => x !== c); calculate(); }

// ---------- Recording a turn ----------
function useMove(a, b, c) { recordDraft = {ask: game.me, reply: -1, cards: [a, b, c], card: null}; edit = -1; show('record'); }
function defaultRecord() {
  const last = game.turns.at(-1), o = D().offsets;
  return {ask: last ? (last.ask + 1) % game.players.length : game.me, reply: -1, cards: [o[0], o[1], o[2]], card: null};
}
function renderRecord() {
  const t = recordDraft || defaultRecord(); recordDraft = t;
  const d = $('record'), N = game.players.length, deck = D();
  if (t.reply === t.ask) t.reply = -1;
  const order = Array.from({length: N - 1}, (_, k) => (t.ask + k + 1) % N);
  const choices = t.reply < 0 ? [] : t.reply === game.me ? t.cards.filter(c => game.own.includes(c)) : t.cards.filter(c => !game.own.includes(c));
  const mustKnow = t.reply >= 0 && (t.ask === game.me || t.reply === game.me);
  if (t.card != null && !choices.includes(t.card)) t.card = null;
  if (mustKnow && t.card == null && choices.length === 1) t.card = choices[0];
  const chip = (k, v, text, on) => `<button type="button" class="chip${on ? ' active' : ''}" data-k="${k}" data-v="${v}" aria-pressed="${on}">${esc(text)}</button>`;
  const skips = []; for (const p of order) { if (p === t.reply) break; skips.push(pl(p)); }
  let shownHtml = '';
  if (t.reply >= 0) shownHtml = `<label>Carta mostrata${mustKnow ? '' : ' (se conosciuta)'}</label><div class="chips">${mustKnow ? '' : chip('card', -1, 'Sconosciuta', t.card == null)}${choices.map(c => chip('card', c, cardName(c), t.card === c)).join('')}</div><p class="muted tiny">${!choices.length ? 'Nessuna carta compatibile: controlla chi ha risposto.' : mustKnow ? (t.reply === game.me ? 'Indica la carta che hai mostrato.' : 'Hai visto la carta: selezionala.') : 'Se non hai visto la carta, lascia “Sconosciuta”.'}</p>`;
  d.innerHTML = `<div class="panel"><h2>${edit >= 0 ? 'Modifica ipotesi ' + (edit + 1) : 'Registra ipotesi'}</h2>
    <label>Chi formula l'ipotesi?</label><div class="chips">${game.players.map((_, i) => chip('ask', i, playerName(i), i === t.ask)).join('')}</div>
    ${deck.cats.map((cat, j) => `<label>${CATEGORY_SINGULAR[j]}</label><div class="chips">${cat.map((_, i) => { const c = deck.offsets[j] + i; return chip('c' + j, c, cardName(c), t.cards[j] === c); }).join('')}</div>`).join('')}
    <label>Primo giocatore che risponde</label><div class="chips">${[...order, -1].map(p => chip('reply', p, playerName(p), p === t.reply)).join('')}</div>
    <p class="muted tiny">Non rispondono: ${skips.join(', ') || 'nessuno'}</p>${shownHtml}
    <div class="row" style="margin-top:14px"><button class="primary" id="submitTurn" ${mustKnow && t.card == null ? 'disabled' : ''}>${edit >= 0 ? 'Salva modifica' : 'Registra turno'}</button><button onclick="cancelRecord()">Annulla</button></div></div>`;
  d.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
    const k = b.dataset.k, v = +b.dataset.v;
    if (k === 'ask') { t.ask = v; t.card = null; } else if (k === 'reply') { t.reply = v; t.card = null; } else if (k === 'card') t.card = v < 0 ? null : v; else t.cards[+k[1]] = v;
    renderRecord();
  });
  $('submitTurn').onclick = () => {
    const turn = {ask: t.ask, reply: t.reply, cards: t.cards.slice(), card: t.reply < 0 ? null : t.card};
    if (edit >= 0) game.turns[edit] = turn; else game.turns.push(turn);
    edit = -1; recordDraft = null; calculate(); show('dashboard');
  };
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
  let h = '<div class="panel"><div class="row spread"><h2>Storico</h2><button onclick="exportGame()">Esporta JSON</button></div><p class="muted tiny">Puoi correggere un turno o eliminare indizi sbagliati.</p>';
  if (!game.turns.length) h += '<p>Nessun turno registrato.</p>';
  for (let i = game.turns.length - 1; i >= 0; i--) {
    const t = game.turns[i];
    h += `<div class="turn"><div class="row spread"><h3>#${i + 1} · ${pl(t.ask)}</h3><div class="row"><button onclick="editTurn(${i})" aria-label="Modifica turno ${i + 1}">Modifica</button><button onclick="deleteTurn(${i})" aria-label="Elimina turno ${i + 1}">×</button></div></div><p>${cardList(t.cards)}</p><small>Risposta: ${pl(t.reply)}${t.card != null ? ' · ' + label(t.card) : ''}</small></div>`;
  }
  h += '</div><div class="panel"><h2>Importa partita o turni</h2><p class="muted tiny">Incolla un JSON esportato da Deducto oppure un array di turni. Le foto non vengono ancora riconosciute automaticamente.</p><textarea id="jsonImport" placeholder="JSON..."></textarea><button onclick="importGame()">Importa</button></div>';
  $('history').innerHTML = h;
}
function editTurn(i) { edit = i; recordDraft = clone(game.turns[i]); show('record'); }
function deleteTurn(i) { if (confirm('Eliminare il turno ' + (i + 1) + '?')) { game.turns.splice(i, 1); calculate(); renderHistory(); } }
function exportGame() {
  const blob = new Blob([JSON.stringify(game, null, 2)], {type: 'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'deducto-partita.json'; a.click(); URL.revokeObjectURL(a.href);
}
const validTurn = t => t && typeof t === 'object' && Number.isInteger(t.ask) && Number.isInteger(t.reply) && Array.isArray(t.cards) && t.cards.length === 3 && t.cards.every(Number.isInteger) && (t.card == null || Number.isInteger(t.card));
function importGame() {
  let v, next;
  try { v = JSON.parse($('jsonImport').value); } catch (e) { return alert('JSON non leggibile: ' + e.message); }
  if (Array.isArray(v)) {
    const turns = v.map(t => ({ask: t?.ask, reply: t?.reply, cards: t?.cards, card: t?.card ?? null}));
    const bad = turns.findIndex(t => !validTurn(t));
    if (bad >= 0) return alert('Turno ' + (bad + 1) + " dell'import non valido: servono ask, reply, cards (3 carte) e card.");
    next = {...game, turns: [...game.turns, ...turns]};
  } else {
    if (!v || !Array.isArray(v.players) || !Array.isArray(v.turns) || !Array.isArray(v.own) || !Array.isArray(v.counts)) return alert('Formato non valido: servono players, counts, own e turns.');
    const bad = v.turns.findIndex(t => !validTurn(t));
    if (bad >= 0) return alert('Turno ' + (bad + 1) + ' non valido.');
    next = migrate(v);
  }
  try { solve(next); } catch (e) { return alert('Import rifiutato: ' + e.message); }
  if (!Array.isArray(v) && !confirm('Sostituire la partita corrente?')) return;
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
  const catalog = [...new Set([...SUSPECT_CATALOG, ...s.deck.suspects])];
  // Options from the catalog; names taken elsewhere are disabled.
  const catalogOpts = (selected, taken) => catalog.map(n => `<option value="${esc(n)}" ${n === selected ? 'selected' : ''} ${n !== selected && taken.includes(n) ? 'disabled' : ''}>${esc(n)}</option>`).join('');
  const playerNames = s.pieces.map(k => s.deck.suspects[k]);
  const listEditor = (cat, key, [min, max]) => `<fieldset><legend>${CATEGORY_TITLES[cat]} (${s.deck[key].length})</legend>
    ${s.deck[key].map((n, i) => `<div class="row editrow"><input data-deck="${key}" data-i="${i}" value="${esc(n)}" aria-label="${CATEGORY_SINGULAR[cat]} ${i + 1}"><button type="button" class="icon" data-del="${cat}" data-i="${i}" ${s.deck[key].length <= min ? 'disabled' : ''} aria-label="Rimuovi ${esc(n)}">×</button></div>`).join('')}
    <button type="button" data-add="${cat}" ${s.deck[key].length >= max ? 'disabled' : ''}>＋ Aggiungi</button><p class="muted tiny">Da ${min} a ${max}.</p></fieldset>`;
  let j = 0;
  $('setup').innerHTML = `
  <div class="panel"><h2>Giocatori</h2>
    <label>Numero giocatori</label><select id="np">${opts([3, 4, 5, 6].map(n => [n, n]), N)}</select>
    <p class="muted tiny">Ogni giocatore è la sua pedina. In ordine di gioco: dopo ciascuno risponde quello sotto. Usa ↑ ↓ per correggere l'ordine; i turni già registrati vengono riassegnati.</p>
    ${s.players.map((p, i) => `<div class="prow">
      <span class="seat">${i + 1}</span>
      <div><label>Pedina</label><select data-piece="${i}">${catalogOpts(playerNames[i], playerNames)}</select></div>
      <div><label>Carte</label><input type="number" min="0" max="${toDeal}" data-count="${i}" value="${s.counts[i]}"></div>
      <div class="moves"><button type="button" class="icon" data-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Sposta su ${esc(playerNames[i])}">↑</button><button type="button" class="icon" data-down="${i}" ${i === N - 1 ? 'disabled' : ''} aria-label="Sposta giù ${esc(playerNames[i])}">↓</button></div>
    </div>`).join('')}
    <p class="tiny ${dealt === toDeal ? 'muted' : 'error'}">Carte distribuite: ${dealt}/${toDeal}${dealt === toDeal ? '' : ' · <button type="button" id="autoDeal">Distribuisci automaticamente</button>'}</p>
    <label>Tu sei</label><select id="me">${opts(s.players.map((_, i) => [i, playerName(i, s)]), s.me)}</select>
  </div>
  <div class="panel"><h2>Carte della partita</h2>
    <fieldset><legend>Personaggi (sempre ${SUSPECTS})</legend><p class="muted tiny">Le pedine dei giocatori sono già in gioco${N < SUSPECTS ? '; scegli gli altri ' + (SUSPECTS - N) + ' personaggi' : ''}.</p>
      <div class="grid">${s.deck.suspects.map((n, k) => { const player = s.pieces.indexOf(k);
        return player >= 0 ? `<div class="stat"><b class="tiny">${esc(n)}</b><small>Giocatore ${player + 1}</small></div>`
          : `<select data-suspect="${k}" aria-label="Personaggio ${k + 1}">${catalogOpts(n, s.deck.suspects)}</select>`; }).join('')}</div>
    </fieldset>
    ${listEditor(1, 'weapons', LIMITS.weapons)}
    ${listEditor(2, 'rooms', LIMITS.rooms)}
    <button type="button" id="classicDeck">Ripristina carte classiche</button>
  </div>
  <div class="panel"><h2>Le tue carte (${s.own.length}/${s.counts[s.me]})</h2>
    ${info.cats.map((cat, k) => `<fieldset><legend>${CATEGORY_TITLES[k]}</legend><div class="checkgrid">${cat.map(n => { const c = j++; return `<label><input type="checkbox" data-own="${c}" ${s.own.includes(c) ? 'checked' : ''}>${esc(n)}</label>`; }).join('')}</div></fieldset>`).join('')}
    <button id="saveSetup" class="primary">Salva configurazione</button>
  </div>
  <div class="panel"><h2>Modello comportamentale</h2><label><input id="beh" type="checkbox" ${game.behavior ? 'checked' : ''}> Usa pesi comportamentali (sperimentale)</label><p class="muted tiny">Le ipotesi che contengono molte carte proprie possono ricevere un peso minore. Nessun peso annulla una distribuzione logicamente possibile. Le ripetizioni identiche contano una volta.</p>${[0, 1, 2, 3].map(i => `<label>${i} carte proprie — peso relativo (0,001–1)</label><input id="w${i}" type="number" min="0.001" max="1" step="0.001" value="${game.weights[i]}">`).join('')}<button id="saveBehavior">Applica modello</button></div>
  <div class="panel"><h2>Nuova partita</h2><p class="muted">Cancella i turni e le carte della partita corrente.</p><button onclick="resetGame()">Azzera</button></div>`;

  const root = $('setup'), rerender = () => { const y = window.scrollY; renderSetup(); window.scrollTo(0, y); };
  const swap = (a, b) => {
    for (const key of ['players', 'pieces', 'counts', 'orig']) [s[key][a], s[key][b]] = [s[key][b], s[key][a]];
    if (s.me === a) s.me = b; else if (s.me === b) s.me = a;
    rerender();
  };
  $('np').onchange = () => {
    const n = +$('np').value;
    s.pieces = s.pieces.slice(0, n);
    while (s.pieces.length < n) s.pieces.push(freeSlot(s.deck.suspects, s.pieces));
    s.players = s.pieces.map(k => s.deck.suspects[k]);
    s.orig = Array.from({length: n}, (_, i) => s.orig[i] ?? -1);
    s.counts = dealCounts(n, toDeal); s.me = Math.min(s.me, n - 1); s.own = [];
    rerender();
  };
  // A player picks a character: one already in the game takes that card; a new one replaces the player's previous character.
  root.querySelectorAll('[data-piece]').forEach(e => e.onchange = () => {
    const i = +e.dataset.piece, k = s.deck.suspects.indexOf(e.value);
    if (k >= 0) s.pieces[i] = k; else s.deck.suspects[s.pieces[i]] = e.value;
    s.players = s.pieces.map(x => s.deck.suspects[x]);
    rerender();
  });
  root.querySelectorAll('[data-suspect]').forEach(e => e.onchange = () => { s.deck.suspects[+e.dataset.suspect] = e.value; rerender(); });
  root.querySelectorAll('[data-count]').forEach(e => e.onchange = () => { s.counts[+e.dataset.count] = +e.value; rerender(); });
  root.querySelectorAll('[data-up]').forEach(e => e.onclick = () => swap(+e.dataset.up, +e.dataset.up - 1));
  root.querySelectorAll('[data-down]').forEach(e => e.onclick = () => swap(+e.dataset.down, +e.dataset.down + 1));
  $('autoDeal') && ($('autoDeal').onclick = () => { s.counts = dealCounts(N, toDeal); rerender(); });
  $('me').onchange = () => { s.me = +$('me').value; s.own = []; rerender(); };
  root.querySelectorAll('[data-deck]').forEach(e => e.onchange = () => { s.deck[e.dataset.deck][+e.dataset.i] = e.value.trim(); rerender(); });
  root.querySelectorAll('[data-add]').forEach(e => e.onclick = () => { deckEdit(s, +e.dataset.add, 'add'); rerender(); });
  root.querySelectorAll('[data-del]').forEach(e => e.onclick = () => { deckEdit(s, +e.dataset.del, 'del', +e.dataset.i); rerender(); });
  $('classicDeck').onclick = () => { s.deck = clone(CLASSIC_DECK); s.own = []; s.rooms = []; s.counts = dealCounts(N, 18); rerender(); };
  root.querySelectorAll('[data-own]').forEach(e => e.onchange = () => { const c = +e.dataset.own; s.own = e.checked ? [...s.own, c] : s.own.filter(x => x !== c); rerender(); });
  $('saveSetup').onclick = () => saveSetup(s);
  $('saveBehavior').onclick = () => {
    const weights = [0, 1, 2, 3].map(i => +$('w' + i).value);
    if (weights.some(x => !(x >= .001 && x <= 1))) return alert('Pesi tra 0,001 e 1.');
    game.weights = weights; game.behavior = $('beh').checked; setupDraft = null; calculate(); show('dashboard');
  };
}
function saveSetup(s) {
  const info = deckInfo(s), names = info.names.map(n => n.trim().toLowerCase());
  const pieces = s.pieces.filter(x => x >= 0);
  const problems = [];
  if (s.pieces.some(k => k < 0 || k >= SUSPECTS)) problems.push('ogni giocatore deve avere una pedina');
  if (names.some(n => !n)) problems.push('ogni carta deve avere un nome');
  if (new Set(names).size !== names.length) problems.push('ci sono carte con lo stesso nome');
  if (pieces.length !== new Set(pieces).size) problems.push('due giocatori hanno la stessa pedina');
  if (s.counts.some(x => !Number.isInteger(x) || x < 0) || s.counts.reduce((a, b) => a + b, 0) !== info.total - 3) problems.push('le carte distribuite devono essere ' + (info.total - 3));
  if (s.own.length !== s.counts[s.me]) problems.push('seleziona ' + s.counts[s.me] + ' carte tue');
  if (problems.length) return alert('Controlla: ' + problems.join('; ') + '.');
  // Renaming and reordering keep the turns (reordering remaps who asked/answered); anything else resets them.
  const sizes = g => deckInfo(g).sizes.join(',');
  const sameStructure = sizes(s) === sizes(game) && s.players.length === game.players.length && s.orig.every(o => o >= 0) &&
    JSON.stringify([...s.own].sort((a, b) => a - b)) === JSON.stringify([...game.own].sort((a, b) => a - b)) &&
    s.orig[s.me] === game.me && s.counts.every((c, i) => c === game.counts[s.orig[i]]);
  let turns = [];
  if (sameStructure) {
    const newIndex = new Map(s.orig.map((o, i) => [o, i]));
    turns = game.turns.map(t => ({...t, ask: newIndex.get(t.ask), reply: t.reply < 0 ? -1 : newIndex.get(t.reply)}));
  } else if (game.turns.length && !confirm('Carte o numero di carte sono cambiati: i turni registrati verranno azzerati. Continuare?')) return;
  s.players = s.pieces.map(k => s.deck.suspects[k]);
  const {orig, ...clean} = s;
  game = {...clean, turns, rooms: sameStructure ? s.rooms : [], behavior: game.behavior, weights: game.weights};
  setupDraft = null; recordDraft = null; calculate(); show('dashboard');
}
function resetGame() { if (confirm('Azzerare la partita?')) { const deck = game.deck; game = {...defaults(), deck, counts: dealCounts(6, deckInfo({deck}).total - 3)}; setupDraft = null; recordDraft = null; edit = -1; calculate(); show('setup'); } }

// ---------- Global buttons ----------
$('demoButton').onclick = () => {
  if (game.turns.length && !confirm('Caricare la demo al posto della partita corrente?')) return;
  game = migrate({...clone(DEMO), deck: clone(CLASSIC_DECK), turns: clone(DEMO.turns.slice(0, 28))});
  setupDraft = null; recordDraft = null; calculate(); show('dashboard');
};
$('newTurn').onclick = () => { edit = -1; recordDraft = null; show('record'); };
$('undo').onclick = () => {
  const t = game.turns.at(-1); if (!t) return;
  if (!confirm("Eliminare l'ultimo turno (#" + game.turns.length + ')?\n' + playerName(t.ask) + ': ' + t.cards.map(cardName).join(' · '))) return;
  game.turns.pop(); calculate(); show('dashboard');
};
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
  if (b.dataset.tab === 'setup') setupDraft = null;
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
