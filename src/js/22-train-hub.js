/* =====================================================================
   T2.4: Today gets a slim "Up next" bar; Train becomes the plan hub.
   ===================================================================== */
let UPNEXT=null;
function upNextId(){const ds=planDays();if(UPNEXT&&ds.some(d=>d.id===UPNEXT))return UPNEXT;return suggestedType(cur)||(ds[0]&&ds[0].id);}
function upNextBar(){const ds=planDays();
  if(!ds.length)return `<button class="upnext none" onclick="openPlan()"><span class="un-t"><span>Training</span><b>Build your plan</b></span><span class="un-go">${ic('plus')}</span></button>`;
  const id=upNextId(),pd=planDay(id),c=typeCol(id);
  return `<div class="upnext" style="--c:${c}"><button class="un-t" onclick="openDayPick()" aria-label="Up next: ${esc(pd.name)}. Change day"><span>Up next <span class="un-m">· about ${dayMins(pd,false)} min</span></span><b>${esc(pd.name)} ${ic('down')}</b></button>
    <button class="un-go" onclick="deckStart('${id}')">${ic('play')} Start</button></div>`;}
function openDayPick(){openSheet(sheetDayPick,{noFocus:true});}
function sheetDayPick(){const cur0=upNextId(),s=suggestedType(cur);
  return {title:'What are you training?',body:`<div class="dpick">${planDays().map(p=>{const l=lastOfType(p.id,cur);return `<button class="dp${p.id===cur0?' on':''}" style="--c:${typeCol(p.id)}" onclick="UPNEXT='${p.id}';closeSheet();refresh()"><i></i><span><b>${esc(p.name)}</b><span>${p.id===s?'Next in your plan · ':''}${l?'last '+nice(l).a:'not done yet'}</span></span>${p.id===cur0?ic('check'):''}</button>`;}).join('')}</div>
    <div class="dk-rare" style="margin-top:12px"><button onclick="closeSheet(true);startSession('free')">Empty session</button><button onclick="closeSheet(true);startSession('rest')">Rest day</button><button onclick="closeSheet(true);startSession('missed')">Missed it</button></div>`,foot:DONE_FOOT};}
/* Today's training part: the session if one is going, otherwise the slim bar */
function todayTrain(){const w=D.workouts[cur];
  if(w&&isTrainingType(w.type)&&((w.exercises||[]).length||w.start)){const st=sessionStats(cur),pbs=sessionPBs(cur),c=typeCol(w.type),done=w.end||(sessionHasWork(cur)&&!sessionLive(cur));
    return `<section class="dk now" style="--c:${c}"><div class="dk-tx"><span class="dk-k">${done?'Session done':'In progress'}</span><h2>${esc(tLabel(w.type,w))}</h2>
      <p>${done?`${plural(st.sets,'set')} · ${kgn(st.vol)} ${U()} moved${pbs.length?` · ${plural(pbs.length,'PR')}`:''}`:`${st.sets} of ${st.total} sets done`}</p></div>
      ${done?'':`<div class="dk-bar"><i style="width:${st.total?Math.round(st.sets/st.total*100):0}%"></i></div>`}
      <div class="dk-acts"><button class="dk-go" onclick="T('train')">${done?'View session':`${ic('play')} Continue`}</button>${done?`<button class="dk-ic" onclick="openShareSession()" aria-label="Share">${ic('share')}</button>`:''}</div></section>`;}
  if(w&&(w.type==='rest'||w.type==='missed'))return `<div class="dayoff">${ic(w.type==='rest'?'bed':'alert')}<span><b>${w.type==='rest'?'Rest day':'Missed session'}</b>${w.type==='rest'?'Rest days never break your weekly streak.':'Logged. The week is what counts.'}</span><button class="lnk" onclick="openSessionPicker()">Train instead</button></div>`;
  return upNextBar();}
/* Train hub: deck, the week day by day, the chosen day's exercises, plan tools, recent sessions */
function trainWeek(){const ws=weekStart(cur),t=todayStr();
  return `<div class="st">This week<em>${weekSessions(ws)} of ${weekTarget(ws)}</em></div><div class="tw">${weekDays(ws).map(d=>{const w=D.workouts[d],tr=dayTrained(d),off=!tr&&dayOff(d),fut=d>t;
    const name=tr?(w&&isTrainingType(w.type)?tLabel(w.type,w):'Trained'):off==='sick'?'Sick':off||(w&&w.type==='rest')?'Rest':w&&w.type==='missed'?'Missed':d===t?'Today':fut?'':'—';
    const c=tr&&w&&planDay(w.type)?typeCol(w.type):tr?'#8E8E88':'';
    return `<button class="twd${d===t?' now':''}${fut?' fut':''}" ${fut?'disabled':''} onclick="openDay('${d}')"><span class="twl">${DAYS[new Date(d+'T00:00:00').getDay()].slice(0,3)}<em>${+d.slice(8)}</em></span><span class="twn"${c?` style="--c:${c}"`:''}>${c?'<i></i>':''}${esc(name)}</span>${tr&&sessionHasWork(d)?`<span class="twv">${plural(sessionStats(d).sets,'set')}</span>`:''}</button>`;}).join('')}</div>`;}
function recentSessions(){const ds=Object.keys(D.workouts).filter(d=>d<=todayStr()&&sessionHasWork(d)).sort().reverse().slice(0,5);if(!ds.length)return '';
  return `<div class="st">Recent sessions<button class="lnk" onclick="T('history')">All</button></div><div class="rs">${ds.map(d=>{const w=D.workouts[d],st=sessionStats(d),pb=sessionPBs(d).length;
    return `<button class="rsr" style="--c:${planDay(w.type)?typeCol(w.type):'#8E8E88'}" onclick="openDay('${d}')"><i></i><span class="rst"><b>${esc(tLabel(w.type,w)||'Session')}</b><span>${nice(d).a} · ${plural(st.sets,'set')} · ${kgn(st.vol)} ${U()}${pb?` · ${plural(pb,'PR')}`:''}</span></span>${ic('right','chev')}</button>`;}).join('')}</div>`;}
function trainPicker(){return `<header class="hdr"><div><h1>Train</h1><div class="sub">${longDate(cur)}</div></div></header>${pastPill()}${planDays().length?tipHTML('train'):''}${planLine()}${deckHTML('train')}
  ${trainWeek()}
  <div class="st">Your plan</div><div class="ptools"><button onclick="openPlan()">${ic('edit')} Edit plan</button><button onclick="openSettings('week')">${ic('target')} Weekly target</button>${Object.keys(D.templates||{}).length?`<button onclick="openSettings('week')">${ic('list')} Routines</button>`:''}</div>
  ${recentSessions()}${moEntry()}`;}

/* =====================================================================
   T2.4: focus lifts. Star up to three; they lead Progress → Lifts and can sit on Today.
   ===================================================================== */
function focusLifts(){return ((D.prefs||{}).focusLifts||[]).filter(n=>exerciseCounts()[n]).slice(0,3);}
function isFocus(n){return focusLifts().includes(n);}
function toggleFocus(n){let f=((D.prefs||{}).focusLifts||[]).filter(x=>x!==n);if(!isFocus(n)){if(f.length>=3){toast('Three at most','Unstar one first.');return;}f.push(n);}D.prefs=Object.assign({},D.prefs||{},{focusLifts:f});save();refresh();}
function starBtn(n){const on=isFocus(n),nm=JSON.stringify(n).replace(/"/g,'&quot;');return `<button class="star${on?' on':''}" onclick="event.stopPropagation();toggleFocus(${nm})" aria-pressed="${on}" aria-label="${on?'Unstar':'Star'} ${esc(n)}">${ic(on?'starfill':'star')}</button>`;}

function focusCard(){const f=focusLifts();if(!f.length)return '';return `<div class="st">Focus lifts<button class="lnk" onclick="T('progress');setPTab('lifts')">Lifts</button></div>${f.map(n=>focusRow(n,true)).join('')}`;}

/* =====================================================================
   T2.4 Body: every chart has 7 days / 30 days / 3 months / 6 months / 1 year / All,
   arrows or a swipe to go back through time. Long ranges average by week or month.
   ===================================================================== */
const RANGES=[['7d','7 days',7],['30d','30 days',30],['3m','3 months',91],['6m','6 months',182],['1y','1 year',365],['all','All',0]];
const BR={food:{r:'7d',o:0},steps:{r:'7d',o:0},sleep:{r:'7d',o:0},weight:{r:'3m',o:0}};
function brFirst(key){const src=key==='food'?D.nutrition:key==='steps'?allSteps():key==='sleep'?allSleep():D.weight;const ks=Object.keys(src||{}).filter(d=>DATE_RE.test(d)).sort();return ks[0]||todayStr();}
function brWin(key){const st=BR[key],R=RANGES.find(x=>x[0]===st.r)||RANGES[0],t=todayStr();
  let n=R[2];if(!n)n=Math.max(7,daysBetween(brFirst(key),t)+1);
  const to=shift(t,-n*st.o),from=shift(to,-(n-1)),gran=n<=31?'day':n<=190?'week':'month';
  const nice2=d=>+d.slice(8)+' '+MON[+d.slice(5,7)-1]+(d.slice(0,4)!==t.slice(0,4)?' '+d.slice(2,4):'');
  return {from,to,n,gran,label:st.o===0&&R[0]!=='all'?'Last '+R[1].toLowerCase():`${nice2(from)} – ${nice2(to)}`,older:from>brFirst(key),newer:st.o>0};}
function brSet(key,r){BR[key]={r,o:0};refresh();}
function brStep(key,d){const w=brWin(key);if(d>0&&!w.older)return;if(d<0&&!w.newer)return;BR[key].o+=d;refresh();}
function brCtl(key){const st=BR[key],w=brWin(key);
  return `<div class="brc"><div class="seg3" role="tablist" aria-label="Time range">${RANGES.map(([k,l])=>`<button class="${st.r===k?'on':''}" onclick="brSet('${key}','${k}')" aria-pressed="${st.r===k}">${k==='7d'?'7d':k==='30d'?'30d':k==='3m'?'3m':k==='6m'?'6m':k==='1y'?'1y':'All'}</button>`).join('')}</div>
    ${st.r==='all'?'':`<div class="brn"><button class="iconbtn flat" onclick="brStep('${key}',1)" ${w.older?'':'disabled'} aria-label="Earlier">${ic('left')}</button><span>${w.label}${w.gran!=='day'?` · ${w.gran}ly averages`:''}</span><button class="iconbtn flat" onclick="brStep('${key}',-1)" ${w.newer?'':'disabled'} aria-label="Later">${ic('right')}</button></div>`}</div>`;}
/* buckets: one per day, week or month inside the window; average over logged days only; empty = null */
function brBuckets(key,get){const w=brWin(key),out=[];let d=w.from;
  const keyOf=x=>w.gran==='day'?x:w.gran==='week'?weekStart(x):x.slice(0,7);
  const map=new Map();while(d<=w.to){const k=keyOf(d);if(!map.has(k)){map.set(k,{d:k,start:d,vals:[]});}const v=get(d);if(v!=null)map.get(k).vals.push(v);d=shift(d,1);}
  map.forEach(b=>out.push(b));return {w,b:out};}
function brLab(w,b){return w.gran==='day'?(w.n>10?String(+b.start.slice(8)):DAYS[new Date(b.start+'T00:00:00').getDay()].slice(0,1)):w.gran==='week'?(+b.start.slice(8)+' '+MON[+b.start.slice(5,7)-1]).replace(/ (\w{3})$/,' $1'):MON[+b.d.slice(5,7)-1].slice(0,1);}
/* swipe a chart sideways to go back or forward in time */
(function(){let s=null;document.addEventListener('pointerdown',e=>{const c=e.target.closest&&e.target.closest('[data-br]');if(!c)return;s={k:c.dataset.br,x:e.clientX,y:e.clientY};},{passive:true});
  document.addEventListener('pointerup',e=>{if(!s)return;const dx=e.clientX-s.x,dy=e.clientY-s.y,k=s.k;s=null;if(Math.abs(dx)>50&&Math.abs(dx)>Math.abs(dy)*1.5){BR_SW=Date.now();brStep(k,dx>0?1:-1);}},{passive:true});
  document.addEventListener('click',e=>{if(Date.now()-BR_SW<350&&e.target.closest&&e.target.closest('[data-br]')){e.stopPropagation();e.preventDefault();}},true);})();
let BR_SW=0;
/* one bar chart for steps and sleep: one colour, target line, faint empty slots */
function brBars(key,get,o){const {w,b}=brBuckets(key,get),vals=b.map(x=>x.vals.length?x.vals.reduce((a,c)=>a+c,0)/x.vals.length:null),has=vals.filter(v=>v!=null);
  if(!has.length)return `<p class="mquiet">${o.empty}</p>`;
  const W=340,H=160,B=22,T=12,n=b.length,step=W/n,bw=Math.max(3,Math.min(24,step*.66)),mx=Math.max(o.target?o.target*1.1:0,...has)*1.05,y=v=>H-B-(v/mx)*(H-B-T);
  const every=n>16?Math.ceil(n/8):1;
  const bars=b.map((x,i)=>{const v=vals[i],cx=i*step+step/2,X=(cx-bw/2).toFixed(1);
    return v==null?`<rect x="${X}" y="${T}" width="${bw.toFixed(1)}" height="${H-B-T}" rx="${Math.min(5,bw/2)}" class="nslot"/>`
      :`<rect x="${X}" y="${y(v).toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(2,H-B-y(v)).toFixed(1)}" rx="${Math.min(5,bw/2)}" fill="${o.c}"><title>${x.start}: ${o.fmt(v)}</title></rect>`;}).join('');
  const labs=b.map((x,i)=>i%every===0||i===n-1?`<text x="${(i*step+step/2).toFixed(1)}" y="${H-5}" text-anchor="middle" font-size="10" fill="#7E7E79">${brLab(w,x)}</text>`:'').join('');
  const line=o.target?`<line x1="0" x2="${W}" y1="${y(o.target).toFixed(1)}" y2="${y(o.target).toFixed(1)}" stroke="#ECECE7" stroke-width="1.2" stroke-dasharray="3 4" opacity=".6"/><text x="${W-2}" y="${(y(o.target)-4).toFixed(1)}" text-anchor="end" font-size="10" fill="#B4B4AE">${o.tlabel}</text>`:'';
  const avg=has.reduce((a,c)=>a+c,0)/has.length;
  return `<div data-br="${key}"><svg class="nchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${o.aria}">${line}${bars}${labs}</svg></div>
    <div class="muted small" style="margin-top:4px">${o.avgText(avg,has.length,w.gran)}</div>`;}
function stepsBlock(){const g=+((D.macroGoals||{}).steps)||0,st=allSteps();
  const chart=brBars('steps',d=>{const v=+st[d];return v>0?v:null;},{c:'var(--blue)',target:g,tlabel:g?g.toLocaleString('en-GB')+' target':'',fmt:v=>Math.round(v).toLocaleString('en-GB'),aria:'Steps',
    empty:`No steps logged in this range. <button class="lnk" onclick="openLog('steps')">Log today</button>`,avgText:(a,n,gr)=>`Average ${Math.round(a).toLocaleString('en-GB')} a day${gr==='day'?` over ${plural(n,'day')}`:''}.`});
  /* monthly averages, all time, on a scale that shows the differences */
  const mon={};Object.keys(st).forEach(d=>{const v=+st[d];if(!DATE_RE.test(d)||!(v>0))return;(mon[d.slice(0,7)]=mon[d.slice(0,7)]||[]).push(v);});
  const mk=Object.keys(mon).sort().slice(-12),mav=mk.map(k=>Math.round(mon[k].reduce((a,b)=>a+b,0)/mon[k].length)),lo=Math.min(...mav),hi=Math.max(...mav),base=Math.max(0,lo-(hi-lo||lo*.1)*.6);
  const months=mk.length>1?`<div class="lab" style="margin-top:16px">Monthly average, all time</div><div class="smon">${mk.map((k,i)=>`<span title="${MONF[+k.slice(5)-1]}: ${mav[i].toLocaleString('en-GB')}"><i style="height:${Math.max(6,(mav[i]-base)/((hi-base)||1)*100).toFixed(0)}%${mav[i]===hi?';background:var(--blue)':''}"></i><em>${MON[+k.slice(5)-1].slice(0,1)}</em></span>`).join('')}</div>
    <div class="muted small">From ${lo.toLocaleString('en-GB')} to ${hi.toLocaleString('en-GB')} a day. Best: ${MONF[+mk[mav.indexOf(hi)].slice(5)-1]}.</div>`:'';
  return `<div class="st">Steps</div>${brCtl('steps')}${chart}${months}`;}
function sleepChart(){const sl=allSleep();
  return brBars('sleep',d=>sl[d]!=null&&+sl[d]>0?+sl[d]:null,{c:'var(--violet)',target:8,tlabel:'8h',fmt:v=>fmtH(Math.round(v*4)/4),aria:'Sleep hours',
    empty:`No sleep logged in this range. <button class="lnk" onclick="openLog('sleep')">Log last night</button>`,avgText:(a,n,gr)=>`Average ${fmtH(Math.round(a*4)/4)}${gr==='day'?` over ${plural(n,'night')}`:' a night'}.`});}
