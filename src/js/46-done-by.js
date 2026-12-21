/* =====================================================================
   T2.20 Done by: how long the session has left at your own pace,
   and a way out when you're running late.
   ===================================================================== */
function paceMin(){return memo('pace',()=>{const ds=Object.keys(D.workouts).filter(d=>d<todayStr()&&sessionHasWork(d)).sort().slice(-12),v=[];
  ds.forEach(d=>{const w=D.workouts[d];if(!w.start||!w.end)return;const n=w.exercises.reduce((a,e)=>a+(e.skipped?0:doneSets(e).length),0);const m=(w.end-w.start)/60000;if(n>=4&&m>8&&m<240)v.push(m/n);});
  if(v.length<2)return 2.6;v.sort((a,b)=>a-b);return Math.max(1.5,Math.min(5,v[Math.floor(v.length/2)]));});}
function usualMins(){return memo('usualMins',()=>{const ds=Object.keys(D.workouts).filter(d=>d<todayStr()&&sessionHasWork(d)).sort().slice(-12),v=[];
  ds.forEach(d=>{const w=D.workouts[d];if(w.start&&w.end){const m=(w.end-w.start)/60000;if(m>8&&m<240)v.push(m);}});if(v.length<3)return null;v.sort((a,b)=>a-b);return v[Math.floor(v.length/2)];});}
function hhmm(ms){const t=new Date(ms),h=t.getHours(),m=t.getMinutes();return String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');}
function etaInfo(){const w=D.workouts[cur];if(!w||!isTrainingType(w.type)||w.end||cur!==todayStr())return null;
  const left=w.exercises.reduce((a,e)=>a+(e.skipped?0:e.sets.filter(s=>!isDone(s)&&!s.skip).length+(e.warmup&&!isDone(e.warmup)?0:0)),0),p=paceMin();
  const now=Date.now(),start=w.start||now,el=(now-start)/60000,rem=left*p;return {left,rem,el,doneBy:now+rem*60000,total:el+rem};}
function etaHTML(){const x=etaInfo();if(!x)return '';if(!x.left)return `<div class="eta">All sets logged · <b>finish when ready</b></div>`;
  return `<div class="eta">About <b>${Math.max(1,Math.round(x.rem))} min</b> left · done by <b>${hhmm(x.doneBy)}</b></div>`;}
function lateHTML(){const x=etaInfo(),u=usualMins();if(!x||!x.left||!u||x.el<u+10)return '';const w=D.workouts[cur];
  const cand=w.exercises.map((e,i)=>({e,i})).filter(o=>!o.e.skipped&&!doneSets(o.e).length);if(!cand.length)return '';
  const last=cand[cand.length-1],cut=last.e.sets.length*paceMin(),by=hhmm(x.doneBy-cut*60000);
  return `<div class="late" role="note"><p><b>Running ${Math.round(x.el-u)} min over your usual.</b> Want to finish sooner?</p><div class="row">
    <button class="btn sm" onclick="sk(${last.i},true);toast('Dropped for today',${esc(JSON.stringify(last.e.name))})">Drop ${esc(last.e.name)} · done by ${by}</button>${!w.short&&cand.length>1?'<button class="btn sm" onclick="rebuildSession(true)">Switch to short version</button>':''}</div></div>`;}
/* keep the clock honest while a session runs */
setInterval(()=>{if(document.hidden||tab!=='train')return;const el=document.querySelector('.eta');if(!el)return;const n=etaHTML();if(n){const t=document.createElement('div');t.innerHTML=n;if(t.firstChild&&t.firstChild.innerHTML!==el.innerHTML)el.innerHTML=t.firstChild.innerHTML;}},30000);
