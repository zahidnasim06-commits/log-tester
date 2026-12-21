/* =====================================================================
   T2.11 Challenge a mate. A link (or code) carries your top lifts as
   estimated one-rep bests. No body weight, no dates, no server.
   ===================================================================== */
let CHAL=null;
function chKey(n){return rankKey(n)||impKey(n);}
function chMine(){const c=exerciseCounts(),seen=new Set(),out=[];
  Object.keys(c).sort((a,b)=>c[b]-c[a]).forEach(n=>{const k=chKey(n);if(!k||seen.has(k))return;const b=liftBest(n);if(!b||!(b.est>0))return;seen.add(k);
    const g=rankKey(n)&&rankGroups()[rankKey(n)];out.push({n:g?g.names[0]:n,k,e:Math.round(b.est)});});return out;}
function chEncode(o){return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function chDecode(code){try{let s=String(code||'').trim();const m=s.match(/#c=([A-Za-z0-9_-]+)/);if(m)s=m[1];s=s.replace(/[^A-Za-z0-9_-]/g,'');
  const o=JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g,'+').replace(/_/g,'/')))));
  if(!o||o.v!==1||!Array.isArray(o.l))return null;
  o.l=o.l.filter(x=>Array.isArray(x)&&x.length>=3&&typeof x[0]==='string'&&+x[2]>0).slice(0,8).map(x=>({n:String(x[0]).slice(0,40),k:String(x[1]||'').slice(0,60),e:+x[2]}));
  o.name=String(o.name||'').slice(0,24);return o.l.length?o:null;}catch(e){return null;}}
function chLink(){const mine=chMine().slice(0,6);if(!mine.length)return null;
  const code=chEncode({v:1,name:P().name||'',l:mine.map(x=>[x.n,x.k,x.e])});return location.origin+location.pathname+'#c='+code;}
function openChallenge(){const r=()=>sheetChallenge();if(SH)swapSheet(r,{noFocus:true});else openSheet(r,{noFocus:true});}
function sheetChallenge(){const mine=chMine().slice(0,6);
  if(CHAL)return sheetVs();
  return {title:'Challenge a mate',noFocus:true,body:`${rvCard()}<p class="muted" style="margin-top:0">Send your top lifts. When they open the link, Log. puts their numbers next to yours, lift by lift. Only your estimated one-rep bests go: no body weight, no dates.</p>
    ${mine.length?`<div class="ch-tbl"><div class="ch-row h"><span>Your top lifts</span><span></span><span class="v">1-rep est.</span></div>${mine.map(x=>`<div class="ch-row"><b>${esc(x.n)}</b><span></span><span class="v">${kg(x.e)} ${U()}</span></div>`).join('')}</div>`:'<p class="mquiet">Log a few sessions first. Your best lifts go here.</p>'}
    <div class="lab" style="margin:18px 0 6px">Got a challenge from someone?</div>
    <div style="display:flex;gap:8px"><input class="inp" id="chIn" placeholder="Paste their link" autocomplete="off" style="flex:1"><button class="btn" onclick="chPaste()">Compare</button></div>
    <div id="chOut" style="display:none;margin-top:8px"></div>`,
    foot:mine.length?`<button class="btn pri block" onclick="chSend()">${ic('share')} Send my lifts</button>`:''};}
function chSend(){const url=chLink();if(!url)return;const txt=`Beat my lifts on Log.: ${url}`;
  try{if(navigator.share){navigator.share({title:'Log. challenge',text:'Beat my lifts on Log.',url}).catch(()=>{});return;}}catch(e){}
  try{navigator.clipboard.writeText(txt).then(()=>toast('Link copied','Paste it to your mate','good'),()=>toast('Copy this link',url));}catch(e){toast('Copy this link',url);}}
function chPaste(){const v=(document.getElementById('chIn')||{}).value,o=chDecode(v),el=document.getElementById('chOut');
  if(!o){if(el){el.style.display='block';el.innerHTML='<div class="hint" role="alert" style="text-align:left;padding:4px;color:var(--red)">That isn\'t a Log. challenge link.</div>';}return;}
  CHAL=o;swapSheet(sheetChallenge,{noFocus:true});}
function sheetVs(){const o=CHAL,mine=chMine(),byK={};mine.forEach(x=>{byK[x.k]=x;});const who=o.name||'Them';let w=0,l=0,eq=0,miss=0;
  const rows=o.l.map(t=>{const m=byK[t.k];if(m){if(m.e>t.e)w++;else if(m.e<t.e)l++;else eq++;}else miss++;return {t,m};});
  const any=rows.some(r=>r.m);
  return {title:`${esc(who)} vs you`,noFocus:true,back:'CHAL=null;openChallenge()',body:`${any?`<div class="ch-score"><b>${w}–${l}</b><span>${w>l?'You lead':w<l?`${esc(who)} leads`:'All square'}${eq?` · ${eq} level`:''}${miss?` · ${miss} you haven't logged`:''}</span></div>`:'<p class="muted" style="margin-top:0">None of these lifts are on this device yet. Log them and come back to this link.</p>'}
    <div class="ch-tbl"><div class="ch-row h"><span>Lift, 1-rep est.</span><span class="v">${esc(who)}</span><span class="v">You</span></div>
    ${rows.map(({t,m})=>`<div class="ch-row"><b>${esc(t.n)}</b><span class="v${m&&t.e>m.e?' win':''}">${kg(t.e)}</span><span class="v${m&&m.e>t.e?' win':''}">${m?kg(m.e):'–'}</span></div>`).join('')}</div>
    <p class="mquiet small" style="margin-top:10px">In ${U()}. Estimated from each person's best set. Opened in Safari? Your logs live in the home screen app: open it there and paste the link under Challenge a mate.</p>`,
    foot:rvBtn()+(mine.length?`<button class="btn pri block" onclick="CHAL=null;chSend()">${ic('share')} Send yours back</button>`:'')};}
/* a link opened with #c=... */
function chFromHash(){if(!LOADED)return;const h=location.hash||'';if(!/^#c=/.test(h))return;const o=chDecode(h);try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}
  if(!o)return;CHAL=o;setTimeout(()=>openChallenge(),400);}

addEventListener('hashchange',chFromHash);
