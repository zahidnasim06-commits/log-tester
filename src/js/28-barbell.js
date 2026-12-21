/* =====================================================================
   T2.6 Live barbell: drawn in canvas 2D from real dimensions with a small
   perspective projection (no 3D library). Bar along X, Y up, millimetres.
   Shaft 28 mm Ø between the inner collars (1310 mm), inner collars 28 mm
   wide, sleeves 50 mm Ø × 415 mm, total 2200 mm. Calibrated plates:
   450/450/400/325/228/190/160 mm Ø.
   ===================================================================== */
const LB_KG={25:[450,27,'#D7263D','#F4F4F2'],20:[450,22,'#1E6FD9','#F4F4F2'],15:[400,20,'#F2C230','#1A1A1A'],10:[325,17,'#2BA84A','#F4F4F2'],5:[228,14,'#ECECE8','#1A1A1A'],2.5:[190,12,'#232326','#E0384B'],1.25:[160,11,'#C8CBD0','#1A1A1A']};
const LB_LB={45:[450,24,'#1E6FD9','#F4F4F2'],35:[400,21,'#F2C230','#1A1A1A'],25:[325,18,'#2BA84A','#F4F4F2'],10:[228,14,'#ECECE8','#1A1A1A'],5:[190,12,'#D7263D','#F4F4F2'],2.5:[160,11,'#C8CBD0','#1A1A1A']};
const BARG={shaftR:14,shaftX:655,innerR:36,innerW:28,sleeveR:25,sleeveX0:683,sleeveL:415,collarR:38,collarW:30,gap:2.5};
function hexRGB(h){const n=parseInt(h.slice(1),16);return [n>>16&255,n>>8&255,n&255];}
function rgbS(c,k,add){add=add||0;return `rgb(${c.map(v=>Math.max(0,Math.min(255,Math.round(v*k+add)))).join(',')})`;}
/* the scene: a list of solids (cylinders along X) with what is drawn on their end faces */
function barScene(kgW,slide){const L=loadBar(kgW),T=isLb()?LB_LB:LB_KG,S=[],G=BARG;
  const steel=[196,199,204],dark=[150,153,158];
  S.push({x0:-G.shaftX,x1:G.shaftX,r:G.shaftR,col:steel,metal:1,seg:20});
  [-1,1].forEach(sd=>{S.push({x0:sd>0?G.shaftX:-G.sleeveX0,x1:sd>0?G.sleeveX0:-G.shaftX,r:G.innerR,col:steel,metal:1,seg:28});});
  // plates and collar on each side; the sleeve is split into the bits you can see between them
  const sideParts=[];let x=G.sleeveX0+G.gap;
  L.plates.forEach((p,i)=>{const d=T[p[0]]||[200,12,'#888','#fff'];sideParts.push({x0:x,x1:x+d[1],r:d[0]/2,col:hexRGB(d[2]),ink:d[3],label:String(p[0]),plate:1,i,chrome:d[2]==='#C8CBD0'});x+=d[1]+G.gap;});
  if(L.plates.length){sideParts.push({x0:x,x1:x+G.collarW,r:G.collarR,col:steel,metal:1,seg:28});x+=G.collarW;}
  const occ=sideParts.map(p=>[p.x0,p.x1]),end=G.sleeveX0+G.sleeveL,segs=[];let s0=G.sleeveX0;
  occ.forEach(([a,b])=>{if(a-s0>.5)segs.push([s0,a]);s0=b;});if(end-s0>.5)segs.push([s0,end]);
  [-1,1].forEach(sd=>{
    segs.forEach(([a,b])=>S.push({x0:sd>0?a:-b,x1:sd>0?b:-a,r:G.sleeveR,col:steel,metal:1,seg:22,capEnd:b===end}));
    sideParts.forEach(p=>{const off=slide?slide(p.i||0):0,o=p.plate?off:0;S.push({...p,x0:sd>0?p.x0+o:-(p.x1+o),x1:sd>0?p.x1+o:-(p.x0+o),side:sd});});});
  return {L,S,Rmax:Math.max(225,...sideParts.map(p=>p.r))};}
/* camera: three-quarter "product photo" view, perspective */
function barCam(){const o=window.BARCAM||{},az=(o.az||36)*Math.PI/180,el=(o.el||15)*Math.PI/180,dist=o.dist||4200,tx=o.tx!=null?o.tx:80;
  const pos=[tx+Math.sin(az)*Math.cos(el)*dist,Math.sin(el)*dist,Math.cos(az)*Math.cos(el)*dist],tgt=[tx,-20,0];
  const f=[tgt[0]-pos[0],tgt[1]-pos[1],tgt[2]-pos[2]],fl=Math.hypot(...f);f.forEach((v,i)=>f[i]=v/fl);
  let r=[f[1]*0-f[2]*1,f[2]*0-f[0]*0,f[0]*1-f[1]*0];const rl=Math.hypot(...r);r=r.map(v=>v/rl);
  const u=[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]];
  return {pos,f,r,u,F:1.9};}
function proj(c,p){const d=[p[0]-c.pos[0],p[1]-c.pos[1],p[2]-c.pos[2]],z=d[0]*c.f[0]+d[1]*c.f[1]+d[2]*c.f[2];
  return [(d[0]*c.r[0]+d[1]*c.r[1]+d[2]*c.r[2])/z*c.F,-(d[0]*c.u[0]+d[1]*c.u[1]+d[2]*c.u[2])/z*c.F,z];}
const LIGHT=(()=>{const v=[.35,.85,.55],l=Math.hypot(...v);return v.map(x=>x/l);})();
/* draw the whole loaded bar into a rectangle of a 2D context */
function drawBarbell(ctx,X,Y,W,H,kgW,opts){opts=opts||{};const cam=barCam(),sc=barScene(kgW,opts.slide),N=120;
  // fit: the empty bar plus the largest plate so every load sits in the same frame
  // frame = the space a full-size plate could take anywhere on either sleeve, plus the bar ends: the same for every load
  const ext=[];[[-1100,25],[-1050,225],[-683,225],[683,225],[1050,225],[1100,25]].forEach(([x,r])=>{for(let a=0;a<24;a++){const t=a/24*Math.PI*2;ext.push(proj(cam,[x,Math.cos(t)*r,Math.sin(t)*r]));}});
  const mnx=Math.min(...ext.map(p=>p[0])),mxx=Math.max(...ext.map(p=>p[0])),mny=Math.min(...ext.map(p=>p[1])),mxy=Math.max(...ext.map(p=>p[1]));
  const k=Math.min(W*.96/(mxx-mnx),H*.94/(mxy-mny)),ox=X+W/2-(mnx+mxx)/2*k,oy=Y+H/2-(mny+mxy)/2*k;
  const P=p=>{const q=proj(cam,p);return [ox+q[0]*k,oy+q[1]*k,q[2]];};
  ctx.save();
  // soft floor shadow under the bar, on the floor the biggest plates stand on
  const fy=-sc.Rmax;ctx.save();ctx.filter=`blur(${Math.max(4,W*.025)}px)`;ctx.fillStyle='rgba(0,0,0,0.55)';ctx.beginPath();
  [[-1080,-140],[1080,-140],[1080,140],[-1080,140]].forEach(([x,z],i)=>{const q=P([x,fy,z]);i?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]);});ctx.closePath();ctx.fill();ctx.restore();
  // far to near: each solid is convex and they do not overlap along the bar, so distance order is enough
  const solids=sc.S.map(s=>{const c=[(s.x0+s.x1)/2,0,0];return {...s,dz:Math.hypot(c[0]-cam.pos[0],cam.pos[1],cam.pos[2])};}).sort((a,b)=>b.dz-a.dz);
  solids.forEach(s=>drawSolid(ctx,P,cam,s,s.seg||N));
  ctx.restore();}
function shade(col,n,metal,hi){const d=Math.max(0,n[0]*LIGHT[0]+n[1]*LIGHT[1]+n[2]*LIGHT[2]);const k=metal?.55+.55*d:.5+.62*d;return [col,k,metal?Math.pow(d,6)*90*(hi||1):0];}
function drawSolid(ctx,P,cam,s,N){const ring=x=>{const a=[];for(let i=0;i<N;i++){const t=i/N*Math.PI*2;a.push([x,Math.cos(t)*s.r,Math.sin(t)*s.r]);}return a;};
  const A=ring(s.x0),B=ring(s.x1),PA=A.map(P),PB=B.map(P),toCam=p=>[cam.pos[0]-p[0],cam.pos[1]-p[1],cam.pos[2]-p[2]];
  // sides: only the quads that face the camera
  const vis=[];for(let i=0;i<N;i++){const j=(i+1)%N,t=(i+.5)/N*Math.PI*2,n=[0,Math.cos(t),Math.sin(t)],m=[(s.x0+s.x1)/2,n[1]*s.r,n[2]*s.r],v=toCam(m);
    if(n[1]*v[1]+n[2]*v[2]<=0)continue;let col=s.col,k=.9,add=0;
    if(s.plate){const rim=rgbS(s.col,.78);[col,k,add]=shade(s.chrome?[200,203,208]:s.col,n,s.chrome,1);k*=.82;}
    else{[col,k,add]=shade(s.col,n,1,1.4);}
    ctx.fillStyle=rgbS(col,k,add);ctx.beginPath();ctx.moveTo(PA[i][0],PA[i][1]);ctx.lineTo(PA[j][0],PA[j][1]);ctx.lineTo(PB[j][0],PB[j][1]);ctx.lineTo(PB[i][0],PB[i][1]);ctx.closePath();ctx.fill();
    ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.8;ctx.lineJoin='round';ctx.stroke();vis.push(i);}
  // plates: one smooth dark line along the back edge so stacked plates separate cleanly
  if(s.plate&&vis.length){const set=new Set(vis);let st=vis.find(i=>!set.has((i-1+N)%N));if(st==null)st=0;
    ctx.save();ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle='rgba(0,0,0,.6)';ctx.lineWidth=1.3;ctx.beginPath();
    for(let n=0,i=st;n<=vis.length;n++,i=(i+1)%N){const q=PA[i];n?ctx.lineTo(q[0],q[1]):ctx.moveTo(q[0],q[1]);if(!set.has(i))break;}ctx.stroke();ctx.restore();}
  // the end face that looks at the camera
  [[s.x1,PB,1],[s.x0,PA,-1]].forEach(([x,PP,sg])=>{const v=toCam([x,0,0]);if(v[0]*sg<=0)return;if(!s.plate&&!s.capEnd&&s.r<30&&!s.metal)return;
    const poly=(pts)=>{ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();};
    const disc=(r)=>ring(x).map(p=>P([x,p[1]*r/s.r,p[2]*r/s.r]));
    if(!s.plate){const [c,k,a]=shade(s.col,[sg,0,0],1,1.2);ctx.fillStyle=rgbS(c,k*.95,a);poly(PP);ctx.fill();return;}
    const [c,k]=shade(s.chrome?[200,203,208]:s.col,[sg,0,0],s.chrome,1),rimW=Math.max(9,s.r*.08),hub=Math.max(40,s.r*.24);
    ctx.fillStyle=rgbS(c,k*.8);poly(PP);ctx.fill();                                    // darker rim
    ctx.save();ctx.lineJoin='round';ctx.strokeStyle=rgbS(c,k*1.45,70);ctx.lineWidth=1.8;poly(PP);ctx.stroke();ctx.restore();               // edge highlight: identical plates stay countable
    const face=disc(s.r-rimW),g=ctx.createLinearGradient(face[0][0],face[0][1]-40,face[N/2][0],face[N/2][1]+40);
    g.addColorStop(0,rgbS(c,k*1.06,8));g.addColorStop(1,rgbS(c,k*.92));ctx.fillStyle=g;poly(face);ctx.fill();
    // stamped weight: lay the text flat on the face with a local affine map
    const cen=P([x,0,0]),q=P([x,s.r*.5,0]),up=[q[0]-cen[0],q[1]-cen[1]],qz=P([x,0,s.r*.5]),qz2=P([x,0,-s.r*.5]),zr=qz[0]>qz2[0]?1:-1,qr=P([x,0,zr*s.r*.5]),rt=[qr[0]-cen[0],qr[1]-cen[1]];
    ctx.save();ctx.transform(rt[0]/(s.r*.5),rt[1]/(s.r*.5),-up[0]/(s.r*.5),-up[1]/(s.r*.5),cen[0],cen[1]);
    const fs=s.r*(s.label.length>3?.34:s.label.length>2?.4:.46);ctx.fillStyle=s.ink;ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.font=`800 ${fs}px Saira, system-ui, sans-serif`;ctx.fillText(s.label,0,-(hub+(s.r-rimW-hub)*.48));
    ctx.font=`700 ${s.r*.13}px Saira, system-ui, sans-serif`;ctx.fillText(isLb()?'LB':'KG',0,hub+(s.r-rimW-hub)*.42);ctx.restore();
    // metal hub
    const [hc,hk,ha]=shade([200,203,208],[sg,0,0],1,1);ctx.fillStyle=rgbS(hc,hk,ha);poly(disc(hub));ctx.fill();
    ctx.fillStyle=rgbS([120,123,128],1);poly(disc(26));ctx.fill();});}

/* canvas element for the big view, share card, rank-up: draws itself once it is in the page */
function barCanvasHTML(kgW,o){o=o||{};return `<canvas class="barcv" data-kg="${+kgW}" data-anim="${o.anim?1:0}" style="width:100%;aspect-ratio:${o.ar||'16/9'}" role="img" aria-label="${esc(kg(+kgW))} ${U()} on the bar: ${esc(barLabel(loadBar(kgW)))}"></canvas>`;}
function barHydrate(root){(root||document).querySelectorAll('canvas.barcv:not([data-done])').forEach(cv=>{cv.dataset.done=1;const kgW=+cv.dataset.kg,dpr=Math.min(3,window.devicePixelRatio||1),w=cv.clientWidth||340,h=cv.clientHeight||w*9/16;
  cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);const ctx=cv.getContext('2d'),draw=slide=>{ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);drawBarbell(ctx,0,0,w,h,kgW,{slide});};
  const go=()=>{if(cv.dataset.anim==='1'&&ANIM&&!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)){const t0=performance.now(),n=loadBar(kgW).plates.length;
      const step=now=>{const t=(now-t0)/1000;let done=true;draw(i=>{const p=Math.max(0,Math.min(1,(t-.12-i*.11)/.42));if(p<1)done=false;return (1-(1-Math.pow(1-p,3)))*260;});if(!done&&cv.isConnected)requestAnimationFrame(step);};requestAnimationFrame(step);}
    else draw();};
  (document.fonts&&document.fonts.load?document.fonts.load('800 40px Saira').catch(()=>{}):Promise.resolve()).then(go);});}
new MutationObserver(()=>{if(document.querySelector('canvas.barcv:not([data-done])'))requestAnimationFrame(()=>barHydrate());}).observe(document.documentElement,{childList:true,subtree:true});

/* the big view and the rank-up use the live drawing; dumbbells keep their picture; machines get nothing */
function loadVisual(name,kgW,o){o=o||{};if(!(+kgW>0))return '';const kd=liftKind(name);
  if(kd==='bar')return `<div class="loadv">${barCanvasHTML(kgW,{anim:o.anim})}<span class="lv-l"><b>${kg(+kgW)} ${U()}</b> ${esc(sideLabel(kgW))}</span></div>`;
  if(kd==='db')return `<div class="loadv db">${dumbbellHTML(kgW,o)}<span class="lv-l"><b>${kg(+kgW)} ${U()}</b> dumbbell</span></div>`;
  return '';}
function barReady(){return document.fonts&&document.fonts.load?document.fonts.load('800 40px Saira').catch(()=>{}):Promise.resolve();}
function barForCard(name,kgW){if(liftKind(name)!=='bar'||!(+kgW>0))return null;return {label:sideLabel(kgW),kg:+kgW};}
