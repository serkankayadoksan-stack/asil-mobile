import fs from 'node:fs';
const path='scripts/regression-voice.mjs';
let s=fs.readFileSync(path,'utf8');
const old="await sleep(1200);assert.equal(await count(),0,'no early reply in silence');";
const next="await sleep(600);assert.equal(await count(),0,'no early reply in silence');";
if(s.includes(old)){if(s.split(old).length!==2)throw Error('unexpected number of timing assertions');s=s.replace(old,next);fs.writeFileSync(path,s);}
else if(!s.includes(next))throw Error('voice timing assertion not found');
console.log('VOICE TEST: early-silence assertion at 600ms for 1000ms gate; other checks retained');
