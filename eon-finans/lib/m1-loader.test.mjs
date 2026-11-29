import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {pathToFileURL} from 'node:url';import '../public/assets/asil/m1-cache.js';
test('original M1 loader reads cached files without network and fetches only missing file',async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'asil-m1-test-'));try{
  const pkg=JSON.parse(fs.readFileSync('public/assets/asil/m1-runtime-1722.json','utf8'));
  for(const [p,s] of Object.entries(pkg)){const f=path.join(dir,p);fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,s);}
  const {indir}=await import(pathToFileURL(path.join(dir,'supertonic/yukleyici.mjs')).href);
  const urls=ASILM1Cache.PATHS.map(p=>ASILM1Cache.MODEL+'/'+p),data=new Map(urls.map(u=>[u,new Response('fixture:'+u)])),requests=[];
  const cache={match:async u=>data.get(u)?.clone(),put:async(u,r)=>{data.set(u,r.clone())}};
  const fetchImpl=async u=>{requests.push(u);return new Response('fixture:'+u)};
  for(const url of urls){const result=await indir(url,{onbellek:cache,fetchImpl});assert.equal(new TextDecoder().decode(result),'fixture:'+url);}
  assert.deepEqual(requests,[]);
  const missing=urls[2];data.delete(missing);for(const url of urls)await indir(url,{onbellek:cache,fetchImpl});assert.deepEqual(requests,[missing]);
  for(const url of urls)await indir(url,{onbellek:cache,fetchImpl});assert.deepEqual(requests,[missing]);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
