const KEY='log-tester-v1',APP_V='T2.26 (build 53)';
/* training days come from the user's own plan (D.plan). A session stores the id of its day and the name it had. */
/* T2.5 Plates: plan days take Olympic plate colours in order; a day can pick its own */
const PLATE_COLS=[['red','Red','#E0384B'],['blue','Blue','#3C82E8'],['yellow','Yellow','#F2C230'],['green','Green','#2FB457'],['white','White','#F4F4F2']];
const PLAN_COLS=PLATE_COLS.map(x=>x[2]);
function plateCol(k){const x=PLATE_COLS.find(c=>c[0]===k);return x?x[2]:null;}
function planDays(){return (D&&D.plan&&Array.isArray(D.plan.days))?D.plan.days:[];}
function planDay(id){const d=planDays().find(d=>d.id===id);if(d)return d;const a=id?anyDay(id):null;return a?a.d:null;}
function prettyType(t){if(t==='free')return 'Session';return String(t||'').replace(/^rt_/,'').split(/[-_]+/).filter(Boolean).map(x=>x[0].toUpperCase()+x.slice(1)).join(' & ');}
function typeNames(){return memo('typeNames',()=>{const m={};Object.keys(D.workouts).sort().forEach(d=>{const w=D.workouts[d];if(w&&w.type&&w.label)m[w.type]=w.label;});planDays().forEach(p=>{m[p.id]=p.name;});return m;});}
function tLabel(t,w){if(t==='rest')return 'Rest';if(t==='missed')return 'Missed';if(w&&w.label)return w.label;if(!t)return '';return typeNames()[t]||prettyType(t)||'Session';}
let D=null,cur=fmt(new Date()),tab='today',calM=new Date().getMonth(),calY=new Date().getFullYear();
let trMonth=fmt(new Date()).slice(0,7);
function fmt(d){const p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());}
function shift(s,n){const d=new Date(s+'T00:00:00');d.setDate(d.getDate()+n);return fmt(d);}
const DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const MONF=['January','February','March','April','May','June','July','August','September','October','November','December'];
function nice(s){const d=new Date(s+'T00:00:00');return{a:d.getDate()+' '+MON[d.getMonth()],b:DAYS[d.getDay()]+' '+d.getFullYear()};}
function tier(v){return v<40?'bad':v<70?'ok':'good';}
function tc(t){return t==='bad'?'var(--bad)':t==='ok'?'var(--ok)':'var(--good)';}
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');}
let _flushT=null;
let DATA_V=0;const _MEMO=new Map();
/* cache pure whole-log scans until the next edit (save) or reload (draw) */
function memo(k,fn){const m=_MEMO.get(k);if(m&&m.v===DATA_V&&m.d===D)return m.val;const val=fn();_MEMO.set(k,{v:DATA_V,d:D,val});return val;}
function save(){EXB.clear();DATA_V++;clearTimeout(_flushT);_flushT=setTimeout(_flush,250);histTouch();}
let LOADED=false;

function _fixShape(){
  if(!D.habits)D.habits={};
  if(!D.goals)D.goals={mode:null,start:null,target:null};
  if(!D.goals2)D.goals2={lift:null,target:null,note:''};
  if(!D.macroGoals)D.macroGoals={cal:null,protein:null,carb:null,fat:null,steps:null};
  else if(D.macroGoals.steps===undefined)D.macroGoals.steps=null;
  ['workouts','weight','study','books','hygiene','dailyScore','gymScore','journal','measurements','soreness','nutrition','steps','templates','sleepLog','prefs','ticks','sleepTimes','jprompts','restPrefs','marks'].forEach(k=>{if(!D[k]||typeof D[k]!=='object')D[k]={};});
  ['favorites','pausedWeeks','deadlines','meals','deload','deloadNo','shelf','plans'].forEach(k=>{if(!Array.isArray(D[k]))D[k]=[];});
  if(!Array.isArray(D.modules))D.modules=MOD_PRESETS.map(m=>Object.assign({target:240},m));
  if(D.warmupPct===undefined)D.warmupPct=null;
  if(!D.plan||typeof D.plan!=='object'||!Array.isArray(D.plan.days))D.plan={days:[],lo:10,hi:20};
  ['wu','exMuscle','body'].forEach(k=>{if(!D[k]||typeof D[k]!=='object'||Array.isArray(D[k]))D[k]={};});
}
async function load(){
  D={};_fixShape();
  const ok=_lsOK(),all=await _storeOpen(ok);if(!all){storeLost();return;}
  const usable=ok||BACK==='idb',newer=all.schema>SCHEMA&&!(BACK==='ls'&&all.schema===MOVED);
  Object.keys(all.meta).forEach(f=>{SAVED_META.set(f,all.meta[f]);_applyMeta(f,all.meta[f]);});
  Object.keys(all.days).forEach(d=>{SAVED_DAYS.set(d,all.days[d]);_applyDay(d,all.days[d]);});HIST_RAW=all.hist;
  /* changes the last visit didn't get to finish saving */
  const wal=_lsRead(KEY+':wal');let left=0;
  if(BACK==='idb'&&!newer&&wal.d&&wal.m){Object.keys(wal.d).forEach(d=>{if(!DATE_RE.test(d))return;PEND.d[d]=wal.d[d];_applyDay(d,wal.d[d]);if(wal.d[d]==null)SAVED_DAYS.delete(d);else SAVED_DAYS.set(d,wal.d[d]);left++;});
    Object.keys(wal.m).forEach(f=>{if(!f.startsWith('k_'))return;PEND.m[f]=wal.m[f];if(wal.m[f]==null){delete D[META_UNALIAS[f.slice(2)]||f.slice(2)];SAVED_META.delete(f);}else{_applyMeta(f,wal.m[f]);SAVED_META.set(f,wal.m[f]);}left++;});}
  LOADED=true;_fixShape();if(!D.since)D.since=todayStr();
  trMonth=defaultTrMonth();if(left){PEND_N++;_flush();}
  if(usable&&!newer&&all.schema<SCHEMA&&migrate(all.schema)){DATA_V++;_flush();}
  if(usable&&!newer&&t21Migrate()){DATA_V++;_flush();}
  histLoad();HIST_BASE=_snapshot();
  draw();lookApply();restRestore();swRegister();try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persisted().then(p=>{if(!p)navigator.storage.persist();}).catch(()=>{});}catch(e){}
  storeWarn(!usable?'off':newer?'newer':'');
  obMaybe();chFromHash();
}
function hasAny(d){return !!(D.weight[d]!==undefined||D.workouts[d]||(D.study[d]&&D.study[d].length)||(D.books[d]&&D.books[d].length)||(D.hygiene[d]&&(D.hygiene[d].shampoo||D.hygiene[d].conditioner))||D.gymScore[d]||D.journal[d]||(D.habits[d]&&(D.habits[d].gym==='y'||D.habits[d].gym==='n'))||(D.marks&&D.marks[d]));}
let ANIM=false;
const REDUCED=!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
function _key(n){return n.nodeType===1?(n.id||(n.dataset&&n.dataset.k)||''):'';}
function _same(a,b){return a.nodeType===b.nodeType&&(a.nodeType!==1||(a.tagName===b.tagName&&_key(a)===_key(b)));}
function morphNode(f,t){
  if(f.nodeType!==1){if(f.nodeValue!==t.nodeValue)f.nodeValue=t.nodeValue;return;}
  const fa=f.attributes,ta=t.attributes;
  for(let k=fa.length-1;k>=0;k--){const nm=fa[k].name;if(!t.hasAttribute(nm))f.removeAttribute(nm);}
  for(let k=0;k<ta.length;k++){const a=ta[k];if(f.getAttribute(a.name)!==a.value)f.setAttribute(a.name,a.value);}
  if(t.hasAttribute('data-keep')&&f.firstChild)return;
  const tag=f.tagName;
  if(tag==='INPUT'){if(document.activeElement!==f){if(f.type==='checkbox'||f.type==='radio')f.checked=t.hasAttribute('checked');else if(f.type!=='file'&&f.value!==t.value)f.value=t.value;}return;}
  if(tag==='TEXTAREA'){if(document.activeElement!==f&&f.value!==t.value)f.value=t.value;return;}
  morphChildren(f,t);
  if(tag==='SELECT'&&document.activeElement!==f){const sel=t.querySelector('option[selected]');f.value=sel?sel.value:(f.options[0]?f.options[0].value:'');}
}
function morphChildren(f,t){
  let a=f.firstChild,b=t.firstChild;
  while(b){
    const bn=b.nextSibling;
    if(!a){f.appendChild(b);b=bn;continue;}
    if(_same(a,b)){morphNode(a,b);a=a.nextSibling;b=bn;continue;}
    const kb=_key(b);
    if(kb){let s=a.nextSibling;while(s&&!_same(s,b))s=s.nextSibling;
      if(s){while(a!==s){const an=a.nextSibling;f.removeChild(a);a=an;}morphNode(a,b);a=a.nextSibling;b=bn;continue;}}
    if(_key(a)&&!kb){f.insertBefore(b,a);b=bn;continue;}
    const an=a.nextSibling;f.replaceChild(b,a);a=an;b=bn;
  }
  while(a){const an=a.nextSibling;f.removeChild(a);a=an;}
}
function setGoalMode(m){(D.goals=D.goals||{}).mode=m;save();refresh();}
function setGoalNum(k,v){(D.goals=D.goals||{})[k]=v===''?null:fromU(parseFloat(v));save();refresh();}
function setGoalNote(v){(D.goals=D.goals||{}).note=v;save();}
function setLiftGoalLift(n){(D.goals2=D.goals2||{}).lift=n;save();refresh();}
function setLiftGoalNum(v){(D.goals2=D.goals2||{}).target=v===''?null:fromU(parseFloat(v));save();refresh();}
function setLiftGoalNote(v){(D.goals2=D.goals2||{}).note=v;save();}
function daysBetween(a,b){return Math.round((new Date(b+'T00:00:00')-new Date(a+'T00:00:00'))/86400000);}
function allNutrition(){
  const H={};
  const manual={};
  Object.entries(D.nutrition||{}).forEach(([d,v])=>{if(v&&(v.cal||v.protein||v.carb||v.fat))manual[d]=[v.cal||0,v.protein||0,v.carb||0,v.fat||0];});
  return {...H,...manual};
}
function allSteps(){
  const H={};
  const manual={};
  Object.entries(D.steps||{}).forEach(([d,v])=>{if(v)manual[d]=v;});
  return {...H,...manual};
}
