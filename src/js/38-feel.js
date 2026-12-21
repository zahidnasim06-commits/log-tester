(function(){
  const RM=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  /* ---------- what was tapped last ---------- */
  let TAP=null;
  const pick=t=>t&&t.closest&&t.closest('button,[onclick],.tile,label.btn,[role=button]');
  document.addEventListener('pointerup',e=>{const el=pick(e.target);if(!el)return;const r=el.getBoundingClientRect();
    TAP={el,at:performance.now(),r,id:el.id,k:el.getAttribute('data-k'),lab:el.getAttribute('aria-label'),oc:el.getAttribute('onclick'),txt:(el.textContent||'').trim().slice(0,40),cls:el.className&&el.className.baseVal===undefined?String(el.className):''};},true);
  document.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){const el=pick(e.target);if(el)TAP={el,at:performance.now(),r:el.getBoundingClientRect(),oc:el.getAttribute('onclick'),lab:el.getAttribute('aria-label'),txt:(el.textContent||'').trim().slice(0,40)};}},true);
  function find(T){if(T.el&&T.el.isConnected)return T.el;
    if(T.id){const x=document.getElementById(T.id);if(x)return x;}
    const all=[...document.querySelectorAll('button,[onclick],.tile,[role=button]')];
    return all.find(x=>T.k&&x.getAttribute('data-k')===T.k)||all.find(x=>T.oc&&x.getAttribute('onclick')===T.oc&&(x.textContent||'').trim().slice(0,40)===T.txt)||all.find(x=>T.lab&&x.getAttribute('aria-label')===T.lab)||all.find(x=>T.oc&&x.getAttribute('onclick')===T.oc)||null;}
  window.tapRect=()=>TAP&&performance.now()-TAP.at<600?TAP.r:null;
  /* a whole screen opening: it unfolds from what you tapped */
  window.growFrom=(r,el)=>{el=el||document.getElementById('v');if(RM||!r||!r.width||!el||!el.animate)return;const b=el.getBoundingClientRect(),H=innerHeight,t=Math.max(0,r.top-b.top),bot=Math.max(0,b.bottom-r.bottom);
    el.classList.remove('enter');
    try{el.animate([{clipPath:`inset(${t}px ${Math.max(0,b.right-r.right)}px ${bot}px ${Math.max(0,r.left-b.left)}px round 18px)`,opacity:.5},{clipPath:`inset(0px 0px ${Math.max(0,b.bottom-H)}px 0px round 0px)`,opacity:1}],{duration:380,easing:'cubic-bezier(.32,.72,0,1)'});}catch(e){}};
  /* ---------- 1. pulse when a tap saved something ---------- */
  const NO_PULSE='.tin button,.seg button,.seg2 button,.seg3 button,.hold,.danger,.iconbtn[aria-label="Close"],.iconbtn[aria-label="Back"],.lnk';
  let pending=0;
  const _save=window.save;
  window.save=function(){const r=_save.apply(this,arguments);
    if(!RM&&TAP&&performance.now()-TAP.at<700&&!(TAP.el.matches&&TAP.el.matches(NO_PULSE))&&!pending){const T=TAP;TAP=null;pending=1;
      requestAnimationFrame(()=>requestAnimationFrame(()=>{pending=0;const el=find(T);if(!el||el.closest('.sheet-wrap.closing'))return;
        const r=el.getBoundingClientRect();if(!r.width||r.width>window.innerWidth*0.98&&r.height>200)return;
        el.classList.remove('okp');void el.offsetWidth;el.classList.add('okp');setTimeout(()=>el.classList.remove('okp'),520);}));}
    return r;};
  /* ---------- 2. sheets grow out of what you tapped, and shrink back into it ---------- */
  let ORIGIN=null;
  const _open=window.openSheet;
  window.openSheet=function(render,opts){const first=!SH;const T=TAP&&performance.now()-TAP.at<600?TAP:null;
    const r=_open.apply(this,arguments);
    if(!first||RM||!T)return r;const sh=document.querySelector('#sheetRoot .sheet');if(!sh)return r;
    const o=T.r;if(!o||o.width<36||o.height<28||T.el.closest('#sheetRoot'))return r;
    ORIGIN={r:o,el:T.el};
    sh.style.animation='none';sh.style.transformOrigin='50% 50%';const s=sh.getBoundingClientRect();if(!s.width)return r;
    const sx=Math.max(.08,o.width/s.width),sy=Math.max(.04,o.height/s.height),dx=(o.left+o.width/2)-(s.left+s.width/2),dy=(o.top+o.height/2)-(s.top+s.height/2);
    try{sh.animate([{transform:`translate(${dx}px,${dy}px) scale(${sx},${sy})`,borderRadius:'18px',opacity:.6},{transform:'none',borderRadius:'28px 28px 0 0',opacity:1}],{duration:420,easing:'cubic-bezier(.32,.72,0,1)'});
      [...sh.children].forEach(c=>c.animate([{opacity:0},{opacity:0,offset:.35},{opacity:1}],{duration:380,easing:'ease-out'}));}catch(e){}
    return r;};
  const _close=window.closeSheet;
  window.closeSheet=function(now){const sh=document.querySelector('#sheetRoot .sheet'),O=ORIGIN;ORIGIN=null;const had=!!SH;
    const s=sh?sh.getBoundingClientRect():null;
    const r=_close.apply(this,arguments);
    if(!had||now||RM||!O||!sh||!sh.isConnected||!s)return r;
    const el=O.el&&O.el.isConnected?O.el:null,o=el?el.getBoundingClientRect():O.r;if(!o||!o.width||o.bottom<0||o.top>innerHeight)return r;
    const sx=Math.max(.08,o.width/s.width),sy=Math.max(.04,o.height/s.height),dx=(o.left+o.width/2)-(s.left+s.width/2),dy=(o.top+o.height/2)-(s.top+s.height/2);
    sh.style.animation='none';
    try{sh.animate([{transform:'none',opacity:1,borderRadius:'28px 28px 0 0'},{transform:`translate(${dx}px,${dy}px) scale(${sx},${sy})`,opacity:0,borderRadius:'18px'}],{duration:210,easing:'cubic-bezier(.4,0,.6,1)',fill:'forwards'});
      [...sh.children].forEach(c=>c.animate([{opacity:1},{opacity:0}],{duration:120,fill:'forwards'}));}catch(e){}
    return r;};
  const _swap=window.swapSheet;if(typeof _swap==='function')window.swapSheet=function(){ORIGIN=null;return _swap.apply(this,arguments);};
  /* ---------- 5. level up: tap anywhere to close ---------- */
  document.addEventListener('click',e=>{const l=e.target.closest&&e.target.closest('.lvup');if(l&&!e.target.closest('.lvup-bar'))l.remove();});
})();
