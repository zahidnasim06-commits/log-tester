/* =====================================================================
   History: the month at a glance, any day in full, journal, search.
   ===================================================================== */
let HSEL=null,J_N=12;
function typeCol(t){const ds=planDays(),i=ds.findIndex(p=>p.id===t);if(i>-1)return plateCol(ds[i].col)||PLAN_COLS[i%PLAN_COLS.length];const o=t?anyDay(t):null;if(o)return plateCol(o.d.col)||PLAN_COLS[o.i%PLAN_COLS.length];let h=0;String(t||'').split('').forEach(c=>{h=(h*31+c.charCodeAt(0))>>>0;});return PLAN_COLS[h%PLAN_COLS.length];}
/* a short code per plan day that never repeats: first letter, else first two letters, else letter + number */
function planLetters(){return memo('planLet',()=>{const out={},used=new Set();planDays().forEach((p,i)=>{const n=String(p.name||'').replace(/[^A-Za-z0-9]/g,'')||'D';
  const f=n[0].toUpperCase(),two=n[1]?f+n[1].toLowerCase():'';let c=!used.has(f)?f:two&&!used.has(two)?two:f+(i+1);used.add(c);out[p.id]=c;});return out;});}
function typeLet(t){const pl=planLetters();if(pl[t])return pl[t];const l=tLabel(t);return l?l[0].toUpperCase():'';}
/* ONE meaning everywhere: a training day = a day with a logged session (at least one set) or marked as trained. */
function trainedDays(){return memo('trDays',()=>{const o=new Set();Object.keys(D.workouts).forEach(d=>{if(DATE_RE.test(d)&&sessionHasWork(d))o.add(d);});Object.keys(D.habits||{}).forEach(d=>{if(DATE_RE.test(d)&&D.habits[d]&&D.habits[d].gym==='y')o.add(d);});return [...o].sort();});}
function trainedIn(a,b){return trainedDays().filter(d=>d>=a&&d<=b).length;}
function dayTrained(d){return sessionHasWork(d)||!!(D.habits[d]&&D.habits[d].gym==='y');}
function dayLogged(d){return hasAny(d)||allSleep()[d]!=null||!!allNutrition()[d]||allSteps()[d]!=null||!!(D.ticks||{})[d]
  ||!!(D.soreness[d]&&Object.values(D.soreness[d]).some(v=>v))||!!(D.measurements[d]&&Object.values(D.measurements[d]).some(v=>v!=null));}
function monthKey(){return calY+'-'+String(calM+1).padStart(2,'0');}
function defaultSel(){const t=todayStr(),mk=monthKey();if(t.startsWith(mk))return t;
  const len=new Date(calY,calM+1,0).getDate();for(let d=len;d>=1;d--){const ds=mk+'-'+String(d).padStart(2,'0');if(dayLogged(ds))return ds;}return mk+'-01';}
function calStep(n){calM+=n;if(calM<0){calM=11;calY--;}if(calM>11){calM=0;calY++;}HSEL=null;refresh();}
function calToday(){const t=todayStr();calY=+t.slice(0,4);calM=+t.slice(5,7)-1;HSEL=t;refresh();}
function hSel(d){openDay(d);}
function hJump(d){openDay(d);}

function vHistory(){
  if(HDAY)return dayPage(HDAY);
  if(!HSEL||!HSEL.startsWith(monthKey()))HSEL=defaultSel();
  return `<header class="hdr"><div><h1>History</h1><div class="sub">${HTAB==='journal'?'Your pages, newest first':"Every day you've logged"}</div></div>
    <div class="acts"><button class="iconbtn" onclick="openChanges()" aria-label="Recent changes, restore">${ic('history')}</button><button class="iconbtn" onclick="openSearch()" aria-label="Search workouts and journal">${ic('search')}</button></div></header>
  <nav class="seg sticky" aria-label="History sections"><button class="${HTAB==='cal'?'on':''}" onclick="HTAB='cal';window.scrollTo(0,0);renderView(true)" aria-pressed="${HTAB==='cal'}">Calendar</button><button class="${HTAB==='journal'?'on':''}" onclick="HTAB='journal';window.scrollTo(0,0);renderView(true)" aria-pressed="${HTAB==='journal'}">Journal</button></nav>
  ${tipHTML('history')}${HTAB==='journal'?vJournal():calCard()+monthExtras()}`;
}
function setsLine(e){const ds=doneSets(e);if(!ds.length)return 'No sets logged';const g=[];
  ds.forEach(s=>{const w=s.weight===''||s.weight==null||isNaN(+s.weight)?null:kg(+s.weight);const last=g[g.length-1];if(last&&last.w===w)last.r.push(s.reps);else g.push({w,r:[s.reps]});});
  return g.map(x=>x.w!=null?`${x.w} ${U()} × ${x.r.join(', ')}`:`${x.r.join(', ')} reps`).join(' · ');}
function dayLine(icn,c,html){return `<div class="dl" style="--c:${c}"><span class="qi">${ic(icn)}</span><div style="flex:1;min-width:0">${html}</div></div>`;}
function dayCard(d){
  const w=D.workouts[d],tr=sessionHasWork(d),lines=[];let sess='';
  if(tr){const st=sessionStats(d),pbs=sessionPBs(d),mins=w.start&&w.end&&w.end>w.start?Math.round((w.end-w.start)/60000):null,gs=(D.gymScore[d]||{}).score;
    sess=`<div class="dsess" style="--c:${typeCol(w.type)}"><div class="row" style="flex-wrap:wrap;gap:8px"><span class="tag" style="background:color-mix(in srgb,var(--c) 22%,transparent);color:var(--c)">${esc(tLabel(w.type)||w.type)}</span>
      <span class="muted small">${plural(st.sets,'set')} · ${kgn(st.vol)} ${U()}${mins&&mins<300?' · '+mins+' min':''}${gs!=null?' · rated '+gs+'/100':''}</span></div>
      ${pbs.length?`<div class="factors">${pbs.map(p=>`<span class="tag pbt">${ic('trophy')} ${esc(p.exercise)} ${kg(p.weight)} ${U()}</span>`).join('')}</div>`:''}
      <div class="dex-list">${(w.exercises||[]).filter(e=>e.skipped||doneSets(e).length).map(e=>`<div class="dex"><b>${esc(e.name)}</b><span>${e.skipped?'Skipped'+(e.skipTag?' · '+esc(e.skipTag):'')+(e.reason?' · '+esc(e.reason):''):setsLine(e)}</span></div>`).join('')}
      ${(()=>{const n=(w.exercises||[]).filter(e=>!e.skipped&&!doneSets(e).length).length;return n?`<div class="dex"><span>${plural(n,'more exercise')} planned but not done</span></div>`:'';})()}</div></div>`;}
  else if(w&&isTrainingType(w.type))sess=dayLine('dumbbell',typeCol(w.type),`<b>${esc(tLabel(w.type)||w.type)}</b><div class="muted small">Started, but no sets were logged</div>`);
  else if(w&&w.type==='missed')sess=dayLine('cross','var(--red)',`<b>Missed session</b>${w.reason?`<div class="muted small">${esc(w.reason)}</div>`:''}`);
  else if(w&&w.type==='rest')sess=dayLine('bed','var(--tx2)','<b>Rest day</b>');
  else if(D.habits[d]&&D.habits[d].gym==='y')sess=dayLine('dumbbell','var(--violet)','<b>Gym</b><div class="muted small">Ticked off, no sets recorded</div>');
  const sl=allSleep()[d],n=allNutrition()[d],stp=allSteps()[d],mood=D.dailyScore[d],sore=D.soreness[d],ms=D.measurements[d],st=D.study[d],bk=D.books[d],hy=D.hygiene[d],jr=D.journal[d];
  if(sl!=null)lines.push(dayLine('moon','var(--violet)',`<b>${fmtH(sl)}</b> sleep`));
  if(n&&(n[0]||n[1]))lines.push(dayLine('food','var(--pink)',[n[0]?`<b>${Math.round(n[0]).toLocaleString('en-GB')}</b> kcal`:'',n[1]?`<b>${Math.round(n[1])} g</b> protein`:'',n[2]?`${Math.round(n[2])} g carbs`:'',n[3]?`${Math.round(n[3])} g fat`:''].filter(Boolean).join(' · ')));
  if(stp!=null)lines.push(dayLine('steps','var(--blue)',`<b>${(+stp).toLocaleString('en-GB')}</b> steps`));
  if(tickOn('creatine',d))lines.push(dayLine('pill','var(--green)','Creatine taken'));
  if(D.weight[d]!==undefined)lines.push(dayLine('scale','#C3CBD8',hideW()?`Weighed in <button class="private" onclick="revealWeight(event)" aria-label="Weight hidden. Tap to show for 30 seconds.">${ic('eyeoff')} Hidden</button>`:`Weighed in at <b>${kg(D.weight[d])} ${U()}</b>`));
  if(sore&&Object.values(sore).some(v=>v))lines.push(dayLine('body','var(--red)','Sore: '+Object.entries(sore).filter(([,v])=>v).map(([k,v])=>`${esc(k)} (${SORE_LVL[v]?SORE_LVL[v].toLowerCase():v})`).join(', ')));
  if(ms&&Object.values(ms).some(v=>v!=null))lines.push(dayLine('ruler','var(--teal)',MEAS_FIELDS.filter(([k])=>ms[k]!=null).map(([k,l])=>`${l.replace(' (cm)','')} <b>${ms[k]}</b>`).join(' · ')+' cm'));
  if(st&&st.some(x=>x.subject||x.minutes))lines.push(dayLine('cap','var(--blue)',st.filter(x=>x.subject||x.minutes).map(x=>`<b>${esc(x.subject||'Study')}</b>${x.minutes?' '+x.minutes+' min':''}`).join(' · ')));
  if(bk&&bk.some(x=>x.title||x.pages))lines.push(dayLine('book','var(--amber)',bk.filter(x=>x.title||x.pages).map(bkDayLine).join('<br>')));
  if(jr)lines.push(`<button class="jcard has" style="--c:${jAccent(d)};margin-top:12px" onclick="openJournal('${d}')"><div class="jk">${ic('journal')} Journal</div>${jHead(d)}<div class="jt">${esc(jr)}</div></button>`);
  const term=termFor(d),isT=d===todayStr(),empty=!sess&&!lines.length;
  return `<section class="card dayd" id="dayd"><div class="row" style="align-items:flex-start;margin-bottom:6px"><div class="grow"><div style="font-family:var(--f-display);font-weight:800;font-size:21px">${isT?'Today':longDate(d)}</div>
      <div class="muted small">${isT?longDate(d):d.slice(0,4)}${term?' · '+esc(term.label):''}</div></div>
      <button class="btn sm" onclick="editDay('${d}')">${ic('edit')} ${empty?'Add':'Edit'}</button></div>
    ${sess}${lines.join('')}
    ${empty?emptyState('cal',d>todayStr()?'Not here yet':'A blank day',d===todayStr()?'Nothing logged yet today.':'Nothing was logged on this day.','Add something',`editDay('${d}')`):''}</section>`;
}
