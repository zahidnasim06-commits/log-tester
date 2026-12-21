/* =====================================================================
   Study: your modules, a focus timer that logs to them, hours against a
   weekly target, and coursework/exam deadlines that count down on Today
   (and switch training to exam mode in the last week before an exam).
   ===================================================================== */
const MOD_PRESETS=[{id:'m1',name:'Module 1',code:'',c:'#F4F4F2'},{id:'m2',name:'Module 2',code:'',c:'#3C82E8'},{id:'m3',name:'Module 3',code:'',c:'#E0384B'}];
const MOD_COLS=['#F4F4F2','#3C82E8','#E0384B','#8B9BB4','#2FB457','#F2C230','#2FB457'];
function mods(){if(!Array.isArray(D.modules))D.modules=MOD_PRESETS.map(m=>Object.assign({target:240},m));return D.modules;}
function modBy(id){return mods().find(m=>m.id===id)||null;}
function modOf(entry){if(entry.mod&&modBy(entry.mod))return modBy(entry.mod);const s=String(entry.subject||'').trim().toLowerCase();if(!s)return null;
  return mods().find(m=>m.name.toLowerCase()===s||(m.code&&m.code.toLowerCase()===s)||m.name.toLowerCase().split(' ')[0]===s.split(' ')[0])||null;}
function studyDayMin(d,modId){return ((D.study||{})[d]||[]).reduce((a,x)=>{if(modId){const m=modOf(x);if(!m||m.id!==modId)return a;}return a+(+x.minutes||0);},0);}
function studyRangeMin(from,to,modId){let n=0;Object.keys(D.study||{}).forEach(d=>{if(d>=from&&d<=to)n+=studyDayMin(d,modId);});return n;}
function studyWeekMin(ws,modId){return studyRangeMin(ws,shift(ws,6),modId);}
function studyWeekTarget(){return mods().reduce((a,m)=>a+(+m.target||0),0);}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,6);}

/* ---------- focus timer ---------- */
function focusRunning(){return !!(D&&D.focus&&D.focus.run);}
function focusSecs(){const f=D.focus;if(!f)return 0;return Math.max(0,Math.round((f.acc||0)+(f.run?(Date.now()-f.start)/1000:0)));}
function focusStart(modId){unlockAudio();if(D.focus&&(D.focus.run||D.focus.acc)){if(D.focus.mod===modId){focusResume();return;}focusStop(true);}
  D.focus={mod:modId,start:Date.now(),acc:0,run:true,day:todayStr()};save();refresh();syncWake();focusTick();}
function focusPause(){const f=D.focus;if(!f||!f.run)return;f.acc=focusSecs();f.run=false;save();refresh();syncWake();}
function focusResume(){const f=D.focus;if(!f||f.run)return;f.start=Date.now();f.run=true;save();refresh();syncWake();}
function focusStop(quiet){const f=D.focus;if(!f)return;const secs=focusSecs(),mins=Math.round(secs/60),m=modBy(f.mod),d=todayStr();
  if(mins>=1){const l=D.study[d]=D.study[d]||[];const e=l.find(x=>x.mod===f.mod&&x.timer);if(e)e.minutes=(+e.minutes||0)+mins;else l.push({subject:m?m.name:'Study',mod:f.mod,minutes:mins,notes:'',timer:true});}
  D.focus=null;save();refresh();syncWake();if(!quiet)toast(mins>=1?`${hm(mins)} logged`:'Timer stopped',mins>=1?(m?m.name:'Study'):'Under a minute, nothing logged');}
function focusClock(){const s=focusSecs(),h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':'+String(m).padStart(2,'0'):m)+':'+String(x).padStart(2,'0');}
function focusTick(){if(!D||!D.focus)return;const t=focusClock();document.querySelectorAll('.fclock').forEach(el=>{if(el.textContent!==t)el.textContent=t;});}
setInterval(focusTick,1000);
function focusBar(){const f=D.focus;if(!f||cur!==todayStr())return '';const m=modBy(f.mod);
  return `<section class="focusbar" style="--c:${m?m.c:'var(--teal)'}"><button class="fb-main" onclick="openStudy()" aria-label="Open study"><span class="fclock race">${focusClock()}</span><span class="fb-t"><em>${f.run?'Focusing':'Paused'}</em><b>${esc(m?m.name:'Study')}</b></span></button>
    <button class="iconbtn" onclick="${f.run?'focusPause()':'focusResume()'}" aria-label="${f.run?'Pause':'Resume'} timer">${ic(f.run?'pause':'play')}</button><button class="iconbtn" onclick="focusStop()" aria-label="Stop and log">${ic('stop')}</button></section>`;}

/* ---------- deadlines ---------- */
function deadlinesUp(){const t=todayStr();return (D.deadlines||[]).filter(x=>x.date>=t).sort((a,b)=>a.date.localeCompare(b.date));}
function dlWhen(x){const n=daysBetween(todayStr(),x.date);return n===0?'Today':n===1?'Tomorrow':n+' days';}
function deadlineStrip(){if(cur!==todayStr())return '';const l=deadlinesUp().filter(x=>daysBetween(todayStr(),x.date)<=14).slice(0,2);if(!l.length)return '';
  return l.map(x=>{const m=modBy(x.mod),n=daysBetween(todayStr(),x.date);return `<button class="dlrow${n<=3?' hot':''}" style="--c:${m?m.c:'var(--yellow)'}" onclick="openStudy()"><span class="dn race">${n}</span><span class="dt"><em>${n===1?'day':'days'} to go · ${x.kind==='exam'?'exam':'coursework'}</em><b>${esc(x.title||(m?m.name:'Deadline'))}</b></span>${ic('right','chev')}</button>`;}).join('');}
let DL_NEW=null;
function openDeadline(id){const x=id?(D.deadlines||[]).find(d=>d.id===id):null;DL_NEW=x?Object.assign({},x):{id:null,title:'',mod:mods()[0]?mods()[0].id:'',kind:'coursework',date:shift(todayStr(),14)};swapOrOpen(sheetDeadline);}
function swapOrOpen(f,o){if(SH)swapSheet(f,o);else openSheet(f,o||{noFocus:true});}
function sheetDeadline(){const x=DL_NEW;return {title:x.id?'Edit deadline':'New deadline',back:'swapSheet(sheetStudy2)',noFocus:true,body:`
  <div class="field"><label for="dl-t">What is it?</label><input id="dl-t" class="inp" value="${esc(x.title)}" placeholder="e.g. Lab report 2" oninput="DL_NEW.title=this.value"></div>
  <div class="lab" style="margin-top:14px">Module</div><div class="chiprow" style="margin-top:6px">${mods().map(m=>`<button class="chip${x.mod===m.id?' on':''}" onclick="DL_NEW.mod='${m.id}';renderSheet()" aria-pressed="${x.mod===m.id}">${esc(m.code||m.name)}</button>`).join('')}</div>
  <div class="lab" style="margin-top:14px">Type</div><div class="chiprow" style="margin-top:6px">${[['coursework','Coursework'],['exam','Exam']].map(([k,l])=>`<button class="chip${x.kind===k?' on':''}" onclick="DL_NEW.kind='${k}';renderSheet()" aria-pressed="${x.kind===k}">${l}</button>`).join('')}</div>
  ${x.kind==='exam'?'<p class="muted small" style="margin:8px 2px 0">In the week before an exam, training switches to the lighter exam plan automatically.</p>':''}
  <div class="field" style="margin-top:14px"><label for="dl-d">Date</label><input id="dl-d" class="inp num" type="date" value="${esc(x.date)}" onchange="DL_NEW.date=this.value"></div>
  ${x.id?`<button class="btn ghost block hold" style="margin-top:14px;color:#FF9AA8" data-hold="delDeadline('${x.id}')" aria-label="Hold to delete deadline">${ic('trash')} Hold to delete</button>`:''}`,
  foot:`<button class="btn pri" onclick="saveDeadline()">Save</button>`};}
function saveDeadline(){const x=DL_NEW;if(!x||!DATE_RE.test(x.date||'')){toast('Pick a date','','bad');return;}D.deadlines=D.deadlines||[];
  if(!x.title.trim())x.title=(modBy(x.mod)||{name:'Deadline'}).name+(x.kind==='exam'?' exam':' coursework');
  if(x.id){const i=D.deadlines.findIndex(d=>d.id===x.id);if(i>-1)D.deadlines[i]=x;}else{x.id=uid();D.deadlines.push(x);}save();swapSheet(sheetStudy2);refresh();}
function delDeadline(id){snapUndo('Deadline');D.deadlines=(D.deadlines||[]).filter(d=>d.id!==id);save();swapSheet(sheetStudy2);refresh();}

/* ---------- study sheet ---------- */
function openStudy(){openSheet(sheetStudy2,{noFocus:true});}
function sheetStudy2(){
  const ws=weekStart(todayStr()),f=D.focus,tot=studyWeekMin(ws),tt=studyWeekTarget(),dl=deadlinesUp(),today=D.study[cur]||[];
  return {title:'Study',noFocus:true,body:`
    ${f?`<section class="focusbig" style="--c:${(modBy(f.mod)||{c:'var(--teal)'}).c}"><div class="muted small">${f.run?'Focusing on':'Paused'} · ${esc((modBy(f.mod)||{name:'Study'}).name)}</div><div class="fclock race">${focusClock()}</div>
      <div class="row" style="justify-content:center;gap:10px;margin-top:10px"><button class="btn" onclick="${f.run?'focusPause()':'focusResume()'}">${ic(f.run?'pause':'play')} ${f.run?'Pause':'Resume'}</button><button class="btn pri" onclick="focusStop()">${ic('stop')} Stop and log</button></div>
      <div class="muted small" style="margin-top:8px">${P().keepAwake?'Screen stays on while this runs.':''}</div></section>`:''}
    <div class="lab" style="display:flex;justify-content:space-between"><span>This week</span><span>${hm(tot)}${tt?' of '+hm(tt):''}</span></div>
    <div class="modlist">${mods().map(m=>{const wm=studyWeekMin(ws,m.id),pct=m.target?Math.min(100,wm/m.target*100):0;
      return `<div class="modrow" style="--c:${m.c}"><button class="mr-main" onclick="openModule('${m.id}')" aria-label="${esc(m.name)}: ${hm(wm)}${m.target?' of '+hm(m.target):''} this week. Edit"><b>${esc(m.name)}</b><em>${m.code?esc(m.code)+' · ':''}${hm(wm)}${m.target?' of '+hm(m.target):''}</em><span class="mbar"><i style="width:${pct.toFixed(0)}%"></i></span></button>
        <button class="iconbtn go" onclick="focusStart('${m.id}')" aria-label="Start focus timer for ${esc(m.name)}">${ic(f&&f.mod===m.id&&f.run?'clock':'play')}</button></div>`;}).join('')}</div>
    <button class="btn ghost block" onclick="addModule()">${ic('plus')} Add a module</button>
    <div class="lab" style="display:flex;justify-content:space-between;align-items:center;margin-top:18px"><span>Deadlines</span><button class="lnk" style="min-height:44px" onclick="openDeadline()">${ic('plus')} Add</button></div>
    ${dl.length?`<div class="list">${dl.slice(0,6).map(x=>{const m=modBy(x.mod);return `<button class="li" style="--c:${m?m.c:'var(--yellow)'}" onclick="openDeadline('${x.id}')"><span class="qi">${ic(x.kind==='exam'?'cap':'edit')}</span><span class="lt"><b>${esc(x.title)}</b><span>${m?esc(m.code||m.name)+' · ':''}${nice(x.date).a}</span></span><span class="tag ${daysBetween(todayStr(),x.date)<=3?'bad':daysBetween(todayStr(),x.date)<=14?'warn':''}">${dlWhen(x)}</span></button>`;}).join('')}</div>`
      :emptyState('cal','No deadlines yet','Add coursework and exams to get a countdown on Today.')}
    <div class="lab" style="margin-top:18px">${cur===todayStr()?'Logged today':'Logged on '+nice(cur).a}</div>
    ${today.length?`<div class="list">${today.map((s,i)=>{const m=modOf(s);return `<div class="li" style="--c:${m?m.c:'var(--teal)'}"><span class="qi">${ic(s.timer?'clock':'cap')}</span><span class="lt"><b>${esc(s.subject||'Study')}</b><span>${hm(+s.minutes||0)}${s.notes?' · '+esc(s.notes):''}</span></span><button class="iconbtn" style="width:44px;height:44px" onclick="rSt(${i})" aria-label="Remove">${ic('trash')}</button></div>`;}).join('')}</div>`:'<div class="muted small" style="margin:6px 2px">Nothing yet. Start a timer above, or add time by hand inside a module.</div>'}`,
    foot:DONE_FOOT};}
function addModule(){const m={id:uid(),name:'New module',code:'',c:MOD_COLS[mods().length%MOD_COLS.length],target:240};mods().push(m);save();openModule(m.id);}
let MOD_ID=null,MOD_ADD=30;
function openModule(id){MOD_ID=id;MOD_ADD=30;swapOrOpen(sheetModule);}
function setMod(k,v){const m=modBy(MOD_ID);if(!m)return;m[k]=k==='target'?Math.max(0,Math.round(+v)||0):String(v);save();refresh();}
function modAddTime(){const m=modBy(MOD_ID);if(!m||!(MOD_ADD>0))return;(D.study[cur]=D.study[cur]||[]).push({subject:m.name,mod:m.id,minutes:Math.round(MOD_ADD),notes:''});save();refresh();toast(`${hm(MOD_ADD)} added`,m.name);}
function delModule(){const m=modBy(MOD_ID);if(!m)return;snapUndo('Module');D.modules=mods().filter(x=>x.id!==MOD_ID);if(D.focus&&D.focus.mod===MOD_ID)D.focus=null;save();swapSheet(sheetStudy2);refresh();}
function sheetModule(){const m=modBy(MOD_ID);if(!m)return sheetStudy2();const ws=weekStart(todayStr()),wm=studyWeekMin(ws,m.id),all=studyRangeMin('0000','9999',m.id);
  return {title:esc(m.name),back:'swapSheet(sheetStudy2)',noFocus:true,body:`<div style="--c:${m.c}">
    <div class="stat-grid" style="margin-bottom:14px"><div class="sb c" style="--c:${m.c}"><div class="n">${hm(wm)}</div><div class="l">this week${m.target?' of '+hm(m.target):''}</div></div><div class="sb c" style="--c:${m.c}"><div class="n">${hm(all)}</div><div class="l">all time</div></div></div>
    <button class="btn pri block" onclick="focusStart('${m.id}');swapSheet(sheetStudy2)">${ic('play')} Start focus timer</button>
    <div class="orline">or add time by hand</div>
    ${numSlide('mod-add','Time studied',MOD_ADD,5,240,5,'MOD_ADD=+$v','min',m.c)}
    <button class="btn block" onclick="modAddTime()">${ic('plus')} Add to ${cur===todayStr()?'today':nice(cur).a}</button>
    <div class="orline">module settings</div>
    <div class="field"><label for="mod-n">Name</label><input id="mod-n" class="inp" value="${esc(m.name)}" maxlength="48" onchange="setMod('name',this.value.trim()||'Module')"></div>
    <div class="field" style="margin-top:10px"><label for="mod-c">Module code <span class="muted">(optional)</span></label><input id="mod-c" class="inp" value="${esc(m.code||'')}" maxlength="12" autocapitalize="characters" onchange="setMod('code',this.value.trim())"></div>
    <div style="margin-top:14px">${numSlide('mod-t','Weekly target',m.target,0,900,15,"setMod('target',$v)",'min',m.c)}</div>
    <div class="chiprow">${MOD_COLS.map(c=>`<button class="swatch${m.c===c?' on':''}" style="background:${c}" onclick="setMod('c','${c}')" aria-label="Colour" aria-pressed="${m.c===c}"></button>`).join('')}</div>
    <button class="btn ghost block hold" style="margin-top:14px;color:#FF9AA8" data-hold="delModule()" aria-label="Hold to delete module">${ic('trash')} Hold to delete module</button></div>`,foot:DONE_FOOT};}
/* Progress: this week's hours per module */
/* ---------- small illustrated empty states ---------- */
const EMPTY_ART={
  lift:'<path d="M14 40h52" stroke-width="5"/><rect x="10" y="24" width="9" height="32" rx="3"/><rect x="61" y="24" width="9" height="32" rx="3"/><rect x="2" y="31" width="6" height="18" rx="2.500"/><rect x="72" y="31" width="6" height="18" rx="2.500"/><path d="M30 14l4 6M40 10v8M50 14l-4 6" stroke-width="3" opacity=".7"/>',
  moon:'<path d="M52 12a26 26 0 1 0 14 40A22 22 0 0 1 52 12z"/><path d="M18 14v8M14 18h8M66 22v6M63 25h6M24 62v6M21 65h6" stroke-width="3" opacity=".7" fill="none"/>',
  page:'<rect x="18" y="8" width="38" height="56" rx="6"/><path d="M27 24h20M27 34h20M27 44h12" stroke="#0D0D0E" stroke-width="3.500" fill="none"/><path d="M58 60l12-26 6 3-12 26-7 4z" opacity=".75"/>',
  chart:'<rect x="10" y="42" width="11" height="24" rx="3" opacity=".55"/><rect x="26" y="32" width="11" height="34" rx="3" opacity=".7"/><rect x="42" y="22" width="11" height="44" rx="3" opacity=".85"/><rect x="58" y="10" width="11" height="56" rx="3"/><path d="M8 30l18-10 16-6 26-10" stroke-width="3" fill="none" opacity=".6"/>',
  cal:'<rect x="10" y="14" width="60" height="54" rx="9"/><path d="M10 30h60" stroke="#0D0D0E" stroke-width="3.500"/><path d="M26 8v12M54 8v12" stroke-width="5"/><path d="M40 38l3.400 6.800 7.600 1.100-5.500 5.300 1.300 7.500-6.800-3.600-6.800 3.600 1.300-7.500-5.500-5.300 7.600-1.100z" fill="#0D0D0E"/>',
  search:'<circle cx="34" cy="34" r="20" fill="none" stroke-width="6"/><path d="M50 50l18 18" stroke-width="7"/>'};
function emptyState(art,title,sub,btn,onclick,c){return `<div class="empty" style="--c:${c||'var(--tabc,var(--papaya))'}"><svg viewBox="0 0 80 76" aria-hidden="true" fill="currentColor" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="0">${EMPTY_ART[art]||EMPTY_ART.chart}</svg>
  <b>${title}</b>${sub?`<span>${sub}</span>`:''}${btn?`<button class="btn pri" onclick="${onclick}">${btn}</button>`:''}</div>`;}
