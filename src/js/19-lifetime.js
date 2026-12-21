/* =====================================================================
   Lifetime: totals that only grow, year and month tables, long trends,
   and a quarterly review. No body weight anywhere on this page.
   ===================================================================== */
let LT_Z=90,LT_LIFT=null,QTR=null;
function lifeStats(){return memo('life',()=>{const ys={},ms={},g=(o,k)=>o[k]=o[k]||{ses:0,vol:0,pb:0,st:0,jr:0};
  trainedDays().forEach(d=>{const v=sessionHasWork(d)?dayVolume(d):0,p=sessionHasWork(d)?sessionPBs(d).length:0;[g(ys,d.slice(0,4)),g(ms,d.slice(0,7))].forEach(o=>{o.ses++;o.vol+=v;o.pb+=p;});});
  const mod={};Object.keys(D.study||{}).forEach(d=>{if(!DATE_RE.test(d))return;const m=studyDayMin(d);if(!m)return;g(ys,d.slice(0,4)).st+=m;g(ms,d.slice(0,7)).st+=m;
    (D.study[d]||[]).forEach(x=>{const mm=modOf(x),k=mm?mm.id:'other';mod[k]=(mod[k]||0)+(+x.minutes||0);});});
  jEntries().forEach(([d])=>{g(ys,d.slice(0,4)).jr++;g(ms,d.slice(0,7)).jr++;});
  const tot={ses:0,vol:0,pb:0,st:0,jr:0};Object.values(ys).forEach(o=>Object.keys(tot).forEach(k=>tot[k]+=o[k]));
  return {ys,ms,tot,mod};});}
function ltBucket(d){return LT_Z<=90?weekStart(d):d.slice(0,7)+'-01';}
function ltSeries(vals,mode){const since=shift(todayStr(),-LT_Z),b={};
  Object.keys(vals).forEach(d=>{if(!DATE_RE.test(d)||d<since||d>todayStr())return;const v=vals[d];if(v==null||isNaN(v))return;const k=ltBucket(d),o=b[k]=b[k]||{s:0,n:0,mx:0};o.s+=v;o.n++;o.mx=Math.max(o.mx,v);});
  return Object.keys(b).sort().map(k=>({d:k,v:Math.round((mode==='avg'?b[k].s/b[k].n:mode==='max'?b[k].mx:b[k].s)*10)/10}));}
function ltChart(title,note,pts,unit,c){return `<div class="ltk"><span>${title}</span><em>${note}</em></div>${pts.length>1?`<div class="ltchart">${svgLine(pts,unit,c)}</div>`:`<p class="muted small" style="margin:6px 0 0">${pts.length?'One point so far. A line needs two.':'Nothing logged in this window.'}</p>`}`;}
function qKey(d){return d.slice(0,4)+'-Q'+(Math.floor((+d.slice(5,7)-1)/3)+1);}
function qRange(k){const y=+k.slice(0,4),q=+k.slice(6),m=(q-1)*3,p=n=>String(n).padStart(2,'0');return [`${y}-${p(m+1)}-01`,`${y}-${p(m+3)}-${p(new Date(y,m+3,0).getDate())}`];}
function qShift(k,n){let y=+k.slice(0,4),q=+k.slice(6)+n;while(q<1){q+=4;y--;}while(q>4){q-=4;y++;}return y+'-Q'+q;}
function qStats(k){const [a,b]=qRange(k),o={ses:0,pb:0,st:0,jr:0,sl:null,gain:null};let s=0,n=0;const SL=allSleep();
  o.ses=trainedIn(a,b);Object.keys(D.workouts).forEach(d=>{if(d>=a&&d<=b&&sessionHasWork(d))o.pb+=sessionPBs(d).length;});
  o.st=studyRangeMin(a,b);jEntries().forEach(([d])=>{if(d>=a&&d<=b)o.jr++;});
  Object.keys(SL).forEach(d=>{if(d>=a&&d<=b){s+=SL[d];n++;}});if(n>=5)o.sl=Math.round(s/n*10)/10;
  mainLifts().forEach(name=>{const p=liftSeries(name),inq=p.filter(x=>x.d>=a&&x.d<=b),pre=p.filter(x=>x.d<a);if(!inq.length||!pre.length)return;
    const g=Math.round((Math.max(...inq.map(x=>x.v))-Math.max(...pre.map(x=>x.v)))*10)/10;if(!o.gain||g>o.gain.g)o.gain={name,g};});
  return o;}
function qCard(){const now=qKey(todayStr());if(!QTR)QTR=now;const c=qStats(QTR),p=qStats(qShift(QTR,-1)),[a,b]=qRange(QTR),live=QTR===now;
  const dl=(x,y,u)=>{if(y==null||x==null)return '';const d=Math.round((x-y)*10)/10;return d?`<em class="${d>0?'up':'dn'}">${d>0?'+':'−'}${Math.abs(d)}${u||''}</em>`:'<em>level</em>';};
  const sd=c.ses-p.ses,verdict=!c.ses&&!c.st&&!c.jr?'Nothing logged this quarter.':`${plural(c.ses,'session')}${p.ses?`, ${sd===0?'level with':sd>0?sd+' up on':-sd+' down on'} the quarter before`:''}.${c.pb?` ${plural(c.pb,'PB')}.`:''}${c.gain&&c.gain.g>0?` ${c.gain.name} up ${kg(c.gain.g)} ${U()} on estimated 1RM.`:''}`;
  return `<section class="card"><div class="row"><button class="iconbtn" onclick="QTR=qShift(QTR,-1);refresh()" aria-label="Previous quarter">${ic('left')}</button>
      <div class="grow" style="text-align:center"><b style="font-family:var(--f-display);font-size:20px">${QTR.replace('-',' ')}</b><div class="muted small">${nice(a).a} – ${nice(b).a}${live?' · so far':''}</div></div>
      <button class="iconbtn" onclick="QTR=qShift(QTR,1);refresh()" aria-label="Next quarter" ${live?'disabled style="opacity:.35"':''}>${ic('right')}</button></div>
    <p style="margin:12px 0 6px;font-weight:600">${esc(verdict)}</p>
    <div class="qrow"><span>Sessions</span><b>${c.ses}${dl(c.ses,p.ses)}</b></div><div class="qrow"><span>PBs</span><b>${c.pb}${dl(c.pb,p.pb)}</b></div>
    <div class="qrow"><span>Study</span><b>${Math.round(c.st/6)/10} h${dl(Math.round(c.st/6)/10,Math.round(p.st/6)/10,' h')}</b></div>
    <div class="qrow"><span>Journal pages</span><b>${c.jr}${dl(c.jr,p.jr)}</b></div>
    ${c.sl!=null?`<div class="qrow"><span>Sleep average</span><b>${c.sl} h${dl(c.sl,p.sl,' h')}</b></div>`:''}</section>`;}
function vLife(){const L=lifeStats(),T2=L.tot,h=m=>Math.round(m/6)/10,z=v=>v?v.toLocaleString('en-GB'):'<span class="z">0</span>';
  const yrs=Object.keys(L.ys).sort().reverse(),mons=Object.keys(L.ms).sort().reverse(),lifts=mainLifts();if(!LT_LIFT||!lifts.includes(LT_LIFT))LT_LIFT=lifts[0]||null;
  const row=(k,o)=>`<tr><td>${k}</td><td>${z(o.ses)}</td><td>${z(o.pb)}</td><td>${z(h(o.st))}</td><td>${z(o.jr)}</td><td>${z(Math.round(o.vol/100)/10)}</td></tr>`;
  const head='<tr><th></th><th>Gym</th><th>PBs</th><th>Study h</th><th>Pages</th><th>t</th></tr>';
  const vol={},st={};Object.keys(D.workouts).forEach(d=>{const v=dayVolume(d);if(v)vol[d]=v;});Object.keys(D.study||{}).forEach(d=>{const m=studyDayMin(d);if(m)st[d]=m/60;});
  const lp=LT_LIFT?(()=>{const o={};liftSeries(LT_LIFT,LT_Z).forEach(x=>o[x.d]=x.v);return ltSeries(o,'max');})():[],per=LT_Z<=90?'per week':'per month';
  const modRows=mods().map(m=>({n:m.name,c:m.c,v:L.mod[m.id]||0})).concat(L.mod.other?[{n:'Other',c:'var(--tx3)',v:L.mod.other}]:[]).filter(x=>x.v);
  return `<div class="stat-grid" style="margin-top:14px">
      <div class="sb c" style="--c:var(--papaya)"><div class="n">${T2.ses.toLocaleString('en-GB')}</div><div class="l">training days</div></div>
      <div class="sb c" style="--c:var(--pb)"><div class="n">${T2.pb.toLocaleString('en-GB')}</div><div class="l">PBs</div></div>
      <div class="sb c" style="--c:var(--teal)"><div class="n">${h(T2.st).toLocaleString('en-GB')}</div><div class="l">study hours</div></div>
      <div class="sb c" style="--c:var(--violet)"><div class="n">${T2.jr.toLocaleString('en-GB')}</div><div class="l">journal pages</div></div></div>
    ${modRows.length?`<section class="card tight" style="margin-top:10px">${modRows.map(x=>`<div class="row" style="padding:5px 0"><span class="mdot" style="--c:${x.c}"></span><span class="grow" style="min-width:0">${esc(x.n)}</span><b style="font-variant-numeric:tabular-nums">${h(x.v)} h</b></div>`).join('')}</section>`:''}
    <div class="st">This quarter</div>${qCard()}
    <div class="st">Trends</div><section class="card"><div class="chiprow"><button class="chip sm${LT_Z===90?' on':''}" onclick="LT_Z=90;refresh()" aria-pressed="${LT_Z===90}">3 months</button><button class="chip sm${LT_Z===365?' on':''}" onclick="LT_Z=365;refresh()" aria-pressed="${LT_Z===365}">1 year</button></div>
      ${lifts.length?`<div class="dp-marks" style="margin:12px 0 0">${lifts.map(n=>`<button class="chip sm${n===LT_LIFT?' on no':''}" onclick="LT_LIFT=this.dataset.n;refresh()" data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div>${ltChart('Estimated 1RM','best '+per+', '+U(),lp,' kg','var(--papaya)')}`:''}
      ${ltChart('Volume',U()+' '+per,ltSeries(vol,'sum').map(x=>({d:x.d,v:Math.round(x.v)})),' kg','var(--blue)')}
      ${ltChart('Sleep','average hours '+per,ltSeries(allSleep(),'avg'),' h','var(--violet)')}
      ${ltChart('Study','hours '+per,ltSeries(st,'sum'),' h','var(--teal)')}</section>
    <div class="st">Year by year</div><div class="ltab"><table>${head}${yrs.map(y=>row(y,L.ys[y])).join('')}</table></div>
    <div class="st">Month by month</div><div class="ltab"><table>${head}${mons.map(m=>row(MON[+m.slice(5)-1]+' '+m.slice(2,4),L.ms[m])).join('')}</table></div>`;}

/* ---------- books: the shelf is one setting (log/meta, k_books); reading sessions stay in each day ---------- */
/* D.books is the per-day reading log, so the shelf lives in D.shelf and is saved under the name k_books. */
const META_ALIAS={shelf:'books'},META_UNALIAS={books:'shelf'};
let BK_Q='',BK_DAY=null,BK=null,BKE=null;
function bkNorm(t){return String(t==null?'':t).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim().replace(/^(the|a|an) /,'');}
function bkGet(id){return (D.shelf||[]).find(b=>b.id===id)||null;}
/* every dated reading entry, grouped by the shelf book it belongs to; entries with no shelf book are kept as "orph" */
function bkIndex(){return memo('bkIndex',()=>{const by={},orph={},ids={},nm={};
  (D.shelf||[]).forEach(b=>{ids[b.id]=b;[b.title].concat(b.aka||[]).forEach(t=>{const n=bkNorm(t);if(n&&!(n in nm))nm[n]=b;});});
  Object.keys(D.books||{}).filter(d=>DATE_RE.test(d)).sort().forEach(d=>{(Array.isArray(D.books[d])?D.books[d]:[]).forEach(x=>{if(!x||!(x.title||x.pages||x.fin))return;
    const b=(x.bid&&ids[x.bid])||nm[bkNorm(x.title)];
    if(b)(by[b.id]=by[b.id]||[]).push({d,x});
    else{const n=bkNorm(x.title)||'~';(orph[n]=orph[n]||{title:String(x.title||'').trim()||'Untitled',l:[]}).l.push({d,x});}});});
  return {by,orph,ids,nm};});}
function bkBookOf(x){const i=bkIndex();return (x&&x.bid&&i.ids[x.bid])||i.nm[bkNorm(x&&x.title)]||null;}
/* one reading entry as shown on a day: the shelf title, never the typed variant */
function bkDayLine(x){const b=bkBookOf(x);
  return `<b>${esc(b?b.title:(String(x.title||'').trim()||'Reading'))}</b>${+x.pages?' · '+plural(+x.pages,'page'):''}${x.to!=null&&x.to!==''?' · to p. '+x.to:''}${x.pct!=null&&x.pct!==''?' · '+x.pct+'%':''}${x.minutes?' · '+x.minutes+' min':''}${x.fin?' · finished':''}`;}
function bkDate(s,yr){s=String(s||'');if(/^\d{4}-\d\d$/.test(s))return MON[+s.slice(5,7)-1]+' '+s.slice(0,4);if(!DATE_RE.test(s))return '';
  return nice(s).a+(yr||s.slice(0,4)!==todayStr().slice(0,4)?' '+s.slice(0,4):'');}
function bkFrac(b){if(b.status==='finished')return 1;return Math.max(0,Math.min(1,b.pages?(+b.page||0)/b.pages:(+b.pct||0)/100));}
function bkLeft(b){return b.pages?Math.max(0,b.pages-(+b.page||0)):null;}
function bkLast(b){const l=bkIndex().by[b.id]||[];return l.length?l[l.length-1].d:null;}
/* pages a day over the last two weeks; needs two reading days before it says anything */
function bkPace(b){if(!b.pages||b.status!=='reading')return null;const t=todayStr(),from=shift(t,-13),l=(bkIndex().by[b.id]||[]).filter(s=>s.d>=from&&s.d<=t&&+s.x.pages>0);
  const days=[...new Set(l.map(s=>s.d))];if(days.length<2)return null;return l.reduce((a,s)=>a+ +s.x.pages,0)/(daysBetween(days[0],t)+1);}
function bkRange(b){const a=bkDate(b.start,true),z=bkDate(b.finish,true);return a&&z&&a!==z?`${a} – ${z}`:(z||a);}
function bkMeta(b){const ab=b.approx||b.pa?'about ':'';
  if(b.status==='finished')return [bkRange(b)?(b.start&&b.finish&&b.start!==b.finish?bkRange(b):'Finished '+bkRange(b)):'Finished',b.pages?`${ab}${b.pages} pages`:''].filter(Boolean).join(' · ');
  if(b.status==='unread')return b.pages?`${b.approx?'about ':''}${b.pages} pages`:'No page count';
  const left=bkLeft(b),last=bkLast(b),pace=bkPace(b),out=[];
  out.push(left!=null?`${ab}${plural(left,'page')} left`:`${Math.round(bkFrac(b)*100)}% read`);
  if(last)out.push('last read '+bkDate(last));else if(b.start)out.push(`started ${b.sa?'about ':''}${bkDate(b.start)}`);
  if(pace&&left)out.push(`about ${plural(Math.max(1,Math.ceil(left/pace)),'day')} left at your pace`);
  return out.join(' · ');}
function bkCard(b){const f=bkFrac(b),fin=b.status==='finished';
  return `<button class="bk${fin?' bkdone':''}" data-k="bk-${b.id}" onclick="bkOpen('${b.id}')" aria-label="${esc(b.title)}, ${fin?'finished':b.status==='unread'?'unread':Math.round(f*100)+' percent read'}. Open">
    <b>${esc(b.title)}</b>${b.author?`<span class="au">${esc(b.author)}</span>`:''}
    ${b.status!=='unread'||f>0?`<span class="bar"><i style="width:${Math.round(f*100)}%"></i></span>`:''}
    <span class="mt"><span>${esc(bkMeta(b))}</span>${fin?'':b.status==='reading'||f>0?`<span>${Math.round(f*100)}%</span>`:''}</span></button>`;}
function openBooks(){const keep=cur!==todayStr()?cur:null;if(SH)closeSheet(true);PTAB='books';BK_DAY=keep;const from=tapRect();T('progress');growFrom(from);}
function vBooks(){const S=D.shelf||[],q=bkNorm(BK_Q),hit=b=>!q||bkNorm(b.title+' '+(b.author||'')).includes(q);
  const rd=S.filter(b=>b.status==='reading'&&hit(b)),un=S.filter(b=>b.status==='unread'&&hit(b)),
    fi=S.filter(b=>b.status==='finished'&&hit(b)).sort((a,b)=>String(b.finish||'').localeCompare(String(a.finish||'')));
  const yrs={};S.filter(b=>b.status==='finished').forEach(b=>{const y=String(b.finish||'').slice(0,4)||'No date';yrs[y]=(yrs[y]||0)+1;});
  const orph=Object.values(bkIndex().orph).filter(o=>!q||bkNorm(o.title).includes(q));
  const sec=(t,l)=>l.length?`<div class="st">${t}<em>${l.length}</em></div>${l.map(bkCard).join('')}`:'';
  return `${BK_DAY?`<div class="editing inl" role="status" style="margin-top:12px">${ic('edit')}<span>Logging for <b>${dayShort(BK_DAY)}</b></span><button class="btn" onclick="BK_DAY=null;refresh()">Today</button></div>`:''}
  <div class="row" style="margin-top:12px"><input id="bk-q" class="inp grow" type="search" autocomplete="off" aria-label="Search books" placeholder="Search title or author" value="${esc(BK_Q)}" oninput="BK_Q=this.value;refresh()"><button class="iconbtn" style="height:52px;width:52px;flex:0 0 auto" onclick="bkNew()" aria-label="Add a book">${ic('plus')}</button></div>
  <div class="jchips" id="bk-yrs" style="margin:12px 0 0"><span class="jchip">Finished</span>${Object.keys(yrs).sort().reverse().map(y=>`<span class="jchip">${y} · <b style="color:var(--tx)">${yrs[y]}</b></span>`).join('')||'<span class="jchip">none yet</span>'}</div>
  ${sec('Reading',rd)}${sec('Unread',un)}${sec('Finished',fi)}
  ${orph.length?`<div class="st">In your log, not on the shelf<em>${orph.length}</em></div>${orph.map(o=>`<button class="bk" onclick="bkNew(decodeURIComponent('${encodeURIComponent(o.title)}'))" aria-label="${esc(o.title)}, add to shelf"><b>${esc(o.title)}</b><span class="mt"><span>${plural(o.l.length,'day')} logged · tap to add to the shelf</span></span></button>`).join('')}`:''}
  ${q&&!rd.length&&!un.length&&!fi.length&&!orph.length?`<p class="hint">No book matches.</p>`:''}
  <button class="btn block" style="margin-top:14px" onclick="bkNew()">${ic('plus')} Add a book</button>`;}

/* tap a book: number pad for the page you are on, then Save, Start or Mark finished */
function bkOpen(id){if(!bkGet(id))return;BK={id,v:'',fresh:true,date:BK_DAY||todayStr()};BKE=null;const o={noFocus:true,onClose:()=>{BK=null;BKE=null;}};if(SH)swapSheet(sheetBook,o);else openSheet(sheetBook,o);}
function sheetBook(){if(!BK)return null;const b=bkGet(BK.id);if(!b)return null;
  const pm=!!b.pages,cur0=pm?(+b.page||0):(+b.pct||0),has=BK.v!=='',fin=b.status==='finished',all=bkIndex().by[b.id]||[],ss=all.slice(-4).reverse();
  return {title:esc(b.title),noFocus:true,body:`<div class="muted small" style="margin:-4px 0 12px">${esc([b.author,b.status==='unread'?'Unread':bkMeta(b)].filter(Boolean).join(' · '))}</div>
    ${fin?'':`<div class="np-vals" style="grid-template-columns:1fr"><div class="np-val on"><span>${pm?'Current page':'Percent read'}</span><b class="${has?'':'ph'}">${has?esc(BK.v):cur0}<small style="font-size:15px;font-weight:600;color:var(--tx2);margin-left:6px">${pm?`of ${b.approx?'about ':''}${b.pages}`:'%'}</small></b></div></div>
    <div class="np-step three">${(pm?[10,20,50]:[5,10,25]).map(n=>`<button class="btn" onclick="bkStep(${n})">+${n}</button>`).join('')}</div>
    <div class="np-keys">${['1','2','3','4','5','6','7','8','9','','0','del'].map(k=>k===''?'<span></span>':`<button onclick="bkKey('${k}')" aria-label="${k==='del'?'Delete':k}">${k==='del'?ic('left'):k}</button>`).join('')}</div>`}
    <div class="field" style="margin-top:14px"><label for="bk-d">${fin?'Finished on':'Date'}</label><input id="bk-d" class="inp" type="date" max="${todayStr()}" value="${esc(fin?(DATE_RE.test(b.finish)?b.finish:''):BK.date)}" onchange="${fin?'bkFinDate(this.value)':'bkSetDate(this.value)'}">
      ${fin&&b.finish&&!DATE_RE.test(b.finish)?`<span class="muted small">Now: ${bkDate(b.finish)}, month only.</span>`:''}</div>
    ${ss.length?`<div class="lab" style="margin-top:16px">Logged</div>${ss.map(s=>`<div class="qrow"><span>${bkDate(s.d,true)}</span><b>${[+s.x.pages?plural(+s.x.pages,'page'):'',s.x.pct!=null&&s.x.pct!==''?s.x.pct+'%':'',s.x.minutes?s.x.minutes+' min':'',s.x.fin?'finished':''].filter(Boolean).join(' · ')||'read'}</b></div>`).join('')}${all.length>ss.length?`<p class="muted small" style="margin:8px 0 0">+ ${plural(all.length-ss.length,'earlier day')}.</p>`:''}`:''}
    <button class="btn ghost block" style="margin-top:12px" onclick="bkEdit()">${ic('edit')} Edit details</button>`,
    foot:fin?DONE_FOOT:b.status==='unread'?`<button class="btn" onclick="bkCommit('finish')">Mark finished</button><button class="btn pri" onclick="bkCommit('start')">Start</button>`
      :`<button class="btn" onclick="bkCommit('finish')">Mark finished</button><button class="btn pri" onclick="bkCommit('save')">Save</button>`};}
function bkKey(k){if(!BK)return;let v=BK.v;if(k==='del')v=BK.fresh?'':v.slice(0,-1);else{v=BK.fresh?k:(v==='0'?k:v+k);if(v.length>5)return;}BK.fresh=false;BK.v=v;renderSheet();}
function bkStep(n){if(!BK)return;const b=bkGet(BK.id);if(!b)return;const pm=!!b.pages,base=BK.v!==''?+BK.v:(pm?(+b.page||0):(+b.pct||0));
  BK.v=String(Math.max(0,Math.min(pm?b.pages:100,base+n)));BK.fresh=true;renderSheet();}
function bkSetDate(v){if(!BK)return;BK.date=DATE_RE.test(v)&&v<=todayStr()?v:todayStr();renderSheet();}
/* every book change: its own entry in Recent changes and an Undo toast straight away */
function bkSnap(label){histCommit();HIST_LABEL=label;showUndo(label,Date.now());}
function bkFinDate(v){const b=bkGet(BK&&BK.id);if(!b||!DATE_RE.test(v)||v>todayStr()||v===b.finish)return;bkSnap(`${b.title}: finish date`);b.finish=v;save();refresh();}
/* the pages read go under the day they were read; a correction downwards only trims that day's own entry */
function bkLog(b,d,delta,v,fin){if(!delta&&!fin)return;const pm=!!b.pages,l=D.books[d]=Array.isArray(D.books[d])?D.books[d]:[];
  let e=l.find(x=>x&&(x.bid===b.id||(!x.bid&&bkNorm(x.title)===bkNorm(b.title))));
  if(!e){if(delta<0&&!fin){if(!l.length)delete D.books[d];return;}e={title:b.title,minutes:'',pages:''};l.push(e);}
  e.bid=b.id;
  if(pm){const p=(+e.pages||0)+delta;e.pages=p>0?p:'';e.to=v;}else e.pct=v;
  if(fin)e.fin=true;
  if(!e.fin&&!(+e.pages>0)&&(e.pct==null||e.pct==='')&&!e.minutes){l.splice(l.indexOf(e),1);if(!l.length)delete D.books[d];}}
function bkCommit(kind){const b=bkGet(BK&&BK.id);if(!b)return;const d=BK.date||todayStr(),pm=!!b.pages,cur0=pm?(+b.page||0):(+b.pct||0),max=pm?b.pages:100;
  let v=BK.v===''?cur0:Math.max(0,Math.min(max,Math.round(+BK.v)||0));if(kind==='finish')v=max;
  if(kind==='save'&&v===cur0){closeSheet();return;}
  bkSnap(`${b.title}: ${kind==='finish'?'finished':kind==='start'&&v===cur0?'started':pm?'page '+v:v+'%'}`);
  if(pm)b.page=v;else b.pct=v;delete b.pa;
  if(b.status==='unread'){b.status='reading';if(!b.start){b.start=d;delete b.sa;}}
  if(kind==='finish'){b.status='finished';b.finish=d;if(!b.start)b.start=d;}
  bkLog(b,d,v-cur0,v,kind==='finish');
  save();closeSheet(true);}

/* details: title, author, pages, status, dates. Also how a book is added by hand. */
function bkEdit(){const b=bkGet(BK&&BK.id);if(!b)return;BKE=JSON.parse(JSON.stringify(b));swapSheet(sheetBookEdit,{noFocus:true});}
function bkNew(t){BK=null;BKE={id:null,title:t||'',author:'',pages:null,approx:false,page:0,status:'unread',start:'',finish:''};const o={noFocus:true,onClose:()=>{BK=null;BKE=null;}};if(SH)swapSheet(sheetBookEdit,o);else openSheet(sheetBookEdit,o);}
function bkBack(){const id=BKE&&BKE.id;BKE=null;if(id&&bkGet(id)){BK={id,v:'',fresh:true,date:BK_DAY||todayStr()};swapSheet(sheetBook,{noFocus:true});}else closeSheet();}
function sheetBookEdit(){const e=BKE;if(!e)return null;const pm=+e.pages>0;
  const dt=(k,l)=>`<div class="field" style="margin-top:14px"><label for="bke-${k}">${l}</label><input id="bke-${k}" class="inp" type="date" max="${todayStr()}" value="${DATE_RE.test(e[k])?e[k]:''}" onchange="BKE.${k}=this.value;delete BKE.sa">${e[k]&&!DATE_RE.test(e[k])?`<span class="muted small">Now: ${bkDate(e[k])}, month only. Pick a day to be exact.</span>`:''}</div>`;
  return {title:e.id?'Book details':'Add a book',back:e.id?'bkBack()':'',noFocus:true,body:`
    <div class="field"><label for="bke-t">Title</label><input id="bke-t" class="inp" maxlength="120" autocomplete="off" value="${esc(e.title)}" oninput="BKE.title=this.value"></div>
    <div class="field" style="margin-top:14px"><label for="bke-a">Author</label><input id="bke-a" class="inp" maxlength="80" autocomplete="off" value="${esc(e.author||'')}" oninput="BKE.author=this.value"></div>
    <div class="field" style="margin-top:14px"><label for="bke-p">Total pages</label><input id="bke-p" class="inp num" type="number" inputmode="numeric" min="1" step="1" value="${pm?e.pages:''}" placeholder="Empty = track by percent" onchange="bkePages(this.value)">
      <span class="muted small">${e.approx&&pm?'Typical edition, so approximate. Put in the count from your copy.':'Leave empty to track by percent instead.'}</span></div>
    <div class="lab" style="margin-top:14px">Status</div><div class="chiprow" style="margin-top:6px">${[['unread','Unread'],['reading','Reading'],['finished','Finished']].map(([k,l])=>`<button class="chip${e.status===k?' on':''}" onclick="BKE.status='${k}';renderSheet()" aria-pressed="${e.status===k}">${l}</button>`).join('')}</div>
    ${e.status==='finished'?'':`<div class="field" style="margin-top:14px"><label for="bke-c">${pm?'Current page':'Percent read'}</label><input id="bke-c" class="inp num" type="number" inputmode="numeric" min="0" step="1" value="${pm?(+e.page||0):(+e.pct||0)}" onchange="BKE.${pm?'page':'pct'}=this.value;delete BKE.pa"></div>`}
    ${e.status==='unread'?'':dt('start','Started')}${e.status==='finished'?dt('finish','Finished'):''}
    ${e.id?`<button class="btn ghost block hold" style="margin-top:16px;color:#FF9AA8" data-hold="bkRemove()" aria-label="Hold to remove from shelf">${ic('trash')} Hold to remove from shelf</button><p class="muted small" style="margin:6px 0 0;text-align:center">Days you logged for it stay in your log.</p>`:''}`,
    foot:`<button class="btn pri" onclick="bkeSave()">${e.id?'Save':'Add book'}</button>`};}
function bkePages(v){const n=Math.round(+v),was=+BKE.pages>0?+BKE.pages:null;
  if(n>0){if(!was&&+BKE.pct>0)BKE.page=Math.round(+BKE.pct/100*n);BKE.pages=n;}
  else{if(was)BKE.pct=Math.round((+BKE.page||0)/was*100);BKE.pages=null;}
  BKE.approx=false;renderSheet();}
function bkeSave(){const e=BKE;if(!e)return;e.title=String(e.title||'').trim();if(!e.title){toast('Give it a title','','bad');return;}
  e.author=String(e.author||'').trim();e.pages=+e.pages>0?Math.round(+e.pages):null;D.shelf=Array.isArray(D.shelf)?D.shelf:[];
  const old=e.id?bkGet(e.id):null,t=todayStr();
  if(D.shelf.some(b=>b.id!==e.id&&bkNorm(b.title)===bkNorm(e.title))){toast('Already on your shelf','','bad');return;}
  if(e.pages){e.page=Math.max(0,Math.min(e.pages,Math.round(+e.page||0)));delete e.pct;}else{e.pct=Math.max(0,Math.min(100,Math.round(+e.pct||0)));e.page=0;}
  ['start','finish'].forEach(k=>{if(e[k]&&!/^\d{4}-\d\d(-\d\d)?$/.test(e[k]))e[k]='';if(DATE_RE.test(e[k])&&e[k]>t)e[k]=t;});
  if(e.status==='finished'){if(e.pages)e.page=e.pages;else e.pct=100;if(!e.finish)e.finish=t;if(!e.start)e.start=e.finish;}
  else{e.finish='';if(e.status==='reading'){if(!e.start)e.start=t;}else{e.start='';delete e.sa;}}
  /* a renamed book keeps its old name as an alias, so days logged under it still belong to it */
  if(old&&bkNorm(old.title)!==bkNorm(e.title)){e.aka=(e.aka||[]).filter(x=>bkNorm(x)!==bkNorm(e.title));if(!e.aka.some(x=>bkNorm(x)===bkNorm(old.title)))e.aka.push(old.title);}
  if(old&&JSON.stringify(old)===JSON.stringify(e)){bkBack();return;}
  bkSnap(old?`${e.title}: details`:`${e.title} added`);
  if(old)D.shelf[D.shelf.indexOf(old)]=e;else{e.id=uid();D.shelf.push(e);}
  save();const id=e.id;BKE=null;if(old){BK={id,v:'',fresh:true,date:BK_DAY||todayStr()};swapSheet(sheetBook,{noFocus:true});refresh();}else closeSheet(true);}
function bkRemove(){const b=bkGet(BKE&&BKE.id);if(!b)return;bkSnap(`${b.title} removed`);D.shelf=D.shelf.filter(x=>x!==b);save();BKE=null;BK=null;closeSheet(true);}

/* ---------- "Left today": what is still open, as chips. Today only. No sleep, no weight. ---------- */
/* extras (mood, steps, creatine) only show once they are a habit: logged on 3 of the last 14 days */
function ltHabit(has){const t=todayStr();let n=0;for(let i=1;i<=14;i++)if(has(shift(t,-i)))n++;return n>=3;}
function ltItems(){const t=todayStr(),ws=weekStart(t),w=D.workouts[t],h=D.habits[t]||{},out=[];
  const trainDay=!dayOff(t)&&!(w&&(w.type==='rest'||w.type==='missed'))&&h.gym!=='n'&&!weekOff(ws)&&weekSessions(ws)<weekTarget(ws);
  if(trainDay&&!dayTrained(t))out.push(['dumbbell','var(--papaya)','Workout',w&&isTrainingType(w.type)&&(w.exercises||[]).length?"T('train')":'openSessionPicker()']);
  if(!allNutrition()[t])out.push(['food','var(--pink)','Food',"openLog('food')"]);
  if(!studyDayMin(t))out.push(['cap','var(--teal)','Study','openStudy()']);
  if(!(D.journal[t]&&String(D.journal[t]).trim()))out.push(['journal','var(--violet)','Journal',`openJournal('${t}')`]);
  const rd=(D.shelf||[]).filter(b=>b.status==='reading');
  if(rd.length&&!(Array.isArray(D.books[t])&&D.books[t].some(x=>x&&(x.title||x.pages)))){const b=rd.slice().sort((a,z)=>String(bkLast(z)||z.start||'').localeCompare(String(bkLast(a)||a.start||'')))[0];out.push(['book','var(--amber)','Reading',`bkOpen('${b.id}')`]);}
  if(allSteps()[t]==null&&ltHabit(d=>D.steps[d]!=null&&D.steps[d]!==''))out.push(['steps','var(--blue)','Steps',"openLog('steps')"]);
  if(!tickOn('creatine',t)&&ltHabit(d=>tickOn('creatine',d)))out.push(['pill','var(--green)','Creatine','quickTick()']);
  return out;}
