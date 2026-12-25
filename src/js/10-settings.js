/* =====================================================================
   Settings: one sheet, plain words, big switches.
   ===================================================================== */
function optRow(title,sub,ctl){return `<div class="li" style="min-height:64px"><span class="lt"><b>${title}</b>${sub?`<span>${sub}</span>`:''}</span>${ctl}</div>`;}
function tglBtn(on,fn,label){return `<button class="tgl${on?' on':''}" role="switch" aria-checked="${!!on}" aria-label="${esc(label)}" onclick="${fn}"></button>`;}
/* =====================================================================
   Settings drawer: slides in from the left like iPhone Settings.
   Opens at half width (icon + short name per group); drag further or tap a
   group for full screen, where each group opens as a page from the right.
   Snap points: closed, half, full. Flick to change, swipe left or tap the
   dim area to close.
   ===================================================================== */
const DR_GROUPS=[
  {k:'goals',m:'Goals',n:'Your goals',s:'Calories, protein, steps and phase',c:'#2FB457',i:'target'},
  {k:'plan',m:'Plan',n:'Training plan',s:'Days, exercises and weekly target',c:'#F4F4F2',i:'dumbbell'},
  {k:'units',m:'Units',n:'Units',s:'Kilograms or pounds',c:'#3C82E8',i:'scale'},
  {k:'home',m:'Today',n:'Customise Today',s:'What shows on your main screen',c:'#8B9BB4',i:'grid'},
  {k:'look',m:'Look',n:'Look',s:'Colour and background',c:'#A45CFF',i:'eye'},
  {k:'rest',m:'Rest timer',n:'Rest timer',s:'Timer, sound and screen',c:'#E0384B',i:'timer'},
  {k:'data',m:'Data',n:'Your data',s:'Save, restore and export',c:'#2FB457',i:'download'},
  {k:'about',m:'About',n:'About',s:'Version, tour and feedback',c:'#7E7E79',i:'info'}];
let DR=null;
function openSettings(section){const map={goals:'goals',data:'data',week:'plan'};if(section&&map[section]){drOpen(1,map[section]);return;}drOpen(.5,null);}
function drOpen(w,page){if(SH)closeSheet(true);DR={w:0,page:page||null,anim:true};renderDrawer();
  requestAnimationFrame(()=>requestAnimationFrame(()=>{if(DR){DR.w=w;drApply(true);}}));}
function drClose(){if(!DR)return;DR.w=0;drApply(true);const root=document.getElementById('drawerRoot');setTimeout(()=>{if(DR&&DR.w===0){DR=null;if(root)root.innerHTML='';}},REDUCED?0:260);}
function drFull(page){if(!DR)return;DR.page=page||null;DR.w=1;renderDrawer();drApply(true);}
function drPage(page){if(!DR)return;DR.page=page;renderDrawer();const pg=document.querySelector('#drawerRoot .dr-sub');if(pg){pg.scrollTop=0;}}
function drBack(){if(!DR)return;DR.page=null;renderDrawer();}
function drApply(anim){const root=document.getElementById('drawerRoot'),wrap=root&&root.querySelector('.dr-wrap');if(!wrap||!DR)return;
  wrap.classList.toggle('anim',!!anim&&!REDUCED);wrap.style.setProperty('--w',DR.w);
  wrap.classList.toggle('full',DR.w>.72);wrap.classList.toggle('open',DR.w>0);}
function drRow(g){return `<button class="dr-row" onclick="drPage('${g.k}')"><span class="dr-ic" style="background:${g.c}">${ic(g.i)}</span><span class="dr-rt"><b>${g.n}</b><span>${g.s}</span></span>${ic('right','chev')}</button>`;}
function drCell(title,sub,ctl,tag){return `<div class="dr-cell"><span class="dr-rt"><b>${title}</b>${sub?`<span>${sub}</span>`:''}</span>${ctl||''}</div>`;}
function drLink(title,sub,fn,icn){return `<button class="dr-cell lnkc" onclick="${fn}"><span class="dr-rt"><b>${title}</b>${sub?`<span>${sub}</span>`:''}</span>${ic(icn||'right','chev')}</button>`;}
function drGroup(head,body,foot){return `${head?`<div class="dr-gh">${head}</div>`:''}<div class="dr-grp">${body}</div>${foot?`<p class="dr-gf">${foot}</p>`:''}`;}
function drBody(k){const p=P();
  if(k==='look')return lookPage();
  if(k==='goals')return targetsPage();
  if(k==='plan'){const rts=Object.keys(D.templates||{});
    return drGroup('',(planDays().length?drLink('My plans',`${esc(planName(D.plan))} in use${savedPlans().length?' · '+savedPlans().length+' more':''}`,"openPlans()"):'')+drLink(planDays().length?'Edit this plan':'Build a plan',planDays().length?esc(planDays().map(x=>x.name).join(' · ')):'Not built yet',"drClose();openPlan()"))+
    drGroup('Training days a week',`<div class="dr-pad"><div class="chiprow">${[2,3,4,5,6].map(n=>`<button class="chip${p.weeklyTarget===n?' on':''}" style="min-width:48px;justify-content:center" onclick="setPref('weeklyTarget',${n})" aria-pressed="${p.weeklyTarget===n}">${n}</button>`).join('')}</div></div>`+
      drCell('Lighter weeks during exams','Target drops to 2 in the week before an exam deadline.',tglBtn(p.examMode!=='off',`setPref('examMode','${p.examMode!=='off'?'off':'auto'}')`,'Lighter weeks during exams')))+
    drGroup('Saved routines',rts.length?rts.map(n=>`<div class="dr-cell"><span class="dr-rt"><b>${esc(n)}</b><span>${plural((D.templates[n]||[]).length,'exercise')}</span></span><button class="iconbtn flat" onclick="delRoutine('${esc(n).replace(/'/g,"\\'")}')" aria-label="Delete routine ${esc(n)}">${ic('trash')}</button></div>`).join(''):drCell('None yet','During a session, open the menu and choose Save as routine.'));}
  if(k==='units')return drGroup('Weight unit',[['kg','Kilograms (kg)'],['lb','Pounds (lb)']].map(([u,l])=>`<button class="dr-cell lnkc" onclick="setPref('unit','${u}')" aria-pressed="${(p.unit||'kg')===u}"><span class="dr-rt"><b>${l}</b></span>${(p.unit||'kg')===u?`<span class="dr-tick">${ic('check')}</span>`:''}</button>`).join(''),'For lifts and body weight. Changes what you see, not what is saved.')+
    drGroup('Barbell',`<div class="dr-pad"><div class="lab" style="margin:0">Bar weight</div><div class="chiprow">${[20,15].map(b=>`<button class="chip${barKgSetting()===b?' on':''}" aria-pressed="${barKgSetting()===b}" onclick="setPref('barKg',${b})">${isLb()?(b===20?'45 lb':'35 lb'):b+' kg'}</button>`).join('')}</div></div>`+
      drCell('My gym has 25 kg plates','Off: loads use 20 kg plates first, the way most gyms are set up.',tglBtn(!!p.plates25,`setPref('plates25',${!p.plates25})`,'My gym has 25 kg plates')),'Used for the barbell pictures and plate counts.')+
    `<p class="dr-gf">Food is in grams and kcal, height in cm.</p>`;
  if(k==='home'){const h=homeCfg(),min=!!p.homeMin,cards=h.c.map(x=>HOME_CARDS.find(y=>y[0]===x)).filter(Boolean),tiles=h.t.map(x=>HOME_TILES.find(y=>y[0]===x)).filter(Boolean);
    return homePv()+
    drGroup('',drCell('Minimal','Only training, sleep and food.',tglBtn(min,`homeMinSet(${!min})`,'Minimal')))+
    `<div class="${min?'hdim':''}">${drGroup('Sections',cards.map(d=>homeRow('c',d)).join(''),'Drag the dots to change the order.')}${drGroup('Tiles',tiles.map(d=>homeRow('t',d)).join(''))}</div>`+
    drGroup('Tabs',drCell('Food tab','Off: the Food circle on Today still opens it.',tglBtn(foodTab(),`setPref('foodTab',${!foodTab()})`,'Food tab')))+
    drGroup('Greeting',`<div class="dr-pad"><label class="sr-only" for="s-name">Your name, for the greeting</label><input id="s-name" class="inp" placeholder="Your name (optional)" value="${esc(p.name||'')}" maxlength="24" autocomplete="given-name" enterkeyhint="done" onchange="setPref('name',this.value.trim())"></div>`)+
    drGroup('Body weight',drCell('Hide body weight','Hidden until you tap it. Never on share cards or exports unless you tick the box.',tglBtn(p.hideWeight,`setPref('hideWeight',${!p.hideWeight});REVEAL=false`,'Hide body weight'))+
      drCell('Weight chart on Today','Shows how far you have moved, not the number.',tglBtn(p.weightHome,`homeWeight(${!p.weightHome})`,'Weight chart on Today')));}
  if(k==='rest'){const m=p.restMode||'auto';
    return drGroup('Rest timer',[['auto','Auto','Starts after you tick a set'],['off','Off','Never starts on its own']].map(([v,l,sub])=>`<button class="dr-cell lnkc" onclick="setPref('restMode','${v}')" aria-pressed="${m===v}"><span class="dr-rt"><b>${l}</b><span>${sub}</span></span>${m===v?`<span class="dr-tick">${ic('check')}</span>`:''}</button>`).join(''))+
    drGroup('',drCell('Sound at zero','A beep and a buzz when rest is up.',tglBtn(p.restSound,`setPref('restSound',${!p.restSound})`,'Rest timer sound'))+
      drCell('Keep screen on while training','Stops your phone locking mid-session.',tglBtn(p.keepAwake,`setPref('keepAwake',${!p.keepAwake});syncWake()`,'Keep screen on while training')));}
  if(k==='data')return drGroup('',`<div class="dr-pad"><button class="btn pri big block" onclick="saveData()">${ic('download')} Save my data</button>
      <label class="btn big block" style="margin-top:10px;cursor:pointer">${ic('upload')} Restore my data<input type="file" accept=".json,application/json,text/plain" class="sr-only" onchange="restorePick(this)"></label>
      <div id="exportOut" style="display:none;margin-top:10px"></div><div id="restoreOut" style="display:none;margin-top:10px"></div></div>`,
      `Everything is saved on this device only. ${backupLine()} The home screen app and Safari keep separate data, so this file is how you move between them.`)+
    drGroup('',drLink('Bring in your history','From MacroFactor, Strong, Hevy or a spreadsheet',"openImport()")+drLink('Restore last change','Undo any of your last 20 edits or deletes',"openChanges()")+drLink('Export to spreadsheet','CSV files for sets, workouts and days',"openExport()"))+impList();
  if(k==='about'){
    return drGroup('',drCell('Version',`<span class="num">${APP_V}</span>`)+drCell('Training days saved',`${trainedDays().length} on this device`))+
    drGroup('',drLink('How to use Log.','Replay the short tour',"drClose();tourStart()")+drLink('Send feedback','Copies a short note to paste into a message',"sendFeedback()",'copy'))+
    drGroup('Credits',`<p class="dr-pad dr-credit">Body diagram: react-native-body-highlighter (MIT). Barcode reader: zxing-wasm (MIT).</p><p class="dr-pad dr-credit">Scanned foods: <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>, available under the Open Database Licence.</p><p class="dr-pad dr-credit">Plain foods: McCance and Widdowson's Composition of Foods 2021, Public Health England. Contains public sector information licensed under the Open Government Licence v3.0.</p><p class="dr-pad dr-credit">Restaurant numbers come from each chain's published UK figures or a copy of them. Log. isn't linked to any of them.</p>`);}
  return '';}
function drHTML(){const g=DR.page?DR_GROUPS.find(x=>x.k===DR.page):null;
  return `<div class="dr-wrap" style="--w:${DR.w}"><div class="dr-dim" onclick="drClose()"></div>
  <aside class="dr" role="dialog" aria-modal="true" aria-label="Settings">
    <div class="dr-c" aria-hidden="${DR.w>.72}">
      <div class="dr-ch"><span class="dr-ttl">Settings</span></div>
      ${DR_GROUPS.map(x=>`<button class="dr-mini" onclick="drFull('${x.k}')"><span class="dr-ic" style="background:${x.c}">${ic(x.i)}</span><span>${x.m}</span></button>`).join('')}
    </div>
    <div class="dr-f${g?' sub':''}" aria-hidden="${DR.w<=.72}">
      <div class="dr-root"><div class="dr-fh"><h2>Settings</h2><button class="iconbtn flat" onclick="drClose()" aria-label="Close settings">${ic('x')}</button></div>
        <div class="dr-grp">${DR_GROUPS.slice(0,5).map(drRow).join('')}</div><div class="dr-grp">${DR_GROUPS.slice(5).map(drRow).join('')}</div></div>
      <div class="dr-sub">${g?`<div class="dr-fh"><button class="dr-back" onclick="drBack()" aria-label="Back to Settings">${ic('left')}<span>Settings</span></button><button class="iconbtn flat" onclick="drClose()" aria-label="Close settings">${ic('x')}</button></div>
        <h2 class="dr-st">${g.n}</h2>${drBody(g.k)}`:''}</div>
    </div>
  </aside></div>`;}
function renderDrawer(){const root=document.getElementById('drawerRoot');if(!root)return;if(!DR){root.innerHTML='';return;}
  const old=root.querySelector('.dr-wrap');
  if(!old){root.innerHTML=drHTML();wireDrawer();drApply(false);return;}
  const t=document.createElement('div');t.innerHTML=drHTML();morphChildren(old,t.firstElementChild);drApply(false);if(DR&&DR.page==='home')homePvShow();}
function wireDrawer(){const root=document.getElementById('drawerRoot'),dr=root.querySelector('.dr'),dim=root.querySelector('.dr-dim');
  let x0=null,y0=0,w0=0,lock=null,lx=0,lt=0,vx=0;const VW=()=>window.innerWidth||390;
  const down=e=>{if(e.target.closest('input,textarea,select,.ns-box,.tgl,.hgrip'))return;x0=e.clientX;y0=e.clientY;w0=DR.w;lock=null;lx=x0;lt=performance.now();vx=0;};
  const move=e=>{if(x0==null||!DR)return;const dx=e.clientX-x0,dy=e.clientY-y0;
    if(!lock){if(Math.abs(dx)<8&&Math.abs(dy)<8)return;lock=Math.abs(dx)>Math.abs(dy)?'x':'y';}
    if(lock!=='x')return;e.preventDefault();const now=performance.now();vx=(e.clientX-lx)/Math.max(1,now-lt);lx=e.clientX;lt=now;
    DR.w=Math.max(0,Math.min(1,w0+dx/VW()));drApply(false);};
  const up=()=>{if(x0==null||!DR)return;const was=lock;x0=null;lock=null;if(was!=='x')return;lockedClick=true;setTimeout(()=>{lockedClick=false;},60);
    let t;if(vx<-.45)t=w0>.75?.5:0;else if(vx>.45)t=1;else t=DR.w<.25?0:DR.w<.75?.5:1;
    if(t===0){drClose();return;}DR.w=t;if(t<1&&DR.page){DR.page=null;renderDrawer();}drApply(true);};
  [dr,dim].forEach(el=>{el.addEventListener('pointerdown',down);});
  window.addEventListener('pointermove',move,{passive:false});window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);
  root.addEventListener('click',e=>{if(lockedClick){e.stopPropagation();e.preventDefault();}},true);}
let lockedClick=false;
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&DR&&!SH){e.preventDefault();if(DR.page)drBack();else drClose();}});

function delRoutine(n){if(!D.templates||!D.templates[n])return;snapUndo('Routine');delete D.templates[n];save();refresh();}
