/* =====================================================================
   Share cards: PNGs drawn by ShareCards (canvas), previewed in a sheet,
   then saved as a normal browser download. Never shows body weight.
   ===================================================================== */
let SHARE=null;
function exerciseSessions(name){return Object.keys(D.workouts).filter(d=>(D.workouts[d].exercises||[]).some(e=>e.name===name&&!e.skipped&&doneSets(e).length)).length;}
function firstTop(name){const ds=Object.keys(D.workouts).sort();for(const d of ds){const e=(D.workouts[d].exercises||[]).find(x=>x.name===name&&!x.skipped);if(!e)continue;const ws=doneSets(e).map(s=>+s.weight).filter(w=>!isNaN(w)&&w>0);if(ws.length)return {d,w:Math.max(...ws)};}return null;}
function pbCardData(pb){const d=pb.date||cur,w=+pb.weight,r=+pb.reps||1,prev=bestBefore(pb.exercise,d),f=firstTop(pb.exercise);
  const since=f&&f.d<d&&w>f.w?`+${kg(Math.round((w-f.w)*100)/100)} ${U()} since ${MON[+f.d.slice(5,7)-1]} ${f.d.slice(0,4)}`:null;
  return {date:d,exercise:pb.exercise,weight:w,reps:r,prevBest:prev||null,e1rm:Math.round(e1rm(w,r)*10)/10,sessions:exerciseSessions(pb.exercise),sinceText:since,bar:barForCard(pb.exercise,w)};}
function sharePB(pb){if(!pb)return;makeCard('pb',pbCardData(pb),`pb-${slug(pb.exercise)}-${pb.date||cur}.png`,`${pb.exercise} PB`);}
function openShareSession(){const pbs=sessionPBs(cur);if(pbs.length){const top=pbs.slice().sort((a,b)=>e1rm(b.weight,b.reps)-e1rm(a.weight,a.reps))[0];sharePB(Object.assign({date:cur},top));}else shareWeek(weekStart(cur));}
function shareWeek(ws){const r=weekReview(ws);
  makeCard('week',{weekLabel:r.label,sessions:r.sessions,target:r.target,sets:r.sets,volumeKg:r.vol,volumeChangePct:r.volChange,
    topMuscle:r.top?{name:r.top.n,sets:Math.round(r.top.s)}:null,streakWeeks:r.streak,pbs:r.pbs.map(p=>({exercise:p.exercise,weight:p.weight,reps:p.reps}))},`week-${ws}.png`,'Weekly review');}
function shareYear(){const y=YIR_YEAR||todayStr().slice(0,4),s=wrappedStats(y);if(!s){toast('Nothing to share yet',`No sessions logged in ${y}.`);return;}
  makeCard('year',{year:s.year,sessions:s.sessions,volumeKg:s.volumeKg,prCount:s.prCount,longestStreak:s.longestStreak,topLift:s.topLift,mostTrainedMuscle:s.mostTrainedMuscle},`year-${y}.png`,`${y} in review`);}
function shareRanks(){const rs=rankedLifts().map(strengthRank).filter(r=>r&&r.started);if(!rs.length)return;
  const L=rs.map(r=>{const i=rankIdx(r.level);return {name:r.name,rank:RANKS[i].l,i,pos:Math.max(.06,Math.min(5,i+(r.next?r.prog:1))),est:`${kg(r.e1rm)} ${U()}${r.perDumbbell?' each':''}`};}).sort((a,b)=>b.pos-a.pos).slice(0,5);
  makeCard('rank',{date:todayStr(),lifts:L,colors:RANKS.map(x=>x.c)},`ranks-${todayStr()}.png`,'Strength ranks');}
function slug(s){return String(s||'card').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'card';}
async function makeCard(kind,data,filename,title){
  if(!window.ShareCards||!ShareCards[kind]){toast('Sharing unavailable','Reload the page and try again.');return;}
  if(SHARE&&SHARE.url)URL.revokeObjectURL(SHARE.url);
  SHARE={busy:true,title,filename};
  if(SH)swapSheet(sheetShare,{noFocus:true});else openSheet(sheetShare,{noFocus:true,onClose:()=>{if(SHARE&&SHARE.url)URL.revokeObjectURL(SHARE.url);SHARE=null;}});
  try{const blob=await ShareCards[kind](data);if(!SHARE)return;SHARE.blob=blob;SHARE.url=URL.createObjectURL(blob);SHARE.busy=false;}
  catch(e){if(!SHARE)return;SHARE.busy=false;SHARE.err="Couldn't draw the card on this device.";}
  if(SH&&SH.render===sheetShare)renderSheet();
}
function canNativeShare(){try{return !!(SHARE&&SHARE.blob&&navigator.canShare&&navigator.share&&navigator.canShare({files:[new File([SHARE.blob],SHARE.filename,{type:'image/png'})]}));}catch(e){return false;}}
function sheetShare(){if(!SHARE)return null;
  return {title:`${ic('share')} ${esc(SHARE.title)}`,noFocus:true,body:SHARE.busy?`<div class="sharewait"><div class="spin" aria-hidden="true"></div><div class="muted">Making your card…</div></div>`
    :SHARE.err?`<div class="hint">${esc(SHARE.err)}</div>`
    :`<img class="sharepic" src="${SHARE.url}" alt="${esc(SHARE.title)} card"><p class="muted small" style="text-align:center;margin:10px 0 0">1080 × 1350 image, ready for Instagram or WhatsApp. Body weight is never on it.</p>`,
    foot:SHARE.busy||SHARE.err?`<button class="btn block" onclick="closeSheet()">Close</button>`
      :`${canNativeShare()?`<button class="btn" onclick="nativeShare()">${ic('share')} Share</button>`:''}<button class="btn pri" onclick="saveCard()">${ic('download')} Save image</button>`};}
async function saveCard(){if(!SHARE||!SHARE.blob)return;
  try{const a=document.createElement('a');a.href=SHARE.url;a.download=SHARE.filename;document.body.appendChild(a);a.click();a.remove();toast('Image saved','Check your downloads.','good');}
  catch(e){toast("Couldn't save here",'Press and hold the picture to save it instead.');}
}
async function nativeShare(){if(!SHARE||!SHARE.blob)return;try{await navigator.share({files:[new File([SHARE.blob],SHARE.filename,{type:'image/png'})],title:SHARE.title});}
  catch(e){if(e&&e.name==='AbortError')return;saveCard();}}
