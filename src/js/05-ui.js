/* =====================================================================
   UI kit + app shell: icons, tabs/router, bottom sheets, number pad,
   rest bar, wake lock, sound, privacy for body weight.
   ===================================================================== */
Object.assign(IC,{
  grip:'<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3"/>',
  flag:'<path d="M5 21V4"/><path d="M5 4.5h13l-2.5 4 2.5 4H5"/><path d="M9.300 4.500v8M13.600 4.500v8M5 8.500h10.500" stroke-width="1.2"/>',
  clock:'<circle cx="12" cy="12" r="8.5"/><path d="M12 7.500V12l3 2"/>',
  bowl:'<path d="M3.500 11.500h17a8.500 8.500 0 0 1-17 0z"/><path d="M8 20.500h8M9 8c0-1.500 1.500-1.500 1.500-3M13.500 8c0-1.500 1.500-1.500 1.500-3"/>',
  today:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
  dumbbell:'<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9.5v5M20.5 9.5v5M6.5 12h11"/>',
  progress:'<path d="M3.5 3.5v17h17"/><path d="M7.5 14.5l4-4 3 3 5.5-6.5"/>',
  moon:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  food:'<path d="M7 2.5v19M4 2.5v6a3 3 0 0 0 6 0v-6M17.5 2.5c-2 2-3 5-3 8.5h3v10.5"/>',
  steps:'<path d="M8 15.5c-1.6 0-3-1.2-3-4.2S6.2 5 8 5s3 3.3 3 6.3-1.4 4.2-3 4.2zM5.8 19h4.4M16 12c1.6 0 3-1.2 3-4.2S17.8 1.5 16 1.5s-3 3.3-3 6.3S14.4 12 16 12zM13.8 15.5h4.4"/>',
  pill:'<path d="M10.2 20.3a5 5 0 0 1-7-7l9.6-9.6a5 5 0 0 1 7 7z"/><path d="M8.5 8.5l7 7"/>',
  smile:'<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5c1 1.2 2.2 1.8 3.5 1.8s2.5-.6 3.5-1.8M9 9.5h.01M15 9.5h.01"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',check:'<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  spark:'<path d="M12 3l1.8 4.6 4.7 1.9-4.7 1.9L12 16l-1.8-4.6L5.5 9.5l4.7-1.9z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  play:'<path d="M7 4.5v15l12-7.5z"/>',bolt:'<path d="M13 2.5L4.5 14h7l-1 7.5L19 10h-7z"/>',
  swap:'<path d="M7 7.5h12l-3.5-3.5M17 16.5H5l3.5 3.5"/>',alert:'<path d="M12 3.5l9 16h-18z"/><path d="M12 10v4M12 17h.01"/>',
  share:'<path d="M12 3v12M7.5 7.5L12 3l4.5 4.5"/><path d="M5 13v5.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V13"/>',
  more:'<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff:'<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.1 3.9M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  trophy:'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  ruler:'<rect x="2.5" y="7.5" width="19" height="9" rx="2"/><path d="M6.5 7.5v3M10 7.5v4M13.5 7.5v3M17 7.5v4"/>',
  book:'<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17H6.5A2.5 2.5 0 0 0 4 21.5zM4 19.5v-15"/>',
  drop:'<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  body:'<circle cx="12" cy="4.5" r="2"/><path d="M12 7v7M8 22l4-8 4 8M5 10l7-2 7 2"/>',
  timer:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/>',
  link:'<path d="M9 15l6-6M11 6.5l1.3-1.3a4 4 0 0 1 5.6 5.6L16.6 12M13 17.5l-1.3 1.3a4 4 0 0 1-5.6-5.6L7.4 12"/>',
  skip:'<path d="M5 5l9 7-9 7zM18 5v14"/>',target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  send:'<path d="M21.5 2.5L11 13M21.5 2.5L15 21l-4-8-8-4z"/>',download:'<path d="M12 3v12M7.5 10.5L12 15l4.5-4.5M5 21h14"/>',
  upload:'<path d="M12 21V9M7.5 13.5L12 9l4.5 4.5M5 3h14"/>',history:'<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3.5 4v4h4M12 7.5V12l3 2"/>',
  grid:'<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  search:'<circle cx="11" cy="11" r="7"/><path d="M20.5 20.5l-4.5-4.5"/>',pause:'<path d="M8 5v14M16 5v14"/>',stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>',
  bed:'<path d="M3 18V7M3 13h18v5M21 18v-3a3 3 0 0 0-3-3h-7v1M7 11.5a1.5 1.5 0 1 0 0-.01"/>',
  cross:'<path d="M6 6l12 12M18 6L6 18"/>'
});

/* ---------- routing ---------- */
const TABS=[['today','today','Today'],['train','dumbbell','Train'],['food','food','Food'],['progress','progress','Progress'],['history','history','History']];
const OLD_TAB={goals:'progress',trends:'progress',insights:'progress',cal:'history',journal:'history'};
let PTAB='overview';
/* people who only lift can switch the Food tab off; the Food circle on Today then opens it as a sheet */
function foodTab(){return P().foodTab!==false;}
function tabList(){return TABS.filter(t=>t[0]!=='food'||foodTab());}
function T(t){t=OLD_TAB[t]||t;if(t==='food'&&!foodTab())t='today';if(tab==='food'&&!KEEP_CUR){if(t==='food')window.scrollTo(0,0);cur=todayStr();}EX_OPEN=null;if(t!=='progress')BK_DAY=null;if(HDAY&&!KEEP_CUR&&t!=='history'&&t!==tab){HDAY=null;cur=todayStr();}if(t==='history'&&HDAY)cur=HDAY;const changed=tab!==t;tab=t;if(changed)window.scrollTo(0,0);renderTabs();renderView(changed);syncWake();}
function go(n){cur=shift(cur,n);refresh();}
function goToday(){cur=todayStr();HDAY=null;refresh();}
function editDay(d){openDay(d);}
function draw(){
  DATA_V++;tab=OLD_TAB[tab]||tab;
  document.getElementById('app').innerHTML=`<main id="v"></main>
  <div id="restbar" hidden></div>
  <nav class="tabs" aria-label="Sections"><div id="fdbar" class="fdbar" hidden></div><div class="tin" id="tin"></div></nav>
  <div id="toast" class="toast" hidden role="status" aria-live="polite"></div>
  <div id="undoToast" hidden><span></span><button class="btn" onclick="doUndo()">Undo</button></div>
  <div id="drawerRoot"></div>
  <div id="sheetRoot"></div>`;
  storeWarn(STORE_STATE);
  renderTabs();renderView(true);buildRestBar();syncWake();
}
function renderTabs(){const el=document.getElementById('tin');if(!el)return;
  const live=sessionActive();
  const fb=document.getElementById('fdbar');if(fb){const h=tab==='food'?fdActs():'';if(fb.innerHTML!==h)fb.innerHTML=h;fb.hidden=!h;}
  el.innerHTML=tabList().map(([k,i,l])=>`<button class="${tab===k?'on':''}" onclick="T('${k}')"${tab===k?' aria-current="page"':''}>${ic(i)}<span>${l}${k==='train'&&live&&tab!=='train'?' •':''}</span></button>`).join('');}
function viewHTML(){if(tab==='food'&&!foodTab())tab='today';return tab==='train'?vTrain():tab==='food'?vFood():tab==='progress'?vProgress():tab==='history'?vHistory():vToday();}
function renderView(anim){const v=document.getElementById('v');if(!v)return;document.body.dataset.tab=tab;ANIM=!!anim&&!REDUCED;v.innerHTML=viewHTML();
  if(anim&&!REDUCED){v.classList.remove('enter');void v.offsetWidth;v.classList.add('enter');}
  postRender(v);ANIM=false;}
function postRender(v){
  if(tab==='progress'){progressPost();}
  if(ANIM)animateCounts(v);
}
/* refresh after a data edit: patch the view and any open sheet in place so focus, scroll and the 3D views survive */
function refresh(){
  const v=document.getElementById('v');if(!v)return;
  const t=document.createElement('main');t.innerHTML=viewHTML();
  morphChildren(v,t);postRender(v);renderSheet();renderTabs();renderDrawer();
}

/* ---------- past-day banner ---------- */
function pastPill(){if(cur===todayStr())return '';
  return `<div class="pastpill"><span>Editing <b>${DAYS[new Date(cur+'T00:00:00').getDay()]} ${nice(cur).a}${cur.slice(0,4)!==todayStr().slice(0,4)?' '+cur.slice(0,4):''}</b></span><span style="display:flex;gap:6px;flex:0 0 auto"><button class="btn" style="min-height:44px" onclick="openDay(cur)">Day page</button><button class="btn" style="min-height:44px" onclick="goToday()">Today</button></span></div>`;}

/* ---------- bottom sheets (one at a time; content can be swapped for nested steps) ---------- */
let SH=null;
function openSheet(render,opts){const first=!SH;hideUndo();SH=Object.assign({render},opts||{});renderSheet(first);}
function swapSheet(render,opts){if(!SH)return openSheet(render,opts);const keep=SH.onClose;SH=Object.assign({render,onClose:keep},opts||{});renderSheet(false,true);}
function renderSheet(first,reset){
  const root=document.getElementById('sheetRoot');if(!root)return;
  if(!SH){root.innerHTML='';return;}
  const c=SH.render();if(!c){closeSheet(true);return;}
  const head=`<div class="grab" aria-hidden="true"></div><div class="sh-h">${c.back?`<button class="iconbtn" onclick="${c.back}" aria-label="Back">${ic('left')}</button>`:''}<h2>${c.title}</h2><button class="iconbtn" onclick="closeSheet()" aria-label="Close">${ic('x')}</button></div>`;
  const body=`<div class="sh-b" id="shb">${c.body}</div>${c.foot?`<div class="sh-f">${c.foot}</div>`:''}`;
  if(first||!root.querySelector('.sheet')){
    root.innerHTML=`<div class="sheet-wrap"><div class="sheet-bg" onclick="closeSheet()"></div><div class="sheet ${c.cls||''}" role="dialog" aria-modal="true" aria-label="${esc(String(c.title).replace(/<[^>]+>/g,''))}">${head}${body}</div></div>`;
    wireSheetDrag();const f=root.querySelector('.sh-b button,.sh-b input,.sh-b textarea,.sh-f button');if(f&&!c.noFocus)setTimeout(()=>{try{f.focus({preventScroll:true});}catch(e){}},60);
    if(SH.after)SH.after();return;
  }
  const sh=root.querySelector('.sheet');sh.className='sheet '+(c.cls||'');
  const t=document.createElement('div');t.innerHTML=head+body;
  if(reset){sh.innerHTML=head+body;wireSheetDrag();}
  else morphChildren(sh,t);
  if(SH.after)SH.after();
}
function closeSheet(now){
  const root=document.getElementById('sheetRoot');if(!SH){if(root)root.innerHTML='';return;}
  const cb=SH.onClose;SH=null;if(cb)try{cb();}catch(e){}
  const w=root&&root.querySelector('.sheet-wrap');
  if(!w||now||REDUCED){if(root)root.innerHTML='';refresh();return;}
  w.classList.add('closing');w.querySelector('.sheet').classList.add('closing');
  setTimeout(()=>{if(!SH)root.innerHTML='';refresh();},210);
}
function wireSheetDrag(){
  const sh=document.querySelector('#sheetRoot .sheet');if(!sh)return;const h=sh.querySelector('.grab'),hd=sh.querySelector('.sh-h');
  let y0=null,dy=0;
  const down=e=>{if(e.target.closest('button'))return;y0=e.clientY;dy=0;sh.style.transition='none';};
  const move=e=>{if(y0==null)return;const raw=e.clientY-y0;dy=Math.max(0,raw);const t=raw<0?-24*(1-Math.exp(raw/80)):raw;sh.style.transform=`translateY(${t.toFixed(1)}px)`;};
  const up=()=>{if(y0==null)return;y0=null;sh.style.transition='transform .42s cubic-bezier(.2,1.4,.4,1)';sh.style.transform='';setTimeout(()=>{sh.style.transition='';},450);if(dy>90)closeSheet();};
  [h,hd].forEach(el=>{if(!el)return;el.addEventListener('pointerdown',down);});
  window.addEventListener('pointermove',move);window.addEventListener('pointerup',up,{once:false});
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&SH){e.preventDefault();closeSheet();}});

/* ---------- privacy: body weight stays blurred until tapped ---------- */
let REVEAL=false,REVEAL_T=null;
function hideW(){return P().hideWeight&&!REVEAL;}
function wv(txt){return hideW()?`<button class="private" onclick="revealWeight(event)" aria-label="Hidden for privacy. Tap to show for 30 seconds.">${ic('eyeoff')}Hidden</button>`:txt;}
function revealWeight(e){if(e)e.stopPropagation();REVEAL=true;refresh();clearTimeout(REVEAL_T);REVEAL_T=setTimeout(()=>{REVEAL=false;refresh();},30000);}

/* ---------- sound, vibration, wake lock ---------- */
let AC=null;
function unlockAudio(){try{if(!AC){const C=window.AudioContext||window.webkitAudioContext;if(C)AC=new C();}if(AC&&AC.state==='suspended')AC.resume();}catch(e){}}
function beep(){
  if(P().restSound&&AC){try{const t=AC.currentTime;[0,.24].forEach(off=>{const o=AC.createOscillator(),g=AC.createGain();o.type='sine';o.frequency.value=off?1175:880;
    g.gain.setValueAtTime(.0001,t+off);g.gain.exponentialRampToValueAtTime(.35,t+off+.02);g.gain.exponentialRampToValueAtTime(.0001,t+off+.2);o.connect(g);g.connect(AC.destination);o.start(t+off);o.stop(t+off+.22);});}catch(e){}}
  try{if(navigator.vibrate)navigator.vibrate([160,90,160]);}catch(e){}
}
let WAKE=null;
async function syncWake(){
  const want=P().keepAwake&&((tab==='train'&&sessionActive())||focusRunning())&&document.visibilityState==='visible';
  try{
    if(want&&!WAKE&&navigator.wakeLock){WAKE=await navigator.wakeLock.request('screen');WAKE.addEventListener('release',()=>{WAKE=null;});}
    else if(!want&&WAKE){const w=WAKE;WAKE=null;await w.release();}
  }catch(e){WAKE=null;}
}
document.addEventListener('visibilitychange',()=>{syncWake();if(document.visibilityState==='visible'&&REST.total)restTick();});

/* ---------- rest timer, docked above the tabs ---------- */
let REST={end:0,total:0,h:0,label:'',done:false,goT:0,ex:''};
function startRest(secs,label,ex){clearInterval(REST.h);REST={end:Date.now()+secs*1000,total:secs,h:setInterval(restTick,250),label:label||'',done:false,goT:0,ex:ex||''};restSaveState();buildRestBar();if(tab==='train')refresh();restTick();}
function restTick(){if(!REST.total)return;const left=Math.ceil((REST.end-Date.now())/1000);
  if(left<=0&&!REST.done){REST.done=true;REST.goT=Date.now()+9000;beep();}
  if(REST.done&&Date.now()>REST.goT){stopRest();return;}
  updateRestBar();}
function restAdj(d){if(!REST.total)return;REST.end+=d*1000;REST.total=Math.max(15,REST.total+d);if(REST.end>Date.now()){REST.done=false;REST.goT=0;}restSaveState();updateRestBar();}
function stopRest(){const was=!!REST.total;clearInterval(REST.h);REST={end:0,total:0,h:0,label:'',done:false,goT:0,ex:''};restSaveState();updateRestBar();if(was&&tab==='train')refresh();}
function buildRestBar(){const el=document.getElementById('restbar');if(!el)return;
  el.innerHTML=`<div class="rb" role="timer" aria-live="off"><i class="fill"></i><button class="rt" onclick="openRestSet()" aria-label="Set the rest time exactly">0:00</button><span class="rl"></span>
    <button onclick="restAdj(-15)" aria-label="15 seconds less">−15</button><button onclick="restAdj(15)" aria-label="15 seconds more">+15</button><button onclick="stopRest()" aria-label="Skip rest">${ic('x')}</button></div>`;
  updateRestBar();}
function updateRestBar(){const el=document.getElementById('restbar');if(!el)return;
  restRingTick();
  const ring=tab==='train'?document.getElementById('rring'):null,ringVis=!!(ring&&ring.getBoundingClientRect().bottom>70);
  if(!REST.total||ringVis){el.hidden=true;return;}el.hidden=false;
  const rb=el.querySelector('.rb');if(!rb){buildRestBar();return;}
  const left=Math.max(0,Math.ceil((REST.end-Date.now())/1000)),pct=Math.min(100,(1-left/REST.total)*100);
  rb.classList.toggle('go',REST.done);
  rb.querySelector('.fill').style.width=(REST.done?100:pct)+'%';
  rb.querySelector('.rt').textContent=REST.done?'Go':`${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}`;
  rb.querySelector('.rl').textContent=REST.done?'Rest done. Next set.':(REST.label||'Resting');
  rb.style.setProperty('--c',exColour());
}

/* ---------- small helpers ---------- */
function ringSVG(pct,color,size){const r=40,c=2*Math.PI*r,p=Math.max(0,Math.min(1,pct));
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${r}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="11"/><circle cx="50" cy="50" r="${r}" fill="none" stroke="${color}" stroke-width="11" stroke-linecap="round" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c*(1-p)).toFixed(1)}" style="transition:stroke-dashoffset .9s cubic-bezier(.2,.8,.2,1)"/></svg>`;}
const LB_PER_KG=2.2046226218;
function isLb(){return ((typeof OB!=='undefined'&&OB&&OB.unit)||(D&&D.prefs&&D.prefs.unit))==='lb';}
function U(){return isLb()?'lb':'kg';}
function toU(v){return isLb()?v*LB_PER_KG:+v;}
function fromU(v){return isLb()?Math.round(v/LB_PER_KG*1000)/1000:+v;}
function inU(v){if(v===''||v==null||isNaN(+v))return '';const n=toU(+v);return String(isLb()?Math.round(n*10)/10:Math.round(n*100)/100);}
function kg(v){if(v===''||v==null||isNaN(+v))return '';const n=toU(+v);return (isLb()?Math.round(n*10)/10:Math.round(n*100)/100).toLocaleString('en-GB');}
function kgn(v){return Math.round(toU(+v||0)).toLocaleString('en-GB');}
function plural(n,w,p){return `${n} ${n===1?w:(p||w+'s')}`;}
function greeting(){const h=(typeof nowHour==='function')?nowHour():new Date().getHours();return h<5?'Hey':h<12?'Morning':h<18?'Afternoon':'Evening';}
/* live = started in this app, not finished, and touched in the last 4 hours. Sessions logged before
   v19 have no start time, so they count as done rather than showing as "in progress" forever. */
function sessionLive(d){const w=D&&D.workouts&&D.workouts[d||cur];if(!w||!isTrainingType(w.type)||w.end||w.back||!(w.exercises||[]).length)return false;
  if(!w.start)return !sessionHasWork(d||cur);const lastT=Math.max(w.start,...w.exercises.flatMap(e=>(e.sets||[]).map(s=>s.t||0)));return Date.now()-lastT<4*3600e3;}
function sessionActive(){return sessionLive(cur);}
