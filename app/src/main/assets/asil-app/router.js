/*!
 * Aşil yönlendirici — bir cümlenin nereye gideceğine karar verir (saf fonksiyon, test edilebilir).
 * Sıra: telefon komutu → rehber → kişisel finans (Eon Finans'a yönlendirilir) → nezaket / yardım → [bulut kontrolleri] → bulut.
 * Finans kayıtları Aşil Mobile'da yok; kişisel finans sorusu buluta da gitmez (bulut kayıtları bilmez).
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
  // Kişisel finans isteği: kayıt ekleme/silme, harcama/gelir/fatura/bütçe sorusu, Eon Finans'ı yönetme
  var B = '(?=$|[\\s,.?!\'’])';
  var FIN_OBJ = new RegExp('(?:harca|gider|gelir(?:im|imiz|ler|lerim)?' + B + '|masraf|fatura|aidat|kira(?:ya|m|yı|yi|da|nın)?' + B + '|bütçe|bakiye|maaş|komisyon|tahsil|ödeme|ödedim|abonelik|taksit|borc|borç|net k[âa]r|kazandı|kazancım|eon finans|finans)');
  var FIN_ASK = /(?:ne kadar|kaç|ne zaman|neler|hangi|nasıl gidiyor|ne durumda|durum|var mı|yaklaşan|toplam|son |bu ay|geçen ay|bu hafta|geçen hafta|bu yıl|ayında|kaydet|ekle|işle|gir|sil|düzelt|değiştir|gizle|göster|aç|harcadım|ödedim|aldım|verdim|tahsil ettim|kazandım|müdahale|yönet|kontrol|\sne\??$|\sne\s)/;
  var FIN_REC = /(?:(?:son|az önceki|önceki)\s+(?:\d+\s+)?(?:kayd|kayıt|işlem|harcama)|kayıtlarım|örnek\s+(?:veri|kayıt|data)|^(?:bu|geçen)\s+(?:ay|hafta|yıl)\s+durum)/;
  var FIN_ITEM = /(?:benzin|market|elektri|doğalgaz|suya|yakıt)\S*\s+(?:ne gitti|ne verdi|ne ödedi|ne harca|ne kadar verdi|ne kadar ödedi)/;
  var GENERIC = /(?:yasal|artış oranı|faiz oranı|yüzde kaç|dikkat edil|nelere dikkat|nedir|ne demek|nasıl hesaplan|nasıl kesil|nasıl yapılır|anlamı ne)/;
  function financeIntent(t) {
    // Döviz/altın/borsa: güncel bilgi, kişisel finans değil
    if (/(?:^|\s)(?:dolar|euro|avro|sterlin|altın|bitcoin|borsa|bist|döviz|kur(?:u|lar)?)(?=$|[\s.,?!'’])/.test(t) && !/harca|gider|gelir|kayıt|ödeme|ödedim|fatura|kira|aldım/.test(t)) return false;
    if (GENERIC.test(t)) return false;
    if (/\d[\d.,]*\s*(?:tl|lira|₺|bin)(?=$|[\s.,?!])/.test(t) && /(?:harcadım|ödedim|verdim|aldım|tahsil|kazandım|gider|gelir(?:im|imiz|ler|lerim)?' + B + '|masraf|kaydet|ekle|işle|yap)/.test(t)) return true;
    if (FIN_REC.test(t) || FIN_ITEM.test(t)) return true;
    return FIN_OBJ.test(t) && FIN_ASK.test(t + ' ');
  }
  var THANKS = /^(teşekkür(ler| ederim)?|sağ ?ol(un)?|eyvallah|çok sağ ?ol)[.! ]*$/;
  var HELLO = /^(merhaba|selam|selamün aleyküm|günaydın|iyi akşamlar|hey aşil|aşil)[.!, ]*$/;
  // "Nelere ulaşıyorsun / erişebiliyorsun / yeteneklerin ne" → Aşil kendi yeteneklerini anlatır (bulut bilmez, yanlış cevap verir)
  var HELP = /neler yapabilirsin|ne yapabilirsin|neler yapıyorsun|ne işe yarıyorsun|nasıl kullan|nelere ulaş|neye ulaş|nelere eriş|neye eriş|erişimin (var|ne)|yeteneklerin|neleri biliyorsun|nelere bakabiliyorsun|neler biliyorsun benim hakkımda/;

  /**
   * @param {string} text
   * @param {{phone?:object, privacy?:object, skipPhone?:boolean}} deps
   * @returns {{kind:string, cmd?:object, who?:string}}
   */
  function classify(text, deps) {
    deps = deps || {};
    var P = deps.phone || root.AsilPhone, PV = deps.privacy || root.ASILPrivacy;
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
    if (financeIntent(t)) return { kind: 'fin-elsewhere' };
    // Yarım cümle finans kelimesi içerse bile ("için bir gider") cevaplanmaz, tekrar sorulur
    if (fragment(raw)) return { kind: 'fragment' };
    // Hesap/birim/saat kalıpları sıkı tanımlı; "4500 lira yüzde 20 indirimle" finans değil hesap
    if (Q && Q.answer(raw, { now: deps.now })) return { kind: 'quick', text: raw };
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

  root.AsilRouter = { classify: classify, fragment: fragment, contactQuery: contactQuery, financeIntent: financeIntent, isBye: function (t) { return BYE.test(String(t || '').toLocaleLowerCase('tr-TR').trim()); } };
})(typeof window !== 'undefined' ? window : globalThis);
