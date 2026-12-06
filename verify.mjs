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
 await page.evaluate(()=>{
  const r=new EonFinanceRecognition();const events=[];
  r.onstart=()=>events.push('start');
  r.onresult=e=>events.push(e.results[0][0].transcript+':'+e.results[0].isFinal);
  r.onend=()=>events.push('end');
  r.start();const {id}=window.__voiceMessages.at(-1);
  const send=(kind,extra={})=>window.EonFinanceVoice.onmessage({data:JSON.stringify({id,kind,...extra})});
  send('start');send('result',{text:'örnek',final:false});send('result',{text:'örnek kayıt',final:true});r.stop();send('end');
  window.__voiceEvents=events;
 });
 assert.deepEqual(await page.evaluate(()=>window.__voiceEvents),['start','örnek:false','örnek kayıt:true','end']);
 ok('native speech event contract (simulated Android recognizer)');
 const panel='#asil-voice-root',log=panel+' .voice-conversation';
 await page.waitForSelector('[data-act="asilTalk"]',{visible:true});
 await page.click('[data-act="asilTalk"]');
 await wait(()=>document.querySelector('#asil-voice-root .voice-compose input'));
 const send=async s=>{const n=await page.$$eval(log+' p',a=>a.length);await page.type('#voice-message',s);await page.click(panel+' .voice-compose button');await wait(n=>document.querySelectorAll('#asil-voice-root .voice-conversation p').length>=n+2,n);return page.$eval(log+' p:last-child',e=>e.textContent);};
 assert.match(await send('bugün ev market 300 lira ödedim'),/300/);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('denge.v2')||'{"tx":[]}').tx.length),0);
 assert.match(await send('onayla'),/Kaydedildi/);
 assert.match(await send('Bu ay ne kadar gitti?'),/300/);
 assert.match(await send('Peki geçen ay?'),/Geçen ay.*gerçek gider kaydı görünmüyor/);
 assert.match(await send('son kaydı sil'),/Aşil üzerinden kayıt silmiyorum/);
 assert.match(await send('Bana bir hikaye anlat'),/sohbet kapalı|finans/i);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('denge.v2')).tx.length),1);
 ok('integrated Aşil draft, once-only confirmation, follow-up and deletion guard');
 await page.click(panel+' [data-close]'); await wait(()=>!document.querySelector('#asil-voice-root'));
 await page.reload({waitUntil:'domcontentloaded'});
 await wait(()=>window.EonAsil&&!document.querySelector('.app-intro')&&!document.querySelector('.app')?.inert);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('denge.v2')).tx[0].amount),300);
 await page.evaluate(()=>{location.hash='#veri';});
 await wait(()=>document.querySelector('[data-act="json"]'));
 for(const which of ['json','csv']) await page.evaluate(which=>document.querySelector('[data-act="'+which+'"]').click(),which);
 const exports=await page.evaluate(()=>window.__financeExports);
 assert.equal(exports.length,2);
 assert.match(exports[0].name,/^eon-finans-yedek-.+\.json$/);
 assert.equal(JSON.parse(exports[0].data).tx[0].amount,300);
 assert.match(exports[1].data,/Market;300/);
 ok('encrypted OS-app storage boundary not assumed; local persistence plus real JSON/CSV data serialization');
 const d=JSON.parse(exports[0].data);d.tx.push({...d.tx[0],id:'fixtureimport1',amount:75,note:'aktarılan'});
 const fixture=path.resolve('fixture-backup.json');await fs.writeFile(fixture,JSON.stringify(d));
 const chooser=page.waitForFileChooser();
 await page.evaluate(()=>document.querySelector('[data-act=pickImport]').click());
 await (await chooser).accept([fixture]);
 await wait(()=>JSON.parse(localStorage.getItem('denge.v2')).tx.length===2);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('denge.v2')).tx.find(x=>x.id==='fixtureimport1').amount),75);
 ok('backup import keeps original row and restores added row');
 const jpg=path.resolve('fixture-receipt.png');
 await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="760" height="440"><rect width="760" height="440" fill="white"/><g fill="black" font-family="sans-serif" font-size="46"><text x="40" y="80">ORNEK MARKET</text><text x="40" y="165">Tarih 05.12.2026</text><text x="40" y="258">GENEL TOPLAM 125,50 TL</text><text x="40" y="346">TESEKKURLER</text></g></svg>')).png().toFile(jpg);
 await page.evaluate(()=>{location.hash='#ozet';});
 await wait(()=>document.querySelector('[data-act=receipt]'));
 await page.evaluate(()=>document.querySelector('[data-act=receipt]').click());
 await page.waitForSelector('#galFile');
 const photo=page.waitForFileChooser();
 await page.evaluate(()=>document.querySelector('#camGal').click());
 await (await photo).accept([jpg]);
 try {await wait(()=>document.querySelector('#sheetTitle')?.textContent.includes('Bu gider'));}
 catch(e){throw Error('OCR failed: '+await page.evaluate(()=>document.querySelector('#rcStat')?.textContent));}
 assert.match(await page.$eval('#sheetBody',e=>e.textContent),/125,50/);
 ok('actual Turkish OCR worker and WASM run on a local image; no OCR mock');
 assert.deepEqual(errors,[]);
 assert.deepEqual(apis,[]);
 assert.deepEqual(external,[]);
 assert.deepEqual(missing.filter(x=>x!='/favicon.ico'),[]);
 ok('zero finance API requests and no external network for these tasks');
} finally {if(browser)await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
