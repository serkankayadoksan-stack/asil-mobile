import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
import sharp from 'sharp';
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

 const panel='#asil-voice-root',log=panel+' .voice-conversation';
 await page.click('[data-act=asilTalk]');
 await wait(()=>document.querySelector('#voice-message'));
 const send=async s=>{
   const n=await page.$$eval(log+' p',a=>a.length);await page.type('#voice-message',s);await page.click(panel+' .voice-compose button');
   await wait(n=>document.querySelectorAll('#asil-voice-root .voice-conversation p').length>=n+2,n);
   return page.$eval(log+' p:last-of-type',e=>e.textContent);
 };
 const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('denge.v2')||'{"tx":[],"bills":[],"cfgs":[],"plans":[]}'));
 const closeForm=async()=>{await page.locator('#sheetBody [data-close]').click();await wait(()=>document.querySelector('#sheetWrap').hidden);};
 const choose=async label=>{await wait(t=>[...document.querySelectorAll('[aria-label="Abonelik seçimi"] button')].some(b=>b.textContent===t),label);await page.evaluate(t=>[...document.querySelectorAll('[aria-label="Abonelik seçimi"] button')].find(b=>b.textContent===t).click(),label);};
 assert.match(await send('Doğalgaz abone numarasını sisteme kaydet'),/ev için mi, ofis için mi/);
 assert.equal((await read()).bills.length,0);
 await choose('Ev');await page.waitForSelector('#noIn',{visible:true});
 assert.equal((await read()).bills.length,0);
 await page.type('#noIn','00990123');
 assert.equal((await read()).bills.length,0);
 await page.locator('#subOk').click();await wait(()=>document.querySelector('#sheetWrap').hidden);
 const gas=(await read()).bills[0];
 assert.equal(gas.subNo,'00990123');assert.equal(gas.area,'ev');assert.equal(gas.name,'Doğalgaz');
 assert.doesNotMatch(await page.$eval(log,e=>e.innerText),/00990123/);
 ok('onaydan önce yazmaz; formdan kaydeder; baştaki sıfırlar korunur; numara sohbette yok');
 assert.match(await send('Doğalgaz abone numarasını kaydet'),/Ev · Doğalgaz/);
 await page.waitForSelector('#noIn',{visible:true});await page.type('#noIn','7777777');
 await closeForm();
 assert.equal((await read()).bills[0].subNo,'00990123');
 ok('tek aboneliği tanır; kapatılan form kaydetmez');
 assert.match(await send('Elektrik tesisat numarasını ofise kaydet'),/Ofis · Ofis elektriği/);
 await page.waitForSelector('#noIn',{visible:true});
 await page.evaluate(()=>{const d=JSON.parse(localStorage.getItem('denge.v2'));d.bills.push({id:'newoffice1',name:'Ofis elektriği',area:'ofis',cat:'Faturalar',amount:0,day:15,kind:'i',paid:{}});localStorage.setItem('denge.v2',JSON.stringify(d));});
 await page.type('#noIn','010101');await page.locator('#subOk').click();await wait(()=>document.querySelector('#sheetWrap').hidden);
 assert.equal((await read()).bills.length,2);
 assert.ok(!(await read()).bills.find(b=>b.id==='newoffice1').subNo);
 ok('form açıldıktan sonra değişen hedefe kayıt yapmaz');
 assert.match(await send('Abone numarasını kaydet'),/Hangi abonelik/);
 await choose('Su');await choose('Ofis');await page.waitForSelector('#noIn',{visible:true});await page.type('#noIn','001010');await page.locator('#subOk').click();await wait(()=>document.querySelector('#sheetWrap').hidden);
 assert.equal((await read()).bills.find(b=>b.name==='Ofis suyu').subNo,'001010');
 ok('genel istekten sonra su ve ofis seçimi');
 await page.evaluate(()=>{
  const s=JSON.parse(localStorage.getItem('denge.v2'));const gas=s.bills.find(b=>b.name==='Doğalgaz');
  const period=(delta)=>{const t=new Date(),d=new Date(t.getFullYear(),t.getMonth()+delta,1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');};
  const old=period(-1),cur=period(0);gas.paid[old]='fixpaymentold';
  s.tx.push({id:'fixpaymentold',billId:gas.id,type:'gider',area:'ev',cat:'Doğalgaz',amount:130,date:cur+'-01'},
   {id:'fixprevdate',billId:gas.id,type:'gider',area:'ev',cat:'Doğalgaz',amount:42,date:old+'-01'});
  s.bills.push({id:'fixgasoffice',name:'Ofis doğalgazı',area:'ofis',cat:'Faturalar',kind:'i',amount:900,day:15,paid:{}});
  localStorage.setItem('denge.v2',JSON.stringify(s));
 });
 assert.match(await send('Bu ay doğalgaz ne kadar?'),/Birden fazla/);
 await choose('Ev · Doğalgaz');
 assert.match(await page.$eval(log,e=>e.innerText),/ayrı bir fatura tutarı kaydedilmemiş/);
 const previous=await send('Peki geçen ay?');
 assert.match(previous,/130/);assert.match(previous,/42/);assert.match(previous,/ayrı fatura tutarı değil/);assert.doesNotMatch(previous,/900/);
 const payment=await send('Bu ay ev doğalgaza ne kadar ödedim?');
 assert.match(payment,/130/);assert.doesNotMatch(payment,/42/);
 ok('takip aynı abonelikte; fatura dönemi ödemesi ile ödeme tarihinin tutarı ayrı');
 assert.match(await send('Ofis doğalgaz abone no 987654321 kaydet'),/Ofis · Ofis doğalgazı/);
 await closeForm();
 assert.doesNotMatch(await page.$eval(log,e=>e.innerText),/987654321/);
 assert.equal((await read()).bills.find(b=>b.id==='fixgasoffice').subNo,undefined);
 ok('sohbette paylaşılan numarayı göstermez veya form dışında kaydetmez');
 assert.deepEqual(errors,[]);
 assert.deepEqual(apis,[]);
 assert.deepEqual(external,[]);
 assert.deepEqual(missing.filter(x=>x!='/favicon.ico'),[]);
 ok('zero finance API requests and no external network for these tasks');
} finally {if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
