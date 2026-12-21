/* =====================================================================
   Logic engine: preferences, weeks, readiness, set targets, smart rest,
   pain flags, swaps, split rotation, forecasts, strength rank, reviews.
   Pure functions over D unless named set... or toggle...
   ===================================================================== */

/* ---------- preferences ---------- */
const PREF_DEFAULTS={name:'',weeklyTarget:4,examMode:'auto',hideWeight:true,restSound:true,keepAwake:true,weightHome:false,macroAsked:false};
function P(){return Object.assign({},PREF_DEFAULTS,D.prefs||{});}
function setPref(k,v){D.prefs=Object.assign({},D.prefs||{},{[k]:v});save();refresh();}

/* ---------- dates & weeks (weeks run Monday to Sunday) ---------- */
function todayStr(){return fmt(new Date());}
function weekStart(d){const dt=new Date(d+'T00:00:00');dt.setDate(dt.getDate()-((dt.getDay()+6)%7));return fmt(dt);}
function weekDays(ws){return [0,1,2,3,4,5,6].map(i=>shift(ws,i));}
function weekLabel(ws){const we=shift(ws,6);return ws.slice(5,7)===we.slice(5,7)?`${+ws.slice(8)}–${nice(we).a}`:`${nice(ws).a} – ${nice(we).a}`;}
function longDate(d){const dt=new Date(d+'T00:00:00');return dt.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'});}
function partOfMonth(d){const n=+d.slice(8);const m=MONF[+d.slice(5,7)-1];return (n<=10?'early ':n<=20?'mid-':'late ')+m;}

/* ---------- sessions ---------- */
function isTrainingType(t){return !!t&&t!=='rest'&&t!=='missed';}
function isDone(s){return !!(s&&!s.skip&&s.reps!==''&&s.reps!=null&&!isNaN(+s.reps)&&+s.reps>0);}
function setClosed(s){return !!(s&&(s.skip||isDone(s)));}
function doneSets(e){return (e&&e.sets||[]).filter(isDone);}
function sessionHasWork(d){const w=D.workouts[d];return !!(w&&isTrainingType(w.type)&&(w.exercises||[]).some(e=>!e.skipped&&doneSets(e).length));}
function lastSessionBefore(d){const ds=Object.keys(D.workouts).filter(x=>x<d&&sessionHasWork(x)).sort();return ds.length?ds[ds.length-1]:null;}
function sessionStats(d){
  const w=D.workouts[d];let sets=0,total=0,vol=0;
  if(w&&w.exercises)w.exercises.forEach(e=>{if(e.skipped)return;total+=(e.sets||[]).length;doneSets(e).forEach(s=>{sets++;const wt=+s.weight;if(s.weight!==''&&!isNaN(wt))vol+=wt*(+s.reps);});});
  return {sets,total,vol:Math.round(vol)};
}
/* T2.4: three kinds of PR, each named where it shows. Total weight moved is never a PR.
   heavy = heaviest weight at any reps; reps = more reps at a weight done before; e1 = best estimated max (Epley). */
const PR_LAB={heavy:'Heaviest weight',reps:'Rep PR',e1:'Best estimated max'},PR_SHORT={heavy:'Heaviest',reps:'Rep PR',e1:'Best max'};
function prSets(e){return doneSets(e).filter(s=>!s.unsure&&s.weight!==''&&s.weight!=null&&!isNaN(+s.weight)&&+s.weight>0);}
function prTimeline(name){return memo('prt:'+name,()=>{const out={},repsAt={};let heavy=0,e1b=0,seen=false;
  Object.keys(D.workouts).filter(d=>DATE_RE.test(d)).sort().forEach(d=>{const sets=[];(D.workouts[d].exercises||[]).forEach(e=>{if(!e.skipped&&e.name===name)sets.push(...prSets(e));});if(!sets.length)return;
    let best=null;
    if(seen)sets.forEach(x=>{const wt=+x.weight,r=+x.reps,em=e1rm(wt,r),t=[];if(wt>heavy)t.push('heavy');if(em>e1b+0.05)t.push('e1');if(repsAt[wt]!=null&&r>repsAt[wt])t.push('reps');
      if(t.length){const rank=t.includes('heavy')?3:t.includes('e1')?2:1;if(!best||rank>best.rank||(rank===best.rank&&em>best.e1))best={exercise:name,weight:wt,reps:r,e1:em,types:t,rank,prev:heavy,prevE1:e1b,prevReps:repsAt[wt]||0,d};}});
    sets.forEach(x=>{const wt=+x.weight,r=+x.reps;heavy=Math.max(heavy,wt);e1b=Math.max(e1b,e1rm(wt,r));repsAt[wt]=Math.max(repsAt[wt]||0,r);});seen=true;
    if(best){best.type=best.rank===3?'heavy':best.rank===2?'e1':'reps';best.label=PR_LAB[best.type];out[d]=best;}});
  return out;});}
function bestsBefore(name,d){return memo('bb:'+name+':'+d,()=>{const r={heavy:0,e1:0,repsAt:{},any:false};Object.keys(D.workouts).forEach(x=>{if(x>=d||!DATE_RE.test(x))return;
  (D.workouts[x].exercises||[]).forEach(e=>{if(e.skipped||e.name!==name)return;prSets(e).forEach(s=>{const wt=+s.weight,rp=+s.reps;r.any=true;r.heavy=Math.max(r.heavy,wt);r.e1=Math.max(r.e1,e1rm(wt,rp));r.repsAt[wt]=Math.max(r.repsAt[wt]||0,rp);});});});return r;});}
/* which PR types one set is, against days before this one */
function setPRTypes(name,s,d){if(!isDone(s)||s.unsure||s.weight===''||isNaN(+s.weight)||!(+s.weight>0))return [];const b=bestsBefore(name,d||cur);if(!b.any)return [];
  const wt=+s.weight,r=+s.reps,t=[];if(wt>b.heavy)t.push('heavy');if(e1rm(wt,r)>b.e1+0.05)t.push('e1');if(b.repsAt[wt]!=null&&r>b.repsAt[wt])t.push('reps');return t;}
function sessionPBs(d){const w=D.workouts[d],out=[];if(!w||!w.exercises)return out;const names=[...new Set(w.exercises.filter(e=>!e.skipped).map(e=>e.name))];
  names.forEach(n=>{const p=prTimeline(n)[d];if(p)out.push(p);});return out;}

/* ---------- exam-aware mode (exam deadlines) ---------- */
/* an exam in your own deadlines list within the next 7 days counts as an exam week too */
function examDeadlineNear(d){return (D.deadlines||[]).filter(x=>x.kind==='exam'&&x.date>=d&&daysBetween(d,x.date)<=7).sort((a,b)=>a.date.localeCompare(b.date))[0]||null;}
function examPeriodFor(d){const p=termFor(d);if(p&&(p.kind==='exam'||p.kind==='study'))return p;const x=examDeadlineNear(d);
  return x?{kind:'exam',label:`${x.title||'Exam'} ${x.date===d?'today':'in '+plural(daysBetween(d,x.date),'day')}`,from:shift(x.date,-7),to:x.date,deadline:true}:null;}
function inExamMode(d){return P().examMode!=='off'&&!!examPeriodFor(d);}
function nextExamPeriod(d){return TERM_PERIODS.filter(p=>p.kind==='exam'&&p.from>d).sort((a,b)=>a.from.localeCompare(b.from))[0]||null;}

/* ---------- weekly target and forgiving streak ---------- */
/* sick days shrink the week's target in proportion; rest days only cap it at the days left to train.
   Sessions count on the date they happened, including quick-logged ones and ones filled in later. */
function weekTarget(ws){let t=P().weeklyTarget||4;if(weekDays(ws).some(inExamMode))t=Math.min(t,2);
  let sick=0,rest=0;weekDays(ws).forEach(d=>{if(dayTrained(d))return;const o=dayOff(d);if(o==='sick')sick++;else if(o==='rest')rest++;});
  if(sick)t=Math.min(t,Math.round(t*(7-sick)/7));return Math.max(0,Math.min(t,7-sick-rest));}
function weekSessions(ws){const t=todayStr();return weekDays(ws).filter(d=>d<=t&&dayTrained(d)).length;}
function weekOff(ws){return weekPaused(ws)||weekTarget(ws)===0;}
function weekPaused(ws){return (D.pausedWeeks||[]).includes(ws);}
function togglePauseWeek(ws){D.pausedWeeks=D.pausedWeeks||[];const i=D.pausedWeeks.indexOf(ws);if(i>-1)D.pausedWeeks.splice(i,1);else D.pausedWeeks.push(ws);save();refresh();}
function weekStreak(){
  const t=todayStr();let ws=weekStart(t),n=0;
  if(!weekOff(ws)&&weekSessions(ws)>=weekTarget(ws))n++;
  ws=shift(ws,-7);
  /* grace: on Monday, last week can still be filled in, so a short week does not end the run yet */
  if(t===weekStart(t)&&!weekOff(ws)&&weekSessions(ws)<weekTarget(ws))ws=shift(ws,-7);
  for(let i=0;i<300;i++){
    if(weekOff(ws)){ws=shift(ws,-7);continue;}
    if(weekSessions(ws)>=weekTarget(ws)){n++;ws=shift(ws,-7);}else break;
  }
  return n;
}
function bestWeekStreak(){
  const ds=Object.keys(D.workouts).filter(sessionHasWork).sort();if(!ds.length)return 0;
  let ws=weekStart(ds[0]),end=weekStart(todayStr()),run=0,best=0;
  while(ws<=end){if(weekOff(ws)){ws=shift(ws,7);continue;}
    if(weekSessions(ws)>=weekTarget(ws)){run++;best=Math.max(best,run);}else if(ws<end)run=0;ws=shift(ws,7);}
  return best;
}

/* ---------- daily ticks (creatine) ---------- */
function tickOn(k,d){return !!(((D.ticks||{})[d||cur])||{})[k];}
function toggleTick(k){D.ticks=D.ticks||{};const t=D.ticks[cur]=D.ticks[cur]||{};if(t[k])delete t[k];else t[k]=true;if(!Object.keys(t).length)delete D.ticks[cur];save();refresh();}
function tickStreak(k){return dayStreak(d=>tickOn(k,d));}

/* ---------- readiness ---------- */
/* how steady your bed time has been over the last week (needs bed times from the sleep sheet on 3+ nights) */
function sleepConsistency(d){d=d||todayStr();const ts=[];for(let i=0;i<7;i++){const t=(D.sleepTimes||{})[shift(d,-i)];if(t&&/^\d\d:\d\d$/.test(t.bed||'')){ts.push((+t.bed.slice(0,2)*60+ +t.bed.slice(3)+720)%1440);}}
  if(ts.length<3)return null;const m=ts.reduce((a,b)=>a+b,0)/ts.length,sd=Math.sqrt(ts.reduce((a,b)=>a+(b-m)*(b-m),0)/ts.length);
  const avg=Math.round(m+720)%1440;return {n:ts.length,sd:Math.round(sd),score:Math.round(Math.max(40,Math.min(100,100-(sd-30)/90*60))),avg:`${String(Math.floor(avg/60)).padStart(2,'0')}:${String(avg%60).padStart(2,'0')}`};}
function fmtH(h){const t=Math.round(h*60),H=Math.floor(t/60),M=t%60;return M?`${H}h ${M}m`:`${H}h`;}
/* readiness was removed in T2.0: targets now come from last performance only */

/* ---------- exercise knowledge ---------- */
function exKind(name){const n=String(name).toLowerCase();
  if(/jm press|tricep|press ?down|extension|curl|raise|fly|flye|pec deck|lateral|kickback|shrug|crunch/.test(n))return 'iso';
  if(/bench|press|row|pull ?down|pull-?up|chin|squat|leg press|rdl|stiff|deadlift|hack|dip|military|lunge|thrust/.test(n))return 'compound';
  return 'iso';}
function incFor(name,w){if(isLb())return (w>=80?10:5)/LB_PER_KG;const n=String(name).toLowerCase();
  if(/dumbbell|\bdb\b|hammer|lateral|shrug|seated lateral/.test(n))return 2;
  if(/barbell|bench|squat|rdl|stiff|deadlift|bent over|ez bar|military|skull|jm press|preacher|reverse curl/.test(n))return 2.5;
  return w>=80?5:2.5;}
function roundTo(v,step){return Math.round(v/step)*step;}
function exHistory(name,beforeDate,n){
  const out=[],ds=Object.keys(D.workouts).filter(d=>d<beforeDate).sort().reverse();
  for(const d of ds){const e=(D.workouts[d].exercises||[]).find(x=>x.name===name&&!x.skipped&&doneSets(x).length);
    if(e){out.push({d,e});if(out.length>=n)break;}}
  return out;
}
/* the rep range you chose in your plan: today's day first, then any other day that has the lift */
const REP_RANGES=[[3,5],[4,6],[6,8],[8,12],[10,15],[15,20]];
function repsOf(e){return e&&+e.lo>0&&+e.hi>=+e.lo?[+e.lo,+e.hi]:null;}
function repsTxt(e){const r=repsOf(e);return r?(r[0]===r[1]?String(r[0]):r[0]+'–'+r[1]):'';}
function setsTxt(e){const r=repsTxt(e);return r?`${+e.sets||1} × ${r}`:plural(+e.sets||1,'set');}
function planRange(name){const w=D.workouts[cur],own=w&&planDay(w.type),L=(own?[own]:[]).concat(planDays().filter(p=>p!==own));
  for(const p of L){const r=repsOf((p.ex||[]).find(e=>e&&e.name===name));if(r)return r;}return null;}
function personalRange(name){const pr=planRange(name);if(pr)return pr;
  const reps=[];exHistory(name,cur,6).forEach(h=>doneSets(h.e).forEach(s=>reps.push(+s.reps)));
  if(!reps.length)return exKind(name)==='compound'?[5,8]:[6,10];
  reps.sort((a,b)=>a-b);const med=reps[Math.floor(reps.length/2)];
  return [Math.max(3,Math.round(med)-1),Math.max(4,Math.round(med)+2)];
}

/* ---------- set targets (double progression, mode-aware) ---------- */
const MODE_COPY={push:'Ready to push',normal:'Normal day',easy:'Steady day: holding weights',maintain:'Exam mode: holding strength',ret:'Easing back in',deload:'Deload week: lighter on purpose'};
/* ---------- deload: a planned lighter week ---------- */
function isDeload(ws){return (D.deload||[]).includes(ws);}
function setDeload(ws,on){D.deload=(D.deload||[]).filter(x=>x!==ws);if(on)D.deload.push(ws);else{D.deloadNo=(D.deloadNo||[]).filter(x=>x!==ws);D.deloadNo.push(ws);}save();refresh();if(on)toast('Lighter week set','Targets drop to about 90% until Sunday.');}
function hardWeeksRun(){let ws=shift(weekStart(todayStr()),-7),n=0;while(n<12&&!isDeload(ws)&&weekSessions(ws)>=Math.max(3,(P().weeklyTarget||4)-1)){n++;ws=shift(ws,-7);}return n;}
function deloadSuggest(){const t=todayStr(),ws=weekStart(t);if(isDeload(ws)||(D.deloadNo||[]).includes(ws)||inExamMode(t))return null;
  const last=lastSessionBefore(shift(t,1));if(!last||daysBetween(last,t)>10)return null;
  const run=hardWeeksRun(),st=stalledExercises();
  if(run>=5)return {why:`${run} hard weeks in a row`,sub:'A planned lighter week lets the work sink in. Most people come back stronger.'};
  if(st.length>=3)return {why:`${st.length} lifts stuck at the same weight`,sub:`${st.slice(0,3).map(x=>x.name).join(', ')}. A lighter week often breaks a plateau.`};
  return null;}
function sessionMode(d){const last=lastSessionBefore(d);if(last&&daysBetween(last,d)>21)return 'ret';if(isDeload(weekStart(d)))return 'deload';if(inExamMode(d))return 'maintain';return 'normal';}
function targetsFor(name,nSets,mode,onDate){
  const date=onDate||cur,hist=exHistory(name,date,3);if(!hist.length)return null;
  const last=hist[0],gap=daysBetween(last.d,date),ws=doneSets(last.e);
  const withW=ws.filter(s=>s.weight!==''&&!isNaN(+s.weight));
  const [lo,hi]=personalRange(name),chosen=!!planRange(name);
  const anyFail=ws.some(s=>s.failed),allTop=ws.length>0&&ws.every(s=>+s.reps>=hi&&!s.failed);
  let m=mode;if(gap>21)m='ret';
  let why='';
  const out=[];
  for(let j=0;j<nSets;j++){
    const ref=ws[Math.min(j,ws.length-1)];let w=ref.weight===''?'':+ref.weight,r=+ref.reps;
    const inc=w===''?0:incFor(name,w);
    if(m==='ret'){if(w!=='')w=Math.max(inc,roundTo(w*0.9,inc));r=Math.max(lo,Math.min(r,hi));why=`Back after ${Math.round(gap/7)} weeks off: 90% to ease in`;}
    else if(m==='deload'){if(w!=='')w=Math.max(inc,roundTo(w*0.9,inc));r=Math.max(lo,Math.min(r,hi)-1);why='Deload week: about 90%, stop with reps in the tank';}
    else if(m==='maintain'||m==='easy'){r=Math.min(r,hi);why=m==='maintain'?'Exam mode: same weights, keep it crisp':'Steady day: same weights as last time';}
    else if(chosen&&w!==''&&(r>hi+2||r<lo-2)){const t=Math.max(inc,roundTo(w*(1+r/30)/(1+lo/30),inc));w=t;r=lo;why=`New rep range, ${lo}–${hi}: weight set to suit`;}
    else if(anyFail){why='Missed a rep last time: same target again';}
    else if(allTop&&w!==''){w=w+inc;r=lo;why=`Hit ${hi} reps last time: +${kg(inc)}${U()}`;}
    else{r=Math.min(hi,r+1);why=withW.length?'Aim for one more rep than last time':'One more rep than last time';}
    out.push({weight:w,reps:r});
  }
  return {sets:out,why,last:last.d,lastSets:ws,mode:m};
}
function wuPref(name){return (D.wu||{})[normExName(String(name))]||'auto';}
function setWuPref(name,v){D.wu=D.wu||{};const k=normExName(String(name));if(v==='auto')delete D.wu[k];else D.wu[k]=v;}
function warmupRow(name,tw){const p=wuPref(name);if(p==='off')return null;const has=tw!==''&&tw!=null&&+tw>0;
  if(p==='on'){if(!has)return {reps:'',weight:'',tr:8};const inc=incFor(name,+tw);return {reps:'',weight:'',tw:Math.max(inc,roundTo(+tw*0.6,inc)),tr:5};}
  const wu=has?warmupFor(name,+tw):null;return wu?{reps:'',weight:'',tw:wu.weight,tr:wu.reps}:null;}
function warmupFor(name,tw){if(exKind(name)!=='compound'||tw===''||tw==null||tw<40)return null;const inc=incFor(name,tw);return {weight:Math.max(inc,roundTo(tw*0.6,inc)),reps:5};}

/* ---------- smart rest ---------- */
function restFor(name){
  const fixed=(D.restPrefs||{})[name];if(fixed)return {secs:fixed,learned:true,fixed:true};
  const iv=[];
  const collect=e=>{const ts=(e.sets||[]).map(s=>s.t).filter(Boolean).sort((a,b)=>a-b);for(let k=1;k<ts.length;k++){const g=(ts[k]-ts[k-1])/1000;if(g>=30&&g<=420)iv.push(g);}};
  const w=D.workouts[cur];if(w&&w.exercises){const e=w.exercises.find(x=>x.name===name);if(e)collect(e);}
  exHistory(name,cur,4).forEach(h=>collect(h.e));
  if(iv.length>=3){iv.sort((a,b)=>a-b);const med=iv[Math.floor(iv.length/2)];return {secs:Math.round(Math.min(300,Math.max(45,med))/15)*15,learned:true};}
  return {secs:exKind(name)==='compound'?150:90,learned:false};
}

/* ---------- pain flags ---------- */
const PAIN_RE=/pain|hurt|injur|strain|tweak|twinge|niggle/i;
function painInfo(name,beforeDate){
  const lim=shift(beforeDate,-60),ds=Object.keys(D.workouts).filter(d=>d<beforeDate&&d>=lim).sort().reverse();
  for(const d of ds){if((D.workouts[d].hurt||[]).includes(name))return {d,note:'Swapped out because it hurt'};const e=(D.workouts[d].exercises||[]).find(x=>x.name===name);if(!e)continue;
    if(e.pain)return {d,note:e.pain.note||'Pain flagged'};
    if(e.reason&&PAIN_RE.test(e.reason))return {d,note:e.reason};
    if((e.sets||[]).some(s=>s.pain))return {d,note:'Pain on a set'};}
  return null;
}
function togglePain(i,note){const e=D.workouts[cur].exercises[i];if(e.pain)delete e.pain;else e.pain={note:note||'Felt pain',date:cur};save();refresh();}

/* ---------- swap suggestions ---------- */
const ALT_LIBRARY={chest:['Dumbbell bench press','Machine chest press','Cable chest fly','Push-ups'],back:['Seated cable row','Single-arm dumbbell row','Machine row'],
  lats:['Lat pulldown','Pull-ups','Straight-arm pulldown'],shoulders:['Machine shoulder press','Cable lateral raise','Dumbbell shoulder press'],
  biceps:['Cable curl','EZ bar curl','Dumbbell curl'],triceps:['Overhead cable extension','Dips','Close-grip bench press'],forearms:['Wrist curl','Reverse curl'],
  quads:['Leg press','Hack squat','Goblet squat'],hamstrings:['Seated leg curl','Romanian deadlift'],glutes:['Hip thrust','Cable kickback'],
  calves:['Seated calf raise','Leg press calf raises'],core:['Cable crunch','Hanging leg raise']};
function primaryMuscle(name){const m=muscleOf(name);if(!m)return null;return Object.entries(m).sort((a,b)=>b[1]-a[1])[0][0];}
function exerciseCounts(){const c={};Object.values(D.workouts).forEach(w=>(w.exercises||[]).forEach(e=>{if(!e.skipped&&doneSets(e).length)c[e.name]=(c[e.name]||0)+1;}));return c;}
function swapOptions(name){
  const ex=((D.workouts[cur]||{}).exercises||[]).map(e=>e.name),c=exCat(name),l=pkSwapList(name,ex).slice(0,8);
  return {muscle:c?catPrimary(c):primaryMuscle(name),options:l.map(x=>({name:x.name,count:x.mine,mine:!!x.mine}))};
}
function muscleName(k){const m=MUSCLES.find(x=>x.k===k);return m?m.n:k;}

/* ---------- split rotation: what you usually train next ---------- */
function suggestedType(d){const days=planDays();if(!days.length)return null;
  const ds=Object.keys(D.workouts).filter(x=>x<d&&sessionHasWork(x)).sort();
  for(let i=ds.length-1;i>=0;i--){const k=days.findIndex(p=>p.id===D.workouts[ds[i]].type);if(k>-1)return days[(k+1)%days.length].id;}
  return days[0].id;}
function lastOfType(type,before){return Object.keys(D.workouts).filter(d=>d<before&&D.workouts[d].type===type&&sessionHasWork(d)).sort().pop()||null;}

/* ---------- building a session ---------- */
function shortPick(list){
  const pri=n=>bigOf(n)?0:exKind(n)==='compound'?1:2;
  return list.slice().sort((a,b)=>pri(a.name)-pri(b.name)).slice(0,4);
}
function buildExercises(type,opts){
  const pd=planDay(type),src=pd?null:lastOfType(type,cur);
  let list=pd?pd.ex.filter(e=>e&&e.name).map(e=>({name:e.name,n:Math.max(1,Math.min(8,+e.sets||2))})):src?D.workouts[src].exercises.map(e=>({name:e.name,n:Math.max(2,Math.min(3,(e.sets||[]).length||2))})):[];
  if(opts.routine){list=(D.templates[opts.routine]||[]).map(n=>({name:n,n:2}));}
  if(opts.short)list=shortPick(list).map(x=>({name:x.name,n:2}));
  return list.map(({name,n})=>{
    const nS=opts.mode==='maintain'?Math.min(2,n):n,tg=targetsFor(name,nS,opts.mode);
    const sets=Array.from({length:nS},(_,j)=>{const s={reps:'',weight:''};if(tg){s.tw=tg.sets[j].weight;s.tr=tg.sets[j].reps;}else{const pr=planRange(name);if(pr)s.tr=pr[0];}return s;});
    return {name,warmup:warmupRow(name,tg&&tg.sets[0]?tg.sets[0].weight:null),sets,skipped:false,reason:''};
  });
}
function startSession(type,opts){
  opts=opts||{};let w=D.workouts[cur];
  if(!w)w=D.workouts[cur]={type:'',note:'',exercises:[]};
  w.type=type;
  if(!isTrainingType(type)){w.exercises=[];delete w.start;delete w.label;save();refresh();return;}
  w.label=opts.label||tLabel(type);
  const mode=sessionMode(cur);
  if(!w.exercises.length||opts.replace)w.exercises=buildExercises(type,{mode,short:!!opts.short,routine:opts.routine});
  w.mode=mode;if(opts.short)w.short=true;else delete w.short;
  w.start=w.start||Date.now();delete w.end;
  save();T('train');
}
function rtType(n){return 'rt_'+String(n).toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');}
function startRoutine(i,replace){const n=Object.keys(D.templates||{})[i];if(!n)return;startSession(rtType(n),{replace:!!replace,routine:n,label:n});}
function backfillRoutine(i){const n=Object.keys(D.templates||{})[i];if(n)backfillSession(rtType(n),n);}
function addSetTo(i){const e=D.workouts[cur].exercises[i],l=e.sets[e.sets.length-1]||{};
  e.sets.push({reps:'',weight:'',tw:l.weight!==''&&l.weight!=null?l.weight:l.tw,tr:l.reps!==''&&l.reps!=null?l.reps:l.tr});save();refresh();}
function addExercise(name){const w=D.workouts[cur];const tg=targetsFor(name,2,w.mode||'normal');
  w.exercises.push({name,warmup:warmupRow(name,tg&&tg.sets[0]?tg.sets[0].weight:null),sets:[0,1].map(j=>{const s={reps:'',weight:''};if(tg){s.tw=tg.sets[j].weight;s.tr=tg.sets[j].reps;}return s;}),skipped:false,reason:''});save();refresh();}
function swapExercise(i,newName){const w=D.workouts[cur],e=w.exercises[i],tg=targetsFor(newName,e.sets.length,w.mode||'normal');
  e.swappedFrom=e.swappedFrom||e.name;e.name=newName;
  e.sets=e.sets.map((s,j)=>isDone(s)?s:Object.assign({reps:'',weight:''},tg?{tw:tg.sets[j].weight,tr:tg.sets[j].reps}:{}));
  e.warmup=null;delete e.pain;save();refresh();}
function toggleSuperset(i){const ex=D.workouts[cur].exercises,a=ex[i],b=ex[i+1];if(!a)return;
  if(a.ss&&b&&b.ss===a.ss){const g=a.ss;ex.forEach(e=>{if(e.ss===g)delete e.ss;});}
  else if(b){const used=new Set(ex.map(e=>e.ss).filter(Boolean));const g=a.ss||b.ss||'ABCDEFGH'.split('').find(c=>!used.has(c));a.ss=g;b.ss=g;}
  save();refresh();}
function moveExercise(i,dir){const ex=D.workouts[cur].exercises,j=i+dir;if(j<0||j>=ex.length)return;[ex[i],ex[j]]=[ex[j],ex[i]];save();refresh();}

/* ---------- PB forecaster (est. 1-rep max trend) ---------- */
function e1rm(w,r){return r<=1?w:w*(1+r/30);}
function liftSeries(name,days){
  const since=days?shift(todayStr(),-days):'0000',pts=[];
  Object.keys(D.workouts).sort().forEach(d=>{if(d<since)return;const e=(D.workouts[d].exercises||[]).find(x=>x.name===name&&!x.skipped);if(!e)return;
    let best=0;prSets(e).forEach(s=>{const w=+s.weight,r=+s.reps;if(r>0)best=Math.max(best,e1rm(w,r));});
    if(best>0)pts.push({d,v:Math.round(best*10)/10});});
  return pts;
}
function forecast(name,target){
  const all=liftSeries(name,0);if(all.length<4)return null;
  const lastD=all[all.length-1].d,idle=daysBetween(lastD,todayStr());
  const pts=all.filter(p=>daysBetween(p.d,lastD)<=120);if(pts.length<4)return null;
  const x0=pts[0].d,xs=pts.map(p=>daysBetween(x0,p.d)),ys=pts.map(p=>p.v);
  const n=xs.length,mx=xs.reduce((a,b)=>a+b,0)/n,my=ys.reduce((a,b)=>a+b,0)/n;
  let num=0,den=0;xs.forEach((x,k)=>{num+=(x-mx)*(ys[k]-my);den+=(x-mx)*(x-mx);});
  if(den===0||xs[n-1]-xs[0]<21)return null;
  const slope=num/den,icpt=my-slope*mx,now=icpt+slope*xs[n-1],best=Math.max(...ys);
  const next=target||(isLb()?fromU(Math.ceil((toU(best)+1)/10)*10):Math.ceil((best+0.5)/10)*10);
  const res={name,current:Math.round(now),best:Math.round(best),next,slopeWeek:Math.round(slope*7*10)/10,points:pts.length,since:pts[0].d,idle};
  if(idle>21)return Object.assign(res,{paused:true});
  if(slope<=0.01)return Object.assign(res,{stalled:true});
  const days=Math.ceil((next-now)/slope);
  if(days>365)return Object.assign(res,{slow:true});
  return Object.assign(res,{date:shift(lastD,Math.max(1,days))});
}
function mainLifts(){
  const c=exerciseCounts();
  const big=milestoneData().map(m=>m.name).filter(n=>c[n]>=4);
  const rest=Object.keys(c).filter(n=>!big.includes(n)&&exKind(n)==='compound'&&c[n]>=6).sort((a,b)=>c[b]-c[a]).slice(0,4);
  return [...big,...rest].slice(0,6);
}

/* ---------- strength rank (Strength Level standards) ---------- */
const LIFT_STANDARD=[[/^(flat |barbell |bb )*bench( press)?$/,'bench-press'],[/^(back |barbell |bb |high bar |low bar )*squats?$/,'squat'],[/stiff/,'stiff-leg-deadlift'],[/romanian|\brdl\b/,'romanian-deadlift'],[/deadlift/,'deadlift'],
  [/incline (dumbbell|db) (bench )?press/,'incline-dumbbell-bench-press'],[/(dumbbell|db) shoulder press/,'dumbbell-shoulder-press'],[/lat pull ?down/,'lat-pulldown'],[/bent over (barbell )?row|^barbell row$/,'bent-over-row'],
  [/hack squat/,'hack-squat'],[/leg press/,'sled-leg-press'],[/^(dumbbell |db )?hammer curls?$/,'hammer-curl'],[/tricep(s)? push ?down/,'tricep-pushdown'],[/leg extension/,'leg-extension'],[/seated (leg|hamstring) curl/,'seated-leg-curl'],[/(lying |^)(leg|hamstring) curl/,'lying-leg-curl'],
  [/^(dumbbell |db )?(side |lateral |side lateral )raises?$/,'dumbbell-lateral-raise'],[/ez bar curl/,'ez-bar-curl'],[/skull ?crusher|lying tricep(s)? extension/,'lying-tricep-extension'],[/^(dumbbell|db) curls?$/,'dumbbell-curl'],[/chest supported (dumbbell|db) rows?/,'chest-supported-dumbbell-row']];
function currentBodyweight(){const ks=Object.keys(D.weight).filter(d=>daysBetween(d,todayStr())<=180).sort();return ks.length?D.weight[ks[ks.length-1]]:null;}

function interpRow(S,bw){
  const m=(bhFemale()&&S.female)?S.female:S.male,b=m.bw;let k=b.findIndex(x=>x>=bw);
  const lv=['beginner','novice','intermediate','advanced','elite'];
  if(k===-1)return {vals:lv.map(l=>m[l][b.length-1]),capped:true};
  if(k===0)return {vals:lv.map(l=>m[l][0]),capped:bw<b[0]};
  const t=(bw-b[k-1])/(b[k]-b[k-1]);
  return {vals:lv.map(l=>m[l][k-1]+t*(m[l][k]-m[l][k-1])),capped:false};
}


/* ---------- weekly review ---------- */
function weekReview(ws){
  const days=weekDays(ws),prev=shift(ws,-7),tdy=todayStr();
  const vis=days.filter(d=>d<=tdy);
  let sets=0,vol=0,pvol=0;const pbs=[];
  vis.forEach(d=>{const st=sessionStats(d);sets+=st.sets;vol+=st.vol;pbs.push(...sessionPBs(d));});
  weekDays(prev).slice(0,vis.length).forEach(d=>{pvol+=sessionStats(d).vol;});
  const sessions=weekSessions(ws),target=weekTarget(ws);
  const end=days[6]<tdy?days[6]:tdy,ms=muscleSetsAt(end,7);
  const musc=MUSCLES.map(m=>({k:m.k,n:m.n,s:ms[m.k]})).sort((a,b)=>b.s-a.s);
  const sl=allSleep(),slv=vis.map(d=>sl[d]).filter(v=>v!=null);
  const goal=(D.macroGoals||{}).protein,nu=allNutrition();
  const pd=vis.filter(d=>nu[d]&&nu[d][1]>0);const hit=goal?pd.filter(d=>nu[d][1]>=goal*0.95).length:null;
  const exam=days.some(inExamMode);
  let verdict;
  if(!sessions)verdict=exam?'Exam week: rest is fine, one short session keeps things ticking.':'No training days logged this week yet.';
  else if(sessions>=target&&pbs.length)verdict=`Great week: target hit and ${pbs.length} new PB${pbs.length>1?'s':''}.`;
  else if(sessions>=target)verdict='Target hit. Solid, consistent week.';
  else verdict=`${sessions} of ${target} training days${ws===weekStart(tdy)?' so far':''}.${target-sessions===1?' One more hits your target.':''}`;
  return {ws,label:weekLabel(ws),sessions,target,sets,vol,pvol,volChange:pvol?Math.round((vol-pvol)/pvol*100):null,pbs,
    top:musc[0]&&musc[0].s>0?musc[0]:null,under:musc.filter(m=>m.s>0&&m.s<10).map(m=>m.n),untrained:musc.filter(m=>m.s<=0).map(m=>m.n),musc,
    sleepAvg:slv.length?Math.round(slv.reduce((a,b)=>a+b,0)/slv.length*10)/10:null,proteinHit:hit,proteinDays:pd.length,proteinGoal:goal||null,exam,verdict,streak:weekStreak()};
}

/* ---------- year stats for Wrapped ---------- */
function wrappedStats(year){
  const y=String(year),ds=Object.keys(D.workouts).filter(d=>d.startsWith(y)&&sessionHasWork(d)).sort();
  if(!ds.length)return null;
  const yir=yearInReview(y);let sets=0;const dow=[0,0,0,0,0,0,0],mon={};const pb=pbDays();
  ds.forEach(d=>{sets+=sessionStats(d).sets;dow[new Date(d+'T00:00:00').getDay()]++;const m=+d.slice(5,7)-1;mon[m]=(mon[m]||0)+1;});
  const favDay=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][dow.indexOf(Math.max(...dow))];
  const bm=Object.entries(mon).sort((a,b)=>b[1]-a[1])[0];
  const prs=prTracker().filter(p=>p.d.startsWith(y));
  const topLift=prs.find(p=>bigOf(p.name))||prs[0];
  const msum={};ds.forEach(d=>{(D.workouts[d].exercises||[]).forEach(e=>{if(e.skipped)return;const m=muscleOf(e.name);if(!m)return;const n=doneSets(e).length;Object.entries(m).forEach(([k,f])=>{msum[k]=(msum[k]||0)+n*f;});});});
  const tm=Object.entries(msum).sort((a,b)=>b[1]-a[1])[0];
  return {year:y,sessions:trainedDays().filter(d=>d.startsWith(y)).length,volumeKg:yir.vol,totalSets:sets,prCount:yir.prCount,
    topLift:topLift?{exercise:topLift.name,weight:topLift.weight,reps:+topLift.reps||1,date:topLift.d}:null,
    mostTrainedMuscle:tm?{name:muscleName(tm[0]),sets:Math.round(tm[1])}:null,longestStreak:yir.maxStreak,favDay,
    bestMonth:bm?{name:MONF[+bm[0]],sessions:bm[1]}:null,firstDate:ds[0],days:ds.map(d=>({d,vol:dayVolume(d),pb:pb.has(d)}))};
}
