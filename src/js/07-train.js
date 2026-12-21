/* =====================================================================
   Train: thumb-first logging. Every set shows today's target; one tap on
   the big check logs it. Values open a large number pad. Rest starts on
   its own, beeps when done. Swaps, pain flags, supersets live in a menu.
   ===================================================================== */
let JUST=null,ELAPSED_H=null;

function vTrain(){
  const w=D.workouts[cur];
  if(!w||!w.type)return trainPicker();
  if(!isTrainingType(w.type))return `<header class="hdr"><div><h1>Train</h1><div class="sub">${longDate(cur)}</div></div></header>${pastPill()}
    <section class="card start"><div class="k">${ic(w.type==='rest'?'bed':'alert')} ${w.type==='rest'?'Rest day':'Missed session'}</div><div class="t">${w.type==='rest'?'Enjoy the recovery':'Logged as missed'}</div>
    <div class="s">${w.type==='rest'?'Rest days never break your weekly streak.':'Your weekly target is what counts.'}</div>
    <div class="acts" style="grid-template-columns:1fr"><button class="btn" onclick="openSessionPicker()">Train after all</button></div></section>`;
  const st=sessionStats(cur),mins=w.start?Math.max(1,Math.round(((w.end||Date.now())-w.start)/60000)):null;
  const tg=w.exercises.map((e,i)=>({e,i}));
  const next=nextSetPos(),oi=openIdx(),oss=oi!=null&&w.exercises[oi]?w.exercises[oi].ss:null,isOpen=i=>i===oi||(oss&&w.exercises[i].ss===oss);
  return `<header class="sess-h"><div><div class="tt">${esc(tLabel(w.type,w))}${w.short?' <span class="tag" style="vertical-align:middle">Short</span>':''}</div>
      <div class="ss"><span id="elapsed">${w.end?'Finished · ':''}${mins?mins+' min · ':''}</span>${st.sets} of ${st.total} sets</div>${etaHTML()}</div>
    <button class="iconbtn" onclick="openSessionMenu()" aria-label="Session options">${ic('more')}</button></header>
  ${pastPill()}${tipHTML('session')}
  <div class="prog" style="margin:-4px 0 14px;--xc:${exColour()}"><i style="width:${st.total?Math.round(st.sets/st.total*100):0}%"></i></div>${sgHTML()||lateHTML()}
  ${w.mode&&!['normal','easy','push'].includes(w.mode)?`<button class="modebar" style="width:100%;text-align:left" onclick="openModeInfo()">${ic(w.mode==='maintain'?'cap':w.mode==='easy'?'moon':w.mode==='ret'?'history':w.mode==='deload'?'pause':'bolt')}<span class="grow"><b>${MODE_COPY[w.mode]||'Normal day'}</b>${w.mode==='push'?' · targets go up where you earned it':''}</span>${ic('info')}</button>`:''}
  ${restHead()}
  <div class="exs" style="--xc:${exColour()}">${tg.length?tg.map(({e,i})=>isOpen(i)?exCard(e,i,next):exLine(e,i)).join(''):`<div class="card">${emptyState('lift','No exercises yet','Add the first one and log your sets as you go.')}</div>`}</div>
  <button class="addex" onclick="openAddExercise()">${ic('plus')} Add exercise</button>
  ${w.end?`<div class="card" style="margin-top:12px"><b>Session finished</b><div class="muted small">${plural(st.sets,'set')} · ${kgn(st.vol)} ${U()} moved</div>
     <div class="row" style="margin-top:12px"><button class="btn grow" onclick="resumeSession()">${ic('play')} Resume</button><button class="btn grow" onclick="openFinish(true)">Summary</button></div></div>`
   :`<button class="btn pri big block finish" style="margin-top:12px;--xc:${exColour()}" onclick="openFinish()">${ic('check')} ${w.back||cur!==todayStr()?'Done':'Finish workout'}</button>`}`;
}
function openModeInfo(){const w=D.workouts[cur];openSheet(()=>({title:MODE_COPY[w.mode]||'Today\'s plan',body:`<p class="muted">${w.mode==='maintain'?'It\'s exam season, so the plan holds your weights steady with two working sets per exercise. That keeps your strength while you revise.':
  w.mode==='deload'?'This is a planned lighter week. Targets are about 90% of your last weights with a rep in hand. Next week your normal targets are back.':
  w.mode==='ret'?'You\'ve had a few weeks off, so today\'s targets start at about 90% of your last weights. They build back up from your next session.':
  w.mode==='easy'?'Targets kept last session\'s weights.':
  'Targets use double progression: add a rep each session until you reach the top of your usual range, then add weight and start again from the bottom.'}</p>
  <p class="muted">Every target is a suggestion. Type over it whenever you like.</p>`,foot:`<button class="btn pri" onclick="closeSheet()">Got it</button>`}));}

/* the first set not yet logged gets a highlighted check, so you always know what to tap */
function nextSetPos(){const w=D.workouts[cur];if(!w||w.end)return null;
  for(let i=0;i<w.exercises.length;i++){const e=w.exercises[i];if(e.skipped)continue;if(e.warmup&&!setClosed(e.warmup))return i+':w';for(let j=0;j<e.sets.length;j++)if(!setClosed(e.sets[j]))return i+':'+j;}
  return null;}
function musclesLine(name){const m=muscleOf(name);if(!m)return '';const ks=Object.entries(m).sort((a,b)=>b[1]-a[1]).filter(([,v])=>v>=.5).slice(0,2).map(([k])=>muscleName(k));return ks.join(', ');}
function exCard(e,i,next){
  const w=D.workouts[cur],pain=painInfo(e.name,cur),prior=bestBefore(e.name,cur);
  const hist=exHistory(e.name,cur,1)[0];
  const tg=e.skipped?null:targetsFor(e.name,e.sets.length,w.mode||'normal');
  const ssc=e.ss?' ss'+e.ss:'';
  if(e.skipped)return `<div class="ex skipped${ssc}" id="ex-${i}"><div class="exh"><div class="exn"><b style="text-decoration:line-through">${esc(e.name)}</b><span>Skipped${e.skipTag?' · '+esc(e.skipTag):''}${e.reason?' · '+esc(e.reason):''}</span></div>
    <button class="btn" style="min-height:48px" onclick="sk(${i},false)">Undo</button></div></div>`;
  const rows=[],prev=hist?doneSets(hist.e):[];
  if(e.warmup)rows.push(setRow(e,i,'w',e.warmup,0,next,null));
  e.sets.forEach((s,j)=>rows.push(setRow(e,i,j,s,prior,next,prev[j]||null)));
  const vs=prev.length?sessionVs(e,prev):null;
  const ml=musclesLine(e.name);
  return `<div class="ex${ssc}" id="ex-${i}">${e.ss?`<div class="ssl">${ic('link')} Superset ${e.ss}</div>`:''}
    <div class="exh"><button class="exn" onclick="openExercise(${i})"><b>${esc(e.name)}</b><span>${ml?esc(ml)+' · ':''}${planRange(e.name)?repsTxt({lo:planRange(e.name)[0],hi:planRange(e.name)[1]})+' reps · ':''}${hist?'last '+nice(hist.d).a:'new exercise'}${e.swappedFrom?' · swapped in':''}</span></button>
      ${vs?`<span class="vs ${vs.cls}" aria-label="${vs.label}">${vs.glyph} ${vs.txt}</span>`:''}
      <button class="iconbtn" onclick="openExMenu(${i})" aria-label="Options for ${esc(e.name)}">${ic('more')}</button></div>${esHTML(e,i)}
    ${pain&&!e.painAck?`<div class="warnb">${ic('alert')}<span class="grow">Pain noted ${nice(pain.d).a}${pain.note&&pain.note!=='Pain flagged'?': '+esc(pain.note):''}</span><button class="btn" onclick="openSwap(${i})">Swap</button></div>`:''}
    ${tg&&tg.why&&!['ret','deload','maintain'].includes(tg.mode)?`<div class="why">${ic('target')}<span>${esc(tg.why)}</span></div>`:''}
    ${(()=>{if(!isBarbell(e.name))return '';const nx=e.sets.find(x=>!isDone(x))||e.sets[e.sets.length-1],pw=nx?num0(num0(nx.weight)!=null?nx.weight:nx.tw):null,nm=JSON.stringify(e.name).replace(/"/g,'&quot;');return pw?`<button class="plates3" onclick="openBarView({name:${nm},w:${pw}})" aria-label="See the plates for ${kg(pw)} ${U()}"><b>${kg(pw)} ${U()}</b><span>${esc(sideLabel(pw))}</span><span class="pdots">${plateDots(pw)}</span></button>`:'';})()}
    <div class="sets">${rows.join('')}</div>
    <div class="exf"><button class="btn" onclick="addSetTo(${i})">${ic('plus')} Set</button><button class="btn" onclick="startRest(restFor(${JSON.stringify(e.name).replace(/"/g,'&quot;')}).secs,${JSON.stringify(e.name).replace(/"/g,'&quot;')},${JSON.stringify(e.name).replace(/"/g,'&quot;')})">${ic('timer')} Rest ${fmtRest(restFor(e.name).secs)}</button></div></div>`;
}
/* ---------- T2.2: one open exercise, the rest as single lines ---------- */
let EX_OPEN=null;
function exColour(){const w=D&&D.workouts[cur];return w&&planDay(w.type)?typeCol(w.type):'var(--papaya)';}
function openIdx(){const w=D.workouts[cur];if(!w)return null;if(EX_OPEN!=null&&w.exercises[EX_OPEN]&&!w.exercises[EX_OPEN].skipped)return EX_OPEN;const n=nextSetPos();return n?+n.split(':')[0]:null;}
function exLine(e,i){const ds=doneSets(e),all=e.sets.length,done=all>0&&ds.length===all;
  const w0=ds.length?Math.max(...ds.map(x=>+x.weight||0)):(()=>{const x=e.sets[0]||{};const v=num0(x.weight);return v!=null?v:num0(x.tw);})();
  return `<button class="exl${done?' done':''}${e.skipped?' skipped':''}" id="ex-${i}" data-k="exl-${i}" onclick="exOpen(${i})" aria-label="Open ${esc(e.name)}"><span class="exl-c">${done?ic('check'):ds.length?`<i style="--p:${Math.round(ds.length/all*100)}%"></i>`:''}</span>
    <span class="exl-t"><b>${esc(e.name)}</b><span>${e.skipped?'Skipped':`${ds.length&&!done?ds.length+' of ':''}${plural(all,'set')}${w0?' · '+kg(w0)+' '+U():''}`}</span></span>${ic('right','chev')}</button>`;}
function exOpen(i){EX_OPEN=i;refresh();setTimeout(()=>{const el=document.getElementById('ex-'+i);if(el)el.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'start'});},60);}
/* ---------- T2.2: the rest timer takes over the session header ---------- */
const RR=58,RRC=2*Math.PI*RR;
function restHead(){if(!REST.total)return '';const nx=nextSetPos(),w=D.workouts[cur],e=nx&&w?w.exercises[+nx.split(':')[0]]:null;
  return `<section class="rring" id="rring" data-k="rring" style="--c:${exColour()}" role="timer" aria-label="Rest timer">
    <div class="rr-dial"><svg viewBox="0 0 132 132" aria-hidden="true"><circle cx="66" cy="66" r="${RR}" fill="none" stroke="color-mix(in srgb,var(--c) 22%,transparent)" stroke-width="9"/><circle class="rr-arc" cx="66" cy="66" r="${RR}" fill="none" stroke="var(--c)" stroke-width="9" stroke-linecap="round" stroke-dasharray="${RRC.toFixed(1)}" transform="rotate(-90 66 66)"/></svg>
      <button class="rr-t" onclick="openRestSet()" aria-label="Set the rest time exactly">0:00</button></div>
    <div class="rr-side"><span class="rr-k">Rest</span><b class="rr-l">${esc(REST.label||'')}</b><span class="rr-n">${e?'Next: '+esc(e.name):'Last set done'}</span>
      <div class="rr-b"><button onclick="restAdj(-15)" aria-label="15 seconds less">−15</button><button onclick="restAdj(15)" aria-label="15 seconds more">+15</button><button class="sk" onclick="stopRest()">Skip</button></div></div></section>`;}
function restRingTick(){const r=document.getElementById('rring');if(!r||!REST.total)return;const left=Math.max(0,Math.ceil((REST.end-Date.now())/1000)),f=REST.done?0:Math.max(0,Math.min(1,left/REST.total));
  const a=r.querySelector('.rr-arc');if(a)a.style.strokeDashoffset=(RRC*(1-f)).toFixed(1);const t=r.querySelector('.rr-t');if(t)t.textContent=REST.done?'Go':`${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`;
  r.classList.toggle('go',REST.done);}
function restSaveState(){try{if(REST.total)localStorage.setItem(KEY+':rest',JSON.stringify({end:REST.end,total:REST.total,label:REST.label,ex:REST.ex,d:cur}));else localStorage.removeItem(KEY+':rest');}catch(e){}}
/* works offline: the page and icon are kept for no-signal opens; data stays in browser storage */
function swRegister(){try{if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost'))navigator.serviceWorker.register('sw.js').then(r=>r.update()).catch(()=>{});}catch(e){}}
function restRestore(){try{const r=JSON.parse(localStorage.getItem(KEY+':rest')||'null');if(!r||!r.end||r.d!==todayStr()||Date.now()>r.end+9000){localStorage.removeItem(KEY+':rest');return;}
  clearInterval(REST.h);REST={end:r.end,total:r.total,h:setInterval(restTick,250),label:r.label||'',done:false,goT:0,ex:r.ex||''};buildRestBar();restTick();}catch(e){}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&REST.total)restTick();});
window.addEventListener('scroll',()=>{if(REST.total)updateRestBar();},{passive:true});
function fmtRest(s){return s>=60?`${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`:s+'s';}
/* green / yellow / red against the same set last session. Arrow and sign carry it too, never colour alone. */
function num0(v){return v===''||v==null||isNaN(+v)?null:+v;}
function cmpSet(s,pv){
  if(!pv)return null;const w=num0(s.weight),pw=num0(pv.weight),r=num0(s.reps),pr=num0(pv.reps),o={};
  if(w!=null&&pw!=null){const d=Math.round((w-pw)*100)/100;o.w=d>0?{c:'up',t:'▲ +'+kg(d)}:d<0?{c:'down',t:'▼ −'+kg(-d)}:{c:'same',t:'= same'};}
  if(r!=null&&pr!=null){const d=r-pr,heavier=w!=null&&pw!=null&&w>pw;o.r=d>0?{c:'up',t:'▲ +'+d}:d<0?{c:heavier?'trade':'down',t:'▼ −'+(-d)}:{c:'same',t:'= same'};}
  return o;}
/* whole-exercise verdict so far: total reps x weight on the sets done, against the same sets last time */
function sessionVs(e,prev){let up=0,down=0,same=0;
  e.sets.forEach((s,j)=>{if(!isDone(s)||!prev[j])return;const c=cmpSet(s,prev[j]);if(!c)return;const sc=(c.w?(c.w.c==='up'?2:c.w.c==='down'?-2:0):0)+(c.r?(c.r.c==='up'?1:c.r.c==='down'?-1:0):0);if(sc>0)up++;else if(sc<0)down++;else same++;});
  const n=up+down+same;if(!n)return null;
  return up>down?{cls:'up',glyph:'▲',txt:'Ahead',label:`Ahead of last time on ${up} of ${n} sets`}:down>up?{cls:'down',glyph:'▼',txt:'Behind',label:`Behind last time on ${down} of ${n} sets`}:{cls:'same',glyph:'=',txt:'Level',label:'Level with last time'};}
function setActs(i,j){return `<span class="set-acts" aria-hidden="true"><button tabindex="-1" onclick="setSkip(${i},'${j}')">${ic('skip')}<span>Skip</span></button><button tabindex="-1" class="del" onclick="setDel(${i},'${j}')">${ic('trash')}<span>Delete</span></button></span>`;}
function setSkip(i,j){const st=getSet(i,j==='w'?'w':+j);if(!st)return;histCommit();HIST_LABEL='Set skipped';st.skip=true;SET_OPEN=null;save();histCommit();showUndo('Set skipped',HIST.length?HIST[HIST.length-1].t:Date.now());refresh();
  const w=D.workouts[cur],ex=w&&w.exercises[i];if(ex&&ex.sets.every(setClosed)&&(!ex.warmup||setClosed(ex.warmup))&&EX_OPEN===i){EX_OPEN=null;refresh();}}
function setUnskip(i,j){const st=getSet(i,j==='w'?'w':+j);if(!st)return;histCommit();HIST_LABEL='Set brought back';delete st.skip;save();refresh();}
function setDel(i,j){const w=D.workouts[cur],e=w&&w.exercises[i];if(!e)return;SET_OPEN=null;snapUndo('Set');if(j==='w')e.warmup=null;else{e.sets.splice(+j,1);if(!e.sets.length)e.sets.push({reps:'',weight:''});}save();refresh();}
let SET_OPEN=null;
function setRow(e,i,j,s,prior,next,pv){
  const done=isDone(s),isW=j==='w',cmp=done&&!isW?cmpSet(s,pv):null;
  const lastW=!done&&pv&&num0(pv.weight)!=null?`<span class="cmp last">last ${kg(pv.weight)}</span>`:'',lastR=!done&&pv&&num0(pv.reps)!=null?`<span class="cmp last">last ${pv.reps}</span>`:'';
  const cw=cmp&&cmp.w?`<span class="cmp ${cmp.w.c}">${cmp.w.t}</span>`:lastW,cr=cmp&&cmp.r?`<span class="cmp ${cmp.r.c}">${cmp.r.t}</span>`:lastR;
  const prT=done&&!isW?setPRTypes(e.name,s,cur):[],pb=prT.length>0,prL=pb?PR_SHORT[prT.includes('heavy')?'heavy':prT.includes('e1')?'e1':'reps']:'';
  const bwL=isBW(e.name),showW=s.weight!==''&&s.weight!=null?kg(s.weight):(!done&&s.tw!=null&&s.tw!==''?kg(s.tw):bwL?'BW':'—');
  const tW=!(s.weight!==''&&s.weight!=null)&&!done&&s.tw!=null&&s.tw!=='';
  const showR=done?String(s.reps):(s.reps!==''&&s.reps!=null?String(s.reps):(s.tr!=null&&s.tr!==''?String(s.tr):'—'));
  const tR=!done&&!(s.reps!==''&&s.reps!=null)&&s.tr!=null&&s.tr!=='';
  const key=i+':'+j,isNext=next===key,just=JUST===key;
  /* one marker per set: pain matters most, then failure, then drop. The pad lists all of them. */
  const tags=!done||isW?'':pb?`<span class="tg pr">${prL}</span>`:s.unsure?`<span class="tg f">${s.xpr?'Not a PR':'Check'}</span>`:s.pain?'<span class="tg p">Pain</span>':s.failed?'<span class="tg f">Fail</span>':s.drop?'<span class="tg d">Drop</span>':'';
  if(s.skip)return `<div class="set skipped" data-k="set-${i}-${j}"><button class="sl${isW?' w':''}" onclick="setUnskip(${i},'${j}')" aria-label="Skipped. Tap to bring back">${isW?'W':(j+1)}</button>
    <button class="skipline" onclick="setUnskip(${i},'${j}')">Skipped <span>Tap to bring back</span></button>${setActs(i,j)}</div>`;
  return `<div class="set${done?' done':''}${pb?' pb':''}${just?' just':''}" data-k="set-${i}-${j}">${setActs(i,j)}
    <button class="sl${isW?' w':''}" onclick="openPad(${i},'${j}')" aria-label="${isW?'Warm-up':'Set '+(j+1)} details">${isW?'W<small>warm</small>':(j+1)}${tags}</button>
    <button class="val${tW?' tgt':''}${cmp&&cmp.w?' c-'+cmp.w.c:''}" onclick="openPad(${i},'${j}','weight')" aria-label="${bwL?'Added weight. Leave empty for bodyweight only':'Weight'}"><span class="vn">${showW}<small>${showW==='BW'?'':(bwL?'+':'')+U()}</small></span>${cw}</button>
    <button class="val${tR?' tgt':''}${cmp&&cmp.r?' c-'+cmp.r.c:''}" onclick="openPad(${i},'${j}','reps')" aria-label="Reps"><span class="vn">${showR}<small>reps</small></span>${cr}</button>
    <button class="chk" style="${isNext?'border-color:var(--xc,var(--papaya));color:var(--xc,var(--papaya-hi));box-shadow:0 0 0 3px color-mix(in srgb,var(--xc,var(--papaya)) 22%,transparent)':''}" onclick="tapCheck(${i},'${j}')" aria-label="${done?'Edit this set':'Log this set'}">${pb?ic('trophy'):ic('check')}</button></div>`;
}
function getSet(i,j){const e=D.workouts[cur].exercises[i];return j==='w'?e.warmup:e.sets[+j];}
function tapCheck(i,j){
  unlockAudio();const s=getSet(i,j);if(!s)return;
  if(isDone(s)){openPad(i,j);return;}
  if((s.weight===''||s.weight==null)&&s.tw!=null&&s.tw!=='')s.weight=s.tw;
  if((s.reps===''||s.reps==null)&&s.tr!=null&&s.tr!=='')s.reps=s.tr;
  if(!isDone(s)){openPad(i,j,'reps');return;}
  completeSet(i,j);
}
function prCelebrate(e,s,j,b){const t=setPRTypes(e.name,s,cur);if(!t.length)return;
  const others=e.sets.filter((x,k)=>k!==+j&&isDone(x)&&!x.unsure),type=t.includes('heavy')?'heavy':t.includes('e1')?'e1':'reps';
  const beatsToday=type==='heavy'?others.every(x=>+x.weight<+s.weight):type==='e1'?others.every(x=>e1rm(+x.weight,+x.reps)<e1rm(+s.weight,+s.reps)):others.every(x=>+x.weight!==+s.weight||+x.reps<+s.reps);
  const key=cur+'|'+e.name+'|'+type+'|'+s.weight+'x'+s.reps;if(!beatsToday||CELEBRATED.has(key))return;CELEBRATED.add(key);celebratePB(e.name,+s.weight,+s.reps,b.heavy,type,b);}
let PRCHK=null;
function openPrCheck(i,j){PRCHK={i,j};openSheet(sheetPrCheck,{noFocus:true,onClose:()=>{PRCHK=null;}});}
function sheetPrCheck(){if(!PRCHK)return null;const w=D.workouts[cur],e=w&&w.exercises[PRCHK.i],s=getSet(PRCHK.i,PRCHK.j);if(!e||!s)return null;const b=bestsBefore(e.name,cur);
  return {title:'Check this set?',body:`<p class="muted" style="margin-top:0">${esc(e.name)}: <b style="color:var(--tx)">${kg(s.weight)} ${U()} × ${s.reps}</b> would put your estimated max at ${kg(Math.round(e1rm(+s.weight,+s.reps)))} ${U()}, up from ${kg(Math.round(b.e1))}. That's a jump of over 20%.</p><p class="muted small">If it's right, it counts as a PR. If it's a typo, fix it first.</p>`,
    foot:`<button class="btn" onclick="const c=PRCHK;closeSheet(true);openPad(c.i,c.j==='w'?'w':c.j)">Fix it</button><button class="btn pri" onclick="prConfirm()">It's right</button>`};}
function prConfirm(){const c=PRCHK;if(!c)return;const w=D.workouts[cur],e=w.exercises[c.i],s=getSet(c.i,c.j);delete s.unsure;s.checked=true;save();closeSheet(true);refresh();prCelebrate(e,s,c.j,bestsBefore(e.name,cur));}
function completeSet(i,j){
  const w=D.workouts[cur],e=w.exercises[i],s=getSet(i,j);
  if(!w.back){s.t=Date.now();w.start=w.start||Date.now();}delete w.end;
  JUST=i+':'+j;save();refresh();setTimeout(()=>{JUST=null;},900);
  if(j!=='w'&&s.weight!==''&&!isNaN(+s.weight)){
    const b=bestsBefore(e.name,cur);
    /* typo guard: a jump of more than 20% in estimated max is checked before it counts */
    if(b.e1>0&&+s.reps>0&&e1rm(+s.weight,+s.reps)>b.e1*1.2&&!s.checked){s.unsure=true;save();refresh();openPrCheck(i,j);return;}
    prCelebrate(e,s,j,b);
    if(+s.reps>0)setTimeout(()=>{try{checkLevelUp(e.name,s.weight,s.reps);}catch(_){}},PB_DELAY);
  }
  {const ex=w.exercises[i];if(ex.sets.every(setClosed)&&(!ex.warmup||setClosed(ex.warmup))){if(EX_OPEN===i)EX_OPEN=null;refresh();const n=openIdx();if(n!=null&&n!==i)setTimeout(()=>{const el=document.getElementById('ex-'+n);if(el)el.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'start'});},280);}}
  if(w.back)return; /* filled in after the fact: no rest timer */
  /* smart skip: no timer on past days, or when sets are ticked seconds apart (logging after the workout) */
  if(cur!==todayStr())return;
  {const now=Date.now(),others=w.exercises.flatMap(x=>[x.warmup,...x.sets]).filter(x=>x&&x!==s&&x.t).map(x=>+x.t),prevT=others.length?Math.max(...others):0;
   if(prevT&&now-prevT<8000){if(REST.total)stopRest();return;}}
  /* supersets: go straight to the partner exercise, rest after the round */
  if(e.ss&&j!=='w'){const k=w.exercises.findIndex((x,ix)=>ix>i&&x.ss===e.ss&&!x.skipped&&x.sets[+j]&&!isDone(x.sets[+j]));
    if(k>-1){toast(`Now: ${w.exercises[k].name}`,'Superset, no rest in between');const el=document.getElementById('ex-'+k);if(el)el.scrollIntoView({behavior:REDUCED?'auto':'smooth',block:'center'});return;}}
  if(P().restMode==='off')return;
  const r=j==='w'?{secs:60,learned:false}:restFor(e.name);
  startRest(r.secs,e.name,e.name);
  if(!nextSetPos())setTimeout(()=>toast('All sets logged','Tap Finish workout when you are done.'),400);
}

/* ---------- number pad ---------- */
let PAD=null;
function openPad(i,j,field){
  const s=getSet(i,j);if(!s)return;
  PAD={i,j:String(j),field:field||'weight',w:s.weight===''||s.weight==null?'':inU(s.weight),r:s.reps===''||s.reps==null?'':String(s.reps),
    fresh:{weight:true,reps:true},rpe:s.rpe||null,drop:!!s.drop,failed:!!s.failed,pain:!!s.pain,wasDone:isDone(s)};
  openSheet(sheetPad,{onClose:()=>{if(PAD&&!PAD.committed)commitPad(false);PAD=null;}});
}
/* T2.4: one simple panel. Two steppers, two quick buttons, Done. The keypad only appears when you tap a number. */
function padVal(f){const s=getSet(PAD.i,PAD.j),v=f==='weight'?PAD.w:PAD.r;if(v!==''&&v!=='.')return +v;const t=f==='weight'?s.tw:s.tr;return t!=null&&t!==''?(f==='weight'?+inU(t):+t):null;}
function padLast(){const w=D.workouts[cur],e=w&&w.exercises[PAD.i];if(!e||PAD.j==='w')return null;const h=exHistory(e.name,cur,1)[0];if(!h)return null;const ds=doneSets(h.e);return ds.length?ds[Math.min(+PAD.j,ds.length-1)]:null;}
/* quick buttons above Done: last time's set (or the set before this one today), and +2.5 kg on what's showing */
function padPrev(){const w=D.workouts[cur],e=w&&w.exercises[PAD.i];if(!e)return null;if(PAD.j==='w')return null;const j=+PAD.j;for(let k=j-1;k>=0;k--){const s=e.sets[k];if(s&&isDone(s))return s;}return null;}
function padQuick(last){const src=last||padPrev(),inc=isLb()?5:2.5;
  return `<div class="ps-q ps-qf">${src?`<button onclick="padSet(${+src.weight||0},${+src.reps||0})">${last?'Same as last time':'Same as last set'}</button>`:`<button disabled aria-disabled="true">Same as last time</button>`}<button onclick="padBump('weight',${inc})">+${isLb()?'5 lb':'2.5 kg'}</button></div>`;}
function padSet(w,r){if(w!=null){PAD.w=String(Math.round(inU(w)*100)/100);PAD.fresh.weight=true;}if(r!=null){PAD.r=String(r);PAD.fresh.reps=true;}PAD.kp=null;renderSheet();}
function padInc(){const w=D.workouts[cur],e=w.exercises[PAD.i];return isLb()?5:(/dumbbell|\bdb\b/i.test(e.name)?2:2.5);}
function padBump(f,d){const key=f==='weight'?'w':'r',v=padVal(f)||0;PAD[key]=String(Math.max(0,Math.round((v+d)*100)/100));PAD.fresh[f]=true;PAD.kp=null;renderSheet();}
function padKp(f){PAD.kp=PAD.kp===f?null:f;PAD.field=f;PAD.fresh[f]=true;renderSheet();}
function sheetPad(){
  if(!PAD)return null;const w=D.workouts[cur];if(!w)return null;const e=w.exercises[PAD.i];const s=getSet(PAD.i,PAD.j);if(!e||!s)return null;
  const isW=PAD.j==='w',last=padLast(),inc=padInc(),wv=padVal('weight'),rv=padVal('reps'),kgv=wv!=null?fromU(wv):0;
  const step=(f,label,v,unit,d)=>`<div class="ps"><span class="ps-l">${label}</span><div class="ps-row"><button class="ps-b" onclick="padBump('${f}',-${d})" aria-label="${label} down ${d}">−</button>
      <button class="ps-v${PAD.kp===f?' on':''}${(f==='weight'?PAD.w:PAD.r)===''?' tgt':''}" onclick="padKp('${f}')" aria-label="Type the ${label.toLowerCase()}">${v!=null?esc(f==='weight'?kg(fromU(v)):String(v)):'—'}<small>${unit}</small></button>
      <button class="ps-b" onclick="padBump('${f}',${d})" aria-label="${label} up ${d}">+</button></div></div>`;
  const lastTxt=last?`${last.weight!==''&&last.weight!=null?kg(last.weight)+' '+U()+' × ':''}${last.reps}`:'';
  return {title:esc(e.name),noFocus:true,body:`<div class="ps-sub">${isW?'Warm-up':'Set '+(+PAD.j+1)+' of '+e.sets.length}${lastTxt?` · last time ${lastTxt}`:''}</div>
    ${step('weight','Weight',wv,U(),inc)}${step('reps','Reps',rv,'',1)}
    ${PAD.kp?`<div class="np-keys">${['1','2','3','4','5','6','7','8','9',PAD.kp==='weight'?'.':'','0','del'].map(k=>k===''?'<span></span>':`<button onclick="padKey('${k}')" aria-label="${k==='del'?'Delete':k}">${k==='del'?ic('left'):k}</button>`).join('')}</div>`:''}
    ${isW||PAD.kp?'':`<button class="ps-more" onclick="PAD.more=!PAD.more;renderSheet()" aria-expanded="${!!PAD.more}">${PAD.more?'Fewer options':'Mark this set…'}</button>
    ${PAD.more?`<div class="np-opts"><div class="chiprow">${[['drop','Drop set'],['failed','Went to failure'],['pain','Felt pain']].map(([k,l])=>`<button class="chip${PAD[k]?' on':''}" aria-pressed="${!!PAD[k]}" onclick="PAD.${k}=!PAD.${k};renderSheet()">${PAD[k]?ic('check'):''}${l}</button>`).join('')}</div>
      <div class="lab" style="margin:6px 0 4px">How hard? <span class="muted">(10 = nothing left)</span></div><div class="chiprow">${[6,7,8,9,10].map(n=>`<button class="chip${PAD.rpe===n?' on':''}" onclick="PAD.rpe=PAD.rpe===${n}?null:${n};renderSheet()">${n}</button>`).join('')}</div></div>`:''}`}`,
    foot:padQuick(last)+(PAD.wasDone?`<button class="btn danger" onclick="padClear()">${ic('trash')} Clear</button><button class="btn pri" onclick="commitPad(false,true)">Done</button>`
      :`<button class="btn pri big block" onclick="commitPad(true,true)">${ic('check')} Done</button>`)};
}
function padField(f){PAD.field=f;PAD.fresh[f]=true;renderSheet();}
function padKey(k){const f=PAD.field,key=f==='weight'?'w':'r';let v=PAD[key];
  if(k==='del'){v=PAD.fresh[f]?'':v.slice(0,-1);}
  else if(k==='.'){if(PAD.fresh[f])v='0.';else if(!v.includes('.'))v=(v||'0')+'.';}
  else{v=PAD.fresh[f]?k:(v==='0'?k:v+k);if(v.replace('.','').length>5)return;}
  PAD.fresh[f]=false;PAD[key]=v;if(PAD.kp)PAD.field=PAD.kp;
  renderSheet();}
function padStep(d){const f=PAD.field,key=f==='weight'?'w':'r',s=getSet(PAD.i,PAD.j);
  let base=PAD[key]!==''?+PAD[key]:(f==='weight'?+(inU(s.tw||0)||0):+(s.tr||0));base=Math.max(0,Math.round((base+d)*100)/100);PAD[key]=String(base);PAD.fresh[f]=true;renderSheet();}
function padClear(){const s=getSet(PAD.i,PAD.j);s.reps='';s.weight='';delete s.t;delete s.rpe;delete s.drop;delete s.failed;delete s.pain;PAD.committed=true;save();closeSheet();}
function commitPad(complete,close){
  if(!PAD)return;const s=getSet(PAD.i,PAD.j);if(!s)return;
  const num=v=>v===''||v==='.'?'':Math.round(parseFloat(v)*100)/100;
  if(PAD.w!==''||!PAD.fresh.weight)s.weight=num(PAD.w)===''?'':(isLb()?fromU(num(PAD.w)):num(PAD.w));
  if(PAD.r!==''||!PAD.fresh.reps)s.reps=num(PAD.r);
  if(PAD.j!=='w'){['drop','failed','pain'].forEach(k=>{if(PAD[k])s[k]=true;else delete s[k];});if(PAD.rpe)s.rpe=PAD.rpe;else delete s.rpe;}
  const i=PAD.i,j=PAD.j;PAD.committed=true;
  if(complete){if((s.weight===''||s.weight==null)&&s.tw!=null&&s.tw!=='')s.weight=s.tw;if((s.reps===''||s.reps==null)&&s.tr!=null&&s.tr!=='')s.reps=s.tr;}
  save();
  if(close){closeSheet(true);}
  if(complete&&isDone(s))completeSet(i,j);else refresh();
}

/* ---------- exercise menu, swap, add, rename ---------- */
let EXM_MORE=false;
function openExMenu(i){EXM_MORE=false;openSheet(()=>sheetExMenu(i));}
function sheetExMenu(i){const w=D.workouts[cur],e=w&&w.exercises[i];if(!e)return null;const pf=!!e.pain,ssOn=e.ss&&w.exercises[i+1]&&w.exercises[i+1].ss===e.ss,wp=wuPref(e.name);
  const it=(icn,c,t,s,fn,cls)=>`<button class="li${cls?' '+cls:''}" style="--c:${c}" onclick="${fn}"><span class="qi">${ic(icn)}</span><span class="lt"><b>${t}</b>${s?`<span>${s}</span>`:''}</span></button>`;
  return {title:esc(e.name),body:`<div class="list"><button class="li" style="--c:var(--tx2)" onclick="openExSet(${i})"><span class="qi">${ic('gear')}</span><span class="lt"><b>${esGet(e.name)?'Settings':'Add settings'}</b><span>${esc(esLine(esGet(e.name))||'Seat, pin, incline, handles')}</span></span></button>
    ${it('swap','var(--blue)','Swap exercise','Machine taken? Same muscles, different move',`openSwap(${i})`)}
    ${it('skip','var(--yellow)','Skip it today','',`openSkip(${i})`)}
    ${it('trash','var(--red)','Remove from session','',`closeSheet(true);rmEx(${i})`,'danger')}
    <button class="li" style="--c:var(--tx2)" onclick="EXM_MORE=!EXM_MORE;renderSheet()" aria-expanded="${EXM_MORE}"><span class="qi">${ic('more')}</span><span class="lt"><b>More</b><span>Warm-up, pain flag, superset, reorder, rename</span></span>${ic('chev','chev')}</button>
    ${EXM_MORE?`${it('flame','var(--papaya)','Warm-up set: '+({auto:'Auto',on:'Always',off:'Never'})[wp],wp==='auto'?'Auto adds one on heavy compound lifts. Tap to change.':'Tap to change',`exWuCycle(${i})`)}
    ${it('alert','var(--red)',pf?'Clear pain flag':'Flag pain','Warns you and suggests a swap next time',`togglePain(${i});closeSheet()`)}
    ${i<w.exercises.length-1?it('link','var(--pink)',ssOn?'Remove superset':'Superset with next','Alternate sets with '+esc(w.exercises[i+1].name),`toggleSuperset(${i});closeSheet()`):''}
    ${i>0?it('up','var(--tx2)','Move up','',`moveExercise(${i},-1);closeSheet()`):''}
    ${i<w.exercises.length-1?it('down','var(--tx2)','Move down','',`moveExercise(${i},1);closeSheet()`):''}
    ${it('edit','var(--tx2)','Rename','',`openRename(${i})`)}
    ${it('body','var(--teal)','Muscle: '+(primaryMuscle(e.name)?muscleName(primaryMuscle(e.name)):'not set'),'Used for your weekly sets per muscle',`openMuscleTag(${JSON.stringify(e.name).replace(/"/g,'&quot;')},'')`)}
    ${it('info','var(--violet)','Muscles and history','See it on the 3D body',`openExercise(${i})`)}`:''}</div>`};}
function exWuCycle(i){const e=D.workouts[cur].exercises[i];if(!e)return;const nx={auto:'on',on:'off',off:'auto'}[wuPref(e.name)];setWuPref(e.name,nx);
  if(!(e.warmup&&isDone(e.warmup))){const f=e.sets.find(x=>!isDone(x))||e.sets[0]||{},tw=num0(f.weight)!=null?f.weight:f.tw;e.warmup=warmupRow(e.name,tw);}
  save();refresh();}
function openSwap(i){const e=D.workouts[cur].exercises[i];if(!e)return;pkInit('swap',{i,from:e.name});if(SH)swapSheet(sheetPick,{noFocus:true});else openSheet(sheetPick,{noFocus:true});}
function openAddExercise(){pkInit('add');openSheet(sheetPick,{noFocus:true});}
function sheetAdd(){pkInit('add');return sheetPick();}
function openRename(i){const e=D.workouts[cur].exercises[i];swapSheet(()=>({title:'Rename',body:`<div class="field"><label for="rn-in">Exercise name</label><input id="rn-in" class="inp" value="${esc(e.name)}"></div>
  <p class="muted small">Renaming here only changes today's session. To merge history, use the same name each time.</p>`,foot:`<button class="btn pri" onclick="const v=document.getElementById('rn-in').value.trim();if(v){D.workouts[cur].exercises[${i}].name=v;save();}closeSheet()">Save</button>`}));}
function openSkip(i){swapSheet(()=>sheetSkip(i));}
/* the reason decides what comes next: a taken machine gets a swap, an injury is left alone */
function sheetSkip(i){const e=D.workouts[cur]&&D.workouts[cur].exercises[i];if(!e)return null;const t=e.skipTag,hurt=t==='Injury',ex=D.workouts[cur].exercises.map(x=>x.name),o=exCat(e.name);
  const alt=hurt||t==='No time'?[]:pkSwapList(e.name,ex).filter(x=>!['Machine taken','No equipment'].includes(t)||!o||!x.e||x.e.eq!==o.eq).slice(0,3),cost=hurt?'':sessCost(i);
  return {title:`Skip ${esc(e.name)}?`,noFocus:true,body:`<p class="muted" style="margin-top:0">Why? It shows up in your skip patterns.</p>
    <div class="chiprow">${SKIP_TAGS.map(x=>`<button class="chip${t===x?' on':''}" onclick="D.workouts[cur].exercises[${i}].skipTag='${x}';save();renderSheet()">${x}</button>`).join('')}</div>
    ${hurt?'<p class="muted" style="margin-top:14px">Good call. Leave it today. If it keeps hurting, see a physio or your GP.</p>':cost?`<div style="margin-top:16px">${cost}</div>`:''}
    ${alt.length?`<div class="lab" style="margin-top:14px">Do one of these instead</div><div class="list">${alt.map(x=>`<button class="li" onclick="skipSwap(${i},${esc(JSON.stringify(x.name))})"><span class="lt"><b>${esc(x.name)}</b><span>${[x.why,x.e?EQ_NAME[x.e.eq]:''].filter(Boolean).join(' · ')}</span></span>${ic('swap','chev')}</button>`).join('')}</div>`:''}
    <div class="field" style="margin-top:12px"><label for="sk-r">Any detail? <span class="muted">(optional)</span></label><input id="sk-r" class="inp" value="${esc(e.reason||'')}" onchange="sR(${i},this.value)"></div>
    ${skipNudge()}`,foot:`<button class="btn" onclick="closeSheet()">Keep it</button><button class="btn pri" onclick="skipGo(${i})">Skip it</button>`};}
function skipGo(i){const e=D.workouts[cur].exercises[i],t=e.skipTag;sessEdit(()=>{e.skipped=true;save();},{pain:t==='Injury'||t==='No time',name:e.name});closeSheet();refresh();}
function skipSwap(i,n){const e=D.workouts[cur].exercises[i],fr=e.name;delete e.skipTag;sessEdit(()=>swapExercise(i,n),{name:fr});closeSheet();toast('Swapped in',n,'good');}
function skipNudge(){const n=skipsThisWeek();if(n<2)return '';
  return `<div class="card tight" style="margin-top:14px;border-color:rgba(224,56,75,.4);background:rgba(224,56,75,.07)"><b>That's ${n} skips this week.</b><div class="muted small">Stop negotiating with yourself. Do one set, then decide.</div></div>`;}

/* ---------- session menu, routines, finishing ---------- */
function openSessionMenu(){const w=D.workouts[cur];
  const it=(icn,c,t,s,fn,cls)=>`<button class="li${cls?' '+cls:''}" style="--c:${c}" onclick="${fn}"><span class="qi">${ic(icn)}</span><span class="lt"><b>${t}</b>${s?`<span>${s}</span>`:''}</span></button>`;
  openSheet(()=>({title:'Session',body:`<div class="list">
    ${it('plus','var(--papaya)','Add exercise','',`swapSheet(sheetAdd)`)}
    ${it('copy','var(--blue)','Save as routine','Start it again with one tap',`swapSheet(sheetRoutine)`)}
    ${it('timer','var(--yellow)',w.short?'Switch to full session':'Switch to short version','Rebuilds unlogged exercises',`rebuildSession(${!w.short})`)}
    ${it('grid','var(--violet)','Change session type','',`swapSheet(()=>({title:'Change session',body:pickTypes()}))`)}
    ${it('trash','var(--red)','Discard this session','Deletes today\'s sets',`swapSheet(sheetDiscard)`,'danger')}</div>`}));}
function pickTypes(){return `<div class="list">${sessList('pick')}
  ${sessBtn('var(--violet)','bed','Rest day','',"closeSheet(true);startSession('rest')",false)}
  ${sessBtn('var(--red)','alert','Missed','',"closeSheet(true);startSession('missed')",false)}</div>`;}
function rebuildSession(short){const w=D.workouts[cur];const done=w.exercises.filter(e=>doneSets(e).length);
  const fresh=buildExercises(w.type,{mode:w.mode||'normal',short});const names=new Set(done.map(e=>e.name));
  w.exercises=[...done,...fresh.filter(e=>!names.has(e.name))];if(short)w.short=true;else delete w.short;save();closeSheet();toast(short?'Short version':'Full session',short?'Top lifts, two sets each':'All your usual exercises');}
function sheetRoutine(){return {title:'Save as routine',body:`<div class="field"><label for="rt-in">Routine name</label><input id="rt-in" class="inp" placeholder="e.g. Push day A"></div>
  <p class="muted small">Saves this list of exercises. Targets still come from your history each time.</p>`,foot:`<button class="btn pri" onclick="const v=document.getElementById('rt-in').value.trim();if(v){D.templates=D.templates||{};D.templates[v]=D.workouts[cur].exercises.map(e=>e.name);save();toast('Routine saved',v);}closeSheet()">Save</button>`};}
function sheetDiscard(){return {title:'Discard this session?',body:`<p class="muted">This removes today's ${esc(tLabel(D.workouts[cur].type,D.workouts[cur]))} session and every set in it. You can undo straight after.</p>`,
  foot:`<button class="btn" onclick="closeSheet()">Keep it</button><button class="btn danger hold" data-hold="snapUndo('Session');delete D.workouts[cur];stopRest();save();closeSheet();syncWake()" aria-label="Hold to discard this session">Hold to discard</button>`};}
function resumeSession(){const w=D.workouts[cur];delete w.end;save();refresh();syncWake();}
function openFinish(view){const w=D.workouts[cur];if(!w)return;
  if(!view&&sessionStats(cur).sets){finishSession();return;}
  if(!view&&!sessionStats(cur).sets){openSheet(()=>({title:'Nothing logged yet',body:`<p class="muted">Log at least one set, or discard the session from the menu.</p>`,foot:`<button class="btn pri" onclick="closeSheet()">OK</button>`}));return;}
  openSheet(()=>{const st=sessionStats(cur),pbs=sessionPBs(cur),mins=w.start?Math.max(1,Math.round(((w.end||Date.now())-w.start)/60000)):null;
    const ms=muscleSetsAt(cur,1),top=MUSCLES.map(m=>({n:m.n,s:ms[m.k]*1/7})).filter(m=>m.s>0).sort((a,b)=>b.s-a.s).slice(0,3);
    const gs=(D.gymScore[cur]||{}).score;
    return {title:view?'Session summary':'Nice work',body:`<div class="stat-grid">
      <div class="sb c" style="--c:var(--papaya)"><div class="n">${st.sets}</div><div class="l">sets</div></div>
      <div class="sb c" style="--c:var(--blue)"><div class="n">${kgn(st.vol)}</div><div class="l">${U()} moved</div></div>
      ${mins?`<div class="sb c" style="--c:var(--violet)"><div class="n">${mins}</div><div class="l">${mins===1?'minute':'minutes'}</div></div>`:''}
      <div class="sb c" style="--c:var(--pb)"><div class="n">${pbs.length}</div><div class="l">${pbs.length===1?'new PB':'new PBs'}</div></div></div>
      ${pbs.length?`<div class="pblist">${pbs.map(p=>`<div class="pbi">${ic('trophy')}<span>${esc(p.exercise)}<em class="prl">${p.label||'PR'}</em></span><b>${kg(p.weight)} ${U()} × ${p.reps}</b></div>`).join('')}</div>`:''}
      ${top.length?`<p class="muted small" style="margin-top:12px">Most work: ${top.map(t=>t.n).join(', ')}.</p>`:''}
      <div class="lab" style="margin:14px 0 8px">How did it feel?</div>
      <div class="faces">${MOODS.map(m=>`<button class="face${gs!=null&&moodLabel(gs)===m.l?' on':''}" style="--c:${m.c}" onclick="sSc('gymScore',${m.v})">${faceSVG(m.v)}${m.l}</button>`).join('')}</div>
      ${pbs.length&&!view?`<button class="btn pb block" style="margin-top:14px" onclick="finishAndShare()">${ic('share')} Finish and share your PB</button>`:pbs.length?`<button class="btn pb block" style="margin-top:14px" onclick="sharePB(${JSON.stringify(Object.assign({date:cur},pbs[0])).replace(/"/g,'&quot;')})">${ic('share')} Share your PB card</button>`:''}`,
      foot:view?`<button class="btn pri" onclick="closeSheet()">Close</button>`:`<button class="btn pri" onclick="finishSession()">${ic('check')} Save and finish</button>`};});}
function finishAndShare(){const pbs=sessionPBs(cur).slice().sort((x,y)=>e1rm(y.weight,y.reps)-e1rm(x.weight,x.reps)),d=cur;finishSession();if(pbs.length)setTimeout(()=>sharePB(Object.assign({date:d},pbs[0])),260);}
function finishSession(){const w=D.workouts[cur];
  if(w.back||cur!==todayStr()){const d=cur;if(w.start&&!w.end)w.end=Math.max(w.start,...(w.exercises||[]).flatMap(e=>(e.sets||[]).map(s=>s.t||0)));stopRest();save();closeSheet(true);syncWake();openDay(d);toast('Workout saved',dayShort(d));return;}
  w.end=Date.now();w.start=w.start||w.end;stopRest();save();closeSheet(true);syncWake();T('today');showFinish();}

/* ---------- exercise detail: 3D muscles + history ---------- */
function openExercise(i){const e=D.workouts[cur].exercises[i];if(!e)return;const name=e.name;
  const open=()=>({title:esc(name),body:exerciseDetail(name)});
  if(SH)swapSheet(open);else openSheet(open);}
/* the same front + back figures as the Train cards and Progress: main muscle bright, helpers dimmer */
function exBody(m){const f=k=>{const v=m[k]||0;return v>=.75?{c:'#FFFFFF',w:v,o:1}:v>0?{c:'#FFFFFF',w:v,o:.42}:null;};
  return `<div class="exbody">${bhFigure('front',f,{cls:'exf',sw:.8,glow:true,label:'Front of the body'})}${bhFigure('back',f,{cls:'exf',sw:.8,glow:true,label:'Back of the body'})}</div>`;}
function exerciseDetail(name){
  const m=muscleOf(name)||{},hist=exHistory(name,todayStr()+'~',5),pr=prTracker().find(p=>p.name===name),fc=forecast(name),pain=painInfo(name,todayStr()+'~'),rk=strengthRank(name);
  const tags=Object.entries(m).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<span class="tag" style="${v>=.75?'background:var(--papaya-soft);color:var(--papaya-hi)':''}">${muscleName(k)}${v>=.75?'':' (helper)'}</span>`).join('');
  return `${exBody(m)}
    <div class="factors" style="margin:10px 0 4px">${tags||'<span class="muted small">No muscle map for this one yet.</span>'}</div>
    ${pain?`<div class="card tight" style="margin-top:10px;border-color:rgba(224,56,75,.4)"><b>${ic('alert')} Pain noted ${nice(pain.d).a}</b><div class="muted small">${esc(pain.note)}</div></div>`:''}
    <div class="stat-grid" style="margin-top:12px">${pr?`<div class="sb"><div class="n">${kg(pr.weight)}</div><div class="l">best (${U()}) · ${nice(pr.d).a}</div></div>`:''}
      ${fc&&fc.date?`<div class="sb"><div class="n">${partOfMonth(fc.date).replace(/^(early |mid-|late )/,m=>m)}</div><div class="l">~${kg(fc.next)} ${U()} 1-rep max</div></div>`:''}
      ${rk?`<div class="sb"><div class="n" style="font-size:20px">${rk.level}</div><div class="l">strength level for your size</div></div>`:''}</div>
    ${esBtn(name)}${repBestsHTML(name)}${workingHTML(name)}<div class="lab" style="margin:16px 0 4px">Recent sessions</div>
    <div class="list">${hist.map(h=>`<div class="li" style="min-height:52px"><span class="lt"><b>${nice(h.d).a}</b><span>${doneSets(h.e).map(s=>`${s.weight===''?'—':kg(s.weight)}×${s.reps}`).join('  ·  ')}</span></span></div>`).join('')||'<div class="hint">No history yet.</div>'}</div>`;
}
