/* =====================================================================
   Weekly volume: sets per muscle, what a change does to it, and how to
   make it up. A main muscle counts a full set, a helper half (the way
   the 2025-26 volume reviews count sets). Used by the plan builder, the
   Train tab and the session in progress.
   ===================================================================== */
const SESSION_CAP=11;   /* past about 11 sets for one muscle in one session, more adds little */
function setShare(f){return f>=.9?1:f>=.4?.5:0;}
function addVol(t,name,sets){const m=muscleOf(name);if(!m)return false;Object.entries(m).forEach(([k,f])=>{const c=setShare(f);if(c)t[k]=(t[k]||0)+c*sets;});return true;}
function planVol(days,wk){const t={},mult=wk/(days.length||1);days.forEach(d=>(d.ex||[]).forEach(e=>addVol(t,e.name,(+e.sets||0)*mult)));return t;}
/* how many times a week each muscle is a main target */
function planFreq(days,wk){const t={},mult=wk/(days.length||1);days.forEach(d=>{const s=new Set();(d.ex||[]).forEach(e=>Object.entries(muscleOf(e.name)||{}).forEach(([k,f])=>{if(f>=.75)s.add(k);}));s.forEach(k=>{t[k]=(t[k]||0)+mult;});});return t;}
function r5(v){return Math.round((v||0)*2)/2;}
function timesTxt(v){const n=Math.round(v*2)/2;return n<=0?'':n===1?'once a week':n+'× a week';}
/* one muscle's bar. was = where it stood before, shown as a ghost; the notch is the target */
function volBar(m,now,was,lo,hi,sub){now=r5(now);was=was==null?null:r5(was);const mx=Math.max(hi||20,now,was||0)*1.05,p=v=>(Math.min(1,v/mx)*100).toFixed(1)+'%',cls=now<lo?'under':now>(hi||99)?'over':'ok';
  return `<div class="vb ${cls}" data-k="vb-${m}"><div class="vb-t"><b>${muscleName(m)}</b><span>${was!=null&&was!==now?`${was} <i aria-label="to">→</i> `:''}<strong>${now}</strong> ${sub||''}</span></div>
    <div class="vb-r" role="img" aria-label="${muscleName(m)}: ${now} sets, target ${lo}">${was!=null&&was>now?`<i class="g" style="width:${p(was)}"></i>`:''}<i class="n" style="width:${p(now)}"></i><s style="left:${p(lo)}"></s></div></div>`;}
/* muscles that dropped between two totals, worst first; low = now under target because of it */
/* low: it was on target and now is not, or it is the main muscle of what you took out and it was already short */
function volDrops(a,b,lo,name){const pm=name?primaryMuscle(name):null;return MUSCLES.map(m=>({m:m.k,a:r5(a[m.k]),b:r5(b[m.k])})).filter(x=>x.a-x.b>=.5).map(x=>Object.assign(x,{low:x.b<lo&&(x.a>=lo||(x.m===pm&&x.a-x.b>=1.5))})).sort((x,y)=>(y.low-x.low)||((y.a-y.b)-(x.a-x.b)));}

/* ---------- the plan builder ---------- */
/* run an edit, then show what it did to the week. The first untouched copy is kept, so Undo goes all the way back. */
function plEdit(fn,name,di){const before=planVol(PL.days,PL.wk),snap=JSON.stringify(PL.days);fn();PL.dirty=true;
  const now=planVol(PL.days,PL.wk),g=PL.vg&&PL.vg.low?PL.vg:null,nm=name||(g&&g.name),dr=volDrops(g?g.base:before,now,PL.lo,nm);
  if(!dr.length){PL.vg=null;}
  else PL.vg={base:g?g.base:before,snap:g?g.snap:snap,ms:dr.filter(x=>x.low||!dr.some(y=>y.low)).map(x=>x.m).slice(0,3),low:dr.some(x=>x.low),name:name||(g&&g.name),di:di==null&&g?g.di:di};
  renderSheet();}
function plKeep(){PL.vg=null;renderSheet();}
function plUndo(){if(!PL.vg)return;PL.days=JSON.parse(PL.vg.snap);PL.vg=null;renderSheet();}
/* what to get back to: the target, or where it stood if that was lower */
function backTo(lo,was){return Math.min(lo,r5(was));}
/* ways to put sets back on a muscle: more of what is there, or something new */
function volFixes(days,wk,m,lo,gone,di){const mult=wk/(days.length||1),short=lo-(planVol(days,wk)[m]||0);if(short<=0)return [];
  const need=Math.max(1,Math.ceil(short/mult)),out=[],names=[];
  days.forEach((d,i)=>(d.ex||[]).forEach((e,j)=>{names.push(e.name);if(setShare((muscleOf(e.name)||{})[m]||0)===1&&(+e.sets||0)<5&&e.name!==gone)out.push({t:'sets',d:i,j,name:e.name,n:Math.min(need,2,5-e.sets),day:d.name,s:+e.sets});}));
  out.sort((a,b)=>a.s-b.s);out.splice(1);
  const at=di!=null&&days[di]?di:Math.max(0,days.findIndex(d=>(d.ex||[]).some(e=>((muscleOf(e.name)||{})[m]||0)>=.75))),seen=new Set(names.concat(gone||[]));
  const list=(gone&&primaryMuscle(gone)===m?pkSwapList(gone,names).map(x=>x.name):[]).concat(EXCAT.filter(e=>catPrimary(e)===m&&gymOK(e)&&e.t!==2).sort((a,b)=>a.t-b.t).map(preferName));
  for(const n of list){if(out.length>=3)break;if(seen.has(n))continue;seen.add(n);out.push({t:'add',d:at,name:n,n:Math.max(2,Math.min(4,need)),day:days[at]?days[at].name:''});}
  return out;}
function plFixes(){const g=PL.vg;if(!g||!g.low)return [];const now=planVol(PL.days,PL.wk),m=g.ms.find(k=>r5(now[k])<backTo(PL.lo,g.base[k]));return m?volFixes(PL.days,PL.wk,m,backTo(PL.lo,g.base[m]),g.name,g.di):[];}
function plFix(i){const x=plFixes()[i];if(!x)return;plEdit(()=>{if(x.t==='sets')PL.days[x.d].ex[x.j].sets+=x.n;else PL.days[x.d].ex.push({name:x.name,sets:x.n});});}
function fixBtn(x,fn){return `<button class="chip sm" onclick="${fn}">${ic('plus')} ${x.t==='sets'?`${plural(x.n,'set')} on ${esc(x.name)}`:`${esc(x.name)}, ${plural(x.n,'set')}`}</button>`;}
function plGuard(){const g=PL&&PL.vg;if(!g)return '';const now=planVol(PL.days,PL.wk);
  if(!g.low)return `<div class="vg quiet" role="status">${ic('check')}<span>${g.ms.slice(0,2).map(m=>`${muscleName(m)} ${r5(g.base[m])} → ${r5(now[m])}`).join(' · ')} sets a week. Still on target.</span><button class="lnk" onclick="plUndo()">Undo</button></div>`;
  const bad=g.ms.filter(m=>r5(now[m])<PL.lo&&r5(g.base[m])>r5(now[m])),fx=plFixes();
  return `<div class="vg" role="status"><b class="vg-h">${muscleName(bad[0]||g.ms[0])} ${r5(g.base[bad[0]||g.ms[0]])>=PL.lo?`falls under your ${PL.lo} sets a week`:'gets less than before'}</b>${bad.slice(0,2).map(m=>volBar(m,now[m],g.base[m],PL.lo,PL.hi,'sets')).join('')}
    ${fx.length?`<span class="vg-s">Make it up with</span><div class="chiprow">${fx.map((x,i)=>fixBtn(x,`plFix(${i})`)).join('')}</div>`:''}
    <div class="vg-b"><button class="btn" onclick="plUndo()">Undo</button><button class="btn" onclick="plKeep()">Keep it like this</button></div></div>`;}
/* the whole week, one bar per muscle */
function volTable(days,wk,lo,hi){const t=planVol(days,wk),f=planFreq(days,wk);return MUSCLES.map(m=>volBar(m.k,t[m.k]||0,null,lo,hi,f[m.k]?`<em>${timesTxt(f[m.k])}</em>`:`<em>${t[m.k]?'helper only':'not trained'}</em>`)).join('');}
function heavyDays(days){const out=[];days.forEach(d=>{const t={};(d.ex||[]).forEach(e=>addVol(t,e.name,+e.sets||0));Object.entries(t).forEach(([k,v])=>{if(v>SESSION_CAP)out.push(`${muscleName(k)} gets ${r5(v)} sets on ${esc(d.name||'one day')}`);});});return out;}

/* ---------- a session in progress ---------- */
/* where this week is heading: sets done, what is left in this session, and the plan days still to come */
function weekProj(){const t={},ws=weekStart(cur),w=D.workouts[cur];
  Object.keys(D.workouts).forEach(d=>{if(d<ws||d>=shift(ws,7)||d===cur||!sessionHasWork(d))return;D.workouts[d].exercises.forEach(e=>{if(!e.skipped)addVol(t,e.name,doneSets(e).length);});});
  if(w&&isTrainingType(w.type))w.exercises.forEach(e=>{if(!e.skipped)addVol(t,e.name,(e.sets||[]).filter(s=>isDone(s)||(!w.end&&!s.skip)).length);});
  const days=planDays();if(days.length){const daysLeft=6-daysBetween(ws,cur);let left=Math.min(daysLeft,weekTarget(ws)-weekDays(ws).filter(d=>d!==cur&&dayTrained(d)).length-1),i=w?days.findIndex(p=>p.id===w.type):-1;
    if(i<0){const s=suggestedType(cur);i=Math.max(0,days.findIndex(p=>p.id===s))-1;}
    for(let k=1;k<=left;k++)days[(i+k+days.length)%days.length].ex.forEach(e=>addVol(t,e.name,+e.sets||0));}
  return t;}
function volLo(){return +D.plan.lo||10;}
let SG=null;
/* run a change to the session; if it costs a muscle its weekly target, offer ways to make it up. Never for pain. */
function sessEdit(fn,o){o=o||{};const live=cur===todayStr()&&!((D.workouts[cur]||{}).end)&&!['deload','ret','maintain'].includes((D.workouts[cur]||{}).mode);
  const a=live?weekProj():null;fn();if(!live||o.pain){SG=null;return;}
  const g=SG&&SG.d===cur?SG:null,base=g?g.base:a,nm=o.name||(g&&g.name),dr=volDrops(base,weekProj(),volLo(),nm).filter(x=>x.low);
  SG=dr.length?{d:cur,base,ms:dr.map(x=>x.m).slice(0,2),name:o.name||(g&&g.name),eq:o.eq||(g&&g.eq)}:null;}
function sgShort(now,g){g=g||SG;return m=>r5(now[m])<backTo(volLo(),g.base[m]);}
function sgFixes(){if(!SG||SG.d!==cur)return [];const now=weekProj(),m=SG.ms.find(sgShort(now)),w=D.workouts[cur];if(!m||!w)return [];
  const need=Math.max(1,Math.ceil(backTo(volLo(),SG.base[m])-(now[m]||0))),out=[],names=w.exercises.map(e=>e.name);
  w.exercises.forEach((e,i)=>{if(!e.skipped&&setShare((muscleOf(e.name)||{})[m]||0)===1&&e.sets.length<6)out.push({t:'sets',i,name:e.name,n:Math.min(2,need)});});out.splice(1);
  const L=(SG.name&&primaryMuscle(SG.name)===m?pkSwapList(SG.name,names).filter(x=>!SG.eq||!x.e||x.e.eq!==SG.eq).map(x=>x.name):[]).concat(EXCAT.filter(e=>catPrimary(e)===m&&gymOK(e)&&e.t!==2).map(preferName)),seen=new Set(names);
  for(const n of L){if(out.length>=3)break;if(seen.has(n))continue;seen.add(n);out.push({t:'add',name:n,n:Math.max(2,Math.min(3,need))});}
  return out;}
function sgFix(k){const x=sgFixes()[k],w=D.workouts[cur];if(!x||!w)return;const g=SG;
  if(x.t==='sets')for(let j=0;j<x.n;j++)addSetTo(x.i);else{addExercise(x.name);const e=w.exercises[w.exercises.length-1];while(e.sets.length<x.n)addSetTo(w.exercises.length-1);}
  const now=weekProj(),still=g.ms.filter(sgShort(now,g));SG=still.length?g:null;if(!still.length)toast(`${muscleName(g.ms[0])} is back ${r5(now[g.ms[0]])>=volLo()?'on target':'where it was'}`,`${r5(now[g.ms[0]])} sets this week`,'good');refresh();}
function sgHTML(){if(!SG||SG.d!==cur)return '';const now=weekProj(),ms=SG.ms.filter(sgShort(now));if(!ms.length)return '';
  return `<div class="vg in" role="note"><div class="vg-x"><b class="vg-h">This week, if you leave it there</b><button class="iconbtn flat" onclick="SG=null;refresh()" aria-label="Dismiss">${ic('x')}</button></div>${ms.map(m=>volBar(m,now[m],SG.base[m],volLo(),+D.plan.hi||20,'sets')).join('')}
    <span class="vg-s">Make it up now</span><div class="chiprow">${sgFixes().map((x,i)=>fixBtn(x,`sgFix(${i})`)).join('')}</div></div>`;}
/* what one exercise is worth to the week, shown while you decide */
function sessCost(i){const w=D.workouts[cur],e=w.exercises[i],m=primaryMuscle(e.name);if(!m||cur!==todayStr())return '';const a=weekProj(),was=e.skipped;e.skipped=true;const b=weekProj();e.skipped=was;return volBar(m,b[m],a[m],volLo(),+D.plan.hi||20,'sets this week');}
