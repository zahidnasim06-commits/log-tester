/* =====================================================================
   T2.5 Barbell: a side view with real plate colours and sizes.
   20 kg (45 lb) is the main plate; 25s only if "My gym has 25 kg plates" is on.
   Labelled the way lifters talk: 140 kg = "3 plates", 150 kg = "3 plates + 5".
   ===================================================================== */
const PLATE_DEF_KG=[[25,'#E0384B',1,15],[20,'#3C82E8',1,13],[15,'#F2C230',.88,11],[10,'#2FB457',.76,9],[5,'#F4F4F2',.52,7],[2.5,'#E0384B',.42,6],[1.25,'#B8B8B2',.34,5]];
const PLATE_DEF_LB=[[45,'#3C82E8',1,13],[35,'#F2C230',.88,11],[25,'#2FB457',.76,9],[10,'#F4F4F2',.52,7],[5,'#E0384B',.42,6],[2.5,'#B8B8B2',.34,5]];
function barKgSetting(){return +((D.prefs||{}).barKg)===15?15:20;}
function barInU(){return isLb()?45:(barKgSetting());}
function plateDefs(){return isLb()?PLATE_DEF_LB:PLATE_DEF_KG.filter(p=>p[0]!==25||(D.prefs||{}).plates25);}
function liftKind(name){const n=String(name||'').toLowerCase();if(isBarbell(name))return 'bar';if(/dumbbell|\bdb\b|hammer curl|lateral raise|kettlebell/.test(n))return 'db';return 'none';}
/* greedy load per side, in the unit the user sees; leftover is the "short" amount */
function loadBar(kgW){const W=Math.round(inU(+kgW)*100)/100,bar=barInU(),defs=plateDefs();let side=Math.max(0,(W-bar)/2);const plates=[];
  defs.forEach(p=>{while(side+1e-6>=p[0]){plates.push(p);side-=p[0];}});
  const loaded=bar+2*plates.reduce((a,p)=>a+p[0],0),short=Math.round((W-loaded)*100)/100;return {W,bar,plates,loaded,short,under:W<bar};}
function barLabel(L){if(L.under)return 'Less than the bar';const main=plateDefs()[0][0],n=L.plates.filter(p=>p[0]===main).length,rest=L.plates.filter(p=>p[0]!==main).map(p=>String(p[0]));
  let t=n?(main===20||main===45?`${n} plate${n>1?'s':''}`:`${n} × ${main}`)+(rest.length?' + '+rest.join(' + '):''):rest.length?rest.join(' + ')+' a side':'Empty bar';
  if(L.short>=0.25)t+=` · ${String(L.short).replace(/\.0+$/,'')} ${U()} short`;return t;}
