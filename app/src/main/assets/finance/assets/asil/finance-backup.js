/* AŞİL v23.5 — local-only finance mirror. No network, no preference or audio data. */
(function(root){
'use strict';
const KEY='denge.v2', ERASE='denge.backup.erase.v1', DB='eon-finance-backup-v1', TABLE='snapshots', VERSION=1;
const KEYS=['tx','bills','plans','cfgs'];
const empty=()=>({tx:[],bills:[],plans:[],cfgs:[]});
const count=d=>d.tx.length+d.bills.length+d.plans.length;
const numeric=v=>(typeof v==='number'||typeof v==='string'&&v.trim()!=='')&&Number.isFinite(Number(v));
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v;
function parse(raw){
 if(typeof raw!=='string')return null;
 try{
  const x=JSON.parse(raw);if(!x||typeof x!=='object'||Array.isArray(x)||!Array.isArray(x.tx))return null;
  const d={};for(const k of KEYS){if(x[k]!==undefined&&!Array.isArray(x[k]))return null;d[k]=x[k]||[];const seen=new Set();for(const row of d[k]){
   if(!row||typeof row!=='object'||Array.isArray(row)||typeof row.id!=='string'||!row.id||seen.has(row.id))return null;seen.add(row.id);
   if(k==='tx'&&(!['gelir','gider'].includes(row.type)||!date(row.date)||!numeric(row.amount)||+row.amount<=0))return null;
   if(k==='bills'&&(typeof row.name!=='string'||!row.name.trim()||row.amount!=null&&(!numeric(row.amount)||+row.amount<0)||row.paid!=null&&(typeof row.paid!=='object'||Array.isArray(row.paid))))return null;
   if(k==='plans'&&(!date(row.date)||!numeric(row.amount)||+row.amount<=0||typeof row.title!=='string'||!row.title.trim()))return null;
  }}
  return d;
 }catch{return null;}
}
function dayKey(ms){const d=new Date(ms);return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
function cutoff(ms){const d=new Date(ms);d.setDate(d.getDate()-6);return dayKey(d.getTime());}
async function digest(raw,crypto=root.crypto){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));return Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');}
async function valid(r,crypto=root.crypto){return !!(r&&r.version===VERSION&&Number.isFinite(r.at)&&parse(r.raw)&&typeof r.hash==='string'&&r.hash===await digest(r.raw,crypto));}
function create({storage=root.localStorage,idb=root.indexedDB,crypto=root.crypto,now=()=>Date.now(),onStatus=()=>{},timeout=3000}={}){
 let connection=null,opening=null,queue=Promise.resolve(),state={kind:'waiting',at:null,days:0};
 const status=(kind,at=null,days=0)=>{state={kind,at,days};try{onStatus({...state});}catch{}return {...state};};
 const primary=()=>storage.getItem(KEY);
 function open(){
  if(connection)return Promise.resolve(connection);if(opening)return opening;
  opening=new Promise((resolve,reject)=>{if(!idb)return reject(Error('unavailable'));let done=false;
   const fail=()=>{if(done)return;done=true;clearTimeout(timer);reject(Error('indexeddb_unavailable'));};
   const timer=setTimeout(fail,timeout);let req;try{req=idb.open(DB,1);}catch{return fail();}
   req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(TABLE))req.result.createObjectStore(TABLE,{keyPath:'key'});};
   req.onerror=fail;req.onblocked=fail;req.onsuccess=()=>{if(done){req.result.close();return;}done=true;clearTimeout(timer);connection=req.result;connection.onversionchange=()=>{connection.close();connection=null;};resolve(connection);};
  }).finally(()=>{opening=null;});return opening;
 }
 async function transact(mode,fn){const db=await open();return new Promise((resolve,reject)=>{
  let result,tx,timer;try{tx=db.transaction(TABLE,mode);const store=tx.objectStore(TABLE);timer=setTimeout(()=>{try{tx.abort();}catch{}reject(Error('indexeddb_timeout'));},timeout);tx.oncomplete=()=>{clearTimeout(timer);resolve(result);};tx.onabort=tx.onerror=()=>{clearTimeout(timer);reject(Error('indexeddb_transaction'));};fn(store,v=>{result=v;},tx);}catch(e){clearTimeout(timer);reject(e);}
 });}
 function read(key){return transact('readonly',(s,set)=>{const r=s.get(key);r.onsuccess=()=>set(r.result);});}
 function rows(){return transact('readonly',(s,set)=>{const r=s.getAll();r.onsuccess=()=>set(r.result);});}
 async function putCurrent(raw){
  const d=parse(raw);if(!d)throw Error('invalid_primary');
  const hash=await digest(raw,crypto),at=now(),day=dayKey(at),min=cutoff(at);
  return transact('readwrite',(s,set,tx)=>{
   const read=s.getAll();read.onsuccess=()=>{try{
    // Re-read the synchronous source inside the serialized IDB transaction: stale queued writes cannot win.
    if(primary()!==raw){set({skipped:true});return;}
    const erase=storage.getItem(ERASE);
    if(erase==='pending'&&count(d)>0){set({blocked:true});return;}
    const purge=erase==='done'||erase==='pending';
    const record={version:VERSION,at,raw,hash};
    if(purge)s.clear();
    const old=purge?[]:read.result;
    const daily=old.filter(r=>r.key.startsWith('day:')&&r.key.slice(4)>=min&&r.key.slice(4)<=day);
    for(const r of old)if(r.key.startsWith('day:')&&(r.key.slice(4)<min||r.key.slice(4)>day))s.delete(r.key);
    s.put({...record,key:'latest'});s.put({...record,key:'day:'+day});
    set({at,days:new Set([...daily.map(r=>r.key),'day:'+day]).size,purge,erase});
   }catch{tx.abort();}};
  });
 }
 function sync(raw){queue=queue.catch(()=>{}).then(async()=>{
  try{if(!parse(raw))return status('invalid');if(primary()!==raw)return {...state};
   const r=await putCurrent(raw);if(r.skipped)return {...state};if(r.blocked)return status('erase_pending');
   if(r.purge&&primary()===raw&&storage.getItem(ERASE)===r.erase)storage.removeItem(ERASE);
   return status('ready',r.at,r.days);
  }catch{return status('unavailable');}
 });return queue;}
 async function start(){
  let raw;try{raw=primary();}catch{return {kind:'blocked',reason:'storage',data:null,status:status('unavailable')};}
  const d=parse(raw);
  if(d){await sync(raw);return {kind:'primary',data:d,status:{...state}};}
  try{
   const marker=storage.getItem(ERASE),latest=await read('latest');
   if(primary()!==raw){const current=parse(primary());if(current){await sync(primary());return {kind:'primary',data:current,status:{...state}};}return {kind:'blocked',reason:'changed',data:null,status:status('invalid')};}
   if(marker||storage.getItem(ERASE))return {kind:'blocked',reason:'erase_pending',data:null,status:status('erase_pending')};
   if(await valid(latest,crypto)){
    // Preserve the damaged original locally, but never use it as a restore source.
    if(raw!==null)await transact('readwrite',(s,set)=>{s.put({key:'quarantine',raw,at:now()});set(true);});
    if(primary()!==raw||storage.getItem(ERASE))return {kind:'blocked',reason:'changed',data:null,status:status('invalid')};
    storage.setItem(KEY,latest.raw);
    await sync(latest.raw);return {kind:'recovered',data:parse(latest.raw),status:{...state}};
   }
   if(latest||raw!==null)return {kind:'blocked',reason:'no_verified_copy',data:null,status:status('invalid')};
   return {kind:'fresh',data:empty(),status:status('empty')};
  }catch{return {kind:'blocked',reason:'backup_unavailable',data:null,status:status('unavailable')};}
 }
 async function history(){
  await queue.catch(()=>{});const all=await rows(),min=cutoff(now()),today=dayKey(now()),out=[];
  for(const r of all.filter(r=>r.key.startsWith('day:')&&r.key.slice(4)>=min&&r.key.slice(4)<=today).sort((a,b)=>b.key.localeCompare(a.key)))if(await valid(r,crypto))out.push({day:r.key.slice(4),at:r.at,count:count(parse(r.raw))});
  return out;
 }
 async function historical(day){if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||day<cutoff(now())||day>dayKey(now())||storage.getItem(ERASE))return null;await queue.catch(()=>{});const r=await read('day:'+day);return await valid(r,crypto)?parse(r.raw):null;}
 async function persistence(request=false){try{const s=root.navigator?.storage;if(!s)return 'unsupported';if(await s.persisted?.())return 'granted';return request&&s.persist?await s.persist()?'granted':'denied':'not_granted';}catch{return 'unsupported';}}
 return Object.freeze({start,sync,history,historical,persistence,status:()=>({...state})});
}
Object.defineProperty(root,'ASILBackup',{value:Object.freeze({KEY,ERASE,DB,TABLE,parse,empty,count,dayKey,cutoff,digest,valid,create}),writable:false,configurable:false});
})(globalThis);
