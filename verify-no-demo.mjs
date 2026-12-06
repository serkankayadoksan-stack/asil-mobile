import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
const root=path.resolve(process.argv[2]||'app/src/main/assets/finance');
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.json':'application/json','.png':'image/png','.webp':'image/webp','.gz':'application/octet-stream'};
const csp="default-src 'self'; script-src 'self' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.0/dist/; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' blob: https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.0/dist/ https://huggingface.co/supertone-oss-archive/supertonic-3/resolve/aafc6e32416a594460b32413efc49d7fe4ce6d46/ https://*.hf.co https://*.huggingface.co https://cdn-lfs.huggingface.co; worker-src 'self' blob: https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.0/dist/; media-src 'self' blob:; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'";
const missing=[],apis=[],external=[];
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://localhost'), asset=u.pathname==='/'?'/index.html':u.pathname;
 if(u.pathname.startsWith('/api'))apis.push(req.method+' '+u.pathname);
 if(!asset.match(/^\/[A-Za-z0-9_./-]+$/)||asset.includes('..')){res.writeHead(403).end();return;}
 try{const b=await fs.readFile(path.join(root,asset));res.writeHead(200,{'Content-Type':types[path.extname(asset)]||'application/octet-stream','Content-Security-Policy':csp,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}).end(b);}
 catch{missing.push(asset);res.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
const errors=[];
function ok(s){console.log('PASS',s);}
try {
 browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:[...chromium.args,'--disable-default-apps'],headless:true});
 const page=await browser.newPage();
 await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'reduce'}]);
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2});
 page.on('pageerror',e=>{errors.push(String(e));console.error('PAGE ERROR',e);});
 page.on('console',e=>{if(e.type()==='error')console.error('CONSOLE',e.text().slice(0,330));});
 await page.setRequestInterception(true);
 page.on('request',r=>{if(r.url().startsWith(origin)||r.url().startsWith('data:')||r.url().startsWith('blob:'))r.continue();else{external.push(r.url());r.abort();}});
 await page.evaluateOnNewDocument(()=>{
  window.__financeExports=[]; window.__voiceMessages=[];
  window.EonFinanceFiles={postMessage:m=>window.__financeExports.push(JSON.parse(m))};
  window.EonFinanceVoice={postMessage:m=>window.__voiceMessages.push(JSON.parse(m)),onmessage:null};
 });
 const wait=(f,...args)=>page.waitForFunction(f,{timeout:18000},...args);
 await page.goto(origin,{waitUntil:'domcontentloaded'});
 await wait(()=>window.EonAsil&&!document.querySelector('.app-intro')&&!document.querySelector('.app')?.inert);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('denge.v2')||'{"tx":[]}').tx.length),0);
 ok('fresh mobile finance app; no existing records represented as migrated');

 const route=async name=>{
  await page.evaluate(v=>{location.hash='#'+v},name);
  await wait(v=>document.querySelector('#v-'+v+'.on')?.children.length,name);
  return '#v-'+name;
 };
 const read=()=>page.evaluate(()=>localStorage.getItem('denge.v2'));
 const fresh=await read();
 assert.equal(fresh,null,'Opening blank app must not write a ledger or fictitious data');
 assert.equal(await page.$eval('#v-ozet [data-k=net]',b=>b.dataset.count),'0');
 assert.match(await page.$eval('#v-ozet',b=>b.innerText),/Bu ay için hareket yok/);
 assert.equal(await page.$$eval('#v-ozet [data-act=hideDemo],#v-ozet [data-act=showDemo]',els=>els.length),0);
 await route('rapor');
 assert.equal(await page.$$eval('#v-rapor .report-record',els=>els.length),0);
 assert.match(await page.$eval('#v-rapor',b=>b.innerText),/Bu dönem için .+ kaydı yok/);
 await route('hareketler');
 assert.match(await page.$eval('#v-hareketler',b=>b.innerText),/Henüz hareket yok/);
 assert.equal(await page.$$eval('#v-hareketler [data-tx]',els=>els.length),0);
 await route('takvim');
 assert.match(await page.$eval('#v-takvim',b=>b.innerText),/Önümüzdeki 45 günde planlı ödeme veya tahsilat yok/);
 assert.equal(await page.$$eval('#v-takvim [data-evref],#v-takvim [data-bill],#v-takvim [data-pay]',els=>els.length),0);
 await route('danisman');
 assert.match(await page.$eval('#v-danisman',b=>b.innerText),/Henüz danışman yok/);
 assert.equal(await page.$$eval('#v-danisman .dcard',els=>els.length),0);
 await route('veri');
 assert.equal(await page.$$eval('#v-veri [data-act=hideDemo],#v-veri [data-act=showDemo]',els=>els.length),0);
 assert.doesNotMatch(await page.$eval('#v-veri',b=>b.innerText),/Örnek veri/i);
 const click=async selector=>{
  await wait(sel=>!!document.querySelector(sel),selector);
  await page.evaluate(sel=>document.querySelector(sel).click(),selector);
 };
 await route('ozet');await click('#v-ozet [data-act=asilTalk]');
 await click('#voice-dictation');
 await wait(()=>document.querySelector('#sheetBody #sheetTitle')?.textContent==='Söyle, ben doldurayım');
 assert.equal(await page.$$eval('#sheetBody [data-ex]',els=>els.length),0);
 assert.doesNotMatch(await page.$eval('#sheetBody',b=>b.innerText),/Örnekler|850 lira/);
 await click('#sheetBody [data-close]');
 await wait(()=>document.querySelector('#sheetWrap').hidden);
 await click('#asil-voice-root [data-close]');
 assert.equal(await read(),fresh);
 ok('empty ledger: no fictional rows or toggles in home, reports, transactions, calendar, advisors, settings and dictation; no storage writes');
 const seeded=await page.evaluate(()=>{
  const d=new Date(),day=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const tomorrow=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1);
  const td=[tomorrow.getFullYear(),String(tomorrow.getMonth()+1).padStart(2,'0'),String(tomorrow.getDate()).padStart(2,'0')].join('-');
  // Synthetic test only. This ID proves upgrades never purge records based on their ID prefix.
  const state={tx:[{id:'demo-synthetic-user-record',type:'gelir',area:'ofis',cat:'Komisyon',amount:1250,date:day,note:'Gerçek kayıt test girdisi',dan:'Test Danışmanı',danPay:30}],
    bills:[{id:'test-elektrik',name:'Test Elektrik',area:'ev',kind:'i',cat:'Elektrik',subNo:'00091234',provider:'Test Kurumu',amount:0,day:26,paid:{}}],
    plans:[{id:'test-plan',title:'Test planı',dir:'out',area:'ofis',cat:'Faturalar',amount:400,date:td,done:null}],
    cfgs:[{id:'cfg-meta',v:5,at:day},{id:'cfg-team',list:['Test Danışmanı']},{id:'cfg-limits',limits:{ev:800,ofis:1500}}]};
  localStorage.setItem('denge.prefs',JSON.stringify({examplesHidden:false,voiceAssistantName:'Test Aşil'}));
  localStorage.setItem('denge.v2',JSON.stringify(state));
  return JSON.stringify(state);
 });
 await page.reload({waitUntil:'domcontentloaded'});
 await wait(()=>window.EonAsil&&!document.querySelector('.app-intro')&&!document.querySelector('.app')?.inert);
 assert.equal(await read(),seeded,'All preexisting transaction, subscription, plan, and setting bytes stay unchanged');
 assert.deepEqual(await page.evaluate(()=>{const {examplesHidden,voiceAssistantName}=JSON.parse(localStorage.getItem('denge.prefs'));return {examplesHidden,voiceAssistantName};}),{examplesHidden:false,voiceAssistantName:'Test Aşil'});
 assert.equal(await page.$eval('#v-ozet [data-k=net]',b=>b.dataset.count),'1250');
 await route('rapor');
 assert.match(await page.$eval('#v-rapor',b=>b.innerText),/Gerçek kayıt test girdisi/);
 await route('hareketler');
 assert.match(await page.$eval('#v-hareketler',b=>b.innerText),/Gerçek kayıt test girdisi/);
 await route('takvim');
 assert.match(await page.$eval('#v-takvim',b=>b.innerText),/Test planı/);
 await route('abone');
 assert.match(await page.$eval('#v-abone',b=>b.innerText),/00091234/);
 await route('danisman');
 assert.match(await page.$eval('#v-danisman',b=>b.innerText),/Test Danışmanı/);
 await route('veri');
 assert.equal(await page.$$eval('#v-veri [data-act=pickImport],#v-veri [data-act=json]',els=>els.length),2);
 assert.equal(await read(),seeded);
 ok('upgraded ledger: real balances, records, plan, advisor and subscription still display; JSON backup controls and preferences retained');
 assert.deepEqual(errors,[]);
 assert.deepEqual(apis,[]);
 assert.deepEqual(external,[]);
 assert.deepEqual(missing.filter(x=>x!='/favicon.ico'),[]);
 ok('zero finance API requests and no external network for these tasks');
} finally {if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
