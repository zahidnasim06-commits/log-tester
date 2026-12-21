/* =====================================================================
   T2.1 Today and Train: the session deck, "What's left", round log tiles
   and the habit-style week.
   ===================================================================== */
const DECK_SHORT={};
/* plan days, starting with the one that is next, so the first card is always the right one */
function deckDays(){const days=planDays(),s=suggestedType(cur),i=Math.max(0,days.findIndex(d=>d.id===s));return {days:days.slice(i).concat(days.slice(0,i)),s};}
function dayMuscles(pd){const m={};(pd.ex||[]).forEach(e=>Object.entries(muscleOf(e.name)||{}).forEach(([k,f])=>{m[k]=Math.max(m[k]||0,f);}));return m;}
function dayMins(pd,short){
  if(short){const n=shortPick(pd.ex.map(e=>({name:e.name}))).length;return Math.max(10,Math.round((n*2*2.6+5)/5)*5);}
  const ds=Object.keys(D.workouts).filter(d=>d<cur&&D.workouts[d].type===pd.id&&sessionHasWork(d)).sort().slice(-5);
  const m=ds.map(d=>{const w=D.workouts[d];return w.start&&w.end?(w.end-w.start)/60000:null;}).filter(x=>x&&x>8&&x<240);
  if(m.length>=2)return Math.round(m.reduce((a,b)=>a+b,0)/m.length/5)*5;
  const sets=pd.ex.reduce((a,e)=>a+(+e.sets||0),0);return Math.max(10,Math.round((sets*2.6+5)/5)*5);}
function deckCard(pd,big,next){const c=typeCol(pd.id),l=lastOfType(pd.id,cur),sh=!!DECK_SHORT[pd.id];
  return `<article class="dk${big?' big':''}" style="--c:${c}" data-k="dk-${pd.id}" aria-label="${esc(pd.name)}">
    <div class="dk-top"><div class="dk-tx">${next?'<span class="dk-k">Next up</span>':'<span class="dk-k">&nbsp;</span>'}<h2>${esc(pd.name)}</h2>
      <p>${l?'Last done '+nice(l).a:'Not done yet'} · ${plural(pd.ex.length,'exercise')} · about ${dayMins(pd,sh)} min</p></div>${miniBody(dayMuscles(pd),c)}</div>
    <div class="dk-acts"><button class="dk-go" onclick="deckStart('${pd.id}')" ${pd.ex.length?'':'disabled'}>${ic('play')} Start${sh?' short':''}</button>
      <button class="dk-sw${sh?' on':''}" role="switch" aria-checked="${sh}" onclick="deckShort('${pd.id}')"><i></i><span>Short version</span></button></div></article>`;}
function deckRare(){return `<div class="dk-rare"><button onclick="startSession('free')">Empty session</button><button onclick="startSession('rest')">Rest day</button><button onclick="startSession('missed')">Missed it</button><button onclick="openPlan()">Edit plan</button></div>`;}
function deckHTML(where){const {days,s}=deckDays(),big=where==='train';
  if(!days.length)return `<section class="dk noplan"><div class="dk-tx"><span class="dk-k">Training</span><h2>Build your plan</h2><p>Choose your days and exercises once. After that, starting a session is one tap.</p></div>
    <button class="dk-go" onclick="openPlan()">${ic('plus')} Build your plan</button></section><div class="dk-rare"><button onclick="startSession('free')">Empty session</button><button onclick="startSession('rest')">Rest day</button><button onclick="startSession('missed')">Missed it</button></div>`;
  const i=Math.min(DECK_I[where]||0,days.length-1);
  return `<div class="deck${big?' big':''}" data-k="deck-${where}"><div class="dk-row" id="dkrow-${where}" onscroll="deckScroll(this,'${where}')">${days.map(p=>deckCard(p,big,p.id===s)).join('')}</div>
    ${days.length>1?`<div class="dk-dots" id="dkdots-${where}" aria-hidden="true">${days.map((p,j)=>`<i class="${j===i?'on':''}"></i>`).join('')}</div>`:''}</div>
    ${big?`<div id="dk-list">${deckList(days[i])}</div>`:''}${deckRare()}`;}
const DECK_I={today:0,train:0};
function deckScroll(el,where){const card=el.querySelector('.dk');if(!card)return;const w=card.getBoundingClientRect().width+12,i=Math.round(el.scrollLeft/w);
  if(i===DECK_I[where])return;DECK_I[where]=i;const dots=document.getElementById('dkdots-'+where);if(dots)[...dots.children].forEach((d,j)=>d.classList.toggle('on',j===i));
  if(where==='train'){const l=document.getElementById('dk-list'),{days}=deckDays();if(l&&days[i])l.innerHTML=deckList(days[i]);}}
function deckStart(id){const sh=!!DECK_SHORT[id];DECK_I.today=0;DECK_I.train=0;startSession(id,sh?{short:true}:{});}
function deckShort(id){DECK_SHORT[id]=!DECK_SHORT[id];refresh();}
/* the chosen day's exercises under the full deck: tap one to swap it or change its sets */
function deckList(pd){if(!pd)return '';
  return `<div class="st">${esc(pd.name)}<em>${plural(pd.ex.reduce((a,e)=>a+(+e.sets||0),0),'set')}</em></div><div class="dkl">${pd.ex.map((e,j)=>{const h=exHistory(e.name,cur,1)[0],top=h?Math.max(...doneSets(h.e).map(s=>+s.weight||0)):0;
    return `<button class="dkx" onclick="openDeckEx('${pd.id}',${j})"><span class="dkn">${j+1}</span><span class="dkt"><b>${esc(e.name)}</b><span>${setsTxt(e)}${top?` · last ${kg(top)} ${U()}`:''}</span></span>${ic('right','chev')}</button>`;}).join('')||`<p class="muted small">No exercises on this day yet. Tap Edit plan to add some.</p>`}</div>`;}
let DEX=null;
function openDeckEx(id,j){DEX={id,j,base:planVol(planDays(),P().weeklyTarget||4)};openSheet(sheetDeckEx,{noFocus:true,onClose:()=>{DEX=null;}});}
function sheetDeckEx(){if(!DEX)return null;const pd=planDay(DEX.id),e=pd&&pd.ex[DEX.j];if(!e)return null;const o=swapOptions(e.name);
  return {title:esc(e.name),body:`<div class="lab">Sets on ${esc(pd.name)} day</div>
    <div class="dex-sets"><button class="iconbtn" onclick="deckExSets(-1)" aria-label="One set fewer">${ic('minus')}</button><b>${e.sets}</b><button class="iconbtn" onclick="deckExSets(1)" aria-label="One set more">${ic('plus')}</button></div>
    ${deckVol(e)}
    <div class="lab" style="margin-top:18px">Reps</div>${repChips(e,'deckExReps(')}
    <div class="lab" style="margin-top:18px">Swap for</div><div class="list">${o.options.length?o.options.map(x=>`<button class="li" onclick="deckExSwap(${JSON.stringify(x.name).replace(/"/g,'&quot;')})"><span class="lt"><b>${esc(x.name)}</b><span>${x.mine?plural(x.count,'session')+' logged':'Works '+muscleName(o.muscle).toLowerCase()+' too'}</span></span>${ic('swap','chev')}</button>`).join(''):'<p class="muted small">No swaps known for this one yet.</p>'}</div>
    <button class="btn ghost block hold" style="margin-top:14px;color:var(--red)" data-hold="deckExRemove()" aria-label="Hold to remove from ${esc(pd.name)}">${ic('trash')} Hold to remove from ${esc(pd.name)}</button>`,foot:`<button class="btn pri" onclick="closeSheet()">Done</button>`};}
function deckVol(e){const now=planVol(planDays(),P().weeklyTarget||4),ms=Object.entries(muscleOf(e.name)||{}).filter(x=>setShare(x[1])).sort((a,b)=>b[1]-a[1]).map(x=>x[0]).slice(0,2);return ms.length?`<div style="margin-top:14px">${ms.map(m=>volBar(m,now[m],DEX.base[m],volLo(),+D.plan.hi||20,'sets a week')).join('')}</div>`:'';}
function deckExSets(n){const e=planDay(DEX.id).ex[DEX.j];e.sets=Math.max(1,Math.min(8,(+e.sets||1)+n));save();refresh();}
function deckExReps(lo,hi){setReps(planDay(DEX.id).ex[DEX.j],lo,hi);save();refresh();}
function deckExSwap(name){const pd=planDay(DEX.id),e=pd.ex[DEX.j],old=e.name;if(pd.ex.some(x=>x.name===name))return;e.name=name;save();closeSheet();toast('Swapped',`${old} → ${name} on ${pd.name}`);}
function deckExRemove(){const pd=planDay(DEX.id);if(!pd)return;snapUndo('Exercise');pd.ex.splice(DEX.j,1);save();closeSheet();}
/* the old "What are you training?" sheet is gone: the deck on Train does that job */
function openSessionPicker(){const w=D.workouts[cur];if(w&&!isTrainingType(w.type)){delete D.workouts[cur];save();}DECK_I.train=0;T('train');}

/* ---------- Today: deck, or the session in progress / done ---------- */
function todayNudges(){return deloadCard()+backupNudge()+catchUpCard();}
/* ---------- the week, habit style ---------- */
function heroCard(){
  const ws=weekStart(cur),n=weekSessions(ws),t=weekTarget(ws),tdy=todayStr(),streak=weekStreak();
  const days=weekDays(ws).map((d,i)=>{const w=D.workouts[d],tr=dayTrained(d),off=!tr&&(dayOff(d)||(w&&w.type==='rest'));
    const c=tr?(w&&isTrainingType(w.type)&&planDay(w.type)?typeCol(w.type):'var(--papaya)'):'';
    return `<span class="wd${tr?' tr':''}${off?' rs':''}${d===tdy?' td':''}${d>tdy?' fut':''}" style="${c?'--c:'+c:''}" aria-label="${DAYS[new Date(d+'T00:00:00').getDay()]}${tr?', trained':off?', rest':''}">${'MTWTFSS'[i]}</span>`;}).join('');
  const R=19,C=2*Math.PI*R,p=t?Math.min(1,n/t):0;
  return `<section class="wkt" aria-label="This week">
    <div class="wk-row"><div class="wk-days">${days}</div>
      <button class="wk-ring" onclick="openWeekSettings()" aria-label="${n} of ${t} training days this week. Change target"><svg viewBox="0 0 46 46" aria-hidden="true"><circle cx="23" cy="23" r="${R}" fill="none" stroke="var(--card3)" stroke-width="5"/><circle cx="23" cy="23" r="${R}" fill="none" stroke="${n>=t&&t?'var(--green)':'var(--papaya)'}" stroke-width="5" stroke-linecap="round" stroke-dasharray="${(C*p).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 23 23)"/></svg>
        <span><b>${t===0?'Week off':`${n} of ${t}`}</b>${t===0?'':'this week'}</span></button></div>
    <div class="wk-sub">${ic('body')}<span>${esc(freshLine(cur))}</span></div>${streak>1?`<div class="wk-streak">${streak}-week streak</div>`:''}</section>`;}

/* ---------- What's left: a checklist, not a scrolling row of chips ---------- */
let LEFT_SEEN=new Map();
function leftToday(){if(cur!==todayStr()||!LOADED)return '';
  const LK={Workout:'train',Food:'food',Study:'study',Journal:'journal',Reading:'reading',Steps:'steps',Creatine:'creatine'},l=ltItems().filter(x=>x[2]!=='Workout'&&homeOn(LK[x[2]]||x[2]));
  const now=new Map(l.map(x=>[x[2],x])),gone=[...LEFT_SEEN.keys()].filter(k=>!now.has(k)).map(k=>LEFT_SEEN.get(k));LEFT_SEEN=now;
  if(!l.length&&!gone.length)return `<div class="lt-all" id="lefttoday" role="status">${ic('check')} All done</div>`;
  const row=([i,c,t,fn],g)=>`<div class="lt-row${g?' gone':''}" data-k="lt-${t}${g?'-g':''}" style="--c:${c}"><button class="lt-chk" onclick="leftTick(this,'${t}')" aria-label="${g?t+' done':'Log '+t}">${ic('check')}</button>
    <button class="lt-main" onclick="${fn}"><span>${t}</span>${ic('right','chev')}</button></div>`;
  return `<section class="lt" id="lefttoday" aria-label="What's left today"><div class="st">What's left<em>${l.length?l.length+' left':'All done'}</em></div>${l.map(x=>row(x,false)).join('')}${gone.map(x=>row(x,true)).join('')}</section>`;}
function leftTick(btn,t){const it=LEFT_SEEN.get(t);if(!it)return;const r=btn.closest('.lt-row');
  if(t==='Creatine'){if(r)r.classList.add('ticking');setTimeout(()=>quickTick(),REDUCED?0:380);return;}
  new Function(it[3])();}

/* ---------- round log tiles: tap for details, press and hold to log your usual ---------- */
function median(a){if(!a.length)return null;const s=a.slice().sort((x,y)=>x-y);return s[Math.floor(s.length/2)];}
function recentVals(get,n){const out=[];for(let i=1;i<=60&&out.length<n;i++){const v=get(shift(todayStr(),-i));if(v!=null&&!isNaN(v)&&v>0)out.push(+v);}return out;}
function usualFor(k){
  if(k==='sleep'){const m=median(recentVals(d=>allSleep()[d],14));return m!=null?Math.round(m*4)/4:null;}
  if(k==='steps'){const m=median(recentVals(d=>allSteps()[d],14));return m!=null?Math.round(m/100)*100:null;}
  if(k==='food'){const ds=[];for(let i=1;i<=30&&ds.length<7;i++){const n=(D.nutrition||{})[shift(todayStr(),-i)];if(n&&(n.cal||n.protein))ds.push(n);}
    if(!ds.length)return null;const a=key=>Math.round(ds.reduce((s,n)=>s+(+n[key]||0),0)/ds.length);return {cal:a('cal'),protein:a('protein'),carb:a('carb'),fat:a('fat')};}
  if(k==='study'){for(let i=1;i<=30;i++){const l=(D.study||{})[shift(todayStr(),-i)]||[];const x=l.slice().reverse().find(y=>modOf(y));if(x)return modOf(x);}return null;}
  if(k==='creatine')return true;
  return null;}
function quickLog(k){const u=usualFor(k);if(u==null)return false;
  if(k==='creatine'){quickTick();return true;}
  bkSnap(({sleep:'Sleep',food:'Food',steps:'Steps',study:'Study'})[k]+' logged');
  if(k==='sleep'){D.sleepLog=D.sleepLog||{};D.sleepLog[cur]=u;}
  else if(k==='steps')D.steps[cur]=u;
  else if(k==='food'){const n=D.nutrition[cur]=D.nutrition[cur]||{};['cal','protein','carb','fat'].forEach(x=>{if(u[x])n[x]=u[x];});}
  else if(k==='study'){(D.study[cur]=D.study[cur]||[]).push({subject:u.name,mod:u.id,minutes:30,notes:''});}
  if(!P().holdSeen)D.prefs=Object.assign({},D.prefs||{},{holdSeen:1});
  save();refresh();
  const what={sleep:fmtH(u)+', your usual',steps:(+u).toLocaleString('en-GB')+' steps, your usual',food:'Your usual day: '+u.cal+' kcal, '+u.protein+' g protein',study:'30 min of '+(u.name||'study')}[k];
  toast('Logged',what+'. Tap the circle to change it.');return true;}
let HOLD=null;
function tileDown(e,k){if(e.button>0)return;const b=e.currentTarget,q=QUICK.find(x=>x.k===k);if(!q||q.val()||!['sleep','steps','food','study','creatine'].includes(k)||usualFor(k)==null)return;
  clearTimeout(HOLD&&HOLD.t);b.classList.add('holding');
  const end=()=>{b.classList.remove('holding');if(HOLD&&!HOLD.fired)clearTimeout(HOLD.t);['pointerup','pointerleave','pointercancel'].forEach(x=>b.removeEventListener(x,end));};
  HOLD={k,fired:false,t:setTimeout(()=>{HOLD.fired=true;b.classList.remove('holding');b.classList.add('flood');try{navigator.vibrate&&navigator.vibrate(20);}catch(_){}setTimeout(()=>quickLog(k),REDUCED?0:180);},560)};
  ['pointerup','pointerleave','pointercancel'].forEach(x=>b.addEventListener(x,end));}
function tileTap(k){if(HOLD&&HOLD.fired&&HOLD.k===k){HOLD=null;return;}HOLD=null;if(k==='creatine'){quickTick();return;}openLog(k);}
function tileRing(p,done){const R=33,C=2*Math.PI*R,f=done?1:Math.max(0,Math.min(1,p||0));
  return `<svg viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r="${R}" fill="none" class="tr-track" stroke-width="3"/>${f>0?`<circle cx="38" cy="38" r="${R}" fill="none" class="tr-arc" stroke-width="3.5" stroke-linecap="round" stroke-dasharray="${(C*f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 38 38)"/>`:''}</svg>`;}
function quickGrid(){const ql=quickList();
  return `<div class="rt">${ql.map(q=>{const v=q.val(),p=q.pct?q.pct():null;
    return `<button class="rtile${v?' done':''}" style="--c:${q.c}" data-k="rt-${q.k}" onpointerdown="tileDown(event,'${q.k}')" onclick="tileTap('${q.k}')" oncontextmenu="return false" aria-label="${q.l}${v?': '+esc(v):', not logged. Hold to log your usual'}">
      <span class="rc">${tileRing(p,!!v)}<span class="ri">${ic(v?q.i:q.i)}</span>${v?`<span class="rx">${ic('check')}</span>`:''}</span><span class="rl">${q.l}</span><span class="rv">${v?esc(v):'&nbsp;'}</span></button>`;}).join('')}
    <button class="rtile more" style="--c:var(--tx2)" onclick="openLogMore()" aria-label="Log something else"><span class="rc"><span class="ri">${ic('plus')}</span></span><span class="rl">More</span><span class="rv">&nbsp;</span></button></div>
    ${P().holdSeen?'':`<p class="rt-hint">Hold a circle to log your usual. Tap it for the details.</p>`}`;}

/* one-off layout move for T2.1: the deck goes first on Today, and the Books tile is on for people with books */
function t21Migrate(){if(!D||(D.prefs||{}).t21)return false;const h=(D.prefs||{}).home;
  if(h&&typeof h==='object'){const c=(Array.isArray(h.c)?h.c:[]).filter(k=>k!=='train'&&k!=='ready');c.unshift('train','ready');const off=Object.assign({},h.off||{});if((D.shelf||[]).length)delete off.reading;
    D.prefs=Object.assign({},D.prefs,{home:{c,t:h.t,off}});}
  D.prefs=Object.assign({},D.prefs||{},{t21:1});return true;}
