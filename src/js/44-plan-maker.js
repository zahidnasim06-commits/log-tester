/* =====================================================================
   Make a plan for me: a few quick questions, a suggested plan built from
   the catalogue, then use it, edit it or build your own.
   What the rules rest on:
   - about 10 hard sets a muscle a week for growth, everything twice a week (ACSM position stand, 2026)
   - more sets help, each one a little less; helpers count half (Pelland et al., Sports Medicine 2026)
   - past about 11 sets for a muscle in one session, little extra (Remmert et al., 2025)
   - strength likes heavy sets and practising the lift often (ACSM 2026; Pelland 2026)
   - size likes sets taken close to failure, strength less so (Robinson et al., 2024)
   - 2-3 exercises a muscle, 7-12 reps, muscles twice a week is what physique competitors do (Frontiers 2025)
   ===================================================================== */
let GEN=null;
const GEN_Q=['days','mins','goal','freq','per','focus','equip','level'];
/* days a week, then how often each muscle comes round */
const GEN_SPLIT={
  2:{1:[['Upper','UA'],['Lower','LA']],2:[['Full body A','FA'],['Full body B','FB']]},
  3:{1:[['Push','PU'],['Pull','PL'],['Legs','LG']],2:[['Upper','UA'],['Lower','LA'],['Full body','FC']],3:[['Full body A','FA'],['Full body B','FB'],['Full body C','FC']]},
  4:{1:[['Chest and triceps','CT'],['Back and biceps','BB'],['Legs','LG'],['Shoulders and arms','SA']],2:[['Upper A','UA'],['Lower A','LA'],['Upper B','UB'],['Lower B','LB']],3:[['Full body A','FA'],['Upper','UB'],['Lower','LB'],['Full body B','FC']]},
  5:{1:[['Chest','CH'],['Back','BK'],['Legs','LG'],['Shoulders','SH'],['Arms','AR']],2:[['Upper','UA'],['Lower','LA'],['Push','PU2'],['Pull','PL2'],['Legs','LB']],3:[['Upper A','UA'],['Lower A','LA'],['Full body','FC'],['Upper B','UB'],['Lower B','LB']]},
  6:{2:[['Push A','PU'],['Pull A','PL'],['Legs A','LG'],['Push B','PU2'],['Pull B','PL2'],['Legs B','LB']],3:[['Upper A','UA'],['Lower A','LA'],['Upper B','UB'],['Lower B','LB'],['Upper C','UC'],['Lower C','LG']]}};
function genFreq(a){const o=GEN_SPLIT[a.days]||GEN_SPLIT[4],want=+a.freq||(a.days===3&&a.level==='new'?3:2);return o[want]?want:Object.keys(o).map(Number).sort((x,y)=>Math.abs(x-want)-Math.abs(y-want))[0];}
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
  UC:[['vpress','shoulders',1],['hpress','chest','stretch'],['hrow','back'],['vpull','lats','uni'],['lateral','shoulders'],['curl','biceps','hammer'],['triext','triceps']],
  CT:[['hpress','chest',1],['ipress','chest'],['fly','chest'],['dip','chest'],['triext','triceps','stretch'],['triext','triceps']],
  BB:[['hrow','back',1],['vpull','lats'],['hrow','back','stable'],['pullover','lats'],['curl','biceps','stretch'],['curl','biceps','hammer']],
  SA:[['vpress','shoulders',1],['lateral','shoulders'],['reardelt','shoulders'],['curl','biceps'],['triext','triceps'],['curl','biceps','hammer'],['triext','triceps','stretch']],
  CH:[['hpress','chest',1],['ipress','chest'],['fly','chest'],['dip','chest']],
  BK:[['hrow','back',1],['vpull','lats'],['hrow','lats','uni'],['pullover','lats'],['reardelt','shoulders'],['shrug','back']],
  SH:[['vpress','shoulders',1],['lateral','shoulders'],['reardelt','shoulders'],['lateral','shoulders','stretch'],['coreflex','core']],
  AR:[['curl','biceps',1],['triext','triceps',1],['curl','biceps','hammer'],['triext','triceps','stretch'],['forearm','forearms']],
  FC:[['ipress','chest',1],['squat','quads','stable'],['vpull','lats'],['kneeflex','hamstrings'],['hrow','back'],['lateral','shoulders'],['triext','triceps','stretch'],['curl','biceps','stretch']],
  FA:[['squat','quads',1],['hpress','chest'],['hrow','back'],['hinge','hamstrings'],['lateral','shoulders'],['curl','biceps']],
  FB:[['hinge','hamstrings',1],['ipress','chest'],['vpull','lats'],['lunge','quads'],['triext','triceps'],['calf','calves']]};
const GEN_FOCUS=[['arms','Arms',['biceps','triceps']],['shoulders','Shoulders',['shoulders']],['chest','Chest',['chest']],['back','Back',['back','lats']],['glutes','Glutes',['glutes']],['legs','Legs',['quads','hamstrings']]];
const GEN_ISO={biceps:'curl',triceps:'triext',shoulders:'lateral',chest:'fly',back:'hrow',lats:'vpull',glutes:'hipext',quads:'kneeext',hamstrings:'kneeflex'};
function genOpen(){GEN={k:0,a:{days:Math.min(6,Math.max(2,+P().weeklyTarget||4)),mins:60,goal:'both',focus:[],equip:P().gym||'full',level:'mid',avoid:[],freq:0,per:0}};if(!PL)PL=plFresh(null,true);PL.step='gen';if(SH)swapSheet(sheetPlan,{noFocus:true});else openSheet(sheetPlan,{noFocus:true});}
function genSet(k,v){if(k==='focus'||k==='avoid'){const a=GEN.a[k],i=a.indexOf(v);if(i>-1)a.splice(i,1);else{if(k==='focus'&&a.length>=2)a.shift();a.push(v);}renderSheet();return;}GEN.a[k]=v;if(k!=='level'){GEN.k++;}renderSheet();}
function genNext(){if(GEN.k<GEN_Q.length-1)GEN.k++;else{GEN.res=genBuild(GEN.a);GEN.k=GEN_Q.length;}renderSheet();}
function genBack(){if(GEN.k>0){GEN.k--;renderSheet();}else{GEN=null;plGo(PL.days.length?'edit':'start');}}
const GEN_BAD={back:/deadlift(?!.*trap)|good morning|pendlay|barbell row|yates|jefferson|rack pull|zercher|stiff|kroc|t-bar row$/i,shoulders:/behind-the-neck|guillotine|upright row|\bdips\b|weighted dips|bench dips|lu raise|super rom/i,knees:/sissy|reverse nordic|deficit|pendulum|spanish/i};
/* held for time or not worth a slot in a made plan */
const GEN_NOT=/plank|\bhold\b|dead hang|carry|tibialis|hip airplane|neck/i;
function genPick(slot,a,used,seen){if(slot[2]===1&&slot[0]==='ipress'&&a.goal==='strength')slot=['hpress','chest',1];const [p,m,flag]=slot,gym=GYMS.find(g=>g[0]===a.equip)||GYMS[0],c=exerciseCounts();
  const ok=e=>e.p===p&&(!m||catPrimary(e)===m||(p==='hinge'&&flag===1&&a.goal==='strength'))&&!GEN_NOT.test(e.n)&&(!gym[2]||gym[2].includes(e.eq))&&!a.avoid.some(k=>GEN_BAD[k]&&GEN_BAD[k].test(e.n))&&!used.has(e.n);
  const L=EXCAT.filter(ok);if(!L.length)return null;
  const sc=e=>{let s=0;if(e.t===1)s+=a.level==='new'?6:3;if(e.t===3)s+=a.level==='new'?-4:a.level==='adv'?3:2;if(e.t===2)s+=a.level==='adv'?1:-3;
    if(slot[2]===1&&a.goal==='strength'&&['bb'].includes(e.eq)&&e.t===1)s+=6;if(slot[2]===1&&a.goal==='strength'&&a.level!=='new'&&/^(Bench press|Back squat|Deadlift|Overhead press)$/.test(e.n))s+=5;if(slot[2]===1&&a.goal==='both'&&a.level!=='new'&&e.eq==='bb'&&e.t===1)s+=2;if(slot[2]===1&&['bb','db'].includes(e.eq))s+=a.goal==='size'?1:3;if(a.level==='new'&&e.tg.includes('stable'))s+=2;
    if(flag&&flag!==1&&(e.tg.includes(flag)||e.n.toLowerCase().includes(flag)))s+=4;if(a.avoid.length&&(e.tg.includes('joint')||e.tg.includes('back')))s+=2;
    if(c[preferName(e)])s+=3;if(e.tg.includes('stretch'))s+=1;if(seen&&seen.get(e.n)&&!(a.goal==='strength'&&slot[2]===1))s-=4*seen.get(e.n);if(flag==='hammer'||!/hammer|reverse/i.test(e.n));else s-=2;return s;};
  return L.sort((x,y)=>sc(y)-sc(x))[0];}
const GEN_BIG=new Set(['hpress','ipress','vpress','hrow','vpull','squat','hinge','lunge','dip']);
function genReps(a,x){if(x.main&&(!x.e||x.e.eq!=='bb'))return {strength:[5,8],size:[8,12],both:[6,10]}[a.goal];const k=x.main?0:GEN_BIG.has(x.p)?1:2;return {strength:[[3,6],[5,8],[8,12]],size:[[6,10],[8,12],[10,15]],both:[[4,8],[8,12],[10,15]]}[a.goal][k];}
const GEN_MORE={chest:['hpress','ipress','fly','dip'],back:['hrow','shrug'],lats:['vpull','pullover','hrow'],shoulders:['lateral','vpress','reardelt'],quads:['squat','kneeext','lunge'],hamstrings:['hinge','kneeflex'],glutes:['hipext','abduct'],biceps:['curl'],triceps:['triext'],calves:['calf'],core:['coreflex','coreanti']};
const GEN_BIGM=['chest','back','lats','shoulders','quads','hamstrings'],GEN_KEEP=['biceps','triceps','calves'];
function genLo(a){return {new:8,mid:10,adv:12}[a.level];}
/* minutes a set takes with its rest: heavy work rests longer */
function genPace(a){return {strength:3.2,both:2.9,size:2.6}[a.goal];}
function genCap(a){return Math.max(8,Math.min(26,Math.round((a.mins-5)/genPace(a))));}
/* pick the exercises, then hand out sets to whichever muscle is furthest from its weekly target */
function genBuild(a){const fq=genFreq(a),split=(GEN_SPLIT[a.days]||GEN_SPLIT[4])[fq],cap=genCap(a),focusM=new Set(a.focus.flatMap(f=>(GEN_FOCUS.find(x=>x[0]===f)||[,,[]])[2])),seen=new Map(),lo=genLo(a),notes=[];
  const FITS={PU:['chest','shoulders','triceps'],PU2:['chest','shoulders','triceps'],CT:['chest','triceps'],CH:['chest'],PL:['back','lats','biceps','shoulders'],PL2:['back','lats','biceps','shoulders'],BB:['back','lats','biceps'],BK:['back','lats','shoulders'],SA:['shoulders','biceps','triceps'],SH:['shoulders'],AR:['biceps','triceps'],
    LG:['quads','hamstrings','glutes','calves'],LB:['quads','hamstrings','glutes','calves'],LA:['quads','hamstrings','glutes','calves'],UA:['chest','back','lats','shoulders','biceps','triceps'],UB:['chest','back','lats','shoulders','biceps','triceps'],UC:['chest','back','lats','shoulders','biceps','triceps'],FA:null,FB:null,FC:null};
  const days=split.map(([name,code])=>{const used=new Set(),ex=[],fits=FITS[code];
    const put=(slot,o)=>{const e=genPick(slot,a,used,seen);if(!e)return null;used.add(e.n);const x=Object.assign({name:preferName(e),n:e.n,e,p:e.p,m:catPrimary(e),main:slot[2]===1,sets:slot[2]===1?3:2},o);ex.push(x);return x;};
    (GEN_SLOTS[code]||[]).forEach((slot,i)=>put(slot,{rank:i}));
    focusM.forEach(m=>{if(fits&&!fits.includes(m))return;if(ex.some(x=>x.m===m)||!GEN_ISO[m])return;put([GEN_ISO[m],m],{fx:true,rank:2});});
    /* how many exercises a muscle gets each time, if they said */
    const n=+a.per?Math.max(+a.per,fits&&fits.length===1?2:1):0,cnt=m=>ex.filter(x=>x.m===m).length;
    if(n){[...new Set(ex.map(x=>x.m))].forEach(m=>{while(cnt(m)>n){const k=ex.map((x,i)=>i).reverse().find(i=>ex[i].m===m&&!ex[i].main);if(k==null)break;ex.splice(k,1);}});
      const want=[...new Set(ex.map(x=>x.m))].filter(m=>GEN_BIGM.includes(m)||(focusM.has(m)&&n>1)).sort((x,y)=>focusM.has(y)-focusM.has(x));
      for(let q=2;q<=n;q++)want.forEach(m=>{if(cnt(m)>=q||(ex.length+1)*2>cap||ex.length>=(a.mins>60?9:8))return;for(const pt of GEN_MORE[m]||[]){if(ex.some(x=>x.m===m&&x.p===pt)&&(GEN_MORE[m].length>1))continue;if(put([pt,m],{rank:10+q}))break;}});
      const short=want.filter(m=>cnt(m)<n);if(short.length&&!notes.length)notes.push(`There isn't time for ${n} exercises on everything at ${a.mins} minutes, so some muscles get fewer.`);}
    /* too long: drop extras, last in first out, but keep one for each small muscle if there is room */
    while(ex.length*2+ex.filter(x=>x.main).length>cap&&ex.length>3){const L=ex.map((x,i)=>({x,i})).filter(o=>!o.x.main&&!o.x.fx),dup=L.filter(o=>cnt(o.x.m)>1),pool=dup.length?dup:L;if(!pool.length)break;pool.sort((p,q)=>q.x.rank-p.x.rank);ex.splice(pool[0].i,1);}
    ex.sort((p,q)=>(q.main?1:0)-(p.main?1:0));
    ex.forEach(x=>seen.set(x.n,(seen.get(x.n)||0)+1));
    return {id:'p'+uid(),name,ex};});
  const target=m=>(GEN_BIGM.includes(m)?lo+2:GEN_KEEP.includes(m)?lo:lo*.6)+(focusM.has(m)?4:0),tot=d=>d.ex.reduce((t,x)=>t+x.sets,0),inDay=(d,m)=>{const t={};d.ex.forEach(x=>addVol(t,x.name,x.sets));return t[m]||0;};
  if(a.goal!=='size')days.forEach(d=>d.ex.forEach(x=>{if(x.main&&tot(d)<cap)x.sets=4;}));
  for(let g=0;g<200;g++){const v=planVol(days,a.days);let best=null;
    days.forEach(d=>{if(tot(d)>=cap)return;d.ex.forEach(x=>{const top=focusM.has(x.m)||x.main?4:a.level==='new'?3:4;if(x.sets>=top||inDay(d,x.m)>=SESSION_CAP)return;const need=(target(x.m)-(v[x.m]||0))/target(x.m)*(GEN_BIGM.includes(x.m)||focusM.has(x.m)?1:.7)-(x.sets-2)*.04-(cap-tot(d)<3&&!focusM.has(x.m)?.02:0);if(need>0&&(!best||need>best.need))best={x,need};});});
    if(!best)break;best.x.sets++;}
  const out=days.map(d=>({id:d.id,name:d.name,ex:d.ex.map(x=>{const [rl,rh]=genReps(a,x);return {name:x.name,sets:x.sets,lo:rl,hi:rh};})}));
  return {days:out,fq,why:genWhy(a,out,fq).concat(notes)};}
/* one line on why this exercise is here */
function exWhy(name,main){const e=exCat(name);if(!e)return main?'Your main lift. First, while you are fresh.':'';return (main?'Main lift, first while you are fresh. ':'')+e.why;}
function genWhy(a,days,fq){const names=days.map(d=>d.name.replace(/ [ABC]$/,'')),kind=[...new Set(names)].join(', ').toLowerCase();
  const lines=[`${a.days} days: ${kind}. Each main muscle comes round about ${fq===1?'once':fq===2?'twice':'three times'} a week.`];
  if(a.freq&&a.freq!==fq)lines.push(`You asked for ${a.freq===1?'once':a.freq+' times'}, but ${a.days} days fits ${fq===1?'once':fq===2?'twice':'three times'} best.`);
  else if(fq===1&&a.days>2)lines.push('Once a week can work if the sets add up, but twice makes them easier to fit and recover from.');
  if(a.goal==='strength')lines.push('Main lifts get 4 heavy sets of 3–6. Heavy practice matters more here than going to failure.');else if(a.goal==='size')lines.push('Mostly 8–15 reps. Finish sets with about 0–3 reps left in you.');else lines.push('A heavy main lift first (4–8 reps), then 8–15 with about 0–3 reps left in you.');
  if(a.focus.length)lines.push(`Extra sets for ${a.focus.map(f=>(GEN_FOCUS.find(x=>x[0]===f)||[,f])[1].toLowerCase()).join(' and ')}.`);
  if(a.avoid.length)lines.push(`Left out moves that load your ${a.avoid.map(x=>x==='back'?'lower back':x).join(' and ')} heavily.`);
  const v=planVol(days,a.days),lo=genLo(a),sh=GEN_BIGM.filter(m=>(v[m]||0)<lo-1);
  if(sh.length)lines.push(`${sh.slice(0,3).map(muscleName).join(', ')} ${sh.length===1?'lands':'land'} under ${lo} sets because of the time. Still enough to progress on; longer sessions or another day would close it.`);
  return lines;}
/* results: open a lift for its reason and three swaps */
function genTap(k){GEN.op=GEN.op===k?null:k;renderSheet();}
function genSwap(d,i,n){const e=GEN.res.days[d].ex[i];e.name=n;GEN.op=null;renderSheet();}
function genEx(e,d,i){const k=d+'-'+i,op=GEN.op===k,all=GEN.res.days[d].ex.map(x=>x.name);
  return `<div class="gx${op?' op':''}" data-k="gx-${k}"><button class="gx-t" onclick="genTap('${k}')" aria-expanded="${op}"><span><b>${esc(e.name)}</b><em>${esc(exWhy(e.name,i===0))}</em></span><strong>${setsTxt(e)}</strong></button>
    ${op?`<div class="gx-s"><span class="muted small">Swap for</span><div class="chiprow">${genAlts(e.name,all).map(n=>`<button class="chip sm" onclick="genSwap(${d},${i},${esc(JSON.stringify(n))})">${esc(n)}</button>`).join('')||'<span class="muted small">Nothing close with your equipment.</span>'}</div></div>`:''}</div>`;}
function genAlts(name,all){const g=GYMS.find(x=>x[0]===GEN.a.equip)||GYMS[0],o=exCat(name);if(!o)return [];const m=catPrimary(o);
  return EXCAT.filter(e=>e!==o&&catPrimary(e)===m&&(!g[2]||g[2].includes(e.eq))&&!all.includes(preferName(e))&&!GEN.a.avoid.some(k=>GEN_BAD[k]&&GEN_BAD[k].test(e.n))).sort((x,y)=>((y.p===o.p)-(x.p===o.p))||((x.t===2)-(y.t===2))||x.t-y.t).slice(0,4).map(preferName);}
const GEN_SRC=['ACSM position stand on resistance training, 2026: about 10 sets a muscle a week for size, heavy sets of 2–3 per exercise for strength, everything twice a week.','Pelland and others, Sports Medicine, 2026: more weekly sets help, each one a little less. Strength also gains from training a lift more often.','Remmert and others, 2025: past about 11 sets for a muscle in one session, extra sets add little.','Robinson and others, 2024: size gains improve as sets end closer to failure. Strength gains barely change.','Survey of competitive physique athletes, Frontiers, 2025: most split their training and hit each muscle twice a week.'];
function genUse(edit){const r=GEN&&GEN.res;if(!r)return;PL.days=JSON.parse(JSON.stringify(r.days));PL.lo=genLo(GEN.a);PL.hi=GEN.a.level==='new'?16:20;PL.dirty=true;
  setPref('gym',GEN.a.equip);PL.wk=GEN.a.days;PL.vg=null;if(!PL.name)PL.name=planAuto(r.days);GEN=null;
  if(edit){plGo('edit');return;}plSave();}
function sheetGen(){const a=GEN.a,k=GEN.k,dots=`<div class="gen-dots" aria-hidden="true">${GEN_Q.map((q,j)=>`<i class="${j<=k?'d':''}"></i>`).join('')}</div>`;
  const ch=(key,opts,two)=>`<div class="gen-ch${two?' two':''}">${opts.map(([v,l,s])=>{const on=Array.isArray(a[key])?a[key].includes(v):a[key]===v;return `<button class="${on?'on':''}" aria-pressed="${on}" onclick='genSet("${key}",${JSON.stringify(v)})'><b>${l}</b>${s?`<span>${s}</span>`:''}</button>`;}).join('')}</div>`;
  if(k>=GEN_Q.length&&GEN.res){const r=GEN.res,lo=genLo(a);
    return {title:'Suggested plan',noFocus:true,back:'GEN.k=GEN_Q.length-1;GEN.res=null;GEN.op=null;renderSheet()',body:`<p class="gen-why">${r.why.map((l,i)=>i===0?`<b>${esc(l)}</b>`:esc(l)).join(' ')}</p>
      <p class="muted small">Tap any exercise to swap it.</p>
      ${r.days.map((d,i)=>`<div class="gen-day" style="--c:${PLAN_COLS[i%PLAN_COLS.length]}"><h3>${esc(d.name)}<span>${plural(d.ex.reduce((t,e)=>t+e.sets,0),'set')} · about ${Math.round((d.ex.reduce((t,e)=>t+e.sets,0)*genPace(a)+5)/5)*5} min</span></h3>${d.ex.map((e,j)=>genEx(e,i,j)).join('')}</div>`).join('')}
      <div class="lab" style="margin:4px 0 2px">Sets per muscle each week</div>${volTable(r.days,a.days,lo,20)}
      <button class="btn ghost block" style="margin-top:14px" onclick="GEN.src=!GEN.src;renderSheet()" aria-expanded="${!!GEN.src}">${ic('info')} Where these numbers come from</button>
      ${GEN.src?`<ul class="gen-src">${GEN_SRC.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:''}
      <button class="btn ghost block" style="margin-top:6px" onclick="GEN=null;plGo('start')">Build my own instead</button>`,
      foot:`<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;width:100%"><button class="btn" onclick="genUse(true)">${ic('edit')} Edit it</button><button class="btn pri" onclick="genUse(false)">${ic('check')} Use it</button></div>`};}
  const Q={days:['How many days a week can you train?',ch('days',[[2,'2 days'],[3,'3 days'],[4,'4 days'],[5,'5 days'],[6,'6 days']],true)],
    mins:['How long is a session?',ch('mins',[[30,'30 min'],[45,'45 min'],[60,'60 min'],[75,'75 min or more']],true)],
    goal:['What are you training for?',ch('goal',[['size','Size','Build muscle'],['strength','Strength','Lift heavier'],['both','Both','Bigger and stronger']])],
    freq:['How often do you want to hit each muscle?',ch('freq',[[0,'Not sure, pick for me','Usually twice, which suits most people'],[1,'Once a week','A big day for each muscle'],[2,'Twice a week','Same work, split over two days'],[3,'Three times a week','Shorter hits, more practice on the lifts']])],
    per:['How many exercises per muscle each time?',ch('per',[[0,'Not sure, pick for me','Fits your time and your weekly target'],[1,'One','Quick, more sets on each'],[2,'Two','A press and a fly, for example'],[3,'Three','More angles, longer sessions']])],
    focus:['Anything you want to bring up?',`<p class="muted small" style="margin-top:-8px">Pick up to two, or none.</p>`+ch('focus',GEN_FOCUS.map(([v,l])=>[v,l]),true)],
    equip:['What do you train with?',ch('equip',[['full','Full gym','Barbells, machines, cables'],['db','Dumbbells only','Dumbbells and a bench'],['home','Home','Bodyweight, bands, a few dumbbells']])],
    level:['How long have you been lifting?',ch('level',[['new','Under a year'],['mid','1 to 3 years'],['adv','Over 3 years']])+`<div class="lab" style="margin:18px 0 6px">Anything to go easy on?</div>`+ch('avoid',[['back','Lower back'],['shoulders','Shoulders'],['knees','Knees']],true)]};
  const q=Q[GEN_Q[k]],multi=['focus','level'].includes(GEN_Q[k]);
  return {title:'Make a plan for me',noFocus:true,back:'genBack()',body:`${dots}<div class="gen-q">${q[0]}</div>${q[1]}`,foot:multi?`<button class="btn pri block" onclick="genNext()">${k===GEN_Q.length-1?ic('spark')+' Build my plan':'Next'}</button>`:''};}
function genEntry(){return `<button class="gen-make" onclick="genOpen()">${ic('spark')}<span style="flex:1"><b>Make one for me</b><span>A few quick questions, a plan built around you</span></span>${ic('right','chev')}</button>`;}
