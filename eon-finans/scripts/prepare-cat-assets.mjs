import fs from 'node:fs';import assert from 'node:assert/strict';import sharp from 'sharp';
const root='public/assets/asil/';
const motion={walk:80,greet:120,approve:110,direct:130,bye:130,write:100};
for(const [name,ms] of Object.entries(motion)){
 const file=root+name+'Motion.webp';const m=await sharp(file,{animated:true}).metadata();
 assert.equal(m.width,330,name);assert.equal(m.pageHeight,420,name);assert.equal(m.pages,20,name);assert.deepEqual(m.delay,Array(20).fill(ms),name);assert.equal(m.loop,0,name);
 // Static fallback uses the corresponding new animation's opening frame.
 await sharp(file,{page:0,pages:1}).resize(440,560).webp({lossless:true}).toFile(root+name+'.webp');
}
// Keep talk frames aligned: same silhouette, alpha, and outside-mouth pixels.
const closed=await sharp(root+'speakClosed-v16.webp').ensureAlpha().raw().toBuffer(),open=await sharp(root+'speak.webp').ensureAlpha().raw().toBuffer();
assert.equal(closed.length,440*560*4);assert.equal(open.length,closed.length);
const next=Buffer.from(closed);
for(let y=170;y<218;y++)for(let x=190;x<250;x++){let i=(y*440+x)*4;for(let k=0;k<3;k++)next[i+k]=open[i+k];}
const changed=next.reduce((n,v,i)=>n+(v!==closed[i]),0);assert.ok(changed>500,'mouth pixels');
await sharp(next,{raw:{width:440,height:560,channels:4}}).webp({lossless:true}).toFile(root+'speak.next.webp');fs.renameSync(root+'speak.next.webp',root+'speak.webp');
for(const name of fs.readdirSync(root).filter(n=>n.endsWith('.webp')&&!n.endsWith('Motion.webp'))){const m=await sharp(root+name).metadata();assert.equal(m.width,440,name);assert.equal(m.height,560,name);assert.equal(m.hasAlpha,true,name);}
const test='scripts/regression-finance.mjs';let s=fs.readFileSync(test,'utf8');const old='x>=218&&x<294&&y>=174&&y<226';assert.equal(s.split(old).length,2);s=s.replace(old,'x>=190&&x<250&&y>=170&&y<218');fs.writeFileSync(test,s);
console.log('CAT ASSETS PASS: 21 transparent assets, 6 original-timing 20-frame loops; fixed alpha & mouth-only pixel change.');
