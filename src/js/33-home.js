/* =====================================================================
   Today, the way the user wants it: which sections and tiles show, in
   what order, plus a one-tap Minimal mode. Stored in prefs.home.
   ===================================================================== */
const HOME_CARDS=[['train','Training','Your next session'],['ready','This week','Your week and which muscles are fresh'],['left',"What's left",'What is still open today'],['tiles','Log tiles','The tiles you pick below'],['focus','Focus lifts','Your starred lifts and their ranks'],['journal','Journal','A few lines about the day'],['year','Year in dots','Every day this year at a glance']];
const HOME_TILES=[['sleep','Sleep',''],['food','Food',''],['steps','Steps',''],['study','Study','Modules, focus timer, deadlines'],['reading','Reading','Books and pages'],['creatine','Creatine','A daily tick']];
const HOME_KEYS=new Set([...HOME_CARDS,...HOME_TILES].map(x=>x[0])),HOME_MIN=new Set(['train','tiles','sleep','food']);
function homeDefault(){const off={study:1,creatine:1,year:1,focus:1};if(!((D&&D.shelf)||[]).length)off.reading=1;return {c:HOME_CARDS.map(x=>x[0]),t:HOME_TILES.map(x=>x[0]),off};}
function homeAll(){return {c:HOME_CARDS.map(x=>x[0]),t:HOME_TILES.map(x=>x[0]),off:{year:1}};}
function homeCfg(){return HOME_TMP||memo('homeCfg',()=>{const h=(D.prefs||{}).home,d=homeDefault();if(!h||typeof h!=='object')return d;
  const fix=(arr,all)=>{const a=(Array.isArray(arr)?arr:[]).filter(k=>all.includes(k));all.forEach(k=>{if(!a.includes(k))a.push(k);});return a;};
  const off=Object.assign({},h.off||{});if(!(Array.isArray(h.c)&&h.c.includes('year')))off.year=1;if(!(Array.isArray(h.c)&&h.c.includes('focus')))off.focus=1;return {c:fix(h.c,d.c),t:fix(h.t,d.t),off};});}
function homeOn(k){if(!k||!HOME_KEYS.has(k))return true;if(P().homeMin)return HOME_MIN.has(k);return !homeCfg().off[k];}
function homeSet(h){D.prefs=Object.assign({},D.prefs||{},{home:h});quietSave();refresh();}
function homeToggle(k){const h=homeCfg();homeSay(k,h.off[k]?`${homeName(k)} is on Today`:`${homeName(k)} is hidden`);homeToggle2(k);}
function homeToggle2(k){const h=homeCfg(),off=Object.assign({},h.off);if(off[k])delete off[k];else off[k]=1;homeSet({c:h.c,t:h.t,off});}
function homeMove(list,k,n){const h=homeCfg(),a=h[list].slice(),i=a.indexOf(k),j=i+n;if(i<0||j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];homeSet({c:list==='c'?a:h.c,t:list==='t'?a:h.t,off:h.off});}
function homeMinSet(on){homeSay('tiles',on?'Minimal: just training, sleep and food':'Back to your own layout');D.prefs=Object.assign({},D.prefs||{},{homeMin:!!on});quietSave();refresh();}
function homeWeight(on){homeSay('train',on?'Weight chart is on Today':'Weight chart is hidden');D.prefs=Object.assign({},D.prefs||{},{weightHome:!!on});quietSave();refresh();}
function homeEmpty(order){return order.length?'':`<section class="card">${emptyState('page','Today is empty','Every section is switched off. Turn on the ones you want.','Customise Today','openHome()')}</section>`;}
function openHome(){drOpen(1,'home');}
function homeRow(list,def){const [k,l,sub]=def,on=!homeCfg().off[k];
  return `<div class="li hrow${on?'':' offr'}" data-k="h-${k}" data-hk="${k}"><button class="hgrip" data-list="${list}" aria-label="Move ${l}. Drag, or use the arrow keys">${ic('grip')}</button><span class="lt"><b>${l}</b>${sub?`<span>${sub}</span>`:''}</span>
    ${tglBtn(on,`homeToggle('${k}')`,'Show '+l)}</div>`;}
/* ---------- a small live copy of Today that follows every change ---------- */
let PV=false,HOME_TMP=null,HP=null;
function homePvInner(){PV=true;let h='';const t=tab;try{h=vToday();}catch(e){}PV=false;return h.replace(/ id="[^"]*"/g,'').replace(/ data-k="/g,' data-pk="').replace(/ on[a-z]+="[^"]*"/g,'').replace(/ for="[^"]*"/g,'');}
function homePv(){return `<div class="pv"><div class="pv-f" aria-hidden="true"><div class="pv-w" id="pvw" inert><div class="pv-in">${homePvInner()}</div></div></div><p class="pv-c" role="status">${HP&&HP.msg?esc(HP.msg):'Your Today, live. Try a switch.'}</p></div>`;}
function homeSay(k,msg){HP={k:HOME_TILES.some(t=>t[0]===k)?'tiles':k,msg,at:Date.now()};}
function homeName(k){const x=[...HOME_CARDS,...HOME_TILES].find(y=>y[0]===k);return x?x[1]:'';}
/* bring the part that changed into view and let it glow */
function homePvShow(){const w=document.getElementById('pvw');if(!w||!HP||HP.done)return;HP.done=true;const el=w.querySelector(`[data-sec="${HP.k}"]`);
  if(el&&!el.offsetHeight){const c=document.querySelector('.pv-c');HP.msg=`${homeName(HP.k)} is on, and shows once it has something in it`;if(c)c.textContent=HP.msg;}
  if(!el||!el.offsetHeight){w.animate&&!REDUCED&&w.animate([{opacity:.55},{opacity:1}],{duration:260});return;}
  w.scrollTo({top:Math.max(0,w.scrollTop+el.getBoundingClientRect().top-w.getBoundingClientRect().top-w.clientHeight/3),behavior:REDUCED?'auto':'smooth'});
  if(!REDUCED&&el.animate)el.animate([{opacity:.2,transform:'scale(.94)',outline:'6px solid var(--papaya)'},{opacity:1,transform:'none',outline:'6px solid transparent'}],{duration:700,easing:'cubic-bezier(.32,.72,0,1)'});}
/* drag to reorder */
(function(){let G=null;const rows=()=>[...G.row.parentNode.querySelectorAll('.hrow')];
  const paint=y=>{const d=y-G.y;G.row.style.transform=`translateY(${d}px) scale(1.02)`;const h=G.h,to=Math.max(0,Math.min(G.n-1,G.i+Math.round(d/h)));if(to===G.to)return;G.to=to;
    G.rs.forEach((r,j)=>{if(r===G.row)return;r.style.transform=j>G.i&&j<=to?`translateY(${-h}px)`:j<G.i&&j>=to?`translateY(${h}px)`:'';});
    const c=homeCfg(),o=G.keys.slice();o.splice(to,0,o.splice(G.i,1)[0]);HOME_TMP={c:G.list==='c'?o:c.c,t:G.list==='t'?o:c.t,off:c.off};G.o=o;const pin=document.querySelector('#pvw .pv-in');if(pin){const t=document.createElement('div');t.innerHTML=homePvInner();morphChildren(pin,t);}try{navigator.vibrate&&navigator.vibrate(8);}catch(e){}};
  document.addEventListener('pointerdown',e=>{const g=e.target.closest&&e.target.closest('.hgrip');if(!g||G)return;e.preventDefault();const row=g.closest('.hrow');G={row,list:g.dataset.list,y:e.clientY,id:e.pointerId};G.rs=rows();G.i=G.to=G.rs.indexOf(row);G.n=G.rs.length;G.h=row.getBoundingClientRect().height;G.keys=G.rs.map(r=>r.dataset.hk);row.classList.add('drag');G.rs.forEach(r=>{if(r!==row)r.classList.add('slide');});try{g.setPointerCapture(e.pointerId);}catch(x){}});
  document.addEventListener('pointermove',e=>{if(G&&e.pointerId===G.id){e.preventDefault();paint(e.clientY);}},{passive:false});
  const end=e=>{if(!G||e.pointerId!==G.id)return;const g=G;G=null;HOME_TMP=null;g.rs.forEach(r=>{r.style.transform='';r.classList.remove('drag','slide');});
    if(g.o&&g.to!==g.i){const c=homeCfg(),k=g.keys[g.i];homeSay(k,`${homeName(k)} moved ${g.to<g.i?'up':'down'}`);homeSet({c:g.list==='c'?g.o:c.c,t:g.list==='t'?g.o:c.t,off:c.off});}else if(g.o)renderDrawer();};
  document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);
  document.addEventListener('keydown',e=>{const g=e.target.closest&&e.target.closest('.hgrip');if(!g||!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const k=g.closest('.hrow').dataset.hk;homeSay(k,`${homeName(k)} moved ${e.key==='ArrowUp'?'up':'down'}`);homeMove(g.dataset.list,k,e.key==='ArrowUp'?-1:1);});
})();

/* ---------- sleep: a short explainer the first few times the sleep sheet is opened ---------- */
let SLT=false;
function sleepTipSeen(){const n=+(P().sleepTip||0);SLT=n<3;if(SLT){D.prefs=Object.assign({},D.prefs||{},{sleepTip:n+1});quietSave();}}
function sleepTipOff(){SLT=false;D.prefs=Object.assign({},D.prefs||{},{sleepTip:3});quietSave();renderSheet();}
function sleepTip(){if(!SLT)return '';return `<div class="tipcard" role="note"><b>Roughly is fine</b>
  <p>Log roughly when you went to bed and woke up. It doesn't need to be exact.</p>
  <button class="btn sm" onclick="sleepTipOff()">Got it</button></div>`;}
