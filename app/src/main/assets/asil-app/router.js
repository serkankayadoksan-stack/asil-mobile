/*!
 * Aşil yönlendirici — bir cümlenin nereye gideceğine karar verir (saf fonksiyon, test edilebilir).
 * Sıra: telefon komutu → rehber → finans (telefonda) → nezaket / yardım → [bulut kontrolleri] → bulut.
 * Bulut kontrolleri: çok uzun, özel bilgi (ASILPrivacy), yarım cümle → buluta GİTMEZ.
 */
(function (root) {
  'use strict';

  var FRAG_START = ['için', 'ile', 'gibi', 'kadar', 'diye', 'olarak', 've', 'veya', 'ki'];
  var FRAG_END = ['için', 've', 'ile', 'veya', 'diye', 'gibi', 'kadar', 'olarak', 'ama', 'fakat'];

  function fragment(text) {
    var w = String(text).toLocaleLowerCase('tr-TR').replace(/[^a-zçğıöşü0-9\s]/g, ' ').trim().split(/\s+/).filter(Boolean);
    if (w.length < 2 || w.length > 4) return false;
    // "ne kadar", "bu kadar" soru/ifade sonudur, yarım cümle değil
    if (w[w.length - 1] === 'kadar' && /^(ne|bu|şu|o)$/.test(w[w.length - 2])) return false;
    return FRAG_START.indexOf(w[0]) >= 0 || FRAG_END.indexOf(w[w.length - 1]) >= 0;
  }

  function contactQuery(text) {
    var t = String(text).toLocaleLowerCase('tr-TR');
    // Not: JS'de \b Türkçe harflerde (ı, ü…) çalışmaz; kelime sonu için boşluk/noktalama/son kullanılır
    var m = t.match(/^(.+?)['’]?(?:n[ıiuü]n|[ıiuü]n|y[ıiuü]n)\s+(?:telefon\s+)?(?:numaras[ıi]|telefonu|telefon numaras[ıi])(?=$|[\s?.!,])/) ||
            t.match(/^(.+?)\s+numaras[ıi]n[ıi]\s+(?:ver|söyle|bul|göster)/);
    return m ? m[1].trim() : null;
  }

  // Sesli modu kapatan açık ifadeler ("tamam", "teşekkürler" KAPATMAZ — konuşma içinde onay olarak çok kullanılır)
  var BYE = /^(?:(?:hadi|tamam|peki|şimdilik)\s+)?(?:(?:konuşmayı|sohbeti|sesli modu|sesli konuşmayı|görüşmeyi)\s+)?(?:bitir|bitirelim|kapat|kapatalım|sonlandır|bitti)(?:\s+(?:aşil|lütfen))?[.!]?$|^(?:görüşürüz|hoşça kal|bay bay|iyi geceler|bu kadar(?: yeter)?|şimdilik bu kadar)(?:\s+aşil)?[.!]?$/;
  // Eon Finans yönetim istekleri (kayıt sorgusu değil)
  var DEMO_HIDE = /örnek\s+(?:veri|kayıt|data)\S*.*(?:sil|gizle|kaldır|temizle|kapat|yok et|çıkar)/;
  var DEMO_SHOW = /örnek\s+(?:veri|kayıt|data)\S*.*(?:göster|geri getir|geri aç|aç)/;
  var FIN_CONTROL = /müdahale edebil|(?:finans|eon finans)\S*(?:\s+\S+){0,3}\s+(?:müdahale|yönet|kontrol ed|değiştir|düzenle|kayıt ekleyebil|ekleyebil|silebil|kayıt girebil)/;
  // Evet/hayır sorusu mu? ("silebilir misin", "silebiliyor musun", "yapabilir mi") → önce evet/hayır, sonra onay
  var YESNO = /(?:abil|ebil)(?:ir|iyor)\s*(?:mi|mı|mu|mü)(?:sin|sın|sun|sün)?\b|(?:abil|ebil)(?:ir|iyor)\s*(?:misin|mısın|musun|müsün)|\s(?:mi|mı|mu|mü)(?:sin|sın|sun|sün)?\s*\??$/;
  // Nesnesiz ya da gerçek kayıt silme sorusu
  var CAN_DELETE = /(?:kayıt|kayıtları|kayıtlarımı|verileri|verilerimi|harcamaları|harcamayı|gideri|geliri)?\s*(?:sil|silebil|kaldırabil)\S*\s*(?:mi|mı|mu|mü|misin|mısın|musun|müsün)/;
  var THANKS = /^(teşekkür(ler| ederim)?|sağ ?ol(un)?|eyvallah|çok sağ ?ol)[.! ]*$/;
  var HELLO = /^(merhaba|selam|selamün aleyküm|günaydın|iyi akşamlar|hey aşil|aşil)[.!, ]*$/;
  // "Nelere ulaşıyorsun / erişebiliyorsun / yeteneklerin ne" → Aşil kendi yeteneklerini anlatır (bulut bilmez, yanlış cevap verir)
  var HELP = /neler yapabilirsin|ne yapabilirsin|neler yapıyorsun|ne işe yarıyorsun|nasıl kullan|nelere ulaş|neye ulaş|nelere eriş|neye eriş|erişimin (var|ne)|yeteneklerin|neleri biliyorsun|nelere bakabiliyorsun|neler biliyorsun benim hakkımda/;

  /**
   * @param {string} text
   * @param {{phone?:object, finance?:object, privacy?:object, skipPhone?:boolean}} deps
   * @returns {{kind:string, cmd?:object, who?:string}}
   */
  function classify(text, deps) {
    deps = deps || {};
    var P = deps.phone || root.AsilPhone, F = deps.finance || root.AsilFinanceLocal, PV = deps.privacy || root.ASILPrivacy;
    var Q = deps.quick || root.AsilQuick, TR = root.AsilTR;
    var raw = String(text || '').trim();
    if (TR && TR.fixAsr) raw = TR.fixAsr(raw);
    var t = raw.toLocaleLowerCase('tr-TR');
    if (!raw) return { kind: 'empty' };

    // Rehber takma adı ve hatırlatma/alarm: telefon komutundan ÖNCE ("annem dediğimde Ayşe'yi ara" bir arama değildir)
    var AL = deps.alias || root.AsilAlias, RM = deps.reminder || root.AsilReminder;
    var al = AL && AL.parse(raw);
    if (al) return { kind: 'alias', alias: al };
    var rm = RM && RM.parse(raw, deps.now);
    if (rm) return { kind: 'remind', rem: rm };
    if (!deps.skipPhone && P && P.parseCommand) {
      var cmd = P.parseCommand(raw);
      if (cmd) return { kind: 'phone', cmd: cmd };
    }
    var who = contactQuery(raw);
    if (who) return { kind: 'contacts', who: who };
    // Eon Finans'a kayıt ekleme / son kaydı silme / düzeltme (onaylı; finance-write.js)
    var FW = deps.financeWrite || root.AsilFinanceWrite;
    if (FW) {
      if (FW.isDelete(raw)) return { kind: 'fin-delete' };
      if (FW.isEdit(raw)) return { kind: 'fin-edit' };
      if (FW.isAdd(raw)) return { kind: 'fin-add' };
    }
    if (DEMO_HIDE.test(t)) return { kind: 'demo-hide', ask: YESNO.test(t) };
    if (DEMO_SHOW.test(t)) return { kind: 'demo-show', ask: YESNO.test(t) };
    if (FIN_CONTROL.test(t)) return { kind: 'fin-control', ask: YESNO.test(t) };
    if (CAN_DELETE.test(t)) return { kind: 'can-delete' };
    // Önceki finans sorusunun takibi ("Peki geçen ay?", "Ofisin?", "ve market?") yarım cümle kuralından önce gelir
    // Döviz/altın/borsa soruları kişisel finans değil, güncel bilgi (internet araması) → finans motoruna gitmez
    var market = /(?:^|\s)(?:dolar|euro|avro|sterlin|altın|bitcoin|borsa|bist|döviz|kur(?:u|lar)?)(?=$|[\s.,?!'’])/.test(t) && !/harca|gider|gelir|kayıt|ödeme|ödedim|fatura|kira|aldım/.test(t);
    var fa = !market && F && F.answer(raw, { storage: deps.storage, context: deps.finCtx, now: deps.now });
    if (fa && fa.follow) return { kind: 'finance', text: raw };
    // Yarım cümle finans kelimesi içerse bile ("için bir gider") cevaplanmaz, tekrar sorulur
    if (fragment(raw)) return { kind: 'fragment' };
    // Hesap/birim/saat kalıpları sıkı tanımlı; "4500 lira yüzde 20 indirimle" finans değil hesap
    if (Q && Q.answer(raw, { now: deps.now })) return { kind: 'quick', text: raw };
    if (fa) return { kind: 'finance', text: raw };
    if (BYE.test(t)) return { kind: 'bye' };
    if (/^(vazgeç|vazgeçtim|iptal|hayır|boş ver|gerek yok)[.!]?$/.test(t)) return { kind: 'cancel' };

    if (THANKS.test(t)) return { kind: 'thanks' };
    if (HELLO.test(t)) return { kind: 'hello' };
    if (HELP.test(t)) return { kind: 'help' };

    // ---- bulut kapısı ----
    if (raw.length > 300) return { kind: 'toolong' };
    if (PV && PV.isPrivate && PV.isPrivate(raw)) return { kind: 'private' };
    if (fragment(raw)) return { kind: 'fragment' };
    return { kind: 'cloud' };
  }

  root.AsilRouter = { classify: classify, fragment: fragment, contactQuery: contactQuery, isBye: function (t) { return BYE.test(String(t || '').toLocaleLowerCase('tr-TR').trim()); } };
})(typeof window !== 'undefined' ? window : globalThis);
