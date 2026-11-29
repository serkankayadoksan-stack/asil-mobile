import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import assert from 'node:assert/strict';import puppeteer from 'puppeteer-core';import chromium from '@sparticuz/chromium';
const root=path.resolve('public');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1'),p=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end();}res.setHeader('Content-Type',{'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json'}[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});const page=await browser.newPage();await page.setViewport({width:390,height:844});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'networkidle0'});
 await page.evaluate(async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready;});
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller,{timeout:20000});
 const cached=await page.evaluate(async()=>{const urls=[...document.querySelectorAll('link[rel=stylesheet],script[src]')].map(e=>e.href||e.src).filter(u=>u.startsWith(location.origin+'/assets/'));return Promise.all(urls.map(async u=>({url:new URL(u).pathname,ok:!!await caches.match(u)})));});
 assert.ok(cached.length>=8);assert.ok(cached.every(x=>x.ok),JSON.stringify(cached));
 await page.setOfflineMode(true);await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>!!window.EonAsil&&!document.querySelector('.app-intro'),{timeout:15000});
 assert.ok(await page.evaluate(()=>[...document.styleSheets].some(s=>s.href?.includes('/assets/app.css'))));assert.deepEqual(errors,[]);
 console.log('OFFLINE BROWSER PASS: all external app assets precached and app reload works offline');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
