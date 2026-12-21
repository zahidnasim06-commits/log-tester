/* =====================================================================
   Daily targets: one ring for the day's calories, split by protein, carbs
   and fat. Set all three and they decide the calories; change the calories
   and carbs and fat move to fit. Any of them can stay unset.
   ===================================================================== */
const TG=[['protein','Protein','var(--pink)',300,4],['carb','Carbs','var(--blue)',600,4],['fat','Fat','var(--yellow)',200,9]];
function tgFull(g){return TG.every(t=>+g[t[0]]>0);}
function tgKcal(g){return TG.reduce((a,t)=>a+(+g[t[0]]||0)*t[4],0);}
/* the targets after changing one of them */
function tgNext(g,k,v){const o=Object.assign({},g);v=v===''||v==null||isNaN(+v)?null:Math.max(0,Math.round(+v));
  if(k==='steps'){o.steps=v||null;return o;}
  if(k==='cal'){v=v?Math.max(800,Math.min(8000,v)):null;if(v&&tgFull(g)){const rest=Math.max(0,v-g.protein*4),was=g.carb*4+g.fat*9||1;o.fat=Math.max(1,Math.round(rest*(g.fat*9/was)/9));o.carb=Math.max(1,Math.round((rest-o.fat*9)/4));}o.cal=v;return o;}
  o[k]=v||null;if(tgFull(o))o.cal=Math.round(tgKcal(o)/10)*10;return o;}
function tgSet(k,v){D.macroGoals=tgNext(D.macroGoals||{},k,v);save();refresh();}
function tgSplit(){const g=D.macroGoals||{},cal=+g.cal||0,p=+g.protein||Math.round(cal*.25/4/5)*5;if(!cal)return;const fat=Math.max(1,Math.round(cal*.28/9)),carb=Math.max(1,Math.round((cal-p*4-fat*9)/4));D.macroGoals=Object.assign({},g,{protein:p,fat,carb});D.macroGoals.cal=Math.round(tgKcal(D.macroGoals)/10)*10;save();refresh();}
function tgClear(){histCommit();HIST_LABEL='Food targets cleared';const s=(D.macroGoals||{}).steps;D.macroGoals={cal:null,protein:null,carb:null,fat:null,steps:s==null?null:s};save();histCommit();refresh();toast('Food targets cleared','','');}
function tgRing(g){const R=92,C=2*Math.PI*R,tot=Math.max(+g.cal||0,tgKcal(g)),gap=tot&&TG.filter(t=>+g[t[0]]>0).length>1?7:0;let at=0;
  const arcs=TG.map(t=>{const f=tot?(+g[t[0]]||0)*t[4]/tot:0,len=Math.max(0,C*f-gap),h=`<circle data-tg="${t[0]}" cx="110" cy="110" r="${R}" fill="none" stroke="${t[2]}" stroke-width="18" stroke-linecap="butt" stroke-dasharray="${len.toFixed(1)} ${C.toFixed(1)}" stroke-dashoffset="${(-C*at-gap/2).toFixed(1)}"/>`;at+=f;return h;}).join('');
  return `<svg viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="${R}" fill="none" stroke="rgba(255,255,255,.09)" stroke-width="18"/><g transform="rotate(-90 110 110)">${arcs}</g></svg>`;}
function tgSub(g,t){const v=+g[t[0]]||0,tot=Math.max(+g.cal||0,tgKcal(g));return v?`${Math.round(v*t[4]).toLocaleString('en-GB')} kcal${tot?` · ${Math.round(v*t[4]/tot*100)}%`:''}`:'Not set';}
function tgNote(g){const cal=+g.cal||0,rest=cal-tgKcal(g);if(cal&&cal<1200)return 'That is very low. Check with a doctor or dietitian before eating this little.';
  if(!cal)return 'Set your calories, or just the parts you care about.';if(tgFull(g))return rest<-15?'Protein alone goes over these calories.':rest>15?`${Math.round(rest).toLocaleString('en-GB')} kcal not covered by these three yet.`:'All three add up to your calories.';
  return rest<0?'These add up to more than your calories.':`${Math.round(rest).toLocaleString('en-GB')} kcal left for whatever you like.`;}
/* while a slider moves: redraw the ring and numbers only, save when you let go */
function tgLive(k,v){const g=tgNext(D.macroGoals||{},k,v),el=document.getElementById('tgring');if(!el)return;
  const t=document.createElement('div');t.innerHTML=tgRing(g);morphChildren(el,t);
  TG.concat([['cal'],['steps']]).forEach(x=>{const i=document.getElementById('g-'+x[0]),s=document.getElementById('gs-'+x[0]),b=document.getElementById('gt-'+x[0]),val=g[x[0]];if(i&&document.activeElement!==i)i.value=val==null?'':val;if(s&&(x[0]!==k)){s.value=val||s.min;}if(s)s.style.setProperty('--p',((s.value-s.min)/(s.max-s.min)*100)+'%');if(b&&x[4])b.textContent=tgSub(g,x);});
  const n=document.getElementById('tgnote');if(n)n.textContent=tgNote(g);}
function tgSlide(id,val,min,max,step,k,l){const v=Math.max(min,Math.min(max,+val||min));return `<input id="gs-${id}" class="slider plain" type="range" min="${min}" max="${max}" step="${step}" value="${v}" style="--p:${((v-min)/(max-min)*100).toFixed(1)}%" aria-label="${l}, drag to set" oninput="tgLive('${k}',this.value)" onchange="tgSet('${k}',this.value)">`;}
function targetsPage(){const g=D.macroGoals||{},gl=D.goals||{},any=TG.some(t=>+g[t[0]]>0)||+g.cal>0,ph={cut:'Cutting',bulk:'Bulking',maintenance:'Maintaining'}[gl.mode];
  return `<section class="tg"><div class="tg-r"><div id="tgring">${tgRing(g)}</div><div class="tg-c"><label class="sr-only" for="g-cal">Calories a day</label><input id="g-cal" class="tg-n" type="number" inputmode="numeric" min="0" step="any" value="${g.cal||''}" placeholder="–" onfocus="this.select()" onchange="tgSet('cal',this.value)"><span>kcal a day</span></div></div>
      <div style="--c:var(--papaya)">${tgSlide('cal',g.cal||2200,1200,5000,50,'cal','Calories')}</div><p class="tg-note" id="tgnote" role="status">${tgNote(g)}</p>
      ${+g.cal>0&&!tgFull(g)?`<button class="btn block" onclick="tgSplit()">${ic('spark')} Split the rest for me</button>`:''}</section>
    <section class="tg-l">${TG.map(t=>`<div class="tg-i" style="--c:${t[2]}"><div class="tg-h"><i></i><span class="grow"><label for="g-${t[0]}">${t[1]}</label><em id="gt-${t[0]}">${tgSub(g,t)}</em></span><input id="g-${t[0]}" class="tg-v" type="number" inputmode="numeric" min="0" step="any" value="${g[t[0]]||''}" placeholder="–" onfocus="this.select()" onchange="tgSet('${t[0]}',this.value)"><span class="tg-u">g</span></div>${tgSlide(t[0],g[t[0]],0,t[3],t[0]==='fat'?1:5,t[0],t[1])}</div>`).join('')}</section>
    <section class="tg-l tg-s"><div class="tg-i" style="--c:var(--green)"><div class="tg-h"><i></i><span class="grow"><label for="g-steps">Steps</label><em>${g.steps?'A day':'Not set'}</em></span><input id="g-steps" class="tg-v" type="number" inputmode="numeric" min="0" step="any" value="${g.steps||''}" placeholder="–" onfocus="this.select()" onchange="tgSet('steps',this.value)"></div>${tgSlide('steps',g.steps,0,25000,500,'steps','Steps')}</div></section>
    ${drGroup('',drLink('Your goal',`${ph?ph+(gl.rate&&gl.mode!=='maintenance'?`, ${kg(gl.rate)} ${U()} a week`:''):'Cutting, bulking or maintaining'}. Get a calorie estimate.`,"drClose();obStart('settings')",'right')+(any?drLink('Clear food targets','Track without a target','tgClear()','x'):''))}`;}
