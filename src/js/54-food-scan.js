/* =====================================================================
   Barcode scanner. Uses the phone's own reader where there is one (Android); everywhere else, iPhone included, a small
   reader (zxing-wasm, MIT, in /vendor) that loads the first time it is needed. The picture never leaves the phone.
   Only the barcode number is sent, to Open Food Facts, and only for a food this phone has not seen before.
   ===================================================================== */
const OFF_URL='https://world.openfoodfacts.org/api/v2/product/',BC_F=['ean_13','ean_8','upc_a','upc_e'];
let SC=null,ZX=null;
function bcOk(s){if(!/^(\d{8}|\d{12,14})$/.test(s))return false;const d=[...s].map(Number),c=d.pop();return (10-d.reverse().reduce((a,x,i)=>a+x*(i%2?1:3),0)%10)%10===c;}
function bcNorm(s){s=String(s||'').replace(/\D/g,'');return s.length===12?'0'+s:s.length===14&&s[0]==='0'?s.slice(1):s;}
/* numbers a shop hands out itself: another shop can use the same one for something else */
function bcShop(s){return s.length===8?/^[02]/.test(s):/^(2|02|04)/.test(s);}
function zxLoad(){return ZX||(ZX=new Promise((res,rej)=>{const s=document.createElement('script');s.src='./vendor/zxing-reader.js?v=3.1.9';s.onload=()=>{try{ZXingWASM.prepareZXingModule({overrides:{locateFile:(p,pre)=>p.endsWith('.wasm')?new URL('./vendor/zxing_reader.wasm?v=3.1.9',document.baseURI).href:pre+p}});res(ZXingWASM);}catch(e){rej(e);}};s.onerror=()=>rej(new Error('reader'));document.head.appendChild(s);}).catch(e=>{ZX=null;throw e;}));}
async function scReader(){try{if('BarcodeDetector' in window){const f=await BarcodeDetector.getSupportedFormats();if(f.includes('ean_13')){const d=new BarcodeDetector({formats:BC_F.filter(x=>f.includes(x))});return async c=>((await d.detect(c))[0]||{}).rawValue;}}}catch(e){}
  const z=await zxLoad();return async c=>{const x=c.getContext('2d',{willReadFrequently:true}).getImageData(0,0,c.width,c.height),r=await z.readBarcodes(x,{formats:['EAN13','EAN8','UPCA','UPCE'],tryHarder:true,maxNumberOfSymbols:1});return r[0]&&r[0].text;};}
function scOpen(){if(!AD)AD={m:fdNow(),to:'day'};scStop();SC={st:'start',msg:'',last:'',typed:'',n:Date.now()};swapSheet(sheetScan,{noFocus:true});scStart(SC);}
function scStop(){if(SC&&SC.stream){SC.stream.getTracks().forEach(t=>t.stop());SC.stream=null;}if(SC)SC.dead=true;}
function scSay(st,msg){if(!SC)return;SC.st=st;SC.msg=msg||'';if(SH&&SH.render===sheetScan)renderSheet();}
async function scStart(me){
  if(!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia)){scSay('nocam',"This browser can't open the camera here.");return;}
  try{const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});if(me!==SC||me.dead){s.getTracks().forEach(t=>t.stop());return;}
    me.stream=s;const tr=s.getVideoTracks()[0],cap=tr.getCapabilities?tr.getCapabilities():{};me.torch=!!cap.torch;try{if((cap.focusMode||[]).includes('continuous'))await tr.applyConstraints({advanced:[{focusMode:'continuous'}]});}catch(e){}
    scSay('live');const v=document.getElementById('sc-v');if(!v){scStop();return;}v.srcObject=s;await v.play().catch(()=>{});}
  catch(e){if(me===SC&&!me.dead)scSay('nocam',e&&e.name==='NotAllowedError'?'The camera is switched off for Log. Allow it in your browser settings, or use one of these.':"The camera didn't open. Use one of these instead.");return;}
  let read;try{read=await scReader();}catch(e){if(me===SC&&!me.dead){scStop();scSay('nocam',"The barcode reader didn't load. Check your signal and try again, or type the number.");}return;}
  const c=document.createElement('canvas'),tick=async()=>{if(me!==SC||me.dead)return;const v=document.getElementById('sc-v');if(!v||document.hidden){scStop();if(document.hidden&&me===SC)scSay('paused');return;}
    if(v.videoWidth){const w=v.videoWidth,h=v.videoHeight,b=v.getBoundingClientRect(),k=Math.max(b.width/w,b.height/h),sw=Math.min(w,b.width*.92/k),sh=Math.min(h,b.height*.62/k),z=Math.min(1,1000/sw);c.width=Math.round(sw*z);c.height=Math.round(sh*z);c.getContext('2d',{willReadFrequently:true}).drawImage(v,(w-sw)/2,(h-sh)/2,sw,sh,0,0,c.width,c.height);
      try{const t=await read(c);if(me!==SC||me.dead)return;if(t&&bcOk(t)){if(me.last===t){scGot(t);return;}me.last=t;}}catch(e){}}
    setTimeout(tick,90);};tick();}
async function scTorch(){const t=SC&&SC.stream&&SC.stream.getVideoTracks()[0];if(!t)return;SC.on=!SC.on;try{await t.applyConstraints({advanced:[{torch:SC.on}]});}catch(e){SC.on=false;}renderSheet();}
/* a photo of the barcode works too, for browsers that won't give a live camera */
async function scPhoto(inp){const f=inp.files&&inp.files[0];inp.value='';if(!f)return;scSay('look','Reading the photo');
  try{const u=URL.createObjectURL(f),im=new Image();await new Promise((r,j)=>{im.onload=r;im.onerror=j;im.src=u;});const k=Math.min(1,1600/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);
    const t=await (await scReader())(c);if(t&&bcOk(t)){scGot(t);return;}scSay('nocam',"Couldn't find a barcode in that photo. Get closer and keep it flat.");}catch(e){scSay('nocam',"Couldn't read that photo.");}}
function scType(){const s=String(SC.typed||'').replace(/\D/g,'');if(!bcOk(s)){SC.err="That number isn't a full barcode. Check the digits.";renderSheet();return;}scGot(s);}
function scGot(t){const code=bcNorm(t);try{navigator.vibrate&&navigator.vibrate(30);}catch(e){}scStop();SC={st:'look',msg:'',dead:true,typed:code,code};renderSheet();bcFind(code);}
async function bcFind(code){const me=SC,own=(D.foods||{})['bc:'+code];if(own){SC=null;amOpen(own);return;}
  let r;try{r=await offGet(code);}catch(e){if(me===SC)scSay('offline',navigator.onLine===false?"You're offline, and this one is new to this phone.":"Couldn't reach the food database.");return;}
  if(me!==SC||!SH||SH.render!==sheetScan)return;SC=null;if(r&&r.per)amOpen(r);else{FA=null;lbOpen({bc:code,n:r?r.n:'',br:r?r.br:'',u:r?r.u:'g'});}}
async function offGet(code){const ac=new AbortController(),T=setTimeout(()=>ac.abort(),9000);
  try{const r=await fetch(`${OFF_URL}${code}.json?fields=product_name,product_name_en,brands,quantity,serving_quantity,nutriments&app_name=Log`,{signal:ac.signal,credentials:'omit',referrerPolicy:'no-referrer'});if(r.status===404)return null;if(!r.ok)throw new Error('http '+r.status);return offFood(code,await r.json());}finally{clearTimeout(T);}}
/* their entry, as one of ours. Without calories or macros it is only a name. */
function offFood(code,j){const p=j&&j.product;if(!p||j.status===0)return null;const n=p.nutriments||{},num=k=>{const v=parseFloat(n[k]);return v>=0?v:null;},kj=num('energy-kj_100g')!=null?num('energy-kj_100g'):num('energy_100g'),k=num('energy-kcal_100g')!=null?num('energy-kcal_100g'):kj!=null?kj/4.184:null;
  const txt=(s,l)=>String(s||'').replace(/\s+/g,' ').trim().slice(0,l),pr=num('proteins_100g'),q=parseFloat(p.serving_quantity),u=/\d\s*(ml|cl|l)\b/i.test(String(p.quantity||''))?'ml':'g',o={id:'bc:'+code,n:txt(p.product_name_en||p.product_name,60)||'Scanned food',br:txt(String(p.brands||'').split(',')[0],30)||undefined,u,s:'off',bc:code};
  if(k==null||pr==null)return o;o.per=[r1(k),r1(pr),r1(num('carbohydrates_100g')),r1(num('fat_100g'))];if(q>0&&q<2000)o.sz=[[`1 serving, ${Math.round(q)} ${u}`,q],[`100 ${u}`,100]];return o;}
function sheetScan(){if(!SC)return null;const s=SC.st,live=s==='start'||s==='live';
  return {title:s==='look'?'Looking it up':'Scan',back:'scStop();SC=null;closeAdd2()',noFocus:true,cls:'fd tall',body:`${live?`<div class="sc"><video id="sc-v" playsinline muted autoplay></video><div class="sc-f" aria-hidden="true"><i></i></div>${SC.torch?`<button class="iconbtn sc-t${SC.on?' on':''}" onclick="scTorch()" aria-label="Torch" aria-pressed="${!!SC.on}">${ic('bolt')}</button>`:''}</div><p class="sc-m">${s==='start'?'Opening the camera':'Point at the barcode. It reads by itself.'}</p>`
    :s==='look'?`<div class="sc-w" role="status">${SC.msg||'Barcode '+esc(SC.code||'')}</div>`:`<div class="sc-w" role="alert">${s==='paused'?'The camera paused while you were away.':SC.msg}${s==='offline'?`<button class="btn block" onclick="lbOpen({bc:'${SC.code}'})">Copy the label instead</button><button class="btn block" onclick="scGot('${SC.code}')">Try again</button>`:s==='paused'?`<button class="btn block" onclick="scOpen()">Carry on scanning</button>`:''}</div>`}
    ${s==='look'?'':`<div class="fd-find"><input class="inp num" type="text" inputmode="numeric" maxlength="14" placeholder="Or type the number" aria-label="Barcode number" value="${esc(SC.typed)}" oninput="SC.typed=this.value;SC.err=''"><button class="btn" onclick="scType()">Find</button></div>${SC.err?`<p class="fd-note bad" role="alert">${ic('alert')}<span>${SC.err}</span></p>`:''}
    <label class="btn ghost block" style="cursor:pointer">Use a photo of the barcode<input type="file" accept="image/*" capture="environment" class="sr-only" onchange="scPhoto(this)"></label>`}
    <p class="muted small sc-p">Only the barcode number is sent, to <a href="https://world.openfoodfacts.org" target="_blank" rel="noopener">Open Food Facts</a>, and only the first time you scan something. Anyone can add to it, so check the label once.</p>`};}
function closeAdd2(){if(!AD)AD={m:fdNow(),to:'day'};swapSheet(sheetFdAdd,{noFocus:true});}
/* never leave the camera running behind another screen */
setInterval(()=>{if(SC&&SC.stream&&!document.getElementById('sc-v'))scStop();},700);
