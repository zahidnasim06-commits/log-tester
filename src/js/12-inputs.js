/* =====================================================================
   Inputs you can set exactly: every number has a slider to drag AND a
   box to type the precise value. Sleep also works from bed/wake times.
   ===================================================================== */
/* code is a JS expression where $v is the new value, e.g. "sNutri('protein',$v)" */
function numSlide(id,label,val,min,max,step,code,unit,c,ph){
  const has=val!=null&&val!==''&&!isNaN(+val),v=has?+val:min,run=code.replace(/\$v/g,'this.value'),plain=esc(String(label).replace(/<[^>]+>/g,''));
  return `<div class="ns" style="--c:${c||'var(--papaya)'}"><div class="ns-top"><label for="${id}">${label}</label>
      <span class="ns-box"><input id="${id}" class="inp num" type="number" inputmode="decimal" min="${min}" step="any" value="${has?val:''}" placeholder="${ph!=null?ph:'—'}" onchange="${run}" onfocus="this.select()"><span class="u">${unit||''}</span></span></div>
    <input class="slider plain" type="range" min="${min}" max="${Math.max(max,v)}" step="${step}" value="${v}" style="--p:${Math.round((v-min)/(Math.max(max,v)-min)*100)}%" aria-label="${plain}, drag to set"
      oninput="document.getElementById('${id}').value=this.value;this.style.setProperty('--p',((this.value-this.min)/(this.max-this.min)*100)+'%')" onchange="${run}"></div>`;
}

/* ---------- sleep: drag, type, or bed and wake times ---------- */
let SL_TYPE=false;
function hm(mins){mins=Math.round(mins);const h=Math.floor(mins/60),m=mins%60;return m?`${h}h ${m}m`:`${h}h`;}
function sleepMin(){const v=allSleep()[cur];return v!=null?Math.round(v*60):null;}
function sSleepMin(m){m=Math.max(0,Math.min(960,Math.round(+m)));if(isNaN(m))return;sSleep(String(Math.round(m/60*10000)/10000));}
function sleepNudge(d){const m=sleepMin();sSleepMin((m!=null?m:450)+d);}
function sleepTyped(){const h=parseInt((document.getElementById('sl-h')||{}).value)||0,m=parseInt((document.getElementById('sl-m')||{}).value)||0;sSleepMin(h*60+Math.min(59,Math.max(0,m)));}
function sleepFromTimes(){const b=(document.getElementById('sl-bed')||{}).value,w=(document.getElementById('sl-wake')||{}).value;
  D.sleepTimes=D.sleepTimes||{};D.sleepTimes[cur]={bed:b||'',wake:w||''};
  if(b&&w){const t=x=>+x.slice(0,2)*60+ +x.slice(3,5);sSleepMin((t(w)-t(b)+1440)%1440);}else{save();}}
function sheetSleep(){
  const own=(D.sleepLog||{})[cur],auto=((D.health||{}).sleep||{})[cur],m=sleepMin(),cv=m!=null?m:450,tm=(D.sleepTimes||{})[cur]||{};
  return {title:'Sleep last night',noFocus:true,body:`${sleepTip()}
    <div class="bigread" style="--c:var(--violet)"><button class="race" id="sl-read" onclick="SL_TYPE=!SL_TYPE;renderSheet()" aria-label="${m!=null?hm(cv):'Not set'}. Tap to type an exact time.">${m!=null?hm(cv):'—'}</button>
      <div class="muted small">${m!=null?'slept':'drag, type or use the clock below'} · <button class="lnk" style="min-height:44px" onclick="SL_TYPE=!SL_TYPE;renderSheet()">${SL_TYPE?'hide typing':'type it exactly'}</button></div></div>
    ${SL_TYPE?`<div class="row" style="justify-content:center;gap:10px;margin:0 0 12px">
      <div class="field" style="width:110px"><label for="sl-h">Hours</label><input id="sl-h" class="inp num" type="number" inputmode="numeric" min="0" max="16" value="${Math.floor(cv/60)}" onchange="sleepTyped()" onfocus="this.select()"></div>
      <div class="field" style="width:110px"><label for="sl-m">Minutes</label><input id="sl-m" class="inp num" type="number" inputmode="numeric" min="0" max="59" value="${cv%60}" onchange="sleepTyped()" onfocus="this.select()"></div></div>`:''}
    <div class="row" style="gap:10px;--c:var(--violet)"><button class="iconbtn" onclick="sleepNudge(-5)" aria-label="5 minutes less">${ic('minus')}</button>
      <input class="slider plain grow" type="range" min="0" max="840" step="5" value="${Math.min(840,cv)}" style="--p:${Math.min(100,cv/840*100)}%" aria-label="Hours slept, drag to set"
        oninput="document.getElementById('sl-read').textContent=hm(+this.value);this.style.setProperty('--p',(this.value/840*100)+'%')" onchange="sSleepMin(this.value)">
      <button class="iconbtn" onclick="sleepNudge(5)" aria-label="5 minutes more">${ic('plus')}</button></div>
    <div class="ticks" aria-hidden="true"><span>0</span><span>2h</span><span>4h</span><span>6h</span><span>8h</span><span>10h</span><span>12h</span><span>14h</span></div>
    <div class="orline">or use the clock</div>
    <div class="row" style="gap:10px"><div class="field grow"><label for="sl-bed">${ic('moon')} Fell asleep</label><input id="sl-bed" class="inp num" type="time" value="${esc(tm.bed||'')}" onchange="sleepFromTimes()"></div>
      <div class="field grow"><label for="sl-wake">${ic('today')} Woke up</label><input id="sl-wake" class="inp num" type="time" value="${esc(tm.wake||'')}" onchange="sleepFromTimes()"></div></div>
    
    ${own!=null?`<button class="btn ghost block" style="margin-top:10px" onclick="sSleep('')">${ic('trash')} Clear</button>`:''}`,foot:DONE_FOOT};
}

/* ---------- food, steps, study, reading ---------- */
function sheetFood(){const n=D.nutrition[cur]||{},auto=((D.health||{}).nutrition||{})[cur],g=D.macroGoals||{},meals=D.meals||[],eaten=n.meals||[];
  const f=(k,l,max,step,unit,c,ai)=>numSlide('nu-'+k,l+(g[k]?` <span class="muted">· goal ${g[k]}</span>`:''),n[k],0,Math.max(max,(g[k]||0)*1.5),step,`sNutri('${k}',$v)`,unit,c,auto?Math.round(auto[ai]):'—');
  return {title:'Food',noFocus:true,body:`
    <div class="lab" style="display:flex;justify-content:space-between;align-items:center"><span>Your meals · one tap to add</span><button class="lnk" style="min-height:44px" onclick="openMeal()">${ic('plus')} New</button></div>
    ${meals.length?`<div class="meals">${meals.map(m=>`<div class="meal"><button class="m-add" onclick="eatMeal('${m.id}')" aria-label="Add ${esc(m.name)}">${ic('bowl')}<span><b>${esc(m.name)}</b><em>${[m.cal?m.cal+' kcal':'',m.protein?m.protein+' g protein':''].filter(Boolean).join(' · ')||'no numbers yet'}</em></span>${ic('plus')}</button>
        <button class="iconbtn" style="width:44px;height:auto;border-radius:0 16px 16px 0" onclick="openMeal('${m.id}')" aria-label="Edit ${esc(m.name)}">${ic('edit')}</button></div>`).join('')}</div>`
      :`<p class="muted small" style="margin:2px 2px 12px">Save the meals you eat most (say "chicken rice bowl, 650 kcal, 55 g protein") and log them with one tap.</p>`}
    ${eaten.length?`<div class="lab" style="margin-top:12px">Added ${cur===todayStr()?'today':'this day'}</div><div class="chiprow" style="margin:6px 0 4px">${eaten.map((m,i)=>`<button class="chip" onclick="uneatMeal(${i})" aria-label="Remove ${esc(m.n)}">${esc(m.n)} ${ic('x')}</button>`).join('')}</div>`:''}
    <div class="orline">totals for the day</div>
    ${f('protein','Protein',300,5,'g','var(--pink)',1)}${f('cal','Calories',5000,25,'kcal','var(--papaya)',0)}${f('carb','Carbs',600,5,'g','var(--blue)',2)}${f('fat','Fat',200,1,'g','var(--yellow)',3)}`,foot:DONE_FOOT};}
/* meal presets */
const MEAL_KEYS=['cal','protein','carb','fat'];
function eatMeal(id){const m=(D.meals||[]).find(x=>x.id===id);if(!m)return;const n=D.nutrition[cur]=D.nutrition[cur]||{};
  MEAL_KEYS.forEach(k=>{if(+m[k])n[k]=Math.round(((+n[k]||0)+ +m[k])*10)/10;});(n.meals=n.meals||[]).push({n:m.name,cal:+m.cal||0,protein:+m.protein||0,carb:+m.carb||0,fat:+m.fat||0});save();refresh();toast(`${m.name} added`,[m.cal?m.cal+' kcal':'',m.protein?m.protein+' g protein':''].filter(Boolean).join(' · '));}
function uneatMeal(i){const n=D.nutrition[cur];if(!n||!n.meals||!n.meals[i])return;const m=n.meals.splice(i,1)[0];MEAL_KEYS.forEach(k=>{if(+m[k])n[k]=Math.max(0,Math.round(((+n[k]||0)- +m[k])*10)/10);});save();refresh();}
let MEAL=null;
function openMeal(id){const m=id?(D.meals||[]).find(x=>x.id===id):null;MEAL=m?Object.assign({},m):{id:null,name:'',cal:null,protein:null,carb:null,fat:null};swapSheet(sheetMeal,{noFocus:true});}
function sheetMeal(){const m=MEAL;return {title:m.id?'Edit meal':'New meal',back:'swapSheet(foodSheet())',noFocus:true,body:`
  <div class="field" style="margin-bottom:14px"><label for="ml-n">Name</label><input id="ml-n" class="inp" value="${esc(m.name)}" maxlength="40" placeholder="e.g. Chicken rice bowl" oninput="MEAL.name=this.value"></div>
  ${numSlide('ml-cal','Calories',m.cal,0,2000,10,"MEAL.cal=+$v",'kcal','var(--papaya)')}${numSlide('ml-protein','Protein',m.protein,0,150,1,"MEAL.protein=+$v",'g','var(--pink)')}${numSlide('ml-carb','Carbs',m.carb,0,250,1,"MEAL.carb=+$v",'g','var(--blue)')}${numSlide('ml-fat','Fat',m.fat,0,100,1,"MEAL.fat=+$v",'g','var(--yellow)')}
  ${m.id?`<button class="btn ghost block hold" style="color:#FF9AA8" data-hold="delMeal('${m.id}')" aria-label="Hold to delete meal">${ic('trash')} Hold to delete meal</button>`:''}`,foot:`<button class="btn pri" onclick="saveMeal()">Save meal</button>`};}
function saveMeal(){const m=MEAL;if(!m)return;m.name=String(m.name||'').trim();if(!m.name){toast('Give it a name','','bad');return;}D.meals=D.meals||[];
  if(m.id){const i=D.meals.findIndex(x=>x.id===m.id);if(i>-1)D.meals[i]=m;}else{m.id=uid();D.meals.push(m);}save();swapSheet(foodSheet(),{noFocus:true});refresh();}
function delMeal(id){snapUndo('Meal');D.meals=(D.meals||[]).filter(x=>x.id!==id);save();swapSheet(foodSheet(),{noFocus:true});refresh();}
function sheetSteps(){const s=D.steps[cur],auto=((D.health||{}).stepsDaily||{})[cur],g=(D.macroGoals||{}).steps;
  return {title:'Steps',noFocus:true,body:`${numSlide('st-in','Steps today'+(g?` <span class="muted">· goal ${g.toLocaleString('en-GB')}</span>`:''),s,0,25000,100,'sSteps($v)','steps','var(--blue)',auto!=null?auto:'—')}
    <div class="chiprow" style="margin-top:4px">${[5000,8000,10000,12000,15000].map(v=>`<button class="chip${s===v?' on':''}" onclick="sSteps(${v})">${v.toLocaleString('en-GB')}</button>`).join('')}</div>`,foot:DONE_FOOT};}
function sheetReading(){const l=D.books[cur]||[];
  return {title:'Reading',back:'openLogMore()',noFocus:true,body:`${l.map((b,i)=>`<div class="card tight"><div class="field"><label for="bk-t${i}">Book</label><input id="bk-t${i}" class="inp" value="${esc(b.title)}" onchange="sBk(${i},'title',this.value)"></div>
    <div style="margin-top:12px">${numSlide('bk-p'+i,'Pages',b.pages,0,150,1,`sBk(${i},'pages',$v)`,'pages','var(--amber)')}${numSlide('bk-m'+i,'Time',b.minutes,0,180,5,`sBk(${i},'minutes',$v)`,'min','var(--amber)')}</div>
    <button class="btn ghost block" onclick="rBk(${i})">${ic('trash')} Remove</button></div>`).join('')}
    <button class="btn block" onclick="aBk()">${ic('plus')} Add a reading session</button>
    <button class="btn ghost block" style="margin-top:10px" onclick="openBooks()">${ic('book')} Open Books</button>`,foot:DONE_FOOT};}

/* ---------- rest timer: tap the time to set it exactly ---------- */
function fmtClock(s){s=Math.max(0,Math.round(s));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`;}
function restSetTo(secs){secs=Math.max(10,Math.min(900,Math.round(+secs)));if(isNaN(secs))return;
  if(REST.total){REST.total=secs;REST.end=Date.now()+secs*1000;REST.done=false;updateRestBar();}else startRest(secs,REST_EX||'',REST_EX);
  if(REST_KEEP&&REST_EX){(D.restPrefs=D.restPrefs||{})[REST_EX]=secs;save();}renderSheet();}
let REST_EX='',REST_KEEP=false;
function restKeep(){REST_KEEP=!REST_KEEP;if(!REST_EX)return;D.restPrefs=D.restPrefs||{};if(REST_KEEP)D.restPrefs[REST_EX]=REST.total||restFor(REST_EX).secs;else delete D.restPrefs[REST_EX];save();renderSheet();}
function openRestSet(){REST_EX=REST.ex||'';REST_KEEP=!!(REST_EX&&(D.restPrefs||{})[REST_EX]);openSheet(sheetRest,{noFocus:true});}
function sheetRest(){const t=REST.total||(REST_EX?restFor(REST_EX).secs:120);
  return {title:'Rest time',noFocus:true,body:`<div class="bigread" style="--c:var(--papaya)"><div class="race" id="rs-read">${fmtClock(t)}</div><div class="muted small">${REST_EX?esc(REST_EX):'rest between sets'} · restarts the countdown</div></div>
    <div class="row" style="gap:10px"><button class="iconbtn" onclick="restSetTo(${t-5})" aria-label="5 seconds less">${ic('minus')}</button>
      <input class="slider plain grow" type="range" min="15" max="${Math.max(480,t)}" step="5" value="${t}" style="--p:${(t-15)/(Math.max(480,t)-15)*100}%" aria-label="Rest time, drag to set"
        oninput="document.getElementById('rs-read').textContent=fmtClock(+this.value);this.style.setProperty('--p',((this.value-15)/(this.max-15)*100)+'%')" onchange="restSetTo(this.value)">
      <button class="iconbtn" onclick="restSetTo(${t+5})" aria-label="5 seconds more">${ic('plus')}</button></div>
    <div class="chiprow" style="justify-content:center;margin-top:12px">${[45,60,90,120,150,180,240].map(s=>`<button class="chip${t===s?' on':''}" onclick="restSetTo(${s})">${fmtClock(s)}</button>`).join('')}</div>
    ${REST_EX?`<div class="li" style="margin-top:14px"><span class="lt"><b>Always use this for ${esc(REST_EX)}</b><span>Otherwise the app learns your usual rest.</span></span>
      <button class="tgl${REST_KEEP?' on':''}" role="switch" aria-checked="${REST_KEEP}" aria-label="Always use this rest time" onclick="restKeep()"></button></div>`:''}`,foot:DONE_FOOT};}
