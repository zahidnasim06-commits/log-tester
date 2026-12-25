/* =====================================================================
   Calories that adjust. After a few steady weeks, compares what was eaten with how weight moved and suggests a new target.
   It only ever suggests, moves at most 150 kcal at a time, never shows weight, never goes under a safe floor,
   and never suggests eating less to anyone who said they are under 18.
   ===================================================================== */
function advice(){return memo('advice',()=>{const g=D.macroGoals||{},go=D.goals||{},t=todayStr();if(!(+g.cal>0)||!go.mode||(P().adv&&daysBetween(P().adv,t)<10))return null;
  const eat=[],ws=[];for(let i=1;i<=28;i++){const d=shift(t,-i),n=(D.nutrition||{})[d],w=+D.weight[d];if(n&&nutCal(n)>=800)eat.push(nutCal(n));if(w>0)ws.push([-i,w]);}if(+D.weight[t]>0)ws.push([0,+D.weight[t]]);
  if(eat.length<18||ws.length<5||Math.max(...ws.map(x=>x[0]))-Math.min(...ws.map(x=>x[0]))<18)return null;
  const mx=ws.reduce((a,x)=>a+x[0],0)/ws.length,my=ws.reduce((a,x)=>a+x[1],0)/ws.length,sl=ws.reduce((a,x)=>a+(x[0]-mx)*(x[1]-my),0)/ws.reduce((a,x)=>a+(x[0]-mx)**2,0);
  const avg=eat.reduce((a,b)=>a+b,0)/eat.length,burn=avg-sl*7700,b=D.body||{};if(burn<1200||burn>6000||Math.abs(sl*7)>2)return null;
  const rate=go.mode==='cut'?-(+go.rate||.5):go.mode==='bulk'?(+go.rate||.25):0,floor=Math.max(b.sex==='f'?1200:1500,burn*.75);let to=Math.max(floor,burn+rate*1100);
  to=Math.round(Math.max(g.cal-150,Math.min(+g.cal+150,to))/25)*25;if(Math.abs(to-g.cal)<75)return null;if(to<g.cal&&(+b.age>0&&+b.age<18||to<floor))return null;
  const wk=sl*7,want=rate;return {to,days:eat.length,up:to>g.cal,mode:go.mode,why:go.mode==='maintenance'?(wk>0?'creeping up':'drifting down'):Math.abs(wk)<.08?'holding steady':(go.mode==='cut')===(wk<0)?(Math.abs(wk)>Math.abs(want)?'moving faster than you planned':'moving slower than you planned'):'going the other way'};});}
function adviceCard(){const a=advice();if(!a)return '';return `<aside class="fd-ad" role="note"><b>Try ${kc(a.to)} kcal a day</b><p>Going by ${a.days} logged days and your weigh-ins, you are ${a.why}. ${a.up?'A bit more':'A bit less'} should put you back on plan.</p><div><button class="btn sm" onclick="adviceUse(${a.to})">Use it</button><button class="btn sm ghost" onclick="adviceLater()">Not now</button></div></aside>`;}
function adviceUse(to){bkSnap('Calorie target changed');D.macroGoals=tgNext(D.macroGoals||{},'cal',to);D.prefs=Object.assign({},D.prefs||{},{adv:todayStr()});save();refresh();}
function adviceLater(){D.prefs=Object.assign({},D.prefs||{},{adv:todayStr()});quietSave();refresh();}
