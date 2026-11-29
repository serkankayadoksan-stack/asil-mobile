import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import assert from 'node:assert/strict';import puppeteer from 'puppeteer-core';import chromium from '@sparticuz/chromium';
const root=path.resolve('public');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://127.0.0.1'),p=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);return res.end();}res.setHeader('Content-Type',{'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json'}[path.extname(p)]||'application/octet-stream');res.end(fs.readFileSync(p));});
await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true});const page=await browser.newPage();await page.setViewport({width:390,height:844});
 await page.goto('http://127.0.0.1:'+server.address().port+'/',{waitUntil:'networkidle0'});
 const result=await page.evaluate(async()=>{
  const P=ASILM1Cache,manager=P.create();const model=await caches.open(P.MODEL_CACHE);
  const old='https://huggingface.co/Supertone/supertonic-3/resolve/main/onnx/vocoder.onnx',unrelated='https://example.invalid/keep',current=P.PATHS.map(p=>P.MODEL+'/'+p);
  await model.put(old,new Response('old'));await model.put(unrelated,new Response('keep'));
  const extra=await caches.open('unrelated-cache');await extra.put('/keep',new Response('keep'));
  const before=await manager.cleanupAfterWarmup();if(!before.skipped||!await model.match(old))throw Error('cleanup before current model ready');
  // Small synthetic model responses: test cache policy without downloading 400 MB or pretending synthesis works.
  for(const u of current)await model.put(u,new Response('fixture'));
  const status=await manager.modelStatus();if(!status.complete)throw Error('all current files must exist');
  const cleanup=await manager.cleanupAfterWarmup();if(cleanup.removed!==1||await model.match(old)||!await model.match(unrelated)||!await extra.match('/keep'))throw Error('cleanup scope');
  for(const u of current)if(!await model.match(u))throw Error('deleted active model');
  const pkg=await (await fetch('/assets/asil/m1-runtime-1722.json')).json(),c=await caches.open(P.MODULE_CACHE),addr=p=>new URL('/asil-m1-engine/'+p,location.origin).href,paths=Object.keys(pkg).map(p=>'src/'+p);
  for(const p of paths)await c.put(addr(p),new Response(pkg[p.slice(4)]));await c.put(addr('verified'),new Response(P.BUNDLE_HASH));
  if(!await manager.verified(paths))throw Error('valid modules not accepted');
  const f=paths[0];await c.put(addr(f),new Response('tampered'));if(await manager.verified(paths))throw Error('tampered module accepted');
  await c.put(addr(f),new Response(pkg[f.slice(4)]));if(!await manager.verified(paths))throw Error('repaired module rejected');
  await c.delete(addr(f));if(await manager.verified(paths))throw Error('missing module accepted');
  for(const u of current)if(!await model.match(u))throw Error('module repair touched model cache');
  return {status,cleanup};
 });
 assert.equal(result.status.cached,11);assert.equal(result.cleanup.removed,1);
 console.log('V23.6 CACHE BROWSER PASS: scoped stale model removal only after full current cache, current model preserved, unrelated caches preserved, module SHA-256 missing/tampered/repaired cases');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}
