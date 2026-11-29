import fs from 'node:fs';import assert from 'node:assert/strict';import crypto from 'node:crypto';
const baseline=JSON.parse(fs.readFileSync('tests/migration-baseline.json','utf8')),deltas=JSON.parse(fs.readFileSync('tests/migration-deltas.json','utf8'));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function original(path){let data=fs.readFileSync(path);for(const d of deltas.filter(d=>d.path===path)){const s=data.toString('utf8');assert.equal(s.split(d.after).length,2,'intentional delta '+path);data=Buffer.from(s.replace(d.after,()=>d.before));}return data;}
let html=original('public/index.html').toString('utf8');
for(const {tag,open,close,path} of baseline.transforms){assert.equal(html.split(tag).length,2,path);html=html.replace(tag,()=>open+original(path).toString('utf8')+close);}
assert.equal(hash(html),baseline.htmlSha256,'original HTML including all JS/CSS must reconstruct byte-for-byte after reversing explicit fixes');
for(const {path,sha256,size} of baseline.unchanged){const b=original(path);assert.equal(b.length,size,path);assert.equal(hash(b),sha256,path);}
console.log('V23 MIGRATION PASS: exact original reconstruction + '+baseline.unchanged.length+' verified files after reversing '+deltas.length+' explicitly documented fixes');
