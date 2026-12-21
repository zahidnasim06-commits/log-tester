/* =====================================================================
   Journal: a place you want to open. A prompt each night, what the day
   held shown alongside, and your entries as pages you can flick back
   through. Body weight never appears here.
   ===================================================================== */
const J_PROMPTS=['What is one thing you are proud of today?','What gave you energy today, and what drained it?','What would make tomorrow a win?','What did you learn today, in the gym or outside it?',
  'Who made today better?','What are you putting off, and what is the first small step?','Describe today in three words. Then explain one of them.','What would you tell yourself this morning?',
  'What went better than you expected?','Where did you surprise yourself?','What is on your mind that you have not said out loud?','What are you grateful for right now?',
  'What is one thing you would do differently?','What moved you closer to where you want to be in a year?'];
let J_D=null,J_OFF=0,J_OPEN=new Set(),_jT=null,HTAB='cal';
const J_ACC=['var(--violet)','var(--papaya)','var(--blue)','var(--pink)','var(--teal)'];
function jPrompt(d){const t=new Date(d+'T12:00:00'),n=Math.floor((t-new Date(t.getFullYear(),0,0))/864e5);return J_PROMPTS[(n+J_OFF)%J_PROMPTS.length];}
function jEntries(){return memo('jEntries',()=>Object.entries(D.journal||{}).filter(([,t])=>t&&String(t).trim()).sort((a,b)=>b[0].localeCompare(a[0])));}
function jWords(t){return (String(t||'').trim().match(/\S+/g)||[]).length;}
function jStreak(){return dayStreak(x=>!!(D.journal[x]&&String(D.journal[x]).trim()));}
function jAccent(d){return J_ACC[(+d.slice(8)+ +d.slice(5,7))%J_ACC.length];}
/* what the day held, as small chips (never weight) */
function jContext(d){const out=[],w=D.workouts[d];
  if(sessionHasWork(d)){out.push(`${ic('dumbbell')}${esc(tLabel(w.type)||'Gym')}`);const pb=sessionPBs(d).length;if(pb)out.push(`${ic('trophy')}${plural(pb,'PB')}`);}
  else if(w&&w.type==='rest')out.push(`${ic('bed')}Rest day`);
  const sl=allSleep()[d];if(sl!=null)out.push(`${ic('moon')}${fmtH(sl)}`);
  const st=(D.study[d]||[]).reduce((a,x)=>a+(+x.minutes||0),0);if(st)out.push(`${ic('cap')}${st} min study`);
  return out.slice(0,4).map(x=>`<span class="jchip">${x}</span>`).join('');}

function jHead(d){const p=(D.jprompts||{})[d];return p?`<div class="jh">${esc(p)}</div>`:'';}
function jSetPrompt(d,p){D.jprompts=D.jprompts||{};if(p)D.jprompts[d]=p;else delete D.jprompts[d];save();}
/* morning: one quiet row instead of the full card */
function journalRow(){const t=D.journal[cur],has=!!(t&&String(t).trim()),n=jStreak();
  return `<button class="jrow" onclick="openJournal('${cur}'${has?'':',true'})"><span class="qi">${ic('journal')}</span><span class="lt"><b>${has?"Today's page · "+plural(jWords(t),'word'):"Tonight's page"}</b><span>${has?esc(String(t).slice(0,60)):esc(jPrompt(cur))}</span></span>${n>1?`<span class="tag">${n} days</span>`:''}${ic('right','chev')}</button>`;}
/* ---------- Today card ---------- */
function journalCard(){const t=D.journal[cur],has=!!(t&&String(t).trim()),n=jStreak(),isT=cur===todayStr();
  if(has)return `<div class="st">Journal<em>${plural(jWords(t),'word')}</em></div>
    <button class="jcard has" style="--c:${jAccent(cur)}" onclick="openJournal('${cur}')" aria-label="Edit ${isT?"today's":'this'} journal page">
      <div class="jk">${ic('journal')} ${isT?"Today's page":'This page'}${n>1?` · ${n} days running`:''}</div>${jHead(cur)}<div class="jt jclamp">${esc(t)}</div><div class="jgo">${ic('edit')} Keep writing</div></button>`;
  return `<div class="st">Journal${n?`<em>${n}-day streak</em>`:''}</div>
    <section class="jcard" style="--c:var(--violet)"><div class="jk">${ic('journal')} ${isT?"Tonight's page":'This page'} is empty</div>
      <div class="jq">${esc(jPrompt(cur))}</div>
      <div class="row" style="margin-top:16px;gap:10px"><button class="btn pri grow" onclick="openJournal('${cur}',true)">${ic('edit')} Write about it</button>
        <button class="btn" onclick="J_OFF++;refresh()" aria-label="Show a different prompt">${ic('history')}</button><button class="btn" onclick="openJournal('${cur}')">Blank</button></div></section>`;}

/* ---------- writer ---------- */
function jCount(){const t=document.getElementById('jr-in'),c=document.getElementById('jr-count');if(t&&c)c.textContent=plural(jWords(t.value),'word');}
/* the prompt is kept beside the entry as its heading; it never goes into your text */
function jUsePrompt(){jKeep();jSetPrompt(J_D,jPrompt(J_D));renderSheet();const t=document.getElementById('jr-in');if(t){try{t.focus();}catch(e){}}}
function jKeep(){const t=document.getElementById('jr-in');if(t){const d=J_D||cur;if(t.value.trim()==='')delete D.journal[d];else D.journal[d]=t.value;}}
function jDelete(){const d=J_D||cur;snapUndo('Journal entry');delete D.journal[d];if(D.jprompts)delete D.jprompts[d];const t=document.getElementById('jr-in');if(t)t.value='';save();closeSheet(true);refresh();}
/* ---------- the journal itself (History > Journal) ---------- */
function jMemory(){const t=todayStr(),has=d=>D.journal[d]&&String(D.journal[d]).trim();
  for(let y=1;y<=4;y++){const d=(+t.slice(0,4)-y)+t.slice(4);if(has(d))return {d,l:y===1?'A year ago today':`${y} years ago today`};}
  for(const [n,l] of [[182,'Six months ago'],[91,'Three months ago'],[30,'A month ago']]){const d=shift(t,-n);if(has(d))return {d,l};}
  return null;}
function jPage(d,t){const open=J_OPEN.has(d),long=t.length>260||t.split('\n').length>5,dt=new Date(d+'T12:00:00'),ctx=jContext(d);
  return `<article class="jpage" style="--c:${jAccent(d)}"><div class="jd"><b>${+d.slice(8)}</b><span>${DAYS[dt.getDay()]}</span></div>
    <div class="jb">${ctx?`<div class="jchips">${ctx}</div>`:''}${jHead(d)}<div class="jt${long&&!open?' jclamp':''}">${esc(t)}</div>
      <div class="jacts">${long?`<button class="lnk" onclick="J_OPEN.${open?'delete':'add'}('${d}');refresh()">${open?'Show less':'Read it all'}</button>`:''}
        <button class="lnk" onclick="openJournal('${d}')">${ic('edit')} Edit</button><button class="lnk" onclick="HTAB='cal';hJump('${d}')">See the day</button></div></div></article>`;}
