/* =====================================================================
   T2.15 Bodyweight lifts show added weight, and a 1RM / % calculator.
   ===================================================================== */
function isBW(name){const e=exCat(name);if(e)return e.eq==='bw';return /pull ?-?ups?|chin ?-?ups?|\bdips?\b|push ?-?ups?|muscle ?-?ups?/i.test(String(name));}
function roundLoad(v){const st=isLb()?5/2.20462:2.5;return Math.round(v/st)*st;}
function pctHTML(max){if(!(max>0))return '';const ps=[95,90,85,80,75,70,65,60];
  return `<div class="pct">${ps.map(p=>`<div><b>${kg(roundLoad(max*p/100))}</b><span>${p}%</span></div>`).join('')}</div>`;}
function workingHTML(name){const b=liftBest(name);if(!b||!(b.est>0)||isBW(name))return '';
  return `<div class="lab" style="margin:16px 0 2px">Your max is about ${kg(Math.round(b.est))} ${U()}</div><p class="muted small" style="margin:0">Estimated from ${kg(b.w)} × ${b.r}. Working weights by percentage:</p>${pctHTML(b.est)}`;}
let CALC={w:'',r:''};
function openCalc(){const r=()=>sheetCalc();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function calcSet(k,v){CALC[k]=v;const o=document.getElementById('calcOut');if(o)o.innerHTML=calcOut();}
function calcOut(){const w=parseFloat(String(CALC.w).replace(',','.')),r=parseInt(CALC.r,10);if(!(w>0)||!(r>=1))return '<p class="muted">Enter a weight and the reps you did.</p>';
  if(r>12)return '<p class="muted">Use a set of 12 reps or fewer. Past that the estimate gets unreliable.</p>';
  const kgW=isLb()?w/2.20462:w,m=r===1?kgW:e1rm(kgW,r);
  return `<div class="calc-big"><b>${kg(Math.round(m*10)/10)}</b><span>${U()} estimated 1-rep max</span></div>${pctHTML(m)}<p class="muted small" style="margin-top:10px">Rounded to the nearest ${isLb()?'5 lb':'2.5 kg'}. An estimate, not a test: real maxes vary by a few per cent.</p>`;}
function sheetCalc(){return {title:'1RM calculator',noFocus:true,body:`<div class="calc-in"><div class="field"><label for="cw">Weight (${U()})</label><input id="cw" class="inp" inputmode="decimal" value="${esc(CALC.w)}" oninput="calcSet('w',this.value)"></div>
  <div class="field"><label for="cr">Reps</label><input id="cr" class="inp" inputmode="numeric" value="${esc(CALC.r)}" oninput="calcSet('r',this.value)"></div></div><div id="calcOut">${calcOut()}</div>`};}
