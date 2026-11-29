import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import assert from 'node:assert/strict';import puppeteer from 'puppeteer-core';import chromium from '@sparticuz/chromium';
const root=path.resolve('public'),requests=[];
const server=http.createServer(async(req,res)=>{const u=new URL(req.url,'http://127.0.0.1');if(u.pathname.startsWith('/api/')){requests.push(u.pathname);res.setHeader('Content-Type','application/json');return res.end('{"enabled":false}');}const p=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end();}res.setHeader('Content-Type',{'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json'}[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});const page=await browser.newPage();await page.setViewport({width:390,height:844});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.evaluateOnNewDocument(()=>{
  if(window.top!==window||location.hostname!=='127.0.0.1')return;
  window.recogs=[];window.liveMic=0;window.overlap=0;window.syntheses=0;
  window.SpeechRecognition=class{constructor(){window.recogs.push(this);this.live=false;}start(){if(this.live)throw Error('duplicate start');this.live=true;window.liveMic++;this.onstart?.();}abort(){if(!this.live)return;setTimeout(()=>{if(!this.live)return;this.live=false;window.liveMic--;this.onend?.();},100);}stop(){this.abort();}naturalEnd(){if(this.live){this.live=false;window.liveMic--;this.onend?.();}}emit(text,final=true){const r=[{transcript:text}];r.isFinal=final;this.onresult?.({results:[r],resultIndex:0});}};
  const W=window.Worker;window.Worker=class{constructor(url,opt){if(!String(url).includes('supertonic-worker.mjs'))return new W(url,opt);}postMessage(m){setTimeout(()=>{if(m.tip==='hazirla'){this.onmessage?.({data:{id:m.id,tip:'tamam',saglayici:'wasm',ornekHizi:22050,rtf:0.5}});}else if(m.tip==='sentez'){window.syntheses++;if(window.liveMic)window.overlap++;this.onmessage?.({data:{id:m.id,tip:'tamam',ornekler:Float32Array.from({length:2205},(_,i)=>Math.sin(i/10)*.1),ornekHizi:22050}});}},20);}terminate(){}};
  if(window.speechSynthesis)window.speechSynthesis.speak=()=>{throw Error('native fallback');};
 });
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const state=()=>page.$eval('#asil-voice-root',e=>e.dataset.turnPhase);
 const count=()=>page.$$eval('.voice-user',e=>e.length);
 const waitListen=()=>page.waitForFunction(()=>document.querySelector('#asil-voice-root')?.dataset.turnPhase==='listening'&&window.liveMic===1,{timeout:15000});
 const result=async(text,final=true)=>page.evaluate((text,final)=>{const r=recogs.at(-1);r.onspeechstart?.();r.emit(text,final);r.onspeechend?.();},text,final);
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'networkidle0'});await page.waitForFunction(()=>!document.querySelector('.app-intro')&&!document.querySelector('.app')?.inert,{timeout:20000});
 await page.click('button[data-act="asilTalk"]');await page.waitForFunction(()=>document.querySelector('#m1-setup-button')?.textContent.includes('indir ve kur')&&!document.querySelector('#m1-setup-button').disabled,{timeout:20000});await page.click('#m1-setup-button');await page.waitForFunction(()=>document.querySelector('#m1-setup-button')?.textContent==='M1 ses motoru hazır',{timeout:20000});
 await page.click('#voice-session');await waitListen();
 await page.evaluate(()=>{const r=recogs.at(-1);r.onspeechstart?.();r.emit('Bu ay');});
 await sleep(3300);assert.equal(await count(),0,'no turn while speech ongoing');
 await page.evaluate(()=>{const r=recogs.at(-1);r.emit('Bu ay');r.onspeechend?.();r.naturalEnd();});
 await page.waitForFunction(()=>recogs.length>=2&&liveMic===1);await sleep(300);await result('ne kadar harcadım');
 await sleep(1200);assert.equal(await count(),0,'no early reply in silence');
 await page.waitForFunction(()=>document.querySelectorAll('.voice-user').length===1,{timeout:8000});await waitListen();
 assert.equal(await page.$eval('.voice-user',e=>e.textContent),'Bu ay ne kadar harcadım');assert.equal(await page.evaluate(()=>overlap),0);
 await result('Bugün ev market 500 lira harcadım');await page.waitForFunction(()=>document.querySelectorAll('.voice-user').length===2,{timeout:8000});await waitListen();
 const draftReply=await page.$$eval('.voice-assistant',e=>e.at(-1)?.textContent);console.log('VOICE DRAFT',draftReply);assert.match(draftReply,/Kaydedeyim mi/);assert.equal(await page.$eval('#eon-asil',e=>e.dataset.pose),'writeMotion','draft holds desk until approval');
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('denge.v2')||'{"tx":[]}').tx.length),0);
 await result('evet');await page.waitForFunction(()=>document.querySelectorAll('.voice-user').length===3,{timeout:8000});await waitListen();
 const saved=await page.evaluate(()=>({ledger:JSON.parse(localStorage.getItem('denge.v2')||'{"tx":[]}'),reply:[...document.querySelectorAll('.voice-assistant')].at(-1)?.textContent}));console.log('VOICE APPROVAL',saved.reply);assert.equal(saved.ledger.tx.length,1);assert.equal(saved.ledger.tx[0].amount,500);
 await result('Bunu yarın',false);await page.waitForFunction(()=>document.querySelector('#voice-message')?.value==='Bunu yarın',{timeout:8000});
 assert.equal(await count(),3);assert.equal(await state(),'idle');await page.waitForFunction(()=>liveMic===0);
 await page.click('#voice-session');await waitListen();await result('sonlandır');await page.waitForSelector('#asil-voice-root',{hidden:true,timeout:8000});await sleep(500);
 assert.equal(await page.evaluate(()=>liveMic),0);assert.equal(await page.evaluate(()=>overlap),0);assert.deepEqual(errors,[]);assert.equal(requests.length,0);
 console.log('V23.7 VOICE BROWSER PASS: multi-cycle speech, silence gating, no mic during M1 synthesis, finance draft held and approved once, partial review, voice termination, no upstream finance');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
