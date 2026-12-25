/* =====================================================================
   Today: a glance, not a form. Readiness, what to train, this week,
   and one-tap logs. Body weight never shows here (privacy).
   ===================================================================== */
const MOODS=[{v:20,l:'Rough',c:'var(--red)'},{v:40,l:'Meh',c:'var(--amber)'},{v:60,l:'Okay',c:'var(--yellow)'},{v:80,l:'Good',c:'var(--green)'},{v:95,l:'Great',c:'var(--teal)'}];
function moodLabel(s){return s>=88?'Great':s>=70?'Good':s>=50?'Okay':s>=30?'Meh':'Rough';}
function faceSVG(v){const m=v>=88?'M7.5 13.5c1.2 2 2.7 3 4.5 3s3.3-1 4.5-3':v>=70?'M8 14c1 1.3 2.3 2 4 2s3-.7 4-2':v>=50?'M8.5 15h7':v>=30?'M8.5 15.5c1-.8 2.2-1.2 3.5-1.2s2.5.4 3.5 1.2':'M8 16c1-1.4 2.4-2.1 4-2.1s3 .7 4 2.1';
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M9 9.5h.01M15 9.5h.01"/><path d="${m}"/></svg>`;}

const QUICK=[
  {k:'sleep',l:'Sleep',c:'var(--violet)',i:'moon',val:()=>{const v=allSleep()[cur];return v!=null?fmtH(v):null;},pct:()=>{const v=allSleep()[cur];return v!=null?v/8:null;}},
  {k:'food',l:'Food',c:'var(--pink)',i:'food',val:()=>{const n=allNutrition()[cur];return n&&(n[0]||n[1])?(n[1]?Math.round(n[1])+'g':Math.round(n[0])+''):null;},pct:()=>{const n=allNutrition()[cur],g=(D.macroGoals||{}).protein;return n&&g?(n[1]||0)/g:null;}},
  {k:'steps',l:'Steps',c:'var(--blue)',i:'steps',val:()=>{const s=allSteps()[cur];return s!=null?(s>=1000?(Math.round(s/100)/10)+'k':String(s)):null;},pct:()=>{const s=allSteps()[cur];return s!=null?s/((D.macroGoals||{}).steps||10000):null;}},
  {k:'creatine',l:'Creatine',c:'var(--green)',i:'pill',val:()=>tickOn('creatine')?'Taken':null},
  {k:'weight',l:'Weigh-in',c:'#C3CBD8',i:'scale',val:()=>D.weight[cur]!==undefined?(P().hideWeight?'Logged':kg(D.weight[cur])+' '+U()):null},
  {k:'study',l:'Study',c:'var(--teal)',i:'cap',val:()=>{const m=studyDayMin(cur);return m?hm(m):null;},pct:()=>{const m=studyDayMin(cur),t=studyWeekTarget()/5;return m&&t?m/t:null;}},
  {k:'reading',l:'Books',c:'var(--amber)',i:'book',val:()=>{const b=D.books[cur];if(!Array.isArray(b)||!b.length)return null;const p=b.reduce((a,x)=>a+(+(x&&x.pages)||0),0);return p?p+' pages':'Read';}}
];
const MORE=[
  {k:'soreness',l:'Soreness',s:'How sore, and where',c:'var(--red)',i:'body'},
  {k:'measure',l:'Measurements',s:'Arms, chest, waist, thighs',c:'var(--teal)',i:'ruler'},
  {k:'reading',l:'Reading',s:'Your books and pages',c:'var(--amber)',i:'book'}
];
/* two rings on the food tile: calories outside, protein inside, each against its goal */
function foodRings(){const n=allNutrition()[cur]||[],g=D.macroGoals||{},arc=(r,p,c)=>{const C=2*Math.PI*r,f=Math.max(0,Math.min(1,p||0));
    return `<circle cx="20" cy="20" r="${r}" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="4.5"/><circle cx="20" cy="20" r="${r}" fill="none" stroke="${c}" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="${(C*f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 20 20)"/>`;};
  return `<svg class="frings" viewBox="0 0 40 40" aria-hidden="true">${arc(16,g.cal?(n[0]||0)/g.cal:0,'var(--papaya)')}${arc(9.5,g.protein?(n[1]||0)/g.protein:0,'var(--pink)')}</svg>`;}
function nowHour(){return typeof window.FORCE_HOUR==='number'?window.FORCE_HOUR:new Date().getHours();}
/* evening layout: what you did first, then journal and mood. Also used when looking back at an older day. */
function isEvening(){return cur!==todayStr()||nowHour()>=17||(sessionHasWork(cur)&&!sessionLive(cur));}
function quickList(){const h=homeCfg(),ks=h.t.filter(homeOn);if(P().weightHome)ks.push('weight');return ks.map(k=>QUICK.find(q=>q.k===k)).filter(Boolean);}
function vToday(){
  const term=termStatus(),eve=isEvening(),done=sessionHasWork(cur)&&!sessionLive(cur);
  const top=`<header class="hdr greet"><button class="iconbtn gearbtn" onclick="openSettings()" aria-label="Settings">${ic('gear')}</button><div class="grow"><h1>${cur===todayStr()?greeting():longDate(cur)}${cur===todayStr()&&P().name?', '+esc(P().name):''}</h1>
      <div class="sub">${cur===todayStr()?longDate(cur):cur.slice(0,4)}${term?' · '+esc(term):''}</div></div></header>
  ${pastPill()}${PV?'':tipHTML('today')}@@STUDY@@`;
  const study=homeOn('study');
  const parts={left:()=>leftToday(),ready:()=>heroCard(),
    train:()=>(eve&&done?dayDoneCard():todayTrain())+weightHomeCard()+todayNudges(),
    tiles:()=>quickList().length?`<div class="st">Log ${cur===todayStr()?'today':'this day'}</div>${quickGrid()}`:'',
    journal:()=>eve?journalCard():journalRow(),year:()=>yearDotsToday(),focus:()=>focusCard()};
  const order=homeCfg().c.filter(homeOn),body=order.map(k=>{const h=parts[k]?parts[k]():'';return PV?`<div data-sec="${k}">${h}</div>`:h;}).join('');
  return `${top.replace('@@STUDY@@',study?focusBar()+deadlineStrip()+examBanner():'')}${body}${order.includes('train')?'':weightHomeCard()+todayNudges()}${homeEmpty(order)}${recapPrompt()}${reviewPrompt()}`;
}
function loggedCount(){return quickList().filter(q=>q.val()).length;}
/* evening: the day so far in one card */
function dayDoneCard(){const w=D.workouts[cur],tr=sessionHasWork(cur),bits=[];
  const sl=allSleep()[cur],st=allSteps()[cur],n=allNutrition()[cur],sm=studyDayMin(cur);
  if(sl!=null&&homeOn('sleep'))bits.push(`${ic('moon')}${fmtH(sl)}`);if(n&&n[1]&&homeOn('food'))bits.push(`${ic('food')}${Math.round(n[1])}g protein`);if(st!=null&&homeOn('steps'))bits.push(`${ic('steps')}${(+st).toLocaleString('en-GB')}`);if(sm&&homeOn('study'))bits.push(`${ic('cap')}${hm(sm)} study`);if(tickOn('creatine',cur)&&homeOn('creatine'))bits.push(`${ic('pill')}Creatine`);
  let head;
  if(tr){const s=sessionStats(cur),pbs=sessionPBs(cur);head=`<div class="k">${ic('check')} ${cur===todayStr()?'Trained today':'Trained'}</div><div class="t">${esc(tLabel(w.type)||'Gym')}</div>
      <div class="s">${plural(s.sets,'set')} · ${kgn(s.vol)} ${U()} moved${pbs.length?` · <b style="color:#DDB8FF">${plural(pbs.length,'PB')}</b>`:''}</div>`;}
  else if(w&&w.type==='rest')head=`<div class="k">${ic('bed')} Rest day</div><div class="t">Recovery counts too</div>`;
  else if(!bits.length)return '';
  else head=`<div class="k">${ic('today')} ${cur===todayStr()?'Today so far':'That day'}</div>`;
  return `<section class="card daydone${tr?' tr':''}">${head}${bits.length?`<div class="jchips" style="margin:12px 0 0">${bits.map(b=>`<span class="jchip">${b}</span>`).join('')}</div>`:''}
    ${tr?`<div class="row" style="margin-top:14px;gap:10px"><button class="btn grow" onclick="T('train')">View session</button><button class="btn" onclick="openShareSession()" aria-label="Share">${ic('share')}</button></div>`:''}</section>`;}
function moodRow(){const s=(D.dailyScore[cur]||{}).score;
  return `<div class="st">How was ${cur===todayStr()?'today':'it'}?${s!=null?`<button class="lnk" onclick="openLog('mood')">Add a note</button>`:''}</div>
  <div class="faces inline">${MOODS.map(m=>{const on=s!=null&&moodLabel(s)===m.l;return `<button class="face${on?' on':''}" style="--c:${m.c}" onclick="sSc('dailyScore',${m.v})" aria-pressed="${on}">${faceSVG(m.v)}${m.l}</button>`;}).join('')}</div>`;}
function examBanner(){const p=examPeriodFor(cur);if(!p||P().examMode==='off')return '';
  return `<div class="card tight row" style="border-color:rgba(242,194,48,.4);background:rgba(242,194,48,.08)">${ic('cap')}<div class="grow"><b>${esc(p.label)}</b><div class="muted small">Lighter plan is on: ${weekTarget(weekStart(cur))} sessions a week and steady weights keep your strength while you revise.</div></div></div>`;}
function deloadCard(){const ws=weekStart(cur);if(cur!==todayStr())return '';
  if(isDeload(ws))return `<div class="nudge" style="--c:var(--blue)">${ic('pause')}<span><b>Deload week</b>Targets are about 90% until Sunday.</span><button class="btn sm" onclick="setDeload('${ws}',false)">Undo</button></div>`;
  const d=deloadSuggest();if(!d)return '';
  return `<div class="nudge one" style="--c:var(--blue)">${ic('pause')}<span>Lighter week? <em>${esc(d.why)}</em></span><button class="btn sm" onclick="setDeload('${ws}',true)">Yes</button><button class="iconbtn" onclick="setDeload('${ws}',false)" aria-label="Not now">${ic('x')}</button></div>`;}

/* ---------- muscle freshness and the week ---------- */
/* days a muscle needs before it counts as fresh again: bigger muscles take longer */
const RECOVER={chest:3,back:3,lats:3,quads:3,hamstrings:3,glutes:3,shoulders:2,biceps:2,triceps:2,forearms:2,core:2,calves:2};
function muscleLastOn(k,d){return memo('mlo:'+k+':'+d,()=>{const ds=Object.keys(D.workouts).filter(x=>x<=d&&sessionHasWork(x)).sort().reverse();
  for(const x of ds){if((D.workouts[x].exercises||[]).some(e=>!e.skipped&&doneSets(e).length&&((muscleOf(e.name)||{})[k]||0)>=.5))return x;}return null;});}
function freshness(d){d=d||cur;const type=suggestedType(d),pd=type?planDay(type):null,ks=new Set();
  if(pd)pd.ex.forEach(e=>Object.entries(muscleOf(e.name)||{}).forEach(([k,f])=>{if(f>=.9)ks.add(k);}));
  if(!ks.size)MUSCLES.forEach(m=>{const l=muscleLastOn(m.k,d);if(l&&daysBetween(l,d)<=28)ks.add(m.k);});
  const fresh=[],tired=[];ks.forEach(k=>{const l=muscleLastOn(k,d),g=l?daysBetween(l,d):null;if(g==null||g>=(RECOVER[k]||2))fresh.push(k);else tired.push({k,g});});
  tired.sort((a,b)=>a.g-b.g);return {fresh,tired,any:ks.size>0};}
function mList(ks){const n=ks.map(k=>muscleName(k).toLowerCase());if(n.length>3)return n.slice(0,3).join(', ')+` and ${n.length-3} more`;return n.length>1?n.slice(0,-1).join(', ')+' and '+n[n.length-1]:n[0]||'';}
function freshLine(d){const f=freshness(d),bits=[];if(!f.any)return 'Log a session and this shows which muscles are fresh.';
  if(f.fresh.length)bits.push(mList(f.fresh)+' fresh');
  f.tired.slice(0,2).forEach(t=>bits.push(`${muscleName(t.k).toLowerCase()} trained ${t.g===0?'today':t.g===1?'yesterday':t.g+' days ago'}`));
  const l=bits.join(' · ');return l.charAt(0).toUpperCase()+l.slice(1);}
function startCard(){
  const w=D.workouts[cur];
  if(w&&isTrainingType(w.type)&&((w.exercises||[]).length||w.start)){
    const st=sessionStats(cur),pbs=sessionPBs(cur);
    if(w.end||(sessionHasWork(cur)&&!sessionLive(cur)))return `<section class="card start"><div class="k">${ic('check')} Session done</div><div class="t">${esc(tLabel(w.type,w))}</div>
      <div class="s">${plural(st.sets,'set')} · ${kgn(st.vol)} ${U()} moved${pbs.length?` · <b style="color:#DDB8FF">${plural(pbs.length,'PB')}</b>`:''}</div>
      <div class="acts"><button class="btn" onclick="T('train')">View session</button><button class="btn" onclick="openShareSession()" aria-label="Share">${ic('share')}</button></div></section>`;
    const pct=st.total?st.sets/st.total:0;
    return `<section class="card start"><div class="k">${ic('timer')} In progress</div><div class="t">${esc(tLabel(w.type,w))}</div>
      <div class="s">${st.total?`${st.sets} of ${st.total} sets done`:'No exercises yet'}${w.short?' · short session':''}</div><div class="prog"><i style="width:${Math.round(pct*100)}%"></i></div>
      <div class="acts" style="grid-template-columns:1fr"><button class="btn pri big" onclick="T('train')">${ic('play')} Continue</button></div></section>`;
  }
  if(w&&(w.type==='rest'||w.type==='missed'))return `<section class="card start"><div class="k">${ic(w.type==='rest'?'bed':'alert')} ${w.type==='rest'?'Rest day':'Missed session'}</div>
    <div class="t">${w.type==='rest'?'Recovery counts too':'Logged as missed'}</div><div class="s">${w.type==='rest'?'Rest days never break your weekly streak.':'No stress. Your weekly target is what matters.'}</div>
    <div class="acts" style="grid-template-columns:1fr"><button class="btn" onclick="openSessionPicker()">Change</button></div></section>`;
  const type=suggestedType(cur);
  if(!type)return `<section class="card start"><div class="k">${ic('dumbbell')} Training</div><div class="t">Build your plan</div><div class="s">Choose your days and exercises once. After that, starting a session is one tap.</div>
    <div class="acts" style="grid-template-columns:1fr auto"><button class="btn pri big" onclick="openPlan()">${ic('plus')} Build your plan</button><button class="btn big" onclick="openSessionPicker()" aria-label="Log a session without a plan">${ic('grid')}</button></div></section>`;
  const last=lastSessionBefore(cur),gap=last?daysBetween(last,cur):null,mode=sessionMode(cur);
  const why=mode==='deload'?'Deload week: about 90%, on purpose.':mode==='maintain'?'Exam mode: steady weights, two working sets.':gap!=null&&gap>21?`It's been ${Math.round(gap/7)} weeks. Targets start at 90% to ease you back in.`:gap!=null?`Last trained ${gap===0?'today':gap===1?'yesterday':gap+' days ago'}.`:'Your first session in the app.';
  return `<section class="card start"><div class="k">Next in your plan</div><div class="t">${esc(tLabel(type))}</div><div class="s">${why}</div>
    <div class="acts three"><button class="btn pri big" onclick="startSession('${type}')">${ic('play')} Start</button><button class="btn big" onclick="startSession('${type}',{short:true})" aria-label="Short on time: 25 minute version">${ic('timer')} 25m</button><button class="btn big" onclick="openSessionPicker()" aria-label="Choose a different session">${ic('grid')}</button></div></section>`;
}
function sessBtn(c,icn,t,sub,fn,chev){return `<button class="li" style="--c:${c}" onclick="${fn}"><span class="qi">${ic(icn)}</span><span class="lt"><b>${t}</b>${sub?`<span>${sub}</span>`:''}</span>${chev===false?'':ic('right','chev')}</button>`;}
/* the user's days, saved routines and an empty session. kind: 'pick' (sheet, replaces), 'train' (Train tab), 'back' (filling in a past day) */
function sessList(kind,skip){
  const pre=kind==='pick'?'closeSheet(true);':'',rp=kind==='pick'?',{replace:true}':'';
  const go=id=>kind==='back'?`backfillSession('${id}')`:`${pre}startSession('${id}'${rp})`;
  const days=planDays().filter(p=>p.id!==skip).map(p=>{const l=lastOfType(p.id,cur);return sessBtn(typeCol(p.id),'dumbbell',esc(p.name),l?'Last done '+nice(l).a:plural(p.ex.length,'exercise'),go(p.id));}).join('');
  const rts=Object.keys(D.templates||{}).map((n,i)=>sessBtn('var(--blue)','copy',esc(n),'Saved routine',kind==='back'?`backfillRoutine(${i})`:`${pre}startRoutine(${i}${kind==='pick'?',true':''})`)).join('');
  return days+rts+sessBtn('var(--tx2)','plus','Empty session','Add exercises as you go',go('free'));}
function openWeekSettings(){const ws=weekStart(cur);openSheet(()=>({title:'Weekly target',body:`<p class="muted">Training days you aim for each week. A training day is any day with a logged session or marked as trained. Exam weeks drop to 2 automatically. Days you mark as sick lower that week's target, and rest days never count against you.</p>
  <div class="chiprow" style="margin:6px 0 16px">${[2,3,4,5,6].map(n=>`<button class="chip${P().weeklyTarget===n?' on':''}" style="min-width:56px;justify-content:center" onclick="setPref('weeklyTarget',${n})">${n}</button>`).join('')}</div>
  <div class="li" style="--c:var(--violet)"><span class="qi">${ic('pause')}</span><span class="lt"><b>Pause this week</b><span>Ill, away or a heavy deadline week? Your streak carries on.</span></span>
    <button class="tgl${weekPaused(ws)?' on':''}" onclick="togglePauseWeek('${ws}')" role="switch" aria-checked="${weekPaused(ws)}" aria-label="Pause this week"></button></div>`,foot:`<button class="btn pri" onclick="closeSheet()">Done</button>`}));}

function reviewPrompt(){const dow=new Date().getDay();if(cur!==todayStr()||(dow!==0&&dow!==1))return '';
  const ws=dow===0?weekStart(todayStr()):shift(weekStart(todayStr()),-7),r=weekReview(ws);
  return `<div class="st">Your week</div><button class="card review" style="text-align:left;width:100%;display:block" onclick="openReview('${ws}')">
    <div class="muted small">${r.label}</div><div class="vd">${esc(r.verdict)}</div>
    <div class="row muted small">${ic('right')} See your weekly review</div></button>`;}

/* ---------- quick logs ---------- */
function quickTick(){toggleTick('creatine');const on=tickOn('creatine');if(on){const n=tickStreak('creatine');toast('Creatine logged',n>1?`${n}-day streak`:'Nice. Same time tomorrow.');}}
function openLog(k){if(k==='food'&&foodTab()&&tab!=='history'){if(SH)closeSheet(true);KEEP_CUR=true;T('food');KEEP_CUR=false;return;}if(k==='food'&&needMacroAsk()){openMacroAsk();return;}if(k==='sleep')sleepTipSeen();if(k==='reading'){openBooks();return;}if(k==='journal'){openJournal(cur);return;}if(k==='study'){openStudy();return;}const f={sleep:sheetSleep,food:sheetFood,steps:sheetSteps,weight:sheetWeight,mood:sheetMood,soreness:sheetSoreness,measure:sheetMeasure,reading:sheetReading}[k];if(f)openSheet(f);}
function openLogMore(){openSheet(()=>({title:'Log something else',body:`<div class="list">${P().weightHome?'':`<button class="li" style="--c:#C3CBD8" onclick="swapSheet(sheetWeight)"><span class="qi">${ic('scale')}</span><span class="lt"><b>Weigh-in</b><span>Private. Stays hidden unless you choose to show it.</span></span>${D.weight[cur]!==undefined?`<span class="tag good">${ic('check')} Done</span>`:ic('right','chev')}</button>`}${MORE.filter(m=>m.k!=='reading'||homeOn('reading')||(D.shelf||[]).length).map(m=>`<button class="li" style="--c:${m.c}" onclick="${m.k==='reading'?'openBooks()':`swapSheet(${{soreness:'sheetSoreness',measure:'sheetMeasure'}[m.k]})`}"><span class="qi">${ic(m.i)}</span><span class="lt"><b>${m.l}</b><span>${m.s}</span></span>${moreDone(m.k)?`<span class="tag good">${ic('check')} Done</span>`:ic('right','chev')}</button>`).join('')}</div>`}));}
function moreDone(k){return k==='soreness'?Object.keys((D.soreness||{})[cur]||{}).length>0:k==='measure'?Object.values((D.measurements||{})[cur]||{}).some(v=>v!=null):
  k==='study'?((D.study[cur]||[]).length>0):k==='reading'?((D.books[cur]||[]).length>0):false;}
const DONE_FOOT=`<button class="btn pri" onclick="closeSheet()">Done</button>`;
function sheetWeight(){const v=D.weight[cur];
  return {title:'Weigh-in',body:`<div class="row" style="align-items:flex-start;margin-bottom:14px">${ic('eyeoff')}<p class="muted small" style="margin:0">Private by default: your weight stays off Today unless you turn on the weight chart in Your goals, and everywhere else it stays hidden until you tap Show.</p></div>
    <div class="field"><label for="w-in">Body weight (${U()})</label><div class="row"><input id="w-in" class="inp num${P().hideWeight?' masked':''}" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" value="${v!==undefined?inU(v):''}" placeholder="${U()}" onchange="logWeight(this.value)">
      <button class="iconbtn" onclick="toggleMask(this)" aria-label="Show the number while typing" aria-pressed="${!P().hideWeight}">${ic(P().hideWeight?'eye':'eyeoff')}</button></div></div>
    ${v!==undefined?`<button class="btn danger block hold" style="margin-top:12px" data-hold="setW('');toast('Weigh-in removed')" aria-label="Hold to remove this weigh-in">${ic('trash')} Hold to remove weigh-in</button>`:''}`,foot:DONE_FOOT};}
function logWeight(raw){const v=String(raw||'').replace(',','.').trim();if(v===''){setW('');return;}const n=fromU(parseFloat(v));
  if(isNaN(n)||n<25||n>350){toast("That doesn't look right",`Enter your weight in ${U()}, e.g. ${isLb()?'181.5':'82.4'}`,'bad');return;}setW(String(Math.round(n*100)/100));toast('Weigh-in saved',P().hideWeight?'Kept private':'');}
function toggleMask(b){const i=document.getElementById('w-in');if(!i)return;const m=i.classList.toggle('masked');b.innerHTML=ic(m?'eye':'eyeoff');b.setAttribute('aria-pressed',String(!m));}
function sheetMood(){const e=D.dailyScore[cur]||{score:null,notes:''},s=e.score;
  return {title:'How was today?',body:`<div class="faces">${MOODS.map(m=>`<button class="face${s!=null&&moodLabel(s)===m.l?' on':''}" style="--c:${m.c}" onclick="sSc('dailyScore',${m.v})" aria-pressed="${s!=null&&moodLabel(s)===m.l}">${faceSVG(m.v)}${m.l}</button>`).join('')}</div>
    <div class="field" style="margin-top:14px"><label for="mood-n">What made it that kind of day? <span class="muted">(optional)</span></label><textarea id="mood-n" class="inp" style="min-height:90px" oninput="sSn('dailyScore',this.value)">${esc(e.notes||'')}</textarea></div>`,foot:DONE_FOOT};}
function sheetSoreness(){const s=(D.soreness||{})[cur]||{};
  return {title:'Soreness',back:'openLogMore()',body:`<p class="muted small" style="margin-top:0">Tap how each area feels.</p>${SORE_PARTS.map(p=>`<div class="field" style="margin-bottom:12px"><span class="lab">${p}</span><div class="chiprow">${SORE_LVL.map((l,i)=>`<button class="chip${s[p]===i?' on':''}" onclick="sSore('${p}',${i})">${l}</button>`).join('')}</div></div>`).join('')}`,foot:DONE_FOOT};}
function sheetMeasure(){const m=(D.measurements||{})[cur]||{};
  return {title:'Measurements',back:'openLogMore()',body:`<div class="stack">${MEAS_FIELDS.map(([k,l])=>`<div class="field"><label for="ms-${k}">${l}</label><input id="ms-${k}" class="inp num" type="number" inputmode="decimal" step="0.1" value="${m[k]!=null?m[k]:''}" onchange="sMeas('${k}',this.value)"></div>`).join('')}</div>`,foot:DONE_FOOT};}
