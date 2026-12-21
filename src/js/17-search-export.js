/* =====================================================================
   Search with filters, CSV export, and the monthly recap.
   Body weight only leaves the app when you tick the box for it.
   ===================================================================== */
/* ---------- search ---------- */
let S_F='all';
const S_STOP=new Set(['every','time','times','i','all','the','when','my','at','for','kg','lb','lbs','x','a','an','did','do','show','me','of','on','with','and','reps','rep','sets','set','day','days','session','sessions','lifted','hit']);
const S_FILTERS=[['all','Everything'],['lift','Lifts'],['journal','Journal'],['pb','PB days'],['pain','Pain'],['skip','Skipped']];
function sStem(w){return w.replace(/(ing|ed|es|s)$/,'')||w;}
function sParse(q){const raw=String(q||'').toLowerCase().trim(),toks=raw.split(/[^a-z0-9.]+/).filter(Boolean);let num=null;const words=[];
  toks.forEach(t=>{if(/^\d+(\.\d+)?$/.test(t)){if(num==null)num=+t;}else if(!S_STOP.has(t)&&t.length>1)words.push(sStem(t));});
  return {raw,words,num,byReps:/\d\s*reps?\b/.test(raw)};}
function sHas(text,words){const t=String(text||'').toLowerCase();return words.every(w=>t.includes(w));}
function searchRun(){
  const p=sParse(SEARCH_Q),mood=S_F.startsWith('m:')?S_F.slice(2):null,want=k=>S_F==='all'||S_F===k;
  if(!p.raw&&S_F==='all')return null;
  const out=[],pbs=(S_F==='pb')?pbDays():null;
  if(mood){Object.entries(D.dailyScore||{}).forEach(([d,m])=>{if(m&&m.score!=null&&moodLabel(m.score)===mood&&(!p.words.length||sHas((m.notes||'')+' '+(D.journal[d]||''),p.words)))out.push({d,k:'mood',line:`${mood} day${m.notes?': '+m.notes:''}`});});
    return out.sort((a,b)=>b.d.localeCompare(a.d));}
  if(want('journal')&&p.raw)Object.entries(D.journal||{}).forEach(([d,t])=>{if(t&&(String(t).toLowerCase().includes(p.raw)||(p.words.length&&p.num==null&&sHas(t,p.words))))out.push({d,k:'journal',line:String(t)});});
  if(S_F!=='journal')Object.entries(D.workouts||{}).forEach(([d,w])=>{
    if(S_F==='pb'&&!pbs.has(d))return;
    (w.exercises||[]).forEach(e=>{const name=e.name||'',ds=doneSets(e);
      if(S_F==='skip'){if(e.skipped&&(!p.words.length||sHas(name+' '+(e.skipTag||'')+' '+(e.reason||''),p.words)))out.push({d,k:'skip',line:`${name}: skipped${e.skipTag?' · '+e.skipTag:''}${e.reason?' · '+e.reason:''}`});return;}
      if(S_F==='pain'){if((e.pain||ds.some(s=>s.pain))&&(!p.words.length||sHas(name,p.words)))out.push({d,k:'pain',line:`${name}: pain${e.pain&&e.pain.note?' · '+e.pain.note:''}`});return;}
      if(e.skipped){if(p.words.length&&S_F==='all'&&sHas((e.reason||'')+' '+(e.skipTag||''),p.words))out.push({d,k:'skip',line:`${name}: skipped · ${e.skipTag||''} ${e.reason||''}`});return;}
      if(!p.words.length&&p.num==null&&S_F!=='pb')return;
      if(p.words.length&&!sHas(name,p.words)){if(p.num==null&&e.reason&&sHas(e.reason,p.words))out.push({d,k:'lift',line:`${name} · ${e.reason}`});return;}
      let hit=ds;if(p.num!=null){hit=ds.filter(s=>p.byReps?+s.reps===p.num:Math.abs(toU(+s.weight)-p.num)<0.06);if(!hit.length)return;}
      if(!ds.length)return;
      out.push({d,k:'lift',line:`${name}: ${setsLine(p.num!=null?{sets:hit}:e)}`});});});
  return out.sort((a,b)=>b.d.localeCompare(a.d));
}
function openSearch(){openSheet(()=>({title:'Search',noFocus:true,body:`<div class="search">${ic('search')}<label class="sr-only" for="q-in">Search</label><input id="q-in" class="inp" type="search" enterkeyhint="search" autocomplete="off" placeholder='Try "bench 140" or "exam"' value="${esc(SEARCH_Q)}" oninput="SEARCH_Q=this.value.trim().toLowerCase();searchPaint()"></div>
    <div class="chiprow sfil" id="q-fil">${searchFilters()}</div><div id="q-res" style="margin-top:12px">${searchHTML()}</div>`}),
  {noFocus:true,after:()=>{const i=document.getElementById('q-in');if(i&&!SEARCH_Q)i.focus();}});}
function searchFilters(){return S_FILTERS.map(([k,l])=>`<button class="chip sm${S_F===k?' on':''}" onclick="sFilter('${k}')" aria-pressed="${S_F===k}">${l}</button>`).join('');}
function sFilter(k){S_F=S_F===k?'all':k;const f=document.getElementById('q-fil');if(f)f.innerHTML=searchFilters();searchPaint();}
function hl(text,q){const t=esc(text);const ws=sParse(q);const parts=[...ws.words,ws.num!=null?String(ws.num):null].filter(Boolean);if(!parts.length)return t;
  return t.replace(new RegExp('('+parts.map(x=>esc(x).replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')','gi'),m=>`<mark>${m}</mark>`);}
function searchHTML(){const r=searchRun();
  if(!r)return emptyState('search','Search your whole log','Workouts, sets and journal. Try "bench 140" for every time you benched 140 kg, or tap a filter.',null,null,'var(--violet)');
  if(!r.length)return emptyState('search','Nothing found','Try fewer words, or a different filter.',null,null,'var(--violet)');
  const K={lift:'dumbbell',journal:'journal',mood:'smile',skip:'skip',pain:'alert'};
  return `<div class="muted small" style="margin-bottom:4px">${plural(r.length,'result')}${r.length>80?', showing the latest 80':''}</div>`+r.slice(0,80).map(x=>`<button class="je sr" onclick="closeSheet(true);hJump('${x.d}')"><div class="d">${ic(K[x.k]||'search')} ${longDate(x.d)} ${x.d.slice(0,4)}</div><div class="t">${hl(x.line.length>200?x.line.slice(0,200)+'…':x.line,SEARCH_Q)}</div></button>`).join('');}
function searchPaint(){const el=document.getElementById('q-res');if(el)el.innerHTML=searchHTML();}

/* ---------- CSV export ---------- */
let CSV_W=false;
function csvCell(v){if(v==null)return '';const s=String(v);return /[",\n\r]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}
function csvText(head,rows){return '\ufeff'+[head].concat(rows).map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';}
function csvBuild(kind){
  const days=Object.keys(D.workouts).filter(sessionHasWork).sort();
  if(kind==='sets'){const rows=[];days.forEach(d=>{const w=D.workouts[d];(w.exercises||[]).forEach(e=>{if(e.skipped)return;const push=(s,no,wu)=>{if(!isDone(s))return;rows.push([d,tLabel(w.type)||w.type,e.name,no,s.weight,s.reps,s.rpe||'',s.failed?'yes':'',s.drop?'yes':'',wu?'yes':'',s.pain?'yes':'']);};
      if(e.warmup)push(e.warmup,0,true);(e.sets||[]).forEach((s,j)=>push(s,j+1,false));});});
    return csvText(['date','session','exercise','set','weight_kg','reps','rpe','to_failure','drop_set','warm_up','pain'],rows);}
  if(kind==='workouts'){return csvText(['date','session','sets','volume_kg','minutes','pbs','felt','exercises'],days.map(d=>{const w=D.workouts[d],st=sessionStats(d),mins=w.start&&w.end&&w.end>w.start?Math.round((w.end-w.start)/60000):'';
      return [d,tLabel(w.type)||w.type,st.sets,st.vol,mins,sessionPBs(d).length,(D.gymScore[d]||{}).score!=null?moodLabel(D.gymScore[d].score):'',(w.exercises||[]).filter(e=>!e.skipped&&doneSets(e).length).map(e=>e.name).join('; ')];}));}
  if(kind==='study'){const rows=[];Object.keys(D.study||{}).sort().forEach(d=>(D.study[d]||[]).forEach(s=>{const m=modOf(s);rows.push([d,s.subject||'',m?m.code:'',s.minutes||0,s.timer?'timer':'manual',s.notes||'']);}));
    return csvText(['date','module','code','minutes','source','notes'],rows);}
  const sl=allSleep(),nu=allNutrition(),stp=allSteps(),all=new Set([...Object.keys(sl),...Object.keys(nu),...Object.keys(stp),...Object.keys(D.ticks||{}),...Object.keys(D.journal||{}),...(CSV_W?Object.keys(D.weight||{}):[])]);
  const head=['date','sleep_hours','fell_asleep','woke_up','calories','protein_g','carbs_g','fat_g','steps','creatine','study_minutes','journal_words','trained'];if(CSV_W)head.push('body_weight_kg');
  return csvText(head,[...all].filter(d=>DATE_RE.test(d)).sort().map(d=>{const n=nu[d]||[],t=(D.sleepTimes||{})[d]||{};
    const r=[d,sl[d]!=null?Math.round(sl[d]*100)/100:'',t.bed||'',t.wake||'',n[0]||'',n[1]||'',n[2]||'',n[3]||'',stp[d]!=null?stp[d]:'',tickOn('creatine',d)?'yes':'',studyDayMin(d)||'',D.journal[d]?jWords(D.journal[d]):'',sessionHasWork(d)?'yes':''];
    if(CSV_W)r.push(D.weight[d]!==undefined?D.weight[d]:'');return r;}));
}
async function csvSave(kind){const text=csvBuild(kind),name=`log-${kind}-${todayStr()}.csv`,blob=new Blob([text],{type:'text/csv'});
  try{dlBlob(name,blob);toast('CSV saved',name,'good');}catch(e){toast("Couldn't save here",'Try another browser, such as Safari or Chrome.','bad');}}
function openExport(){swapOrOpen(sheetExport,{noFocus:true});}
function sheetExport(){const n=Object.keys(D.workouts).filter(sessionHasWork).length;
  return {title:'Export to spreadsheet',back:'closeSheet()',noFocus:true,body:`<p class="muted" style="margin-top:0">CSV files open in Excel, Numbers or Google Sheets. One file per table.</p>
  <div class="list">${[['sets','Every set','One row per set: exercise, weight, reps','dumbbell','var(--papaya)'],['workouts','Workouts',`${n} sessions: sets, volume, PBs`,'history','var(--blue)'],['daily','Daily log','Sleep, food, steps, mood, study','today','var(--violet)'],['study','Study','Each study session by module','cap','var(--teal)']]
    .map(([k,t,s,i,c])=>`<button class="li" style="--c:${c}" onclick="csvSave('${k}')"><span class="qi">${ic(i)}</span><span class="lt"><b>${t}</b><span>${s}</span></span>${ic('download','chev')}</button>`).join('')}</div>
  <div class="li" style="margin-top:8px"><span class="lt"><b>Include body weight</b><span>Off by default. Adds a weight column to the daily log only.</span></span><button class="tgl${CSV_W?' on':''}" role="switch" aria-checked="${CSV_W}" aria-label="Include body weight in the daily log export" onclick="CSV_W=!CSV_W;renderSheet()"></button></div>`,foot:DONE_FOOT};}

/* ---------- monthly recap ---------- */
function monthStats(mk){const days=Object.keys(D.workouts).filter(d=>d.startsWith(mk)&&sessionHasWork(d)).sort();if(!days.length&&!studyRangeMin(mk+'-01',mk+'-31'))return null;
  let vol=0,pb=0,top=null;days.forEach(d=>{vol+=dayVolume(d);sessionPBs(d).forEach(p=>{pb++;if(!top||e1rm(p.weight,p.reps)>e1rm(top.weight,top.reps))top=p;});});
  const jd=Object.keys(D.journal||{}).filter(d=>d.startsWith(mk)&&String(D.journal[d]).trim()).length,sm=studyRangeMin(mk+'-01',mk+'-31');
  return {mk,label:MONF[+mk.slice(5)-1]+' '+mk.slice(0,4),short:MON[+mk.slice(5)-1],year:mk.slice(0,4),sessions:trainedIn(mk+'-01',mk+'-31'),volumeKg:Math.round(vol),prCount:pb,topLift:top?{exercise:top.exercise,weight:top.weight,reps:top.reps}:null,studyHours:Math.round(sm/6)/10,journalDays:jd};}
function prevMonthKey(){const t=new Date();t.setDate(1);t.setMonth(t.getMonth()-1);return fmt(t).slice(0,7);}
function shareMonth(mk){mk=mk||prevMonthKey();const s=monthStats(mk);if(!s){toast('Nothing to recap','No sessions or study logged that month.');return;}
  D.recapSeen=mk;save();makeCard('month',s,`recap-${mk}.png`,`${s.label} recap`);}
function recapPrompt(){const t=todayStr();if(cur!==t||+t.slice(8)>5)return '';const mk=prevMonthKey();if(D.recapSeen===mk)return '';const s=monthStats(mk);if(!s||!s.sessions)return '';
  return `<div class="st">Last month</div><section class="card recap"><div class="k">${ic('spark')} Your ${MONF[+mk.slice(5)-1]} recap is ready</div>
    <div class="rc-n"><span><b class="race">${s.sessions}</b>training days</span><span><b class="race">${s.prCount}</b>PBs</span>${s.studyHours?`<span><b class="race">${s.studyHours}</b>study hours</span>`:''}</div>
    <div class="row" style="gap:10px;margin-top:14px"><button class="btn pri grow" onclick="shareMonth('${mk}')">${ic('share')} See the card</button><button class="btn" onclick="D.recapSeen='${mk}';save();refresh()" aria-label="Dismiss">${ic('x')}</button></div></section>`;}
