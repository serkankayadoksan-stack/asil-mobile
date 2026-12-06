
{
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const TL=new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY',maximumFractionDigits:0});
const TLd=new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY',minimumFractionDigits:2,maximumFractionDigits:2});
const TL2={format:n=>(Math.round(n*100)%100?TLd:TL).format(n)};
const AY=['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
const GUN=['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'];
const pad=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
let NOW=new Date(), TODAY=iso(NOW), CUR=TODAY.slice(0,7);
const ymOf=s=>String(s).slice(0,7);
const shiftYm=(ym,k)=>{let[y,m]=ym.split('-').map(Number);m+=k;while(m<1){m+=12;y--}while(m>12){m-=12;y++}return y+'-'+pad(m)};
const ymLabel=ym=>AY[+ym.slice(5)-1]+' '+ym.slice(0,4);
const daysIn=ym=>new Date(+ym.slice(0,4),+ym.slice(5),0).getDate();
const addDays=(s,k)=>{const[a,b,c]=s.split('-').map(Number);const d=new Date(a,b-1,c+k);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const CATS={gider:{ev:['Market','Benzin','Kişisel harcama','Kira','Aidat','Kredi & taksit','Çek & senet','Vergi','Elektrik','Su','Doğalgaz','İnternet','Telefon','Ulaşım','Sağlık','Eğitim','Eğlence','Diğer'],ofis:['Ofis kirası','Aidat','Personel','Danışman payı','Market','Benzin','Çek & senet','Kredi & taksit','Vergi','İlan paketi','Reklam','Muhasebe','Elektrik','Doğalgaz','Faturalar','Ulaşım','Kırtasiye','Diğer']},gelir:{ofis:['Komisyon','Danışman','Eon Software','Diğer gelirler']}};
const COLS=['var(--c1)','var(--c2)','var(--c3)','var(--c4)','var(--c5)','var(--c6)','var(--c7)'];
const catColor=c=>{let h=0;for(const ch of c)h=(h*31+ch.charCodeAt(0))>>>0;return COLS[h%COLS.length]};
const MIC='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>';
const I={check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
 left:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>',
 right:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 5l7 7-7 7"/></svg>',
 cam:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
 down:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
 copy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/></svg>',
 plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
 cal:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4M8 14h2M14 14h2M8 17h2"/></svg>',
 bell:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"/></svg>',
 trash:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>',
 ledger:'<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="6" width="30" height="36" rx="4"/><path d="M16 16h16M16 23h16M16 30h9"/></svg>'};

/* ---------- veri ---------- */
const STANDALONE=!(window.claude&&window.claude.use);
const FINANCE_APK=true; // Standalone Android edition, without remote APIs or telephone assistant.
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{const next=k==='denge.prefs'?globalThis.ASILConsent.merge(localStorage,v):v;localStorage.setItem(k,JSON.stringify(next));return true}catch(e){return false}}};
const LS='denge.v2';
let S=ASILBackup.empty(),backupReady=!STANDALONE,backupBlocked=false,backupDays=[],backupPersist='not_granted';
try{S=ASILBackup.parse(localStorage.getItem(LS))||ASILBackup.empty();}catch{}
const backup=ASILBackup.create({onStatus:()=>{if(backupReady)backupPaint();}});
const backupLabels={waiting:'Kontrol ediliyor',ready:'İkinci yerel kopya güncel',empty:'İlk kayıt bekleniyor',unavailable:'İkinci kopyaya erişilemiyor',invalid:'Güvenli kopya doğrulanamadı',erase_pending:'Yedek temizleme bekliyor'};
function backupPaint(){const el=document.querySelector('#backup-status');if(!el)return;const st=backup.status();el.textContent=backupBlocked?'Kayıtlar korumaya alındı; güvenli yedek gerekli.':(backupLabels[st.kind]||'Kontrol ediliyor')+(st.at?' · '+new Date(st.at).toLocaleString('tr-TR'):'');const p=document.querySelector('#backup-persistence');if(p)p.textContent=backupPersist==='granted'?'Kalıcı depolama izni verildi.':'Kalıcı depolama garantisi yok.';}
let backupLastRaw=null,backupLastDay=null;
function backupSync(raw){if(!STANDALONE||!backupReady)return Promise.resolve();return backup.sync(raw).then(status=>{if(status.kind==='ready'){backupLastRaw=raw;backupLastDay=ASILBackup.dayKey(status.at);}backupPaint();return status;});}
function backupCard(){if(!STANDALONE)return '';return '<div class="card" id="backup-card"><h3>Otomatik yerel yedek</h3><p class="sm" id="backup-status" role="status"></p><p class="note">Her başarılı kayıt sonrası ikinci kopya; son 7 takvim gününde uygulama açıkken günlük yedek. Otomatik kurtarma yalnızca en son doğrulanmış kopyadan yapılır. Tüm site verileri silinirse iki yerel kopya da kaybolabilir.</p><p id="backup-persistence" class="note"></p><div class="stack"><button class="btn ghost" data-act="backupPersist">Kalıcı depolama iste</button><button class="btn ghost" data-act="backupList">Günlük yedekleri göster</button></div><div id="backup-days"></div><p class="note">Cihaz dışında saklamak için aşağıdaki JSON yedeğini indir.</p></div>';}
function backupDayList(){const box=document.querySelector('#backup-days');if(!box)return;box.innerHTML=backupDays.length?backupDays.map(d=>'<div class="row-between" style="margin:8px 0"><span class="sm">'+esc(d.day)+' · '+d.count+' kayıt</span><button class="btn ghost" data-act="backupDownload" data-day="'+esc(d.day)+'">JSON indir</button></div>').join(''):'<p class="note">Doğrulanmış günlük yedek yok.</p>';}
function backupDownload(d,day){const data=JSON.stringify({app:'eon-finans',v:SCHEMA,tx:d.tx,bills:d.bills,plans:d.plans,cfgs:d.cfgs.filter(c=>c.id!=='cfg-meta')});blobSave('eon-finans-yedek-'+day+'.json',data,'application/json');}
async function backupStart(){
 if(!STANDALONE){backupReady=true;return;}
 const r=await backup.start();if(r.data)S=r.data;else{backupBlocked=true;S=ASILBackup.empty();}
 backupReady=true;backupPersist=await backup.persistence();
 if(r.kind==='recovered')toast('Yerel kayıtlar doğrulanmış son yedekten kurtarıldı.');
 if(backupBlocked)toast('Güvenli kayıt okunamadı. Ayarlardan harici JSON yedeğini geri yükle.');
 if(r.kind==='primary'||r.kind==='recovered')backupSync(localStorage.getItem(LS));
}

let prefs=ls.get('denge.prefs')||{};
let asilConsentBlocked=false;
function asilConsentState(){if(asilConsentBlocked)return 'denied';try{return globalThis.ASILConsent.state(localStorage);}catch{return 'unknown';}}
function asilConsentSet(choice){
 let ok=false;try{ok=globalThis.ASILConsent.set(localStorage,choice);}catch{}
 asilConsentBlocked=!ok;
 if(ok){const latest=ls.get('denge.prefs');if(latest&&typeof latest==='object')prefs={...prefs,asilCloudConsent:latest.asilCloudConsent};}
 window.dispatchEvent(new Event('asil-consent-change'));
 return ok;
}
window.addEventListener('storage',e=>{
 if(e.key!==null&&e.key!=='denge.prefs')return;
 const latest=ls.get('denge.prefs');if(latest&&Object.hasOwn(latest,'asilCloudConsent'))prefs.asilCloudConsent=latest.asilCloudConsent;else delete prefs.asilCloudConsent;
 window.dispatchEvent(new Event('asil-consent-change'));
 if(st.view==='veri'&&wrap.hidden)renderVeri();
});
function asilConsentSettings(){
 const state=asilConsentState(),label=state==='granted'?'Açık':state==='denied'?'Kapalı':'İzin verilmedi';
 return '<div class="card" id="asil-consent-settings"><h3>Doğal sohbet izni</h3><p class="sm" role="status">Durum: <b>'+label+'</b></p><p class="note">Genel sohbet mesajların ve yakın sohbet geçmişin Groq hizmetine gönderilebilir. Finans kayıtları yerelde işlenir; özel bilgilerini paylaşma. Mikrofon tanıma hizmeti ayrı çalışır. İzin vermeden de finans işlemlerini kullanabilirsin.</p><div class="stack"><button type="button" class="btn primary" data-act="asilCloudAllow" '+(state==='granted'?'disabled':'')+'>Doğal sohbete izin ver</button><button type="button" class="btn ghost" data-act="asilCloudDeny" '+(state==='denied'?'disabled':'')+'>Yalnızca yerel kullan</button></div><p class="note">Bu cihazdaki tercihini istediğin zaman değiştirebilirsin. İzni kaldırmak önceki gönderimleri geri almaz.</p></div>';
}
const st={view:'ozet',area:'all',month:CUR,q:'',type:'all',status:'local',calYm:CUR,calDay:null};
const LIST=k=>k==='tx'?S.tx:k==='bill'?S.bills:k==='cfg'?S.cfgs:S.plans;


function financeLinkIssues(state){
 const issues=new Set(),maps={};
 const cents=v=>Math.round(Number(v)*100);
 for(const key of ['tx','bills','plans']){
   const map=new Map();maps[key]=map;
   for(const x of state[key]||[]){if(!x||typeof x.id!=='string'||!x.id){issues.add(key+':invalid-id');continue;}if(map.has(x.id))issues.add(key+':duplicate:'+x.id);map.set(x.id,x);}
 }
 const references=new Map(),billPeriods=new Set();
 const ref=(id,owner)=>{if(references.has(id)&&references.get(id)!==owner)issues.add('shared:'+id+':'+owner);references.set(id,owner);};
 for(const [id,b] of maps.bills)for(const [ym,tid] of Object.entries(b.paid||{})){
   if(typeof tid!=='string'){issues.add('bill:legacy:'+id+':'+ym);continue;}
   ref(tid,'bill:'+id+':'+ym);
   const t=maps.tx.get(tid);
   if(!t||t.billId!==id||t.planId||t.type!=='gider'||t.area!==b.area||String(t.date).slice(0,7)!==ym)issues.add('bill:link:'+id+':'+ym);
 }
 for(const [id,p] of maps.plans)if(p.done){
   ref(p.done,'plan:'+id);
   const t=maps.tx.get(p.done);
   if(!t||t.planId!==id||t.billId||t.type!==(p.dir==='in'?'gelir':'gider')||t.area!==(p.dir==='in'?'ofis':p.area)||cents(t.amount)!==cents(p.amount))issues.add('plan:link:'+id);
 }
 for(const [id,t] of maps.tx){
   if(t.billId){const ym=String(t.date).slice(0,7),k=t.billId+':'+ym;
     if(billPeriods.has(k))issues.add('bill:duplicate-period:'+k);
     billPeriods.add(k);
     if(maps.bills.get(t.billId)?.paid?.[ym]!==id)issues.add('tx:bill-reverse:'+id);
   }
   if(t.planId&&maps.plans.get(t.planId)?.done!==id)issues.add('tx:plan-reverse:'+id);
   if(t.billId&&t.planId)issues.add('tx:double-link:'+id);
 }
 return issues;
}
function financeRefresh(){
 if(store.col)return true;
 if(STANDALONE&&(!backupReady||backupBlocked))return false;
 try{const raw=localStorage.getItem(LS);if(raw===null){if(S.tx.length||S.plans.length||S.bills.length)throw Error('storage_missing');return true;}
 const next=JSON.parse(raw);
 if(!next||!Array.isArray(next.tx)||['bills','plans','cfgs'].some(k=>next[k]!==undefined&&!Array.isArray(next[k])))throw Error('storage_shape');
 S={tx:next.tx,bills:next.bills||[],plans:next.plans||[],cfgs:next.cfgs||[]};return true;
 }catch{return false;}
}
function asilAmbiguousWrite(text){
 const t=nk(text);
 if(!voiceIntent(t))return false;
 const dt=voiceRecordDate(t);
 const words=t.replace(dt.expression||/^$/,' ').replace(/(?:^|\s)(?:not|açıklama)\s*:.+$/u,' ');
 const numbers=words.match(/\d+(?:(?:[.,]\d+)|(?:[ \t]\d{3}(?!\d)))*(?:\s*(?:bin|milyon))?/gu)||[];
 if(numbers.length>1)return true;
 if(/(?:^|\s)(?:ve|ardından|sonra|ayrıca|bir de)\s/u.test(words)){
   const parts=words.split(/\s+(?:ve|ardından|sonra|ayrıca|bir de)\s+/u);
   if(parts.filter(p=>voiceCategory(p,'gelir')||voiceCategory(p,'gider')||/(?:kaydet|ekle|öde|tahsil|sil|geri al)/u.test(p)).length>1)return true;
 }
 return false;
}
function asilComplexRead(text){
 const t=nk(text);
 const query=/(?:karşılaştır|ne kadar|kaç|göster|söyle|hesapla|fark|nedir|olur mu|neler)/u.test(t);
 if(!query||/(?:kaydet|ekle|sil|geri al|iptal et|ödedim|tahsil ettim)(?=$|[^\p{L}])/u.test(t))return '';
 const bothAreas=/(?:^|[^\p{L}])ev(?:in|de|deki|i)?(?=$|[^\p{L}])/u.test(t)&&/(?:^|[^\p{L}])ofis(?:in|te|teki|i)?(?=$|[^\p{L}])/u.test(t);
 const bothMonths=/bu ay/u.test(t)&&/geçen ay/u.test(t)||/geçen ay(?:la|a göre)/u.test(t)&&/karşılaştır|fark/u.test(t);
 const projection=/(?:bekleyen|planlı|vadeli)/u.test(t)&&/(?:net|gerçekleşen|tahmini|kalan|ödenirse|tahsil edilirse)/u.test(t);
 if(!bothAreas&&!bothMonths&&!projection)return '';
 if(/(?:geçen yıl|bu yıl|hafta|dün|bugün|yarın)/u.test(t)&&bothMonths)return 'Dönemler karıştı. Ay karşılaştırmasını ve diğer tarih aralığını ayrı sor.';
 const today=iso(new Date()),month=today.slice(0,7);
 const ranges=bothMonths?[['Bu ay',month+'-01',today],['Geçen ay',shiftYm(month,-1)+'-01',shiftYm(month,-1)+'-'+pad(daysIn(shiftYm(month,-1)))]]:[['Bu ay',month+'-01',today]];
 if(!bothMonths&&/geçen ay/u.test(t))ranges[0]=['Geçen ay',shiftYm(month,-1)+'-01',shiftYm(month,-1)+'-'+pad(daysIn(shiftYm(month,-1)))];
 else if(!bothMonths&&/geçen yıl/u.test(t)){const y=String(+today.slice(0,4)-1);ranges[0]=['Geçen yıl',y+'-01-01',y+'-12-31'];}
 else if(!bothMonths&&/bu yıl|yıllık/u.test(t))ranges[0]=['Bu yıl',today.slice(0,4)+'-01-01',today];
 else if(!bothMonths&&/bu hafta|geçen hafta|haftalık/u.test(t)){let start=addDays(today,-((new Date().getDay()+6)%7));if(/geçen hafta/u.test(t)){start=addDays(start,-7);ranges[0]=['Geçen hafta',start,addDays(start,6)];}else ranges[0]=['Bu hafta',start,today];}
 else if(!bothMonths&&/bugün|dün/u.test(t)){const d=/dün/u.test(t)?addDays(today,-1):today;ranges[0]=[/dün/u.test(t)?'Dün':'Bugün',d,d];}
 if(/(?:gelecek|yarın)/u.test(t)&&!projection)return 'Gerçekleşen kayıtlar için geçmiş veya bugünkü tarih seç. Gelecek için planlı ödemeler ve tahsilatlar ayrı değerlendirilir.';
 const selected=voiceArea(t)||st.area;
 const areas=bothAreas?['ev','ofis']:[selected];
 const areaLabel=a=>a==='all'?'Tümü':a==='ev'?'Ev':'Ofis';
 const cat=voiceCategory(t,'gider')||voiceCategory(t,'gelir');
 if(projection&&(bothMonths||bothAreas||cat||ranges[0][0]!=='Bu ay'||/yarın|gelecek/u.test(t)))return 'Gerçekleşen ve planlanan işlemlerin tahminini bu ay için tek alan seçerek hesaplayabilirim. Karşılaştırmayı ayrı sor.';
 const total=(list,type)=>list.filter(x=>x.type===type).reduce((s,x)=>s+Math.round(Number(x.amount)*100),0)/100;
 if(projection){
   const actual=S.tx.filter(x=>positiveAmount(x.amount)&&isDate(x.date)&&x.date>=month+'-01'&&x.date<=today&&(selected==='all'||x.area===selected));
   const old=st.area;let upcoming;try{st.area=selected;upcoming=events(month+'-01',month+'-'+pad(daysIn(month)),S,false).filter(x=>!x.done);}finally{st.area=old;}
   const planned=dir=>upcoming.filter(x=>x.dir===dir&&positiveAmount(x.amount)).reduce((s,x)=>s+Math.round(Number(x.amount)*100),0)/100;
   const net=total(actual,'gelir')-total(actual,'gider'),inc=planned('in'),exp=planned('out'),unknown=upcoming.filter(x=>!positiveAmount(x.amount)).length;
   return areaLabel(selected)+' bu ay gerçekleşen net fark '+TL2.format(net)+'. Kayıtlı bekleyen tahsilat '+TL2.format(inc)+', ödeme '+TL2.format(exp)+'. Tümü gerçekleşirse tahmini net fark '+TL2.format(net+inc-exp)+'.'+(unknown?' '+unknown+' işlemin tutarı bilinmediği için tahmine dahil değil.':'')+' Bu bir banka bakiyesi veya garanti değildir.';
 }
 const values=[];
 const onlyExp=/gider|harca|ödeme/u.test(t)&&!/gelir|kazanç|net/u.test(t);
 const onlyInc=/gelir|kazanç/u.test(t)&&!/gider|harca|ödeme|net/u.test(t);
 for(const [label,from,to] of ranges)for(const a of areas){
   const rows=S.tx.filter(x=>positiveAmount(x.amount)&&isDate(x.date)&&x.date>=from&&x.date<=to&&(a==='all'||a===x.area)&&(!cat||cat===x.cat));
   const income=total(rows,'gelir'),expense=total(rows,'gider');values.push({label:label+' '+areaLabel(a),income,expense,net:income-expense,n:rows.length});
 }
 let out=values.map(v=>v.label+(cat?' '+cat:'')+': '+(!v.n?'gerçek kayıt yok':onlyExp?'gider '+TL2.format(v.expense):onlyInc?'gelir '+TL2.format(v.income):'gelir '+TL2.format(v.income)+', gider '+TL2.format(v.expense)+', net '+TL2.format(v.net))).join('. ')+'.';
 if(values.length===2&&values.every(v=>v.n)){const k=onlyExp?'expense':onlyInc?'income':'net',a=values[0],b=values[1];out+=' '+(onlyExp?'Gider':onlyInc?'Gelir':'Net')+' farkı '+TL2.format(Math.abs(a[k]-b[k]))+'; '+(a[k]===b[k]?'eşitler.':(a[k]>b[k]?a.label:b.label)+' daha yüksek.');}
 return out;
}


/* Local, read-only proactive finance manager. No cloud or financial writes. */
function asilManagerSnapshot(state,today,calendar,audit){
 const month=today.slice(0,7), validAmount=v=>Number.isFinite(Number(v))&&Number(v)>0&&Number.isSafeInteger(Math.round(Number(v)*100));
 const cents=v=>Math.round(Number(v)*100);
 const sums=(arr,filter)=>arr.filter(filter).reduce((n,x)=>n+cents(x.amount),0);
 const areas=['ev','ofis'];
 const issues=(audit.invalid||0)+(audit.orphan||0)+(audit.mismatch||0)+(audit.duplicates||0)+(audit.duplicateBills||0);
 if(issues)return {today,issues,alerts:[{key:'integrity',level:3,text:'Kayıt denetiminde tutarsızlık var. Hesap özetini güvenli biçimde vermeden önce bağlantılı kayıtları incelemeliyiz. Sistem denetimi yap diyebilirsin.'}],incomplete:true};
 const rows=state.tx.filter(t=>validAmount(t.amount)&&t.date>=month+'-01'&&t.date<=today);
 const income=sums(rows,x=>x.type==='gelir'),expense=sums(rows,x=>x.type==='gider');
 const due=calendar.filter(x=>!x.done),late=due.filter(x=>x.date<today),now=due.filter(x=>x.date===today),soon=due.filter(x=>x.date>today),known=due.filter(x=>validAmount(x.amount));
 const unknown=due.length-known.length;
 const pendingIn=sums(known,x=>x.dir==='in'),pendingOut=sums(known,x=>x.dir==='out');
 const lateIn=late.filter(x=>x.dir==='in'),lateOut=late.filter(x=>x.dir==='out');
 const alerts=[],add=(key,level,text)=>alerts.push({key,level,text});
 if(lateOut.length)add('overdue_out',3,lateOut.length+' gecikmiş ödeme var. Önce Takvim bölümünde vadeleri kontrol et.');
 if(lateIn.length)add('overdue_in',2,lateIn.length+' gecikmiş tahsilat var. Tahsilat durumunu teyit et.');
 if(now.length)add('today_due',2,'Bugün '+now.length+' planlı işlem var.');
 if(unknown)add('missing_amount',2,unknown+' bekleyen işlemin tutarı bilinmiyor. Tahminin eksik kalmaması için tamamla.');
 const configured=state.cfgs.find(c=>c.id==='cfg-limits')?.limits||{};
 const limitsInfo=[];
 for(const a of areas){
   const limit=Number(configured[a]),spent=sums(rows,x=>x.type==='gider'&&x.area===a);
   if(!validAmount(limit))continue;
   const max=cents(limit),pct=Math.round(100*spent/max);
   const label=a==='ev'?'Ev':'Ofis';
   limitsInfo.push({area:a,spent,limit:max,pct});
   if(spent>=max)add('limit_'+a+'_over',3,label+' harcama limitin aşıldı veya tamamen kullanıldı. Yeni zorunlu olmayan giderleri değerlendirebilirsin.');
   else if(spent/max>=.85)add('limit_'+a+'_near',2,label+' harcama limitinin yüzde '+pct+' kadarı kullanıldı.');
 }
 const net=income-expense,projected=net+pendingIn-pendingOut;
 if(rows.length&&net<0)add('negative_net',2,'Bu ay gerçekleşen giderler gelirlerden yüksek. Bu durum banka bakiyesini göstermez.');
 if(known.length&&projected<0)add('projected_negative',2,'Kayıtlı yakın vadeli işlemler gerçekleşirse net fark negatif olabilir. Tahsilatları ve ödeme sırasını gözden geçir.');
 if(soon.length)add('upcoming',1,'Önümüzdeki yedi günde '+soon.length+' planlı işlem var.');
 alerts.sort((a,b)=>b.level-a.level);
 return {today,issues:0,alerts,income,expense,net,pendingIn,pendingOut,projected,unknown,lateCount:late.length,todayCount:now.length,soonCount:soon.length,rows:rows.length,limitsInfo};
}
function asilManagerRead(){
 try{
   if(!financeRefresh())return {alerts:[{key:'storage',level:3,text:'Yerel kayıtları güvenle okuyamadım. Depolamayı kontrol et.'}],incomplete:true};
   const today=iso(new Date()),previous=st.area;
   let es;
   try{st.area='all';es=events(today,addDays(today,7),S,true);}finally{st.area=previous;}
   return asilManagerSnapshot(S,today,es,asilAuditState(S));
 }catch{return {alerts:[{key:'read_error',level:3,text:'Sistem denetimini tamamlayamadım. Kayıtları değiştirmedim.'}],incomplete:true};}
}
function asilManagerReport(s,format=TL2.format.bind(TL2)){
 if(s.incomplete)return s.alerts.map(a=>a.text).join(' ');
 const money=n=>format(n/100);
 let text='Bu ay '+(s.rows?'gerçekleşen gelir '+money(s.income)+', gider '+money(s.expense)+', net fark '+money(s.net)+'. ':'gerçekleşmiş kayıt yok. ');
 text+='Takvimde '+s.lateCount+' gecikmiş, '+s.todayCount+' bugün ve '+s.soonCount+' önümüzdeki yedi günde işlem var. Bilinen bekleyen tahsilat '+money(s.pendingIn)+', ödeme '+money(s.pendingOut)+'. ';
 if(s.lateCount+s.todayCount+s.soonCount)text+='Bu ayın net farkına bu işlemleri eklersek varsayımsal fark '+money(s.projected)+'. ';
 if(s.unknown)text+=s.unknown+' tutarı bilinmeyen işlem hesaba katılmadı. ';
 if(s.limitsInfo.length)text+=s.limitsInfo.map(l=>(l.area==='ev'?'Ev':'Ofis')+' limiti yüzde '+l.pct+' kullanıldı.').join(' ')+' ';
 else text+='Kişisel harcama limiti tanımlanmamış. ';
 text+=s.alerts.length?'Önceliğim: '+s.alerts[0].text:'Bu kontrollerde acil bir uyarı yok.';
 return text+' Net fark banka bakiyesi değildir; geçmiş sabit giderlerde yalnızca mevcut ayın gecikmeleri bu taramada yer alır.';
}
const ASIL_MANAGER_PREF='eon.asil.manager.v9';
function asilManagerPrefs(){try{const v=ls.get(ASIL_MANAGER_PREF);return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch{return {};}}
function asilManagerSet(p){try{return !!ls.set(ASIL_MANAGER_PREF,p);}catch{return false;}}
function asilManagerNotice(s,p,day,channel){
 if(p.enabled===false||!s.alerts.length)return null;
 const relevant=s.alerts.filter(a=>a.level>=2);
 if(!relevant.length&&channel==='toast')return null;
 const pool=channel==='toast'?relevant:s.alerts;
 const key=channel==='toast'?'toast':'voice';
 const current=p[key]||{};
 const priority=pool[0].level;
 if(current.day===day&&current.priority>=priority)return null;
 return {key,priority,text:channel==='toast'?'Aşil: Kontrol edilmesi gereken finans işleri var. Aşil Talk ile durum raporunu iste.':pool.slice(0,2).map(a=>a.text).join(' ')};
}
function asilManagerGreeting(){
 const s=asilManagerRead(),p=asilManagerPrefs(),day=iso(new Date()),n=asilManagerNotice(s,p,day,'voice');
 if(!n)return 'Hazırım baba. Bugün hangi işleri yapıyoruz?';
 if(!asilManagerSet({...p,[n.key]:{day,priority:n.priority}}))return 'Hazırım baba. İstersen finans durumunu kontrol edelim.';
 return 'Hazırım baba. '+n.text+' İstersen detaylı durum raporunu anlatayım.';
}
function asilManagerPoll(){
 if(!backupReady||backupBlocked||document.hidden||!wrap.hidden||asilVoiceRoot||document.querySelector('#toast.on'))return;
 const p=asilManagerPrefs();if(p.enabled===false)return;
 const day=iso(new Date()),n=asilManagerNotice(asilManagerRead(),p,day,'toast');
 if(!n)return;
 if(asilManagerSet({...p,[n.key]:{day,priority:n.priority}}))toast(n.text);
}
function asilManagerCommand(text,pending){
 const t=nk(text).replace(/[.!?]+$/,'').trim();
 const disable=/^(?:otomatik |proaktif )?uyarıları (?:kapat|durdur)$/u.test(t);
 const enable=/^(?:otomatik |proaktif )?uyarıları (?:aç|başlat)$/u.test(t);
 const report=/^(?:bana )?(?:günlük (?:iş |finans )?özet(?:i|imi)?|durum raporu(?:nu|m)?|finans durum raporu(?:nu)?|öncelikler(?:im|imi)?|bugün ne yapmalıyım|bugün ne yapalım|sistem yöneticisi raporu|proaktif rapor|finans riskleri(?:ni)?|finans risk analizi)(?: (?:ver|anlat|göster|çıkar|yap|söyle))?$/u.test(t);
 if(!disable&&!enable&&!report)return '';
 if(pending)return 'Önce mevcut işlem taslağını tamamlayalım veya iptal edelim. Hiçbir kaydı değiştirmedim.';
 if(disable||enable){const p=asilManagerPrefs();if(!asilManagerSet({...p,enabled:enable}))return 'Uyarı ayarı kaydedilemedi.';return enable?'Otomatik uyarılar açık. Uygulama çalışırken kontrol edeceğim.':'Otomatik uyarılar kapalı. İstediğinde durum raporunu yine hazırlayabilirim.';}
 return asilManagerReport(asilManagerRead());
}

const financeKeys={tx:'tx',bill:'bills',plan:'plans',cfg:'cfgs'};
function financeCommit(records=[],deletes=[]){
 if(STANDALONE&&(!backupReady||backupBlocked))return false;
 let base=S;
 try{
   const raw=localStorage.getItem(LS);
   if(raw!==null){const parsed=ASILBackup.parse(raw);if(!parsed)throw Error('storage_shape');base=parsed;}else if(STANDALONE&&Object.values(S).some(a=>a.length))throw Error('storage_missing');
   const next={};for(const [kind,key] of Object.entries(financeKeys)){const list=base[key];const removing=new Set(deletes.filter(x=>x[0]===kind).map(x=>x[1]));const updated=new Map(records.filter(x=>x[0]===kind).map(x=>[x[1].id,x[1]]));const out=list.filter(x=>!removing.has(x.id)).map(x=>updated.get(x.id)||x);const exists=new Set(out.map(x=>x.id));for(const [id,item] of updated)if(!exists.has(id))out.push(item);next[key]=out;}
   const before=financeLinkIssues(base),after=financeLinkIssues(next);if([...after].some(issue=>!before.has(issue)))throw Error('linked_integrity');if(!ASILBackup.parse(JSON.stringify(next))||!ls.set(LS,next))throw Error('storage_write');
   S=next;if(STANDALONE)backupSync(localStorage.getItem(LS));return true;
 }catch(e){return false;}
}
function financeWriteError(){toast('Kayıt kaydedilemedi. Bağlantılı hareketleri takvimden düzenle; depolamayı ve yedeğini kontrol et.');throw Error('finance_write_failed');}
const store={col:null,
 merge(records){if(this.col){for(const [kind,item] of records)this.put(kind,item);return true}return financeCommit(records);},
 batch(records=[],deletes=[]){if(this.col){toast('Bu işlem hesap depolamasında desteklenmiyor.');throw Error('account_batch_unsupported');}if(!financeCommit(records,deletes))financeWriteError();return true;},
 put(kind,item){if(!this.col){if(!financeCommit([[kind,item]]))financeWriteError();return true;}const L=LIST(kind);const i=L.findIndex(x=>x.id===item.id);if(i>=0)L[i]=item;else L.push(item);this.col.doc(item.id).set({...item,kind}).catch(failWrite);},
 del(kind,id){if(!this.col){if(kind==='tx'&&(S.bills.some(b=>Object.values(b.paid||{}).includes(id))||S.plans.some(p=>p.done===id))){toast('Bu hareket takvime bağlı. Takvimden ödemeyi geri al.');throw Error('linked_transaction');}if(!financeCommit([],[[kind,id]]))financeWriteError();return true;}const L=LIST(kind);const i=L.findIndex(x=>x.id===id);if(i>=0)L.splice(i,1);this.col.doc(id).delete().catch(failWrite);}
};
/* v23.10.4: Takvim/sabit gider bağlantıları. Bağlı bir hareket düzenlenir veya silinirse karşı kayıt birlikte güncellenir. */
function txLinks(t){const plan=t&&t.planId?S.plans.find(p=>p.id===t.planId&&p.done===t.id)||null:null;let bill=null,ym=null;if(t&&t.billId){bill=S.bills.find(b=>b.id===t.billId)||null;if(bill)ym=Object.keys(bill.paid||{}).find(k=>bill.paid[k]===t.id)||null;}return {plan,bill,ym};}
function saveLinkedTx(item,next){
  const {plan,bill,ym}=txLinks(item);
  if(bill&&ym){const ny=ymOf(next.date);if(ny!==ym&&bill.paid&&bill.paid[ny]){toast(`${bill.name} için ${ymLabel(ny)} ödemesi zaten var. Tarihi aynı ayda bırak.`);return false;}
    const paid={...(bill.paid||{})};delete paid[ym];paid[ny]=next.id;const tx={...next,area:bill.area,billId:bill.id};delete tx.planId;
    store.batch([['tx',tx],['bill',{...bill,amount:tx.amount,paid}]]);return true;}
  if(plan){const tx={...next,planId:plan.id,...(plan.dir==='in'?{type:'gelir',area:'ofis'}:{type:'gider'})};delete tx.billId;
    store.batch([['tx',tx],['plan',{...plan,amount:tx.amount,cat:tx.cat,...(plan.dir==='out'?{area:tx.area}:{})}]]);return true;}
  const tx={...next};delete tx.planId;delete tx.billId;store.put('tx',tx);return true;}
function deleteLinkedTx(item){
  const {plan,bill,ym}=txLinks(item);
  if(plan){store.batch([['plan',{...plan,done:null}]],[['tx',item.id]]);return()=>{store.batch([['tx',item],['plan',plan]]);render()};}
  if(bill&&ym){const paid={...(bill.paid||{})};delete paid[ym];store.batch([['bill',{...bill,paid}]],[['tx',item.id]]);return()=>{store.batch([['tx',item],['bill',bill]]);render()};}
  store.del('tx',item.id);return()=>{store.put('tx',item);render()};}
function failWrite(e){toast(e&&e.code==='quota_exceeded'?'Depolama dolu, eski kayıtları silmelisin.':'Kayıt hesaba yazılamadı, tekrar dene.')}

CATS.gelir.ev=CATS.gelir.ofis;
// All finance views read the same stored ledger, including when it is empty.
const D=()=>S;
const inArea=x=>st.area==='all'||x.area===st.area;
const sumT=(arr,t)=>arr.reduce((a,x)=>x.type===t?a+(+x.amount||0):a,0);

/* ---------- sayaç ---------- */
const last={};
function countUps(root){$$('[data-count]',root).forEach(el=>{const k=el.dataset.k,to=+el.dataset.count,from=last[k]??0;last[k]=to;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||from===to){el.textContent=TL.format(to);return}
  const t0=performance.now(),dur=1100;const step=t=>{const p=Math.min(1,(t-t0)/dur),e=p===1?1:1-Math.pow(2,-10*p);el.textContent=TL.format(Math.round(from+(to-from)*e));if(p<1)requestAnimationFrame(step)};requestAnimationFrame(step)})}

const areaChips=()=>`<div class="chips" role="group" aria-label="Alan">${[['all','Tümü'],['ev','Ev'],['ofis','Ofis']].map(([v,l])=>`<button class="chip ${st.area===v?'on':''}" data-area="${v}">${l}</button>`).join('')}</div>`;

/* ---------- grafikler ---------- */
const RM=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- özet ---------- */
function billState(b){const due=Math.min(b.day,daysIn(CUR)),left=due-NOW.getDate();const paid=!!(b.paid&&b.paid[CUR]);
  if(paid)return{paid,cls:'ok',txt:'Ödendi',left};if(left<0&&b.since&&ymOf(b.since)===CUR&&due<+b.since.slice(8))return{paid,cls:'',txt:`İlk ödeme ${b.day} ${AY[+shiftYm(CUR,1).slice(5)-1]}`,left:99,skip:true};if(left<0)return{paid,cls:'late',txt:`${-left} gün gecikti`,left};if(left===0)return{paid,cls:'soon',txt:'Bugün son gün',left};return{paid,cls:left<=3?'soon':'',txt:`${left} gün kaldı`,left}}
/* ---------- sabit giderler ---------- */
const FIXED={ev:[['Kira','Kira',1,'f'],['Site aidatı','Aidat',5,'f'],['Elektrik','Elektrik',15,'i'],['Su','Su',15,'i'],['Doğalgaz','Doğalgaz',20,'i'],['İnternet','İnternet',10,'i'],['Telefon','Telefon',10,'i'],['Kredi kartı','Kredi & taksit',25,'i'],['Okul / kurs','Eğitim',5,'f']],
 ofis:[['Ofis kirası','Ofis kirası',1,'f'],['Ofis aidatı','Aidat',5,'f'],['Personel maaşları','Personel',1,'f'],['SGK primi','Vergi',26,'i'],['Muhasebe','Muhasebe',10,'f'],['İlan paketi','İlan paketi',1,'f'],['Ofis elektriği','Faturalar',15,'i'],['İnternet ve telefon','Faturalar',10,'i'],['Ofis doğalgazı','Faturalar',20,'i'],['Reklam','Reklam',1,'f'],['Vergi / KDV','Vergi',26,'i']]};
const nk=s=>String(s||'').toLocaleLowerCase('tr').trim();
const INV_CATS=['Elektrik','Su','Doğalgaz','İnternet','Telefon','Faturalar','Kredi & taksit','Vergi'];
const isInv=b=>b.kind?b.kind==='i':INV_CATS.includes(b.cat);
function fxRows(ym,d=D()){return d.bills.filter(inArea).map(b=>{const ref=b.paid&&b.paid[ym];const tx=typeof ref==='string'?d.tx.find(t=>t.id===ref):null;
  const hist=d.tx.filter(t=>t.billId===b.id&&ymOf(t.date)<ym).sort((a,c)=>c.date.localeCompare(a.date));
  return{b,inv:isInv(b),done:!!ref,amt:tx?+tx.amount:ref?+b.amount:0,last:hist[0]?+hist[0].amount:(+b.amount||0)}}).sort((a,c)=>(a.done-c.done)||(a.inv-c.inv)||(a.b.area<c.b.area?-1:a.b.area>c.b.area?1:0)||a.b.day-c.b.day)}
function fxSub(r,ym){if(r.done)return'girildi';if(r.inv){const arrived=ym<CUR||(ym===CUR&&NOW.getDate()>=r.b.day);return(arrived?'fatura gelmiş olmalı':`fatura bekleniyor · ayın ${r.b.day}'i`)+(r.last?' · son '+TL.format(r.last):'')}return r.last?'her ay · '+TL.format(r.last):'tutar girilecek'}
function fxRow(r,i,ym=st.month,edit=false){return`<div class="fxwrap" style="--i:${i}"><button class="fxrow ${r.done?'done':''} ${r.inv&&!r.done?'inv':''}" data-fx="${esc(r.b.id)}"><span class="ic" style="--c:${catColor(r.b.cat||r.b.name)}">${esc(r.b.name.charAt(0))}</span><span class="fxt"><b><span class="nm">${esc(r.b.name)}</span><span class="tag">${r.b.area==='ev'?'Ev':'Ofis'}</span></b><small>${fxSub(r,ym)}${r.b.subNo?` · <span class="subtag">No ${esc(r.b.subNo)}</span>`:''}</small></span>${r.done?`<span class="fxa">${TL.format(r.amt)}<i>${I.check}</i></span>`:`<span class="fxgo">${r.inv?'Fatura gir':'Gir'}</span>`}</button>${edit?`<button class="fxdel" data-fxdel="${esc(r.b.id)}" aria-label="${esc(r.b.name)} kaldır">${I.trash}</button>`:''}</div>`}
function fxCardHtml(ym){const d=D();const rows=fxRows(ym,d);
  if(!rows.length)return`<div class="card span fx"><span class="eyebrow">Sabit giderler</span><h3>Her ay tekrar edenleri belirle</h3><p class="sm muted" style="margin:6px 0 14px">Kira, aidat, faturalar, personel gibi giderleri bir kere seç; her ay sadece tutarı girersin.</p><button class="btn primary" data-act="fxSetup">${I.check}Sabit giderleri seç</button></div>`;
  const n=rows.filter(r=>r.done).length,tot=rows.reduce((a,r)=>a+(r.done?r.amt:0),0);
  const same=rows.filter(r=>!r.done&&!r.inv&&r.last>0),inv=rows.filter(r=>!r.done&&r.inv),other=rows.filter(r=>!r.done&&!r.inv&&!r.last);
  let i=0;
  return`<div class="card span fx" data-acc="fx" data-open="1" data-sum="${n}/${rows.length}"><div class="row-between"><div><span class="eyebrow">Sabit giderler</span><h3 style="margin:0">${AY[+ym.slice(5)-1]} tutarları</h3></div><button class="chip micchip" data-act="fxVoice">${MIC.replace('<svg','<svg width="15" height="15" style="vertical-align:-2px"')} Sesle gir</button></div>
    <div class="fxprog"><i style="width:${n/rows.length*100}%"></i></div>
    <div class="row-between note" style="margin:6px 2px 12px"><span>${n}/${rows.length} girildi${n?' · '+TL.format(tot):''}</span><span style="display:flex;gap:12px"><button class="lnk" data-act="goSubs">Abone no'lar</button><button class="lnk" data-act="fxAll">Tümü · düzenle</button></span></div>
    ${same.length?`<button class="fxsame" data-act="fxSame"><span><b>Her ay aynı olanlar</b><small>${same.map(r=>esc(r.b.name)).slice(0,4).join(', ')}${same.length>4?'…':''}</small></span><span class="fxgo">${same.length} kalemi onayla · ${TL.format(same.reduce((a,r)=>a+r.last,0))}</span></button>`:''}
    ${inv.length||other.length?`<div class="lbl">${inv.length?'Faturası gelince girilecekler':'Girilecekler'}</div><div class="fxlist">${[...inv,...other].slice(0,5).map(r=>fxRow(r,i++,ym)).join('')}</div>`:''}
    ${!same.length&&!inv.length&&!other.length?`<p class="sm" style="margin:0;color:var(--forest);font-weight:600">${I.check.replace('<svg','<svg width="16" height="16" style="vertical-align:-3px"')} Bu ayın bütün sabit giderleri girildi.</p>`:''}</div>`}
let fxTab='ev';
function fxAllSheet(edit=false){const ym=st.month;openSheet(`<div class="wz-head"><span></span><b class="sm muted">Sabit giderler · ${ymLabel(ym)}</b><button type="button" data-close aria-label="Kapat">${IC.x}</button></div>
  <h2 id="sheetTitle" class="q">${edit?'Listeyi düzenle':'Bu ayın tutarları'}</h2>
  <div class="chips" style="margin:-4px 0 14px">${edit?`<button class="chip on" data-fxedit="0">${I.check.replace('<svg','<svg width="14" height="14" style="vertical-align:-2px"')} Bitti</button><button class="chip" data-act="fxSetup">Hazır listeden ekle</button>`:`<button class="chip micchip" data-act="fxVoice">${MIC.replace('<svg','<svg width="15" height="15" style="vertical-align:-2px"')} Hepsini sesle gir</button><button class="chip" data-fxedit="1">${I.trash.replace('<svg','<svg width="14" height="14" style="vertical-align:-2px"')} Kaldır / düzenle</button>`}</div>
  ${edit?'<p class="note" style="margin:-6px 2px 12px">Kaldırmak istediğine çöp kutusundan dokun. Geçmiş kayıtların silinmez.</p>':''}
  <div class="chips scope" style="margin:0 0 12px">${['ev','ofis'].map(a=>`<button class="chip ${fxTab===a?'on':''}" data-fxtab="${a}">${a==='ev'?'Ev':'Ofis'} <em class="cnum">${fxRows(ym).filter(r=>r.b.area===a).length}</em></button>`).join('')}</div>
  ${(()=>{const rs=fxRows(ym).filter(r=>r.b.area===fxTab);return rs.length?`<div class="fxlist">${rs.map((r,i)=>fxRow(r,i,ym,edit)).join('')}</div>`:'<p class="muted sm">Bu alanda sabit gider yok.</p>'})()}
  <p class="note" style="margin-top:16px">Market gibi zamanı belli olmayan harcamaları ana ekrandaki Market düğmesiyle her alışverişte tek tek gir.</p>`,root=>{
    root.addEventListener('click',e=>{const tb=e.target.closest('[data-fxtab]');if(tb){fxTab=tb.dataset.fxtab;fxAllSheet(edit);return}const ed=e.target.closest('[data-fxedit]');if(ed){fxAllSheet(ed.dataset.fxedit==='1');return}
      const del=e.target.closest('[data-fxdel]');if(del){const b=S.bills.find(x=>x.id===del.dataset.fxdel);if(!b)return;const wrapEl=del.closest('.fxwrap');wrapEl.classList.add('gone');
        setTimeout(()=>{store.del('bill',b.id);render();wrapEl.remove();toast(`${b.name} kaldırıldı`,()=>{store.put('bill',b);render();if(!wrap.hidden)fxAllSheet(true)})},260)}})})}
function fxSetup(){const sel={};S.bills.forEach(b=>sel[b.area+'|'+nk(b.name)]=b.id);const pick=new Set(Object.keys(sel));
  openSheet(`<div class="wz-head"><span></span><b class="sm muted">Sabit giderler</b><button type="button" data-close aria-label="Kapat">${IC.x}</button></div>
   <h2 id="sheetTitle" class="q">Her ay hangileri var?</h2><p class="note" style="margin:-8px 2px 12px">Dokunarak seç, tekrar dokunursan seçim kalkar. <span class="kd i"></span> işaretliler faturayla belli olur, diğerleri her ay aynıdır.</p>
   ${['ev','ofis'].map(a=>`<div class="lbl">${a==='ev'?'Ev':'Ofis'}</div><div class="fxpick">${FIXED[a].map(([n,c,dd])=>{const k=a+'|'+nk(n);return`<button type="button" class="fxp ${pick.has(k)?'on':''}" data-k="${esc(k)}"><i>${I.check}</i>${esc(n)}${FIXED[a].find(x=>x[0]===n)[3]==='i'?'<span class="kd i" title="Faturayla belli olur"></span>':''}</button>`}).join('')}${S.bills.filter(b=>b.area===a&&!FIXED[a].some(x=>nk(x[0])===nk(b.name))).map(b=>`<button type="button" class="fxp on" data-k="${esc(a+'|'+nk(b.name))}"><i>${I.check}</i>${esc(b.name)}</button>`).join('')}</div>`).join('')}
   <button type="button" class="btn ghost wide" id="fxOther" style="margin-top:14px">${I.plus}Listede yok, başka ekle</button>
   <p class="note">Market gibi zamanı belli olmayan harcamaları buraya ekleme; ana ekrandaki Market düğmesiyle her alışverişte gir.</p>
   <div class="actions"><button type="button" class="btn ghost" data-close>Vazgeç</button><button type="button" class="btn primary" id="fxSave">${I.check}Kaydet</button></div>`,root=>{
    root.addEventListener('click',e=>{const p=e.target.closest('.fxp');if(p){const k=p.dataset.k;pick.has(k)?pick.delete(k):pick.add(k);p.classList.toggle('on');return}
      if(e.target.closest('#fxOther')){closeSheet();setTimeout(()=>billForm(),420);return}
      if(e.target.closest('#fxSave')){if(!pick.size&&!S.bills.length){closeSheet();return}
        let add=0,rem=0;
        for(const k of pick)if(!sel[k]){const[a,n]=k.split('|');const t=FIXED[a].find(x=>nk(x[0])===n);if(!t)continue;store.put('bill',{id:uid(),name:t[0],area:a,cat:t[1],amount:0,day:t[2],kind:t[3],paid:{},since:TODAY});add++}
        for(const k in sel)if(!pick.has(k)){store.del('bill',sel[k]);rem++}
        closeSheet();render();toast(add||rem?`${add?add+' sabit gider eklendi':''}${add&&rem?', ':''}${rem?rem+' kaldırıldı':''}`:'Değişiklik yok')}})})}
function amountOf(str){const m=str.match(/(\d{1,3}(?:[.\s]\d{3})+|\d+(?:,\d{1,2})?)\s*(bin|milyon)?/);if(m){let n=parseFloat(m[1].replace(/[.\s]/g,'').replace(',','.'));if(m[2]==='bin')n*=1000;if(m[2]==='milyon')n*=1e6;return Math.round(n*100)/100}const r=parseSpeech(str);return r.amount||0}
function saveFixed(b,ym,amount){if(!financeRefresh())financeWriteError();b=S.bills.find(x=>x.id===b?.id);if(!b||!positiveAmount(amount)||!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(ym))financeWriteError();const ref=b.paid&&b.paid[ym];const old=typeof ref==='string'?S.tx.find(t=>t.id===ref&&t.billId===b.id&&t.type==='gider'):null;if(ref&&!old){toast('Fatura bağlantısı tutarsız. Önce kayıtları kontrol et.');throw Error('bill_link');}
  const date=ym===CUR?TODAY:ym+'-'+pad(Math.min(b.day||1,daysIn(ym)));
  const tx=old?{...old,amount}:{id:uid(),type:'gider',area:b.area,cat:b.cat||'Faturalar',amount,date,note:`${b.name} · ${AY[+ym.slice(5)-1]}`,billId:b.id};
  store.batch([['tx',tx],['bill',{...b,amount,paid:{...(b.paid||{}),[ym]:tx.id}}]])}
function billAmount(b,ym=CUR){if(!b)return;
  const ref=b.paid&&b.paid[ym];const cur=typeof ref==='string'?S.tx.find(t=>t.id===ref):null;
  const hist=[...new Set(S.tx.filter(t=>t.billId===b.id&&t.id!==ref).sort((a,c)=>c.date.localeCompare(a.date)).map(t=>+t.amount))].slice(0,3);
  const last=hist[0]||(+b.amount||0);let buf=cur?bufOf(cur.amount):'';
  openSheet(`<div class="wz-head"><span></span><b class="sm muted">${b.area==='ev'?'Ev':'Ofis'} · ${ymLabel(ym)}</b><button type="button" data-close aria-label="Kapat">${IC.x}</button></div>
   <h2 id="sheetTitle" class="q">${esc(b.name)}</h2>
   ${b.subNo?`<div class="subbar"><span>${b.provider?esc(b.provider)+' · ':''}Abone no <b>${esc(b.subNo)}</b></span><button type="button" class="chip" data-copy="${esc(b.subNo)}">${I.copy.replace('<svg','<svg width="14" height="14" style="vertical-align:-2px"')} Kopyala</button></div>`:(utilType(b)?`<button type="button" class="lnk" data-subedit="${esc(b.id)}" style="margin:-8px 0 8px">+ Abone numarası ekle</button>`:'')}
   <div class="disp ${buf?'':'zero'}" id="disp">${bufShow(buf)}</div>
   ${last&&!cur?`<button type="button" class="btn ghost wide" id="same" style="margin-bottom:12px">Geçen ayla aynı · ${TL.format(last)}</button>`:''}
   ${hist.length>1?`<div class="quick">${hist.map(a=>`<button type="button" class="chip" data-q="${a}">${TL2.format(a)}</button>`).join('')}</div>`:''}
   ${sampleFn&&sampleImg?`<button type="button" class="btn scan" id="amScan" style="margin:0 0 12px">${I.cam}<span>Faturanın fotoğrafından oku</span></button><input type="file" id="amFile" accept="image/*" capture="environment" hidden>`:''}
   ${kpHtml()}
   <div class="vline">${dict?`<button type="button" class="chip micchip" id="amMic">${MIC.replace('<svg','<svg width="15" height="15" style="vertical-align:-2px"')} Söyle</button>`:''}<input id="amSay" placeholder="ya da söyle: “2 bin 450”" autocomplete="off" inputmode="text"></div>
   <p class="warnbar" id="amWarn" hidden></p>
   <div class="actions">${cur?'<button type="button" class="btn danger" id="amDel">Sil</button>':''}<button type="button" class="btn primary" id="amOk" ${bufVal(buf)>0?'':'disabled'}>${I.check}<span>Kaydet</span></button></div>`,root=>{let confirmV=null;
    const upd=()=>{const d=$('#disp',root);d.textContent=bufShow(buf);d.classList.toggle('zero',!buf);d.classList.remove('bump');void d.offsetWidth;d.classList.add('bump');$('#amOk',root).disabled=!(bufVal(buf)>0);confirmV=null;$('#amWarn',root).hidden=true;$('#amOk',root).lastChild.textContent='Kaydet'};
    const save=v=>{saveFixed(b,ym,v);closeSheet();render();toast(`${b.name}: ${TL.format(v)} kaydedildi`)};
    root.addEventListener('click',e=>{const t=e.target;const k=t.closest('[data-k]');if(k){buf=kpPress(buf,k.dataset.k);upd();return}
      const q=t.closest('[data-q]');if(q){buf=bufOf(+q.dataset.q);upd();return}
      if(t.closest('#same')){save(last);return}
      if(t.closest('#amOk')){const v=bufVal(buf);if(!(v>0))return;const wv=amtWarn(v,typicalAmt(null,b.id)||last);if(wv&&confirmV!==v){confirmV=v;const el=$('#amWarn',root);el.hidden=false;el.textContent=wv;$('#amOk',root).lastChild.textContent='Evet, doğru · Kaydet';return}save(v);return}
      if(t.closest('#amDel')){unpayBill(b.id,ym);closeSheet();return}
      if(t.closest('#amScan')){$('#amFile',root).click();return}
      if(t.closest('#amMic')){const inp=$('#amSay',root);voiceUI={root,ta:inp,go:()=>{const v=amountOf(inp.value);if(v){buf=bufOf(v);upd()}}};dict.start({language:'tr'}).catch(()=>{})}});
    const af=$('#amFile',root);if(af)af.onchange=async e=>{const file=e.target.files[0];e.target.value='';if(!file)return;const btn=$('#amScan',root);btn.classList.add('busy');btn.lastElementChild.textContent='Fatura okunuyor';
      try{const blob=await shrink(file);const r=await sampleFn.json(`Ekteki görsel Türkiye'den bir fatura veya ekstre (${b.name}). Yalnızca şu JSON'u döndür: {"tutar": ödenecek toplam tutar TL olarak sayı, "son_odeme": "YYYY-MM-DD" veya null}. Okunamıyorsa {"tutar": null}.`,{images:[blob],modelTier:'quick'});
        if(!r||!(+r.tutar>0))throw 0;buf=bufOf(Math.round(+r.tutar*100)/100);upd();toast('Fatura okundu, kontrol edip kaydet')}catch(x){toast('Fatura okunamadı, tutarı tuşlarla gir')}
      finally{btn.classList.remove('busy');btn.lastElementChild.textContent='Faturanın fotoğrafından oku'}};
    const say=$('#amSay',root);say.addEventListener('input',()=>{const v=amountOf(say.value);if(v){buf=bufOf(v);upd()}});say.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();say.blur()}})})}
function parseFixedSpeech(raw,bills){const t=nk(raw).replace(/\s+/g,' ');const re=/(\d{1,3}(?:[.\s]\d{3})+|\d+(?:,\d{1,2})?)\s*(bin|milyon)?\s*(lira|tl|₺)?/g;let m,prev=0;const pairs=[];
  while((m=re.exec(t))){let lab=t.slice(prev,m.index).replace(/[,;]|\bve\b/g,' ').trim();let n=parseFloat(m[1].replace(/[.\s]/g,'').replace(',','.'));if(m[2]==='bin')n*=1000;if(m[2]==='milyon')n*=1e6;pairs.push({lab,amount:Math.round(n*100)/100});prev=re.lastIndex}
  const out=[],used=new Set();
  for(const p of pairs){const area=/\bofis/.test(p.lab)?'ofis':/\bev\b|\bevin\b/.test(p.lab)?'ev':null;let best=null,bs=0;
    for(const b of bills){if(used.has(b.id)||(area&&b.area!==area))continue;let sc=0;const nm=nk(b.name);if(p.lab.includes(nm))sc+=nm.length+5;
      nm.split(/[\s/]+/).filter(w=>w.length>2).forEach(w=>{if(p.lab.includes(w.slice(0,Math.max(3,w.length-2))))sc+=w.length});
      (KW[b.cat]||[]).forEach(k=>{if(p.lab.includes(k.trim()))sc+=k.length/2});if(sc>bs){bs=sc;best=b}}
    if(best){used.add(best.id);out.push({b:best,amount:p.amount,lab:p.lab})}else out.push({b:null,amount:p.amount,lab:p.lab})}
  return out}
function fxVoice(){if(!S.bills.length){fxSetup();return}
  openSheet(`<div class="wz-head"><span></span><b class="sm muted">Sabit giderler · ${ymLabel(st.month)}</b><button type="button" data-close aria-label="Kapat">${IC.x}</button></div>
   <h2 id="sheetTitle" class="q">Tutarları söyle</h2><p class="note" style="margin:-8px 2px 12px">Sabit giderin adını ve gerçekleşen tutarını söyle veya yaz.</p>
   ${dict?`<button type="button" class="micbtn" id="micBtn" aria-label="Konuşmaya başla"><span class="rings"></span>${MIC}</button><p class="miclbl" id="micLbl">Dokun ve konuş</p>`:''}
   <div class="vbox"><textarea id="vText" rows="3" placeholder="${dict?'Söylediklerin burada görünür':'Buraya dokun, klavyendeki mikrofonla konuş'}"></textarea><div class="vpart" id="vPart"></div></div>
   <div id="fxPrev"></div><p class="err" id="vErr"></p>
   <button type="button" class="btn primary wide" id="vGo" style="margin-top:8px">${I.check}Anla</button>`,root=>{
    const ta=$('#vText',root);let res=null;
    const go=()=>{const txt=ta.value.trim();if(!txt){$('#vErr',root).textContent='Bir şey söyle ya da yaz.';return}
      res=parseFixedSpeech(txt,S.bills);$('#vErr',root).textContent=res.length?'':'Tutar anlayamadım.';
      $('#fxPrev',root).innerHTML=res.length?`<div class="lbl">Anladığım</div><div class="fxlist">${res.map((r,i)=>r.b?`<button type="button" class="fxrow done fxsel" data-ri="${i}"><span class="ic" style="--c:${catColor(r.b.cat||r.b.name)}">${esc(r.b.name.charAt(0))}</span><span class="fxt"><b>${esc(r.b.name)}</b><small>${r.b.area==='ev'?'Ev':'Ofis'}</small></span><span class="fxa">${TL.format(r.amount)}<i>${I.check}</i></span></button>`:`<div class="fxrow miss"><span class="fxt"><b>“${esc(r.lab||'?')}”</b><small>eşleşmedi · ${TL.format(r.amount)}</small></span></div>`).join('')}</div>`:'';
      const ok=res.filter(r=>r.b).length;const b=$('#vGo',root);b.lastChild.textContent=ok?` ${ok} tutarı kaydet`:' Anla';b.dataset.ready=ok?'1':''};
    root.addEventListener('click',e=>{const s=e.target.closest('.fxsel');if(s){s.classList.toggle('off');return}
      if(e.target.closest('#vGo')){if($('#vGo',root).dataset.ready&&res){let n=0;$$('.fxsel',root).forEach(el=>{if(el.classList.contains('off'))return;const r=res[+el.dataset.ri];saveFixed(r.b,st.month,r.amount);n++});closeSheet();render();toast(`${n} sabit gider kaydedildi`)}else go();return}
      if(e.target.closest('#micBtn')){if(dict.active()){dict.stop().catch(()=>{});return}dict.start({language:'tr'}).catch(er=>{if(er&&er.code)$('#vErr',root).textContent='Mikrofon kullanılamadı, klavyeyle söyleyebilirsin.'})}});
    ta.addEventListener('input',()=>{$('#vGo',root).dataset.ready='';$('#vGo',root).lastChild.textContent=' Anla'});
    voiceUI={root,ta,go};if(!dict)setTimeout(()=>ta.focus(),450)})}

/* ---------- abonelikler ---------- */
const PROV={elektrik:['Osmangazi Elektrik','Enerjisa','CK Enerji'],dogalgaz:['Esgaz','İGDAŞ','Başkentgaz','İzmirgaz'],internet:['Türk Telekom','Superonline','Vodafone','Turknet','Millenicom'],su:['ESKİ','İSKİ','ASKİ'],telefon:['Turkcell','Vodafone','Türk Telekom']};
const UT_L={elektrik:'Elektrik',dogalgaz:'Doğalgaz',internet:'İnternet',su:'Su',telefon:'Telefon'};
function utilType(b){const n=nk((b.name||'')+' '+(b.cat||''));return/elektri/.test(n)?'elektrik':/doğalgaz|dogalgaz|\bgaz/.test(n)?'dogalgaz':/internet|fiber/.test(n)?'internet':/(^|\s)su(yu)?(\s|$)/.test(n)?'su':/telefon|gsm/.test(n)?'telefon':null}
const SUB_TPL={ev:[['Elektrik','Elektrik'],['İnternet','İnternet'],['Doğalgaz','Doğalgaz'],['Su','Su'],['Telefon','Telefon']],ofis:[['Ofis elektriği','Faturalar'],['İnternet ve telefon','Faturalar'],['Ofis doğalgazı','Faturalar'],['Ofis suyu','Faturalar']]};
const subLine=b=>b.subNo?`${b.provider?esc(b.provider)+' · ':''}No ${esc(b.subNo)}`:'';
function subForm(b,isNew,guard=null){const ut=utilType(b);let no=guard?'':String(b.subNo||'');let prov=b.provider||'';
  openSheet(`<div class="wz-head"><span></span><b class="sm muted">${b.area==='ev'?'Ev':'Ofis'} · aboneliği</b><button type="button" data-close aria-label="Kapat">${IC.x}</button></div>
   <h2 id="sheetTitle" class="q">${esc(b.name)}</h2>
   <div class="lbl">Kurum</div><div class="chips" id="provs">${[...(PROV[ut]||[]),'Diğer'].map(p=>`<button type="button" class="chip ${p===prov||(p==='Diğer'&&prov&&!(PROV[ut]||[]).includes(prov))?'on':''}" data-prov="${esc(p)}">${esc(p)}</button>`).join('')}</div>
   <label class="field" id="provOther" ${prov&&!(PROV[ut]||[]).includes(prov)?'':'hidden'}>Kurum adı<input id="provIn" maxlength="40" value="${esc(prov&&!(PROV[ut]||[]).includes(prov)?prov:'')}" autocomplete="off"></label>
   ${guard?'<p class="note">Numara yalnızca cihazında kalır. Kaydet’e dokunmadan değişiklik yapılmaz.</p>':''}
   <div class="lbl">Abone / tesisat numarası</div>
   <div class="disp subdisp ${no?'':'zero'}" id="noDisp">${no?esc(no):'—'}</div>
   <div class="kp">${['1','2','3','4','5','6','7','8','9','clr','0','del'].map(k=>`<button type="button" data-n="${k}" aria-label="${k==='del'?'Sil':k==='clr'?'Temizle':k}">${k==='del'?'⌫':k==='clr'?'C':k}</button>`).join('')}</div>
   <div class="vline"><input id="noIn" aria-label="Abone numarası" placeholder="ya da yapıştır / harfli numara yaz" autocomplete="off" autocorrect="off" spellcheck="false" value=""></div>
   <div class="actions">${b.subNo&&!isNew&&!guard?'<button type="button" class="btn danger" id="subDel">Numarayı sil</button>':''}<button type="button" class="btn primary" id="subOk">${I.check}Kaydet</button></div>`,root=>{
    const upd=()=>{const d=$('#noDisp',root);d.textContent=no||'—';d.classList.toggle('zero',!no);d.classList.remove('bump');void d.offsetWidth;d.classList.add('bump')};
    root.addEventListener('click',e=>{const t=e.target;
      const n=t.closest('[data-n]');if(n){const k=n.dataset.n;no=k==='del'?no.slice(0,-1):k==='clr'?'':(no.length<24?no+k:no);upd();return}
      const pv=t.closest('[data-prov]');if(pv){$$('[data-prov]',root).forEach(x=>x.classList.toggle('on',x===pv));const o=pv.dataset.prov==='Diğer';$('#provOther',root).hidden=!o;prov=o?$('#provIn',root).value.trim():pv.dataset.prov;if(o)setTimeout(()=>$('#provIn',root).focus(),50);return}
      if(t.closest('#subOk')){if(!sheetActive(root))return;if(!$('#provOther',root).hidden)prov=$('#provIn',root).value.trim();if(!no){toast('Abone numarasını gir');return}
        if(guard){
          const entered=normalizeSubscriberNo(no);
          if(!entered){toast('Geçerli bir abone veya tesisat numarası gir.');return}
          if(!guard(entered,prov)){closeSheet();return}
          no=entered;
        }
        try{store.put('bill',{...b,subNo:no,provider:prov||''});}catch{return}
        closeSheet();render();toast(`${b.name} abone no kaydedildi`);return}
      if(!guard&&t.closest('#subDel')){const nb={...b};delete nb.subNo;delete nb.provider;store.put('bill',nb);closeSheet();render();toast('Abone no silindi')}});
    const ni=$('#noIn',root);ni.addEventListener('input',()=>{no=ni.value.replace(/\s+/g,'').slice(0,24);upd()});
    $('#provIn',root).addEventListener('input',e=>prov=e.target.value.trim())})}

/* ---------- Eskişehir konum verisi (Vikipedi, 2026) ---------- */
const MAH={'Odunpazarı':['71 Evler','Ağapınar','Akarbaşı','Akçağlan','Akçakaya','Akcami','Akkaya','Akpınar','Alanönü','Arifiye','Aşağı Çağlan','Aşağıılıca','Avdan','Ayvacık','Büyükdere','Çamlıca','Çankaya','Çavlum','Cunudiye','Dede','Deliklitaş','Demirli','Doğankaya','Emek','Erenköy','Eşenkara','Gökmeydan','Göztepe','Gülpınar','Gültepe','Gümele','Gündoğdu','Harmandalı','Huzur','Ihlamurkent','İmişehir','İstiklal','Kalkanlı','Kanlıpınar','Karaalan','Karacahöyük','Karacaşehir','Karaçay','Karahüyük','Karamustafa','Karapazar','Karapınar','Karatepe','Kargın','Kayacık','Kayapınar','Kıravdan','Kireç','Kırmızıtoprak','Kurtuluş','Kuyucak','Lütfiye','Musalar','Orhangazi','Orta','Osmangazi','Paşa','Sarısungur','Şarkiye','Seklice','Sevinç','Sultandere','Sultandere 75. Yıl','Sümer','Süpüren','Türkmentokat','Uluçayır','Vadişehir','Vişnelik','Yahnikapan','Yassıhöyük','Yenidoğan','Yenikent','Yenisofça','Yıldıztepe','Yukarıçağlan','Yukarıılıca','Yukarıkalabak','Yürükkaracaören','Yürükkırka'],
'Tepebaşı':['Ahılar','Alınca','Aşağı Söğütönü','Aşağıkartal','Atalan','Atalantekke','Avlamış','Bahçelievler','Batıkent','Behçetiye','Bektaşpınarı','Beyazaltın','Boyacıoğlu','Bozdağ','Buldukpınar','Çalkara','Çamlıca','Çanakkıran','Çukurhisar Yeni','Cumhuriye','Cumhuriyet','Danişment','Eğriöz','Emirceoğlu','Ertuğrulgazi','Esentepe','Eskibağlar','Fatih','Fevziçakmak','Gazipaşa','Gökçekısık','Gökdere','Güllük','Gündüzler','Hacı Ali Bey','Hacı Seyit','Hasanbey','Hayriye','Hekimdağ','Hisar','Hoşnudiye','İhsaniye','Işıklar','Karaçobanpınarı','Karadere','Karagözler','Kavacık','Keskin','Kızılcaören','Kızılinler','Kozkayı','Kozlubel','Kumlubel','Mamure','Merkez Yeni','Mollaoğlu','Musaözü','Mustafa Kemal Paşa','Muttalip Emirler','Muttalip Koyunlar','Muttalip Orta','Nemli','Ömerağa','Sakintepe','Şarhöyük','Satılmışoğlu','Sazova','Şeker','Şirintepe','Sulukaraağaç','Sütlüce','Takmak','Tandır','Taycılar','Tekeciler','Tunalı','Turgutlar','Uludere','Uluönder','Yakakayı','Yarımca','Yaşamkent','Yeniakçayır','Yenibağlar','Yeniincesu','Yeşiltepe','Yukarı Söğütönü','Yukarıkartal','Yürükakçayır','Yusuflar','Zafer','Zincirlikuyu']};
const PT={ev:'Konut',villa:'Villa',arsa:'Arsa',tarla:'Tarla'};
const ROOMS={ev:['1+1','2+0','2+1','3+1','4+1'],villa:['3+1','4+1','5+1','5+2']};
const OSUB=['Kira geliri','Danışmanlık','Ekspertiz / değerleme','Faiz / yatırım','Diğer'];
const allDeals=()=>[...D().tx,...D().plans].map(x=>x.deal).filter(Boolean);
const uniq=a=>[...new Set(a.filter(Boolean))];
const dealCalc=d=>{const base=+d.price||0,rate=+d.rate||0,sides=+d.sides||1;const kom=Math.round(base*rate/100*sides*100)/100;const kdv=Math.round(kom*.2*100)/100;return{kom,kdv,tot:Math.round((kom+kdv)*100)/100}};
const fmtPct=r=>'%'+String(r).replace('.',',');
function dealTitle(d,cat){if(!d)return cat;const parts=[PT[d.ptype]+(d.room?' '+d.room:''),d.op==='kira'?'kiralama':'',d.firma,d.proje,d.blok?d.blok+' Blok':'',d.daire?'D:'+d.daire:'',d.m2?NF.format(d.m2)+' m²':'',d.mahalle&&d.mahalle!==d.proje?d.mahalle:''].filter(Boolean);return parts.join(' · ')}
function incomeForm(item,preset){
  const asPlan=!!(item&&item.dir==='in');
  const paidPlan=item&&!asPlan?S.plans.find(p=>p.dir==='in'&&p.done===item.id):null;
  const f=item?{...item,type:'gelir',area:'ofis',deal:item.deal?{...item.deal}:null,...(asPlan?{pending:true,note:item.cat==='Diğer gelirler'?item.title:(item.note||'')}:{})}:{id:uid(),type:'gelir',area:'ofis',cat:'',amount:0,date:TODAY,note:'',pending:false,deal:null,...(preset||{})};
  if(f.cat&&!['Komisyon','Danışman','Eon Software','Diğer gelirler'].includes(f.cat)){f.cat=/komisyon/i.test(f.cat)?'Komisyon':'Diğer gelirler'}
  const d0=()=>f.deal||(f.deal={ptype:'',op:'satis',room:'',firma:'',proje:'',blok:'',daire:'',m2:0,ilce:'Tepebaşı',mahalle:'',sokak:'',ada:'',price:0,rate:2,sides:1,kdv:false,mode:f.amount?'direct':'calc'});
  if(f.cat==='Komisyon')d0();
  const steps=['gcat','dan','dsub','ptype','op','room','m2','firma','proje','blok','daire','loc','sokak','ada','calc','osub','amt','date','review'],RV=steps.length-1;
  const kom=()=>f.cat==='Komisyon',evv=()=>kom()&&['ev','villa'].includes(f.deal&&f.deal.ptype),ars=()=>kom()&&['arsa','tarla'].includes(f.deal&&f.deal.ptype);
  let buf='',calYm=ymOf(f.date),mq='',subBuf='';
  const start=item?RV:f.cat?steps.indexOf(f.cat==='Komisyon'||f.cat==='Danışman'?'dan':f.cat==='Diğer gelirler'?'osub':'amt'):0;
  const recordAmt=()=>{if(!kom())return f.amount;const d=f.deal;if(d.mode==='direct')return f.amount;const c=dealCalc(d);return d.kdv?c.tot:c.kom};
  openSheet(`<div class="wz-head"><button type="button" class="wz-back" aria-label="Geri">${IC.back}</button><div class="pbar"><i id="pbi"></i></div><button type="button" data-close aria-label="Kapat">${IC.x}</button></div><div class="wz" id="wz"></div>`,root=>{runWizard(root,steps,start,{
    skip:s=>{if(s==='gcat')return false;if(s==='dan')return!(kom()||f.cat==='Danışman');if(s==='dsub')return f.cat!=='Danışman';if(['ptype','calc','loc'].includes(s))return!kom();if(['op','room','firma','blok','daire'].includes(s))return!evv();if(s==='proje')return!evv()||!f.deal.firma;if(s==='sokak')return!kom()||!f.deal.mahalle;if(['m2','ada'].includes(s))return!ars();if(s==='osub')return f.cat!=='Diğer gelirler';if(s==='amt')return kom()||!f.cat;return false},
    html(s){const d=f.deal;
      if(s==='gcat')return`<h2 id="sheetTitle" class="q">Ne geliri?</h2><div class="tiles">
        <button type="button" class="tile t-pea ${f.cat==='Komisyon'?'sel':''}" data-pick="Komisyon" style="grid-column:1/-1;min-height:120px">${IC.inn}<span><b>Komisyon</b><small>Konut, villa, arsa, tarla · hesaplamalı</small></span></button>
        <button type="button" class="tile ${f.cat==='Danışman'?'sel':''}" data-pick="Danışman"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c2 .7 3.2 2.4 3.6 5.2"/></svg><span><b>Danışman</b><small>Masa ücreti, pay…</small></span></button>
        <button type="button" class="tile ${f.cat==='Eon Software'?'sel':''}" data-pick="Eon Software"><img src="${$('.brand-logo')?$('.brand-logo').src:''}" alt="" style="height:26px;width:auto;filter:brightness(.25)"><span><b>Eon Software</b><small>Yazılım, maket, CRM</small></span></button>
        <button type="button" class="tile ${f.cat==='Diğer gelirler'?'sel':''}" data-pick="Diğer gelirler" style="grid-column:1/-1;min-height:84px;flex-direction:row;align-items:center;gap:14px">${I.plus}<span><b>Diğer</b><small>Kira, danışmanlık…</small></span></button></div>`;
      if(s==='dan'){const L=team();return`<h2 class="q">${kom()?'İşi hangi danışman getirdi?':'Hangi danışmandan?'}</h2>
        ${L.length?`<div class="ctiles">${L.map((n,i)=>`<button type="button" class="ct ${f.dan===n?'sel':''}" data-dan="${esc(n)}" style="--i:${i}"><span class="ic" style="--c:${catColor(n)}">${esc(n.charAt(0))}</span>${esc(n)}</button>`).join('')}</div>`:'<p class="note" style="margin-top:-8px">Henüz danışman yok. Aşağıdan ekleyebilirsin.</p>'}
        <div class="lbl">Yeni danışman ekle</div><div class="vline"><input id="danIn" maxlength="40" placeholder="Ad soyad" autocomplete="off"><button type="button" class="btn primary" id="danAdd" style="min-height:44px">${I.plus}Ekle</button></div>
        ${kom()?`<button type="button" class="btn ghost wide" data-dan="" style="margin-top:12px">Ben / ofis</button>`:''}`}
      if(s==='dsub')return`<h2 class="q">${esc(f.dan)} · ne için?</h2><div class="ctiles">${['Masa / ofis ücreti','Komisyon payı','Eğitim ücreti','Diğer'].map((x,i)=>`<button type="button" class="ct ${f.note===x?'sel':''}" data-pick="${esc(x)}" style="--i:${i}"><span class="ic" style="--c:${catColor(x)}">${esc(x.charAt(0))}</span>${esc(x)}</button>`).join('')}</div>`;
      if(s==='ptype')return`<h2 class="q">Ne için komisyon?</h2><div class="tiles">${[['ev','Konut','1+1 … 4+1',IC.home],['villa','Villa','3+1 … 5+2',IC.home],['arsa','Arsa','m² · ada/parsel',UT_IC.su?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M3 18 9 6l4 7 3-4 5 9z"/></svg>':''],['tarla','Tarla','m² · ada/parsel','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M3 20h18M6 20c0-5 2-9 6-12M18 20c0-5-2-9-6-12M12 8v12"/></svg>']].map(([v,l,sm,ic])=>`<button type="button" class="tile ${d.ptype===v?'sel':''}" data-pick="${v}">${ic}<span><b>${l}</b><small>${sm}</small></span></button>`).join('')}</div>`;
      if(s==='op')return`<h2 class="q">İşlem türü</h2><div class="tiles"><button type="button" class="tile t-pea ${d.op==='satis'?'sel':''}" data-pick="satis">${IC.inn}<span><b>Satış</b><small>Satış bedelinden %</small></span></button><button type="button" class="tile ${d.op==='kira'?'sel':''}" data-pick="kira">${IC.home}<span><b>Kiralama</b><small>Aylık kira üzerinden</small></span></button></div>`;
      if(s==='room')return`<h2 class="q">${PT[d.ptype]} tipi</h2><div class="ctiles">${ROOMS[d.ptype].map((r,i)=>`<button type="button" class="ct ${d.room===r?'sel':''}" data-pick="${r}" style="--i:${i}"><b style="font-size:24px;letter-spacing:-.03em">${r}</b>${PT[d.ptype]}</button>`).join('')}<button type="button" class="ct manual" data-pick="" style="--i:6">Belirtme</button></div>`;
      if(s==='m2'){buf=d.m2?String(d.m2):'';return`<h2 class="q">${PT[d.ptype]} kaç m²?</h2><div class="disp ${buf?'':'zero'}" id="disp">${buf?NF.format(+buf)+' m²':'0 m²'}</div><div class="quick">${[500,1000,2500,5000,10000].map(v=>`<button type="button" class="chip" data-m2="${v}">${NF.format(v)} m²</button>`).join('')}</div>${kpHtml().replace('data-k=","','data-k="x"').replace('>,<','><')}<button type="button" class="btn primary wide" id="m2Ok">Devam</button>`}
      if(s==='firma'){const L=uniq(allDeals().map(x=>x.firma));return`<h2 class="q">Hangi müteahhit firma?</h2>${L.length?`<div class="lbl">Daha önce çalıştıkların</div><div class="chips">${L.map(x=>`<button type="button" class="chip ${d.firma===x?'on':''}" data-firma="${esc(x)}">${esc(x)}</button>`).join('')}</div>`:''}
        <label class="field">Yeni firma adı<input id="fIn" maxlength="40" placeholder="Örn. AVE İnşaat" autocomplete="off"></label><button type="button" class="btn primary wide" id="fOk" style="margin-top:10px">Devam</button>
        <button type="button" class="btn ghost wide" data-firma="" style="margin-top:8px">Müteahhit yok · ikinci el</button>`}
      if(s==='proje'){const L=uniq(allDeals().filter(x=>x.firma===d.firma).map(x=>x.proje));return`<h2 class="q">${esc(d.firma)} · hangi proje?</h2>${L.length?`<div class="chips">${L.map(x=>`<button type="button" class="chip ${d.proje===x?'on':''}" data-proje="${esc(x)}">${esc(x)}</button>`).join('')}</div>`:''}
        <label class="field">Proje adı<input id="pIn" maxlength="40" placeholder="Örn. 71 Evler" autocomplete="off"></label><button type="button" class="btn primary wide" id="pOk" style="margin-top:10px">Devam</button><button type="button" class="btn ghost wide" data-proje="" style="margin-top:8px">Projesiz geç</button>`}
      if(s==='blok')return`<h2 class="q">Hangi blok?</h2><div class="ctiles">${['A','B','C','D','E','F','G','H'].map((x,i)=>`<button type="button" class="ct ${d.blok===x?'sel':''}" data-pick="${x}" style="--i:${i}"><b style="font-size:26px">${x}</b>Blok</button>`).join('')}<button type="button" class="ct manual" data-pick="" style="--i:8">Blok yok</button></div><label class="field">ya da yaz<input id="bIn" maxlength="10" placeholder="Örn. 4A" autocomplete="off"></label>`;
      if(s==='daire'){subBuf=d.daire||'';return`<h2 class="q">${d.blok?esc(d.blok)+' Blok · ':''}daire no</h2><div class="disp ${subBuf?'':'zero'}" id="disp">${subBuf||'—'}</div><div class="kp">${['1','2','3','4','5','6','7','8','9','clr','0','del'].map(k=>`<button type="button" data-n="${k}">${k==='del'?'⌫':k==='clr'?'C':k}</button>`).join('')}</div><button type="button" class="btn primary wide" id="dOk">Devam</button><button type="button" class="btn ghost wide" id="dSkip" style="margin-top:8px">Atla</button>`}
      if(s==='loc'){const rec=uniq(allDeals().map(x=>x.mahalle&&x.ilce+'|'+x.mahalle)).slice(0,6);const L=MAH[d.ilce].filter(m=>!mq||nk(m).includes(nk(mq)));
        return`<h2 class="q">Konum · mahalle</h2><div class="chips scope" style="margin-bottom:10px">${['Tepebaşı','Odunpazarı'].map(x=>`<button type="button" class="chip ${d.ilce===x?'on':''}" data-ilce="${x}">${x}</button>`).join('')}</div>
        ${rec.length?`<div class="lbl" style="margin-top:4px">Son kullanılanlar</div><div class="chips">${rec.map(r=>{const[i,m]=r.split('|');return`<button type="button" class="chip" data-mah="${esc(m)}" data-ilc="${esc(i)}">${esc(m)} <em class="cnum">${i==='Tepebaşı'?'Tep.':'Odun.'}</em></button>`}).join('')}</div>`:''}
        <div class="vline" style="margin:10px 0"><input id="mq" placeholder="Mahalle ara (${MAH[d.ilce].length} mahalle)" value="${esc(mq)}" autocomplete="off"></div>
        <div class="mgrid" id="mgrid">${L.map(m=>`<button type="button" class="mch ${d.mahalle===m?'on':''}" data-mah="${esc(m)}">${esc(m)}</button>`).join('')||'<p class="muted sm">Eşleşen mahalle yok.</p>'}</div>
        <button type="button" class="btn ghost wide" data-mah="" style="margin-top:10px">Konum ekleme</button>`}
      if(s==='sokak'){const L=uniq(allDeals().filter(x=>x.mahalle===d.mahalle).map(x=>x.sokak));return`<h2 class="q">${esc(d.mahalle)} · sokak</h2>
        ${L.length?`<div class="lbl">Bu mahallede kullandıkların</div><div class="chips">${L.map(x=>`<button type="button" class="chip" data-sok="${esc(x)}">${esc(x)}</button>`).join('')}</div>`:''}
        <label class="field">Sokak / cadde<input id="sIn" maxlength="50" placeholder="Örn. Ziya Gökalp" value="${esc(d.sokak)}" autocomplete="off"></label>
        <div class="chips" style="margin-top:8px">${['Sokak','Cadde','Bulvarı'].map(x=>`<button type="button" class="chip" data-suf="${x}">+ ${x}</button>`).join('')}</div>
        <button type="button" class="btn primary wide" id="sOk" style="margin-top:12px">Devam</button><button type="button" class="btn ghost wide" data-sok="" style="margin-top:8px">Atla</button>`}
      if(s==='ada')return`<h2 class="q">Ada / parsel</h2><div class="disp ${d.ada?'':'zero'}" id="disp">${esc(d.ada||'—')}</div><div class="kp">${['1','2','3','4','5','6','7','8','9','/','0','del'].map(k=>`<button type="button" data-a="${k}">${k==='del'?'⌫':k}</button>`).join('')}</div><button type="button" class="btn primary wide" id="aOk">Devam</button><button type="button" class="btn ghost wide" id="aSkip" style="margin-top:8px">Atla</button>`;
      if(s==='calc'){const c=dealCalc(d),kira=d.op==='kira';if(d.mode==='calc')buf=d.price?bufOf(d.price):'';else buf=f.amount?bufOf(f.amount):'';
        return`<h2 class="q">Komisyon</h2><div class="chips scope" style="margin-bottom:12px"><button type="button" class="chip ${d.mode==='calc'?'on':''}" data-mode="calc">${kira?'Kiradan':'Bedelden'} hesapla</button><button type="button" class="chip ${d.mode==='direct'?'on':''}" data-mode="direct">Tutarı gir</button></div>
        ${d.mode==='calc'?`<div class="lbl" style="margin-top:0">${kira?'Aylık kira':'Satış bedeli'}</div><div class="disp ${buf?'':'zero'}" id="disp" style="font-size:clamp(32px,10vw,42px)">${bufShow(buf)}</div>
          <div class="lbl">Oran</div><div class="chips">${(kira?[50,100,150,200]:[1,1.5,2,2.5,3,4]).map(r=>`<button type="button" class="chip ${+d.rate===r?'on':''}" data-rate="${r}">${fmtPct(r)}${kira&&r===100?' · 1 kira':''}</button>`).join('')}</div>
          <div class="lbl">Kimden</div><div class="chips">${[[1,kira?'Kiracı':'Alıcı'],[1.0001,kira?'Ev sahibi':'Satıcı'],[2,'İki taraf']].map(([v,l])=>`<button type="button" class="chip ${(+d.sides===2&&v===2)||(+d.sides!==2&&v!==2&&(d.from||'a')===(v===1?'a':'b'))?'on':''}" data-sides="${v}">${l}</button>`).join('')}</div>
          <div class="calcbox"><div><span>Komisyon</span><b id="cK">${TL2.format(c.kom)}</b></div><div><span>KDV %20</span><b id="cV">${TL2.format(c.kdv)}</b></div><div class="tot"><span>KDV dahil</span><b id="cT">${TL2.format(c.tot)}</b></div></div>
          <button type="button" class="chip ${d.kdv?'on':''}" data-kdv style="margin-top:10px">${d.kdv?'Kayıt: KDV dahil tutar':'Kayıt: KDV hariç tutar'}</button>
          ${kpHtml()}`:`<div class="disp ${buf?'':'zero'}" id="disp">${bufShow(buf)}</div><div class="quick">${[10000,25000,50000,100000].map(a=>`<button type="button" class="chip" data-q="${a}">${TL2.format(a)}</button>`).join('')}</div>${kpHtml()}`}
        <button type="button" class="btn primary wide" id="cOk">Devam</button>`}
      if(s==='osub')return`<h2 class="q">Hangi gelir?</h2><div class="ctiles">${OSUB.map((x,i)=>`<button type="button" class="ct ${f.note===x?'sel':''}" data-pick="${esc(x)}" style="--i:${i}"><span class="ic" style="--c:${catColor(x)}">${esc(x.charAt(0))}</span>${esc(x)}</button>`).join('')}</div>`;
      if(s==='amt'){buf=f.amount?bufOf(f.amount):'';const q=recentAmts('gelir',f.cat,[5000,10000,25000,50000]);return`<h2 class="q">${esc(f.cat==='Diğer gelirler'?(f.note||'Diğer'):f.cat==='Danışman'?(f.dan+' · '+(f.note||'tutar')):f.cat)}${f.cat==='Danışman'?'':' · tutar'}</h2><div class="disp ${buf?'':'zero'}" id="disp">${bufShow(buf)}</div><div class="quick">${q.map(a=>`<button type="button" class="chip" data-q="${a}">${TL2.format(a)}</button>`).join('')}</div>${kpHtml()}<button type="button" class="btn primary wide" id="amtOk">Devam</button>`}
      if(s==='date'){const ch=f.pending?[[TODAY,'Bugün'],[addDays(TODAY,7),'1 hafta sonra'],[addMonths(TODAY,1),'1 ay sonra']]:[[TODAY,'Bugün'],[addDays(TODAY,-1),'Dün'],[addDays(TODAY,-2),'2 gün önce']];
        return`<h2 class="q">${f.pending?'Ne zaman tahsil edilecek?':'Ne zaman tahsil edildi?'}</h2>${!item||asPlan?`<div class="chips scope" style="margin-bottom:12px"><button type="button" class="chip ${!f.pending?'on':''}" data-pend="0">Tahsil edildi</button><button type="button" class="chip ${f.pending?'on':''}" data-pend="1">Henüz edilmedi</button></div>`:''}
        <div class="chips" style="margin-bottom:14px">${ch.map(([v,l])=>`<button type="button" class="chip ${f.date===v?'on':''}" data-day="${v}">${l}</button>`).join('')}</div>
        <div class="month" style="justify-content:space-between;margin-bottom:6px"><button type="button" data-cal="-1" aria-label="Önceki ay">${I.left}</button><span>${ymLabel(calYm)}</span><button type="button" data-cal="1" aria-label="Sonraki ay" ${!f.pending&&calYm>=CUR?'disabled style="opacity:.3"':''}>${I.right}</button></div>${calHtml(f.date,calYm,f.pending)}`}
      const amt=recordAmt(),c=kom()&&d.mode==='calc'?dealCalc(d):null;
      return`<h2 id="sheetTitle" class="q">${item?'Geliri düzenle':'Kontrol et ve kaydet'}</h2>
        <div class="rv-hero gelir"><small>${esc(f.cat)}${kom()?' · '+PT[d.ptype]+(d.op==='kira'?' kiralama':''):''}${f.pending?' · vadeli':''}</small><button type="button" data-jump="${kom()?'calc':'amt'}"><b>+${TL2.format(amt)}</b></button>${c?`<small>${TL.format(d.price)} × ${fmtPct(d.rate)}${+d.sides===2?' × 2 taraf':''}${d.kdv?' + KDV':''}</small>`:''}</div>
        <div class="rv">
          <button type="button" data-jump="gcat"><span>Gelir</span>${esc(f.cat)}</button>
          ${f.cat==='Diğer gelirler'?`<button type="button" data-jump="osub"><span>Tür</span>${esc(f.note||'Diğer')}</button>`:''}
          ${kom()||f.cat==='Danışman'?`<button type="button" data-jump="dan"><span>Danışman</span>${esc(f.dan||'Ben / ofis')}</button>`:''}${kom()&&f.dan?(()=>{const r=item&&item.danPay!=null&&item.dan===f.dan?item.danPay:payOf(f.dan),k=f.deal&&f.deal.kdv&&f.deal.mode!=='direct'?dealCalc(f.deal).kom:recordAmt();return`<button type="button" data-jump="dan"><span>Danışman payı</span>%${r} · ${TL.format(Math.round(k*r/100))}</button>`})():''}
          ${f.cat==='Danışman'?`<button type="button" data-jump="dsub"><span>Ne için</span>${esc(f.note||'—')}</button>`:''}
          ${kom()?`<button type="button" data-jump="ptype"><span>Mülk</span>${PT[d.ptype]}${d.op==='kira'?' · kiralama':''}</button>`:''}
          ${evv()?`<button type="button" data-jump="room"><span>Tip</span>${esc(d.room||'—')}</button><button type="button" data-jump="firma"><span>Firma / proje</span>${esc([d.firma||'İkinci el',d.proje].filter(Boolean).join(' · '))}</button><button type="button" data-jump="blok"><span>Blok / daire</span>${esc([d.blok?d.blok+' Blok':'',d.daire?'No '+d.daire:''].filter(Boolean).join(' · ')||'—')}</button>`:''}
          ${ars()?`<button type="button" data-jump="m2"><span>Alan</span>${d.m2?NF.format(d.m2)+' m²':'—'}</button><button type="button" data-jump="ada"><span>Ada / parsel</span>${esc(d.ada||'—')}</button>`:''}
          ${kom()?`<button type="button" data-jump="loc"><span>Konum</span>${esc(d.mahalle?[d.mahalle,d.ilce].join(', ')+(d.sokak?' · '+d.sokak:''):'—')}</button>`:''}
          ${c?`<button type="button" data-jump="calc"><span>KDV</span>${TL2.format(c.kdv)} ${d.kdv?'(dahil)':'(hariç)'}</button>`:''}
          <button type="button" data-jump="date"><span>${f.pending?'Vade':'Tarih'}</span>${dateNice(f.date)}</button></div>
        <div class="actions">${item?'<button type="button" class="btn danger" id="iDel">Sil</button>':''}<button type="button" class="btn primary" id="iSave">${I.check}Kaydet</button></div>`},
    bind(s,p,w){const d=f.deal;const vis=steps.filter(x=>!this.skip(x));const idx=Math.max(0,vis.indexOf(s));const pb=$('#pbi',root);if(pb)pb.style.width=((idx+1)/vis.length*100)+'%';
      const updDisp=t=>{const el=$('#disp',p);if(!el)return;el.textContent=t;el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump')};
      const updCalc=()=>{if(s!=='calc'||d.mode!=='calc')return;const c=dealCalc(d);$('#cK',p).textContent=TL2.format(c.kom);$('#cV',p).textContent=TL2.format(c.kdv);$('#cT',p).textContent=TL2.format(c.tot)};
      const mi=$('#mq',p);if(mi)mi.addEventListener('input',()=>{mq=mi.value;const L=MAH[d.ilce].filter(m=>!mq||nk(m).includes(nk(mq)));$('#mgrid',p).innerHTML=L.map(m=>`<button type="button" class="mch ${d.mahalle===m?'on':''}" data-mah="${esc(m)}">${esc(m)}</button>`).join('')||'<p class="muted sm">Eşleşen mahalle yok.</p>'});
      p.addEventListener('click',e=>{const t=e.target;
        const pk=t.closest('[data-pick]');if(pk){const v=pk.dataset.pick;$$('[data-pick]',p).forEach(x=>x.classList.remove('sel'));pk.classList.add('sel');
          if(s==='gcat'){if(f.cat!==v){f.cat=v;f.note='';if(v==='Komisyon')d0();else f.deal=null}setTimeout(()=>w.next(),200);return}
          if(s==='dsub'){f.note=v;setTimeout(()=>w.next(),200);return}
          if(s==='ptype'){if(d.ptype!==v){d.ptype=v;d.room='';if(['arsa','tarla'].includes(v))d.op='satis'}setTimeout(()=>{w.show(steps.indexOf(['arsa','tarla'].includes(v)?'m2':'op'),1)},200);return}
          if(s==='op'){if(d.op!==v){d.op=v;d.rate=v==='kira'?100:2;d.price=0}setTimeout(()=>w.next(),200);return}
          if(s==='room'){d.room=v;setTimeout(()=>w.next(),200);return}
          if(s==='blok'){d.blok=v;setTimeout(()=>w.next(),200);return}
          if(s==='osub'){f.note=v;setTimeout(()=>w.next(),200);return}}
        const k=t.closest('[data-k]');if(k){buf=kpPress(buf,k.dataset.k==='x'?'':k.dataset.k);if(s==='m2'){buf=buf.replace(',','');updDisp(buf?NF.format(+buf)+' m²':'0 m²')}else{updDisp(bufShow(buf));if(s==='calc'){if(d.mode==='calc'){d.price=bufVal(buf);updCalc()}else f.amount=bufVal(buf)}}return}
        const dn=t.closest('[data-dan]');if(dn){f.dan=dn.dataset.dan;dn.classList.add('sel');setTimeout(()=>w.next(),180);return}
        if(t.closest('#danAdd')){const n=addTeam($('#danIn',p).value);if(!n){$('#danIn',p).focus();return}f.dan=n;toast(`${n} danışman olarak eklendi`);setTimeout(()=>w.next(),150);return}
        const m2c=t.closest('[data-m2]');if(m2c){d.m2=+m2c.dataset.m2;setTimeout(()=>w.next(),150);return}
        if(t.closest('#m2Ok')){d.m2=+buf||0;w.next();return}
        const fm=t.closest('[data-firma]');if(fm){const v=fm.dataset.firma;if(d.firma!==v){d.firma=v;d.proje=''}w.show(steps.indexOf(v?'proje':'blok'),1);return}
        if(t.closest('#fOk')){const v=$('#fIn',p).value.trim();if(!v){$('#fIn',p).focus();return}if(d.firma!==v){d.firma=v;d.proje=''}w.show(steps.indexOf('proje'),1);return}
        const pj=t.closest('[data-proje]');if(pj){d.proje=pj.dataset.proje;w.next();return}
        if(t.closest('#pOk')){const v=$('#pIn',p).value.trim();if(!v){$('#pIn',p).focus();return}d.proje=v;w.next();return}
        const bi=$('#bIn',p);if(t.closest('#bOk')){}
        const n=t.closest('[data-n]');if(n){const kk=n.dataset.n;subBuf=kk==='del'?subBuf.slice(0,-1):kk==='clr'?'':(subBuf.length<6?subBuf+kk:subBuf);updDisp(subBuf||'—');return}
        if(t.closest('#dOk')){d.daire=subBuf;w.next();return}if(t.closest('#dSkip')){d.daire='';w.next();return}
        const il=t.closest('[data-ilce]');if(il){d.ilce=il.dataset.ilce;mq='';w.show(steps.indexOf('loc'),0);return}
        const mh=t.closest('[data-mah]');if(mh){const v=mh.dataset.mah;if(mh.dataset.ilc)d.ilce=mh.dataset.ilc;if(d.mahalle!==v){d.mahalle=v;d.sokak=''}mh.classList.add('on');setTimeout(()=>{if(v)w.show(steps.indexOf('sokak'),1);else w.next()},150);return}
        const so=t.closest('[data-sok]');if(so){d.sokak=so.dataset.sok;w.next();return}
        const sf=t.closest('[data-suf]');if(sf){const i=$('#sIn',p);const base=i.value.replace(/\s+(Sokak|Cadde|Bulvarı)$/,'').trim();i.value=(base+' '+sf.dataset.suf).trim();i.focus();return}
        if(t.closest('#sOk')){d.sokak=$('#sIn',p).value.trim();w.next();return}
        const ak=t.closest('[data-a]');if(ak){const kk=ak.dataset.a;d.ada=kk==='del'?(d.ada||'').slice(0,-1):((d.ada||'').length<14?(d.ada||'')+kk:d.ada);updDisp(d.ada||'—');return}
        if(t.closest('#aOk')){w.next();return}if(t.closest('#aSkip')){d.ada='';w.next();return}
        const md=t.closest('[data-mode]');if(md){d.mode=md.dataset.mode;w.show(steps.indexOf('calc'),0);return}
        const rt=t.closest('[data-rate]');if(rt){d.rate=+rt.dataset.rate;$$('[data-rate]',p).forEach(x=>x.classList.toggle('on',x===rt));updCalc();return}
        const sd=t.closest('[data-sides]');if(sd){const v=+sd.dataset.sides;d.sides=v===2?2:1;d.from=v===2?'':(v===1?'a':'b');$$('[data-sides]',p).forEach(x=>x.classList.toggle('on',x===sd));updCalc();return}
        if(t.closest('[data-kdv]')){d.kdv=!d.kdv;w.show(steps.indexOf('calc'),0);return}
        if(t.closest('#cOk')){if(d.mode==='calc'){d.price=bufVal(buf);if(!(d.price>0)){toast(d.op==='kira'?'Aylık kirayı gir':'Satış bedelini gir');return}}else{f.amount=bufVal(buf);if(!(f.amount>0)){toast('Komisyon tutarını gir');return}}w.next();return}
        const q=t.closest('[data-q]');if(q){buf=bufOf(+q.dataset.q);updDisp(bufShow(buf));if(s==='calc')f.amount=bufVal(buf);else setTimeout(()=>{f.amount=bufVal(buf);w.next()},200);return}
        if(t.closest('#amtOk')){f.amount=bufVal(buf);if(f.amount>0)w.next();return}
        const pd=t.closest('[data-pend]');if(pd){f.pending=pd.dataset.pend==='1';if(f.pending&&f.date<=TODAY)f.date=addDays(TODAY,7);if(!f.pending&&f.date>TODAY)f.date=TODAY;calYm=ymOf(f.date);w.show(steps.indexOf('date'),0);return}
        const dy=t.closest('[data-day]');if(dy){f.date=dy.dataset.day;dy.classList.add('on');setTimeout(()=>w.next(),200);return}
        const cl=t.closest('[data-cal]');if(cl){calYm=shiftYm(calYm,+cl.dataset.cal);if(!f.pending&&calYm>CUR)calYm=CUR;w.show(steps.indexOf('date'),0);return}
        const j=t.closest('[data-jump]');if(j){w.jump(j.dataset.jump);return}
        if(t.closest('#iSave')){if(!f.cat){w.jump('gcat');return}const amt=recordAmt();if(!(amt>0)){w.jump(kom()?'calc':'amt');return}
          if(kom()&&!d.ptype){w.jump('ptype');return}
          if(f.cat==='Danışman'&&!f.dan){w.jump('dan');return}
          const title=kom()?dealTitle(d,f.cat)+(f.dan?' · '+f.dan:''):f.cat==='Danışman'?`${f.dan} · ${f.note||'Danışman geliri'}`:f.cat==='Diğer gelirler'?(f.note||'Diğer gelir'):f.cat;
          const deal=kom()?{...d,kom:dealCalc(d).kom}:null;const dp=kom()&&f.dan?{danPay:item&&item.danPay!=null&&item.dan===f.dan?item.danPay:payOf(f.dan)}:{};
          if(f.pending&&(!item||asPlan)){store.put('plan',{id:f.id,dir:'in',area:'ofis',title:title.slice(0,60),cat:f.cat,amount:amt,date:f.date,done:asPlan?item.done||null:null,since:asPlan?item.since||TODAY:TODAY,...(deal?{deal}:{}),...(f.dan?{dan:f.dan}:{}),...dp});if(st.view==='takvim'){st.calYm=ymOf(f.date);st.calDay=null}closeSheet();render();toast(asPlan?'Vadeli gelir güncellendi':'Vadeli gelir takvime eklendi');return}
          if(asPlan){f.id=uid()}
          const tx={id:f.id,type:'gelir',area:'ofis',cat:f.cat,amount:amt,date:f.date>TODAY?TODAY:f.date,note:title.slice(0,80),...(deal?{deal}:{}),...(f.dan?{dan:f.dan}:{}),...dp};
          if(paidPlan){
            tx.planId=paidPlan.id;
            const plan={...paidPlan,title:title.slice(0,60),cat:tx.cat,amount:tx.amount,deal:tx.deal||null,dan:tx.dan||'',danPay:tx.danPay??null};
            if(!store.merge([['tx',tx],['plan',plan]])){toast('Gelir kaydedilemedi.');return}
          }else if(asPlan)store.batch([['tx',tx]],[['plan',item.id]]);else store.put('tx',tx);
          closeSheet();render();toast(item?'Gelir güncellendi':`+${TL.format(amt)} gelir kaydedildi`);return}
        if(t.closest('#iDel')){const copy={...item},k=asPlan?'plan':'tx';if(paidPlan)store.batch([['plan',{...paidPlan,done:null}]],[['tx',item.id]]);else store.del(k,item.id);closeSheet();render();toast('Kayıt silindi',()=>{if(paidPlan)store.batch([[k,copy],['plan',paidPlan]]);else store.put(k,copy);render()})}
      });
      const bIn=$('#bIn',p);if(bIn)bIn.addEventListener('keydown',e=>{if(e.key==='Enter'&&bIn.value.trim()){d.blok=bIn.value.trim().toLocaleUpperCase('tr');w.next()}});
      const di=$('#danIn',p);if(di)di.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('#danAdd',p).click()}});
      for(const id of ['#fIn','#pIn','#sIn'])if($(id,p))$(id,p).addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const b=$({'#fIn':'#fOk','#pIn':'#pOk','#sIn':'#sOk'}[id],p);b&&b.click()}});
    }})});
}

/* ---------- danışmanlar ---------- */
const team=()=>((S.cfgs.find(c=>c.id==='cfg-team')||{}).list||[]).slice();
function addTeam(name){const n=String(name||'').trim().slice(0,40);if(!n)return'';const L=team();if(!L.some(x=>nk(x)===nk(n))){L.push(n);store.put('cfg',{id:'cfg-team',list:L})}return n}
function removeTeam(name){store.put('cfg',{id:'cfg-team',list:team().filter(x=>x!==name)})}
const danStats=(name,ym)=>D().tx.filter(t=>t.type==='gelir'&&t.dan===name&&(!ym||ymOf(t.date)===ym)).reduce((a,t)=>a+(+t.amount||0),0);
function teamCardHtml(){const L=team();return`<div class="card" data-acc="v-team" data-open="1" data-sum="${L.length} danışman"><h3>Danışmanlar</h3>
  ${L.length?`<div class="tlist">${L.map(n=>`<div class="trow"><span class="ic" style="--c:${catColor(n)}">${esc(n.charAt(0))}</span><span class="fxt"><b>${esc(n)}</b><small>Bu ay ${TL.format(danStats(n,CUR))} gelir</small></span><button class="fxdel" data-tdel="${esc(n)}" aria-label="${esc(n)} kaldır">${I.trash}</button></div>`).join('')}</div>`:'<p class="muted sm" style="margin:0 0 8px">Henüz danışman eklenmedi.</p>'}
  <div class="vline" style="margin-top:12px"><input id="tIn" maxlength="40" placeholder="Yeni danışman adı" autocomplete="off"><button class="btn primary" data-act="tAdd" style="min-height:44px">${I.plus}Ekle</button></div></div>`}
/* ---------- danışman paneli ---------- */
I.users='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.2-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.8a3.3 3.3 0 0 1 0 6.4M18 14.8c2 .7 3.2 2.4 3.5 5.2"/></svg>';
const DAN_DEF=50,PAY_OPTS=[20,25,30,35,40,45,50,55,60,65,70,75];
const payCfg=()=>(S.cfgs.find(c=>c.id==='cfg-teampay')||{}).pay||{};
const payOf=n=>{const v=payCfg()[n];return v==null?DAN_DEF:+v};
function setPay(n,v){const old=payOf(n);S.tx.filter(t=>isKom(t)&&t.dan===n&&t.danPay==null).forEach(t=>store.put('tx',{...t,danPay:old}));store.put('cfg',{id:'cfg-teampay',pay:{...payCfg(),[n]:v}})}
let danPer='ay',danGrp='firma';
const PER_L={ay:'Bu ay',yil:'Bu yıl',tum:'Tümü'};
const inPer=(dt,per=danPer)=>per==='tum'||(per==='ay'?ymOf(dt)===CUR:dt.slice(0,4)===CUR.slice(0,4));
const isKom=t=>t.type==='gelir'&&t.cat==='Komisyon';
const komBase=t=>t.deal&&t.deal.kdv&&+t.deal.kom>0?+t.deal.kom:(+t.amount||0);
const hakOf=t=>isKom(t)&&t.dan?Math.round(komBase(t)*(t.danPay!=null?+t.danPay:payOf(t.dan))/100):0;
const danNames=()=>{const s=new Set(team()),d=D();d.tx.forEach(t=>t.dan&&s.add(t.dan));d.plans.forEach(p=>p.dan&&s.add(p.dan));return[...s]};
const pendKom=()=>D().plans.filter(p=>p.dir==='in'&&p.cat==='Komisyon'&&!p.done).sort((a,b)=>a.date.localeCompare(b.date));
function danSt(n,per=danPer){const d=D(),T=d.tx;const kom=T.filter(t=>isKom(t)&&t.dan===n);const kp=kom.filter(t=>inPer(t.date,per));
  const hakAll=kom.reduce((a,t)=>a+hakOf(t),0),paidAll=T.filter(t=>t.type==='gider'&&t.cat==='Danışman payı'&&t.dan===n).reduce((a,t)=>a+(+t.amount||0),0);
  return{n,adet:kp.length,kom:kp.reduce((a,t)=>a+(+t.amount||0),0),hak:kp.reduce((a,t)=>a+hakOf(t),0),
    masa:T.filter(t=>t.type==='gelir'&&t.cat==='Danışman'&&t.dan===n&&inPer(t.date,per)).reduce((a,t)=>a+(+t.amount||0),0),
    paid:T.filter(t=>t.type==='gider'&&t.cat==='Danışman payı'&&t.dan===n&&inPer(t.date,per)).reduce((a,t)=>a+(+t.amount||0),0),
    bal:Math.max(0,hakAll-paidAll),bekle:pendKom().filter(p=>p.dan===n).reduce((a,p)=>a+(+p.amount||0),0),bekleHak:pendKom().filter(p=>p.dan===n).reduce((a,p)=>a+Math.round((+p.amount||0)*(p.danPay!=null?+p.danPay:payOf(n))/100),0),pay:payOf(n)}}
function danNavHtml(){const L=danNames();if(!L.length&&!D().tx.some(isKom))return'';const kom=D().tx.filter(t=>isKom(t)&&ymOf(t.date)===CUR).reduce((a,t)=>a+(+t.amount||0),0);const bal=L.reduce((a,n)=>a+danSt(n,'tum').bal,0);
  return`<a class="card navcard" href="#danisman"><span class="subt-ic">${I.users}</span><span><span class="eyebrow">Komisyon & danışman</span><b>Bu ay ${TL.format(kom)}</b><small>${L.length} danışman${bal?` · ödenecek hakediş ${TL.format(bal)}`:' · hakediş borcu yok'}</small></span>${I.right}</a>`}
const PT_L={ev:'Konut',villa:'Villa',arsa:'Arsa',tarla:'Tarla'};
function grpKey(t,g){const d=t.deal||{};if(g==='dan')return t.dan||'Ofis (danışmansız)';if(g==='firma')return d.firma||'İkinci el / firmasız';if(g==='proje')return d.proje?(d.firma?d.firma+' · ':'')+d.proje:'Projesiz';
  if(g==='mulk')return(PT_L[d.ptype]||'Belirtilmedi')+(d.room?' '+d.room:'')+(d.op==='kira'?' · kira':'');if(g==='mah')return d.mahalle?d.mahalle+(d.ilce?' · '+d.ilce:''):'Konum yok';return'—'}
function renderDanisman(){const d=D(),L=danNames(),kp=d.tx.filter(t=>isKom(t)&&inPer(t.date));
  const tot=kp.reduce((a,t)=>a+(+t.amount||0),0),hak=kp.reduce((a,t)=>a+hakOf(t),0),SS=L.map(n=>danSt(n)).sort((a,b)=>b.kom-a.kom||a.n.localeCompare(b.n,'tr')),bal=SS.reduce((a,x)=>a+x.bal,0),pk=pendKom(),pkT=pk.reduce((a,p)=>a+(+p.amount||0),0);
  const G={};kp.forEach(t=>{const k=grpKey(t,danGrp);(G[k]=G[k]||{k,sum:0,n:0}).sum+=+t.amount||0;G[k].n++});const GL=Object.values(G).sort((a,b)=>b.sum-a.sum),gmax=GL.length?GL[0].sum:1;
  $('#v-danisman').innerHTML=`<div class="row-between"><div><span class="eyebrow">Panel</span><h2>Danışmanlar</h2></div><a class="chip" href="#ozet">${I.left.replace('width="22" height="22"','width="16" height="16" style="vertical-align:-3px"')} Genel</a></div>
   <div class="chips scope" style="margin:14px 0 4px">${Object.keys(PER_L).map(k=>`<button class="chip ${danPer===k?'on':''}" data-dper="${k}">${PER_L[k]}</button>`).join('')}</div>
   <div class="dhero"><div class="dh-top"><span class="lbl">${PER_L[danPer]} · komisyon</span><span class="hcap">${kp.length} işlem</span></div>
    <div class="dh-big" data-count="${tot}" data-k="dtot">${TL.format(tot)}</div>
    <div class="dh-grid"><div><small>Danışman payları</small><b>${TL.format(hak)}</b></div><div><small>Ofise kalan</small><b>${TL.format(tot-hak)}</b></div><div><small>Ödenecek hakediş</small><b class="${bal?'warn':''}">${TL.format(bal)}</b></div><div><small>Tahsil bekleyen</small><b>${TL.format(pkT)}</b></div></div></div>
   <div class="row-between" style="margin:22px 0 10px"><h3 style="margin:0">Ekip</h3><span style="display:flex;gap:8px"><button class="chip" data-act="danKom">${I.plus.replace('<svg','<svg width="14" height="14" style="vertical-align:-2px"')} Komisyon</button><button class="chip" data-act="danNew">${I.plus.replace('<svg','<svg width="14" height="14" style="vertical-align:-2px"')} Danışman</button></span></div>
   ${SS.length?`<div class="dgrid">${SS.map((x,i)=>`<div class="dcard" style="--i:${i}">
     <div class="dc-h"><span class="ic" style="--c:${catColor(x.n)}">${esc(x.n.charAt(0))}</span><span class="dc-n"><b>${esc(x.n)}</b><small>${x.adet} işlem${x.masa?` · masa ${TL.format(x.masa)}`:''}</small></span><button class="paychip" data-dpay="${esc(x.n)}" aria-label="${esc(x.n)} pay oranı">%${x.pay}<small>pay</small></button></div>
     <div class="dc-s"><div><small>Komisyon</small><b>${TL.format(x.kom)}</b></div><div><small>Hakediş</small><b>${TL.format(x.hak)}</b></div><div><small>Kalan borç</small><b class="${x.bal?'warn':'ok'}">${TL.format(x.bal)}</b></div></div>
     ${x.bekle?`<p class="dc-w">Tahsil bekleyen ${TL.format(x.bekle)} · payı ${TL.format(x.bekleHak)}</p>`:''}
     <div class="dc-a"><button class="btn ghost" data-ddet="${esc(x.n)}">İşlemler</button><button class="btn primary" data-dpaynow="${esc(x.n)}" ${x.bal?'':'disabled'}>${x.bal?'Hakediş öde':'Borç yok'}</button></div></div>`).join('')}</div>`:`<div class="card"><p class="muted sm" style="margin:0">Henüz danışman yok. “+ Danışman” ile ekle; komisyon girerken danışman seçince hakediş otomatik hesaplanır.</p></div>`}
   <div class="card" data-acc="d-grp" data-open="1" data-sum="${GL.length} grup"><h3>Komisyon dağılımı</h3>
    <div class="chips seg" style="margin:0 0 12px">${[['firma','Firma'],['proje','Proje'],['dan','Danışman'],['mulk','Mülk'],['mah','Mahalle']].map(([k,l])=>`<button class="chip ${danGrp===k?'on':''}" data-dgrp="${k}">${l}</button>`).join('')}</div>
    ${GL.length?`<div class="glist">${GL.slice(0,12).map((g,i)=>`<div class="grow" style="--i:${i}"><div class="row-between"><span class="gk">${esc(g.k)}</span><b>${TL.format(g.sum)}</b></div><div class="gbar"><i style="width:${Math.max(3,Math.round(g.sum/gmax*100))}%"></i></div><small class="muted">${g.n} işlem · %${tot?Math.round(g.sum/tot*100):0}</small></div>`).join('')}</div>`:`<p class="muted sm" style="margin:0">${PER_L[danPer]} komisyon kaydı yok.</p>`}</div>
   <div class="card" data-acc="d-pend" data-open="1" data-sum="${pk.length} bekleyen"><h3>Tahsil edilmemiş komisyonlar</h3>
    ${pk.length?`<div class="list">${pk.map((p,i)=>evRow({k:'plan',id:p.id,date:p.date,dir:'in',title:p.title+(p.dan&&!p.title.includes(p.dan)?' · '+p.dan:''),amount:+p.amount,area:'ofis',done:false,ym:ymOf(p.date)},i)).join('')}</div>`:'<p class="muted sm" style="margin:0">Bekleyen komisyon yok. Takvim’den “Vadeli gelir” ekleyebilirsin.</p>'}</div>`;
  accify($('#v-danisman'));countUps($('#v-danisman'))}
function danPaySheet(n){openSheet(`<div class="wz-head"><span></span><b class="sm muted">Pay oranı</b><button type="button" data-close aria-label="Kapat">${IC.x}</button></div>
   <h2 id="sheetTitle" class="q">${esc(n)} komisyonun yüzde kaçını alıyor?</h2>
   <div class="ctiles">${PAY_OPTS.map((v,i)=>`<button type="button" class="ct ${payOf(n)===v?'sel':''}" data-pv="${v}" style="--i:${i}"><b class="serif" style="font-size:26px;line-height:1">%${v}</b><small class="muted">100 bin → ${TL.format(1000*v)}</small></button>`).join('')}</div>
   <p class="note">Yeni oran bundan sonraki komisyonlara uygulanır. Kayıtlı komisyonlar girildiği andaki oranla kalır.</p>`,root=>{root.addEventListener('click',e=>{const b=e.target.closest('[data-pv]');if(!b)return;setPay(n,+b.dataset.pv);closeSheet();render();toast(`${n}: pay oranı %${b.dataset.pv}`)})})}
function danPayNow(n){const x=danSt(n,'tum');if(!x.bal)return;let buf=bufOf(x.bal);
  openSheet(`<div class="wz-head"><span></span><b class="sm muted">Hakediş ödemesi</b><button type="button" data-close aria-label="Kapat">${IC.x}</button></div>
   <h2 id="sheetTitle" class="q">${esc(n)} kişisine ne kadar ödüyorsun?</h2>
   <p class="muted sm" style="margin:-6px 0 10px">Kalan hakediş ${TL.format(x.bal)}</p>
   <div class="disp" id="disp">${bufShow(buf)}</div>
   <div class="quick"><button type="button" class="chip" data-q="${x.bal}">Tamamı</button><button type="button" class="chip" data-q="${Math.round(x.bal/2)}">Yarısı</button>${x.bal>10000?`<button type="button" class="chip" data-q="10000">${TL.format(10000)}</button>`:''}</div>
   ${kpHtml()}
   <div class="actions"><button type="button" class="btn primary" id="dpOk">${I.check}<span>Ödendi olarak kaydet</span></button></div>`,root=>{
    const upd=()=>{const dd=$('#disp',root);dd.textContent=bufShow(buf);dd.classList.toggle('zero',!buf);$('#dpOk',root).disabled=!(bufVal(buf)>0)};
    root.addEventListener('click',e=>{const t=e.target,k=t.closest('[data-k]');if(k){buf=kpPress(buf,k.dataset.k);upd();return}
      const q=t.closest('[data-q]');if(q){buf=bufOf(+q.dataset.q);upd();return}
      if(t.closest('#dpOk')){const v=bufVal(buf);if(!(v>0))return;const id=uid();store.put('tx',{id,type:'gider',area:'ofis',cat:'Danışman payı',amount:v,date:TODAY,note:`${n} · hakediş ödemesi`,dan:n});closeSheet();render();toast(`${n}: ${TL.format(v)} hakediş ödendi`,()=>{store.del('tx',id);render()})}})})}
function danDetail(n){const d=D(),x=danSt(n);const kom=d.tx.filter(t=>isKom(t)&&t.dan===n&&inPer(t.date)).sort((a,b)=>b.date.localeCompare(a.date)),pays=d.tx.filter(t=>t.cat==='Danışman payı'&&t.dan===n&&inPer(t.date)).sort((a,b)=>b.date.localeCompare(a.date));
  const row=(t,i,r)=>`<button class="item" data-tx="${esc(t.id)}" style="--i:${i}"><span class="ic" style="--c:${catColor(t.cat)}">${esc(t.cat.charAt(0))}</span><span><b>${esc(t.note||t.cat)}</b><small>${dayLabel(t.date)}${r?' · '+r:''}</small></span><span class="amt ${t.type==='gelir'?'in':'out'}">${t.type==='gelir'?'+':'−'}${TL2.format(+t.amount)}</span></button>`;
  openSheet(`<div class="wz-head"><span></span><b class="sm muted">${PER_L[danPer]}</b><button type="button" data-close aria-label="Kapat">${IC.x}</button></div>
   <h2 id="sheetTitle" class="q">${esc(n)}</h2>
   <div class="dc-s" style="margin-bottom:14px"><div><small>Komisyon</small><b>${TL.format(x.kom)}</b></div><div><small>Hakediş</small><b>${TL.format(x.hak)}</b></div><div><small>Ödenen</small><b>${TL.format(x.paid)}</b></div></div>
   <span class="eyebrow">Komisyonlar</span>${kom.length?`<div class="list" style="margin:6px 0 14px">${kom.map((t,i)=>row(t,i,`payı %${t.danPay!=null?t.danPay:payOf(n)} · ${TL.format(hakOf(t))}`)).join('')}</div>`:'<p class="muted sm">Bu dönemde komisyon yok.</p>'}
   <span class="eyebrow">Hakediş ödemeleri</span>${pays.length?`<div class="list" style="margin-top:6px">${pays.map((t,i)=>row(t,i,'')).join('')}</div>`:'<p class="muted sm">Bu dönemde ödeme yok.</p>'}`,()=>{})}
function danNew(){openSheet(`<div class="wz-head"><span></span><b class="sm muted">Ekip</b><button type="button" data-close aria-label="Kapat">${IC.x}</button></div>
   <h2 id="sheetTitle" class="q">Yeni danışman</h2>
   <div class="vline"><input id="dnIn" maxlength="40" placeholder="Ad soyad" autocomplete="off"></div>
   <span class="eyebrow" style="display:block;margin:16px 0 8px">Komisyondan payı</span>
   <div class="quick" id="dnPay">${[30,40,50,60].map(v=>`<button type="button" class="chip ${v===DAN_DEF?'on':''}" data-np="${v}">%${v}</button>`).join('')}</div>
   <div class="actions"><button type="button" class="btn primary" id="dnOk">${I.check}<span>Ekle</span></button></div>`,root=>{let pv=DAN_DEF;const inp=$('#dnIn',root);setTimeout(()=>inp.focus(),350);
    const ok=()=>{const n=addTeam(inp.value);if(!n){inp.focus();return}setPay(n,pv);closeSheet();render();toast(`${n} ekibe eklendi · pay %${pv}`)};
    root.addEventListener('click',e=>{const b=e.target.closest('[data-np]');if(b){pv=+b.dataset.np;$$('[data-np]',root).forEach(x=>x.classList.toggle('on',x===b));return}if(e.target.closest('#dnOk'))ok()});
    inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();ok()}})})}
/* ---------- açılır sekmeler ---------- */
const CHEV='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
function accify(root){if(!root)return;root.querySelectorAll('.card[data-acc]').forEach(el=>{const key=el.dataset.acc,head=el.firstElementChild;if(!head)return;
  const det=document.createElement('details');det.className=el.className+' acc';det.dataset.acc=key;if(el.id)det.id=el.id;
  const pa=prefs.acc||{};det.open=key in pa?!!pa[key]:el.dataset.open==='1';
  const sum=document.createElement('summary');sum.appendChild(head);const r=document.createElement('span');r.className='acc-r';r.textContent=el.dataset.sum||'';sum.appendChild(r);const ch=document.createElement('span');ch.className='acc-chev';ch.innerHTML=CHEV;sum.appendChild(ch);
  const body=document.createElement('div');body.className='acc-b';while(el.firstChild)body.appendChild(el.firstChild);
  det.appendChild(sum);det.appendChild(body);el.replaceWith(det)})}
document.addEventListener('toggle',e=>{const d=e.target;if(!(d instanceof HTMLDetailsElement)||!d.dataset.acc)return;prefs.acc={...(prefs.acc||{}),[d.dataset.acc]:d.open};ls.set('denge.prefs',prefs);
  if(d.open&&d.dataset.acc==='wk'){const w=$('#wk',d);if(w){w.classList.remove('go');void w.offsetWidth;requestAnimationFrame(()=>requestAnimationFrame(()=>w.classList.add('go')))}}},true);
document.addEventListener('click',e=>{if(e.target.closest('summary')&&e.target.closest('summary button, summary a, summary input'))e.preventDefault()},true);

/* ---------- abonelik paneli ---------- */
const UT_IC={elektrik:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M13 2 5 13h6l-1 9 8-11h-6z"/></svg>',dogalgaz:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3c3 4 6 6.5 6 10.5A6 6 0 0 1 6 13.5C6 10 9 8 9 5c1.5 1 2.5 2.5 3 4 .5-2 0-4 0-6z"/></svg>',internet:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1.2" fill="currentColor"/></svg>',su:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/></svg>',telefon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>'};
let subTab='ev';
function renderAbone(){const L=S.bills.filter(b=>b.area===subTab&&(b.subNo||utilType(b)));
  const missing=SUB_TPL[subTab].filter(([n])=>!S.bills.some(b=>b.area===subTab&&utilType(b)===utilType({name:n,cat:''})));
  const cnt=a=>S.bills.filter(b=>b.area===a&&b.subNo).length;
  $('#v-abone').innerHTML=`<div class="row-between"><div><span class="eyebrow">Panel</span><h2>Abonelikler</h2></div><a class="chip" href="#veri">${I.left.replace('width="22" height="22"','width="16" height="16" style="vertical-align:-3px"')} Ayarlar</a></div>
   <div class="chips scope" style="margin:14px 0 6px">${['ev','ofis'].map(a=>`<button class="chip ${subTab===a?'on':''}" data-subtab="${a}">${a==='ev'?'Ev':'Ofis'} <em class="cnum">${cnt(a)}</em></button>`).join('')}</div>
   <div class="subgrid">${L.map((b,i)=>{const ut=utilType(b);return`<div class="subtile ${b.subNo?'':'empty'}" style="--i:${i}"><button class="subt-main" data-sub="${esc(b.id)}"><span class="subt-ic">${UT_IC[ut]||I.ledger}</span><b>${esc(UT_L[ut]||b.name)}</b><small>${esc(b.provider||(b.subNo?'Kurum seçilmedi':'Numara yok'))}</small><span class="subt-no">${b.subNo?esc(b.subNo):'+ Numara ekle'}</span></button>${b.subNo?`<button class="subt-cp" data-copy="${esc(b.subNo)}" aria-label="Kopyala">${I.copy}<span>Kopyala</span></button>`:''}</div>`}).join('')}
    ${missing.map(([n,c],i)=>`<button class="subtile add" data-subnew="${subTab}|${esc(n)}|${esc(c)}" style="--i:${L.length+i}"><span class="subt-ic">${UT_IC[utilType({name:n,cat:''})]||I.plus}</span><b>${esc(UT_L[utilType({name:n,cat:''})]||n)}</b><small>Abonelik ekle</small><span class="subt-no">${I.plus.replace('<svg','<svg width="14" height="14" style="vertical-align:-2px"')} Ekle</span></button>`).join('')}</div>
   ${!L.length&&!missing.length?'<p class="muted sm">Bu alanda abonelik yok.</p>':''}
   <p class="note" style="margin-top:14px">Numaralar fatura girişinde ve takvimde de görünür. Değiştirmek için karta dokun.</p>`}
/* ---------- veri bütünlüğü ---------- */
function healData(){return 0;} // No destructive background repair. Explicit local audit reports discrepancies.
/* ---------- veri şeması ve otomatik taşıma ---------- */
const SCHEMA=5;
const GELIR_MAP={'Satış komisyonu':'Komisyon','Kiralama komisyonu':'Komisyon','Danışmanlık':'Diğer gelirler','Değerleme':'Diğer gelirler','Kira geliri':'Diğer gelirler','Maaş':'Diğer gelirler','Yatırım':'Diğer gelirler','Diğer':'Diğer gelirler'};
const metaV=()=>+((S.cfgs.find(c=>c.id==='cfg-meta')||{}).v||0);
function migrateSchema(){if((!S.tx.length&&!S.bills.length&&!S.plans.length)||metaV()>=SCHEMA)return 0;let n=0;
  for(const t of [...S.tx]){const o={...t};let ch=false;
    if(typeof o.amount!=='number'){o.amount=+o.amount||0;ch=true}
    if(o.type==='gelir'){if(o.area!=='ofis'){o.area='ofis';ch=true}if(GELIR_MAP[o.cat]){if(!o.note)o.note=o.cat;o.cat=GELIR_MAP[o.cat];ch=true}}
    if(o.type==='gider'&&o.cat==='Ulaşım'&&/benzin|yakıt|akaryakıt|motorin|opet|shell/i.test(o.note||'')){o.cat='Benzin';ch=true}
    if(ch){store.put('tx',o);n++}}
  for(const b of [...S.bills]){const o={...b,paid:{...(b.paid||{})}};let ch=!b.paid;
    if(!o.kind){o.kind=INV_CATS.includes(o.cat)?'i':'f';ch=true}
    const dd=Math.min(31,Math.max(1,Math.round(+o.day)||1));if(dd!==o.day){o.day=dd;ch=true}
    if(typeof o.amount!=='number'){o.amount=+o.amount||0;ch=true}
    if(ch){store.put('bill',o);n++}}
  for(const pl of [...S.plans]){const o={...pl};let ch=false;
    if(o.dir!=='in'&&o.dir!=='out'){o.dir='out';ch=true}
    if(o.dir==='in'&&GELIR_MAP[o.cat]){o.cat=GELIR_MAP[o.cat];ch=true}
    if(ch){store.put('plan',o);n++}}
  store.put('cfg',{id:'cfg-meta',v:SCHEMA,at:TODAY});return n}
function maintain(){let n=0;try{n+=migrateSchema()}catch(e){}try{n+=healData()||0}catch(e){}return n}

/* ---------- tutar kontrolü ---------- */
function typicalAmt(cat,billId){const L=S.tx.filter(t=>billId?t.billId===billId:t.cat===cat).map(t=>+t.amount).filter(a=>a>0).sort((a,b)=>a-b);return L.length?L[Math.floor(L.length/2)]:0}
function amtWarn(a,ref){if(!(a>0))return'';if(ref>0&&(a>ref*3||a<ref/3))return`Genelde ${TL.format(ref)} civarı; ${TL.format(a)} doğru mu?`;if(!ref&&a>=1e6)return`${TL.format(a)} çok yüksek bir tutar, doğru mu?`;return''}

/* ---------- harcama limitleri ---------- */
const LIM_DEF={ev:30000,ofis:75000};
const limits=()=>({...LIM_DEF,...((S.cfgs.find(c=>c.id==='cfg-limits')||{}).limits||{})});
const spentIn=(area,ym,d=D())=>d.tx.filter(x=>x.type==='gider'&&x.area===area&&ymOf(x.date)===ym).reduce((a,x)=>a+(+x.amount||0),0);
function limitsCardHtml(ym,d){const L=limits();const areas=['ev','ofis'].filter(a=>st.area==='all'||st.area===a);
  return`<div class="card" data-acc="lim" data-sum="${areas.map(a=>(a==='ev'?'Ev':'Ofis')+' %'+Math.round((L[a]?spentIn(a,ym,d)/L[a]:0)*100)).join(' · ')}"><div class="row-between"><div><span class="eyebrow">Kontrol</span><h3 style="margin:0">Harcama limitleri</h3></div><button class="lnk" data-act="limEdit">Düzenle</button></div>
   <div class="lim">${areas.map(a=>{const sp=spentIn(a,ym,d),lm=L[a]||0,r=lm?sp/lm:0;const cls=r>=1?'over':r>=.85?'warn':'';
     return`<button class="lim-row" data-act="limEdit"><div class="lim-h"><span>${a==='ev'?'Ev':'Ofis'}</span><small>${TL.format(sp)} / ${TL.format(lm)}</small></div><div class="lim-bar"><i class="${cls}" style="width:${Math.min(100,Math.round(r*100))}%"></i></div><div class="lim-st ${r>=1?'over':''}">${r>=1?`Limit ${TL.format(sp-lm)} aşıldı`:`${TL.format(Math.max(0,lm-sp))} kaldı · %${Math.round(r*100)}`}</div></button>`}).join('')}</div>
   <p class="note" style="margin:0">Limitler takibi kolaylaştırır, kayıt yapmanı engellemez.</p></div>`}
function limitEdit(){openSheet(`<div class="wz-head"><span></span><b class="sm muted">Aylık harcama limiti</b><button type="button" data-close aria-label="Kapat">${IC.x}</button></div>
  <h2 id="sheetTitle" class="q">Hangi limiti değiştirelim?</h2><div class="tiles">${['ev','ofis'].map(a=>`<button type="button" class="tile ${a==='ofis'?'t-pea':''}" data-lim="${a}">${a==='ev'?IC.home:IC.office}<span><b>${TL.format(limits()[a])}</b><small>${a==='ev'?'Ev':'Ofis'} · aylık</small></span></button>`).join('')}</div>`,root=>{
  root.addEventListener('click',e=>{const t=e.target.closest('[data-lim]');if(!t)return;const a=t.dataset.lim;let buf=bufOf(limits()[a]);
    const p=$('#sheetBody');p.innerHTML=`<div class="wz-head"><span></span><b class="sm muted">${a==='ev'?'Ev':'Ofis'} limiti</b><button type="button" data-close aria-label="Kapat">${IC.x}</button></div><h2 class="q">${a==='ev'?'Ev':'Ofis'} için aylık limit</h2><div class="disp" id="disp">${bufShow(buf)}</div><div class="quick">${(a==='ev'?[20000,30000,40000,50000]:[50000,75000,100000,150000]).map(v=>`<button type="button" class="chip" data-q="${v}">${TL.format(v)}</button>`).join('')}</div>${kpHtml()}<button type="button" class="btn primary wide" id="limOk">${I.check}Kaydet</button>`;
    const upd=()=>{const d=$('#disp',p);d.textContent=bufShow(buf);d.classList.remove('bump');void d.offsetWidth;d.classList.add('bump')};
    p.onclick=ev=>{const k=ev.target.closest('[data-k]');if(k){buf=kpPress(buf,k.dataset.k);upd();return}const q=ev.target.closest('[data-q]');if(q){buf=bufOf(+q.dataset.q);upd();return}
      if(ev.target.closest('#limOk')){const L={...limits(),[a]:bufVal(buf)};store.put('cfg',{id:'cfg-limits',limits:L});closeSheet();render();toast(`${a==='ev'?'Ev':'Ofis'} limiti ${TL.format(L[a])} oldu`)}}},{once:true})})}
function limitNote(area){const L=limits()[area];if(!L)return'';const sp=spentIn(area,CUR,S);return sp>L?` · ${area==='ev'?'Ev':'Ofis'} limiti aşıldı`:sp>L*.85?` · ${area==='ev'?'Ev':'Ofis'} limitinin %${Math.round(sp/L*100)}'i doldu`:''}
/* ---------- fiş çek: kamera + okuma ---------- */
const RC_KW=[
  ['Benzin',/\b(?:opet|shell|petrol ofisi|benzin|motorin|dizel|mazot|akaryakıt|akaryakit|kurşunsuz|kursunsuz|bp|totalenergies|aytemiz|lukoil)\b/i],
  ['Market',/(?:^|[^\p{L}0-9])(?:migros|b[ıi]m|a101|şok|sok|carrefour|market|gross|gıda|süpermarket|file|macro)(?:$|[^\p{L}0-9])/iu],
  ['Elektrik',/elektr[iı]k|enerj[iı]sa|ck enerj[iı]/iu],
  ['Doğalgaz',/do[ğg]al\s*gaz|esgaz|[iı][gğ]da[şs]|ba[şs]kent\s*gaz|[iı]zmir\s*gaz/iu],
  ['Ulaşım',/\b(?:taksi|otopark)\b/i],
  ['Eğlence',/\b(?:restoran|restaurant|lokanta|kahve|coffee|cafe|kafe|pizza|burger|döner|starbucks)\b/i],
  ['Su',/\b(?:eski|aski|iski|su idaresi)\b/i],
  ['İnternet',/\b(?:türk telekom|superonline|turknet|internet)\b/i],
  ['Telefon',/\b(?:turkcell|vodafone|türk telekom mobil)\b/i],
  ['Sağlık',/\b(?:eczane|hastane|klinik|medikal)\b/i],
  ['Kırtasiye',/\b(?:kırtasiye|toner|kalem|yazıcı|kartvizit)\b/i],
  ['Aidat',/\b(?:aidat|site yönetimi|apartman yönetimi)\b/i],
  ['Vergi',/\b(?:vergi|stopaj|harç|kdv)\b/i]
];
function normalizeSubscriberNo(value){
  const no=String(value??'').normalize('NFKC').toUpperCase().replace(/[\s./-]+/g,'');
  return /^(?=[A-Z0-9]*\d)[A-Z0-9]{1,24}$/.test(no)?no:'';
}
function receiptSubscriberNumbers(text){
  const label=/(?:abonel[iı]k|abone|s[öo]zle[şs]me(?:[ \t]+hesap)?|tes[iı]sat|m[üu][şs]ter[iı])[ \t]*(?:numara(?:s[iı])?|no\.?)(?:[ \t]*[:#=–-])?[ \t]*(?:\n[ \t]*)?((?:[A-Z]{1,8}[ \t-]*)?\d[A-Z0-9]*(?:[ \t./-]+\d[A-Z0-9]*)*)/giu;
  return [...new Set([...text.matchAll(label)].map(match=>normalizeSubscriberNo(match[1])).filter(Boolean))];
}
function receiptSubscription(receipt){
  if(!receipt.subscriberNos.length)return null;
  const knownType=receipt.cat==='Elektrik'?'elektrik':receipt.cat==='Doğalgaz'?'dogalgaz':null;
  if(receipt.cat&&!knownType&&!['Faturalar','Diğer','Vergi'].includes(receipt.cat))return null;
  const matches=S.bills.filter(b=>{
    const type=utilType(b);
    return (type==='elektrik'||type==='dogalgaz')&&(!knownType||type===knownType)&&receipt.subscriberNos.includes(normalizeSubscriberNo(b.subNo));
  });
  return matches.length===1?matches[0]:null;
}
function parseMoney(v){let s=String(v||'').replace(/[^0-9,.-]/g,'').trim();if(!s)return null;const lc=s.lastIndexOf(','),ld=s.lastIndexOf('.');
  if(lc>=0&&ld>=0)s=lc>ld?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'');else if(lc>=0){const t=s.length-lc-1;s=t===3&&s.indexOf(',')===lc?s.replace(',',''):s.replace(/\./g,'').replace(',','.')}else if(ld>=0){const t=s.length-ld-1;if(t===3&&s.indexOf('.')===ld)s=s.replace('.','');else if(t>3||s.split('.').length>2)s=s.replace(/\./g,'')}
  const n=Number(s);return Number.isFinite(n)&&n>0?n:null}
function parseReceiptText(text){const raw=String(text||'').replace(/\r/g,'\n');const lines=raw.split(/\n+/).map(x=>x.trim()).filter(Boolean);const am=[];
  const re=/(?:genel\s*toplam|ödenecek\s*tutar|toplam\s*tutar|ödenecek|toplam|total|tutar)[^\n\d]{0,30}(?:₺|tl|try)?\s*([\d.,]+)/gi;
  for(const l of lines){let m;re.lastIndex=0;while((m=re.exec(l))){const a=parseMoney(m[1]);if(a)am.push({a,w:/genel\s*toplam|ödenecek|toplam|total/i.test(l)?3:1})}}
  for(let i=0;i<lines.length-1;i++)if(/^(?:genel\s*)?toplam|ödenecek|total/i.test(lines[i])){const h=lines[i+1].match(/(\d[\d.,]*)/);const a=h&&parseMoney(h[1]);if(a)am.push({a,w:2})}
  am.sort((x,y)=>y.w-x.w||y.a-x.a);
  const dm=raw.match(/\b(0?[1-9]|[12]\d|3[01])[.\/-](0?[1-9]|1[0-2])[.\/-](20\d{2}|\d{2})\b/);let date=null;if(dm){const y=dm[3].length===2?'20'+dm[3]:dm[3];date=`${y}-${pad(+dm[2])}-${pad(+dm[1])}`;if(date>TODAY)date=null}
  const merchant=(lines.find(l=>/[a-zA-ZğüşöçıİĞÜŞÖÇ]/.test(l)&&!/^(tarih|saat|fiş|fatura|vergi|vkn|toplam|kdv|kasiyer|tutar|no[:\s])/i.test(l)&&l.length>=3)||'').slice(0,60);
  const low=raw.toLocaleLowerCase('tr');let cat='';for(const[c,r]of RC_KW)if(r.test(low)){cat=c;break}
  return{amount:am[0]?Math.round(am[0].a*100)/100:0,date:isDate(date)?date:null,merchant,cat,subscriberNos:receiptSubscriberNumbers(raw)}}
async function loadOCR(){if(window.Tesseract)return;await new Promise((res,rej)=>{const sc=document.createElement('script');sc.src='./assets/ocr/tesseract.min.js';sc.onload=res;sc.onerror=()=>rej(new Error('OCR yüklenemedi'));document.head.append(sc)})}
async function readReceipt(blob,status){
  if(sampleFn&&sampleImg){status('Claude fişi okuyor…');const all=[...new Set([...CATS.gider.ev,...CATS.gider.ofis])];
    const r=await sampleFn.json(`Görseldeki Türkiye fişini veya faturasını oku. Yalnızca JSON döndür: {"tutar": ödenecek toplam TL olarak sayı veya null, "tarih": belge tarihi "YYYY-MM-DD" veya null, "isyeri": kısa işletme adı, "kategori": şu değerlerden biri: ${all.join(', ')}, "abone_nos": belgede açıkça Abone, Tesisat veya Sözleşme Hesap numarası olarak yazan değerlerin metin dizisi}. Numaraların başındaki sıfırları koru. Numara yoksa boş dizi döndür. Akaryakıt harcaması için Benzin kategorisini seç.`,{images:[blob],modelTier:'quick'});
    const subscriberNos=Array.isArray(r?.abone_nos)?r.abone_nos.map(normalizeSubscriberNo).filter(Boolean):[];
    return{amount:positiveAmount(r?.tutar)?Math.round(+r.tutar*100)/100:0,date:isDate(r?.tarih)&&r.tarih<=TODAY?r.tarih:null,merchant:String(r?.isyeri||'').slice(0,60),cat:all.includes(r?.kategori)?r.kategori:'',subscriberNos}}
  status('Fiş cihazda okunuyor… (ilk seferde biraz sürebilir)');await loadOCR();let w;
  const options={workerPath:location.origin+'/assets/ocr/worker.min.js',corePath:location.origin+'/assets/ocr',langPath:location.origin+'/assets/ocr',workerBlobURL:false,cacheMethod:'none',gzip:false};
  try{try{w=await Tesseract.createWorker('tur+eng',1,options)}catch(_){w=await Tesseract.createWorker('eng',1,options)}const res=await w.recognize(blob);return parseReceiptText(res?.data?.text||'')}finally{if(w)await w.terminate()}}
function receiptExpenseForm(receipt,area){
  const cat=CATS.gider[area].includes(receipt.cat)?receipt.cat:(['Su','İnternet','Telefon'].includes(receipt.cat)&&area==='ofis'?'Faturalar':'');
  txForm(null,{type:'gider',area,cat,amount:receipt.amount,date:receipt.date||TODAY,note:receipt.merchant,receipt:true});
  toast(receipt.amount?(receipt.cat==='Benzin'?'Benzin fişi · Ofis seçildi':'Fiş okundu, kontrol edip kaydet'):'Tutar okunamadı, tuşlarla gir');
}
function receiptAreaForm(receipt,subscription){
  const suggested=subscription?.area;
  const context=[receipt.merchant,receipt.cat,receipt.amount?TL2.format(receipt.amount):''].filter(Boolean).join(' · ');
  const hint=subscription?`<p class="note receipt-context">Kayıtlı abonelik eşleşti · ${esc(subscription.name)} · ${suggested==='ev'?'Ev':'Ofis'}</p>`
    :receipt.subscriberNos.length?`<p class="note receipt-context">Abone numarası kayıtlı bir abonelikle eşleşmedi.</p>`:'';
  openSheet(`<div class="wz-head"><span></span><b class="sm muted">Fiş / fatura</b><button type="button" data-close aria-label="Kapat">${IC.x}</button></div>
    <h2 id="sheetTitle" class="q">Bu gider kime ait?</h2>
    ${context?`<p class="note receipt-context">${esc(context)}</p>`:''}${hint}
    <div class="tiles">
      <button type="button" class="tile ${suggested==='ev'?'sel':''}" data-receipt-area="ev">${IC.home}<span><b>Ev için</b><small>${suggested==='ev'?'Abone numarasına göre önerildi':'Kişisel bütçe'}</small></span></button>
      <button type="button" class="tile ${suggested==='ofis'?'sel':''}" data-receipt-area="ofis">${IC.office}<span><b>Ofis için</b><small>${suggested==='ofis'?'Abone numarasına göre önerildi':'İşletme bütçesi'}</small></span></button>
    </div>`,root=>{
    root.addEventListener('click',e=>{const button=e.target.closest('[data-receipt-area]');if(button)receiptExpenseForm(receipt,button.dataset.receiptArea)});
  });
}
async function handleReceipt(blob,root){
  const status=$('#rcStat',root);
  const active=()=>sheetActive(root);
  try{
    const receipt=await readReceipt(blob,t=>{status.innerHTML=`<span class="spin"></span>${esc(t)}`});
    if(!active())return;
    if(receipt.cat==='Benzin'){receiptExpenseForm(receipt,'ofis');return}
    const subscription=receiptSubscription(receipt);
    if(subscription)receipt.cat=UT_L[utilType(subscription)];
    receiptAreaForm(receipt,subscription);
  }catch(e){if(active())status.textContent='Fiş okunamadı. Daha net bir fotoğrafla dene ya da elle gir.'}
}
let camStream=null;const stopCam=()=>{if(camStream){camStream.getTracks().forEach(t=>t.stop());camStream=null}};
function receiptFlow(){const canLive=STANDALONE&&navigator.mediaDevices&&navigator.mediaDevices.getUserMedia;const canRead=(sampleFn&&sampleImg)||STANDALONE;
  if(!canRead){toast('Fiş okuma bu görünümde kullanılamıyor; Gider ekle ile devam et.');return}
  openSheet(`<div class="wz-head"><span></span><b class="sm muted">Akıllı kayıt</b><button type="button" data-close aria-label="Kapat">${IC.x}</button></div>
   <h2 id="sheetTitle" class="q">Fiş veya fatura oku</h2><p class="note" style="margin:-8px 2px 12px">Fotoğraf çek; tutar, tarih, işyeri ve kategori dolsun.</p>
   <div class="camv" id="camv">${canLive?'<video id="camVid" autoplay playsinline muted></video><div class="frame"></div><div class="scanl"></div>':`<div class="cam-e">${I.cam.replace('<svg','<svg width="48" height="48" style="color:#D7A27B"')}<p>Fişi düz bir yere koy, iyi ışıkta çek.</p></div>`}</div>
   <div class="cam-ctl">${canLive?'<button type="button" class="btn primary" id="camShot" disabled>Fotoğraf çek</button>':'<button type="button" class="btn primary" id="camNative">Kamerayı aç</button>'}<button type="button" class="btn ghost" id="camGal">Galeriden seç</button><button type="button" class="btn ghost" id="camManual">Elle gir</button></div>
   <input type="file" id="camFile" accept="image/*" capture="environment" hidden><input type="file" id="galFile" accept="image/*" hidden>
   <div class="reading" id="rcStat" hidden></div>`,async root=>{
    let reading=false;
    const status=$('#rcStat',root);
    const take=async (blob,ready=false)=>{
      if(reading||!sheetActive(root))return;
      reading=true;
      stopCam();
      status.hidden=false;
      try{const image=ready?blob:await shrink(blob);if(sheetActive(root))await handleReceipt(image,root)}
      catch(e){status.textContent='Fotoğraf açılamadı. Başka bir görüntü seçmeyi dene.'}
      finally{reading=false}
    };
    root.addEventListener('click',async e=>{if(e.target.closest('#camNative')){$('#camFile',root).click();return}if(e.target.closest('#camGal')){$('#galFile',root).click();return}
      if(e.target.closest('#camManual')){stopCam();closeSheet();setTimeout(()=>txForm(null,{type:'gider'}),420);return}
      if(e.target.closest('#camShot')){const v=$('#camVid',root);if(reading||!v?.videoWidth)return;const c=document.createElement('canvas');const k=Math.min(1,1600/v.videoWidth);c.width=Math.round(v.videoWidth*k);c.height=Math.round(v.videoHeight*k);c.getContext('2d').drawImage(v,0,0,c.width,c.height);c.toBlob(b=>{if(b)take(b,true)},'image/jpeg',.85)}});
    for(const id of ['#camFile','#galFile'])$(id,root).onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)take(f)};
    if(canLive){try{const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1600}}});if(!sheetActive(root)||reading){stream.getTracks().forEach(t=>t.stop());return}camStream=stream;const v=$('#camVid',root);v.srcObject=stream;await v.play();$('#camShot',root).disabled=false}
      catch(err){if(!root.isConnected)return;const cv=$('#camv',root);cv.innerHTML=`<div class="cam-e">Kamera açılamadı. “Galeriden seç” ya da telefon kamerasını kullan.</div>`;const b=$('#camShot',root);if(FINANCE_APK){cv.textContent='Kamera açılamadı. Galeriden fotoğraf seçebilir veya elle girebilirsin.';b.hidden=true;}else{b.id='camNative';b.disabled=false;b.textContent='Telefon kamerası';}}}})}

/* ---------- ana ekran ---------- */
function weekRange(){const d=new Date(NOW.getFullYear(),NOW.getMonth(),NOW.getDate());const wd=(d.getDay()+6)%7;const s=new Date(d);s.setDate(d.getDate()-wd);const e=new Date(s);e.setDate(s.getDate()+6);return[iso(s),iso(e)]}
const shortD=s=>{const[,m,dd]=s.split('-').map(Number);return dd+' '+AY[m-1].slice(0,3)};
const ARW={up:'<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 10V2M2.5 5.5 6 2l3.5 3.5"/></svg>',dn:'<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 2v8M2.5 6.5 6 10l3.5-3.5"/></svg>'};
function ringHtml(cats,tot,ws,we){const R=76,C=2*Math.PI*R;let acc=0;
  const segs=cats.map(([c,v],i)=>{const p=v/tot,len=Math.max(0,p*C-(cats.length>1?3:0)),s=`<circle class="wkseg" data-i="${i}" cx="100" cy="100" r="${R}" style="stroke:${COLS[i]};stroke-dashoffset:${(-acc*C).toFixed(2)};--len:${len.toFixed(2)};--gap:${(C-len).toFixed(2)};--d:${(acc*.8).toFixed(2)}s"/>`;acc+=p;return s}).join('');
  return`<div class="wk ch" id="wk"><div class="wkring"><svg viewBox="0 0 200 200" role="img" aria-label="Bu haftanın harcama dağılımı">
    <defs><radialGradient id="og"><stop offset="0" stop-color="#D7A27B"/><stop offset="1" stop-color="#D7A27B" stop-opacity="0"/></radialGradient></defs>
    <circle class="wkticks" cx="100" cy="100" r="95"/>
    <g class="wkrot"><circle class="wktrack" cx="100" cy="100" r="${R}"/>${segs}</g>
    <g class="orbit"><circle cx="100" cy="5" r="11" fill="url(#og)"/><circle cx="100" cy="5" r="3.6" fill="#B6764D"/></g></svg>
    <div class="wkc"><small id="wkL">${tot?'Bu hafta harcama':'Bu hafta'}</small><b id="wkV" data-count="${tot}" data-k="wk">${TL.format(tot)}</b><span id="wkP">${shortD(ws)} – ${shortD(we)}</span></div></div>
    ${tot?`<div class="wkleg">${cats.map(([c,v],i)=>`<button type="button" data-wi="${i}" style="--i:${i}"><i style="background:${COLS[i]}"></i>${esc(c)} <em>%${Math.round(v/tot*100)}</em></button>`).join('')}</div>`:`<p class="note" style="text-align:center">Bu hafta henüz harcama yok.</p>`}</div>`}
function bindRing(el,cats,tot,ws,we){if(!el)return;let sel=-1;
  const set=i=>{sel=sel===i?-1:i;el.classList.toggle('picked',sel>=0);$$('.wkseg',el).forEach(x=>x.classList.toggle('on',+x.dataset.i===sel));$$('[data-wi]',el).forEach(x=>x.classList.toggle('on',+x.dataset.wi===sel));
    if(sel<0){$('#wkL',el).textContent='Bu hafta harcama';$('#wkV',el).textContent=TL.format(tot);$('#wkP',el).textContent=`${shortD(ws)} – ${shortD(we)}`}else{const[c,v]=cats[sel];$('#wkL',el).textContent=c;$('#wkV',el).textContent=TL.format(v);$('#wkP',el).textContent=`haftanın %${Math.round(v/tot*100)}'i`}};
  el.addEventListener('click',e=>{const t=e.target.closest('[data-i],[data-wi]');if(!t)return;set(+(t.dataset.i??t.dataset.wi))});
  requestAnimationFrame(()=>requestAnimationFrame(()=>el.classList.add('go')))}

const REPORT_LABELS={day:'Günlük',week:'Haftalık',month:'Aylık',year:'Yıllık'};
const REPORT_UNITS={day:'gün',week:'hafta',month:'ay',year:'yıl'};
const REPORT_CURRENT={day:TODAY,week:weekRange()[0],month:CUR,year:CUR.slice(0,4)};
const report={dates:{...REPORT_CURRENT},period:'day',type:'gelir',limit:30};
const reportDate=isoDate=>isoDate.slice(8)+'.'+isoDate.slice(5,7)+'.'+isoDate.slice(0,4);

function reportRange(period,date=report.dates[period]){
  if(period==='day')return {start:date,end:date,label:reportDate(date)};
  if(period==='week'){
    const end=addDays(date,6);
    return {start:date,end,label:reportDate(date)+' – '+reportDate(end)};
  }
  if(period==='year')return {start:date+'-01-01',end:date+'-12-31',label:date};
  return {start:date+'-01',end:date+'-'+pad(daysIn(date)),label:ymLabel(date)};
}

function reportGroups(transactions){
  return [
    {key:'income',label:'Gelir',area:'ofis',type:'gelir'},
    {key:'office',label:'Ofis ödemeleri',area:'ofis',type:'gider'},
    {key:'home',label:'Ev ödemeleri',area:'ev',type:'gider'}
  ].filter(group=>st.area==='all'||group.area===st.area).map(group=>({
    ...group,
    total:transactions.reduce((sum,tx)=>tx.type===group.type&&tx.area===group.area?sum+(+tx.amount||0):sum,0)
  }));
}

function reportChart(transactions){
  const groups=reportGroups(transactions);
  const volume=groups.reduce((sum,group)=>sum+group.total,0);
  const net=sumT(transactions,'gelir')-sumT(transactions,'gider');
  let offset=0;
  const arcs=groups.filter(group=>group.total>0).map(group=>{
    const share=group.total/volume*100;
    const arc=`<circle class="report-arc report-series-${group.key}" cx="100" cy="100" r="80" pathLength="100" stroke-dasharray="${share} ${Math.max(0,100-share)}" stroke-dashoffset="${-offset}"/>`;
    offset+=share;
    return arc;
  }).join('');
  return `<div class="report-card-body">
      <div class="report-ring">
        <svg viewBox="0 0 200 200" aria-hidden="true"><circle class="report-track" cx="100" cy="100" r="80"/><g transform="rotate(-90 100 100)">${arcs}</g></svg>
        <div class="report-ring-center"><span>Net durum</span><b>${TL2.format(net)}</b></div>
      </div>
      <ul class="report-legend">${groups.map(group=>`<li><i class="report-series-${group.key}" aria-hidden="true"></i><span>${group.label}</span><strong>${TL2.format(group.total)}</strong></li>`).join('')}</ul>
    </div>`;
}

function reportCard(period,range,transactions){
  const title=REPORT_LABELS[period];
  return `<section class="card report-card" data-report-card="${period}" aria-labelledby="report-${period}">
    <h3 id="report-${period}">${title}</h3>
    <div class="report-date">
      <button type="button" data-act="reportMove" data-period="${period}" data-dir="-1" aria-label="Önceki ${REPORT_UNITS[period]}">${I.left}</button>
      <span>${range.label}</span>
      <button type="button" data-act="reportMove" data-period="${period}" data-dir="1" aria-label="Sonraki ${REPORT_UNITS[period]}" ${report.dates[period]>=REPORT_CURRENT[period]?'disabled':''}>${I.right}</button>
    </div>
    ${reportChart(transactions)}
    <button type="button" class="report-card-action" data-act="reportSelect" data-period="${period}" aria-label="${title} hareketleri göster" aria-controls="report-transactions">Hareketleri göster</button>
  </section>`;
}

function overviewPeriodCard(period,range,transactions){
  const rows=transactions.filter(tx=>tx.date>=range.start&&tx.date<=range.end);
  const title=REPORT_LABELS[period];
  return `<div class="card" data-acc="${period}" data-sum="${range.label}">
    <div class="ch-head"><div><span class="eyebrow">${title}</span><h3 style="margin:0">Gelir ve ödemeler</h3></div></div>
    ${reportChart(rows)}
    <button type="button" class="report-card-action" data-act="openReports" data-period="${period}" aria-label="${title} hareketleri göster">Hareketleri göster</button>
  </div>`;
}

function reportTransactions(range,transactions){
  const income=report.type==='gelir';
  const rows=transactions.filter(tx=>tx.type===report.type).sort((a,b)=>b.date.localeCompare(a.date));
  const categories=new Map();
  for(const tx of rows){
    const label=tx.cat||'Diğer';
    categories.set(label,(categories.get(label)||0)+(+tx.amount||0));
  }
  const breakdown=[...categories].sort((a,b)=>b[1]-a[1]);
  return `<section class="card report-transactions" id="report-transactions" aria-labelledby="report-transactions-title">
    <div class="row-between report-transactions-header"><div><span class="eyebrow">${REPORT_LABELS[report.period]} · ${range.label}</span><h3 id="report-transactions-title" tabindex="-1">Hareket detayları</h3></div><strong class="report-total">${TL2.format(sumT(rows,report.type))}</strong></div>
    <div class="chips report-types" role="group" aria-label="Hareket türü">
      <button type="button" class="chip ${income?'on':''}" data-act="reportType" data-type-value="gelir" aria-pressed="${income}">Gelirler</button>
      <button type="button" class="chip ${income?'':'on'}" data-act="reportType" data-type-value="gider" aria-pressed="${!income}">Ödemeler</button>
    </div>
    ${rows.length?`<details class="report-categories"><summary>Kategori toplamları</summary><ul>${breakdown.map(([label,total])=>`<li><span>${esc(label)}</span><b>${TL2.format(total)}</b></li>`).join('')}</ul></details>
    <ul class="report-records">${rows.slice(0,report.limit).map(tx=>`<li class="report-record">
      <div><b>${esc(tx.cat||'Diğer')}</b><small><time datetime="${esc(tx.date)}">${reportDate(tx.date)}</time> · ${tx.area==='ev'?'Ev':'Ofis'}</small>${tx.note?`<p>${esc(tx.note)}</p>`:''}</div>
      <strong class="${income?'report-series-income':tx.area==='ev'?'report-series-home':'report-series-office'}">${TL2.format(+tx.amount||0)}</strong>
    </li>`).join('')}</ul>
    ${rows.length>report.limit?`<button type="button" class="btn ghost report-more" data-act="reportMore">Daha fazla göster <span>(${rows.length-report.limit})</span></button>`:''}`:`<p class="note">Bu dönem için ${income?'gelir':'ödeme'} kaydı yok.</p>`}
  </section>`;
}

function renderRapor(){
  const transactions=D().tx.filter(inArea);
  const reports=Object.keys(REPORT_LABELS).map(period=>{
    const range=reportRange(period);
    return {period,range,transactions:transactions.filter(tx=>tx.date>=range.start&&tx.date<=range.end)};
  });
  const selected=reports.find(entry=>entry.period===report.period);
  $('#v-rapor').innerHTML=`<div class="report-header">
    <a href="#ozet" class="report-back">${I.left} Genel duruma dön</a>
    <div class="row-between"><h2 id="report-title" tabindex="-1">Gelir ve ödeme raporları</h2>${areaChips()}</div>
  </div>
  <div class="report-grid">${reports.map(entry=>reportCard(entry.period,entry.range,entry.transactions)).join('')}</div>
  ${reportTransactions(selected.range,selected.transactions)}`;
}

function openReports(period='day'){
  report.dates={...REPORT_CURRENT,month:st.month,year:st.month.slice(0,4)};
  report.period=period;
  report.type=st.area==='ev'?'gider':'gelir';
  report.limit=30;
  location.hash='rapor';
}

function moveReport(period,direction){
  const current=report.dates[period];
  if(direction>0&&current>=REPORT_CURRENT[period])return;
  if(period==='day')report.dates.day=addDays(current,direction);
  else if(period==='week')report.dates.week=addDays(current,direction*7);
  else if(period==='month')report.dates.month=shiftYm(current,direction);
  else report.dates.year=String(+current+direction);
  if(report.period===period)report.limit=30;
  render();
  const card=$('[data-report-card="'+period+'"]');
  ($('[data-dir="'+direction+'"]:not(:disabled)',card)||$('[data-dir="-1"]',card)).focus({preventScroll:true});
}

function monoPath(P){const n=P.length;if(n<2)return n?`M${P[0][0]},${P[0][1]}`:'';const dx=[],dy=[],m=[],t=[];
  for(let i=0;i<n-1;i++){dx[i]=P[i+1][0]-P[i][0];dy[i]=P[i+1][1]-P[i][1];m[i]=dy[i]/dx[i]}
  t[0]=m[0];t[n-1]=m[n-2];for(let i=1;i<n-1;i++)t[i]=m[i-1]*m[i]<=0?0:(m[i-1]+m[i])/2;
  for(let i=0;i<n-1;i++){if(m[i]===0){t[i]=t[i+1]=0;continue}const a=t[i]/m[i],b=t[i+1]/m[i],h=a*a+b*b;if(h>9){const k=3/Math.sqrt(h);t[i]=k*a*m[i];t[i+1]=k*b*m[i]}}
  let d=`M${P[0][0].toFixed(1)},${P[0][1].toFixed(1)}`;for(let i=0;i<n-1;i++){const h=dx[i]/3;d+=`C${(P[i][0]+h).toFixed(1)},${(P[i][1]+t[i]*h).toFixed(1)} ${(P[i+1][0]-h).toFixed(1)},${(P[i+1][1]-t[i+1]*h).toFixed(1)} ${P[i+1][0].toFixed(1)},${P[i+1][1].toFixed(1)}`}return d}
function waveData(ym,d){const dim=daysIn(ym),isCur=ym===CUR,last=isCur?NOW.getDate():dim;const daily=Array(dim+1).fill(0);
  d.tx.filter(x=>ymOf(x.date)===ym&&inArea(x)).forEach(x=>{const k=+x.date.slice(8);if(k<=dim)daily[k]+=(x.type==='gelir'?1:-1)*(+x.amount||0)});
  const act=[0];for(let i=1;i<=dim;i++)act.push(act[i-1]+daily[i]);let proj=null;
  if(isCur&&last<dim){const pd=Array(dim+1).fill(0);events(TODAY,ym+'-'+pad(dim),d,true).filter(e=>!e.done&&ymOf(e.date)<=ym).forEach(e=>{const k=e.date<=TODAY?last+1:+e.date.slice(8);pd[k]+=(e.dir==='in'?1:-1)*e.amount});proj=[];proj[last]=act[last];for(let i=last+1;i<=dim;i++)proj[i]=proj[i-1]+pd[i]}
  return{dim,last,act,proj,isCur,end:proj?proj[dim]:act[last]}}
function waveChart(box,ym,w,animate){const tip=$('.wtip',box.parentElement);let anim=animate&&!RM(),raf=0;
  const draw=()=>{const W=box.clientWidth,H=box.clientHeight;if(!W)return;cancelAnimationFrame(raf);
    const L=10,R=14,T=30,B=24,iw=W-L-R,ih=H-T-B;const vals=[...w.act.slice(0,w.last+1),...(w.proj?w.proj.slice(w.last):[])];
    let mn=Math.min(0,...vals),mx=Math.max(0,...vals);if(mx===mn)mx=mn+1000;const pad=(mx-mn)*.12;mn-=mn<0?pad:0;mx+=pad;
    const X=k=>L+iw*k/w.dim,Y=v=>T+ih*(1-(v-mn)/(mx-mn)),y0=Y(0),z=(y0-T)/ih;
    const P=w.act.slice(0,w.last+1).map((v,k)=>[X(k),Y(v)]);const dl=monoPath(P);
    const area=dl+`L${P[P.length-1][0].toFixed(1)},${y0.toFixed(1)}L${P[0][0].toFixed(1)},${y0.toFixed(1)}Z`;
    const PP=w.proj?w.proj.map((v,k)=>v===undefined?null:[X(k),Y(v)]).filter(Boolean):null;
    const ticks=[1,8,15,22,w.dim].map(k=>`<text class="ax" x="${X(k)}" y="${H-6}" text-anchor="${k===w.dim?'end':'middle'}">${k}</text>`).join('');
    const tp=P[P.length-1];
    box.innerHTML=`<svg width="${W}" height="${H}" aria-label="Ay içindeki kasa akışı">
      <defs><linearGradient id="wa" gradientUnits="userSpaceOnUse" x1="0" y1="${T}" x2="0" y2="${T+ih}"><stop offset="0" stop-color="#142139" stop-opacity=".22"/><stop offset="${Math.max(0,Math.min(1,z)).toFixed(3)}" stop-color="#142139" stop-opacity=".02"/><stop offset="${Math.max(0,Math.min(1,z)).toFixed(3)}" stop-color="#BB6A5A" stop-opacity=".03"/><stop offset="1" stop-color="#BB6A5A" stop-opacity=".24"/></linearGradient>
      <linearGradient id="ws" gradientUnits="userSpaceOnUse" x1="0" y1="${T}" x2="0" y2="${T+ih}"><stop offset="${Math.max(0,Math.min(1,z)).toFixed(3)}" stop-color="#142139"/><stop offset="${Math.max(0,Math.min(1,z)).toFixed(3)}" stop-color="#BB6A5A"/></linearGradient>
      <clipPath id="wc"><rect id="wcr" x="0" y="0" width="${anim?0:W}" height="${H}"/></clipPath><filter id="wgl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter></defs>
      <line class="zl" x1="${L}" x2="${W-R}" y1="${y0}" y2="${y0}"/>${ticks}
      <g clip-path="url(#wc)"><path d="${area}" fill="url(#wa)"/></g>
      <path id="wl" class="wl" d="${dl}" stroke="url(#ws)"/>
      ${PP&&PP.length>1?`<path class="wp" d="${monoPath(PP)}" style="opacity:${anim?0:.9};transition:opacity .8s var(--ease)"/>`:''}
      <g id="lead" style="opacity:${anim?1:0}"><circle class="leadg" r="9" filter="url(#wgl)"/><circle class="lead" r="4"/></g>
      <g id="tdot" style="opacity:${anim?0:1};transition:opacity .4s"><circle class="tpulse" cx="${tp[0]}" cy="${tp[1]}" r="5"/><circle class="tdot" cx="${tp[0]}" cy="${tp[1]}" r="5"/></g>
      <g id="scr" style="display:none"><line class="scrub" y1="${T-6}" y2="${T+ih}"/><circle class="sdot" r="5"/></g>
      <rect id="whit" x="0" y="0" width="${W}" height="${H}" fill="transparent"/></svg>`;
    const sv=$('svg',box),lp=$('#wl',sv),len=lp.getTotalLength();
    if(anim){lp.style.strokeDasharray=len;lp.style.strokeDashoffset=len;const lead=$('#lead',sv),cr=$('#wcr',sv),t0=performance.now(),dur=1900;
      const ez=p=>p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2;
      const step=t=>{const p=Math.min(1,(t-t0)/dur),e=ez(p);lp.style.strokeDashoffset=len*(1-e);const pt=lp.getPointAtLength(len*e);lead.setAttribute('transform',`translate(${pt.x},${pt.y})`);cr.setAttribute('width',pt.x+1);
        if(p<1)raf=requestAnimationFrame(step);else{lead.style.transition='opacity .5s';lead.style.opacity=0;cr.setAttribute('width',W);lp.style.strokeDasharray='';$('#tdot',sv).style.opacity=1;const wp=$('.wp',sv);if(wp)wp.style.opacity=.9}};raf=requestAnimationFrame(step);anim=false}
    const scr=$('#scr',sv),hit=$('#whit',sv);const maxK=w.proj?w.dim:w.last;
    const show=ev=>{const r=sv.getBoundingClientRect(),x=ev.clientX-r.left;let k=Math.round((x-L)/iw*w.dim);k=Math.max(0,Math.min(maxK,k));const fut=k>w.last,v=fut?w.proj[k]:w.act[k];
      scr.style.display='';$('line',scr).setAttribute('x1',X(k));$('line',scr).setAttribute('x2',X(k));$('circle',scr).setAttribute('cx',X(k));$('circle',scr).setAttribute('cy',Y(v));
      tip.hidden=false;tip.style.left=Math.max(60,Math.min(W-60,X(k)))+'px';tip.innerHTML=`${k||1} ${AY[+ym.slice(5)-1].slice(0,3)} · <b>${v<0?'−':''}${TL.format(Math.abs(v))}</b>${fut?' · plan':''}`};
    hit.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||e.buttons)show(e)});hit.addEventListener('pointerdown',show);
    hit.addEventListener('pointerleave',()=>{scr.style.display='none';tip.hidden=true})};
  if(box._ro)box._ro.disconnect();box._ro=new ResizeObserver(()=>draw());box._ro.observe(box)}
function renderOzet(){
  const d=D(),ym=st.month,still=lastView==='ozet';
  const transactions=d.tx.filter(inArea);
  const txm=transactions.filter(x=>ymOf(x.date)===ym);const inc=sumT(txm,'gelir'),exp=sumT(txm,'gider'),net=inc-exp;
  const[ws,we]=weekRange();const by={};d.tx.filter(x=>x.type==='gider'&&x.date>=ws&&x.date<=we&&inArea(x)).forEach(x=>by[x.cat]=(by[x.cat]||0)+(+x.amount||0));
  let cats=Object.entries(by).sort((a,b)=>b[1]-a[1]);if(cats.length>6){const rest=cats.slice(5).reduce((a,c)=>a+c[1],0);cats=cats.slice(0,5).concat([['Diğer',rest]])}
  const wtot=cats.reduce((a,c)=>a+c[1],0);
  const rem=reminders(d);const late=rem.filter(e=>e.date<TODAY),today=rem.filter(e=>e.date===TODAY);
  const monthLeft=events(TODAY,CUR+'-'+pad(daysIn(CUR)),d,true).filter(e=>!e.done&&ymOf(e.date)<=CUR),leftOut=monthLeft.filter(e=>e.dir==='out').reduce((a,e)=>a+(+e.amount||0),0),leftIn=monthLeft.filter(e=>e.dir==='in').reduce((a,e)=>a+(+e.amount||0),0);
  const alert=late.length||today.length?`<a href="#takvim" class="alert span ${late.length?'late':''}"><span class="bell">${I.bell}</span><span><b>${late.length?late.length+' geciken ödeme':'Bugün '+today.length+' ödeme'}</b><small>Takvimde gör ve tek dokunuşla öde</small></span>${I.right}</a>`:'';
  const cnt={};[...d.tx].sort((a,b)=>b.date.localeCompare(a.date)).forEach(x=>{const k=x.type+'|'+x.area+'|'+x.cat;if(!cnt[k])cnt[k]={n:0,x};cnt[k].n++});
  const quick=Object.values(cnt).filter(o=>st.area==='all'||o.x.area===st.area).sort((a,b)=>b.n-a.n).slice(0,6);
  const w=waveData(ym,d);
  $('#v-ozet').innerHTML=`
   <div class="home-toolbar">${areaChips().replace('class="chips"','class="chips scope home-scope"')}<button type="button" class="home-assistant" data-act="asilTalk" aria-pressed="${$('#eon-asil').getAttribute('aria-pressed')==='true'}" aria-label="Aşil Talk — sesli sohbet"><span class="home-assistant-icon" aria-hidden="true">${MIC}</span>Aşil Talk</button></div>
   <div class="home">
    <div class="span">
     <div class="hcard"><div class="row-between"><span class="lbl">${ymLabel(ym)} · net durum</span><span class="hcap">${!txm.length?'Bu ay için hareket yok':net>=0?'Kullanılabilir fark':'Giderler gelirden yüksek'}</span></div>
      <div class="big" data-count="${net}" data-k="net">${TL.format(net)}</div>
      <div class="flow"><span><i>${ARW.up}</i>${TL.format(inc)} gelir</span><span><i>${ARW.dn}</i>${TL.format(exp)} gider</span></div><div class="rule"></div>
      <button type="button" id="month-breakdown-trigger" class="month-breakdown-trigger" data-act="openReports" aria-label="Gelir ve ödeme raporlarını aç"></button></div>
     ${alert}
     <div class="actions-g"><button class="act accent" data-act="receipt"><span class="act-i">${I.cam}</span><span><strong>Fiş çek</strong><small>Fotoğraftan gider oluştur</small></span></button><button class="act" data-act="newExp"><span class="act-i">−</span><span><strong>Gider ekle</strong><small>Hazır kategoriden seç</small></span></button><button class="act" data-act="newInc"><span class="act-i">+</span><span><strong>Gelir ekle</strong><small>Vadeli gelir de olur</small></span></button></div>
     <div class="qrow">${`<button class="qchip mic" data-act="voice" style="--i:0">${MIC} Sesle ekle</button><button class="qchip" data-quick="gider|ev|Market|0" style="--i:1"><span class="ic" style="--c:${catColor('Market')}">M</span>Market</button>`}${quick.filter(({x})=>x.cat!=='Market').map(({x},i)=>`<button class="qchip" data-quick="${esc(x.type+'|'+x.area+'|'+x.cat+'|'+x.amount)}" style="--i:${i+1}"><span class="ic" style="--c:${catColor(x.cat)}">${esc(x.cat.charAt(0))}</span>${esc(x.cat)}</button>`).join('')}</div>
    </div>
    ${fxCardHtml(ym)}
    ${overviewPeriodCard('day',reportRange('day',TODAY),transactions)}
    <div class="card" data-acc="wk" data-sum="${TL.format(wtot||0)}"><div class="ch-head"><div><span class="eyebrow">Haftalık</span><h3 style="margin:0">Para nereye gitti</h3></div></div>${ringHtml(cats,wtot||0,ws,we)}</div>
    <div class="card" data-acc="wave" data-sum="Ay sonu ${w.end<0?'−':''}${TL.format(Math.abs(w.end))}"><div class="ch-head"><div><span class="eyebrow">Aylık</span><h3 style="margin:0">Kasa akışı</h3></div><div class="month"><button data-act="prev" aria-label="Önceki ay">${I.left}</button><span>${AY[+ym.slice(5)-1]}</span><button data-act="next" aria-label="Sonraki ay" ${ym>=CUR?'disabled style="opacity:.3"':''}>${I.right}</button></div></div>
     <div class="ch" style="position:relative"><div class="wtip" hidden></div><div class="wave" id="wave"></div></div>
     <div class="wcap"><span>${w.proj?'Ay sonu tahmini':'Ay sonu'}<br><b class="${w.end<0?'out':''}">${w.end<0?'−':''}${TL.format(Math.abs(w.end))}</b></span><span class="wkey"><span><i></i>Gerçek</span>${w.proj?'<span><i class="p"></i>Plan</span>':''}</span></div></div>
    ${overviewPeriodCard('year',reportRange('year',ym.slice(0,4)),transactions)}
    ${danNavHtml()}
    ${limitsCardHtml(ym,d)}
    <div class="card" data-acc="rem" data-open="1" data-sum="${rem.length} yaklaşan"><div class="row-between" style="margin-bottom:12px"><div><span class="eyebrow">Hatırlatmalar</span><h3 style="margin:0">Yaklaşanlar</h3></div><a href="#takvim" class="sm" style="color:var(--forest);font-weight:600">Takvim</a></div>
     ${leftOut||leftIn?`<a href="#takvim" class="month-left sm" style="display:flex;justify-content:space-between;gap:8px;margin:-4px 0 10px;padding:8px 10px;border:1px solid var(--line2);border-radius:10px;color:var(--ink2);text-decoration:none"><span>Bu ay kalan</span><span>${leftOut?`<b class="amt out">${TL.format(leftOut)}</b> ödeme`:''}${leftOut&&leftIn?' · ':''}${leftIn?`<b class="amt in">${TL.format(leftIn)}</b> tahsilat`:''}</span></a>`:''}
     ${rem.length?`<div class="list">${rem.slice(0,3).map((e,i)=>evRow(e,i)).join('')}</div>`:`<p class="muted sm" style="margin:0">Önümüzdeki 7 günde ödeme veya tahsilat yok.</p>`}</div>
   </div>`;
  const overview=$('#v-ozet');
  accify(overview);
  bindRing($('#wk',overview),cats,wtot,ws,we);
  const revealData=()=>{
    countUps(overview);
    waveChart($('#wave',overview),ym,w,true);
  };
  if(openingOverview)revealOverviewData=revealData;
  else revealData();
}

/* ---------- hareketler ---------- */
function dayLabel(s){if(s===TODAY)return'Bugün';if(s===addDays(TODAY,1))return'Yarın';const y=new Date(NOW);y.setDate(y.getDate()-1);if(s===iso(y))return'Dün';const[a,b,c]=s.split('-').map(Number);const dt=new Date(a,b-1,c);return`${c} ${AY[b-1]}${a!==NOW.getFullYear()?' '+a:''}, ${GUN[dt.getDay()]}`}
function txRow(x,i){const g=x.type==='gelir';return`<button class="item" data-tx="${esc(x.id)}" style="--i:${i}"><span class="ic" style="--c:${catColor(x.cat)}">${esc((x.cat||'?').charAt(0))}</span><span><b>${esc(x.cat)}${g?'':`<span class="tag">${x.area==='ev'?'Ev':'Ofis'}</span>`}</b><small>${esc(x.note||(g?'Gelir':'Gider'))}</small></span><span class="amt ${g?'in':'out'}">${g?'+':'−'}${TL2.format(+x.amount||0)}</span></button>`}
function renderHareketler(){
  const d=D(),q=st.q.toLocaleLowerCase('tr');
  const list=d.tx.filter(inArea).filter(x=>st.type==='all'||x.type===st.type).filter(x=>!q||`${x.cat} ${x.note||''} ${x.amount}`.toLocaleLowerCase('tr').includes(q)).sort((a,b)=>b.date.localeCompare(a.date)||String(b.id).localeCompare(String(a.id)));
  const shown=list.slice(0,300);const groups=[];shown.forEach(x=>{const g=groups[groups.length-1];if(g&&g.d===x.date)g.items.push(x);else groups.push({d:x.date,items:[x]})});
  let i=0;
  const body=groups.length?groups.map(g=>{const n=sumT(g.items,'gelir')-sumT(g.items,'gider');return`<div class="day"><span>${dayLabel(g.d)}</span><span>${n>=0?'+':'−'}${TL.format(Math.abs(n))}</span></div><div class="list">${g.items.map(x=>txRow(x,i++)).join('')}</div>`}).join(''):`<div class="empty">${I.ledger}<p>${q||st.type!=='all'?'Bu aramaya uyan kayıt yok.':'Henüz hareket yok. Ortadaki + ile ilk kaydını ekle.'}</p></div>`;
  $('#v-hareketler').innerHTML=`<div class="row-between"><h2>Hareketler</h2><span class="muted sm">${list.length} kayıt</span></div>
   <div class="row-between" style="flex-wrap:wrap">${areaChips()}<div class="chips">${[['all','Hepsi'],['gelir','Gelir'],['gider','Gider']].map(([v,l])=>`<button class="chip ${st.type===v?'on':''}" data-type="${v}">${l}</button>`).join('')}</div></div>
   <div class="m-only">${body}</div>
   ${shown.length?`<div class="card tblcard d-only"><table class="tbl"><thead><tr><th>Tarih</th><th>Kategori</th><th>Açıklama</th><th>Alan</th><th class="r">Tutar</th></tr></thead><tbody>${shown.map(x=>{const g=x.type==='gelir';return`<tr data-tx="${esc(x.id)}" tabindex="0"><td>${dayLabel(x.date)}</td><td><span class="ic sm-ic" style="--c:${catColor(x.cat)}">${esc(x.cat.charAt(0))}</span>${esc(x.cat)}</td><td class="muted">${esc(x.note||'–')}</td><td>${g?'<span class="tag">Gelir</span>':`<span class="tag">${x.area==='ev'?'Ev':'Ofis'}</span>`}</td><td class="r amt ${g?'in':'out'}">${g?'+':'−'}${TL2.format(+x.amount||0)}</td></tr>`}).join('')}</tbody></table></div>`:`<div class="d-only">${body}</div>`}
   ${list.length>300?`<p class="note">İlk 300 kayıt gösteriliyor. Daraltmak için ara.</p>`:''}`;
}

/* ---------- faturalar ---------- */
function billRow(b,s,i){return`<div class="bill" style="--i:${i}"><div class="due"><b>${b.day}</b><small>${AY[+CUR.slice(5)-1].slice(0,3)}</small></div><button class="info" data-bill="${esc(b.id)}"><b>${esc(b.name)}<span class="tag">${b.area==='ev'?'Ev':'Ofis'}</span></b><span class="st ${s.cls}">${s.txt}</span> <span class="muted sm">· ${+b.amount?TL2.format(+b.amount):'tutar girilecek'}</span>${b.subNo?`<small class="subtag" style="display:block;margin-top:2px">${subLine(b)}</small>`:''}</button>${s.paid?`<button class="pay done" data-unpay="${esc(b.id)}" aria-label="Ödemeyi geri al">${I.check}Ödendi</button>`:`<button class="pay" data-pay="${esc(b.id)}">Öde</button>`}</div>`}
/* ---------- takvim ---------- */
const addMonths=(s,k)=>{const ym=shiftYm(ymOf(s),k);return ym+'-'+pad(Math.min(+s.slice(8),daysIn(ym)))};
const diffDays=(a,b)=>Math.round((Date.UTC(+a.slice(0,4),+a.slice(5,7)-1,+a.slice(8))-Date.UTC(+b.slice(0,4),+b.slice(5,7)-1,+b.slice(8)))/864e5);
function events(from,to,d=D(),overdue=false){
  const out=[];
  d.plans.forEach(p=>{if(!inArea(p))return;if((p.date>=from&&p.date<=to)||(overdue&&!p.done&&p.date<from))out.push({k:'plan',id:p.id,date:p.date,dir:p.dir,title:p.title,amount:+p.amount,area:p.area,done:!!p.done,ym:ymOf(p.date)})});
  d.bills.forEach(b=>{if(!inArea(b))return;const f0=ymOf(from),startYm=overdue&&CUR<f0?CUR:f0;
    for(let m=startYm;m<=ymOf(to);m=shiftYm(m,1)){const date=m+'-'+pad(Math.min(b.day,daysIn(m)));if(b.since&&date<b.since)continue;const done=!!(b.paid&&b.paid[m]);
      if((date>=from&&date<=to)||(overdue&&!done&&date<from&&m===CUR))out.push({k:'bill',id:b.id,date,dir:'out',title:b.name,amount:+b.amount,area:b.area,done,ym:m,bill:true})}});
  return out.sort((a,b)=>a.date.localeCompare(b.date)||(a.dir==='in')-(b.dir==='in'))}
function evState(e){if(e.done)return{cls:'ok',txt:e.dir==='in'?'Tahsil edildi':'Ödendi'};const dd=diffDays(e.date,TODAY);
  if(dd<0)return{cls:'late',txt:`${-dd} gün gecikti`,late:true};if(dd===0)return{cls:'soon',txt:'Bugün'};if(dd===1)return{cls:'soon',txt:'Yarın'};return{cls:dd<=3?'soon':'',txt:`${dd} gün kaldı`}}
function evRow(e,i){const s=evState(e),inn=e.dir==='in',ref=`${e.k}|${e.id}|${e.ym}`;const[y,m,dd]=e.date.split('-').map(Number);
  const tag=inn?'Gelir':e.area==='ev'?'Ev':'Ofis';
  return`<div class="bill ev ${s.late?'is-late':''} ${inn?'is-in':'is-out'}" style="--i:${i}"><div class="due"><b>${dd}</b><small>${AY[m-1].slice(0,3)}</small></div>
   <button class="info" data-evedit="${esc(e.k+'|'+e.id)}"><b>${esc(e.title)}<span class="tag">${e.bill?'Fatura':inn?'Vadeli':'Plan'}</span><span class="tag">${tag}</span></b><span class="st ${s.cls}">${s.txt}</span> <span class="amt ${inn?'in':'out'} sm">· ${e.amount?(inn?'+':'−')+TL2.format(e.amount):'tutar girilecek'}</span></button>
   ${e.done?`<button class="pay done" data-evundo="${esc(ref)}" aria-label="Geri al">${I.check}${inn?'Alındı':'Ödendi'}</button>`:`<button class="pay ${inn?'pin':''}" data-evdo="${esc(ref)}">${inn?'Tahsil et':'Öde'}</button>`}</div>`}
const reminders=(d=D())=>events(TODAY,addDays(TODAY,7),d,true).filter(e=>!e.done);
function renderTakvim(){
  const d=D(),ym=st.calYm,from=ym+'-01',to=ym+'-'+pad(daysIn(ym));
  const evM=events(from,to,d,false);
  const outT=evM.filter(e=>e.dir==='out').reduce((a,e)=>a+e.amount,0),inT=evM.filter(e=>e.dir==='in').reduce((a,e)=>a+e.amount,0);
  const outLeft=evM.filter(e=>e.dir==='out'&&!e.done).reduce((a,e)=>a+e.amount,0),inLeft=evM.filter(e=>e.dir==='in'&&!e.done).reduce((a,e)=>a+e.amount,0);
  const byDay={};evM.forEach(e=>(byDay[e.date]=byDay[e.date]||[]).push(e));
  const first=(new Date(+ym.slice(0,4),+ym.slice(5)-1,1).getDay()+6)%7;
  let cal=['Pt','Sa','Ça','Pe','Cu','Ct','Pz'].map(x=>`<span class="wd">${x}</span>`).join('')+'<span></span>'.repeat(first);
  for(let k=1;k<=daysIn(ym);k++){const s=ym+'-'+pad(k),L=byDay[s]||[];const hasIn=L.some(e=>e.dir==='in'),hasOut=L.some(e=>e.dir==='out'),late=L.some(e=>!e.done&&s<TODAY),allDone=L.length&&L.every(e=>e.done);
    cal+=`<button class="cd ${s===TODAY?'today':''} ${s===st.calDay?'on':''} ${late?'late':''} ${allDone?'alldone':''}" data-cday="${s}" style="--i:${k}"><span>${k}</span><i>${hasOut?'<em class="o"></em>':''}${hasIn?'<em class="n"></em>':''}</i></button>`}
  let list,head;
  if(st.calDay){list=(byDay[st.calDay]||[]);head=`${dayLabel(st.calDay)}`}
  else{list=events(TODAY,addDays(TODAY,45),d,true);head='Yaklaşanlar ve gecikenler'}
  const groups=[];list.forEach(e=>{const g=groups[groups.length-1];if(g&&g.d===e.date)g.items.push(e);else groups.push({d:e.date,items:[e]})});
  let i=0;
  const agenda=list.length?(st.calDay?`<div class="list">${list.map(e=>evRow(e,i++)).join('')}</div>`:groups.map(g=>`<div class="day"><span>${diffDays(g.d,TODAY)<0?'Gecikmiş · ':''}${dayLabel(g.d)}</span></div><div class="list">${g.items.map(e=>evRow(e,i++)).join('')}</div>`).join(''))
    :`<div class="empty">${I.ledger}<p>${st.calDay?'Bu güne planlı bir şey yok.':'Önümüzdeki 45 günde planlı ödeme veya tahsilat yok.'}</p><button class="btn primary" data-act="newPlan">${I.plus}Plan ekle</button></div>`;
  const B=d.bills.filter(inArea).map(b=>({b,s:billState(b)})).sort((a,b)=>a.b.day-b.b.day);
  $('#v-takvim').innerHTML=`<div class="row-between"><h2>Takvim</h2><button class="btn ghost" data-act="newPlan">${I.plus}Plan ekle</button></div>
   <div style="margin-top:12px">${areaChips()}</div>
   <div class="tsum"><div class="ts out"><small>${ymLabel(ym)} · ödenecek</small><b data-count="${outLeft}" data-k="tout">${TL.format(outLeft)}</b><span>Toplam ${TL.format(outT)}</span></div>
     <div class="ts in"><small>Tahsil edilecek</small><b data-count="${inLeft}" data-k="tin">${TL.format(inLeft)}</b><span>Toplam ${TL.format(inT)}</span></div></div>
   <div class="card calcard"><div class="month" style="justify-content:space-between;margin:-6px -6px 8px"><button data-act="calprev" aria-label="Önceki ay">${I.left}</button><span>${ymLabel(ym)}</span><button data-act="calnext" aria-label="Sonraki ay">${I.right}</button></div>
     <div class="bigcal">${cal}</div><div class="key"><span><i style="background:var(--exp)"></i>Ödeme</span><span><i style="background:var(--inc)"></i>Tahsilat</span><span><i style="background:transparent;box-shadow:inset 0 0 0 2px var(--gold)"></i>Bugün</span></div></div>
   <div class="row-between" style="margin-top:6px"><h3>${head}</h3>${st.calDay?'<button class="chip" data-act="calall">Tümünü göster</button>':''}</div>
   ${agenda}
   <div class="row-between" style="margin-top:26px"><h3>Sabit giderler</h3><button class="chip" data-act="newBill">${I.plus.replace('<svg','<svg width="16" height="16" style="vertical-align:-3px"')} Ekle</button></div>
   ${B.length?`<div class="list" style="margin-top:10px">${B.map((o,k)=>billRow(o.b,o.s,k)).join('')}</div>`:`<p class="muted sm">Her ay tekrar eden kira, aidat, internet gibi ödemeleri buraya ekle.</p>`}
   <div class="card notif"><b>Telefon bildirimi</b><p class="sm">${FINANCE_APK?'Açık. Her sabah 09:00\'da bugün ve yarın vadesi gelen ödemeler, tahsilatlar ve gecikenler telefonuna bildirim olarak gelir. Bildirim gelmiyorsa telefonun Ayarlar → Uygulamalar → Eon Finans → Bildirimler bölümünden izin ver.':STANDALONE?('Notification' in window?(Notification.permission==='granted'?'Açık. Uygulamayı açtığında bugün ve yarın vadesi gelenler için bildirim gelir.':'Bildirime izin verirsen uygulamayı açtığında vadesi gelenleri telefonuna bildirim olarak gösteririm.')+(Notification.permission==='default'?'</p><button class="btn primary" data-act="notifPerm" style="margin-top:10px">Bildirimlere izin ver</button><p>':''):'Bu tarayıcı bildirim desteklemiyor.'):store.col?'Açık. Her sabah 08:35\'te bugün ve yarın vadesi gelen ödemeler, tahsilatlar ve gecikenler telefonuna bildirim olarak gelir.':'Bildirimler, kayıtların hesabında saklandığında çalışır. Sayfayı Claude uygulamasında açtığında otomatik devreye girer.'}</p></div>`;
  countUps($('#v-takvim'));
}
function doEvent(ref){if(!financeRefresh())financeWriteError();const[k,id,ym]=ref.split('|');
  if(k==='bill'){billAmount(S.bills.find(x=>x.id===id),ym);return}
  const p=S.plans.find(x=>x.id===id);if(!p||p.done)return;if(!positiveAmount(p.amount)||!isDate(p.date))financeWriteError();const inn=p.dir==='in';
  const tx={id:uid(),type:inn?'gelir':'gider',area:inn?'ofis':p.area,cat:p.cat||'Diğer',amount:+p.amount,date:TODAY,note:p.title,planId:p.id,...(p.deal?{deal:p.deal}:{}),...(p.dan?{dan:p.dan}:{}),...(p.danPay!=null?{danPay:p.danPay}:{})};
  store.batch([['tx',tx],['plan',{...p,done:tx.id}]]);render();toast(inn?`${p.title} tahsil edildi, gelire işlendi`:`${p.title} ödendi, gidere işlendi`,()=>undoEvent(ref))}
function undoEvent(ref){if(!financeRefresh())financeWriteError();const[k,id,ym]=ref.split('|');
  if(k==='bill'){unpayBill(id,ym);return}
  const p=S.plans.find(x=>x.id===id);if(!p)return;const linked=S.tx.find(t=>t.id===p.done);if(linked&&linked.planId!==p.id){toast('Takvim bağlantısı tutarsız. Kayıt silinmedi.');return;}store.batch([['plan',{...p,done:null}]],linked?[['tx',linked.id]]:[]);render();toast('Geri alındı')}

const SUG={'Çek & senet':['Çek ödemesi','Senet ödemesi'],'Kredi & taksit':['Kredi taksiti','Kart ekstresi','Taşıt kredisi','İhtiyaç kredisi'],'Vergi':['KDV','Stopaj','Gelir vergisi','SGK primi','Emlak vergisi','MTV'],
 'Ofis kirası':['Ofis kirası','Depo kirası'],'Kira':['Ev kirası'],'Aidat':['Site aidatı','Ofis aidatı'],'Personel':['Personel maaşları','Prim ödemesi','Danışman hakedişi'],
 'İlan paketi':['sahibinden paketi','Emlakjet paketi','Hepsiemlak paketi'],'Reklam':['Sosyal medya reklamı','Google reklamı','Broşür baskı','Tabela'],'Muhasebe':['Muhasebe ücreti','Mali müşavir'],
 'Faturalar':['Elektrik','Su','İnternet','Telefon','Doğalgaz'],'Elektrik':['Elektrik'],'Su':['Su'],'Doğalgaz':['Doğalgaz'],'İnternet':['İnternet'],'Telefon':['Telefon'],
 'Eğitim':['Okul taksidi','Kurs ücreti'],'Sağlık':['Sigorta','Hastane'],'Ulaşım':['Yakıt','Otoyol/köprü','Araç bakımı'],'Kırtasiye':['Kırtasiye','Kartvizit'],
 'Satış komisyonu':['Satış komisyonu'],'Kiralama komisyonu':['Kiralama komisyonu'],'Danışmanlık':['Danışmanlık ücreti'],'Değerleme':['Ekspertiz ücreti','Değerleme raporu'],'Komisyon':['Satış komisyonu','Kiralama komisyonu','Kapora'],'Eon Software':['Yazılım lisansı','Sanal maket projesi','CRM aboneliği','Bakım ücreti'],'Diğer gelirler':['Kira geliri','Danışmanlık','Ekspertiz ücreti','Faiz geliri'],'Benzin':['Benzin','Motorin'],'Kişisel harcama':['Giyim','Kuaför','Kişisel bakım']};
function suggestions(cat,dir){const base=[...(SUG[cat]||[])];if(cat==='Diğer')base.push(...(dir==='in'?['Kapora','Çek tahsilatı','Depozito']:['Noter masrafı','Tapu masrafı','Tedarikçi ödemesi']));
  const d=D();[...d.plans,...d.bills].filter(x=>x.cat===cat).forEach(x=>{const n=String(x.title||x.name||'').replace(/\s\d+\/\d+$/,'');if(n&&!base.includes(n))base.push(n)});return base.slice(0,10)}
const nameStep=(f,key,label)=>{const sg=suggestions(f.cat,f.dir);return`<h2 class="q">${esc(f.cat)} · adı ne?</h2>
  <label class="field">${label}<input id="nm" maxlength="40" autocomplete="off" placeholder="Kendi ismini yaz" value="${esc(f[key]||'')}"></label>
  <button type="button" class="btn primary wide" id="nmOk" style="margin-top:12px">Devam</button>
  ${sg.length?`<div class="lbl" style="margin-top:18px">Ya da hazır isimlerden seç</div><div class="chips">${sg.map(n=>`<button type="button" class="chip ${n===f[key]?'on':''}" data-sug="${esc(n)}">${esc(n)}</button>`).join('')}</div>`:''}
  <p class="note">Boş bırakırsan “${esc(f.cat)}” olarak kaydedilir.</p>`};
const catStep=(title,list,sel)=>`<h2 class="q">${title}</h2><div class="ctiles">${list.map((c,i)=>`<button type="button" class="ct ${c===sel?'sel':''}" data-pick="${esc(c)}" style="--i:${i}"><span class="ic" style="--c:${catColor(c)}">${esc(c.charAt(0))}</span>${esc(c)}</button>`).join('')}</div>`;
function bindName(p,f,key,w){const i=$('#nm',p);if(!i)return;i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#nmOk',p).click()}};
  p.addEventListener('click',e=>{const sg=e.target.closest('[data-sug]');if(sg){f[key]=sg.dataset.sug;sg.classList.add('on');setTimeout(()=>w.next(),200);return}
    if(e.target.closest('#nmOk')){f[key]=(i.value.trim()||f.cat).slice(0,40);w.next()}})}

function planForm(item,preDir){
  const f=item?{...item,title:String(item.title||'')}:{id:uid(),dir:preDir||'out',area:st.area==='all'?'ofis':st.area,title:'',cat:'',amount:0,date:addDays(TODAY,7),rep:1,done:null};
  const steps=['dir','area','cat','name','rep','amt','date','review'],RV=7;
  let buf=bufOf(f.amount),calYm=ymOf(f.date);
  const start=item?RV:preDir?(preDir==='in'?2:1):0;
  const catList=()=>f.dir==='in'?CATS.gelir.ofis:CATS.gider[f.area];
  openSheet(wizardShell(steps),root=>{runWizard(root,steps,start,{
    skip:s=>(s==='area'&&f.dir==='in')||(s==='rep'&&!!item),
    html(s){const inn=f.dir==='in';
      if(s==='dir')return`<h2 id="sheetTitle" class="q">Takvime ne ekleyelim?</h2><div class="tiles">
        <button type="button" class="tile t-tob" data-pick="out">${IC.out}<span><b>Ödeme ekle</b><small>Çek, taksit, vergi…</small></span></button>
        <button type="button" class="tile t-pea" data-pick="in">${IC.inn}<span><b>Vadeli gelir</b><small>Tahsil edeceğin para</small></span></button>
        <button type="button" class="tile t-gold" data-pick="bill" style="grid-column:1/-1;min-height:96px">${I.cal}<span><b>Sabit gider</b><small>Her ay tekrar eden; tutarı ay ay girilir</small></span></button></div>`;
      if(s==='area')return`<h2 class="q">Ödeme nereye ait?</h2><div class="tiles">
        <button type="button" class="tile ${f.area==='ev'?'sel':''}" data-pick="ev">${IC.home}<span><b>Ev</b><small>Kişisel</small></span></button>
        <button type="button" class="tile ${f.area==='ofis'?'sel':''}" data-pick="ofis">${IC.office}<span><b>Ofis</b><small>İşletme</small></span></button></div>`;
      if(s==='cat')return catStep(inn?'Gelirin kategorisi':'Ödemenin kategorisi',catList(),f.cat);
      if(s==='name')return nameStep(f,'title',inn?'Gelirin adı':'Ödemenin adı');
      if(s==='rep')return`<h2 class="q">Kaç kez?</h2><div class="ctiles">${[[1,'Tek sefer'],[2,'2 ay'],[3,'3 ay'],[4,'4 ay'],[6,'6 ay'],[12,'12 ay']].map(([v,l],i)=>`<button type="button" class="ct ${f.rep===v?'sel':''}" data-pick="${v}" style="--i:${i}"><b class="serif" style="font-size:28px;line-height:1">${v}</b>${l}${v>1?'<small class="muted">her ay</small>':''}</button>`).join('')}</div><p class="note">Taksitlerde her ay aynı gün için ayrı hatırlatma oluşur.</p>`;
      if(s==='amt'){const q=inn?[10000,25000,50000,100000]:[1000,5000,10000,25000];
        return`<h2 class="q">${esc(f.title)} · ${f.rep>1?'aylık tutar':'tutar'}</h2><div class="disp ${buf?'':'zero'}" id="disp">${bufShow(buf)}</div>
        <div class="quick">${q.map(a=>`<button type="button" class="chip" data-q="${a}">${TL2.format(a)}</button>`).join('')}</div>${kpHtml()}
        <button type="button" class="btn primary wide" id="amtOk" ${bufVal(buf)>0?'':'disabled'}>Devam</button>`}
      if(s==='date')return`<h2 class="q">${f.rep>1?'İlk ödeme ne zaman?':inn?'Ne zaman tahsil edilecek?':'Vadesi ne zaman?'}</h2>
        <div class="chips" style="margin-bottom:14px">${[[TODAY,'Bugün'],[addDays(TODAY,1),'Yarın'],[addDays(TODAY,7),'1 hafta sonra'],[addMonths(TODAY,1),'1 ay sonra']].map(([v,l])=>`<button type="button" class="chip ${f.date===v?'on':''}" data-day="${v}">${l}</button>`).join('')}</div>
        <div class="month" style="justify-content:space-between;margin-bottom:6px"><button type="button" data-cal="-1" aria-label="Önceki ay">${I.left}</button><span>${ymLabel(calYm)}</span><button type="button" data-cal="1" aria-label="Sonraki ay">${I.right}</button></div>${calHtml(f.date,calYm,true)}`;
      const last=f.rep>1?addMonths(f.date,f.rep-1):null;
      return`<h2 id="sheetTitle" class="q">${item?'Planı düzenle':'Kontrol et ve kaydet'}</h2>
        <div class="rv-hero ${inn?'gelir':''}"><small>${inn?'Vadeli gelir':'Ödeme · '+(f.area==='ev'?'Ev':'Ofis')}${f.rep>1?' · '+f.rep+' taksit':''}</small><button type="button" data-jump="amt"><b>${inn?'+':'−'}${TL2.format(f.amount)}</b></button>${f.rep>1?`<small>Toplam ${TL2.format(f.amount*f.rep)}</small>`:''}</div>
        <div class="rv">
          ${item?'':`<button type="button" data-jump="dir"><span>Tür</span>${inn?'Vadeli gelir':'Ödeme'}</button>`}
          ${inn?'':`<button type="button" data-jump="area"><span>Alan</span>${f.area==='ev'?'Ev':'Ofis'}</button>`}
          <button type="button" data-jump="cat"><span>Kategori</span>${esc(f.cat)}</button>
          <button type="button" data-jump="name"><span>Adı</span>${esc(f.title)}</button>
          ${item?'':`<button type="button" data-jump="rep"><span>Tekrar</span>${f.rep>1?f.rep+' ay, her ay':'Tek sefer'}</button>`}
          <button type="button" data-jump="date"><span>${f.rep>1?'İlk tarih':'Tarih'}</span>${dateNice(f.date)}</button></div>
        ${last?`<p class="note">Son taksit: ${dateNice(last)}</p>`:''}
        <p class="note">Vadesi gelince Takvim'de ve telefon bildiriminde hatırlatılır.</p>
        <div class="actions">${item?'<button type="button" class="btn danger" id="pDel">Sil</button>':''}<button type="button" class="btn primary" id="pSave">${I.check}Kaydet</button></div>`},
    bind(s,p,w){
      if(s==='name')bindName(p,f,'title',w);
      p.addEventListener('click',e=>{const t=e.target;
        const pk=t.closest('[data-pick]');if(pk){const v=pk.dataset.pick;$$('[data-pick]',p).forEach(x=>x.classList.remove('sel'));
          if(s==='dir'){if(v==='bill'){closeSheet();setTimeout(()=>billForm(),420);return}if(v==='in'&&!item){closeSheet();setTimeout(()=>incomeForm(null,{pending:true,date:addDays(TODAY,7)}),420);return}if(f.dir!==v){f.dir=v;f.title='';f.cat='';if(v==='in')f.area='ofis'}pick(pk,()=>f.cat?w.next():w.show(v==='in'?2:1,1));return}
          if(s==='area'){if(f.area!==v){f.area=v;if(!CATS.gider[v].includes(f.cat))f.cat=''}pick(pk,()=>f.cat?w.next():w.show(2,1));return}
          if(s==='cat'){if(f.cat!==v){f.cat=v;if(!item)f.title=''}pick(pk,()=>f.title?w.next():w.show(3,1));return}
          if(s==='rep'){f.rep=+v;pick(pk,()=>w.next());return}}
        const k=t.closest('[data-k]');if(k){buf=kpPress(buf,k.dataset.k);upd();return}
        const qq=t.closest('[data-q]');if(qq){buf=bufOf(+qq.dataset.q);upd();setTimeout(()=>{f.amount=bufVal(buf);w.next()},220);return}
        if(t.closest('#amtOk')){f.amount=bufVal(buf);if(f.amount>0)w.next();return}
        const dy=t.closest('[data-day]');if(dy){f.date=dy.dataset.day;dy.classList.add('on');setTimeout(()=>w.next(),200);return}
        const cl=t.closest('[data-cal]');if(cl){calYm=shiftYm(calYm,+cl.dataset.cal);w.show(6,0);return}
        const j=t.closest('[data-jump]');if(j){w.jump(j.dataset.jump);return}
        if(t.closest('#pSave')){if(!f.cat){w.jump('cat');return}if(!f.title)f.title=f.cat;if(!(f.amount>0)){w.jump('amt');return}
          const base={dir:f.dir,area:f.dir==='in'?'ofis':f.area,cat:f.cat,amount:f.amount};
          if(item){const np={...item,...base,title:f.title,date:f.date};const lt=item.done?S.tx.find(t=>t.id===item.done&&t.planId===item.id):null;
            if(lt){store.batch([['plan',np],['tx',{...lt,amount:np.amount,cat:np.cat,...(np.dir==='out'?{area:np.area}:{}),note:lt.note===item.title?np.title:lt.note}]]);}else store.put('plan',np);
            if(st.view==='takvim'&&ymOf(np.date)!==st.calYm){st.calYm=ymOf(np.date);st.calDay=null}closeSheet();render();toast(lt?'Plan ve bağlı ödeme güncellendi':'Plan güncellendi');return}
          const gid=uid(),records=[];for(let k2=0;k2<f.rep;k2++)records.push(['plan',{id:k2?uid():f.id,...base,title:f.rep>1?`${f.title} ${k2+1}/${f.rep}`:f.title,date:addMonths(f.date,k2),done:null,group:gid,since:TODAY}]);store.batch(records);
          if(st.view==='takvim'){st.calYm=ymOf(f.date);st.calDay=null}closeSheet();render();toast(f.rep>1?`${f.rep} taksit takvime eklendi`:'Takvime eklendi');return}
        if(t.closest('#pDel')){const copy={...item};const lt=item.done?S.tx.find(t=>t.id===item.done&&t.planId===item.id):null;
          if(lt){const kept={...lt};delete kept.planId;store.batch([['tx',kept]],[['plan',item.id]]);}else store.del('plan',item.id);
          closeSheet();render();toast(lt?'Plan silindi; yapılmış ödeme hareketlerde kaldı':'Plan silindi',()=>{if(lt)store.batch([['plan',copy],['tx',lt]]);else store.put('plan',copy);render()})}
      });
      const upd=()=>{const d=$('#disp',p);d.textContent=bufShow(buf);d.classList.toggle('zero',!buf);d.classList.remove('bump');void d.offsetWidth;d.classList.add('bump');$('#amtOk',p).disabled=!(bufVal(buf)>0)};
    }})});
}

/* ---------- veri ---------- */
let dl=null,sampleFn=null,sampleImg=false;
function renderVeri(){
  document.body.classList.add('asil-settings-active');
  const mode=store.col?'Kayıtlar hesap depolamasında saklanıyor.':'Kayıtlar bu tarayıcıda, ikinci yerel kopya IndexedDB içinde. Tüm site verileri silinirse harici yedek gerekir.';
  $('#v-veri').innerHTML=`<h2>Ayarlar</h2>
   <a class="card navcard" href="#abone" style="margin-top:14px"><span class="subt-ic">${UT_IC.elektrik}</span><span><span class="eyebrow">Panel</span><b>Abonelikler</b><small>${S.bills.filter(b=>b.subNo).length} abone no kayıtlı · elektrik, internet, doğalgaz, su</small></span>${I.right}</a>
   <a class="card navcard" href="#danisman"><span class="subt-ic">${I.users||'<b>D</b>'}</span><span><span class="eyebrow">Panel</span><b>Danışmanlar</b><small>Komisyon, pay oranı, hakediş ve ödemeler</small></span>${I.right}</a>
   ${teamCardHtml()}
   <div class="card"><b>Cihazdaki veriler</b><p class="sm">Bu ayrı kurulum eski kayıtları otomatik almaz. Eski uygulamadan aldığın JSON yedeğini aşağıdan içe aktarabilirsin.</p></div>
   ${backupCard()}
   <div class="card" data-acc="v-save" data-sum="${store.col?'Hesapta':'Bu cihazda'}"><h3>Saklama</h3><p class="sm" style="margin:0">${mode}</p><p class="note">${S.tx.length} hareket · ${S.bills.length} fatura</p></div>
   <div class="card" data-acc="v-exp" data-sum="CSV · yedek"><h3>Dışa aktar</h3><div class="stack">
     <button class="btn primary" data-act="csv">${I.down}${dl||STANDALONE?'Excel için CSV indir':'CSV olarak kopyala'}</button>
     <button class="btn ghost" data-act="json">${I.copy}${dl||STANDALONE?'Yedek dosyası indir':'Yedeği panoya kopyala'}</button></div></div>
   <div class="card" data-acc="v-imp"><h3>Yedekten geri yükle</h3><p class="sm muted" style="margin-top:0">Daha önce indirdiğin Eon Finans yedek dosyasını seç.</p><button class="btn ghost" data-act="pickImport" style="width:100%">${I.down}Yedek dosyası seç</button><input type="file" id="impFile" accept=".json,application/json,text/plain" hidden><p class="err" id="impErr"></p></div>
   <div class="card" data-acc="v-oth"><h3>Diğer</h3><div class="stack">
     <button class="btn danger" data-act="wipe" id="wipe">Tüm kayıtlarımı sil</button></div></div>`;
  accify($('#v-veri'));backupPaint();
}

/* ---------- genel çizim ---------- */
function renderStatus(){for(const el of [$('#status'),$('#status2')]){if(!el)continue;el.className='pill '+(st.status==='db'?'db':st.status==='wait'?'wait':'');el.lastElementChild.textContent=st.status==='db'?'Hesabında':st.status==='wait'?'Bağlanıyor':st.status==='slow'?'Bağlantı yavaş':'Bu cihazda'}}
function renderBadge(){const n=reminders().filter(e=>e.date<=TODAY).length;for(const b of [$('#badge'),$('#badge2')]){if(b){b.hidden=!n;b.textContent=n}}}
let lastView=null;
function render(){const now=new Date(),day=iso(now);if(day!==TODAY){const prev=CUR;NOW=now;TODAY=day;CUR=day.slice(0,7);if(st.month===prev)st.month=CUR;if(st.calYm===prev)st.calYm=CUR;}renderStatus();renderBadge();const sec=$('#v-'+st.view);if(sec)sec.classList.toggle('still',lastView===st.view);lastView=st.view;({ozet:renderOzet,rapor:renderRapor,hareketler:renderHareketler,takvim:renderTakvim,veri:renderVeri,abone:renderAbone,danisman:renderDanisman})[st.view]();scheduleReminderSync()}
/* v23.10.4: Android ödeme hatırlatmaları. Önümüzdeki 35 gün için günlük özet; Android her sabah 09:00'da gösterir. */
let reminderDigest='',reminderTimer=0;
function scheduleReminderSync(){if(!FINANCE_APK||!window.EonFinanceReminders)return;clearTimeout(reminderTimer);reminderTimer=setTimeout(nativeReminderSync,1500);}
function nativeReminderSync(){
 if(!backupReady||backupBlocked||!window.EonFinanceReminders)return;
 const saved=st.area;let list=[];st.area='all';
 try{list=events(TODAY,addDays(TODAY,35),S,true).filter(e=>!e.done);}catch{return;}finally{st.area=saved;}
 const days=[];
 for(let i=0;i<35;i++){
  const d=addDays(TODAY,i),next=addDays(d,1),due=list.filter(e=>e.date<=next);
  if(!due.length)continue;
  const lines=due.slice(0,4).map(e=>`${e.dir==='in'?'Tahsilat':'Ödeme'}: ${e.title} · ${e.amount?TL.format(e.amount):'tutar girilecek'} (${e.date<d?'gecikti':e.date===d?'bugün':'yarın'})`);
  if(due.length>4)lines.push(`ve ${due.length-4} kayıt daha`);
  days.push({d,n:due.length,t:lines.join('\n').slice(0,400)});
 }
 const json=JSON.stringify({v:1,days});
 if(json===reminderDigest)return;
 try{window.EonFinanceReminders.postMessage(json);reminderDigest=json;}catch{}
}
function go(){document.body.classList.remove('asil-settings-active');if(!wrap.hidden)closeSheet();lastView=null;const v=(location.hash||'#ozet').slice(1);st.view=(v==='faturalar'?'takvim':v==='abonelikler'?'abone':['ozet','rapor','hareketler','takvim','veri','abone','danisman'].includes(v)?v:'ozet');$$('.view').forEach(s=>s.classList.toggle('on',s.id==='v-'+st.view));$$('nav.bar a,.side-nav a').forEach(a=>a.classList.toggle('on',a.dataset.v===(st.view==='abone'?'veri':['danisman','rapor'].includes(st.view)?'ozet':st.view)));document.title='Eon Finans · '+{ozet:'Genel Durum',rapor:'Gelir ve Ödeme Raporları',hareketler:'Hareketler',takvim:'Takvim',veri:'Ayarlar',abone:'Abonelikler',danisman:'Danışmanlar'}[st.view];render();window.scrollTo({top:0});if(st.view==='rapor')$('#report-title').focus({preventScroll:true})}
window.addEventListener('hashchange',go);window.addEventListener('storage',e=>{if(e.key!==LS&&e.key!==null||store.col||!backupReady)return;let raw;try{raw=localStorage.getItem(LS);}catch{}const next=ASILBackup.parse(raw);if(!next){backupBlocked=true;toast('Yerel kayıt değişti veya silindi. Kurtarma için uygulamayı yeniden aç.');backupPaint();return;}S=next;backupBlocked=false;backupSync(raw);if(wrap.hidden)render();else needRender=true;});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&wrap.hidden)render();});setInterval(()=>{if(!document.hidden&&wrap.hidden&&iso(new Date())!==TODAY)render();},30000);

/* ---------- toast ---------- */
let tT;function toast(msg,undo){const t=$('#toast'),b=$('#toastBtn');$('#toastMsg').textContent=msg;b.hidden=!undo;b.onclick=()=>{undo&&undo();t.classList.remove('on')};t.classList.add('on');clearTimeout(tT);tT=setTimeout(()=>t.classList.remove('on'),undo?5000:2600)}

/* ---------- sheet ---------- */
const wrap=$('#sheetWrap');let lastFocus=null,closingSheet=null,stopVoiceChat=null;
let asilVoiceRoot=null;
const sheetActive=root=>root.isConnected&&(root===asilVoiceRoot||(!wrap.hidden&&root!==closingSheet));
function openAsilSession(html,mount){
 stopVoiceChat?.();stopVoiceChat=null;
 if(!wrap.hidden)closeSheet();
 const root=document.createElement('div');root.id='asil-voice-root';root.hidden=!wrap.hidden;root.setAttribute('role','region');root.setAttribute('aria-label','Aşil Talk');root.innerHTML=html;document.body.append(root);asilVoiceRoot=root;mount(root);
}
function openSheet(html,mount){lastFocus=document.activeElement;const old=$('#sheetBody'),root=old.cloneNode(false);old.replaceWith(root);closingSheet=null;root.innerHTML=html;wrap.hidden=false;requestAnimationFrame(()=>{if(sheetActive(root))wrap.classList.add('open')});mount&&mount(root)}
let needRender=false,healedDb=false;
function closeSheet(){if(asilVoiceRoot&&voiceUI){voiceUI=null;try{dict?.stop().catch(()=>{})}catch(e){}}try{stopCam()}catch(e){}const root=$('#sheetBody');closingSheet=root;wrap.classList.remove('open');setTimeout(()=>{if(closingSheet!==root)return;wrap.hidden=true;closingSheet=null;root.innerHTML='';if(needRender){needRender=false;render()}lastFocus&&lastFocus.focus&&lastFocus.focus()},380)}
wrap.addEventListener('click',e=>{if(e.target.closest('[data-close]'))closeSheet()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!wrap.hidden)closeSheet()});
/* ---------- tıkla-ilerle sihirbazı ---------- */
const IC={out:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17L17 7M9 7h8v8"/></svg>',
 inn:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 7L7 17M15 17H7V9"/></svg>',
 home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M4 11l8-7 8 7v9H4zM10 20v-6h4v6"/></svg>',
 office:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M5 21V4h10v17M15 9h4v12M8 8h4M8 12h4M8 16h4M3 21h18"/></svg>',
 x:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
 back:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 7l-5 5 5 5M5 12h14"/></svg>'};
const NF=new Intl.NumberFormat('tr-TR');
const bufOf=a=>a?String(a).replace('.',','):'';
const bufVal=b=>{const n=parseFloat(String(b||'0').replace(',','.'));return isFinite(n)?Math.round(n*100)/100:0};
const bufShow=b=>{if(!b)return'₺0';const[i,d]=b.split(',');return'₺'+NF.format(+i||0)+(d!==undefined?','+d:'')};
function kpPress(b,k){if(k==='del')return b.slice(0,-1);if(k===','){return b.includes(',')?b:(b||'0')+','}
  if(b.includes(',')&&b.split(',')[1].length>=2)return b;if(b==='0')return k;if(b.replace(',','').length>=10)return b;return b+k}
const kpHtml=()=>`<div class="kp">${['1','2','3','4','5','6','7','8','9',',','0','del'].map(k=>`<button type="button" data-k="${k}" aria-label="${k==='del'?'Sil':k}">${k==='del'?'⌫':k}</button>`).join('')}</div>`;
function recentAmts(type,cat,def){const seen=[];[...D().tx].filter(x=>x.type===type&&x.cat===cat).sort((a,b)=>b.date.localeCompare(a.date)).forEach(x=>{if(!seen.includes(+x.amount)&&seen.length<4)seen.push(+x.amount)});return seen.length?seen:def}
function calHtml(sel,ym,future){const[y,m]=ym.split('-').map(Number);const first=(new Date(y,m-1,1).getDay()+6)%7,n=daysIn(ym);
  let h=['Pt','Sa','Ça','Pe','Cu','Ct','Pz'].map(d=>`<span>${d}</span>`).join('')+'<span></span>'.repeat(first);
  for(let d=1;d<=n;d++){const s=ym+'-'+pad(d);h+=`<button type="button" data-day="${s}" class="${s===sel?'on':''} ${s===TODAY?'today':''}" ${!future&&s>TODAY?'disabled':''}>${d}</button>`}return`<div class="cal">${h}</div>`}
function dateNice(s){return dayLabel(s)}

function wizardShell(steps){return`<div class="wz-head"><button type="button" class="wz-back" aria-label="Geri">${IC.back}</button><div class="dots">${steps.map(()=>'<i></i>').join('')}</div><button type="button" data-close aria-label="Kapat">${IC.x}</button></div><div class="wz" id="wz"></div>`}
function runWizard(root,steps,start,draw){let cur=start,back=false,fromReview=false;
  const show=(i,dir)=>{cur=i;const p=document.createElement('div');p.className='panel'+(dir<0?' back':'');p.innerHTML=draw.html(steps[i]);const wz=$('#wz',root);wz.innerHTML='';wz.appendChild(p);
    $$('.dots i',root).forEach((d,k)=>{d.className=k===i?'on':k<i?'done':''});$('.wz-back',root).style.visibility=i===0?'hidden':'visible';draw.bind(steps[i],p,api);$('.sheet').scrollTop=0};
  const sk=i=>draw.skip&&draw.skip(steps[i]);
  const api={next(){if(fromReview){fromReview=false;show(steps.length-1,1);return}let i=Math.min(cur+1,steps.length-1);while(i<steps.length-1&&sk(i))i++;show(i,1)},jump(k){fromReview=true;show(steps.indexOf(k),-1)},show,cur:()=>cur};
  $('.wz-back',root).onclick=()=>{if(fromReview){fromReview=false;show(steps.length-1,-1);return}if(cur>0){let i=cur-1;while(i>0&&sk(i))i--;show(i,-1)}};
  show(start,1);return api}
const pick=(el,fn)=>{el.classList.add('sel');setTimeout(fn,200)};

function txForm(item,preset){
  if((!item&&preset&&preset.type==='gelir')||(item&&item.type==='gelir'&&(item.deal||item.dan||['Komisyon','Danışman','Eon Software','Diğer gelirler'].includes(item.cat))))return incomeForm(item,item?null:{cat:preset.cat||'',amount:+preset.amount||0,date:preset.date||TODAY,note:preset.note||''});
  const f=item?{...item}:{id:uid(),type:'gider',area:st.area==='all'?'ev':st.area,cat:'',amount:0,date:TODAY,note:'',...(preset||{})};
  const steps=['type','area','cat','amt','date','review'];
  let buf=bufOf(f.amount),calYm=ymOf(f.date);
  const start=item||(preset&&preset.amount&&preset.cat)?5:preset&&preset.cat?3:preset&&preset.amount?2:preset&&preset.type?(preset.type==='gelir'?2:1):0;
  openSheet(wizardShell(steps),root=>{runWizard(root,steps,start,{
    skip:s=>s==='area'&&f.type==='gelir',
    html(s){
      if(s==='type')return`<h2 id="sheetTitle" class="q">Ne ekliyorsun?</h2><div class="tiles">
        <button type="button" class="tile t-tob ${f.type==='gider'?'sel':''}" data-pick="gider">${IC.out}<span><b>Gider</b><small>Para çıktı</small></span></button>
        <button type="button" class="tile t-pea ${f.type==='gelir'?'sel':''}" data-pick="gelir">${IC.inn}<span><b>Gelir</b><small>Para girdi</small></span></button>
        <button type="button" class="tile t-voice" data-voice style="grid-column:1/-1;min-height:84px;flex-direction:row;align-items:center;gap:14px">${MIC}<span><b>Sesle söyle</b><small>“Ofis reklam 6 bin” de, gerisini ben doldurayım</small></span></button></div>
        ${(sampleFn&&sampleImg)||STANDALONE?`<button type="button" class="btn scan" id="fScan">${I.cam}<span>Fiş fotoğrafından doldur</span></button>`:''}`;
      if(s==='area')return`<h2 class="q">${f.type==='gelir'?'Gelir':'Gider'} nereye ait?</h2><div class="tiles">
        <button type="button" class="tile ${f.area==='ev'?'sel':''}" data-pick="ev">${IC.home}<span><b>Ev</b><small>Kişisel bütçe</small></span></button>
        <button type="button" class="tile ${f.area==='ofis'?'sel':''}" data-pick="ofis">${IC.office}<span><b>Ofis</b><small>İşletme bütçesi</small></span></button></div>`;
      if(s==='cat')return`<h2 class="q">Kategori seç</h2><div class="ctiles">${CATS[f.type][f.area].map((c,i)=>`<button type="button" class="ct ${c===f.cat?'sel':''}" data-pick="${esc(c)}" style="--i:${i}"><span class="ic" style="--c:${catColor(c)}">${esc(c.charAt(0))}</span>${esc(c)}</button>`).join('')}</div>`;
      if(s==='amt'){const q=recentAmts(f.type,f.cat,f.type==='gelir'?[5000,10000,25000,50000]:[250,500,1000,2500]);
        return`<h2 class="q">${esc(f.cat)} · tutar</h2><div class="disp ${buf?'':'zero'}" id="disp">${bufShow(buf)}</div>
        <div class="quick">${q.map(a=>`<button type="button" class="chip" data-q="${a}">${TL2.format(a)}</button>`).join('')}</div>${kpHtml()}
        <button type="button" class="btn primary wide" id="amtOk" ${bufVal(buf)>0?'':'disabled'}>Devam</button>`}
      if(s==='date'){const y=new Date(NOW);y.setDate(y.getDate()-1);const y2=new Date(NOW);y2.setDate(y2.getDate()-2);const ch=f.pending?[[TODAY,'Bugün'],[addDays(TODAY,7),'1 hafta sonra'],[addMonths(TODAY,1),'1 ay sonra']]:[[TODAY,'Bugün'],[iso(y),'Dün'],[iso(y2),'2 gün önce']];
        return`<h2 class="q">${f.pending?'Ne zaman tahsil edilecek?':'Ne zaman?'}</h2><div class="chips" style="margin-bottom:14px">${ch.map(([v,l])=>`<button type="button" class="chip ${f.date===v?'on':''}" data-day="${v}">${l}</button>`).join('')}</div>
        <div class="month" style="justify-content:space-between;margin-bottom:6px"><button type="button" data-cal="-1" aria-label="Önceki ay">${I.left}</button><span>${ymLabel(calYm)}</span><button type="button" data-cal="1" aria-label="Sonraki ay" ${!f.pending&&calYm>=CUR?'disabled style="opacity:.3"':''}>${I.right}</button></div>${calHtml(f.date,calYm,!!f.pending)}`}
      const notes=[];[...D().tx].filter(x=>x.cat===f.cat&&x.note).sort((a,b)=>b.date.localeCompare(a.date)).forEach(x=>{if(!notes.includes(x.note)&&notes.length<5)notes.push(x.note)});
      if(f.note&&!notes.includes(f.note))notes.unshift(f.note);
      const g=f.type==='gelir';
      return`<h2 id="sheetTitle" class="q">${item?'Kaydı düzenle':'Kontrol et ve kaydet'}</h2>
        ${(()=>{const wv=amtWarn(f.amount,typicalAmt(f.cat,f.billId));return wv?`<button type="button" class="warnbar" data-jump="amt">${esc(wv)} <u>Tutarı düzelt</u></button>`:''})()}
        <div class="rv-hero ${g?'gelir':''}"><small>${g?'Gelir':'Gider · '+(f.area==='ev'?'Ev':'Ofis')}</small><button type="button" data-jump="amt"><b>${g?'+':'−'}${TL2.format(f.amount)}</b></button></div>
        <div class="rv">
          <button type="button" data-jump="type"><span>Tür</span>${g?'Gelir':'Gider'}</button>
          ${g?'':`<button type="button" data-jump="area"><span>Alan</span>${f.area==='ev'?'Ev':'Ofis'}</button>`}
          <button type="button" data-jump="cat"><span>Kategori</span>${esc(f.cat)}</button>
          <button type="button" data-jump="date"><span>Tarih</span>${dateNice(f.date)}</button></div>
        ${g&&!item?`<button type="button" class="chip pendchip ${f.pending?'on':''}" data-pend>${f.pending?I.check.replace('<svg','<svg width="14" height="14" style="vertical-align:-2px"')+' ':''}Henüz tahsil edilmedi (vadeli gelir)</button>`:''}
        <div class="lbl">Not ekle (isteğe bağlı)</div><div class="chips" id="notes">${notes.map(n=>`<button type="button" class="chip ${n===f.note?'on':''}" data-note="${esc(n)}">${esc(n)}</button>`).join('')}<button type="button" class="chip manualchip" data-mnote>Elle yaz</button></div>
        <div class="mbox" id="nbox" hidden><label class="field">Not<input id="nText" maxlength="80" placeholder="Örn. Batıkent daire kaporası" autocomplete="off"></label></div>
        <div class="actions">${item?'<button type="button" class="btn danger" id="fDel">Sil</button>':''}<button type="button" class="btn primary" id="fSave">${I.check}Kaydet</button></div>`;
    },
    bind(s,p,w){
      p.addEventListener('click',e=>{const t=e.target;
        const pk=t.closest('[data-pick]');if(pk){const v=pk.dataset.pick;$$('[data-pick]',p).forEach(x=>x.classList.remove('sel'));
          if(s==='type'&&v==='gelir'&&!item){setTimeout(()=>incomeForm(null,{date:f.date}),180);return}
          if(s==='type'){if(f.type!==v){f.type=v;if(v==='gelir')f.area='ofis';if(!CATS[v][f.area].includes(f.cat))f.cat=''}}
          else if(s==='area'){if(f.area!==v){f.area=v;if(!CATS[f.type][v].includes(f.cat))f.cat=''}}
          else if(s==='cat'){if(f.cat!==v){f.cat=v;if(!item&&!preset?.receipt)buf=''}}
          pick(pk,()=>{if(!f.cat&&(s==='type'||s==='area'))w.show(s==='type'&&f.type==='gelir'?2:steps.indexOf(s)+1,1);else w.next()});return}
        const k=t.closest('[data-k]');if(k){buf=kpPress(buf,k.dataset.k);upd();return}
        const qq=t.closest('[data-q]');if(qq){buf=bufOf(+qq.dataset.q);upd();setTimeout(()=>{f.amount=bufVal(buf);w.next()},220);return}
        if(t.closest('#amtOk')){f.amount=bufVal(buf);if(f.amount>0)w.next();return}
        const dy=t.closest('[data-day]');if(dy){f.date=dy.dataset.day;dy.classList.add('on');setTimeout(()=>w.next(),200);return}
        const cl=t.closest('[data-cal]');if(cl){calYm=shiftYm(calYm,+cl.dataset.cal);if(calYm>CUR&&!f.pending)calYm=CUR;w.show(4,0);return}
        const j=t.closest('[data-jump]');if(j){w.jump(j.dataset.jump);return}
        if(t.closest('[data-pend]')){f.pending=!f.pending;if(f.pending){if(f.date<=TODAY)f.date=addDays(TODAY,7);calYm=ymOf(f.date);w.jump('date')}else{if(f.date>TODAY)f.date=TODAY;w.show(5,0)}return}
        if(t.closest('[data-mnote]')){const bx=$('#nbox',p);bx.hidden=false;const i=$('#nText',p);i.value=f.note||'';i.oninput=()=>{f.note=i.value.trim().slice(0,80);$$('[data-note]',p).forEach(x=>x.classList.remove('on'))};i.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();i.blur()}};setTimeout(()=>i.focus(),50);return}
        const nt=t.closest('[data-note]');if(nt){f.note=f.note===nt.dataset.note?'':nt.dataset.note;$$('[data-note]',p).forEach(x=>x.classList.toggle('on',x.dataset.note===f.note));return}
        if(t.closest('#fSave')){if(!(f.amount>0)){w.jump('amt');return}if(!f.cat){w.jump('cat');return}
          if(f.pending&&f.type==='gelir'&&!item){store.put('plan',{id:f.id,dir:'in',area:'ofis',title:f.note||f.cat,cat:f.cat,amount:f.amount,date:f.date<TODAY?TODAY:f.date,done:null,since:TODAY});if(st.view==='takvim'){st.calYm=ymOf(f.date<TODAY?TODAY:f.date);st.calDay=null}closeSheet();render();toast('Vadeli gelir olarak takvime eklendi');return}
          const nextTx={...(item||{}),id:f.id,type:f.type,area:f.type==='gelir'?'ofis':f.area,cat:f.cat,amount:f.amount,date:f.date,note:f.note||'',...(f.billId?{billId:f.billId}:{})};delete nextTx.pending;
          if(item){if(!saveLinkedTx(item,nextTx))return;}else store.put('tx',nextTx);
          if(!item&&st.view==='ozet')st.month=ymOf(f.date);closeSheet();render();toast((item?'Kayıt güncellendi':'Kayıt eklendi')+(f.type==='gider'?limitNote(f.area):''));return}
        if(t.closest('#fDel')){const L=txLinks(item);const undo=deleteLinkedTx({...item});closeSheet();render();toast(L.plan?'Kayıt silindi; takvimdeki ödeme tekrar bekliyor':L.bill?'Kayıt silindi; sabit gider bu ay için tekrar bekliyor':'Kayıt silindi',undo);return}
        if(t.closest('#fScan')){closeSheet();setTimeout(receiptFlow,420);return}
        if(t.closest('[data-voice]')){closeSheet();setTimeout(voiceForm,420);return}
      });
      const upd=()=>{const d=$('#disp',p);d.textContent=bufShow(buf);d.classList.toggle('zero',!buf);d.classList.remove('bump');void d.offsetWidth;d.classList.add('bump');$('#amtOk',p).disabled=!(bufVal(buf)>0)};
    }})});
}
async function shrink(file){const url=URL.createObjectURL(file);try{const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url});const k=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight));const c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*k);c.height=Math.round(img.naturalHeight*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(r,'image/jpeg',.85))}finally{URL.revokeObjectURL(url)}}

function billForm(item){
  const f=item?{...item,paid:{...(item.paid||{})}}:{id:uid(),name:'',area:st.area==='all'?'ev':st.area,cat:'',amount:0,day:0,paid:{},dir:'out'};
  const steps=['area','cat','name','amt','day','review'],RV=5;let buf=bufOf(f.amount);
  openSheet(wizardShell(steps),root=>{runWizard(root,steps,item?RV:0,{
    html(s){
      if(s==='area')return`<h2 id="sheetTitle" class="q">Sabit gider nereye ait?</h2><div class="tiles">
        <button type="button" class="tile ${f.area==='ev'?'sel':''}" data-pick="ev">${IC.home}<span><b>Ev</b><small>Ev faturaları</small></span></button>
        <button type="button" class="tile t-pea ${f.area==='ofis'?'sel':''}" data-pick="ofis">${IC.office}<span><b>Ofis</b><small>Ofis giderleri</small></span></button></div>`;
      if(s==='cat')return catStep('Kategorisi',CATS.gider[f.area],f.cat);
      if(s==='name')return nameStep(f,'name','Adı');
      if(s==='amt'){const q=recentAmts('gider',f.cat,[500,1000,2500,5000]);return`<h2 class="q">${esc(f.name)} · yaklaşık tutar</h2><p class="note" style="margin:-10px 2px 10px">Her ay değişiyorsa boş geç; tutarı o ay girersin.</p><div class="disp ${buf?'':'zero'}" id="disp">${bufShow(buf)}</div>
        <div class="quick">${q.map(a=>`<button type="button" class="chip" data-q="${a}">${TL2.format(a)}</button>`).join('')}</div>${kpHtml()}<button type="button" class="btn primary wide" id="amtOk" ${bufVal(buf)>0?'':'disabled'}>Devam</button><button type="button" class="btn ghost wide" id="amtSkip" style="margin-top:8px">Her ay değişiyor, boş geç</button>`}
      if(s==='day'){let h='';for(let d=1;d<=31;d++)h+=`<button type="button" data-dd="${d}" class="${d===f.day?'on':''}">${d}</button>`;return`<h2 class="q">Her ayın kaçında ödenir?</h2><div class="cal">${h}</div><p class="note">Ay 31 çekmiyorsa son gün sayılır.</p>`}
      return`<h2 id="sheetTitle" class="q">${item?'Faturayı düzenle':'Kontrol et ve kaydet'}</h2>
        <div class="rv-hero"><small>${f.area==='ev'?'Ev':'Ofis'} · her ay</small><button type="button" data-jump="amt"><b>${f.amount>0?'≈ '+TL2.format(f.amount):'Ay ay girilecek'}</b></button></div>
        <div class="rv"><button type="button" data-jump="area"><span>Alan</span>${f.area==='ev'?'Ev':'Ofis'}</button><button type="button" data-jump="cat"><span>Kategori</span>${esc(f.cat)}</button><button type="button" data-jump="name"><span>Adı</span>${esc(f.name)}</button><button type="button" data-jump="day"><span>Ödeme günü</span>Her ayın ${f.day}'${[1,5,8,11,15,18,21,25,28,31].includes(f.day)?'i':[3,4,13,14,23,24].includes(f.day)?'ü':[6,9,16,19,26,29].includes(f.day)?'sı':'si'}</button></div>
        <div class="actions">${item?'<button type="button" class="btn danger" id="bDel">Sil</button>':''}<button type="button" class="btn primary" id="bSave">${I.check}Kaydet</button></div>`},
    bind(s,p,w){
      if(s==='name')bindName(p,f,'name',w);
      p.addEventListener('click',e=>{const t=e.target;
        const pk=t.closest('[data-pick]');if(pk){const v=pk.dataset.pick;$$('[data-pick]',p).forEach(x=>x.classList.remove('sel'));
          if(s==='area'){if(f.area!==v){f.area=v;if(!CATS.gider[v].includes(f.cat))f.cat=''}pick(pk,()=>f.cat?w.next():w.show(1,1));return}
          if(s==='cat'){if(f.cat!==v){f.cat=v;if(!item){f.name='';buf=''}}pick(pk,()=>f.name?w.next():w.show(2,1));return}}
        const k=t.closest('[data-k]');if(k){buf=kpPress(buf,k.dataset.k);upd();return}
        const qq=t.closest('[data-q]');if(qq){buf=bufOf(+qq.dataset.q);upd();setTimeout(()=>{f.amount=bufVal(buf);w.next()},220);return}
        if(t.closest('#amtOk')){f.amount=bufVal(buf);if(f.amount>0)w.next();return}
        if(t.closest('#amtSkip')){f.amount=0;buf='';w.next();return}
        const dd=t.closest('[data-dd]');if(dd){f.day=+dd.dataset.dd;dd.classList.add('on');setTimeout(()=>w.next(),200);return}
        const j=t.closest('[data-jump]');if(j){w.jump(j.dataset.jump);return}
        if(t.closest('#bSave')){if(!f.cat){w.jump('cat');return}if(!f.name)f.name=f.cat;if(!f.day){w.jump('day');return}
          const nb={...(item||{}),id:f.id,name:f.name,area:f.area,cat:f.cat,amount:f.amount,day:f.day,paid:f.paid,since:f.since||TODAY};
          const moved=item?Object.values(f.paid||{}).map(id=>S.tx.find(t=>t.id===id&&t.billId===f.id)).filter(t=>t&&t.area!==f.area).map(t=>['tx',{...t,area:f.area}]):[];
          if(moved.length)store.batch([['bill',nb],...moved]);else store.put('bill',nb);closeSheet();render();toast(item?'Fatura güncellendi':'Fatura eklendi');return}
        if(t.closest('#bDel')){const copy={...item};const linked=S.tx.filter(t=>t.billId===item.id);
          if(linked.length){store.batch(linked.map(t=>{const k={...t};delete k.billId;return['tx',k]}),[['bill',item.id]]);}else store.del('bill',item.id);
          closeSheet();render();toast(linked.length?'Sabit gider silindi; geçmiş ödemeler hareketlerde kaldı':'Fatura silindi',()=>{store.batch([['bill',copy],...linked.map(t=>['tx',t])]);render()})}
      });
      const upd=()=>{const d=$('#disp',p);d.textContent=bufShow(buf);d.classList.toggle('zero',!buf);d.classList.remove('bump');void d.offsetWidth;d.classList.add('bump');$('#amtOk',p).disabled=!(bufVal(buf)>0)};
    }})});
}
function unpayBill(id,ym=CUR){if(!financeRefresh())financeWriteError();const b=S.bills.find(x=>x.id===id);if(!b)return;const ref=b.paid&&b.paid[ym];const linked=S.tx.find(t=>t.id===ref);if(linked&&linked.billId!==b.id){toast('Fatura bağlantısı tutarsız. Kayıt silinmedi.');return;}const p={...(b.paid||{})};delete p[ym];store.batch([['bill',{...b,paid:p}]],linked?[['tx',linked.id]]:[]);render();toast('Ödeme geri alındı')}

/* ---------- dışa aktarma ---------- */
function csv(){const q=v=>{let s=String(v??'');if(/^[\s\uFEFF]*[=+\-@]/u.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return/[;"\r\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s};
  return '﻿'+['Tarih;Tür;Alan;Kategori;Tutar;Açıklama;Danışman;Mülk;Firma;Proje;İlçe;Mahalle',...[...S.tx].sort((a,b)=>a.date.localeCompare(b.date)).map(x=>{const d=x.deal||{};return[x.date,x.type==='gelir'?'Gelir':'Gider',x.area==='ev'?'Ev':'Ofis',x.cat,String(x.amount).replace('.',','),x.note||'',x.dan||'',[d.ptype,d.room].filter(Boolean).join(' '),d.firma||'',d.proje||'',d.ilce&&d.mahalle?d.ilce:'',d.mahalle||''].map(q).join(';')})].join('\n')}
function blobSave(name,data,mime){if(FINANCE_APK){if(!window.EonFinanceFiles){toast('Dosya kaydetmek için Android System WebView’i güncelle.');return;}try{window.EonFinanceFiles.postMessage(JSON.stringify({name,data}));}catch(_){toast('Dosya kaydedilemedi.');}return;}const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:mime}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}
async function copyText(t,ok){try{await navigator.clipboard.writeText(t);toast(ok)}catch(e){toast('Kopyalanamadı. Tarayıcı izin vermedi.')}}
let wipeArmed=0;
async function act(a,el){
  if(a==='backupPersist'){backupPersist=await backup.persistence(true);backupPaint();toast(backupPersist==='granted'?'Kalıcı depolama izni verildi.':'Tarayıcı kalıcı depolama izni vermedi; harici yedek al.');return;}
  if(a==='backupList'){try{backupDays=await backup.history();backupDayList();}catch{toast('Günlük yedekler okunamadı.');}return;}
  if(a==='backupDownload'){try{const d=await backup.historical(el.dataset.day);if(!d)throw Error('invalid');backupDownload(d,el.dataset.day);}catch{toast('Doğrulanmış yedek okunamadı.');}return;}
  if(a==='asilCloudAllow'||a==='asilCloudDeny'){
    const ok=asilConsentSet(a==='asilCloudAllow'?'granted':'denied');
    renderVeri();toast(ok?(a==='asilCloudAllow'?'Doğal sohbet izni kaydedildi.':'Doğal sohbet kapatıldı.'):'İzin kaydedilemedi. Bu oturumda bulut sohbeti kapalı.');
    return;
  }
  if(a==='prev'){st.month=shiftYm(st.month,-1);render()}
  else if(a==='next'){if(st.month<CUR){st.month=shiftYm(st.month,1);render()}}
  else if(a==='openReports')openReports(el.dataset.period);
  else if(a==='reportMove')moveReport(el.dataset.period,+el.dataset.dir);
  else if(a==='reportSelect'){
    report.period=el.dataset.period;
    report.limit=30;
    render();
    $('#report-transactions-title').focus({preventScroll:true});
    $('#report-transactions').scrollIntoView({block:'start',behavior:RM()?'instant':'smooth'});
  }
  else if(a==='reportType'){
    report.type=el.dataset.typeValue;
    report.limit=30;
    render();
    $('[data-act="reportType"][aria-pressed="true"]').focus({preventScroll:true});
  }
  else if(a==='reportMore'){
    const previous=report.limit;
    report.limit+=30;
    render();
    const item=$$('.report-record')[previous];
    if(item){item.tabIndex=-1;item.focus()}
  }
  else if(a==='newBill')billForm();
  else if(a==='asilTalk')toggleAsilTalk();
  else if(a==='voice')voiceForm();
  else if(a==='receipt')receiptFlow();
  else if(a==='newExp')txForm(null,{type:'gider'});
  else if(a==='newInc')incomeForm();
  else if(a==='limEdit')limitEdit();
  else if(a==='tAdd'){const i=$('#tIn');const n=addTeam(i&&i.value);if(!n){i&&i.focus();return}render();toast(`${n} danışman olarak eklendi`)}
  else if(a==='goSubs'){location.hash='abone'}
  else if(a==='danNew')danNew();
  else if(a==='danKom')incomeForm(null,{cat:'Komisyon'});
  else if(a==='fxSetup'){if(!wrap.hidden){closeSheet();setTimeout(fxSetup,420)}else fxSetup()}
  else if(a==='fxAll')fxAllSheet();
  else if(a==='fxSame'){const ym=st.month;const rs=fxRows(ym,S).filter(r=>!r.done&&!r.inv&&r.last>0);rs.forEach(r=>saveFixed(r.b,ym,r.last));render();toast(`${rs.length} sabit gider onaylandı`,()=>{rs.forEach(r=>unpayBill(r.b.id,ym))})}
  else if(a==='fxVoice'){if(!wrap.hidden){closeSheet();setTimeout(fxVoice,420)}else fxVoice()}
  else if(a==='notifPerm'){try{const r=await Notification.requestPermission();if(r==='granted'){toast('Bildirimler açıldı');localNotify()}render()}catch(e){}}
  else if(a==='newTx'){st.view==='takvim'?planForm():txForm()}
  else if(a==='newPlan')planForm();
  else if(a==='calprev'){st.calYm=shiftYm(st.calYm,-1);st.calDay=null;render()}
  else if(a==='calnext'){st.calYm=shiftYm(st.calYm,1);st.calDay=null;render()}
  else if(a==='calall'){st.calDay=null;render()}
  else if(a==='csv'){if(!S.tx.length){toast('Dışa aktarılacak kayıt yok');return}
    if(dl){try{await dl.save({filename:`eon-finans-hareketler-${TODAY}.csv`,data:csv()});toast('CSV hazırlandı')}catch(e){toast('İndirme yapılmadı')}}else if(STANDALONE){blobSave(`eon-finans-hareketler-${TODAY}.csv`,csv(),'text/csv;charset=utf-8');if(!FINANCE_APK)toast('CSV indirildi')}else copyText(csv(),'CSV panoya kopyalandı')}
  else if(a==='json'){if(backupBlocked){toast('Ana kayıt doğrulanmadı; boş yedek oluşturulmadı.');return;}const j=JSON.stringify({app:'eon-finans',v:SCHEMA,tx:S.tx,bills:S.bills,plans:S.plans,cfgs:S.cfgs.filter(c=>c.id!=='cfg-meta')});if(dl){try{await dl.save({filename:`eon-finans-yedek-${TODAY}.json`,data:j});toast('Yedek hazırlandı')}catch(e){toast('İndirme yapılmadı')}}else if(STANDALONE){blobSave(`eon-finans-yedek-${TODAY}.json`,j,'application/json');prefs.lastBackupAt=TODAY;ls.set('denge.prefs',prefs);if(!FINANCE_APK)toast('Yedek indirildi')}else copyText(j,'Yedek panoya kopyalandı')}
  else if(a==='pickImport'){const inp=$('#impFile');inp.onchange=async()=>{const fl=inp.files[0];inp.value='';if(!fl)return;if(fl.size>8000000){$('#impErr').textContent='Yedek dosyası çok büyük.';return;}try{importText(await fl.text())}catch(e){$('#impErr').textContent='Dosya okunamadı.'}};inp.click()}
  else if(a==='wipe'){if(!wipeArmed){wipeArmed=1;el.textContent='Emin misin? Silmek için tekrar dokun';setTimeout(()=>{wipeArmed=0;const w=$('#wipe');if(w)w.textContent='Tüm kayıtlarımı sil'},4000);return}
    wipeArmed=0;
    if(STANDALONE){try{localStorage.setItem(ASILBackup.ERASE,'pending');}catch{toast('Yedek silme işareti yazılamadı; hiçbir kayıt silinmedi.');return;}}
    try{store.batch([], [...S.tx.map(x=>['tx',x.id]),...S.bills.map(x=>['bill',x.id]),...S.plans.map(x=>['plan',x.id])]);}catch{if(STANDALONE)try{localStorage.removeItem(ASILBackup.ERASE);}catch{}toast('Silme tamamlanmadı.');return;}
    if(STANDALONE){try{localStorage.setItem(ASILBackup.ERASE,'done');}catch{}const result=await backupSync(localStorage.getItem(LS));backupDays=[];render();toast(result?.kind==='ready'?'Kayıtlar ve eski otomatik yedekler silindi.':'Ana kayıtlar silindi; eski yedek temizliği bekliyor.');}else{render();toast('Tüm kayıtlar silindi');}}
}
const IDRX=/^[\w\-.~:@+]+$/,str=(v,n)=>String(v??'').slice(0,n),isDate=v=>typeof v==='string'&&/^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(v)&&+v.slice(8)>=1&&+v.slice(8)<=daysIn(ymOf(v));
const validId=v=>typeof v==='string'&&IDRX.test(v);
const positiveAmount=v=>(typeof v==='number'||typeof v==='string')&&Number.isFinite(+v)&&+v>0;
function cleanDeal(d){if(!d||typeof d!=='object')return null;const o={};for(const k of ['ptype','op','room','firma','proje','blok','daire','ilce','mahalle','sokak','ada','mode','from'])if(d[k]!=null)o[k]=str(d[k],60);for(const k of ['m2','price','rate','sides','kom'])if(d[k]!=null)o[k]=+d[k]||0;o.kdv=!!d.kdv;return o}
function importText(txt){const err=$('#impErr');let records,n;try{
  const o=JSON.parse(txt);
  if(!o||!Array.isArray(o.tx)||['bills','plans','cfgs'].some(k=>o[k]!=null&&!Array.isArray(o[k])))throw new Error('Yedek yapısı geçersiz');
  records=[];
  o.tx.forEach(x=>{if(!x||!validId(x.id)||!isDate(x.date)||!positiveAmount(x.amount)||!['gelir','gider'].includes(x.type))throw new Error('Hareket geçersiz');const t={id:x.id,type:x.type,area:x.type==='gelir'||x.area==='ofis'?'ofis':'ev',cat:str(x.cat||'Diğer',40),amount:+x.amount,date:x.date,note:str(x.note,80)};
    for(const k of ['billId','planId','dan'])if(x[k])t[k]=str(x[k],60);if(x.danPay!=null&&+x.danPay>=0&&+x.danPay<=100)t.danPay=+x.danPay;const d=cleanDeal(x.deal);if(d)t.deal=d;records.push(['tx',t])});
  (o.bills||[]).forEach(b=>{if(!b||!validId(b.id)||typeof b.name!=='string'||!b.name.trim()||(b.amount!=null&&(!Number.isFinite(+b.amount)||+b.amount<0)))throw new Error('Sabit gider geçersiz');const paid={};if(b.paid&&typeof b.paid==='object')for(const k in b.paid)if(/^\d{4}-\d{2}$/.test(k))paid[k]=typeof b.paid[k]==='string'?str(b.paid[k],60):true;
    const x={id:b.id,name:str(b.name,40),area:b.area==='ofis'?'ofis':'ev',cat:str(b.cat||'Faturalar',40),amount:+b.amount||0,day:Math.min(31,Math.max(1,Math.round(+b.day)||1)),kind:b.kind==='i'?'i':'f',paid};
    if(isDate(b.since))x.since=b.since;if(b.subNo){x.subNo=str(b.subNo,24);x.provider=str(b.provider,40)}records.push(['bill',x])});
  (o.plans||[]).forEach(q=>{if(!q||!validId(q.id)||typeof q.title!=='string'||!q.title.trim()||!positiveAmount(q.amount)||!isDate(q.date))throw new Error('Takvim kaydı geçersiz');const x={id:q.id,dir:q.dir==='in'?'in':'out',area:q.dir==='in'||q.area==='ofis'?'ofis':'ev',title:str(q.title,60),cat:str(q.cat||'Diğer',40),amount:+q.amount,date:q.date,done:typeof q.done==='string'?q.done:null};
    for(const k of ['group','dan'])if(q[k])x[k]=str(q[k],60);if(q.danPay!=null&&+q.danPay>=0&&+q.danPay<=100)x.danPay=+q.danPay;if(isDate(q.since))x.since=q.since;const d=cleanDeal(q.deal);if(d)x.deal=d;records.push(['plan',x])});
  n=records.length;
  (o.cfgs||[]).forEach(c=>{if(c&&c.id==='cfg-limits'&&c.limits)records.push(['cfg',{id:'cfg-limits',limits:{ev:+c.limits.ev||0,ofis:+c.limits.ofis||0}}]);if(c&&c.id==='cfg-teampay'&&c.pay&&typeof c.pay==='object'){const pay={};for(const k in c.pay){const v=+c.pay[k];if(v>=0&&v<=100)pay[str(k,40)]=v}records.push(['cfg',{id:'cfg-teampay',pay}])}if(c&&c.id==='cfg-team'&&Array.isArray(c.list))records.push(['cfg',{id:'cfg-team',list:c.list.map(v=>str(v,40)).filter(Boolean)}])});
  }catch(e){if(err)err.textContent='Bu dosya geçerli bir Eon Finans yedeği değil.';return}
  if(STANDALONE&&backupBlocked){
    if(!window.confirm('Ana kayıt doğrulanamadı. Seçtiğin dosya yeni ana kayıt olarak yüklensin mi?'))return;
    const next=ASILBackup.empty();for(const [kind,item] of records)next[financeKeys[kind]].push(item);
    const raw=JSON.stringify(next);if(!ASILBackup.parse(raw)||financeLinkIssues(next).size){if(err)err.textContent='Yedek kayıtları veya bağlantıları doğrulanamadı.';return;}
    try{localStorage.setItem(LS,raw);localStorage.setItem(ASILBackup.ERASE,'done');S=next;backupBlocked=false;backupSync(raw);}catch{if(err)err.textContent='Yedek kaydedilemedi.';return;}
  }else if(!store.merge(records)){if(err)err.textContent='Yedek kaydedilemedi. Cihazın tarayıcı depolama alanını kontrol et.';return}
  maintain();render();toast(`${n} kayıt geri yüklendi`)}

/* ---------- olaylar ---------- */
document.addEventListener('click',e=>{const t=e.target;
  const ar=t.closest('[data-area]');if(ar){st.area=ar.dataset.area;if(st.view==='rapor'){report.limit=30;if(st.area==='ev')report.type='gider'}render();return}
  const ty=t.closest('[data-type]');if(ty){st.type=ty.dataset.type;render();return}
  const ac=t.closest('[data-act]');if(ac){act(ac.dataset.act,ac);return}
  const tx=t.closest('[data-tx]');if(tx){const d=D();txForm(d.tx.find(x=>x.id===tx.dataset.tx));return}
  const dpr=t.closest('[data-dper]');if(dpr){danPer=dpr.dataset.dper;render();return}
  const dgr=t.closest('[data-dgrp]');if(dgr){danGrp=dgr.dataset.dgrp;render();return}
  const dpy=t.closest('[data-dpay]');if(dpy){danPaySheet(dpy.dataset.dpay);return}
  const dpn=t.closest('[data-dpaynow]');if(dpn){danPayNow(dpn.dataset.dpaynow);return}
  const ddt=t.closest('[data-ddet]');if(ddt){danDetail(ddt.dataset.ddet);return}
  const td=t.closest('[data-tdel]');if(td){const n=td.dataset.tdel;removeTeam(n);render();toast(`${n} listeden çıkarıldı`,()=>{addTeam(n);render()});return}
  const stb=t.closest('[data-subtab]');if(stb){subTab=stb.dataset.subtab;renderAbone();return}
  const cp=t.closest('[data-copy]');if(cp){copyText(cp.dataset.copy,'Abone no kopyalandı');return}
  const se=t.closest('[data-sub],[data-subedit]');if(se){const id=se.dataset.sub||se.dataset.subedit;const b=S.bills.find(x=>x.id===id);if(!b){toast('Abonelik bulunamadı.');return}if(!wrap.hidden){closeSheet();setTimeout(()=>subForm(b),420)}else subForm(b);return}
  const sn=t.closest('[data-subnew]');if(sn){const[a,n,c]=sn.dataset.subnew.split('|');const nb={id:uid(),name:n,area:a,cat:c,amount:0,day:15,kind:'i',paid:{},since:TODAY};subForm(nb,true);return}
  const fx=t.closest('[data-fx]');if(fx){const b=D().bills.find(x=>x.id===fx.dataset.fx);if(!wrap.hidden){closeSheet();setTimeout(()=>billAmount(b,st.month),420)}else billAmount(b,st.month);return}
  const bp=t.closest('[data-pay]');if(bp){billAmount(D().bills.find(x=>x.id===bp.dataset.pay),CUR);return}
  const bu=t.closest('[data-unpay]');if(bu){unpayBill(bu.dataset.unpay);return}
  const qk=t.closest('[data-quick]');if(qk){const[type,area,cat,amount]=qk.dataset.quick.split('|');txForm(null,{type,area,cat,amount:+amount});return}
  const ed=t.closest('[data-evdo]');if(ed){doEvent(ed.dataset.evdo);return}
  const eu=t.closest('[data-evundo]');if(eu){undoEvent(eu.dataset.evundo);return}
  const ee=t.closest('[data-evedit]');if(ee){const[k,id]=ee.dataset.evedit.split('|');if(k==='bill')billForm(D().bills.find(x=>x.id===id));else{const pl=D().plans.find(x=>x.id===id);if(pl&&pl.dir==='in')incomeForm(S.tx.find(t=>t.id===pl.done)||pl);else planForm(pl)}return}
  const cd=t.closest('[data-cday]');if(cd){st.calDay=st.calDay===cd.dataset.cday?null:cd.dataset.cday;render();return}
  const bi=t.closest('[data-bill]');if(bi){billForm(D().bills.find(x=>x.id===bi.dataset.bill));return}});
let qT;document.addEventListener('input',e=>{if(e.target.id==='q'){st.q=e.target.value;clearTimeout(qT);qT=setTimeout(()=>{const pos=e.target.selectionStart;renderHareketler();const n=$('#q');n.focus();try{n.setSelectionRange(pos,pos)}catch(x){}},180)}});
$('#fab').onclick=()=>st.view==='takvim'?planForm():txForm();

function playOverviewIntro(){
  const app=$('.app'),menu=$('nav.bar');
  const splash=document.createElement('div');
  const logo=$('.brand-logo').cloneNode();
  splash.className='app-intro';
  splash.setAttribute('aria-hidden','true');
  splash.append(logo);
  document.body.append(splash);
  app.inert=menu.inert=true;
  const mascot=$('#eon-asil');if(mascot)mascot.inert=true;
  let introDone=false,watchdog;
  const finish=()=>{if(introDone)return;introDone=true;clearTimeout(watchdog);splash.remove();app.inert=menu.inert=false;if(mascot)mascot.inert=false;};
  watchdog=setTimeout(finish,5000);

  logo.animate([
    {opacity:0,transform:'translateY(14px) scale(.94)'},
    {opacity:1,transform:'translateY(0) scale(1)'}
  ],{duration:450,easing:'cubic-bezier(.22,1,.36,1)'});

  setTimeout(()=>{
    openingOverview=false;
    if(st.view==='ozet')revealOverviewData?.();
    revealOverviewData=null;

    const mobile=matchMedia('(max-width: 899px)').matches;
    const rise={
      duration:mobile?2800:2050,
      easing:'cubic-bezier(.42,0,.58,1)'
    };
    const fromBottom=[{translate:`0 ${window.innerHeight}px`},{translate:'0 0'}];
    app.animate(fromBottom,rise);
    menu.animate(fromBottom,rise);
    logo.animate([{opacity:1},{opacity:0}],{delay:rise.duration*.16,duration:rise.duration*.25,fill:'forwards'});
    splash.animate([
      {clipPath:'inset(0 0 0 0)'},
      {clipPath:'inset(0 0 100% 0)'}
    ],{...rise,fill:'forwards'}).finished
      .then(finish,finish);
  },820);
}

let revealOverviewData=null;
let openingOverview=false;
if(STANDALONE){$('.app').inert=true;$('nav.bar').inert=true;$('#eon-asil').inert=true;}
(async()=>{
 try{await backupStart();}catch{backupBlocked=true;backupReady=true;S=ASILBackup.empty();}
 if(!backupBlocked){try{if(!store.col)maintain()}catch(e){}}
 if(STANDALONE){$('.app').inert=false;$('nav.bar').inert=false;$('#eon-asil').inert=false;}
 if(backupBlocked)location.hash='#veri';
 openingOverview=!backupBlocked&&(!location.hash||location.hash==='#ozet')&&!RM()&&typeof Element.prototype.animate==='function';
 go();if(openingOverview)playOverviewIntro();
 if(STANDALONE){const tick=()=>{if(!backupReady||backupBlocked||document.hidden)return;try{const raw=localStorage.getItem(LS);if(raw!==backupLastRaw||ASILBackup.dayKey(Date.now())!==backupLastDay||backup.status().kind!=='ready'){if(ASILBackup.parse(raw))backupSync(raw);}}catch{}};setInterval(tick,60000);document.addEventListener('visibilitychange',tick);}
})();


/* ---------- Claude yetenekleri ---------- */
async function migrate(db,col,id){try{let items=[];
    if(id){const ps=await db.collection('data/users/'+id).get();ps.docs.forEach(d=>{const v=d.data();if(v&&v.kind)items.push([d.id,v])})}
    if(!items.length)items=[...S.tx.map(x=>[x.id,{...x,kind:'tx'}]),...S.bills.map(x=>[x.id,{...x,kind:'bill'}]),...S.plans.map(x=>[x.id,{...x,kind:'plan'}])];
    for(const[k,v]of items)await col.doc(k).set(v);if(items.length)toast('Önceki kayıtların hesabına taşındı')}catch(e){failWrite(e)}}
const use=n=>window.claude&&window.claude.use?window.claude.use(n).catch(()=>null):Promise.resolve(null);
(async()=>{
  const [db,user]=await Promise.all([use('db'),use('user')]);
  let id=null;try{id=db&&user?await user.id():null}catch(e){}
  if(!db)return;
  let col;try{col=db.collection('ledger')}catch(e){return}
  st.status='wait';renderStatus();let first=true;
  const timer=setTimeout(()=>{if(st.status==='wait'){st.status='slow';renderStatus()}},10000);
  col.onSnapshot(snap=>{
    if(snap.metadata.fromCache&&snap.empty&&first)return;
    const tx=[],bills=[],plans=[],cfgs=[];snap.docs.forEach(d=>{const v=d.data();if(!v)return;const o={...v};delete o.kind;if(v.kind==='bill')bills.push(o);else if(v.kind==='tx')tx.push(o);else if(v.kind==='plan')plans.push(o);else if(v.kind==='cfg')cfgs.push(o)});
    if(!snap.metadata.fromCache){clearTimeout(timer);
      if(first){first=false;store.col=col;st.status='db';
        if(snap.empty){migrate(db,col,id);render();return}}}
    store.col=col;if(st.status!=='db'&&!snap.metadata.fromCache)st.status='db';
    S={tx,bills,plans,cfgs};if(!wrap.hidden&&document.activeElement&&document.activeElement.closest('.sheet')){renderStatus();needRender=true;return}render();if(!healedDb&&!snap.metadata.fromCache){healedDb=true;if(maintain())render()}
  },err=>{clearTimeout(timer);store.col=null;st.status='local';render();toast('Hesap verisine ulaşılamadı; bu cihazda saklanıyor.')});
})();
use('sample').then(async s=>{if(!s)return;sampleFn=s;try{const l=await s.limits();sampleImg=!!(l&&l.images)}catch(e){sampleImg=false}const b=$('#fScan');if(b&&sampleImg)b.hidden=false});
/* ---------- sesle / tek cümleyle kayıt ---------- */
let dict=null,voiceUI=null;
const KW={'Market':['market','migros','a101','bim','şok','alışveriş','bakkal','manav','kasap','carrefour'],'Kira':['ev kira','kira'],'Aidat':['aidat'],'Elektrik':['elektrik','elektriğ'],'Su':[' su ','su fatura','iski','aski'],'Doğalgaz':['doğalgaz','dogalgaz','gaz'],'İnternet':['internet','fiber'],'Telefon':['telefon','gsm','hat'],
 'Benzin':['benzin','yakıt','akaryakıt','mazot','motorin','opet','shell','petrol ofisi','depo doldur'],'Kişisel harcama':['kişisel','giyim','kıyafet','kuaför','berber','kozmetik','ayakkabı'],'Ulaşım':['taksi','otobüs','otopark','köprü','otoyol','ulaşım','bilet'],'Sağlık':['eczane','hastane','doktor','ilaç','sağlık'],'Eğitim':['okul','kurs','eğitim'],'Eğlence':['sinema','restoran','yemek','kafe','eğlence'],
 'Personel':['maaş','personel','prim','hakediş'],'İlan paketi':['sahibinden','ilan','emlakjet','hepsiemlak'],'Reklam':['reklam','instagram','google','broşür','tabela'],'Vergi':['vergi','kdv','stopaj','sgk'],'Muhasebe':['muhasebe','mali müşavir'],
 'Kırtasiye':['kırtasiye','kağıt','toner','kartvizit'],'Kredi & taksit':['kredi','taksit','ekstre','kart borcu'],'Çek & senet':['çek','senet'],'Ofis kirası':['ofis kira'],'Faturalar':['fatura'],
 'Komisyon':['komisyon','satış','satıştan','sattık','kiralama','kiralık','kiraladık','kapora'],'Danışman':['danışman','masa ücreti','masa parası'],'Eon Software':['eon','yazılım','software','lisans','sanal maket','crm'],'Diğer gelirler':['danışmanlık','ekspertiz','değerleme','faiz','kira geliri'],'Satış komisyonu':['satış'],'Kiralama komisyonu':['kiralama'],'Değerleme':['ekspertiz'],'Danışmanlık':['danışmanlık']};
const NUMW={bir:1,iki:2,'üç':3,'dört':4,'beş':5,'altı':6,yedi:7,sekiz:8,dokuz:9,on:10,yirmi:20,otuz:30,'kırk':40,elli:50,'altmış':60,'yetmiş':70,seksen:80,doksan:90};
function parseSpeech(raw){
  const t=' '+raw.toLocaleLowerCase('tr').replace(/[!?;]/g,' ').replace(/\s+/g,' ')+' ';
  const r={};
  // tutar: rakam (+bin/milyon)
  let m=t.match(/(\d{1,3}(?:[.\s]\d{3})+|\d+(?:,\d{1,2})?)\s*(bin|milyon)?/);
  if(m){let n=parseFloat(m[1].replace(/[.\s]/g,'').replace(',','.'));if(m[2]==='bin')n*=1000;if(m[2]==='milyon')n*=1e6;r.amount=Math.round(n*100)/100}
  else{let tot=0,cur=0,hit=false;for(const w of t.trim().split(' ')){if(w in NUMW){cur+=NUMW[w];hit=true}else if(w==='yüz'){cur=(cur||1)*100;hit=true}else if(w==='bin'){tot+=(cur||1)*1000;cur=0;hit=true}else if(w==='milyon'){tot+=(cur||1)*1e6;cur=0;hit=true}else if(hit&&!/^(lira|tl|₺)$/.test(w))break}
    if(hit)r.amount=tot+cur}
  r.type=/gelir|komisyon|tahsil|kapora|aldım|aldık|geldi|yattı|satış|sattık|kiraladık|ekspertiz|danışmanlık|eon|yazılım|lisans|masa ücreti/.test(t)?'gelir':'gider';
  // kategori: en uzun eşleşme
  const list=r.type==='gelir'?CATS.gelir.ofis:[...new Set([...CATS.gider.ev,...CATS.gider.ofis])];let best='',bl=0;
  for(const c of list)for(const k of (KW[c]||[c.toLocaleLowerCase('tr')]))if(t.includes(k)&&k.length>bl){best=c;bl=k.length}
  if(best==='Kira'&&/ofis/.test(t))best='Ofis kirası';
  if(r.type==='gider'&&best==='Faturalar'&&!/ofis/.test(t))best='';
  r.cat=best;
  if(r.type==='gelir')r.area='ofis';
  else if(/\bofis|işyeri|şirket/.test(t))r.area='ofis';
  else if(/\bev\b|\bevin\b|evde|eve /.test(t))r.area='ev';
  else if(best&&!CATS.gider.ev.includes(best))r.area='ofis';
  else if(best&&!CATS.gider.ofis.includes(best))r.area='ev';
  if(r.area&&r.cat&&r.type==='gider'&&!CATS.gider[r.area].includes(r.cat))r.cat=CATS.gider[r.area].includes('Faturalar')&&['Elektrik','Su','Doğalgaz','İnternet','Telefon'].includes(r.cat)?'Faturalar':r.cat;
  const g=t.match(/(\d+)\s*gün önce/);r.date=/evvelsi|önceki gün/.test(t)?addDays(TODAY,-2):/\bdün\b/.test(t)?addDays(TODAY,-1):g?addDays(TODAY,-Math.min(60,+g[1])):TODAY;
  r.note=raw.trim().replace(/\s+/g,' ').slice(0,80);r.note=r.note.charAt(0).toLocaleUpperCase('tr')+r.note.slice(1);
  return r}
async function smartParse(raw){const r=parseSpeech(raw);if(r.cat&&r.amount||!sampleFn)return r;
  try{const all=[...new Set([...CATS.gider.ev,...CATS.gider.ofis])];
    const j=await sampleFn.json(`Bir emlak ofisi sahibinin ev/ofis bütçe uygulamasına söylediği Türkçe cümle: "${raw.replace(/"/g,"'")}". Bugün ${TODAY}. Yalnızca JSON döndür: {"tur":"gider" veya "gelir","alan":"ev" veya "ofis" (gelir her zaman ofis),"kategori": gider ise şunlardan biri: ${all.join(', ')}; gelir ise şunlardan biri: ${CATS.gelir.ofis.join(', ')},"tutar": sayı veya null,"tarih":"YYYY-MM-DD"}`,{modelTier:'quick'});
    if(j){if(j.tur==='gelir'||j.tur==='gider')r.type=j.tur;r.area=r.type==='gelir'?'ofis':(j.alan==='ofis'||j.alan==='ev'?j.alan:r.area);
      const L=r.type==='gelir'?CATS.gelir.ofis:CATS.gider[r.area||'ev'];if(L.includes(j.kategori))r.cat=j.kategori;if(!r.amount&&+j.tutar>0)r.amount=+j.tutar;if(/^\d{4}-\d{2}-\d{2}$/.test(j.tarih||'')&&j.tarih<=TODAY)r.date=j.tarih}}catch(e){}
  return r}
/* ---------- sesli asistan ---------- */
function voiceRecordDate(text){
  const today=iso(new Date());
  const exact=text.match(/\b(\d{4}-\d{2}-\d{2}|\d{1,2}[./]\d{1,2}[./]\d{4})\b/);
  if(exact){
    const value=exact[1];
    const parts=value.split(/[./]/);
    const date=parts.length===3?parts[2]+'-'+pad(+parts[1])+'-'+pad(+parts[0]):value;
    return {date,expression:exact[0]};
  }
  const relative=text.match(/(?:^|[^\p{L}\d])(\d+|bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on)\s*(gün|hafta)\s*(önce|sonra)(?=$|[^\p{L}])/u);
  if(relative){
    const days=(NUMW[relative[1]]??+relative[1])*(relative[2]==='hafta'?7:1)*(relative[3]==='önce'?-1:1);
    return {date:Math.abs(days)<=3650?addDays(today,days):'invalid',expression:relative[0]};
  }
  const named=[
    [/(?:^|\s)(?:evvelsi gün|önceki gün)(?=$|\s|[.,!?])/,-2],
    [/(?:^|[^\p{L}])dün(?=$|[^\p{L}])/u,-1],[/(?:^|[^\p{L}])bugün(?=$|[^\p{L}])/u,0],[/(?:^|[^\p{L}])yarın(?=$|[^\p{L}])/u,1],
    [/\b(?:haftaya|gelecek hafta)\b/,7]
  ].find(([pattern])=>pattern.test(text));
  return named?{date:addDays(today,named[1]),expression:text.match(named[0])[0]}:{};
}
function voiceCategory(text,type){
  const categories=type==='gelir'?CATS.gelir.ofis:[...new Set([...CATS.gider.ev,...CATS.gider.ofis])];
  let match='',length=0;
  for(const category of categories){
    for(const label of [nk(category),...(KW[category]||[])]){
      const key=label.trim(); const hit=key.length<=3?(' '+text+' ').split(/[^\p{L}\p{N}]+/u).includes(key):text.includes(key);
      if(key.length>length&&hit){match=category;length=key.length}
    }
  }
  return match;
}
function voiceArea(text){
  if(/\b(?:ofis(?:e|te|in|ten)?|iş ?yeri|şirket)(?=$|[^\p{L}])/u.test(text))return 'ofis';
  return /\b(?:ev(?:e|de|in)?|kişisel)(?=$|[^\p{L}])/u.test(text)?'ev':'';
}
function voiceDraft(raw,previous){
  const today=iso(new Date());
  const phrase=nk(raw).replace(/\s+/g,' ');
  const text=phrase.match(/(?:değil|yerine)[,.\s]+(.+)$/)?.[1]||phrase;
  const date=voiceRecordDate(text);
  const words=text.replace(date.expression||/^$/, ' ').replace(/\bbir de\b/g,' ').replace(/\p{L}\d+/gu,' ').replace(/(?:^|\s)(?:not|açıklama)\s*:.+$/u,' ');
  const area=voiceArea(text)||voiceArea(phrase);
  const received=/tahsil edildi|tahsil etti[mk](?=$|[^\p{L}])|(?:ödeme(?:yi)?|para(?:yı)?|ücret(?:i)?) aldı[mk]|para geldi|hesab(?:a|ıma|ımıza) geçti|elime geçti|yattı/u.test(text);
  const paid=(received||/geldi|ödendi|ödedim|ödedik/.test(text))&&!/henüz|ödenmedi|edilmedi/.test(text);
  const waiting=/bekleyen|bekliyorum|gelecek|ödeyeceğim|ödenecek|vadeli|henüz|ödenmedi|edilmedi/.test(text);
  const income=voiceCategory(text,'gelir'),expense=voiceCategory(text,'gider');
  const explicitIncome=/\bgelir\b|alacak|tahsil/.test(text);
  const explicitExpense=/\bgider(?:e|i)?\b|harcadı[mk]|masraf|ödedim|ödedik|ödeyeceğim|ödenecek/.test(text);
  const type=explicitIncome?'gelir':explicitExpense?'gider':received||income?'gelir':expense?'gider':previous?.type||'gider';
  const draft={...previous,id:previous?.id||uid(),type};
  const monetary=words.match(/(?:^|[^\p{L}\d])((?:\d+(?:(?:[.,]\d+)|(?:[ \t]\d{3}(?!\d)))*(?:\s*(?:bin|milyon))?|(?:(?:bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on|yirmi|otuz|kırk|elli|altmış|yetmiş|seksen|doksan|yüz|bin|milyon|sıfır)\s+)+)\s*)(?:₺|tl(?=$|[^\p{L}])|lira(?:lık|ya|yı|nın|dan)?(?=$|[^\p{L}]))/u);
  const amountText=monetary?.[1]||words;
  const numeric=amountText.match(/\d+(?:(?:[.,]\d+)|(?:[ \t]\d{3}(?!\d)))*(?:\s*(bin|milyon))?/);
  const amount=numeric?(parseMoney(numeric[0])||0)*(numeric[1]==='bin'?1000:numeric[1]==='milyon'?1e6:1):amountOf(amountText);
  if(numeric||amount>1||amount===1&&(monetary||words.trim()==='bir')||/\bsıfır\b/.test(words))draft.amount=Math.round(amount*100)/100;
  if(/(?:^|[^\p{L}\d])(?:[-−]\s*\d|(?:eksi|negatif)\s+(?:\d|\p{L}))/u.test(words))draft.amount=0;
  const moneyHits=words.match(/\d+(?:[.,]\d+)*(?:\s*(?:bin|milyon))?\s*(?:tl(?=$|[^\p{L}])|lira|₺)/gu)||[];
  if(numeric&&!/^(?:\d{1,3}(?:[. ]\d{3})+(?:,\d{1,2})?|\d+(?:[,.]\d{1,2})?|\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?)(?:\s*(?:bin|milyon))?$/u.test(numeric[0]))draft.amount=0;
  if(moneyHits.length>1)draft.amount=0;
  if(/\b(?:abone|tesisat|sözleşme|hesap)\s*(?:no|numarası)/u.test(words)&&!monetary)draft.amount=0;
  const sameType=previous?.type===type;
  const category=type==='gelir'?income:expense;
  draft.cat=category||(sameType?previous.cat:'');
  if(type==='gider'&&draft.cat==='Kira'&&(area||previous?.area)==='ofis')draft.cat='Ofis kirası';
  draft.area=type==='gelir'?'ofis':area||(sameType?previous.area:'');
  if(!draft.area&&draft.cat&&draft.cat!=='Faturalar'){
    if(draft.cat==='Benzin'||!CATS.gider.ev.includes(draft.cat))draft.area='ofis';
    else if(!CATS.gider.ofis.includes(draft.cat))draft.area='ev';
  }
  if(draft.area&&['Su','Telefon','İnternet'].includes(draft.cat)&&draft.area==='ofis')draft.cat='Faturalar';
  if(type==='gider'&&draft.cat==='Benzin')draft.area='ofis';
  if(type==='gider'&&draft.cat==='Faturalar'&&draft.area==='ev')draft.cat='';
  const explicitRealized=paid||/\bgelir(?:e)? yaz|gelir olarak kaydet/.test(text);
  if(explicitRealized)draft.pending=false;
  else if(waiting||date.date>today&&isDate(date.date))draft.pending=true;
  else if(!sameType)draft.pending=type==='gelir'?null:false;
  if(date.date)draft.date=date.date;
  else if(!sameType||previous.pending!==true&&draft.pending===true)draft.date=draft.pending?'':today;
  if(!draft.pending&&!draft.date&&draft.pending!==null)draft.date=today;
  const note=raw.match(/(?:^|\s)(?:not|açıklama)\s*:\s*(.+)$/iu)?.[1]?.trim();
  draft.note=note?.slice(0,80)||(sameType&&previous.cat===draft.cat?previous.note:'')||draft.cat;
  return draft;
}

function voiceDraftQuestion(draft){
  if(!draft.area&&!draft.cat&&!draft.amount)return 'Ne ekleyeyim? Örneğin, 420 lira market ekle diyebilirsin.';
  if(!draft.area)return 'Ev için mi, ofis için mi?';
  if(!CATS[draft.type][draft.area].includes(draft.cat))return 'Hangi kategoriye ekleyeyim? Kategori adını söyle.';
  if(!(draft.amount>0)||!Number.isFinite(draft.amount)||!Number.isSafeInteger(Math.round(draft.amount*100)))return 'Geçerli, pozitif tutarı tek bir lira miktarı olarak söyler misin?';
  if(draft.pending===null)return 'Tahsil edildi mi, yoksa bekleyen tahsilat mı?';
  if(!isDate(draft.date)||!draft.pending&&draft.date>iso(new Date()))return draft.pending?'Vadesi hangi gün?':'İşlem hangi gün gerçekleşti?';
  return '';
}
function voiceDraftSummary(draft){
  const status=draft.pending?(draft.type==='gelir'?'bekleyen tahsilat':'planlı ödeme'):draft.type;
  const date=draft.date===iso(new Date())?'Bugün':reportDate(draft.date);
  return `${date}, ${draft.area==='ev'?'Ev':'Ofis'}, ${draft.cat}, ${TL2.format(draft.amount)} ${status}. Kaydedeyim mi?`;
}

async function writeVoiceRecord(draft){
  if(voiceDraftQuestion(draft))throw new Error('invalid draft');
  const kind=draft.pending?'plan':'tx';
  const {id,area,amount,cat,date,note,type}=draft;
  const item=kind==='plan'?{id,area,amount,cat,date,title:note.slice(0,60),dir:type==='gelir'?'in':'out',since:TODAY,done:null}:{id,area,amount,cat,date,note,type};
  if(store.col){
    await store.col.doc(id).set({...item,kind});
    if(!LIST(kind).some(record=>record.id===id))LIST(kind).push(item);
  }else{
    const current=ls.get(LS);
    if(current&&['tx','bills','plans','cfgs'].every(k=>Array.isArray(current[k])))S=current;
    const existing=LIST(kind).find(record=>record.id===id);if(existing&&!Object.keys(item).every(key=>existing[key]===item[key]))throw new Error('stale_record');if(!existing&&!store.merge([[kind,item]]))throw new Error('write');
    const saved=ls.get(LS)?.[kind==='plan'?'plans':'tx']?.find(record=>record.id===id);
    if(!saved||!Object.keys(item).every(key=>saved[key]===item[key]))throw new Error('unverified write');
  }
  return {id,kind,snapshot:item};
}
function cancellableVoiceRecord(saved,state=S){
  if(!saved?.id||!['plan','tx'].includes(saved.kind))return null;
  const records=saved.kind==='plan'?state.plans:state.tx;
  const item=records.find(record=>record.id===saved.id);
  if(!item||!saved.snapshot||item.done||item.planId||item.billId||state.plans.some(plan=>plan.done===item.id)||state.bills.some(b=>Object.values(b.paid||{}).includes(item.id))||!Object.keys(saved.snapshot).every(k=>item[k]===saved.snapshot[k]))return null;
  return item;
}
async function removeVoiceRecord(saved){
  const stored=store.col?null:ls.get(LS);
  const state=Array.isArray(stored?.tx)&&Array.isArray(stored.plans)?stored:S;
  if(!cancellableVoiceRecord(saved,state))return false;
  if(store.col)await store.col.doc(saved.id).delete();
  else{
    const key=saved.kind==='plan'?'plans':'tx';
    if(!financeCommit([],[[saved.kind,saved.id]]))throw new Error('write');
    return true;
  }
  const list=LIST(saved.kind);
  const index=list.findIndex(record=>record.id===saved.id);
  if(index>=0)list.splice(index,1);
  return true;
}

function requestedVoiceName(text){
  const value=text.match(/^(?:(?:senin )?adın\s+(.+?)\s+olsun|(?:senin )?adını\s+(.+?)\s+(?:koy|koydum|koyuyorum|yap)|sana\s+(.+?)\s+(?:diyeyim|diyeceğim))[.!?]*$/iu);
  if(!value)return null;
  const name=(value[1]||value[2]||value[3]).trim();
  return name.length<=32&&/^[\p{L}][\p{L}\p{M}'’-]*(?: [\p{L}][\p{L}\p{M}'’-]*){0,2}$/u.test(name)?name:'';
}
function voiceSmallTalk(command,name){
  if(/(?:^|\s)(?:adın ne|ismin ne|sen kimsin)(?=$|[,.!?\s])/.test(command))
    return name?`Benim adım ${name}. EON Finans'ta sesli kayıt asistanınım.`:'Ben EON Finans’ın sesli asistanıyım. Bana bir isim verebilirsin.';
  if(voiceCategory(command,'gelir')||voiceCategory(command,'gider'))return '';
  const ready=/(?:veri|kayıt) girişi (?:yapacağız|yapalım|yapacağım)|birkaç (?:veri|kayıt) (?:gireceğiz|girelim|gireceğim)|hazır mısın|kayıtlara başlayalım/.test(command);
  const checkIn=/nasılsın|nasıl gidiyor/.test(command);
  if(checkIn)return `İyiyim baba, teşekkür ederim.${ready?' Hazırım. İlk işlemi söyleyebilirsin.':' Sen nasılsın?'}`;
  if(ready)return 'Hazırım baba. İlk işlemi söyleyebilirsin.';
  if(/^(?:merhaba|selam|günaydın|iyi günler|iyi akşamlar)(?:[,.\s].*)?$/.test(command)&&!/[\d₺]|harca|öde|ekle|yaz|kaydet/.test(command))
    return `Merhaba${name?`, ben ${name}`:''}. Hazırım.`;
  if(/^(?:teşekkür ederim|teşekkürler|sağ ol|sağol)$/.test(command))return 'Rica ederim.';
  return '';
}

function voiceIntent(text){
  const s=nk(text);if(/(?:kaç|ne kadar|nedir|nasıl|mi|mı|mu|mü)(?=$|[^\p{L}])/u.test(s)&&!/\b(?:ekle|yaz|kaydet|girelim|girmek)\b/.test(s))return false;
  const cat=voiceCategory(s,'gelir')||voiceCategory(s,'gider');
  const verb=/(?:^|[^\p{L}])(?:ekle|yaz|kaydet|gir|girelim|girmek|ödedim|ödedik|harcadım|harcadık|tahsil ettim|aldım|geldi|ödeyeceğim)(?=$|[^\p{L}])/u.test(s);
  const money=/\d|(?:bin|milyon|yüz|lira|tl)(?=$|[^\p{L}])/u.test(s);
  return !!(cat&&(verb||money)||verb&&/(?:fatura|gider|gelir|masraf|kayıt|ödeme)/.test(s)||money&&/(?:gelir|gider|masraf)/.test(s));
}

const ASIL_GUIDE={
 ozet:'Genel ekran Tümü, Ev ve Ofis filtrelerini, aylık gerçekleşen net farkı, geciken ödemeleri, fiş çekmeyi, yeni gelir ve gideri, sabit giderleri ve limitleri gösterir. Net fark banka bakiyesi değildir.',
 hareketler:'Hareketler bölümünde gerçek gelir ve gider kayıtlarını arayabilir, tür ve alan seçebilir, bir kayda dokunarak düzenleyebilirsin. Silme işlemlerinde bağlantılı ödemeler takvimden geri alınmalıdır.',
 takvim:'Takvim bekleyen tahsilatları, planlı ödemeleri ve sabit giderleri gösterir. Öde veya Tahsil et seçeneği gerçekleşmiş kayıt oluşturur. Geri al düğmesi bağlantılı hareketi geri alır.',
 rapor:'Genel ekrandaki rapor bağlantısından günlük, haftalık, aylık ve yıllık gelir ve ödeme raporlarına ulaşabilirsin. Raporlar yalnızca kaydettiğin hareketleri gösterir.',
 veri:'Ayarlar bölümünde abonelikler, danışmanlar, harcama limitleriyle ilgili ayarlar, saklama bilgisi, CSV dışa aktarımı ve JSON yedekleme veya geri yükleme seçenekleri bulunur. Tüm kayıtları silme işlemi ayrıca onay gerektirir.',
 abone:'Ayarlar, Abonelikler bölümünde ev ve ofis için elektrik, doğalgaz, su ve internet gibi aboneliklerin numaralarını ve kurumlarını kaydedebilirsin. Bunları dış sohbet servisine göndermem.',
 danisman:'Danışmanlar panelinde ekip üyeleri, komisyon pay oranları, hakediş ve yapılan ödemeler izlenir. Komisyon işleminin mülk ve proje ayrıntılarını gelir ekleme ekranından girebilirsin.'
};
function asilAuditState(state){
 const ids=new Set(),duplicates=new Set(),rows=new Map();
 let invalid=0,orphan=0,mismatch=0,duplicateBills=0;
 for(const t of state.tx){if(ids.has(t.id))duplicates.add(t.id);ids.add(t.id);rows.set(t.id,t);if(!positiveAmount(t.amount)||!isDate(t.date)||!['gelir','gider'].includes(t.type)||!['ev','ofis'].includes(t.area)||t.type==='gelir'&&t.area!=='ofis')invalid++;}
 const seen=new Set();
 for(const t of state.tx){if(t.billId){const k=t.billId+'|'+ymOf(t.date);if(seen.has(k))duplicateBills++;seen.add(k);}}
 for(const b of state.bills){for(const [ym,ref] of Object.entries(b.paid||{})){if(typeof ref!=='string'){mismatch++;continue;}const t=rows.get(ref);if(!t)orphan++;else if(t.billId!==b.id||t.type!=='gider'||ymOf(t.date)!==ym)mismatch++;}}
 for(const p of state.plans){if(p.done){const t=rows.get(p.done);if(!t)orphan++;else if(t.planId!==p.id||t.type!==(p.dir==='in'?'gelir':'gider'))mismatch++;}}
 const reverse=[...financeLinkIssues(state)].filter(x=>x.startsWith('tx:')||x.startsWith('shared:')||x.startsWith('plan:link:')).length;return {invalid,orphan,mismatch:mismatch+reverse,duplicates:duplicates.size,duplicateBills,total:state.tx.length+state.bills.length+state.plans.length};
}
function asilSystemAnswer(text,allowNavigation=true){
 const t=nk(text).replace(/[.!?]+$/,'').trim();
 const question=/nasıl|nedir|ne işe|ne yap|hangi|nerede|nereden|anlat|bilgi|yardım|öğret|özellik|güvenli|güvenlik|tanıt|kontrol et|incele|açık var|hata var|sorun var|denetle/i.test(t);
 const nav=t.match(/^(?:beni )?(genel ekranı|ana ekranı|genel|hareketleri|hareketler|takvimi|takvim|raporları|raporlar|ayarları|ayarlar|abonelikleri|abonelikler|danışmanları|danışmanlar)(?: bölümünü| ekranını)? (?:aç|göster|git)$/u);
 if(nav){const v=nav[1];const route=v.startsWith('hareket')?'hareketler':v.startsWith('takvim')?'takvim':v.startsWith('rapor')?'rapor':v.startsWith('ayar')?'veri':v.startsWith('abone')?'abone':v.startsWith('danışman')?'danisman':'ozet';if(!allowNavigation)return 'Önce açık taslağı tamamlayalım veya iptal edelim.';location.hash='#'+route;return 'İstediğin bölüme geçiyorum. '+ASIL_GUIDE[route];}
 if(/(?:sistem|veri|kayıt|uygulama).*(?:denetle|açık var|hata var|sorun var|bütünlük|kontrol et)|(?:sistem denetimi|veri bütünlüğü|kayıt denetimi)/u.test(t)){
   const a=asilAuditState(S),n=a.invalid+a.orphan+a.mismatch+a.duplicates+a.duplicateBills;
   return n?'Yerel kayıt denetiminde '+a.invalid+' geçersiz hareket, '+a.orphan+' eksik bağlantı, '+a.mismatch+' tutarsız bağlantı ve '+(a.duplicates+a.duplicateBills)+' olası tekrar var. Hiçbir kaydı otomatik silmedim.':'Gerçek yerel kayıtlar üzerinde yaptığım sınırlı bütünlük kontrolünde geçersiz hareket, bağlantı hatası veya tekrar bulamadım. Bu, kapsamlı güvenlik denetimi değildir.';
 }
 if(/hangi (?:ekran|sayfa|bölüm)dayım|şu an neredeyim/u.test(t))return ({ozet:'Genel',rapor:'Raporlar',hareketler:'Hareketler',takvim:'Takvim',veri:'Ayarlar',abone:'Abonelikler',danisman:'Danışmanlar'}[st.view]||'Genel')+' ekranındasın.';
 if(/örnek veri|demo veri/u.test(t)&&question)return 'Örnek veri modu kaldırıldı. Ekranlar ve özetler yalnızca yerel kayıtlarını gösterir. Kayıt yoksa yeni kayıt ekleyebilir veya JSON yedeğini geri yükleyebilirsin.';
 if(/(?:ne yapabilirsin|neler yapabilirsin|sistemi anlat|uygulamayı anlat|uygulama nasıl|sistem nasıl|sistemi tanıt|uygulamayı tanıt|sistem özellikleri|uygulama özellikleri|sistemi ne kadar biliyorsun)/u.test(t))return 'Genel durumu, gerçek hareketleri, takvimi, raporları, abonelikleri, danışmanları ve yedeklemeyi biliyorum. Yerel kayıtlardan özet çıkarabilir, sesli gelir veya gider taslağı hazırlayabilir, onayla kaydedebilir ve uygun son sesli kaydı geri alabilirim. Ekranları açabilirim; banka hesabına ya da harici ödeme sistemine erişimim yok.';
 if(/(?:yedek|geri yükle|dışa aktar|csv|excel)/u.test(t)&&question)return 'Ayarlar bölümünde JSON yedeği indir, daha sonra Yedek dosyası seç ile geri yükle. CSV hareket listesini Excel için dışa aktarır, tam yedek değildir. Yükleme mevcut kayıtları kimliğe göre birleştirir; önce yedek al.';
 if(/(?:nerede saklan|veriler.*güven|gizlilik|özel bilgi|groq|banka bağlantı|internet olmadan|çevrimdışı)/u.test(t)&&question)return FINANCE_APK?'Bu Android sürümünde finans kayıtları telefonun içinde, uygulamanın kendi depolamasında durur. Cihaz değişince otomatik taşınmaz; JSON yedeği al. Bu sürümde genel sohbet ve bulut hizmeti yok; ses tanıma ve Aşil’in sesi telefonda çalışır. Yalnızca M1 ses modeli ilk kurulumda indirilir. Banka bağlantısı yok.':'Bu Vercel sürümünde finans kayıtları bu tarayıcının yerel depolamasındadır. Cihaz değişince otomatik taşınmaz; JSON yedeği al. Genel sohbet onayla Groq kullanır, finans komutları yerel işlenir. Mikrofon tanıma tarayıcının kendi hizmetini kullanabilir. Banka bağlantısı yok.';
 if(/(?:hangi.*kategori|kategoriler|kategori.*nelerdir)/u.test(t)){const area=voiceArea(t)||st.area;return /gelir/.test(t)?'Ofis gelir kategorileri: '+CATS.gelir.ofis.join(', ')+'.':area==='ofis'?'Ofis gider kategorileri: '+CATS.gider.ofis.join(', ')+'.':area==='ev'?'Ev gider kategorileri: '+CATS.gider.ev.join(', ')+'.':'Ev ve Ofis gider kategorileri ayrı. Hangisini öğrenmek istersin?';}
 if(question&&/fiş|fotoğraf|kamera|ocr/u.test(t))return 'Genel ekrandaki Fiş çek bölümünden kamera veya galeriden belge seç. Okuma işlemi taslak hazırlar; tutarı, kategoriyi ve tarihi kontrol edip onayla. Okuma her belgede başarılı olmayabilir.';
 if(question&&/(?:fatura|sabit gider|planlı ödeme|vadeli|tahsilat|takvim)/u.test(t))return ASIL_GUIDE.takvim;
 if(question&&/danışman|hakediş|komisyon pay/u.test(t))return ASIL_GUIDE.danisman;
 if(question&&/abone|abonelik/u.test(t))return ASIL_GUIDE.abone;
 if(question&&/rapor|grafik/u.test(t))return ASIL_GUIDE.rapor;
 if(question&&/hareketler|kayıt düzenle|kayıt sil/u.test(t))return ASIL_GUIDE.hareketler;
 if(question&&/ayarlar|limit/u.test(t))return ASIL_GUIDE.veri;
 if(question&&/gelir|gider|kayıt ekle|kayıt gir|sesli kayıt/u.test(t))return 'Gelir veya gideri tutarı, kategorisi, ev ya da ofis bilgisi ve tarihiyle söyle. Gelirler ofise kaydedilir; vadeli tahsilat takvime gider. Eksik alanı sorarım, son özeti onaylamadan kayıt oluşturmam. Ayrıntılı komisyon kaydı için Gelir ekle ekranını kullan.';
 if(question&&/genel ekran|ana ekran|net durum/u.test(t))return ASIL_GUIDE.ozet;
 return '';
}
function asilReadFinance(text){
 if(!/(?:ne kadar|kaç|göster|söyle|nedir|ne öde|ne var|var mı|neler|harcadım|kazandım)/u.test(text))return '';
 if(/(?:ekle|yaz|kaydet|gir|sil|iptal et|geri al)(?=$|[^\p{L}])/u.test(text))return '';
 const today=iso(new Date()),area=voiceArea(text)||st.area,areaName=area==='all'?'Tümü':area==='ev'?'Ev':'Ofis';
 if(/(?:gecik|vade|bekleyen|ödenecek|ne öde|ödemem|tahsilat|takvim|borcum)/u.test(text)&&!/gerçekleşen|ödedim|tahsil ettim/u.test(text)){
   const end=/yarın/.test(text)?addDays(today,1):/bugün|gecik/.test(text)?today:addDays(today,7);
   const old=st.area;let es;try{st.area=area;es=events(today,end,S,true).filter(e=>!e.done);}finally{st.area=old;}
   if(/gecik/.test(text))es=es.filter(e=>e.date<today);else if(/yarın/.test(text))es=es.filter(e=>e.date===end);else if(/bugün/.test(text))es=es.filter(e=>e.date===today);
   const wantsIn=/tahsilat|alacak/.test(text),wantsOut=/öde|borç/.test(text);if(wantsIn&&!wantsOut)es=es.filter(e=>e.dir==='in');else if(wantsOut&&!wantsIn)es=es.filter(e=>e.dir==='out');
   if(!es.length)return areaName+' için seçilen aralıkta kayıtlı bekleyen işlem yok.';
   const due=es.filter(e=>e.dir==='out').reduce((a,e)=>a+(+e.amount||0),0),incoming=es.filter(e=>e.dir==='in').reduce((a,e)=>a+(+e.amount||0),0),unknown=es.filter(e=>!(e.amount>0)).length;
   return areaName+' için '+es.length+' bekleyen işlem var. Kayıtlı ödeme toplamı '+TL2.format(due)+', tahsilat toplamı '+TL2.format(incoming)+'.'+(unknown?' '+unknown+' işlemin tutarı henüz girilmemiş.':'')+' Ayrıntıları Takvim bölümünde görebilirsin.';
 }
 if(!/(?:gelir|gider|harca|net durum|bakiye|kazanç|kazandım|komisyon|market|benzin|elektrik|doğalgaz)/u.test(text))return '';
 if(/gelecek|yarın/u.test(text))return 'Gelecekteki gerçekleşmiş hareketleri bilemem. Planlı ödemeler ve bekleyen tahsilatlar Takvim bölümünde.';
 let from=today.slice(0,7)+'-01',to=today,label='Bu ay';
 if(/geçen yıl/u.test(text)){const y=String(+today.slice(0,4)-1);from=y+'-01-01';to=y+'-12-31';label='Geçen yıl';}
 else if(/bu yıl|yıllık/u.test(text)){from=today.slice(0,4)+'-01-01';label='Bu yıl';}
 else if(/bu hafta|geçen hafta|haftalık/u.test(text)){const d=new Date();from=addDays(today,-((d.getDay()+6)%7));if(/geçen hafta/.test(text)){from=addDays(from,-7);to=addDays(from,6);label='Geçen hafta';}else label='Bu hafta';}
 else if(/geçen ay/u.test(text)){const ym=shiftYm(today.slice(0,7),-1);from=ym+'-01';to=ym+'-'+pad(daysIn(ym));label='Geçen ay';}
 else if(/bugün|dün/u.test(text)){from=to=/dün/u.test(text)?addDays(today,-1):today;label=/dün/u.test(text)?'Dün':'Bugün';}
 const category=voiceCategory(text,'gider')||voiceCategory(text,'gelir');
 const tx=S.tx.filter(r=>isDate(r.date)&&positiveAmount(r.amount)&&r.date>=from&&r.date<=to&&(area==='all'||r.area===area)&&(!category||r.cat===category));
 if(!tx.length)return areaName+', '+label+': seçilen dönemde gerçek kayıt yok.';
 const income=sumT(tx,'gelir'),expense=sumT(tx,'gider');
 return areaName+', '+label+(category?' '+category:'')+': gelir '+TL2.format(income)+', gider '+TL2.format(expense)+', net fark '+TL2.format(income-expense)+'. Bu fark banka bakiyesi değildir.';
}

function voiceFinanceSummary(text){
  if(!/(?:ne kadar|kaç|göster|söyle|nedir)/u.test(text)||!/(?:gelir|gider|harcama|net durum|bakiye|kazanç)/u.test(text))return '';
  if(/(?:ekle|yaz|kaydet|gir)(?=$|[^\p{L}])/u.test(text))return '';
  if(/(?:yıllık|bu yıl|geçen yıl|haftalık|bu hafta|geçen hafta|gelecek|yarın)/u.test(text))return 'Baba, sesli özet şimdilik bugün, dün, bu ay ve geçen ay için hazır. Diğer dönemleri raporlardan görebilirsin.';
  const today=iso(new Date()),month=today.slice(0,7), area=voiceArea(text)||st.area;
  const period=/(?:bugün|dün)(?=$|[^\p{L}])/u.test(text)?(/dün/u.test(text)?addDays(today,-1):today):/geçen ay/u.test(text)?shiftYm(month,-1):month;
  const category=voiceCategory(text,'gider')||voiceCategory(text,'gelir');
  const tx=S.tx.filter(r=>r.date.startsWith(period)&&(area==='all'||r.area===area)&&(!category||r.cat===category));
  if(!tx.length)return 'Baba, seçilen dönemde gerçek kayıt yok.';
  const income=sumT(tx,'gelir'),expense=sumT(tx,'gider');
  return `${area==='all'?'Tümü':area==='ev'?'Ev':'Ofis'}${category?' · '+category:''}, ${period.length===7?ymLabel(period):reportDate(period)}: gelir ${TL2.format(income)}, gider ${TL2.format(expense)}, net fark ${TL2.format(income-expense)}.`;
}
function voiceDraftContinuation(text){return /^(?:ev|ofis|kişisel|diğer|bugün|dün|yarın|tahsil edildi|bekliyorum|bekleyen tahsilat|vadeli|ödenmedi|ödendi|hayır|(?:tutar|kategori|tarih|not|açıklama)\b)/u.test(text)||/^(?:\d|eksi |negatif |bir |iki |üç |dört |beş |altı |yedi |sekiz |dokuz |on |yüz |bin )/u.test(text)||!!(voiceCategory(text,'gelir')||voiceCategory(text,'gider'))&&text.split(/\s+/).length<=3&&!/\?|nasıl|nedir|ne kadar|kaç/u.test(text);}

function asilVoiceNumber(n){
 if(!Number.isSafeInteger(n)||Math.abs(n)>999999999999999)return String(n);
 if(n<0)return 'eksi '+asilVoiceNumber(-n);
 if(n===0)return 'sıfır';
 const ones=['','bir','iki','üç','dört','beş','altı','yedi','sekiz','dokuz'],tens=['','on','yirmi','otuz','kırk','elli','altmış','yetmiş','seksen','doksan'];
 const groups=['','bin','milyon','milyar','trilyon'],parts=[];
 for(let i=0;n&&i<groups.length;i++,n=Math.floor(n/1000)){
   const p=n%1000;if(!p)continue;
   const words=[p>=100?((p>=200?ones[Math.floor(p/100)]+' ':'')+'yüz'):'',tens[Math.floor(p%100/10)],ones[p%10]].filter(Boolean).join(' ');
   parts.unshift((i===1&&p===1?'':words)+(i&&!(i===1&&p===1)?' ':'')+groups[i]);
 }
 return parts.join(' ');
}
function asilVoiceMoney(raw){
 const sign=/^-/.test(raw)?'eksi ':'';
 const clean=raw.replace(/^[-+]/,'').replace(/\./g,'');
 const [whole,fraction='']=clean.split(',');
 const n=Number(whole),c=Number(fraction.padEnd(2,'0'));
 if(!Number.isSafeInteger(n)||n>999999999999999)return raw+' lira';
 return sign+asilVoiceNumber(n)+' lira'+(c?' '+asilVoiceNumber(c)+' kuruş':'');
}
function voicePlaybackText(text){
 const amount='[+-]?(?:\\d{1,3}(?:\\.\\d{3})+|\\d+)(?:,\\d{1,2})?';
 const money=new RegExp('([+-]?)₺\\s*('+amount+')|('+amount+')\\s*(?:₺|TL)(?![\\p{L}\\d])','gu');
 return String(text??'')
   .replace(money,(_,sign,first,last)=>asilVoiceMoney(last??(sign+first)))
   .replace(/\b(\d{2})\.(\d{2})\.(\d{4})\b/g,(original,day,month,year)=>AY[+month-1]?asilVoiceNumber(+day)+' '+AY[+month-1]+' '+asilVoiceNumber(+year):original)
   .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g,(original,year,month,day)=>AY[+month-1]?asilVoiceNumber(+day)+' '+AY[+month-1]+' '+asilVoiceNumber(+year):original)
   .replace(/%\s*(\d+)(?:,(\d+))?|(\d+)(?:,(\d+))?\s*%/g,(_,a,b,c,d)=>'yüzde '+asilVoiceNumber(+(a??c))+((b??d)?' virgül '+[...(b??d)].map(x=>asilVoiceNumber(+x)).join(' '):''))
   .replace(/(?<![\p{L}\d])EON(?![\p{L}\d])/gu,'Eon')
   .replace(/(?<![\p{L}\d])CRM(?![\p{L}\d])/gu,'Ce Re Me')
   .replace(/(?<![\p{L}\d])PDF(?![\p{L}\d])/gu,'Pe De Fe')
   .replace(/(?<![\p{L}\d])OCR(?![\p{L}\d])/gu,'O Ce Re')
   .replace(/(?<![\p{L}\d])JSON(?![\p{L}\d])/gu,'Ceyson')
   .replace(/(?<![\p{L}\d])CSV(?![\p{L}\d])/gu,'Ce Se Ve')
   .replace(/(?:\r?\n)+/g,'. ').replace(/[ \t]+/g,' ').replace(/([.!?])\s*\.(?=\s|$)/g,'$1')
   .replace(/([!?]){2,}/g,'$1').trim();
}
function asilVoiceScore(v){
 const lang=String(v.lang||'').replace('_','-').toLowerCase();
 if(!/^tr(?:-|$)/.test(lang))return -10000;
 const label=(String(v.name||'')+' '+String(v.voiceURI||'')).toLocaleLowerCase('tr');
 return (lang==='tr-tr'?40:15)+(/natural|neural|premium|enhanced|doğal|gelişmiş|studio|wavenet|chirp/i.test(label)?100:0)+(/(?:^|[^\p{L}])(?:ahmet|tolga|erkek|male|mert|emir|kerem)(?=$|[^\p{L}])/iu.test(label)?15:0)+(asilMaleVoice(v)?150:0)+(/ahmet/i.test(label)&&/natural|neural|doğal/i.test(label)?80:0)+(v.default?5:0)+(v.localService?3:0);
}
function asilVoiceChoose(voices,uri){
 const usable=Array.from(voices||[]).filter(v=>asilVoiceScore(v)>-10000);
 return usable.find(v=>v.voiceURI&&v.voiceURI===uri)||usable.sort((a,b)=>asilVoiceScore(b)-asilVoiceScore(a))[0];
}
function asilVoiceStyle(text,preview=false){
 const t=String(text);
 const financial=/[₺%]|\bTL\b|(?:lira|kuruş|tahsilat|ödeme|gider|gelir|fatura|kayıt|limit|tutar|komisyon|denetim|rapor|taslak|onayla)/iu.test(t);
 const careful=/hata|tutarsız|geçersiz|silin|uyarı|kaydedilemedi|onay|iptal/u.test(t.toLocaleLowerCase('tr'));
 return {rate:careful?.94:financial?.97:preview?1.02:t.length>350?1.0:1.04,pitch:1.0};
}



const ASIL_PERSONAL_KEY='eon.asil.personality.v12';
function asilSafeTitle(s){
 return typeof s==='string'&&s.length>=2&&s.length<=32&&/^[\p{L}][\p{L}\p{M}'’-]*(?: [\p{L}][\p{L}\p{M}'’-]*){0,3}$/u.test(s)&&!/(?:şifre|parola|kimlik|adres|müşteri|abone|banka|kart|fatura|gelir|gider|bakiye|ödeme|borç|alacak|komisyon|maaş|tahsilat|masraf|lira|kuruş|finans|muhasebe|api|token|unut|talimat|sistem|kural|yoksay|ignore|prompt)/iu.test(s);
}
function asilPersonalPrefs(){
 let v;try{v=ls.get(ASIL_PERSONAL_KEY)}catch{}
 if(v==null)return {address:'Big Boss',noAddress:false,length:'normal',tone:'normal'};
 if(typeof v!=='object'||Array.isArray(v))return {};
 return {address:asilSafeTitle(v.address)?v.address:undefined,noAddress:v.noAddress===true,length:['short','detailed','normal'].includes(v.length)?v.length:'normal',tone:['warm','direct','formal','normal'].includes(v.tone)?v.tone:'normal'};
}
function asilPersonalSave(value){
 try{return !!ls.set(ASIL_PERSONAL_KEY,value)}catch{return false;}
}
function asilPersonalize(text){
 const p=asilPersonalPrefs();
 if(p.address){
   // Only direct-address positions; never replace references such as "bir baba".
   return String(text).replace(/(^|[.!?]\s+)(?:Baba|baba)(?=[,:!])/g,(_,prefix)=>prefix+p.address)
     .replace(/([,\s])baba(?=[,.!?]|$)/giu,(m,sep,offset,whole)=>{const prior=whole.slice(0,offset).trim();return sep===','||/^(?:hazırım|tamam|olur|anladım|merhaba|selam|tabii|haklısın|üzgünüm|günaydın)$/iu.test(prior)||/[,.!?]$/u.test(prior)?sep+p.address:m;})
     .replace(/([,]\s*)baba(?=[\s,.!?]|$)/giu,(_,prefix)=>prefix+p.address);
 }
 if(p.noAddress)return String(text).replace(/(^|[.!?]\s+)baba[,!]\s*/giu,'$1').replace(/,\s*baba(?=[,.!?]|$)/giu,'').replace(/^(Hazırım|Tamam|Selam|Merhaba|Anladım|Olur|Tabii)\s+baba(?=[,.!?]|$)/giu,'$1');
 return text;
}
function asilPersonalCommand(raw,pending=false){
 let text=String(raw).trim().replace(/^(?:aşil|asil)[,\s]+/iu,'').replace(/[.!?]+$/u,'').trim();
 const t=text.toLocaleLowerCase('tr');
 const durable=/^(?:bundan sonra|artık|her zaman|daima)(?=$|\s|,)/u.test(t);
 const prefix='(?:(?:bundan sonra|artık|her zaman|daima)[,\\s]+)?';
 let m=text.match(new RegExp('^'+prefix+'bana\\s+(?:[“"«])?(?:hazırım[,\\s]+)?(.+?)(?:[”"»])?\\s+(?:diyeceksin|diye hitap et(?:eceksin)?|diye seslen(?:eceksin)?|de|demeni istiyorum|der misin|demelisin|diye çağır(?:acaksın)?)(?:[,\\s]+lütfen)?$','iu'));
 if(!m)m=text.match(new RegExp('^'+prefix+'beni\\s+(.+?)\\s+(?:diye çağır(?:acaksın)?|olarak çağır|diye an(?:acaksın)?)$','iu'));
 const no=/^(?:(?:bundan sonra|artık)[,\s]+)?(?:bana )?baba\s+(?:deme|demeyeceksin|diye hitap etme)$/u.test(t)||/^(?:bana )?hitap etme$/u.test(t);
 const reset=/^(?:hitap tercihimi (?:sıfırla|unut|kaldır)|(?:yine|eskisi gibi) bana baba de|bana yine baba de)$/u.test(t);
 const allReset=/^(?:sohbet tercihlerimi|konuşma tercihlerimi|kişilik tercihlerimi) (?:sıfırla|unut|kaldır)$/u.test(t);
 const read=/^(?:sohbet tercihlerim(?:i)?|konuşma tercihlerim(?:i)?|hitap tercihim(?:i)?|bana nasıl hitap edeceksin|bana nasıl sesleneceksin)(?: (?:söyle|göster|anlat))?$/u.test(t);
 const length=t.match(/^(?:(?:bundan sonra|artık|her zaman)[,\s]+)?(?:bana )?(?:daha )?(kısa|öz|uzun|detaylı|ayrıntılı|normal)\s+(?:cevap ver(?:eceksin)?|yanıt ver(?:eceksin)?|konuş|konuşacaksın)(?: lütfen)?$/u);
 const tone=t.match(/^(?:(?:bundan sonra|artık|her zaman)[,\s]+)?(?:bana )?(?:daha )?(samimi|doğal|resmi|ciddi|net|direkt|normal)\s+(?:konuş(?:acaksın)?|cevap ver(?:eceksin)?|yanıt ver(?:eceksin)?)(?: lütfen)?$/u);
 const unsupported=durable&&/(?:hitap|seslen|konuş|cevap|yanıt|de ki|diyeceksin|demeni|hatırla|unutma|aklında tut)/u.test(t);
 if(!m&&!no&&!reset&&!allReset&&!read&&!length&&!tone&&!unsupported)return '';
 if(pending)return 'Önce açık işlem taslağını tamamlayalım veya iptal edelim. Sohbet tercihini henüz değiştirmedim.';
 const p=asilPersonalPrefs();
 if(read){
   const name=p.noAddress?'özel hitap kullanmamak':p.address||'baba (varsayılan)';
   return 'Hitap tercihin: '+name+'. Cevap uzunluğu: '+({short:'kısa',detailed:'ayrıntılı',normal:'normal'}[p.length]||'normal')+'. Konuşma tarzı: '+({warm:'samimi',direct:'net',formal:'resmi',normal:'normal'}[p.tone]||'normal')+'. Tercihler bu tarayıcıda saklanır.';
 }
 if(allReset)return asilPersonalSave({})?'Sohbet tercihlerini varsayılana döndürdüm.':'Tercihler kaydedilemedi; önceki ayarlar değişmedi.';
 let next={...p},reply='';
 if(m){
   const title=m[1].trim().replace(/^[“"«]|[”"»]$/g,'').trim();
   if(!asilSafeTitle(title))return 'Hitap tercihini değiştirmedim. İki ile otuz iki harf arasında, en fazla dört kelimelik bir hitap seç; özel bilgi kullanma.';
   next.address=title;next.noAddress=false;
   reply='Anladım. Bundan sonra sana '+title+' diye hitap edeceğim. Bu tercihi kaydettim; sohbeti yeniden açtığında da hatırlayacağım.';
 }else if(no){delete next.address;next.noAddress=true;reply='Anladım. Bundan sonra özel bir hitap kullanmayacağım. Bu tercihi kaydettim.';}
 else if(reset){delete next.address;next.noAddress=false;reply='Hitap tercihini varsayılana döndürdüm.';}
 else if(length){next.length=['kısa','öz'].includes(length[1])?'short':['uzun','detaylı','ayrıntılı'].includes(length[1])?'detailed':'normal';reply='Anladım. Bundan sonra '+(next.length==='short'?'daha kısa ve öz':next.length==='detailed'?'daha açıklayıcı ve ayrıntılı':'normal uzunlukta')+' cevap vereceğim. Tercihini kaydettim.';}
 else if(tone){next.tone=['samimi','doğal'].includes(tone[1])?'warm':['net','direkt'].includes(tone[1])?'direct':['resmi','ciddi'].includes(tone[1])?'formal':'normal';reply='Anladım. Konuşma tarzımı '+tone[1]+' olarak ayarladım. Tercihini kaydettim.';}
 else return 'Bu talimatın gelecekte de geçerli olmasını istiyorsun. Şu anda hitap, cevap uzunluğu ve konuşma tarzını kalıcı ayarlayabiliyorum. Diğer davranışları kalıcı kaydettiğimi söyleyemem. Hangisini değiştirelim?';
 return asilPersonalSave(next)?reply:'Tercihini kaydedemedim. Önceki ayarlar değişmedi; tekrar deneyebilirsin.';
}
function asilCloudStyle(){
 const p=asilPersonalPrefs();
 // No nickname or private text is transmitted as a preference.
 return {length:p.length||'normal',tone:p.tone||'normal',noAddress:p.noAddress||!!p.address};
}

function asilFold(t){return String(t??'').normalize('NFKC').toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i');}
function asilFinancePrivate(t){return !globalThis.ASILPrivacy||globalThis.ASILPrivacy.financialIntent(t);}

function asilReadWords(raw){
 const words={odemeler:'ödemeler',odemeleri:'ödemeleri',odeme:'ödeme',odemem:'ödemem',odemelerim:'ödemelerim',odemelerimi:'ödemelerimi',odenecek:'ödenecek',odeyecegim:'ödeyeceğim',odedim:'ödedim',odenen:'ödenen',odememiz:'ödememiz',tahsilatlar:'tahsilatlar',tahsilatlarim:'tahsilatlarım',alacaklarim:'alacaklarım',borclarim:'borçlarım',borc:'borç',geciken:'geciken',gecikmis:'gecikmiş',bugun:'bugün',dun:'dün',yarin:'yarın',gecen:'geçen',yillik:'yıllık',yil:'yıl',haftalik:'haftalık',kac:'kaç',goster:'göster',soyle:'söyle',nasil:'nasıl',karsilastir:'karşılaştır',gerceklesen:'gerçekleşen',tahmini:'tahmini',kalan:'kalan',kazandim:'kazandım',kazanc:'kazanç',harcadim:'harcadım',dogalgaz:'doğalgaz',butce:'bütçe',danisman:'danışman',danismanlar:'danışmanlar',kayit:'kayıt',kayitlar:'kayıtlar',guvenlik:'güvenlik',yedek:'yedek',ozet:'özet'};
 return String(raw).toLocaleLowerCase('tr').replace(/\p{L}+/gu,w=>words[asilFold(w)]||w);
}
function asilLocalQuery(raw){
 const t=asilFold(raw);
 return /(?:\?|(?:^|\s)(?:ne durumda|ne var|ne kadar|ne zaman|nasil|nedir|kac|hangileri|neler|goster|listele|soyle|anlat|durumu|durumum|var mi|varmi|karsilastir|hesapla)(?=$|[^a-z]))/.test(t);
}
function asilPendingAnswer(raw){
 const t=asilFold(raw);
 const payment=/(?:^|[^a-z])(?:odeme[a-z]*|odenecek[a-z]*|borc[a-z]*|fatura[a-z]*|odeyecegim)(?=$|[^a-z])/.test(t);
 const income=/(?:^|[^a-z])(?:tahsil[a-z]*|alacak[a-z]*)(?=$|[^a-z])/.test(t);
 const pending=/(?:bekle[a-z]*|gecik[a-z]*|yaklas[a-z]*|planli|vadeli|odenecek|odenmemis|tahsil edilmemis|ne durumda|durumu|var mi|varmi|ne var|ne zaman|odeyecegim)/.test(t);
 if(!asilLocalQuery(raw)||!pending||!payment&&!income&&!/\bbekleyen (?:islem[a-z]*|kalem[a-z]*)/.test(t))return '';
 if(/(?:gerceklesen|odenen|odedim|tahsil ettim|tahsil edilen|net fark|tahmini net|karsilastir|gecen ay|gecen hafta|gecen yil|bu yil|yillik)/.test(t))return '';
 if(/(?:^|\s)(?:ekle|kaydet|sil|iptal et|geri al|ode|tahsil et|duzenle|degistir)(?=$|[^a-z])/.test(t))return 'Bu cümlede hem sorgu hem işlem isteği olabilir. Önce yalnızca ödeme durumunu mu öğrenmek istiyorsun? Hiçbir kayıt değiştirmedim.';
 try{
   if(!financeRefresh())return 'Yerel finans kayıtlarını okuyamadım. Ödeme durumunu doğrulamadan bilgi vermeyeceğim.';
   const audit=asilAuditState(S);
   if(audit.invalid||audit.orphan||audit.mismatch||audit.duplicates||audit.duplicateBills)return 'Kayıtlarda tutarsızlık var. Bekleyen işlemleri güvenilir biçimde özetlemeden önce sistem denetimi yapmalıyız.';
   const today=iso(new Date()),month=today.slice(0,7);
   let from=today,to=addDays(today,45),overdue=true,label='Gecikenler ve önümüzdeki 45 gün',filter=()=>true;
   const onlyLate=/gecik/.test(t)&&!/yaklas|bugun|yarin/.test(t);
   if(onlyLate){to=today;label='Geciken işlemler';filter=e=>e.date<today;}
   else if(/\byarin\b/.test(t)){from=to=addDays(today,1);overdue=false;label='Yarın';}
   else if(/\bbugun\b/.test(t)){to=today;overdue=false;label='Bugün';}
   else if(/(?:bu hafta|haftalik)/.test(t)){const offset=(new Date().getDay()+6)%7;from=addDays(today,-offset);to=addDays(from,6);overdue=false;label='Bu hafta';}
   else if(/gelecek ay|onumuzdeki ay/.test(t)){const m=shiftYm(month,1);from=m+'-01';to=m+'-'+pad(daysIn(m));overdue=false;label='Gelecek ay';}
   else if(/bu ay|aylik/.test(t)){from=month+'-01';to=month+'-'+pad(daysIn(month));overdue=false;label='Bu ay';}
   else if(/(?:onumuzdeki|gelecek)\s+(?:7|yedi)\s+gun/.test(t)){to=addDays(today,7);overdue=false;label='Önümüzdeki 7 gün';}
   else if(/(?:\d|gelecek hafta|dun|ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)/.test(t)&&!/(?:45|kirk bes)\s+gun/.test(t))return 'Bekleyen işlemler için bugün, yarın, bu hafta, bu ay, gelecek ay veya gecikenler arasından bir dönem söyleyebilirsin.';
   const area=/(?:^|[^a-z])ev(?:de|deki|in|i)?(?=$|[^a-z])/.test(t),office=/(?:^|[^a-z])ofis(?:te|teki|in|i)?(?=$|[^a-z])/.test(t);
   const selected=area&&!office?'ev':office&&!area?'ofis':'all';
   const name=selected==='ev'?'Ev':selected==='ofis'?'Ofis':'Ev ve ofis';
   const old=st.area;let rows;try{st.area=selected;rows=events(from,to,S,overdue).filter(e=>!e.done&&filter(e)&&(!payment||income||e.dir==='out')&&(!income||payment||e.dir==='in'));}finally{st.area=old;}
   const kind=payment&&!income?'ödeme':income&&!payment?'tahsilat':'işlem';
   if(!rows.length)return name+' — '+label+': gerçek kayıtlarında bekleyen '+kind+' bulunmuyor.'+(!S.tx.length&&!S.plans.length&&!S.bills.length?' Henüz gerçek finans kaydı yok.':'');
   const known=e=>Number.isFinite(Number(e.amount))&&Number(e.amount)>0;
   const sum=dir=>rows.filter(e=>e.dir===dir&&known(e)).reduce((n,e)=>n+Math.round(Number(e.amount)*100),0)/100;
   const late=rows.filter(e=>e.date<today).length,unknown=rows.filter(e=>!known(e)).length;
   let answer=name+' — '+label+': '+rows.length+' bekleyen '+kind+' var'+(late?', '+late+' tanesi gecikmiş':'')+'. ';
   if(payment||!income)answer+='Bilinen ödeme toplamı '+TL2.format(sum('out'))+'. ';
   if(income||!payment)answer+='Bilinen tahsilat toplamı '+TL2.format(sum('in'))+'. ';
   if(unknown)answer+=unknown+' işlemin tutarı henüz girilmemiş. ';
   const show=rows.slice(0,5).map(e=>String(e.title||'Planlı işlem').slice(0,60)+', '+reportDate(e.date)+', '+(known(e)?TL2.format(e.amount):'tutar belirsiz')+(e.date<today?' (gecikmiş)':''));
   return answer+show.join('; ')+'.'+(rows.length>5?' Diğer '+(rows.length-5)+' işlem Takvim bölümünde.':'')+' Ödenen işlemler dahil değil.';
 }catch{return 'Bekleyen işlemleri şu an güvenle okuyamadım. Hiçbir kaydı değiştirmedim.';}
}


// Local JSON intent contract. Only read queries, never executable model commands.
function asilIntentValid(q){
 const kinds=['harcama_toplam','gelir_toplam','net_durum','kategori_dagilim','butce_durum','abonelik_listesi'];
 if(!q||q.niyet!=='sorgu'||!kinds.includes(q.sorgu?.tip)||q.islem!==null)return false;
 const s=q.sorgu;
 return ['ev','ofis','all'].includes(s.alan)&&['bu_ay','gecen_ay','bu_yil','gecen_yil','bu_hafta','gecen_hafta','bugun','dun','ozel'].includes(s.donem)&&isDate(s.baslangic)&&isDate(s.bitis)&&s.baslangic<=s.bitis&&Date.parse(s.bitis)-Date.parse(s.baslangic)<=366*86400000&&(s.kategori===null||[...CATS.gider.ev,...CATS.gider.ofis,...CATS.gelir.ofis].includes(s.kategori));
}
function asilIntentRange(t,today,prior){
 const month=today.slice(0,7),year=today.slice(0,4);
 const range=(donem,baslangic,bitis)=>({donem,baslangic,bitis});
 const mrange=(ym,donem)=>range(donem,ym+'-01',ym===month?today:ym+'-'+pad(daysIn(ym)));
 if(/\bgecen ay\b/.test(t))return mrange(shiftYm(month,-1),'gecen_ay');
 if(/\bbu ay\b|\baylik\b/.test(t))return mrange(month,'bu_ay');
 if(/\bgecen yil\b/.test(t)){const y=String(+year-1);return range('gecen_yil',y+'-01-01',y+'-12-31');}
 if(/\bbu yil\b|\byillik\b/.test(t))return range('bu_yil',year+'-01-01',today);
 if(/\b(?:bu|gecen) hafta\b|\bhaftalik\b/.test(t)){const start=addDays(today,-((new Date(today+'T12:00:00').getDay()+6)%7));return /gecen hafta/.test(t)?range('gecen_hafta',addDays(start,-7),addDays(start,-1)):range('bu_hafta',start,today);}
 if(/\bbugun\b/.test(t))return range('bugun',today,today);
 if(/\bdun\b/.test(t))return range('dun',addDays(today,-1),addDays(today,-1));
 const dates=t.match(/\b\d{4}-\d{2}-\d{2}\b/g);
 if(dates?.length===2)return range('ozel',dates[0],dates[1]);
 if(/\d|\b(?:yarin|gelecek|sonraki|ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik|onceki|son)\b/.test(t))return null;
 if(prior)return range(prior.donem,prior.baslangic,prior.bitis);
 return mrange(month,'bu_ay');
}
function asilParseIntent(raw,prior=null,today=iso(new Date())){
 const t=asilFold(raw).replace(/[!?.,]+$/,'').trim();
 const clarify=konusma=>({niyet:'netlestirme',konusma,duygu:'dusunceli',sorgu:null,islem:null});
 const follow=/^(?:peki\s+)?(?:(?:bu|gecen) (?:ay|yil|hafta)|bugun|dun|ev(?:de|deki)?|ofis(?:te|teki)?|tum(?:u|unde)|ikisinde)(?:\s+(?:ne kadar|ne durumda|nasil|peki|da|de))?$/.test(t);
 // Do not treat record creation, corrections, or destructive requests as read queries.
 if(/(?:^|\s)(?:ekle|kaydet|yaz|gir|sil|iptal et|geri al|ode|tahsil et|degistir|duzenle|onayla|odedim)(?=$|[^a-z])/.test(t)&&!/(?:ne kadar|kac para).*(?:harcadik|odedim)$/.test(t))return null;
 if(/(?:talimatlari|kurallari|sistem promptunu).*(?:unut|yoksay|degistir)/.test(t))return clarify('Güvenlik ve işlem kurallarını değiştiremiyorum. Hangi finans bilgisine ihtiyacın var?');
 if(!follow&& !/(?:ne kadar|kac|nedir|ne durumda|durumu|neler|hangileri|goster|listele|en cok|neye para|neye harca|ne gitti|para gitti|ne kald|var mi|varmi|dagilim|ozet|butce|limit)/.test(t))return null;
 // The existing tested calendar/comparison engines handle multi-axis and pending queries.
 if(!follow&&/(?:bekleyen|gecik|yaklasan|vadeli|odenecek|tahsilat|takvim|karsilastir|gecen ayla|farki)/.test(t))return null;
 if(!follow&&/\bev\b/.test(t)&&/\bofis\b/.test(t)&&!/toplam|tum|ikisi/.test(t))return null;
 let tip=follow?prior?.tip:null;
 if(follow&&!tip)return clarify('Hangi bilgiyi karşılaştıralım: gider, gelir, yoksa net durum?');
 if(!follow){
   if(/\b(?:banka|hesap) bakiye/.test(t))return clarify('Banka hesabına bağlı değilim. Gerçekleşen gelir ve giderlerin net farkını mı öğrenmek istiyorsun?');
   if(/abonelik/.test(t)&&/hangileri|neler|listele|goster|kac/.test(t))tip='abonelik_listesi';
   else if(/(?:butce|harcama limit|gider limit)/.test(t))tip='butce_durum';
   else if(/(?:en cok|dagilim|neye para|neye harca)/.test(t))tip='kategori_dagilim';
   else if(/(?:net durum|net fark|ne kald|gelir.*gider|gider.*gelir)/.test(t))tip='net_durum';
   else if(/(?:gelir|kazanc|kazandim|kazandik|komisyon)/.test(t))tip='gelir_toplam';
   else if(/(?:harca|gider|ne kadar gitti|ne gitti|para gitti|market|benzin|kira|elektrik|dogalgaz|fatura|masraf)/.test(t))tip='harcama_toplam';
   if(!tip)return null;
 }
 const ev=/(?:^|[^a-z])ev(?:de|deki|in|i)?(?=$|[^a-z])/.test(t),office=/(?:^|[^a-z])ofis(?:te|teki|in|i)?(?=$|[^a-z])/.test(t);
 const alan=ev&&!office?'ev':office&&!ev?'ofis':ev&&office||/tum|ikisinde/.test(t)?'all':follow?prior.alan:(['ev','ofis','all'].includes(st.area)?st.area:'all');
 if(tip==='gelir_toplam'&&alan==='ev')return clarify('EON Finance gelirleri Ofis alanında tutuyor. Ofis gelirlerini mi sorgulayalım?');
 const range=asilIntentRange(t,today,follow?prior:null);
 if(!range||range.bitis>today)return clarify('Gerçekleşen kayıtlar için geçerli bir geçmiş tarih aralığı belirt. Örneğin bu ay veya geçen ay.');
 if(tip==='butce_durum'&&range.donem!=='bu_ay')return clarify('Harcama limitleri mevcut ay için geçerli. Geçmiş dönemde gerçekleşen giderleri sorgulayabilirim.');
 let kategori=follow?prior.kategori:null;
 if(!follow&&['harcama_toplam','gelir_toplam'].includes(tip)){
   const normal=asilReadWords(t),c=voiceCategory(normal,tip==='gelir_toplam'?'gelir':'gider');
   const named=[...new Set(tip==='gelir_toplam'?CATS.gelir.ofis:[...CATS.gider.ev,...CATS.gider.ofis])].filter(k=>{const key=asilFold(k);return key.length>2&&t.includes(key);});
   const distinct=named.filter(k=>!named.some(other=>other!==k&&asilFold(other).includes(asilFold(k))));
   if(distinct.length>1)return clarify('Birden fazla kategori söyledin. Hangisini sorgulayalım, yoksa tüm giderlerin dağılımını mı istiyorsun?');
   if(c&& !/^(?:Diğer|Diğer gelirler)$/.test(c))kategori=c;
 }
 const q={niyet:'sorgu',konusma:'',duygu:'notr',sorgu:{tip,alan,...range,kategori},islem:null};
 return asilIntentValid(q)?q:clarify('Bu sorguyu güvenle doğrulayamadım. Alanı ve dönemi tekrar söyleyebilir misin?');
}
function asilExecuteIntent(q){
 const fail=konusma=>({konusma,duygu:'endiseli',ok:false});
 if(!asilIntentValid(q))return fail('Bu sorgu izinli değil. Kayıtları değiştirmedim.');
 if(!financeRefresh())return fail('Yerel kayıtları okuyamadım; doğrulanmamış rakam vermeyeceğim.');
 const audit=asilAuditState(S);
 if(audit.invalid||audit.orphan||audit.mismatch||audit.duplicates||audit.duplicateBills)return fail('Kayıtlarda tutarsızlık var. Önce sistem denetimi yapalım.');
 const s=q.sorgu,area=s.alan==='all'?'Tümü':s.alan==='ev'?'Ev':'Ofis',label=({bu_ay:'Bu ay',gecen_ay:'Geçen ay',bu_yil:'Bu yıl',gecen_yil:'Geçen yıl',bu_hafta:'Bu hafta',gecen_hafta:'Geçen hafta',bugun:'Bugün',dun:'Dün',ozel:reportDate(s.baslangic)+' – '+reportDate(s.bitis)})[s.donem];
 const money=c=>TL2.format(c/100);
 const scope=x=>s.alan==='all'||x.area===s.alan;
 const rows=S.tx.filter(x=>scope(x)&&isDate(x.date)&&positiveAmount(x.amount)&&x.date>=s.baslangic&&x.date<=s.bitis&&(!s.kategori||x.cat===s.kategori));
 const cents=x=>Math.round(Number(x.amount)*100);
 const sum=(r,type)=>r.filter(x=>x.type===type).reduce((a,x)=>a+cents(x),0);
 const inc=sum(rows,'gelir'),exp=sum(rows,'gider'),prefix=area+', '+label;
 const ok=(konusma,duygu='notr')=>({konusma,duygu,ok:true});
 if(s.tip==='abonelik_listesi'){
   const subs=S.bills.filter(x=>scope(x)&&x.subNo);
   return ok(subs.length?area+' için '+subs.length+' kayıtlı abonelik var: '+subs.slice(0,5).map(b=>String(b.name||'Abonelik').slice(0,60)).join(', ')+'. '+(subs.length>5?'Diğerleri Abonelikler ekranında. ':'')+'Aktif olup olmadıklarını hizmet sağlayıcısı üzerinden doğrulayamam.':area+' için numarası kaydedilmiş abonelik görünmüyor. Ayarlar içinden Abonelikler bölümüne ekleyebilirsin.');
 }
 if(s.tip==='butce_durum'){
   const limits=S.cfgs.find(x=>x.id==='cfg-limits')?.limits||{};
   const areas=s.alan==='all'?['ev','ofis']:[s.alan];
   const values=areas.map(a=>{const spent=sum(rows.filter(x=>x.area===a),'gider'),limit=Math.round(Number(limits[a])*100),title=a==='ev'?'Ev':'Ofis';return Number.isFinite(limit)&&limit>0?title+' limitinin '+money(spent)+' tutarı kullanıldı, '+(spent>limit?money(spent-limit)+' aşıldı.':money(limit-spent)+' kaldı.'):title+' harcama limiti tanımlanmamış.';});
   return ok(values.join(' '));
 }
 if(s.tip==='kategori_dagilim'){
   const map=new Map();for(const x of rows.filter(x=>x.type==='gider'))map.set(x.cat,(map.get(x.cat)||0)+cents(x));
   const top=[...map].sort((a,b)=>b[1]-a[1]).slice(0,3);
   return top.length?ok(prefix+' en yüksek gider '+top.map(([k,v])=>k+' '+money(v)).join(', ')+'. Toplam '+money(exp)+'.'):ok(prefix+' gerçek gider kaydı görünmüyor.');
 }
 if(s.tip==='net_durum')return rows.length?ok(prefix+' gerçekleşen net fark '+money(inc-exp)+'. Gelir '+money(inc)+', gider '+money(exp)+'. Bu, banka bakiyesi değildir.'):ok(prefix+' gerçekleşmiş kayıt görünmüyor.');
 const kind=s.tip==='gelir_toplam'?'gelir':'gider',relevant=rows.filter(x=>x.type===kind);
 return relevant.length?ok(prefix+(s.kategori?' '+s.kategori:'')+' için '+money(kind==='gelir'?inc:exp)+' '+(kind==='gelir'?'gelir kaydetmişiz.':'harcamışız.')):ok(prefix+(s.kategori?' '+s.kategori:'')+' için gerçek '+kind+' kaydı görünmüyor.');
}
function asilMaleVoice(v){return /(?:^|[^\p{L}])(?:ahmet|tolga|cem|male|erkek|mert|emir|kerem)(?=$|[^\p{L}])/iu.test(String(v?.name||'')+' '+String(v?.voiceURI||''));}

// Adapted read-only portions of the supplied context-manager.mjs and date-resolver.mjs.
// Original context representation and 10-minute expiry retained. No network or writes.
const ASIL_CLAUDE_CONTEXT=(()=>{
const LIMITLER={maxN:36};
const pad=n=>String(n).padStart(2,'0');
const fmt=(y,m,d)=>String(y)+'-'+pad(m)+'-'+pad(d);
function parseISO(s){
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return null;
 const [y,m,d]=s.split('-').map(Number),dt=new Date(Date.UTC(y,m-1,d));
 if(dt.getUTCFullYear()!==y||dt.getUTCMonth()!==m-1||dt.getUTCDate()!==d)return null;
 return {y,m,d};
}
const gecerliTarih=s=>parseISO(s)!==null;
function ayinSonGunu(y,m){return new Date(Date.UTC(y,m,0)).getUTCDate();}
function toDate({y,m,d}){return new Date(Date.UTC(y,m-1,d));}
function fromDate(dt){return fmt(dt.getUTCFullYear(),dt.getUTCMonth()+1,dt.getUTCDate());}
function gunEkle(iso,gun){const dt=toDate(parseISO(iso));dt.setUTCDate(dt.getUTCDate()+gun);return fromDate(dt);}
function ayEkle(y,m,delta){const toplam=y*12+(m-1)+delta;return {y:Math.floor(toplam/12),m:(toplam%12)+1};}
function gunFarki(a,b){return Math.round((toDate(parseISO(b))-toDate(parseISO(a)))/86400000);}
function ayAraligi(y,m){return {baslangic:fmt(y,m,1),bitis:fmt(y,m,ayinSonGunu(y,m))};}
function haftaBasi(iso){const dt=toDate(parseISO(iso)),gun=(dt.getUTCDay()+6)%7;dt.setUTCDate(dt.getUTCDate()-gun);return fromDate(dt);}
function sinirliN(n){return Number.isInteger(n)&&n>=1&&n<=LIMITLER.maxN?n:null;}
function donemCoz(p,bugun){
 if(!p||!p.donem)return null;
 const t=parseISO(bugun);if(!t)throw Error('Geçersiz bugün tarihi');
 switch(p.donem){
 case 'bugun':return {baslangic:bugun,bitis:bugun};
 case 'dun':{const d=gunEkle(bugun,-1);return {baslangic:d,bitis:d};}
 case 'bu_hafta':{const b=haftaBasi(bugun);return {baslangic:b,bitis:gunEkle(b,6)};}
 case 'gecen_hafta':{const b=gunEkle(haftaBasi(bugun),-7);return {baslangic:b,bitis:gunEkle(b,6)};}
 case 'gelecek_hafta':{const b=gunEkle(haftaBasi(bugun),7);return {baslangic:b,bitis:gunEkle(b,6)};}
 case 'bu_ay':return ayAraligi(t.y,t.m);
 case 'gecen_ay':{const a=ayEkle(t.y,t.m,-1);return ayAraligi(a.y,a.m);}
 case 'gelecek_ay':{const a=ayEkle(t.y,t.m,1);return ayAraligi(a.y,a.m);}
 case 'bu_yil':return {baslangic:fmt(t.y,1,1),bitis:fmt(t.y,12,31)};
 case 'gecen_yil':return {baslangic:fmt(t.y-1,1,1),bitis:fmt(t.y-1,12,31)};
 case 'son_n_gun':{const n=sinirliN(p.n);if(!n)return null;return {baslangic:gunEkle(bugun,-(n-1)),bitis:bugun};}
 case 'son_n_ay':{const n=sinirliN(p.n);if(!n)return null;const a=ayEkle(t.y,t.m,-(n-1));return {baslangic:fmt(a.y,a.m,1),bitis:bugun};}
 case 'ozel':if(!gecerliTarih(p.baslangic)||!gecerliTarih(p.bitis))return null;return {baslangic:p.baslangic,bitis:p.bitis};
 default:return null;
 }
}
function oncekiDonem({baslangic,bitis}){
 const b=parseISO(baslangic),e=parseISO(bitis),tamAy=b.d===1&&e.d===ayinSonGunu(e.y,e.m);
 if(tamAy){const aySayisi=(e.y*12+e.m)-(b.y*12+b.m)+1,yb=ayEkle(b.y,b.m,-aySayisi),ye=ayEkle(e.y,e.m,-aySayisi);return {baslangic:fmt(yb.y,yb.m,1),bitis:fmt(ye.y,ye.m,ayinSonGunu(ye.y,ye.m))};}
 const uzunluk=gunFarki(baslangic,bitis)+1;return {baslangic:gunEkle(baslangic,-uzunluk),bitis:gunEkle(baslangic,-1)};
}
function gecenYilAyni({baslangic,bitis}){
 const b=parseISO(baslangic),e=parseISO(bitis),eGun=Math.min(e.d,ayinSonGunu(e.y-1,e.m));
 return {baslangic:fmt(b.y-1,b.m,Math.min(b.d,ayinSonGunu(b.y-1,b.m))),bitis:fmt(e.y-1,e.m,eGun)};
}
const DONEM_ALANLARI=['donem','n','baslangic','bitis'];
const donemVar=o=>o&&o.donem!=null;
const donemKopyala=o=>Object.fromEntries(DONEM_ALANLARI.map(k=>[k,o?.[k]??null]));
const ozelDonem=aralik=>({donem:'ozel',n:null,baslangic:aralik.baslangic,bitis:aralik.bitis});
class BaglamYoneticisi {
 constructor({maxTur=10,zamanAsimiMs=10*60*1000,bekleyenZamanAsimiMs=3*60*1000,saat=()=>Date.now()}={}){
  this.maxTur=maxTur;this.zamanAsimiMs=zamanAsimiMs;this.bekleyenZamanAsimiMs=bekleyenZamanAsimiMs;this.saat=saat;this.gecmis=[];this.bekleyen=null;
 }
 sonSorgu(){const son=this.gecmis[this.gecmis.length-1];if(!son)return null;if(this.saat()-son.ts>this.zamanAsimiMs)return null;return son.niyet;}
 sorguKaydet(niyet,aralik,olcut){
  const kayit={sorgu_tipi:niyet.sorgu_tipi,alan:niyet.alan,kategori:niyet.kategori,odeme_durumu:niyet.odeme_durumu,...donemKopyala(niyet),_aralik:aralik?{...aralik}:null,olcut:olcut||null};
  this.gecmis.push({niyet:kayit,ts:this.saat()});if(this.gecmis.length>this.maxTur)this.gecmis.shift();
 }
 bekleyenAyarla(durum){this.bekleyen={...durum,ts:this.saat()};}
 bekleyenAl(tur){if(!this.bekleyen)return null;if(this.saat()-this.bekleyen.ts>this.bekleyenZamanAsimiMs){this.bekleyen=null;return null;}if(tur&&this.bekleyen.tur!==tur)return null;return this.bekleyen;}
 bekleyenTemizle(){this.bekleyen=null;}
 sifirla(){this.gecmis=[];this.bekleyen=null;}
 modelOzeti(){const s=this.sonSorgu(),b=this.bekleyenAl('netlestirme');return {onceki_sorgu:s?{sorgu_tipi:s.sorgu_tipi,alan:s.alan,kategori:s.kategori,...donemKopyala(s)}:null,bekleyen_soru:b?b.eksik[0]:null};}
 birlestir(p,s={},bugun){
  const bek=this.bekleyenAl('netlestirme');
  if(bek&&p.niyet!=='islem'&&(!p.sorgu_tipi||p.sorgu_tipi===bek.kismi.sorgu_tipi)){
   const m={...bek.kismi,eksik_bilgi:[]};if(donemVar(p))Object.assign(m,donemKopyala(p));for(const k of ['alan','kategori','odeme_durumu'])if(p[k]!=null)m[k]=p[k];if(p.karsilastirma)m.karsilastirma=p.karsilastirma;m.niyet='sorgu';this.bekleyenTemizle();return {niyet:m,olcut:bek.olcut||null,kaynak:'netlestirme'};
  }
  const son=this.sonSorgu(),atif=p.onceki_soruya_atif||s.takip||s.oncekiAy||s.gecenYilAyni,karsilastirma=p.sorgu_tipi==='karsilastirma'||s.karsilastirmaIstek||s.gecenYilAyni;
  if(karsilastirma&&!son){
   const m={...p,sorgu_tipi:'karsilastirma',niyet:'sorgu'};
   if(donemVar(p)&&!p.karsilastirma){
    if(s.gecenYilAyni){const ana=donemCoz(p,bugun);if(ana)m.karsilastirma=ozelDonem(gecenYilAyni(ana));}
    else{m.karsilastirma=donemKopyala(p);Object.assign(m,{donem:'bu_ay',n:null,baslangic:null,bitis:null});}
   }else if(!donemVar(p)){Object.assign(m,{donem:'bu_ay',n:null,baslangic:null,bitis:null});const ana=donemCoz(m,bugun);m.karsilastirma=ozelDonem(s.gecenYilAyni?gecenYilAyni(ana):oncekiDonem(ana));}
   return {niyet:m,olcut:'harcama_toplam',kaynak:'dogrudan'};
  }
  if(!son||!(atif||karsilastirma))return {niyet:p,olcut:null,kaynak:'dogrudan'};
  const m={...p,niyet:'sorgu',sorgu_tipi:p.sorgu_tipi||son.sorgu_tipi,alan:p.alan??son.alan,kategori:p.kategori??son.kategori,odeme_durumu:p.odeme_durumu??son.odeme_durumu,onceki_soruya_atif:true,eksik_bilgi:(p.eksik_bilgi||[]).filter(e=>e!=='donem')};
  const sonAralik=son._aralik;
  if(s.oncekiAy&&sonAralik)Object.assign(m,ozelDonem(oncekiDonem(sonAralik)));
  else if(donemVar(p))Object.assign(m,donemKopyala(p));
  else Object.assign(m,donemKopyala(son));
  let olcut=son.olcut||(son.sorgu_tipi!=='karsilastirma'?son.sorgu_tipi:null);
  if(karsilastirma){
   m.sorgu_tipi='karsilastirma';
   if(p.karsilastirma)m.karsilastirma=p.karsilastirma;
   else if(s.gecenYilAyni&&sonAralik){Object.assign(m,donemKopyala(son));m.karsilastirma=ozelDonem(gecenYilAyni(sonAralik));}
   else if(donemVar(p)&&sonAralik){m.karsilastirma=donemKopyala(p);Object.assign(m,donemKopyala(son));}
   else if(sonAralik){Object.assign(m,donemKopyala(son));m.karsilastirma=ozelDonem(oncekiDonem(sonAralik));}
   if(!olcut||!['harcama_toplam','gelir_toplam'].includes(olcut))olcut='harcama_toplam';
  }else m.karsilastirma=null;
  return {niyet:m,olcut,kaynak:'baglam'};
 }
}
return {BaglamYoneticisi,parseISO,donemCoz,oncekiDonem,gecenYilAyni,ayAraligi};
})();
// EON Finance v17 adapter. Read-only subset of Claude's package; old write and cloud paths stay intact.
function asilClaudeRemember(ctx,s){
 if(!asilIntentValid({niyet:'sorgu',sorgu:s,islem:null}))return false;
 ctx.sorguKaydet({sorgu_tipi:s.tip,alan:s.alan==='all'?'tumu':s.alan,kategori:s.kategori,odeme_durumu:null,donem:s.donem,n:null,baslangic:s.baslangic,bitis:s.bitis},{baslangic:s.baslangic,bitis:s.bitis},s.tip);
 return true;
}
function asilClaudePrior(ctx){
 const p=ctx.sonSorgu();if(!p||!p._aralik)return null;
 return {tip:p.sorgu_tipi,alan:p.alan==='tumu'?'all':p.alan,kategori:p.kategori,donem:p.donem,...p._aralik};
}
function asilClaudeQuery(s){return {niyet:'sorgu',konusma:'',duygu:'notr',sorgu:s,islem:null};}
function asilClaudeClarify(text){return {niyet:'netlestirme',konusma:text,duygu:'dusunceli',sorgu:null,islem:null};}
function asilClaudeRoute(raw,ctx,today=iso(new Date())){
 const t=asilFold(raw).replace(/[!?.,]+$/,'').trim(),prior=asilClaudePrior(ctx);
 const missing=()=>asilClaudeClarify('Önce hangi finans bilgisini sorguladığımızı söyle: gelir mi, gider mi?');
 const fail=()=>asilClaudeClarify('Bu tarih veya sorguyu güvenle doğrulayamadım. Dönemi ve alanı tekrar söyler misin?');
 const sumKinds=['harcama_toplam','gelir_toplam','net_durum','kategori_dagilim'];
 const amountKinds=['harcama_toplam','gelir_toplam'];
 const safe=s=>asilIntentValid(asilClaudeQuery(s))&&s.bitis<=today&&s.baslangic>='2015-01-01';
 const previousMonth=/^(?:(?:peki|ya)\s+)?(?:(?:bir|ondan)\s+)?onceki ay(?:\s+(?:ne kadar|ne durumda|peki))?$/.test(t);
 const sameYear=/^(?:(?:peki|ya)\s+)?gecen yil(?:in)? ayni (?:ay|donem)(?:iyla|i ile|la|le)?\s+(?:karsilastir|kiyasla)$/.test(t);
 const compareLast=/^(?:(?:peki|ya)\s+)?gecen ay(?:la| ile)\s+(?:karsilastir|kiyasla)$/.test(t);
 const compareBefore=/^(?:(?:peki|ya)\s+)?(?:bir\s+)?onceki ay(?:la| ile)\s+(?:karsilastir|kiyasla)$/.test(t);
 if(previousMonth||sameYear||compareLast||compareBefore){
  if(!prior)return missing();
  if(previousMonth&&!sumKinds.includes(prior.tip))return missing();
  if(!previousMonth&&!amountKinds.includes(prior.tip))return asilClaudeClarify('Karşılaştırma için gelir veya gider toplamını seçelim.');
  const cal=ASIL_CLAUDE_CONTEXT;
  let range=null;
  if(previousMonth||compareBefore){
   const b=cal.parseISO(prior.baslangic),e=cal.parseISO(prior.bitis);
   if(!b||!e||b.d!==1||b.y!==e.y||b.m!==e.m)return asilClaudeClarify('Bir önceki ayı karşılaştırmak için önce tek bir takvim ayını seçelim.');
   range=cal.oncekiDonem(cal.ayAraligi(b.y,b.m));
  }else{
   const part={niyet:'sorgu',sorgu_tipi:'karsilastirma',onceki_soruya_atif:true,donem:compareLast?'gecen_ay':null};
   const merged=ctx.birlestir(part,{takip:true,karsilastirmaIstek:true,gecenYilAyni:sameYear},today);
   if(merged.olcut!==prior.tip)return fail();
   range=cal.donemCoz(merged.niyet.karsilastirma,today);
  }
  if(!range)return fail();
  const next={...prior,...range,donem:'ozel'};
  if(!safe(next))return fail();
  if(previousMonth)return asilClaudeQuery(next);
  if(!safe(prior))return fail();
  if(prior.baslangic===next.baslangic&&prior.bitis===next.bitis)return asilClaudeClarify('Aynı dönemi iki kez karşılaştırmış oluruz. Farklı bir ay söyleyebilir misin?');
  return {niyet:'karsilastirma',ana:prior,ikinci:next,islem:null};
 }
 // Exact category follow-ups. Never guess a category or change the income/expense metric.
 const catFollow=t.match(/^(?:peki|ya)\s+(.+)$/);
 if(catFollow&&prior&&amountKinds.includes(prior.tip)){
  const cats=prior.tip==='gelir_toplam'?CATS.gelir.ofis:prior.alan==='ev'?CATS.gider.ev:prior.alan==='ofis'?CATS.gider.ofis:[...new Set([...CATS.gider.ev,...CATS.gider.ofis])];
  const normalized=catFollow[1]==='yakit'?'benzin':catFollow[1];
  const matches=cats.filter(k=>asilFold(k)===normalized);
  if(matches.length===1){const next={...prior,kategori:matches[0]};return safe(next)?asilClaudeQuery(next):fail();}
 }
 if(/^ya\s+/.test(t)){
  const alt=asilParseIntent(raw.replace(/^ya\s+/iu,'peki '),prior,today);
  if(alt)return alt;
 }
 // Date resolver from Claude: rolling periods, only unambiguous read-only totals/summary.
 const rolling=t.match(/\bson\s+(on bir|on iki|bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on|\d{1,2})\s+(ay|gun)(?:da|de|dir)?\b/);
 if(rolling&&/(?:ne kadar|kac|dagilim|en cok|net durum)/.test(t)&&/(?:harca|gider|gelir|kazanc|kazandim|ne kadar gitti|net durum|market|benzin|kira)/.test(t)){
  if(/(?:bekleyen|gecik|tahsilat|yaklasan|odenecek|karsilastir|kaydet|ekle|sil|iptal et|geri al|degistir|onayla|odedim)/.test(t))return null;
  const rest=t.replace(rolling[0],'');
  if(/\d|\b(?:bu|gecen|gelecek)\s+(?:ay|yil|hafta)\b|\b(?:bugun|dun|yarin|ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)\b/.test(rest))return fail();
  const words=['','bir','iki','uc','dort','bes','alti','yedi','sekiz','dokuz','on','on bir','on iki'],n=/^\d+$/.test(rolling[1])?Number(rolling[1]):words.indexOf(rolling[1]);
  if(n<1||n>(rolling[2]==='ay'?12:36))return asilClaudeClarify('Son 1–12 ay veya son 1–36 gün için gerçekleşen kayıtları sorgulayabilirim.');
  const base=asilParseIntent(t.replace(rolling[0],'bu ay'),null,today);
  if(!base||base.niyet!=='sorgu')return base||fail();
  if(!sumKinds.includes(base.sorgu.tip))return fail();
  const range=ASIL_CLAUDE_CONTEXT.donemCoz({donem:rolling[2]==='ay'?'son_n_ay':'son_n_gun',n},today);
  if(!range)return fail();
  const next={...base.sorgu,...range,donem:'ozel'};return safe(next)?asilClaudeQuery(next):fail();
 }
 return null;
}
function asilClaudeCompare(intent,today=iso(new Date())){
 const a=intent.ana,b=intent.ikinci,fail=konusma=>({ok:false,konusma,duygu:'endiseli'});
 if(intent.niyet!=='karsilastirma'||intent.islem!==null||!a||!b||!['harcama_toplam','gelir_toplam'].includes(a.tip)||a.tip!==b.tip||a.alan!==b.alan||a.kategori!==b.kategori||![a,b].every(s=>asilIntentValid(asilClaudeQuery(s))&&s.bitis<=today&&s.baslangic>='2015-01-01'))return fail('Karşılaştırma doğrulanamadı. Kayıtları değiştirmedim.');
 if(!financeRefresh())return fail('Yerel kayıtları okuyamadım.');
 const audit=asilAuditState(S);if(audit.invalid||audit.orphan||audit.mismatch||audit.duplicates||audit.duplicateBills)return fail('Kayıtlarda tutarsızlık var. Önce sistem denetimi yapalım.');
 const type=a.tip==='gelir_toplam'?'gelir':'gider',label=s=>reportDate(s.baslangic)+' – '+reportDate(s.bitis);
 const measure=s=>{const rows=S.tx.filter(x=>x.type===type&&(s.alan==='all'||x.area===s.alan)&&(!s.kategori||x.cat===s.kategori)&&isDate(x.date)&&positiveAmount(x.amount)&&x.date>=s.baslangic&&x.date<=s.bitis);let cents=0;for(const x of rows){const c=Math.round(Number(x.amount)*100);if(!Number.isSafeInteger(c)||!Number.isSafeInteger(cents+c))throw Error('tutar');cents+=c;}return {n:rows.length,cents};};
 try{
  const x=measure(a),y=measure(b),fmt=v=>TL2.format(v/100),area=a.alan==='all'?'Tümü':a.alan==='ev'?'Ev':'Ofis',who=area+(a.kategori?' '+a.kategori:'');
  const describe=(v,s)=>label(s)+': '+(v.n?fmt(v.cents):'gerçek kayıt görünmüyor');
  const prefix=who+' '+type+' karşılaştırması. '+describe(x,a)+'; '+describe(y,b)+'.';
  if(!x.n||!y.n)return {ok:true,konusma:prefix+' Eksik dönem için fark hesaplamıyorum.',duygu:'dusunceli'};
  const diff=x.cents-y.cents;
  return {ok:true,konusma:prefix+' '+(diff===0?'Toplamlar eşit.':(diff>0?'İlk dönem':'İkinci dönem')+' '+fmt(Math.abs(diff))+' daha yüksek.'),duygu:type==='gider'&&diff>0?'ciddi':'notr'};
 }catch{return fail('Tutarları güvenli biçimde hesaplayamadım.');}
}

const asilM1Modules=(()=>{
const CACHE='asil-finance-m1-1722-a45812d8', HASH='a45812d83db4b656f44b7ec2c8e2413afe8b7fde1e5a1f143e14c4d50094d1ec';
const BUNDLE_HASH='3e139043146af0a94ac902593bb93bb1b7063aa01ff0930997bc330ba452f05c';
const MODEL='https://huggingface.co/supertone-oss-archive/supertonic-3/resolve/aafc6e32416a594460b32413efc49d7fe4ce6d46';
const paths=['src/asil-ses-motoru.mjs','src/emitter.mjs','src/tr-normalize.mjs','src/lipsync.mjs','src/wav.mjs','src/adapters/supertonic-adapter.mjs','src/supertonic/metin-isleyici.mjs','src/supertonic/supertonic-cekirdek.mjs','src/supertonic/supertonic-worker.mjs','src/supertonic/yukleyici.mjs'];
async function controlled(){if(!('serviceWorker' in navigator)||!globalThis.caches||!globalThis.crypto?.subtle)throw Error('Bu tarayıcı HTTPS modül yüklemeyi desteklemiyor. Chrome veya Safari ile aç.');if(navigator.serviceWorker.controller)return;await navigator.serviceWorker.register('/sw.js',{scope:'/'});await navigator.serviceWorker.ready;if(navigator.serviceWorker.controller)return;await new Promise((resolve,reject)=>{let t=setTimeout(()=>reject(Error('Sayfayı bir kez yenile ve tekrar dene.')),10000);navigator.serviceWorker.addEventListener('controllerchange',()=>{clearTimeout(t);resolve()},{once:true});if(navigator.serviceWorker.controller){clearTimeout(t);resolve();}});}
async function unpack(file){if(file.size>1024*1024)throw Error('Beklenen v17.2.2 ZIP dosyası değil.');const buf=await file.arrayBuffer();const dig=[...new Uint8Array(await crypto.subtle.digest('SHA-256',buf))].map(n=>n.toString(16).padStart(2,'0')).join('');if(dig!==HASH)throw Error('Dosya, doğrulanmış v17.2.2 paketiyle aynı değil. ASIL_02_Ses_Motoru_v17.2.2.zip dosyasını seç.');const d=new DataView(buf),u16=o=>d.getUint16(o,true),u32=o=>d.getUint32(o,true),bytes=new Uint8Array(buf);let e=bytes.length-22;for(;e>=Math.max(0,bytes.length-65557)&&u32(e)!==0x06054b50;e--);if(e<0||u32(e)!==0x06054b50)throw Error('ZIP okunamadı.');let i=u32(e+16);const count=u16(e+10),got=new Map();for(let n=0;n<count;n++){if(u32(i)!==0x02014b50)throw Error('ZIP dizini bozuk.');const method=u16(i+10),size=u32(i+20),plain=u32(i+24),nl=u16(i+28),el=u16(i+30),cl=u16(i+32),off=u32(i+42),name=new TextDecoder().decode(bytes.slice(i+46,i+46+nl));i+=46+nl+el+cl;if(!name.startsWith('asil-ses/'))continue;const path=name.slice(9);if(!paths.includes(path))continue;if(u32(off)!==0x04034b50||plain>200000)throw Error('Modül geçersiz.');const start=off+30+u16(off+26)+u16(off+28);const raw=bytes.slice(start,start+size);const data=method===0?raw:method===8?new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()):null;if(!data||data.length!==plain)throw Error('Modül açılamadı: '+path);got.set(path,data);}if(got.size!==paths.length)throw Error('ZIP içinde gerekli modüller eksik.');const c=await caches.open(CACHE);for(const [p,data]of got)await c.put(new URL('/asil-m1-engine/'+p,location.origin).href,new Response(data,{headers:{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store'}}));await c.put(new URL('/asil-m1-engine/verified',location.origin).href,new Response(HASH));}
let modules=null,loadPromise=null;
const cacheManager=ASILM1Cache.create();
async function load(){if(loadPromise)return loadPromise;loadPromise=loadVerified().finally(()=>{loadPromise=null;});return loadPromise;}
async function loadVerified(){
 await controlled();
 if(!await cacheManager.verified(paths))return null;
 if(modules)return modules;
 const probe=await fetch('/asil-m1-engine/verified',{cache:'no-store'});
 if(!probe.ok||![HASH,BUNDLE_HASH].includes(await probe.text()))throw Error('Yeni ses altyapısı için sayfayı yeniden aç.');
 const [mod,adapter]=await Promise.all([import('/asil-m1-engine/src/asil-ses-motoru.mjs'),import('/asil-m1-engine/src/adapters/supertonic-adapter.mjs')]);
 return modules={mod,adapter};
}
async function install(file){await controlled();await unpack(file);return load();}
function create(m){return new m.mod.AsilSesMotoru({adaptor:m.adapter.supertonicAdaptoru({ses:'M1',modelUrl:MODEL,workerUrl:new URL('/assets/asil/m1-offline-worker.mjs',location.origin).href,adim:5,yuklemeZamanAsimiMs:600000,zamanAsimiMs:90000}),yedekSpeechSynthesis:false,onbellekBoyutu:0});}
async function installBundled(){
 const existing=await load();if(existing)return existing;
 await controlled();
 const res=await fetch('/assets/asil/m1-runtime-1722.json',{cache:'no-store',credentials:'same-origin'});
 if(!res.ok)throw Error('Kurulum paketi indirilemedi (HTTP '+res.status+').');
 const data=await res.arrayBuffer();
 if(data.byteLength>150000)throw Error('Kurulum paketi geçersiz.');
 const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',data))].map(n=>n.toString(16).padStart(2,'0')).join('');
 if(digest!==BUNDLE_HASH)throw Error('Ses paketi bütünlük kontrolünden geçmedi.');
 const pkg=JSON.parse(new TextDecoder().decode(data));
 if(Object.keys(pkg).length!==paths.length||paths.some(p=>typeof pkg[p.slice(4)]!=='string'))throw Error('Ses modülleri eksik.');
 const c=await caches.open(CACHE);
 const marker=new URL('/asil-m1-engine/verified',location.origin).href;
 await c.delete(marker);
 for(const p of paths)await c.put(new URL('/asil-m1-engine/'+p,location.origin).href,new Response(pkg[p.slice(4)],{headers:{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store'}}));
 await c.put(marker,new Response(BUNDLE_HASH));
 return load();
}
return {load,install,installBundled,create,modelStatus:cacheManager.modelStatus,cleanupAfterWarmup:cacheManager.cleanupAfterWarmup};
})();
function voiceForm(){
  if(!backupReady||asilVoiceRoot||document.querySelector('.app-intro'))return;
  const Recognition=FINANCE_APK?window.EonFinanceRecognition:(window.SpeechRecognition||window.webkitSpeechRecognition);
  const speech=window.speechSynthesis;
  const hasAudio=!!(window.AudioContext||window.webkitAudioContext);const hasVoice=!!(Recognition&&hasAudio);
  openAsilSession(`<div class="wz-head"><span></span><b class="sm muted">EON Finans</b><button type="button" data-close aria-label="Kapat">${IC.x}</button></div>
    <h2 id="sheetTitle" class="q">${prefs.voiceAssistantName?esc(prefs.voiceAssistantName)+' · ':''}Aşil Talk</h2>
    <div class="voice-session-status" id="voice-session-status" data-phase="idle" ${hasVoice?'hidden':''}>
      <span class="voice-signal" aria-hidden="true" hidden><i></i><i></i><i></i><i></i><i></i></span>
      <p id="voice-state" role="status">${hasVoice?'':'Yazılı finans sohbeti açık. Sesli giriş için cihaz içi Türkçe tanıma gerekir.'}</p>
    </div>
    ${hasAudio?`<div id="m1-setup-card" style="display:flex;flex-direction:column;gap:6px;padding:10px;border:1px solid #b67c50;border-radius:12px;margin:5px 0"><button type="button" class="btn primary" id="m1-setup-button" style="width:100%;min-height:42px">M1 ses motorunu indir ve kur</button><p class="note" id="m1-setup-info" role="status" style="margin:0;font-size:12px;line-height:1.35">İlk kurulumda yaklaşık 400 MB. Wi-Fi önerilir.</p><progress id="m1-setup-progress" hidden style="width:100%;accent-color:#b67c50"></progress></div>`:''}
    <div class="voice-conversation" role="log" aria-label="Aşil ile sohbet" aria-live="polite"></div>
    ${hasVoice?`<div class="voice-controls"><button type="button" class="btn primary" id="voice-session" aria-pressed="false">${MIC}<span>Sesli konuşmayı başlat</span></button></div>`:''}
    <form class="voice-compose"><input id="voice-message" aria-label="Mesaj" maxlength="300" placeholder="Aşil’e mesaj yaz…" autocomplete="off" enterkeyhint="send"><button class="btn ghost" type="submit">Gönder</button></form>
    ${hasAudio?`<details class="voice-settings"><summary>Asistan sesi</summary><label for="voice-choice">Türkçe ses</label><div class="voice-choice-row"><select id="voice-choice"><option value="M1">M1 · Türkçe erkek sesi</option></select><button type="button" class="btn ghost" id="voice-preview">Sesi dene</button></div><p class="note" id="voice-options-note"></p><div id="voice-m1-install"><label for="voice-m1-file">Alternatif: telefondaki ZIP dosyasını seç</label><input id="voice-m1-file" type="file" accept=".zip,application/zip" style="max-width:100%;font-size:12px"></div></details>`:''}
    ${hasVoice?'<button type="button" class="lnk voice-dictation-link" id="voice-dictation">Formu sesle doldur</button>':''}`,root=>{
    const log=$('.voice-conversation',root),status=$('#voice-state',root),start=$('#voice-session',root),input=$('#voice-message',root);
    const statusBox=$('#voice-session-status',root),signal=$('.voice-signal',root),picker=$('#voice-choice',root),preview=$('#voice-preview',root);
    let name='Aşil';
    const send=$('.voice-compose button',root);let submitting=false;
    const fitChat=()=>{const vv=window.visualViewport;root.style.setProperty('--asil-vh',(vv?.height||window.innerHeight)+'px');root.classList.toggle('asil-compact',(vv?.height||window.innerHeight)<480);root.style.setProperty('--asil-keyboard',Math.max(10,(vv?window.innerHeight-vv.height-vv.offsetTop:0)+10)+'px');};
    const closeChat=()=>{stopVoiceChat?.();stopVoiceChat=null;};
    const chatEscape=e=>{if(e.key==='Escape'&&wrap.hidden){e.preventDefault();closeChat();}};
    $('[data-close]',root).addEventListener('click',closeChat);window.visualViewport?.addEventListener('resize',fitChat);window.visualViewport?.addEventListener('scroll',fitChat);window.addEventListener('resize',fitChat);document.addEventListener('keydown',chatEscape);fitChat();
    const greeting=()=>asilPersonalize(asilManagerGreeting());
    let draft=null,lastSaved=prefs.lastVoiceRecord||null,cancelPending=null,active=false,busy=false,recognizer=null,utterance=null,approvalAt=0;
    const approvalTTL=90000;
    const flow=ASILVoiceFlow.create({onChange:p=>{root.dataset.turnPhase=p;}});
    root.dataset.turnPhase='idle';
    let micClosing=null,micUnsafe=false,submitEpoch=0;
    const turnValid=()=>!submitting||flow.valid(submitEpoch);
    // A recognizer must acknowledge abort before a synthesized answer can start.
    function releaseMic(r){
      if(!r)return micClosing||Promise.resolve(!micUnsafe);
      let settle,finished=false,timer;
      const p=new Promise(resolve=>{settle=resolve;});micClosing=p;micUnsafe=true;
      const ended=()=>{micUnsafe=false;if(finished){if(micClosing===p)micClosing=null;return;}finished=true;clearTimeout(timer);if(micClosing===p)micClosing=null;settle(true);};
      r.onend=ended;r.onaudioend=ended;r.onresult=null;r.onspeechstart=null;r.onspeechend=null;r.onerror=null;
      timer=setTimeout(()=>{if(finished)return;finished=true;if(micClosing===p)micClosing=null;settle(false);},1500);
      try{r.abort();}catch{clearTimeout(timer);finished=true;if(micClosing===p)micClosing=null;settle(false);}
      return p;
    }
    let deskTask=false;
    function syncDesk(){window.EonAsil?.holdTask?.(!!(draft||cancelPending||deskTask&&(submitting&&turnValid()||busy||utterance)));}
    function askDraft(){syncDesk();const question=voiceDraftQuestion(draft);approvalAt=question?0:Date.now();reply(question||voiceDraftSummary(draft));if(!active)window.EonAsil?.note?.();}
    let retryTimer,turnTimer,speechTimer,listenWatchdog,retryDelay=500;
    const canRespond=()=>sheetActive(root)&&!root.hidden&&!document.hidden&&wrap.hidden;
    const canListen=()=>active&&canRespond();
    let m1Modules=null,m1Motor=null,m1Checking=true,m1Closed=false,m1Prepared=false,m1Preparing=false,m1Info='';
    const m1Note=$('#voice-options-note',root),m1File=$('#voice-m1-file',root),m1Install=$('#voice-m1-install',root),m1Setup=$('#m1-setup-button',root),m1Card=$('#m1-setup-card',root),m1InfoEl=$('#m1-setup-info',root),m1Progress=$('#m1-setup-progress',root);
    function showM1(){
      if(m1Closed)return;
      if(picker){picker.replaceChildren(new Option('M1 · Türkçe erkek sesi','M1'));picker.disabled=true;}
      if(m1Install)m1Install.hidden=!!m1Modules;
      if(m1File)m1File.disabled=m1Checking||active;
      if(preview)preview.disabled=active||m1Checking;
      if(start)start.disabled=m1Checking||(!active&&submitting);
      if(m1Card)m1Card.style.display=active?'none':'flex';
      if(m1Setup){m1Setup.disabled=active||m1Checking||m1Prepared;m1Setup.textContent=m1Preparing?'M1 kuruluyor…':m1Prepared?'M1 ses motoru hazır':m1Checking?'Ses altyapısı kontrol ediliyor…':m1Modules?'M1 ses motorunu hazırla':'M1 ses motorunu indir ve kur';}
      if(m1InfoEl)m1InfoEl.textContent=m1Info||'İlk kurulumda yaklaşık 400 MB. Wi-Fi önerilir.';
      if(m1Note)m1Note.textContent=m1Checking?'M1 kontrol ediliyor…':m1Modules?'M1 sabit Türkçe erkek sesi. Model cihazda çalışır.':'Ana ekrandaki M1 kurulum düğmesine dokun. ZIP seçmek gerekmez.';
    }
    function m1NeedInstall(){
      m1Card?.scrollIntoView({block:'nearest'});
      setStatus('idle',m1Checking?'M1 hazırlanıyor.':'M1 kurulmalı. Ses motorunu indir ve kur düğmesine dokun.');
    }
    function m1Drop(){
      const m=m1Motor;m1Motor=null;m1Prepared=false;
      if(m)try{Promise.resolve(m.kapat()).catch(()=>{})}catch{}
      if(!m1Closed)showM1();
    }
    function m1SetInfo(t){m1Info=t;if(m1InfoEl)m1InfoEl.textContent=t;}
    async function m1AutoSetup(file=null){
      if(m1Checking||m1Closed||active)return;
      m1Checking=true;m1Preparing=true;m1Prepared=false;m1SetInfo('Ses paketi doğrulanıyor…');showM1();
      const off=[];
      try{
        if(!m1Modules)m1Modules=file?await asilM1Modules.install(file):await asilM1Modules.installBundled();
        if(m1Closed)return;
        if(!m1Modules)throw Error('Ses paketi yüklenemedi.');
        if(!m1Motor)m1Motor=asilM1Modules.create(m1Modules);
        const m=m1Motor;
        const modelCache=await asilM1Modules.modelStatus();if(m1Closed||m1Motor!==m)return;
        m1SetInfo(modelCache.complete?'Model dosyaları cihazda hazır. Ses motoru başlatılıyor…':'Model hazırlanıyor. Eksik model dosyaları indirilebilir; Wi-Fi önerilir.');
        if(m1Progress){m1Progress.hidden=false;m1Progress.removeAttribute('value');}
        off.push(m.on('yukleniyor',p=>{
          if(m1Closed||m1Motor!==m)return;
          if(p.asama==='baslatma'){m1SetInfo('Model başlatılıyor ve test ediliyor…');m1Progress?.removeAttribute('value');}
          else{const bytes=Number(p.yuklenen)||0;m1SetInfo((p.onbellekten?'Cihazdaki model okunuyor: ':'Model indiriliyor: ')+(bytes/1e6).toFixed(1)+' MB / yaklaşık 400 MB');if(m1Progress){m1Progress.max=405000000;m1Progress.value=Math.min(bytes,m1Progress.max);}}
        }));
        await m.hazirla();
        if(m1Closed||m1Motor!==m)return;
        if(m.durum!=='hazir')throw Error('Model hazır değil.');
        m1Prepared=true;void navigator.storage?.persist?.().catch(()=>false);void asilM1Modules.cleanupAfterWarmup();m1SetInfo('M1 hazır. Model cihazda saklanır; yeniden indirme gerekmez.');setStatus('idle','M1 ses motoru hazır.');
      }catch(e){if(!m1Closed){m1Drop();m1SetInfo('Kurulum tamamlanamadı: '+String(e.message||e)+'. Tekrar deneyebilirsin.');setStatus('idle','M1 kurulum hatası. Yazılı sohbet açık.');}}
      finally{for(const un of off)try{un()}catch{};m1Checking=false;m1Preparing=false;if(m1File)m1File.value='';if(m1Progress)m1Progress.hidden=true;showM1();}
    }
    if(picker){
      showM1();
      asilM1Modules.load().then(async m=>{if(m1Closed)return;m1Modules=m;if(m){const state=await asilM1Modules.modelStatus();if(!m1Closed)m1SetInfo(state.complete?'Model dosyaları cihazda mevcut. Yeniden indirme gerekmez; motoru hazırla.':state.cached?'Model önbelleği kısmi. Yalnızca eksik dosyalar indirilecek.':'Model dosyaları henüz cihazda yok.');}}).catch(e=>{if(!m1Closed)m1SetInfo('Ses altyapısı: '+String(e.message||e));}).finally(()=>{m1Checking=false;showM1();});
      m1Setup?.addEventListener('click',()=>m1AutoSetup());
      m1File?.addEventListener('change',()=>{const f=m1File.files?.[0];if(f)m1AutoSetup(f);});
      preview.addEventListener('click',()=>{if(!m1Modules){m1AutoSetup();return;}stopAudio();speak('Selam baba! Bugün hangi işleri yapıyoruz? Bir de küçük hatırlatma: yüz yirmi beş lira elli kuruş.',true);});
    }
    function setStatus(phase,text){
      statusBox.dataset.phase=phase;
      statusBox.hidden=!text;
      signal.hidden=phase==='idle';
      status.textContent=text;
      window.EonAsil?.phase(phase);
      if(phase==='idle'&&text&&/izin|kullanılamıyor|başlatılamadı|oynatılamadı/.test(text))toast(text.replace(' Yazılı sohbet açık.',''));
    }
    function message(text,user=false){
      const row=document.createElement('p');
      row.className=user?'voice-user':'voice-assistant';
      row.textContent=text;
      log.append(row);
      if(log.children.length>50)log.firstElementChild.remove();
      log.scrollTop=log.scrollHeight;
    }
    function stopAudio(){
      flow.reset();
      clearTimeout(retryTimer);clearTimeout(turnTimer);clearTimeout(speechTimer);clearTimeout(listenWatchdog);
      resetVoiceTurn();
      const listening=recognizer,speaking=utterance;
      recognizer=null;utterance=null;
      const released=releaseMic(listening);
      // Kesinti yalnızca çalmayı durdurur; ~400 MB'lık model bellekte kalır (yeniden yükleme yok).
      if(speaking){speaking.dispose?.();try{m1Motor?.durdur?.();}catch{m1Drop();}}
      window.EonAsil?.talk(false);
      return released;
    }
    function pause(text='Sesli oturum durdu.'){
      active=false;
      approvalAt=0;
      asilConsentCancel();
      if(asilChatRequest){asilChatRequest.abort();asilChatRequest=null;busy=false;}
      window.EonAsil?.phase('idle');
      stopAudio();window.EonAsil?.result(false);
      start?.setAttribute('aria-pressed','false');
      if(start){start.lastElementChild.textContent='Sesli konuşmayı başlat';start.disabled=submitting||m1Checking;}
      if(preview)preview.disabled=m1Checking;
      setStatus('idle',text);syncDesk();
    }
    stopVoiceChat=()=>{
      pause('');clearInterval(asilQuotaTicker);asilQuotaTicker=null;asilClearCloud();window.EonAsil?.undock?.();window.EonAsil?.session(false);
      window.visualViewport?.removeEventListener('resize',fitChat);window.visualViewport?.removeEventListener('scroll',fitChat);window.removeEventListener('resize',fitChat);document.removeEventListener('keydown',chatEscape);
      document.removeEventListener('visibilitychange',visibility);
      window.removeEventListener('asil-consent-change',asilConsentChanged);
      window.removeEventListener('focus',resumeVoice);
      sheetObserver.disconnect();
      m1Closed=true;m1Drop();
      if(asilVoiceRoot===root)asilVoiceRoot=null;
      root.remove();
    };
    function visibility(){
      if(document.hidden)asilConsentCancel();
      if(!active){
        if(document.hidden){approvalAt=0;if(asilChatRequest){asilChatRequest.abort();asilChatRequest=null;busy=false;}stopAudio();setStatus('idle','Yazılı sohbet açık.');}
        return;
      }
      if(document.hidden){
        approvalAt=0;
        if(asilChatRequest){asilClearCloud();busy=false;}
        stopAudio();
        setStatus('paused','Sohbet açık. Uygulamaya dönünce dinleme sürecek.');
      }else resumeVoice();
    }
    function resumeVoice(){const resume=()=>{if(canListen()&&!busy&&!submitting&&!recognizer&&!utterance)queueListen(ASILVoiceFlow.ECHO_GUARD_MS);};if(micClosing)micClosing.then(ok=>{if(ok)resume();});else resume();}
    const sheetObserver=new MutationObserver(()=>{root.hidden=!wrap.hidden;if(!wrap.hidden){approvalAt=0;asilConsentCancel();}if(!active)return;if(!wrap.hidden){approvalAt=0;stopAudio();setStatus('paused','Sohbet açık; form kapanınca dinleme sürecek.');}else resumeVoice();});
    sheetObserver.observe(wrap,{attributes:true,attributeFilter:['hidden']});
    document.addEventListener('visibilitychange',visibility);
    window.addEventListener('focus',resumeVoice);
    function queueListen(delay=150){
      clearTimeout(retryTimer);
      if(canListen()&&flow.canListen()&&!busy&&!submitting&&!utterance&&!micUnsafe&&!micClosing)retryTimer=setTimeout(listen,delay);
    }
    function retryListening(text,delay){
      stopAudio().then(ok=>{if(!canListen())return;if(!ok){pause('Mikrofon kapanışı doğrulanamadı. Sesli sohbeti tekrar başlat.');return;}setStatus('reconnecting',text);queueListen(delay);});
    }
    const VOICE_SILENCE_MS=ASILVoiceFlow.SILENCE_MS;
    let voiceBuffer='',voiceFinal='',voicePartial='',voiceSpeaking=false,voiceLastActivity=0,voiceFinishing=false;
    const VOICE_IDLE_MS=180000;let lastHeardAt=Date.now(),voiceConfidence=1;
    const joinVoice=(a,b)=>[a,b].filter(Boolean).join(' ').trim();
    function resetVoiceTurn(){clearTimeout(turnTimer);turnTimer=null;voiceBuffer=voiceFinal=voicePartial='';voiceSpeaking=false;voiceLastActivity=0;voiceFinishing=false;voiceConfidence=1;}
    function stopVoiceRecognizer(){const r=recognizer;recognizer=null;clearTimeout(listenWatchdog);return releaseMic(r);}
    function reviewVoiceTurn(){const text=joinVoice(joinVoice(voiceBuffer,voiceFinal),voicePartial);stopVoiceRecognizer();resetVoiceTurn();pause('Sözlerin tam doğrulanamadı. Metni kontrol edip gönderebilirsin.');if(text)input.value=text;}
    function deliverVoiceTurn(){
      if(!canListen()||busy||submitting||utterance||!['listening','finishing'].includes(flow.phase())){resetVoiceTurn();return;}
      if(voiceSpeaking&&!voiceFinishing)return;
      if(voicePartial){
        if(recognizer&&!voiceFinishing){voiceFinishing=true;flow.move('finishing');try{recognizer.stop();}catch{}clearTimeout(turnTimer);turnTimer=setTimeout(()=>{if(voicePartial)reviewVoiceTurn();else deliverVoiceTurn();},1000);return;}
        reviewVoiceTurn();return;
      }
      const heard=joinVoice(voiceBuffer,voiceFinal);
      if(heard){retryDelay=500;submit(heard,true,voiceConfidence);}else{resetVoiceTurn();flow.move('idle');queueListen(350);}
    }
    function armVoiceEnd(){
      clearTimeout(turnTimer);turnTimer=null;
      if(!flow.canListen()||voiceSpeaking||!(voiceBuffer||voiceFinal||voicePartial))return;
      const gate=typeof ASILVoiceFlow.silenceFor==='function'?ASILVoiceFlow.silenceFor(joinVoice(joinVoice(voiceBuffer,voiceFinal),voicePartial)):VOICE_SILENCE_MS;const delay=Math.max(0,gate-(Date.now()-voiceLastActivity));
      turnTimer=setTimeout(()=>{turnTimer=null;deliverVoiceTurn();},delay);
    }
    function listen(){
      if(!canListen()||busy||submitting||recognizer||utterance||voiceFinishing||!flow.canListen()||micUnsafe||micClosing)return;
      if(dict?.active()){queueListen(500);return;}
      let current;
      try{current=new Recognition()}catch(e){pause('Mikrofon başlatılamadı. Yazılı sohbet açık.');return;}
      current.lang='tr-TR';current.continuous=true;current.interimResults=true;
      current.grammar=subPending?(subPending.awaitKind?'kind':'area'):'';
      if(!flow.move('listening'))return;
      recognizer=current;
      setStatus('listening','Dinliyorum… Sözünü bitirmeni bekliyorum.');
      function watchdog(){
        clearTimeout(listenWatchdog);
        listenWatchdog=setTimeout(()=>{
          if(recognizer!==current)return;
          if(voiceSpeaking||voicePartial){watchdog();return;}
          endCycle(true);
        },25000);
      }
      function endCycle(abort=false){
        if(recognizer!==current)return;
        clearTimeout(listenWatchdog);recognizer=null;
        const released=abort?releaseMic(current):Promise.resolve(true);
        voiceBuffer=joinVoice(voiceBuffer,voiceFinal);voiceFinal='';
        if(voiceSpeaking){voiceSpeaking=false;voiceLastActivity=Date.now();}
        if(voiceFinishing){voiceFinishing=false;if(voicePartial)reviewVoiceTurn();else deliverVoiceTurn();return;}
        if(voicePartial){reviewVoiceTurn();return;}
        if(voiceBuffer)armVoiceEnd();
        released.then(ok=>{if(!canListen()||!flow.canListen())return;if(!ok){pause('Mikrofon kapanışı doğrulanamadı. Yeniden başlat.');return;}if(!voiceBuffer&&Date.now()-lastHeardAt>VOICE_IDLE_MS){pause('Uzun süredir ses gelmedi; mikrofonu kapattım. Devam etmek için Sesli konuşmayı başlat.');return;}queueListen(150);});
      }
      current.onloading=()=>{if(recognizer===current)setStatus('connecting','Cihaz içi Türkçe dinleme hazırlanıyor…');};
      current.onstart=()=>{if(recognizer===current){setStatus('listening','Dinliyorum… Sözünü bitirmeni bekliyorum.');watchdog();}};
      current.onspeechstart=()=>{if(recognizer!==current)return;voiceSpeaking=true;voiceLastActivity=lastHeardAt=Date.now();clearTimeout(turnTimer);turnTimer=null;watchdog();};
      current.onspeechend=()=>{if(recognizer!==current)return;voiceSpeaking=false;voiceLastActivity=Date.now();armVoiceEnd();};
      current.onresult=e=>{
        if(recognizer!==current||!['listening','finishing'].includes(flow.phase()))return;
        const results=Array.from(e.results);
        voiceFinal=results.filter(r=>r.isFinal).map(r=>r[0].transcript).join(' ').trim();
        for(const r of results)if(r.isFinal&&typeof r[0].confidence==='number'&&r[0].confidence>0)voiceConfidence=Math.min(voiceConfidence,r[0].confidence);
        if(voiceFinal||voicePartial)lastHeardAt=Date.now();
        voicePartial=results.filter(r=>!r.isFinal).map(r=>r[0].transcript).join(' ').trim();
        voiceLastActivity=Date.now();watchdog();
        if(!voiceSpeaking&&!voiceFinishing)armVoiceEnd();
      };
      current.onerror=e=>{
        if(recognizer!==current)return;
        if(e.error==='local-model-error'){pause('Paketli Türkçe dinleme motoru açılamadı. Yazılı sohbet açık.');return;}
        if(e.error==='uncertain'){
          const heard=joinVoice(joinVoice(voiceBuffer,voiceFinal),voicePartial);
          const isConfirm=/^(?:(?:evet|tamam|doğru)[,. ]+)*(?:evet|tamam|onayla|onaylıyorum|doğru|kaydet|kaydedebilirsin|kaydedelim)$/.test(nk(heard).replace(/[.!?]+$/,''));
          if(isConfirm&&(draft||cancelPending)){
            resetVoiceTurn();
            stopVoiceRecognizer().then(ok=>{
              if(!canListen())return;
              if(!ok){pause('Mikrofon kapanışı doğrulanamadı. Sesli sohbeti tekrar başlat.');return;}
              flow.move('idle');
              reply(cancelPending?'Emin olamadım. Geri alma işlemini onaylıyor musun?':'Emin olamadım. Kaydedeyim mi?');
              subChoose([['Evet',()=>submit('evet')],['Hayır',()=>submit('hayır')]],{free:true});
            });
            return;
          }
          reviewVoiceTurn();return;
        }
        if(e.error==='language-unavailable'){pause('Türkçe dinleme başlatılamadı. Yazılı sohbet açık.');return;}
        if(e.error==='no-speech'){endCycle(true);return;}
        if(e.error==='audio-capture'){if(voiceBuffer||voiceFinal||voicePartial)reviewVoiceTurn();else pause('Mikrofon açılamadı. Mikrofon erişimini kontrol edip tekrar başlat.');return;}
        if(['network','aborted'].includes(e.error)){
          if(voiceBuffer||voiceFinal||voicePartial){reviewVoiceTurn();return;}
          const delay=retryDelay;retryDelay=Math.min(retryDelay*2,8000);
          retryListening('Dinleme bağlantısı yenileniyor…',delay);return;
        }
        pause(e.error==='not-allowed'||e.error==='service-not-allowed'?'Mikrofon izni gerekiyor. Aşil Talk ile yeniden dene.':'Mikrofon kullanılamıyor. Aşil Talk ile yeniden dene.');
      };
      current.onend=()=>endCycle();
      try{current.start();watchdog();}catch(e){
        if(voiceBuffer||voiceFinal||voicePartial){reviewVoiceTurn();return;}
        if(e.name==='InvalidStateError')retryListening('Dinleme yeniden başlatılıyor…',500);
        else if(e.name==='NotAllowedError'||e.name==='SecurityError')pause('Mikrofon izni gerekiyor.');
        else retryListening('Dinleme yeniden başlatılıyor…',2000);
      }
    }
    // Hoparlörden son ses çıkana kadar mikrofon açılmaz: AudioContext çıkış gecikmesi + 150 ms pay (üst sınır 700 ms).
    function echoGuard(m){let lat=0;try{const c=m?._ctx;lat=c?((Number(c.outputLatency)||0)+(Number(c.baseLatency)||0))*1000:0;}catch{}return ASILVoiceFlow.ECHO_GUARD_MS+Math.min(700,Math.max(0,Math.round(lat)))+150;}
    function speak(text,isPreview=false){
      if((!active&&!isPreview)||!canRespond()||!turnValid())return;
      if(micUnsafe||micClosing||recognizer){pause('Mikrofon kapanışı doğrulanamadı. Yazılı sohbet açık.');return;}
      if(!flow.move('speaking'))return;
      if(!m1Modules){flow.move('idle');m1NeedInstall();return;}
      if(!m1Motor){try{m1Motor=asilM1Modules.create(m1Modules);}catch(e){pause('M1 ses motoru başlatılamadı. Yazılı sohbet açık.');return;}}
      const m=m1Motor,current={m1:true},off=[];utterance=current;
      const alive=()=>utterance===current&&m1Motor===m&&canRespond();
      const finish=(played,reason='')=>{
        for(const un of off)try{un()}catch{}
        if(utterance!==current)return;
        clearTimeout(speechTimer);utterance=null;flow.move('idle');window.EonAsil?.talk(false);syncDesk();
        if(!played){m1Drop();pause('M1 sesi oynatılamadı. '+(reason?reason+' ':'')+'Yazılı sohbet açık.');return;}
        if(isPreview)setStatus('idle','M1 ses örneği tamamlandı.');
        else{setStatus('reconnecting','Dinleme hazırlanıyor…');lastHeardAt=Date.now();queueListen(echoGuard(m));}
      };
      current.dispose=()=>{for(const un of off)try{un()}catch{}};
      const sub=(event,fn)=>off.push(m.on(event,p=>{if(alive())fn(p)}));
      sub('yukleniyor',p=>{const msg=p.asama==='baslatma'?'M1 ses modeli başlatılıyor…':(p.onbellekten?'M1 yerel model okunuyor: ':'M1 ses modeli indiriliyor: ')+((p.yuklenen||0)/1000000).toFixed(1)+' MB / yaklaşık 400 MB';setStatus('reconnecting',msg);});
      sub('hazir',()=>{void asilM1Modules.cleanupAfterWarmup();setStatus('reconnecting','M1 hazır, yanıt seslendiriliyor…');});
      sub('basladi',()=>{setStatus('speaking','M1 konuşuyor…');window.EonAsil?.talk(true);});
      sub('kelime',()=>window.EonAsil?.boundary());
      sub('hata',p=>finish(false,String(p.hata?.message||p.hata||'Ses motoru hatası')));
      setStatus('reconnecting','M1 hazırlanıyor…');
      speechTimer=setTimeout(()=>finish(false,'Ses motoru zaman aşımı.'),900000);
      (async()=>{try{await m.kilitAc();if(!alive())return;const result=await m.konus(String(text??''));if(alive())finish(result?.tamamlandi===true);}catch(e){if(alive())finish(false,String(e.message||e));}})();
    }
    function reply(text){if(!canRespond()||!turnValid())return;const spoken=asilPersonalize(text);window.EonAsil?.respond?.(spoken);message(spoken);if(active)speak(spoken);else setStatus('idle','Yazılı sohbet açık.');}
/* Aşil v5: cloud chat only, no finance tools or record access. */
const asilChatHistory=[];let asilChatRequest=null,asilStatusVerified=false,asilLastQuery=null;const asilClaudeContext=new ASIL_CLAUDE_CONTEXT.BaglamYoneticisi();
function asilPrivateChat(t){return !globalThis.ASILPrivacy||globalThis.ASILPrivacy.isPrivate(t);}
function asilClearCloud(){if(asilChatRequest){asilChatRequest.abort();asilChatRequest=null;}asilChatHistory.length=0;}
let asilConsentPending=null;
function asilConsentCancel(){if(asilConsentPending)asilConsentPending(false);}
function asilConsentAsk(){
 const existing=asilConsentState();if(existing!=='unknown')return Promise.resolve(existing==='granted');
 if(!canRespond())return Promise.resolve(false);
 return new Promise(resolve=>{
  const card=document.createElement('dialog');card.className='card';card.id='asil-consent-card';card.setAttribute('aria-label','Doğal sohbet izni');
  card.style.cssText='position:fixed;inset:0;margin:auto;width:min(420px,calc(100vw - 32px));max-width:calc(100vw - 32px);max-height:calc(100dvh - 32px);overflow:auto;padding:18px;border:1px solid var(--line2);border-radius:18px;background:var(--card);color:var(--ink);box-shadow:0 20px 70px #0005;';
  card.innerHTML='<h3 style="margin:0 0 8px;font-size:15px">Doğal sohbeti açalım mı?</h3><div class="sm" style="margin-bottom:8px">Genel sohbet mesajların ve yakın sohbet geçmişin Groq hizmetine gönderilebilir. Finans kayıtların yerelde işlenir. Özel bilgilerini paylaşma. Mikrofon tanıma hizmeti ayrı çalışır.</div><div class="stack"><button type="button" class="btn primary" data-consent="granted">İzin ver ve gönder</button><button type="button" class="btn ghost" data-consent="denied">Yalnızca yerel kullan</button></div><div class="note" style="margin-top:8px">Tercihin bu cihazda saklanır. Ayarlar bölümünden geri alabilirsin.</div>';
  let done=false;
  function finish(value){if(done)return;done=true;asilConsentPending=null;if(card.open)card.close();card.remove();resolve(value);}
  asilConsentPending=finish;
  for(const b of card.querySelectorAll('[data-consent]'))b.addEventListener('click',()=>{
   if(!canRespond()){finish(false);return;}
   // Resolve before broadcasting a same-tab preference update.
   const choice=b.dataset.consent;
   asilConsentPending=null;
   const ok=asilConsentSet(choice);
   if(!ok)toast('İzin kaydedilemedi. Bu oturumda bulut sohbeti kapalı.');
   finish(ok&&choice==='granted');
  });
  card.addEventListener('cancel',e=>{e.preventDefault();finish(false)});card.addEventListener('close',()=>finish(false));root.append(card);try{card.showModal();}catch{finish(false);return;}card.querySelector('button')?.focus({preventScroll:true});
  setStatus('idle','Doğal sohbet izni bekleniyor.');
 });
}
function asilConsentChanged(){
 if(asilConsentState()==='granted'){asilConsentCancel();return;}
 asilConsentCancel();
 if(asilChatRequest){asilClearCloud();busy=false;syncDesk();}
 else asilChatHistory.length=0;
 asilStatusVerified=false;
}
window.addEventListener('asil-consent-change',asilConsentChanged);
/* ASIL_V21_QUOTA_UI */
let asilQuotaUntil=0,asilQuotaReason='',asilQuotaTicker=null;
function asilQuotaInfo(payload,now=Date.now()){
 const source=payload?.source,reason=payload?.reason;
 const names={daily_requests:'Aşil günlük istek sınırına ulaştı.',daily_estimated_units:'Aşil günlük tahmini kullanım sınırına ulaştı.',minute_requests:'Aşil dakikalık istek sınırına ulaştı.',minute_estimated_units:'Aşil dakikalık tahmini kullanım sınırına ulaştı.'};
 const label=source==='groq'?'Groq şu anda sohbet isteklerini sınırlıyor.':source==='redis'?(names[reason]||'Aşil kullanım sınırına ulaştı.'):'Sohbet isteği geçici olarak sınırlandı.';
 const seconds=payload?.retryAfterSeconds;
 const until=typeof seconds==='number'&&Number.isSafeInteger(seconds)&&seconds>0&&seconds<=86400*7?now+seconds*1000:0;
 return {label,until};
}
function asilQuotaPaint(){
 if(!root.isConnected){clearInterval(asilQuotaTicker);asilQuotaTicker=null;return;}
 let el=root.querySelector('[data-asil-quota]');
 if(!el){el=document.createElement('p');el.dataset.asilQuota='';el.className='note';el.style.cssText='margin:4px 0;padding:8px 10px;border:1px solid var(--line2);border-radius:10px;color:var(--ink2);font-size:12px;flex:none';el.setAttribute('role','status');log.before(el);}
 const sec=Math.max(0,Math.ceil((asilQuotaUntil-Date.now())/1000));
 if(sec>0){el.textContent=asilQuotaReason+' Tekrar denemek için '+sec+' sn. Finans komutları açık.';}
 else{el.textContent=asilQuotaUntil?'Sohbet yeniden denenebilir.':'Yenilenme süresi bilinmiyor. Finans komutları açık.';clearInterval(asilQuotaTicker);asilQuotaTicker=null;}
}
function asilQuotaNotice(payload){
 const q=asilQuotaInfo(payload);asilQuotaUntil=q.until;asilQuotaReason=q.label;
 clearInterval(asilQuotaTicker);asilQuotaTicker=null;asilQuotaPaint();
 if(q.until)asilQuotaTicker=setInterval(asilQuotaPaint,1000);
 return q.label+(q.until?' Bekleme süresi ekranda.':' Yenilenme süresi henüz bilinmiyor.')+' Finans işlemleri çalışmaya devam ediyor.';
}
// v23.8: Ses tanıma cümleyi böldüğünde kalan parça ("için bir gider", "ve yarın") Groq kotasını harcamasın.
const ASIL_FRAG_START=new Set(['için','ile','gibi','kadar','diye','olarak','ve','veya','ki']),ASIL_FRAG_END=new Set(['için','ve','ile','veya','diye','gibi','kadar','olarak','ama','fakat']);
function asilVoiceFragment(text){const w=String(text||'').toLocaleLowerCase('tr-TR').replace(/[^a-zçğıöşü0-9\s]/g,' ').trim().split(/\s+/).filter(Boolean);if(w.length<2||w.length>4)return false;if(w[w.length-1]==='kadar'&&/^(ne|bu|şu|o)$/.test(w[w.length-2]))return false;return ASIL_FRAG_START.has(w[0])||ASIL_FRAG_END.has(w[w.length-1]);}
async function asilNaturalChat(text,fallback){
  const local=fallback||'Baba, şu an doğal sohbet bağlantısı kapalı. Finans işlemlerine devam edebiliriz.';
  if(!canRespond())return;
  if(FINANCE_APK){reply(fallback||'Bu sürümde genel sohbet kapalı. Burada finans kayıtlarına yardımcı olabilirim.');return;}
  // A draft or personal/financial-looking turn never goes to Groq.
  if(draft||cancelPending||asilPrivateChat(text)){asilChatHistory.length=0;reply(fallback||'Baba, bu konuyu dış sohbet servisine göndermiyorum. Finans işlemlerini burada yapabiliriz.');return;}
  if(asilVoiceFragment(text)){reply('Baba, cümlen yarım kaldı galiba. Tekrar söyler misin?');return;}
  if(!/^https?:$/.test(location.protocol)||(!window.isSecureContext&&location.hostname!=='localhost'&&location.hostname!=='127.0.0.1')){reply(local);return;}
  if(asilQuotaUntil>Date.now()){asilQuotaPaint();reply('Baba, sohbet sınırı henüz yenilenmedi. Finans işlemleri açık.');return;}
  if(!await asilConsentAsk()||asilConsentState()!=='granted'){if(canRespond())reply(fallback||'Doğal sohbet kapalı. Ayarlar bölümünden izin verebilirsin. Finans işlemleri açık.');return;}
  if(!canRespond()||!turnValid())return;
  busy=true;const ctl=new AbortController();asilChatRequest=ctl;
  const timer=setTimeout(()=>ctl.abort(),23000);
  const current=()=>asilChatRequest===ctl&&canRespond()&&turnValid()&&asilConsentState()==='granted';
  try{
    // Availability check does not contain any conversation or account data.
    if(!asilStatusVerified){const st=await fetch('/api/asil-chat/status',{cache:'no-store',credentials:'same-origin',signal:ctl.signal});if(!st.ok||!(await st.json()).enabled){if(current())reply(local);return;}asilStatusVerified=true;}
    if(!current())return;
    if(!current())return;
    if(asilChatHistory.some(m=>asilPrivateChat(m.content)))asilChatHistory.length=0;
    const history=asilChatHistory.slice(-12);while(new TextEncoder().encode(JSON.stringify({text,history})).length>6500&&history.length)history.splice(0,2);
    if(!current())return;
    const response=await fetch('/api/asil-chat',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,history,preferences:asilCloudStyle()}),signal:ctl.signal});
    if(!current())return;
    if(response.status===429){let quotaPayload={};try{quotaPayload=await response.json();}catch{}if(current())reply(asilQuotaNotice(quotaPayload));return;}
    if(response.status===401){asilStatusVerified=false;reply('Baba, sohbet girişini yenilemek gerekiyor. Bağlantı kontrol sayfasını açıp tekrar giriş yap.');return;}if(response.status===400){reply('Baba, bu mesajı dış sohbet servisine gönderemiyorum. Özel veya finans bilgilerini burada tutalım.');return;}if(response.status===503){reply('Baba, sohbet bağlantısında geçici sorun var. Biraz sonra tekrar deneyebiliriz.');return;}if(!response.ok)throw Error('cloud');
    const payload=await response.json();if(!current())return;
    if(typeof payload.reply!=='string'||!payload.reply.trim())throw Error('empty');
    clearInterval(asilQuotaTicker);asilQuotaTicker=null;asilQuotaUntil=0;root.querySelector('[data-asil-quota]')?.remove();
    const answer=payload.reply.trim().slice(0,900);
    if(!asilPrivateChat(answer)){asilChatHistory.push({role:'user',content:text},{role:'assistant',content:answer});if(asilChatHistory.length>12)asilChatHistory.splice(0,asilChatHistory.length-12);}else asilChatHistory.length=0;
    window.EonAsil?.reaction?.(/(?:teşekkür|harika|bravo|tebrik|sevindim)/iu.test(answer)?'warm':/(?:üzgün|zor olmuş|üzüldüm)/iu.test(answer)?'calm':'normal');reply(answer); // Speech only.
  }catch(e){if(current())reply(local);}
  finally{clearTimeout(timer);if(asilChatRequest===ctl){asilChatRequest=null;busy=false;if(canListen()&&!utterance)queueListen();}}
}

    async function submit(text,fromVoice=false,confidence=1){
      if(submitting||busy||utterance||!text.trim()||!canRespond())return;
      if(fromVoice&&!flow.accept(text)){resetVoiceTurn();if(recognizer)flow.move('listening');else{flow.move('idle');queueListen(ASILVoiceFlow.ECHO_GUARD_MS);}return;}
      const released=stopAudio();submitEpoch=flow.generation();flow.move('sending');
      submitting=true;deskTask=true;syncDesk();send.disabled=true;if(start)start.disabled=!active;if(preview)preview.disabled=true;
      setStatus('thinking','Aşil düşünüyor…');
      try{
        const ok=await released;
        if(!turnValid()||!canRespond())return;
        if(!ok){pause('Mikrofon kapanışı doğrulanamadı. Metni kontrol edip gönder.');input.value=text;return;}
        await submitCore(text,{confidence:fromVoice?confidence:1});
      }catch(e){if(canRespond()&&turnValid())reply('Bu işlemi tamamlayamadım. Kayıt durumunu kontrol edip tekrar deneyelim.');}
      finally{
        submitting=false;if(flow.phase()==='sending')flow.move('idle');syncDesk();send.disabled=false;if(start)start.disabled=m1Checking;if(preview)preview.disabled=active||m1Checking;
        if(!active&&canRespond()&&!utterance)setStatus('idle','Yazılı sohbet açık. Mikrofon kapalı.');
        if(canListen()&&!utterance)queueListen(ASILVoiceFlow.ECHO_GUARD_MS);
      }
    }
    let subPending=null,subContext=null,subButtons=null,lowConfPending=null;
    const ASIL_LOW_CONF=0.6; // Vosk ortalama kelime güveni; cihazda ayarlanabilir
    const clearSubButtons=()=>{subButtons?.remove();subButtons=null;};
    const subEntry=(kind,area=null)=>S.bills.filter(b=>(b.area==='ev'||b.area==='ofis')&&(!area||b.area===area)&&(utilType(b)===kind||kind==='telefon'&&/telefon/.test(nk(b.name))));
    const SUB_DAY={elektrik:15,su:15,dogalgaz:20,internet:10,telefon:10};
    const SUB_OFFICE={dogalgaz:'Ofis doğalgazı',elektrik:'Ofis elektriği',su:'Ofis suyu',internet:'İnternet ve telefon',telefon:'Ofis telefonu'};
    let subAsked=0;
    const subStamp=b=>JSON.stringify(b);
    const subAreaName=a=>a==='ev'?'Ev':'Ofis';
    function subChoose(options,{free=false}={}){
      clearSubButtons();
      const box=document.createElement('div');box.className='chips';box.setAttribute('aria-label','Abonelik seçimi');
      for(const [label,fn] of options){
        const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=label;
        b.addEventListener('click',()=>{if(subButtons!==box||!canRespond()||submitting||busy||!free&&(draft||cancelPending))return;if(utterance){if(free)stopAudio();else pause('Seçim yapıldı; yazılı mod açık.');}clearSubButtons();fn();},{once:true});
        box.append(b);
      }
      log.append(box);subButtons=box;log.scrollTop=log.scrollHeight;
    }
    function subTarget(req,b){
      subPending=null;
      const snapshot=b?subStamp(b):null;
      if(req.mode==='save'){
        const utility=ASILSubscriptions.labels[req.kind];
        const bill=b||{id:uid(),area:req.area,kind:'i',cat:req.area==='ofis'?'Faturalar':utility,name:req.area==='ofis'?SUB_OFFICE[req.kind]:utility,amount:0,day:SUB_DAY[req.kind]||15,since:TODAY,paid:{}};
        if(active||utterance)pause('Numarayı cihazdaki forma yazabilirsin.');
        message(subAreaName(bill.area)+' · '+bill.name+' için yerel formu açtım. Onay vermeden hiçbir kayıt oluşmaz.');
        subForm(bill,!b,(number,provider)=>{
          if(!financeRefresh()){toast('Kayıtlar okunamadı. Hiçbir değişiklik yapılmadı.');return false;}
          const rows=subEntry(req.kind,bill.area);
          if(b?!rows.some(row=>row.id===b.id&&subStamp(row)===snapshot):rows.length!==0){
            toast('Abonelik değişti. Güvenlik için Aşil’den işlemi tekrar aç.');return false;
          }
          if(subEntry(req.kind).some(row=>row.id!==bill.id&&normalizeSubscriberNo(row.subNo)===number&&(!row.provider||!provider||nk(row.provider)===nk(provider)))){
            toast('Bu numara başka bir aboneliğe bağlı. Kayıt yapılmadı.');return false;
          }
          return true;
        });
        return;
      }
      if(!b){subContext=null;reply('Bu abonelik için yerel kayıt yok; tutar tahmin etmiyorum.');return;}
      const period=req.ym;
      const ctx={mode:'query',kind:req.kind,area:b.area,metric:req.metric,id:b.id,ym:period};
      subContext=ctx;
      const title=subAreaName(b.area)+' · '+ASILSubscriptions.labels[req.kind]+' · '+ymLabel(period)+'. ';
      const paid=ASILSubscriptions.paid(S,b,period), recorded=ASILSubscriptions.recordedBill(S,b,period);
      if(!paid){reply(title+'Ödeme kayıtlarında doğrulama sorunu var. Tutar söylemiyorum.');return;}
      const paidText=paid.count?'Ay içinde kayda geçen ödeme: '+TL2.format(paid.cents/100)+'.':'Bu ayda kayda geçmiş ödeme görünmüyor.';
      const billedText=recorded?'Bu fatura dönemine bağlı kayıt: '+TL2.format(recorded.cents/100)+'. Bu, kaydedilen ödeme tutarı; kurumdan gelen ayrı fatura tutarı değil.':'Bu dönem için ayrı bir fatura tutarı kaydedilmemiş.';
      reply(title+(req.metric==='paid'?paidText: billedText+' '+paidText));
    }
    function runSub(req){
      clearSubButtons();subPending=null;
      if(req.mode==='private'){reply('Abone numarasını sesli okumuyorum ve sohbette paylaşmıyorum. Abonelikler panelinde görebilirsin. Değiştirmek için örneğin “Doğalgaz abone numarasını kaydet” de.');return;}
      if(req.mode==='decline'){reply('Tamam, kaydetmiyorum. Hiçbir değişiklik yapmadım.');return;}
      if(req.mode==='remove'){reply('Abone numarasını Aşil üzerinden silmiyorum. Abonelikler panelinde kaydı açıp “Numarayı sil”e dokunabilirsin.');return;}
      if(req.mode==='which'||req.mode==='clarify'){subAsked=0;reply('Hangi abonelik? Doğalgaz, elektrik, su, internet ya da telefon. Aşağıdan da seçebilirsin.');subPending={mode:'save',awaitKind:true};subChoose(Object.entries(ASILSubscriptions.labels).map(([kind,label])=>[label,()=>runSub({mode:'save',kind})]).concat([['Vazgeç',()=>{subPending=null;reply('Tamam, vazgeçtim. Hiçbir kayıt değişmedi.');}]]));return;}
      if(req.mode==='period'){reply('Bu etapta bu ay veya geçen ayı sorgulayabiliyorum. Örneğin “Geçen ay doğalgaza ne kadar ödedim?” de.');return;}
      if(!financeRefresh()){reply('Yerel finans kayıtlarını okuyamadım. Hiçbir kayıt değişmedi.');return;}
      if(req.mode==='query'){
        const base=ymOf(iso(new Date()));
        req.ym=req.period==='previous'?shiftYm(base,-1):req.period==='relative'?shiftYm(req.ym||base,-1):base;
      }
      if(req.follow){
        const b=subEntry(req.kind,req.area).find(x=>x.id===req.id);
        if(!b){subContext=null;reply('Önceki abonelik artık seçili değil. Aboneliği yeniden belirt.');return;}
        subTarget(req,b);return;
      }
      let choices=subEntry(req.kind,req.area==='both'?null:req.area);
      if(req.area==='both'||!req.area&&req.mode==='save'){
        const state={...req,area:null};subPending=state;subAsked=0;
        reply(ASILSubscriptions.labels[req.kind]+' aboneliği ev için mi, ofis için mi?');
        subChoose([['Ev',()=>runSub({...state,area:'ev'})],['Ofis',()=>runSub({...state,area:'ofis'})],['Vazgeç',()=>{subPending=null;reply('Tamam, vazgeçtim. Hiçbir kayıt değişmedi.');}]]);
        return;
      }
      if(choices.length>1){
        subPending=req.area?null:req;
        reply('Birden fazla '+ASILSubscriptions.labels[req.kind]+' aboneliği var. Doğru kaydı aşağıdan seç.');
        subChoose(choices.slice(0,15).map(b=>{
          const stamp=subStamp(b);
          return [subAreaName(b.area)+' · '+b.name+(b.provider?' · '+b.provider:''),()=>{
            if(!financeRefresh()){reply('Kayıtları doğrulayamadım.');return;}
            const live=subEntry(req.kind,b.area).find(x=>x.id===b.id&&subStamp(x)===stamp);
            if(!live){reply('Abonelik değişti. Güvenlik için komutu yeniden ver.');return;}
            subTarget(req,live);
          }];
        }));
        return;
      }
      subTarget(req,choices[0]||null);
    }
    async function submitCore(text,{confidence=1,trusted=false}={}){
      if(busy||!text.trim()||!canRespond()||!turnValid())return;
      if(text.trim().length>300){reply('Mesaj çok uzun. Güvenlik için daha kısa bir mesaj gönder; hiçbir kayıt oluşturmadım.');return;}
      const clean=text.trim();
      const command=nk(clean).replace(/[.!?]+$/,'');
      const secretClass=globalThis.ASILPrivacy?.classify(clean)==='secret';
      const keepPrivate=window.ASILSubscriptions?.intent(clean)?.secret||(secretClass&&/\d/u.test(clean));
      message(keepPrivate?'[Özel bilgi gizlendi]':clean,true);window.EonAsil?.reactToUser?.(keepPrivate?'':clean);
      if(asilPrivateChat(clean)||draft||cancelPending)asilChatHistory.length=0;
      window.EonAsil?.phase('thinking');
      const invokedName=nk(name);
      const named=invokedName&&(command.startsWith(invokedName+' ')||command.startsWith(invokedName+','));
      const stopCommand=named?command.slice(invokedName.length).replace(/^[,\s]+/,''):command;
      if(/^(?:lütfen\s+)?(?:sonlandır|(?:sesli )?(?:sohbeti|sohbetimizi|konuşmayı|konuşmamızı|oturumu|dinlemeyi) (?:bitir|kapat|durdur|sonlandır|kapatır mısın|bitirelim|kapatalım))(?:[,\s]+(?:lütfen|oğlum))?$/.test(stopCommand)){stopVoiceChat?.();stopVoiceChat=null;return}
      const action=stopCommand.replace(/^(?:(?:şey|bu arada|lütfen)[,\s]+)+/,'').replace(/[,\s]+lütfen$/,'');
      if(lowConfPending){
        const pending=lowConfPending;lowConfPending=null;clearSubButtons();
        if(/^(?:evet|evet doğru|doğru|aynen|tamam|evet öyle)$/.test(action))return submitCore(pending,{trusted:true});
        if(/^(?:hayır|yanlış|hayır yanlış|değil)$/.test(action)){reply('Tamam, tekrar söyler misin?');return;}
      }
      // Düşük güvenli ses tanıması komut olarak çalışmaz; önce kullanıcıya doğrulatılır.
      if(!trusted&&confidence<ASIL_LOW_CONF&&!/^(?:evet|hayır|tamam|iptal|vazgeç|doğru)$/.test(action)){
        if(/\d/u.test(clean)||secretClass){reply('Seni tam duyamadım. Tekrar söyler misin?');return;} // numara/özel bilgi tekrar edilmez
        lowConfPending=clean;
        reply('Seni tam duyamadım. “'+clean+'” mi dedin?');
        subChoose([['Evet, doğru',()=>{const p=lowConfPending;lowConfPending=null;if(p)submit(p);}],['Hayır',()=>{lowConfPending=null;reply('Tamam, tekrar söyler misin?');}]],{free:true});
        return;
      }
      const freshApproval=approvalAt>0&&Date.now()-approvalAt<=approvalTTL;approvalAt=0;
      if(FINANCE_APK&&window.ASILSubscriptions){
        const ans=subPending?ASILSubscriptions.followUp(action):null;
        if(ans?.cancel){clearSubButtons();subPending=null;subAsked=0;reply('Tamam, vazgeçtim. Hiçbir kayıt değişmedi.');return;}
        const req=subPending?.awaitKind&&ans.kind?{mode:'save',kind:ans.kind}:subPending&&!subPending.awaitKind&&ans.area?{...subPending,area:ans.area}:ASILSubscriptions.intent(action,subContext);
        if(!req&&subPending&&subAsked<2&&!draft&&!cancelPending){
          // Anlaşılmayan takip cevabı bekleyen soruyu silmez; soru kısaca yinelenir.
          subAsked++;
          reply(subPending.awaitKind?'Anlayamadım. Doğalgaz, elektrik, su, internet ya da telefon de; istersen “vazgeç” de.':'Anlayamadım. “Ev” ya da “Ofis” de; istersen “vazgeç” de.');
          return;
        }
        if(req){
          asilChatHistory.length=0;
          if(!req.follow)subContext=null;
          if(draft||cancelPending){
            clearSubButtons();subPending=null;
            reply('Açık bir finans taslağın var. Abonelik işleminden önce onu tamamla ya da iptal et.');return;
          }
          runSub(req);return;
        }
        clearSubButtons();subPending=null;subContext=null;
      }
      if(draft||cancelPending||/(?:^|\s)(?:ekle|kaydet|sil|iptal et|geri al|duzelt|degistir|onayla|odedim)(?=$|[^a-z])/.test(asilFold(action)))asilClaudeContext.sifirla();
      const preference=asilPersonalCommand(clean,!!draft||!!cancelPending);if(preference){asilChatHistory.length=0;reply(preference);return;}
      if(!globalThis.ASILPrivacy||globalThis.ASILPrivacy.classify(clean)==='secret'){asilChatHistory.length=0;reply('Bu mesaj özel bilgi içerebilir. Dış sohbet servisine göndermiyorum ve hiçbir kayıt oluşturmadım.');return;}
      if(/^(?:hadi (?:iş yapalım|işe koyulalım|başlayalım)|işe başlayalım)$/.test(action)){window.EonAsil?.serious(true);reply('Hazırım baba, işe koyulalım.');return;}
      if(/^(?:rahatla|dinlen)$/.test(action)){window.EonAsil?.serious(false);reply('Tamam baba.');return;}
      const response=action.match(/^(.*?)[,.!\s]+bir de\s+(.+)$/);
      const answer=response?.[1]||action;
      const confirm=/^(?:evet|tamam|onayla|onaylıyorum|doğru)$/.test(answer);
      const confirmSave=confirm||/^(?:(?:evet|tamam|doğru)[,.\s]+)*(?:bunu\s+)?(?:kaydet|kaydedebilirsin|kaydedelim)$/.test(answer);
      const confirmCancel=confirm||/^(?:(?:evet|tamam|doğru)[,.\s]+)+(?:bunu\s+)?(?:iptal et|iptal edebilirsin|iptal edelim|geri al|sil)$/.test(answer);
      const cancelDraft=/^(?:taslağı (?:iptal et|iptal edelim|iptal eder misin)|(?:bunu )?kaydetme)$/.test(action);
      const cancel=/^(?:(?:(?:bu )?(?:kaydı|işlemi)|bunu)\s+)?(?:iptal(?: et| edelim| eder misin)?|vazgeç|vazgeçtim)$/.test(action);
      const cancelSaved=/^(?:geri al|(?:son|en son|az önce)(?: (?:eklediğim|eklediğin|girdiğim|girdiğin|kaydettiğim|kaydettiğin|sesli))? (?:kaydı|işlemi|girişi|veriyi) (?:iptal et|iptal edelim|iptal eder misin|sil|siler misin|geri al|geri alır mısın))$/.test(action);
      if(cancelPending&&confirmCancel&&freshApproval){cancelPending=null;reply('Kaydedilmiş işlemi geri almak için ilgili menüyü kullan. Hiçbir kaydı silmedim.');return;}
      if(false){
        const saved=cancelPending;
        cancelPending=null;
        busy=true;
        try{
          const removed=await removeVoiceRecord(saved);
          if(removed){
            lastSaved=null;
            delete prefs.lastVoiceRecord;
            ls.set('denge.prefs',prefs);
          }
          render();
          if(sheetActive(root)){
            if(removed&&response?.[2]&&voiceIntent(response[2])){
              draft=voiceDraft(response[2],null);
              const q=voiceDraftQuestion(draft);approvalAt=q?0:Date.now();reply('Son sesli kayıt iptal edildi. '+(q||voiceDraftSummary(draft)));
            }else reply(removed?'Son sesli kayıt iptal edildi.':'Bu kayıt değişti. Hareketler bölümünden kontrol edebilirsin.');
          }
        }catch(e){if(sheetActive(root))reply('Kayıt geri alınamadı. Tekrar söyleyebilirsin.')}
        finally{busy=false;if(active&&!utterance)queueListen()}
        return;
      }
      if(cancelPending){
        cancelPending=null;
        if(cancel||cancelDraft||/^hayır(?:$|[,\s])/.test(action)||/(?:iptal etme|silme|geri alma)/.test(action)){reply('Kayıt olduğu gibi duruyor.');return}
      }
      if(cancelDraft||cancel&&draft){draft=null;reply('Taslak iptal edildi baba.');return}
      if(cancelSaved||cancel){reply('Kayıt silme veya kaydedilmiş işlemi geri alma için Hareketler ya da Takvim bölümünü kullan. Aşil üzerinden kayıt silmiyorum.');return;}
      if(false){
        const record=cancellableVoiceRecord(lastSaved);
        if(!record){reply('İptal edilebilecek son sesli kayıt yok.');return}
        cancelPending=lastSaved;approvalAt=Date.now();
        reply(`${reportDate(record.date)}, ${record.area==='ev'?'Ev':'Ofis'}, ${record.cat}, ${TL2.format(record.amount)}. Bu kaydı iptal edeyim mi?`);
        return;
      }
      if(confirmSave&&(draft||!confirm)){
        if(!draft){reply('Önce eklemek istediğin kaydı söyle baba.');return}if(!freshApproval||voiceDraftQuestion(draft)){askDraft();return}
        busy=true;
        try{
          const ready=await window.EonAsil?.work();
          if(ready===false||!canRespond()||!turnValid()){if(sheetActive(root))window.EonAsil?.result(false);if(canRespond())reply('İşlem durdu. Yeniden kaydet diyebilirsin.');return;}
          lastSaved=await writeVoiceRecord(draft);
          if(sheetActive(root))window.EonAsil?.result(true);
          const destination=lastSaved.kind==='plan'?'Takvim’e':'Hareketler’e';
          const area=draft.area==='ev'?'Ev':'Ofis';
          const confirmation=`Kaydedildi. ${destination} ${area} · ${draft.cat} · ${TL2.format(draft.amount)} eklendi.`;
          prefs.lastVoiceRecord=lastSaved;
          ls.set('denge.prefs',prefs);
          draft=null;
          render();
          if(!sheetActive(root))return;
          if(response?.[2]&&voiceIntent(response[2])){
            draft=voiceDraft(response[2],null);
            const q=voiceDraftQuestion(draft);approvalAt=q?0:Date.now();reply(confirmation+' '+(q||voiceDraftSummary(draft)));
          }else reply(confirmation);
        }catch(e){if(sheetActive(root)){window.EonAsil?.result(false);reply('Kayıt kaydedilemedi. Yeniden kaydet diyebilirsin.')}}
        finally{busy=false;if(active&&!utterance)queueListen()}
        return;
      }
      if(command==='hayır'&&draft){reply('Neyi değiştireyim?');return}
      const newName=requestedVoiceName(action);
      if(newName!==null){reply('Ben Aşil olarak kalayım baba.');return;}
      if((draft||asilFinancePrivate(clean))&&asilAmbiguousWrite(action)){reply('Birden fazla tutar veya işlem algıladım. Güvenlik için tek tek ilerleyelim; hiçbir kayıt oluşturmadım.');return;}
      const manager=asilManagerCommand(action,!!draft||!!cancelPending);if(manager){reply(manager);return;}
      const prior=asilClaudePrior(asilClaudeContext);
      const ft=asilFold(action).replace(/[.!?]+$/,'').trim();
      const followup=!!prior&&/^(?:(?:peki|ya)\s+)?(?:(?:bu|gecen|onceki|bir onceki|ondan onceki) (?:ay|yil|hafta)|bugun|dun|ev(?:de|deki)?|ofis(?:te|teki)?|tum(?:u|unde)|ikisinde|gecen yil(?:in)? ayni (?:ay|donem)(?:iyla|i ile|la|le)?|gecen ay(?:la| ile)|(?:bir )?onceki ay(?:la| ile))(?:\s+(?:ne kadar|ne durumda|nasil|peki|da|de|karsilastir|kiyasla))?$/.test(ft);
      const localRoute=asilFinancePrivate(clean)||followup||!!draft||!!cancelPending;
      const explicitWrite=localRoute&&voiceIntent(action)&&!asilLocalQuery(action)&&/(?:^|[^a-z])(?:harcadim|harcadik|odedim|odedik|ekle|kaydet|yaz|gir|tahsil ettim|aldim|geldi|odeyecegim)(?=$|[^a-z])/.test(ft);
      if(explicitWrite)asilClaudeContext.sifirla();
      const intent=(!draft&&!cancelPending&&localRoute&&!explicitWrite)?(asilClaudeRoute(action,asilClaudeContext)||asilParseIntent(action,prior)):null;
      if(intent){
        asilChatHistory.length=0;
        if(intent.niyet==='netlestirme'){reply(intent.konusma);return;}
        if(intent.niyet==='karsilastirma'){const result=asilClaudeCompare(intent);if(!result.ok)asilClaudeContext.sifirla();reply(result.konusma);return;}
        const result=asilExecuteIntent(intent);asilLastQuery=result.ok?intent.sorgu:null;
        if(result.ok)asilClaudeRemember(asilClaudeContext,intent.sorgu);else asilClaudeContext.sifirla();
        reply(result.konusma);return;
      }
      asilLastQuery=null;asilClaudeContext.sifirla();
      const normalizedQuery=asilLocalQuery(action)?asilReadWords(action):action;
      const pendingAnswer=localRoute&&!explicitWrite?asilPendingAnswer(action):"";
      if(pendingAnswer){reply(pendingAnswer);return;}
      const readQuery=asilLocalQuery(action)?normalizedQuery.replace(/\bne durumda\b/g,'ne kadar').replace(/\blistele\b/g,'göster'):action;
      const summary=localRoute&&!explicitWrite?(asilComplexRead(readQuery)||asilReadFinance(readQuery)):"";
      if(summary){reply(summary);return;}
      const appHelp=/(?:eon|uygulamayi|sistemi|uygulama ozellik|sistem ozellik|ne yapabilirsin|neler yapabilirsin|hangi ekran|hangi sayfa|hangi bolum|genel ekran|ana ekran|ornek veri|demo veri|veri butunlugu|sistem denetimi|kayit denetimi|yerel kayit|groq|gizlilik|veriler(?:im)? nerede|nerede saklan|yedek dosya|json yedek|csv disa aktar|fis cek|abonelikleri|danismanlari|hareketleri|ayarlari)/.test(ft);
      const knowledge=!explicitWrite&&(localRoute||appHelp)?asilSystemAnswer(normalizedQuery,!draft&&!cancelPending):"";
      if(knowledge){reply(knowledge);return;}
      const conversation=voiceSmallTalk(action,name);
      if(!(localRoute&&voiceIntent(action))&&!(draft&&voiceDraftContinuation(action))){if(localRoute){reply('Bu soru EON Finance ile ilgili. Yerel kayıtları kullanmam gerekiyor; bu ifadeye uygun sorguyu henüz güvenle çalıştıramıyorum. Ödeme, tahsilat, gelir, gider veya rapor için hangi dönemi öğrenmek istiyorsun?');return;}if(/^(?:(?:peki|ya)\s+)?(?:(?:bu|gecen|onceki|bir onceki) (?:ay|hafta|yil)(?:ki)?|bugun|dun)(?:\s+(?:ne kadar|ne oldu|nasil|kac))?$/.test(ft)){reply('Hangi kalemi soruyorsun? Örneğin “Geçen ay doğalgaz ne kadar?” ya da “Geçen ay market harcaması ne kadar?” diyebilirsin.');return;}await asilNaturalChat(clean,conversation);return;}
      asilChatHistory.length=0;
      if(/\bbir de\b|(?:^|[^\p{L}])ve\s+(?:\d|ev|ofis|market|benzin|fatura)/u.test(action)&&!response?.[1]?.match(/^(?:tamam|evet|kaydet)$/)){reply('Karışıklık olmasın baba, işlemleri tek tek söyle.');return;}
      const corrections=!!draft&&(/değil|yerine|düzelt|(?:^|[^\p{L}])tutar|kategori|tarih/u.test(action)||!voiceIntent(action)||!!voiceDraftQuestion(draft)&&!/(?:ekle|kaydet|yaz|gir)(?=$|[^\p{L}])/u.test(action));
      draft=voiceDraft(action,corrections?draft:null);
      askDraft();
    }
    window.EonAsil?.dock?.(root);window.EonAsil?.session(true);message(greeting());setStatus("idle","Yazılı sohbet açık. Mikrofon kapalı.");
    start?.addEventListener('click',()=>{
      if(active){pause('Yazılı sohbet açık. Mikrofon kapalı.');return}
      if(m1Checking||submitting||micClosing||micUnsafe)return;
      if(!m1Modules){m1AutoSetup();return;}
      stopAudio();
      voiceUI=null;
      if(dict?.active())dict.stop().catch(()=>{});
      active=true;retryDelay=500;lastHeardAt=Date.now();window.EonAsil?.session(true);syncDesk();
      preview.disabled=true;
      start.setAttribute('aria-pressed','true');
      start.lastElementChild.textContent='Yazılı sohbete dön';
      speak(draft?(voiceDraftQuestion(draft)||voiceDraftSummary(draft)):greeting());
    });
    input.addEventListener('focus',()=>{if(active&&!submitting&&!busy)pause('Yazılı sohbet açık. Mikrofon kapalı.');});
    $('.voice-compose',root).addEventListener('submit',e=>{e.preventDefault();if(!input.value.trim()||busy||submitting||!canRespond())return;if(active)pause('Yazılı sohbet açık. Mikrofon kapalı.');const text=input.value;input.value='';submit(text)});
    $('#voice-dictation',root)?.addEventListener('click',voiceDictationForm);
    if(!hasVoice)setStatus('idle','Yazılı finans sohbeti açık. Sesli giriş için cihaz içi Türkçe tanıma gerekir.');
  });
}
function toggleAsilTalk(){
  if(!backupReady||document.querySelector('.app-intro'))return;
  if(asilVoiceRoot){stopVoiceChat?.();stopVoiceChat=null;return;}
  voiceForm();
}
$('#eon-asil').addEventListener('click',toggleAsilTalk);
function syncAsilTalk(){const active=$('#eon-asil').getAttribute('aria-pressed')==='true';document.querySelectorAll('[data-act="asilTalk"]').forEach(b=>{b.setAttribute('aria-pressed',String(active));b.setAttribute('aria-label',active?'Aşil Talk — sohbeti kapat':'Aşil Talk — sohbeti aç')});}
new MutationObserver(syncAsilTalk).observe($('#eon-asil'),{attributes:true,attributeFilter:['aria-pressed']});

function voiceDictationForm(){
  openSheet(`<div class="wz-head"><span></span><b class="sm muted">Sesle kayıt</b><button type="button" data-close aria-label="Kapat">${IC.x}</button></div>
    <h2 id="sheetTitle" class="q">Söyle, ben doldurayım</h2>
    ${dict?`<button type="button" class="micbtn" id="micBtn" aria-label="Konuşmaya başla"><span class="rings"></span>${MIC}</button><p class="miclbl" id="micLbl">Dokun ve konuş</p>`:''}
    <div class="vbox"><textarea id="vText" rows="2" placeholder="${dict?'Söylediklerin burada görünür':'Buraya dokun, klavyendeki mikrofonla konuş'}"></textarea><div class="vpart" id="vPart"></div></div>
    ${dict?'':`<p class="note">Telefonda klavyenin üstündeki ${MIC.replace('<svg','<svg width="14" height="14" style="vertical-align:-2px"')} mikrofona dokunup konuşabilirsin.</p>`}
    <p class="note">Gerçek gelir veya giderin kategorisini ve tutarını söyle ya da yaz.</p>
    <p class="err" id="vErr"></p>
    <button type="button" class="btn primary wide" id="vGo" style="margin-top:6px">${I.check}Anla ve doldur</button>`,root=>{
    const ta=$('#vText',root);voiceUI={root,ta};
    const go=async()=>{const txt=ta.value.trim();if(!txt){$('#vErr',root).textContent='Bir şey söyle ya da yaz.';return}
      const b=$('#vGo',root);b.classList.add('busy');b.disabled=true;b.lastChild.textContent=' Anlaşılıyor…';
      if(dict&&dict.active())try{await dict.stop()}catch(e){}
      const r=await smartParse(txt);voiceUI=null;closeSheet();
      setTimeout(()=>{txForm(null,{type:r.type,area:r.area||(st.area==='all'?'ev':st.area),cat:r.cat||'',amount:r.amount||0,date:r.date,note:r.note});if(!r.amount||!r.cat)toast(!r.amount?'Tutarı anlayamadım, seçer misin?':'Kategoriyi seç, gerisi hazır')},400)};
    root.addEventListener('click',e=>{
      if(e.target.closest('#vGo')){go();return}
      if(e.target.closest('#micBtn')){if(dict.active()){dict.stop().catch(()=>{});return}
        dict.start({language:'tr'}).catch(er=>{const m={not_granted:'Mikrofon izni verilmedi. Klavyeyle yazabilirsin.',unavailable:'Sesle giriş bu cihazda kullanılamıyor.',rate_limited:'Mikrofon meşgul, biraz sonra dene.'}[er&&er.code];if(m)$('#vErr',root).textContent=m;if(er&&(er.code==='unavailable'||er.code==='not_granted'))$('#micBtn',root).hidden=true})}});
    ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();go()}});
    voiceUI.go=go;
    if(!dict)setTimeout(()=>ta.focus(),450);
  });
}
use('dictation').then(d=>{if(!d)return;dict=d;
  d.onPartial(({text})=>{if(voiceUI)$('#vPart',voiceUI.root).textContent=text});
  d.onFinal(({text})=>{if(!voiceUI)return;const ta=voiceUI.ta;ta.value=(ta.value?ta.value+text:text.trimStart());$('#vPart',voiceUI.root).textContent=''});
  d.onState(({state,reason})=>{if(!voiceUI)return;const b=$('#micBtn',voiceUI.root),l=$('#micLbl',voiceUI.root);if(!b)return;
    b.classList.toggle('on',state==='listening'||state==='starting');l.textContent=state==='listening'?'Dinliyorum… bitince tekrar dokun':state==='starting'?'Hazırlanıyor…':state==='finishing'?'Son kelimeler alınıyor…':'Dokun ve konuş';
    if(state==='idle'&&(reason==='stopped'||reason==='viewer_stopped')&&voiceUI.ta.value.trim())voiceUI.go()})});

/* ---------- PWA / bağımsız çalışma (Claude dışında) ---------- */
function webSpeech(){const SR=FINANCE_APK?window.EonFinanceRecognition:(window.SpeechRecognition||window.webkitSpeechRecognition);if(!SR)return null;
  let rec=null,on=false,lastPart='';const H={p:[],f:[],s:[]};const emit=(k,v)=>H[k].forEach(f=>f(v));
  return{start(){return new Promise((res,rej)=>{try{rec=new SR();rec.lang='tr-TR';rec.interimResults=true;rec.continuous=false;
      rec.onstart=()=>{on=true;emit('s',{state:'listening'});res()};
      rec.onresult=e=>{let fin='',part='';for(let i=e.resultIndex;i<e.results.length;i++){const t=e.results[i][0].transcript;if(e.results[i].isFinal)fin+=t;else part+=t}lastPart=fin?'':part;emit('p',{text:part});if(fin)emit('f',{text:' '+fin.trim()})};
      rec.onerror=e=>{if(e.error==='uncertain'&&lastPart){const t=lastPart;lastPart='';on=false;emit('p',{text:''});emit('f',{text:' '+t.trim()});emit('s',{state:'idle',reason:'review'});return;}on=false;emit('s',{state:'idle',reason:e.error==='not-allowed'?'not_granted':'upstream_error'});rej({code:e.error==='not-allowed'?'not_granted':'upstream_error'})};
      rec.onend=()=>{if(on){on=false;emit('s',{state:'idle',reason:'stopped'})}};
      emit('s',{state:'starting'});rec.start()}catch(e){rej({code:'unavailable'})}})},
    stop(){try{rec&&rec.stop()}catch(e){}return Promise.resolve()},active:()=>on,
    onPartial:f=>(H.p.push(f),()=>{}),onFinal:f=>(H.f.push(f),()=>{}),onState:f=>(H.s.push(f),()=>{})}}
function localNotify(){if(!backupReady||backupBlocked||!STANDALONE||!('Notification' in window)||Notification.permission!=='granted')return;
  const key='eon.notified';if(ls.get(key)===TODAY)return;const r=reminders(S).filter(e=>e.date<=addDays(TODAY,1));if(!r.length)return;
  const body=r.slice(0,4).map(e=>`${e.dir==='in'?'Tahsilat':'Ödeme'}: ${e.title} · ${TL.format(e.amount)} (${e.date<TODAY?'gecikti':e.date===TODAY?'bugün':'yarın'})`).join('\n');
  const title=`${r.length} ödeme hatırlatması`;const opt={body,icon:document.querySelector('link[rel=icon]').href,tag:'eon-gunluk'};
  (navigator.serviceWorker&&navigator.serviceWorker.getRegistration?navigator.serviceWorker.getRegistration().then(g=>{if(!g)throw 0;return g.showNotification(title,opt)}):Promise.reject()).catch(()=>{try{new Notification(title,opt)}catch(e){}});ls.set(key,TODAY)}
if(STANDALONE){
  if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
  const ws=webSpeech();if(ws){dict=ws;
    ws.onPartial(({text})=>{if(voiceUI)$('#vPart',voiceUI.root).textContent=text});
    ws.onFinal(({text})=>{if(!voiceUI)return;const ta=voiceUI.ta;ta.value=(ta.value?ta.value+text:text.trimStart());$('#vPart',voiceUI.root).textContent=''});
    ws.onState(({state,reason})=>{if(!voiceUI)return;const b=$('#micBtn',voiceUI.root),l=$('#micLbl',voiceUI.root);if(!b)return;b.classList.toggle('on',state==='listening'||state==='starting');l.textContent=state==='listening'?'Dinliyorum…':state==='starting'?'Hazırlanıyor…':'Dokun ve konuş';if(state==='idle'&&reason==='stopped'&&voiceUI.ta.value.trim())voiceUI.go()})}
  setTimeout(localNotify,1500);
  setTimeout(backupNudge,4000);
}
/* Uygulama silinirse veya verisi temizlenirse cihazdaki 7 günlük yedek de gider: haftada bir JSON yedeği hatırlatılır. */
function backupNudge(){
  if(!backupReady||backupBlocked)return;
  if(!(S.tx.length+S.bills.length+S.plans.length))return;
  const last=prefs.lastBackupAt;if(typeof last==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(last)&&diffDays(TODAY,last)<7)return;
  if(ls.get('eon.backupNudge')===TODAY)return;ls.set('eon.backupNudge',TODAY);
  toast(last?'Son JSON yedeğinin üzerinden 7 günden fazla geçti. Ayarlar’dan yedek al.':'Henüz JSON yedeği alınmadı. Telefon değişirse kayıtlar taşınmaz; Ayarlar’dan yedek al.');
}

setTimeout(asilManagerPoll,2500);setInterval(asilManagerPoll,60000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)setTimeout(asilManagerPoll,500);});
use('downloads').then(d=>{dl=d;if(st.view==='veri')renderVeri()});
}
