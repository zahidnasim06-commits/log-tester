const MEAS_FIELDS=[['arms','Arms (cm)'],['chest','Chest (cm)'],['waist','Waist (cm)'],['thighs','Thighs (cm)']];
function sMeas(k,v){const m=D.measurements[cur]=D.measurements[cur]||{};m[k]=v===''?null:parseFloat(v);save();refresh();}
const SORE_PARTS=['Chest','Back','Shoulders','Arms','Legs','Core'];
const SORE_LVL=['None','Mild','Moderate','Bad'];
function sSore(p,lv){const s=D.soreness[cur]=D.soreness[cur]||{};s[p]=s[p]===lv?null:lv;save();refresh();}
function sNutri(k,v){const n=D.nutrition[cur]=D.nutrition[cur]||{};n[k]=v===''?null:parseFloat(v);save();refresh();}
function sSteps(v){D.steps[cur]=v===''?null:parseInt(v);save();refresh();}
function setW(v){if(v==='')delete D.weight[cur];else D.weight[cur]=parseFloat(v);save();refresh();}
function lastRealWorkoutDate(){
  const ds=Object.keys(D.workouts).filter(d=>d<cur).sort();
  for(let i=ds.length-1;i>=0;i--){
    const w=D.workouts[ds[i]];
    if(w&&w.type&&w.type!=='rest'&&w.type!=='missed'&&w.exercises&&w.exercises.length)return ds[i];
  }
  return null;
}
function duplicateWorkout(fromDate){
  const src=D.workouts[fromDate];if(!src)return;
  let w=D.workouts[cur];if(!w)w=D.workouts[cur]={type:'',note:'',exercises:[]};
  w.type=src.type;
  w.exercises=src.exercises.map(e=>({name:e.name,warmup:null,sets:(e.sets||[]).map(()=>({reps:'',weight:''})),skipped:false,reason:''}));
  save();refresh();
}
function quickAddEx(name){D.workouts[cur].exercises.push({name,warmup:null,sets:[{reps:'',weight:''},{reps:'',weight:''}],skipped:false,reason:''});save();refresh();}
function setWT(t){let w=D.workouts[cur];if(!w)w=D.workouts[cur]={type:'',note:'',exercises:[]};
 if(w.type===t)return;w.type=t;
 if(t==='rest'||t==='missed')w.exercises=[];
 save();refresh();}
function setWN(v){D.workouts[cur].note=v;save();}
function prevExerciseSetsFor(name,onDate){
  const ds=Object.keys(D.workouts).filter(d=>d<onDate).sort();
  for(let i=ds.length-1;i>=0;i--){
    const w=D.workouts[ds[i]];
    if(w&&w.exercises){const ex=w.exercises.find(x=>x.name===name&&!x.skipped&&x.sets&&x.sets.length);
      if(ex)return ex.sets;}
  }
  return null;
}
function prevExerciseSets(name){return prevExerciseSetsFor(name,cur);
}
function cmpColor(a,b){
  if(a===''||a===null||a===undefined||b===''||b===null||b===undefined||isNaN(a)||isNaN(b))return '';
  const x=+a,y=+b;
  return x>y?'var(--good)':x<y?'var(--bad)':'var(--ok)';
}
function fmtDelta(a,b){const d=+a-+b;if(isNaN(d)||d===0)return'→';return(d>0?'+':'')+(Math.round(d*100)/100);}
const BAR_WEIGHT=20,PLATES=[25,20,15,10,5,2.5,1.25];
function platesFor(total){
  const lb=isLb();let perSide=((lb?toU(total):total)-(lb?45:BAR_WEIGHT))/2;
  if(perSide<=0)return null;
  const out=[];
  for(const p of (lb?[45,35,25,10,5,2.5]:PLATES)){
    let n=Math.floor(perSide/p+1e-6);
    if(n>0){out.push(`${n}×${p}`);perSide=Math.round((perSide-n*p)*100)/100;}
  }
  return {breakdown:out,leftover:perSide};
}
function sameAsLastEx(i){
  const e=D.workouts[cur].exercises[i];
  const prev=prevExerciseSets(e.name);if(!prev)return;
  e.sets=prev.map(s=>({reps:s.reps,weight:s.weight}));
  save();refresh();
}
function exSummary(e){return `${e.warmup&&(e.warmup.reps!==''||e.warmup.weight!=='')?`wu ${e.warmup.reps}×${e.warmup.weight!==''?kg(e.warmup.weight):'—'}${U()} · `:''}${e.sets.filter(s=>s.reps!==''||s.weight!=='').map(s=>`${s.reps}×${s.weight===''?'stack':kg(s.weight)+U()}`).join('  ·  ')}${e.reason?' — '+esc(e.reason):''}`;}
const SKIP_TAGS=['Machine taken','Injury','No time','No equipment','Lazy','Other'];
function sk(i,v){D.workouts[cur].exercises[i].skipped=v;save();refresh();}
function sR(i,v){D.workouts[cur].exercises[i].reason=v;save();}
function sTag(i,t){D.workouts[cur].exercises[i].skipTag=t;save();refresh();}
function toggleFav(name){
  D.favorites=D.favorites||[];
  const idx=D.favorites.indexOf(name);
  if(idx>-1)D.favorites.splice(idx,1);else D.favorites.push(name);
  save();refresh();
}
function toggleFail(i,j){const s=D.workouts[cur].exercises[i].sets[j];s.failed=!s.failed;save();refresh();}
function rmEx(i){snapUndo('Exercise');const e=D.workouts[cur].exercises[i];sessEdit(()=>{D.workouts[cur].exercises.splice(i,1);save();},{name:e&&e.name,pain:!!(e&&e.pain)});refresh();}
function sWu(i,f,v){const e=D.workouts[cur].exercises[i];if(!e.warmup)e.warmup={reps:'',weight:''};e.warmup[f]=v===''?'':parseFloat(v);save();refresh();}
let JUST_DONE=null;const PB_DELAY=1600;const CELEBRATED=new Set();const EXB=new Map();
function bestBefore(name,date){
  const key=date+'|'+name;if(EXB.has(key))return EXB.get(key);
  let b=0;
  Object.keys(D.workouts).forEach(d=>{if(d>=date)return;(D.workouts[d].exercises||[]).forEach(e=>{if(e.name!==name||e.skipped)return;(e.sets||[]).forEach(s=>{const w=+s.weight;if(s.weight!==''&&!isNaN(w)&&!s.unsure&&w>b)b=w;});});});
  EXB.set(key,b);return b;
}
function celebratePB(name,w,reps,prior,type,b){type=type||'heavy';
  const body=type==='heavy'?`${kg(w)} ${U()} × ${reps}, up ${kg(w-prior)} ${U()} on your heaviest`:type==='reps'?`${reps} reps at ${kg(w)} ${U()}, ${reps-((b&&b.repsAt[+w])||0)} more than ever`:`${kg(w)} ${U()} × ${reps} ≈ ${kg(Math.round(e1rm(+w,+reps)))} ${U()} estimated max, up from ${kg(Math.round(b?b.e1:prior))}`;
  toast(`${PR_LAB[type]} · ${name}`,body,'pb');
  burst();
  try{if(navigator.vibrate)navigator.vibrate([40,60,90]);}catch(e){}
}
function aSet(i){D.workouts[cur].exercises[i].sets.push({reps:'',weight:''});save();refresh();}
function rmSet(i,j){snapUndo('Set');D.workouts[cur].exercises[i].sets.splice(j,1);save();refresh();}
function aSt(){(D.study[cur]=D.study[cur]||[]).push({subject:'',minutes:'',notes:''});save();refresh();}
function sSt(i,f,v){D.study[cur][i][f]=f==='minutes'?(v===''?'':parseFloat(v)):v;save();refresh();}
function rSt(i){D.study[cur].splice(i,1);save();refresh();}
function aBk(){(D.books[cur]=D.books[cur]||[]).push({title:'',minutes:'',pages:''});save();refresh();}
function sBk(i,f,v){D.books[cur][i][f]=(f==='title')?v:(v===''?'':parseFloat(v));save();refresh();}
function rBk(i){D.books[cur].splice(i,1);save();refresh();}
function sH(f,v){const h=(D.hygiene[cur]=D.hygiene[cur]||{shampoo:false,conditioner:false,neither:false});if(v)h.neither=false;h[f]=v;save();refresh();}
function sHNeither(){const h=(D.hygiene[cur]=D.hygiene[cur]||{shampoo:false,conditioner:false,neither:false});h.neither=!h.neither;if(h.neither){h.shampoo=false;h.conditioner=false;}save();refresh();}
function sSc(k,v){(D[k][cur]=D[k][cur]||{score:null,notes:''}).score=parseInt(v);save();refresh();}
function sSn(k,v){(D[k][cur]=D[k][cur]||{score:null,notes:''}).notes=v;save();}
function sJ(v){if(v==='')delete D.journal[cur];else D.journal[cur]=v;save();refresh();}
const TERM_PERIODS=[];
const TERM_COLOR={exam:'var(--bad)',study:'var(--ok)',break:'var(--dimmer)',term:null};
function termFor(d){return TERM_PERIODS.find(p=>d>=p.from&&d<=p.to)||null;}
function monthTermNote(y,m){
  const first=y+'-'+String(m+1).padStart(2,'0')+'-01';
  const lastD=new Date(y,m+1,0).getDate();
  const last=y+'-'+String(m+1).padStart(2,'0')+'-'+String(lastD).padStart(2,'0');
  const hits=TERM_PERIODS.filter(p=>!(p.to<first||p.from>last)&&p.kind!=='term');
  if(!hits.length)return null;
  const uniq=[...new Set(hits.map(p=>p.label))];
  return uniq.join(' · ');
}

function dlBlob(name,blob){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);}

function setMacroGoal(k,v){(D.macroGoals=D.macroGoals||{})[k]=v===''?null:parseFloat(v);save();refresh();}
let SEARCH_Q='';
function searchResults(){
  if(!SEARCH_Q)return null;
  const q=SEARCH_Q,out=[];
  Object.entries(D.journal).forEach(([d,t])=>{if(t&&t.toLowerCase().includes(q))out.push({d,line:t});});
  Object.entries(D.workouts).forEach(([d,w])=>{
    (w.exercises||[]).forEach(e=>{
      if(e.name.toLowerCase().includes(q)||(e.reason&&e.reason.toLowerCase().includes(q)))
        out.push({d,line:`${e.name}${e.reason?' — '+e.reason:''}`});
    });
  });
  return out.sort((a,b)=>b.d.localeCompare(a.d));
}
function allSleep(){const H={};const m={};Object.entries(D.sleepLog||{}).forEach(([d,v])=>{if(v!=null&&v!==''&&!isNaN(+v))m[d]=+v;});return {...H,...m};}
function sSleep(v){D.sleepLog=D.sleepLog||{};if(v==='')delete D.sleepLog[cur];else D.sleepLog[cur]=parseFloat(v);save();refresh();}
function termStatus(){
  const t=fmt(new Date()),p=termFor(t);
  const nextExam=TERM_PERIODS.filter(x=>x.kind==='exam'&&x.from>t).sort((a,b)=>a.from.localeCompare(b.from))[0];
  let s='';
  if(p&&p.kind==='term')s=`${p.label} · week ${Math.floor(daysBetween(p.from,t)/7)+1}`;
  else if(p)s=p.label;
  if(nextExam&&(!p||p.kind!=='exam')){const dd=daysBetween(t,nextExam.from);if(dd<=120)s+=(s?' · ':'')+`exams in ${dd} days`;}
  return s;
}
function defaultTrMonth(){
  const now=fmt(new Date()).slice(0,7),months=new Set();
  Object.keys(D.weight).forEach(d=>months.add(d.slice(0,7)));
  Object.keys(D.workouts).forEach(d=>months.add(d.slice(0,7)));
  Object.keys(allNutrition()).forEach(d=>months.add(d.slice(0,7)));
  if(months.has(now))return now;
  const arr=[...months].filter(m=>m<=now).sort();
  return arr.length?arr[arr.length-1]:now;
}

function streakLen(){return dayStreak(hasAny);}
function goalDir(){const g=D.goals;if(!g||g.target==null||g.start==null)return null;return g.target<g.start?'down':g.target>g.start?'up':'flat';}
const BIG3=[{label:'Bench',dflt:'Bench press',re:/^(flat |barbell |bb )*bench( press)?$/,plates:[40,60,80,100,120,140,180,220],platesLb:[95,135,185,225,275,315,405]},{label:'Squat',dflt:'Squat',re:/^(back |barbell |bb |high bar |low bar )*squats?$/,plates:[60,80,100,120,140,160,180,200],platesLb:[135,185,225,275,315,405,495]},{label:'Deadlift',dflt:'Deadlift',re:/deadlift/,plates:[60,100,120,140,160,180,200],platesLb:[135,225,315,405,495]}];
function bigOf(name){const n=String(name||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();return BIG3.find(c=>c.re.test(n))||null;}
function milestoneData(){
  const out=[];
  const cnt=exerciseCounts();
  BIG3.forEach(cfg=>{
    const name=Object.keys(cnt).filter(n=>bigOf(n)===cfg).sort((a,b)=>cnt[b]-cnt[a])[0]||cfg.dflt;
    let best=0,bestD=null;const hits=[],pl=isLb()?cfg.platesLb:cfg.plates,thr=p=>isLb()?p/LB_PER_KG-0.02:p;
    Object.keys(D.workouts).sort().forEach(d=>{
      const w=D.workouts[d];const e=(w.exercises||[]).find(x=>x.name===name);
      if(!e||e.skipped)return;
      (e.sets||[]).forEach(s=>{
        const wt=+s.weight;if(isNaN(wt)||wt<=0)return;
        if(wt>best){best=wt;bestD=d;}
        pl.forEach(p=>{if(wt>=thr(p)&&!hits.find(h=>h.p===p))hits.push({p,d});});
      });
    });
    const next=pl.find(p=>thr(p)>best);
    out.push({name,label:cfg.label,best,bestD,hits:hits.sort((a,b)=>a.p-b.p),next});
  });
  return out;
}
function computeWorkoutScoreFor(w,onDate){
  if(!w||!w.exercises||!w.exercises.length)return null;
  let score=70,touched=false,items=[];
  w.exercises.forEach(e=>{
    if(e.skipped){score-=4;touched=true;items.push({name:e.name,d:-4,why:'skipped'});return;}
    const prev=prevExerciseSetsFor(e.name,onDate);if(!prev)return;
    let exD=0,why=[];
    (e.sets||[]).forEach((s,j)=>{
      const pv=prev[j];if(!pv)return;
      if(s.weight!==''&&pv.weight!==''&&!isNaN(s.weight)&&!isNaN(pv.weight)){
        const d=(+s.weight)-(+pv.weight);
        const c=d>0?Math.min(6,d/2):d<0?Math.max(-6,d/2):0;
        exD+=c;touched=true;if(d!==0)why.push(`${d>0?'+':''}${kg(Math.round(d*10)/10)}${U()}`);
      }else if(s.reps!==''&&pv.reps!==''&&!isNaN(s.reps)&&!isNaN(pv.reps)){
        const d=(+s.reps)-(+pv.reps);
        const c=Math.max(-3,Math.min(3,d));
        exD+=c;touched=true;if(d!==0)why.push(`${d>0?'+':''}${d} reps`);
      }
    });
    if(exD!==0)items.push({name:e.name,d:Math.round(exD*10)/10,why:why.join(', ')});
    score+=exD;
  });
  if(!touched)return null;
  return {score:Math.max(0,Math.min(100,Math.round(score))),items};
}
function computeWorkoutScore(w){return computeWorkoutScoreFor(w,cur);}
function skipsThisWeek(){
  let n=0;for(let i=0;i<7;i++){const d=shift(cur,-i);const w=D.workouts[d];if(w&&w.exercises)n+=w.exercises.filter(e=>e.skipped).length;}
  return n;
}
function consistencyScore(){
  const today=fmt(new Date());
  let loggedDays=0;const WINDOW=30;
  for(let i=0;i<WINDOW;i++){if(hasAny(shift(today,-i)))loggedDays++;}
  const freqPct=Math.round(loggedDays/WINDOW*100);
  let totalEx=0,skippedEx=0;
  for(let i=0;i<WINDOW;i++){const w=D.workouts[shift(today,-i)];if(!w||!w.exercises)continue;
    totalEx+=w.exercises.length;skippedEx+=w.exercises.filter(e=>e.skipped).length;}
  const skipPct=totalEx?Math.round(skippedEx/totalEx*100):0;
  const streak=streakLen();
  const streakPct=Math.min(100,Math.round(streak/30*100));
  const score=Math.round(freqPct*0.4+(totalEx?(100-skipPct):0)*0.3+streakPct*0.3);
  return {score:Math.max(0,Math.min(100,score)),freqPct,skipPct,streak};
}
function dayContext(d){
  const w=D.workouts[d];
  const sleep=allSleep();
  const steps=allSteps();
  const parts=[];
  if(w&&w.type&&w.type!=='rest'&&w.type!=='missed')parts.push(tLabel(w.type)+(w.exercises&&w.exercises.some(e=>e.skipped)?' (partial)':''));
  else if(w&&w.type==='missed')parts.push('Missed workout');
  else if(w&&w.type==='rest')parts.push('Rest day');
  if(sleep[d]!=null)parts.push(sleep[d]+'h sleep');
  if(steps[d]!=null)parts.push(steps[d].toLocaleString()+' steps');
  if(D.weight[d]!=null)parts.push(kg(D.weight[d])+U());
  return parts;
}
function bestWorstDay(){return null;
  const entries=Object.entries(D.dailyScore).filter(([d,v])=>v&&v.score!=null&&(!trMonth||d.startsWith(trMonth)));
  if(entries.length<2)return null;
  entries.sort((a,b)=>a[1].score-b[1].score);
  const worst=entries[0],best=entries[entries.length-1];
  return {
    best:{d:best[0],score:best[1].score,notes:best[1].notes,ctx:dayContext(best[0])},
    worst:{d:worst[0],score:worst[1].score,notes:worst[1].notes,ctx:dayContext(worst[0])}
  };
}
function skipStats(){
  const tags={},reasons={};
  Object.entries(D.workouts).forEach(([d,w])=>{if(trMonth&&!d.startsWith(trMonth))return;(w.exercises||[]).forEach(e=>{
    if(!e.skipped)return;
    const t=e.skipTag||'Untagged';tags[t]=(tags[t]||0)+1;
    if(e.reason){const r=e.reason.trim().toLowerCase();if(r)reasons[r]=(reasons[r]||0)+1;}
  });});
  return {tags,reasons};
}
function dowStats(){
  const scoreSum=[0,0,0,0,0,0,0],scoreCnt=[0,0,0,0,0,0,0],missSum=[0,0,0,0,0,0,0],workoutCnt=[0,0,0,0,0,0,0];
  Object.keys(D.workouts).forEach(d=>{if(trMonth&&!d.startsWith(trMonth))return;const w=D.workouts[d],dow=new Date(d+'T00:00:00').getDay();workoutCnt[dow]++;if(w.type==='missed')missSum[dow]++;});
  return DAYS.map((name,i)=>({name,avgScore:scoreCnt[i]?Math.round(scoreSum[i]/scoreCnt[i]):null,missPct:workoutCnt[i]?Math.round(missSum[i]/workoutCnt[i]*100):null}));
}
function normExName(n){
  return n.toLowerCase().replace(/\b(barbell|dumbbell|db|machine|cable|smith|bodyweight|bw|band|plate|kettlebell|kb)\b/g,'').replace(/[^a-z0-9]+/g,' ').trim();
}
function levenshtein(a,b){
  const m=a.length,n=b.length;if(!m)return n;if(!n)return m;
  const dp=Array.from({length:m+1},(_,i)=>[i,...Array(n).fill(0)]);
  for(let j=0;j<=n;j++)dp[0][j]=j;
  for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)
    dp[i][j]=a[i-1]===b[j-1]?dp[i-1][j-1]:1+Math.min(dp[i-1][j-1],dp[i-1][j],dp[i][j-1]);
  return dp[m][n];
}
function possibleDupExercises(){
  const names={};
  Object.values(D.workouts).forEach(w=>(w.exercises||[]).forEach(e=>{names[e.name]=(names[e.name]||0)+1;}));
  const list=Object.keys(names);
  const pairs=[];
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
    const a=list[i],b=list[j];
    if(a===b)continue;
    const na=normExName(a),nb=normExName(b);
    let flag=false;
    if(na&&nb&&na===nb)flag=true;
    else{
      const ta=na.split(' ').filter(Boolean),tb=nb.split(' ').filter(Boolean);
      const [small,big]=ta.length<=tb.length?[ta,tb]:[tb,ta];
      if(small.length&&small.every(t=>big.includes(t))&&big.length-small.length<=1)flag=true;
    }
    if(!flag&&levenshtein(a.toLowerCase(),b.toLowerCase())<=2&&Math.min(a.length,b.length)>4)flag=true;
    if(flag)pairs.push({a,b,ca:names[a],cb:names[b]});
  }
  return pairs;
}
function stalledExercises(){
  const byName={};
  Object.keys(D.workouts).sort().forEach(d=>{(D.workouts[d].exercises||[]).forEach(e=>{
    if(e.skipped)return;const ws=(e.sets||[]).map(s=>+s.weight).filter(x=>!isNaN(x)&&x>0);
    if(!ws.length)return;(byName[e.name]=byName[e.name]||[]).push({d,top:Math.max(...ws)});
  });});
  const out=[];
  Object.keys(byName).forEach(name=>{const arr=byName[name];if(arr.length<3)return;
    const l3=arr.slice(-3);
    if(l3[0].top===l3[1].top&&l3[1].top===l3[2].top)out.push({name,weight:l3[0].top});
  });
  return out;
}
function deloadFlag(){
  const ds=Object.keys(D.workouts).sort();if(!ds.length)return null;
  const lastD=ds[ds.length-1],lastType=D.workouts[lastD].type;
  if(!lastType||lastType==='rest'||lastType==='missed')return null;
  const sameType=ds.filter(d=>D.workouts[d].type===lastType);
  const l3=sameType.slice(-3);if(l3.length<3)return null;
  const scores=l3.map(d=>computeWorkoutScoreFor(D.workouts[d],d));
  if(scores.some(s=>!s||s.score==null))return null;
  const vals=scores.map(s=>s.score);
  if(vals[0]>vals[1]&&vals[1]>vals[2])return {type:lastType,scores:vals};
  return null;
}
function scoreCorrelation(){return {haveSteps:false};
  const H=D.health||{},stepsGoal=(D.macroGoals||{}).steps;
  let aS=0,aC=0,bS=0,bC=0,lS=0,lC=0,uS=0,uC=0;
  Object.keys(D.dailyScore).forEach(d=>{
    if(trMonth&&!d.startsWith(trMonth))return;
    const sc=D.dailyScore[d];if(!sc||sc.score==null)return;
    if(stepsGoal){const st=allSteps()[d];if(st!=null){if(st>=stepsGoal){aS+=sc.score;aC++;}else{bS+=sc.score;bC++;}}}
    const nu=allNutrition()[d];
    if(nu){lS+=sc.score;lC++;}else{uS+=sc.score;uC++;}
  });
  return {stepsGoal,aboveAvg:aC?Math.round(aS/aC):null,belowAvg:bC?Math.round(bS/bC):null,loggedAvg:lC?Math.round(lS/lC):null,unloggedAvg:uC?Math.round(uS/uC):null,haveSteps:!!stepsGoal};
}
function sleepCorrelation(){
  const sleep=allSleep();
  const rows=[];
  Object.keys(sleep).forEach(d=>{
    if(trMonth&&!d.startsWith(trMonth))return;
    const gs=D.gymScore[d],ds=null;
    const g=gs&&gs.score!=null?gs.score:null,dd=ds&&ds.score!=null?ds.score:null;
    if(g==null&&dd==null)return;
    rows.push({h:sleep[d],g,dd});
  });
  if(rows.length<6)return null;
  const med=rows.map(r=>r.h).sort((a,b)=>a-b)[Math.floor(rows.length/2)];
  const hi=rows.filter(r=>r.h>=med),lo=rows.filter(r=>r.h<med);
  const avg=(arr,k)=>{const v=arr.map(r=>r[k]).filter(x=>x!=null);return v.length?Math.round(v.reduce((a,b)=>a+b,0)/v.length):null;};
  return {med,hiN:hi.length,loN:lo.length,hiGym:avg(hi,'g'),loGym:avg(lo,'g'),hiDaily:avg(hi,'dd'),loDaily:avg(lo,'dd')};
}
function liftProgressCorrelation(){
  const proteinGoal=(D.macroGoals||{}).protein;if(!proteinGoal)return null;
  const nu=allNutrition();
  const monthly={};
  Object.entries(nu).forEach(([d,v])=>{
    const mk=d.slice(0,7);(monthly[mk]=monthly[mk]||{hit:0,tot:0}).tot++;
    if(v[1]>=proteinGoal)monthly[mk].hit++;
  });
  const liftByMonth={};
  Object.keys(D.workouts).sort().forEach(d=>{
    const mk=d.slice(0,7);
    (D.workouts[d].exercises||[]).forEach(e=>{
      if(!bigOf(e.name)||e.skipped)return;
      const ws=(e.sets||[]).map(s=>+s.weight).filter(x=>!isNaN(x)&&x>0);
      if(!ws.length)return;
      const top=Math.max(...ws);
      liftByMonth[mk]=liftByMonth[mk]||{};
      liftByMonth[mk][e.name]=Math.max(liftByMonth[mk][e.name]||0,top);
    });
  });
  const months=Object.keys(monthly).filter(mk=>monthly[mk].tot>=5&&liftByMonth[mk]).sort();
  if(months.length<3)return null;
  const rows=months.map(mk=>({mk,consistency:monthly[mk].hit/monthly[mk].tot,total:Object.values(liftByMonth[mk]).reduce((a,b)=>a+b,0)}));
  const deltas=[];
  for(let i=1;i<rows.length;i++)deltas.push({consistency:rows[i].consistency,delta:rows[i].total-rows[i-1].total});
  if(deltas.length<2)return null;
  const med=deltas.map(d=>d.consistency).sort((a,b)=>a-b)[Math.floor(deltas.length/2)];
  const hi=deltas.filter(d=>d.consistency>=med),lo=deltas.filter(d=>d.consistency<med);
  const avg=arr=>arr.length?Math.round(arr.reduce((a,b)=>a+b.delta,0)/arr.length*10)/10:null;
  return {hiAvg:avg(hi),loAvg:avg(lo),hiN:hi.length,loN:lo.length,proteinGoal};
}
function weeklyAvgWeight(){
  const entries=Object.entries(D.weight).filter(([d])=>!trMonth||d.startsWith(trMonth)).sort((a,b)=>a[0].localeCompare(b[0]));
  const weeks={};
  entries.forEach(([d,v])=>{
    const dt=new Date(d+'T00:00:00'),onejan=new Date(dt.getFullYear(),0,1);
    const wk=Math.ceil((((dt-onejan)/86400000)+onejan.getDay()+1)/7);
    const key=dt.getFullYear()+'-W'+String(wk).padStart(2,'0');
    (weeks[key]=weeks[key]||[]).push(v);
  });
  return Object.keys(weeks).sort().map(k=>({d:k,v:Math.round(weeks[k].reduce((a,b)=>a+b,0)/weeks[k].length*10)/10}));
}
function autoPhases(){
  const entries=Object.entries(D.weight).sort((a,b)=>a[0].localeCompare(b[0])).map(([d,v])=>({d,v}));
  if(entries.length<4)return [];
  const monthly={};
  entries.forEach(x=>{const mk=x.d.slice(0,7);(monthly[mk]=monthly[mk]||[]).push(x.v);});
  const months=Object.keys(monthly).sort().map(mk=>({m:mk,avg:monthly[mk].reduce((a,b)=>a+b,0)/monthly[mk].length}));
  if(months.length<2)return [];
  const phases=[];let seg=null;
  months.forEach((mo,i)=>{
    if(i===0){seg={start:mo.m,end:mo.m,startAvg:mo.avg,endAvg:mo.avg,dir:null};return;}
    const dir=mo.avg>seg.endAvg+0.3?'bulk':mo.avg<seg.endAvg-0.3?'cut':seg.dir;
    if(seg.dir===null||dir===seg.dir||dir===null){seg.dir=seg.dir||dir;seg.end=mo.m;seg.endAvg=mo.avg;}
    else{phases.push(seg);seg={start:mo.m,end:mo.m,startAvg:months[i-1].avg,endAvg:mo.avg,dir};}
  });
  if(seg)phases.push(seg);
  return phases.filter(p=>p.dir).map(p=>{
    const ds=Object.keys(D.workouts).filter(d=>d.slice(0,7)>=p.start&&d.slice(0,7)<=p.end);
    let sum=0,cnt=0;
    ds.forEach(d=>{const sc=computeWorkoutScoreFor(D.workouts[d],d);if(sc&&sc.score!=null){sum+=sc.score;cnt++;}});
    return {...p,delta:Math.round((p.endAvg-p.startAvg)*10)/10,avgScore:cnt?Math.round(sum/cnt):null};
  });
}
function volumeByType(t){
  const p=[];
  Object.keys(D.workouts).sort().forEach(d=>{
    if(trMonth&&!d.startsWith(trMonth))return;
    const w=D.workouts[d];if(w.type!==t||!w.exercises)return;
    let vol=0;w.exercises.forEach(e=>{if(e.skipped)return;(e.sets||[]).forEach(s=>{if(s.reps!==''&&s.weight!==''&&!isNaN(s.reps)&&!isNaN(s.weight))vol+=(+s.reps)*(+s.weight);});});
    if(vol>0)p.push({d,v:Math.round(vol)});
  });
  return p;
}
function availableYears(){
  const set=new Set();
  Object.keys(D.workouts).forEach(d=>set.add(d.slice(0,4)));
  Object.keys(D.weight).forEach(d=>set.add(d.slice(0,4)));
  return Array.from(set).sort();
}
let YIR_YEAR=null;
function yirSet(y){YIR_YEAR=y;refresh();}
function yearInReview(year){
  const inYear=d=>d.startsWith(year);
  let vol=0;const sessions=trainedDays().filter(inYear).length;
  const prByName={};
  Object.keys(D.workouts).sort().forEach(d=>{
    const w=D.workouts[d];
    (w.exercises||[]).forEach(e=>{
      if(e.skipped)return;
      (e.sets||[]).forEach(s=>{
        const r=+s.reps,wt=+s.weight;
        if(!isNaN(r)&&!isNaN(wt)&&r>0&&wt>0){
          if(inYear(d))vol+=r*wt;
          if(!prByName[e.name]||wt>prByName[e.name].weight)prByName[e.name]={weight:wt,d};
        }
      });
    });
  });
  const prCount=Object.values(prByName).filter(p=>inYear(p.d)).length;
  const weighIns=Object.keys(D.weight).filter(inYear).sort();
  const weightChange=weighIns.length>=2?Math.round((D.weight[weighIns[weighIns.length-1]]-D.weight[weighIns[0]])*10)/10:null;
  const start=year+'-01-01',end=year+'-12-31';
  const active=[];let dd=start;
  while(dd<=end){if(hasAny(dd))active.push(dd);dd=shift(dd,1);}
  let maxStreak=0,run=0,prevD=null;
  active.forEach(d=>{if(prevD&&daysBetween(prevD,d)===1)run++;else run=1;prevD=d;if(run>maxStreak)maxStreak=run;});
  return {year,vol:Math.round(vol),sessions,prCount,weightChange,maxStreak,loggedDays:active.length};
}
function prTracker(){
  const best={};
  Object.keys(D.workouts).sort().forEach(d=>{(D.workouts[d].exercises||[]).forEach(e=>{
    if(e.skipped)return;
    (e.sets||[]).forEach(s=>{
      const w=+s.weight;if(isNaN(w)||w<=0)return;
      if(!best[e.name]||w>best[e.name].weight)best[e.name]={weight:w,reps:s.reps,d};
    });
  });});
  return Object.entries(best).map(([name,x])=>({name,...x})).sort((a,b)=>b.weight-a.weight);
}
function achievements(){
  const out=[];
  const pr=prTracker();
  const bench=pr.find(p=>(bigOf(p.name)||{}).label==='Bench');
  if(bench&&bench.weight>=100)out.push({icon:'barbell',t:`${Math.floor(toU(bench.weight)/10)*10}${U()}+ bench`,d:`${kg(bench.weight)}${U()} on ${nice(bench.d).a}`});
  const ws=Object.keys(D.weight).sort();
  if(ws.length){
    const lo=Math.min(...Object.values(D.weight)),hi=Math.max(...Object.values(D.weight));
    if(hi-lo>=20)out.push({icon:'scale',t:`${kgn(hi-lo)}${U()} range`,d:`${kg(hi)}${U()} peak → ${kg(lo)}${U()} lowest logged`});
  }
  const total=trainedDays().length;
  [25,50,100,150,200].forEach(n=>{if(total>=n)out.push({icon:'calendar',t:`${n} training days`,d:'all-time'});});
  let maxStreak=0,cur=0,prevD=null;
  trainedDays().forEach(d=>{
    if(prevD&&daysBetween(prevD,d)===1)cur++;else cur=1;
    prevD=d;if(cur>maxStreak)maxStreak=cur;
  });
  if(maxStreak>=3)out.push({icon:'calendar',t:`${maxStreak} days in a row`,d:'longest run of training days'});
  return out.slice(-6).reverse();
}
function weekVsWeek(){
  const now=new Date();
  const thisWkStart=fmt(new Date(now.getTime()-6*86400000));
  const lastWkStart=fmt(new Date(now.getTime()-13*86400000));
  const lastWkEnd=fmt(new Date(now.getTime()-7*86400000));
  const todayS=fmt(now);
  const calc=(from,to)=>{
    let sessions=0,vol=0,scoreSum=0,scoreCnt=0;
    Object.keys(D.workouts).forEach(d=>{
      if(d<from||d>to)return;const w=D.workouts[d];
      if(w.type&&w.type!=='rest'&&w.type!=='missed'){
        (w.exercises||[]).forEach(e=>{if(e.skipped)return;(e.sets||[]).forEach(s=>{if(s.reps!==''&&s.weight!==''&&!isNaN(s.reps)&&!isNaN(s.weight))vol+=(+s.reps)*(+s.weight);});});}
    });
    Object.keys(D.dailyScore).forEach(d=>{if(d<from||d>to)return;const sc=D.dailyScore[d];if(sc&&sc.score!=null){scoreSum+=sc.score;scoreCnt++;}});
    sessions=trainedIn(from,to);
    return {sessions,vol:Math.round(vol),avgScore:scoreCnt?Math.round(scoreSum/scoreCnt):null};
  };
  return {thisWk:calc(thisWkStart,todayS),lastWk:calc(lastWkStart,lastWkEnd)};
}
function mealTiming(){
  const lm=(D.health||{}).lastMeal||{};
  const entries=Object.entries(lm);
  if(!entries.length)return null;
  const late=entries.filter(([,h])=>h>=20).length;
  const avg=entries.reduce((a,[,h])=>a+h,0)/entries.length;
  const hh=Math.floor(avg),mm=Math.round((avg-hh)*60);
  return {pctLate:Math.round(late/entries.length*100),avgLabel:`${hh}:${String(mm).padStart(2,'0')}`,n:entries.length};
}
function onThisDay(){
  const out=[];
  [{lbl:'1 year ago',days:365},{lbl:'6 months ago',days:182}].forEach(({lbl,days})=>{
    const d=shift(cur,-days);
    const w=D.weight[d],wk=D.workouts[d];
    if(w===undefined&&!wk)return;
    let line=[];
    if(w!==undefined)line.push(`${kg(w)}${U()}`);
    if(wk&&wk.type&&wk.type!=='rest'&&wk.type!=='missed')line.push(tLabel(wk.type));
    if(line.length)out.push({lbl,d,line:line.join(' · ')});
  });
  return out;
}
function dayVolume(d){const w=D.workouts[d];if(!w||!w.exercises)return 0;let v=0;w.exercises.forEach(e=>{if(e.skipped)return;(e.sets||[]).forEach(s=>{const r=+s.reps,wt=+s.weight;if(s.reps!==''&&s.weight!==''&&!isNaN(r)&&!isNaN(wt))v+=r*wt;});});return v;}
function pbDays(){return memo('pbDaysAll',()=>{const pb=new Set(),names=new Set();Object.values(D.workouts).forEach(w=>(w.exercises||[]).forEach(e=>names.add(e.name)));
  names.forEach(n=>Object.keys(prTimeline(n)).forEach(d=>pb.add(d)));return pb;});}
const MUSCLES=[{k:'chest',n:'Chest'},{k:'shoulders',n:'Shoulders'},{k:'back',n:'Upper back'},{k:'lats',n:'Lats'},{k:'biceps',n:'Biceps'},{k:'triceps',n:'Triceps'},{k:'forearms',n:'Forearms'},{k:'core',n:'Core'},{k:'glutes',n:'Glutes'},{k:'quads',n:'Quads'},{k:'hamstrings',n:'Hamstrings'},{k:'calves',n:'Calves'}];
const MUSCLE_RULES=[
 [/forearm|wrist/,{forearms:1}],
 [/leg extension/,{quads:1}],
 [/(hamstring|leg|ham) curl|nordic/,{hamstrings:1}],
 [/calf|calves/,{calves:1}],
 [/reverse (ez |ez bar |cable |db |dumbbell )?curl/,{forearms:.8,biceps:.5}],
 [/hammer/,{biceps:.8,forearms:.6}],
 [/curl/,{biceps:1,forearms:.25}],
 [/tricep|push ?down|skull|jm press|kickback|overhead (rope |straight bar |bar |db |dumbbell )?extension|french press/,{triceps:1}],
 [/shrug/,{back:1}],
 [/reverse fl|rear delt|face pull/,{shoulders:1,back:.5}],
 [/lateral|lat raise|side raise|shoulder raise|upright row/,{shoulders:1}],
 [/shoulder press|military|overhead press|ohp|arnold/,{shoulders:1,triceps:.4}],
 [/pull ?down|pull-down|pull ?up|chin ?up/,{lats:1,biceps:.5,back:.3}],
 [/row/,{back:1,lats:.7,biceps:.4,shoulders:.25}],
 [/fly|flye|pec|crossover/,{chest:1,shoulders:.25}],
 [/incline.*(press|bench)/,{chest:1,shoulders:.6,triceps:.4}],
 [/bench|chest press|push ?up|dip/,{chest:1,triceps:.5,shoulders:.4}],
 [/squat|leg press|lunge|hack/,{quads:1,glutes:.6,hamstrings:.2}],
 [/rdl|romanian|stiff|deadlift|good morning/,{hamstrings:1,glutes:.8,back:.4}],
 [/hip thrust|glute|abduct/,{glutes:1}],
 [/crunch|\babs?\b|plank|leg raise|sit ?up|oblique|core|russian/,{core:1}]
];
function muscleOf(name){const n=String(name).toLowerCase(),tg=D&&D.exMuscle&&D.exMuscle[normExName(n)];if(tg)return {[tg]:1};const c=exCat(name);if(c)return c.m;for(const [re,m] of MUSCLE_RULES)if(re.test(n))return m;return null;}
let MH_DAYS=7;
function setMH(n){MH_DAYS=n;refresh();}
function muscleSetsAt(end,days){
  const start=shift(end,-(days-1)),out={};MUSCLES.forEach(m=>out[m.k]=0);
  Object.keys(D.workouts).forEach(d=>{if(d<start||d>end)return;const w=D.workouts[d];if(!w.type||w.type==='rest'||w.type==='missed')return;
    (w.exercises||[]).forEach(e=>{if(e.skipped)return;const m=muscleOf(e.name);if(!m)return;
      const n=(e.sets||[]).filter(s=>s.reps!==''&&!isNaN(+s.reps)&&+s.reps>0).length;if(!n)return;
      Object.entries(m).forEach(([k,f])=>{out[k]+=n*f;});});});
  const sc=7/days;Object.keys(out).forEach(k=>out[k]*=sc);
  return out;
}
function lastTrainedDate(){
  const t=fmt(new Date()),ds=Object.keys(D.workouts).filter(d=>d<=t).sort();
  for(let i=ds.length-1;i>=0;i--){const w=D.workouts[ds[i]];
    if(w&&w.type&&w.type!=='rest'&&w.type!=='missed'&&(w.exercises||[]).some(e=>!e.skipped&&(e.sets||[]).some(x=>x.reps!==''&&+x.reps>0)))return ds[i];}
  return null;
}
function muscleWindow(days){
  const t=fmt(new Date()),s=muscleSetsAt(t,days);
  if(MUSCLES.some(m=>s[m.k]>0))return {end:t,s,live:true};
  const lt=lastTrainedDate();
  if(!lt)return {end:t,s,live:true};
  return {end:lt,s:muscleSetsAt(lt,days),live:false};
}
function muscleSets(days){return muscleWindow(days).s;}
function windowLabel(w){return w&&!w.live?`in the ${MH_DAYS} days to ${nice(w.end).a}`:(MH_DAYS===7?'in the last 7 days':'a week (30-day average)');}
function fmtSets(s){const r=Math.round(s*2)/2;return Number.isInteger(r)?String(r):r.toFixed(1);}
function zoneLabel(s){return s<=0?'not trained':s<10?'under the 10–20 target':s<=20?'in the 10–20 target':'above 20, a lot of volume';}
function muscleTipDefault(){
  const w=muscleWindow(MH_DAYS),ms=w.s,arr=MUSCLES.map(m=>({...m,s:ms[m.k]})).sort((a,b)=>b.s-a.s);
  if(arr[0].s<=0)return `No sets logged yet, so nothing is lit up. Log a session and the muscles you trained light up here.`;
  const pre=w.live?'':`Nothing logged in the last ${MH_DAYS} days, so this shows the ${MH_DAYS} days up to your last session on ${nice(w.end).a}. `;
  const zero=arr.filter(a=>a.s<=0).map(a=>a.n);
  return `${pre}Most work: <b>${arr[0].n}</b>, ${fmtSets(arr[0].s)} sets${MH_DAYS===7?'':' a week'}.${zero.length?` Not trained: ${zero.slice(0,3).join(', ')}${zero.length>3?` and ${zero.length-3} more`:''}.`:''}`;
}
function muscleListHTML(){
  const ms=muscleSets(MH_DAYS);
  return MUSCLES.map(m=>({...m,s:ms[m.k]})).sort((a,b)=>b.s-a.s).map(m=>{const pct=Math.min(100,m.s/20*100);
    return `<div class="mrow ${m.s<=0?'zero':m.s>20?'hi':''}"><span class="mn">${m.n}</span><span class="mb"><i style="width:${pct.toFixed(0)}%"></i><u></u></span><span class="mv">${fmtSets(m.s)}</span></div>`;}).join('');
}

let scoreMode={dailyScore:'bar',gymScore:'bar'};
function chartBox(id){return `<div class="chartwrap" id="${id}w"><div id="${id}" class="scroll"></div></div><div id="${id}-tap" class="taplabel"></div>`;}
function tapShow(id,text){const el=document.getElementById(id);if(el){el.textContent=text;el.classList.add('on');}}
function filterM(pts){return trMonth?pts.filter(x=>x.d&&x.d.startsWith(trMonth)):pts;}
function setTrMonth(y,m){trMonth=`${y}-${String(m).padStart(2,'0')}`;refresh();}
function trAll(){trMonth=null;refresh();}
function overallTrendGood(){
  const ws=Object.keys(D.weight).sort();if(ws.length<2)return'down';
  const first=D.weight[ws[0]],last=D.weight[ws[ws.length-1]];
  return last<first?'down':last>first?'up':'down';
}
function weightSegColor(v0,v1,dir){
  if(dir==='down')return v1<v0?'var(--good)':v1>v0?'var(--bad)':'var(--ok)';
  if(dir==='up')return v1>v0?'var(--good)':v1<v0?'var(--bad)':'var(--ok)';
  return v1<v0?'var(--good)':v1>v0?'var(--bad)':'var(--ok)';
}
function upGood(v0,v1){return v1>v0?'var(--good)':v1<v0?'var(--bad)':'var(--ok)';}
function weeklyAgg(pts){
  const weeks={};
  pts.forEach(({d,v})=>{
    const dt=new Date(d+'T00:00:00'),onejan=new Date(dt.getFullYear(),0,1);
    const wk=Math.ceil((((dt-onejan)/86400000)+onejan.getDay()+1)/7);
    const key=dt.getFullYear()+'-W'+String(wk).padStart(2,'0');
    (weeks[key]=weeks[key]||[]).push(v);
  });
  return Object.keys(weeks).sort().map(k=>({d:k,v:Math.round(weeks[k].reduce((a,b)=>a+b,0)/weeks[k].length)}));
}
let chartGran='daily';
function toggleGran(){chartGran=chartGran==='daily'?'weekly':'daily';const b=document.getElementById('gran-mb');if(b)b.textContent=chartGran==='daily'?'weekly':'daily';charts();}
function charts(){
  if(ANIM)setTimeout(()=>document.querySelectorAll('#v .chartwrap').forEach(el=>el.classList.add('reveal')),0);
  const H=D.health||{};
  const mg=D.macroGoals||{};
  const agg=p=>chartGran==='weekly'?weeklyAgg(p):p;
  const gb=document.getElementById('gran-mb');if(gb)gb.textContent=chartGran==='daily'?'weekly':'daily';
  const sd=agg(filterM(Object.entries(allSteps()).map(([d,v])=>({d,v}))));
  barsVal('cs',sd,mg.steps?(v=>v>=mg.steps?'var(--good)':'var(--bad)'):null,'');
  const sm=Object.entries(H.stepsMonthly||{}).map(([d,v])=>({d:d+'-01',v}));
  barsVal('csm',sm,mg.steps?(v=>v>=mg.steps?'var(--good)':'var(--bad)'):null,'');
  const nu=filterM(Object.entries(allNutrition()).map(([d,v])=>({d,v})));
  const under=(v,goal)=>v<=goal?'var(--good)':'var(--bad)';
  const atLeast=(v,goal)=>v>=goal*0.9?'var(--good)':'var(--bad)';
  barsVal('cn',agg(nu.map(x=>({d:x.d,v:x.v[0]}))),mg.cal?(v=>under(v,mg.cal)):null,'kcal');
  barsVal('cp',agg(nu.map(x=>({d:x.d,v:x.v[1]}))),mg.protein?(v=>atLeast(v,mg.protein)):null,'g');
  barsVal('ccarb',agg(nu.map(x=>({d:x.d,v:x.v[2]||0}))),mg.carb?(v=>atLeast(v,mg.carb)):null,'g');
  barsVal('cfat',agg(nu.map(x=>({d:x.d,v:x.v[3]||0}))),mg.fat?(v=>atLeast(v,mg.fat)):null,'g');
  const wdir=goalDir();
  const WW=brWin('weight'),wp=Object.entries(D.weight).map(([d,v])=>({d,v})).filter(x=>!isNaN(x.v)&&x.d>=WW.from&&x.d<=WW.to).sort((a,b)=>a.d.localeCompare(b.d));
  const cwEl=document.getElementById('cw');if(cwEl)cwEl.innerHTML=wp.length?(wdir?svgLineSeg(wp,'kg',(a,b)=>weightSegColor(a,b,wdir),'cw'):svgLine(wp,'kg','var(--acc)')):emptyState('chart','No weigh-ins in this range','Log one from Today. It stays private.','Log a weigh-in',"openLog('weight')",'#C3CBD8')+'<div hidden>No weight logged this month</div>';
  renderScore('dailyScore');renderScore('gymScore');
  if(LAST_EX)exChart(LAST_EX);
  const hk=Object.keys(D.hygiene).sort().slice(-62);
  const h1El=document.getElementById('h1'),h2El=document.getElementById('h2');
  if(h1El)h1El.innerHTML=hk.map(d=>`<div class="hd2 ${D.hygiene[d].shampoo?'on':''}" title="${d}"></div>`).join('')||'<span class="hint">none</span>';
  if(h2El)h2El.innerHTML=hk.map(d=>`<div class="hd2 ${D.hygiene[d].conditioner?'on':''}" title="${d}"></div>`).join('')||'<span class="hint">none</span>';
  const gk=Object.keys(D.habits).sort();
  const hgEl=document.getElementById('hg');
  if(hgEl)hgEl.innerHTML=gk.map(d=>`<div class="hd2 ${D.habits[d].gym==='y'?'on':D.habits[d].gym==='p'?'p':''}" title="${d}"></div>`).join('')||'<span class="hint">none</span>';}
function renderScore(k){
  const id=k==='dailyScore'?'cd':'cg',btn=document.getElementById(k+'-mb'),el=document.getElementById(id);
  if(!el)return;
  if(btn)btn.textContent=scoreMode[k]==='bar'?'line':'bar';
  if(scoreMode[k]==='bar'){const fo={};Object.keys(D[k]).filter(d=>!trMonth||d.startsWith(trMonth)).forEach(d=>fo[d]=D[k][d]);bars(id,fo);}
  else{const p=filterM(Object.entries(D[k]).map(([d,v])=>({d,v:v.score})).filter(x=>x.v!=null).sort((a,b)=>a.d.localeCompare(b.d)));
   el.innerHTML=p.length?svgLineSeg(p,'',(a,b)=>tc(tier(b)),id):'<div class="hint">No scores logged yet</div>';}
}
function toggleScoreMode(k){scoreMode[k]=scoreMode[k]==='bar'?'line':'bar';renderScore(k);}
function exChart(n){const el=document.getElementById('ce'),tp=document.getElementById('ce-tap');if(!el)return;if(!n){el.innerHTML='';if(tp)tp.textContent='';return;}
 let p=[];Object.keys(D.workouts).sort().forEach(d=>{const e=(D.workouts[d].exercises||[]).find(x=>x.name===n);
  if(!e||e.skipped)return;const ws=e.sets.map(s=>+s.weight).filter(x=>!isNaN(x)&&x>0);
  if(ws.length)p.push({d,v:Math.max(...ws)});});
 p=filterM(p);
 el.innerHTML=p.length?svgLineSeg(p,'kg',upGood,'ce'):'<div class="hint">No weighted sets logged for this one</div>';
 LAST_EX=n;}
let LAST_EX='';
function line(id,p,u,c){const el=document.getElementById(id);if(!el)return;
 p=p.filter(x=>x.v!=null&&!isNaN(x.v)).sort((a,b)=>a.d.localeCompare(b.d));
 el.innerHTML=p.length?svgLine(p,u,c):'<div class="hint">No data yet</div>';}
let _gid=0;
function svgFit(W,H){return W>380?`width:${W}px;height:${H}px;display:block`:`width:100%;max-width:${W}px;height:auto;display:block`;}
function svgLine(p,u,c){
  if(u==='kg'||u===' kg'){p=p.map(x=>Object.assign({},x,{v:Math.round(toU(x.v)*10)/10}));u=u.replace('kg',U());}
 const gid="g"+(++_gid);
 const W=Math.max(360,p.length*24),H=190,L=54,R=30,T=26,B=38;
 const vs=p.map(x=>x.v),mn=Math.min(...vs),mx=Math.max(...vs),rg=(mx-mn)||1;
 const X=i=>L+(i/Math.max(p.length-1,1))*(W-L-R),Y=v=>T+(1-(v-mn)/rg)*(H-T-B);
 const d=p.map((x,i)=>(i?'L':'M')+X(i).toFixed(1)+','+Y(x.v).toFixed(1)).join(' ');
 const ar=d+` L${X(p.length-1).toFixed(1)},${H-B} L${X(0).toFixed(1)},${H-B} Z`;
 const ev=Math.max(1,Math.ceil(p.length/10));
 const dot=p.length>120?0:2.8;
 return `<svg viewBox="0 0 ${W} ${H}" style="${svgFit(W,H)}">
  <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${c}" stop-opacity=".25"/><stop offset="100%" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>
  <text x="3" y="${T+5}" font-size="15" font-weight="700" fill="var(--dim)" font-family="Saira, system-ui, sans-serif">${mx}</text>
  <text x="3" y="${H-B+5}" font-size="15" font-weight="700" fill="var(--dim)" font-family="Saira, system-ui, sans-serif">${mn}</text>
  <line x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}" stroke="var(--line2)"/>
  <path d="${ar}" fill="url(#${gid})"/><path d="${d}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>
  ${p.map((x,i)=>`<circle cx="${X(i).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="${dot}" fill="${c}"><title>${x.d}: ${x.v}${u}</title></circle>`).join('')}
  ${p.map((x,i)=>(i%ev===0||i===p.length-1)?`<text x="${X(i).toFixed(1)}" y="${H-14}" font-size="10.5" font-weight="600" fill="var(--dim)" font-family="Saira, system-ui, sans-serif" text-anchor="middle">${xLab(x.d)}</text>`:'').join('')}</svg>`;}
function svgLineSeg(p,u,colorFn,tapId){
  if(u==='kg'||u===' kg'){p=p.map(x=>Object.assign({},x,{v:Math.round(toU(x.v)*10)/10}));u=u.replace('kg',U());}
 const W=Math.max(360,p.length*24),H=190,L=54,R=30,T=26,B=38;
 const vs=p.map(x=>x.v),mn=Math.min(...vs),mx=Math.max(...vs),rg=(mx-mn)||1;
 const X=i=>L+(i/Math.max(p.length-1,1))*(W-L-R),Y=v=>T+(1-(v-mn)/rg)*(H-T-B);
 const dotR=p.length>120?0:3.2;
 const segs=p.slice(1).map((x,i)=>{const p0=p[i],col=colorFn(p0.v,x.v);
   return `<line x1="${X(i).toFixed(1)}" y1="${Y(p0.v).toFixed(1)}" x2="${X(i+1).toFixed(1)}" y2="${Y(x.v).toFixed(1)}" stroke="${col}" stroke-width="2.5" stroke-linecap="round"/>`;}).join('');
 const dots=p.map((x,i)=>{const col=i>0?colorFn(p[i-1].v,x.v):'var(--acc)';
   const safeD=String(x.d).replace(/'/g,'');
   const label=`${safeD}: ${x.v}${u}`;
   const onclk=tapId?` onclick="tapShow('${tapId}-tap','${label}')" style="cursor:pointer;"`:'';
   return `<circle cx="${X(i).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="9" fill="transparent"${onclk}></circle>
    ${dotR?`<circle cx="${X(i).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="${dotR}" fill="${col}" style="pointer-events:none;"></circle>`:''}`;
 }).join('');
 const ev=Math.max(1,Math.ceil(p.length/10));
 return `<svg viewBox="0 0 ${W} ${H}" style="${svgFit(W,H)}">
  <text x="3" y="${T+5}" font-size="15" font-weight="700" fill="var(--dim)" font-family="Saira, system-ui, sans-serif">${mx}</text>
  <text x="3" y="${H-B+5}" font-size="15" font-weight="700" fill="var(--dim)" font-family="Saira, system-ui, sans-serif">${mn}</text>
  <line x1="${L}" y1="${H-B}" x2="${W-R}" y2="${H-B}" stroke="var(--line2)"/>
  ${segs}${dots}
  ${p.map((x,i)=>(i%ev===0||i===p.length-1)?`<text x="${X(i).toFixed(1)}" y="${H-14}" font-size="10.5" font-weight="600" fill="var(--dim)" font-family="Saira, system-ui, sans-serif" text-anchor="middle">${xLab(x.d)}</text>`:'').join('')}
  <g transform="translate(${W-118},4)"><rect width="9" height="9" y="0" rx="2" fill="var(--good)"/><text x="13" y="8" font-size="8.5" fill="var(--dim)" font-family="Saira, system-ui, sans-serif">up</text>
  <rect width="9" height="9" x="30" y="0" rx="2" fill="var(--ok)"/><text x="43" y="8" font-size="8.5" fill="var(--dim)" font-family="Saira, system-ui, sans-serif">same</text>
  <rect width="9" height="9" x="72" y="0" rx="2" fill="var(--bad)"/><text x="85" y="8" font-size="8.5" fill="var(--dim)" font-family="Saira, system-ui, sans-serif">down</text></g></svg>`;}
function barsVal(id,pts,colorFn,unit){
  const el=document.getElementById(id);
  if(!el)return;
  pts=pts.filter(x=>x.v!=null&&!isNaN(x.v)&&x.v>0).sort((a,b)=>a.d.localeCompare(b.d));
  if(!pts.length){el.innerHTML='<div class="hint">No data yet</div>';return;}
  let bw=pts.length>60?5:pts.length>25?11:20,gp=pts.length>60?2:pts.length>25?4:7,W=pts.length*(bw+gp)+16;const H=170,B=36,T=22;
  /* few points: spread them over the full width instead of a short chart in the corner */
  if(W<360){const st=(360-16)/pts.length;bw=Math.min(30,st*.68);gp=st-bw;W=360;}
  const mx=Math.max(...pts.map(x=>x.v))*1.08;
  const tapId=id+'-tap';
  /* short labels: day number inside one month, "Jan 26" for monthly series; thin them so they never touch */
  const oneMonth=pts.every(x=>x.d.slice(0,7)===pts[0].d.slice(0,7)),monthly=pts.length>1&&pts.every(x=>/^\d{4}-\d{2}-01$/.test(x.d));
  const labs=pts.map(x=>/^\d{4}-W\d+$/.test(x.d)?x.d.slice(5):monthly?MON[+x.d.slice(5,7)-1]+' '+x.d.slice(2,4):oneMonth?String(+x.d.slice(8)):(+x.d.slice(8))+' '+MON[+x.d.slice(5,7)-1]);
  const lw=Math.max(...labs.map(l=>l.length))*5.6+8,ev=Math.max(1,Math.ceil(lw/(bw+gp)));
  el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" style="${svgFit(W,H)}">
   <text x="4" y="${T-6}" font-size="13" font-weight="700" fill="var(--dim)" font-family="Saira, system-ui, sans-serif">${Math.round(mx).toLocaleString()}</text>`+pts.map((x,i)=>{
    const h=(x.v/mx)*(H-B-T),xx=8+i*(bw+gp),col=colorFn?colorFn(x.v):'var(--acc)';
    const last=i===pts.length-1,show=i%ev===0||(last&&i%ev>=Math.ceil(ev/2));
    return `<rect x="${xx}" y="${H-B-Math.max(h,4)}" width="${bw}" height="${Math.max(h,4)}" rx="3" fill="${col}" style="cursor:pointer;" onclick="tapShow('${tapId}','${x.d}: ${Math.round(x.v).toLocaleString()}${unit||''}')"></rect>
     ${show?`<text x="${xx+bw/2}" y="${H-14}" font-size="9.5" font-weight="600" fill="var(--dim)" font-family="Saira, system-ui, sans-serif" text-anchor="middle">${labs[i]}</text>`:''}`;
  }).join('')+'</svg>';
}
function bars(id,o){const el=document.getElementById(id);if(!el)return;const ks=Object.keys(o).sort();
 if(!ks.length){el.innerHTML='<div class="hint">No scores logged yet</div>';return;}
 const bw=18,gp=6,H=160,B=34,T=10,W=ks.length*(bw+gp)+12;
 el.innerHTML=`<svg viewBox="0 0 ${W} ${H}" style="${svgFit(W,H)}">`+ks.map((d,i)=>{
  const s=o[d].score||0,h=(s/100)*(H-B-T-8),x=6+i*(bw+gp);
  return `<rect x="${x}" y="${H-B-h}" width="${bw}" height="${h}" rx="4" fill="${tc(tier(s))}" style="cursor:pointer;" onclick="tapShow('${id}-tap','${d}: ${s}/100${o[d].notes?' — '+o[d].notes.replace(/'/g,'').slice(0,40):''}')"><title>${d}: ${s}${o[d].notes?' — '+o[d].notes:''}</title></rect>
   <text x="${x+bw/2}" y="${H-16}" font-size="9.5" font-weight="600" fill="var(--dim)" font-family="Saira, system-ui, sans-serif" text-anchor="middle">${+d.slice(8)}</text>
   ${(+d.slice(8)===1||i===0)?`<text x="${x+bw/2}" y="${H-4}" font-size="9" fill="var(--dim)" font-family="Saira, system-ui, sans-serif" text-anchor="middle">${MON[+d.slice(5,7)-1]}</text>`:''}`;}).join('')+'</svg>';}
function volChart(t){const el=document.getElementById('cv'),tp=document.getElementById('cv-tap');
  if(!el)return;
  LAST_VOL=t;
  if(!t){el.innerHTML='';if(tp)tp.textContent='';return;}
  const p=volumeByType(t);
  el.innerHTML=p.length?svgLineSeg(p,'kg',upGood,'cv'):'<div class="hint">No volume data for this type yet</div>';
  if(tp)tp.textContent='';
}
let LAST_VOL='';
function xLab(d){return trMonth&&/^\d{4}-\d{2}-\d{2}$/.test(d)?(+d.slice(8))+' '+MON[+d.slice(5,7)-1]:d.slice(2,7);}

function pbCards(){
  const hist={};
  Object.keys(D.workouts).sort().forEach(d=>{(D.workouts[d].exercises||[]).forEach(e=>{if(e.skipped)return;let top=0,reps='';
    (e.sets||[]).forEach(s=>{const w=+s.weight;if(s.weight!==''&&!isNaN(w)&&!s.unsure&&w>top){top=w;reps=s.reps;}});
    if(top>0)(hist[e.name]=hist[e.name]||[]).push({d,top,reps});});});
  const out=[],today=fmt(new Date());
  Object.entries(hist).forEach(([name,arr])=>{if(arr.length<2)return;let best=arr[0];arr.forEach(x=>{if(x.top>best.top)best=x;});
    out.push({name,best,first:arr[0],n:arr.length,arr,recent:daysBetween(best.d,today)<=30,big3:bigOf(name)?1:0});});
  out.sort((a,b)=>(b.big3-a.big3)||b.best.d.localeCompare(a.best.d));
  return out.slice(0,10);
}
function wireHolo(){
  const row=document.getElementById('pbrow');if(!row)return;
  const upd=()=>{const rb=row.getBoundingClientRect();if(!rb.width)return;const cx=rb.left+rb.width/2;
    row.querySelectorAll('.holo').forEach(h=>{if(h._hover)return;const b=h.getBoundingClientRect();
      const o=Math.max(-1,Math.min(1,((b.left+b.width/2)-cx)/(rb.width*0.55))),s=h.style;
      s.setProperty('--ry',(-o*26).toFixed(2)+'deg');s.setProperty('--rx','0deg');s.setProperty('--fx',(50+o*45).toFixed(1)+'%');
      s.setProperty('--gx',(50-o*50).toFixed(1)+'%');s.setProperty('--gy','18%');s.setProperty('--sc',(1-Math.abs(o)*0.07).toFixed(3));});};
  if(!row._wired){row._wired=true;
    row.addEventListener('scroll',()=>{if(!row._raf)row._raf=requestAnimationFrame(()=>{row._raf=0;upd();});},{passive:true});
    row.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const h=e.target.closest('.holo');if(!h)return;h._hover=true;
      const b=h.getBoundingClientRect(),px=(e.clientX-b.left)/b.width,py=(e.clientY-b.top)/b.height,s=h.style;
      s.setProperty('--rx',((0.5-py)*18).toFixed(2)+'deg');s.setProperty('--ry',((px-0.5)*24).toFixed(2)+'deg');
      s.setProperty('--gx',(px*100).toFixed(1)+'%');s.setProperty('--gy',(py*100).toFixed(1)+'%');s.setProperty('--fx',(px*100).toFixed(1)+'%');s.setProperty('--sc','1.02');});
    row.addEventListener('pointerout',e=>{const h=e.target.closest('.holo');if(h&&!h.contains(e.relatedTarget)){h._hover=false;upd();}});
  }
  upd();
}

const IC={
 left:'<path d="M15 5l-7 7 7 7"/>',
 right:'<path d="M9 5l7 7-7 7"/>',
 chev:'<path d="M6 9l6 6 6-6"/>',
 day:'<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.6 2.6M9.5 2.8h5M12 2.8V6M18.6 6.6l1.4-1.4"/>',
 goal:'<path d="M5 21V3.5"/><path d="M5 4h12.5l-2.5 4.25 2.5 4.25H5"/>',
 calendar:'<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
 trends:'<path d="M4 19.5h16"/><path d="M5 15.5l4.5-4.5 3.5 3.5 6-7"/><path d="M15.5 7.5H19V11"/>',
 journal:'<path d="M6.5 3.5H18a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H6.5A2.5 2.5 0 0 1 4 18V6a2.5 2.5 0 0 1 2.5-2.5z"/><path d="M8.5 8h6.5M8.5 11.5h4.5"/>',
 cube:'<path d="M12 2.8l8 4.4v9.6l-8 4.4-8-4.4V7.2z"/><path d="M12 12l8-4.6M12 12v9.2M12 12L4 7.4"/>',
 trash:'<path d="M4.5 7h15M10 11v6M14 11v6M6.5 7l.9 12.2a1 1 0 0 0 1 .8h7.2a1 1 0 0 0 1-.8L17.5 7M9.5 7V4.5h5V7"/>',
 edit:'<path d="M4 20h4.2L19.4 8.8a1.6 1.6 0 0 0 0-2.3l-1.9-1.9a1.6 1.6 0 0 0-2.3 0L4 15.8z"/><path d="M13.5 6.5l4 4"/>',
 star:'<path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.5l-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/>',starfill:'<path fill="currentColor" d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.5l-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/>',list:'<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
 plates:'<path d="M2.5 12h19"/><rect x="5" y="6.5" width="3.2" height="11" rx="1"/><rect x="15.8" y="6.5" width="3.2" height="11" rx="1"/><path d="M9.6 9v6M14.4 9v6"/>',
 x:'<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
 flame:'<path d="M12 21c3.9 0 6.8-2.6 6.8-6.6 0-3.4-2.3-5.8-4-8.1-.6 1.9-1.5 3-2.6 3.6.1-2.9-1.4-5.4-3.4-6.5.2 2.6-1 4.4-2.2 6.1C5.6 11 5.2 12.6 5.2 14.4 5.2 18.4 8.1 21 12 21z"/>',
 cap:'<path d="M2.5 9.5L12 5l9.5 4.5L12 14z"/><path d="M6.5 11.6v4.1c0 1.4 2.5 2.6 5.5 2.6s5.5-1.2 5.5-2.6v-4.1"/>',
 up:'<path d="M4 17l6-6 4 4 6-7"/><path d="M15 8h5v5"/>',
 down:'<path d="M4 7l6 6 4-4 6 7"/><path d="M15 16h5v-5"/>',
 clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
 copy:'<rect x="8.5" y="8.5" width="11" height="11" rx="2.5"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>',
 barbell:'<path d="M2.5 12h19"/><path d="M5.5 8v8M8 6.5v11M16 6.5v11M18.5 8v8"/>',
 scale:'<path d="M5 20h14l-1.6-11H6.6z"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0"/>'
};
function ic(n,cls){const f=n==='starf';return `<svg class="ic${cls?' '+cls:''}" viewBox="0 0 24 24" fill="${f?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[f?'star':n]||''}</svg>`;}
let TOAST_T=null;
function toast(title,sub,kind){
  const el=document.getElementById('toast');if(!el)return;
  el.className='toast'+(kind?' '+kind:'');
  el.innerHTML=`<b>${esc(title)}</b>${sub?`<span>${esc(sub)}</span>`:''}`;
  el.hidden=false;void el.offsetWidth;el.classList.add('in');
  clearTimeout(TOAST_T);TOAST_T=setTimeout(()=>{el.classList.remove('in');setTimeout(()=>{el.hidden=true;},350);},3400);
}
function burst(){
  if(REDUCED)return;
  const c=document.createElement('canvas');c.className='fx';document.body.appendChild(c);
  const dpr=Math.min(2,window.devicePixelRatio||1),W=window.innerWidth,H=window.innerHeight;
  c.width=W*dpr;c.height=H*dpr;const g=c.getContext('2d');if(!g){c.remove();return;}g.scale(dpr,dpr);
  const cols=['#FF8000','#FFAE5E','#A45CFF','#FFFFFF','#5BC8FF'],ps=[],ox=W/2,oy=H*0.4;
  for(let k=0;k<96;k++){const a=Math.random()*Math.PI*2,sp=4+Math.random()*9;ps.push({x:ox,y:oy,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-4,r:2+Math.random()*3.5,c:cols[k%cols.length],rot:Math.random()*6,vr:(Math.random()-.5)*.4,life:1,sh:k%3});}
  const t0=performance.now();let lt=t0;
  const f=t=>{const dt=Math.min(32,t-lt)/16.7;lt=t;g.clearRect(0,0,W,H);let alive=false;
    ps.forEach(p=>{p.vy+=0.28*dt;p.vx*=0.985;p.vy*=0.985;p.x+=p.vx*dt;p.y+=p.vy*dt;p.rot+=p.vr*dt;p.life-=0.011*dt;
      if(p.life>0&&p.y<H+20){alive=true;g.save();g.globalAlpha=Math.max(0,p.life);g.translate(p.x,p.y);g.rotate(p.rot);g.fillStyle=p.c;
        if(p.sh===0)g.fillRect(-p.r,-p.r*.45,p.r*2,p.r*.9);else{g.beginPath();g.arc(0,0,p.r*.7,0,Math.PI*2);g.fill();}g.restore();}});
    if(alive&&t-t0<2600)requestAnimationFrame(f);else c.remove();};
  requestAnimationFrame(f);
}
function animateCounts(root){
  root.querySelectorAll('.sb .n,.holo-num,.ring .rv b,.rnum').forEach(el=>{
    const tn=[...el.childNodes].find(n=>n.nodeType===3&&/\d/.test(n.nodeValue));if(!tn)return;
    const m=tn.nodeValue.match(/^(\s*[+\-]?)([\d,]*\.?\d+)([\s\S]*)$/);if(!m)return;
    const raw=m[2].replace(/,/g,''),target=parseFloat(raw);if(!isFinite(target)||target===0)return;
    const dec=(raw.split('.')[1]||'').length,comma=m[2].indexOf(',')>-1,final=tn.nodeValue;
    const out=v=>m[1]+(comma?v.toLocaleString('en-GB',{minimumFractionDigits:dec,maximumFractionDigits:dec}):v.toFixed(dec))+m[3];
    const t0=performance.now(),dur=800;
    tn.nodeValue=out(0);
    const step=t=>{const p=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-p,3);if(p>=1){tn.nodeValue=final;return;}tn.nodeValue=out(target*e);requestAnimationFrame(step);};
    requestAnimationFrame(step);
  });
}
