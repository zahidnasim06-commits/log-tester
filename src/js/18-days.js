/* =====================================================================
   v20: day page, catch-up logging, rest and sick days, undo history,
   one-tap quick log, lifetime views. Everything here edits the day in
   `cur`, so the existing sheets and per-day saves are reused as they are.
   ===================================================================== */

/* ---------- day marks: planned rest, sick, and a one-line note ---------- */
function markOf(d){return (D.marks||{})[d]||null;}
/* 'sick' | 'rest' | null. A rest logged the old way (session type "rest") counts too. */
function dayOff(d){const m=markOf(d);if(m&&(m.k==='sick'||m.k==='rest'))return m.k;const w=D.workouts[d];return w&&w.type==='rest'&&!sessionHasWork(d)?'rest':null;}
function setMark(k){D.marks=D.marks||{};const m=D.marks[cur]=D.marks[cur]||{},w=D.workouts[cur],was=dayOff(cur)===k;
  if(was){delete m.k;if(k==='rest'&&w&&w.type==='rest'&&!sessionHasWork(cur))delete D.workouts[cur];}else m.k=k;
  if(!m.k&&!m.note)delete D.marks[cur];save();refresh();}
function setDayNote(v){v=String(v||'').trim().slice(0,60);D.marks=D.marks||{};const m=D.marks[cur]=D.marks[cur]||{};if(v)m.note=v;else delete m.note;if(!m.k&&!m.note)delete D.marks[cur];save();}
function openDayNote(){openSheet(()=>{const m=markOf(cur)||{};return {title:'Day note',body:`${editingLine()}<div class="field"><label for="dn-in">One line about ${cur===todayStr()?'today':'this day'}</label>
    <input id="dn-in" class="inp" maxlength="60" autocomplete="off" value="${esc(m.note||'')}" placeholder="exam day, travelling" oninput="setDayNote(this.value)"></div>
    <div class="chiprow" style="margin-top:12px">${['Exam day','Travelling','Deadline day','Family'].map(x=>`<button class="chip sm" onclick="setDayNote('${x}');renderSheet()">${x}</button>`).join('')}</div>
    ${m.note?`<button class="btn ghost block" style="margin-top:12px" onclick="setDayNote('');renderSheet()">${ic('trash')} Clear note</button>`:''}`,foot:DONE_FOOT};});}
function editingLine(){return cur===todayStr()?'':`<div class="editing inl" role="status">${ic('edit')}<span>Editing <b>${dayShort(cur)}</b></span></div>`;}
function dayShort(d){return `${DAYS[new Date(d+'T00:00:00').getDay()]} ${nice(d).a}${d.slice(0,4)!==todayStr().slice(0,4)?' '+d.slice(0,4):''}`;}

/* ---------- streaks: counted from the dates things happened, with a day of grace ---------- */
/* today and yesterday may still be empty (yesterday can be filled in); rest and sick days are skipped */
function dayStreak(has){const t=todayStr(),y=shift(t,-1);let d=t,n=0;
  for(let i=0;i<4000;i++){if(has(d))n++;else if(d>=y||dayOff(d)){if(i>400&&!n)break;}else break;d=shift(d,-1);}
  return n;}

/* ---------- undo history: per-day "before" copies, so a restore rewrites only those days ---------- */
let HIST=[],HIST_BASE=null,HIST_T=null,HIST_LABEL=null,HIST_MUTE=false,UNDO_ARM=0,UNDO_T=null;
const HIST_MAX=20;
const HIST_NAMES={workouts:'workout',weight:'weigh-in',habits:'quick log',study:'study',books:'reading',hygiene:'hygiene',dailyScore:'mood',gymScore:'session rating',journal:'journal',measurements:'measurements',soreness:'soreness',nutrition:'food',steps:'steps',sleepLog:'sleep',ticks:'creatine',sleepTimes:'sleep',jprompts:'journal',marks:'day mark'};
const HIST_META={k_plan:'Training plan',k_plans:'My plans',k_meals:'Meals',k_deadlines:'Deadlines',k_modules:'Study modules',k_macroGoals:'Food goals',k_templates:'Routines',k_pausedWeeks:'Paused weeks',k_goals:'Goals',k_goals2:'Goals',k_favorites:'Favourites',k_books:'Books'};
const HIST_SKIP=/^k_(focus|lastRestSecs|recapSeen|since)$/;
function histLoad(){try{const v=JSON.parse(HIST_RAW||'[]');if(Array.isArray(v))HIST=v.filter(e=>e&&e.days&&e.meta);}catch(e){HIST=[];}HIST_RAW=null;}
function histStore(){let h=HIST.slice(-HIST_MAX);while(h.length){const s=JSON.stringify(h);if(s.length>700000&&h.length>1){h=h.slice(1);continue;}if(histPut(s))return;h=h.slice(1);}
  histPut(null);}
function histTouch(){if(!LOADED||HIST_MUTE||!HIST_BASE)return;clearTimeout(HIST_T);HIST_T=setTimeout(()=>histCommit(true),1200);}
function histLabel(e,prev,now){const ds=Object.keys(e.days).sort();
  if(ds.length){const d=ds[ds.length-1];let a={},b={};try{a=JSON.parse(prev.days[d]||'{}');b=JSON.parse(now.days[d]||'{}');}catch(x){}
    const ks=[...new Set(DATED.filter(k=>JSON.stringify(a[k])!==JSON.stringify(b[k])).map(k=>HIST_NAMES[k]||k))];
    return `${dayShort(d)}: ${ks.slice(0,3).join(', ')||'edit'}${ds.length>1?` + ${plural(ds.length-1,'more day')}`:''}`;}
  return [...new Set(Object.keys(e.meta).map(k=>HIST_META[k]||'Settings'))].join(', ');}
/* fold everything edited since the last commit into one history entry */
function histCommit(fromTimer){clearTimeout(HIST_T);HIST_T=null;if(!HIST_BASE||!D)return null;
  const now=_snapshot(),prev=HIST_BASE,e={t:Date.now(),days:{},meta:{}};let n=0;
  Object.keys(now.days).forEach(d=>{if(prev.days[d]!==now.days[d]){e.days[d]=prev.days[d]||'';n++;}});
  Object.keys(prev.days).forEach(d=>{if(!(d in now.days)){e.days[d]=prev.days[d];n++;}});
  Object.keys(now.meta).forEach(k=>{if(!HIST_SKIP.test(k)&&prev.meta[k]!==now.meta[k]){e.meta[k]=k in prev.meta?prev.meta[k]:null;n++;}});
  Object.keys(prev.meta).forEach(k=>{if(!HIST_SKIP.test(k)&&!(k in now.meta)){e.meta[k]=prev.meta[k];n++;}});
  HIST_BASE=now;if(!n){return null;}
  e.label=HIST_LABEL||histLabel(e,prev,now);HIST_LABEL=null;HIST.push(e);if(HIST.length>HIST_MAX)HIST.shift();histStore();
  if(fromTimer&&(Object.keys(e.days).some(d=>d<todayStr())||(Object.keys(e.days).length&&!SH&&tab!=='train')))showUndo(e.label,e.t);
  return e;}
function histUndo(i){histCommit();if(i==null)i=HIST.length-1;const e=HIST[i];if(!e)return;
  Object.keys(e.days).forEach(d=>_applyDay(d,e.days[d]));
  Object.keys(e.meta).forEach(k=>{if(e.meta[k]==null)delete D[META_UNALIAS[k.slice(2)]||k.slice(2)];else _applyMeta(k,e.meta[k]);});
  HIST.splice(i,1);histStore();_fixShape();HIST_MUTE=true;save();HIST_MUTE=false;HIST_BASE=_snapshot();
  hideUndo();refresh();toast('Restored',e.label);}
/* the undo bar: small, just above the tab bar, gone after 4 s, never over an open sheet.
   Back-to-back edits to past days share one bar, and Undo reverts the whole batch. */
let UNDO_N=0;
function showUndo(text,arm){const el=document.getElementById('undoToast');if(!el)return;
  const batch=!el.hidden&&UNDO_PAST&&arm&&HIST.length&&HIST[HIST.length-1].t===arm&&Object.keys(HIST[HIST.length-1].days).some(d=>d<todayStr());
  if(batch){UNDO_N++;text=`${UNDO_N} changes to past days`;}else{UNDO_ARM=arm||Date.now();UNDO_N=1;}
  UNDO_PAST=!!(arm&&HIST.length&&HIST[HIST.length-1].t===arm&&Object.keys(HIST[HIST.length-1].days).some(d=>d<todayStr()));
  el.querySelector('span').textContent=text;el.style.transform='';el.style.opacity='';undoPlace();el.hidden=!!SH;
  clearTimeout(UNDO_T);UNDO_T=setTimeout(hideUndo,4000);}
let UNDO_PAST=false;
function undoPlace(){const el=document.getElementById('undoToast');if(!el)return;const tb=document.querySelector('.tabs'),rb=document.getElementById('restbar');
  let b=(tb&&!tb.hidden?tb.getBoundingClientRect().height:0)+8;if(rb&&!rb.hidden)b+=rb.getBoundingClientRect().height+6;el.style.bottom=b+'px';}
function hideUndo(){clearTimeout(UNDO_T);const el=document.getElementById('undoToast');if(el)el.hidden=true;}
/* called just before a delete: the toast shows at once, the entry is cut when Undo is tapped or the edit settles */
function snapUndo(label){histCommit();HIST_LABEL=label+' removed';showUndo(label+' removed',Date.now());}
function doUndo(){histCommit();hideUndo();let n=0;while(HIST.length&&HIST[HIST.length-1].t>=UNDO_ARM&&n<50){histUndoQuiet(HIST.length-1);n++;}
  if(n){HIST_MUTE=true;save();HIST_MUTE=false;HIST_BASE=_snapshot();refresh();toast('Restored',n>1?plural(n,'change'):'Last change');}}
function histUndoQuiet(i){const e=HIST[i];if(!e)return;Object.keys(e.days).forEach(d=>_applyDay(d,e.days[d]));
  Object.keys(e.meta).forEach(k=>{if(e.meta[k]==null)delete D[META_UNALIAS[k.slice(2)]||k.slice(2)];else _applyMeta(k,e.meta[k]);});HIST.splice(i,1);histStore();_fixShape();}
function ago(t){const m=Math.round((Date.now()-t)/60000);return m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':plural(Math.round(m/1440),'day')+' ago';}
function openChanges(){histCommit();if(SH)swapSheet(sheetChanges);else openSheet(sheetChanges);}
function sheetChanges(){const l=HIST.map((e,i)=>({e,i})).reverse();
  return {title:'Recent changes',body:l.length?`<p class="muted small" style="margin-top:0">Restore puts those days back to how they were before that change. Last ${HIST_MAX} changes made on this device.</p>
    <div class="list">${l.map(({e,i})=>`<div class="li" style="--c:var(--blue)"><span class="lt"><b>${esc(e.label)}</b><span>${ago(e.t)}</span></span><button class="btn sm" onclick="histUndo(${i})">Restore</button></div>`).join('')}</div>`
    :`<p class="hint">Nothing to restore yet. Edits and deletes you make on this device show up here.</p>`,foot:DONE_FOOT};}

/* ---------- one-tap quick log ---------- */
function quickTrain(v){const work=sessionHasWork(cur);
  if(work){toast(v==='y'?'Already counted':'A session is logged','Your sets for this day are saved.');return;}
  const h=D.habits[cur]=D.habits[cur]||{};if(h.gym===v)delete h.gym;else h.gym=v;if(!Object.keys(h).length)delete D.habits[cur];save();refresh();}
function trainChips(){const tr=dayTrained(cur),no=!tr&&(D.habits[cur]||{}).gym==='n';
  return `<button class="chip${tr?' on':''}" onclick="quickTrain('y')" aria-pressed="${tr}">${ic('check')} Trained</button><button class="chip${no?' on no':''}" onclick="quickTrain('n')" aria-pressed="${no}">Didn't</button>`;}
function feelFaces(){const s=(D.dailyScore[cur]||{}).score;
  return `<div class="faces inline">${MOODS.map(m=>{const on=s!=null&&moodLabel(s)===m.l;return `<button class="face${on?' on':''}" style="--c:${m.c}" onclick="sSc('dailyScore',${m.v})" aria-pressed="${on}" aria-label="${m.l} day">${faceSVG(m.v)}${m.l}</button>`;}).join('')}</div>`;}
function quickLogCard(){const tr=homeOn('train'),mo=homeOn('mood');if(!tr&&!mo)return '';return `<section class="card tight qlog" aria-label="Quick log"><div class="qlrow"><span class="lab">Quick log</span>${tr?trainChips():''}</div>${mo?feelFaces():''}</section>`;}

/* ---------- catch-up: one small card for the most recent empty day, never older than 3 days ---------- */
function coreEmpty(d){return allSleep()[d]==null&&!allNutrition()[d]&&!studyDayMin(d)&&!(D.journal[d]&&String(D.journal[d]).trim());}
function catchSkip(){try{return JSON.parse(localStorage.getItem(KEY+':catchskip')||'{}')||{};}catch(e){return {};}}
function catchDismiss(d){const s=catchSkip(),o={_on:todayStr()};Object.keys(s).filter(k=>k>shift(todayStr(),-10)).forEach(k=>o[k]=1);o[d]=1;try{localStorage.setItem(KEY+':catchskip',JSON.stringify(o));}catch(e){}refresh();}
function catchUpDay(){const t=todayStr(),s=catchSkip();if(s._on===t)return null;for(let i=1;i<=3;i++){const d=shift(t,-i);if(D.since&&d<D.since)return null;if(coreEmpty(d))return s[d]?null:d;}return null;}
function catchUpCard(){if(cur!==todayStr())return '';const d=catchUpDay();if(!d)return '';const n=daysBetween(d,cur),nm=n===1?'Yesterday':new Date(d+'T00:00:00').toLocaleDateString('en-GB',{weekday:'long'});
  return `<div class="catchup"><span><b>${nm} is empty.</b> Fill it in?</span><button class="btn pri" onclick="openDay('${d}');openQuickFill()">Fill in</button><button class="iconbtn" onclick="catchDismiss('${d}')" aria-label="Dismiss">${ic('x')}</button></div>`;}

/* ---------- quick fill: sleep, food, study, how it felt, a journal line ---------- */
let QF=0,QF_ON=false;
function foodSheet(){return QF_ON?sheetQF:sheetFood;}
function qfStudy(){const l=D.study[cur]||[];return {body:`<p class="muted small" style="margin-top:0">Tap to add time to a module.</p>${mods().map(m=>{const v=studyDayMin(cur,m.id);
    return `<div class="qfmod"><span class="mdot" style="--c:${m.c}"></span><span class="nm"><b>${esc(m.name)}</b><em>${v?hm(v):'nothing yet'}</em></span>${[15,30,60].map(n=>`<button class="chip sm" onclick="qfAddStudy('${m.id}',${n})" aria-label="Add ${n} minutes to ${esc(m.name)}">+${n}</button>`).join('')}${v?`<button class="iconbtn" style="width:44px;height:44px" onclick="qfAddStudy('${m.id}',-1)" aria-label="Clear ${esc(m.name)}">${ic('x')}</button>`:''}</div>`;}).join('')}
    ${l.length?`<p class="muted small" style="margin-top:10px">Total ${hm(studyDayMin(cur))}.</p>`:''}`};}
function qfAddStudy(id,n){const m=modBy(id);if(!m)return;const l=D.study[cur]=D.study[cur]||[];
  if(n<0){D.study[cur]=l.filter(x=>{const mm=modOf(x);return !(mm&&mm.id===id);});if(!D.study[cur].length)delete D.study[cur];}
  else{const e=l.find(x=>x.mod===id&&!x.timer);if(e)e.minutes=(+e.minutes||0)+n;else l.push({subject:m.name,mod:id,minutes:n,notes:''});}
  save();refresh();}
function qfJournal(){const t=D.journal[cur]||'';return {body:`<div class="field"><label for="qf-j">One line about the day <span class="muted">(or more)</span></label>
    <textarea id="qf-j" class="inp" style="min-height:120px" placeholder="${esc(jPrompt(cur))}" oninput="qfJ(this.value)">${esc(t)}</textarea></div>`};}
function qfJ(v){if(String(v).trim()==='')delete D.journal[cur];else D.journal[cur]=v;save();}
const QF_STEPS=[['Sleep',()=>sheetSleep(),()=>allSleep()[cur]!=null],['Food',()=>sheetFood(),()=>!!allNutrition()[cur]],['Study',()=>qfStudy(),()=>studyDayMin(cur)>0],
  ['Journal',()=>qfJournal(),()=>!!(D.journal[cur]&&String(D.journal[cur]).trim())]];
function openQuickFill(){QF=0;QF_ON=true;openSheet(sheetQF,{noFocus:true,onClose:()=>{QF_ON=false;}});}
function sheetQF(){const s=QF_STEPS[QF],c=s[1](),last=QF===QF_STEPS.length-1,has=s[2]();
  return {title:`${s[0]} <span class="muted" style="font-size:14px;font-weight:600">${QF+1} of ${QF_STEPS.length}</span>`,noFocus:true,
    body:`<div class="qfbar" aria-hidden="true">${QF_STEPS.map((x,i)=>`<i class="${i<=QF?'on':''}"></i>`).join('')}</div>${editingLine()}${c.body}`,
    foot:`${QF?`<button class="btn" onclick="qfGo(-1)">Back</button>`:''}<button class="btn pri" onclick="qfGo(1)">${last?(has?'Done':'Skip and finish'):(has?'Next':'Skip')}</button>`};}
function qfGo(n){if(QF+n>=QF_STEPS.length){const d=cur;closeSheet();toast('Day filled in',dayShort(d));return;}QF=Math.max(0,QF+n);SL_TYPE=false;renderSheet(false,true);const b=document.getElementById('shb');if(b)b.scrollTop=0;}

/* ---------- add a workout after the fact: no timer, no rest bar ---------- */
function dayAddWorkout(){if(cur===todayStr()){KEEP_CUR=true;T('train');KEEP_CUR=false;return;}
  openSheet(()=>({title:'Add a workout',body:`${editingLine()}<div class="list">${sessList('back')}</div>
    <p class="muted small" style="margin-top:12px">No timer and no rest bar. Tick the sets you did, change any numbers, then tap Done.</p>`}));}
function backfillSession(type,routine){const old=D.workouts[cur]||{};
  D.workouts[cur]={type,label:routine||tLabel(type),note:old.note||'',exercises:buildExercises(type,{mode:'normal',short:false,routine}),back:true};
  if(D.habits[cur]&&D.habits[cur].gym==='n'){delete D.habits[cur].gym;if(!Object.keys(D.habits[cur]).length)delete D.habits[cur];}
  save();closeSheet(true);KEEP_CUR=true;T('train');KEEP_CUR=false;}

/* ---------- the day page ---------- */
let HDAY=null,KEEP_CUR=false,DP_W=false;
function openDay(d,quiet){if(!d||d>todayStr())return;const was=HDAY;HDAY=d;cur=d;HTAB='cal';calY=+d.slice(0,4);calM=+d.slice(5,7)-1;HSEL=d;DP_W=false;
  if(SH&&!quiet)closeSheet(true);
  const from=quiet||was?null:tapRect();
  if(tab!=='history'){KEEP_CUR=true;T('history');KEEP_CUR=false;}else{window.scrollTo(0,0);renderView(!was);}
  growFrom(from);}
function closeDay(){HDAY=null;cur=todayStr();window.scrollTo(0,0);renderView(true);}
function dayStep(n){if(!HDAY)return;const d=shift(HDAY,n);if(d>todayStr())return;openDay(d,true);}
function dayTrain(){KEEP_CUR=true;T('train');KEEP_CUR=false;}
function dayStatus(d){const w=D.workouts[d],o=dayOff(d),h=D.habits[d];
  if(sessionHasWork(d))return {t:tLabel(w.type)||'Trained',c:typeCol(w.type)};
  if(h&&h.gym==='y')return {t:'Trained',c:'var(--papaya)'};
  if(o==='sick')return {t:'Sick day',c:'var(--teal)'};
  if(o==='rest')return {t:'Rest day',c:'var(--violet)'};
  if((w&&w.type==='missed')||(h&&h.gym==='n'))return {t:'Skipped',c:'var(--red)'};
  return null;}
function daySummary(d){const b=[];if(sessionHasWork(d)){const s=sessionStats(d);b.push(plural(s.sets,'set'),kgn(s.vol)+' '+U()+'');}
  const sl=allSleep()[d];if(sl!=null)b.push(fmtH(sl)+' sleep');const n=allNutrition()[d];if(n&&n[1])b.push(Math.round(n[1])+' g protein');else if(n&&n[0])b.push(Math.round(n[0])+' kcal');
  const sm=studyDayMin(d);if(sm)b.push(hm(sm)+' study');
  if(D.journal[d]&&String(D.journal[d]).trim())b.push('journal page');const st=allSteps()[d];if(st&&!b.length)b.push((+st).toLocaleString('en-GB')+' steps');
  const x=b.join(' · ')||'Nothing logged yet.';return x[0].toUpperCase()+x.slice(1);}
function milestones(){return memo('milestones',()=>{const out=[];let n=0;
  trainedDays().forEach(d=>{n++;if(n===1||n%50===0)out.push({d,t:n===1?'First training day':n+'th training day'});});
  milestoneData().forEach(m=>m.hits.forEach(h=>out.push({d:h.d,t:`First ${h.p} ${U()} ${m.label.split(' ')[0].toLowerCase()}`})));
  let j=0;jEntries().slice().reverse().forEach(([d])=>{j++;if(j%50===0)out.push({d,t:j+'th journal page'});});
  return out.sort((a,b)=>a.d.localeCompare(b.d));});}
function dpLine(icn,c,html,fn){return `<button class="dpl" style="--c:${c}" onclick="${fn}"><span class="qi">${ic(icn)}</span><div style="flex:1;min-width:0">${html}</div>${ic('right','chev')}</button>`;}
function dpWorkout(d){const w=D.workouts[d];
  if(w&&isTrainingType(w.type)&&(w.exercises||[]).length){
    const st=sessionStats(d),pbs=sessionPBs(d),mins=w.start&&w.end&&w.end>w.start?Math.round((w.end-w.start)/60000):null,gs=(D.gymScore[d]||{}).score;let left=0;
    const rows=w.exercises.map((e,i)=>{
      if(e.skipped)return `<button class="dpex" onclick="openExercise(${i})"><span class="dpex-h"><b>${esc(e.name)}</b><em>Skipped</em></span>${e.skipTag||e.reason?`<span class="muted small">${esc([e.skipTag,e.reason].filter(Boolean).join(' · '))}</span>`:''}</button>`;
      const ds=(e.sets||[]).map((s,j)=>({s,j})).filter(x=>isDone(x.s));if(!ds.length){left++;return '';}
      const prev=prevExerciseSetsFor(e.name,d)||[];let vol=0;
      const chips=ds.map(({s,j})=>{const wt=num0(s.weight);if(wt!=null)vol+=wt*(+s.reps);const c=prev[j]&&isDone(prev[j])?cmpSet(s,prev[j]):null;let cls='';
        if(c){const sc=(c.w?(c.w.c==='up'?2:c.w.c==='down'?-2:0):0)+(c.r?(c.r.c==='up'?1:c.r.c==='down'?-1:0):0);cls=sc>0?' up':sc<0?' down':' same';}
        return `<span class="dset${cls}${s.failed?' fail':''}">${wt!=null?kg(wt)+' '+U()+' × ':''}${+s.reps}</span>`;}).join('');
      const wu=e.warmup&&isDone(e.warmup)?`<span class="dset wu">Warm-up ${num0(e.warmup.weight)!=null?kg(e.warmup.weight)+' '+U()+' × ':''}${+e.warmup.reps}</span>`:'';
      const pain=e.pain||(e.sets||[]).some(s=>s.pain)?`<span><span class="tag bad">${ic('alert')} ${esc((e.pain&&e.pain.note)||'Pain on a set')}</span></span>`:'';
      return `<button class="dpex" onclick="openExercise(${i})" aria-label="${esc(e.name)}, open details"><span class="dpex-h"><b>${esc(e.name)}</b><em>${vol?kgn(vol)+' '+U():''}</em></span><span class="dsets">${wu}${chips}</span>${pain}${e.reason?`<span class="muted small">${esc(e.reason)}</span>`:''}</button>`;}).join('');
    return `<div class="st">Workout<button class="lnk" onclick="dayTrain()">${ic('edit')} Edit sets</button></div>
    <section class="card" style="--c:${typeCol(w.type)}"><div class="row" style="flex-wrap:wrap;gap:8px"><span class="tag" style="background:color-mix(in srgb,var(--c) 22%,transparent);color:var(--c)">${esc(tLabel(w.type)||w.type)}</span>
      <span class="muted small">${plural(st.sets,'set')} · ${kgn(st.vol)} ${U()}${mins&&mins<300?' · '+mins+' min':''}</span>${gs!=null?`<span class="tag">Felt ${moodLabel(gs).toLowerCase()}</span>`:''}</div>
      ${pbs.length?`<div class="factors" style="margin-top:10px">${pbs.map(p=>`<span class="tag pbt">${ic('trophy')} ${p.label?PR_SHORT[p.type]+': ':''}${esc(p.exercise)} ${kg(p.weight)} ${U()} × ${p.reps}</span>`).join('')}</div>`:''}
      ${st.sets?`<div class="cmpkey" style="margin:10px 0 0" aria-label="Colour key, compared with the session before"><span>vs the time before</span><span><b class="up">▲</b> beat it</span><span><b class="same">=</b> matched</span><span><b class="down">▼</b> below</span></div>`:''}
      <div style="margin-top:8px">${rows||'<p class="muted small" style="margin:8px 0 0">Started, but no sets were logged.</p>'}</div>
      ${left&&st.sets?`<p class="muted small" style="margin:8px 0 0">${plural(left,'more exercise')} planned but not done.</p>`:''}
      <div class="row" style="margin-top:12px;gap:10px">${st.sets?`<button class="btn grow" onclick="openFinish(true)">Summary</button><button class="btn" onclick="openShareSession()" aria-label="Share this session">${ic('share')}</button>`:`<button class="btn grow" onclick="dayTrain()">${ic('edit')} Edit sets</button>`}</div></section>`;}
  const miss=w&&w.type==='missed';
  return `<div class="st">Workout</div>${miss?`<div class="dpcard"><b>Skipped session</b>${w.reason?`<div class="muted small">${esc(w.reason)}</div>`:''}</div>`:''}
    <button class="addrow" style="--c:var(--papaya)" onclick="dayAddWorkout()">${ic('dumbbell')}<span><b>Add a workout for this day</b><em>${d===todayStr()?'Start a session':'Pick the session, enter the sets after the fact'}</em></span>${ic('plus')}</button>`;}
function dpFood(d){const n=allNutrition()[d],g=D.macroGoals||{},own=D.nutrition[d]||{},meals=own.meals||[];
  if(!n||!(n[0]||n[1]))return `<button class="addrow" style="--c:var(--pink)" onclick="openLog('food')">${ic('food')}<span><b>Add food</b><em>Calories, protein, or a saved meal</em></span>${ic('plus')}</button>`;
  const cell=(v,goal,unit,c)=>`<div style="--c:${c}"><div class="big">${Math.round(v||0).toLocaleString('en-GB')} <small>${unit}${goal?' of '+goal.toLocaleString('en-GB'):''}</small></div>${goal?`<div class="gbar"><i style="width:${Math.min(100,Math.round((v||0)/goal*100))}%"></i></div>`:''}</div>`;
  return `<button class="dpcard" onclick="openLog('food')" aria-label="Food, edit"><span class="ed">${ic('edit')}</span><div class="two">${cell(n[0],g.cal,'kcal','var(--papaya)')}${cell(n[1],g.protein,'g protein','var(--pink)')}</div>
    ${n[2]||n[3]?`<div class="muted small" style="margin-top:10px">${[n[2]?Math.round(n[2])+' g carbs':'',n[3]?Math.round(n[3])+' g fat':''].filter(Boolean).join(' · ')}</div>`:''}
    ${meals.length?`<div class="factors" style="margin-top:10px">${meals.map(m=>`<span class="tag">${esc(m.n)}</span>`).join('')}</div>`:''}</button>`;}
function dpSleep(d){const sl=allSleep()[d],tm=(D.sleepTimes||{})[d]||{},c=sleepConsistency(d);
  if(sl==null)return `<button class="addrow" style="--c:var(--violet)" onclick="openLog('sleep')">${ic('moon')}<span><b>Add sleep</b><em>Hours, or bed and wake times</em></span>${ic('plus')}</button>`;
  return `<button class="dpcard" onclick="openLog('sleep')" aria-label="Sleep, edit"><span class="ed">${ic('edit')}</span><div class="big">${fmtH(sl)} <small>slept</small></div>
    ${tm.bed||tm.wake?`<div class="muted small" style="margin-top:8px">${[tm.bed?'Asleep '+esc(tm.bed):'',tm.wake?'Up '+esc(tm.wake):''].filter(Boolean).join(' · ')}</div>`:''}</button>`;}
function dpJournal(d){const jr=D.journal[d];
  if(jr&&String(jr).trim())return `<button class="jcard has" style="--c:${jAccent(d)};width:100%;text-align:left;margin-bottom:10px" onclick="openJournal('${d}')" aria-label="Journal, edit">${jHead(d)}<div class="jt">${esc(jr)}</div><div class="jgo">${ic('edit')} Edit · ${plural(jWords(jr),'word')}</div></button>`;
  return `<button class="addrow" style="--c:var(--violet)" onclick="openJournal('${d}',true)">${ic('journal')}<span><b>Write this page</b><em>${esc(jPrompt(d))}</em></span>${ic('plus')}</button>`;}
function dpStudy(d){const l=(D.study[d]||[]).filter(x=>+x.minutes||x.subject),by={};l.forEach(x=>{const m=modOf(x),k=m?m.id:'~'+(x.subject||'Study');(by[k]=by[k]||{n:m?m.name:(x.subject||'Study'),c:m?m.c:'var(--teal)',v:0}).v+=(+x.minutes||0);});
  const dls=(D.deadlines||[]).filter(x=>Math.abs(daysBetween(d,x.date))<=3).sort((a,b)=>a.date.localeCompare(b.date));
  if(!l.length&&!dls.length)return '';
  return `<div class="st">Study${l.length?`<em>${hm(studyDayMin(d))}</em>`:''}</div><button class="dpcard" onclick="openStudy()" aria-label="Study, edit"><span class="ed">${ic('edit')}</span>
    ${Object.values(by).map(x=>`<div class="row" style="margin-bottom:6px"><span class="mdot" style="--c:${x.c}"></span><span class="grow" style="min-width:0">${esc(x.n)}</span><b style="font-variant-numeric:tabular-nums">${hm(x.v)}</b></div>`).join('')||'<div class="muted small" style="margin-bottom:6px">No study logged.</div>'}
    ${dls.map(x=>{const n=daysBetween(d,x.date);return `<div class="muted small">${x.kind==='exam'?'Exam':'Deadline'}: <b style="color:var(--tx)">${esc(x.title||'Untitled')}</b> · ${n===0?'this day':n>0?plural(n,'day')+' later':plural(-n,'day')+' earlier'}</div>`;}).join('')}</button>`;}
function dpOther(d){const out=[],stp=allSteps()[d],sore=D.soreness[d],ms=D.measurements[d],bk=D.books[d],mood=D.dailyScore[d];
  if(stp!=null)out.push(dpLine('steps','var(--blue)',`<b>${(+stp).toLocaleString('en-GB')}</b> steps`,"openLog('steps')"));
  if(tickOn('creatine',d))out.push(dpLine('pill','var(--green)','Creatine taken',"toggleTick('creatine')"));
  if(sore&&Object.values(sore).some(v=>v))out.push(dpLine('body','var(--red)','Sore: '+Object.entries(sore).filter(([,v])=>v).map(([k,v])=>`${esc(k)} (${SORE_LVL[v]?SORE_LVL[v].toLowerCase():v})`).join(', '),"openLog('soreness')"));
  if(ms&&Object.values(ms).some(v=>v!=null))out.push(dpLine('ruler','var(--teal)',MEAS_FIELDS.filter(([k])=>ms[k]!=null).map(([k,l])=>`${l.replace(' (cm)','')} <b>${ms[k]}</b>`).join(' · ')+' cm',"openLog('measure')"));
  if(bk&&bk.some(x=>x.title||x.pages))out.push(dpLine('book','var(--amber)',bk.filter(x=>x.title||x.pages).map(bkDayLine).join('<br>'),"openSheet(sheetReading)"));
  if(D.weight[d]!==undefined)out.push(`<div class="dpl" style="--c:#C3CBD8"><span class="qi">${ic('scale')}</span><div style="flex:1;min-width:0">Weigh-in ${DP_W?`<b>${kg(D.weight[d])} ${U()}</b>`:''}</div>${DP_W?`<button class="btn sm" onclick="openLog('weight')">${ic('edit')} Edit</button>`:`<button class="private" onclick="DP_W=true;refresh()" aria-label="Weight hidden. Tap to show.">${ic('eyeoff')} Show</button>`}</div>`);
  const add=[];if(stp==null)add.push(['steps','Steps',"openLog('steps')"]);if(!tickOn('creatine',d))add.push(['pill','Creatine',"toggleTick('creatine')"]);
  if(!(sore&&Object.values(sore).some(v=>v)))add.push(['body','Soreness',"openLog('soreness')"]);if(!(D.study[d]||[]).length)add.push(['cap','Study','openStudy()']);
  if(D.weight[d]===undefined)add.push(['scale','Weigh-in',"openLog('weight')"]);if(!(bk&&bk.length))add.push(['book','Reading',"openLog('reading')"]);
  return `${out.length?`<div class="st">Also logged</div><section class="card tight" style="padding-top:4px;padding-bottom:4px">${out.join('')}</section>`:''}
    ${add.length?`<div class="st">Add</div><div class="dp-marks">${add.map(([i,l,fn])=>`<button class="chip sm" onclick="${fn}">${ic(i)} ${l}</button>`).join('')}</div>`:''}`;}
function dpOnThisDay(d){const dt=new Date(d+'T00:00:00'),at=(y,m)=>{const x=new Date(dt.getFullYear()+y,dt.getMonth()+m,1),len=new Date(x.getFullYear(),x.getMonth()+1,0).getDate();x.setDate(Math.min(dt.getDate(),len));return fmt(x);};
  const it=[['A month before',at(0,-1)],['A year before',at(-1,0)]].map(([lbl,x])=>{const tr=sessionHasWork(x),jr=D.journal[x]&&String(D.journal[x]).trim();if(!tr&&!jr)return '';const s=tr?sessionStats(x):null;
    return `<button class="otd" onclick="openDay('${x}')"><em>${lbl} · ${nice(x).a} ${x.slice(0,4)}</em>${tr?`<b>${esc(tLabel(D.workouts[x].type)||'Gym')} · ${plural(s.sets,'set')} · ${kgn(s.vol)} ${U()}</b>`:''}${jr?`<span>${esc(String(jr).slice(0,220))}</span>`:''}</button>`;}).join('');
  return it?`<div class="st">On this day</div><section class="card tight">${it}</section>`:'';}
function dayPage(d){
  const t=todayStr(),isT=d===t,stt=dayStatus(d),m=markOf(d)||{},term=termFor(d),ms=milestones().filter(x=>x.d===d),off=dayOff(d),catchup=d<t&&coreEmpty(d),mood=(D.dailyScore[d]||{}).score;
  return `<header class="dp-h"><button class="iconbtn" onclick="closeDay()" aria-label="Back to the calendar">${ic('calendar')}</button>
      <div class="dp-t"><h1>${isT?'Today':dayShort(d)}</h1><div class="sub">${isT?longDate(d):new Date(d+'T00:00:00').toLocaleDateString('en-GB',{weekday:'long'})+' · '+d.slice(0,4)}${term?' · '+esc(term.label):''}</div></div>
      <button class="iconbtn" onclick="dayStep(-1)" aria-label="Previous day">${ic('left')}</button><button class="iconbtn" onclick="dayStep(1)" aria-label="Next day" ${isT?'disabled style="opacity:.35"':''}>${ic('right')}</button></header>
    ${isT?'':`<div class="editing" role="status">${ic('edit')}<span>Editing <b>${dayShort(d)}</b></span><button class="btn sm" onclick="openDay('${t}')">Today</button></div>`}
    <div class="dp-sum">${stt?`<span class="tag" style="background:color-mix(in srgb,${stt.c} 22%,transparent);color:${stt.c}">${esc(stt.t)}</span>`:''}${m.note?`<span class="tag warn">${esc(m.note)}</span>`:''}${ms.map(x=>`<span class="tag pbt">${ic('flag')} ${esc(x.t)}</span>`).join('')}<p>${daySummary(d)}</p></div>
    <div class="dp-marks" aria-label="Mark this day">${trainChips()}<button class="chip${off==='rest'?' on rest':''}" onclick="setMark('rest')" aria-pressed="${off==='rest'}">${ic('bed')} Rest</button><button class="chip${off==='sick'?' on sick':''}" onclick="setMark('sick')" aria-pressed="${off==='sick'}">Sick</button><button class="chip${m.note?' on no':''}" onclick="openDayNote()">${ic('edit')} ${m.note?'Note':'Add note'}</button></div>
    ${catchup?`<button class="btn pri big block" style="margin-bottom:4px" onclick="openQuickFill()">${ic('bolt')} Quick fill this day</button>`:''}
    ${dpWorkout(d)}

    <div class="st">Journal</div>${dpJournal(d)}
    ${catchup?`<div class="st">Log this day<em>${loggedCount()} of ${quickList().length}</em></div>${quickGrid()}`
      :`<div class="st">Food</div>${dpFood(d)}<div class="st">Sleep</div>${dpSleep(d)}${dpStudy(d)}${dpOther(d)}`}
    ${dpOnThisDay(d)}
    <div class="row" style="margin-top:18px;gap:10px">${catchup?'':`<button class="btn grow" onclick="openQuickFill()">${ic('bolt')} Quick fill</button>`}<button class="btn grow" onclick="openChanges()">${ic('history')} Changes</button></div>`;}
/* what sits under the calendar: milestones and day notes for the month */
function monthExtras(){const mk=monthKey(),nt=Object.keys(D.marks||{}).filter(d=>d.startsWith(mk)&&D.marks[d]&&(D.marks[d].note||D.marks[d].k)).sort(),ms=milestones().filter(x=>x.d.startsWith(mk));
  const rows=ms.map(x=>({d:x.d,i:'flag',t:esc(x.t)})).concat(nt.map(d=>{const m=D.marks[d];return {d,i:m.k==='sick'?'alert':m.k==='rest'?'bed':'edit',t:esc([m.k==='sick'?'Sick day':m.k==='rest'?'Rest day':'',m.note].filter(Boolean).join(' · '))};})).sort((a,b)=>a.d.localeCompare(b.d));
  return rows.length?`<section class="mextra">${rows.map(r=>`<button class="mrow" onclick="openDay('${r.d}')">${ic(r.i)}<b>${nice(r.d).a}</b><span>${r.t}</span></button>`).join('')}</section>`
    :'';}
/* swipe left and right between days */
(function(){let x0=null,y0=0,ok=false;
  document.addEventListener('touchstart',e=>{const t=e.touches[0];ok=tab==='history'&&!!HDAY&&!SH&&e.touches.length===1&&!(e.target.closest&&e.target.closest('input,textarea,select,.dp-marks,.ltchart,.ltab'));x0=t.clientX;y0=t.clientY;},{passive:true});
  document.addEventListener('touchend',e=>{if(!ok||x0==null)return;const t=e.changedTouches[0],dx=t.clientX-x0,dy=t.clientY-y0;x0=null;if(Math.abs(dx)>70&&Math.abs(dx)>2.2*Math.abs(dy))dayStep(dx<0?1:-1);},{passive:true});})();
