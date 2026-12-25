/* =====================================================================
   First-open page and "Your goals" in Settings. Every step is optional
   and nothing is saved until the summary is confirmed.
   ===================================================================== */
let OB=null;
function obSeen(){try{return localStorage.getItem(KEY+':ob')==='1';}catch(e){return true;}}
function obMark(){try{localStorage.setItem(KEY+':ob','1');}catch(e){}}
function obMaybe(){if(!tourSeen()&&!obSeen())obStart('first');}
function obKg(v){const n=obNum(v,0,2000);if(n==null)return null;const k=fromU(n);return k<25||k>350?null:k;}
function obCm(v){const n=obNum(v,0,400);if(n==null)return null;const c=isLb()?n*2.54:n;return c<100||c>250?null:Math.round(c*10)/10;}
function obNum(v,lo,hi){const n=parseFloat(String(v==null?'':v).replace(',','.'));return isNaN(n)||n<lo||n>hi?null:n;}
function obStart(from){if(SH)closeSheet(true);const ks=Object.keys(D.weight).sort(),g=D.goals||{},b=D.body||{},mg=D.macroGoals||{},p=P();
  OB=null;const lb=p.unit==='lb';
  OB={i:0,from,unit:p.unit||'kg',home:from==='first'?'mid':null,name:p.name||'',w:ks.length?inU(D.weight[ks[ks.length-1]]):'',h:b.h?String(lb?Math.round(b.h/2.54*10)/10:b.h):'',gw:g.target!=null?inU(g.target):'',age:b.age?String(b.age):'',sex:b.sex||null,
    phase:g.mode==='cut'?'cut':g.mode==='bulk'?'bulk':g.mode==='maintenance'?'maintain':'',rate:g.rate||null,cal:mg.cal?String(mg.cal):'',protein:mg.protein?String(mg.protein):'',
    macros:(mg.cal||mg.protein)?'yes':null,touched:!!(mg.cal||mg.protein),chart:from==='settings'?!!p.weightHome:null,tgt:p.weeklyTarget,err:''};
  obPaint();}
/* first open is five short screens; the rest waits for the place it belongs to */
function obSteps(){if(OB.from==='first')return ['you','phase','sessions','safe','start'];const s=['you','phase'];if(OB.phase==='cut'||OB.phase==='bulk')s.push('rate');s.push('macros','chart','sessions','home','summary');return s;}
/* Mifflin-St Jeor resting energy, a modest activity factor, about 7,700 kcal per kg of body weight, then a clamp */
function macroEstimate(o){const w=+o.w,h=+o.h;if(!(w>0&&h>0))return null;const age=o.age>0?+o.age:30;
  const bmr=10*w+6.25*h-5*age+(o.sex==='m'?5:o.sex==='f'?-161:-78),tdee=bmr*1.4;
  let cal=tdee,capped=false;
  if(o.phase==='cut'){const want=tdee-(o.rate||0.5)*7700/7,floor=Math.max(o.sex==='f'?1200:1500,tdee*0.75);cal=Math.max(want,floor);capped=want<floor;}
  else if(o.phase==='bulk'){const want=tdee+(o.rate||0.25)*7700/7,ceil=tdee*1.2;cal=Math.min(want,ceil);capped=want>ceil;}
  const ref=o.phase==='cut'&&o.gw>0&&o.gw<w?Math.max(+o.gw,w*0.75):w;
  return {cal:Math.round(cal/50)*50,protein:Math.max(80,Math.min(220,Math.round(1.8*ref/5)*5)),tdee:Math.round(tdee/50)*50,capped};}
function obEst(){return macroEstimate({w:obKg(OB.w),h:obCm(OB.h),age:obNum(OB.age,13,100),sex:OB.sex,phase:OB.phase,rate:OB.rate,gw:obKg(OB.gw)});}
function obCheck(){const has=v=>String(v||'').trim()!=='';
  if(has(OB.w)&&obKg(OB.w)==null)return `Check your current weight (in ${U()}).`;if(has(OB.h)&&obCm(OB.h)==null)return `Check your height (in ${isLb()?'inches':'cm'}).`;
  if(has(OB.gw)&&obKg(OB.gw)==null)return `Check your goal weight (in ${U()}).`;if(has(OB.age)&&obNum(OB.age,13,100)==null)return 'Check your age.';return '';}
function obGo(n){if(!OB)return;const st=obSteps(),k=st[OB.i];
  if(n>0&&k==='you'){OB.err=obCheck();if(OB.err){obPaint();return;}}
  if(n>0&&k==='macros'){const c=obNum(OB.cal,800,7000),p=obNum(OB.protein,20,400);OB.macros=(c||p)?'yes':'no';}
  OB.err='';OB.i=Math.max(0,Math.min(obSteps().length-1,OB.i+n));obPaint();const b=document.querySelector('#tourRoot .tbody');if(b)b.scrollTop=0;}
function obSkipMacros(){OB.macros='no';OB.err='';OB.i++;obPaint();}
function obEnd(doSave,then){if(!OB)return;const from=OB.from;if(doSave)obSave();if(from==='first'){D.prefs=Object.assign({},D.prefs||{},{tipsOn:true});quietSave();try{localStorage.setItem(KEY+':tour','1');}catch(e){}}
  obMark();OB=null;document.getElementById('tourRoot').innerHTML='';refresh();
  if(from!=='first'){if(doSave)toast('Goals updated','','good');return;}
  if(then==='gen')genOpen();else if(then==='own')openPlan();else if(then==='import')openImport();}
function obSave(){const w=obKg(OB.w),h=obCm(OB.h),gw=obKg(OB.gw),age=obNum(OB.age,13,100),ks=Object.keys(D.weight).sort(),g=D.goals||{};
  D.prefs=Object.assign({},D.prefs||{},{name:String(OB.name||'').trim().slice(0,24),weeklyTarget:OB.tgt,weightHome:OB.chart===true,unit:OB.unit==='lb'?'lb':'kg'},OB.home?{homeMin:OB.home==='min',home:OB.home==='all'?homeAll():OB.home==='mid'?homeDefault():(D.prefs||{}).home}:{});
  if(w!=null&&(!ks.length||Math.abs(D.weight[ks[ks.length-1]]-w)>0.05))D.weight[todayStr()]=Math.round(w*100)/100;
  D.body=Object.assign({},D.body||{});if(h!=null)D.body.h=h;if(age!=null)D.body.age=age;if(OB.sex)D.body.sex=OB.sex;
  if(OB.phase||gw!=null||w!=null)D.goals=Object.assign({},g,{mode:OB.phase==='cut'?'cut':OB.phase==='bulk'?'bulk':OB.phase==='maintain'?'maintenance':g.mode||null,
    start:g.start!=null&&OB.from==='settings'?g.start:(w!=null?w:g.start!=null?g.start:null),target:gw!=null?gw:(g.target!=null?g.target:null),rate:OB.phase==='maintain'?null:(OB.rate||null)});
  if(OB.macros==='yes'){const c=obNum(OB.cal,800,7000),p=obNum(OB.protein,20,400);D.macroGoals=Object.assign({},D.macroGoals||{});if(c)D.macroGoals.cal=Math.round(c);if(p)D.macroGoals.protein=Math.round(p);}
  quietSave();}
function obField(k,label,unit,ph,mode){return `<div class="field"><label for="ob-${k}">${label}</label><div class="obin"><input id="ob-${k}" class="inp num" type="text" inputmode="${mode||'decimal'}" autocomplete="off" maxlength="6" placeholder="${ph||''}" value="${esc(OB[k]||'')}" oninput="OB.${k}=this.value">${unit?`<span>${unit}</span>`:''}</div></div>`;}
function obPick(on,c,icn,t,s,fn){return `<button class="li obsel${on?' on':''}" style="--c:${c}" aria-pressed="${!!on}" onclick="${fn}"><span class="qi">${ic(icn)}</span><span class="lt"><b>${t}</b><span>${s}</span></span>${on?ic('check','chev'):''}</button>`;}
function obRate(){const cut=OB.phase==='cut',lbm=isLb(),opts=(lbm?(cut?[0.5,1,1.5,2]:[0.25,0.5,1]):(cut?[0.25,0.5,0.75,1]:[0.1,0.25,0.5])).map(v=>({v,k:lbm?Math.round(v/LB_PER_KG*10000)/10000:v}));
  return `<div class="tlab">How much to ${cut?'lose':'gain'} each week</div>
    <div class="chiprow">${opts.map(r=>`<button class="chip${OB.rate===r.k?' on':''}" aria-pressed="${OB.rate===r.k}" onclick="OB.rate=${r.k};obPaint()">${r.v} ${U()}</button>`).join('')}</div>
    <p class="muted small" style="margin-top:10px">${cut?`Around ${isLb()?'1 lb':'0.5 kg'} a week is a steady pace most people can keep up.`:`Around ${isLb()?'0.5 lb':'0.25 kg'} a week keeps most of the gain as muscle.`}</p>`;}
function obPaint(){const root=document.getElementById('tourRoot');if(!root||!OB)return;const st=obSteps(),k=st[OB.i],last=OB.i===st.length-1;let body='';
  const first=OB.from==='first',nums=`<div class="obgrid">${obField('w','Current weight',U(),'')}${obField('gw','Goal weight',U(),'')}${obField('h','Height',isLb()?'in':'cm','')}${obField('age','Age','','','numeric')}</div>`,priv=`<p class="muted small" style="margin-top:12px;display:flex;gap:10px;align-items:flex-start">${ic('eyeoff')}<span>Weight and height stay on this device and stay hidden. They are only used to suggest calories, rank your lifts and track your goal.</span></p>`;
  if(k==='you')body=`<h2>${first?'Welcome to Log.':'Your goals'}</h2><p class="tlead">${first?'Training, sleep and food in one place. Every question is optional.':'Every step is optional. Leave anything blank.'}</p>
    <div class="field" style="margin-top:14px"><label for="ob-name">Your first name</label><input id="ob-name" class="inp" maxlength="24" autocomplete="given-name" value="${esc(OB.name)}" oninput="OB.name=this.value"></div>
    <div class="tlab">Weight unit</div><div class="chiprow">${[['kg','Kilograms'],['lb','Pounds']].map(([u,l])=>`<button class="chip${OB.unit===u?' on':''}" aria-pressed="${OB.unit===u}" onclick="OB.unit='${u}';OB.rate=null;obPaint()">${l}</button>`).join('')}</div>
    ${first?'':nums}
    <div class="tlab">Sex <span class="muted" style="font-weight:500">(for strength levels, the body map and calories)</span></div>
    <div class="chiprow">${[['m','Male'],['f','Female'],['x','Rather not say']].map(([v,l])=>`<button class="chip${OB.sex===v?' on':''}" aria-pressed="${OB.sex===v}" onclick="OB.sex='${v}';obPaint()">${l}</button>`).join('')}</div>
    ${first?(OB.more?`<div class="tlab">Your numbers</div>${nums}${priv}`:`<button class="btn ghost block" style="margin-top:14px" onclick="OB.more=true;obPaint()">${ic('plus')} Add weight and height</button><p class="muted small" style="margin:6px 2px 0">Unlocks strength ranks and a calorie estimate. You can do it later.</p>`):priv}`;
  else if(k==='phase')body=`<h2>What are you aiming for?</h2><p class="tlead">Pick the one that fits right now. You can change it later.</p><div class="list" style="margin-top:10px">
    ${obPick(OB.phase==='cut','var(--blue)','down','Cutting','Losing weight',"OB.phase='cut';OB.rate=null;obPaint()")}
    ${obPick(OB.phase==='bulk','var(--papaya)','up','Bulking','Gaining weight',"OB.phase='bulk';OB.rate=null;obPaint()")}
    ${obPick(OB.phase==='maintain','var(--green)','target','Maintaining','Staying about the same',"OB.phase='maintain';OB.rate=null;obPaint()")}</div>${first&&(OB.phase==='cut'||OB.phase==='bulk')?obRate():''}`;
  else if(k==='safe'){const app=(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||navigator.standalone,ios=/iPhone|iPad/.test(navigator.userAgent||''),and=/Android/.test(navigator.userAgent||''),row=(i,t,s)=>`<div class="trow"><span class="qi">${ic(i)}</span><span><b>${t}</b><em>${s}</em></span></div>`;
    body=`<h2>${app?'Your data is yours':'Keep it on your phone'}</h2><p class="tlead">No account. Your log never leaves this phone.</p><div class="trows" style="margin-top:8px">
      ${app?'':(and?'':row('share','Add it to your home screen','iPhone: open it in Safari, tap Share, then Add to Home Screen.'))+(ios?'':row('grid','Add it to your home screen','Android: tap the ⋮ menu in Chrome, then Add to Home screen.'))}
      ${app?'':row('info','Then always open it from there','The icon and the browser keep separate data, so do this before you log anything.')}
      ${row('eyeoff','Body weight stays hidden','Off Today, share cards and exports unless you turn it on.')}
      ${row('download','Back it up now and then','Save my data in Settings makes a file. Clearing the browser deletes what is here.')}</div>`;}
  else if(k==='start'){const li=(c,icn,t,s,w)=>`<button class="li" style="--c:${c}" onclick="obEnd(true,'${w}')"><span class="qi">${ic(icn)}</span><span class="lt"><b>${t}</b><span>${s}</span></span>${ic('right','chev')}</button>`;
    body=`<h2>Where do you want to start?</h2><p class="tlead">All of these are in the app later too.</p><div class="list" style="margin-top:8px">
      ${li('var(--papaya)','spark','Make a plan for me','A few quick questions','gen')}${li('var(--blue)','edit','Build my own plan','Pick a template or start blank','own')}${li('var(--green)','download','Bring my history over','From Strong, Hevy or a spreadsheet','import')}</div>`;}
  else if(k==='rate')body=`<h2>How fast?</h2>${obRate()}`;
  else if(k==='macros'){const e=obEst();if(e&&!OB.touched){OB.cal=String(e.cal);OB.protein=String(e.protein);}
    body=`<h2>Daily food targets</h2><p class="tlead">Optional. ${e?'A starting estimate from your answers. Change either number.':'Type your own, or skip this.'}</p>
    <div class="obgrid" style="margin-top:14px"><div class="field"><label for="ob-cal">Calories</label><div class="obin"><input id="ob-cal" class="inp num" type="text" inputmode="numeric" maxlength="5" value="${esc(OB.cal)}" oninput="OB.cal=this.value;OB.touched=true"><span>kcal</span></div></div>
      <div class="field"><label for="ob-protein">Protein</label><div class="obin"><input id="ob-protein" class="inp num" type="text" inputmode="numeric" maxlength="4" value="${esc(OB.protein)}" oninput="OB.protein=this.value;OB.touched=true"><span>g</span></div></div></div>
    ${e?`<p class="muted small" style="margin-top:12px"><b>Estimate only.</b> Uses the Mifflin-St Jeor formula with light activity (about ${e.tdee.toLocaleString('en-GB')} kcal a day to stay the same) and roughly 7,700 kcal per kg.${e.capped?' The number is capped so the change stays sensible, so expect a slower rate than you picked.':''} Adjust after a couple of weeks if it feels off.</p>
      ${OB.touched?`<button class="btn ghost block" onclick="OB.touched=false;obPaint()">Use the estimate again</button>`:''}`
     :`<p class="muted small" style="margin-top:12px">For an estimate, go back and add your current weight and height.</p>`}
    <button class="btn block" style="margin-top:10px" onclick="obSkipMacros()">Skip, I'll set this later</button>`;}
  else if(k==='chart')body=`<h2>Weight chart on your main screen?</h2><p class="tlead">It shows how far ${OB.phase==='bulk'?'up':OB.phase==='maintain'?'from your start':OB.phase==='cut'?'down':'up or down'} you have ${OB.phase==='maintain'?'drifted':'gone'}${OB.phase==='maintain'?', so you can see how close you are staying':''}. If you say no, weight stays completely out of sight.</p><div class="list" style="margin-top:10px">
    ${obPick(OB.chart===true,'var(--green)','trends','Yes, show it','A small chart on Today',"OB.chart=true;obPaint()")}
    ${obPick(OB.chart===false,'var(--tx2)','eyeoff','No, keep weight hidden','You can still log it privately',"OB.chart=false;obPaint()")}</div>`;
  else if(k==='sessions')body=`<h2>Sessions a week</h2><p class="tlead">How many times you aim to train each week.</p>
    <div class="chiprow" style="margin-top:14px">${[2,3,4,5,6].map(n=>`<button class="chip${OB.tgt===n?' on':''}" style="min-width:52px" aria-pressed="${OB.tgt===n}" onclick="OB.tgt=${n};obPaint()">${n}</button>`).join('')}</div>
    <p class="muted small" style="margin-top:12px">A missed week only breaks your streak if you don't pause it.</p>`;
  else if(k==='home')body=`<h2>Your main screen</h2><p class="tlead">How much do you want on Today? Fine-tune it later in Settings, under Customise Today.</p><div class="list" style="margin-top:10px">
    ${obPick(OB.home==='min','var(--tx2)','minus','Minimal','Training, sleep and food only',"OB.home='min';obPaint()")}
    ${obPick(OB.home==='mid','var(--papaya)','today','Balanced','Adds steps and a journal',"OB.home='mid';obPaint()")}
    ${obPick(OB.home==='all','var(--blue)','grid','Everything','Adds study, reading and creatine too',"OB.home='all';obPaint()")}</div>
    ${OB.from==='settings'&&!OB.home?'<p class="muted small" style="margin-top:12px">Leave this as it is to keep your current main screen.</p>':''}`;
  else{const c=OB.macros==='yes'?obNum(OB.cal,800,7000):null,p=OB.macros==='yes'?obNum(OB.protein,20,400):null,ph={cut:'Cutting',bulk:'Bulking',maintain:'Maintaining'}[OB.phase];
    const row=(i,t,v)=>`<div class="trow"><span class="qi">${ic(i)}</span><span><b>${v}</b><em>${t}</em></span></div>`;
    body=`<h2>Your starting plan</h2><p class="tlead">Nothing is saved until you confirm.</p><div class="trows" style="margin-top:8px">
      ${row('food','Calories a day',c?Math.round(c).toLocaleString('en-GB')+' kcal':'Not set')}${row('bowl','Protein a day',p?Math.round(p)+' g':'Not set')}
      ${row('dumbbell','Sessions a week',OB.tgt)}${ph?row('target','Phase',ph+(OB.rate&&OB.phase!=='maintain'?` · ${kg(OB.rate)} ${U()} a week`:'')):''}
      ${row(OB.chart?'trends':'eyeoff','Weight chart on Today',OB.chart?'On':'Off, weight stays hidden')}${OB.home?row('today','Main screen',{min:'Minimal',mid:'Balanced',all:'Everything'}[OB.home]):''}</div>
    <p class="muted small" style="margin-top:12px">Change any of this later in Settings, under Your goals.</p>`;}
  const dots=`<div class="tdots" aria-hidden="true">${st.map((x,j)=>`<i class="${j===OB.i?'on':''}"></i>`).join('')}</div>`;
  root.innerHTML=`<div class="tour dim" role="dialog" aria-modal="true" aria-label="${OB.from==='first'?'Set up Log.':'Your goals'}"><div class="tcard ob">
    <div class="thead">${dots}<button class="btn tskip" onclick="obEnd(false)">${OB.from==='first'?'Skip all':'Close'}</button></div>
    <div class="tbody">${body}${OB.err?`<p class="small" role="alert" style="color:var(--red);margin-top:10px">${esc(OB.err)}</p>`:''}</div>
    <div class="tfoot">${OB.i?`<button class="btn" onclick="obGo(-1)">Back</button>`:''}${last?`<button class="btn pri" onclick="obEnd(true)">${OB.from==='first'?'Look around':'Confirm'}</button>`:`<button class="btn pri" onclick="obGo(1)">Next</button>`}</div></div></div>`;}

/* ---------- food goals: asked once, on the first tap of Food, if they were skipped ---------- */
let MA=null;
function needMacroAsk(){const g=D.macroGoals||{};return !g.cal&&!g.protein&&!P().macroAsked;}
function openMacroAsk(){const ks=Object.keys(D.weight).sort(),g=D.goals||{},b=D.body||{};
  const e=macroEstimate({w:ks.length?D.weight[ks[ks.length-1]]:null,h:b.h,age:b.age,sex:b.sex,phase:g.mode==='maintenance'?'maintain':g.mode,rate:g.rate,gw:g.target});
  MA={cal:e?String(e.cal):'',protein:e?String(e.protein):'',est:e};openSheet(sheetMacroAsk,{noFocus:true});}
function maDone(doSave){if(doSave&&MA){const c=obNum(MA.cal,800,7000),p=obNum(MA.protein,20,400);D.macroGoals=Object.assign({},D.macroGoals||{});if(c)D.macroGoals.cal=Math.round(c);if(p)D.macroGoals.protein=Math.round(p);}
  D.prefs=Object.assign({},D.prefs||{},{macroAsked:true});MA=null;save();swapSheet(foodSheet(),{noFocus:true});}
function sheetMacroAsk(){if(!MA)return null;return {title:'Set daily food targets?',noFocus:true,body:`<p class="muted" style="margin-top:0">Optional. With a target, the food tile shows how far through the day you are.</p>
  <div class="obgrid"><div class="field"><label for="ma-cal">Calories</label><div class="obin"><input id="ma-cal" class="inp num" type="text" inputmode="numeric" maxlength="5" value="${esc(MA.cal)}" oninput="MA.cal=this.value"><span>kcal</span></div></div>
    <div class="field"><label for="ma-pro">Protein</label><div class="obin"><input id="ma-pro" class="inp num" type="text" inputmode="numeric" maxlength="4" value="${esc(MA.protein)}" oninput="MA.protein=this.value"><span>g</span></div></div></div>
  <p class="muted small" style="margin-top:12px">${MA.est?'<b>Estimate only</b>, from your weight, height and goal. Change either number.':'For a suggested number, add your weight and height in Settings, under Your goals.'}</p>`,
  foot:`<button class="btn" onclick="maDone(false)">Not now</button><button class="btn pri" onclick="maDone(true)">Save</button>`};}

/* ---------- weight chart on Today: only if the user asked for it. Shows change, never the number itself ---------- */
function weightHomeCard(){if(!P().weightHome||cur!==todayStr())return '';const ks=Object.keys(D.weight).sort(),g=D.goals||{};
  if(!ks.length)return `<section class="card tight wh"><div class="row"><div class="grow"><b>Weight chart</b><div class="muted small">Log a weigh-in to start it.</div></div><button class="btn sm" style="flex:0 0 auto" onclick="openLog('weight')">${ic('scale')} Weigh in</button></div></section>`;
  const now=D.weight[ks[ks.length-1]],start=g.start!=null?g.start:D.weight[ks[0]],d=Math.round((now-start)*10)/10,ad=Math.abs(d),mode=g.mode;
  const head=mode==='maintenance'?(ad<0.05?'Right on your start':`Within ${kg(ad)} ${U()} of your start`):d<0?`Down ${kg(ad)} ${U()}`:d>0?`Up ${kg(ad)} ${U()}`:'Level with your start';
  let sub=`${plural(ks.length,'weigh-in')} · last ${nice(ks[ks.length-1]).a}`;
  if(mode!=='maintenance'&&g.target!=null){const left=Math.round(Math.abs(g.target-now)*10)/10,reached=(g.target<=start&&now<=g.target)||(g.target>start&&now>=g.target);sub=(reached?'Goal reached':`${kg(left)} ${U()} to go`)+' · '+sub;}
  const pts=ks.slice(-30).map(k=>D.weight[k]),mn=Math.min(...pts),mx=Math.max(...pts),sp=mx-mn||1;
  const line=pts.length>1?`<svg class="whs" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="var(--green)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" points="${pts.map((v,i)=>`${(i/(pts.length-1)*100).toFixed(1)},${(29-(v-mn)/sp*26).toFixed(1)}`).join(' ')}"/></svg>`:'';
  return `<section class="card tight wh" aria-label="Weight chart"><div class="row"><div class="grow"><div class="muted small">Weight</div><b class="whb">${head}</b><div class="muted small">${sub}</div></div>
    <button class="btn sm" style="flex:0 0 auto" onclick="openLog('weight')">${ic('scale')} Weigh in</button></div>${line}</section>`;}

/* save without an Undo toast or a history entry: for setup and settings that are not day edits */
function quietSave(){histCommit();HIST_MUTE=true;save();HIST_MUTE=false;HIST_BASE=_snapshot();}
