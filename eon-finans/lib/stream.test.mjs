import test from 'node:test';import assert from 'node:assert/strict';import {createChat,streamCleaner} from './chat.mjs';
const env={GROQ_API_KEY:'fake-key-for-test',ASIL_FREE_PLAN_CONFIRMED:'yes',ASIL_APP_PASSWORD:'test-password-123456',ASIL_PUBLIC_ORIGIN:'https://test.example',UPSTASH_REDIS_REST_URL:'https://test.upstash.io',UPSTASH_REDIS_REST_TOKEN:'fake'};
const sse=chunks=>new Response(new ReadableStream({start(c){const e=new TextEncoder();for(const x of chunks)c.enqueue(e.encode(x));c.close();}}),{status:200,headers:{'Content-Type':'text/event-stream'}});
const ev=o=>'data: '+JSON.stringify(o)+'\n\n';

test('v23.11 stream: parçalar sırayla iletilir, kota bir kez, Groq stream:true',async()=>{
 let evals=0,groqBody=null;const deltas=[];let started=0;
 const chat=createChat({env,fetcher:async(url,opt)=>{
  if(String(url).includes('upstash')){evals++;return new Response('{"result":1}');}
  groqBody=JSON.parse(opt.body);
  // parçalar ağ paketlerine rastgele bölünmüş gelir
  return sse([ev({choices:[{delta:{content:'Merhaba '}}]}).slice(0,20),ev({choices:[{delta:{content:'Merhaba '}}]}).slice(20)+ev({choices:[{delta:{content:'**Big'}}]}),
   ev({choices:[{delta:{content:'** Boss. '}}]}),ev({choices:[{delta:{content:'Nasılsın?'},finish_reason:'stop'}]}),ev({choices:[],x_groq:{usage:{prompt_tokens:500,completion_tokens:12}}}),'data: [DONE]\n\n']);
 }});
 const r=await chat.run({text:'merhaba nasılsın',history:[]},{onStart(){started++;},onDelta(d){deltas.push(d);}});
 assert.equal(r.status,200);assert.equal(r.body.reply,'Merhaba Big Boss. Nasılsın?');
 assert.equal(deltas.join(''),'Merhaba Big Boss. Nasılsın?');assert.ok(deltas.length>=3,'progressive');
 assert.equal(started,1);assert.equal(evals,1);assert.equal(groqBody.stream,true);
});

test('v23.11 stream: kota reddi akış başlamadan JSON 429 döner',async()=>{
 let started=0;
 const chat=createChat({env,clock:()=>Date.parse('2026-11-29T12:00:30Z'),fetcher:async url=>String(url).includes('upstash')?new Response('{"result":5}'):assert.fail('groq çağrılmamalı')});
 const r=await chat.run({text:'merhaba',history:[]},{onStart(){started++;},onDelta(){}});
 assert.equal(r.status,429);assert.equal(r.body.source,'redis');assert.equal(started,0);
});

test('v23.11 stream: akış yoksa (eski istemci) JSON cevap aynen çalışır',async()=>{
 const chat=createChat({env,fetcher:async(url,opt)=>String(url).includes('upstash')?new Response('{"result":1}'):(assert.equal(JSON.parse(opt.body).stream,false),new Response(JSON.stringify({choices:[{message:{content:'Tamam.'}}]})))});
 const r=await chat.run({text:'merhaba',history:[]});assert.equal(r.status,200);assert.equal(r.body.reply,'Tamam.');
});

test('v23.11 streamCleaner: yarım işaretler beklenir, 900 karakter sınırı',()=>{
 const c=streamCleaner();let out='';for(const p of ['A **ka','lın** ','metin <thi','nk>gizli</think>son.'])out+=c.push(p);
 assert.equal(out,'A kalın metin son.');
 const l=streamCleaner(10);assert.equal(l.push('0123456789ABC'),'0123456789');assert.equal(l.push('DEF'),'');
});

test('v23.12 derin arama: browser_search açılır, akışsız, kota rezervi arama payı kadar büyük',async()=>{
 let groqBody=null,units=[];const deltas=[];let started=0;
 const chat=createChat({env,clock:()=>Date.parse('2026-11-29T12:00:00Z'),fetcher:async(url,opt)=>{
  if(String(url).includes('upstash')){units.push(JSON.parse(opt.body).at(-1));return new Response('{"result":1}');}
  groqBody=JSON.parse(opt.body);
  return new Response(JSON.stringify({choices:[{message:{content:'AA\'ya göre dolar bugün 42 lira.'},finish_reason:'stop'}],usage:{prompt_tokens:3100,completion_tokens:80}}));
 }});
 const r=await chat.run({text:'bugün İstanbul hava durumu nasıl',history:[],search:true},{onStart(){started++;},onDelta(d){deltas.push(d);}});
 assert.equal(r.status,200);assert.match(r.body.reply,/AA'ya göre/);
 assert.deepEqual(groqBody.tools,[{type:'browser_search'}]);assert.equal(groqBody.tool_choice,'required');assert.equal(groqBody.stream,false);
 assert.match(groqBody.messages[0].content,/Bugünün tarihi 2026-11-29/);
 assert.equal(started,0);assert.equal(deltas.length,0);
 const normal=createChat({env,fetcher:async(url,opt)=>{if(String(url).includes('upstash')){units.push(JSON.parse(opt.body).at(-1));return new Response('{"result":1}');}const b=JSON.parse(opt.body);assert.equal(b.tools,undefined);return new Response(JSON.stringify({choices:[{message:{content:'Tamam.'}}]}));}});
 await normal.run({text:'bugün İstanbul hava durumu nasıl',history:[]});
 assert.ok(Number(units[0])-Number(units[1])>=4000,'arama rezervi: '+units.join(','));
});
