/* Offline utility command parsing and verified totals. Never sends or writes data.
   v23.10.4: ödeme girişleri (tutar / "ödedim") finans taslağına bırakılır; internet ve telefon eklendi;
   tür belirtilmemiş abonelik cümlesi takip sorusuna döner; kısa takip cevapları (followUp) tanınır. */
((root)=>{
'use strict';
const labels=Object.freeze({dogalgaz:'Doğalgaz',elektrik:'Elektrik',su:'Su',internet:'İnternet',telefon:'Telefon'});
const fold=s=>String(s??'').normalize('NFKC').toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i').replace(/[’']/g,'').replace(/\s+/g,' ').trim();
const token=(s,p)=>new RegExp('(?:^|[^a-z0-9])(?:'+p+')(?=$|[^a-z0-9])','u').test(s);
const noSu=s=>String(s??'').replace(/(?<![\p{L}])şu(?:nu|yu|yun|ya|da|nun)?(?![\p{L}])/giu,'bu');
function utility(s){
 const t=fold(noSu(s)), list=[];
 if(token(t,'dogal\\s*gaz(?:in|i|a|da|dan)?')) list.push('dogalgaz');
 if(token(t,'elektrik(?:in|i|e|te)?|elektrig(?:in|i|e)')) list.push('elektrik');
 if(token(t,'su(?:yun|yu|ya|da)?')) list.push('su');
 if(token(t,'internet(?:in|i|e|te|ten)?|fiber|modem(?:in|i)?')) list.push('internet');
 if(token(t,'telefon(?:un|u|a|da|dan)?|sabit hat(?:ti|tin)?|gsm')) list.push('telefon');
 return list;
}
function area(s){
 const t=fold(s);
 const home=token(t,'ev(?:im|imin|in|de|den|e|deki|i|imiz|imizin|imizde|deki)?');
 const office=token(t,'ofis(?:im|imin|in|te|ten|e|teki|i|imiz|imizin)?|is\\s*yeri(?:nin|nde|ne|ni|miz|mizin|mizde)?|dukkan(?:in|da|i)?');
 return home&&office?'both':home?'ev':office?'ofis':null;
}
function intent(s,context=null){
 const t=fold(s), types=utility(s);
 const subscriber=token(t,'abone(?:lik|lig)?(?:i|in|ini|im|imiz|imin|imizin|imizi|nin|yi|ni|m|miz|mizin|mizi)?|tesisat|sozlesme hesap');
 const numberCue=token(t,'numara[a-z]*|no|tesisat');
 const save=token(t,'kaydet(?:mek|sin|sene|elim)?|kayded(?:er|ebilir) misin|ekle(?:mek|sin|yelim)?|ekler misin|gir(?:mek|sin)?|tanimla|duzelt|guncelle|degistir');
 const decline=token(t,'kaydetme|ekleme|girme|guncelleme|degistirme|silme');
 const remove=token(t,'sil|kaldir|iptal(?: et)?');
 const question=token(t,'ne kadar|kac(?: lira| tl| para)?|toplam|goster|soyle|oku|ne durumda|nedir|ne|var mi|m[iu]')||/\?\s*$/.test(String(s??''));
 const read=token(t,'ne kadar|kac(?: lira| tl)?|tutar(?:i|ini|imiz)?|odem(?:e|eyi|eler|esi|esini|isiz)?|toplam|goster');
 const fatura=token(t,'fatura(?:si|sini|yi|lar|lari|larim)?');
 const entryVerb=token(t,'odedim|odedik|odendi|yatirdim|yatirdik|harcadim|harcadik|geldi|gelmis|tuttu|cikti');
 const amount=/\d/.test(t)||token(t,'lira|tl|kurus|bin|yuz');
 const previous=/\b(?:gecen|onceki|bir onceki) ay\b/.test(t), current=/\b(?:bu ay|bu ayki)\b/.test(t);
 const future=/\b(?:gelecek|sonraki|onumuzdeki) ay\b/.test(t);
 const follow=t.replace(/[?.!]+$/,'').match(/^(?:(?:peki|ya) )?(?:gecen ay(?:ki)?|onceki ay|bir onceki ay|bu ay(?:ki)?)(?: (?:ne kadar|odemesi|faturasi|kac))?$/u);
 if(!types.length&&context&&follow)return {...context,mode:'query',period:current?'current':/bir onceki/.test(t)?'relative':'previous',follow:true};
 if(!types.length&&!subscriber)return null;
 if(subscriber){
  const kind=types.length===1?types[0]:undefined;
  if(decline)return {mode:'decline',secret:true};
  if(remove)return {mode:'remove',kind,secret:true};
  if(!types.length)return {mode:'which',secret:true};
  if(types.length>1)return {mode:'clarify',secret:true};
  const a=area(t);
  if(save)return {mode:'save',kind,area:a,secret:true};
  if(numberCue&&(read||question||!fatura))return {mode:'private',kind,secret:true};
  if(!read&&!fatura)return {mode:'save',kind,area:a,secret:true};
  // "Su aboneliğim ne kadar?" gibi sorular fatura sorgusuna düşer.
 }
 // Tutar veya "ödedim/geldi" içeren, soru olmayan cümle bir gider girişidir: abonelik modülü karışmaz.
 if(!subscriber&&!question&&(entryVerb||amount))return null;
 if(types.length>1&&(read||fatura))return {mode:'clarify',secret:false};
 const kind=types[0], a=area(t);
 if(save||remove||!read&&!fatura)return null;
 if(future||/\b(?:ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik|gecen yil|bu yil|son iki ay|son uc ay)\b|\bson \d+ ay\b|\b20\d{2}\b/u.test(t))return {mode:'period',secret:false};
 const paid=token(t,'odeme(?:si|sini)?|odenen|odendi|odedim|odedik|odendi mi|harcadim|gitti');
 return {mode:'query',kind,area:a,metric:paid?'paid':'bill',period:previous?'previous':'current',secret:false};
}
/* Kısa takip cevabı: "ev olsun", "evin", "iş yeri", "doğalgaz olsun", "vazgeç". */
const FILLER=/(?:^| )(?:olsun|olan|olani|icin|lutfen|tabii|tabi|evet|yani|peki|o zaman|kaydi|aboneligi|abonelik|tamam|sey)(?= |$)/g;
function followUp(s){
 const t=fold(noSu(s)).replace(/[?.!,]+/g,' ').replace(FILLER,' ').replace(/\s+/g,' ').trim();
 const words=t?t.split(' '):[];
 const cancel=/^(?:iptal(?: et)?|vazgec(?:tim)?|bos ?ver|gerek yok|hayir|istemiyorum|dur|kapat)$/.test(t);
 const short=words.length>0&&words.length<=3;
 const kinds=short?utility(t):[], a=short?area(t):null;
 return {cancel,kind:kinds.length===1?kinds[0]:null,area:a==='ev'||a==='ofis'?a:null,empty:!t};
}
function paid(state,bill,period){
 const tx=state.tx.filter(x=>x.billId===bill.id&&x.area===bill.area&&x.type==='gider'&&x.date.slice(0,7)===period);
 if(!tx.length)return {count:0,cents:0};
 let cents=0;
 for(const x of tx){const v=Math.round(Number(x.amount)*100);if(!Number.isSafeInteger(v)||v<=0||!Number.isSafeInteger(cents+v))return null;cents+=v;}
 return {count:tx.length,cents};
}
function recordedBill(state,bill,period){
 const ref=bill.paid?.[period];
 if(typeof ref!=='string')return null;
 const x=state.tx.find(x=>x.id===ref&&x.billId===bill.id&&x.area===bill.area&&x.type==='gider');
 const cents=Math.round(Number(x?.amount)*100);
 return Number.isSafeInteger(cents)&&cents>0?{cents,date:x.date}:null;
}
root.ASILSubscriptions=Object.freeze({labels,fold,utility,area,intent,followUp,paid,recordedBill});
})(globalThis);
