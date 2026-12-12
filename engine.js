/* Deducto engine.
 * Exact counting by a card-by-card dynamic programme: unknown cards are dealt one at a time (suspects, weapons, rooms).
 * A state holds the remaining hand size of every opponent, which categories already have their envelope card and
 * which "has at least one of these cards" groups are still unsatisfied. States that only differ in *which* card went
 * to the envelope share the same future, so they are merged; the joint envelope distribution is rebuilt in a second
 * forward pass. Strategy and behavioural weights work on exact posterior samples (all distributions when few). */

// Exact strategy costs ~ distributions × candidate rooms; above this budget it samples.
const EXACT_BUDGET = 40000, SAMPLES = 5000;
// Sampled information gains within this margin of the best are reported as ties (≈2 standard deviations at 5000 samples).
const TIE_MARGIN = 0.03;
// In four out of five decisions prefer a card already shown to the asker.
// The remaining uniform choice keeps every legal response possible.
const REPEAT_BIAS = 0.8;
const CLASSIC_DECK = {
  suspects: ['Scarlett', 'Adler', 'Peach', 'Peacock', 'Plum', 'Mustard'],
  weapons: ['Pugnale', 'Candeliere', 'Corda', 'Tubo di piombo', 'Chiave inglese', 'Pistola'],
  rooms: ['Cucina', 'Sala da ballo', 'Serra', 'Sala da biliardo', 'Biblioteca', 'Studio', 'Ingresso', 'Salotto', 'Sala da pranzo'],
};
const CATEGORIES = [CLASSIC_DECK.suspects, CLASSIC_DECK.weapons, CLASSIC_DECK.rooms];
const CARDS = CATEGORIES.flat();
const MAX_PLAYERS = 6;
const typeOf = t => t.type || 'suggest';

// Card layout of a game: indices are contiguous per category (suspects, then weapons, then rooms).
function deckInfo(game) {
  const d = game.deck || CLASSIC_DECK;
  const cats = [d.suspects, d.weapons, d.rooms];
  const sizes = cats.map(c => c.length);
  const offsets = [0, sizes[0], sizes[0] + sizes[1]];
  const total = sizes[0] + sizes[1] + sizes[2];
  const catOf = c => (c < offsets[1] ? 0 : c < offsets[2] ? 1 : 2);
  return {cats, sizes, offsets, total, catOf, names: cats.flat()};
}

// Public observation from the perspective of a rival. A smaller seat distance
// means an earlier reply. My own cards and envelope cards cannot answer.
function publicView(state, deals, exact, asker, deck, envCount, total) {
  const N = state.players.length, T = deck.total, size = deals.length;
  const seats = new Uint8Array(size * T), envelopes = new Uint8Array(size * 3);
  const prior = new Float64Array(T), counts = new Float64Array(T);
  deals.forEach(({owner}, i) => {
    for (let c = 0; c < T; c++) {
      const p = owner[c];
      seats[i * T + c] = p < 0 || p === asker ? N : (p - asker + N) % N;
      if (p < 0) {
        envelopes[i * 3 + deck.catOf(c)] = c;
        prior[c]++;
      }
    }
  });
  return (cards, reply) => {
    const distance = reply < 0 ? N : (reply - asker + N) % N;
    const [a,b,c] = cards;
    let matches = 0;
    counts.fill(0);
    for (let i = 0; i < size; i++) {
      const j = i * T;
      if (Math.min(seats[j+a], seats[j+b], seats[j+c]) !== distance) continue;
      matches++;
      for (let k = 0; k < 3; k++) counts[envelopes[i*3+k]]++;
    }
    // Information about each category from the public answer (KL divergence).
    // Only the asker can use the actual card that was shown.
    const gains = [0, 0, 0];
    let candidates = 0;
    for (const n of counts) if (n) candidates++;
    let solved = candidates === 3;
    let before = prior, beforeTotal = size;
    if (!exact && candidates <= 3) {
      // A rare response may be absent or look conclusive in a sample.
      // Recompute both the information and the logical finish in that case.
      const turn = {ask: asker, cards, reply, card: null};
      const after = solve({...state, turns: [...state.turns, turn], explainOnly: true});
      solved = after.solutions.length === 1;
      counts.set(after.envCount);
      matches = after.total;
      before = envCount;
      beforeTotal = total;
    }
    for (let x = 0; x < T; x++) if (counts[x] && before[x]) {
      const p = counts[x] / matches;
      gains[deck.catOf(x)] += p * Math.log2(p * beforeTotal / before[x]);
    }
    return {gains, solved};
  };
}

function solve(game, viewFor = null) {
  const {players, me, own, turns, counts} = game;
  const N = players.length, D = deckInfo(game), T = D.total;
  const fail = msg => { throw Error(msg); };
  // An event that is impossible by itself: point at it, explain why, and say whether removing it is enough.
  const who = p => (p === me ? 'tu' : players[p]), nm = c => D.names[c], list = cs => cs.map(nm).join(', ');
  const bad = (idx, reason) => {
    const e = Error(`Evento #${idx + 1} impossibile.`);
    e.turn = idx + 1; e.reasons = [reason];
    try { e.fixable = solve({...game, turns: turns.filter((_, i) => i !== idx), countOnly: true}).total > 0; } catch (x) { e.fixable = false; }
    throw e;
  };
  const isCard = c => Number.isInteger(c) && c >= 0 && c < T;
  if (D.sizes.some(s => s < 1)) fail('Ogni categoria deve avere almeno una carta.');
  if (N < 3 || N > MAX_PLAYERS || counts.length !== N || counts.some(c => !Number.isInteger(c) || c < 0) ||
      counts.reduce((a, b) => a + b, 0) !== T - 3 || own.length !== counts[me] || new Set(own).size !== own.length || !own.every(isCard))
    fail('Verifica numero di carte e giocatori. Devono esserci ' + (T - 3) + ' carte distribuite.');

  // ---- Constraints from the turns ----
  const ownSet = new Set(own);
  const allow = Array.from({length: N}, () => new Array(T).fill(true));
  const required = Array.from({length: N}, () => new Set());
  const groups = Array.from({length: N}, () => []);
  const behavior = Array.from({length: N}, () => []);
  const shown = Array.from({length: N}, () => new Set());
  const received = new Uint8Array(T);
  const repeatBias = game.preferRepeats === false ? 0 : REPEAT_BIAS;
  // Excluded envelopes: wrong accusations say "the envelope is not this combination".
  const excluded = [];
  turns.forEach((t, idx) => {
    const num = idx + 1, type = t.type || 'suggest';
    if (type === 'seen') {
      // A card seen by chance (a hand shown by mistake, a card dropped…): that player holds it.
      const {reply: p, card} = t;
      if (!Number.isInteger(p) || p < 0 || p >= N || !isCard(card)) fail('Evento ' + num + ' non valido.');
      if (p === me) { if (!ownSet.has(card)) bad(idx, `Carta vista in mano tua, ma ${nm(card)} non è tra le tue carte.`); }
      else { if (ownSet.has(card)) bad(idx, `${nm(card)} è una tua carta: non può essere in mano a ${who(p)}.`); required[p].add(card); }
      return;
    }
    if (type === 'accuse') {
      const {ask, cards} = t;
      if (!Number.isInteger(ask) || ask < 0 || ask >= N || !Array.isArray(cards) || cards.length !== 3 || !cards.every((c, j) => isCard(c) && D.catOf(c) === j))
        fail('Accusa ' + num + ' non valida.');
      if (!cards.some(c => ownSet.has(c))) excluded.push(cards.slice());
      return;
    }
    if (type !== 'suggest') fail('Evento ' + num + ' non valido.');
    const {ask, reply, cards, card} = t;
    if (!Number.isInteger(ask) || ask < 0 || ask >= N || !Number.isInteger(reply) || reply < -1 || reply >= N || reply === ask ||
        !Array.isArray(cards) || cards.length !== 3 || !cards.every((c, j) => isCard(c) && D.catOf(c) === j))
      fail('Turno ' + num + ' non valido.');
    const ownHit = cards.some(c => ownSet.has(c));
    for (let k = 1; k < N; k++) {
      const p = (ask + k) % N;
      if (p === reply) break;
      if (p === me && ownHit) bad(idx, `Hai ${list(cards.filter(c => ownSet.has(c)))}, una delle carte chieste da ${who(ask)}: ` +
        (reply < 0 ? 'nessuno ha risposto, ma avresti dovuto rispondere tu.' : `nell'ordine di gioco tocca a te rispondere prima di ${who(reply)}.`));
      for (const c of cards) allow[p][c] = false;
    }
    if (reply === me && !ownHit) bad(idx, `Hai risposto tu, ma non hai nessuna delle carte chieste (${list(cards)}).`);
    if (reply >= 0 && reply !== me) {
      const unknownCards = cards.filter(c => !ownSet.has(c));
      if (!unknownCards.length) bad(idx, `${who(reply)} ha risposto, ma le carte chieste (${list(cards)}) sono tutte tue.`);
      groups[reply].push({num, cards: unknownCards});
    }
    if (card !== null && card !== undefined && card !== -1) {
      if (reply < 0 || !cards.includes(card)) bad(idx, reply < 0 ? 'C’è una carta mostrata, ma nessuno ha risposto.' : `La carta mostrata (${nm(card)}) non è tra le tre chieste.`);
      if (reply === me) { if (!ownSet.has(card)) bad(idx, `Hai mostrato ${nm(card)}, ma non è tra le tue carte.`); shown[ask].add(card); }
      else {
        if (ownSet.has(card)) bad(idx, `${who(reply)} ha mostrato ${nm(card)}, ma è una tua carta.`);
        required[reply].add(card);
        if (ask === me) received[card] = 1; // Each card has exactly one holder.
      }
    }
    if (ask !== me) behavior[ask].push(cards.filter(c => !ownSet.has(c)));
  });

  // ---- Dealing order and holders ----
  const opp = players.map((_, i) => i).filter(i => i !== me); // holder h -> player
  const K = opp.length, ENV = K;
  const unknown = [...Array(T).keys()].filter(c => !ownSet.has(c)); // ordered by category
  const L = unknown.length;
  const pos = new Map(unknown.map((c, i) => [c, i]));
  let impossible = false;
  const reqBy = new Map();
  opp.forEach((p, h) => {
    for (const c of required[p]) {
      if (reqBy.has(c) && reqBy.get(c) !== h) impossible = true;
      reqBy.set(c, h);
    }
  });
  const holders = unknown.map(c => {
    if (reqBy.has(c)) { const h = reqBy.get(c); if (!allow[opp[h]][c]) impossible = true; return [h]; }
    const hs = [];
    opp.forEach((p, h) => { if (allow[p][c]) hs.push(h); });
    hs.push(ENV);
    return hs;
  });
  // Groups: only cards the player may hold; drop groups satisfied by a required card, duplicates and dominated ones.
  let gs = [];
  opp.forEach((p, h) => {
    for (const g of groups[p]) {
      if (g.cards.some(c => required[p].has(c))) continue;
      const cs = g.cards.filter(c => allow[p][c]).map(c => pos.get(c)).sort((a, b) => a - b);
      if (!cs.length) { impossible = true; continue; }
      gs.push({h, cards: cs, key: h + ':' + cs.join(',')});
    }
  });
  gs = [...new Map(gs.map(g => [g.key, g])).values()];
  gs = gs.filter(g => !gs.some(o => o !== g && o.h === g.h && o.cards.length < g.cards.length && o.cards.every(x => g.cards.includes(x))));
  const G = gs.length, WORDS = Math.max(1, Math.ceil(G / 30));
  const satisfies = unknown.map(() => new Map()), closes = unknown.map(() => []);
  gs.forEach((g, id) => {
    for (const i of g.cards) { const m = satisfies[i]; if (!m.has(g.h)) m.set(g.h, []); m.get(g.h).push(id); }
    closes[g.cards[g.cards.length - 1]].push(id);
  });
  const lastOfCat = [-1, -1, -1];
  unknown.forEach((c, i) => { lastOfCat[D.catOf(c)] = i; });
  if (lastOfCat.includes(-1)) impossible = true; // a whole category is in my hand

  // ---- Forward pass: layers of merged states ----
  const capRadix = [];
  let radix = 1;
  for (let h = 0; h < K; h++) { capRadix.push(radix); radix *= counts[opp[h]] + 1; }
  const numericKey = radix * 8 * Math.pow(2, G) < Number.MAX_SAFE_INTEGER;
  const keyOf = (capCode, env, bits) => {
    if (numericKey) { let k = capCode * 8 + env; for (let w = WORDS - 1; w >= 0; w--) k = k * 1073741824 + bits[w]; return k; }
    return capCode + ',' + env + ',' + bits.join(',');
  };
  const startBits = new Array(WORDS).fill(0);
  for (let id = 0; id < G; id++) startBits[(id / 30) | 0] |= 1 << (id % 30);
  const startCaps = opp.map(p => counts[p]);
  const startCode = startCaps.reduce((s, c, h) => s + c * capRadix[h], 0);
  // Counts every deal with the given holders per card: forward layers, backward counts B and the total.
  const run = hs => {
    // layer i: {caps[], code[], env[], bits[], F: number[], edges: [state -> [holder, next, ...]]}
    const layers = [{caps: [startCaps], code: [startCode], env: [0], bits: [startBits], F: [1], edges: []}];
    if (impossible || hs.some(h => !h.length)) return {layers, B: null, total: 0};
    for (let i = 0; i < L; i++) {
      const cur = layers[i], k = D.catOf(unknown[i]), flag = 1 << k;
      const next = {caps: [], code: [], env: [], bits: [], F: [], edges: []}, index = new Map();
      for (let s = 0; s < cur.F.length; s++) {
        const out = [];
        for (const h of hs[i]) {
          let caps = cur.caps[s], code = cur.code[s], env = cur.env[s], bits = cur.bits[s];
          if (h === ENV) { if (env & flag) continue; env |= flag; }
          else {
            if (!caps[h]) continue;
            caps = caps.slice(); caps[h]--; code -= capRadix[h];
            const sat = satisfies[i].get(h);
            if (sat) { bits = bits.slice(); for (const id of sat) bits[(id / 30) | 0] &= ~(1 << (id % 30)); }
          }
          if (closes[i].some(id => bits[(id / 30) | 0] & (1 << (id % 30)))) continue;
          if (i === lastOfCat[k] && !(env & flag)) continue;
          const key = keyOf(code, env, bits);
          let n = index.get(key);
          if (n === undefined) {
            n = next.F.length; index.set(key, n);
            next.caps.push(caps); next.code.push(code); next.env.push(env); next.bits.push(bits); next.F.push(0);
          }
          next.F[n] += cur.F[s];
          out.push(h, n);
        }
        cur.edges.push(out);
      }
      layers.push(next);
      if (!next.F.length) return {layers, B: null, total: 0};
    }
    const last = layers[L];
    const B = new Array(L + 1);
    B[L] = new Array(last.F.length).fill(1);
    for (let i = L - 1; i >= 0; i--) {
      const cur = layers[i], b = new Array(cur.F.length).fill(0);
      for (let s = 0; s < cur.F.length; s++) { const e = cur.edges[s]; let v = 0; for (let x = 0; x < e.length; x += 2) v += B[i + 1][e[x + 1]]; b[s] = v; }
      B[i] = b;
    }
    return {layers, B, total: B[0][0]};
  };
  // Marginals of a run: for every card, the number of deals that put it in the envelope / in each opponent's hand.
  const marginals = ({layers, B}, envCount, ownCounts, sign) => {
    for (let i = 0; i < L; i++) {
      const cur = layers[i], c = unknown[i];
      for (let s = 0; s < cur.F.length; s++) {
        const e = cur.edges[s], f = sign * cur.F[s];
        for (let x = 0; x < e.length; x += 2) {
          const m = f * B[i + 1][e[x + 1]];
          if (e[x] === ENV) envCount[c] += m; else ownCounts[opp[e[x]]][c] += m;
        }
      }
    }
  };
  // Each excluded envelope is counted by forcing its three cards into the envelope, then subtracted.
  const combos = [...new Map(excluded.map(x => [x.join(','), x])).values()];
  const forcedHolders = combo => unknown.map((c, i) => holders[i].filter(h => (c === combo[D.catOf(c)]) === (h === ENV)));
  const main = run(holders);
  const forced = main.total ? combos.map(x => run(forcedHolders(x))).filter(r => r.total) : [];
  const total = main.total - forced.reduce((a, r) => a + r.total, 0);
  if (!(total > 0.5)) { if (game.countOnly) return {total: 0}; throw conflictError(game); }
  if (game.countOnly) return {total};
  const {layers, B} = main;

  // ---- Marginals: who holds each card ----
  const envCount = new Array(T).fill(0);
  const ownCounts = Array.from({length: N}, () => new Array(T).fill(0));
  marginals(main, envCount, ownCounts, 1);
  for (const r of forced) marginals(r, envCount, ownCounts, -1);
  for (const c of own) ownCounts[me][c] = total;
  // Floating point: a card is certain exactly when every other holder received no mass at all.
  const tiny = total * 1e-9;
  for (let c = 0; c < T; c++) {
    if (Math.abs(envCount[c]) <= tiny) envCount[c] = 0;
    for (const r of ownCounts) if (Math.abs(r[c]) <= tiny) r[c] = 0;
    const masses = [envCount[c], ...ownCounts.map(r => r[c])], nz = masses.filter(m => m > 0);
    if (nz.length === 1) { if (envCount[c] > 0) envCount[c] = total; else ownCounts.forEach(r => { if (r[c] > 0) r[c] = total; }); }
  }

  // ---- Joint envelope distribution: second forward pass carrying (suspect, weapon) identity ----
  const [SS, SW, SR] = D.sizes, V = SS * SW;
  const joint = new Float64Array(V * SR);
  {
    let vec = [new Float64Array(V)]; vec[0][0] = 1;
    for (let i = 0; i < L; i++) {
      const cur = layers[i], c = unknown[i], k = D.catOf(c), local = c - D.offsets[k];
      const nextVec = Array.from({length: layers[i + 1].F.length}, () => null);
      for (let s = 0; s < cur.F.length; s++) {
        const e = cur.edges[s], v = vec[s];
        for (let x = 0; x < e.length; x += 2) {
          const n = e[x + 1];
          if (e[x] === ENV && k === 2) { const b = B[i + 1][n]; for (let j = 0; j < V; j++) if (v[j]) joint[j * SR + local] += v[j] * b; }
          let t = nextVec[n]; if (!t) t = nextVec[n] = new Float64Array(V);
          if (e[x] === ENV && k === 0) { t[local * SW] += v[0]; }
          else if (e[x] === ENV && k === 1) { for (let a = 0; a < SS; a++) t[a * SW + local] += v[a * SW]; }
          else for (let j = 0; j < V; j++) t[j] += v[j];
        }
      }
      vec = nextVec;
    }
  }
  const envIndex = cards => (cards[0] * SW + (cards[1] - D.offsets[1])) * SR + (cards[2] - D.offsets[2]);
  const excludedIds = new Set(combos.map(envIndex));
  for (const id of excludedIds) joint[id] = 0;
  const E = [];
  for (let j = 0; j < V; j++) for (let r = 0; r < SR; r++) {
    const m = joint[j * SR + r];
    if (m > 0) E.push({cards: [Math.floor(j / SW), D.offsets[1] + (j % SW), D.offsets[2] + r], count: m, weight: m});
  }
  if (game.envOnly) return {total, solutions: E.length};
  if (game.explainOnly) return {total, envCount, ownCounts, solutions: E};

  // ---- Posterior samples (all distributions when few) ----
  let seed = game.seed ?? 123456789;
  const rand = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const allRooms = [...Array(SR).keys()].map(r => D.offsets[2] + r);
  const rooms = (game.rooms || []).filter(c => allRooms.includes(c));
  const candidateRooms = rooms.length ? rooms : allRooms;
  const exact = main.total * candidateRooms.length <= (game.exactBudget ?? EXACT_BUDGET);
  const samples = [];
  const owner = new Array(T).fill(-1);
  for (const c of own) owner[c] = me;
  const envId = () => { const e = unknown.filter(c => owner[c] === -1); return (e[0] * SW + (e[1] - D.offsets[1])) * SR + (e[2] - D.offsets[2]); };
  const weights = game.behavior ? game.weights || [1, .9, .8, .02] : null;
  const behaviorWeight = () => {
    if (!weights) return 1;
    let w = 1;
    opp.forEach(p => { for (const m of new Set(behavior[p].map(x => x.join(',')))) { const hit = m.split(',').filter(c => owner[+c] === p).length; w *= Math.max(1e-6, weights[hit] ?? 1); } });
    return w;
  };
  const record = () => samples.push({owner: owner.slice(), env: envId(), weight: behaviorWeight()});
  if (exact) {
    const walk = (i, s) => {
      if (i === L) { if (!excludedIds.has(envId())) record(); return; }
      const e = layers[i].edges[s];
      for (let x = 0; x < e.length; x += 2) {
        if (!B[i + 1][e[x + 1]]) continue;
        owner[unknown[i]] = e[x] === ENV ? -1 : opp[e[x]];
        walk(i + 1, e[x + 1]);
      }
      owner[unknown[i]] = -1;
    };
    walk(0, 0);
  } else {
    // Backward sampling is exact for the unrestricted deals; excluded envelopes are rejected.
    const count = game.samples ?? SAMPLES;
    for (let tries = 0; samples.length < count && tries < count * 200; tries++) {
      let s = 0;
      for (let i = 0; i < L; i++) {
        const e = layers[i].edges[s];
        let r = rand() * B[i][s], pick = -1;
        for (let x = 0; x < e.length; x += 2) { r -= B[i + 1][e[x + 1]]; if (r <= 0 && B[i + 1][e[x + 1]]) { pick = x; break; } }
        if (pick < 0) for (let x = e.length - 2; x >= 0; x -= 2) if (B[i + 1][e[x + 1]]) { pick = x; break; }
        owner[unknown[i]] = e[pick] === ENV ? -1 : opp[e[pick]];
        s = e[pick + 1];
      }
      if (!excludedIds.has(envId())) record();
      for (const c of unknown) owner[c] = -1;
    }
  }

  if (viewFor != null) return {
    solutions: E.length,
    observe: E.length > 1 ? publicView(game, samples, exact, viewFor, D, envCount, total) : null
  };

  // ---- Behavioural weights: ratio estimates on top of exact counts (exact when all distributions are enumerated) ----
  const weighted = !!weights && weights.some(w => w !== 1);
  let envWeight = envCount.slice(), ownWeights = ownCounts.map(r => r.slice());
  if (weighted) {
    const meanW = samples.reduce((a, s) => a + s.weight, 0) / samples.length;
    const ratio = (sel) => { let n = 0, w = 0; for (const s of samples) if (sel(s)) { n++; w += s.weight; } return n ? (w / n) / meanW : 1; };
    for (const c of unknown) {
      envWeight[c] = envCount[c] * ratio(s => s.owner[c] === -1);
      for (const p of opp) ownWeights[p][c] = ownCounts[p][c] * ratio(s => s.owner[c] === p);
      const sum = envWeight[c] + opp.reduce((a, p) => a + ownWeights[p][c], 0);
      envWeight[c] *= total / sum; for (const p of opp) ownWeights[p][c] *= total / sum;
    }
    for (const sol of E) { const id = envIndex(sol.cards); sol.weight = sol.count * ratio(s => s.env === id); }
    const sw = E.reduce((a, s) => a + s.weight, 0);
    for (const sol of E) sol.weight *= total / sw;
  }
  const sum = samples.reduce((a, s) => a + s.weight, 0);
  for (const s of samples) s.weight /= sum;

  // ---- Rivals: how close each opponent is to the solution ----
  // For a few deals drawn from the posterior, the engine is run from each opponent's point of view: his hand, the cards
  // shown to him (drawn when the responder had several), and every public event. The number of envelopes he cannot
  // exclude measures how close he is. It assumes he deduces as well as this app does.
  const worlds = [];
  const protect = game.discreet === true && E.length > 1;
  const rivals = (() => {
    if (game.rivals === false) return [];
    const RUNS = game.rivalRuns ?? 20;
    const out = opp.map(p => turns.some(t => typeOf(t) === 'accuse' && t.ask === p));
    const stats = opp.map(() => ({know: 0, logs: 0, runs: 0}));
    const FIRST = Math.min(6, RUNS), FAR = 20;
    for (let n = 0; n < RUNS; n++) {
      // Nobody is close after a first round: more precision would not change the advice.
      if (n === FIRST && stats.every((st, h) => out[h] || !st.runs || Math.pow(2, st.logs / st.runs) > FAR)) break;
      let r = rand(), pick = 0;
      while (pick < samples.length - 1 && (r -= samples[pick].weight) > 0) pick++;
      const o = samples[pick].owner;
      const world = {owner: o, views: []};
      if (protect) worlds.push(world);
      opp.forEach((p, h) => {
        if (out[h]) return;
        const view = turns.filter(t => typeOf(t) !== 'seen').map(t => {
          if (typeOf(t) !== 'suggest') return t;
          let card = null;
          if (t.ask === p && t.reply >= 0) {
            if (t.reply === me) card = t.card;
            else { const m = t.cards.filter(c => o[c] === t.reply); card = m[Math.floor(rand() * m.length)]; }
          }
          return {ask: t.ask, reply: t.reply, cards: t.cards, card};
        });
        const hand = [];
        for (let c = 0; c < T; c++) if (o[c] === p) hand.push(c);
        const perspective = {players, me: p, own: hand, counts, turns: view, deck: game.deck};
        const v = protect
          ? solve({...perspective, rooms: [D.offsets[2]], samples: 1024, exactBudget: 1024, seed: seed + p}, me)
          : solve({...perspective, envOnly: true});
        if (v.observe) world.views.push({player: p, observe: v.observe});
        stats[h].runs++; stats[h].logs += Math.log2(v.solutions); if (v.solutions === 1) stats[h].know++;
      });
    }
    return opp.map((p, h) => ({player: p, eliminated: out[h], runs: stats[h].runs,
      know: stats[h].runs ? stats[h].know / stats[h].runs : 0, combos: stats[h].runs ? Math.pow(2, stats[h].logs / stats[h].runs) : null}));
  })();

  // ---- Strategy: expected entropy reduction of the solution for each suggestion I can make ----
  const ENVS = SS * SW * SR, NS = samples.length;
  const dist = new Uint8Array(NS * T), envOf = new Uint32Array(NS), wOf = new Float64Array(NS);
  samples.forEach((s, i) => {
    envOf[i] = s.env; wOf[i] = s.weight;
    for (let c = 0; c < T; c++) { const o = s.owner[c]; dist[i * T + c] = o < 0 || o === me ? 0 : (o - me + N) % N; }
  });
  const xlogx = z => (z > 0 ? z * Math.log2(z) : 0);
  const prior = new Float64Array(ENVS);
  for (let i = 0; i < NS; i++) prior[envOf[i]] += wOf[i];
  let H = 0; for (const z of prior) H -= xlogx(z);
  // Per-category entropy, for players who want to find the room (or weapon, or culprit) first.
  const catSizes = [SS, SW, SR], catOfEnv = [new Uint8Array(ENVS), new Uint8Array(ENVS), new Uint8Array(ENVS)];
  for (let e = 0; e < ENVS; e++) { catOfEnv[0][e] = Math.floor(e / (SW * SR)); catOfEnv[1][e] = Math.floor(e / SR) % SW; catOfEnv[2][e] = e % SR; }
  const proj = catSizes.map(n => new Float64Array(n));
  const Hcat = [0, 1, 2].map(k => { proj[k].fill(0); for (let e = 0; e < ENVS; e++) proj[k][catOfEnv[k][e]] += prior[e]; let h = 0; for (const z of proj[k]) h -= xlogx(z); proj[k].fill(0); return h; });
  // Observation key: 0 = nobody responds, otherwise 1 + seat*T + shown card.
  const KEYS = 1 + N * T, obsTotal = new Float64Array(KEYS), obsEnv = new Float64Array(KEYS * ENVS), touched = [];
  // Public part of the answer: everybody sees who answers (or that nobody does), not the card. Its information about
  // the envelope, measured on my own posterior, estimates how much the table learns from my suggestion.
  const pubTotal = new Float64Array(N + 1), pubEnv = new Float64Array((N + 1) * ENVS);
  // A single envelope in a sample is only a candidate. Check it against all
  // legal deals, including rare ones the sampler may have missed.
  const decisive = (cards, key) => {
    if (exact) return true;
    if (!key) {
      // Silence puts every requested card outside my hand in the envelope.
      return E.filter(s => cards.every((c, j) => ownSet.has(c) || s.cards[j] === c)).length === 1;
    }
    const reply = Math.floor((key - 1) / T), card = (key - 1) % T;
    const turn = {ask: me, reply, cards, card};
    return solve({...game, turns: [...turns, turn], envOnly: true}).solutions === 1;
  };
  const active = rivals.filter(r => !r.eliminated && r.runs).sort((a,b) => a.combos - b.combos);
  // Use the same hidden hands for every suggestion. Count a newly solved
  // rival only once per world, and only if I cannot finish on my turn.
  function evaluateExposure(move, finishing) {
    const impact = active.map(r => ({player: r.player, gains: [0,0,0], risk: 0}));
    const byPlayer = new Map(impact.map(x => [x.player, x]));
    let risk = 0;
    for (const {owner, views} of worlds) {
      let reply = -1;
      for (let d = 1; d < N; d++) {
        const seat = (me + d) % N;
        if (move.cards.some(c => owner[c] === seat)) { reply = seat; break; }
      }
      let threatened = false;
      for (const {player, observe} of views) {
        const info = observe(move.cards, reply), item = byPlayer.get(player);
        for (let k = 0; k < 3; k++) item.gains[k] += info.gains[k] / worlds.length;
        if (info.solved) {
          item.risk = Math.min(1, item.risk + 1 / worlds.length);
          threatened = true;
        }
      }
      if (!threatened) continue;
      let finish = Number(finishing.has(0));
      if (reply >= 0) {
        const options = move.cards.filter(c => owner[c] === reply);
        const repeats = options.filter(c => received[c]);
        const chance = list => list.filter(c => finishing.has(1 + reply*T + c)).length / list.length;
        finish = repeats.length ? repeatBias * chance(repeats) + (1 - repeatBias) * chance(options) : chance(options);
      }
      risk += (1 - finish) / worlds.length;
    }
    // Give the leader half the weight, the whole table the other half.
    const exposure = [0, 1, 2].map(k => impact.length
      ? (impact[0].gains[k] + impact.reduce((sum, x) => sum + x.gains[k], 0) / impact.length) / 2 : 0);
    move.impact = impact;
    move.risk = Math.min(1, risk);
    move.exposure = exposure;
    move.advantage = move.gain - exposure.reduce((a, b) => a + b, 0) + 2 * (move.resolve - move.risk);
  }
  const strategy = [];
  for (let a = 0; a < SS; a++) for (let b = D.offsets[1]; b < D.offsets[2]; b++) for (const c of candidateRooms) {
    const q = [a, b, c];
    const finishing = new Set();
    let resolve = 0;
    for (let i = 0; i < NS; i++) {
      const o = i * T, w = wOf[i], e = envOf[i];
      let best = 99, m0 = -1, m1 = -1, m2 = -1;
      for (const x of q) { const d = dist[o + x]; if (!d) continue; if (d < best) { best = d; m0 = x; m1 = m2 = -1; } else if (d === best) { if (m1 < 0) m1 = x; else m2 = x; } }
      const add = (key, share) => {
        if (!obsTotal[key]) touched.push(key);
        obsTotal[key] += share; obsEnv[key * ENVS + e] += share;
      };
      const pk = best === 99 ? 0 : 1 + (me + best) % N;
      pubTotal[pk] += w; pubEnv[pk * ENVS + e] += w;
      if (best === 99) { add(0, w); continue; }
      const seat = (me + best) % N, n = 1 + (m1 >= 0) + (m2 >= 0);
      const repeats = received[m0] + (m1 >= 0 ? received[m1] : 0) + (m2 >= 0 ? received[m2] : 0);
      const bias = repeats && repeats < n ? repeatBias : 0;
      const share = w * (1 - bias) / n, extra = bias ? w * bias / repeats : 0;
      for (const x of [m0, m1, m2]) if (x >= 0) add(1 + seat * T + x, share + received[x] * extra);
    }
    let conditional = 0;
    const condCat = [0, 0, 0];
    for (const key of touched) {
      const t = obsTotal[key];
      const base = key * ENVS;
      let h = 0, possibilities = 0;
      for (let e = 0; e < ENVS; e++) {
        const v = obsEnv[base + e];
        if (!v) continue;
        possibilities++;
        h -= xlogx(v / t); obsEnv[base + e] = 0;
        for (let k = 0; k < 3; k++) proj[k][catOfEnv[k][e]] += v;
      }
      for (let k = 0; k < 3; k++) { let hk = 0; const a = proj[k]; for (let x = 0; x < a.length; x++) if (a[x]) { hk -= xlogx(a[x] / t); a[x] = 0; } condCat[k] += t * hk; }
      if (possibilities === 1 && E.length > 1 && decisive(q, key)) {
        resolve += t;
        finishing.add(key);
      }
      conditional += t * h; obsTotal[key] = 0;
    }
    const guaranteed = exact && finishing.size === touched.length && touched.length > 0;
    touched.length = 0;
    const gains = [0, 1, 2].map(k => Math.max(0, Hcat[k] - condCat[k]));
    let pubCond = 0;
    const pubCat = [0, 0, 0], noAnswer = pubTotal[0];
    for (let k = 0; k <= N; k++) {
      const t = pubTotal[k]; if (!t) continue;
      let h = 0;
      for (let e = 0; e < ENVS; e++) {
        const v = pubEnv[k * ENVS + e];
        if (v) { h -= xlogx(v / t); pubEnv[k * ENVS + e] = 0; proj[0][catOfEnv[0][e]] += v; proj[1][catOfEnv[1][e]] += v; proj[2][catOfEnv[2][e]] += v; }
      }
      for (let j = 0; j < 3; j++) { let hk = 0; const a = proj[j]; for (let x = 0; x < a.length; x++) if (a[x]) { hk -= xlogx(a[x] / t); a[x] = 0; } pubCat[j] += t * hk; }
      pubCond += t * h; pubTotal[k] = 0;
    }
    // leaks[k]: what the table learns about one category (e.g. the room) from who answers.
    const leaks = [0, 1, 2].map(j => Math.max(0, Hcat[j] - pubCat[j]));
    // Keep the original metric for clients that compare the proposed triple itself.
    const win = q.some(c => ownSet.has(c)) ? 0 : noAnswer;
    const move = {cards: q, gain: Math.max(0, H - conditional), gains, leak: Math.max(0, H - pubCond), leaks, noAnswer, win, guaranteed, resolve: Math.min(1, resolve)};
    if (worlds.length && active.length) evaluateExposure(move, finishing);
    strategy.push(move);
  }
  strategy.sort((a, b) => b.gain - a.gain || b.win - a.win);
  // Best weapon for every suspect and room: lets the interface weigh other goals (e.g. moving an opponent's pawn).
  const bySuspectRoom = new Map();
  for (const s of strategy) { const k = s.cards[0] + ',' + s.cards[2]; if (!bySuspectRoom.has(k)) bySuspectRoom.set(k, s); }
  // Objective: the whole solution, or one category first (game.focus = 0 culprit, 1 weapon, 2 room). Once that
  // category is settled every move scores 0 on it, and the total information decides.
  const focus = [0, 1, 2].includes(game.focus) ? game.focus : null;
  const bestGain = strategy[0]?.gain ?? 0, margin = exact ? 1e-9 : TIE_MARGIN;
  // Rounded so that floating-point noise does not decide the order of equal moves.
  for (const s of strategy) s.score = Math.round((focus == null ? s.gain : s.gains[focus]) * 1e9) / 1e9;
  strategy.sort((a, b) => b.score - a.score || b.gain - a.gain || b.win - a.win);
  const bestScore = strategy[0]?.score ?? 0;
  const compareResolve = (a, b) => Math.round(b.resolve * 1e9) - Math.round(a.resolve * 1e9);
  if (focus == null) {
    // Break information ties by the probability of solving after any observation.
    for (const s of strategy) s.tie = bestScore - s.score <= margin;
  } else {
    // Discretion: within 10% of the best information on the target, fill the other two places with my own cards
    // (nobody can show them, and listeners cannot tell what I am looking for) and avoid naming cards certainly in
    // the envelope (an unanswered suggestion would point at them).
    // A "plug" is a card certainly held by an opponent: somebody always answers, so the table never sees an
    // unanswered suggestion, the clearest public sign of what is in the envelope.
    const tol = Math.max(margin, 0.1 * bestScore);
    const holderOf = c => { for (let p = 0; p < N; p++) if (p !== me && ownCounts[p][c] === total) return p; return -1; };
    for (const s of strategy) {
      const others = s.cards.filter(c => D.catOf(c) !== focus);
      s.mine = others.filter(c => ownSet.has(c)).length;
      s.revealing = others.filter(c => envCount[c] === total).length;
      s.disc = s.mine - 2 * s.revealing;
      const plug = others.find(c => holderOf(c) >= 0);
      s.plug = plug == null ? null : {card: plug, player: holderOf(plug)};
      s.hide = s.leaks[focus];
      s.ok = bestScore - s.score <= tol;
    }
    // Within tolerance prefer solving now. For equal chances, prefer
    // discretion, then avoiding silence, then using my own cards.
    const leakStep = s => Math.round(s.hide * 20), silent = s => Math.round(s.noAnswer * 20);
    strategy.sort((a, b) => (b.ok - a.ok) || (a.ok ? compareResolve(a, b) || leakStep(a) - leakStep(b) || silent(a) - silent(b) || b.disc - a.disc : 0) || b.score - a.score || b.gain - a.gain || b.win - a.win);
    const top = strategy[0];
    for (const s of strategy) s.tie = s.ok && leakStep(s) === leakStep(top) && silent(s) === silent(top) && s.disc === top.disc && top.score - s.score <= margin && Math.abs(top.gain - s.gain) <= margin;
  }
  let tieCount = strategy.filter(s => s.tie).length;
  const order = new Map(strategy.map((s, i) => [s, i]));
  strategy.sort((a, b) => (b.tie - a.tie) || (a.tie ? compareResolve(a, b) || b.win - a.win : 0) || order.get(a) - order.get(b));

  if (worlds.length && active.length) {
    // Preserve the selected objective. With no remaining information on
    // that category, use the whole envelope as the reference instead.
    const reference = strategy[0];
    const eligible = s => {
      if (s === reference) return true;
      if (focus != null && bestScore > 1e-9 ? !s.ok : s.gain < 0.75 * bestGain) return false;
      // In room-first play keep the existing camouflage on suspect and
      // weapon. Do not trade either away just to improve our total gain.
      return focus !== 2 || (s.risk <= reference.risk &&
        s.exposure[0] <= reference.exposure[0] && s.exposure[1] <= reference.exposure[1]);
    };
    const rank = s => {
      if (s.guaranteed) return Infinity;
      return eligible(s) ? Math.round(s.advantage * 20) : -Infinity;
    };
    strategy.sort((a,b) => rank(b) - rank(a));
    const top = strategy[0];
    tieCount = 0;
    for (const s of strategy) {
      s.tie = rank(s) === rank(top) && Math.abs(top.score - s.score) <= margin;
      if (s.tie) tieCount++;
    }
    strategy.sort((a,b) => b.tie - a.tie);
  }
  return {
    total, totalW: total, solutions: E.sort((a, b) => b.weight - a.weight), envCount, envWeight, ownCounts, ownWeights,
    groups: groups.map(g => g.map(x => ({num: x.num, cards: x.cards}))), shown: shown.map(s => [...s]),
    rivals, strategy: strategy.slice(0, 8), moves: [...bySuspectRoom.values()], bestGain, focus, tieCount, tieMargin: margin, sampleCount: samples.length, exactStrategy: exact, weighted,
  };
}

// Adding turns can only remove distributions, so the first inconsistent prefix is found by binary search.
function conflictError(game) {
  const ok = turns => { try { return solve({...game, turns, countOnly: true}).total > 0; } catch (e) { return false; } };
  const n = game.turns.length;
  if (!ok([])) { const e = Error('Nessuna distribuzione compatibile già senza turni: controlla giocatori, numero di carte e le tue carte.'); e.turn = 0; return e; }
  let lo = 0, hi = n;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ok(game.turns.slice(0, mid))) lo = mid; else hi = mid; }
  const without = n > 1 && ok(game.turns.filter((_, i) => i !== hi - 1));
  const e = Error('Contraddizione al turno #' + hi + ': non è compatibile con i turni precedenti. ' +
    (without ? 'Senza il turno #' + hi + ' la partita torna coerente.' : "L'errore può essere in questo turno o in uno precedente."));
  e.turn = hi; e.fixable = without;
  try { e.reasons = explainConflict(game, hi - 1); } catch (x) { e.reasons = []; }
  return e;
}

// Why event idx cannot follow the previous ones: what the earlier events make certain that this one denies.
// Each certainty is exact (a marginal over all compatible deals); joint conflicts get a general explanation.
function explainConflict(game, idx) {
  const t = game.turns[idx], D = deckInfo(game), N = game.players.length, me = game.me;
  const r = solve({...game, turns: game.turns.slice(0, idx), explainOnly: true, rivals: false});
  const name = c => D.names[c], who = p => (p === me ? 'tu' : game.players[p]);
  const has = (p, c) => r.ownCounts[p][c] === r.total, never = (p, c) => r.ownCounts[p][c] === 0;
  // Where a card certainly is, if known.
  const where = c => {
    if (r.envCount[c] === r.total) return 'è nella busta';
    for (let p = 0; p < N; p++) if (has(p, c)) return p === me ? 'ce l’hai tu' : 'ce l’ha ' + who(p);
    return null;
  };
  const cannot = (p, c) => { const w = where(c); return `${who(p)} non può avere ${name(c)}: ${w || 'i turni precedenti lo escludono'}.`; };
  const reasons = [], type = t.type || 'suggest';
  if (type === 'accuse') {
    const left = r.solutions.filter(s => s.cards.join() !== t.cards.join());
    if (!left.length) reasons.push(r.solutions.length === 1
      ? `${name(t.cards[0])} · ${name(t.cards[1])} · ${name(t.cards[2])} era l'unica soluzione rimasta: un'accusa sbagliata con questa combinazione è impossibile.`
      : 'Dopo questa accusa non resta nessuna soluzione possibile.');
  } else if (type === 'seen') {
    if (never(t.reply, t.card)) reasons.push(cannot(t.reply, t.card));
  } else {
    for (let k = 1; k < N; k++) {
      const p = (t.ask + k) % N;
      if (p === t.reply) break;
      for (const c of t.cards) if (has(p, c)) reasons.push(`${who(p)} non ha risposto, ma ha sicuramente ${name(c)}.`);
    }
    if (t.reply >= 0 && t.reply !== me) {
      const card = t.card ?? -1;
      if (card >= 0) { if (never(t.reply, card)) reasons.push(cannot(t.reply, card)); }
      else {
        const options = t.cards.filter(c => !game.own.includes(c));
        if (options.every(c => never(t.reply, c)))
          reasons.push(`${who(t.reply)} ha risposto, ma non può avere nessuna delle carte chieste: ` +
            options.map(c => `${name(c)} (${where(c) || 'esclusa dai turni precedenti'})`).join(', ') + '.');
      }
    }
  }
  if (!reasons.length) reasons.push('Ogni carta presa da sola è possibile, ma non tutte insieme: per esempio a un giocatore risulterebbero più carte di quante ne ha in mano.');
  return reasons;
}

if (typeof module !== 'undefined') module.exports = {solve, deckInfo, CARDS, CATEGORIES, CLASSIC_DECK, MAX_PLAYERS};
