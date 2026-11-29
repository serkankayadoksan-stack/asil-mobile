import {chat,auth,respond} from '../lib/http.mjs';
import {publicOrigin} from '../lib/origin.mjs';
export default async function handler(req,res){if(!auth(req,res))return;if(req.method!=='POST')return respond(res,405,{error:'method'});const origin=publicOrigin();if(!origin||req.headers.origin!==origin||!String(req.headers['content-type']).startsWith('application/json')){console.warn('asil_origin_rejected');return respond(res,403,{error:'origin'});}let body=req.body;try{if(typeof body==='string')body=JSON.parse(body);if(!body||Buffer.byteLength(JSON.stringify(body))>8192)return respond(res,413,{error:'size'});}catch{return respond(res,400,{error:'json'});}// v23.11: istemci {stream:true} + Accept: application/x-ndjson gönderirse cevap satır satır akar:
// {"d":"parça"} … {"done":true,"reply":"kesin metin"}  |  akış sırasında hata: {"error":"…"}
const wantsStream=body.stream===true&&String(req.headers.accept||'').includes('application/x-ndjson');
if(!wantsStream){const r=await chat.run(body);console.log('asil_chat_result',r.status,r.body.error||'ok');return respond(res,r.status,r.body);}
let started=false;
const r=await chat.run(body,{onStart(){started=true;res.statusCode=200;res.setHeader('Content-Type','application/x-ndjson; charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Accel-Buffering','no');res.flushHeaders?.();},onDelta(d){res.write(JSON.stringify({d})+'\n');}});
console.log('asil_chat_result',r.status,r.body.error||'ok','stream');
if(!started)return respond(res,r.status,r.body);
res.write(JSON.stringify(r.status===200?{done:true,reply:r.body.reply}:{error:r.body.error||'upstream'})+'\n');res.end();}
