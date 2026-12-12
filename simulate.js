// Six-player tournament by default. See README for four-player comparisons.
const {Worker, isMainThread, parentPort, workerData} = require('node:worker_threads');
const {availableParallelism} = require('node:os');
const {resolve} = require('node:path');
const assert = require('node:assert/strict');
const {solve} = require('./engine');
const mode = process.argv[2] || 'tavolo6';
const six = isMainThread ? mode === 'tavolo6' : workerData.six;
const players = six ? ['A', 'B', 'C', 'D', 'E', 'F'] : ['A', 'B', 'C', 'D'];
const counts = six ? [3, 3, 3, 3, 3, 3] : [5, 5, 4, 4];
const limit = 24;
const pick = (items, u) => items[Math.floor(u * items.length)];

const strategies = [
  {name: 'Stanza', focus: 2, discreet: false},
  {name: 'Tutto', focus: null, discreet: false},
  {name: 'Stanza protetta', focus: 2, discreet: true},
  {name: 'Tutto protetto', focus: null, discreet: true},
];

function play(engine, seed, repeat, lineup = null) {
  // Draw a fixed number of random values per turn, even if nobody responds.
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const target = seed % players.length;
  const envelope = [Math.floor(rand() * 6), 6 + Math.floor(rand() * 6), 12 + Math.floor(rand() * 9)];
  const deck = Array.from({length: 21}, (_, c) => c).filter(c => !envelope.includes(c));
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const hands = counts.map(n => deck.splice(0, n));
  const views = players.map((_, me) => ({me, players, counts, own: hands[me], turns: [], rivals: false}));
  const race = lineup !== null;
  const seat = p => lineup[p];
  const stats = race && strategies.map((_, i) => ({
    entries: lineup.filter(x => x === i).length, wins: 0, questions: 0,
    gifts: 0, suspects: 0, weapons: 0, either: 0
  }));
  // For scoring only. A participant sees none of the other views.
  const knowledge = v => {
    const {solutions} = solve({...v, explainOnly: true});
    if (solutions.length === 1) assert.deepEqual(solutions[0].cards, envelope);
    return {solved: solutions.length === 1, known: [0,1].map(k => solutions.every(s => s.cards[k] === solutions[0].cards[k]))};
  };
  let before = race && views.map(knowledge);
  let winner = null, turns = 0;
  for (let step = 0; step < limit * players.length; step++) {
    const ask = step % players.length, view = views[ask];
    const room = 12 + Math.floor(rand() * 9), other = 12 + (room - 12 + 1 + Math.floor(rand() * 8)) % 9;
    const rooms = [room, other], u = [rand(), rand(), rand()], show = rand();
    const ours = ask === target;
    if (race && before[ask].solved) {
      stats[seat(ask)].wins++;
      return stats;
    }
    if (ours) turns++;
    const policy = race && strategies[seat(ask)];
    const state = race ? solve({...view, rooms, focus: policy.focus, discreet: policy.discreet, rivals: policy.discreet})
      : ours ? engine({...view, rooms, focus: workerData.focus}) : solve({...view, explainOnly: true});
    if (state.solutions.length === 1) {
      assert.deepEqual(state.solutions[0].cards, envelope);
      winner ??= ask;
      if (ours) return {turns, win: winner === target};
    }
    // Bots ask about possible cards, filling settled categories with their own cards if possible.
    const choose = k => {
      const possible = [...new Set(state.solutions.map(s => s.cards[k]))];
      if (k === 2) {
        const reachable = rooms.filter(c => possible.includes(c));
        return pick(reachable.length ? reachable : rooms, u[k]);
      }
      const mine = view.own.filter(c => Math.floor(c / 6) === k);
      return pick(possible.length === 1 && mine.length ? mine : possible, u[k]);
    };
    const cards = race || ours ? state.strategy[0].cards : [0, 1, 2].map(choose);
    let reply = -1, card = null;
    for (let n = 1; n < players.length; n++) {
      const p = (ask + n) % players.length;
      const options = cards.filter(c => hands[p].includes(c));
      if (!options.length) continue;
      reply = p;
      const seen = options.filter(c => view.turns.some(t => t.ask === ask && t.reply === p && t.card === c));
      card = pick(repeat && seen.length ? seen : options, show);
      break;
    }
    for (const v of views) v.turns.push({ask, cards, reply, card: v.me === ask || v.me === reply ? card : null});
    if (race) {
      const row = stats[seat(ask)], after = views.map(knowledge);
      row.questions++;
      if (after[ask].solved) {
        row.wins++;
        return stats;
      }
      const others = views.map(v => v.me).filter(p => p !== ask);
      if (others.some(p => !before[p].solved && after[p].solved)) row.gifts++;
      if (others.some(p => after[p].known.some((known, k) => known && !before[p].known[k]))) row.either++;
      for (const [k, key] of ['suspects','weapons'].entries())
        if (others.some(p => !before[p].known[k] && after[p].known[k])) row[key]++;
      before = after;
      continue;
    }
    // A player can accuse before or after their own question. Keep playing
    // after a bot wins to measure time to solve without selecting only wins.
    if (ours || winner === null) {
      const after = solve({...view, explainOnly: true});
      if (after.solutions.length === 1) {
        assert.deepEqual(after.solutions[0].cards, envelope);
        winner ??= ask;
        if (ours) return {turns, win: winner === target};
      }
    }
  }
  if (race) return stats;
  return {turns: limit + 1, win: false};
}

// Every strategy plays every hand once. At six seats rotate which two
// strategies have a second player, cycling through all pairs in three deals.
function lineups(i) {
  const order = [0, 1, 2, 3];
  if (!six) return order.map(r => order.map(p => (p + r) % 4));
  const labels = [[0,1,2,3], [0,2,1,3], [0,3,1,2]][i % 3];
  const seats = [0, 1, 2, 0, 3, 1];
  const games = order.map(r => seats.map(p => labels[p ^ r]));
  for (let p = 0; p < players.length; p++) assert.equal(new Set(games.map(g => g[p])).size, 4);
  return games;
}

function reportRace(rows) {
  console.log(rows.length, 'partite con', players.length, 'giocatori');
  console.table(strategies.map(({name}, i) => {
    const totals = {name};
    for (const key of Object.keys(rows[0][i])) totals[key] = rows.reduce((sum, r) => sum + r[i][key], 0);
    return {...totals, 'vittorie %': (100 * totals.wins / totals.entries).toFixed(2),
      'indizi %': (100 * totals.either / totals.questions).toFixed(2)};
  }));
}

function report(rows) {
  for (const repeat of [true, false]) {
    const group = rows.filter(r => r.repeat === repeat);
    const sum = fn => group.reduce((s, r) => s + Number(fn(r)), 0);
    const summaries = ['before', 'after'].map(key => ({
      motore: key, partite: group.length, vittorie: sum(r => r[key].win),
      turni: (sum(r => r[key].turns) / group.length).toFixed(3),
      irrisolte: sum(r => r[key].turns > limit)
    }));
    console.log(repeat ? 'Ripetizione' : 'Casuale');
    console.table(summaries);
    console.log({faster: sum(r => r.after.turns < r.before.turns), slower: sum(r => r.after.turns > r.before.turns),
      gained: sum(r => r.after.win && !r.before.win), lost: sum(r => !r.after.win && r.before.win)});
  }
}

if (isMainThread) {
  const size = Number(process.argv[3] || (six ? 24 : 100));
  const objective = process.argv[4] || 'stanza';
  if (!Number.isSafeInteger(size) || size < 1 || !['stanza','tutto'].includes(objective))
    throw Error('node simulate.js <baseline.js|uniforme|tavolo|tavolo6> [distribuzioni] [stanza|tutto]');
  const race = mode === 'tavolo' || six;
  const baseline = race || mode === 'uniforme' ? null : resolve(mode);
  const focus = objective === 'stanza' ? 2 : null;
  if (!race) console.log('Obiettivo', objective, '· confronto con', baseline || 'nuovo motore senza preferenza per le carte già mostrate');
  const workers = Math.min(6, availableParallelism(), size);
  const tasks = Array.from({length: workers}, (_, start) => new Promise((done, fail) => {
    const worker = new Worker(__filename, {workerData: {baseline, focus, start, workers, size, race, six}});
    worker.once('message', done);
    worker.once('error', fail);
  }));
  Promise.all(tasks).then(batches => (race ? reportRace : report)(batches.flat()));
} else {
  const {baseline, start, workers, size} = workerData;
  const old = baseline ? require(baseline).solve : game => solve({...game, preferRepeats: false});
  const rows = [];
  for (let i = start; i < size; i += workers) {
    // Reserve the first 60 deals for exploratory runs on the four-way race.
    const seed = (0x12345678 + Math.imul(workerData.race ? i + 60 : i, 0x9e3779b9)) >>> 0;
    if (workerData.race) {
      for (const lineup of lineups(i)) rows.push(play(solve, seed, true, lineup));
      continue;
    }
    for (const repeat of [true, false]) {
      rows.push({repeat, before: play(old, seed, repeat), after: play(solve, seed, repeat)});
    }
  }
  parentPort.postMessage(rows);
}
