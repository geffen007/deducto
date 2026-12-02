/* Deducto: exact counting by subset dynamic programming; strategy by posterior sampling. */
// Exact strategy costs ~ distributions × candidate rooms; above this budget it samples.
const EXACT_BUDGET=40000, SAMPLES=5000;
// Sampled information gains within this margin of the best are reported as ties (≈2 standard deviations at 5000 samples).
const TIE_MARGIN=0.03;
const CATEGORIES = [['Scarlett','Adler','Peach','Peacock','Plum','Mustard'],['Pugnale','Candeliere','Corda','Tubo di piombo','Chiave inglese','Pistola'],['Cucina','Sala da ballo','Serra','Sala da biliardo','Biblioteca','Studio','Ingresso','Salotto','Sala da pranzo']];
const CARDS=CATEGORIES.flat();
function solve(game){
 const {players,me,own,turns}=game, N=players.length, all=CARDS.map((_,i)=>i), unknown=all.filter(i=>!own.includes(i)), n=unknown.length, S=1<<n, full=S-1, map=new Map(unknown.map((c,i)=>[c,1<<i]));
 const bm=cs=>cs.reduce((m,c)=>m|(map.get(c)||0),0), counts=game.counts, others=players.map((_,i)=>i).filter(i=>i!==me);
 const fail=msg=>{throw Error(msg)};
 if(N<3||N>6||counts.length!==N||counts.some(c=>!Number.isInteger(c)||c<0)||counts.reduce((a,b)=>a+b,0)!==18||own.length!==counts[me]||new Set(own).size!==own.length||own.some(c=>!all.includes(c)))fail('Verifica numero di carte e giocatori. Devono esserci 18 carte distribuite.');
 const allow=Array(N).fill(full), required=Array(N).fill(0), groups=Array.from({length:N},()=>[]), behavior=Array.from({length:N},()=>[]), shown=Array.from({length:N},()=>new Set());
 for(const [idx,t] of turns.entries()){
  const {ask,reply,cards,card}=t; if(!Number.isInteger(ask)||ask<0||ask>=N||!Number.isInteger(reply)||reply< -1||reply>=N||reply===ask||cards.length!==3||!cards.every((c,j)=>CATEGORIES[j].includes(CARDS[c])))fail('Turno '+(idx+1)+' non valido.');
  const mask=bm(cards), ownHit=cards.some(c=>own.includes(c));
  for(let k=1;k<N;k++){const p=(ask+k)%N;if(p===reply)break;if(p===me&&ownHit)fail('Turno '+(idx+1)+': avresti dovuto rispondere.');allow[p]&=~mask;}
  if(reply===me&&!ownHit)fail('Turno '+(idx+1)+': non possiedi carte richieste.');
  if(reply>=0&&reply!==me){if(!mask)fail('Turno '+(idx+1)+': risposta impossibile.');groups[reply].push({mask,num:idx+1});}
  if(card!==null&&card!==undefined&&card!==-1){if(reply<0||!cards.includes(card))fail('Carta mostrata non valida al turno '+(idx+1));if(reply===me){if(!own.includes(card))fail('Carta mostrata non tua.');shown[ask].add(card);}else{if(!map.has(card))fail('Un avversario ha mostrato una tua carta.');required[reply]|=map.get(card);}}
  if(ask!==me)behavior[ask].push(mask);
 }
 function pop(x){let c=0;while(x){x&=x-1;c++}return c}
 function hands(mask,k,fn){if(k===0){fn(0);return}if(k===1){while(mask){const a=mask&-mask;mask^=a;fn(a)}return}if(k===2){while(mask){const a=mask&-mask;mask^=a;let q=mask;while(q){const b=q&-q;q^=b;fn(a|b)}}return}if(k===3){while(mask){const a=mask&-mask;mask^=a;let q=mask;while(q){const b=q&-q;q^=b;let r=q;while(r){const c=r&-r;r^=c;fn(a|b|c)}}}return}function rec(m,left,h){if(!left){fn(h);return}while(m){const b=m&-m;m^=b;rec(m,left-1,h|b)}}rec(mask,k,0)}
 const weights=game.behavior?game.weights||[1,.9,.8,.02]:[1,1,1,1], weighted=weights.some(w=>w!==1);
 const infos=others.map(p=>{const w=new Float64Array(S);let count=0;const observations=[...new Set(behavior[p])];hands(allow[p],counts[p],h=>{if((h&required[p])!==required[p]||groups[p].some(g=>!(g.mask&h)))return;let v=1;for(const m of observations)v*=Math.max(.000001,weights[pop(m&h)]??1);w[h]=v;count++});return {p,w,count}}).sort((a,b)=>a.count-b.count);
 const K=infos.length, categoryMasks=CATEGORIES.map((_,j)=>bm(all.filter(c=>c>= (j===0?0:j===1?6:12)&&c<(j===0?6:j===1?12:21))));
 const envelopeOK=m=>categoryMasks.every(c=>pop(c&m)===1);
 const F=[new Float64Array(S)], W=[new Float64Array(S)], states=[[0]];F[0][0]=W[0][0]=1;
 function edges(d,m,fn){const {p,w}=infos[d];hands(allow[p]&~m,counts[p],h=>{if(w[h]>0)fn(h,w[h])})}
 for(let d=0;d<K;d++){const f=new Float64Array(S),w=new Float64Array(S),active=[];for(const m of states[d])edges(d,m,(h,v)=>{const a=m|h;if(!f[a])active.push(a);f[a]+=F[d][m];w[a]+=W[d][m]*v});F.push(f);W.push(w);states.push(active)}
 const E=[], ownCounts=Array.from({length:N},()=>Array(21).fill(0)), ownWeights=Array.from({length:N},()=>Array(21).fill(0));let total=0,totalW=0;
 const B=Array.from({length:K+1},()=>new Float64Array(S)), BW=Array.from({length:K+1},()=>new Float64Array(S));
 const cardsOf=m=>unknown.filter((_,i)=>m&(1<<i));
 for(const m of states[K]){const e=full^m;if(!envelopeOK(e))continue;B[K][m]=BW[K][m]=1;total+=F[K][m];totalW+=W[K][m];E.push({cards:cardsOf(e),count:F[K][m],weight:W[K][m]})}
 if(!total){if(game.countOnly)return {total:0};throw conflictError(game)}
 if(game.countOnly)return {total};
 for(let d=K-1;d>=0;d--){const p=infos[d].p;for(const m of states[d])edges(d,m,(h,v)=>{const a=m|h,b=B[d+1][a];if(!b)return;const bw=BW[d+1][a]*v;B[d][m]+=b;BW[d][m]+=bw;const c=F[d][m]*b,w=W[d][m]*bw;let bits=h;while(bits){const bit=bits&-bits;bits^=bit;const card=unknown[31-Math.clz32(bit)];ownCounts[p][card]+=c;ownWeights[p][card]+=w}})}
 for(const c of own){ownCounts[me][c]=total;ownWeights[me][c]=totalW}
 const envCount=Array(21).fill(0),envWeight=Array(21).fill(0);for(const e of E)for(const c of e.cards){envCount[c]+=e.count;envWeight[c]+=e.weight}
 // Reproducible posterior draws; exact enumeration when sufficiently small.
 let seed=game.seed??123456789;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 const envId=m=>{const [a,b,c]=cardsOf(m);return a*54+(b-6)*9+(c-12)}, ENVS=324;
 const samples=[]; const owner=Array(21).fill(-1);for(const c of own)owner[c]=me;
 function samplePath(d,m,prob,exact){if(d===K){samples.push({owner:owner.slice(),env:envId(full^m),weight:prob});return}const p=infos[d].p;let chosen=0;let r=rand()*BW[d][m];edges(d,m,(h,v)=>{const a=m|h,b=BW[d+1][a]*v;if(!b)return;if(exact){for(const c of cardsOf(h))owner[c]=p;samplePath(d+1,a,prob*v,true);for(const c of cardsOf(h))owner[c]=-1}else if(!chosen){r-=b;if(r<=0)chosen=h}});if(!exact){if(!chosen&&counts[p]!==0)throw Error('Errore campionamento');for(const c of cardsOf(chosen))owner[c]=p;samplePath(d+1,m|chosen,1,false);for(const c of cardsOf(chosen))owner[c]=-1}}
 const rooms=game.rooms?.length?game.rooms:all.filter(c=>c>=12), exact=total*rooms.length<=(game.exactBudget??EXACT_BUDGET);
 if(exact)samplePath(0,0,1,true);else for(let i=0,n=game.samples??SAMPLES;i<n;i++)samplePath(0,0,1,false);
 const sum=samples.reduce((s,x)=>s+x.weight,0);for(const s of samples)s.weight/=sum;
 // Flat typed arrays: per sample, each card's seat distance from me (0 = mine or envelope -> never responds).
 const NS=samples.length, dist=new Uint8Array(NS*21), envOf=new Uint16Array(NS), wOf=new Float64Array(NS), inEnv=new Uint8Array(NS*21);
 samples.forEach((s,i)=>{envOf[i]=s.env;wOf[i]=s.weight;for(let c=0;c<21;c++){const o=s.owner[c];dist[i*21+c]=o<0||o===me?0:(o-me+N)%N;inEnv[i*21+c]=o<0?1:0}});
 const xlogx=z=>z>0?z*Math.log2(z):0;
 const prior=new Float64Array(ENVS);for(let i=0;i<NS;i++)prior[envOf[i]]+=wOf[i];let H=0;for(const z of prior)H-=xlogx(z);
 // Observation key: 0 = nobody responds, otherwise 1 + seat*21 + shown card.
 const KEYS=1+N*21, obsTotal=new Float64Array(KEYS), obsEnv=new Float64Array(KEYS*ENVS), touched=[];
 const strategy=[];
 for(const a of all.slice(0,6))for(const b of all.slice(6,12))for(const c of rooms){const q=[a,b,c];let win=0;
  for(let i=0;i<NS;i++){const o=i*21,w=wOf[i],e=envOf[i];let best=99,m0=-1,m1=-1,m2=-1;
   for(const x of q){const d=dist[o+x];if(!d)continue;if(d<best){best=d;m0=x;m1=m2=-1}else if(d===best){if(m1<0)m1=x;else m2=x}}
   if(best===99){if(inEnv[o+a]&&inEnv[o+b]&&inEnv[o+c])win+=w;if(!obsTotal[0])touched.push(0);obsTotal[0]+=w;obsEnv[e]+=w;continue}
   const seat=(me+best)%N, n=1+(m1>=0)+(m2>=0), share=w/n;
   for(const x of [m0,m1,m2]){if(x<0)continue;const k=1+seat*21+x;if(!obsTotal[k])touched.push(k);obsTotal[k]+=share;obsEnv[k*ENVS+e]+=share}}
  let conditional=0;
  for(const k of touched){const t=obsTotal[k],base=k*ENVS;let h=0;for(let e=0;e<ENVS;e++){const v=obsEnv[base+e];if(v){h-=xlogx(v/t);obsEnv[base+e]=0}}conditional+=t*h;obsTotal[k]=0}
  touched.length=0;
  strategy.push({cards:q,gain:Math.max(0,H-conditional),win})}
 strategy.sort((a,b)=>b.gain-a.gain||b.win-a.win);
 // Among moves that are equivalent within the estimation error, prefer the one most likely to win outright.
 const best=strategy[0]?.gain??0, margin=exact?1e-9:TIE_MARGIN;for(const s of strategy)s.tie=best-s.gain<=margin;
 const tieCount=strategy.filter(s=>s.tie).length;strategy.sort((a,b)=>(b.tie-a.tie)||(a.tie?b.win-a.win||b.gain-a.gain:b.gain-a.gain));
 return {total,totalW,solutions:E.sort((a,b)=>b.weight-a.weight),envCount,envWeight,ownCounts,ownWeights,groups:groups.map(g=>g.map(x=>({num:x.num,cards:cardsOf(x.mask)}))),shown:shown.map(s=>[...s]),strategy:strategy.slice(0,8),tieCount,tieMargin:margin,sampleCount:samples.length,exactStrategy:exact,weighted};
}
// Adding turns can only remove distributions, so the first inconsistent prefix is found by binary search.
function conflictError(game){
 const ok=k=>{try{return solve({...game,turns:game.turns.slice(0,k),countOnly:true}).total>0}catch(e){return false}};
 const n=game.turns.length;
 if(!ok(0)){const e=Error('Nessuna distribuzione compatibile già senza turni: controlla giocatori, numero di carte e le tue carte.');e.turn=0;return e}
 let lo=0,hi=n;while(hi-lo>1){const mid=(lo+hi)>>1;if(ok(mid))lo=mid;else hi=mid}
 const without=n>1&&ok2(game,hi);
 const e=Error('Contraddizione al turno #'+hi+': non è compatibile con i turni precedenti. '+(without?'Senza il turno #'+hi+' la partita torna coerente.':'L\'errore può essere in questo turno o in uno precedente.'));e.turn=hi;return e
}
function ok2(game,k){try{return solve({...game,turns:game.turns.filter((_,i)=>i!==k-1),countOnly:true}).total>0}catch(e){return false}}
if(typeof module!=='undefined')module.exports={solve,CARDS,CATEGORIES};
