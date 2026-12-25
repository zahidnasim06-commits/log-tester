/* =====================================================================
   Food screens: the day, adding a food, picking the amount, typing a label, building a meal.
   They are sheets like every other log, so they also work on past days and inside "Fill in yesterday".
   ===================================================================== */
Object.assign(IC,{scan:'<path d="M3 8V5a2 2 0 0 1 2-2h3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3M8 8.500v7M12 8.500v7M16 8.500v7"/>'});
let AD=null,FA=null,LB=null,MB=null,FL=[],AD_Q='';
const kc=v=>Math.round(+v||0).toLocaleString('en-GB'),gr=v=>Math.round(+v||0);
function fdRing(d){const n=(D.nutrition||{})[d]||{},g=D.macroGoals||{},cal=+n.cal||0,tg=+g.cal||0,R=60,C=2*Math.PI*R,mk=MAC.reduce((a,m)=>a+(+n[m[0]]||0)*m[3],0),tot=tg||Math.max(cal,1);let at=0;
  const arcs=(mk?MAC.map(m=>[m[2],(+n[m[0]]||0)*m[3]/mk*cal]):[['var(--tx2)',cal]]).map(([c,k])=>{const f=Math.max(0,Math.min(1-at,k/tot)),len=Math.max(0,C*f-2),h=f>0?`<circle cx="74" cy="74" r="${R}" fill="none" stroke="${c}" stroke-width="13" stroke-dasharray="${len.toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-C*at).toFixed(1)}"/>`:'';at+=f;return h;}).join('');
  const left=tg-cal;return `<div class="fd-ring"><svg viewBox="0 0 148 148" aria-hidden="true"><circle cx="74" cy="74" r="${R}" fill="none" stroke="rgba(255,255,255,.09)" stroke-width="13"/><g transform="rotate(-90 74 74)">${arcs}</g></svg><div><b>${kc(tg?Math.abs(left):cal)}</b><span>${tg?(left>=0?'kcal left':'kcal over'):'kcal eaten'}</span></div></div>`;}
function fdBars(d){const n=(D.nutrition||{})[d]||{},g=D.macroGoals||{};return `<div class="fd-bars">${MAC.map(([k,l,c])=>`<div style="--c:${c}"><div class="fdb-t"><span>${l}</span><span><b>${gr(n[k])}</b>${+g[k]>0?` / ${g[k]}`:''} g</span></div><div class="fdb"><i style="width:${+g[k]>0?Math.min(100,(+n[k]||0)/g[k]*100).toFixed(0):0}%"></i></div></div>`).join('')}</div>`;}
/* ---------- the day ---------- */
function fdBody(){const n=(D.nutrition||{})[cur]||{},l=fdList(cur),g=D.macroGoals||{},lf=fdLeft(cur),sum=k=>l.reduce((a,e)=>a+(+e[k]||0),0),rest=MEAL_KEYS.map(k=>r1((+n[k]||0)-sum(k)));
  const row=(e,i)=>`<button class="fd-e" onclick="fdOpenEntry(${i})" aria-label="${esc(e.n)}, ${kc(e.cal)} kcal. Change or remove"><span class="lt"><b>${esc(e.n)}</b><span>${[e.a?fdAmt(e,e.a):'',gr(e.protein)+' g protein'].filter(Boolean).join(', ')}</span></span><em>${kc(e.cal)}</em></button>`;
  const sec=(k,t)=>{const x=l.map((e,i)=>[e,i]).filter(([e])=>k?e.m===k:!MEALT.some(m=>m[0]===e.m));if(!k&&!x.length)return '';
    return `<section class="fd-m" data-k="fdm-${k||'x'}"><div class="fd-mh"><h3>${t}</h3>${x.length?`<span>${kc(x.reduce((a,[e])=>a+(+e.cal||0),0))} kcal</span>`:''}${k?`<button class="iconbtn flat" onclick="fdAdd('${k}')" aria-label="Add to ${t.toLowerCase()}">${ic('plus')}</button>`:''}</div>${x.map(([e,i])=>row(e,i)).join('')}</section>`;};
  const eat=lf.cal!=null||lf.protein!=null?(lf.protein>0?`${gr(lf.protein)} g protein to go`:lf.cal>0?`${kc(lf.cal)} kcal to go`:'Lighter ideas for the rest of the day'):'Ideas by shop, takeaway or cooking time';
  return `<div class="fd-top">${fdRing(cur)}${fdBars(cur)}</div>
    ${cur===todayStr()?(tab==='food'&&needMacroAsk()?fdAsk():adviceCard()):''}
    <button class="fd-eat" onclick="eatOpen()"><span class="lt"><b>What can I eat?</b><span>${eat}</span></span>${ic('right','chev')}</button>
    ${QF_ON?`<div class="fd-act">${fdActs()}</div>`:''}
    ${MEALT.map(m=>sec(m[0],m[1])).join('')}${sec('','Added earlier')}
    ${rest[0]>5||rest[1]>1?`<div class="fd-e still"><span class="lt"><b>${n.imp?'Brought in from MacroFactor':'Typed as a total'}</b><span>${gr(rest[1])} g protein</span></span><em>${kc(rest[0])}</em></div>`:''}
    <button class="lnk fd-r" onclick="swapSheet(sheetRough,{noFocus:true})">Just type the day's totals</button>`;}
function sheetFood(){return {title:'Food',noFocus:true,cls:'fd',body:fdBody(),foot:fdActs()};}
/* the same thing as a page of its own, with a day to step through */
function vFood(){const t=todayStr(),n=daysBetween(cur,t),d=new Date(cur+'T00:00:00'),nm=n===0?'Today':n===1?'Yesterday':DAYS[d.getDay()]+' '+nice(cur).a;
  return `<header class="hdr"><h1>Food</h1><div class="acts fd-day"><button class="iconbtn flat" onclick="fdDay(-1)" aria-label="Day before">${ic('left')}</button><button class="lnk" onclick="fdDay(0)" aria-label="${nm}${n?'. Back to today':''}">${nm}</button><button class="iconbtn flat" onclick="fdDay(1)" aria-label="Day after"${n<1?' disabled':''}>${ic('right')}</button></div></header>${tipHTML('food')}<div class="fd">${fdBody()}</div>`;}
function fdDay(n){const d=n?shift(cur,n):todayStr();if(d>todayStr())return;cur=d;refresh();}
function fdAsk(){return `<aside class="fd-ad" role="note"><b>Set daily targets?</b><p>Then this page shows what is left, and what to eat next.</p><div><button class="btn sm" onclick="openMacroAsk()">Set them</button><button class="btn sm ghost" onclick="maSkip()">Not now</button></div></aside>`;}
function maSkip(){D.prefs=Object.assign({},D.prefs||{},{macroAsked:true});quietSave();refresh();}
/* back to where the food list lives: the tab, or the sheet it was opened as */
function fdHome(){if(tab==='food'&&!QF_ON)closeSheet();else swapSheet(foodSheet(),{noFocus:true});}
function fdActs(){return `<button class="btn pri" onclick="fdAdd()">${ic('plus')} Add food</button><button class="btn fd-sc" onclick="fdAdd();scOpen()" aria-label="Scan a barcode">${ic('scan')}</button>`;}
function sheetRough(){const n=(D.nutrition||{})[cur]||{},g=D.macroGoals||{},f=(k,l,max,step,unit,c)=>numSlide('nu-'+k,l+(g[k]?` <span class="muted">· goal ${g[k]}</span>`:''),n[k],0,Math.max(max,(g[k]||0)*1.5),step,`sNutri('${k}',$v)`,unit,c,'—');
  return {title:"The day's totals",back:'fdHome()',noFocus:true,body:`<p class="muted small" style="margin-top:0">Close enough is fine. Use this on days you don't want to log each food.</p>${f('protein','Protein',300,5,'g','var(--pink)')}${f('cal','Calories',5000,25,'kcal','var(--papaya)')}${f('carb','Carbs',600,5,'g','var(--blue)')}${f('fat','Fat',200,1,'g','var(--yellow)')}`,foot:`<button class="btn pri" onclick="fdHome()">Done</button>`};}
/* ---------- add ---------- */
function fdAdd(m){AD={m:m||fdNow(),to:'day'};AD_Q='';swapSheet(sheetFdAdd,{noFocus:true});}
function closeAdd(){if(AD&&AD.to==='meal')swapSheet(sheetBuild,{noFocus:true});else{AD=null;fdHome();}}
function fdRow(F){const i=FL.push(F)-1,a=F.use!=null?F.use:F.u==='x'?1:null,v=a!=null?fdCalc(F,a):F.per;
  return `<div class="fd-f"><button class="fd-fo" onclick="fdPick(${i})"><span class="lt"><b>${esc(F.n)}</b><span>${[F.br?esc(F.br):'',a!=null?fdAmt(F,a):'per 100 '+F.u].filter(Boolean).join(', ')}</span></span><em>${kc(v[0])} kcal<b>${gr(v[1])} g</b></em></button>${a!=null?`<button class="iconbtn fd-p" onclick="fdQuick(${i},this)" aria-label="Add ${esc(F.n)}, ${fdAmt(F,a)}">${ic('plus')}</button>`:`<button class="iconbtn fd-p" onclick="fdPick(${i})" aria-label="Pick an amount of ${esc(F.n)}">${ic('right')}</button>`}</div>`;}
function fdResults(){FL=[];const q=AD_Q.trim();if(q.length>1){const r=fdSearch(q);
    return (r.length?r.map(fdRow).join(''):`<p class="mquiet">Nothing called "${esc(q)}" yet.</p>`)+`<button class="btn block" style="margin-top:12px" onclick="lbOpen({n:AD_Q.trim()})">${ic('plus')} Add it from the label</button>`;}
  const p=AD.to==='day'?fdPrev(AD.m):null,ms=(D.meals||[]).slice(),us=fdUsuals(12),day=p?(p.i===1?'yesterday':new Date(p.d+'T00:00:00').toLocaleDateString('en-GB',{weekday:'long'})):'';
  const common=PLAIN.filter(x=>x[7]&&/^(18-323|12-940|11-862|11-788|14-318|16-416|12-533|11-981|13-491)$/.test(x[0]));
  return (p?`<button class="fd-same" onclick="fdSame()"><span class="lt"><b>Same ${mealName(AD.m).toLowerCase()} as ${day}</b><span>${esc(p.l.map(e=>e.n).join(', ')).slice(0,90)}. ${kc(p.l.reduce((a,e)=>a+(+e.cal||0),0))} kcal, ${gr(p.l.reduce((a,e)=>a+(+e.protein||0),0))} g protein</span></span><i>${ic('plus')}</i></button>`:'')
    +(AD.to==='day'?`<div class="fd-h"><h3>Your meals</h3><button class="lnk" onclick="mbOpen()">New meal</button></div>${ms.length?ms.map(m=>{const i=FL.push(mealFood(m))-1;return `<div class="fd-f"><button class="fd-fo" onclick="mbOpen('${m.id}')" aria-label="Open ${esc(m.name)}"><span class="lt"><b>${esc(m.name)}</b><span>1 serving, tap to change</span></span><em>${kc(m.cal)} kcal<b>${gr(m.protein)} g</b></em></button><button class="iconbtn fd-p" onclick="fdQuick(${i},this)" aria-label="Add ${esc(m.name)}">${ic('plus')}</button></div>`;}).join(''):`<p class="muted small" style="margin:0 0 6px">Save something you cook often and it's one tap from then on.</p>`}`:'')
    +(us.length?`<div class="fd-h"><h3>You eat these a lot</h3></div>${us.map(fdRow).join('')}`:`<div class="fd-h"><h3>Everyday foods</h3></div>${common.map(x=>fdRow(plainFood(x))).join('')}`);}
function fdType(v){AD_Q=v;const el=document.getElementById('fd-res');if(el)el.innerHTML=fdResults();}
function sheetFdAdd(){if(!AD)return null;return {title:AD.to==='meal'?'Add ingredient':`Add to ${mealName(AD.m).toLowerCase()}`,back:'closeAdd()',noFocus:true,cls:'fd tall',body:`
  <div class="fd-find"><label class="search"><span class="sr-only">Search foods</span>${ic('search')}<input id="fd-q" class="inp" type="search" autocomplete="off" autocorrect="off" enterkeyhint="search" placeholder="Search foods" value="${esc(AD_Q)}" oninput="fdType(this.value)"></label><button class="btn pri" onclick="scOpen()">${ic('scan')} Scan</button></div>
  <div id="fd-res">${fdResults()}</div>`};}
function fdSame(){const p=fdPrev(AD.m),nm=mealName(AD.m);if(!p)return;bkSnap(`${nm} added`);fdRepeat(AD.m);AD=null;fdHome();refresh();}
/* one tap: the amount used last time */
function fdQuick(i,b){const F=FL[i];if(!F)return;const a=F.use!=null?F.use:1;if(AD&&AD.to==='meal'){mbAdd(F,a);return;}
  if(b)b.classList.add('ok');fdLog(F,a,AD.m);}
/* ---------- amount ---------- */
function fdStart(F){return F.use!=null?F.use:F.sz&&F.sz.length?F.sz[0][1]:F.u==='x'?1:100;}
function fdPick(i){const F=FL[i];if(F)amOpen(F);}
function amOpen(F,edit){FA={F,a:edit?edit.a:fdStart(F),m:edit?edit.m:(AD&&AD.m)||fdNow(),i:edit?edit.i:null};swapSheet(sheetAmount,{noFocus:true});}
function fdOpenEntry(i){const e=fdList(cur)[i];if(!e)return;AD=null;amOpen(fdOf(e),{a:+e.a||1,m:e.m||fdNow(),i});}
function amBack(){const e=FA&&FA.i!=null;FA=null;if(e||!AD)fdHome();else swapSheet(sheetFdAdd,{noFocus:true});}
function amSet(a){a=+String(a).replace(',','.');if(!(a>0))a=FA.F.u==='x'?.5:5;FA.a=r1(Math.min(FA.F.u==='x'?50:5000,a));renderSheet();}
function amStep(n){const x=FA.F.u==='x',s=x?.5:FA.a<50?5:10;amSet(Math.max(s,FA.a+n*s));}
function amNums(){const v=fdCalc(FA.F,FA.a),lf=fdLeft(cur),was=FA.i!=null?(fdList(cur)[FA.i]||{}):{},pl=lf.protein!=null?lf.protein+(+was.protein||0)-v[1]:null,cl=lf.cal!=null?lf.cal+(+was.cal||0)-v[0]:null;
  return `<div class="fd-4">${[['kcal',kc(v[0]),'var(--tx)'],['protein',gr(v[1])+' g','#FF6B7B'],['carbs',gr(v[2])+' g','#6BA3F5'],['fat',gr(v[3])+' g','var(--yellow)']].map(x=>`<div style="--c:${x[2]}"><b>${x[1]}</b><span>${x[0]}</span></div>`).join('')}</div>${AD&&AD.to==='meal'?'':`<p class="fd-left">${cl!=null||pl!=null?`After this: ${[cl!=null?(cl>=0?kc(cl)+' kcal left':kc(-cl)+' kcal over'):'',pl!=null?(pl>0?gr(pl)+' g protein to go':'protein done'):''].filter(Boolean).join(', ')}`:''}</p>`}`;}
function amLive(v){const a=+String(v).replace(',','.');if(!(a>0))return;FA.a=a;const el=document.getElementById('am-n');if(el)el.innerHTML=amNums();}
function fdSrc(F){if(F.s==='chain'){const c=CHAINS.concat(typeof LOCAL!=='undefined'?[LOCAL]:[]).find(x=>x.n===F.br);return c?`${c.src}, read ${chSeen(c)}.${c.note?' '+c.note:''}`:'Restaurant figures';}return FSRC[F.s]||'';}
function chSeen(c){return MONF[+c.seen.slice(5)-1]+' '+c.seen.slice(0,4);}
function sheetAmount(){if(!FA)return null;const F=FA.F,x=F.u==='x',toMeal=AD&&AD.to==='meal'&&FA.i==null,sz=(F.sz||[]).slice(0,4),ck=F.bc&&!F.ok,c=fdCheck(F.per,!x);
  if(!sz.length)(x?[1,2,3]:[50,100,200]).forEach(n=>sz.push([x?String(n):n+' '+F.u,n]));else if(!x&&sz.length<3&&!sz.some(s=>s[1]===100))sz.push(['100 '+F.u,100]);if(F.use&&!sz.some(s=>s[1]===F.use))sz.unshift(['Usual, '+fdAmt(F,F.use),F.use]);
  return {title:esc(F.n),back:'amBack()',noFocus:true,cls:'fd',body:`<p class="muted small" style="margin:0 0 14px">${[F.br?esc(F.br):'',esc(fdSrc(F))].filter(Boolean).join('. ')}</p>
    <div class="fd-am"><button class="iconbtn" onclick="amStep(-1)" aria-label="Less">${ic('minus')}</button><label><span class="sr-only">Amount</span><input id="am-a" type="text" inputmode="decimal" value="${r1(FA.a)}" onfocus="this.select()" oninput="amLive(this.value)" onchange="amSet(this.value)"><span>${x?esc(F.pn||'portion')+(FA.a===1?'':'s'):F.u}</span></label><button class="iconbtn" onclick="amStep(1)" aria-label="More">${ic('plus')}</button></div>
    <div class="chiprow fd-sz">${sz.slice(0,4).map(s=>`<button class="chip${FA.a===s[1]?' on':''}" onclick="amSet(${s[1]})">${esc(s[0])}</button>`).join('')}</div>
    <div id="am-n">${amNums()}</div>
    ${ck?`<div class="fd-ck${c.bad?' bad':''}"><b>${c.bad?'This one looks wrong':'Does this match the label?'}</b><p>Per 100 ${F.u}: ${kc(F.per[0])} kcal, ${r1(F.per[1])} g protein, ${r1(F.per[2])} g carbs, ${r1(F.per[3])} g fat${c.bad?'. '+c.t:''}</p><div><button class="btn sm" onclick="amOk()">Yes, it matches</button><button class="btn sm" onclick="lbOpen(FA.F)">Fix it</button></div><p>You only check a food once.</p></div>`
      :F.s==='off'||F.s==='label'?`<button class="lnk" onclick="lbOpen(FA.F)">Change the label numbers</button>`:''}
    ${toMeal?'':`<div class="lab" style="margin-top:18px">Meal</div><div class="fd-ml">${MEALT.map(m=>`<button class="chip${FA.m===m[0]?' on':''}" aria-pressed="${FA.m===m[0]}" onclick="FA.m='${m[0]}';renderSheet()">${m[1]}</button>`).join('')}</div>`}`,
   foot:`${FA.i!=null?`<button class="btn" onclick="amDel()" style="color:#FF9AA8">Remove</button>`:''}<button class="btn pri" onclick="amSave()">${FA.i!=null?'Save':toMeal?'Add to meal':`Add to ${mealName(FA.m).toLowerCase()}`}</button>`};}
function amOk(){FA.F=Object.assign({},FA.F,{ok:1});if((D.foods||{})[FA.F.id])fdKeep(FA.F);save();renderSheet();}
function amDel(){const i=FA.i;FA=null;fdHome();fdDel(i);}
function amSave(){const f=FA;amCommit();if(!(f.a>0))return;if(f.i!=null){fdEdit(f.i,f.F,f.a,f.m);FA=null;fdHome();return;}
  if(AD&&AD.to==='meal'){FA=null;if(f.F.bc)fdKeep(f.F);mbAdd(f.F,f.a);return;}fdLog(f.F,f.a,f.m);FA=null;AD=null;fdHome();}
function amCommit(){const el=document.getElementById('am-a');if(el){const a=+String(el.value).replace(',','.');if(a>0)FA.a=r1(a);}}
/* ---------- the label, typed once ---------- */
function lbOpen(F){F=F||{};LB={id:F.id||null,bc:F.bc||null,br:F.br||'',n:F.n||'',u:F.u||'g',v:(F.per||[]).map(x=>x===0||x?String(r1(x)):''),sz:F.sz&&F.sz[0]?String(F.sz[0][1]):'',use:F.use,edit:!!F.per,from:FA?'am':'add',err:''};while(LB.v.length<4)LB.v.push('');swapSheet(sheetLabel,{noFocus:true});}
function lbBack(){const f=LB&&LB.from;LB=null;if(f==='am'&&FA)swapSheet(sheetAmount,{noFocus:true});else{if(!AD)AD={m:fdNow(),to:'day'};swapSheet(sheetFdAdd,{noFocus:true});}}
function lbPer(){return LB.v.map(x=>{const v=parseFloat(String(x).replace(',','.'));return v>=0?v:0;});}
function lbNote(){const c=fdCheck(lbPer(),LB.u!=='x');return `<p class="fd-note${c.bad?' bad':c.ok?' ok':''}" role="status">${c.ok?ic('check'):c.bad?ic('alert'):''}<span>${LB.err||c.t}</span></p>`;}
function lbLive(i,v){LB.v[i]=v;LB.err='';const el=document.getElementById('lb-c');if(el)el.innerHTML=lbNote();}
function sheetLabel(){if(!LB)return null;const x=LB.u==='x',row=(i,l,u)=>`<label class="lb-r"><span>${l}</span><span><input type="text" inputmode="decimal" value="${esc(LB.v[i])}" placeholder="0" onfocus="this.select()" oninput="lbLive(${i},this.value)" aria-label="${l}, ${u}"> ${u}</span></label>`;
  return {title:LB.edit?'Fix the label':'Copy the label once',back:'lbBack()',noFocus:true,cls:'fd',body:`<p class="muted small" style="margin:0 0 12px">${LB.bc?'After this, scanning it works every time on this phone.':'After this it shows up in search.'}</p>
    <div class="field"><label for="lb-n">Name</label><input id="lb-n" class="inp" maxlength="60" value="${esc(LB.n)}" placeholder="What is it?" oninput="LB.n=this.value"></div>
    <div class="chiprow" style="margin:14px 0">${[['g','Per 100 g'],['ml','Per 100 ml'],['x','Per portion']].map(u=>`<button class="chip${LB.u===u[0]?' on':''}" aria-pressed="${LB.u===u[0]}" onclick="LB.u='${u[0]}';renderSheet()">${u[1]}</button>`).join('')}</div>
    <div class="lb"><div class="lb-h"><b>Nutrition</b><span>${x?'Per portion':'Per 100 '+LB.u}</span></div>${row(0,'Calories','kcal')}${row(3,'Fat','g')}${row(2,'Carbs','g')}${row(1,'Protein','g')}</div><div id="lb-c">${lbNote()}</div>
    ${x?'':`<div class="field"><label for="lb-s">Your usual amount (optional)</label><input id="lb-s" class="inp num" type="text" inputmode="decimal" value="${esc(LB.sz)}" placeholder="e.g. 150" oninput="LB.sz=this.value"></div>`}`,foot:`<button class="btn pri" onclick="lbSave()">Save and pick amount</button>`};}
function lbSave(){const per=lbPer(),n=String(LB.n||'').trim();LB.err=!n?'Give it a name first.':!per.some(v=>v>0)?'Type the numbers from the label.':'';if(LB.err){const el=document.getElementById('lb-c');if(el)el.innerHTML=`<p class="fd-note bad" role="alert">${ic('alert')}<span>${LB.err}</span></p>`;return;}
  if(!per[0])per[0]=Math.round(per[1]*4+per[2]*4+per[3]*9);const s=parseFloat(String(LB.sz).replace(',','.')),F={id:LB.id||(LB.bc?'bc:'+LB.bc:'me:'+uid()),n,br:LB.br||undefined,u:LB.u,per,s:LB.bc?'label':'me',bc:LB.bc||undefined,ok:1};
  if(LB.use!=null&&(D.foods[F.id]||{}).u===F.u)F.use=LB.use;else F.use=null;if(LB.u==='x')F.pn='portion';else if(s>0)F.sz=[['Usual, '+Math.round(s)+' '+LB.u,s]];else F.sz=null;if(LB.use==null&&(D.foods||{})[F.id])F.cnt=(D.foods[F.id].cnt||0);
  const K=fdKeep(F),was=FA;save();LB=null;if(was&&was.i!=null){FA=Object.assign(was,{F:K});if(K.u==='x'&&FA.a>50)FA.a=1;swapSheet(sheetAmount,{noFocus:true});}else amOpen(K);}
/* ---------- build a meal ---------- */
function mbOpen(id){const m=id?(D.meals||[]).find(x=>x.id===id):null;if(m&&!(m.items||[]).length){openMeal(id);return;}
  MB=m?{id:m.id,name:m.name,serv:m.serv||1,items:JSON.parse(JSON.stringify(m.items))}:{id:null,name:'',serv:1,items:[]};swapSheet(sheetBuild,{noFocus:true});}
function mbSum(){const t=[0,0,0,0];MB.items.forEach(x=>fdCalc(x,x.a).forEach((v,i)=>{t[i]+=v;}));return t.map(v=>r1(v/MB.serv));}
function mbAdd(F,a){MB.items.push({id:F.id,n:F.n,u:F.u,pn:F.pn,per:F.per.slice(),a});AD={m:AD?AD.m:fdNow(),to:'day'};swapSheet(sheetBuild,{noFocus:true});}
function mbFind(scan){AD={m:AD?AD.m:fdNow(),to:'meal'};AD_Q='';if(scan)scOpen();else swapSheet(sheetFdAdd,{noFocus:true});}
function mbAmt(i,v){const a=+String(v).replace(',','.');if(a>0)MB.items[i].a=r1(a);renderSheet();}
function mbLeave(){MB=null;if(!AD)AD={m:fdNow(),to:'day'};AD.to='day';swapSheet(sheetFdAdd,{noFocus:true});}
function sheetBuild(){if(!MB)return null;const t=mbSum(),mk=MAC.reduce((a,m,i)=>a+t[i+1]*m[3],0);
  return {title:MB.id?'Edit meal':'New meal',back:'mbLeave()',noFocus:true,cls:'fd',body:`<div class="field"><label for="mb-n">Name</label><input id="mb-n" class="inp" maxlength="40" value="${esc(MB.name)}" placeholder="e.g. Chicken rice bowl" oninput="MB.name=this.value"></div>
    ${MB.items.length?`<div class="mb-t"><b>${kc(t[0])}</b><span>kcal a serving</span></div><div class="mb-b" aria-hidden="true">${mk?MAC.map((m,i)=>`<i style="flex:${(t[i+1]*m[3]/mk).toFixed(3)} 0 0;background:${m[2]}"></i>`).join(''):''}</div><div class="mb-m"><span><b>${gr(t[1])} g</b> protein</span><span><b>${gr(t[2])} g</b> carbs</span><span><b>${gr(t[3])} g</b> fat</span></div>
    <div class="mb-s"><b>Makes</b><button class="iconbtn" onclick="MB.serv=Math.max(1,MB.serv-1);renderSheet()" aria-label="One serving fewer">${ic('minus')}</button><span>${plural(MB.serv,'serving')}</span><button class="iconbtn" onclick="MB.serv=Math.min(20,MB.serv+1);renderSheet()" aria-label="One serving more">${ic('plus')}</button></div>
    ${MB.items.map((x,i)=>`<div class="mb-i"><span class="lt"><b>${esc(x.n)}</b><span>${kc(fdCalc(x,x.a)[0])} kcal</span></span><label><span class="sr-only">Amount of ${esc(x.n)}</span><input type="text" inputmode="decimal" value="${r1(x.a)}" onfocus="this.select()" onchange="mbAmt(${i},this.value)">${x.u==='x'?'x':x.u}</label><button class="iconbtn flat" onclick="MB.items.splice(${i},1);renderSheet()" aria-label="Remove ${esc(x.n)}">${ic('x')}</button></div>`).join('')}`:`<p class="muted" style="margin:16px 2px">Add what goes in it. Weigh things raw or cooked, just pick the matching food.</p>`}
    <div class="row" style="gap:10px;margin-top:14px"><button class="btn grow" onclick="mbFind()">${ic('plus')} Ingredient</button><button class="btn grow" onclick="mbFind(true)">${ic('scan')} Scan</button></div>
    ${MB.items.length||MB.id?'':`<button class="lnk fd-r" onclick="openMeal()">I already know the numbers</button>`}
    ${MB.id?`<button class="btn ghost block hold" style="color:#FF9AA8;margin-top:12px" data-hold="delMeal('${MB.id}')" aria-label="Hold to delete meal">${ic('trash')} Hold to delete meal</button>`:''}`,foot:`<button class="btn pri" onclick="mbSave()"${MB.items.length?'':' disabled'}>Save meal</button>`};}
function mbSave(){const nm=String(MB.name||'').trim();if(!nm){toast('Give it a name','','bad');const e=document.getElementById('mb-n');if(e)e.focus();return;}const t=mbSum(),m={id:MB.id||uid(),name:nm,cal:Math.round(t[0]),protein:t[1],carb:t[2],fat:t[3],items:MB.items,serv:MB.serv};
  D.meals=D.meals||[];const i=D.meals.findIndex(x=>x.id===m.id);if(i>-1)D.meals[i]=m;else D.meals.push(m);save();mbLeave();toast('Meal saved',`${esc(nm)}, one tap from now on`);}
/* a meal saved as four numbers only */
let MEAL=null;
function openMeal(id){const m=id?(D.meals||[]).find(x=>x.id===id):null;MEAL=m?Object.assign({},m):{id:null,name:MB?MB.name:'',cal:null,protein:null,carb:null,fat:null};swapSheet(sheetMeal,{noFocus:true});}
function sheetMeal(){const m=MEAL;if(!m)return null;return {title:m.id?'Edit meal':'New meal',back:'mbLeave()',noFocus:true,body:`
  <div class="field" style="margin-bottom:14px"><label for="ml-n">Name</label><input id="ml-n" class="inp" value="${esc(m.name)}" maxlength="40" placeholder="e.g. Chicken rice bowl" oninput="MEAL.name=this.value"></div>
  ${numSlide('ml-cal','Calories',m.cal,0,2000,10,"MEAL.cal=+$v",'kcal','var(--papaya)')}${numSlide('ml-protein','Protein',m.protein,0,150,1,"MEAL.protein=+$v",'g','var(--pink)')}${numSlide('ml-carb','Carbs',m.carb,0,250,1,"MEAL.carb=+$v",'g','var(--blue)')}${numSlide('ml-fat','Fat',m.fat,0,100,1,"MEAL.fat=+$v",'g','var(--yellow)')}
  ${m.id?`<button class="btn ghost block hold" style="color:#FF9AA8" data-hold="delMeal('${m.id}')" aria-label="Hold to delete meal">${ic('trash')} Hold to delete meal</button>`:''}`,foot:`<button class="btn pri" onclick="saveMeal()">Save meal</button>`};}
function saveMeal(){const m=MEAL;if(!m)return;m.name=String(m.name||'').trim();if(!m.name){toast('Give it a name','','bad');return;}D.meals=D.meals||[];
  if(m.id){const i=D.meals.findIndex(x=>x.id===m.id);if(i>-1)D.meals[i]=m;}else{m.id=uid();D.meals.push(m);}MEAL=null;save();mbLeave();}
function delMeal(id){snapUndo('Meal');D.meals=(D.meals||[]).filter(x=>x.id!==id);save();MEAL=null;mbLeave();}
