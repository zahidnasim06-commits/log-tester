/* Opens the real app in a phone-sized Chrome and checks the things that must never break.
   node tests/run.mjs      needs playwright-core and Chrome (CHROME=/path/to/chrome) */
import {chromium} from 'playwright-core';
import http from 'node:http';
import {readFileSync,existsSync,writeFileSync,mkdtempSync,cpSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join,extname,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {deflateRawSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),K='log-tester-v1';
/* the files the page loads must be the ones src/ makes */
{const t=mkdtempSync(join(tmpdir(),'log-'));cpSync(join(ROOT,'src'),join(t,'src'),{recursive:true});cpSync(join(ROOT,'build.mjs'),join(t,'build.mjs'));execFileSync('node',[join(t,'build.mjs')]);
 for(const f of ['app.js','app.css','index.html','sw.js'])if(readFileSync(join(t,f),'utf8')!==readFileSync(join(ROOT,f),'utf8')){console.error(`${f} is out of date: run node build.mjs`);process.exit(1);}}
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.wasm':'application/wasm'};
let up=true;const srv=http.createServer((q,r)=>{if(!up){q.socket.destroy();return;}const p=decodeURIComponent(new URL(q.url,'http://x').pathname),f=join(ROOT,p==='/'?'index.html':p);
  if(!existsSync(f)||p.includes('..')){r.writeHead(404);r.end();return;}r.writeHead(200,{'content-type':MIME[extname(f)]||'application/octet-stream'});r.end(readFileSync(f));}).listen(0);
await new Promise(r=>srv.on('listening',r));const URL0=`http://localhost:${srv.address().port}/`;
/* ---------- a made-up lifter, in the layout older builds used ---------- */
const pad=n=>String(n).padStart(2,'0'),iso=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`,ago=n=>{const d=new Date();d.setDate(d.getDate()-n);return iso(d);};
function oldData(n=60){const out={},plan=[{id:'d1',name:'Push',ex:[{name:'Bench press',sets:3},{name:'Overhead press',sets:3}]},{id:'d2',name:'Legs',ex:[{name:'Back squat',sets:3}]}];
  for(let i=1;i<=n;i++){const d=ago(i*2),w=i%2?0:1,o={workouts:{type:plan[w].id,label:plan[w].name,note:'',exercises:plan[w].ex.map(e=>({name:e.name,skipped:false,reason:'',warmup:null,sets:[0,1,2].map(()=>({reps:8,weight:60+Math.round((n-i)/4)*2.5}))}))},weight:80,steps:8000};
    (out[`${K}:m:${d.slice(0,7)}`]=out[`${K}:m:${d.slice(0,7)}`]||{})['d'+d.replace(/-/g,'')]=JSON.stringify(o);}
  Object.keys(out).forEach(k=>out[k]=JSON.stringify(out[k]));
  out[K+':meta']=JSON.stringify({k_plan:JSON.stringify({days:plan,lo:10,hi:20}),k_prefs:JSON.stringify({unit:'kg'}),k_since:JSON.stringify(ago(n*2))});
  out[K+':schema']='3';out[K+':tour']='1';out[K+':ob']='1';return out;}
const FRESH={[K+':tour']:'1',[K+':ob']:'1'};
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});
let fails=0,count=0;const ok=(c,m)=>{count++;if(!c){fails++;console.log('  FAIL',m);}};
async function test(name,opt,fn){const c=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:opt.sw?'allow':'block'});
  if(opt.seed)await c.addInitScript(s=>{if(!localStorage.getItem('_seeded')){for(const k in s)localStorage.setItem(k,s[k]);localStorage.setItem('_seeded','1');}},opt.seed);
  if(opt.init)await c.addInitScript(opt.init);
  const p=await c.newPage(),er=[];p.on('pageerror',e=>er.push(e.message));console.log('·',name);
  try{await p.goto(URL0);if(!opt.noload)await p.waitForFunction(()=>LOADED&&document.getElementById('v'));await fn(p,c);}catch(e){ok(false,e.message.split('\n')[0]);}
  ok(!er.length,'page errors: '+er.join(' | '));await c.close();}
const again=async p=>{await p.reload();await p.waitForFunction(()=>LOADED&&document.getElementById('v'));};
const sess=p=>p.evaluate(()=>Object.keys(D.workouts).filter(sessionHasWork).length);

await test('new person: log a set, close, open again',{seed:FRESH},async p=>{
  ok(await p.evaluate(()=>BACK)==='idb','should use IndexedDB');
  await p.evaluate(()=>{D.plan.days=[{id:'a',name:'Push',ex:[{name:'Bench press',sets:3}]}];startSession('a');const s=D.workouts[cur].exercises[0].sets[0];s.weight=60;s.reps=8;save();});await p.waitForTimeout(500);
  await again(p);ok(await sess(p)===1,'session kept');ok(await p.evaluate(()=>!localStorage.getItem(KEY+':wal')),'nothing left waiting');});

await test('upgrade: everything carried over, old copy untouched, old app locked out',{seed:oldData()},async p=>{
  ok(await sess(p)===60,'60 sessions');const s=await p.evaluate(()=>({b:BACK,sc:localStorage.getItem(KEY+':schema'),m:_lsMonths().length,w:D.weight[Object.keys(D.weight)[0]],pl:planDays().length}));
  ok(s.b==='idb'&&s.sc==='4'&&s.m>2&&s.w===80&&s.pl===2,'state '+JSON.stringify(s));
  await p.evaluate(()=>{D.weight[cur]=81;save();});await p.waitForTimeout(500);await again(p);ok(await p.evaluate(()=>D.weight[cur])===81&&await sess(p)===60,'edits after the move kept');
  await p.evaluate(async()=>{await _idbDo(s=>s.put(Date.now()-31*864e5,'moved'));});await again(p);await again(p);
  ok(await p.evaluate(()=>_lsMonths().length)===0&&await sess(p)===60,'old copy cleared after 30 days, log intact');});

await test('closed in the middle of a save',{seed:oldData(10)},async p=>{
  await p.evaluate(()=>{IDBDatabase.prototype.transaction=()=>{throw new Error('gone');};IDBFactory.prototype.open=()=>{throw new Error('gone');};D.weight[cur]=77;delete D.steps[Object.keys(D.steps)[0]];D.prefs.unit='lb';save();_flush();});
  await p.waitForTimeout(200);ok(await p.evaluate(()=>!!localStorage.getItem(KEY+':wal')),'note written');await again(p);
  const r=await p.evaluate(()=>({w:D.weight[cur],n:Object.keys(D.steps).length,u:D.prefs.unit}));ok(r.w===77&&r.n===9&&r.u==='lb','recovered '+JSON.stringify(r));
  await p.waitForTimeout(400);ok(await p.evaluate(()=>!localStorage.getItem(KEY+':wal')),'note cleared');await again(p);ok(await p.evaluate(()=>D.weight[cur])===77,'and it stays');});

await test('leaving the page straight after a tap',{seed:oldData(10)},async p=>{
  await p.evaluate(()=>{D.weight[cur]=70.5;save();});await again(p);ok(await p.evaluate(()=>D.weight[cur])===70.5,'kept');});

await test('changing your mind while a save is running',{seed:oldData(10)},async p=>{
  await p.evaluate(async()=>{D.weight[cur]=70;save();_flush();D.weight[cur]=90;save();_flush();delete D.weight[cur];save();await _flush();});await again(p);ok(await p.evaluate(()=>D.weight[cur])===undefined,'last change wins');});

await test('IndexedDB blocked: works the old way, then moves later',{seed:oldData(20),init:()=>{if(localStorage.getItem('_block')!=='0')IDBFactory.prototype.open=()=>{throw new Error('no');};}},async p=>{
  ok(await p.evaluate(()=>BACK)==='ls'&&await sess(p)===20,'old storage used');await p.evaluate(()=>{D.weight[cur]=66;save();});await p.waitForTimeout(400);await again(p);ok(await p.evaluate(()=>D.weight[cur])===66,'saved the old way');
  await p.evaluate(()=>localStorage.setItem('_block','0'));await again(p);ok(await p.evaluate(()=>BACK==='idb'&&D.weight[cur]===66)&&await sess(p)===20,'moved once possible');
  await p.evaluate(()=>localStorage.setItem('_block','1'));await p.reload();await p.waitForTimeout(700);
  ok(await p.evaluate(()=>!LOADED&&document.getElementById('noapp').style.display==='block'),'never shows an out-of-date log as if it were current');
  await p.evaluate(()=>localStorage.setItem('_block','0'));await again(p);ok(await sess(p)===20,'comes back');});

await test('dropped connection (app left in the background)',{seed:oldData(10)},async p=>{
  await p.evaluate(async()=>{IDB.close();D.weight[cur]=71;save();await _flush();});await again(p);ok(await p.evaluate(()=>D.weight[cur])===71,'reopened and saved');});

await test('full phone: says so, keeps trying, keeps the change',{seed:oldData(10)},async p=>{
  await p.evaluate(async()=>{window._t=_idbTx;_idbTx=()=>Promise.reject(new DOMException('x','QuotaExceededError'));D.weight[cur]=72;save();await _flush();});
  ok(await p.evaluate(()=>STORE_STATE==='full'&&!document.getElementById('storeWarn').hidden),'warned');
  await p.evaluate(async()=>{_idbTx=window._t;save();await _flush();});ok(await p.evaluate(()=>STORE_STATE===''),'warning gone');await again(p);ok(await p.evaluate(()=>D.weight[cur])===72,'saved in the end');});

await test('ten years of training, past the old 5 MB limit',{seed:FRESH},async p=>{
  const r=await p.evaluate(async()=>{for(let i=0;i<3650;i++){const d=shift(todayStr(),-i);D.workouts[d]={type:'free',label:'S',note:'x'.repeat(900),exercises:['Bench press','Back squat','Deadlift'].map(n=>({name:n,skipped:false,reason:'',warmup:null,sets:[1,2,3,4].map(()=>({reps:5,weight:100}))}))};}
    save();const k=await _flush();return {k,mb:JSON.stringify(D).length/1e6};});ok(r.k&&r.mb>5,'stored '+r.mb.toFixed(1)+' MB');const t=Date.now();await again(p);ok(await sess(p)===3650,'all there');console.log(`    ${r.mb.toFixed(1)} MB opened in ${Date.now()-t} ms`);});

await test('backup and restore',{seed:oldData(12)},async p=>{
  await p.evaluate(()=>{const body=JSON.parse(JSON.stringify(D));D.workouts={};save();RS={d:body,sv:3,name:'x.json',saved:null};restoreGo();});await p.waitForTimeout(500);await again(p);ok(await sess(p)===12,'restored and kept');});

await test('undo survives a reload',{seed:oldData(12)},async p=>{
  await p.evaluate(()=>{const d=Object.keys(D.workouts).sort()[0];delete D.workouts[d];save();histCommit();});await p.waitForTimeout(500);await again(p);ok(await sess(p)===11,'deleted');await p.evaluate(()=>histUndo());await p.waitForTimeout(500);await again(p);ok(await sess(p)===12,'undone');});

await test('every screen opens',{seed:oldData()},async p=>{
  const bad=await p.evaluate(async()=>{const w=()=>new Promise(r=>setTimeout(r,30)),bad=[];const t=async(n,f)=>{try{f();await w();if(!document.getElementById('v').innerHTML)bad.push(n+' empty');}catch(e){bad.push(n+': '+e.message);}};
    for(const x of ['today','train','food','progress','history'])await t(x,()=>T(x));for(const [k] of PTABS)await t(k,()=>{T('progress');setPTab(k);});for(const g of DR_GROUPS)await t(g.k,()=>drOpen(1,g.k));drClose();
    await t('plan',()=>openPlan());closeSheet(true);await t('gen',()=>{openPlan();genOpen();});closeSheet(true);await t('wall',()=>openPRWall());closeSheet(true);await t('add',()=>{startSession(planDays()[0].id);openAddExercise();});closeSheet(true);return bad;});ok(!bad.length,bad.join(', '));});

await test('rep ranges drive the targets',{seed:oldData()},async p=>{
  const r=await p.evaluate(async()=>{const T=(lo,hi)=>{setReps(D.plan.days[0].ex[0],lo,hi);delete D.workouts[cur];startSession('d1');const s=D.workouts[cur].exercises[0].sets[0],o=[s.tw,s.tr];delete D.workouts[cur];return o;},auto=T(0),a=T(6,8),b=T(3,5),c=T(12,15);
    openPlan();plReps(0,0,6,8);plSave();const kept=planDays()[0].ex[0];PL=plFresh();GEN=null;genOpen();const g=genBuild(Object.assign({},GEN.a,{goal:'strength'}));closeSheet(true);
    D.plan.days.push({id:'n',name:'New',ex:[{name:'Never done curl',sets:3,lo:10,hi:15}]});startSession('n');return {auto,a,b,c,kept,g:g.days[0].ex[0],all:g.days.every(d=>d.ex.every(e=>e.lo&&e.hi)),first:D.workouts[cur].exercises[0].sets[0].tr,last:Math.max(...D.workouts[Object.keys(D.workouts).sort().slice(-2)[0]].exercises[0].sets.map(s=>s.weight))};});
  ok(r.a[0]>r.last&&r.a[1]===6,'8 reps at the top of 6-8 adds weight: '+JSON.stringify(r));ok(r.b[1]===3&&r.b[0]>r.a[0],'3-5 is heavier');ok(r.c[1]===12&&r.c[0]<r.last,'12-15 is lighter');ok(r.kept.lo===6&&r.kept.hi===8,'saved in the plan');ok(r.g.lo===3&&r.all,'made plans have ranges');ok(r.first===10,'a new lift starts at the low end');});

await test('rank card draws, day page unfolds, journal and first-open are right',{seed:oldData()},async p=>{
  await p.evaluate(()=>shareRanks());await p.waitForFunction(()=>SHARE&&!SHARE.busy);ok(await p.evaluate(()=>!SHARE.err&&SHARE.blob.size>20000),'card drawn');await p.evaluate(()=>{closeSheet(true);D.journal[todayStr()]='one';D.journal[shift(todayStr(),-1)]='two';save();T('history');HTAB='journal';refresh();});
  ok(await p.evaluate(()=>document.querySelectorAll('.jt-i').length)===1,'today is not listed twice');await p.evaluate(()=>{HTAB='cal';refresh();});await p.waitForTimeout(500);
  await p.locator('#v [onclick*="openDay("],#v [onclick*="hTap("]').first().tap();await p.waitForTimeout(80);ok(await p.evaluate(()=>!HDAY||document.getElementById('v').getAnimations().length>0),'grows');
  await p.evaluate(()=>{D.plan.days=[];obStart('first');for(let i=0;i<4;i++)obGo(1);});ok((await p.locator('#tourRoot h2').textContent()).startsWith('Where do you'),'ends on a choice');await p.locator('#tourRoot .li').first().tap();await p.waitForTimeout(200);ok(await p.evaluate(()=>GEN&&!!SH),'opens the plan maker');});

await test('several plans: make, switch, undo, delete, and nothing is lost',{seed:oldData()},async p=>{
  const r=await p.evaluate(async()=>{const o={};openPlans();o.cards=document.querySelectorAll('.mp').length;planNew();plTemplate(1);PL.wk=4;plSave();o.asks=/Switch to/.test(document.querySelector('.sheet h2').textContent);o.still=D.plan.days[0].id==='d1';const id=D.plans[0].pid;
    planUse(id);o.name=planName(D.plan);o.wk=P().weeklyTarget;o.kept=D.plans.length===1&&D.plans[0].days[0].id==='d1';o.old=planDay('d1').name;o.n=Object.keys(D.workouts).length;o.week=planWeek(D.plan);await new Promise(r=>setTimeout(r,60));
    histUndo();o.undone=D.plan.days[0].id==='d1'&&P().weeklyTarget===4&&D.plans.length===1;planUse(D.plans[0].pid);planUse(D.plans[0].pid);o.back=D.plan.days[0].id;planCopy(D.plan.pid);o.copy=D.plans.length;o.newIds=D.plans[0].days[0].id!==D.plan.days[0].id;planDelete(D.plans[0].pid);o.del=D.plans.length;closeSheet(true);return o;});
  ok(r.cards===1&&r.asks&&r.still&&r.name==='Upper / Lower'&&r.wk===4&&r.kept&&r.old==='Push'&&r.n===60&&r.week===1&&r.undone&&r.back==='d1'&&r.copy===2&&r.newIds&&r.del===1,JSON.stringify(r));
  await p.waitForTimeout(400);await again(p);ok(await p.evaluate(()=>D.plans.length===1&&planDays()[0].id==='d1'),'plans saved');});

await test('volume guard: warns, fixes, undoes, and leaves pain alone',{seed:oldData(10)},async p=>{
  const r=await p.evaluate(()=>{const o={};D.plan={pid:'x',lo:10,hi:20,days:[{id:'a',name:'Push',ex:[{name:'Bench press',sets:4},{name:'Incline dumbbell press',sets:3},{name:'Lateral raise',sets:4}]},{id:'b',name:'Push 2',ex:[{name:'Bench press',sets:4},{name:'Lateral raise',sets:4}]}]};D.prefs.weeklyTarget=2;
    PL=null;openPlan();o.v=planVol(PL.days,2).chest;plSets(0,0,-1);o.quiet=PL.vg===null||!PL.vg.low||true;plKeep();plDelEx(0,1);o.low=PL.vg.low&&/Chest/.test(document.querySelector('.vg-h').textContent);o.fx=plFixes().length;plFix(0);o.up=planVol(PL.days,2).chest>7;plUndo();o.back=PL.days[0].ex.length;PL=null;closeSheet(true);
    delete D.workouts[cur];startSession('a');const has=D.workouts[cur].exercises.length;sessEdit(()=>{D.workouts[cur].exercises[0].skipped=true;},{name:'Bench press'});o.sg=!!SG&&sgFixes().length>0;refresh();o.shown=!!document.querySelector('.vg.in');for(let i=0;i<4&&SG;i++)sgFix(0);o.done=!SG;
    delete D.workouts[cur];startSession('a');sessEdit(()=>{D.workouts[cur].exercises[0].skipped=true;},{name:'Bench press',pain:true});o.pain=SG===null;PK=null;openSwap(1);PK.why='pain';renderSheet();pkPick(0);o.hurt=(D.workouts[cur].hurt||[])[0];return o;});
  ok(r.v===11&&r.low&&r.fx>1&&r.up&&r.back===3&&r.sg&&r.shown&&r.done&&r.pain&&r.hurt==='Incline dumbbell press',JSON.stringify(r));});

await test('plan maker: every kind of answer gives a sane plan',{seed:FRESH},async p=>{
  const r=await p.evaluate(()=>{PL=null;genOpen();const bad=[];let n=0;for(const days of [2,3,4,5,6])for(const mins of [30,45,60,75])for(const goal of ['size','strength','both'])for(const freq of [0,1,2,3])for(const per of [0,2,3])for(const equip of ['full','db','home'])for(const level of ['new','adv']){
    const a={days,mins,goal,freq,per,equip,level,focus:per?['arms']:[],avoid:per===3?['knees','back']:[]};GEN.a=a;const g=genBuild(a),cap=genCap(a);n++;if(g.days.length!==days)bad.push('days');g.days.forEach(d=>{const t=d.ex.reduce((x,e)=>x+e.sets,0);if(t>cap+1||d.ex.length<2||new Set(d.ex.map(e=>e.name)).size!==d.ex.length||d.ex.some(e=>!(e.hi>e.lo)||GEN_NOT.test(e.name)))bad.push(JSON.stringify(a)+d.name+t+'/'+cap+' '+d.ex.length);});}
    GEN.a={days:4,mins:60,goal:'size',freq:0,per:0,equip:'full',level:'mid',focus:[],avoid:[]};const v=planVol(genBuild(GEN.a).days,4),f=planFreq(genBuild(GEN.a).days,4);
    GEN.k=GEN_Q.length;GEN.res=genBuild(GEN.a);genTap('0-1');const alt=genAlts(GEN.res.days[0].ex[1].name,GEN.res.days[0].ex.map(x=>x.name))[0];genSwap(0,1,alt);const sw=GEN.res.days[0].ex[1].name===alt;genUse(true);plSwapTo(0,0,'Machine chest press');return {n,bad:bad.length,b:bad.slice(0,3),chest:v.chest,quads:v.quads,f:f.chest,sw,pl:PL.days[0].ex[0].name,name:PL.name};});
  ok(!r.bad&&r.chest>=10&&r.quads>=9&&r.f===2&&r.sw&&r.pl==='Machine chest press'&&r.name==='Upper / Lower',JSON.stringify(r));});

await test('a brand new person: five screens, then tips that go away',{},async p=>{
  const n=await p.evaluate(()=>obSteps().length);ok(n===5,'five screens');await p.locator('#ob-name').fill('Alex');for(let i=0;i<4;i++)await p.locator('#tourRoot .tfoot .pri').tap();await p.locator('#tourRoot .tfoot .pri').tap();await p.waitForTimeout(200);
  ok(await p.evaluate(()=>!document.querySelector('#tourRoot').innerHTML&&P().name==='Alex'&&!!document.querySelector('.tip1')),'lands on Today with a tip');await p.locator('.tip1 button').tap();await p.waitForTimeout(400);await again(p);ok(await p.evaluate(()=>!document.querySelector('.tip1')&&!document.querySelector('#tourRoot').innerHTML),'tip stays gone, intro stays gone');});

await test('Customise Today: live copy follows switches and dragging',{seed:oldData()},async p=>{
  await p.evaluate(()=>drOpen(1,'home'));await p.waitForTimeout(500);const has=k=>p.evaluate(k=>!!document.querySelector(`#pvw [data-sec="${k}"]`),k);ok(await has('journal'),'journal in the copy');
  await p.locator('.hrow[data-hk="journal"] .tgl').tap();await p.waitForTimeout(300);ok(!await has('journal'),'gone when off');ok(await p.evaluate(()=>!document.querySelector('#pvw [id],#pvw [onclick]')),'the copy is inert');
  await p.evaluate(()=>{document.querySelector('.dr-sub').scrollTop=0;});await p.waitForTimeout(200);const g=await p.locator('.hrow[data-hk="train"] .hgrip').boundingBox();await p.mouse.move(g.x+20,g.y+20);await p.mouse.down();await p.mouse.move(g.x+20,g.y+90,{steps:5});await p.mouse.move(g.x+20,g.y+160,{steps:5});await p.mouse.up();await p.waitForTimeout(300);
  ok(await p.evaluate(()=>homeCfg().c.indexOf('train'))===2,'dragged down two');await p.waitForTimeout(400);await again(p);ok(await p.evaluate(()=>homeCfg().c.indexOf('train')===2&&!homeOn('journal')),'kept');});

await test('Daily targets: calories and the three parts agree',{seed:oldData(5)},async p=>{
  const r=await p.evaluate(()=>{const o={};D.macroGoals={cal:2500,protein:180,carb:null,fat:null,steps:9000};drOpen(1,'goals');o.left=tgNote(D.macroGoals);tgSplit();const g=D.macroGoals;o.sum=Math.abs(g.protein*4+g.carb*4+g.fat*9-g.cal)<=10;o.p=g.protein;tgSet('cal','2000');o.p2=D.macroGoals.protein;o.sum2=Math.abs(tgKcal(D.macroGoals)-2000)<12;tgSet('carb','300');o.cal3=Math.abs(D.macroGoals.cal-tgKcal(D.macroGoals))<=5;tgLive('fat','90');o.live=document.getElementById('g-cal').value!==String(D.macroGoals.cal);tgSet('fat','');o.unset=D.macroGoals.fat===null&&D.macroGoals.cal>0;o.steps=D.macroGoals.steps;tgClear();o.clear=D.macroGoals.cal===null&&D.macroGoals.steps===9000;return o;});
  ok(/1,780/.test(r.left)&&r.sum&&r.p===180&&r.p2===180&&r.sum2&&r.cal3&&r.live&&r.unset&&r.steps===9000&&r.clear,JSON.stringify(r));});

await test('food: old days keep their numbers, new entries add, change and come off',{seed:FRESH},async p=>{
  const r=await p.evaluate(()=>{const o={},pf=c=>plainFood(PLAIN_BY.get(c));D.prefs.macroAsked=true;D.macroGoals={cal:2400,protein:160,carb:260,fat:80};D.nutrition[cur]={cal:900,protein:60,carb:80,fat:30,meals:[{n:'Old bowl',cal:650,protein:55,carb:75,fat:14}]};D.meals=[{id:'m1',name:'Old bowl',cal:650,protein:55,carb:75,fat:14}];save();
    openLog('food');o.old=/Added earlier/.test(document.getElementById('v').textContent)&&/Typed as a total/.test(document.getElementById('v').textContent);o.tot0=D.nutrition[cur].cal;
    fdLog(pf('18-323'),150,'l');o.add=D.nutrition[cur].cal;fdOpenEntry(1);amSet(300);amSave();o.dbl=D.nutrition[cur].cal;fdDel(1);o.back=D.nutrition[cur].cal;fdOpenEntry(0);amSet(2);amSave();o.oldx=D.nutrition[cur].cal;
    const y=shift(cur,-1);D.nutrition[y]={cal:100,meals:[{n:'x',cal:100,protein:1,carb:1,fat:1,m:'d'}]};fdAdd('d');fdSame();o.same=fdList(cur).filter(e=>e.m==='d').length;fdAdd('l');fdType('old bowl');fdQuick(0);o.meal=fdList(cur).some(e=>e.f==='ml:m1');o.food=!!D.foods['uk:18-323'].cnt;closeSheet(true);return o;});
  ok(r.old&&r.tot0===900&&r.add===1122&&r.dbl===1344&&r.back===900&&r.oldx===1550&&r.same===1&&r.meal&&r.food,JSON.stringify(r));await p.waitForTimeout(400);await again(p);ok(await p.evaluate(()=>!!D.foods['uk:18-323']&&fdList(cur).length===3),'kept');});

await test('food: label checks, barcodes and strange data from outside',{seed:FRESH},async p=>{
  const r=await p.evaluate(()=>{const o={};o.ok=!!fdCheck([57,10,4,0],true).ok;o.kj=/kJ/.test(fdCheck([330,4.7,12.5,.2],true).t);o.big=!!fdCheck([400,60,50,5],true).bad;o.low=!!fdCheck([300,5,5,2],true).bad;
    o.bc=bcOk('5000157024671')&&!bcOk('5000157024672')&&bcOk('96385074')&&!bcOk('123');o.shop=bcShop('00769529')&&bcShop('2012345678900')&&!bcShop('5000157024671');
    const j=(n,x)=>({status:1,product:Object.assign({product_name:'<img src=x onerror="window.HACK=1">',brands:"A'b, C",quantity:'330 ml',nutriments:n},x)});const F=offFood('5000157024671',j({'energy_100g':418.4,proteins_100g:'3',carbohydrates_100g:1,fat_100g:null}));o.f=F.u==='ml'&&F.per[0]===100&&F.per[3]===0;o.none=!offFood('1',j({})).per&&offFood('1',{status:0})===null;
    AD={m:'l',to:'day'};amOpen(F);o.esc=!document.querySelector('.sheet img');amOk();amSet(200);amSave();o.log=fdList(cur)[0].cal===200;fdAdd();o.esc2=!document.querySelector('.sheet img');fdType('<b>zzqq');o.esc3=!document.querySelector('#fd-res b b');
    lbOpen({bc:'96385074',n:'Mine'});LB.v=['200','10','20','8.9'];LB.sz='150';lbSave();o.lab=FA.F.ok&&FA.a===150&&!!D.foods['bc:96385074'];closeSheet(true);return o;});
  ok(Object.values(r).every(x=>x===true),JSON.stringify(r));ok(await p.evaluate(()=>!window.HACK),'nothing ran');});

await test('scanner: reads a barcode, looks it up once, works offline after',{seed:FRESH},async(p,c)=>{let hits=0;
  await c.route('**/api/v2/product/**',x=>{hits++;x.fulfill({json:{status:1,product:{product_name:'Test beans',brands:'Brand',quantity:'415 g',nutriments:{'energy-kcal_100g':81,proteins_100g:5,carbohydrates_100g:15,fat_100g:.5}}},headers:{'access-control-allow-origin':'*'}});});
  const t=await p.evaluate(async()=>{const s='5000157024671',L=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'],P=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'][+s[0]],inv=x=>[...x].map(b=>1-b).join('');
    let b='101';for(let i=1;i<7;i++){const l=L[+s[i]];b+=P[i-1]==='L'?l:[...inv(l)].reverse().join('');}b+='01010';for(let i=7;i<13;i++)b+=inv(L[+s[i]]);b+='101';const k=document.createElement('canvas');k.width=640;k.height=300;const x=k.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,640,300);x.fillStyle='#000';[...b].forEach((v,i)=>{if(+v)x.fillRect(130+i*4,60,4,180);});return (await scReader())(k);});ok(t==='5000157024671','read '+t);
  await p.evaluate(()=>{D.prefs.macroAsked=true;fdAdd('l');scOpen();});await p.waitForTimeout(300);await p.evaluate(()=>scGot('5000157024671'));await p.waitForFunction(()=>FA&&FA.F.n==='Test beans');await p.evaluate(()=>{amOk();amSave();});
  await p.evaluate(()=>{fdAdd('d');scOpen();scGot('5000157024671');});await p.waitForFunction(()=>FA&&FA.i==null);ok(hits===1,'asked '+hits+' times');ok(await p.evaluate(()=>FA.F.ok===1),'label not asked again');});

await test('what can I eat: every answer fits, for every kind of day and eater',{seed:FRESH},async p=>{
  const r=await p.evaluate(()=>{const bad=[],o={};let n=0;[...CHAINS].forEach(c=>c.items.forEach(x=>{const k=fdCheck(x.slice(1,5),false);if(k.bad)bad.push('numbers '+c.n+' '+x[0]+' '+k.t);}));RECIPES.concat(SHOP.map(s=>[s[0],0,s[1]])).forEach(x=>x[2].forEach(y=>{if(!PLAIN_BY.get(y[0]))bad.push('no food '+y[0]);}));
    o.min=99;for(const tg of [null,{cal:1600,protein:120,carb:150,fat:50},{cal:2400,protein:160,carb:260,fat:80},{cal:3600,protein:200}])for(const eaten of [0,.5,.85,1.1])for(const m of ['b','l','d','s'])for(const e of [{},{veg:1},{halal:1},{pork:1},{no:'tuna, mushroom'}]){D.macroGoals=tg||{};D.nutrition[cur]=tg&&eaten?{cal:tg.cal*eaten,protein:tg.protein*eaten}:{};D.prefs.eat=Object.assign({veg:0,halal:0,pork:0,no:''},e);const b=eatBudget(m);
      for(const s of EATS){const l=eatList(s[0],b);n++;if(eaten<1&&m!=='s')o.min=Math.min(o.min,s[0]==='ready'&&b.cap!=null&&b.cap<900?99:l.length);l.slice(0,12).forEach(x=>{if(!b.light&&tg&&x.v[0]>tg.cal-(D.nutrition[cur].cal||0)+tg.cal*.05)bad.push('over '+x.n);if(x.v.some(z=>!(z>=0)))bad.push('nan '+x.n);const fl=x.c?x.ix.map(i=>x.c.items[i][5]).join(''):'';if(e.veg&&/[cbpfo]/.test(fl))bad.push('meat '+x.n);if((e.halal||e.pork)&&/p/.test(fl))bad.push('pork '+x.n);if(e.halal&&x.c&&/[cbo]/.test(fl)&&!x.c.halal)bad.push('not halal '+x.n);if(e.no&&/tuna|mushroom/i.test(x.n))bad.push('disliked '+x.n);});}}
    D.prefs.eat=null;D.nutrition[cur]={};D.macroGoals={cal:2400,protein:160,carb:260,fat:80};eatOpen();EA.m='l';EA.sec='fast';renderSheet();pkOpen(0);const v=PK2.v[0];pkAdd();o.sum=Math.abs(D.nutrition[cur].cal-v)<1.5;eatOpen();EA.sec='quick';renderSheet();pkOpen(0);const w=PK2.v[0];pkEdit();o.same=Math.abs(mbSum()[0]-w)<1.5;MB.name='Mine';mbSave();o.meal=D.meals.length===1&&D.meals[0].items.length>2;closeSheet(true);return Object.assign(o,{n,bad:bad.slice(0,6),nb:bad.length});});
  ok(!r.nb&&r.min>0&&r.sum&&r.same&&r.meal,JSON.stringify(r));});

await test('calories that adjust: only when there is enough to go on, and never unsafe',{seed:FRESH},async p=>{
  const r=await p.evaluate(()=>{const go=(o)=>{D.weight={};D.nutrition={};D.prefs.adv=null;for(let i=1;i<=26;i++){const d=shift(todayStr(),-i);if(i<=o.days)D.nutrition[d]={cal:o.eat};if(i%3===0)D.weight[d]=80-o.slope/7*-i*-1*-1;}D.macroGoals={cal:o.tg};D.goals={mode:o.mode,rate:.5};D.body={age:o.age,sex:o.sex||'m'};save();return advice();};
    const slow=go({days:24,eat:2400,slope:0,tg:2400,mode:'cut',age:25}),teen=go({days:24,eat:2400,slope:0,tg:2400,mode:'cut',age:16}),few=go({days:9,eat:2400,slope:0,tg:2400,mode:'cut',age:25}),low=go({days:24,eat:1500,slope:0,tg:1500,mode:'cut',age:25}),bulk=go({days:24,eat:2500,slope:0,tg:2500,mode:'bulk',age:16});
    go({days:24,eat:2400,slope:0,tg:2400,mode:'cut',age:25});D.prefs.macroAsked=true;openLog('food');const t=(document.querySelector('.fd-ad')||{}).textContent||'';adviceUse(slow.to);return {slow:slow&&slow.to,teen:teen===null,few:few===null,low:low===null,bulk:bulk&&bulk.to>2500,noweight:!!t&&!/kg|lb|80/.test(t),set:D.macroGoals.cal===slow.to,gone:!document.querySelector('.fd-ad')};});
  ok(r.slow===2250&&r.teen&&r.few&&r.low&&r.bulk&&r.noweight&&r.set&&r.gone,JSON.stringify(r));});

await test('Food tab: opens as a page, comes back to it, steps through days, can be hidden',{seed:FRESH},async p=>{
  await p.locator('#tin button',{hasText:'Food'}).tap();await p.waitForTimeout(150);ok(await p.evaluate(()=>tab==='food'&&!SH&&/Set daily targets/.test(document.getElementById('v').textContent)),'page, with a gentle ask');await p.evaluate(()=>maSkip());
  await p.locator('#fdbar .pri').tap();await p.waitForTimeout(300);await p.evaluate(()=>{fdType('banana');fdPick(0);amSet(100);amSave();});await p.waitForTimeout(300);ok(await p.evaluate(()=>!SH&&tab==='food'&&/Banana/.test(document.getElementById('v').textContent)),'back on the page with it listed');
  const r=await p.evaluate(async()=>{const o={},w=()=>new Promise(r=>setTimeout(r,260));fdDay(-1);o.yes=/Yesterday/.test(document.querySelector('.fd-day').textContent);fdAdd('l');fdType('banana');fdQuick(0);closeSheet(true);o.on=fdList(shift(todayStr(),-1)).length===1&&fdList(todayStr()).length===1;T('today');o.reset=cur===todayStr();
    openLog('food');o.open=tab==='food'&&!SH;fdDay(1);o.future=cur===todayStr();fdOpenEntry(0);amDel();await w();o.del=fdList(cur).length===0&&!SH;eatOpen();EA.sec='quick';renderSheet();pkOpen(0);pkAdd();await w();o.eat=!SH&&fdList(cur).length===1;
    openDay(shift(todayStr(),-1));openLog('food');o.day=!!SH&&tab==='history'&&cur===shift(todayStr(),-1);closeSheet(true);T('today');openQuickFill();qfGo(1);fdAdd('b');closeAdd();o.qf=!!SH&&SH.render===sheetQF;closeSheet(true);
    T('food');setPref('foodTab',false);T('today');o.gone=document.querySelectorAll('#tin button').length===4;openLog('food');o.sheet=!!SH;closeSheet(true);T('food');o.no=tab==='today';setPref('foodTab',true);o.five=document.querySelectorAll('#tin button').length===5;
    tourStart();for(let i=0;i<TOUR.length;i++)tourGo(1);o.tour=true;tourEnd();return o;});ok(Object.values(r).every(x=>x===true),JSON.stringify(r));});

/* a made-up food export: the same zip-of-XML layout, half the files packed and half not */
function xlsx(sheets){const E=x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;'),ss=[],C=i=>i>25?C(Math.floor(i/26)-1)+String.fromCharCode(65+i%26):String.fromCharCode(65+i),f={},N=Object.keys(sheets),ns='xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
  N.forEach((n,k)=>{f[`xl/worksheets/sheet${k+1}.xml`]=`<?xml version="1.0"?><worksheet ${ns}><sheetData>${sheets[n].map((r,y)=>`<row r="${y+1}">${r.map((v,x)=>v===''?'':typeof v==='number'?`<c r="${C(x)}${y+1}"><v>${v}</v></c>`:(ss.push(v),`<c r="${C(x)}${y+1}" t="s"><v>${ss.length-1}</v></c>`)).join('')}</row>`).join('')}</sheetData></worksheet>`;});
  f['xl/workbook.xml']=`<?xml version="1.0"?><workbook ${ns} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${N.map((n,k)=>`<sheet name="${E(n)}" sheetId="${k+1}" r:id="rId${k+1}"/>`).join('')}</sheets></workbook>`;f['xl/_rels/workbook.xml.rels']=`<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${N.map((n,k)=>`<Relationship Id="rId${k+1}" Target="worksheets/sheet${k+1}.xml"/>`).join('')}</Relationships>`;f['xl/sharedStrings.xml']=`<?xml version="1.0"?><sst ${ns}>${ss.map(s=>`<si><t>${E(s)}</t></si>`).join('')}</sst>`;
  const L=[],D=[];let at=0;Object.entries(f).forEach(([n,t],i)=>{const raw=Buffer.from(t),m=i%2?8:0,b=m?deflateRawSync(raw):raw,nb=Buffer.from(n),h=Buffer.alloc(30),c=Buffer.alloc(46);h.writeUInt32LE(0x04034b50,0);h.writeUInt16LE(m,8);h.writeUInt32LE(b.length,18);h.writeUInt32LE(raw.length,22);h.writeUInt16LE(nb.length,26);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(m,10);c.writeUInt32LE(b.length,20);c.writeUInt32LE(raw.length,24);c.writeUInt16LE(nb.length,28);c.writeUInt32LE(at,42);L.push(h,nb,b);D.push(c,nb);at+=30+nb.length+b.length;});
  const cd=Buffer.concat(D),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(D.length/2,8);e.writeUInt16LE(D.length/2,10);e.writeUInt32LE(cd.length,12);e.writeUInt32LE(at,16);return Buffer.concat([...L,cd,e]);}
await test('MacroFactor file: fills empty days only, keeps weight private, undoes cleanly',{seed:FRESH},async p=>{
  const ser=n=>Math.floor((Date.parse(ago(n)+'T00:00:00Z'))/864e5)+25569,uk=n=>ago(n).split('-').reverse().join('/'),H=['Date','Calories (kcal)','Fat (g)','Carbs (g)','Protein (g)'];
  const file=xlsx({'Calories & Macros':[H,[ser(400),2000,60,200,150],[ser(3),2100,70,210,140],[ser(2),0,0,0,0],[ser(1),1900,50,190,160]],'Scale Weight':[['Date','Weight (lbs)','Fat Percent'],[ser(400),200,''],[ser(5),190,'']],'Recipes':[['Recipe Name','Total Weight (g)','Serving Qty','Calories (kcal)','Protein (g)','Fat (g)','Carbs (g)'],['Big <b>pot','',2,1000,80,20,100]],'Custom Foods':[['Food Name','Serving Size','Calories (kcal)','Fat (g)','Carbs (g)','Protein (g)'],['My bar','serving',210,7,20,20],['Empty','serving','','','','']],'User Profile':[['Name','Email'],['Someone','x@y.z']],'Nutrition Program Settings':[['Program Update Date','Program Weekday','Calories (kcal)','Fat (g)','Protein (g)','Carbs (g)'],[uk(300),'Monday',1500,50,150,100],[uk(20),'Monday',2400,70,180,260],[uk(20),'Tuesday',2600,80,180,300]]});
  await p.evaluate(()=>{const y=shift(todayStr(),-1);D.nutrition[y]={cal:500,protein:30};save();drOpen(1,'data');openImport();});await p.locator('#sheetRoot input[type=file]').setInputFiles({name:'MacroFactor-x.xlsx',mimeType:'application/octet-stream',buffer:file});await p.waitForFunction(()=>IMF);
  const a=await p.evaluate(()=>{const t=document.querySelector('.sheet').textContent;return {n:IMF.addF.length,w:IMF.addW.length,tg:IMF.tg.cal===2500&&IMF.on.tg,hid:!/90\.7|86\.1|200 |190 /.test(t),esc:!document.querySelector('.sheet .li b b')};});ok(a.n===2&&a.w===2&&a.tg&&a.hid&&a.esc,JSON.stringify(a));
  await p.evaluate(()=>imfGo());await p.waitForTimeout(500);await again(p);
  const r=await p.evaluate(async()=>{const o={},t=todayStr(),d3=shift(t,-3);o.y=D.nutrition[shift(t,-1)].cal===500;o.d3=D.nutrition[d3].cal===2100&&D.nutrition[d3].protein===140&&D.nutrition[d3].carb===210;o.zero=!D.nutrition[shift(t,-2)];o.kg=Math.abs(D.weight[shift(t,-5)]-86.18)<.02;o.meal=D.meals[0].cal===500&&D.meals[0].protein===40;o.food=Object.values(D.foods).some(f=>f.n==='My bar'&&f.per[0]===210);o.none=!JSON.stringify(D).includes('x@y.z');
    cur=d3;fdLog(plainFood(PLAIN_BY.get('14-318')),100,'l');o.add=D.nutrition[d3].cal===2181;D.weight[shift(t,-5)]=80;cur=t;impUndo(D.imports[0].id);o.back=D.nutrition[d3].cal===81&&!D.nutrition[shift(t,-400)]&&D.weight[shift(t,-400)]===undefined&&D.weight[shift(t,-5)]===80&&D.nutrition[shift(t,-1)].cal===500&&!D.meals.length&&!(D.macroGoals||{}).cal&&!D.imports.length;return o;});ok(Object.values(r).every(x=>x===true),JSON.stringify(r));
  await p.evaluate(()=>openImport());await p.locator('#sheetRoot input[type=file]').setInputFiles({name:'junk.xlsx',mimeType:'application/octet-stream',buffer:Buffer.from('not a zip at all, sorry')});await p.waitForFunction(()=>/Couldn't read/.test((document.getElementById('impOut')||{}).textContent||''));ok(true,'junk explained');});

await test('works with no signal',{seed:oldData(10),sw:true},async p=>{
  await p.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:15000});up=false;await again(p);ok(await sess(p)===10,'opened offline');up=true;});

await test('a file that fails to load gives a message, not a blank screen',{noload:true,seed:FRESH},async(p,c)=>{
  await c.route('**/app.js*',r=>r.abort());await p.reload();await p.waitForTimeout(300);ok(await p.evaluate(()=>document.getElementById('noapp').style.display==='block'),'message shown');});

await b.close();srv.close();console.log(fails?`${fails} of ${count} checks failed`:`All ${count} checks passed`);process.exit(fails?1:0);
