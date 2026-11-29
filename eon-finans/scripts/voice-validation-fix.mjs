import fs from 'node:fs';import assert from 'node:assert/strict';
function change(file,edits){let s=fs.readFileSync(file,'utf8');for(const [a,b] of edits){assert.equal(s.split(a).length,2,'anchor '+a.slice(0,100));s=s.replace(a,()=>b);}fs.writeFileSync(file,s);}
change('public/assets/app.js',[
 ["if(fromVoice&&!flow.accept(text)){resetVoiceTurn();flow.move('idle');queueListen(ASILVoiceFlow.ECHO_GUARD_MS);return;}","if(fromVoice&&!flow.accept(text)){resetVoiceTurn();if(recognizer)flow.move('listening');else{flow.move('idle');queueListen(ASILVoiceFlow.ECHO_GUARD_MS);}return;}"],
 ["}else queueListen(ASILVoiceFlow.ECHO_GUARD_MS);\n    }\n    function resumeVoice(){if(canListen()&&!busy&&!recognizer&&!utterance)queueListen();}","}else resumeVoice();\n    }\n    function resumeVoice(){const resume=()=>{if(canListen()&&!busy&&!submitting&&!recognizer&&!utterance)queueListen(ASILVoiceFlow.ECHO_GUARD_MS);};if(micClosing)micClosing.then(ok=>{if(ok)resume();});else resume();}"]
]);
change('scripts/regression-voice.mjs',[
 ["await result('market 500');","await result('Bugün ev market 500 lira harcadım');"],
 ["assert.equal(await page.$eval('#eon-asil',e=>e.dataset.pose),'writeMotion','draft holds desk until approval');","const draftReply=await page.$$eval('.voice-assistant',e=>e.at(-1)?.textContent);console.log('VOICE DRAFT',draftReply);assert.match(draftReply,/Kaydedeyim mi/);assert.equal(await page.$eval('#eon-asil',e=>e.dataset.pose),'writeMotion','draft holds desk until approval');"],
 ["assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('denge.v2')).tx.length),1);","const saved=await page.evaluate(()=>({ledger:JSON.parse(localStorage.getItem('denge.v2')||'{\"tx\":[]}'),reply:[...document.querySelectorAll('.voice-assistant')].at(-1)?.textContent}));console.log('VOICE APPROVAL',saved.reply);assert.equal(saved.ledger.tx.length,1);assert.equal(saved.ledger.tx[0].amount,500);"],
 ["assert.equal(await count(),3);assert.equal(await state(),'idle');assert.equal(await page.evaluate(()=>liveMic),0);","assert.equal(await count(),3);assert.equal(await state(),'idle');await page.waitForFunction(()=>liveMic===0);"]
]);
console.log('VOICE FOLLOWUP: explicit area fixture, duplicate rearm, resume after mic shutdown');
