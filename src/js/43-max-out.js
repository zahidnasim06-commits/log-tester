/* =====================================================================
   T2.17 Max-out day: pick a lift and a target, warm up step by step,
   then attempts with the bar drawn for you. Saved into today's session.
   ===================================================================== */
let MO=null;
function moLifts(){const c=exerciseCounts();return Object.keys(c).filter(n=>{const e=exCat(n);return (e?['bb','db','smith','machine'].includes(e.eq):isBarbell(n))&&liftBest(n);}).sort((a,b)=>c[b]-c[a]).slice(0,12);}
function moTarget(name,n){const b=liftBest(name);if(!b)return null;const goal=b.est+(isLb()?2.27:2.5);let w=n===1?goal:goal/(1+n/30);return roundLoad(w);}
function openMaxOut(name){const L=moLifts();MO={step:'setup',name:name&&L.includes(name)?name:(name||L[0]||null),n:1,t:null,plan:[],k:0,log:[]};if(MO.name)MO.t=moTarget(MO.name,1);
  const r=()=>sheetMO();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function moPick(n){MO.name=n;MO.t=moTarget(n,MO.n);renderSheet();}
function moN(n){MO.n=n;MO.t=moTarget(MO.name,n);renderSheet();}
function moT(d){MO.t=Math.max(2.5,Math.round((MO.t+d*(isLb()?2.27:2.5))*100)/100);renderSheet();}
function moBuild(){const T=MO.t,bar=isBarbell(MO.name)?20:0,steps=[];
  const ramp=MO.n===1?[[.5,5],[.7,3],[.8,2],[.9,1]]:MO.n===3?[[.5,5],[.7,3],[.85,1]]:[[.5,5],[.7,3],[.85,1]];
  if(bar&&T*0.5>bar+10)steps.push({w:bar,r:10,kind:'warm'});
  ramp.forEach(([p,r])=>{const w=roundLoad(T*p);if(w>0&&!steps.some(s=>s.w===w))steps.push({w,r,kind:'warm'});});
  if(MO.n===1){const op=roundLoad(T*.95);if(op<T)steps.push({w:op,r:1,kind:'att',label:'Opener'});}
  steps.push({w:T,r:MO.n,kind:'att',label:'Target',target:true});return steps;}
function moStart(){if(!MO||!MO.name||!(MO.t>0))return;MO.plan=moBuild();MO.k=0;MO.log=[];MO.step='run';
  let w=D.workouts[cur];if(!w||!isTrainingType(w.type)){w=D.workouts[cur]={type:'free',label:'Max-out day',note:'',exercises:[],start:Date.now()};}
  if(!w.start)w.start=Date.now();w.maxout={lift:MO.name,n:MO.n,t:MO.t};
  let i=w.exercises.findIndex(e=>e.name===MO.name&&!e.skipped);if(i<0){w.exercises.push({name:MO.name,warmup:null,sets:[],skipped:false,reason:''});i=w.exercises.length-1;}
  MO.i=i;save();renderSheet();}
function moLog(made){const s=MO.plan[MO.k],e=D.workouts[cur].exercises[MO.i];if(!s||!e)return;
  if(s.kind==='warm'){if(!e.warmup&&MO.k===0)e.warmup={reps:s.r,weight:s.w};else e.sets.push({reps:s.r,weight:s.w,mo:'warm'});}
  else e.sets.push(made?{reps:s.r,weight:s.w,mo:'att'}:{reps:'',weight:s.w,mo:'miss',skip:true});
  MO.log.push({w:s.w,r:s.r,kind:s.kind,made});
  if(s.kind==='att'&&made&&s.target){MO.step='won';save();try{burst();}catch(x){}try{checkLevelUp(MO.name,s.w,s.r);}catch(x){}renderSheet();return;}
  if(s.kind==='att'&&!made){MO.step='missed';save();renderSheet();return;}
  MO.k++;save();try{startRest(s.kind==='warm'?(MO.k>=MO.plan.length-2?150:90):240,'Next: '+kg(MO.plan[MO.k].w)+' '+U(),MO.name);}catch(x){}renderSheet();}
function moAgain(d){const T=roundLoad(MO.t+d*(isLb()?2.27:2.5));MO.t=T;MO.plan=MO.plan.slice(0,MO.k+1).concat([{w:T,r:MO.n,kind:'att',label:d>0?'Third attempt':'Next attempt',target:true}]);MO.k++;MO.step='run';
  try{startRest(240,'Next: '+kg(T)+' '+U(),MO.name);}catch(x){}renderSheet();}
function moDone(){const won=MO&&MO.log.some(l=>l.kind==='att'&&l.made);MO=null;closeSheet();refresh();toast(won?'Max-out saved':'Session saved','In today\'s session. Add more work or finish it.',won?'good':'');}
function moLogHTML(){return MO.log.length?`<div class="mo-log">${MO.log.map(l=>`<div><span>${l.kind==='warm'?'Warm-up':l.made?'Attempt':'Missed'}</span><b>${kg(l.w)} ${U()} × ${l.r}</b></div>`).join('')}</div>`:'';}
function sheetMO(){if(!MO)return null;const nm=MO.name;
  if(MO.step==='setup'){const L=moLifts();
    if(!L.length)return {title:'Max-out day',body:'<p class="muted">Log a few sessions of a barbell or dumbbell lift first. Your target is built from your best sets.</p>'};
    const b=liftBest(nm);
    return {title:'Max-out day',noFocus:true,body:`<p class="muted" style="margin-top:0">Pick a lift and a target. The app builds your warm-ups, then you go for it.</p>
      <div class="lab" style="margin:12px 0 6px">Lift</div><div class="chiprow">${L.map(n=>`<button class="chip${n===nm?' on':''}" aria-pressed="${n===nm}" onclick='moPick(${esc(JSON.stringify(n))})'>${esc(n)}</button>`).join('')}</div>
      <div class="lab" style="margin:16px 0 6px">Test</div><div class="seg2" role="group" aria-label="Rep max">${[1,3,5].map(n=>`<button class="${MO.n===n?'on':''}" onclick="moN(${n})">${n} rep${n>1?'s':''}</button>`).join('')}</div>
      <div class="lab" style="margin:16px 0 2px">Target</div>
      <div class="es-step" style="justify-content:space-between"><button onclick="moT(-1)" aria-label="Lighter">${ic('minus')}</button><output style="font-size:40px;font-weight:900;flex:1">${kg(MO.t)} <small style="font-size:16px;color:var(--tx2)">${U()} × ${MO.n}</small></output><button onclick="moT(1)" aria-label="Heavier">${ic('plus')}</button></div>
      <p class="muted small">Your best now: about ${kg(Math.round(b.est))} ${U()} for 1. Use a spotter or safety arms for heavy attempts.</p>`,
      foot:`<button class="btn pri block" onclick="moStart()">${ic('play')} Start warm-ups</button>`};}
  const total=MO.plan.length,s=MO.plan[MO.k];
  const dots=`<div class="mo-steps" aria-hidden="true">${MO.plan.map((p,j)=>`<i class="${j<MO.k?'d':j===MO.k?'n':p.kind==='att'?'a':''}"></i>`).join('')}</div>`;
  if(MO.step==='won'){const l=MO.log[MO.log.length-1];
    return {title:'New max',noFocus:true,body:`${dots}<div style="text-align:center"><div class="mo-k">${esc(nm)}</div><div class="mo-w">${kg(l.w)}<small>${U()}</small></div><div class="mo-r">× ${l.r} · you hit it</div><div class="mo-bar">${loadVisual(nm,l.w,{w:300,h:100,anim:true})}</div></div>${moLogHTML()}`,
      foot:`<button class="btn" onclick="moDone()">Finish</button>${MO.n===1?`<button class="btn pri" onclick="moAgain(1)">Try ${kg(roundLoad(MO.t+(isLb()?2.27:2.5)))}</button>`:''}`};}
  if(MO.step==='missed'){return {title:'Not this time',noFocus:true,body:`${dots}<p style="font-size:17px;margin-top:0">That counts for nothing against you. Strength isn't lost on a miss.</p>${moLogHTML()}`,
    foot:`<button class="btn" onclick="moDone()">Call it there</button><button class="btn pri" onclick="moAgain(-1)">Try ${kg(roundLoad(MO.t-(isLb()?2.27:2.5)))}</button>`};}
  const att=s.kind==='att';
  return {title:att?(s.label||'Attempt'):'Warm-up',noFocus:true,body:`${dots}<div style="text-align:center"><div class="mo-k">${esc(nm)} · ${att?(s.label||'Attempt'):'Warm-up '+(MO.k+1)+' of '+MO.plan.filter(p=>p.kind==='warm').length}</div>
    <div class="mo-w">${kg(s.w)}<small>${U()}</small></div><div class="mo-r">× ${s.r} ${s.r===1?'rep':'reps'}</div><div class="mo-bar">${loadVisual(nm,s.w,{w:300,h:100})}</div></div>${moLogHTML()}`,
    foot:att?`<div class="mo-acts" style="width:100%"><button class="btn" onclick="moLog(false)">Missed</button><button class="btn mo-made" onclick="moLog(true)">${ic('check')} Made it</button></div>`:`<button class="btn pri block" style="min-height:64px;font-size:18px" onclick="moLog(true)">${ic('check')} Done</button>`};}
/* ways in: the Train tab, a PB, and a rank that is nearly there */
function moEntry(){return moLifts().length?`<button class="mo-entry" onclick="openMaxOut()">${ic('trophy')}<span style="flex:1"><b>Max-out day</b><span>Test a 1, 3 or 5 rep max with warm-ups built for you</span></span>${ic('right','chev')}</button>`:'';}
function moTestBtn(name){return moLifts().includes(name)?`<button class="btn block mo-test" onclick='openMaxOut(${esc(JSON.stringify(name))})'>${ic('trophy')} Test your max</button>`:'';}
function moRankBtn(r){return r.next&&moLifts().includes(r.name)&&r.next.kg<=Math.max(2.5,r.e1rm*.025)?`<button class="btn sm mo-test" onclick='openMaxOut(${esc(JSON.stringify(r.name))})'>${ic('trophy')} ${kg(r.next.kg)} ${U()} to ${esc(r.next.label)}. Test it?</button>`:'';}
