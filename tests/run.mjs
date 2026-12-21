/* Opens the real app in a phone-sized Chrome and checks the things that must never break.
   node tests/run.mjs      needs playwright-core and Chrome (CHROME=/path/to/chrome) */
import {chromium} from 'playwright-core';
import http from 'node:http';
import {readFileSync,existsSync,writeFileSync,mkdtempSync,cpSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join,extname,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),K='log-tester-v1';
/* the files the page loads must be the ones src/ makes */
{const t=mkdtempSync(join(tmpdir(),'log-'));cpSync(join(ROOT,'src'),join(t,'src'),{recursive:true});cpSync(join(ROOT,'build.mjs'),join(t,'build.mjs'));execFileSync('node',[join(t,'build.mjs')]);
 for(const f of ['app.js','app.css','index.html','sw.js'])if(readFileSync(join(t,f),'utf8')!==readFileSync(join(ROOT,f),'utf8')){console.error(`${f} is out of date: run node build.mjs`);process.exit(1);}}
const MIME={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2'};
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
    for(const x of ['today','train','progress','history'])await t(x,()=>T(x));for(const [k] of PTABS)await t(k,()=>{T('progress');setPTab(k);});for(const g of DR_GROUPS)await t(g.k,()=>drOpen(1,g.k));drClose();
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

await test('works with no signal',{seed:oldData(10),sw:true},async p=>{
  await p.waitForFunction(()=>navigator.serviceWorker.controller,null,{timeout:15000});up=false;await again(p);ok(await sess(p)===10,'opened offline');up=true;});

await test('a file that fails to load gives a message, not a blank screen',{noload:true,seed:FRESH},async(p,c)=>{
  await c.route('**/app.js*',r=>r.abort());await p.reload();await p.waitForTimeout(300);ok(await p.evaluate(()=>document.getElementById('noapp').style.display==='block'),'message shown');});

await b.close();srv.close();console.log(fails?`${fails} of ${count} checks failed`:`All ${count} checks passed`);process.exit(fails?1:0);
