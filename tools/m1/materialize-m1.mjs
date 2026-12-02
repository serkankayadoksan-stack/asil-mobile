import fs from 'node:fs';import zlib from 'node:zlib';import crypto from 'node:crypto';import assert from 'node:assert/strict';
const gz=Buffer.concat(Array.from({length:8},(_,i)=>fs.readFileSync('tools/m1/package/'+i+'.bin')));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
assert.equal(hash(gz),'de4a0769fc5f51695f4300e1426c7f8c1cb6e055780bd7216fd6df80e8b8bcc5','M1 package transfer integrity');
const json=zlib.gunzipSync(gz);const bundle=hash(json);assert.equal(bundle,'3e139043146af0a94ac902593bb93bb1b7063aa01ff0930997bc330ba452f05c','M1 runtime integrity');
const modules=JSON.parse(json);assert.equal(Object.keys(modules).length,10);
fs.mkdirSync('app/src/main/assets/site/assets/asil',{recursive:true});fs.writeFileSync('app/src/main/assets/site/assets/asil/m1-runtime-1722.json',json);
fs.writeFileSync('app/src/main/assets/site/assets/asil/m1-module-hashes.json',JSON.stringify({bundle,modules:Object.fromEntries(Object.entries(modules).map(([p,s])=>[p,hash(s)]))}));
console.log('M1 ASSETS PASS: original bundle identical, 10 per-module SHA-256 hashes; no application source modified');
