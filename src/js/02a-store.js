/* =====================================================================
   Storage.
   The log lives in this browser's IndexedDB (database KEY, one store "kv"):
     d:YYYY-MM-DD  one day, as JSON      k_*   one setting each, as JSON
     schema        layout version        hist  undo history       moved  when it was set up
   It is far bigger than localStorage and one save touches only what changed.

   Two safety nets:
   1. Every save first writes the changed bits to localStorage (KEY:wal) in the same instant, and
      clears them once IndexedDB has them. Closing the app mid-save loses nothing: load() puts them back.
   2. People who used Log. before this kept everything in localStorage. That is copied over once, read back
      and compared; the old copy stays untouched for 30 days. Its version is set to MOVED so an old copy of
      the app refuses to write to it.
   If IndexedDB can't be used at all, everything keeps working in localStorage as it always did.
   ===================================================================== */
const SCHEMA=3,MOVED=4,OLD_KEEP=30*864e5;
const DATED=['workouts','weight','habits','study','books','hygiene','dailyScore','gymScore','journal','measurements','soreness','nutrition','steps','sleepLog','ticks','sleepTimes','jprompts','marks'];
const DATE_RE=/^\d{4}-\d\d-\d\d$/;
const SAVED_DAYS=new Map(),SAVED_META=new Map();
let BACK='ls';            /* where the log is kept in this session: 'idb' or 'ls' */
let IDB=null,HIST_RAW=null;
function dayField(d){return 'd'+d.replace(/-/g,'');}
function fieldDay(f){return /^d\d{8}$/.test(f)?f.slice(1,5)+'-'+f.slice(5,7)+'-'+f.slice(7,9):null;}
/* the whole log as {days:{date:json}, meta:{key:json}}; key order is fixed so equal data gives equal strings */
function _snapshot(){
  const days={},meta={};
  DATED.forEach(k=>{const m=D[k];if(!m||typeof m!=='object')return;
    Object.keys(m).forEach(d=>{const v=m[d];if(v===undefined||v===null||!DATE_RE.test(d))return;(days[d]=days[d]||{})[k]=v;});});
  const dj={};Object.keys(days).forEach(d=>{const o={};DATED.forEach(k=>{if(k in days[d])o[k]=days[d][k];});dj[d]=JSON.stringify(o);});
  Object.keys(D).forEach(k=>{if(DATED.includes(k)||D[k]===undefined)return;meta['k_'+(META_ALIAS[k]||k)]=JSON.stringify(D[k]);});
  return {days:dj,meta};
}
function _applyDay(d,json){let o={};try{o=json?JSON.parse(json):{};}catch(e){return;}
  DATED.forEach(k=>{if(!D[k]||typeof D[k]!=='object')D[k]={};if(k in o)D[k][d]=o[k];else delete D[k][d];});}
function _applyMeta(f,json){let v;try{v=JSON.parse(json);}catch(e){return;}
  if(f.startsWith('k_'))D[META_UNALIAS[f.slice(2)]||f.slice(2)]=v;}

/* ---------- messages ---------- */
const STORE_MSG={off:['Nothing can be saved here','This browser is blocking storage, so anything you log is lost when you close the page. Leave private browsing, or allow site data for this page, then reload.'],
  full:['Storage is full','Your last change was not saved. Use Save my data in Settings, then free some space on this device.'],
  newer:['Saved by a newer version','This data was written by a newer copy of Log. Reload to get the latest version before you log anything.']};
let STORE_STATE='';
function storeWarn(k){STORE_STATE=k||'';const el=document.getElementById('storeWarn');if(!el)return;
  if(!k){el.hidden=true;return;}const m=STORE_MSG[k];el.hidden=false;el.innerHTML=`<b>${m[0]}</b><span>${m[1]}</span>`;}
function storeLost(){const el=document.getElementById('noapp');if(!el)return;el.firstChild.nodeValue="Log. can't reach your data right now. Nothing is lost. Close the app fully and open it again.";el.style.display='block';}

/* ---------- localStorage: small notes, and the old home of the log ---------- */
function _lsOK(){try{const k=KEY+':probe';localStorage.setItem(k,'1');localStorage.removeItem(k);return true;}catch(e){return false;}}
function _lsRead(k){try{const v=JSON.parse(localStorage.getItem(k)||'{}');return v&&typeof v==='object'?v:{};}catch(e){return {};}}
function _lsMonths(){const ks=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith(KEY+':m:'))ks.push(k);}}catch(e){}return ks;}
function _lsAll(){const o={days:{},meta:{},schema:0,hist:null};
  try{o.schema=+localStorage.getItem(KEY+':schema')||0;o.hist=localStorage.getItem(KEY+':hist');}catch(e){}
  const meta=_lsRead(KEY+':meta');Object.keys(meta).forEach(f=>{if(typeof meta[f]==='string'&&f.startsWith('k_'))o.meta[f]=meta[f];});
  _lsMonths().forEach(k=>{const doc=_lsRead(k);Object.keys(doc).forEach(f=>{const d=fieldDay(f);if(d&&typeof doc[f]==='string'&&doc[f])o.days[d]=doc[f];});});
  return o;}
function _lsWrite(p){let ok=true;const byM={};
  Object.keys(p.d).forEach(d=>{(byM[d.slice(0,7)]=byM[d.slice(0,7)]||{})[d]=p.d[d];});
  Object.keys(byM).forEach(m=>{const doc=_lsRead(KEY+':m:'+m);
    Object.keys(byM[m]).forEach(d=>{if(byM[m][d]==null)delete doc[dayField(d)];else doc[dayField(d)]=byM[m][d];});
    try{if(Object.keys(doc).length)localStorage.setItem(KEY+':m:'+m,JSON.stringify(doc));else localStorage.removeItem(KEY+':m:'+m);}catch(e){ok=false;}});
  if(Object.keys(p.m).length){const meta=_lsRead(KEY+':meta');Object.keys(p.m).forEach(k=>{if(p.m[k]==null)delete meta[k];else meta[k]=p.m[k];});
    try{localStorage.setItem(KEY+':meta',JSON.stringify(meta));}catch(e){ok=false;}}
  try{localStorage.setItem(KEY+':schema',String(SCHEMA));}catch(e){ok=false;}
  return ok;}

/* ---------- IndexedDB ---------- */
function _idbOpen(ms){return new Promise((res,rej)=>{let done=false;const T=setTimeout(()=>{done=true;rej(new Error('timeout'));},ms||4000);
  let r;try{r=indexedDB.open(KEY,1);}catch(e){clearTimeout(T);rej(e);return;}
  r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains('kv'))r.result.createObjectStore('kv');};
  r.onerror=e=>{if(e&&e.preventDefault)e.preventDefault();clearTimeout(T);if(!done)rej(r.error||new Error('open'));};
  r.onsuccess=()=>{clearTimeout(T);const db=r.result;if(done){db.close();return;}
    db.onclose=()=>{if(IDB===db)IDB=null;};db.onversionchange=()=>{db.close();if(IDB===db)IDB=null;};res(db);};});}
function _idbAll(db){return new Promise((res,rej)=>{const t=db.transaction('kv','readonly'),s=t.objectStore('kv'),a=s.getAllKeys(),b=s.getAll();
  t.oncomplete=()=>{const o={days:{},meta:{},schema:0,hist:null,moved:0};a.result.forEach((k,i)=>{const v=b.result[i];k=String(k);
      if(k.startsWith('d:'))o.days[k.slice(2)]=v;else if(k.startsWith('k_'))o.meta[k]=v;else if(k in o)o[k]=v;});res(o);};
  t.onerror=t.onabort=()=>rej(t.error||new Error('read'));});}
function _idbTx(db,fn){return new Promise((res,rej)=>{let t;try{t=db.transaction('kv','readwrite',{durability:'strict'});}catch(e){rej(e);return;}
  t.oncomplete=()=>res();t.onabort=()=>rej(t.error||new Error('abort'));t.onerror=e=>{if(e&&e.preventDefault&&!t.error)e.preventDefault();};
  try{fn(t.objectStore('kv'));if(t.commit)t.commit();}catch(e){try{t.abort();}catch(x){}rej(e);}});}
/* phones drop the connection when the app sits in the background: open it again and retry once */
async function _idbDo(fn){for(let i=0;;i++){try{if(!IDB)IDB=await _idbOpen();await _idbTx(IDB,fn);return;}
  catch(e){if(i||(e&&e.name==='QuotaExceededError'))throw e;try{if(IDB)IDB.close();}catch(x){}IDB=null;}}}
function _putAll(s,p){Object.keys(p.d).forEach(d=>{if(p.d[d]==null)s.delete('d:'+d);else s.put(p.d[d],'d:'+d);});
  Object.keys(p.m).forEach(k=>{if(p.m[k]==null)s.delete(k);else s.put(p.m[k],k);});s.put(SCHEMA,'schema');}

/* ---------- saving ---------- */
let PEND={d:{},m:{}},PEND_N=0,PUMP=null,RETRY_T=null,WAL_OK=true;
function _walWrite(){const n=Object.keys(PEND.d).length+Object.keys(PEND.m).length;
  try{if(!n){localStorage.removeItem(KEY+':wal');WAL_OK=true;return;}const s=JSON.stringify(PEND);if(s.length>1500000)throw 0;localStorage.setItem(KEY+':wal',s);WAL_OK=true;}
  catch(e){WAL_OK=false;try{localStorage.removeItem(KEY+':wal');}catch(x){}}}
/* work out what changed since the last save and store it. Resolves to true once it is safely kept. */
function _flush(){
  clearTimeout(_flushT);_flushT=null;if(!LOADED)return Promise.resolve(false);
  if(STORE_STATE==='off'||STORE_STATE==='newer')return Promise.resolve(false);
  const snap=_snapshot(),p={d:{},m:{}};let n=0;
  const diff=(now,was,out)=>{Object.keys(now).forEach(k=>{if(was.get(k)!==now[k]){out[k]=now[k];was.set(k,now[k]);n++;}});
    [...was.keys()].forEach(k=>{if(!(k in now)){out[k]=null;was.delete(k);n++;}});};
  diff(snap.days,SAVED_DAYS,p.d);diff(snap.meta,SAVED_META,p.m);
  Object.assign(PEND.d,p.d);Object.assign(PEND.m,p.m);
  if(BACK==='ls'){const ok=_lsWrite(PEND);if(ok)PEND={d:{},m:{}};storeWarn(ok?'':'full');return Promise.resolve(ok);}
  if(n){PEND_N++;_walWrite();}
  if(!Object.keys(PEND.d).length&&!Object.keys(PEND.m).length)return Promise.resolve(true);
  if(!PUMP)PUMP=_pump().finally(()=>{PUMP=null;});
  return PUMP;
}
async function _pump(){clearTimeout(RETRY_T);
  for(;;){const at=PEND_N,p={d:Object.assign({},PEND.d),m:Object.assign({},PEND.m)};
    try{await _idbDo(s=>_putAll(s,p));}
    catch(e){if(!WAL_OK||(e&&e.name==='QuotaExceededError'))storeWarn('full');RETRY_T=setTimeout(()=>{if(!PUMP)_flush();},5000);return false;}
    if(PEND_N===at){PEND={d:{},m:{}};_walWrite();if(STORE_STATE==='full')storeWarn('');return true;}}}
window.addEventListener('pagehide',()=>{if(_flushT)_flush();});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&_flushT)_flush();});
/* undo history: kept next to the log, but losing it never matters */
function histPut(s){if(BACK==='idb'){_idbDo(st=>{if(s)st.put(s,'hist');else st.delete('hist');}).catch(()=>{});return true;}
  try{if(s)localStorage.setItem(KEY+':hist',s);else localStorage.removeItem(KEY+':hist');return true;}catch(e){return false;}}

/* ---------- opening ---------- */
/* find the log, moving it into IndexedDB the first time. Returns {days,meta,schema,hist} or null when it can't be reached. */
async function _storeOpen(ok){
  let moved=false;try{moved=(+localStorage.getItem(KEY+':schema')||0)===MOVED;}catch(e){}
  let all=null;
  for(let i=0;i<(moved?3:1)&&!all;i++){try{IDB=await _idbOpen(moved?5000:4000);all=await _idbAll(IDB);}catch(e){IDB=null;all=null;}}
  if(!all){if(moved)return null;BACK='ls';return ok?_lsAll():{days:{},meta:{},schema:0,hist:null};}
  if(all.moved){BACK='idb';
    if(!moved)try{localStorage.setItem(KEY+':schema',String(MOVED));}catch(e){}
    if(Date.now()-all.moved>OLD_KEEP)try{_lsMonths().concat(KEY+':meta',KEY+':hist').forEach(k=>localStorage.removeItem(k));}catch(e){}
    return all;}
  /* first time here */
  const old=ok?_lsAll():{days:{},meta:{},schema:0,hist:null};if(old.schema===MOVED)old.schema=SCHEMA;
  if(old.schema>MOVED){BACK='ls';return old;}
  try{
    await _idbTx(IDB,s=>{s.clear();Object.keys(old.days).forEach(d=>s.put(old.days[d],'d:'+d));Object.keys(old.meta).forEach(k=>s.put(old.meta[k],k));
      if(old.hist)s.put(old.hist,'hist');s.put(old.schema,'schema');});
    const back=await _idbAll(IDB),same=(a,b)=>{const x=Object.keys(a);return x.length===Object.keys(b).length&&x.every(k=>a[k]===b[k]);};
    if(!same(old.days,back.days)||!same(old.meta,back.meta))throw new Error('copy differs');
    await _idbTx(IDB,s=>s.put(Date.now(),'moved'));
    BACK='idb';try{localStorage.setItem(KEY+':schema',String(MOVED));}catch(e){try{localStorage.removeItem(KEY+':hist');localStorage.setItem(KEY+':schema',String(MOVED));}catch(x){}}
  }catch(e){BACK='ls';}
  return old;}
