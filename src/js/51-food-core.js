/* =====================================================================
   Food diary.
   A day is still D.nutrition[date] = {cal,protein,carb,fat, meals:[...]}: the four totals are what every chart reads,
   and meals holds what made them up. An entry is {n,cal,protein,carb,fat} plus, since build 54,
     m  which meal (b l d s)    a  amount    u  its unit (g, ml or x for portions)    f  id of the food
   Totals can be higher than the entries add up to: that part was typed as a total and shows as its own line.
   D.foods[id] remembers every food logged: {id,n,br,u,per:[kcal,protein,carb,fat] per 100 g/ml or per portion,
     pn portion name, sz [[label,amount]], s source, bc barcode, ok label checked, use last amount, cnt, last}
   ===================================================================== */
const MEAL_KEYS=['cal','protein','carb','fat'],MEALT=[['b','Breakfast'],['l','Lunch'],['d','Dinner'],['s','Snacks']];
const FSRC={uk:'UK food tables',off:'Open Food Facts',label:'From the label',chain:'Restaurant',meal:'Your meal',me:'Typed by you',rec:'Quick cook'};
function r1(v){return Math.round((+v||0)*10)/10;}
function fdNow(){const h=new Date().getHours();return h<11?'b':h<15?'l':h<17?'s':h<22?'d':'s';}
function mealName(m){return (MEALT.find(x=>x[0]===m)||['','Food'])[1];}
function fdCalc(F,a){const k=F.u==='x'?a:a/100;return F.per.map(v=>r1(v*k));}
function fdAmt(F,a){return F.u==='x'?`${r1(a)} ${F.pn||'portion'}${+a===1?'':'s'}`:`${Math.round(a)} ${F.u}`;}
function fdList(d){return ((D.nutrition||{})[d]||{}).meals||[];}
function fdLeft(d){const n=(D.nutrition||{})[d]||{},g=D.macroGoals||{},o={};MEAL_KEYS.forEach(k=>{o[k]=+g[k]>0?g[k]-(+n[k]||0):null;});return o;}
function fdBump(d,v,sign){const n=D.nutrition[d]=D.nutrition[d]||{};MEAL_KEYS.forEach((k,i)=>{if(v[i])n[k]=Math.max(0,r1((+n[k]||0)+sign*v[i]));});return n;}
function fdClean(d){const n=D.nutrition[d];if(n&&!(n.meals||[]).length&&!MEAL_KEYS.some(k=>+n[k]>0))delete D.nutrition[d];}
/* remember a food and the amount last used */
function fdKeep(F,a){D.foods=D.foods||{};const o=D.foods[F.id]||{},n=Object.assign({},o,F);if(a!=null){n.use=a;n.cnt=(+o.cnt||0)+1;n.last=cur;}D.foods[F.id]=n;return n;}
function fdPush(F,a,m,d){const v=fdCalc(F,a),n=fdBump(d,v,1),e={n:F.n,cal:v[0],protein:v[1],carb:v[2],fat:v[3],m,a,u:F.u,f:F.id};if(F.u==='x')e.pn=F.pn||'portion';(n.meals=n.meals||[]).push(e);return v;}
function fdLog(F,a,m){if(F.s!=='meal')fdKeep(F,a);const v=fdPush(F,a,m,cur);save();refresh();toast(`${esc(F.n)} added`,`${mealName(m)}: ${Math.round(v[0])} kcal, ${Math.round(v[1])} g protein`);}
function fdDel(i){const n=D.nutrition[cur],e=n&&(n.meals||[])[i];if(!e)return;snapUndo(esc(e.n));n.meals.splice(i,1);fdBump(cur,MEAL_KEYS.map(k=>+e[k]||0),-1);fdClean(cur);save();refresh();}
/* change an entry in place; its share of the day's totals moves with it */
function fdEdit(i,F,a,m){const n=D.nutrition[cur],e=n&&(n.meals||[])[i];if(!e)return;const v=fdCalc(F,a);fdBump(cur,MEAL_KEYS.map(k=>+e[k]||0),-1);fdBump(cur,v,1);MEAL_KEYS.forEach((k,j)=>{e[k]=v[j];});e.a=a;e.u=F.u;e.m=m;save();refresh();}
/* the food behind an entry, even an old one that was only ever a name and four numbers */
function fdOf(e){const F=e.f&&(D.foods||{})[e.f];if(F)return F;const a=+e.a||1,k=e.u&&e.u!=='x'?100/a:1/a;return {id:e.f||'old:'+e.n,n:e.n,u:e.u||'x',pn:e.pn||'portion',per:MEAL_KEYS.map(x=>(+e[x]||0)*k),s:'me',ok:1};}
function mealFood(m){return {id:'ml:'+m.id,n:m.name,u:'x',pn:'serving',per:MEAL_KEYS.map(k=>+m[k]||0),s:'meal',ok:1};}
/* what this meal looked like last time: the most recent day in the past week that has it */
function fdPrev(m){for(let i=1;i<=7;i++){const d=shift(cur,-i),l=fdList(d).filter(e=>e.m===m);if(l.length)return {d,i,l};}return null;}
function fdRepeat(m){const p=fdPrev(m);if(!p)return;p.l.forEach(e=>{const n=fdBump(cur,MEAL_KEYS.map(k=>+e[k]||0),1);(n.meals=n.meals||[]).push(JSON.parse(JSON.stringify(e)));});save();}
/* the foods eaten most, recent ones first */
function fdUsuals(n){const t=todayStr();return Object.values(D.foods||{}).filter(f=>f&&f.cnt&&f.per).map(f=>({f,w:f.cnt*Math.pow(.97,Math.max(0,daysBetween(f.last||t,t)))})).sort((a,b)=>b.w-a.w).slice(0,n).map(x=>x.f);}
/* ---------- do the numbers on a label make sense? ---------- */
function fdCheck(per,grams){const [k,p,c,f]=per.map(v=>+v||0),calc=p*4+c*4+f*9;
  if(grams&&p+c+f>101)return {bad:1,t:'Protein, carbs and fat come to more than 100 g. One of them is too high.'};
  if(!k&&calc>15)return {bad:1,t:'Calories are missing.'};
  if(calc>10&&k>calc*2&&Math.abs(k/4.184-calc)<Math.max(12,calc*.1))return {bad:1,t:'That looks like the kJ number. Use the one marked kcal.'};
  if(grams&&k>902)return {bad:1,t:'That is more than pure fat has. Check you used kcal, not kJ.'};
  if(!calc&&k>15)return {t:'Add protein, carbs and fat if the label shows them.'};
  const gap=k-calc;if(Math.abs(gap)>Math.max(25,k*.18))return {bad:1,t:gap>0?`Protein, carbs and fat only make about ${Math.round(calc)} kcal. One may be too low, or the calories too high. Alcohol does this too.`:`Protein, carbs and fat make about ${Math.round(calc)} kcal. One may be too high, or the calories too low.`};
  return k?{ok:1,t:'These add up.'}:{t:''};}
/* ---------- search: your own foods and meals first, then plain foods, then restaurants ---------- */
function fdNorm(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/['\u2019]/g,'').replace(/yoghurt/g,'yogurt').replace(/hummus/g,'houmous').replace(/[^a-z0-9]+/g,' ').trim();}
let FD_IDX=null;
function fdIndex(){if(FD_IDX)return FD_IDX;const l=[];PLAIN.forEach(x=>l.push({k:fdNorm(x[1]),w:x[7]?1.5:2.5,get:()=>plainFood(x)}));
  CHAINS.forEach(c=>c.items.forEach((x,i)=>l.push({k:fdNorm(c.n+' '+x[0]),w:3,get:()=>chainFood(c,i)})));return FD_IDX=l;}
function fdSearch(q){const ws=fdNorm(q).split(' ').filter(Boolean);if(!ws.length)return [];const mine=[];
  (D.meals||[]).forEach(m=>mine.push({k:fdNorm(m.name),w:0,get:()=>mealFood(m)}));Object.values(D.foods||{}).forEach(f=>{if(f&&f.per)mine.push({k:fdNorm((f.br||'')+' '+f.n),w:.5,get:()=>f});});
  const out=[],seen=new Set();mine.concat(fdIndex()).forEach(x=>{const pad=' '+x.k;let s=x.w*4;for(const w0 of ws){const w=w0.length>4?w0.replace(/s$/,''):w0,i=pad.indexOf(' '+w);if(i<0){if(w.length<3||!x.k.includes(w))return;s+=9;}else s+=Math.min(6,i/5);}
    if(x.k.endsWith(' '+ws.join(' ')))s-=3;out.push([s+x.k.length/14,x]);});
  return out.sort((a,b)=>a[0]-b[0]).slice(0,80).map(x=>x[1].get()).filter(f=>!seen.has(f.id)&&seen.add(f.id)).slice(0,40);}
