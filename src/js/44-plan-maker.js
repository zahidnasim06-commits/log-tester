/* =====================================================================
   T2.18 Make a plan for me: six quick questions, a suggested plan built
   from the catalogue, then use it, edit it or build your own.
   ===================================================================== */
let GEN=null;
const GEN_Q=['days','mins','goal','focus','equip','level'];
const GEN_SPLIT={2:[['Full body A','FA'],['Full body B','FB']],3:[['Push','PU'],['Pull','PL'],['Legs','LG']],4:[['Upper A','UA'],['Lower A','LA'],['Upper B','UB'],['Lower B','LB']],
  5:[['Upper','UA'],['Lower','LA'],['Push','PU'],['Pull','PL'],['Legs','LB']],6:[['Push A','PU'],['Pull A','PL'],['Legs A','LG'],['Push B','PU2'],['Pull B','PL2'],['Legs B','LB']]};
const GEN_SLOTS={
  PU:[['hpress','chest',1],['ipress','chest'],['vpress','shoulders'],['lateral','shoulders'],['triext','triceps'],['fly','chest']],
  PU2:[['ipress','chest',1],['hpress','chest'],['lateral','shoulders'],['vpress','shoulders'],['triext','triceps','stretch'],['dip','chest']],
  PL:[['hrow','back',1],['vpull','lats'],['hrow','lats'],['reardelt','shoulders'],['curl','biceps'],['curl','biceps','hammer']],
  PL2:[['vpull','lats',1],['hrow','back','stable'],['pullover','lats'],['reardelt','shoulders'],['curl','biceps','stretch'],['shrug','back']],
  LG:[['squat','quads',1],['hinge','hamstrings'],['squat','quads','stable'],['kneeflex','hamstrings'],['calf','calves'],['coreflex','core']],
  LB:[['hinge','hamstrings',1],['lunge','quads'],['kneeext','quads'],['kneeflex','hamstrings'],['hipext','glutes'],['calf','calves']],
  UA:[['hpress','chest',1],['hrow','back'],['vpress','shoulders'],['vpull','lats'],['lateral','shoulders'],['curl','biceps'],['triext','triceps']],
  UB:[['ipress','chest',1],['vpull','lats'],['hrow','back','stable'],['fly','chest'],['reardelt','shoulders'],['curl','biceps','stretch'],['triext','triceps','stretch']],
  LA:[['squat','quads',1],['hinge','hamstrings'],['kneeflex','hamstrings'],['calf','calves'],['coreanti','core']],
  FA:[['squat','quads',1],['hpress','chest'],['hrow','back'],['hinge','hamstrings'],['lateral','shoulders'],['curl','biceps']],
  FB:[['hinge','hamstrings',1],['ipress','chest'],['vpull','lats'],['lunge','quads'],['triext','triceps'],['calf','calves']]};
const GEN_FOCUS=[['arms','Arms',['biceps','triceps']],['shoulders','Shoulders',['shoulders']],['chest','Chest',['chest']],['back','Back',['back','lats']],['glutes','Glutes',['glutes']],['legs','Legs',['quads','hamstrings']]];
const GEN_ISO={biceps:'curl',triceps:'triext',shoulders:'lateral',chest:'fly',back:'hrow',lats:'vpull',glutes:'hipext',quads:'kneeext',hamstrings:'kneeflex'};
function genOpen(){GEN={k:0,a:{days:Math.min(6,Math.max(2,+P().weeklyTarget||4)),mins:60,goal:'both',focus:[],equip:P().gym||'full',level:'mid',avoid:[]}};PL=PL||plFresh();PL.step='gen';if(SH)swapSheet(sheetPlan,{noFocus:true});else openSheet(sheetPlan,{noFocus:true});}
function genSet(k,v){if(k==='focus'||k==='avoid'){const a=GEN.a[k],i=a.indexOf(v);if(i>-1)a.splice(i,1);else{if(k==='focus'&&a.length>=2)a.shift();a.push(v);}renderSheet();return;}GEN.a[k]=v;if(k!=='level'){GEN.k++;}renderSheet();}
function genNext(){if(GEN.k<GEN_Q.length-1)GEN.k++;else{GEN.res=genBuild(GEN.a);GEN.k=GEN_Q.length;}renderSheet();}
function genBack(){if(GEN.k>0){GEN.k--;renderSheet();}else{GEN=null;plGo(planDays().length?'edit':'start');}}
const GEN_BAD={back:/deadlift(?!.*trap)|good morning|pendlay|barbell row|yates|jefferson|rack pull|zercher|stiff|kroc|t-bar row$/i,shoulders:/behind-the-neck|guillotine|upright row|\bdips\b|weighted dips|bench dips|lu raise|super rom/i,knees:/sissy|reverse nordic|deficit|pendulum|spanish/i};
function genPick(slot,a,used,seen){const [p,m,flag]=slot,gym=GYMS.find(g=>g[0]===a.equip)||GYMS[0],c=exerciseCounts();
  const ok=e=>e.p===p&&(!m||catPrimary(e)===m||p==='hinge'||p==='hrow')&&(!gym[2]||gym[2].includes(e.eq))&&!a.avoid.some(k=>GEN_BAD[k]&&GEN_BAD[k].test(e.n))&&!used.has(e.n);
  const L=EXCAT.filter(ok);if(!L.length)return null;
  const sc=e=>{let s=0;if(e.t===1)s+=a.level==='new'?6:3;if(e.t===3)s+=a.level==='new'?-4:a.level==='adv'?3:2;if(e.t===2)s+=a.level==='adv'?1:-3;
    if(slot[2]===1&&['bb','db'].includes(e.eq))s+=a.goal==='size'?1:3;if(a.level==='new'&&e.tg.includes('stable'))s+=2;
    if(flag&&flag!==1&&(e.tg.includes(flag)||e.n.toLowerCase().includes(flag)))s+=4;if(a.avoid.length&&(e.tg.includes('joint')||e.tg.includes('back')))s+=2;
    if(c[preferName(e)])s+=3;if(e.tg.includes('stretch'))s+=1;if(seen&&seen.get(e.n))s-=4*seen.get(e.n);return s;};
  return L.sort((x,y)=>sc(y)-sc(x))[0];}
const GEN_BIG=new Set(['hpress','ipress','vpress','hrow','vpull','squat','hinge','lunge','dip']);
function genReps(a,x){const k=x.main?0:GEN_BIG.has(x.p)?1:2;return {strength:[[3,6],[5,8],[8,12]],size:[[6,10],[8,12],[10,15]],both:[[4,8],[8,12],[10,15]]}[a.goal][k];}
function genBuild(a){const split=GEN_SPLIT[a.days]||GEN_SPLIT[4],cap=Math.round(a.mins/3.6),focusM=new Set(a.focus.flatMap(f=>(GEN_FOCUS.find(x=>x[0]===f)||[,,[]])[2])),seen=new Map();
  const FITS={PU:['chest','shoulders','triceps'],PU2:['chest','shoulders','triceps'],PL:['back','lats','biceps','shoulders'],PL2:['back','lats','biceps','shoulders'],LG:['quads','hamstrings','glutes'],LB:['quads','hamstrings','glutes'],LA:['quads','hamstrings','glutes'],UA:['chest','back','lats','shoulders','biceps','triceps'],UB:['chest','back','lats','shoulders','biceps','triceps'],FA:null,FB:null};
  const days=split.map(([name,code])=>{const used=new Set(),ex=[];
    (GEN_SLOTS[code]||[]).forEach(slot=>{const e=genPick(slot,a,used,seen);if(!e)return;used.add(e.n);ex.push({name:preferName(e),n:e.n,core:ex.length<4,main:slot[2]===1,sets:slot[2]===1?(a.goal==='strength'?4:3):2,m:catPrimary(e),p:e.p});});
    focusM.forEach(m=>{const f=FITS[code];if(f&&!f.includes(m))return;if(ex.some(x=>x.m===m)||!GEN_ISO[m])return;const e=genPick([GEN_ISO[m],m],a,used,seen);if(e){used.add(e.n);ex.push({name:preferName(e),n:e.n,sets:2,m,p:e.p,fx:true});}});
    /* fit the time: drop the last extras first, then top sets up to 3 (4 on focus muscles) */
    const tot=()=>ex.reduce((t,x)=>t+x.sets,0);
    while(tot()>cap&&ex.length>3){const k=ex.map((x,i)=>i).reverse().find(i=>!ex[i].main&&!ex[i].core&&!ex[i].fx);if(k==null)break;ex.splice(k,1);}
    for(const x of ex)if(!x.main&&!focusM.has(x.m)&&x.sets>2)x.sets=2;let grew=true;while(grew&&tot()<cap){grew=false;for(const x of ex.slice().sort((p,q)=>(focusM.has(q.m)-focusM.has(p.m))||(q.main?1:0)-(p.main?1:0))){if(tot()>=cap)break;const lim=focusM.has(x.m)?4:3;if(x.sets<lim){x.sets++;grew=true;}}}
    ex.forEach(x=>seen.set(x.n,(seen.get(x.n)||0)+1));
    return {id:'p'+uid(),name,ex:ex.map(x=>{const [lo,hi]=genReps(a,x);return {name:x.name,sets:x.sets,lo,hi};})};});
  return {days,why:genWhy(a,days)};}
function genWeekly(days){const o={};MUSCLES.forEach(m=>o[m.k]=0);days.forEach(d=>d.ex.forEach(e=>{const m=muscleOf(e.name)||{};Object.entries(m).forEach(([k,v])=>{if(v>=.5)o[k]+=e.sets*(v>=.75?1:.5);});}));return o;}
function genWhy(a,days){const s={2:'2 days → full body, so every muscle still gets trained twice a week.',3:a.level==='new'?'3 days → push, pull, legs. Simple to follow and each session has a clear job.':'3 days → push, pull, legs, each muscle once a week with enough sets to grow.',4:'4 days → upper and lower twice, so each muscle is hit twice a week. The best fit for most people.',5:'5 days → upper and lower, then push, pull, legs. Every muscle twice a week with variety.',6:'6 days → push, pull, legs twice. High volume for people who recover well.'}[a.days];
  const lines=[s,`About ${Math.round(a.mins/3.6)} sets a session to fit ${a.mins} minutes.`];
  if(a.goal==='strength')lines.push('Strength goal: main lifts get 4 heavy sets of 3–6.');else if(a.goal==='size')lines.push('Size goal: mostly 8–15 reps, with long-stretch picks.');else lines.push('Both: a heavy main lift first (4–8 reps), then 8–15 for the rest.');
  if(a.focus.length)lines.push(`Extra sets for ${a.focus.map(f=>(GEN_FOCUS.find(x=>x[0]===f)||[,f])[1].toLowerCase()).join(' and ')}.`);
  if(a.avoid.length)lines.push(`Left out moves that load your ${a.avoid.map(x=>x==='back'?'lower back':x).join(' and ')} heavily.`);return lines;}
function genUse(edit){const r=GEN&&GEN.res;if(!r)return;PL.days=JSON.parse(JSON.stringify(r.days));PL.lo=GEN.a.level==='new'?8:GEN.a.level==='adv'?12:10;PL.hi=GEN.a.level==='new'?14:GEN.a.level==='adv'?20:18;PL.dirty=true;
  setPref('gym',GEN.a.equip);D.prefs=Object.assign({},D.prefs||{},{weeklyTarget:GEN.a.days});GEN=null;
  if(edit){plGo('edit');return;}plSave();}
function sheetGen(){const a=GEN.a,k=GEN.k,dots=`<div class="gen-dots" aria-hidden="true">${GEN_Q.map((q,j)=>`<i class="${j<=k?'d':''}"></i>`).join('')}</div>`;
  const ch=(key,opts,two)=>`<div class="gen-ch${two?' two':''}">${opts.map(([v,l,s])=>{const on=Array.isArray(a[key])?a[key].includes(v):a[key]===v;return `<button class="${on?'on':''}" aria-pressed="${on}" onclick='genSet("${key}",${JSON.stringify(v)})'><b>${l}</b>${s?`<span>${s}</span>`:''}</button>`;}).join('')}</div>`;
  if(k>=GEN_Q.length&&GEN.res){const r=GEN.res,wk=genWeekly(r.days),lo=a.level==='new'?8:a.level==='adv'?12:10;
    return {title:'Suggested plan',noFocus:true,back:'GEN.k=GEN_Q.length-1;GEN.res=null;renderSheet()',body:`<p class="gen-why">${r.why.map((l,i)=>i===0?`<b>${esc(l)}</b>`:esc(l)).join(' ')}</p>
      ${r.days.map((d,i)=>`<div class="gen-day" style="--c:${PLAN_COLS[i%PLAN_COLS.length]}"><h3>${esc(d.name)}</h3>${d.ex.map(e=>`<div><b>${esc(e.name)}</b><span>${setsTxt(e)}</span></div>`).join('')}</div>`).join('')}
      <div class="lab" style="margin:4px 0 2px">Sets per muscle each week</div><div class="gen-bars">${MUSCLES.filter(m=>wk[m.k]>0).map(m=>`<div><span>${m.n}</span><i><b class="${wk[m.k]>=lo?'ok':''}" style="width:${Math.min(100,wk[m.k]/20*100)}%"></b></i><span>${Math.round(wk[m.k])}</span></div>`).join('')}</div>
      <p class="muted small">Green means at or above ${lo} sets, a good weekly dose for growth. You can change anything.</p><button class="btn ghost block" style="margin-top:10px" onclick="GEN=null;plGo('start')">Build my own instead</button>`,
      foot:`<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%"><button class="btn" onclick="genUse(true)">${ic('edit')} Edit it</button><button class="btn pri" onclick="genUse(false)">${ic('check')} Use it</button></div>`};}
  const Q={days:['How many days a week can you train?',ch('days',[[2,'2 days'],[3,'3 days'],[4,'4 days'],[5,'5 days'],[6,'6 days']],true)],
    mins:['How long is a session?',ch('mins',[[30,'30 min'],[45,'45 min'],[60,'60 min'],[75,'75 min or more']],true)],
    goal:['What are you training for?',ch('goal',[['size','Size','Build muscle'],['strength','Strength','Lift heavier'],['both','Both','Bigger and stronger']])],
    focus:['Anything you want to bring up?',`<p class="muted small" style="margin-top:-8px">Pick up to two, or none.</p>`+ch('focus',GEN_FOCUS.map(([v,l])=>[v,l]),true)],
    equip:['What do you train with?',ch('equip',[['full','Full gym','Barbells, machines, cables'],['db','Dumbbells only','Dumbbells and a bench'],['home','Home','Bodyweight, bands, a few dumbbells']])],
    level:['How long have you been lifting?',ch('level',[['new','Under a year'],['mid','1 to 3 years'],['adv','Over 3 years']])+`<div class="lab" style="margin:18px 0 6px">Anything to go easy on?</div>`+ch('avoid',[['back','Lower back'],['shoulders','Shoulders'],['knees','Knees']],true)]};
  const q=Q[GEN_Q[k]],multi=['focus','level'].includes(GEN_Q[k]);
  return {title:'Make a plan for me',noFocus:true,back:'genBack()',body:`${dots}<div class="gen-q">${q[0]}</div>${q[1]}`,foot:multi?`<button class="btn pri block" onclick="genNext()">${k===GEN_Q.length-1?ic('spark')+' Build my plan':'Next'}</button>`:''};}
function genEntry(){return `<button class="gen-make" onclick="genOpen()">${ic('spark')}<span style="flex:1"><b>Make one for me</b><span>Six quick questions, a plan built around you</span></span>${ic('right','chev')}</button>`;}
function genAgain(){return `<button class="btn ghost block" style="margin-top:10px" onclick="genOpen()">${ic('spark')} Make a new one for me</button>`;}
