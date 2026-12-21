/* =====================================================================
   T2.14 Machine settings (seat, pad, pin, handles, incline) per exercise,
   and your best weight at every rep count.
   ===================================================================== */
const ES_F=[['seat','Seat','Height notch',1,1,20],['pad','Back pad','Notch',1,1,20],['pin','Pin or arm','Start position',1,1,20],['incline','Incline','Bench angle, degrees',15,0,90]];
const ES_H=['Narrow','Mid','Wide'];
function esKey(n){return String(n||'').trim().toLowerCase();}
function esGet(n){return ((D.exSet||{})[esKey(n)])||null;}
function esLine(o){if(!o)return '';const p=[];if(o.seat!=null)p.push('Seat '+o.seat);if(o.pad!=null)p.push('Pad '+o.pad);if(o.pin!=null)p.push('Pin '+o.pin);if(o.incline!=null)p.push(o.incline+'°');if(o.handles)p.push(o.handles+' handles');if(o.note)p.push(o.note);return p.join(' · ');}
function esMachine(n){const e=exCat(n);if(e)return ['machine','cable','smith'].includes(e.eq);return /machine|cable|smith|press machine|pulldown|pec deck|leg press|hack/i.test(n);}
let ES_SEEN=new Set(),ES=null;
function esHTML(e,i){const o=esGet(e.name),ln=esLine(o);
  if(ln){const k=cur+'|'+esKey(e.name),fresh=!ES_SEEN.has(k);ES_SEEN.add(k);
    return `<button class="exset${fresh?' fresh':''}" onclick="openExSet(${i})" aria-label="Machine settings: ${esc(ln)}. Tap to change">${ic('gear')}<span>${esc(ln)}</span></button>`;}
  const p=P(),no=(p.esNo||[]);if(p.esOff||no.length>=3||no.includes(esKey(e.name))||!esMachine(e.name)||!doneSets(e).length)return '';
  return `<div class="exset-ask"><span>Save your seat and pin settings? Next time you won't have to guess.</span><button class="btn sm" onclick="openExSet(${i})">Add</button><button class="iconbtn" onclick="esNo(${i})" aria-label="Not now">${ic('x')}</button></div>`;}
function esNo(i){const e=D.workouts[cur].exercises[i];if(!e)return;const p=P(),no=(p.esNo||[]).concat([esKey(e.name)]);D.prefs=Object.assign({},D.prefs||{},{esNo:no});quietSave();refresh();}
function openExSet(i){const e=D.workouts[cur]&&D.workouts[cur].exercises[i];if(!e)return;esOpen(e.name);}
function esOpen(name){ES={name,o:Object.assign({},esGet(name)||{})};const r=()=>sheetExSet();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function esStep(k,d){const f=ES_F.find(x=>x[0]===k),v=ES.o[k];if(v==null){ES.o[k]=k==='incline'?30:f[4]||1;}else{const n=v+d*f[3];if(n<f[4]){delete ES.o[k];}else ES.o[k]=Math.min(f[5],n);}renderSheet();}
function sheetExSet(){if(!ES)return null;const o=ES.o;
  return {title:'Settings',noFocus:true,body:`<p class="muted" style="margin-top:0">For <b>${esc(ES.name)}</b>. Shows above the exercise every time it comes up. Leave anything you don't use blank.</p>
    <div class="es-grid">${ES_F.map(([k,l,s])=>`<div class="es-row"><span><b>${l}</b><small>${s}</small></span><span class="es-step"><button onclick="esStep('${k}',-1)" aria-label="${l} down">${ic('minus')}</button><output class="${o[k]==null?'off':''}" aria-live="polite">${o[k]==null?'—':o[k]+(k==='incline'?'°':'')}</output><button onclick="esStep('${k}',1)" aria-label="${l} up">${ic('plus')}</button></span></div>`).join('')}
    <div class="es-row"><b>Handles</b><span class="chiprow">${ES_H.map(h=>`<button class="chip${o.handles===h?' on':''}" aria-pressed="${o.handles===h}" onclick="ES.o.handles=ES.o.handles==='${h}'?null:'${h}';renderSheet()">${h}</button>`).join('')}</span></div>
    <div class="field"><label for="es-n">Anything else</label><input id="es-n" class="inp" maxlength="40" placeholder="e.g. foot plate low, red band" value="${esc(o.note||'')}" oninput="ES.o.note=this.value"></div></div>`,
    foot:`${esGet(ES.name)?`<button class="btn" onclick="esSave(true)">Clear</button>`:''}<button class="btn pri" onclick="esSave()">${ic('check')} Save</button>`};}
function esSave(clear){if(!ES)return;if(!D.exSet||typeof D.exSet!=='object')D.exSet={};const k=esKey(ES.name),o={};
  if(!clear){Object.keys(ES.o).forEach(x=>{const v=ES.o[x];if(v!=null&&v!==''&&!(typeof v==='string'&&!v.trim()))o[x]=typeof v==='string'?v.trim().slice(0,40):v;});}
  if(Object.keys(o).length)D.exSet[k]=o;else delete D.exSet[k];ES=null;save();closeSheet();toast(clear?'Settings cleared':'Settings saved','','good');}
/* ---------- best weight at each rep count ---------- */
function repBests(name){return memo('rb:'+name,()=>{const ns=new Set(rankNames(name)),b={};
  Object.keys(D.workouts).forEach(d=>{(D.workouts[d].exercises||[]).forEach(e=>{if(e.skipped||!ns.has(e.name))return;prSets(e).forEach(s=>{const w=+s.weight,r=+s.reps;if(!(w>0)||!(r>=1)||r>12)return;if(!b[r]||w>b[r].w||(w===b[r].w&&d<b[r].d))b[r]={w,d};});});});
  /* a heavier weight for more reps also beats fewer reps */
  for(let r=11;r>=1;r--){if(b[r+1]&&(!b[r]||b[r+1].w>b[r].w))b[r]=Object.assign({inf:true},b[r+1]);}
  return b;});}
function repBestsHTML(name){const b=repBests(name),ks=Object.keys(b).map(Number).filter(r=>!b[r].inf).sort((a,x)=>a-x);if(!ks.length)return '';
  return `<div class="lab" style="margin:16px 0 2px">Best at each rep count</div><div class="rp-grid">${ks.map(r=>`<div class="rp-c"><span>${r} ${r===1?'rep':'reps'}</span><b>${kg(b[r].w)} ${U()}</b><i>${nice(b[r].d).a}${b[r].d.slice(0,4)!==todayStr().slice(0,4)?' '+b[r].d.slice(2,4):''}</i></div>`).join('')}</div>`;}
function esBtn(name){const ln=esLine(esGet(name));return `<button class="exset" style="margin-top:10px" onclick="esOpen(${esc(JSON.stringify(name))})">${ic('gear')}<span>${ln?esc(ln):'Add seat, pin or incline settings'}</span></button>`;}
