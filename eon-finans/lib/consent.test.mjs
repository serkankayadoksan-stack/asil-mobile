import test from 'node:test';import assert from 'node:assert/strict';import './consent.js';
const P=globalThis.ASILConsent;
function store(raw=null){return {raw,getItem(k){assert.equal(k,P.KEY);return this.raw},setItem(k,v){assert.equal(k,P.KEY);this.raw=v}}}
test('default unknown',()=>assert.equal(P.state(store()),'unknown'));
for(const raw of ['bad','[]','null','{"asilCloudConsent":true}','{"asilCloudConsent":{"version":0,"choice":"granted"}}','{"asilCloudConsent":{"version":1,"choice":"yes"}}'])test('malformed or old consent denied '+raw,()=>assert.equal(P.state(store(raw)),'unknown'));
test('grant and deny preserve existing preferences',()=>{const s=store('{"examplesHidden":true,"acc":{"wk":false},"lastVoiceRecord":{"id":"test"}}');assert.ok(P.set(s,'granted'));assert.equal(P.state(s),'granted');assert.ok(P.set(s,'denied'));assert.deepEqual(JSON.parse(s.raw),{examplesHidden:true,acc:{wk:false},lastVoiceRecord:{id:'test'},asilCloudConsent:{version:1,choice:'denied'}})});
test('stale preference writers cannot restore revoked grant',()=>{const s=store();P.set(s,'granted');const stale=JSON.parse(s.raw);P.set(s,'denied');const next=P.merge(s,{...stale,examplesHidden:true});assert.equal(next.asilCloudConsent.choice,'denied');assert.equal(next.examplesHidden,true);s.raw=null;assert.ok(!Object.hasOwn(P.merge(s,stale),'asilCloudConsent'))});
test('write failure never grants',()=>{const s=store();s.setItem=()=>{throw Error('quota')};assert.equal(P.set(s,'granted'),false);assert.equal(P.state(s),'unknown')});
test('invalid preferences not overwritten',()=>{const s=store('bad');assert.equal(P.set(s,'granted'),false);assert.equal(s.raw,'bad')});
test('invalid choice not stored',()=>{const s=store();assert.equal(P.set(s,true),false);assert.equal(s.raw,null)});
