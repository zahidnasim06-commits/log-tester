/* =====================================================================
   The finish moment (full screen), swipe-to-log on set rows, plate maths.
   Motion is only used where it means something: the week ring closing, the
   numbers counting up, confetti for a PB.
   ===================================================================== */
let FIN=null;
function showFinish(){
  const d=cur,w=D.workouts[d];if(!w)return;closeFinish(true);
  const st=sessionStats(d),pbs=sessionPBs(d),mins=w.start&&w.end?Math.max(1,Math.round((w.end-w.start)/60000)):null,ws=weekStart(d),n=weekSessions(ws),t=weekTarget(ws),hit=n>=t;
  const R=74,C=2*Math.PI*R,from=Math.max(0,Math.min(1,(n-1)/t)),to=Math.max(0,Math.min(1,n/t));
  const el=document.createElement('div');el.className='fin';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Session complete');el.tabIndex=-1;
  el.innerHTML=`<div class="fin-in">
    <div class="fin-k">${ic('check')} Session complete</div><h2 class="fin-t">${esc(tLabel(w.type)||'Session')}</h2>
    <div class="fin-ring"><svg viewBox="0 0 180 180" aria-hidden="true"><circle cx="90" cy="90" r="${R}" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="14"/>
        <circle class="fr-arc" cx="90" cy="90" r="${R}" fill="none" stroke="url(#fing)" stroke-width="14" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C*(1-(REDUCED?to:from))).toFixed(1)}" transform="rotate(-90 90 90)"/>
        <defs><linearGradient id="fing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="${hit?'#2FB457':'#F4F4F2'}"/></linearGradient></defs></svg>
      <div class="fr-c"><em>This week</em><b class="race">${n}<small>/${t}</small></b></div></div>
    <div class="fin-sub">${hit?`Weekly target hit${weekStreak()?` · ${weekStreak()}-week streak`:''}`:`${plural(t-n,'training day')} to go this week`}</div>
    <div class="stat-grid fin-stats">
      <div class="sb c" style="--c:var(--papaya)"><div class="n">${st.sets}</div><div class="l">sets</div></div>
      <div class="sb c" style="--c:var(--blue)"><div class="n">${kgn(st.vol)}</div><div class="l">${U()} moved</div></div>
      ${mins&&mins<300?`<div class="sb c" style="--c:var(--violet)"><div class="n">${mins}</div><div class="l">${mins===1?'minute':'minutes'}</div></div>`:''}
      <div class="sb c" style="--c:var(--pb)"><div class="n">${pbs.length}</div><div class="l">${pbs.length===1?'new PB':'new PBs'}</div></div></div>
    ${pbs.length?`<div class="pblist">${pbs.map(p=>`<div class="pbi">${ic('trophy')}<span>${esc(p.exercise)}<em class="prl">${p.label||'PR'}</em></span><b>${kg(p.weight)} ${U()} × ${p.reps}</b></div>`).join('')}</div>`:''}
    <div class="lab" style="margin:20px 0 8px;text-align:center">How did it feel?</div><div class="faces" id="fin-faces"></div>
    <label class="sr-only" for="fin-j">One line for your journal</label><input id="fin-j" class="inp" style="margin-top:14px" maxlength="200" placeholder="One line for your journal (optional)" enterkeyhint="done">
    <div class="fin-acts"><button class="btn big" onclick="finShare()">${ic('share')} Share</button><button class="btn pri big" id="fin-done" onclick="closeFinish()">Done</button></div>
    <button class="lnk fin-back" onclick="finResume()">Not finished? Go back to the session</button></div>`;
  document.body.appendChild(el);FIN={el,d,key:e=>{if(e.key==='Escape'){e.preventDefault();closeFinish();}}};
  document.addEventListener('keydown',FIN.key);document.documentElement.style.overflow='hidden';
  finFaces();
  requestAnimationFrame(()=>{el.classList.add('in');const arc=el.querySelector('.fr-arc');if(arc&&!REDUCED)setTimeout(()=>{arc.style.strokeDashoffset=(C*(1-to)).toFixed(1);},260);
    if(!REDUCED)setTimeout(()=>{try{animateCounts(el);}catch(e){}},200);
    if(pbs.length)setTimeout(burst,700);
    try{el.querySelector('#fin-done').focus({preventScroll:true});}catch(e){}});
}
function finFaces(){if(!FIN)return;const gs=(D.gymScore[FIN.d]||{}).score,h=FIN.el.querySelector('#fin-faces');if(!h)return;
  h.innerHTML=MOODS.map(m=>{const on=gs!=null&&moodLabel(gs)===m.l;return `<button class="face${on?' on':''}" style="--c:${m.c}" onclick="finFeel(${m.v})" aria-pressed="${on}">${faceSVG(m.v)}${m.l}</button>`;}).join('');}
function finFeel(v){if(!FIN)return;(D.gymScore[FIN.d]=D.gymScore[FIN.d]||{score:null,notes:''}).score=v;save();finFaces();}
function finKeepLine(){if(!FIN)return;const i=FIN.el.querySelector('#fin-j'),v=i?i.value.trim():'';if(!v)return;const d=FIN.d,old=String(D.journal[d]||'').replace(/\s+$/,'');D.journal[d]=old?old+'\n'+v:v;i.value='';save();}
function closeFinish(silent){if(!FIN)return;if(!silent)finKeepLine();const f=FIN;FIN=null;document.removeEventListener('keydown',f.key);document.documentElement.style.overflow='';f.el.remove();if(!silent){refresh();}}
function finShare(){if(!FIN)return;const d=FIN.d;closeFinish();cur=d;openShareSession();}
function finResume(){if(!FIN)return;const d=FIN.d;closeFinish(true);cur=d;resumeSession();T('train');}

/* ---------- plate maths ---------- */
function isBarbell(name){const n=String(name).toLowerCase();if(/dumbbell|\bdb\b|cable|machine|smith|hack|leg press|ez|kettlebell/.test(n))return false;return /barbell|bench press|\bsquat|stiff|deadlift|\brdl\b|military|overhead press|hip thrust/.test(n);}
function plateText(w){w=+w;if(!(w>(isLb()?45/LB_PER_KG:BAR_WEIGHT)+0.01))return '';const p=platesFor(w);if(!p||!p.breakdown.length)return '';
  return p.breakdown.map(x=>x.replace(/^1×/,'')).join(' + ')+' a side'+(p.leftover>(isLb()?0.3:0.01)?` (${Math.round(p.leftover*10)/10} ${U()} short)`:'');}

(function(){let u=null;
  document.addEventListener('pointerdown',e=>{const t=e.target.closest&&e.target.closest('#undoToast');if(!t||e.target.closest('button'))return;u={t,x:e.clientX,y:e.clientY};},{passive:true});
  document.addEventListener('pointermove',e=>{if(!u)return;const dx=e.clientX-u.x,dy=e.clientY-u.y;if(Math.abs(dx)>Math.abs(dy)){u.dx=dx;u.t.style.transform=`translateX(${dx}px)`;u.t.style.opacity=String(Math.max(0,1-Math.abs(dx)/200));}else if(dy>0){u.dy=dy;u.t.style.transform=`translateY(${dy}px)`;}},{passive:true});
  const end=()=>{if(!u)return;const {t,dx,dy}=u;u=null;if(Math.abs(dx||0)>70||(dy||0)>30)hideUndo();else{t.style.transform='';t.style.opacity='';}};
  document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);})();
/* ---------- swipe a set: right to log it, left for Skip / Delete ---------- */
(function(){let s=null,block=0;
  const row=t=>t&&t.closest?t.closest('.set[data-k]'):null;
  document.addEventListener('pointerdown',e=>{if(tab!=='train'||e.button>0||SH)return;if(e.target.closest&&e.target.closest('.set-acts'))return;const r=row(e.target);
    document.querySelectorAll('.set.acts-open').forEach(x=>{if(x!==r){x.classList.remove('acts-open');x.style.transform='';}});if(!r)return;s={r,x:e.clientX,y:e.clientY,dx:0,on:false,id:e.pointerId,open:r.classList.contains('acts-open')};},{passive:true});
  document.addEventListener('pointermove',e=>{if(!s||e.pointerId!==s.id)return;const dx=e.clientX-s.x,dy=e.clientY-s.y;
    if(!s.on){if(Math.abs(dx)<14||Math.abs(dx)<Math.abs(dy)*1.6)return;s.on=true;s.r.classList.add('swiping');}
    const base=s.open?-152:0;s.dx=Math.max(-170,Math.min(96,dx+base));s.r.style.transform=`translateX(${s.dx}px)`;s.r.classList.toggle('sw-log',s.dx>64);},{passive:true});
  const end=e=>{if(!s||e.pointerId!==s.id)return;const {r,dx,on,open}=s;s=null;r.classList.remove('swiping','sw-log');if(!on){if(open){r.classList.remove('acts-open');r.style.transform='';block=Date.now()+350;}return;}block=Date.now()+350;
    const m=/^set-(\d+)-(w|\d+)$/.exec(r.dataset.k||'');
    if(e.type==='pointerup'&&dx<-70){r.classList.add('acts-open');r.style.transform='translateX(-152px)';return;}
    r.classList.remove('acts-open');r.style.transform='';if(e.type!=='pointerup'||!m)return;const i=+m[1],j=m[2]==='w'?'w':+m[2];
    if(dx>64){const st=getSet(i,j);if(st&&!isDone(st)&&!st.skip)tapCheck(i,j);else toast('Already logged','Swipe left to skip or delete it.');}};
  document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);
  document.addEventListener('click',e=>{if(Date.now()<block&&row(e.target)){e.stopPropagation();e.preventDefault();}},true);
})();
