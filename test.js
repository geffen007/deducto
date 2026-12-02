const assert=require('node:assert/strict');const {solve}=require('./engine');const demo=require('./demo');
const base={...demo,turns:[],rooms:[15]};
let r=solve(base);assert.equal(r.total,32288256000);assert.equal(r.solutions.length,192);assert.equal(r.envCount.reduce((a,b)=>a+b,0),3*r.total);for(let p=0;p<6;p++)assert.equal(r.ownCounts[p].reduce((a,b)=>a+b,0),3*r.total);
r=solve({...demo,turns:demo.turns.slice(0,16),rooms:[13,17,20]});assert.equal(r.solutions.length,57);assert.deepEqual(r.strategy[0].cards,[4,6,17]);
r=solve({...demo,turns:demo.turns.slice(0,28)});assert.equal(r.total,136);assert.equal(r.solutions.length,12);assert.deepEqual(r.strategy[0].cards,[0,6,15]);assert.ok(Math.abs(r.strategy[0].win-40/136)<1e-10);
r=solve(demo);assert.equal(r.solutions.length,1);assert.deepEqual(r.solutions[0].cards,[0,6,15]);assert.equal(r.total,40);
const weighted=solve({...demo,behavior:true});assert.equal(weighted.total,r.total);assert.deepEqual(weighted.solutions[0].cards,r.solutions[0].cards);
assert.throws(()=>solve({...demo,turns:[{ask:0,reply:-1,cards:[0,6,13],card:null},{ask:1,reply:2,cards:[0,6,13],card:null}]}),/Nessuna distribuzione compatibile/);
console.log('OK: conteggi iniziali, margini, replay, strategia, modello comportamentale, contraddizioni.');