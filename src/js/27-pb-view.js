/* =====================================================================
   T2.6 PB view: a large sheet with a close-up of ONE loaded side of the bar
   (sleeve, collars and plates at true proportions, pictures rendered at build
   time) and a thin schematic of the whole bar above it.
   ===================================================================== */
function sideLabel(kgW){const L=loadBar(kgW),t=barLabel(L);return L.under||!L.plates.length?t:t.replace(/( · .*short)?$/,m=>' a side'+m);}
/* small plate dots for the session line */
function plateDots(kgW){const L=loadBar(kgW);return L.plates.map(p=>`<i class="pdot" style="--c:${p[1]};--s:${(6+8*p[2]).toFixed(1)}px"></i>`).join('');}

/* last sessions of a lift: best set each day */
function lastTops(name,n){const ns=new Set(typeof rankNames==='function'?rankNames(name):[name]),out=[];
  Object.keys(D.workouts).sort().reverse().some(d=>{let b=null;(D.workouts[d].exercises||[]).forEach(e=>{if(!ns.has(e.name))return;prSets(e).forEach(s=>{const w=+s.weight,r=+s.reps;if(w>0&&(!b||w>b.top||(w===b.top&&r>b.reps)))b={d,top:w,reps:r};});});if(b)out.push(b);return out.length>=n;});
  return out;}
let PBV=null;
function openBarView(v){PBV=v;openSheet(sheetBarView,{cls:'pbv',noFocus:true,after:()=>barHydrate()});}
function openPBView(i){const c=pbCards()[i];if(!c)return;openBarView({name:c.name,w:c.best.top,reps:+c.best.reps||0,d:c.best.d,pb:true});
  if(!P().flipSeen){D.prefs=Object.assign({},D.prefs||{},{flipSeen:1});quietSave();}}
function sheetBarView(){const v=PBV;if(!v)return {title:'',body:''};const kd=liftKind(v.name),five=lastTops(v.name,5),nm=JSON.stringify(v.name).replace(/"/g,'&quot;'),wpx=Math.min(window.innerWidth-40,420);
  const vis=kd==='bar'?barCanvasHTML(v.w,{anim:true,ar:'5/4'}):kd==='db'?`<div class="pbv-db">${dumbbellHTML(v.w,{dbw:180})}</div>`:'';
  const line=kd==='bar'?`${kg(v.w)} ${U()} · ${esc(sideLabel(v.w))}`:kd==='db'?`${kg(v.w)} ${U()} dumbbell`:`${kg(v.w)} ${U()}`;
  return {title:esc(v.name),cls:'pbv',noFocus:true,body:`<div class="pbv-vis" onclick="closeSheet()">${vis}</div>
    <p class="pbv-line">${line}</p>
    ${v.pb?`<p class="pbv-sub">${v.reps?plural(v.reps,'rep')+' · ':''}best on ${nice(v.d).a} ${v.d.slice(0,4)}</p>`:''}
    ${five.length?`<div class="st">Last 5 sessions</div><div class="pbv-five">${five.map(x=>`<div class="hb-row"><span>${nice(x.d).a}</span><b>${kg(x.top)} ${U()}${x.reps?' × '+x.reps:''}</b></div>`).join('')}</div>`:''}${v.pb?moTestBtn(v.name)+prFixBtn(v):''}`,
    foot:`${v.pb?`<button class="btn" onclick="sharePB({exercise:${nm},weight:${v.w},reps:${v.reps||1},date:'${v.d}'})">${ic('share')} Share</button>`:''}<button class="btn" onclick="closeSheet(true);openLiftHistory(${nm})">See full history</button>`};}

function dumbbellHTML(kgW,o){o=o||{};const w=o.dbw||110,h=w*142/210;
  return `<div class="bb db" style="width:${w}px;height:${(h+6).toFixed(1)}px" role="img" aria-label="${esc(kg(+kgW))} ${U()} dumbbell"><i class="bb-sh" style="top:${(h-4).toFixed(1)}px"></i><img src="img/b/dumbbell.webp" alt="" style="left:0;top:0;width:${w}px;height:${h.toFixed(1)}px"></div>`;}
