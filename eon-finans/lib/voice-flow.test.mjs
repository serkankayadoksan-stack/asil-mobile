import test from 'node:test';import assert from 'node:assert/strict';import '../public/assets/asil/voice-flow.js';
const P=ASILVoiceFlow;
test('normal state sequence and no listening during sending or speech',()=>{const f=P.create();assert.equal(f.phase(),'idle');for(const p of ['listening','finishing','sending','speaking'])assert.ok(f.move(p));assert.equal(f.canListen(),false);assert.equal(f.move('listening'),false);assert.ok(f.move('idle'));assert.ok(f.canListen());});
test('state forbids new speech in active recognition',()=>{const f=P.create();f.move('listening');assert.equal(f.move('speaking'),false);f.move('sending');assert.equal(f.move('listening'),false);});
test('generation invalidated by pause or close',()=>{const f=P.create();const g=f.generation();f.move('sending');assert.ok(f.valid(g));f.reset();assert.equal(f.valid(g),false);assert.equal(f.phase(),'idle');});
test('same normalized voice turn suppressed only inside two seconds',()=>{let n=0;const f=P.create({now:()=>n});assert.ok(f.accept(' Market  500. '));n=1999;assert.equal(f.accept('market 500'),false);n=2000;assert.ok(f.accept('market 500'));assert.ok(f.accept('evet'));assert.equal(f.accept('EVET!'),false);assert.ok(f.accept('hayır'));});
test('timings explicit',()=>{assert.equal(P.SILENCE_MS,1600);assert.equal(P.DUPLICATE_MS,2000);assert.ok(P.ECHO_GUARD_MS>=300);});
