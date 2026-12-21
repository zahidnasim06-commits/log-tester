/* Joins src/ into the two files the page loads, and stamps the version everywhere.
   Run: node build.mjs        (needs nothing installed)
   Order matters: files load by their number. 99-boot.js starts the app. */
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
const R=dirname(fileURLToPath(import.meta.url)),rd=f=>readFileSync(join(R,f),'utf8');
const files=readdirSync(join(R,'src/js')).filter(f=>f.endsWith('.js')).sort();
const js=files.map(f=>`/* ==== ${f} ==== */\n${rd('src/js/'+f).trim()}\n`).join('\n');
/* two functions with one name means one of them silently never runs: refuse to build */
const seen=new Map(),dup=[];
files.forEach(f=>{for(const m of rd('src/js/'+f).matchAll(/^(?:async )?function ([A-Za-z0-9_$]+)/gm)){if(seen.has(m[1]))dup.push(`${m[1]}: ${seen.get(m[1])} and ${f}`);seen.set(m[1],f);}});
if(dup.length){console.error('Same function name twice:\n'+dup.join('\n'));process.exit(1);}
const css=rd('src/css/app.css').trim()+'\n';
const ver=(js.match(/APP_V='([^']+)'/)||[])[1],hash=createHash('sha256').update(js+css+rd('src/index.html')).digest('hex').slice(0,10);
writeFileSync(join(R,'app.js'),js);writeFileSync(join(R,'app.css'),css);
writeFileSync(join(R,'index.html'),rd('src/index.html').replaceAll('%HASH%',hash));
writeFileSync(join(R,'sw.js'),rd('src/sw.js').replaceAll('%HASH%',hash));
console.log(`${ver} ${hash}: app.js ${(js.length/1024).toFixed(0)} KB from ${files.length} files, app.css ${(css.length/1024).toFixed(0)} KB`);
