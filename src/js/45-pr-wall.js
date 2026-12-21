/* =====================================================================
   T2.19 PR wall, fixing wrong PRs, and a typo check on old sets.
   A wrong set can be edited, kept but not counted, or deleted.
   ===================================================================== */
function allPRs(){return memo('allPRs',()=>{const out=[];Object.keys(exerciseCounts()).forEach(n=>{const t=prTimeline(n);Object.keys(t).forEach(d=>{const p=t[d];out.push(Object.assign({},p,{name:n,d}));});});
  return out.sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:b.e1-a.e1);});}
/* find the actual set behind a PR */
function findSet(d,name,w,r){const W=D.workouts[d];if(!W)return null;for(let i=0;i<(W.exercises||[]).length;i++){const e=W.exercises[i];if(e.name!==name||e.skipped)continue;
  for(let j=0;j<(e.sets||[]).length;j++){const s=e.sets[j];if(isDone(s)&&+s.weight===+w&&+s.reps===+r)return {d,i,j,e,s};}}return null;}
/* sets far beyond everything else you've done on that lift */
function typoSets(){return memo('typos',()=>{const by={};Object.keys(D.workouts).filter(d=>DATE_RE.test(d)).forEach(d=>{(D.workouts[d].exercises||[]).forEach((e,i)=>{if(e.skipped)return;(e.sets||[]).forEach((s,j)=>{
    if(!isDone(s)||s.checked||s.xpr||!(+s.weight>0))return;(by[e.name]=by[e.name]||[]).push({d,i,j,name:e.name,w:+s.weight,r:+s.reps,e1:e1rm(+s.weight,+s.reps)});});});});
  const out=[];Object.keys(by).forEach(n=>{const L=by[n],days=[...new Set(L.map(x=>x.d))];if(days.length<4)return;
    const tops=days.map(d=>Math.max(...L.filter(x=>x.d===d).map(x=>x.w))).sort((a,b)=>a-b),med=tops[Math.floor(tops.length/2)];
    L.forEach(x=>{const others=L.filter(y=>y.d!==x.d),bestE=Math.max(...others.map(y=>y.e1));if(x.w>med*1.6&&x.e1>bestE*1.3)out.push(Object.assign({usual:med},x));});});
  return out.sort((a,b)=>b.w/b.usual-a.w/a.usual);});}
let PRW={f:'all'},PRF=null;
function openPRWall(){PRW={f:'all'};const r=()=>sheetPRWall();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function prwF(f){PRW.f=f;renderSheet();}
const PLATE_MS=[[60,'1-plate'],[100,'2-plate'],[140,'3-plate'],[180,'4-plate'],[220,'5-plate']];
function sheetPRWall(){const all=allPRs(),y=todayStr().slice(0,4),thisY=all.filter(p=>p.d.slice(0,4)===y).length,byM={};all.forEach(p=>{const k=p.d.slice(0,7);byM[k]=(byM[k]||0)+1;});
  const bm=Object.keys(byM).sort((a,b)=>byM[b]-byM[a])[0],lifts=[...new Set(all.map(p=>p.name))].slice(0,10);
  let L=all;if(PRW.f==='heavy')L=all.filter(p=>p.type==='heavy');else if(PRW.f==='reps')L=all.filter(p=>p.type!=='heavy');else if(PRW.f!=='all')L=all.filter(p=>p.name===PRW.f);
  /* milestones: count from the oldest */
  const chron=all.slice().reverse(),ms={},seenPl={};chron.forEach((p,k)=>{const n=k+1;if([10,25,50,100,150,200,300,500].includes(n))(ms[p.d+'|'+p.name]=ms[p.d+'|'+p.name]||[]).push(`Your ${n}${n%10===1&&n!==11?'st':'th'} PR`);
    if(p.type==='heavy'&&isBarbell(p.name)){PLATE_MS.forEach(([kgv,lab])=>{const key=rankKey(p.name)||p.name;if(p.weight>=kgv&&p.prev<kgv&&!seenPl[key+kgv]){seenPl[key+kgv]=1;(ms[p.d+'|'+p.name]=ms[p.d+'|'+p.name]||[]).push(`First ${lab} ${p.name.toLowerCase()}`);}});}});
  const T=typoSets();
  const typo=T.length?`<div class="prw-typo" role="note"><h4>${T.length===1?'1 set looks like a typo':T.length+' sets look like typos'}</h4>${T.slice(0,5).map((x,k)=>`<div class="tr"><span><b>${esc(x.name)}</b> ${kg(x.w)} ${U()} × ${x.r}<i>${nice(x.d).a} ${x.d.slice(0,4)} · your usual top set is about ${kg(x.usual)} ${U()}</i></span>
      <button class="btn sm" onclick="prFixOpen(${esc(JSON.stringify({d:x.d,name:x.name,w:x.w,r:x.r}))})">Fix</button><button class="btn sm" onclick="typoOK(${k})">It's right</button></div>`).join('')}</div>`:'';
  return {title:'PR wall',noFocus:true,body:`${typo}<div class="prw-head"><div><b>${all.length}</b><span>PRs ever</span></div><div><b>${thisY}</b><span>this year</span></div><div><b>${bm?MON[+bm.slice(5,7)-1]:'–'}</b><span>${bm?'best month ('+byM[bm]+')':'best month'}</span></div></div>
    <div class="chiprow prw-f">${[['all','All'],['heavy','Heaviest'],['reps','Reps and max']].concat(lifts.map(n=>[n,n])).map(([k,l])=>`<button class="chip${PRW.f===k?' on':''}" aria-pressed="${PRW.f===k}" onclick='prwF(${esc(JSON.stringify(k))})'>${esc(l)}</button>`).join('')}</div>
    ${L.length?L.slice(0,150).map(p=>{const m=ms[p.d+'|'+p.name],gain=p.type==='heavy'&&p.prev>0?'+'+kg(Math.round((p.weight-p.prev)*100)/100)+' '+U():p.type==='reps'?'+'+(p.reps-p.prevReps)+' reps':p.prevE1>0?'+'+kg(Math.round((p.e1-p.prevE1)*10)/10)+' max':'';
      return `${m&&PRW.f==='all'?m.map(t=>`<div class="prw-ms">${ic('trophy')}<b>${esc(t)}</b>${p.type==='heavy'&&isBarbell(p.name)?`<span class="pdots">${plateDots(p.weight)}</span>`:''}</div>`).join(''):''}
      <button class="prw-row" onclick="prFixOpen(${esc(JSON.stringify({d:p.d,name:p.name,w:p.weight,r:p.reps,gain}))})"><span><b>${esc(p.name)}</b><span class="s" style="display:block">${PR_SHORT[p.type]} · ${nice(p.d).a} ${p.d.slice(0,4)}</span></span><span><span class="w" style="display:block">${kg(p.weight)} ${U()} × ${p.reps}</span>${gain?`<span class="g" style="display:block">${gain}</span>`:''}</span></button>`;}).join(''):'<p class="mquiet">No PRs here yet. They start counting from your second session of a lift.</p>'}${xprHTML()}`};}
function xprList(){const out=[];Object.keys(D.workouts).forEach(d=>{(D.workouts[d].exercises||[]).forEach(e=>{(e.sets||[]).forEach(s=>{if(s.xpr)out.push({d,name:e.name,w:+s.weight,r:+s.reps});});});});return out.sort((a,b)=>a.d<b.d?1:-1);}
function xprHTML(){const L=xprList();if(!L.length)return '';return `<div class="lab" style="margin:20px 0 4px">Not counted (${L.length})</div>${L.map((x,k)=>`<div class="prw-row" style="cursor:default"><span><b>${esc(x.name)}</b><span class="s" style="display:block">${nice(x.d).a} ${x.d.slice(0,4)}</span></span><span style="display:flex;align-items:center;gap:8px"><span class="w">${kg(x.w)} × ${x.r}</span><button class="btn sm" onclick="xprBack(${k})">Count it</button></span></div>`).join('')}`;}
function xprBack(k){const x=xprList()[k];if(!x)return;const W=D.workouts[x.d];(W.exercises||[]).forEach(e=>{if(e.name!==x.name)return;(e.sets||[]).forEach(s=>{if(s.xpr&&+s.weight===x.w&&+s.reps===x.r){delete s.xpr;delete s.unsure;s.checked=true;}});});prRecalc();save();renderSheet();}
function typoOK(k){const x=typoSets()[k];if(!x)return;const W=D.workouts[x.d],s=W&&W.exercises[x.i]&&W.exercises[x.i].sets[x.j];if(s){s.checked=true;save();}renderSheet();}
/* ---------- fixing one PR ---------- */
function prFixOpen(o){PRF=Object.assign({mode:null},o);const f=findSet(o.d,o.name,o.w,o.r);PRF.ok=!!f;PRF.ew=String(kg(o.w)).replace(/,/g,'');PRF.er=String(o.r);
  const r=()=>sheetPRFix();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function sheetPRFix(){const o=PRF;if(!o)return null;const back=SH&&SH.render===sheetPRWall?null:null;
  if(o.mode==='edit')return {title:'Edit the set',noFocus:true,back:"PRF.mode=null;renderSheet()",body:`<p class="muted" style="margin-top:0">${esc(o.name)} · ${nice(o.d).a} ${o.d.slice(0,4)}</p>
    <div class="prf-in"><div class="field"><label for="pfw">Weight (${U()})</label><input id="pfw" class="inp" inputmode="decimal" value="${esc(o.ew)}" oninput="PRF.ew=this.value"></div><div class="field"><label for="pfr">Reps</label><input id="pfr" class="inp" inputmode="numeric" value="${esc(o.er)}" oninput="PRF.er=this.value"></div></div>`,
    foot:`<button class="btn pri block" onclick="prFixSave()">${ic('check')} Save</button>`};
  return {title:'This PR',noFocus:true,back:'openPRWall()',body:`<div class="muted">${esc(o.name)} · ${nice(o.d).a} ${o.d.slice(0,4)}</div><div class="prf-big">${kg(o.w)} ${U()} × ${o.r}</div>${o.gain?`<div style="color:#7FDC9C;font-weight:700">${esc(o.gain)} on the old best</div>`:''}
    <div class="list" style="margin-top:14px"><button class="li" style="--c:var(--blue)" onclick="openDay('${o.d}');closeSheet(true)"><span class="qi">${ic('calendar')}</span><span class="lt"><b>Open that day</b></span></button></div>
    <div class="lab" style="margin:18px 0 6px">Not right?</div>
    ${o.ok?`<div class="list"><button class="li" style="--c:var(--tx2)" onclick="PRF.mode='edit';renderSheet()"><span class="qi">${ic('edit')}</span><span class="lt"><b>Edit the set</b><span>Fix a typo in the weight or reps</span></span></button>
      <button class="li" style="--c:var(--yellow)" onclick="prExclude()"><span class="qi">${ic('eyeoff')}</span><span class="lt"><b>Not a real PR</b><span>Keeps the set, stops it counting for PRs, ranks and your max</span></span></button>
      <button class="li hold" style="--c:var(--red)" data-hold="prDelete()" aria-label="Hold to delete the set"><span class="qi">${ic('trash')}</span><span class="lt"><b>Hold to delete the set</b><span>Removes it from that day</span></span></button></div>`:'<p class="muted small">This set has changed since, so there is nothing to fix here.</p>'}`};}
function prRecalc(){_MEMO.clear&&_MEMO.clear();DATA_V++;}
function prFixSave(){const o=PRF,f=findSet(o.d,o.name,o.w,o.r);if(!f){toast('Not saved','That set has changed.','bad');return;}
  let w=parseFloat(String(o.ew).replace(',','.')),r=parseInt(o.er,10);if(!(w>=0)||!(r>=1)){toast('Check the numbers','Weight and reps need to be numbers.','bad');return;}
  if(isLb())w=Math.round(w/2.20462*100)/100;snapUndo('Set');f.s.weight=w;f.s.reps=r;f.s.checked=true;delete f.s.unsure;delete f.s.xpr;prRecalc();save();toast('Set fixed',`${o.name}: ${kg(w)} ${U()} × ${r}`,'good');openPRWall();}
function prExclude(){const o=PRF,f=findSet(o.d,o.name,o.w,o.r);if(!f)return;(D.workouts[o.d].exercises||[]).forEach(e=>{if(e.name!==o.name)return;(e.sets||[]).forEach(s=>{if(isDone(s)&&+s.weight===+o.w&&+s.reps===+o.r){s.unsure=true;s.xpr=true;}});});prRecalc();save();toast('No longer counts as a PR',`${o.name} ${kg(o.w)} × ${o.r}. Bring it back at the bottom of the PR wall.`);openPRWall();}
function prDelete(){const o=PRF,f=findSet(o.d,o.name,o.w,o.r);if(!f)return;snapUndo('Set');f.e.sets.splice(f.j,1);prRecalc();save();if(findSet(o.d,o.name,o.w,o.r))toast('Set deleted',`Another ${kg(o.w)} × ${o.r} that day still counts`);openPRWall();}
function prwBtn(){const n=typoSets().length;return `<button class="prw-btn" onclick="openPRWall()">${ic('trophy')} PR wall${n?' ·  check '+n:''}</button>`;}
function prFixBtn(v){return `<button class="btn ghost block" style="margin-top:8px" onclick='prFixOpen(${esc(JSON.stringify({d:v.d,name:v.name,w:v.w,r:v.reps||0}))})'>Not right? Fix this PR</button>`;}
