/* =====================================================================
   Progress: Overview (your week, muscles, insights), Lifts (PB cards,
   strength rank, forecasts, charts), Body (privacy-first weight, food,
   steps, sleep), Year (Wrapped, stats).
   ===================================================================== */
let REVIEW_WS=null,LIFT_SEL='',FC_ALL=false;
const PTABS=[['overview','Overview'],['lifts','Lifts'],['body','Body'],['year','Year']];
function setPTab(t){if(t==='life')t='year';if(t!=='books')BK_DAY=null;PTAB=t;window.scrollTo(0,0);renderView(true);}
function vProgress(){
  if(PTAB==='books')return `<header class="hdr"><div><button class="bk-back" onclick="PTAB='overview';BK_DAY=null;T('today')">${ic('left')} Today</button><h1>Books</h1><div class="sub">Your shelf</div></div></header>${vBooks()}`;
  return `<header class="hdr"><div><h1>Progress</h1><div class="sub">${PTAB==='body'?'Food, steps, sleep and body':PTAB==='lifts'?'Your strength, levels and forecast':PTAB==='year'||PTAB==='life'?'Your year, and everything since day one':PTAB==='books'?'Your shelf':'How your training is going'}</div></div></header>
  <nav class="seg sticky six" aria-label="Progress sections">${PTABS.map(([k,l])=>`<button class="${PTAB===k?'on':''}" onclick="setPTab('${k}')" aria-pressed="${PTAB===k}">${l}</button>`).join('')}</nav>
  ${tipHTML('progress')}${PTAB==='lifts'?vLifts():PTAB==='body'?vBody():PTAB==='year'?vYear():PTAB==='life'?vYear():PTAB==='books'?vBooks():vOverview()}`;
}
function progressPost(){
  {const sg=document.querySelector('.seg.six'),on=sg&&sg.querySelector('button.on');if(on&&sg.scrollWidth>sg.clientWidth)sg.scrollLeft=on.offsetLeft-(sg.clientWidth-on.offsetWidth)/2;}
  if(PTAB==='lifts'){wireHolo();liftChart();}
  if(PTAB==='body')charts();
}
/* ---------- overview ---------- */
function reviewCard(ws,full){
  const r=weekReview(ws);
  const part=r.ws===weekStart(todayStr())&&weekDays(r.ws).filter(d=>d<=todayStr()).length<7,nd=weekDays(r.ws).filter(d=>d<=todayStr()).length;
  const span=part?(nd===1?'Monday':'Mon–'+['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][nd-1])+' last week':'last week';
  const delta=r.volChange==null?'':r.volChange===0?`<span class="tag">Same as ${span}</span>`:`<span class="tag ${r.volChange>0?'good':''}">${r.volChange>0?'+':'−'}${Math.abs(r.volChange)}% vs ${span}</span>`;
  return `<section class="card review"><div class="muted small">${r.label}${r.exam?' · exam week':''}</div><div class="vd">${esc(r.verdict)}</div>
    <div class="stat-grid">
      <div class="sb c" style="--c:var(--papaya)"><div class="n">${r.sessions}<span style="font-size:16px;color:var(--tx2)"> / ${r.target}</span></div><div class="l">training days</div></div>
      <div class="sb c" style="--c:var(--blue)"><div class="n">${kgn(r.vol)}</div><div class="l">${U()} moved</div></div>
      <div class="sb c" style="--c:var(--green)"><div class="n">${r.sets}</div><div class="l">hard sets</div></div>
      <div class="sb c" style="--c:var(--violet)"><div class="n">${r.sleepAvg!=null?fmtH(r.sleepAvg):'—'}</div><div class="l">average sleep</div></div></div>
    <div class="factors" style="margin-top:12px">${delta}${r.streak?`<span class="tag">${r.streak}-week streak</span>`:''}${r.proteinGoal&&r.proteinDays?`<span class="tag ${r.proteinHit/r.proteinDays>=.7?'good':''}">Protein goal ${r.proteinHit} of ${r.proteinDays} days</span>`:''}</div>
    ${r.pbs.length?`<div class="pblist">${r.pbs.slice(0,4).map(p=>`<div class="pbi">${ic('trophy')}<span>${esc(p.exercise)}<em class="prl">${p.label||'PR'}</em></span><b>${kg(p.weight)} ${U()} × ${p.reps}</b></div>`).join('')}</div>`:''}
    ${full&&r.sessions?`<p class="muted small" style="margin:12px 0 0">${r.top?`Most work: <b style="color:var(--tx)">${r.top.n}</b> (${fmtSets(r.top.s)} sets).`:''}${r.untrained.length&&r.untrained.length<8?` Not trained: ${r.untrained.slice(0,4).join(', ')}${r.untrained.length>4?'…':''}.`:''}</p>`:''}
    ${full?`<div class="row" style="margin-top:14px"><button class="btn grow" onclick="shareWeek('${ws}')">${ic('share')} Share</button></div>`:''}</section>`;
}
function openReview(ws){REVIEW_WS=ws;PTAB='overview';T('progress');}
function topInsights(){const keep=trMonth;trMonth=null;try{return _topInsights();}finally{trMonth=keep;}}
function openAllInsights(){openSheet(()=>{const keep=trMonth;trMonth=null;try{return _allInsights();}finally{trMonth=keep;}});}
function _allInsights(){{const c=consistencyScore(),wvw=weekVsWeek(),dow=dowStats(),bw=bestWorstDay(),ach=achievements().filter(a=>!(hideW()&&/range/.test(a.t)));
  return {title:'All stats and patterns',body:`
   <div class="lab">Consistency, last 30 days</div><div class="stat-grid" style="margin:8px 0 16px"><div class="sb"><div class="n">${c.score}</div><div class="l">score out of 100</div></div><div class="sb"><div class="n">${c.freqPct}%</div><div class="l">days logged</div></div></div>
   <div class="lab">This week against last week</div><div class="stat-grid" style="margin:8px 0 16px"><div class="sb"><div class="n">${wvw.thisWk.sessions} / ${wvw.lastWk.sessions}</div><div class="l">training days</div></div><div class="sb"><div class="n">${kgn(wvw.thisWk.vol)}</div><div class="l">${U()} (last week ${kgn(wvw.lastWk.vol)})</div></div></div>
   ${bw?`<div class="lab">Best and worst day</div><div class="list" style="margin-bottom:16px"><div class="li"><span class="lt"><b>Best: ${bw.best.score} on ${nice(bw.best.d).a}</b><span>${esc(bw.best.ctx.join(' · ')||'')}</span></span></div><div class="li"><span class="lt"><b>Worst: ${bw.worst.score} on ${nice(bw.worst.d).a}</b><span>${esc(bw.worst.ctx.join(' · ')||'')}</span></span></div></div>`:''}
   ${dow.some(d=>d.missPct)?`<div class="lab">Missed sessions by day</div><div class="list" style="margin-bottom:16px">${dow.filter(d=>d.missPct).map(d=>`<div class="li" style="min-height:48px"><span class="lt"><b>${d.name}</b></span><span class="muted small">missed ${d.missPct}%</span></div>`).join('')}</div>`:''}
   ${ach.length?`<div class="lab">Milestones</div><div class="list">${ach.map(a=>`<div class="li"><span class="qi" style="--c:var(--papaya)">${ic(a.icon)}</span><span class="lt"><b>${esc(a.t)}</b><span>${esc(a.d)}</span></span></div>`).join('')}</div>`:''}`};}}

/* ---------- lifts ---------- */
function f1Slots(p){return Array.from({length:20},(_,k)=>{const col=Math.floor(k/2),lane=k%2;return `<i class="${k+1===p?'me':''}" style="right:calc(14px + ${(col*9.1+(lane?4.55:0)).toFixed(2)}%);top:${lane?17:3}px"></i>`;}).join('');}
function liftLine(pts,tgt,kind){const W=Math.max(330,pts.length*22+50),H=170,L=34,R=10,T=18,B=26,vs=pts.map(x=>x.v),mn=Math.min(...vs,tgt||Infinity)*.96,mx=Math.max(...vs,tgt||0)*1.03;
  const X=i=>L+(pts.length>1?i/(pts.length-1):.5)*(W-L-R),Y=v=>T+(1-(v-mn)/((mx-mn)||1))*(H-T-B),d=pts.map((x,i)=>`${i?'L':'M'}${X(i).toFixed(1)} ${Y(x.v).toFixed(1)}`).join('');
  const best=Math.max(...vs),bi=vs.lastIndexOf(best);
  return `<svg viewBox="0 0 ${W} ${H}" style="${svgFit(W,H)}" role="img" aria-label="Heaviest set per session">
    ${tgt?`<line x1="${L}" x2="${W-R}" y1="${Y(tgt).toFixed(1)}" y2="${Y(tgt).toFixed(1)}" stroke="#ECECE7" stroke-dasharray="3 4" opacity=".6"/><text x="${W-R}" y="${(Y(tgt)-5).toFixed(1)}" text-anchor="end" font-size="11" fill="#B4B4AE" font-family="Saira, system-ui">${kind==='goal'?'Goal':'Next'} ${kg(tgt)} ${U()}</text>`:''}
    <path d="${d}" fill="none" stroke="var(--papaya)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map((x,i)=>`<circle cx="${X(i).toFixed(1)}" cy="${Y(x.v).toFixed(1)}" r="${i===bi?5:3}" fill="${i===bi?'var(--pb)':'var(--papaya)'}" onclick="tapShow('ce-tap','${x.d}: ${kg(x.v)} ${U()}')"/>`).join('')}
    <text x="0" y="${(Y(best)+4).toFixed(1)}" font-size="11" fill="#B4B4AE" font-family="Saira, system-ui">${kg(best)}</text>
    <text x="${L}" y="${H-6}" font-size="11" fill="#7E7E79" font-family="Saira, system-ui">${nice(pts[0].d).a}</text><text x="${W-R}" y="${H-6}" text-anchor="end" font-size="11" fill="#7E7E79" font-family="Saira, system-ui">${nice(pts[pts.length-1].d).a}</text></svg>`;}
function liftChart(){const el=document.getElementById('ce');if(!el)return;const n=LIFT_SEL;
  const p=[];Object.keys(D.workouts).sort().forEach(d=>{const e=(D.workouts[d].exercises||[]).find(x=>x.name===n);if(!e||e.skipped)return;const ws=prSets(e).map(s=>+s.weight);if(ws.length)p.push({d,v:Math.max(...ws)});});
  const pts=p.slice(-40),lg=D.goals2||{},fc0=forecast(n),tgt=lg.lift===n&&lg.target?+lg.target:(fc0&&fc0.next?+fc0.next:null);
  el.innerHTML=pts.length?liftLine(pts,tgt,lg.lift===n&&lg.target?'goal':'next'):emptyState('chart','Nothing to plot yet','No weighted sets logged for this exercise.');el.scrollLeft=el.scrollWidth;
  const note=document.getElementById('liftNote');const f=forecast(n);if(note)note.textContent=pts.length?`Heaviest set per session, last ${pts.length} sessions.${f&&f.date?` Trend: ~${kg(f.next)} ${U()} 1-rep max around ${partOfMonth(f.date)}.`:''}`:'';}
function openRankInfo(){openSheet(()=>({title:'How strength level works',body:`<p class="muted" style="margin-top:0">Each lift's estimated one-rep best is placed on Strength Level's scale for ${bhFemale()?'women':'men'} of your bodyweight${bhFemale()?'':', or for women if you pick Female in Your goals'}. You see the level you have reached and how far the next one is. The bar fills as you get stronger.</p>
  <div class="list">${['Beginner','Novice','Intermediate','Advanced','Elite'].map((l,k)=>`<div class="li"><span class="lt"><b>${l}</b><span>${['Where everyone starts. You can do the movement well.','A few months of regular training.','A year or two of steady work. A level most people are happy to hold.','Several years of consistent training.','Competitive level. Very few people train for this.'][k]}</span></span></div>`).join('')}</div>
  <p class="muted small">Levels move slowly, and that is normal. The gap to the next one matters more than the label. Your bodyweight is used for the match but never shown. The tables are built from male lifters and stop at ${kg(140)} ${U()} bodyweight, so treat the level as a rough guide. Source: strengthlevel.com.</p>`,foot:`<button class="btn pri" onclick="closeSheet()">Got it</button>`}));}
function liftGoalCard(){const lg=D.goals2||{},ms=milestoneData();const cur2=lg.lift?(ms.find(m=>m.name===lg.lift)||{best:0}):null;
  const pct=lg.lift&&lg.target&&cur2?Math.min(100,Math.round(cur2.best/lg.target*100)):null;const f=lg.lift&&lg.target?forecast(lg.lift,lg.target):null;
  return `<div class="st">Lift goal</div><div class="card"><div class="chiprow">${ms.map((m,k)=>`<button class="chip${lg.lift===m.name?' on':''}" onclick="setLiftGoalLift(milestoneData()[${k}].name)">${m.label}</button>`).join('')}</div>
    ${lg.lift?`<div class="field" style="margin-top:12px"><label for="lg-t">Target (${U()})</label><input id="lg-t" class="inp num" type="number" inputmode="decimal" step="any" value="${lg.target!=null?inU(lg.target):''}" placeholder="e.g. 160" onchange="setLiftGoalNum(this.value)"></div>
      ${pct!=null?`<div class="prog" style="height:12px;margin-top:14px"><i style="width:${pct}%"></i></div><div class="muted small" style="margin-top:6px">${kg(cur2.best)} of ${kg(lg.target)} ${U()} (${pct}%)${f&&f.date?` · on track for ${partOfMonth(f.date)}`:''}</div>`:''}`:'<div class="muted small" style="margin-top:10px">Pick a lift to set a target.</div>'}</div>`;}

/* ---------- body (weight is private by default) ---------- */
function vBody(){
  const ws=Object.keys(D.weight).sort(),curW=ws.length?D.weight[ws[ws.length-1]]:null,g=D.goals||{};
  const lastM=Object.keys(D.measurements||{}).filter(d=>Object.values(D.measurements[d]||{}).some(v=>v!=null)).sort().pop();
  trMonth=null;
  return `
   <div class="st">Body weight<button class="lnk" onclick="${hideW()?'revealWeight()':'REVEAL=false;refresh()'}">${ic(hideW()?'eye':'eyeoff')} ${hideW()?'Show':'Hide'}</button></div>
   <div class="card">${!ws.length?emptyState('chart','No weigh-ins yet','Weigh-ins are private. Log one and your chart starts here.','Log a weigh-in',"openLog('weight')"):hideW()?`<button class="reveal" style="width:100%;min-height:140px;flex-direction:column" onclick="revealWeight()">${ic('eyeoff')}<span>Hidden for privacy. Tap to show for 30 seconds.</span></button>`
     :`${brCtl('weight')}<div data-br="weight">${chartBox('cw')}</div><div class="stat-grid" style="margin-top:12px"><div class="sb"><div class="n">${curW!=null?kg(curW):'—'}</div><div class="l">latest (${U()})</div></div><div class="sb"><div class="n">${ws.length}</div><div class="l">weigh-ins</div></div></div>
       ${weightGoalBlock(curW)}`}</div>
   ${foodBlock()}
   ${stepsBlock()}
   <div class="st">Sleep</div>${brCtl('sleep')}${sleepChart()}
   <div class="st">Measurements</div><div class="card">${lastM?MEAS_FIELDS.map(([k,l])=>{const v=D.measurements[lastM][k];return v!=null?`<div class="grid-row"><div class="gn">${l}</div><div style="font-weight:700">${v}</div></div>`:'';}).join('')+`<div class="muted small" style="margin-top:8px">Last measured ${nice(lastM).a}</div>`:'<div class="hint">No measurements yet. Add them from Today → Log something else.</div>'}</div>`;
}
function weightGoalBlock(curW){const g=D.goals||{};
  const pct=g.start!=null&&g.target!=null&&curW!=null&&g.target!==g.start?Math.max(0,Math.min(100,Math.round((curW-g.start)/(g.target-g.start)*100))):null;
  return `<div class="lab" style="margin-top:16px">Goal</div><div class="chiprow" style="margin-top:6px">${['cut','maintenance','bulk'].map(m=>`<button class="chip${g.mode===m?' on':''}" onclick="setGoalMode('${m}')">${m[0].toUpperCase()+m.slice(1)}</button>`).join('')}</div>
   ${g.mode?`<div class="row" style="margin-top:10px"><div class="field grow"><label for="g-s">Start (${U()})</label><input id="g-s" class="inp num" type="number" inputmode="decimal" step="0.1" value="${g.start!=null?inU(g.start):''}" onchange="setGoalNum('start',this.value)"></div>
     <div class="field grow"><label for="g-t">Goal (${U()})</label><input id="g-t" class="inp num" type="number" inputmode="decimal" step="0.1" value="${g.target!=null?inU(g.target):''}" onchange="setGoalNum('target',this.value)"></div></div>
     ${pct!=null?`<div class="prog" style="height:12px;margin-top:12px"><i style="width:${pct}%"></i></div><div class="muted small" style="margin-top:6px">${pct}% of the way</div>`:''}`:''}`;}
function monthPicker(){const m=trMonth,lab=m?MON[+m.slice(5,7)-1]+' '+m.slice(0,4):'All time';
  const step=d=>{if(!m)return '';const dt=new Date(+m.slice(0,4),+m.slice(5,7)-1+d,1);return dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0');};
  return `<div class="card tight row" style="margin-top:14px"><button class="iconbtn" ${m?'':'disabled style="opacity:.4"'} onclick="trMonth='${step(-1)}';refresh()" aria-label="Previous month">${ic('left')}</button>
    <div class="grow" style="text-align:center;font-weight:700;font-size:17px">${lab}</div>
    <button class="iconbtn" ${!m||m>=todayStr().slice(0,7)?'disabled style="opacity:.4"':''} onclick="trMonth='${step(1)}';refresh()" aria-label="Next month">${ic('right')}</button>
    <button class="chip sm${m?'':' on'}" onclick="${m?'trMonth=null':'trMonth=todayStr().slice(0,7)'};refresh()">${m?'All time':'This month'}</button></div>`;}
let SLEEP_N=7,STEP_N=7;
/* ---------- year ---------- */
function playWrapped(){const s=wrappedStats(YIR_YEAR);if(!s)return;
  if(window.Wrapped&&Wrapped.open){const from=tapRect();Wrapped.open(s,{onShare:()=>shareYear()});growFrom(from,[...document.body.children].pop());}else toast('Year story unavailable','Try again after reloading.');}
