/* =====================================================================
   Year in dots: one dot per day, weeks as columns, Monday on top.
   Four states only: blank, rest, training, PR. A blank day is just blank.
   ===================================================================== */
const YD_COL={tr:'var(--papaya)',pr:'var(--pb)',rest:'#6F86A6'};
let YD_D=null;
function ydState(d){if(dayTrained(d))return pbDays().has(d)?'pr':'tr';return dayOff(d)?'rest':'';}
function ydYears(){return memo('ydYears',()=>{const now=+todayStr().slice(0,4);let min=now;
  const see=d=>{const y=+String(d).slice(0,4);if(y>1990&&y<min)min=y;};
  Object.keys(D.workouts||{}).forEach(see);Object.keys(D.marks||{}).forEach(see);
  Object.keys(D.habits||{}).forEach(d=>{if(D.habits[d]&&D.habits[d].gym==='y')see(d);});
  const out=[];for(let y=now;y>=min;y--)out.push(y);return out;});}
function ydYear(y){return memo('yd:'+y,()=>{const t=todayStr(),j1=new Date(y,0,1),lead=(j1.getDay()+6)%7,len=(new Date(y,1,29).getMonth()===1)?366:365;
  const days=[];let tr=0,pr=0,rest=0;
  for(let i=0;i<len;i++){const dt=new Date(y,0,1+i),ds=fmt(dt),fut=ds>t,s=fut?'':ydState(ds);
    if(s==='tr')tr++;else if(s==='pr'){tr++;pr++;}else if(s==='rest')rest++;
    days.push({ds,s,fut,c:Math.floor((i+lead)/7),r:(i+lead)%7});}
  return {y,lead,len,cols:Math.ceil((len+lead)/7),days,tr,pr,rest};});}
function ydSvg(Y){const t=todayStr(),P=10;
  const dots=Y.days.map(x=>{const cx=x.c*P+P/2,cy=x.r*P+P/2;
    if(x.s==='rest')return `<circle cx="${cx}" cy="${cy}" r="3.1" fill="none" stroke="${YD_COL.rest}" stroke-width="1.6"/>`;
    if(x.s)return `<circle cx="${cx}" cy="${cy}" r="3.9" fill="${YD_COL[x.s]}"/>`;
    return `<circle cx="${cx}" cy="${cy}" r="3.4" class="${x.fut?'ydf':'ydb'}"/>`+(x.ds===t?`<circle cx="${cx}" cy="${cy}" r="4.4" class="ydt"/>`:'');}).join('');
  const now=t.slice(0,4)===String(Y.y);
  const mons=MON.map((m,i)=>{const d=new Date(Y.y,i,1),idx=Math.round((d-new Date(Y.y,0,1))/864e5),c=Math.floor((idx+Y.lead)/7);
    return `<span style="left:${(c/Y.cols*100).toFixed(2)}%">${m}</span>`;}).join('');
  const lab=`${Y.y}: ${plural(Y.tr,'training day')}, ${plural(Y.pr,'PR day')}, ${plural(Y.rest,'rest day')}. Tap a dot to see that day.`;
  return `<div class="ydm" aria-hidden="true">${mons}</div>
    <button class="ydhit" onclick="ydTap(event,${Y.y})" aria-label="${esc(lab)}"><svg viewBox="0 0 ${Y.cols*P} ${7*P}" preserveAspectRatio="none" aria-hidden="true">${dots}</svg></button>`;}
function ydLegend(){return `<div class="ydleg"><span><i class="ydb"></i>Blank</span><span><i class="ydr"></i>Rest</span><span><i style="background:${YD_COL.tr}"></i>Training</span><span><i style="background:${YD_COL.pr}"></i>PR</span></div>`;}
function ydBlock(Y,head){return `<div class="ydy">${head?`<div class="ydh"><b>${Y.y}</b><span class="muted small">${Y.tr||Y.rest?[Y.tr?plural(Y.tr,'training day'):'',Y.pr?plural(Y.pr,'PR day'):'',Y.rest?plural(Y.rest,'rest day'):''].filter(Boolean).join(' · '):''}</span></div>`:''}${ydSvg(Y)}</div>`;}
function yearDots(){const ys=ydYears().map(ydYear),any=ys.some(Y=>Y.tr||Y.rest);
  return `<section class="card ydcard">${ys.map(Y=>ydBlock(Y,true)).join('')}
    ${any?'':'<p class="muted small" style="margin:10px 0 0">This fills in as you log sessions and rest days.</p>'}${ydLegend()}</section>`;}
function yearDotsToday(){const Y=ydYear(+todayStr().slice(0,4));
  return `<div class="st">Your year<button class="lnk" onclick="PTAB='year';T('progress')">See all</button></div>
    <section class="card ydcard">${ydBlock(Y,false)}${Y.tr||Y.rest?'':'<p class="muted small" style="margin:10px 0 0">This fills in as you log sessions and rest days.</p>'}${ydLegend()}</section>`;}
function ydTap(ev,y){const Y=ydYear(y),el=ev.currentTarget,r=el.getBoundingClientRect();let ds;
  if(ev.detail===0||!ev.clientX&&!ev.clientY){const t=todayStr();ds=t.startsWith(y+'')?t:Y.days[Y.days.length-1].ds;}
  else{const c=Math.max(0,Math.min(Y.cols-1,Math.floor((ev.clientX-r.left)/r.width*Y.cols))),row=Math.max(0,Math.min(6,Math.floor((ev.clientY-r.top)/r.height*7)));
    let i=c*7+row-Y.lead;i=Math.max(0,Math.min(Y.len-1,i));ds=Y.days[i].ds;}
  if(ds>todayStr())ds=todayStr();YD_D=ds;openSheet(ydSheet);}
function ydGo(n){const d=shift(YD_D,n);if(d>todayStr())return;YD_D=d;swapSheet(ydSheet);}
function ydSheet(){const d=YD_D,s=ydState(d),w=D.workouts[d],off=dayOff(d),t=todayStr();
  const dt=new Date(d+'T00:00:00'),title=dt.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'});
  const name=w&&isTrainingType(w.type)?(tLabel(w.type,w)||'Session'):'Trained';
  const nm=w&&isTrainingType(w.type)?' · '+esc(name):'';
  const line=s==='pr'?`PR day${nm}`:s==='tr'?`Training${nm}`:s==='rest'?(off==='sick'?'Rest · sick day':'Rest day'):'Nothing logged for training';
  const pbs=s==='pr'?sessionPBs(d):[];
  return {title,body:`<div class="ydst"><i style="${s&&s!=='rest'?`background:${YD_COL[s]}`:''}" class="${s==='rest'?'ydr':s?'':'ydb'}"></i><b>${line}</b></div>
    ${pbs.length?`<div class="factors" style="margin-top:10px">${pbs.map(p=>`<span class="tag pbt">${ic('trophy')} ${p.label?PR_SHORT[p.type]+': ':''}${esc(p.exercise)} ${kg(p.weight)} ${U()}${p.reps?' × '+p.reps:''}</span>`).join('')}</div>`:''}
    <div class="row" style="margin-top:16px;gap:10px"><button class="btn" style="min-width:52px" onclick="ydGo(-1)" aria-label="Previous day">${ic('left')}</button>
      <button class="btn pri grow" onclick="openDay('${d}')">Open this day</button>
      <button class="btn" style="min-width:52px" ${d>=t?'disabled':''} onclick="ydGo(1)" aria-label="Next day">${ic('right')}</button></div>`};}
