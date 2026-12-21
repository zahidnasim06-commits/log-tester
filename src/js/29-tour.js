/* =====================================================================
   Boot.
   ===================================================================== */
function tickElapsed(){const el=document.getElementById('elapsed');if(!el||tab!=='train')return;const w=D&&D.workouts&&D.workouts[cur];if(!w||!w.start||w.end)return;
  const mins=Math.max(1,Math.round((Date.now()-w.start)/60000)),txt=mins+' min · ';if(el.textContent!==txt)el.textContent=txt;}
setInterval(tickElapsed,20000);

/* =====================================================================
   First-open tour, setup and feedback. The tour switches to the real tab
   behind it and rings the real button it is talking about.
   ===================================================================== */
const TOUR=[
  {tab:'today',hi:null,t:'Welcome to Log.',p:'One place for training, sleep, food and study. About a minute a day.',
   rows:[['grid','Four tabs along the bottom','Today, Train, Progress, History'],['gear','Settings','The gear, top left of Today'],['check','Nothing to set up first','Log one thing and the rest fills in']]},
  {tab:'today',hi:'tab0',t:'Today: log the day',p:'Everything for today, on one screen.',
   rows:[['today','Tiles','Sleep, food and steps to start with. Tap a tile to add it.'],
     ['body','Top of the page','Which muscles are fresh, and your sessions this week'],['calendar','Missed a day?','One card offers to fill in the last empty day. Dismiss it if you don\'t care.']]},
  {tab:'train',hi:'tab1',t:'Train: log a workout',p:'Set your plan once, tap Start, then log sets as you go.',
   rows:[['edit','Your plan','Answer a few questions and get one made for you, or build your own.'],['check','Log a set','Tap the tick, or swipe the row right. Swipe left to edit it.'],['grid','Number pad','Tap a weight or rep number to type it exactly'],
     ['up','Colours','Green beat last session, yellow matched it, red is below'],['trophy','Finish','Tap Finish at the bottom for the summary and any PBs']]},
  {tab:'progress',hi:'tab2',t:'Progress: see the trend',p:'Fills in after a few sessions.',
   rows:[['body','Body map','Which muscles you have trained lately. Tap one for detail.'],['trends','Charts','Each dot is a session. A line going up means stronger.'],
     ['goal','Forecasts','Where a lift is heading if the trend holds']]},
  {tab:'history',hi:'tab3',t:'History: any day, editable',p:'A calendar of everything you logged.',
   rows:[['calendar','Dots','Coloured by type. A dashed day has nothing logged.'],['edit','Tap a day','Opens its day page. Change anything, however old. Fill a missed day or add a workout after the fact.'],
     ['bed','Rest and sick days','Mark them on the day page. They never break a streak.'],['search','Search','The magnifier, top right.']]},
  {tab:'today',hi:'gear',t:'Make it yours',p:'Settings is the gear, top left of Today.',
   rows:[['grid','Customise Today','In Settings. Pick the sections and tiles you want, or go Minimal.'],['gear','Settings','Your goals, your plan, what shows on Today, and Save my data'],
     ['spark','How to use Log.','In Settings. Replays this tour.'],['copy','Send feedback','In Settings. Copies a note you can paste to whoever sent you this.']]},
  {tab:'today',hi:null,t:'Streaks and privacy',p:'Three things worth knowing.',
   rows:[['flame','Streaks are forgiving','A streak only breaks after a full extra day with nothing logged. Days you fill in later count in full.'],
     ['scale','Body weight stays hidden','Off Today unless you ask for the weight chart. Never on share cards or exports unless you tick the box.'],
     ['x','This device only','Nothing is uploaded. Clearing the browser\'s site data deletes it. Save my data in Settings makes a backup file.']]}
];
let TS=null;
function tourSeen(){try{return localStorage.getItem(KEY+':tour')==='1';}catch(e){return false;}}
function tourMaybe(){if(!tourSeen())tourStart(true);}
function tourStart(first){if(SH)closeSheet(true);TS={i:0,first:!!first};tourPaint();}
function tourEnd(){try{localStorage.setItem(KEY+':tour','1');}catch(e){}TS=null;document.getElementById('tourRoot').innerHTML='';if(tab!=='today')T('today');}
function tourGo(n){if(!TS)return;TS.i=Math.max(0,TS.i+n);if(TS.i>TOUR.length+(TS.first&&!planDays().length?1:0)){tourEnd();return;}tourPaint();}

function tourRing(hi){const r=document.getElementById('tourRing');if(!r)return;let el=null;
  if(hi&&hi.startsWith('tab'))el=document.querySelectorAll('nav.tabs button')[+hi.slice(3)];else if(hi==='gear')el=document.querySelector('[aria-label="Settings"]');
  if(!el){r.className='off';return;}const b=el.getBoundingClientRect(),p=5;r.className='';
  r.style.cssText=`left:${b.left-p}px;top:${b.top-p}px;width:${b.width+2*p}px;height:${b.height+2*p}px`;}
function tourPaint(){const root=document.getElementById('tourRoot');if(!root||!TS)return;const n=TOUR.length,i=TS.i;let body,foot,hi=null;
  const dots=`<div class="tdots" aria-hidden="true">${Array.from({length:n+1+(TS.first&&!planDays().length?1:0)},(x,k)=>`<i class="${k===i?'on':''}"></i>`).join('')}</div>`;
  if(i<n){const s=TOUR[i];hi=s.hi;if(tab!==s.tab)T(s.tab);window.scrollTo(0,0);
    body=`<h2>${s.t}</h2><p class="tlead">${s.p}</p><div class="trows">${s.rows.map(r=>`<div class="trow"><span class="qi">${ic(r[0])}</span><span><b>${r[1]}</b><em>${r[2]}</em></span></div>`).join('')}</div>`;
    foot=`${i?`<button class="btn" onclick="tourGo(-1)">Back</button>`:`<button class="btn" onclick="tourEnd()">Skip tour</button>`}<button class="btn pri" onclick="tourGo(1)">Next</button>`;}
  else if(i>n){const li=(c,icn,t,s,fn)=>`<button class="li" style="--c:${c}" onclick="${fn}"><span class="qi">${ic(icn)}</span><span class="lt"><b>${t}</b><span>${s}</span></span>${ic('right','chev')}</button>`;
    body=`<h2>Where do you want to start?</h2><p class="tlead">All of these are in the app later too.</p><div class="list" style="margin-top:8px">
      ${li('var(--papaya)','spark','Make a plan for me','A few quick questions','tourEnd();genOpen()')}
      ${li('var(--blue)','edit','Build my own plan','Pick a template or start blank','tourEnd();openPlan()')}
      ${li('var(--green)','download','Bring my history over','From Strong, Hevy or a spreadsheet','tourEnd();openImport()')}</div>`;
    foot=`<button class="btn" onclick="tourGo(-1)">Back</button><button class="btn pri" onclick="tourEnd()">Look around</button>`;}
  else{if(tab!=='today')T('today');body=`<h2>Put it on your home screen</h2><p class="tlead">It then opens full screen, like an app.</p>
      <div class="trows"><div class="trow"><span class="qi">${ic('share')}</span><span><b>iPhone (Safari)</b><em>Tap Share, then Add to Home Screen.</em></span></div>
      <div class="trow"><span class="qi">${ic('grid')}</span><span><b>Android (Chrome)</b><em>Tap the ⋮ menu, then Add to Home screen.</em></span></div></div>
      <p class="tlead" style="margin-top:12px">Always open it the same way. Safari, Chrome and the home screen icon each keep their own separate data.</p>`;
    foot=`<button class="btn" onclick="tourGo(-1)">Back</button><button class="btn pri" onclick="${TS.first&&!planDays().length?'tourGo(1)':'tourEnd()'}">${TS.first&&!planDays().length?'Next':'Start logging'}</button>`;}
  root.innerHTML=`<div class="tour${hi?'':' dim'}" role="dialog" aria-modal="true" aria-label="How to use Log."><div id="tourRing" class="off"></div>
    <div class="tcard${hi==='gear'?' low':''}"><div class="thead">${dots}${i<n&&i?`<button class="btn tskip" onclick="tourEnd()">Skip</button>`:''}</div><div class="tbody">${body}</div><div class="tfoot">${foot}</div></div></div>`;
  tourRing(hi);}
window.addEventListener('resize',()=>{if(TS&&TS.i<TOUR.length)tourRing(TOUR[TS.i].hi);});

function sendFeedback(){const w=window.innerWidth,h=window.innerHeight,dpr=Math.round((window.devicePixelRatio||1)*10)/10;
  const app=(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||navigator.standalone?'home screen app':'browser tab';
  const scr=(TABS.find(t=>t[0]===tab)||[0,0,tab])[2]+(tab==='history'&&HDAY?' > day page':'')+(SH?' > Settings':'');
  const ua=navigator.userAgent||'',br=/CriOS|Chrome/.test(ua)&&!/Edg/.test(ua)?'Chrome':/Firefox|FxiOS/.test(ua)?'Firefox':/Safari/.test(ua)?'Safari':'Other',os=/iPhone|iPad/.test(ua)?'iOS':/Android/.test(ua)?'Android':/Mac/.test(ua)?'Mac':/Windows/.test(ua)?'Windows':'Other';
  const note=`Log. feedback\nVersion: ${APP_V}\nScreen: ${scr}\nDevice: ${w} x ${h} at ${dpr}x, ${os} ${br}, ${app}\n\nWhat I was doing:\n\nWhat went wrong or felt off:\n`;
  const done=()=>toast('Feedback note copied','Paste it into a message and add what happened.','good');
  const old=()=>{try{const ta=document.createElement('textarea');ta.value=note;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;top:0;left:0;opacity:0';document.body.appendChild(ta);ta.select();ta.setSelectionRange(0,note.length);const ok=document.execCommand('copy');ta.remove();if(ok)done();else throw 0;}
    catch(e){openSheet(()=>({title:'Copy this note',body:`<textarea class="inp" style="min-height:200px;font-size:14px" readonly onclick="this.select()">${esc(note)}</textarea>`,foot:DONE_FOOT}));}};
  try{if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(note).then(done,old);else old();}catch(e){old();}}
