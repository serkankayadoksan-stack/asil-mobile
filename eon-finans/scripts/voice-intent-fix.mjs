import fs from 'node:fs';import assert from 'node:assert/strict';
const file='public/assets/app.js';let s=fs.readFileSync(file,'utf8');
function rep(a,b){assert.equal(s.split(a).length,2,'anchor '+a.slice(0,100));s=s.replace(a,()=>b);}
rep("const localRoute=asilFinancePrivate(clean)||followup||!!draft||!!cancelPending;","const localRoute=asilFinancePrivate(clean)||followup||!!draft||!!cancelPending;\n      const explicitWrite=localRoute&&voiceIntent(action)&&!asilLocalQuery(action)&&/(?:^|[^a-z])(?:harcadim|harcadik|odedim|odedik|ekle|kaydet|yaz|gir|tahsil ettim|aldim|geldi|odeyecegim)(?=$|[^a-z])/.test(ft);\n      if(explicitWrite)asilClaudeContext.sifirla();");
rep("const intent=(!draft&&!cancelPending&&localRoute)?","const intent=(!draft&&!cancelPending&&localRoute&&!explicitWrite)?");
rep('const pendingAnswer=localRoute?asilPendingAnswer(action):"";','const pendingAnswer=localRoute&&!explicitWrite?asilPendingAnswer(action):"";');
rep('const summary=localRoute?(asilComplexRead(readQuery)||asilReadFinance(readQuery)):"";','const summary=localRoute&&!explicitWrite?(asilComplexRead(readQuery)||asilReadFinance(readQuery)):"";');
rep('const knowledge=localRoute||appHelp?asilSystemAnswer(normalizedQuery,!draft&&!cancelPending):"";','const knowledge=!explicitWrite&&(localRoute||appHelp)?asilSystemAnswer(normalizedQuery,!draft&&!cancelPending):"";');
fs.writeFileSync(file,s);
console.log('VOICE: explicit unambiguous financial write overrides stale query context; confirmation preserved');
