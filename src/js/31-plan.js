/* =====================================================================
   Training plan builder: the user's own days, exercises and set counts,
   with a running weekly total per muscle.
   ===================================================================== */
const PLAN_TPL=[
  {n:'Push / Pull / Legs',s:'Three days, in rotation',days:[
    ['Push',[['Bench press',3],['Incline dumbbell press',3],['Dumbbell shoulder press',3],['Lateral raise',3],['Tricep pushdown',3]]],
    ['Pull',[['Lat pulldown',3],['Seated cable row',3],['Face pull',2],['Dumbbell curl',3],['Hammer curl',2]]],
    ['Legs',[['Squat',3],['Romanian deadlift',3],['Leg press',3],['Seated leg curl',3],['Standing calf raise',3]]]]},
  {n:'Upper / Lower',s:'Two days, alternate',days:[
    ['Upper',[['Bench press',3],['Lat pulldown',3],['Dumbbell shoulder press',3],['Seated cable row',3],['Lateral raise',2],['Dumbbell curl',2],['Tricep pushdown',2]]],
    ['Lower',[['Squat',3],['Romanian deadlift',3],['Leg press',3],['Seated leg curl',3],['Standing calf raise',3],['Cable crunch',3]]]]},
  {n:'Full body',s:'One day, repeated',days:[
    ['Full body',[['Squat',3],['Bench press',3],['Lat pulldown',3],['Romanian deadlift',2],['Dumbbell shoulder press',2],['Dumbbell curl',2],['Tricep pushdown',2]]]]}
];
let PL=null;
function plFresh(){return {step:planDays().length?'edit':'start',days:JSON.parse(JSON.stringify(planDays())),lo:+D.plan.lo||10,hi:+D.plan.hi||20,n:3,names:[],dirty:false,add:0,q:''};}
function openPlan(){if(!PL||!PL.dirty)PL=plFresh();if(PL.step==='add')PL.step='edit';if(SH)swapSheet(sheetPlan,{noFocus:true});else openSheet(sheetPlan,{noFocus:true});}
function plGo(step){PL.step=step;swapSheet(sheetPlan,{noFocus:true});}
function plTemplate(k){const t=PLAN_TPL[k];if(!t)return;PL.days=t.days.map(([n,ex])=>({id:'p'+uid(),name:n,ex:ex.map(([name,sets])=>({name,sets}))}));PL.dirty=true;plGo('edit');}
function plMake(){PL.days=Array.from({length:PL.n},(_,i)=>({id:'p'+uid(),name:String(PL.names[i]||'').trim().slice(0,24)||'Day '+(i+1),ex:[]}));PL.dirty=true;plGo('edit');}
function plAddDay(){if(PL.days.length>=7)return;PL.days.push({id:'p'+uid(),name:'Day '+(PL.days.length+1),ex:[]});PL.dirty=true;renderSheet();}
function plDelDay(i){PL.days.splice(i,1);PL.dirty=true;if(!PL.days.length&&!planDays().length){plGo('start');return;}renderSheet();}
function plSets(d,i,n){const e=PL.days[d]&&PL.days[d].ex[i];if(!e)return;e.sets=Math.max(1,Math.min(8,(+e.sets||1)+n));PL.dirty=true;renderSheet();}
/* tap Reps to open the choices under that exercise */
function repChips(e,fn){const r=repsTxt(e);return `<div class="chiprow repset" role="radiogroup" aria-label="Rep range for ${esc(e.name)}">${[null].concat(REP_RANGES).map(x=>{const t=x?x[0]+'–'+x[1]:'Auto',on=x?r===t:!r;return `<button class="chip sm${on?' on':''}" role="radio" aria-checked="${on}" onclick="${fn}${x?`${x[0]},${x[1]}`:'0,0'})">${t}</button>`;}).join('')}${r&&!REP_RANGES.some(x=>x[0]+'–'+x[1]===r)?`<button class="chip sm on" role="radio" aria-checked="true">${r}</button>`:''}</div>`;}
function setReps(e,lo,hi){if(lo){e.lo=lo;e.hi=hi;}else{delete e.lo;delete e.hi;}}
function plReps(d,i,lo,hi){const e=PL.days[d]&&PL.days[d].ex[i];if(!e)return;setReps(e,lo,hi);PL.rp=null;PL.dirty=true;renderSheet();}
function plRepOpen(k){PL.rp=PL.rp===k?null:k;renderSheet();}
function plDelEx(d,i){PL.days[d].ex.splice(i,1);PL.dirty=true;renderSheet();}
function plMoveEx(d,i,n){const ex=PL.days[d].ex,j=i+n;if(j<0||j>=ex.length)return;[ex[i],ex[j]]=[ex[j],ex[i]];PL.dirty=true;renderSheet();}
function plWu(name){setWuPref(name,{auto:'on',on:'off',off:'auto'}[wuPref(name)]);save();renderSheet();}
function plAddOpen(d){PL.add=d;PL.q='';plGo('add');}
function plAddEx(name){name=String(name||'').trim().slice(0,60);const d=PL.days[PL.add];if(!name||!d)return;if(d.ex.some(e=>e.name.toLowerCase()===name.toLowerCase()))return;
  d.ex.push({name,sets:3});PL.dirty=true;PL.q='';const el=document.getElementById('pl-q');if(el)el.value='';renderSheet();}
function plRange(k,n){if(k==='lo')PL.lo=Math.max(1,Math.min(PL.hi-1,PL.lo+n));else PL.hi=Math.max(PL.lo+1,Math.min(40,PL.hi+n));PL.dirty=true;renderSheet();}
function plSave(){if(!PL.days.length){toast('Add a day first','A plan needs at least one training day.','bad');return;}
  D.plan={days:PL.days.map((d,i)=>({id:d.id,...(d.col?{col:d.col}:{}),name:String(d.name||'').trim().slice(0,24)||'Day '+(i+1),ex:d.ex.filter(e=>e&&e.name).map(e=>Object.assign({name:e.name,sets:Math.max(1,Math.min(8,+e.sets||1))},repsOf(e)?{lo:+e.lo,hi:+e.hi}:{}))})),lo:PL.lo,hi:PL.hi};
  PL=null;save();closeSheet();toast('Plan saved','Start your next session from Train.','good');}
function plDiscard(){PL=null;closeSheet();}
/* weekly sets per muscle: the main muscle counts a full set, a helper muscle half a set */
function plTotals(){const wk=P().weeklyTarget||4,n=PL.days.length||1,mult=wk/n,t={};let untag=0;
  PL.days.forEach(d=>d.ex.forEach(e=>{const m=muscleOf(e.name);if(!m){untag++;return;}Object.entries(m).forEach(([k,f])=>{const c=f>=.9?1:f>=.4?.5:0;if(c)t[k]=(t[k]||0)+c*(+e.sets||0)*mult;});}));
  return {t,untag,mult,wk};}
function plStep(k,v){return `<span class="stepper"><button onclick="plRange('${k}',-1)" aria-label="Lower">${ic('minus')}</button><b>${v}</b><button onclick="plRange('${k}',1)" aria-label="Higher">${ic('plus')}</button></span>`;}
function plMuscles(){const {t,untag,mult,wk}=plTotals(),any=PL.days.some(d=>d.ex.length);
  const rows=MUSCLES.map(m=>{const v=Math.round((t[m.k]||0)*2)/2,cls=v<PL.lo?'under':v>PL.hi?'over':'ok';
    return `<div class="pm ${cls}"><span>${m.n}</span><i><u style="width:${Math.min(100,Math.round(v/PL.hi*100))}%"></u></i><b>${v}</b><em>${cls==='under'?'under':cls==='over'?'over':''}</em></div>`;}).join('');
  return `<div class="st" style="margin-top:22px">Weekly sets per muscle</div>
  <div class="card tight"><div class="prange"><span class="muted small">Target</span>${plStep('lo',PL.lo)}<span class="muted small">to</span>${plStep('hi',PL.hi)}<span class="muted small">sets</span></div>
    ${any?`<div class="pmus">${rows}</div>`:'<div class="muted small" style="padding:8px 2px">Add exercises and the totals appear here.</div>'}
    ${untag?`<p class="small" style="color:var(--yellow);margin:10px 2px 0">${plural(untag,'exercise')} with no muscle set, so ${untag===1?'it is':'they are'} not counted. Tap "Tag muscle" on ${untag===1?'it':'each one'}.</p>`:''}
    <p class="muted small" style="margin:10px 2px 2px">Based on ${wk} sessions a week across ${plural(PL.days.length,'day')}, so each day comes round about ${Math.abs(mult-1)<0.05?'once':(Math.round(mult*10)/10)+' times'} a week. The main muscle counts a full set, helper muscles half. "Under" is a prompt, not a rule: small muscles often get enough from other lifts.</p></div>`;}
function plExRow(e,di,ei,n){const pm=primaryMuscle(e.name),wp=wuPref(e.name),nm=JSON.stringify(e.name).replace(/"/g,'&quot;');
  return `<div class="pex" data-k="pex-${di}-${ei}"><div class="row"><b class="grow pexn">${esc(e.name)}</b>
      ${ei>0?`<button class="iconbtn pib" onclick="plMoveEx(${di},${ei},-1)" aria-label="Move ${esc(e.name)} up">${ic('left','rot90')}</button>`:''}<button class="iconbtn pib" onclick="plDelEx(${di},${ei})" aria-label="Remove ${esc(e.name)}">${ic('x')}</button></div>
    <div class="pexc"><span class="stepper"><button onclick="plSets(${di},${ei},-1)" aria-label="One set fewer">${ic('minus')}</button><b>${e.sets} <small>${+e.sets===1?'set':'sets'}</small></b><button onclick="plSets(${di},${ei},1)" aria-label="One set more">${ic('plus')}</button></span>
      <button class="chip sm" onclick="plRepOpen('${di}-${ei}')" aria-expanded="${PL.rp===di+'-'+ei}" aria-label="Reps: ${repsTxt(e)||'automatic'}. Change">Reps: ${repsTxt(e)||'Auto'}</button>
      <button class="chip sm${pm?'':' warn'}" onclick="openMuscleTag(${nm},'plan')" aria-label="${pm?'Muscle: '+esc(muscleName(pm))+'. Change':'Tag a muscle'}">${pm?esc(muscleName(pm)):ic('alert')+' Tag muscle'}</button>
      <button class="chip sm" onclick="plWu(${nm})" aria-label="Warm-up set: ${({auto:'automatic',on:'always',off:'never'})[wp]}. Tap to change">Warm-up: ${({auto:'Auto',on:'On',off:'Off'})[wp]}</button></div>${PL.rp===di+'-'+ei?repChips(e,`plReps(${di},${ei},`)+'<p class="muted small repnote">Auto follows what you usually do. A range sets your targets: hit the top number on every set and the weight goes up.</p>':''}</div>`;}
function plLibrary(){const c=exerciseCounts(),seen=new Set(),out=[];
  const push=n=>{const k=n.toLowerCase();if(!seen.has(k)){seen.add(k);out.push(n);}};
  Object.keys(c).sort((a,b)=>c[b]-c[a]).forEach(push);PL.days.forEach(d=>d.ex.forEach(e=>push(e.name)));
  PLAN_TPL.forEach(t=>t.days.forEach(d=>d[1].forEach(x=>push(x[0]))));Object.values(ALT_LIBRARY).forEach(l=>l.forEach(push));
  return out;}
function sheetPlan(){if(!PL)return null;
  if(PL.step==='gen'&&GEN)return sheetGen();
  if(PL.step==='add'){if(!PK||PK.mode!=='plan'||PK.day!==PL.add)pkInit('plan',{day:PL.add});return sheetPick();}
  if(PL.step==='start')return {title:'Build your plan',noFocus:true,body:`${genEntry()}<p class="muted" style="margin-top:0">Or start from a template, or blank.</p>
    <div class="list">${PLAN_TPL.map((t,k)=>sessBtn(PLAN_COLS[k],'dumbbell',t.n,t.s,`plTemplate(${k})`)).join('')}
    ${sessBtn('var(--tx2)','plus','Start blank','Pick the number of days and name them',"plGo('days')")}</div>`};
  if(PL.step==='days')return {title:'Your training days',noFocus:true,back:planDays().length||PL.days.length?"plGo('edit')":"plGo('start')",body:`<div class="tlab" style="margin-top:0">How many different days?</div>
    <div class="chiprow">${[1,2,3,4,5,6].map(n=>`<button class="chip${PL.n===n?' on':''}" style="min-width:48px" aria-pressed="${PL.n===n}" onclick="PL.n=${n};renderSheet()">${n}</button>`).join('')}</div>
    <div class="tlab">Name them</div>${Array.from({length:PL.n},(_,i)=>`<input class="inp tmod" maxlength="24" aria-label="Name of day ${i+1}" placeholder="Day ${i+1}, e.g. ${['Push','Pull','Legs','Upper','Lower','Arms'][i]}" value="${esc(PL.names[i]||'')}" oninput="PL.names[${i}]=this.value">`).join('')}
    <p class="muted small">This is the order they rotate in. How many sessions you do each week is set in Your goals.</p>`,foot:`<button class="btn pri" onclick="plMake()">Next</button>`};
  if(PL.step==='add'){const d=PL.days[PL.add];if(!d){PL.step='edit';return sheetPlan();}
    const q=PL.q.trim().toLowerCase(),have=new Set(d.ex.map(e=>e.name.toLowerCase())),lib=plLibrary(),list=lib.filter(n=>!have.has(n.toLowerCase())&&(!q||n.toLowerCase().includes(q))).slice(0,24);
    return {title:`Add to ${esc(d.name||'day')}`,noFocus:true,back:"plGo('edit')",body:`<div class="search"><span>${ic('search')}</span><input id="pl-q" class="inp" placeholder="Search or type a new one" value="${esc(PL.q)}" oninput="PL.q=this.value;renderSheet()" autocomplete="off" enterkeyhint="done"></div>
      ${q&&!lib.some(n=>n.toLowerCase()===q)&&!have.has(q)?`<button class="btn pri block" style="margin-top:12px" onclick="plAddEx(PL.q)">${ic('plus')} Add "${esc(PL.q.trim())}"</button>`:''}
      ${d.ex.length?`<p class="muted small" style="margin:12px 2px 0">In this day: ${d.ex.map(e=>esc(e.name)).join(', ')}</p>`:''}
      <div class="list" style="margin-top:8px">${list.map(n=>`<button class="li" style="--c:var(--papaya)" onclick="plAddEx(${JSON.stringify(n).replace(/"/g,'&quot;')})"><span class="qi">${ic('dumbbell')}</span><span class="lt"><b>${esc(n)}</b><span>${esc(musclesLine(n)||'No muscle set yet')}</span></span>${ic('plus','chev')}</button>`).join('')}</div>`,
      foot:`<button class="btn pri" onclick="plGo('edit')">Done</button>`};}
  return {title:'Your plan',noFocus:true,body:`${PL.dirty?`<p class="small" style="color:var(--yellow);margin:0 2px 10px">Not saved yet. Tap Save plan when you are happy.</p>`:''}
    ${PL.days.map((d,di)=>`<div class="pday" style="--c:${plateCol(d.col)||PLAN_COLS[di%PLAN_COLS.length]}" data-k="pday-${d.id}">
      <div class="pcols" role="radiogroup" aria-label="Colour for ${esc(d.name||'this day')}">${PLATE_COLS.map(([k,l,c],ci)=>{const on=(d.col||PLATE_COLS[di%PLATE_COLS.length][0])===k;return `<button role="radio" aria-checked="${on}" aria-label="${l}" class="pcol${on?' on':''}" style="--pc:${c}" onclick="PL.days[${di}].col='${k}';PL.dirty=true;renderSheet()"></button>`;}).join('')}</div>
      <div class="row"><input class="inp grow" aria-label="Name of day ${di+1}" maxlength="24" value="${esc(d.name)}" placeholder="Day ${di+1}" oninput="PL.days[${di}].name=this.value;PL.dirty=true"><button class="iconbtn hold" data-hold="plDelDay(${di})" aria-label="Hold to remove ${esc(d.name||'this day')}">${ic('trash')}</button></div>
      ${d.ex.map((e,ei)=>plExRow(e,di,ei,d.ex.length)).join('')||'<div class="muted small" style="padding:12px 2px 2px">No exercises yet.</div>'}
      <button class="btn block" style="margin-top:12px" onclick="plAddOpen(${di})">${ic('plus')} Add exercise</button></div>`).join('')}
    ${PL.days.length<7?`<button class="btn ghost block" onclick="plAddDay()">${ic('plus')} Add a day</button>`:''}
    ${plMuscles()}
    ${planDays().length||PL.days.length?`<button class="btn ghost block" style="margin-top:6px" onclick="plGo('start')">Start again from a template</button>`:''}${genAgain()}`,
    foot:`${PL.dirty?`<button class="btn hold" data-hold="plDiscard()" aria-label="Hold to discard changes">Hold to discard</button>`:''}<button class="btn pri" onclick="plSave()">Save plan</button>`};
}
/* tag any exercise with the muscle it trains, so custom names still count */
let MT=null;
function openMuscleTag(name,back){MT={name,back:back||''};const r=()=>sheetMuscleTag();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function mtDone(){const b=MT&&MT.back;MT=null;if(b==='plan')openPlan();else closeSheet();}
function mtPick(k){if(!MT)return;const key=normExName(String(MT.name));if(k)D.exMuscle[key]=k;else delete D.exMuscle[key];save();mtDone();}
function sheetMuscleTag(){if(!MT)return null;const key=normExName(String(MT.name)),cur0=D.exMuscle[key]||null;const was=D.exMuscle[key];delete D.exMuscle[key];const auto=primaryMuscle(MT.name);if(was)D.exMuscle[key]=was;
  return {title:'Which muscle?',noFocus:true,back:'mtDone()',body:`<p class="muted" style="margin-top:0">Pick the main muscle <b>${esc(MT.name)}</b> trains. It is used for your weekly sets per muscle.</p>
    <div class="mtgrid">${MUSCLES.map(m=>`<button class="chip${cur0===m.k||(!cur0&&auto===m.k)?' on':''}" aria-pressed="${cur0===m.k||(!cur0&&auto===m.k)}" onclick="mtPick('${m.k}')">${m.n}</button>`).join('')}</div>
    ${cur0?`<button class="btn ghost block" style="margin-top:12px" onclick="mtPick('')">${auto?'Back to automatic ('+esc(muscleName(auto))+')':'Clear'}</button>`:''}`};}
