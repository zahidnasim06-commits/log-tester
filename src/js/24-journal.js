/* =====================================================================
   T2.5 Journal: a full-screen writing page and a plain timeline.
   ===================================================================== */
let J_Q='',J_NOP=new Set();
function jShownPrompt(d){const p=(D.jprompts||{})[d];if(p)return p;if(J_NOP.has(d)||(D.journal[d]&&String(D.journal[d]).trim()))return '';return jPrompt(d);}
function openJournal(d,usePrompt){J_D=d||cur;
  openSheet(sheetJournal,{noFocus:true,cls:'jfull',onClose:jFlush,after:()=>{const t=document.getElementById('jr-in');if(!t)return;jCount();jGrow(t);
    if(usePrompt||!D.journal[J_D]){try{t.focus({preventScroll:true});t.setSelectionRange(t.value.length,t.value.length);}catch(e){}}}});}
function jGrow(t){t.style.height='auto';t.style.height=Math.max(t.scrollHeight,window.innerHeight*.45)+'px';}
function jKeepPrompt(d,v){if(v.trim()&&!(D.jprompts||{})[d]&&!J_NOP.has(d)){const p=jPrompt(d);D.jprompts=D.jprompts||{};D.jprompts[d]=p;}}
function journalInput(v){clearTimeout(_jT);const d=J_D||cur;_jT=setTimeout(()=>{_jT=null;jKeepPrompt(d,v);if(v.trim()==='')delete D.journal[d];else D.journal[d]=v;save();const s=document.getElementById('jr-saved');if(s)s.textContent='Saved';},500);
  const s=document.getElementById('jr-saved');if(s)s.textContent='Saving…';jCount();const t=document.getElementById('jr-in');if(t)jGrow(t);}
function jFlush(){const t=document.getElementById('jr-in');if(_jT){clearTimeout(_jT);_jT=null;}if(t){const d=J_D||cur,v=t.value;jKeepPrompt(d,v);if(v.trim()==='')delete D.journal[d];else D.journal[d]=v;save();}refresh();}
function jNoPrompt(){const d=J_D||cur;jKeep();J_NOP.add(d);jSetPrompt(d,null);renderSheet();}
function jNewPrompt(){const d=J_D||cur;jKeep();J_NOP.delete(d);J_OFF++;const has=(D.jprompts||{})[d];if(has||(D.journal[d]&&String(D.journal[d]).trim()))jSetPrompt(d,jPrompt(d));renderSheet();}
function sheetJournal(){const d=J_D||cur,ctx=jContext(d),has=!!(D.journal[d]&&String(D.journal[d]).trim()),pr=jShownPrompt(d),isT=d===todayStr();
  return {title:isT?'Today':longDate(d),cls:'jfull',noFocus:true,body:`
    <div class="jf-date">${isT?longDate(d):DAYS[new Date(d+'T12:00:00').getDay()]+' · '+d.slice(0,4)}</div>
    ${pr?`<h3 class="jf-q" style="--c:${jAccent(d)}">${esc(pr)}</h3>`:''}
    <div class="jf-tools"><button class="lnk" onclick="jNewPrompt()">${pr?'Different prompt':'Add a prompt'}</button>${pr?`<button class="lnk" onclick="jNoPrompt()">No prompt</button>`:''}</div>
    ${ctx?`<div class="jchips">${ctx}</div>`:''}
    <label class="sr-only" for="jr-in">Journal entry</label>
    <textarea id="jr-in" class="jf-in" placeholder="Start anywhere. Nobody reads this but you." oninput="journalInput(this.value)">${esc(D.journal[d]||'')}</textarea>
    <div class="jf-meta"><span id="jr-count">${plural(jWords(D.journal[d]),'word')}</span><span id="jr-saved">${has?'Saved':''}</span></div>
    ${has?`<button class="lnk jf-del hold" data-hold="jDelete()" aria-label="Hold to delete this page">${ic('trash')} Hold to delete page</button>`:''}`,
    foot:`<button class="btn pri" onclick="closeSheet()">Done</button>`};}

/* ---------- timeline (History > Journal) ---------- */
function jFirst(t){return String(t).trim().split('\n').filter(x=>x.trim()).slice(0,2).join(' ');}
function jMatch(d,t){if(!J_Q)return true;const q=J_Q.toLowerCase();return String(t).toLowerCase().includes(q)||String((D.jprompts||{})[d]||'').toLowerCase().includes(q)||longDate(d).toLowerCase().includes(q);}
function jItem(d,t){const dt=new Date(d+'T12:00:00'),p=(D.jprompts||{})[d];
  return `<button class="jt-i" style="--c:${jAccent(d)}" onclick="openJournal('${d}')" aria-label="${esc(longDate(d))}: open this page"><span class="jt-d"><b>${+d.slice(8)}</b><span>${DAYS[dt.getDay()]}</span></span>
    <span class="jt-x">${p?`<em>${esc(p)}</em>`:''}<span class="jt-l">${esc(jFirst(t))}</span></span></button>`;}
function jPageName(){return nowHour()<17?"Today's page":"Tonight's page";}
/* today's page already sits at the top, so the list starts at the day before unless you are searching */
function jListHTML(){const ents=jEntries().filter(([d,t])=>jMatch(d,t)&&(J_Q||d!==todayStr()));if(!ents.length&&!J_Q&&jEntries().length)return '';if(!ents.length)return `<p class="muted jt-none">${J_Q?'No pages mention “'+esc(J_Q)+'”.':'No pages yet.'}</p>`;
  let html='',month='';const lim=J_Q?ents.length:J_N;
  ents.slice(0,lim).forEach(([d,x])=>{const mk=d.slice(0,7);if(mk!==month){month=mk;html+=`<div class="jmonth"><b>${MONF[+d.slice(5,7)-1]}</b> ${d.slice(0,4)}</div>`;}html+=jItem(d,x);});
  if(ents.length>lim)html+=`<button class="btn block" style="margin-top:14px" onclick="J_N+=24;jSearch(J_Q)">Older pages (${ents.length-lim} more)</button>`;return html;}
function jSearch(v){J_Q=String(v||'').trim();const el=document.getElementById('jlist');if(el)el.innerHTML=jListHTML();}
function vJournal(){
  const ents=jEntries(),t=todayStr(),today=D.journal[t]&&String(D.journal[t]).trim(),words=ents.reduce((a,[,x])=>a+jWords(x),0),mem=jMemory(),n=jStreak();
  const write=`<button class="jt-new" onclick="openJournal('${t}',true)"><span class="jt-pen">${ic('edit')}</span><span class="jt-x"><b>${today?"Keep writing today's page":jPageName()}</b><span class="jt-l">${esc(today?jFirst(D.journal[t]):jPrompt(t))}</span></span></button>`;
  if(!ents.length)return `<div class="jt-wrap">${write}<p class="muted jt-none">Your pages will line up here, newest first.</p></div>`;
  return `<div class="jt-wrap"><p class="jt-sum">${plural(ents.length,'page')} · ${n?n+'-day streak · ':''}${words>=1000?(Math.round(words/100)/10)+'k':words} words</p>
    <label class="jt-search">${ic('search')}<input type="search" placeholder="Search your pages" value="${esc(J_Q)}" oninput="jSearch(this.value)" aria-label="Search your journal"></label>
    ${write}
    ${mem&&!J_Q?`<button class="jt-new mem" onclick="openJournal('${mem.d}')"><span class="jt-pen">${ic('history')}</span><span class="jt-x"><b>${mem.l}</b><span class="jt-l">${esc(jFirst(D.journal[mem.d]))}</span></span></button>`:''}
    <div id="jlist">${jListHTML()}</div></div>`;
}
