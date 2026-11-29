import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import assert from 'node:assert/strict';import puppeteer from 'puppeteer-core';import chromium from '@sparticuz/chromium';
const root=path.resolve('public'),requests=[];
const server=http.createServer(async(req,res)=>{const u=new URL(req.url,'http://127.0.0.1');if(u.pathname.startsWith('/api/')){requests.push(u.pathname);res.setHeader('Content-Type','application/json');return res.end('{"enabled":false}');}const p=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.statusCode=404;return res.end();}res.setHeader('Content-Type',{'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css','.webp':'image/webp','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json'}[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
const base='http://127.0.0.1:'+server.address().port+'/';
try{
 browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});
 const page=await browser.newPage();await page.setViewport({width:390,height:844});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.evaluateOnNewDocument(()=>{if(sessionStorage.getItem('seeded'))return;sessionStorage.setItem('seeded','yes');const day=new Date().toISOString().slice(0,10);localStorage.setItem('denge.v2',JSON.stringify({tx:[{id:'original',type:'gider',amount:321,date:day,area:'ev',cat:'Market',note:'özgün'}],bills:[],plans:[],cfgs:[{id:'cfg-meta',v:5}]}));});
 await page.goto(base+'#veri',{waitUntil:'networkidle0'});
 const waitReady=()=>page.waitForFunction(()=>document.querySelector('#backup-status')?.textContent.includes('İkinci yerel kopya güncel'),{timeout:12000});
 await waitReady();
 const getLatest=()=>page.evaluate(()=>new Promise((resolve,reject)=>{const q=indexedDB.open(ASILBackup.DB,1);q.onsuccess=()=>{const db=q.result,r=db.transaction(ASILBackup.TABLE).objectStore(ASILBackup.TABLE).get('latest');r.onsuccess=()=>{db.close();resolve(r.result)};r.onerror=reject;};q.onerror=reject;}));
 const saved=await page.evaluate(()=>localStorage.getItem('denge.v2'));assert.equal((await getLatest()).raw,saved);
 await page.evaluate(()=>localStorage.removeItem('denge.v2'));await page.reload({waitUntil:'networkidle0'});await waitReady();assert.equal(await page.evaluate(()=>localStorage.getItem('denge.v2')),saved);
 await page.evaluate(()=>localStorage.setItem('denge.v2','{corrupt'));await page.reload({waitUntil:'networkidle0'});await waitReady();assert.equal(await page.evaluate(()=>localStorage.getItem('denge.v2')),saved);
 // A valid empty ledger wins over an old nonempty backup.
 await page.evaluate(()=>localStorage.setItem('denge.v2',JSON.stringify({tx:[],bills:[],plans:[],cfgs:[{id:'cfg-meta',v:5}]})));await page.reload({waitUntil:'networkidle0'});await waitReady();assert.equal(JSON.parse((await getLatest()).raw).tx.length,0);
 // Independent native IndexedDB test with controlled calendar and stale queue.
 const result=await page.evaluate(async()=>{const P=ASILBackup;let now=new Date(2026,10,1,12).getTime();const engine=P.create({now:()=>now});const d=P.empty();for(let i=0;i<9;i++){now=new Date(2026,10,1+i,12).getTime();d.tx=[{id:'day'+i,type:'gider',amount:i+1,date:'2026-11-01',area:'ev',cat:'Market'}];const raw=JSON.stringify(d);localStorage.setItem(P.KEY,raw);await engine.sync(raw);}const days=await engine.history();const latest=localStorage.getItem(P.KEY);const stale=JSON.stringify(P.empty());await engine.sync(stale);localStorage.removeItem(P.KEY);const restored=await engine.start();return {days:days.map(x=>x.day),same:localStorage.getItem(P.KEY)===latest,kind:restored.kind};});
 assert.equal(result.days.length,7);assert.equal(result.days.at(-1),'2026-11-03');assert.equal(result.same,true);assert.equal(result.kind,'recovered');
 // Return to normal time; confirm UI wipe purges old snapshots and restart cannot resurrect.
 await page.reload({waitUntil:'networkidle0'});await waitReady();
 await page.evaluate(()=>{const b=document.querySelector('#wipe');b.closest('details').open=true;b.scrollIntoView({block:'center'});});await page.click('#wipe');await page.click('#wipe');
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('denge.v2')).tx.length===0&&!localStorage.getItem(ASILBackup.ERASE),{timeout:12000});
 assert.equal(JSON.parse((await getLatest()).raw).tx.length,0);
 const keys=await page.evaluate(()=>new Promise(resolve=>{const r=indexedDB.open(ASILBackup.DB,1);r.onsuccess=()=>{const db=r.result,q=db.transaction(ASILBackup.TABLE).objectStore(ASILBackup.TABLE).getAllKeys();q.onsuccess=()=>{db.close();resolve(q.result)};};}));assert.equal(keys.filter(k=>k.startsWith('day:')).length,1);assert.ok(!keys.includes('quarantine'));
 await page.evaluate(()=>localStorage.removeItem('denge.v2'));await page.reload({waitUntil:'networkidle0'});await waitReady();assert.equal(JSON.parse(await page.evaluate(()=>localStorage.getItem('denge.v2'))).tx.length,0);
 assert.deepEqual(errors,[]);assert.equal(requests.length,0);
 console.log('V23.5 BACKUP BROWSER PASS: primary precedence, exact mirror, missing/corrupt recovery, seven-day retention, stale write rejected, intentional wipe clears archive, no API');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
