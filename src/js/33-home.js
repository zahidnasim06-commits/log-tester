/* =====================================================================
   Today, the way the user wants it: which sections and tiles show, in
   what order, plus a one-tap Minimal mode. Stored in prefs.home.
   ===================================================================== */
const HOME_CARDS=[['train','Training','Your next session'],['ready','This week','Your week and which muscles are fresh'],['left',"What's left",'What is still open today'],['tiles','Log tiles','The tiles you pick below'],['focus','Focus lifts','Your starred lifts and their ranks'],['journal','Journal','A few lines about the day'],['year','Year in dots','Every day this year at a glance']];
const HOME_TILES=[['sleep','Sleep',''],['food','Food',''],['steps','Steps',''],['study','Study','Modules, focus timer, deadlines'],['reading','Reading','Books and pages'],['creatine','Creatine','A daily tick']];
const HOME_KEYS=new Set([...HOME_CARDS,...HOME_TILES].map(x=>x[0])),HOME_MIN=new Set(['train','tiles','sleep','food']);
function homeDefault(){const off={study:1,creatine:1,year:1,focus:1};if(!((D&&D.shelf)||[]).length)off.reading=1;return {c:HOME_CARDS.map(x=>x[0]),t:HOME_TILES.map(x=>x[0]),off};}
function homeAll(){return {c:HOME_CARDS.map(x=>x[0]),t:HOME_TILES.map(x=>x[0]),off:{year:1}};}
function homeCfg(){return memo('homeCfg',()=>{const h=(D.prefs||{}).home,d=homeDefault();if(!h||typeof h!=='object')return d;
  const fix=(arr,all)=>{const a=(Array.isArray(arr)?arr:[]).filter(k=>all.includes(k));all.forEach(k=>{if(!a.includes(k))a.push(k);});return a;};
  const off=Object.assign({},h.off||{});if(!(Array.isArray(h.c)&&h.c.includes('year')))off.year=1;if(!(Array.isArray(h.c)&&h.c.includes('focus')))off.focus=1;return {c:fix(h.c,d.c),t:fix(h.t,d.t),off};});}
function homeOn(k){if(!k||!HOME_KEYS.has(k))return true;if(P().homeMin)return HOME_MIN.has(k);return !homeCfg().off[k];}
function homeSet(h){D.prefs=Object.assign({},D.prefs||{},{home:h});quietSave();refresh();}
function homeToggle(k){const h=homeCfg(),off=Object.assign({},h.off);if(off[k])delete off[k];else off[k]=1;homeSet({c:h.c,t:h.t,off});}
function homeMove(list,k,n){const h=homeCfg(),a=h[list].slice(),i=a.indexOf(k),j=i+n;if(i<0||j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];homeSet({c:list==='c'?a:h.c,t:list==='t'?a:h.t,off:h.off});}
function homeMinSet(on){D.prefs=Object.assign({},D.prefs||{},{homeMin:!!on});quietSave();refresh();}
function homeWeight(on){D.prefs=Object.assign({},D.prefs||{},{weightHome:!!on});quietSave();refresh();}
function homeEmpty(order){return order.length?'':`<section class="card">${emptyState('page','Today is empty','Every section is switched off. Turn on the ones you want.','Customise Today','openHome()')}</section>`;}
function openHome(){if(SH)swapSheet(sheetHome,{noFocus:true});else openSheet(sheetHome,{noFocus:true});}
function homeRow(list,def,i,n){const [k,l,sub]=def,on=!homeCfg().off[k];
  return `<div class="li hrow" data-k="h-${k}"><span class="lt"><b>${l}</b>${sub?`<span>${sub}</span>`:''}</span>
    <button class="iconbtn pib" ${i===0?'disabled':''} onclick="homeMove('${list}','${k}',-1)" aria-label="Move ${l} up">${ic('left','rot90')}</button>
    <button class="iconbtn pib" ${i===n-1?'disabled':''} onclick="homeMove('${list}','${k}',1)" aria-label="Move ${l} down">${ic('right','rot90')}</button>
    ${tglBtn(on,`homeToggle('${k}')`,'Show '+l)}</div>`;}
function sheetHome(){const h=homeCfg(),min=!!P().homeMin,cards=h.c.map(k=>HOME_CARDS.find(x=>x[0]===k)),tiles=h.t.map(k=>HOME_TILES.find(x=>x[0]===k));
  return {title:'Customise Today',noFocus:true,body:`<p class="muted" style="margin-top:0">Pick what shows on your main screen and in what order. Anything switched off stays off Today completely.</p>
    <div class="card tight"><div class="list">${optRow('Minimal','Only training, sleep and food. One tap, and your choices below are kept.',tglBtn(min,`homeMinSet(${!min})`,'Minimal'))}</div></div>
    <div class="${min?'hdim':''}"><div class="lab" style="margin-top:18px">Sections</div><div class="card tight" style="margin-top:8px"><div class="list">${cards.map((d,i)=>homeRow('c',d,i,cards.length)).join('')}</div></div>
    <div class="lab" style="margin-top:18px">Tiles</div><div class="card tight" style="margin-top:8px"><div class="list">${tiles.map((d,i)=>homeRow('t',d,i,tiles.length)).join('')}</div></div></div>
    ${min?'<p class="muted small">Minimal is on, so these are paused. Switch it off to use them.</p>':''}
    <div class="lab" style="margin-top:18px">Weight</div><div class="card tight" style="margin-top:8px"><div class="list">${optRow('Weight chart','Shows how far you have moved, not the number. Off keeps weight completely out of sight.',tglBtn(P().weightHome,`homeWeight(${!P().weightHome})`,'Weight chart on Today'))}</div></div>`,
    foot:`<button class="btn pri" onclick="closeSheet()">Done</button>`};}

/* ---------- sleep: a short explainer the first few times the sleep sheet is opened ---------- */
let SLT=false;
function sleepTipSeen(){const n=+(P().sleepTip||0);SLT=n<3;if(SLT){D.prefs=Object.assign({},D.prefs||{},{sleepTip:n+1});quietSave();}}
function sleepTipOff(){SLT=false;D.prefs=Object.assign({},D.prefs||{},{sleepTip:3});quietSave();renderSheet();}
function sleepTip(){if(!SLT)return '';return `<div class="tipcard" role="note"><b>Roughly is fine</b>
  <p>Log roughly when you went to bed and woke up. It doesn't need to be exact.</p>
  <button class="btn sm" onclick="sleepTipOff()">Got it</button></div>`;}
