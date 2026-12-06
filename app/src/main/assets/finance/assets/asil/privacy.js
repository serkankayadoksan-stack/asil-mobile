/* Shared browser/server privacy policy. No storage access, network or user configuration. */
(function(root){
 'use strict';
 const normalize=value=>String(value??'').normalize('NFKC').replace(/\p{Cf}/gu,'').trim();
 const fold=value=>normalize(value).toLocaleLowerCase('tr').normalize('NFD').replace(/\p{M}/gu,'').replace(/ı/g,'i');
 const secretCue=/(?:^|[^a-z])(?:iban[a-z]*|sifre[a-z]*|parola[a-z]*|(?:t\.?\s*c\.?\s*)?kimlik(?:\s*numara[a-z]*|[a-z]*)|telefon\s*numara[a-z]*|cep\s*numara[a-z]*|kart\s*(?:numara[a-z]*|sifre[a-z]*)|cvv|cvc|pin\s*kodu|hesap\s*numara[a-z]*|abone\s*numara[a-z]*|api\s*(?:anahtar[a-z]*|key)|access\s*token|refresh\s*token|erişim\s*belirteci|erisim\s*belirteci|token(?:im|imi|i)?|secret(?:\s*key)?|password|otp|dogrulama\s*kodu|adresim[a-z]*|ev\s*adres[a-z]*|musteri\s*(?:adi|numara[a-z]*|adres[a-z]*)|(?:adim\s+soyadim|dogum\s*tarihim|e\s*posta\s*adres[a-z]*))(?=$|[^a-z])/;
 const core=/(?:^|[^a-z])(?:gelir[a-z]*|gider[a-z]*|harca[a-z]*|masraf[a-z]*|kazanc[a-z]*|kazandi[a-z]*|bakiye[a-z]*|borc[a-z]*|alacak[a-z]*|tahsil[a-z]*|odeme[a-z]*|odedi[a-z]*|odeyeceg[a-z]*|odenecek[a-z]*|fatura[a-z]*|komisyon[a-z]*|maas[a-z]*|butce[a-z]*|kredi[a-z]*|taksit[a-z]*|kira[a-z]*|finans[a-z]*|muhasebe[a-z]*|hakedi[s][a-z]*|banka\s*hesab[a-z]*)(?=$|[^a-z])/;
 const category=/(?:^|[^a-z])(?:market[a-z]*|migros|a101|bim|carrefour|alisveris[a-z]*|bakkal[a-z]*|manav[a-z]*|kasap[a-z]*|benzin[a-z]*|yakit[a-z]*|akaryakit[a-z]*|mazot[a-z]*|opet|shell|aidat[a-z]*|elektrik[a-z]*|dogalgaz[a-z]*|su|internet[a-z]*|telefon[a-z]*|ulasim[a-z]*|saglik[a-z]*|egitim[a-z]*|eglence[a-z]*|personel[a-z]*|reklam[a-z]*|vergi[a-z]*|kirtasiye[a-z]*|danisman[a-z]*|restoran[a-z]*|yemek[a-z]*|kafe[a-z]*|taksi[a-z]*|otopark[a-z]*|eczane[a-z]*|doktor[a-z]*|okul[a-z]*|kurs[a-z]*|satis[a-z]*|kiralama[a-z]*|kapora[a-z]*|yazilim[a-z]*|lisans[a-z]*|crm|sanal maket)(?=$|[^a-z])/;
 const write=/(?:^|[^a-z])(?:ekle|kaydet|yaz|gir|girelim|girmek|kaydedelim|kaydedebilir|odedim|odedik|harcadim|harcadik|tahsil ettim|aldim|geldi|odeyecegim|sil|iptal et|geri al|duzelt|degistir|onayla)(?=$|[^a-z])/;
 const query=/(?:^|[^a-z])(?:ne kadar|kac para|kac|ne durumda|durumum|durumu|neler|hangileri|listele|goster|soyle|hesapla|karsilastir|en cok|dagilim|neye para|neye harca|ne gitti|para gitti|ne kaldi|var mi|varmi|ozet|rapor[a-z]*|limit[a-z]*)(?=$|[^a-z])/;
 const own=/(?:^|[^a-z])(?:benim|bizim|evdeki|ofisteki|evin|ofisin|kayitlarim[a-z]*|hesabim[a-z]*|hesabimiz[a-z]*|harcamalarim[a-z]*|gelirlerim[a-z]*|giderlerim[a-z]*|maasim[a-z]*|borcum[a-z]*|borclarim[a-z]*|alacagim[a-z]*|alacaklarim[a-z]*|odemem[a-z]*|odemelerim[a-z]*|faturam[a-z]*|faturalarim[a-z]*|butcem[a-z]*|komisyonum[a-z]*|kazancim[a-z]*|bakiyem[a-z]*|kirami|kirami?z|odedim|harcadim|kazandim|harcadik|kazandik|tahsil ettim|bana ait)(?=$|[^a-z])/;
 const period=/(?:^|[^a-z])(?:bugun|dun|yarin|bu ay|gecen ay|onceki ay|bu hafta|gecen hafta|bu yil|gecen yil|aylik|haftalik|yillik|ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)(?=$|[^a-z])/;
 const app=/(?:^|[^a-z])(?:eon(?:\s*finance|\s*finans)?|uygulamada|sistemde|yerel kayit[a-z]*|hareketler[a-z]*|abonelikler[a-z]*|genel ekran[a-z]*|ana ekran[a-z]*)(?=$|[^a-z])/;
 const appNav=/^(?:beni\s+)?(?:genel ekrani|ana ekrani|genel|hareketleri|hareketler|takvimi|takvim|raporlari|raporlar|ayarlari|ayarlar|abonelikleri|abonelikler|danismanlari|danismanlar)(?: bolumunu| ekranini)? (?:ac|goster|git)$/;
 const moneyWord=/(?:^|[^a-z])(?:lira|kurus|tl|try|usd|eur|gbp|dolar|euro|sterlin)(?=$|[^a-z])/;
 const numberWord=/(?:^|[^a-z])(?:sifir|bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on|yirmi|otuz|kirk|elli|altmis|yetmis|seksen|doksan|yuz|bin|milyon|milyar)(?=$|[^a-z])/;
 function money(s,t){return /[₺$€£¥]/u.test(s)||(moneyWord.test(t)&&(/\p{N}/u.test(s)||numberWord.test(t)));}
 function financialIntent(value){
  const s=normalize(value),t=fold(s).replace(/[.!?]+$/,'').trim();
  if(!t)return false;
  if(money(s,t))return true;
  // Standalone period-scoped colloquial expense queries are local, not generic chat.
  if(/^(?:(?:peki|ya)\s+)?(?:bugun|dun|(?:bu|gecen|onceki|bir onceki) (?:ay|hafta|yil))\s+(?:(?:evde|ofiste|ev|ofis)\s+)?(?:ne kadar gitti|ne gitti|kac para gitti|ne kadar para gitti|neye para gitti)$/.test(t))return true;
  if(appNav.test(t)||app.test(t)&&/(?:kayit|rapor|takvim|ayar|kategori|fatura|gelir|gider|yedek|abonelik|grafik|denetle|kontrol|ac|goster|nerede|nasil|ne yap)/.test(t))return true;
  if(/(?:^|[^a-z])(?:net durum|net fark|bekleyen odeme|geciken odeme|planli odeme|tahsilat|harcama limiti|gider limiti|sabit gider|finans risk|finans durum|sistem denetimi|veri butunlugu|kayit denetimi)(?=$|[^a-z])/.test(t))return true;
  if(/^(?:banka\s*hesabi|kayit(?:lari)?\s+(?:sil|duzenle)|faturayi gir|(?:gider|gelir|odeme|masraf)\s*(?:ekle|kaydet|gir|yaz))$/.test(t))return true;
  if(core.test(t)&&(own.test(t)||period.test(t)||write.test(t)||query.test(t)&&!/(?:nedir|ne demek|ne anlama|nasil calisir|ornek|hikaye|tanimi|genel bilgi)/.test(t)))return true;
  if(category.test(t)&&(own.test(t)&&query.test(t)||period.test(t)&&query.test(t)&&/(?:ne kadar|kac para|harca|gitti|gider|gelir|toplam)/.test(t)||write.test(t)&&/(?:harcadi|odedi|tahsil|kaydet|gider|gelir|masraf|para)/.test(t)))return true;
  // Short shorthand entries, e.g. "market 500", "500 benzin", "ofis benzin 500".
  if(category.test(t)&&/^(?:(?:bugun|dun|ev|ofis|ofise|eve)\s+)*(?:[a-z][a-z0-9 ]{0,38}\s+\d+(?:[.,]\d+)?(?:\s*(?:bin|milyon))?|\d+(?:[.,]\d+)?(?:\s*(?:bin|milyon))?\s+[a-z][a-z ]{0,38})$/.test(t)&&!/(?:secenek|adet|urun|kere|saat|dakika|gun|hafta|yil|yas|kilometre|litre|kilo|model|numara|kat|bolum|ornek|film|kitap|sayfa|madde)/.test(t))return true;
  return false;
 }
 function classify(value){
  const s=normalize(value),t=fold(s);
  // Fail closed for recognizable secrets and contact data. Long digit groups include spaced card/ID/phone numbers.
  if(secretCue.test(t)||/@|https?:\/\/|www\.|(?:[a-z0-9-]+\.)+(?:com|net|org|io|gov|edu|tr)(?=$|[^a-z])/iu.test(s)||/(?:\d[\s().+\-/:,]*){7,}/u.test(s)||/\p{N}{7,}/u.test(s)||/(?:^|[^a-z0-9])(?:sk-(?:proj-)?[a-z0-9_-]{10,}|gsk_[a-z0-9_-]{10,}|gh[pousr]_[a-z0-9_-]{10,}|eyj[a-z0-9_-]{8,}\.[a-z0-9_-]+\.[a-z0-9_-]+|[a-z0-9_+/=-]{32,})(?=$|[^a-z0-9])/i.test(s)||/(?:^|\s)(?:mahalle(?:si)?|sokak|caddesi|apartman[ıi]?|daire\s*no|kapı\s*no)\s+[\p{L}\p{N}]/iu.test(s))return 'secret';
  return financialIntent(s)?'finance':'general';
 }
 const isPrivate=value=>classify(value)!=='general';
 const api=Object.freeze({classify,isPrivate,financialIntent});
 Object.defineProperty(root,'ASILPrivacy',{value:api,writable:false,configurable:false});
})(globalThis);
