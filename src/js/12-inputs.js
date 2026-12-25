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
