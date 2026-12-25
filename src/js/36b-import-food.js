/* =====================================================================
   Bring in food history from a MacroFactor export (.xlsx): daily totals, weigh-ins, targets and saved foods.
   Read on the phone, nothing is sent anywhere. Like the lifting import it only fills what is empty here and can be undone.
   The name, email and birthday in that file are never read.
   ===================================================================== */
let IMF=null;
/* an .xlsx is a zip of XML files: read the list at the end, then unpack only what is asked for */
async function xlOpen(buf){const v=new DataView(buf),u8=new Uint8Array(buf),td=new TextDecoder();let e=buf.byteLength-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;if(e<0)throw new Error('zip');
  const F={};let p=v.getUint32(e+16,true);for(let n=v.getUint16(e+10,true);n>0&&v.getUint32(p,true)===0x02014b50;n--){const nl=v.getUint16(p+28,true);F[td.decode(u8.subarray(p+46,p+46+nl))]={m:v.getUint16(p+10,true),c:v.getUint32(p+20,true),s:v.getUint32(p+24,true),at:v.getUint32(p+42,true)};p+=46+nl+v.getUint16(p+30,true)+v.getUint16(p+32,true);}
  const get=async name=>{const f=F[name];if(!f)return null;if(f.s>6e7)throw new Error('size');const s=f.at+30+v.getUint16(f.at+26,true)+v.getUint16(f.at+28,true),raw=u8.subarray(s,s+f.c);if(f.m===0)return td.decode(raw);if(f.m!==8)throw new Error('method');
    return new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();};
  const xml=async n=>{const t=await get(n);return t?new DOMParser().parseFromString(t,'text/xml'):null;},els=(d,t)=>d?[...d.getElementsByTagNameNS('*',t)]:[];
  const wb=await xml('xl/workbook.xml');if(!wb)throw new Error('workbook');const rel={};els(await xml('xl/_rels/workbook.xml.rels'),'Relationship').forEach(r=>{rel[r.getAttribute('Id')]=r.getAttribute('Target').replace(/^\/?(xl\/)?/,'xl/');});
  const ss=els(await xml('xl/sharedStrings.xml'),'si').map(s=>els(s,'t').map(t=>t.textContent).join('')),S={};els(wb,'sheet').forEach(s=>{S[s.getAttribute('name')]=rel[s.getAttribute('r:id')||s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id')];});
  const colN=r=>[...String(r).replace(/\d/g,'')].reduce((a,c)=>a*26+c.charCodeAt(0)-64,0)-1;
  return {names:Object.keys(S),rows:async name=>{const d=S[name]&&await xml(S[name]);return els(d,'row').map(r=>{const o=[];els(r,'c').forEach((c,i)=>{const t=c.getAttribute('t'),x=els(c,t==='inlineStr'?'t':'v')[0],y=x?x.textContent:'';o[c.getAttribute('r')?colN(c.getAttribute('r')):i]=t==='s'?(ss[+y]||''):y;});return Array.from(o,z=>z==null?'':z);});}};}
/* dates are either a day count (Excel) or text */
function xlDate(x){x=String(x||'').trim();if(/^\d{5}(\.\d+)?$/.test(x)){const d=new Date(Math.round((Math.floor(+x)-25569)*864e5)).toISOString().slice(0,10);return d<=todayStr()&&d>'1990'?d:null;}
  const m=x.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);if(m&&+m[1]<=12&&+m[2]<=12){const d=`${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;return d<=todayStr()?d:null;}const i=impDate(x);return i&&i.d;}
function imfCols(H,o){const h=H.map(x=>String(x).trim().toLowerCase()),r={};Object.keys(o).forEach(k=>{r[k]=h.findIndex(x=>o[k].test(x));});return r;}
const IMF_C={d:/^(program update )?date/,k:/^calories/,p:/^protein/,c:/^carb/,f:/^fat \(/};
async function imfRead(buf,fname){const x=await xlOpen(buf),sheet=async re=>{const n=x.names.find(s=>re.test(s));return n?await x.rows(n):[];},num=v=>{const n=impNum(v);return n>0?n:0;};
  const o={fname,food:{},w:{},foods:[],meals:[],tg:null,on:{food:true,w:true,tg:false,foods:true}};
  const F=await sheet(/^calories/i);if(F.length>1){const C=imfCols(F[0],IMF_C),kj=/kj/i.test(F[0][C.k]||'');if(C.d>-1&&C.k>-1)F.slice(1).forEach(r=>{const d=xlDate(r[C.d]),v=[num(r[C.k])/(kj?4.184:1),num(r[C.p]),num(r[C.c]),num(r[C.f])];if(d&&(v[0]||v[1])&&v[0]<20000)o.food[d]=v.map(r1);});}
  const W=await sheet(/^scale weight/i);if(W.length>1){const C=imfCols(W[0],{d:/^date/,w:/^weight/}),lb=/lb/i.test(W[0][C.w]||'');if(C.d>-1&&C.w>-1)W.slice(1).forEach(r=>{const d=xlDate(r[C.d]),k=num(r[C.w])*(lb?.45359237:1);if(d&&k>=25&&k<=400)o.w[d]=Math.round(k*100)/100;});}
  const T=await sheet(/^nutrition program/i);if(T.length>1){const C=imfCols(T[0],IMF_C),l=T.slice(1).map(r=>[xlDate(r[C.d]),num(r[C.k]),num(r[C.p]),num(r[C.c]),num(r[C.f])]).filter(r=>r[0]&&r[1]);const last=l.map(r=>r[0]).sort().pop(),z=l.filter(r=>r[0]===last);if(z.length){const a=i=>Math.round(z.reduce((s,r)=>s+r[i],0)/z.length);o.tg={at:last,cal:a(1),protein:a(2),carb:a(3),fat:a(4)};}}
  const nm=r=>String(r||'').trim().slice(0,40),R=await sheet(/^recipes/i);if(R.length>1){const C=imfCols(R[0],Object.assign({n:/^recipe name/,q:/^serving qty/},IMF_C));R.slice(1).forEach(r=>{const n=nm(r[C.n]),q=num(r[C.q])||1;if(n&&num(r[C.k]))o.meals.push({name:n,v:[C.k,C.p,C.c,C.f].map(i=>r1(num(r[i])/q))});});}
  const Q=await sheet(/^custom foods/i);if(Q.length>1){const C=imfCols(Q[0],Object.assign({n:/^food name/},IMF_C));Q.slice(1).forEach(r=>{const n=nm(r[C.n]);if(n&&num(r[C.k])&&!o.meals.some(m=>fdNorm(m.name)===fdNorm(n)))o.foods.push({n,v:[C.k,C.p,C.c,C.f].map(i=>r1(num(r[i])))});});}
  o.fd=Object.keys(o.food).sort();o.wd=Object.keys(o.w).sort();if(!o.fd.length&&!o.wd.length)return {err:"No food days or weigh-ins found. In MacroFactor, export your data as a spreadsheet and pick that file."};
  o.on.tg=!!o.tg&&!(+(D.macroGoals||{}).cal>0);imfNew(o);return o;}
function imfHas(d){const n=(D.nutrition||{})[d];return !!(n&&(MEAL_KEYS.some(k=>+n[k]>0)||(n.meals||[]).length));}
function imfNew(o){o.addF=o.fd.filter(d=>!imfHas(d));o.addW=o.wd.filter(d=>D.weight[d]===undefined||D.weight[d]===null);const mn=new Set((D.meals||[]).map(m=>fdNorm(m.name))),fn=new Set(Object.values(D.foods||{}).map(f=>fdNorm(f&&f.n)));o.addM=o.meals.filter(m=>!mn.has(fdNorm(m.name)));o.addS=o.foods.filter(f=>!fn.has(fdNorm(f.n)));}
async function imfPick(f){impMsg('');const el=document.getElementById('impOut');if(el)el.innerHTML='<div class="hint" role="status" style="text-align:left;padding:4px">Reading your file</div>';
  if(typeof DecompressionStream==='undefined'){impMsg('Reading this file needs iOS 16.4 or newer. Update your phone, then try again.');return;}
  let o;try{o=await imfRead(await f.arrayBuffer(),f.name);}catch(e){o={err:"Couldn't read that file. Pick the .xlsx that MacroFactor made."};}
  if(!SH||!document.getElementById('impOut'))return;if(o.err){impMsg(o.err);return;}IMF=o;swapSheet(sheetImportFood,{noFocus:true});}
function imfCount(){const I=IMF;return (I.on.food?I.addF.length:0)+(I.on.w?I.addW.length:0)+(I.on.foods?I.addM.length+I.addS.length:0)+(I.on.tg&&I.tg?1:0);}
function sheetImportFood(){const I=IMF;if(!I)return null;const span=l=>l.length?`${MON[+l[0].slice(5,7)-1]} ${l[0].slice(0,4)} to ${MON[+l[l.length-1].slice(5,7)-1]} ${l[l.length-1].slice(0,4)}`:'',keep=(all,add,w)=>all.length-add.length?`. ${plural(all.length-add.length,'day')} already ${all.length-add.length===1?'has':'have'} ${w} here and ${all.length-add.length===1?'stays':'stay'} as ${all.length-add.length===1?'it is':'they are'}`:'';
  const row=(k,t,s,n)=>`<div class="li"><span class="lt"><b>${t}</b><span>${s}</span></span>${n?tglBtn(I.on[k],`IMF.on.${k}=!IMF.on.${k};renderSheet()`,t):''}</div>`,sv=I.addM.length+I.addS.length,g=D.macroGoals||{},bk=bkpGet().last===todayStr();
  return {title:'From MacroFactor',noFocus:true,back:'IMF=null;openImport()',body:`<div class="list">${I.fd.length?row('food',plural(I.addF.length,'food day'),span(I.fd)+keep(I.fd,I.addF,'food'),I.addF.length):''}
    ${I.wd.length?row('w',plural(I.addW.length,'weigh-in'),`${span(I.wd)}${keep(I.wd,I.addW,'a weigh-in')}. ${P().hideWeight?'Stays hidden':'Private'}, like any other weigh-in`,I.addW.length):''}
    ${I.tg?row('tg','Your targets',`${kc(I.tg.cal)} kcal, ${I.tg.protein} g protein, ${I.tg.carb} g carbs, ${I.tg.fat} g fat, set ${nice(I.tg.at).a} ${I.tg.at.slice(0,4)}${+g.cal>0?`. Replaces your ${kc(g.cal)} kcal here`:''}`,1):''}
    ${sv?row('foods',`${plural(sv,'saved food')}`,esc(I.addM.map(m=>m.name).concat(I.addS.map(f=>f.n)).join(', ')).slice(0,120),sv):''}</div>
    <p class="muted small" style="margin-top:12px">Food comes in as each day's calories and macros, because MacroFactor's file doesn't list the foods by day. You can undo this in Your data.</p>
    ${bk?'':`<p class="imp-warn">Want a copy of what's here first? <button class="lnk" onclick="saveData()">Save my data</button></p>`}`,
    foot:`<button class="btn" onclick="IMF=null;closeSheet()">Cancel</button><button class="btn pri" ${imfCount()?'':'disabled'} onclick="imfGo()">${ic('check')} Add it</button>`};}
async function imfGo(){const I=IMF;if(!I)return;IMF=null;imfNew(I);const id='imp'+Date.now().toString(36),it={id,src:'MacroFactor',kind:'food',at:todayStr(),n:0,wn:0,w:{},f:[],m:[]},ds=[];
  if(I.on.food)I.addF.forEach(d=>{const n=Object.assign({},D.nutrition[d]||{},{imp:id});MEAL_KEYS.forEach((k,i)=>{if(I.food[d][i])n[k]=I.food[d][i];});D.nutrition[d]=n;ds.push(d);it.n++;});
  if(I.on.w)I.addW.forEach(d=>{D.weight[d]=it.w[d]=I.w[d];it.wn++;ds.push(d);});
  if(I.on.foods){D.meals=D.meals||[];I.addM.forEach(m=>{const x={id:uid(),name:m.name,cal:Math.round(m.v[0]),protein:m.v[1],carb:m.v[2],fat:m.v[3]};D.meals.push(x);it.m.push(x.id);});I.addS.forEach(f=>{const F={id:'me:'+uid(),n:f.n,u:'x',pn:'serving',per:f.v,s:'me',ok:1,use:1,cnt:0};fdKeep(F);it.f.push(F.id);});}
  if(I.on.tg&&I.tg){it.tg=JSON.parse(JSON.stringify(D.macroGoals||{}));D.macroGoals=Object.assign({},D.macroGoals||{},{cal:I.tg.cal,protein:I.tg.protein||null,carb:I.tg.carb||null,fat:I.tg.fat||null});it.set=I.tg.cal;D.prefs=Object.assign({},D.prefs||{},{macroAsked:true});}
  ds.sort();it.from=ds[0]||todayStr();it.to=ds[ds.length-1]||todayStr();if(!Array.isArray(D.imports))D.imports=[];D.imports.push(it);if(ds[0]&&(!D.since||ds[0]<D.since)){it.since=D.since||null;D.since=ds[0];}
  clearTimeout(HIST_T);HIST_T=null;HIST_MUTE=true;save();HIST_MUTE=false;const kept=await _flush();HIST_BASE=_snapshot();
  if(!kept&&STORE_STATE==='full'){impUndo(id,true);toast('Not imported','This browser ran out of room. Nothing was added.','bad');return;}
  closeSheet(true);draw();toast('MacroFactor added',[it.n?plural(it.n,'food day'):'',it.wn?plural(it.wn,'weigh-in'):''].filter(Boolean).join(' and ')||'Done','good');}
/* takes back exactly what came in; anything logged or changed since stays */
function imfUndo(it){Object.keys(D.nutrition).forEach(d=>{const n=D.nutrition[d];if(!n||n.imp!==it.id)return;const l=n.meals||[];delete n.imp;MEAL_KEYS.forEach(k=>{delete n[k];const s=r1(l.reduce((a,e)=>a+(+e[k]||0),0));if(s)n[k]=s;});fdClean(d);});
  Object.keys(it.w||{}).forEach(d=>{if(D.weight[d]===it.w[d])delete D.weight[d];});(it.f||[]).forEach(id=>{const f=(D.foods||{})[id];if(f&&!f.cnt)delete D.foods[id];});if((it.m||[]).length)D.meals=(D.meals||[]).filter(m=>!it.m.includes(m.id));
  if(it.tg&&(D.macroGoals||{}).cal===it.set)D.macroGoals=it.tg;if('since' in it&&D.since===it.from&&it.since)D.since=it.since;}
