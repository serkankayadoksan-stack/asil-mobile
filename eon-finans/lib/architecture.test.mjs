import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
test('external canonical sources are syntax-valid and cached offline',()=>{
 const html=fs.readFileSync('public/index.html','utf8'),sw=fs.readFileSync('public/sw.js','utf8');
 assert.equal([...html.matchAll(/<style\b[^>]*>/gi)].length,0);
 for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))assert.ok(/\bsrc\s*=/.test(m[1]),'no inline app script');
 const paths=[...html.matchAll(/(?:src|href)="\.\/(assets\/[^"?]+\.(?:js|css)(?:\?[^"]*)?)"/g)].map(m=>m[1]);
 assert.ok(paths.some(p=>p.startsWith('assets/app.js?')));assert.ok(paths.some(p=>p.startsWith('assets/app.css?')));
 for(const p of paths){const file='public/'+p.split('?')[0];assert.ok(fs.existsSync(file),file);assert.ok(sw.includes("'"+p+"'"),'offline cache '+p);if(file.endsWith('.js'))new vm.Script(fs.readFileSync(file,'utf8'),{filename:file});}
 new vm.Script(sw,{filename:'public/sw.js'});
 assert.ok(html.indexOf('assets/asil/privacy.js')<html.indexOf('assets/app.js'));assert.ok(html.indexOf('assets/asil/consent.js')<html.indexOf('assets/app.js'));
});
test('no build-time source patches remain',()=>{const files=fs.readdirSync('scripts');assert.ok(!files.some(x=>/^v\d+-step|^upgrade\.mjs$/.test(x)));const config=JSON.parse(fs.readFileSync('vercel.json','utf8'));assert.ok(!/v\d+-step|upgrade\.mjs/.test(config.buildCommand));});
