const assert=require('node:assert/strict');const {solve}=require('./engine');const demo=require('./demo');
const base={...demo,turns:[],rooms:[15]};
let r=solve(base);assert.equal(r.total,32288256000);assert.equal(r.solutions.length,192);assert.equal(r.envCount.reduce((a,b)=>a+b,0),3*r.total);for(let p=0;p<6;p++)assert.equal(r.ownCounts[p].reduce((a,b)=>a+b,0),3*r.total);
r=solve({...demo,turns:demo.turns.slice(0,16),rooms:[13,17,20]});assert.equal(r.solutions.length,57);assert.deepEqual(r.strategy[0].cards,[4,6,17]);
r=solve({...demo,turns:demo.turns.slice(0,28)});assert.equal(r.total,136);assert.equal(r.solutions.length,12);assert.deepEqual(r.strategy[0].cards,[0,6,15]);assert.ok(Math.abs(r.strategy[0].win-40/136)<1e-10);
r=solve(demo);assert.equal(r.solutions.length,1);assert.deepEqual(r.solutions[0].cards,[0,6,15]);assert.equal(r.total,40);
const weighted=solve({...demo,behavior:true});assert.equal(weighted.total,r.total);assert.deepEqual(weighted.solutions[0].cards,r.solutions[0].cards);
assert.throws(()=>solve({...demo,turns:[{ask:0,reply:-1,cards:[0,6,13],card:null},{ask:1,reply:2,cards:[0,6,13],card:null}]}),e=>e.turn===2&&/Contraddizione al turno #2/.test(e.message));
const corrupt={...demo,turns:demo.turns.slice(0,20).map((t,i)=>i===9?{...t,reply:-1,card:null}:t)};
assert.throws(()=>solve(corrupt),e=>e.turn===10&&/Senza il turno #10/.test(e.message));
assert.equal(solve({...corrupt,turns:corrupt.turns.slice(0,9),countOnly:true}).total>0,true);
r=solve({...demo,turns:demo.turns.slice(0,28)});assert.equal(r.exactStrategy,true);assert.equal(r.strategy[0].tie,true);assert.ok(r.tieCount>=1);
r=solve({...demo,turns:demo.turns.slice(0,4),rooms:[]});assert.equal(r.exactStrategy,false);assert.ok(r.strategy.slice(0,r.tieCount).every(s=>s.tie&&r.strategy[0].gain-s.gain<=r.tieMargin+0.1));
for(let i=1;i<Math.min(r.tieCount,r.strategy.length);i++)assert.ok(r.strategy[i-1].resolve>=r.strategy[i].resolve-1e-9);
r=solve({...demo,turns:demo.turns.slice(0,16),rooms:[15]});assert.equal(r.exactStrategy,true);
console.log('OK: conteggi iniziali, margini, replay, strategia, pareggi, soglia esatta, modello comportamentale, contraddizioni e turno colpevole.');
// Non-classic decks: compare with brute-force enumeration on small decks with random turns.
{
  const {solve: S} = require('./engine');
  const rng = seed => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const deckOf = sizes => ({suspects: Array.from({length: sizes[0]}, (_, i) => 's' + i), weapons: Array.from({length: sizes[1]}, (_, i) => 'w' + i), rooms: Array.from({length: sizes[2]}, (_, i) => 'r' + i)});
  for (const [sizes, N, seed] of [[[3, 3, 4], 3, 1], [[3, 4, 4], 3, 2], [[4, 3, 5], 4, 3], [[3, 3, 5], 4, 4]]) {
    const r = rng(seed), T = sizes[0] + sizes[1] + sizes[2], off = [0, sizes[0], sizes[0] + sizes[1]];
    const env = [0, 1, 2].map(k => off[k] + Math.floor(r() * sizes[k]));
    const rest = [...Array(T).keys()].filter(c => !env.includes(c));
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const counts = Array.from({length: N}, (_, i) => Math.floor(rest.length / N) + (i < rest.length % N ? 1 : 0));
    const hands = []; let o = 0; for (const c of counts) { hands.push(rest.slice(o, o + c)); o += c; }
    const turns = [];
    for (let t = 0; t < 8; t++) {
      const ask = t % N, cards = [0, 1, 2].map(k => off[k] + Math.floor(r() * sizes[k]));
      let reply = -1, card = null;
      for (let k = 1; k < N; k++) { const p = (ask + k) % N, m = cards.filter(c => hands[p].includes(c)); if (m.length) { reply = p; card = ask === 0 || p === 0 ? m[0] : null; break; } }
      turns.push({ask, reply, cards, card});
    }
    const game = {players: Array.from({length: N}, (_, i) => 'P' + i), me: 0, counts, own: hands[0], turns, deck: deckOf(sizes)};
    // Brute force: assign every unknown card to an opponent or the envelope.
    const unknown = [...Array(T).keys()].filter(c => !hands[0].includes(c)), owner = new Array(T).fill(-1);
    for (const c of hands[0]) owner[c] = 0;
    let total = 0; const envCount = new Array(T).fill(0), sol = new Map();
    const consistent = () => {
      for (const [k, cat] of [[0, 0], [1, 1], [2, 2]]) if (unknown.filter(c => owner[c] === -1 && (c >= off[cat] && c < (cat < 2 ? off[cat + 1] : T))).length !== 1) return false;
      for (const t of turns) {
        for (let k = 1; k < N; k++) { const p = (t.ask + k) % N; if (p === t.reply) break; if (t.cards.some(c => owner[c] === p)) return false; }
        if (t.reply >= 0 && !t.cards.some(c => owner[c] === t.reply)) return false;
        if (t.card != null && owner[t.card] !== t.reply) return false;
      }
      return true;
    };
    const left = counts.slice();
    (function go(i) {
      if (i === unknown.length) {
        if (!consistent()) return;
        total++; const e = unknown.filter(c => owner[c] === -1);
        for (const c of e) envCount[c]++; sol.set(e.join(), 1); return;
      }
      const c = unknown[i];
      for (let p = 1; p < N; p++) if (left[p]) { left[p]--; owner[c] = p; go(i + 1); left[p]++; }
      owner[c] = -1; go(i + 1);
    })(0);
    const res = S(game);
    assert.equal(res.total, total, 'totale mazzo ' + sizes);
    assert.equal(res.solutions.length, sol.size, 'soluzioni mazzo ' + sizes);
    assert.ok(res.solutions.some(x => x.cards.join() === env.join()), 'soluzione vera');
    for (let c = 0; c < T; c++) assert.ok(Math.abs(res.envCount[c] - envCount[c]) < 1e-9, 'busta carta ' + c);
  }
  // Validation follows the deck size.
  assert.throws(() => S({players: ['a', 'b', 'c'], me: 0, counts: [6, 6, 6], own: [0, 1, 2, 6, 7, 12], turns: [], deck: {suspects: ['a', 'b', 'c', 'd', 'e', 'f'], weapons: Array(7).fill('w'), rooms: Array(9).fill('r')}}), /19 carte distribuite/);
  console.log('OK: mazzi non classici confrontati con enumerazione completa.');
}
// Wrong accusations and cards seen by chance, compared with brute force.
{
  const {solve: S} = require('./engine');
  const rng = seed => () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  for (const [sizes, N, seed] of [[[3, 3, 4], 3, 11], [[3, 4, 4], 4, 12], [[4, 3, 4], 3, 13]]) {
    const r = rng(seed), T = sizes[0] + sizes[1] + sizes[2], off = [0, sizes[0], sizes[0] + sizes[1]];
    const deck = {suspects: Array.from({length: sizes[0]}, (_, i) => 's' + i), weapons: Array.from({length: sizes[1]}, (_, i) => 'w' + i), rooms: Array.from({length: sizes[2]}, (_, i) => 'r' + i)};
    const env = [0, 1, 2].map(k => off[k] + Math.floor(r() * sizes[k]));
    const rest = [...Array(T).keys()].filter(c => !env.includes(c));
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const counts = Array.from({length: N}, (_, i) => Math.floor(rest.length / N) + (i < rest.length % N ? 1 : 0));
    const hands = []; let o = 0; for (const c of counts) { hands.push(rest.slice(o, o + c)); o += c; }
    const turns = [];
    for (let t = 0; t < 4; t++) {
      const ask = t % N, cards = [0, 1, 2].map(k => off[k] + Math.floor(r() * sizes[k]));
      let reply = -1;
      for (let k = 1; k < N; k++) { const p = (ask + k) % N; if (cards.some(c => hands[p].includes(c))) { reply = p; break; } }
      turns.push({ask, reply, cards, card: null});
    }
    // Two wrong accusations among cards I do not hold, and one card seen in player 1's hand.
    let added = 0;
    while (added < 2) {
      const cards = [0, 1, 2].map(k => off[k] + Math.floor(r() * sizes[k]));
      if (cards.join() === env.join() || cards.some(c => hands[0].includes(c))) continue;
      turns.push({type: 'accuse', ask: 1 + added % (N - 1), cards}); added++;
    }
    turns.push({type: 'seen', reply: 1, card: hands[1][0]});
    const game = {players: Array.from({length: N}, (_, i) => 'P' + i), me: 0, counts, own: hands[0], turns, deck};
    const unknown = [...Array(T).keys()].filter(c => !hands[0].includes(c)), owner = new Array(T).fill(-1);
    for (const c of hands[0]) owner[c] = 0;
    let total = 0; const envCount = new Array(T).fill(0), own1 = new Array(T).fill(0);
    const ok = () => {
      const e = unknown.filter(c => owner[c] === -1);
      if ([0, 1, 2].some(k => e.filter(c => c >= off[k] && c < (k < 2 ? off[k + 1] : T)).length !== 1)) return false;
      for (const t of turns) {
        if (t.type === 'accuse') { if (t.cards.every(c => owner[c] === -1)) return false; continue; }
        if (t.type === 'seen') { if (owner[t.card] !== t.reply) return false; continue; }
        for (let k = 1; k < N; k++) { const p = (t.ask + k) % N; if (p === t.reply) break; if (t.cards.some(c => owner[c] === p)) return false; }
        if (t.reply >= 0 && !t.cards.some(c => owner[c] === t.reply)) return false;
      }
      return true;
    };
    const left = counts.slice();
    (function go(i) {
      if (i === unknown.length) { if (ok()) { total++; for (let c = 0; c < T; c++) { if (owner[c] === -1) envCount[c]++; if (owner[c] === 1) own1[c]++; } } return; }
      const c = unknown[i];
      for (let p = 1; p < N; p++) if (left[p]) { left[p]--; owner[c] = p; go(i + 1); left[p]++; }
      owner[c] = -1; go(i + 1);
    })(0);
    for (const opts of [{}, {exactBudget: 0, samples: 3000}]) {
      const res = S({...game, ...opts});
      assert.equal(res.total, total, 'totale con accuse ' + sizes);
      for (let c = 0; c < T; c++) {
        assert.ok(Math.abs(res.envCount[c] - envCount[c]) < 1e-6, 'busta carta ' + c);
        assert.ok(Math.abs(res.ownCounts[1][c] - own1[c]) < 1e-6, 'mano P1 carta ' + c);
      }
      for (const t of turns.filter(t => t.type === 'accuse')) assert.ok(!res.solutions.some(s => s.cards.join() === t.cards.join()), 'accusa esclusa');
      assert.equal(res.ownCounts[1][hands[1][0]], res.total, 'carta vista certa');
    }
  }
  // Accusing the only remaining solution is a contradiction pointing at that event.
  const demoGame = {...demo, turns: [...demo.turns, {type: 'accuse', ask: 1, cards: [0, 6, 15]}]};
  assert.throws(() => S(demoGame), e => e.turn === demo.turns.length + 1 && e.fixable === true);
  assert.throws(() => S(demoGame), e => /unica soluzione/.test(e.reasons.join()));
  assert.throws(() => S({...demo, turns: [{type: 'seen', reply: 1, card: 13}]}), e => e.turn === 1 && e.fixable === true && /tua carta/.test(e.reasons[0]));
  // I pass while holding one of the asked cards: the event is pointed at, explained and removable.
  assert.throws(() => S({...demo, turns: [...demo.turns, {ask: 5, reply: 1, cards: [0, 10, 12], card: null}]}),
    e => e.turn === demo.turns.length + 1 && e.fixable === true && /tocca a te rispondere prima di Adler/.test(e.reasons[0]));
  console.log('OK: accuse sbagliate e carte viste confrontate con enumerazione completa.');
}
// Rivals: an opponent who asks the solution and gets no answer knows it; a wrong accusation eliminates.
{
  const {solve: S} = require('./engine');
  const r = S({...demo, turns: [...demo.turns, {ask: 2, reply: -1, cards: [0, 6, 15], card: null}, {type: 'accuse', ask: 4, cards: [1, 7, 16]}]});
  const peach = r.rivals.find(x => x.player === 2), plum = r.rivals.find(x => x.player === 4);
  assert.equal(peach.know, 1); assert.ok(Math.abs(peach.combos - 1) < 1e-9);
  assert.equal(plum.eliminated, true); assert.equal(plum.runs, 0);
  assert.ok(r.rivals.every(x => x.eliminated || (x.combos >= 1 && x.know >= 0 && x.know <= 1)));
  console.log('OK: stima degli avversari.');
}
// Moves per suspect and room: the best weapon for each pair, consistent with the overall strategy.
{
  const {solve: S} = require('./engine');
  const r = S({...demo, rivals: false});
  const D = require('./engine').deckInfo(demo);
  assert.ok(r.moves.length <= D.sizes[0] * D.sizes[2]);
  assert.ok(Math.abs(r.bestGain - Math.max(...r.moves.map(m => m.gain))) < 1e-9);
  for (const m of r.moves) assert.ok(m.gain <= r.bestGain + 1e-9 && m.cards[1] >= D.offsets[1] && m.cards[1] < D.offsets[2]);
  console.log('OK: mosse per personaggio e stanza.');
}
// Explanations: a player who passes while certainly holding a card, a card seen in the wrong hand.
{
  const {solve: S} = require('./engine');
  const r = S({...demo, rivals: false});
  let p = -1, c = -1;
  for (let x = 0; x < r.envCount.length && p < 0; x++) for (let q = 0; q < demo.players.length; q++) if (q !== demo.me && r.ownCounts[q][x] === r.total) { p = q; c = x; break; }
  assert.ok(p >= 0, 'serve una carta certa');
  const other = [1, 2, 3, 4, 5].find(q => q !== p && q !== demo.me);
  assert.throws(() => S({...demo, turns: [...demo.turns, {type: 'seen', reply: other, card: c}]}),
    e => e.reasons.some(x => x.includes('non può avere') && x.includes(demo.players[p])));
  const cards = [0, 6, 12].map((x, j) => (Math.floor(c / 6) === j || (j === 2 && c >= 12) ? c : x));
  const ask = (p - 1 + demo.players.length) % demo.players.length;
  assert.throws(() => S({...demo, turns: [...demo.turns, {ask, reply: -1, cards, card: null}]}),
    e => e.reasons.some(x => x.includes(demo.players[p] + ' non ha risposto')));
  console.log('OK: spiegazione delle contraddizioni.');
}
// Objective: with a category in focus the first move maximises that category's information; per-category gains are
// never above the total (the category is a function of the solution).
{
  const {solve: S} = require('./engine');
  const base = {...demo, turns: demo.turns.slice(0, 20), rooms: [], rivals: false};
  for (const focus of [0, 1, 2]) {
    const r = S({...base, focus});
    const best = Math.max(...r.moves.map(m => m.gains[focus]));
    // Among near-optimal moves, prefer solving now, then discretion.
    assert.ok(r.strategy[0].gains[focus] >= 0.9 * best - 1e-9, 'obiettivo ' + focus);
    // ... and among those, it tells the table the least about the target, then is least likely to go unanswered,
    // then uses most of my own cards.
    const t = r.strategy[0], key = x => [-Math.round(x.resolve * 1e9), Math.round(x.hide * 20), Math.round(x.noAnswer * 20), -x.disc];
    const cmp = (a, b) => { for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] - b[i]; return 0; };
    assert.ok(r.strategy.every(x => !x.ok || cmp(key(x), key(t)) >= 0), 'discrezione ' + focus);
    assert.ok(r.strategy.every(x => x.leak >= 0 && x.leak <= x.gain + 1e-9), 'chi ascolta impara al massimo quanto me');
    assert.ok(r.strategy.every(x => x.leaks.every((l, k) => l <= x.gains[k] + 1e-9 && l <= x.leak + 1e-9)), 'fuga per categoria');
    assert.ok(r.strategy.every(x => x.noAnswer >= 0 && x.noAnswer <= 1 + 1e-9));
    // A plug is a card an opponent certainly holds: with one, somebody always answers.
    for (const x of r.strategy.filter(x => x.plug)) {
      assert.equal(r.ownCounts[x.plug.player][x.plug.card], r.total);
      assert.ok(x.noAnswer < 1e-9, 'col tappo qualcuno risponde sempre');
    }
    for (const m of r.moves) assert.ok(m.gains.every(g => g <= m.gain + 1e-9));
    assert.ok(r.strategy.filter(x => x.tie).every(x => Math.abs(x.gain - r.strategy[0].gain) < 1e-9 && x.disc === r.strategy[0].disc), 'equivalenti ' + focus);
  }
  console.log('OK: obiettivo della strategia per categoria.');
}

// Two equally likely deals: B holds room 4 and one of the two weapons.
// The other weapon is in the envelope. C has room 5.
{
  const game = {
    players: ['A', 'B', 'C'], me: 0, counts: [1, 2, 1], own: [0], rivals: false,
    deck: {suspects: ['a','b'], weapons: ['c','d'], rooms: ['e','f','g']},
    rooms: [4], turns: [{type: 'seen', reply: 2, card: 5}, {type: 'seen', reply: 1, card: 4}]
  };
  const seen = solve(game);
  const history = [game.turns[0], {ask: 0, reply: 1, cards: [0,2,4], card: 4}];
  const shown = solve({...game, turns: history});
  const uniform = solve({...game, turns: history, preferRepeats: false});
  assert.equal(seen.total, 2);
  assert.deepEqual(seen.solutions, shown.solutions);
  // B can show the requested weapon half the time. Only that answer solves.
  assert.equal(seen.strategy[0].resolve, 0.25);
  assert.equal(uniform.strategy[0].resolve, 0.25);
  assert.ok(Math.abs(shown.strategy[0].resolve - 0.05) < 1e-10);
  assert.ok(shown.strategy[0].gain < seen.strategy[0].gain);
  const free = solve({...game, rooms: [6]}).strategy.find(s => s.cards[0] === 0);
  assert.equal(free.win, 0); // I hold the suspect.
  assert.equal(free.noAnswer, 0.5);
  assert.equal(free.resolve, 1); // Both silence and a shown weapon settle the case.
  const focused = solve({...game, rooms: [4,6], focus: 2});
  assert.equal(focused.strategy[0].cards[2], 6); // Solving takes priority over a guaranteed reply.
  // A single sampled deal would make every observation appear decisive.
  const sampled = solve({...game, exactBudget: 0, samples: 1});
  assert.ok(sampled.strategy.every(s => s.resolve < 1));
  assert.ok(sampled.strategy.some(s => s.resolve === 0));
  console.log('OK: carte già mostrate, risposte decisive e controllo dei campioni incompleti.');
}

// A always holds 0. B has already asked about 1,2,4 without a response.
// C may solve when A repeats that question, but only if A solves too.
{
  const game = {
    players: ['A', 'B', 'C'], me: 0, counts: [1, 2, 1], own: [0],
    deck: {suspects: ['a','b'], weapons: ['c','d'], rooms: ['e','f','g']},
    rooms: [4,6], turns: [{ask: 1, reply: -1, cards: [1,2,4]}], discreet: true
  };
  const r = solve(game);
  const same = r.strategy.find(s => s.cards.join() === '1,2,4');
  assert.ok(same.impact.find(x => x.player === 2).risk > 0);
  assert.equal(same.risk, 0);
  assert.ok(r.strategy.find(s => s.cards.join() === '1,2,6').risk > 0);
  const out = solve({...game, turns: [...game.turns, {type: 'accuse', ask: 1, cards: [0,2,4]}]});
  assert.ok(out.strategy.every(s => s.impact.length === 1 && s.impact[0].player === 2 && s.risk === 0));

  // If B knows he holds room 4 and always replies first, he learns
  // nothing. C only observes the response, not the card passed to A.
  const known = solve({...game, turns: [{type: 'seen', reply: 1, card: 4}, {type: 'seen', reply: 2, card: 5}]});
  const move = known.strategy.find(s => s.cards.join() === '0,2,4');
  assert.deepEqual(move.impact.find(x => x.player === 1).gains, [0,0,0]);
  const listener = move.impact.find(x => x.player === 2);
  assert.ok(listener.gains[1] > 0 && listener.gains[1] < 0.1);
  assert.equal(known.strategy[0].resolve, 1);

  const state = {...demo, turns: demo.turns.slice(0, 20), rooms: [15,19]};
  const previous = solve(state), protectedGame = solve({...state, discreet: true});
  assert.deepEqual(protectedGame.solutions, previous.solutions);
  const original = protectedGame.strategy.find(s => s.cards.join() === previous.strategy[0].cards.join());
  const top = protectedGame.strategy[0];
  assert.ok(top.exposure[0] < original.exposure[0] && top.exposure[1] < original.exposure[1]);
  assert.ok(top.gain >= 0.75 * previous.bestGain);
  console.log('OK: conoscenze private, soluzioni simultanee, eliminazioni e discrezione.');
}
