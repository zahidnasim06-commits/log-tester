/* =====================================================================
   T2.21 Look: pick an accent and a background. Data colours (PR purple,
   plan-day plates, good and bad) never change, so meaning stays clear.
   ===================================================================== */
const LOOK_ACC=[['white','White','#F4F4F2'],['red','Red','#E0384B'],['blue','Blue','#3C82E8'],['yellow','Yellow','#F2C230'],['green','Green','#2FB457'],['purple','Purple','#A45CFF'],['orange','Orange','#FF8A4C']];
function lookApply(){const p=P(),b=document.body;if(!b)return;const a=p.acc&&p.acc!=='white'?p.acc:null;if(a)b.setAttribute('data-acc',a);else b.removeAttribute('data-acc');
  if(p.bgk==='black')b.setAttribute('data-bg','black');else b.removeAttribute('data-bg');
  const m=document.querySelector('meta[name=theme-color]');if(m)m.setAttribute('content',p.bgk==='black'?'#000000':'#0D0D0E');
  document.querySelectorAll('.hasind').forEach(c=>{c.classList.remove('hasind');c._indLook=null;});try{syncInd();}catch(e){}}
function lookSet(k,v){D.prefs=Object.assign({},D.prefs||{},{[k]:v});save();lookApply();renderDrawer();}
function lookPage(){const p=P(),acc=p.acc||'white',bg=p.bgk||'dark';
  return drGroup('Accent',`<div class="dr-pad"><div class="look-sw" role="radiogroup" aria-label="Accent colour">${LOOK_ACC.map(([v,l,c])=>`<button role="radio" aria-checked="${acc===v}" aria-label="${l}" class="${acc===v?'on':''}" style="--c:${c}" onclick="lookSet('acc','${v}')"></button>`).join('')}</div>
      <div class="look-prev" aria-hidden="true"><div class="row"><span class="btn pri" style="flex:1;pointer-events:none">${ic('play')} Start</span><span class="tgl on" style="pointer-events:none"></span></div><div class="bar"><i></i></div><div class="chiprow"><span class="chip on">Selected</span><span class="chip">Other</span></div></div></div>`,
      'Buttons, switches, tabs and progress bars take this colour. PRs stay purple and your plan days keep their plate colours.')+
    drGroup('Background',`<div class="dr-pad"><div class="look-bg" role="radiogroup" aria-label="Background">${[['dark','Dark','Current'],['black','True black','Saves battery on OLED iPhones']].map(([v,l,s])=>`<button role="radio" aria-checked="${bg===v}" class="${bg===v?'on':''}" style="background:${v==='black'?'#000':'#0D0D0E'}" onclick="lookSet('bgk','${v}')">${l}<span>${s}</span></button>`).join('')}</div></div>`);}
