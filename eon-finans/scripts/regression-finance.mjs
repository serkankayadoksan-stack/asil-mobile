
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import puppeteer from 'puppeteer-core';
import chromium from '@sparticuz/chromium';
const root=path.resolve('public'),requests=[];
const types={'.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.png':'image/png','.webmanifest':'application/manifest+json'};
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://localhost');
 if(u.pathname==='/api/asil-chat/status'){res.setHeader('Content-Type','application/json');res.end('{"enabled":true}');return;}
 if(u.pathname==='/api/asil-chat'){
   let s='';for await(const chunk of req)s+=chunk;
   requests.push(JSON.parse(s));
   res.setHeader('Content-Type','application/json');res.end(JSON.stringify({reply:'Bu yalnızca tarayıcı sınavı için örnek cevap.'}));return;
 }
 const p=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));
 if(!p.startsWith(root+path.sep)){res.statusCode=403;res.end();return;}
 try{const b=await fs.readFile(p);res.setHeader('Content-Type',types[path.extname(p)]||'application/octet-stream');res.end(b);}catch{res.statusCode=404;res.end('not found');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
let browser;
const outcomes=[];
async function check(name,fn){try{const v=await fn();outcomes.push({name,ok:true});console.log('BROWSER PASS '+name+(v?' '+JSON.stringify(v):''));}catch(e){outcomes.push({name,ok:false});console.log('BROWSER FAIL '+name+' '+String(e.message).slice(0,420));}}
try{
 browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true});
 console.log('BROWSER ENGINE '+await browser.version());
 const page=await browser.newPage();
 const errors=[],failed=[];
 page.on('pageerror',e=>{errors.push(e.message);console.log('BROWSER EXCEPTION '+String(e.stack||e.message).slice(0,700));});
 page.on('response',r=>{if(r.url().startsWith(origin)&&r.status()>=400)failed.push(r.status()+' '+new URL(r.url()).pathname);});
 await page.setRequestInterception(true);
 page.on('request',r=>{if(r.url().startsWith(origin)||r.url().startsWith('data:')||r.url().startsWith('blob:'))r.continue();else r.abort();});
 await page.evaluateOnNewDocument(()=>{
  if(window.top!==window||location.protocol!=='http:'||location.hostname!=='127.0.0.1')return;
  const now=new Date(),day=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-'),tomorrow=new Date(now);tomorrow.setDate(now.getDate()+1);
  if(!localStorage.getItem('denge.v2'))localStorage.setItem('denge.v2',JSON.stringify({tx:[{id:'browser-fixture-income',type:'gelir',area:'ofis',cat:'Komisyon',amount:10000,date:day(now),note:'test'}],bills:[],plans:[{id:'browser-fixture-plan',title:'Test kira',area:'ofis',dir:'out',cat:'Ofis kirası',amount:1250,date:day(tomorrow),done:null}],cfgs:[]}));
  window.__speech={starts:0,ends:0,recognitions:0,current:null,timers:[]};
  class MockRecognition{start(){window.__speech.recognitions++;window.__speech.rec=this;this.onstart?.()}abort(){if(window.__speech.rec===this)window.__speech.rec=null;}stop(){this.abort();}}
  class MockUtterance{constructor(t){this.text=t;}}
  const synth={getVoices:()=>[],addEventListener(){},removeEventListener(){},cancel(){for(const t of window.__speech.timers)clearTimeout(t);window.__speech.timers=[];window.__speech.current=null;},speak(u){this.cancel();window.__speech.current=u;window.__speech.starts++;const schedule=(f,t)=>window.__speech.timers.push(setTimeout(()=>{if(window.__speech.current===u)f()},t));schedule(()=>u.onstart?.(),25);for(let i=1;i<=6;i++)schedule(()=>u.onboundary?.({charIndex:i*4,name:'word'}),i*270);schedule(()=>{window.__speech.ends++;window.__speech.current=null;u.onend?.()},2200);}};
  Object.defineProperty(window,'SpeechRecognition',{configurable:true,value:MockRecognition});Object.defineProperty(window,'webkitSpeechRecognition',{configurable:true,value:MockRecognition});Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:MockUtterance});Object.defineProperty(window,'speechSynthesis',{configurable:true,value:synth});window.confirm=()=>true;
 });
 const panel='#asil-voice-root',log=panel+' .voice-conversation',button='[data-act="asilTalk"]';
 const wait=(fn,...args)=>page.waitForFunction(fn,{timeout:8000},...args);
 const open=async()=>{
  await page.waitForSelector(button,{visible:true,timeout:8000});
  await wait(()=>!document.querySelector('.app-intro')&&!document.querySelector('.app')?.inert);
  await wait(sel=>{const el=document.querySelector(sel);if(!el)return false;const r=el.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return !!hit&&el.contains(hit);},button);
  const get=()=>page.evaluate(sel=>{const b=document.querySelector(sel),r=b?.getBoundingClientRect(),hit=r&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return {button:r&&[r.x,r.y,r.width,r.height],hit:hit?.outerHTML?.slice(0,220),panel:!!document.querySelector('#asil-voice-root'),hidden:document.querySelector('#asil-voice-root')?.hidden,stage:!!document.querySelector('.asil-talk-stage #eon-asil'),state:window.EonAsil?.getState(),wrapHidden:document.querySelector('#sheetWrap')?.hidden,viewport:[innerWidth,innerHeight]};},button);
  const before=await get();await page.click(button);
  try{await wait(()=>!!document.querySelector('#asil-voice-root .asil-talk-stage #eon-asil')&&!document.querySelector('#asil-voice-root').hidden);}
  catch(e){throw Error('panel open timed out; before '+JSON.stringify(before)+' after '+JSON.stringify(await get()));}
 };
 const close=async()=>{if(await page.$(panel)){await page.click(panel+' [data-close]');await wait(()=>!document.querySelector('#asil-voice-root'));}};
 const layout=()=>page.evaluate(()=>{
  const r=s=>document.querySelector(s).getBoundingClientRect(),p=r('#asil-voice-root'),a=r('#asil-voice-root .asil-talk-stage'),b=r('#asil-voice-root .voice-conversation'),input=r('#voice-message'),send=r('#asil-voice-root .voice-compose button'),img=document.querySelector('#eon-asil img');
  return {width:innerWidth,height:innerHeight,panelTop:p.top,panelBottom:p.bottom,stageHeight:a.height,stageBottom:a.bottom,logTop:b.top,logHeight:b.height,inputBottom:input.bottom,sendBottom:send.bottom,visible:img.complete&&img.naturalWidth>0};
 });
 const send=async s=>{const n=await page.$$eval(log+' p',a=>a.length);await page.type('#voice-message',s);await page.click(panel+' .voice-compose button');try{await wait(n=>document.querySelectorAll('#asil-voice-root .voice-conversation p').length>=n+2&&!document.querySelector('#asil-voice-root .voice-compose button').disabled,n);}catch(e){throw Error('send timed out: '+s+'; '+await page.evaluate(()=>JSON.stringify({input:document.querySelector('#voice-message')?.value,disabled:document.querySelector('.voice-compose button')?.disabled,log:document.querySelector('.voice-conversation')?.innerText.slice(-350),phase:window.EonAsil?.getState()})));}return page.$eval(log+' p:last-child',e=>e.textContent);};
 await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2});
 await page.goto(origin,{waitUntil:'domcontentloaded',timeout:20000});
 await wait(()=>window.EonAsil&&document.querySelector('[data-act="asilTalk"]'));
 await check('page startup',async()=>{assert.equal(await page.evaluate(()=>window.EonAsil.getState().docked),false);assert.equal(errors.length,0,errors.join('; '));});
 await check('roam automatic first two corners',async()=>{const before=await page.evaluate(()=>window.EonAsil.getState().corner);await wait(a=>window.EonAsil.getState().corner!==a,before);await wait(()=>!window.EonAsil.getState().moving);return {from:before,to:await page.evaluate(()=>window.EonAsil.getState().corner)};});
 await check('real decoded mouth image pixels and alpha',async()=>{
  const v=await page.evaluate(async()=>{
   const draw=async src=>{const im=new Image();im.src=src;await im.decode();const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(im,0,0);return {w:c.width,h:c.height,data:ctx.getImageData(0,0,c.width,c.height).data};};
   const a=await draw('/assets/asil/speak.webp'),b=await draw('/assets/asil/speakClosed-v16.webp');
   let outside=0,inside=0,alpha=0;for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++){const i=(y*a.w+x)*4;if(a.data[i+3]!==b.data[i+3])alpha++;if(a.data[i]!==b.data[i]||a.data[i+1]!==b.data[i+1]||a.data[i+2]!==b.data[i+2]){if(x>=218&&x<294&&y>=174&&y<226)inside++;else outside++;}}
   return {w:a.w,h:a.h,w2:b.w,h2:b.h,outside,inside,alpha};
  });assert.deepEqual([v.w,v.h,v.w2,v.h2],[440,560,440,560]);assert.equal(v.outside,0);assert.equal(v.alpha,0);assert.ok(v.inside>500);return v;
 });
 for(const [w,h] of [[390,844],[360,640],[390,400]]){
   await close();await page.setViewport({width:w,height:h,isMobile:true,hasTouch:true,deviceScaleFactor:2});
   await check('layout '+w+'x'+h,async()=>{await open();try{await wait(()=>document.querySelector('#eon-asil img').complete&&document.querySelector('#eon-asil img').naturalWidth>0);}catch(e){throw Error('image load timed out '+await page.$eval('#eon-asil img',im=>JSON.stringify({src:im.src,complete:im.complete,width:im.naturalWidth})));}const q=await layout();assert.ok(q.stageHeight>=64&&q.stageBottom<=q.logTop+1,JSON.stringify(q));assert.ok(q.panelTop>=-1&&q.panelBottom<=q.height+1&&q.inputBottom<=q.panelBottom+1&&q.sendBottom<=q.panelBottom+1,JSON.stringify(q));assert.ok(q.logHeight>=40,JSON.stringify(q));return q;});
 }
 await close();await page.setViewport({width:390,height:844,isMobile:true,hasTouch:true,deviceScaleFactor:2});
 // Native TTS speech-cycle checks belong to the archived pre-M1 build; M1 checks run separately.
 await open();
 await check('ASCII pending payments use real local fixture',async()=>{const before=requests.length,r=await send('Bekleyen odemeler ne durumda');assert.match(r,/1 bekleyen ödeme/);assert.match(r,/1[.\s]?250/);assert.equal(requests.length,before);return {reply:r};});
 await check('text finance draft confirmation and persistence',async()=>{const before=await page.evaluate(()=>JSON.parse(localStorage.getItem('denge.v2')).tx.length);const r=await send('bugün ev market 300 lira ödedim');assert.match(r,/300/);assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('denge.v2')).tx.length),before);const saved=await send('onayla');assert.match(saved,/Kaydedildi/);const after=await page.evaluate(()=>JSON.parse(localStorage.getItem('denge.v2')).tx);assert.equal(after.length,before+1);assert.equal(after.at(-1).amount,300);return {before,after:after.length};});
 await check('natural local intent and follow-up in real browser',async()=>{const before=requests.length;const a=await send('Bu ay ne kadar gitti?');assert.match(a,/300/);const b=await send('Peki geçen ay?');assert.match(b,/Geçen ay.*gerçek gider kaydı görünmüyor/);assert.equal(requests.length,before);return {a,b};});
 await check('Claude previous month and same-year context on browser',async()=>{
  const before=requests.length;
  await page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('denge.v2'));const now=new Date(),d=(y,m)=>{const x=new Date(y,m,1);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-01';};s.tx.push({id:'claude-fixture-old-month',type:'gider',area:'ev',cat:'Market',amount:120,date:d(now.getFullYear(),now.getMonth()-1),note:'test'},{id:'claude-fixture-two-months',type:'gider',area:'ev',cat:'Market',amount:80,date:d(now.getFullYear(),now.getMonth()-2),note:'test'},{id:'claude-fixture-old-year',type:'gider',area:'ev',cat:'Market',amount:100,date:d(now.getFullYear()-1,now.getMonth()),note:'test'});localStorage.setItem('denge.v2',JSON.stringify(s));});
  const first=await send('Bu ay ne kadar gitti?');assert.match(first,/300/);
  const year=await send('Geçen yılın aynı ayıyla karşılaştır');assert.match(year,/gider.*300.*100.*200/);
  const month=await send('Bir önceki ay?');assert.match(month,/120/);
  const earlier=await send('Bir önceki ay?');assert.match(earlier,/80/);
  const roll=await send('Son 3 ayda ne kadar harcadım?');assert.match(roll,/500/);
  assert.equal(requests.length,before);return {first,year,month,earlier,roll};
 });
 await check('Aşil cannot delete saved movement',async()=>{const before=await page.evaluate(()=>localStorage.getItem('denge.v2'));const a=await send('son kaydı sil');assert.match(a,/Aşil üzerinden kayıt silmiyorum/);assert.equal(await page.evaluate(()=>localStorage.getItem('denge.v2')),before);return {a};});
 await check('text preferences survive closing and reloading',async()=>{const r=await send('Bundan sonra bana Kaptan diye hitap et');assert.match(r,/Kaptan/);console.log('BROWSER PREF before reload '+r);await close();await page.reload({waitUntil:'domcontentloaded'});await wait(()=>!!window.EonAsil);console.log('BROWSER PREF reloaded');await open();const greeting=await page.$eval(log+' p:first-child',e=>e.textContent);assert.match(greeting,/Kaptan/);return {greeting};});
 await check('no broken assets or browser exceptions',async()=>{assert.equal(errors.length,0,JSON.stringify(errors));assert.equal(failed.length,0,JSON.stringify(failed));return {errors,failed};});
 await close();
 console.log('BROWSER RESULT '+JSON.stringify({passed:outcomes.filter(x=>x.ok).length,total:outcomes.length,failures:outcomes.filter(x=>!x.ok).map(x=>x.name),mockSpeech:true,mockGroq:true,syntheticFinance:true}));
 assert.ok(outcomes.every(x=>x.ok),'Browser regression failed');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
