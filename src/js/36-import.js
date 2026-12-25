/* =====================================================================
   T2.9 Bring in your history: Strong CSV, Hevy CSV or a plain spreadsheet.
   Everything happens on the phone. An import only ever ADDS days that are
   empty here, is tagged with its own id, and can be undone in one tap.
   ===================================================================== */
let IMP=null;
const IMP_EQUIP={barbell:'',bodyweight:'',dumbbell:'Dumbbell',cable:'Cable',machine:'Machine','smith machine':'Smith machine',kettlebell:'Kettlebell',band:'Band','ez bar':'EZ bar',assisted:'Assisted','weighted':'Weighted','trap bar':'Trap bar',plate:'Plate'};
function impCSV(txt){txt=String(txt||'').replace(/^\uFEFF/,'');const first=txt.split(/\r?\n/,1)[0]||'';
  const cnt=c=>first.split(c).length;const sep=cnt('\t')>cnt(',')&&cnt('\t')>cnt(';')?'\t':cnt(';')>cnt(',')?';':',';
  const rows=[];let row=[],f='',q=false;
  for(let i=0;i<txt.length;i++){const c=txt[i];
    if(q){if(c==='"'){if(txt[i+1]==='"'){f+='"';i++;}else q=false;}else f+=c;continue;}
    if(c==='"')q=true;else if(c===sep){row.push(f);f='';}else if(c==='\n'||c==='\r'){if(c==='\r'&&txt[i+1]==='\n')i++;row.push(f);f='';if(row.some(x=>x.trim()!==''))rows.push(row);row=[];}else f+=c;}
  row.push(f);if(row.some(x=>x.trim()!==''))rows.push(row);return rows;}
const IMP_MON={jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,sept:9,oct:10,nov:11,dec:12};
/* -> {d:'YYYY-MM-DD', ms} or null */
function impDate(s){s=String(s||'').trim();if(!s)return null;const p=n=>String(n).padStart(2,'0');let y,m,d,h=0,mi=0,mt;
  if((mt=s.match(/^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d?):(\d\d))?/))){y=+mt[1];m=+mt[2];d=+mt[3];h=+(mt[4]||0);mi=+(mt[5]||0);}
  else if((mt=s.match(/^(\d{1,2})\s+([A-Za-z]{3,})\.?\s+(\d{4})(?:,?\s+(\d\d?):(\d\d))?/))){d=+mt[1];m=IMP_MON[mt[2].slice(0,3).toLowerCase()];y=+mt[3];h=+(mt[4]||0);mi=+(mt[5]||0);}
  else if((mt=s.match(/^([A-Za-z]{3,})\.?\s+(\d{1,2}),?\s+(\d{4})(?:,?\s+(\d\d?):(\d\d))?/))){m=IMP_MON[mt[1].slice(0,3).toLowerCase()];d=+mt[2];y=+mt[3];h=+(mt[4]||0);mi=+(mt[5]||0);}
  else if((mt=s.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{2,4})(?:,?\s+(\d\d?):(\d\d))?/))){let a=+mt[1],b=+mt[2];y=+mt[3];if(y<100)y+=2000;if(a>12){d=a;m=b;}else if(b>12){m=a;d=b;}else{d=a;m=b;}h=+(mt[4]||0);mi=+(mt[5]||0);}
  else return null;
  if(!y||!m||!d||m>12||d>31||y<1990||y>2100)return null;const ds=`${y}-${p(m)}-${p(d)}`;if(ds>todayStr())return null;
  return {d:ds,ms:new Date(y,m-1,d,h,mi).getTime()};}
function impNum(v){if(v==null)return NaN;const s=String(v).trim().replace(/\s/g,'');if(!s)return NaN;return parseFloat(s.indexOf(',')>-1&&s.indexOf('.')<0?s.replace(',','.'):s);}
function impDur(s){s=String(s||'').trim();if(!s)return 0;let mt;
  if((mt=s.match(/^(\d+):(\d\d)(?::(\d\d))?$/)))return mt[3]!=null?(+mt[1]*3600+ +mt[2]*60+ +mt[3]):(+mt[1]*60+ +mt[2]);
  let t=0;(s.match(/(\d+)\s*([hms])/g)||[]).forEach(x=>{const n=parseInt(x),u=x.slice(-1);t+=u==='h'?n*3600:u==='m'?n*60:n;});return t;}
/* "Bench Press (Barbell)" -> "Bench press", "Lateral Raise (Dumbbell)" -> "Dumbbell lateral raise" */
function impName(raw){let n=String(raw||'').trim().replace(/\s+/g,' ');if(!n)return '';let pre='';
  n=n.replace(/\s*\(([^)]*)\)\s*$/,(m,eq)=>{const k=eq.trim().toLowerCase();if(k in IMP_EQUIP){pre=IMP_EQUIP[k];return '';}return ' ('+eq.trim()+')';});
  let out=(pre?pre+' ':'')+n.trim().toLowerCase();out=out.replace(/\bez\b/g,'EZ').replace(/\brdl\b/g,'RDL').replace(/\bohp\b/g,'OHP');
  return out.charAt(0).toUpperCase()+out.slice(1);}
function impKey(n){let w=String(n||'').toLowerCase().replace(/[()]/g,' ').replace(/[^a-z0-9 ]+/g,' ').split(/\s+/).filter(Boolean);
  const drop=new Set(['barbell','bb','bodyweight','bw','cable','the','of','a']);
  if(w.includes('incline')||w.includes('decline'))drop.add('bench');
  if(w.includes('squat'))drop.add('back');if(w.includes('row')){drop.add('bent');drop.add('over');}drop.add('flat');
  w=w.filter(x=>!drop.has(x)).map(x=>x==='db'?'dumbbell':x==='chin'?'chin':x.length>2&&x.endsWith('s')&&!x.endsWith('ss')?x.slice(0,-1):x).map(x=>x==='pullup'?'pull up':x==='pushup'?'push up':x==='chinup'?'chin up':x).join(' ').split(' ');
  return Array.from(new Set(w)).sort().join(' ');}
/* names this device already knows: logged, planned, suggested */
function impKnown(){const s=new Set(Object.keys(exerciseCounts()));planDays().forEach(p=>(p.ex||[]).forEach(e=>e&&e.name&&s.add(e.name)));
  Object.values(ALT_LIBRARY).forEach(l=>l.forEach(n=>s.add(n)));return Array.from(s).sort((a,b)=>a.localeCompare(b));}
function impParse(txt,fname){const rows=impCSV(txt);if(rows.length<2)return {err:"That file has no rows in it."};
  const H=rows[0].map(h=>h.trim().toLowerCase()),col=(...ns)=>{for(const n of ns){const i=H.indexOf(n);if(i>-1)return i;}return -1;};
  const colRe=re=>H.findIndex(h=>re.test(h));
  let src,C;
  if(col('exercise_title')>-1&&col('start_time')>-1){src='Hevy';
    const wk=col('weight_kg'),wl=col('weight_lbs');
    C={date:col('start_time'),end:col('end_time'),title:col('title'),ex:col('exercise_title'),set:col('set_index'),type:col('set_type'),w:wk>-1?wk:wl,unit:wk>-1?'kg':wl>-1?'lb':null,reps:col('reps'),rpe:col('rpe')};}
  else if(col('exercise name')>-1&&col('date')>-1){src='Strong';
    const wi=colRe(/^weight/);const wh=wi>-1?H[wi]:'';
    C={date:col('date'),title:col('workout name'),dur:col('duration'),ex:col('exercise name'),set:col('set order'),w:wi,unit:/lb/.test(wh)?'lb':/kg/.test(wh)?'kg':null,reps:col('reps'),rpe:col('rpe')};}
  else{const d=colRe(/^(date|day|when)/),e=colRe(/exercise|lift|movement/),r=colRe(/^reps?\b|^rep count/),wi=colRe(/^(weight|load|kg|lbs?)\b/);
    if(d<0||e<0||r<0)return {err:"Couldn't read that file. It needs columns for date, exercise and reps, like the template."};
    src='Spreadsheet';const wh=wi>-1?H[wi]:'';
    C={date:d,title:colRe(/^(workout|session|routine)/),ex:e,set:colRe(/^set/),w:wi,unit:/lb/.test(wh)?'lb':/kg/.test(wh)?'kg':null,reps:r,rpe:colRe(/^rpe/)};}
  const days={},names={};let sets=0,skipped=0,bad=0;
  for(let i=1;i<rows.length;i++){const r=rows[i],g=k=>C[k]>-1&&C[k]!=null?(r[C[k]]||'').trim():'';
    const dt=impDate(g('date'));const raw=g('ex');if(!dt||!raw){bad++;continue;}
    const reps=impNum(g('reps'));if(!(reps>0)){skipped++;continue;}
    const wv=impNum(g('w')),setTag=g('set').toLowerCase(),typ=g('type').toLowerCase();
    const warm=typ==='warmup'||setTag==='w',drop=typ==='dropset'||setTag==='d';
    const key=raw;if(!names[key])names[key]={raw,to:null,n:0,sets:0};
    const day=days[dt.d]||(days[dt.d]={titles:[],start:null,end:null,dur:0,order:[],ex:{}});
    const t=g('title');if(t&&!day.titles.includes(t))day.titles.push(t);
    if(dt.ms&&(day.start==null||dt.ms<day.start))day.start=dt.ms;
    if(C.end!=null&&C.end>-1){const e=impDate(g('end'));if(e&&e.ms&&(!day.end||e.ms>day.end))day.end=e.ms;}
    if(C.dur!=null&&C.dur>-1){const s=impDur(g('dur'));if(s>day.dur)day.dur=s;}
    if(!day.ex[key]){day.ex[key]={warm:[],sets:[]};day.order.push(key);names[key].n++;}
    const s={reps:Math.round(reps),weight:isNaN(wv)||wv<=0?'':wv};
    const rpe=impNum(g('rpe'));if(rpe>=5&&rpe<=10)s.rpe=rpe;if(drop)s.drop=true;
    (warm?day.ex[key].warm:day.ex[key].sets).push(s);if(!warm){sets++;names[key].sets++;}}
  const ds=Object.keys(days).filter(d=>day0(days[d])).sort();
  function day0(x){return x.order.some(k=>x.ex[k].sets.length);}
  if(!ds.length)return {err:bad?"Couldn't read the dates in that file.":"No lifting sets found in that file."};
  const known=impKnown(),kmap={};known.forEach(n=>{const k=impKey(n);if(!kmap[k])kmap[k]=n;});
  Object.values(names).forEach(o=>{const nice=impName(o.raw),hit=kmap[impKey(o.raw)]||kmap[impKey(nice)];o.nice=nice;o.to=hit||nice;o.hit=!!hit;});
  const clash=ds.filter(d=>sessionHasWork(d)).length;
  return {src,fname,days,ds,names,sets,skipped,bad,clash,unit:C.unit,unitPick:C.unit||(isLb()?'lb':'kg'),known};}
function openImport(){IMP=null;const r=()=>sheetImport();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function sheetImport(){if(IMP&&IMP.ds)return sheetImportCheck();
  return {title:'Bring in your history',noFocus:true,body:`<p class="muted" style="margin-top:0">Moving from another app? Bring your lifting or food history with you and your charts fill in straight away. Nothing leaves your phone.</p>
    <ul class="imp-how"><li><b>Strong</b><span>Settings, Export Data, CSV. Save it to Files.</span></li>
    <li><b>Hevy</b><span>Profile, Settings, Export &amp; Import Data, Export Workouts.</span></li>
    <li><b>MacroFactor</b><span>Food, weigh-ins and targets. Export your data as a spreadsheet and pick the .xlsx file.</span></li>
    <li><b>Spreadsheet</b><span>One row per set: date, exercise, weight, reps. <button class="lnk" onclick="impTemplate()">Get the template</button></span></li></ul>
    <label class="btn pri big block" style="margin-top:18px;cursor:pointer">${ic('upload')} Choose the file<input type="file" accept=".csv,.tsv,.txt,.xlsx,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" class="sr-only" onchange="impPick(this)"></label>
    <div id="impOut" style="display:none;margin-top:10px"></div>
    <p class="muted small" style="margin-top:12px">Only days with nothing logged here get filled. You can undo the whole import in one tap.</p>`};}
function impMsg(msg){const el=document.getElementById('impOut');if(!el){toast('Not imported',msg,'bad');return;}el.style.display='block';el.innerHTML=`<div class="hint" role="alert" style="text-align:left;padding:4px;color:var(--red)">${esc(msg)}</div>`;}
function impPick(inp){const f=inp&&inp.files&&inp.files[0];if(inp)inp.value='';if(!f)return;
  if(f.size>8e6){impMsg('That file is too big to read here.');return;}
  if(/\.xlsx$/i.test(f.name)||/spreadsheetml/.test(f.type)){imfPick(f);return;}
  const r=new FileReader();r.onload=()=>{let o;try{o=impParse(r.result,f.name);}catch(e){o={err:"Couldn't read that file."};}
    if(o.err){impMsg(o.err);return;}IMP=o;swapSheet(sheetImport,{noFocus:true});};
  r.onerror=()=>impMsg("Couldn't read that file.");r.readAsText(f);}
function impTemplate(){const body='Date,Workout,Exercise,Weight (kg),Reps\n2026-01-05,Push,Bench press,80,8\n2026-01-05,Push,Bench press,80,7\n2026-01-05,Push,Dumbbell shoulder press,24,10\n2026-01-07,Legs,Squat,100,5\n';
  try{dlBlob('log-import-template.csv',new Blob([body],{type:'text/csv'}));toast('Template saved','log-import-template.csv','good');}catch(e){toast('Not saved',"Saving a file didn't work here.",'bad');}}
function impSet(key,val){if(!IMP||!IMP.names[key])return;IMP.names[key].to=val;IMP.names[key].hit=IMP.known.includes(val);renderSheet();}
function impUnit(u){if(!IMP)return;IMP.unitPick=u;renderSheet();}
function sheetImportCheck(){const I=IMP,keys=Object.keys(I.names).sort((a,b)=>I.names[b].sets-I.names[a].sets),add=I.ds.length-I.clash;
  const y0=I.ds[0].slice(0,4),y1=I.ds[I.ds.length-1].slice(0,4),bk=bkpGet().last===todayStr();
  const opts=k=>{const o=I.names[k],list=Array.from(new Set([o.nice].concat(I.known)));
    return list.map(n=>`<option value="${esc(n)}"${n===o.to?' selected':''}>${n===o.nice&&!I.known.includes(n)?'New: ':''}${esc(n)}</option>`).join('');};
  return {title:`From ${I.src}`,noFocus:true,back:'openImport()',body:`<div class="imp-sum"><div><b>${add}</b><span>${add===1?'session':'sessions'} to add</span></div><div><b>${keys.length}</b><span>exercises</span></div><div><b>${y0===y1?y0:y0+'–'+y1.slice(2)}</b><span>${y0===y1?'year':'years'}</span></div></div>
    ${I.clash?`<p class="imp-warn">${plural(I.clash,'day')} already ${I.clash===1?'has':'have'} a session here. ${I.clash===1?'It stays':'They stay'} as ${I.clash===1?'it is':'they are'}.</p>`:''}
    ${I.unit?'':`<div class="lab" style="margin:12px 0 6px">The file doesn't say. Weights are in</div><div class="seg2" role="group" aria-label="Weight unit"><button class="${I.unitPick==='kg'?'on':''}" onclick="impUnit('kg')">kg</button><button class="${I.unitPick==='lb'?'on':''}" onclick="impUnit('lb')">lb</button></div>`}
    <div class="lab" style="margin:16px 0 2px">Exercise names</div><p class="muted small" style="margin:0 0 4px">Green means it joins an exercise you already have, so its history and PRs line up.</p>
    <div class="imp-map">${keys.map(k=>{const o=I.names[k];return `<div class="imp-row"><span class="nm"><b>${esc(o.raw)}</b><span>${plural(o.sets,'set')} · ${plural(o.n,'session')}</span></span>
      <select class="${o.hit?'same':''}" aria-label="Save ${esc(o.raw)} as" onchange="impSet(${esc(JSON.stringify(k))},this.value)">${opts(k)}</select></div>`;}).join('')}</div>
    ${I.skipped||I.bad?`<p class="imp-warn">${[I.skipped?plural(I.skipped,'row')+' with no reps (cardio or timed sets)':'',I.bad?plural(I.bad,'row')+' with no date or exercise':''].filter(Boolean).join(' and ')} left out.</p>`:''}
    ${bk?'':`<p class="imp-warn">Want a copy of what's here first? <button class="lnk" onclick="saveData()">Save my data</button></p>`}`,
    foot:`<button class="btn" onclick="IMP=null;closeSheet()">Cancel</button><button class="btn pri" ${add?'':'disabled'} onclick="impGo()">${ic('check')} Add ${plural(add,'session')}</button>`};}
async function impGo(){const I=IMP;if(!I)return;const id='imp'+Date.now().toString(36),f=I.unitPick==='lb'?0.45359237:1,added=[];
  const pmap={};planDays().forEach(p=>{pmap[String(p.name||'').trim().toLowerCase()]=p.id;});
  I.ds.forEach(d=>{if(sessionHasWork(d))return;const x=I.days[d];
    const exs=[],seen={};x.order.forEach(k=>{const e=x.ex[k];if(!e.sets.length)return;const name=(I.names[k].to||I.names[k].nice).trim();
      const cv=s=>{const o={reps:s.reps,weight:s.weight===''?'':Math.round(s.weight*f*100)/100};if(s.rpe)o.rpe=s.rpe;if(s.drop)o.drop=true;return o;};
      if(seen[name]){seen[name].sets.push(...e.sets.map(cv));return;}
      const w0=e.warm.slice().sort((a,b)=>(+b.weight||0)-(+a.weight||0))[0];
      const ex={name,warmup:w0?{reps:w0.reps,weight:w0.weight===''?'':Math.round(w0.weight*f*100)/100}:null,sets:e.sets.map(cv),skipped:false,reason:''};
      seen[name]=ex;exs.push(ex);});
    if(!exs.length)return;const title=x.titles.join(' + ')||'Session',pid=pmap[title.toLowerCase()];
    const w={type:pid||'free',label:title,note:(D.workouts[d]&&D.workouts[d].note)||'',exercises:exs,back:true,imp:id};
    if(x.start){w.start=x.start;w.end=x.end&&x.end>x.start?x.end:x.dur?x.start+x.dur*1000:x.start+3600e3;}
    D.workouts[d]=w;added.push(d);});
  if(!added.length){toast('Nothing added','Every day in the file already has a session here.');return;}
  if(!D.imports||!Array.isArray(D.imports))D.imports=[];
  D.imports.push({id,src:I.src,at:todayStr(),n:added.length,from:added[0],to:added[added.length-1]});
  if(!D.since||added[0]<D.since)D.since=added[0];
  IMP=null;clearTimeout(HIST_T);HIST_T=null;HIST_MUTE=true;save();HIST_MUTE=false;const kept=await _flush();HIST_BASE=_snapshot();
  if(!kept&&STORE_STATE==='full'){impUndo(id,true);toast('Not imported','This browser ran out of room. Nothing was added.','bad');return;}
  closeSheet(true);draw();toast(`${plural(added.length,'session')} added`,`From ${I.src}, ${nice(added[0]).a} ${added[0].slice(0,4)} on`,'good');}
function impUndo(id,quiet){const it=(D.imports||[]).find(x=>x.id===id);let n=0;if(it&&it.kind==='food')imfUndo(it);
  Object.keys(D.workouts).forEach(d=>{if(D.workouts[d]&&D.workouts[d].imp===id){delete D.workouts[d];n++;}});
  D.imports=(D.imports||[]).filter(x=>x.id!==id);clearTimeout(HIST_T);HIST_T=null;HIST_MUTE=true;save();HIST_MUTE=false;_flush();HIST_BASE=_snapshot();
  if(!quiet){refresh();toast('Import undone',it&&it.kind==='food'?'What you logged yourself is still here':`${plural(n,'session')} removed`);}
  return it;}
function impList(){const L=(D.imports||[]).slice().reverse();if(!L.length)return '';
  return drGroup('Imports',L.map(x=>`<div class="dr-cell"><span class="dr-rt"><b>${esc(x.src)} · ${plural(x.n,x.kind==='food'?'food day':'session')}</b><span>${MON[+x.from.slice(5,7)-1]} ${x.from.slice(0,4)} to ${MON[+x.to.slice(5,7)-1]} ${x.to.slice(0,4)} · added ${nice(x.at).a}</span></span>
    <button class="btn sm hold" data-hold="impUndo('${x.id}')" aria-label="Hold to undo the ${esc(x.src)} import">Hold to undo</button></div>`).join(''));}
