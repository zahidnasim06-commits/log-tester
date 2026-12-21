/* =====================================================================
   T2.3 Progress: four tabs, a drawn muscle map, study, tips.
   ===================================================================== */
const HEAT=[[0,[60,130,232]],[.35,[47,180,87]],[.65,[242,194,48]],[1,[224,56,75]]];
function heatAt(t){t=Math.max(0,Math.min(1,t));for(let i=1;i<HEAT.length;i++){if(t<=HEAT[i][0]){const [a,ca]=HEAT[i-1],[b,cb]=HEAT[i],f=(t-a)/((b-a)||1);return 'rgb('+ca.map((v,k)=>Math.round(v+(cb[k]-v)*f)).join(',')+')';}}return 'rgb(255,61,110)';}
let MMODE='week',MSIDE='front',M_ALL=false;
const BIG_M=new Set(['chest','back','lats','quads','hamstrings','glutes']);
/* recovery: how far each muscle is back to fresh, 0 = just trained, 1 = fresh. Bigger muscles take longer. */
function muscleFresh(k){const l=muscleLastOn(k,todayStr());if(!l)return 1;const days=daysBetween(l,todayStr()),need=BIG_M.has(k)?3:2;return Math.max(0,Math.min(1,days/need));}
function mapVals(){if(MMODE==='rec'){const o={};MUSCLES.forEach(m=>o[m.k]=muscleFresh(m.k));return o;}return muscleSetsAt(todayStr(),7);}
function mapColour(k,v){if(MMODE==='rec')return heatAt(1-v);return v>0?heatAt(Math.min(1,v/20)):null;}
function mapPick(k){MAP_SEL=MAP_SEL===k?null:k;refresh();}
function mapSide(s){MSIDE=s||(MSIDE==='front'?'back':'front');const f=document.getElementById('mflip');if(f){f.classList.toggle('back',MSIDE==='back');document.querySelectorAll('.mside button').forEach(b=>b.classList.toggle('on',b.dataset.s===MSIDE));}}
function bodyMapCard(){
  const vals=mapVals(),wk=muscleSetsAt(todayStr(),7),tot=MUSCLES.reduce((a,m)=>a+(wk[m.k]||0),0),anim=ANIM;
  const sel=MAP_SEL?(()=>{const k=MAP_SEL,l=muscleLastOn(k,todayStr()),top=muscleTop(k,todayStr(),7)[0],f=muscleFresh(k);
    return `<div class="minfo"><b>${muscleName(k)}</b><span>${fmtSets(wk[k]||0)} sets this week</span><span>${l?'Last trained '+(daysBetween(l,todayStr())===0?'today':daysBetween(l,todayStr())===1?'yesterday':nice(l).a):'Not trained yet'}</span>${top?`<span>Top exercise: ${esc(top)}</span>`:''}${MMODE==='rec'?`<span>${f>=1?'Fresh':'About '+Math.round(f*100)+'% recovered'}</span>`:''}</div>`;})():'';
  const trained=MUSCLES.map(m=>({...m,s:wk[m.k]||0})).filter(m=>m.s>0).sort((a,b)=>b.s-a.s),un=MUSCLES.filter(m=>!(wk[m.k]>0));
  const list=MMODE==='rec'
    ?MUSCLES.map(m=>({...m,f:muscleFresh(m.k)})).filter(m=>m.f<1).sort((a,b)=>a.f-b.f).map(m=>`<button class="mrow2" onclick="mapPick('${m.k}')"><span class="mn">${m.n}</span><span class="mb2"><i style="width:${Math.round(m.f*100)}%;background:${heatAt(1-m.f)}"></i></span><span class="mv">${Math.round(m.f*100)}%</span></button>`).join('')||'<p class="mquiet">Every muscle is fresh.</p>'
    :tot<3?`<p class="mquiet">${tot?`Only ${fmtSets(tot)} sets in the last 7 days.`:'Nothing trained in the last 7 days.'} The map fills in as you log.</p>`
    :trained.map(m=>`<button class="mrow2${MAP_SEL===m.k?' sel':''}" onclick="mapPick('${m.k}')"><span class="mn">${m.n}</span><span class="mb2"><i style="width:${Math.min(100,m.s/20*100).toFixed(0)}%;background:${heatAt(Math.min(1,m.s/20))}"></i></span><span class="mv">${fmtSets(m.s)}</span></button>`).join('')
      +(un.length?`<button class="mun" onclick="M_ALL=!M_ALL;refresh()">${M_ALL?un.map(m=>`<span>${m.n} · 0</span>`).join(''):`Not trained: ${un.map(m=>m.n.toLowerCase()).join(', ')}`}</button>`:'');
  return `<div class="mtop"><div class="seg2" role="tablist"><button class="${MMODE==='week'?'on':''}" onclick="MMODE='week';refresh()">This week</button><button class="${MMODE==='rec'?'on':''}" onclick="MMODE='rec';refresh()">Recovery</button></div>
      <div class="mside"><button data-s="front" class="${MSIDE==='front'?'on':''}" onclick="mapSide('front')">Front</button><button data-s="back" class="${MSIDE==='back'?'on':''}" onclick="mapSide('back')">Back</button></div></div>
    <div class="mstage" id="mstage"><div class="mflip${MSIDE==='back'?' back':''}" id="mflip"><div class="mface">${bodySvg('front',vals,anim)}</div><div class="mface mb">${bodySvg('back',vals,anim)}</div></div></div>
    <div class="mkey"><span>${MMODE==='rec'?'Just trained':'0'}</span><i style="background:linear-gradient(90deg,${MMODE==='rec'?[1,.75,.5,.25,0].map(heatAt).join(','):[0,.25,.5,.75,1].map(heatAt).join(',')})"></i><span>${MMODE==='rec'?'Fresh':'20+ sets'}</span></div>
    ${sel}<div class="mlist2">${list}</div>`;}
/* swipe the body to turn it round */
(function(){let s=null;document.addEventListener('pointerdown',e=>{const st=e.target.closest&&e.target.closest('#mstage');if(!st)return;s={x:e.clientX,y:e.clientY,t:Date.now()};},{passive:true});
  document.addEventListener('pointerup',e=>{if(!s)return;const dx=e.clientX-s.x,dy=e.clientY-s.y;s=null;if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.4){mapSide();MAP_SWIPED=Date.now();}},{passive:true});
  document.addEventListener('click',e=>{if(Date.now()-MAP_SWIPED<350&&e.target.closest&&e.target.closest('#mstage')){e.stopPropagation();e.preventDefault();}},true);})();
let MAP_SWIPED=0;

/* ---------- study: tap a module to start its timer ---------- */
function modDeadline(m){const up=deadlinesUp();return up.find(x=>x.mod===m.id)||up.find(x=>!x.mod&&bkNorm(x.title).includes(bkNorm(m.name)))||null;}
function dlIn(x){const n=daysBetween(todayStr(),x.date);return n===0?'today':n===1?'tomorrow':'in '+n+' days';}
function studyCard(){const ws=weekStart(todayStr()),tot=studyWeekMin(ws),tt=studyWeekTarget(),ms=mods();
  const head=`<div class="st">Study this week<button class="lnk" onclick="openStudy()">All modules</button></div>`;
  if(!tot){const near=ms.map(m=>({m,d:modDeadline(m)})).filter(x=>x.d).sort((a,b)=>a.d.date.localeCompare(b.d.date))[0],m=near?near.m:ms[0];
    return `${head}<div class="sline" style="--c:${m?m.c:'var(--teal)'}"><span>${near?`Nothing studied yet this week. <b>${esc(m.name)}</b> is due ${dlIn(near.d)}.`:'Nothing studied yet this week.'}</span>${m?`<button class="btn sm" onclick="focusStart('${m.id}')">${ic('play')} ${esc(m.name)}</button>`:''}</div>`;}
  return `${head}<div class="sweek"><b>${hm(tot)}</b>${tt?`<span>of ${hm(tt)}</span>`:''}</div>
    <div class="smods">${ms.map(m=>{const wm=studyWeekMin(ws,m.id),pct=m.target?Math.min(100,wm/m.target*100):0,d=modDeadline(m),run=D.focus&&D.focus.mod===m.id&&D.focus.run;
      return `<button class="smod${run?' run':''}" style="--c:${m.c}" onclick="focusStart('${m.id}')" aria-label="Start the ${esc(m.name)} timer"><span class="smt"><b>${esc(m.name)}</b>${d?`<em>${esc(dlIn(d))}</em>`:''}<span>${run?'Timing…':hm(wm)+(m.target?' of '+hm(m.target):'')}</span></span><span class="smb"><i style="width:${pct.toFixed(0)}%"></i></span></button>`;}).join('')}</div>`;}

/* ---------- Worth knowing: each tip has one action; swipe one away for a week ---------- */
let TIPS_MORE=false;
function tipHidden(k){const h=((D.prefs||{}).tipHide||{})[k];return !!(h&&daysBetween(h,todayStr())<7);}
function hideTip(k){const h=Object.assign({},(D.prefs||{}).tipHide||{});h[k]=todayStr();D.prefs=Object.assign({},D.prefs||{},{tipHide:h});quietSave();refresh();toast('Hidden for a week','It comes back if it still applies.');}
function planSpot(name){for(const p of planDays()){const j=p.ex.findIndex(e=>e.name===name);if(j>-1)return [p.id,j];}return null;}
function _topInsights(){
  const out=[],st=stalledExercises(),dl=deloadFlag(),sc=skipStats(),fc=mainLifts().map(n=>forecast(n)).filter(Boolean);
  const up=fc.filter(f=>f.date).sort((a,b)=>a.date.localeCompare(b.date))[0];
  if(up)out.push({k:'up:'+up.name,i:'progress',c:'var(--green)',t:`<b>${esc(up.name)}</b> is trending up ${kg(up.slopeWeek)} ${U()} a week (est. 1-rep max). On this pace you reach <b>${kg(up.next)} ${U()}</b> around ${partOfMonth(up.date)}.`,a:['See the lift',`LIFT_SEL=${JSON.stringify(up.name).replace(/"/g,'&quot;')};setPTab('lifts')`]});
  const last=lastSessionBefore(shift(todayStr(),1)),idle=last?daysBetween(last,todayStr()):null;
  if(idle!=null&&idle>=14)out.push({k:'idle',i:'timer',c:'var(--yellow)',t:`No sessions for ${Math.round(idle/7)} weeks. Targets start at 90% when you're back, so the first week feels good.`,a:['Start a session',"T('train')"]});
  if(dl)out.push({k:'dl:'+dl.type,i:'alert',c:'var(--yellow)',t:`Your ${esc(tLabel(dl.type))} sessions have dropped three times running. A lighter week could help.`,a:['Lighter week',`setDeload('${weekStart(todayStr())}',true)`]});
  if(st.length){const sp=planSpot(st[0].name);out.push({k:'st:'+st[0].name,i:'pause',c:'var(--blue)',t:`Stuck at the same weight for 3 sessions: <b>${st.slice(0,3).map(x=>esc(x.name)).join(', ')}</b>. Try adding a rep before more weight, or swap the exercise for a few weeks.`,a:['Swap exercise',sp?`openDeckEx('${sp[0]}',${sp[1]})`:"T('train')"]});}
  const tags=Object.entries(sc.tags).filter(([k])=>k!=='Untagged').sort((a,b)=>b[1]-a[1]);if(tags.length&&tags[0][1]>=3)out.push({k:'skip',i:'skip',c:'var(--red)',t:`Most common reason for skipping: <b>${esc(tags[0][0])}</b> (${tags[0][1]} times).`,a:['See skips',"S_F='skip';openSearch()"]});
  const ml=mealTiming();if(ml&&ml.pctLate>=40)out.push({k:'meal',i:'food',c:'var(--pink)',t:`${ml.pctLate}% of logged days had a meal after 8pm.`,a:['Open food',"openLog('food')"]});
  const dups=possibleDupExercises();if(dups.length)out.push({k:'dup',i:'info',c:'var(--tx2)',t:`Some exercise names look alike (e.g. "${esc(dups[0].a)}" and "${esc(dups[0].b)}"), which splits their history. Use one name for both.`,a:['Find them',`SEARCH_Q=${JSON.stringify(dups[0].a).replace(/"/g,'&quot;')};openSearch()`]});
  return out.filter(x=>!tipHidden(x.k));}
function tipsHTML(){const all=topInsights(),list=TIPS_MORE?all:all.slice(0,3);
  if(!all.length)return `<p class="mquiet">Nothing to flag right now. Tips show up as patterns appear.</p>`;
  return `<div class="tips">${list.map(x=>`<div class="tip" data-k="tip-${esc(x.k)}" data-tip="${esc(x.k)}" style="--c:${x.c}"><span class="tip-ic">${ic(x.i)}</span><div class="tip-b"><p>${x.t}</p>${x.a?`<button class="tip-a" onclick="${x.a[1]}">${x.a[0]} ${ic('right')}</button>`:''}</div></div>`).join('')}</div>
    ${all.length>3?`<button class="tip-more" onclick="TIPS_MORE=!TIPS_MORE;refresh()">${TIPS_MORE?'Show fewer':'More ('+(all.length-3)+')'}</button>`:''}`;}
(function(){let s=null;
  document.addEventListener('pointerdown',e=>{const t=e.target.closest&&e.target.closest('.tip');if(!t||e.target.closest('button'))return;s={t,x:e.clientX,y:e.clientY,on:false};},{passive:true});
  document.addEventListener('pointermove',e=>{if(!s)return;const dx=e.clientX-s.x,dy=e.clientY-s.y;if(!s.on){if(Math.abs(dx)<12||Math.abs(dx)<Math.abs(dy)*1.5)return;s.on=true;}
    s.dx=Math.min(0,dx);s.t.style.transform=`translateX(${s.dx}px)`;s.t.style.opacity=String(Math.max(.2,1+s.dx/220));},{passive:true});
  const end=()=>{if(!s)return;const {t,dx,on}=s;s=null;if(on&&dx<-90){t.style.transform='translateX(-110%)';t.style.opacity='0';setTimeout(()=>hideTip(t.dataset.tip),180);}else{t.style.transform='';t.style.opacity='';}};
  document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);})();
function vOverview(){
  const ws=REVIEW_WS||weekStart(todayStr());
  return `<div class="st">Your week<span class="row" style="gap:0"><button class="iconbtn flat" onclick="REVIEW_WS=shift('${ws}',-7);refresh()" aria-label="Previous week">${ic('left')}</button>
      <button class="iconbtn flat" ${ws>=weekStart(todayStr())?'disabled style="opacity:.35"':''} onclick="REVIEW_WS=shift('${ws}',7);refresh()" aria-label="Next week">${ic('right')}</button></span></div>
    ${reviewCard(ws,true)}
    <div class="st">Muscles</div>${bodyMapCard()}
    ${studyCard()}
    <div class="st">Worth knowing</div>${tipsHTML()}
    <button class="btn block ghost" style="margin-top:8px" onclick="openAllInsights()">${ic('progress')} All stats and patterns</button>`;}

/* ---------- Lifts: PB cards, ranks ---------- */
const RANKS=[{l:'Beginner',c:'#9A9A94'},{l:'Novice',c:'#2FB457'},{l:'Intermediate',c:'#3C82E8'},{l:'Advanced',c:'#F2C230'},{l:'Elite',c:'#E0384B'}];
function rankIdx(label){return Math.max(0,RANKS.findIndex(r=>r.l===label));}
function rankBadge(i,size,grey){const r=RANKS[i]||RANKS[0],s=size||40,c=grey?'#38383C':r.c;
  const chev=Array.from({length:i+1},(_,k)=>`<path d="M14 ${31-k*5}l6-4 6 4" fill="none" stroke="${grey?'#7E7E79':'#0D0D0E'}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
  return `<svg class="rbadge" width="${s}" height="${s}" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2l15 7v11c0 9-6.5 15.5-15 18C11.5 35.5 5 29 5 20V9z" fill="${c}"/>${chev}</svg>`;}
let RANK_ALL=false;


/* full-screen badge when a set in a session moves you up a rank */


function showLevelUp(name,i,w){const r=RANKS[i],el=document.createElement('div');el.className='lvup';el.setAttribute('role','dialog');el.setAttribute('aria-label','New rank');
  el.innerHTML=`<div class="lvup-in" style="--c:${r.c}">${rankBadge(i,132)}<div class="lvup-k">New rank</div><h2>${r.l}</h2><p>${esc(name)}</p>${w?`<div class="lvup-bar">${loadVisual(name,w,{w:300,h:100,anim:true})}</div>`:''}<button class="btn pri big" onclick="this.closest('.lvup').remove()">Nice</button></div>`;
  document.body.appendChild(el);requestAnimationFrame(()=>el.classList.add('in'));try{burst();}catch(e){}}
/* PB cards: same look, with a small history line, honest rep wording and a useful back */
function flipPB(el){el.classList.toggle('flipped');if(!P().flipSeen){D.prefs=Object.assign({},D.prefs||{},{flipSeen:1});quietSave();}}
function openLiftHistory(name){LIFT_SEL=name;PTAB='lifts';T('progress');setTimeout(()=>{const el=document.getElementById('liftSel');if(el)el.scrollIntoView({behavior:'smooth',block:'center'});},120);}
function holoCard(c,i){
  const r=+c.best.reps||0,e1=r>1?Math.round(c.best.top*(1+r/30)*2)/2:null,isNew=daysBetween(c.best.d,todayStr())<=14;
  const gain=Math.round((c.best.top-c.first.top)*10)/10,last=c.arr.slice(-12),mx=Math.max(...last.map(x=>x.top)),mn=Math.min(...last.map(x=>x.top));
  const pts=last.map((x,k)=>`${(k/(Math.max(1,last.length-1))*100).toFixed(1)},${(34-((x.top-mn)/((mx-mn)||1))*30).toFixed(1)}`).join(' ');
  const rk=strengthRank(c.name),ri=rk&&rk.started?rankIdx(rk.level):-1,mon=d=>MON[+d.slice(5,7)-1]+' '+d.slice(0,4),nm=JSON.stringify(c.name).replace(/"/g,'&quot;');
  const five=c.arr.slice(-5).reverse();
  return `<div class="holo${isNew?' is-new':''}" data-i="${i}" role="button" tabindex="0" aria-label="${esc(c.name)} personal best ${kg(c.best.top)} ${U()}. Tap for details." onclick="openPBView(${i})" onkeydown="if(event.key==='Enter'){openPBView(${i});}"><div class="holo-tilt"><div class="holo-in">
    <div class="holo-face holo-front"><div class="holo-foil"></div><div class="holo-glare"></div>
      <div class="hf-top"><span><span class="holo-tag">${isNew?'New PB':'PB'}</span><span class="hf-type">Heaviest weight</span></span>${ri>=0?`<span class="hf-rank" title="${RANKS[ri].l}">${rankBadge(ri,24)}</span>`:''}<span class="hf-date">${nice(c.best.d).a} ${c.best.d.slice(0,4)}</span></div>
      <div class="holo-ex">${esc(c.name)}</div>
      <div class="holo-num">${kg(c.best.top)}<small>${U()}</small></div>
      <div class="holo-meta">${r===1?'1 rep':r>1?`${r} reps · est. max ${kg(e1)}${U()}`:'Reps not logged'}</div>
      ${rvTag(c.name)}<div class="hf-foot"><span>${c.n} sessions</span><span>${gain>0?'+'+kg(gain)+U():'Holding'} since ${mon(c.first.d)}</span></div>
    </div>
    </div></div></div>`;}
function vLifts(){
  const cards=pbCards(),exc=exerciseCounts(),allNames=Object.keys(exc).sort((a,b)=>exc[b]-exc[a]);
  if(!LIFT_SEL||!allNames.includes(LIFT_SEL))LIFT_SEL=allNames[0]||'';
  return `${cards.length?`<div class="st">Personal bests${prwBtn()}</div><div class="pbrow" id="pbrow">${cards.map((c,i)=>holoCard(c,i)).join('')}</div>`:''}
    ${focusLifts().length?`<div class="st">Focus lifts<button class="lnk" onclick="openRankInfo()">How ranks work</button></div>${focusLifts().map(n=>focusRow(n,false)).join('')}<p class="mquiet small">Star up to 3 lifts. Tap a star to remove one.</p>`
      :`<div class="st">Closest to levelling up<button class="lnk" onclick="openRankInfo()">How ranks work</button></div><p class="mquiet small">Tap ☆ on a lift to make it a focus lift.</p>`}${ranksHTML(focusLifts().length>0)}<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px"><button class="btn" onclick="openChallenge()">${ic('share')} Challenge a mate</button><button class="btn" onclick="openCalc()">${ic('target')} 1RM calculator</button></div>
    <div class="st">Lift chart</div>
    <div><div class="lsel"><label class="sr-only" for="liftSel">Exercise</label><select id="liftSel" class="inp" onchange="LIFT_SEL=this.value;refresh()">${allNames.map(n=>`<option ${n===LIFT_SEL?'selected':''}>${esc(n)}</option>`).join('')}</select>${LIFT_SEL?starBtn(LIFT_SEL):''}</div>
      <div style="margin-top:12px">${chartBox('ce')}</div><div class="muted small" id="liftNote"></div></div>
    ${liftGoalCard()}`;}

/* ---------- Body: food as one stacked chart ---------- */
let NUT_N=7,NUT_ISO=null,NUT_SEL=null;
const MAC=[['protein','Protein','var(--pink)',4],['carb','Carbs','var(--blue)',4],['fat','Fat','var(--yellow)',9]];
function nutDays(n){const t=todayStr(),out=[];for(let i=n-1;i>=0;i--){const d=shift(t,-i),v=(D.nutrition||{})[d];out.push({d,v:v&&(v.cal||v.protein||v.carb||v.fat)?v:null});}return out;}
function macroRing(p,c){const R=26,C=2*Math.PI*R,f=Math.max(0,Math.min(1,p||0));return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="${R}" fill="none" stroke="color-mix(in srgb,${c} 22%,transparent)" stroke-width="6"/><circle cx="32" cy="32" r="${R}" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(C*f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 32 32)"/></svg>`;}
function nutCal(v){return v?(+v.cal||Math.round((+v.protein||0)*4+(+v.carb||0)*4+(+v.fat||0)*9)):0;}
function foodBuckets(){const nu=D.nutrition||{},ok=v=>v&&(v.cal||v.protein||v.carb||v.fat);const {w,b}=brBuckets('food',d=>ok(nu[d])?nu[d]:null);
  return {w,days:b.map(x=>{if(!x.vals.length)return {d:x.start,v:null,b:x};const a=k=>x.vals.reduce((s0,v)=>s0+(+v[k]||0),0)/x.vals.length;return {d:x.start,v:{cal:Math.round(x.vals.reduce((s0,v)=>s0+nutCal(v),0)/x.vals.length),protein:a('protein'),carb:a('carb'),fat:a('fat')},b:x};}),
    logged:b.flatMap(x=>x.vals)};}
function foodBlock(){const g=D.macroGoals||{},FB=foodBuckets(),days=FB.days,wk=FB.logged.map(v=>({v})),avg=k=>wk.length?Math.round(wk.reduce((a,x)=>a+(k==='cal'?nutCal(x.v):(+x.v[k]||0)),0)/wk.length):null;
  const tops=[['cal','Calories','var(--papaya)','kcal'],['protein','Protein','var(--pink)','g'],['carb','Carbs','var(--blue)','g'],['fat','Fat','var(--yellow)','g']].map(([k,l,c,u])=>{const a=avg(k);
    return `<div class="nt"><div class="nt-r">${macroRing(a!=null&&g[k]?a/g[k]:0,c)}<b>${a!=null?a.toLocaleString('en-GB'):'—'}</b></div><span>${l}${g[k]?` <em>/ ${(+g[k]).toLocaleString('en-GB')}${u==='g'?'g':''}</em>`:''}</span></div>`;}).join('');
  if(!days.some(x=>x.v)&&!wk.length)return `<div class="st">Food</div>${brCtl('food')}<p class="mquiet">No food logged in this range. <button class="lnk" onclick="openLog('food')">Log today</button></p>`;
  /* chart: kcal per macro stacked, or grams of one macro */
  const W=340,H=170,B=22,T=10,n=days.length,step=W/n,bw=Math.max(3,Math.min(26,step*.66));
  const iso=NUT_ISO?MAC.find(m=>m[0]===NUT_ISO):null,val=x=>iso?(+x.v[iso[0]]||0):nutCal(x.v),tgt=iso?(+g[iso[0]]||0):(+g.cal||0);
  const mx=Math.max(tgt*1.1,...days.filter(x=>x.v).map(val),1),y=v=>H-B-(v/mx)*(H-B-T);
  const bars=days.map((x,i)=>{const cx=i*step+step/2,X=(cx-bw/2).toFixed(1),sel=NUT_SEL===x.d;
    if(!x.v)return `<rect x="${X}" y="${T}" width="${bw.toFixed(1)}" height="${H-B-T}" rx="${Math.min(6,bw/2)}" class="nslot" onclick="NUT_SEL=null;refresh()"/>`;
    let segs='';if(iso){segs=`<rect x="${X}" y="${y(val(x)).toFixed(1)}" width="${bw.toFixed(1)}" height="${(H-B-y(val(x))).toFixed(1)}" rx="3" fill="${iso[2]}"/>`;}
    else{/* the bar's height is the day's calories; the macros split it in proportion to their own calories */
      const mk=MAC.reduce((a,[k,,,kc])=>a+(+x.v[k]||0)*kc,0),tot=nutCal(x.v),sc=mk?tot/mk:0;let acc=0;
      if(!mk)segs=`<rect x="${X}" y="${y(tot).toFixed(1)}" width="${bw.toFixed(1)}" height="${(H-B-y(tot)).toFixed(1)}" rx="3" fill="#7E7E79"/>`;
      else MAC.forEach(([k,,c,kc])=>{const v=(+x.v[k]||0)*kc*sc;if(!v)return;const y0=y(acc+v),y1=y(acc);segs+=`<rect x="${X}" y="${y0.toFixed(1)}" width="${bw.toFixed(1)}" height="${Math.max(0,y1-y0).toFixed(1)}" fill="${c}"/>`;acc+=v;});}
    return `<g class="nbar${sel?' sel':''}" onclick="NUT_SEL=NUT_SEL==='${x.d}'?null:'${x.d}';refresh()">${segs}<rect x="${(cx-step/2).toFixed(1)}" y="0" width="${step.toFixed(1)}" height="${H}" fill="transparent"/></g>`;}).join('');
  const labs=days.map((x,i)=>{const every=n>16?Math.ceil(n/8):1;return i%every===0||i===n-1?`<text x="${(i*step+step/2).toFixed(1)}" y="${H-6}" text-anchor="middle" font-size="10" fill="#7E7E79">${brLab(FB.w,x.b)}</text>`:'';}).join('');
  const line=tgt?`<line x1="0" x2="${W}" y1="${y(tgt).toFixed(1)}" y2="${y(tgt).toFixed(1)}" stroke="#ECECE7" stroke-width="1.3" stroke-dasharray="3 4" opacity=".7"/><text x="${W-2}" y="${(y(tgt)-4).toFixed(1)}" text-anchor="end" font-size="10" fill="#B4B4AE">${iso?tgt+' g target':tgt.toLocaleString('en-GB')+' kcal target'}</text>`:'';
  const sd=NUT_SEL&&days.find(x=>x.d===NUT_SEL&&x.v);
  return `<div class="st">Food</div>${brCtl('food')}
    <div class="ntop">${tops}</div><p class="ncap">Daily averages over the ${plural(wk.length,'day')} you logged in this range.</p>
    <div class="nleg">${MAC.map(([k,l,c])=>`<button class="${NUT_ISO===k?'on':''}" style="--c:${c}" onclick="NUT_ISO=NUT_ISO==='${k}'?null:'${k}';refresh()" aria-pressed="${NUT_ISO===k}"><i></i>${l}</button>`).join('')}${NUT_ISO?`<button onclick="NUT_ISO=null;refresh()">All</button>`:''}</div>
    <div data-br="food"><svg class="nchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${iso?iso[1]+' in grams':'Calories split by protein, carbs and fat'}">${line}${bars}${labs}</svg></div>
    <div class="nday">${sd?`<b>${FB.w.gran==='day'?dayShort(sd.d):(FB.w.gran==='week'?'Week of '+nice(sd.d).a:MONF[+sd.d.slice(5,7)-1])+' (average)'}</b> ${nutCal(sd.v).toLocaleString('en-GB')} kcal · ${MAC.map(([k,l])=>`${l.toLowerCase()} ${Math.round(+sd.v[k]||0)} g`).join(' · ')}`:`<span>Tap a day for its numbers. Tap a macro to see it alone.</span>`}</div>`;}

/* ---------- Year: one switcher drives everything; Life folded in ---------- */
function trainYears(){return memo('trYears',()=>{const s=new Set(trainedDays().map(d=>+d.slice(0,4)));return [...s].sort((a,b)=>a-b);});}
function yearSet(y){YIR_YEAR=String(y);refresh();}
function yearStep(n){const ys=trainYears(),i=ys.indexOf(+YIR_YEAR);const j=i+n;if(j>=0&&j<ys.length)yearSet(ys[j]);}
function yearNums(y){y=String(y);const td=trainedDays().filter(d=>d.startsWith(y)),pb=[...pbDays()].filter(d=>d.startsWith(y));let vol=0;Object.keys(D.workouts).forEach(d=>{if(d.startsWith(y))vol+=dayVolume(d);});
  const mon=Array.from({length:12},(_,m)=>{const mk=y+'-'+String(m+1).padStart(2,'0');return {td:td.filter(d=>d.startsWith(mk)).length,pb:pb.filter(d=>d.startsWith(mk)).length,vol:Object.keys(D.workouts).filter(d=>d.startsWith(mk)).reduce((a,d)=>a+dayVolume(d),0)};});
  return {td:td.length,pb:pb.length,vol:Math.round(vol),mon};}
function ghostRow(label,cur0,prev,unit,c,left){const mx=Math.max(cur0,prev,1),to=Math.max(0,prev-cur0),beat=prev>0&&cur0>=prev;
  const f=v=>unit==='kg'?kgn(v)+' '+U():v.toLocaleString('en-GB');
  return `<div class="gh" style="--c:${c}"><div class="gh-t"><b>${label}</b><span>${f(cur0)} of ${f(prev)}${beat?' · beaten':` · ${f(to)} to go`}${left&&!beat?` · ${left}`:''}</span></div>
    <div class="gh-bar"><i class="ghost" style="width:${(prev/mx*100).toFixed(1)}%"></i><i class="now" style="width:${(cur0/mx*100).toFixed(1)}%"></i></div></div>`;}
function beatBlock(Y){const y=+Y,ys=trainYears(),now=+todayStr().slice(0,4),cur0=yearNums(y),live=y===now;
  const left=live?(()=>{const n=daysBetween(todayStr(),y+'-12-31');return n===0?'last day':plural(n,'day')+' left';})():'';
  if(ys.includes(y-1)){const p=yearNums(y-1);return `<div class="st">Beat last year<em>${y-1}: ${p.td} days</em></div>${ghostRow('Training days',cur0.td,p.td,'',"var(--papaya)",left)}${ghostRow('PR days',cur0.pb,p.pb,'','var(--pb)',left)}${ghostRow(U()+' moved',cur0.vol,p.vol,'kg','var(--blue)',left)}`;}
  /* first year: beat your best month */
  const mi=live?+todayStr().slice(5,7)-1:11,best=cur0.mon.map((m,i)=>({...m,i})).filter(m=>m.i!==mi).sort((a,b)=>b.td-a.td)[0];
  if(!best||!best.td)return '';const ml=live?(()=>{const e=new Date(y,mi+1,0).getDate()-+todayStr().slice(8);return e?plural(e,'day')+' left':'last day';})():'';
  return `<div class="st">Beat your best month<em>${MONF[best.i]}: ${best.td} days</em></div>${ghostRow('Training days in '+MONF[mi],cur0.mon[mi].td,best.td,'','var(--papaya)',ml)}${ghostRow('PR days',cur0.mon[mi].pb,best.pb,'','var(--pb)',ml)}${ghostRow(U()+' moved',cur0.mon[mi].vol,best.vol,'kg','var(--blue)',ml)}`;}
const CLUBS=[['vol',U=>'kg moved',[100000,250000,500000,1000000],'var(--blue)'],['td',()=>'training days',[50,100,250,500],'var(--papaya)'],['pb',()=>'PR days',[10,25,50,100],'var(--pb)']];
function clubLab(k,v){return k==='vol'?(v>=1e6?(toU(v)/1e6).toLocaleString('en-GB')+'M':Math.round(toU(v)/1000)+'k'):String(v);}
function clubsHTML(nums,since){return `<div class="clubs">${CLUBS.map(([k,lab,tiers,c])=>{const v=nums[k],got=tiers.filter(t=>v>=t),next=tiers.find(t=>v<t);
  return `<div class="club" style="--c:${c}"><div class="club-h"><b>${lab()}</b><span>${k==='vol'?kgn(v)+' '+U():v.toLocaleString('en-GB')}${since?' since you started':''}</span></div>
    <div class="club-b">${tiers.map(t=>`<span class="cb${v>=t?' on':''}${t===next?' nx':''}"><i>${clubLab(k,t)}</i></span>`).join('')}</div>
    ${next?`<div class="club-n">${k==='vol'?kgn(next-v)+' '+U():(next-v).toLocaleString('en-GB')} to the ${clubLab(k,next)} club</div>`:'<div class="club-n">Every tier done</div>'}</div>`;}).join('')}</div>`;}
function proudHTML(Y){const y=String(Y),ds=Object.keys(D.workouts).filter(d=>d.startsWith(y)&&sessionHasWork(d));if(!ds.length)return '';
  /* biggest gain: est. 1RM, first vs best this year */
  let gain=null;mainLifts().concat(Object.keys(exerciseCounts())).filter((v,i,a)=>a.indexOf(v)===i).slice(0,20).forEach(n=>{const p=liftSeries(n,0).filter(x=>x.d.startsWith(y));if(p.length<3)return;const g=Math.max(...p.map(x=>x.v))-p[0].v;if(!gain||g>gain.g)gain={n,g,from:p[0].v};});
  const nm=yearNums(y),bm=nm.mon.reduce((b,m,i)=>m.td>nm.mon[b].td?i:b,0),mxm=Math.max(...nm.mon.map(m=>m.td),1);
  const heavy=ds.map(d=>({d,v:dayVolume(d)})).sort((a,b)=>b.v-a.v)[0];
  let run=0,best=0,ws=weekStart(y+'-01-01');const end=y===todayStr().slice(0,4)?weekStart(todayStr()):weekStart(y+'-12-31');
  while(ws<=end){if(weekOff(ws)){ws=shift(ws,7);continue;}if(weekSessions(ws)>=weekTarget(ws)){run++;best=Math.max(best,run);}else if(ws<weekStart(todayStr()))run=0;ws=shift(ws,7);}
  return `<div class="st">Proud moments</div><div class="proud">
    ${gain&&gain.g>0?`<div class="pm"><span class="pm-k">Biggest gain</span><b>+${kg(Math.round(gain.g))} ${U()}</b><span>${esc(gain.n)}, est. 1-rep max</span></div>`:''}
    <div class="pm"><span class="pm-k">Best month</span><b>${MONF[bm]}</b><span>${plural(nm.mon[bm].td,'training day')}</span><svg class="pm-ch" viewBox="0 0 120 30" aria-hidden="true">${nm.mon.map((m,i)=>`<rect x="${i*10+1}" y="${(30-m.td/mxm*28).toFixed(1)}" width="7" height="${(m.td/mxm*28).toFixed(1)}" rx="1.5" fill="${i===bm?'var(--papaya)':'#38383C'}"/>`).join('')}</svg></div>
    ${heavy?`<button class="pm" onclick="openDay('${heavy.d}')"><span class="pm-k">Heaviest session</span><b>${kgn(heavy.v)} ${U()}</b><span>${esc(tLabel(D.workouts[heavy.d].type,D.workouts[heavy.d]))}, ${nice(heavy.d).a} ${ic('right')}</span></button>`:''}
    ${best?`<div class="pm"><span class="pm-k">Longest run on target</span><b>${plural(best,'week')}</b><span>in a row</span></div>`:''}</div>`;}
/* press and slide across the dots: a bubble follows, release opens the day */
function ydInfo(d){const w=D.workouts[d],s=ydState(d);return s==='pr'?'PR day · '+esc(tLabel(w&&w.type,w)||'Trained'):s==='tr'?esc(w&&isTrainingType(w.type)?tLabel(w.type,w):'Trained'):s==='rest'?(dayOff(d)==='sick'?'Sick':'Rest'):'Nothing logged';}
function ydDayAt(Y,el,x,y){const r=el.getBoundingClientRect(),c=Math.max(0,Math.min(Y.cols-1,Math.floor((x-r.left)/r.width*Y.cols))),row=Math.max(0,Math.min(6,Math.floor((y-r.top)/r.height*7)));let i=c*7+row-Y.lead;i=Math.max(0,Math.min(Y.len-1,i));return {d:Y.days[i].ds,cx:(c+.5)/Y.cols*r.width,cy:(row+.5)/7*r.height};}
(function(){let s=null;
  document.addEventListener('pointerdown',e=>{const h=e.target.closest&&e.target.closest('.ydhit');if(!h)return;s={h,y:+h.dataset.y,x0:e.clientX,y0:e.clientY,t0:Date.now(),scrub:false,d:null};
    s.timer=setTimeout(()=>{if(s){s.scrub=true;ydScrub(e.clientX,e.clientY);}},180);},{passive:true});
  document.addEventListener('pointermove',e=>{if(!s)return;const dx=e.clientX-s.x0,dy=e.clientY-s.y0;
    if(!s.scrub&&Date.now()-s.t0<180){if(Math.abs(dx)>14||Math.abs(dy)>14){clearTimeout(s.timer);if(Math.abs(dx)>Math.abs(dy))s.swipe=dx;else s=null;}return;}
    if(s.scrub){ydScrub(e.clientX,e.clientY);}},{passive:true});
  function ydScrub(x,y){const Y=ydYear(s.y),r=ydDayAt(Y,s.h,x,y);if(r.d>todayStr())return;s.d=r.d;let b=document.getElementById('ydbub');if(!b){b=document.createElement('div');b.id='ydbub';b.className='ydbub';s.h.parentNode.appendChild(b);}
    const hr=s.h.getBoundingClientRect(),pr=s.h.parentNode.getBoundingClientRect();b.innerHTML=`<b>${dayShort(r.d)}</b><span>${ydInfo(r.d)}</span>`;b.style.left=Math.max(60,Math.min(pr.width-60,hr.left-pr.left+r.cx))+'px';b.style.top=(hr.top-pr.top+r.cy-12)+'px';try{navigator.vibrate&&navigator.vibrate(4);}catch(_){}}
  document.addEventListener('pointerup',e=>{if(!s)return;clearTimeout(s.timer);const st=s;s=null;const b=document.getElementById('ydbub');if(b)b.remove();
    if(st.scrub&&st.d){YD_BLOCK=Date.now();openDay(st.d);return;}
    if(st.swipe&&Math.abs(e.clientX-st.x0)>50){YD_BLOCK=Date.now();yearStep(e.clientX<st.x0?1:-1);}});
  document.addEventListener('pointercancel',()=>{if(s){clearTimeout(s.timer);s=null;const b=document.getElementById('ydbub');if(b)b.remove();}});
  document.addEventListener('click',e=>{if(Date.now()-YD_BLOCK<400&&e.target.closest&&e.target.closest('.ydhit')){e.stopPropagation();e.preventDefault();}},true);})();
let YD_BLOCK=0;
function ydGrid(Y){const t=todayStr(),P=10;
  const dots=Y.days.map(x=>{const cx=x.c*P+P/2,cy=x.r*P+P/2;
    if(x.s==='rest')return `<circle cx="${cx}" cy="${cy}" r="3.2" fill="${YD_COL.rest}"/>`;
    if(x.s)return `<circle cx="${cx}" cy="${cy}" r="3.9" fill="${YD_COL[x.s]}"/>`;
    return `<circle cx="${cx}" cy="${cy}" r="3.4" class="${x.fut?'ydf':'ydb'}"/>`+(x.ds===t?`<circle cx="${cx}" cy="${cy}" r="4.4" class="ydt"/>`:'');}).join('');
  const mons=MON.map((m,i)=>{const d=new Date(Y.y,i,1),idx=Math.round((d-new Date(Y.y,0,1))/864e5),c=Math.floor((idx+Y.lead)/7);return `<button style="left:${(c/Y.cols*100).toFixed(2)}%" onclick="monthZoom(${Y.y},${i})">${m}</button>`;}).join('');
  return `<div class="ydwrap"><div class="ydm2">${mons}</div><button class="ydhit" data-y="${Y.y}" onclick="ydTap(event,${Y.y})" aria-label="${Y.y}: ${plural(Y.tr,'training day')}. Press and slide to see each day, swipe to change year."><svg viewBox="0 0 ${Y.cols*P} ${7*P}" preserveAspectRatio="none" aria-hidden="true">${dots}</svg></button>
    <div class="ydleg2"><span><i style="background:${YD_COL.tr}"></i>Trained</span><span><i style="background:${YD_COL.pr}"></i>PR</span><span><i style="background:${YD_COL.rest}"></i>Rest</span><span class="muted">Press and slide</span></div></div>`;}
/* a month up close: big dots, its numbers, and a recap to share */
let MZ=null;
function monthZoom(y,m){MZ={y,m};openSheet(sheetMonth,{noFocus:true});}
function sheetMonth(){if(!MZ)return null;const {y,m}=MZ,mk=y+'-'+String(m+1).padStart(2,'0'),len=new Date(y,m+1,0).getDate(),lead=(new Date(y,m,1).getDay()+6)%7,t=todayStr(),pbs=pbDays();
  const cells=Array.from({length:lead},()=>'<i></i>').join('')+Array.from({length:len},(_,k)=>{const d=mk+'-'+String(k+1).padStart(2,'0'),s=ydState(d),w=D.workouts[d],c=s==='tr'||s==='pr'?(w&&planDay(w.type)?typeCol(w.type):YD_COL.tr):s==='rest'?YD_COL.rest:'';
    return `<button class="mz${s?' '+s:''}${d>t?' fut':''}" style="${c?'--c:'+c:''}" ${d>t?'disabled':''} onclick="closeSheet(true);openDay('${d}')">${k+1}</button>`;}).join('');
  const s=monthStats(mk)||{sessions:0,volumeKg:0,prCount:0,studyHours:0};
  return {title:MONF[m]+' '+y,body:`<div class="mzg">${['M','T','W','T','F','S','S'].map(x=>`<span>${x}</span>`).join('')}${cells}</div>
    <div class="mzs"><div><b>${s.sessions}</b><span>training days</span></div><div><b>${kgn(s.volumeKg)}</b><span>${U()} moved</span></div><div><b>${s.prCount}</b><span>PRs</span></div><div><b>${s.studyHours}</b><span>study h</span></div></div>`,
    foot:`<button class="btn" onclick="closeSheet()">Close</button><button class="btn pri" onclick="closeSheet(true);shareMonth('${mk}')">${ic('share')} Recap card</button>`};}
function playRow(y){const ws=wrappedStats(y);if(!ws)return '';const m=+todayStr().slice(5,7),big=(m===12||m===1)&&(+y===+todayStr().slice(0,4)||(m===1&&+y===+todayStr().slice(0,4)-1));
  return big?`<section class="play big"><div class="play-t"><span>Your year in training</span><b>Play your ${y}</b></div><button class="dk-go" onclick="playWrapped()">${ic('play')} Play</button>
      <div class="play-s"><button onclick="shareYear()">${ic('share')} ${y} card</button><button onclick="shareMonth()">${ic('share')} ${MON[+prevMonthKey().slice(5)-1]} recap</button></div></section>`
    :`<section class="play"><button class="play-r" onclick="playWrapped()">${ic('play')}<span>Play your ${y}</span></button><button class="iconbtn flat" onclick="shareYear()" aria-label="Share ${y} card">${ic('share')}</button><button class="iconbtn flat" onclick="shareMonth()" aria-label="Share last month's recap">${ic('calendar')}</button></section>`;}
/* ---------- Life (inside Year): since you started ---------- */
let MOD_W=null;
function lifeHTML(){const L=lifeStats(),T2=L.tot,h=m=>Math.round(m/6)/10;
  const nums={vol:T2.vol,td:T2.ses,pb:[...pbDays()].length};
  const modRows=mods().map(m=>({id:m.id,n:m.name,c:m.c,v:L.mod[m.id]||0})),mx=Math.max(...modRows.map(x=>x.v),1),least=modRows.slice().sort((a,b)=>a.v-b.v)[0];
  const sb=modRows.some(x=>x.v)?`<div class="st">Study since you started<em>${h(T2.st)} h</em></div><div class="sbars">${modRows.map(x=>`<button class="sbar" style="--c:${x.c}" onclick="MOD_W=MOD_W==='${x.id}'?null:'${x.id}';refresh()" aria-pressed="${MOD_W===x.id}"><span class="sb-col"><i style="height:${Math.max(3,x.v/mx*100).toFixed(0)}%"></i></span><b>${h(x.v)}h</b><span>${esc(x.n)}</span></button>`).join('')}</div>
    ${least&&modRows.length>1?`<p class="sleast">Least studied: <b>${esc(least.n)}</b>, ${h(least.v)} h.</p>`:''}${MOD_W?modWeeks(MOD_W):''}`:'';
  return `<div class="st">Since you started</div>${clubsHTML(nums,true)}${sb}${tablesHTML(L)}`;}
function modWeeks(id){const m=modBy(id);if(!m)return '';const ws=weekStart(todayStr()),wk=Array.from({length:12},(_,i)=>{const w=shift(ws,-7*(11-i));return {w,v:studyWeekMin(w,id)};}),mx=Math.max(...wk.map(x=>x.v),1);
  return `<div class="mweeks" style="--c:${m.c}"><b>${esc(m.name)}, hours a week</b><div class="mw">${wk.map(x=>`<span title="${weekLabel(x.w)}"><i style="height:${(x.v/mx*100).toFixed(0)}%"></i><em>${x.v?Math.round(x.v/6)/10:''}</em></span>`).join('')}</div><div class="mw-l"><span>${nice(wk[0].w).a}</span><span>This week</span></div></div>`;}
function tablesHTML(L){const h=m=>Math.round(m/6)/10;let cols=[['ses','Gym',v=>v],['pb','PBs',v=>v],['st','Study h',h],['jr','Pages',v=>v],['vol','Tonnes',v=>Math.round(toU(v)/100)/10]];
  const yrs=Object.keys(L.ys).sort().reverse();
  cols=cols.filter(([k])=>yrs.some(y=>(L.ys[y]||{})[k]>0));
  /* every month from the first one to now, so empty months show as thin rows */
  const ks=Object.keys(L.ms).sort(),mons=[];if(ks.length){let [yy,mm]=ks[0].split('-').map(Number);const [ey,em]=todayStr().slice(0,7).split('-').map(Number);while(yy<ey||(yy===ey&&mm<=em)){mons.push(yy+'-'+String(mm).padStart(2,'0'));mm++;if(mm>12){mm=1;yy++;}}}
  const avg={},best={};cols.forEach(([k])=>{const vs=mons.map(m=>(L.ms[m]||{})[k]||0).filter(v=>v>0);avg[k]=vs.length?vs.reduce((a,b)=>a+b,0)/vs.length:0;best[k]=Math.max(0,...mons.map(m=>(L.ms[m]||{})[k]||0));});
  const cell=(o,k,f,isM)=>{const v=(o||{})[k]||0,a=avg[k],sh=isM&&a?Math.max(0,Math.min(.5,(v/a-.6)*.35)):0,crown=isM&&v>0&&v===best[k];
    return `<td style="${sh?`background:rgba(244,244,242,${sh.toFixed(2)})`:''}">${v?f(v).toLocaleString('en-GB'):'<span class="z">0</span>'}${crown?'<i class="crown" aria-label="best month">♛</i>':''}</td>`;};
  const yrow=(y,i)=>{const o=L.ys[y],p=L.ys[String(+y-1)];const ch=k=>{if(!p||!p[k])return '';const d=Math.round(((o[k]||0)-p[k])/p[k]*100);return d?`<em class="${d>0?'up':'dn'}">${d>0?'+':'−'}${Math.abs(d)}%</em>`:'';};
    return `<tr><td>${y}</td>${cols.map(([k,,f])=>`<td>${o[k]?f(o[k]).toLocaleString('en-GB'):'<span class="z">0</span>'}${ch(k)}</td>`).join('')}</tr>`;};
  const head=`<tr><th></th>${cols.map(c=>`<th>${c[1]}</th>`).join('')}</tr>`;
  return `<div class="st">Year by year</div><div class="ltab"><table>${head}${yrs.map(yrow).join('')}</table></div>
    <div class="st">Month by month<em>tap a month</em></div><div class="ltab"><table>${head}${mons.slice().reverse().map(m=>{const o=L.ms[m];return o?`<tr class="mrow-t" onclick="monthZoom(${+m.slice(0,4)},${+m.slice(5)-1})"><td>${MON[+m.slice(5)-1]} ${m.slice(2,4)}</td>${cols.map(([k,,f])=>cell(o,k,f,true)).join('')}</tr>`:`<tr class="mt-empty"><td>${MON[+m.slice(5)-1]} ${m.slice(2,4)}</td><td colspan="${cols.length}"></td></tr>`;}).join('')}</table></div>`;}
function vYear(){const ys=trainYears(),now=+todayStr().slice(0,4);
  if(!ys.length)return `<p class="mquiet" style="margin-top:20px">Your year fills in after your first training day.</p>`;
  if(!YIR_YEAR||!ys.includes(+YIR_YEAR))YIR_YEAR=String(ys.includes(now)?now:ys[ys.length-1]);
  const y=+YIR_YEAR,Y=ydYear(y),i=ys.indexOf(y),nm=yearNums(y);
  return `<div class="yswitch"><button class="iconbtn flat" onclick="yearStep(-1)" ${i<=0?'disabled style="opacity:.3"':''} aria-label="Previous year">${ic('left')}</button><b>${y}</b><button class="iconbtn flat" onclick="yearStep(1)" ${i>=ys.length-1?'disabled style="opacity:.3"':''} aria-label="Next year">${ic('right')}</button></div>
    <p class="ysum">${plural(nm.td,'training day')} · ${plural(nm.pb,'PR day')} · ${kgn(nm.vol)} ${U()} moved</p>
    ${ydGrid(Y)}${playRow(String(y))}${beatBlock(y)}
    ${proudHTML(y)}${lifeHTML()}`;}

/* ---------- History calendar: colour = session type, one extra mark at most ---------- */
function calCard(){
  const y=calY,m=calM,mk=monthKey(),len=new Date(y,m+1,0).getDate(),lead=(new Date(y,m,1).getDay()+6)%7,pbs=pbDays(),t=todayStr();
  let c='',ses=0,pbn=0;const seen={types:new Set(),grey:false,pr:false,rest:false,sick:false,note:false};
  for(let i=0;i<lead;i++)c+='<div class="cd blank" aria-hidden="true"></div>';
  for(let d=1;d<=len;d++){
    const ds=mk+'-'+String(d).padStart(2,'0'),w=D.workouts[ds],tr=dayTrained(ds),pb=pbs.has(ds),fut=ds>t,type=w&&w.type,typed=tr&&isTrainingType(type)&&planDay(type);
    const off=tr?null:dayOff(ds),mkk=markOf(ds);if(tr)ses++;if(pb)pbn++;
    if(typed)seen.types.add(type);else if(tr)seen.grey=true;if(pb)seen.pr=true;if(off==='rest')seen.rest=true;if(off==='sick')seen.sick=true;
    const col=tr?(typed?typeCol(type):'#8E8E88'):'';
    const lab=`${d} ${MONF[m]}${tr?', '+(tLabel(type)||'trained'):''}${off?', '+off+' day':''}${pb?', PR day':''}${mkk&&mkk.note?', note: '+mkk.note:''}`;
    c+=`<button class="cd2${tr?' tr':''}${pb?' pr':''}${ds===t?' now':''}${fut?' fut':''}"${col?` style="--c:${col}"`:''} ${fut?'disabled':''} onclick="openDay('${ds}')" aria-label="${esc(lab)}"><span>${d}</span>${off?`<i class="cd-off">${ic(off==='sick'?'cross':'bed')}</i>`:''}</button>`;
  }
  const isNow=t.startsWith(mk),tnote=monthTermNote(y,m);
  const leg=[...[...seen.types].map(id=>`<span><i style="background:${typeCol(id)}"></i>${esc((planDay(id)||{}).name||'')}</span>`),seen.grey?'<span><i style="background:#8E8E88"></i>Trained</span>':'',seen.pr?'<span><i class="lg-pr"></i>PR</span>':'',seen.rest?`<span>${ic('bed')}Rest</span>`:'',seen.sick?`<span>${ic('cross')}Sick</span>`:''].filter(Boolean).join('');
  return `<section class="calcard2">
    <div class="monthnav"><button class="iconbtn flat" onclick="calStep(-1)" aria-label="Previous month">${ic('left')}</button>
      <div style="text-align:center"><b>${MONF[m]} ${y}</b><div class="muted small">${plural(ses,'training day')}${pbn?' · '+plural(pbn,'PR day'):''}</div>${isNow?'':`<button class="lnk" style="min-height:40px;font-size:14px" onclick="calToday()">Back to today</button>`}</div>
      <button class="iconbtn flat" onclick="calStep(1)" aria-label="Next month" ${isNow?'disabled style="opacity:.3"':''}>${ic('right')}</button></div>
    ${tnote?`<div class="muted small termline">${ic('cap')}<span>${esc(tnote)}</span></div>`:''}
    <div class="cal2">${['M','T','W','T','F','S','S'].map(x=>`<div class="hd" aria-hidden="true">${x}</div>`).join('')}${c}</div>
    ${leg?`<div class="leg2">${leg}</div>`:''}</section>`;
}
