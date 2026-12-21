/* =====================================================================
   T2.5 Ranks: one entry per lift (all spellings of a lift pooled), free
   weights only, best ever set as the basis, and the set shown under it.
   Standards are Strength Level's tables for that exact lift; dumbbell
   lifts are per dumbbell.
   ===================================================================== */
const NO_RANK=new Set(['lat-pulldown','sled-leg-press','hack-squat','tricep-pushdown','leg-extension','lying-leg-curl','seated-leg-curl']);
LIFT_STANDARD.unshift([/(dumbbell|db) incline (bench )?press/,'incline-dumbbell-bench-press'],[/^(seated |standing )?(dumbbell|db) (overhead |military )?press$/,'dumbbell-shoulder-press'],[/^(barbell |bb )?bent ?over rows?$|^(barbell |bb )rows?$|^pendlay rows?$/,'bent-over-row']);
function normName(name){return String(name||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').replace(/\bdb\b/g,'dumbbell').replace(/\bbb\b/g,'barbell').replace(/(press|curl|row|raise|deadlift|squat|extension)es\b|(press|curl|row|raise|deadlift|squat|extension)s\b/g,(m,a,b)=>a||b).trim();}
function rankKey(name){const n=String(name||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(),n2=normName(name),hit=LIFT_STANDARD.find(r=>r[0].test(n)||r[0].test(n2)),k=hit&&hit[1];
  return k&&!NO_RANK.has(k)&&typeof STANDARDS!=='undefined'&&STANDARDS&&STANDARDS.lifts&&STANDARDS.lifts[k]?k:null;}
function standardFor(name){const k=rankKey(name);return k?STANDARDS.lifts[k]:null;}
/* every logged name that is the same lift, with the most used spelling first */
function rankGroups(){return memo('rankGroups',()=>{const c=exerciseCounts(),g={};
  Object.keys(c).forEach(n=>{const k=rankKey(n);if(!k)return;(g[k]=g[k]||{key:k,names:[],count:0}).names.push(n);g[k].count+=c[n];});
  Object.values(g).forEach(x=>x.names.sort((a,b)=>c[b]-c[a]));return g;});}
function rankNames(name){const k=rankKey(name),g=k&&rankGroups()[k];return g?g.names:[name];}
/* best set ever for the lift: the estimated max is never below the heaviest weight lifted */
function liftBest(name,before){const ns=new Set(rankNames(name));let best=null;
  Object.keys(D.workouts).forEach(d=>{if(before&&d>=before)return;(D.workouts[d].exercises||[]).forEach(e=>{if(!ns.has(e.name)||e.skipped)return;
    prSets(e).forEach(s=>{const w=+s.weight,r=+s.reps;if(!(w>0)||!(r>0))return;const est=Math.max(w,e1rm(w,r));
      if(!best||est>best.est||(est===best.est&&d>best.d))best={est,w,r,d};});});});
  if(!best)return null;let heavy=0;
  Object.keys(D.workouts).forEach(d=>{if(before&&d>=before)return;(D.workouts[d].exercises||[]).forEach(e=>{if(ns.has(e.name)&&!e.skipped)prSets(e).forEach(s=>{if(+s.reps>0)heavy=Math.max(heavy,+s.weight||0);});});});
  best.est=Math.max(best.est,heavy);return best;}
function strengthRank(name){
  const S=standardFor(name),bw=currentBodyweight();if(!S||!bw)return null;
  const B=liftBest(name);if(!B)return null;const best=B.est;
  const {vals,capped}=interpRow(S,bw),pcts=[5,20,50,80,95],labels=['Beginner','Novice','Intermediate','Advanced','Elite'];
  let pct;
  if(best<vals[0])pct=5*best/vals[0];
  else if(best>=vals[4])pct=Math.min(99.5,95+4.5*Math.min(1,(best-vals[4])/(vals[4]*0.15)));
  else{for(let k=0;k<4;k++){if(best>=vals[k]&&best<vals[k+1]){pct=pcts[k]+(pcts[k+1]-pcts[k])*(best-vals[k])/(vals[k+1]-vals[k]);break;}}}
  const lvl=pcts.reduce((a,p,k)=>pct>=p?k:a,-1),nextK=Math.min(4,lvl+1),grid=Math.max(1,Math.min(20,Math.round((100-pct)/5)+1));
  const lo=lvl>=0?vals[lvl]:0,hiV=lvl<4?vals[lvl+1]:null,prog=hiV?Math.max(0.04,Math.min(1,(best-lo)/((hiV-lo)||1))):1;
  const g=rankGroups()[rankKey(name)],disp=g?g.names[0]:name;
  return {name:disp,key:rankKey(name),e1rm:Math.round(best),pct:Math.round(pct),grid,level:lvl>=0?labels[lvl]:'Beginner',next:lvl<4?{label:labels[nextK],kg:Math.max(0,Math.round(vals[nextK]-best))}:null,
    capped,perDumbbell:!!S.perDumbbell,prog,started:lvl>=0,basis:B};
}
function levelOf(name,best){const S=standardFor(name),bw=currentBodyweight();if(!S||!bw)return -1;const {vals}=interpRow(S,bw);let l=-1;vals.forEach((v,k)=>{if(best>=v)l=k;});return l;}
function checkLevelUp(name,w,reps){if(!standardFor(name))return;const B=liftBest(name,cur),before=B?B.est:0,now=Math.max(+w,e1rm(+w,+reps));if(!(now>before))return;
  const a=levelOf(name,before),b=levelOf(name,now),key='lv|'+rankKey(name)+'|'+b;if(b<=a||b<0||CELEBRATED.has(key))return;CELEBRATED.add(key);showLevelUp(name,b,+w);}
/* each lift once, most trained first */
function rankedLifts(){return Object.values(rankGroups()).sort((a,b)=>b.count-a.count).map(g=>g.names[0]);}
function basisLine(r){const b=r.basis;if(!b)return '';const dt=nice(b.d).a+(b.d.slice(0,4)!==todayStr().slice(0,4)?' '+b.d.slice(0,4):'');
  return `Based on ${kg(b.w)} ${U()}${r.perDumbbell?' each':''} × ${b.r} on ${dt}`;}
/* you against you: estimated best now vs your best three months ago */
function vsYou(name,now){const d0=shift(todayStr(),-91),old=liftBest(name,d0);if(!old||!(old.est>0)||!(now>0))return '';
  const p=Math.round((now-old.est)/old.est*100),m=MON[+d0.slice(5,7)-1];
  return p>0?`<span class="rk-vs up">Up ${p}% on you in ${m}</span>`:p<0?`<span class="rk-vs">${-p}% under your ${m} best</span>`:`<span class="rk-vs">Level with you in ${m}</span>`;}
function rankRow(r,big,star){const i=r.started?rankIdx(r.level):-1,pos=Math.max(0,Math.min(5,Math.max(0,i)+(r.next?r.prog:1)))/5,fc=forecast(r.name);
  const weeks=r.next&&fc&&fc.slopeWeek>0&&!fc.paused?Math.max(1,Math.ceil(r.next.kg/fc.slopeWeek)):null;
  return `<div class="rkr"><div class="rk-top">${rankBadge(Math.max(0,i),40,i<0)}<div class="rk-n"><b>${esc(r.name)}</b><span>${i<0?'Getting started':RANKS[i].l} · about ${kg(r.e1rm)} ${U()}${r.perDumbbell?' each':''} for 1 rep</span><span class="rk-basis">${esc(basisLine(r))}</span>${vsYou(r.name,r.basis?r.basis.est:r.e1rm)}</div>
      ${r.next?`<div class="rk-next">${rankBadge(rankIdx(r.next.label),30,true)}<span>${kg(r.next.kg)} ${U()} to unlock</span></div>`:''}${starBtn(r.name)}</div>
    <div class="rk-track">${RANKS.map(x=>`<i style="background:${x.c}"></i>`).join('')}<b class="rk-you" style="left:${(pos*100).toFixed(1)}%"><span>you</span></b></div>
    ${big&&r.next?`<div class="rk-pace">${weeks?`About ${plural(weeks,'week')} at your current pace`:'Holding steady lately'}</div>`:''}${big?moRankBtn(r):''}</div>`;}
function ranksHTML(hideClose){const lifts=rankedLifts(),bw=currentBodyweight(),ranks=lifts.map(strengthRank).filter(Boolean);
  if(!ranks.length){
    if(!bw&&lifts.length)return `<div class="rk-lock">${lifts.slice(0,3).map(n=>`<div class="rkr"><div class="rk-top">${rankBadge(0,40,true)}<div class="rk-n"><b>${esc(n)}</b><span>Rank locked</span></div></div><div class="rk-track grey">${RANKS.map(()=>'<i></i>').join('')}</div></div>`).join('')}
      <button class="btn block" onclick="openLog('weight')">${ic('scale')} Log one weigh-in to unlock</button><p class="mquiet" style="text-align:center">Ranks compare you with lifters your size. Your weight stays private.</p></div>`;
    return `<p class="mquiet">Log a few sessions of a barbell or dumbbell lift and your rank shows up here.</p>`;}
  const close=ranks.filter(r=>r.next).sort((a,b)=>(a.next.kg/(a.e1rm||1))-(b.next.kg/(b.e1rm||1))).slice(0,3),shown=new Set(close.map(r=>r.key));
  focusLifts().forEach(n=>{const k=rankKey(n);if(k)shown.add(k);});const rest=ranks.filter(r=>!shown.has(r.key));
  return `${hideClose?'':close.map(r=>rankRow(r,true)).join('')||'<p class="mquiet">Top rank reached on every lift.</p>'}
    ${rest.length?`<button class="tip-more" onclick="RANK_ALL=!RANK_ALL;refresh()">${RANK_ALL?'Hide other lifts':(hideClose?'All lifts':'Other lifts')+' ('+rest.length+')'}</button>${RANK_ALL?`<div class="rk-all">${rest.map(r=>rankRow(r,false)).join('')}</div>`:''}`:''}
    ${ranks.some(r=>r.started)?`<button class="btn block" style="margin:12px 0" onclick="shareRanks()">${ic('share')} Share my ranks</button>`:''}
    <p class="mquiet">Barbell and dumbbell lifts only. Machines and cables vary too much between gyms to rank fairly.</p>`;}
function focusRow(n,compact){const r=strengthRank(n),h=liftSeries(n,0),best=h.length?Math.max(...h.map(x=>x.v)):0;
  if(r)return rankRow(r,!compact,true);
  return `<div class="rk-top rk-plain">${starBtn(n)}<div class="rk-n"><b>${esc(n)}</b><span>${standardFor(n)?'Rank locked until you log a weigh-in':'Not ranked (machine or cable)'} · best est. max ${kg(Math.round(best))} ${U()}</span></div></div>`;}
