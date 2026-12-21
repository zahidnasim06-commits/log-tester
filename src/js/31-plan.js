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
/* p: the plan to edit (the one in use if left out); isNew: a blank one that joins My plans when saved */
function plFresh(p,isNew){p=isNew?{days:[]}:p||D.plan;const days=JSON.parse(JSON.stringify(p.days||[]));if(!isNew&&!p.pid)p.pid='q'+uid();
  return {pid:isNew?null:p.pid,isNew:!!isNew,name:p.name||'',wk:isNew?(P().weeklyTarget||4):planWk(p),step:days.length?'edit':'start',days,lo:+p.lo||10,hi:+p.hi||20,n:3,names:[],dirty:false,add:0,q:'',vg:null};}
function openPlan(){if(!PL||!PL.dirty)PL=plFresh();if(PL.step==='add')PL.step='edit';if(SH)swapSheet(sheetPlan,{noFocus:true});else openSheet(sheetPlan,{noFocus:true});}
function plGo(step){PL.step=step;swapSheet(sheetPlan,{noFocus:true});}
function plTemplate(k){const t=PLAN_TPL[k];if(!t)return;PL.days=t.days.map(([n,ex])=>({id:'p'+uid(),name:n,ex:ex.map(([name,sets])=>({name,sets}))}));if(!PL.name)PL.name=t.n;PL.dirty=true;PL.vg=null;plGo('edit');}
function plMake(){PL.days=Array.from({length:PL.n},(_,i)=>({id:'p'+uid(),name:String(PL.names[i]||'').trim().slice(0,24)||'Day '+(i+1),ex:[]}));PL.dirty=true;plGo('edit');}
function plAddDay(){if(PL.days.length>=7)return;PL.days.push({id:'p'+uid(),name:'Day '+(PL.days.length+1),ex:[]});PL.dirty=true;renderSheet();}
function plDelDay(i){PL.days.splice(i,1);PL.dirty=true;PL.vg=null;if(!PL.days.length){plGo('start');return;}renderSheet();}
function plSets(d,i,n){const e=PL.days[d]&&PL.days[d].ex[i];if(!e)return;plEdit(()=>{e.sets=Math.max(1,Math.min(8,(+e.sets||1)+n));},n<0?e.name:null,d);}
/* tap Reps to open the choices under that exercise */
function repChips(e,fn){const r=repsTxt(e);return `<div class="chiprow repset" role="radiogroup" aria-label="Rep range for ${esc(e.name)}">${[null].concat(REP_RANGES).map(x=>{const t=x?x[0]+'–'+x[1]:'Auto',on=x?r===t:!r;return `<button class="chip sm${on?' on':''}" role="radio" aria-checked="${on}" onclick="${fn}${x?`${x[0]},${x[1]}`:'0,0'})">${t}</button>`;}).join('')}${r&&!REP_RANGES.some(x=>x[0]+'–'+x[1]===r)?`<button class="chip sm on" role="radio" aria-checked="true">${r}</button>`:''}</div>`;}
function setReps(e,lo,hi){if(lo){e.lo=lo;e.hi=hi;}else{delete e.lo;delete e.hi;}}
function plReps(d,i,lo,hi){const e=PL.days[d]&&PL.days[d].ex[i];if(!e)return;setReps(e,lo,hi);PL.rp=null;PL.dirty=true;renderSheet();}
/* same muscle, same sets: the week stays where it was */
function plSwaps(e,di,ei){const L=pkSwapList(e.name,PL.days[di].ex.map(x=>x.name)).slice(0,5);return `<div class="gx-s"><span class="muted small">Same muscle, same sets, so your week stays the same.</span><div class="list">${L.map(x=>`<button class="li" onclick="plSwapTo(${di},${ei},${esc(JSON.stringify(x.name))})"><span class="lt"><b>${esc(x.name)}</b><span>${esc(x.why||exWhy(x.name)||'')}</span></span>${ic('swap','chev')}</button>`).join('')||'<p class="muted small">No swaps known for this one.</p>'}</div></div>`;}
function plSwapTo(d,i,n){const e=PL.days[d].ex[i];if(!e)return;PL.sw=null;const o=e.name;plEdit(()=>{e.name=n;},o,d);}
function plRepOpen(k){PL.sw=null;PL.rp=PL.rp===k?null:k;renderSheet();}
function plDelEx(d,i){const e=PL.days[d].ex[i];if(!e)return;PL.rp=null;plEdit(()=>PL.days[d].ex.splice(i,1),e.name,d);}
function plWeek(n){PL.wk=Math.max(1,Math.min(7,PL.wk+n));PL.dirty=true;PL.vg=null;renderSheet();}
function plMoveEx(d,i,n){const ex=PL.days[d].ex,j=i+n;if(j<0||j>=ex.length)return;[ex[i],ex[j]]=[ex[j],ex[i]];PL.dirty=true;renderSheet();}
function plWu(name){setWuPref(name,{auto:'on',on:'off',off:'auto'}[wuPref(name)]);save();renderSheet();}
function plAddOpen(d){PL.add=d;PL.q='';plGo('add');}
function plAddEx(name){name=String(name||'').trim().slice(0,60);const d=PL.days[PL.add];if(!name||!d)return;if(d.ex.some(e=>e.name.toLowerCase()===name.toLowerCase()))return;
  PL.q='';plEdit(()=>d.ex.push({name,sets:3}));}
function plRange(k,n){if(k==='lo')PL.lo=Math.max(1,Math.min(PL.hi-1,PL.lo+n));else PL.hi=Math.max(PL.lo+1,Math.min(40,PL.hi+n));PL.dirty=true;renderSheet();}
function plSave(){if(!PL.days.length){toast('Add a day first','A plan needs at least one training day.','bad');return;}
  const days=PL.days.map((d,i)=>({id:d.id,...(d.col?{col:d.col}:{}),name:String(d.name||'').trim().slice(0,24)||'Day '+(i+1),ex:d.ex.filter(e=>e&&e.name).map(e=>Object.assign({name:e.name,sets:Math.max(1,Math.min(8,+e.sets||1))},repsOf(e)?{lo:+e.lo,hi:+e.hi}:{}))}));
  const nm=String(PL.name||'').trim().slice(0,32),o={days,lo:PL.lo,hi:PL.hi,name:nm||undefined,wk:PL.wk},was=PL,first=!planDays().length;PL=null;
  if(!first&&(was.isNew||(was.pid&&was.pid!==D.plan.pid))){
    if(was.isNew){o.pid='q'+uid();D.plans=[o].concat(savedPlans());save();MP={fresh:true};planAsk(o.pid);return;}
    const p=savedPlans().find(x=>x.pid===was.pid);if(p)Object.assign(p,o);save();openPlans();toast('Plan saved',planName(p||o),'good');return;}
  D.plan=Object.assign({},first?{since:todayStr()}:D.plan,o,{pid:was.pid||D.plan.pid||'q'+uid()});delete D.plan.wk;D.prefs=Object.assign({},D.prefs||{},{weeklyTarget:was.wk});
  save();if(was.home)openPlans();else closeSheet();toast('Plan saved','Start your next session from Train.','good');}
function plDiscard(){const h=PL&&(PL.home||PL.isNew)&&planDays().length;PL=null;if(h)openPlans();else closeSheet();}
function plStep(k,v){return `<span class="stepper"><button onclick="plRange('${k}',-1)" aria-label="Lower">${ic('minus')}</button><b>${v}</b><button onclick="plRange('${k}',1)" aria-label="Higher">${ic('plus')}</button></span>`;}
function plMuscles(){const untag=PL.days.reduce((n,d)=>n+d.ex.filter(e=>!muscleOf(e.name)).length,0),any=PL.days.some(d=>d.ex.length),hv=heavyDays(PL.days);
  return `<div class="st" style="margin-top:22px">Weekly sets per muscle</div>
  <div class="prange"><span class="muted small">Target</span>${plStep('lo',PL.lo)}<span class="muted small">to</span>${plStep('hi',PL.hi)}</div>
    ${any?`<div class="vbs">${volTable(PL.days,PL.wk,PL.lo,PL.hi)}</div>`:'<div class="muted small" style="padding:8px 2px">Add exercises and the totals appear here.</div>'}
    ${hv.length?`<p class="small vnote">${ic('info')}<span>${hv.slice(0,2).join('. ')}. Past about ${SESSION_CAP} in one session, extra sets add little, so spread them over the week if you can.</span></p>`:''}
    ${untag?`<p class="small" style="color:var(--yellow);margin:10px 2px 0">${plural(untag,'exercise')} with no muscle set, so ${untag===1?'it is':'they are'} not counted. Tap "Tag muscle" on ${untag===1?'it':'each one'}.</p>`:''}
    <p class="muted small" style="margin:10px 2px 2px">The notch is your target. A main muscle counts a full set, a helper half. About 10 a week is a good base for growth, and more helps a little less each time.</p>`;}
function plExRow(e,di,ei,n){const pm=primaryMuscle(e.name),wp=wuPref(e.name),nm=JSON.stringify(e.name).replace(/"/g,'&quot;');
  return `<div class="pex" data-k="pex-${di}-${ei}"><div class="row"><span class="grow pexw"><b class="pexn">${esc(e.name)}</b>${exWhy(e.name)?`<em>${esc(exWhy(e.name))}</em>`:''}</span>
      ${ei>0?`<button class="iconbtn pib" onclick="plMoveEx(${di},${ei},-1)" aria-label="Move ${esc(e.name)} up">${ic('left','rot90')}</button>`:''}<button class="iconbtn pib" onclick="plDelEx(${di},${ei})" aria-label="Remove ${esc(e.name)}">${ic('x')}</button></div>
    <div class="pexc"><span class="stepper"><button onclick="plSets(${di},${ei},-1)" aria-label="One set fewer">${ic('minus')}</button><b>${e.sets} <small>${+e.sets===1?'set':'sets'}</small></b><button onclick="plSets(${di},${ei},1)" aria-label="One set more">${ic('plus')}</button></span>
      <button class="chip sm" onclick="plRepOpen('${di}-${ei}')" aria-expanded="${PL.rp===di+'-'+ei}" aria-label="Reps: ${repsTxt(e)||'automatic'}. Change">Reps: ${repsTxt(e)||'Auto'}</button>
      <button class="chip sm" onclick="PL.sw=PL.sw==='${di}-${ei}'?null:'${di}-${ei}';PL.rp=null;renderSheet()" aria-expanded="${PL.sw===di+'-'+ei}">${ic('swap')} Swap</button>
      <button class="chip sm${pm?'':' warn'}" onclick="openMuscleTag(${nm},'plan')" aria-label="${pm?'Muscle: '+esc(muscleName(pm))+'. Change':'Tag a muscle'}">${pm?esc(muscleName(pm)):ic('alert')+' Tag muscle'}</button>
      <button class="chip sm" onclick="plWu(${nm})" aria-label="Warm-up set: ${({auto:'automatic',on:'always',off:'never'})[wp]}. Tap to change">Warm-up: ${({auto:'Auto',on:'On',off:'Off'})[wp]}</button></div>${PL.sw===di+'-'+ei?plSwaps(e,di,ei):''}${PL.rp===di+'-'+ei?repChips(e,`plReps(${di},${ei},`)+'<p class="muted small repnote">Auto follows what you usually do. A range sets your targets: hit the top number on every set and the weight goes up.</p>':''}</div>`;}
function sheetPlan(){if(!PL)return null;
  if(PL.step==='gen'&&GEN)return sheetGen();
  if(PL.step==='add'){if(!PK||PK.mode!=='plan'||PK.day!==PL.add)pkInit('plan',{day:PL.add});return sheetPick();}
  if(PL.step==='start')return {title:PL.isNew&&planDays().length?'New plan':'Build your plan',noFocus:true,back:PL.isNew&&planDays().length?'PL=null;openPlans()':PL.days.length?"plGo('edit')":null,body:`${genEntry()}<p class="muted" style="margin-top:0">Or start from a template, or blank.</p>
    <div class="list">${PLAN_TPL.map((t,k)=>sessBtn(PLAN_COLS[k],'dumbbell',t.n,t.s,`plTemplate(${k})`)).join('')}
    ${sessBtn('var(--tx2)','plus','Start blank','Pick the number of days and name them',"plGo('days')")}</div>`};
  if(PL.step==='days')return {title:'Your training days',noFocus:true,back:planDays().length||PL.days.length?"plGo('edit')":"plGo('start')",body:`<div class="tlab" style="margin-top:0">How many different days?</div>
    <div class="chiprow">${[1,2,3,4,5,6].map(n=>`<button class="chip${PL.n===n?' on':''}" style="min-width:48px" aria-pressed="${PL.n===n}" onclick="PL.n=${n};renderSheet()">${n}</button>`).join('')}</div>
    <div class="tlab">Name them</div>${Array.from({length:PL.n},(_,i)=>`<input class="inp tmod" maxlength="24" aria-label="Name of day ${i+1}" placeholder="Day ${i+1}, e.g. ${['Push','Pull','Legs','Upper','Lower','Arms'][i]}" value="${esc(PL.names[i]||'')}" oninput="PL.names[${i}]=this.value">`).join('')}
    <p class="muted small">This is the order they rotate in. How many sessions you do each week is set in Your goals.</p>`,foot:`<button class="btn pri" onclick="plMake()">Next</button>`};
  return {title:PL.isNew?'New plan':'Edit plan',noFocus:true,back:PL.home?"PL.dirty?toast('Save or discard first','Your changes are not saved yet.','bad'):openPlans()":null,body:`<div class="field"><label for="pl-name">Plan name</label><input id="pl-name" class="inp" maxlength="32" value="${esc(PL.name)}" placeholder="${esc(planAuto(PL.days))}" oninput="PL.name=this.value;PL.dirty=true"></div>
    <div class="row plwk"><span class="grow"><b>Days a week</b><span class="muted small">${PL.wk===PL.days.length?'Each day once a week':PL.days.length?`${plural(PL.days.length,'day')} in rotation`:''}</span></span><span class="stepper"><button onclick="plWeek(-1)" aria-label="One day fewer">${ic('minus')}</button><b>${PL.wk}</b><button onclick="plWeek(1)" aria-label="One day more">${ic('plus')}</button></span></div>
    ${PL.dirty?`<p class="small" style="color:var(--yellow);margin:0 2px 10px">Not saved yet. Tap Save plan when you are happy.</p>`:''}
    ${PL.days.map((d,di)=>`<div class="pday" style="--c:${plateCol(d.col)||PLAN_COLS[di%PLAN_COLS.length]}" data-k="pday-${d.id}">
      <div class="pcols" role="radiogroup" aria-label="Colour for ${esc(d.name||'this day')}">${PLATE_COLS.map(([k,l,c],ci)=>{const on=(d.col||PLATE_COLS[di%PLATE_COLS.length][0])===k;return `<button role="radio" aria-checked="${on}" aria-label="${l}" class="pcol${on?' on':''}" style="--pc:${c}" onclick="PL.days[${di}].col='${k}';PL.dirty=true;renderSheet()"></button>`;}).join('')}</div>
      <div class="row"><input class="inp grow" aria-label="Name of day ${di+1}" maxlength="24" value="${esc(d.name)}" placeholder="Day ${di+1}" oninput="PL.days[${di}].name=this.value;PL.dirty=true"><button class="iconbtn hold" data-hold="plDelDay(${di})" aria-label="Hold to remove ${esc(d.name||'this day')}">${ic('trash')}</button></div>
      ${d.ex.map((e,ei)=>plExRow(e,di,ei,d.ex.length)).join('')||'<div class="muted small" style="padding:12px 2px 2px">No exercises yet.</div>'}
      <button class="btn block" style="margin-top:12px" onclick="plAddOpen(${di})">${ic('plus')} Add exercise</button></div>`).join('')}
    ${PL.days.length<7?`<button class="btn ghost block" onclick="plAddDay()">${ic('plus')} Add a day</button>`:''}
    ${plMuscles()}
    <button class="btn ghost block" style="margin-top:6px" onclick="plGo('start')">Start this one again from a template</button>`,
    foot:`${plGuard()}${PL.dirty?`<button class="btn hold" data-hold="plDiscard()" aria-label="Hold to discard changes">Hold to discard</button>`:''}<button class="btn pri" onclick="plSave()">Save plan</button>`};
}
/* tag any exercise with the muscle it trains, so custom names still count */
let MT=null;
function openMuscleTag(name,back){MT={name,back:back||''};const r=()=>sheetMuscleTag();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function mtDone(){const b=MT&&MT.back;MT=null;if(b==='plan'&&PL)swapSheet(sheetPlan,{noFocus:true});else closeSheet();}
function mtPick(k){if(!MT)return;const key=normExName(String(MT.name));if(k)D.exMuscle[key]=k;else delete D.exMuscle[key];save();mtDone();}
function sheetMuscleTag(){if(!MT)return null;const key=normExName(String(MT.name)),cur0=D.exMuscle[key]||null;const was=D.exMuscle[key];delete D.exMuscle[key];const auto=primaryMuscle(MT.name);if(was)D.exMuscle[key]=was;
  return {title:'Which muscle?',noFocus:true,back:'mtDone()',body:`<p class="muted" style="margin-top:0">Pick the main muscle <b>${esc(MT.name)}</b> trains. It is used for your weekly sets per muscle.</p>
    <div class="mtgrid">${MUSCLES.map(m=>`<button class="chip${cur0===m.k||(!cur0&&auto===m.k)?' on':''}" aria-pressed="${cur0===m.k||(!cur0&&auto===m.k)}" onclick="mtPick('${m.k}')">${m.n}</button>`).join('')}</div>
    ${cur0?`<button class="btn ghost block" style="margin-top:12px" onclick="mtPick('')">${auto?'Back to automatic ('+esc(muscleName(auto))+')':'Clear'}</button>`:''}`};}
