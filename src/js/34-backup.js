/* =====================================================================
   Save my data / Restore my data: one JSON file, and a gentle reminder.
   ===================================================================== */
function bkpGet(){try{const v=JSON.parse(localStorage.getItem(KEY+':bk')||'{}');return v&&typeof v==='object'?v:{};}catch(e){return {};}}
function bkpSet(o){try{localStorage.setItem(KEY+':bk',JSON.stringify(Object.assign(bkpGet(),o)));}catch(e){}}
function rsMsg(ok,msg){const el=document.getElementById('restoreOut');if(!el){toast(ok?'Done':'Not restored',msg,ok?'good':'bad');return;}el.style.display='block';el.innerHTML=`<div class="hint" role="alert" style="text-align:left;padding:4px;color:${ok?'var(--good)':'var(--red)'}">${esc(msg)}</div>`;}
function backupLine(){const b=bkpGet();return (b.last?`Last saved ${nice(b.last).a}.`:'Not saved yet.')+' On iPhone, choose Save to Files or send the file to yourself. The file holds everything you have logged, body weight included, so keep it private.';}
function saveData(){if(_flushT)_flush();const name=`log-backup-${todayStr()}.json`,body=JSON.stringify({app:'Log.',kind:'backup',version:APP_V,schema:SCHEMA,saved:new Date().toISOString(),data:D});
  const done=()=>{bkpSet({last:todayStr(),snooze:null});toast('Data saved',name,'good');refresh();};
  const dl=()=>{try{dlBlob(name,new Blob([body],{type:'application/json'}));done();}catch(e){const el=document.getElementById('exportOut');
    if(el){el.style.display='block';el.innerHTML=`<div class="hint" style="text-align:left;padding:0 0 6px">Saving a file didn't work here. Copy this text and keep it somewhere safe:</div><textarea class="inp" style="min-height:140px;font-size:12px" readonly onclick="this.select()">${esc(body)}</textarea>`;}}};
  try{const touch=window.matchMedia&&window.matchMedia('(pointer:coarse)').matches,f=new File([body],name,{type:'application/json'});
    if(touch&&navigator.canShare&&navigator.canShare({files:[f]})){navigator.share({files:[f],title:'Log. backup'}).then(done,e=>{if(e&&e.name==='AbortError')return;dl();});return;}}catch(e){}
  dl();}
let RS=null;
function restorePick(inp){const f=inp&&inp.files&&inp.files[0];if(inp)inp.value='';if(!f)return;const r=new FileReader();
  r.onload=()=>{let o=null;try{o=JSON.parse(r.result);}catch(e){}const wrapped=!!(o&&o.kind==='backup'&&o.data),d=wrapped?o.data:o;
    if(!d||typeof d!=='object'||Array.isArray(d)||!d.workouts||typeof d.workouts!=='object'){rsMsg(false,"That file isn't a Log. backup. Pick the file that Save my data made.");return;}
    const sv=wrapped?(+o.schema||1):1;
    if(sv>SCHEMA){rsMsg(false,'That file was saved by a newer version of Log. Close the app, open it again to update, then restore.');return;}
    RS={d,sv,name:f.name,saved:wrapped&&o.saved?String(o.saved).slice(0,10):null};swapSheet(sheetRestore,{noFocus:true});};
  r.onerror=()=>rsMsg(false,"Couldn't read that file.");r.readAsText(f);}
function sheetRestore(){if(!RS)return null;const n=o=>Object.keys((o&&o.workouts)||{}).filter(d=>{const w=o.workouts[d];return w&&(w.exercises||[]).some(e=>e&&!e.skipped&&(e.sets||[]).some(isDone));}).length;
  return {title:'Restore my data',noFocus:true,back:"RS=null;closeSheet()",body:`<p style="margin-top:0;font-size:17px"><b>This will replace what's on this device. Continue?</b></p>
    <div class="list"><div class="li" style="--c:var(--green)"><span class="qi">${ic('upload')}</span><span class="lt"><b>From the file</b><span>${esc(RS.name)}${RS.saved&&DATE_RE.test(RS.saved)?' · saved '+nice(RS.saved).a:''} · ${plural(n(RS.d),'session')}</span></span></div>
    <div class="li" style="--c:var(--red)"><span class="qi">${ic('trash')}</span><span class="lt"><b>On this device now</b><span>${plural(n(D),'session')}. This is what gets replaced.</span></span></div></div>
    <p class="muted small" style="margin-top:12px">If you want to keep what is here, go back and tap Save my data first.</p>`,
    foot:`<button class="btn" onclick="RS=null;closeSheet()">Cancel</button><button class="btn pri hold" data-hold="restoreGo()" aria-label="Hold to replace your data with this backup">Hold to replace</button>`};}
function restoreGo(){const r=RS;RS=null;if(!r)return;clearTimeout(HIST_T);HIST_T=null;
  D=r.d;_fixShape();if(!D.since)D.since=todayStr();if(r.sv<SCHEMA)migrate(r.sv);_fixShape();
  HIST=[];histStore();HIST_MUTE=true;save();HIST_MUTE=false;_flush();HIST_BASE=_snapshot();bkpSet({last:todayStr(),snooze:null});
  PL=null;cur=todayStr();HDAY=null;trMonth=defaultTrMonth();closeSheet(true);tab='today';draw();toast('Data restored',`${plural(Object.keys(D.workouts).filter(sessionHasWork).length,'session')} on this device now`,'good');}
/* once a week, and only once there is something worth keeping */
function backupNudge(){if(cur!==todayStr()||!LOADED)return '';const t=todayStr(),b=bkpGet();
  const n=memo('loggedDays',()=>new Set(DATED.flatMap(k=>Object.keys(D[k]||{}))).size);if(n<5)return '';
  const ref=[b.last,b.snooze,D.since].filter(x=>x&&DATE_RE.test(x)).sort().pop()||t;if(daysBetween(ref,t)<7)return '';
  return `<div class="catchup one" role="note"><span>Back up your data?</span><button class="btn sm" onclick="saveData()">Save</button><button class="iconbtn" onclick="bkpSet({snooze:todayStr()});refresh()" aria-label="Remind me next week">${ic('x')}</button></div>`;}
