/* ===== T2.7 micro-interactions ===== */
(function(){
  const RM=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- stretchy tab indicator ---------- */
  const IND=new Map();
  const GROUPS='.tin,.seg,.seg2,.seg3';
  function gkey(c){
    const where=c.closest('#sheetRoot')?'s':c.closest('#drawerRoot')?'d':c.classList.contains('tin')?'t':'v';
    return where+'|'+c.className.replace(/\b(hasind|ind-[a-z]|noanim)\b/g,'').trim()+'|'+[...c.children].map(b=>(b.textContent||'').trim()).join('|');
  }
  function look(c,on){
    const a=getComputedStyle(on,'::after'),s=getComputedStyle(on);
    const ah=parseFloat(a.height)||0;
    if(a.content&&a.content!=='none'&&ah>0&&ah<6){
      const bw=on.getBoundingClientRect().width||1,al=parseFloat(a.left)||0,ar=parseFloat(a.right);
      const aw=parseFloat(a.width)||(bw-al-(isNaN(ar)?al:ar));
      return {u:1,bg:a.backgroundColor,h:ah,inL:al/bw,inR:(bw-al-aw)/bw,rad:a.borderRadius};
    }
    const bg=s.backgroundColor,sh=s.boxShadow;
    if((bg==='rgba(0, 0, 0, 0)'||bg==='transparent')&&(!sh||sh==='none'))return null;
    return {u:0,bg,sh,rad:s.borderRadius};
  }
  function place(c,p){c.style.setProperty('--il',p.l+'px');c.style.setProperty('--ir',p.r+'px');c.style.setProperty('--it',p.t+'px');c.style.setProperty('--ih',p.h+'px');}
  function syncGroup(c){
    const on=c.querySelector(':scope>button.on');
    if(!on){c.classList.remove('hasind');return;}
    let L=c._indLook;
    if(!L||!c.classList.contains('hasind')){
      c.classList.remove('hasind','ind-r','ind-l');
      L=look(c,on);c._indLook=L;
      if(!L)return;
      c.style.setProperty('--ibg',L.bg);c.style.setProperty('--ish',L.sh||'none');c.style.setProperty('--irad',L.rad||'0');
    }
    const cr=c.getBoundingClientRect(),br=on.getBoundingClientRect();
    if(!br.width)return;
    let l=br.left-cr.left-c.clientLeft+c.scrollLeft,w=br.width,t=br.top-cr.top-c.clientTop,h=br.height;
    if(L.u){l+=w*L.inL;w=w*(1-L.inL-L.inR);t=t+br.height-L.h+1;h=L.h;}
    const p={l:Math.round(l*10)/10,r:Math.round((c.clientWidth-(l+w))*10)/10,t:Math.round(t*10)/10,h:Math.round(h*10)/10};
    const k=gkey(c),prev=IND.get(k);IND.set(k,p);
    const had=c.classList.contains('hasind');
    const cur={l:parseFloat(c.style.getPropertyValue('--il')),r:parseFloat(c.style.getPropertyValue('--ir'))};
    if(had&&cur.l===p.l&&cur.r===p.r)return;
    if(!prev||RM||(prev.l===p.l&&prev.r===p.r)){
      c.classList.add('noanim','hasind');place(c,p);void c.offsetWidth;c.classList.remove('noanim');return;
    }
    if(!had){c.classList.add('noanim','hasind');place(c,prev);void c.offsetWidth;c.classList.remove('noanim');}
    c.classList.remove('ind-r','ind-l');c.classList.add(p.l>prev.l?'ind-r':'ind-l');
    place(c,p);
  }
  function syncInd(){document.querySelectorAll(GROUPS).forEach(c=>{try{syncGroup(c);}catch(e){}});}

  /* ---------- squish toggle: keep the slide even when a screen re-draws the switch ---------- */
  let TG=null;
  const tsel=el=>el.closest('.tgl,.dk-sw');
  const tid=el=>el.getAttribute('aria-label')||el.getAttribute('onclick')||'';
  document.addEventListener('click',e=>{const t=tsel(e.target);if(t)TG={node:t,id:tid(t),cls:t.classList.contains('tgl')?'tgl':'dk-sw',was:t.classList.contains('on'),at:performance.now()};},true);
  function replayToggle(){
    if(!TG||RM)return;if(performance.now()-TG.at>800){TG=null;return;}
    if(TG.node.isConnected)return;
    const el=[...document.querySelectorAll('.'+TG.cls)].find(x=>tid(x)===TG.id);
    if(!el)return;const now=el.classList.contains('on');if(now===TG.was){TG=null;return;}
    el.classList.add('noanim');el.classList.toggle('on',TG.was);void el.offsetWidth;el.classList.remove('noanim');el.classList.toggle('on',now);
    TG=null;
  }

  function after(){replayToggle();syncInd();}
  ['renderView','refresh','renderSheet','renderTabs','renderDrawer','closeSheet'].forEach(n=>{
    const f=window[n];if(typeof f!=='function')return;
    window[n]=function(){const r=f.apply(this,arguments);try{after();}catch(e){}return r;};
  });
  let rz=0;addEventListener('resize',()=>{cancelAnimationFrame(rz);rz=requestAnimationFrame(()=>{document.querySelectorAll('.hasind').forEach(c=>c.classList.add('noanim'));IND.clear();syncInd();requestAnimationFrame(()=>document.querySelectorAll('.hasind').forEach(c=>c.classList.remove('noanim')));});});
  /* a tab group can also change by a click that only flips classes */
  document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest(GROUPS))requestAnimationFrame(syncInd);});
  if(document.readyState!=='loading')setTimeout(syncInd,0);else addEventListener('DOMContentLoaded',()=>setTimeout(syncInd,0));
  window.syncInd=syncInd;

  /* ---------- hold to confirm ---------- */
  const HOLD_MS=900,DRAIN_MS=300;
  let H=null;
  function setP(b,p){b.style.setProperty('--hp',p.toFixed(4));}
  function run(b){const code=b.getAttribute('data-hold');if(!code)return;try{(new Function(code)).call(b);}catch(e){console.error(e);}}
  function start(b){
    if(H)return;
    b.classList.add('held');
    const p0=parseFloat(b.style.getPropertyValue('--hp'))||0;
    const t0=performance.now()-p0*HOLD_MS;
    H={b,raf:0,done:false};
    const step=t=>{if(!H||H.b!==b)return;const p=Math.min(1,(t-t0)/HOLD_MS);setP(b,p);
      if(p>=1){H.done=true;b.classList.remove('held');const bb=b;H=null;setTimeout(()=>{setP(bb,0);run(bb);},60);return;}
      H.raf=requestAnimationFrame(step);};
    H.raf=requestAnimationFrame(step);
  }
  function release(){
    if(!H)return;const b=H.b;cancelAnimationFrame(H.raf);H=null;b.classList.remove('held');
    const p0=parseFloat(b.style.getPropertyValue('--hp'))||0;if(!p0)return;
    if(RM){setP(b,0);return;}
    const t0=performance.now();
    const step=t=>{const k=Math.min(1,(t-t0)/DRAIN_MS);setP(b,p0*(1-k)*(1-k));if(k<1&&!H)requestAnimationFrame(step);else if(k>=1)setP(b,0);};
    requestAnimationFrame(step);
  }
  let lastPtr=0;
  document.addEventListener('pointerdown',e=>{const b=e.target.closest&&e.target.closest('.hold');if(!b||b.disabled)return;lastPtr=performance.now();try{b.setPointerCapture(e.pointerId);}catch(x){}start(b);},true);
  ['pointerup','pointercancel'].forEach(ev=>document.addEventListener(ev,release,true));
  document.addEventListener('pointerleave',e=>{if(H&&e.target===H.b)release();},true);
  document.addEventListener('contextmenu',e=>{if(e.target.closest&&e.target.closest('.hold'))e.preventDefault();},true);
  document.addEventListener('keydown',e=>{const b=e.target.closest&&e.target.closest('.hold');if(!b||(e.key!=='Enter'&&e.key!==' '))return;e.preventDefault();if(!e.repeat){lastPtr=performance.now();start(b);}},true);
  document.addEventListener('keyup',e=>{const b=e.target.closest&&e.target.closest('.hold');if(!b||(e.key!=='Enter'&&e.key!==' '))return;e.preventDefault();release();},true);
  /* a screen reader or switch control "clicks" with no press: ask plainly instead */
  document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.hold');if(!b)return;e.preventDefault();e.stopPropagation();
    if(performance.now()-lastPtr<1500)return;
    const msg=(b.getAttribute('aria-label')||b.textContent||'').replace(/^\s*Hold to\s*/i,'').trim();
    if(window.confirm((msg.charAt(0).toUpperCase()+msg.slice(1))+'?'))run(b);},true);
})();
