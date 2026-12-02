/* Aşil M1 cache management. Keep original verified voice and pinned model unchanged. */
(function(root){
'use strict';
const MODULE_CACHE='asil-finance-m1-1722-a45812d8',MODEL_CACHE='asil-supertonic-3-v1';
const MODEL='https://huggingface.co/supertone-oss-archive/supertonic-3/resolve/aafc6e32416a594460b32413efc49d7fe4ce6d46';
const BUNDLE_HASH='3e139043146af0a94ac902593bb93bb1b7063aa01ff0930997bc330ba452f05c', ZIP_HASH='a45812d83db4b656f44b7ec2c8e2413afe8b7fde1e5a1f143e14c4d50094d1ec';
const PATHS=Object.freeze(['onnx/tts.json','onnx/unicode_indexer.json','onnx/duration_predictor.onnx','onnx/text_encoder.onnx','onnx/vector_estimator.onnx','onnx/vocoder.onnx',...['M1','M2','M3','M4','M5'].map(x=>'voice_styles/'+x+'.json')]);
const CURRENT=new Set(PATHS.map(p=>MODEL+'/'+p));
function obsolete(url){
 if(CURRENT.has(url))return false;
 const m=/^https:\/\/huggingface\.co\/(?:Supertone|supertone-oss-archive)\/supertonic-3\/resolve\/(?:main|[a-f0-9]{40})\/(.+)$/.exec(url);
 return !!(m&&PATHS.includes(m[1]));
}
async function sha(raw,crypto=root.crypto){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),n=>n.toString(16).padStart(2,'0')).join('');}
function create({cacheStorage=root.caches,fetcher=(...a)=>root.fetch(...a),origin=root.location?.origin,crypto=root.crypto}={}){
 let manifestPromise=null;
 const address=p=>new URL('/asil-m1-engine/'+p,origin).href;
 async function manifest(){
  if(!manifestPromise)manifestPromise=(async()=>{const r=await fetcher('/assets/asil/m1-module-hashes.json?v=23.6',{credentials:'same-origin'});if(!r.ok)throw Error('M1 doğrulama listesi bulunamadı.');const j=await r.json();if(j.bundle!==BUNDLE_HASH||Object.keys(j.modules||{}).length!==10||Object.values(j.modules).some(h=>!/^[a-f0-9]{64}$/.test(h)))throw Error('M1 doğrulama listesi geçersiz.');return j.modules;})().catch(e=>{manifestPromise=null;throw e;});
  return manifestPromise;
 }
 async function verified(paths){
  if(!(await cacheStorage.keys()).includes(MODULE_CACHE))return false;
  const c=await cacheStorage.open(MODULE_CACHE),marker=await c.match(address('verified'));
  if(!marker||![BUNDLE_HASH,ZIP_HASH].includes(await marker.text()))return false;
  const hashes=await manifest();
  if(paths.length!==10||paths.some(p=>!hashes[p.slice(4)]))return false;
  for(const p of paths){const r=await c.match(address(p));if(!r||!r.ok||await sha(await r.arrayBuffer(),crypto)!==hashes[p.slice(4)])return false;}
  return true;
 }
 async function modelStatus(){
  try{
   if(!(await cacheStorage.keys()).includes(MODEL_CACHE))return {cached:0,total:PATHS.length,complete:false};
   const c=await cacheStorage.open(MODEL_CACHE);let cached=0;
   for(const url of CURRENT){const r=await c.match(url);if(r?.ok&&r.type!=='opaque')cached++;}
   return {cached,total:PATHS.length,complete:cached===PATHS.length};
  }catch{return {cached:0,total:PATHS.length,complete:false,unavailable:true};}
 }
 async function cleanupAfterWarmup(){
  // Only invoked after the current M1 engine successfully prepares. Recheck all active model URLs.
  try{const state=await modelStatus();if(!state.complete)return {removed:0,skipped:true};
   const c=await cacheStorage.open(MODEL_CACHE);let removed=0;
   for(const request of await c.keys())if(obsolete(request.url)&&await c.delete(request))removed++;
   return {removed,skipped:false};
  }catch{return {removed:0,skipped:true};}
 }
 return Object.freeze({verified,modelStatus,cleanupAfterWarmup});
}
Object.defineProperty(root,'ASILM1Cache',{value:Object.freeze({MODULE_CACHE,MODEL_CACHE,MODEL,BUNDLE_HASH,ZIP_HASH,PATHS,obsolete,create}),writable:false,configurable:false});
})(globalThis);
