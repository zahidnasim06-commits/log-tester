/* =====================================================================
   Flat body map: front and back, coloured by hard sets per week. Loads
   instantly (no 3D), tap a muscle for the detail.
   ===================================================================== */
let MAP_SEL=null;
function muscleLast(k){return memo('mlast:'+k,()=>{const ds=Object.keys(D.workouts).filter(sessionHasWork).sort().reverse();
  for(const d of ds){if((D.workouts[d].exercises||[]).some(e=>!e.skipped&&doneSets(e).length&&((muscleOf(e.name)||{})[k]||0)>=.5))return d;}return null;});}
function muscleTop(k,end,days){const start=shift(end,-(days-1)),by={};
  Object.keys(D.workouts).forEach(d=>{if(d<start||d>end)return;(D.workouts[d].exercises||[]).forEach(e=>{if(e.skipped)return;const f=(muscleOf(e.name)||{})[k]||0,n=doneSets(e).length;if(f&&n)by[e.name]=(by[e.name]||0)+f*n;});});
  return Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0]);}
function mapTip(win){const k=MAP_SEL;if(!k)return muscleTipDefault().replace('nothing is lit up','the map is grey');
  const s=win.s[k]||0,last=muscleLast(k),top=muscleTop(k,win.end,MH_DAYS);
  return `<b>${muscleName(k)}</b>: ${fmtSets(s)} hard sets ${windowLabel(win)}, ${zoneLabel(s)}.${top.length?` Mostly from ${top.map(esc).join(', ')}.`:''}${last?` Last trained ${nice(last).a}.`:' Not trained yet.'}`;}
