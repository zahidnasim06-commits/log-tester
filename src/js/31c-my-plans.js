/* =====================================================================
   My plans: keep several, run one. D.plan is the one in use, D.plans the
   others. Sessions, PRs and ranks belong to you, not to a plan.
   ===================================================================== */
function savedPlans(){return (D&&Array.isArray(D.plans))?D.plans:[];}
function allPlans(){return (planDays().length?[D.plan]:[]).concat(savedPlans());}
function planById(id){return allPlans().find(p=>p.pid===id)||null;}
/* any day of any plan, so old sessions keep their name and colour after a switch */
function anyDay(id){for(const p of allPlans()){const i=p.days.findIndex(d=>d.id===id);if(i>-1)return {p,d:p.days[i],i};}return null;}
function planAuto(days){const n=[...new Set((days||[]).map(d=>String(d.name||'').replace(/ [A-F]$/,'').trim()).filter(Boolean))];return n.slice(0,3).join(' / ').slice(0,32)||'My plan';}
function planName(p){return p.name||planAuto(p.days);}
function planWk(p){return p===D.plan?(P().weeklyTarget||4):(+p.wk||P().weeklyTarget||4);}
function planRuns(p){const ids=new Set(p.days.map(d=>d.id));return Object.keys(D.workouts).filter(d=>ids.has(D.workouts[d].type)&&sessionHasWork(d)).sort();}
function planWeek(p){const s=p.since||planRuns(p)[0];return s?Math.max(1,Math.floor(daysBetween(s,todayStr())/7)+1):0;}
function planMus(p){const m={};p.days.forEach(d=>Object.entries(dayMuscles(d)).forEach(([k,f])=>{m[k]=Math.max(m[k]||0,f);}));return m;}
function planHit(p){const t=planVol(p.days,planWk(p)),lo=+p.lo||10,big=['chest','shoulders','back','lats','biceps','triceps','quads','hamstrings','glutes','calves'];return {n:big.filter(k=>(t[k]||0)>=lo).length,of:big.length};}
function planDots(p){return `<span class="mp-days">${p.days.map((d,i)=>`<i style="--c:${plateCol(d.col)||PLAN_COLS[i%PLAN_COLS.length]}">${esc(d.name)}</i>`).join('')}</span>`;}

let MP=null;
function openPlans(){MP={};const r=()=>sheetPlans();if(DR)drClose();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function planCard(p){const on=p===D.plan,w=planWeek(p),n=planRuns(p).length,h=planHit(p),more=MP.more===p.pid;
  return `<section class="mp${on?' on':''}" data-k="mp-${p.pid}"><div class="mp-top"><div class="mp-tx">${on?`<span class="mp-on">${ic('check')} In use${w?' · week '+w:''}</span>`:''}<h3>${esc(planName(p))}</h3>
      <p>${planWk(p)} days a week · ${plural(n,'session')} done</p>${planDots(p)}<p>${h.n===h.of?'Every main muscle on target':`${h.n} of ${h.of} main muscles on target`}</p></div>${miniBody(planMus(p),'#fff')}</div>
    <div class="mp-b">${on?`<button class="btn" onclick="planEdit('${p.pid}')">${ic('edit')} Edit</button>`:`<button class="btn pri" onclick="planAsk('${p.pid}')">${ic('swap')} Switch to this</button>`}
      <button class="iconbtn" onclick="MP.more=${more?'null':`'${p.pid}'`};renderSheet()" aria-expanded="${more}" aria-label="More for ${esc(planName(p))}">${ic('more')}</button></div>
    ${more?`<div class="chiprow mp-m">${on?'':`<button class="chip" onclick="planEdit('${p.pid}')">${ic('edit')} Edit</button>`}<button class="chip" onclick="planCopy('${p.pid}')">${ic('copy')} Copy</button>${on?'<p class="muted small" style="margin:0">To delete this one, switch to another plan first.</p>':`<button class="chip hold" style="color:var(--red)" data-hold="planDelete('${p.pid}')" aria-label="Hold to delete ${esc(planName(p))}">${ic('trash')} Hold to delete</button>`}</div>`:''}</section>`;}
function sheetPlans(){if(!MP)MP={};planIds();const L=allPlans();
  return {title:'My plans',noFocus:true,body:`${L.length?`<p class="muted" style="margin-top:0">Run one at a time, keep the rest. Your history, PRs and ranks carry across all of them.</p>`:'<p class="muted" style="margin-top:0">No plans yet. Make your first one.</p>'}
    ${L.map(planCard).join('')}`,foot:`<button class="btn pri block" onclick="planNew()">${ic('plus')} New plan</button>`};}
function planIds(){let ch=false;allPlans().forEach(p=>{if(!p.pid){p.pid='q'+uid();ch=true;}});if(ch)quietSave();}
function planNew(){PL=plFresh(null,true);swapSheet(sheetPlan,{noFocus:true});}
function planEdit(id){const p=planById(id);if(!p)return;if(!(PL&&PL.dirty&&PL.pid===id))PL=plFresh(p);PL.home=true;if(SH)swapSheet(sheetPlan,{noFocus:true});else openSheet(sheetPlan,{noFocus:true});}
function planCopy(id){const p=planById(id);if(!p)return;const c=JSON.parse(JSON.stringify(p));c.pid='q'+uid();c.name=(planName(p)+' copy').slice(0,32);c.wk=planWk(p);delete c.since;c.days.forEach(d=>{d.id='p'+uid();});D.plans=[c].concat(savedPlans());MP={};save();renderSheet();toast('Copied',planName(c),'good');}
function planDelete(id){const p=savedPlans().find(x=>x.pid===id);if(!p)return;histCommit();HIST_LABEL='Plan deleted';D.plans=savedPlans().filter(x=>x!==p);MP={};save();histCommit();renderSheet();refresh();toast('Plan deleted','Settings > Your data > Restore last change brings it back.');}

/* ---------- switching: see what changes, then one tap ---------- */
function planAsk(id){MP=Object.assign(MP||{},{ask:id});const r=()=>sheetSwitch();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function sheetSwitch(){const p=planById(MP&&MP.ask);if(!p)return sheetPlans();const has=planDays().length>0,o=D.plan,a=has?planVol(o.days,planWk(o)):{},b=planVol(p.days,planWk(p)),lo=+p.lo||10;
  const ch=MUSCLES.map(m=>({m:m.k,a:r5(a[m.k]),b:r5(b[m.k])})).filter(x=>Math.abs(x.a-x.b)>=2).sort((x,y)=>Math.abs(y.a-y.b)-Math.abs(x.a-x.b)).slice(0,5);
  const wk=has?planWeek(o):0,early=has&&wk>0&&wk<5&&planRuns(o).length>0,runs=planRuns(p),days=p.days,k=runs.length?days.findIndex(d=>d.id===D.workouts[runs[runs.length-1]].type):-1,nx=days[(k+1)%days.length];
  const row=(l,x,y)=>`<div class="sw-r"><span>${l}</span><b>${has&&x!==''&&String(x)!==String(y)?`<em>${x}</em>`:''}${y}</b></div>`;
  return {title:`Switch to ${esc(planName(p))}?`,noFocus:true,back:"MP.ask=null;openPlans()",body:`
    ${early?`<p class="sw-early">${ic('info')}<span>You are in week ${wk} of ${esc(planName(o))}. Plans need a few weeks before you can tell if they work, so only switch if you mean to.</span></p>`:''}
    <div class="sw">${row('Days a week',has?planWk(o):'',planWk(p))}${row('Sessions',has?o.days.map(d=>esc(d.name)).join(', '):'',days.map(d=>esc(d.name)).join(', '))}${row('Up next','',esc(nx?nx.name:''))}</div>
    ${has&&ch.length?`<div class="lab" style="margin:18px 0 2px">What changes most, sets a week</div>${ch.map(x=>volBar(x.m,x.b,x.a,lo,+p.hi||20,'')).join('')}`:''}
    <p class="muted small" style="margin-top:14px">${has?`${esc(planName(o))} stays in My plans, ready to pick up where you left it. `:''}History, PRs and ranks don't change.${D.workouts[cur]&&isTrainingType(D.workouts[cur].type)&&!D.workouts[cur].end?" Today's session stays as it is.":''}</p>`,
    foot:`<button class="btn" onclick="MP.ask=null;openPlans()">${MP.fresh?'Keep for later':'Not now'}</button><button class="btn pri" onclick="planUse('${p.pid}')">Switch</button>`};}
function planUse(id){const p=savedPlans().find(x=>x.pid===id);if(!p)return;histCommit();HIST_LABEL='Plan switched';
  const o=D.plan;o.wk=planWk(o);if(!o.pid)o.pid='q'+uid();delete o.since;
  D.plans=(o.days.length?[o]:[]).concat(savedPlans().filter(x=>x!==p));p.since=todayStr();D.plan=p;D.prefs=Object.assign({},D.prefs||{},{weeklyTarget:Math.max(1,Math.min(7,+p.wk||P().weeklyTarget||4))});
  UPNEXT=null;DECK_I.today=0;DECK_I.train=0;MP=null;SG=null;save();histCommit();closeSheet(true);refresh();showUndo('Now on '+planName(p),HIST.length?HIST[HIST.length-1].t:Date.now());}
/* the line on Train that says which plan you are on */
function planLine(){if(!planDays().length)return '';const w=planWeek(D.plan),n=savedPlans().length;
  return `<button class="mp-line" onclick="openPlans()"><span><b>${esc(planName(D.plan))}</b><span>${w?'Week '+w+' · ':''}${P().weeklyTarget||4} days a week</span></span><span class="mp-sw">${ic('swap')} ${n?'Switch':'My plans'}</span></button>`;}
