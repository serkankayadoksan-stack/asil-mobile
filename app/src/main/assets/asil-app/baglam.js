/*!
 * baglam.js — Aşil'in konuşma bağlamı (tamamen telefonda, saf fonksiyonlar; test edilebilir).
 *
 *  1) Ses tanıma düzeltmesi (AsilTR.fixAsr + rakam ekleri: "7 de" → "7'de")
 *  2) Bağlam: "onu ara", "ona geliyorum yaz", "onun numarası ne", "aynısını Mehmet'e de gönder", "tekrar et"
 *  3) Düzeltme: "hayır, Ahmet Yılmaz'ı", "Ahmet değil Mehmet", "WhatsApp'tan değil SMS ile"
 *  4) Netleştirme: eksik bilgi varsa sorar ("Kimi arayayım?") ve gelen kısa cevapla komutu tamamlar
 *
 * once(metin, ctx, {mesgul}) → { metin } (yeniden yazılmış komut) | { soru } (Aşil bunu sorar) | null (dokunma)
 * ogren(metin, sonuc, ctx)    → son komuttan kişi / kanal / mesaj metnini öğrenir (rehberdeki gerçek adı tercih eder)
 * ctx sohbet ekranında tutulur; 10 dakika sonra kişi bağlamı unutulur. Hiçbir şey telefondan çıkmaz.
 */
(function (root) {
  'use strict';

  var OMUR = 10 * 60 * 1000;          // kişi bağlamı ömrü
  var DUZELTME_OMRU = 3 * 60 * 1000;  // "hayır, …" düzeltmesi yalnız son komuttan hemen sonra
  var SORU_OMRU = 2 * 60 * 1000;      // sorulan sorunun cevabı beklenir

  // Ekle yazılmayan yakınlık sözcükleri: "annem" → "annemi", "anneme" (kesme işareti yok)
  var YAKIN = /^(annem|babam|eşim|karım|kocam|ablam|abim|kardeşim|oğlum|kızım|teyzem|dayım|amcam|halam|yeğenim|patronum|ortağım|ustam|komşum|avukatım|muhasebecim|sekreterim|doktorum|ofis|ev)$/;

  function low(s) { return String(s || '').replace(/[A-Za-z][A-Za-z'’]*/g, function (w) { return /I/.test(w) && /[a-z]/.test(w) ? w.toLowerCase() : w; }).toLocaleLowerCase('tr-TR'); }
  function bas(s) { return String(s || '').split(' ').map(function (w) { return w ? w.charAt(0).toLocaleUpperCase('tr-TR') + w.slice(1) : w; }).join(' '); }
  function temiz(s) { return String(s || '').replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim(); }

  /** Türkçe ek: hal = 'i' (belirtme), 'e' (yönelme), 'in' (tamlayan). "Ahmet"→"Ahmet'i/Ahmet'e/Ahmet'in", "Ayşe"→"Ayşe'yi/Ayşe'ye/Ayşe'nin", "annem"→"annemi" */
  function ek(ad, hal) {
    ad = temiz(ad);
    var l = low(ad), unluler = l.match(/[aeıioöuü]/g) || ['e'];
    var son = unluler[unluler.length - 1], kalin = /[aıou]/.test(son), yuvarlak = /[ouöü]/.test(son);
    var dar = kalin ? (yuvarlak ? 'u' : 'ı') : (yuvarlak ? 'ü' : 'i'), genis = kalin ? 'a' : 'e';
    var unluBiter = /[aeıioöuü]$/.test(l);
    var e = hal === 'i' ? (unluBiter ? 'y' : '') + dar : hal === 'e' ? (unluBiter ? 'y' : '') + genis : (unluBiter ? 'n' : '') + dar + 'n';
    return YAKIN.test(l.split(' ').pop()) && !/[A-ZÇĞİÖŞÜ]/.test(ad.charAt(0)) ? ad + e : ad + "'" + e;
  }

  /** Söylenen ekli adı köke indirir: "Ahmet'e"→"Ahmet", "ayşeyi"→"ayşe", "anneme"→"annem", "Ahmet Yılmaz'ı"→"Ahmet Yılmaz" */
  function kok(s) {
    s = temiz(s).replace(/\s+(?:kastettim|demek istedim|olacak|olsun|olarak|ama|lütfen|diyorum|dedim)$/i, '').replace(/^(?:yani|şey|ben)\s+/i, '');
    if (/['’]/.test(s)) return s.replace(/['’].*$/, '');
    var l = low(s), w = l.split(' '), son = w[w.length - 1];
    var y = son.match(/^(annem|babam|eşim|karım|kocam|ablam|abim|kardeşim|oğlum|kızım|teyzem|dayım|amcam|halam|yeğenim|patronum|ortağım|ustam|komşum|avukatım|muhasebecim|sekreterim|doktorum)(?:[ıiuüae]|[ıiuü]n|n[ıiuü]n|y[ıiuüae])?$/);
    if (y) { w[w.length - 1] = y[1]; return w.join(' '); }
    // Kesmesiz ekler (ses tanıma kesme işareti yazmaz): "ayşeyi/ayşeye" → "ayşe", "ahmeti" → "ahmet". "Büşra", "Ali" olduğu gibi kalır.
    var r = son.replace(/([aeıioöuü])y[ıiuüae]$/, '$1');
    if (r === son && /[^aeıioöuü][ıiuü]$/.test(son) && son.length >= 5) r = son.slice(0, -1);
    if (r.length < 3) r = son;
    w[w.length - 1] = r;
    return s.split(' ').slice(0, -1).concat([s.split(' ').pop().slice(0, r.length)]).join(' ');
  }

  var KANAL_RE = /(?:whats ?app|vatsap|wp)\S*|sms\S*|kısa mesaj\S*/;

  // ---------------- Aşama 4.3: dolaylı anlatım, zamanlı mesaj, mesaj düzeltme ----------------
  function uyum(kelime, dar) {   // son ünlüye göre ı/i/u/ü (dar) ya da a/e
    var u = (low(kelime).match(/[aeıioöuü]/g) || ['e']).pop(), kalin = /[aıou]/.test(u), yuv = /[ouöü]/.test(u);
    return dar ? (kalin ? (yuv ? 'u' : 'ı') : (yuv ? 'ü' : 'i')) : (kalin ? 'a' : 'e');
  }
  /** "geç kalacağımı" → "Geç kalacağım", "yolda olduğumu" → "Yoldayım", "geldiğimi" → "Geldim", "müsait olmadığımı" → "Müsait değilim" */
  function dolayli(m) {
    var s = temiz(m), r;
    r = s.replace(/^(.+?)\s+olmadığımı$/i, function (_, a) { return a + ' değilim'; })
      .replace(/^(.+?)\s+olduğumu$/i, function (_, a) { var w = a.split(' ').pop(); return a + (/[aeıioöuü]$/i.test(w) ? 'y' : '') + uyum(w, true) + 'm'; })
      .replace(/(\S+?)([ae])c([ae])ğımı$|(\S+?)([ae])c([ae])ğimi$/i, function (x) { return x.replace(/ğ([ıi])m[ıi]$/, 'ğ$1m'); })
      .replace(/(\S+)(d|t)(ı|i|u|ü)ğ(ı|i|u|ü)m(ı|i|u|ü)$/i, function (_, kok, d, u1) { return kok + d + u1 + 'm'; });
    if (r === s) return s;
    return r.charAt(0).toLocaleUpperCase('tr-TR') + r.slice(1);
  }

  var ZAMAN_SOZ = /^(?:yarın|bugün|bu|akşam\S*|sabah\S*|öğle\S*|gece\S*|saat|pazartesi\S*|salı\S*|çarşamba\S*|perşembe\S*|cuma\S*|cumartesi\S*|pazar\S*|haftaya|\d{1,2}[:.]\d{2}\S*|\d{1,2}['’](?:de|da|te|ta|e|a|ye|ya)|\d{1,2}|buçuk\S*|on|bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|dakika\S*|sonra)$/i;
  /** "yarın 9'da Ahmet'e günaydın yaz" → { zaman: "yarın 9'da", komut: "Ahmet'e günaydın yaz" } */
  function zamanliMesaj(t) {
    var w = temiz(t).split(' '), kanal = [];
    while (w.length && KANAL_RE.test(low(w[0]))) kanal.push(w.shift());
    if (!/(?:yaz|gönder|mesaj at|söyle|ilet)$/i.test(w.join(' '))) return null;
    var i = 0;
    while (i < w.length && ZAMAN_SOZ.test(w[i])) i++;
    if (i === 0 || i >= w.length - 1) return null;
    var zaman = w.slice(0, i).join(' ');
    if (!/(?:yarın|bugün|akşam|sabah|öğle|gece|pazartesi|salı|çarşamba|perşembe|cuma|pazar|haftaya|\d)/i.test(zaman)) return null;
    if (!/['’](?:y?[ae])$/.test(w[i]) && !/^(?:anneme|babama|eşime|ablama|abime|kardeşime|oğluma|kızıma|teyzeme|dayıma|amcama|halama)$/i.test(w[i])) return null;
    return { zaman: zaman, komut: kanal.concat(w.slice(i)).join(' ') };
  }

  /** Göndermeden önce mesajı düzeltme: "sonuna görüşürüz ekle", "başına merhaba ekle", "tamam yerine olur yaz", "mesajı değiştir: …" */
  function metinDuzenle(eski, t) {
    var l = temiz(t), m;
    if ((m = l.match(/^(?:mesajın\s+)?sonuna\s+(.+?)\s+(?:ekle|yaz|koy)$/i))) return temiz(eski).replace(/[.!]+$/, '') + ' ' + m[1].replace(/^["'«]|["'»]$/g, '');
    if ((m = l.match(/^(?:mesajın\s+)?başına\s+(.+?)\s+(?:ekle|yaz|koy)$/i))) return m[1].replace(/^["'«]|["'»]$/g, '') + ' ' + temiz(eski);
    if ((m = l.match(/^["'«]?(.+?)["'»]?\s+yerine\s+["'«]?(.+?)["'»]?\s+(?:yaz|olsun|de|koy)$/i))) {
      var i = low(eski).indexOf(low(m[1]));
      if (i >= 0) return eski.slice(0, i) + m[2] + eski.slice(i + m[1].length);
      return null;
    }
    if ((m = l.match(/^(?:hayır\s+)?(?:mesajı\s+)?(?:değiştir|düzelt|şöyle olsun|şöyle yaz|yeniden yaz)\s*[:,]?\s+(.+)$/i))) return m[1].replace(/^["'«]|["'»]$/g, '');
    if ((m = l.match(/^(?:mesaj\s+)?["'«]?(.+?)["'»]?\s+olarak\s+(?:değiştir|düzelt)$/i))) return m[1];
    if ((m = l.match(/^(?:hayır|yok),?\s+["'«](.+?)["'»]\s+(?:yaz|olsun)$/i))) return m[1];
    if (/^son kelimeyi sil$/i.test(l)) { var p = temiz(eski).split(' '); return p.length > 1 ? p.slice(0, -1).join(' ') : null; }
    return null;
  }
  function kanalOf(t) { var m = low(t).match(KANAL_RE); return !m ? null : /sms|kısa/.test(m[0]) ? 'sms' : 'whatsapp'; }

  function mesajKomutu(kanal, kisi, metin) {
    if (kanal === 'sms') return ek(kisi, 'e') + ' SMS ile ' + (metin ? metin + ' yaz' : 'mesaj at');
    return "WhatsApp'tan " + ek(kisi, 'e') + ' ' + (metin ? metin + ' yaz' : 'mesaj at');
  }
  function komut(eylem, kisi, metin, kanal) {
    if (eylem === 'ara') return ek(kisi, 'i') + ' ara';
    if (eylem === 'rehber') return ek(kisi, 'in') + ' numarası ne';
    if (eylem === 'whatsapp' || eylem === 'sms' || eylem === 'mesaj') return mesajKomutu(kanal || (eylem === 'sms' ? 'sms' : 'whatsapp'), kisi, metin);
    return null;
  }

  function guncelMi(ctx, omur) { return !!(ctx && ctx.zaman && Date.now() - ctx.zaman < (omur || OMUR)); }
  function soruSor(ctx, soru, bekleyen) { ctx.bekleyen = Object.assign({ zaman: Date.now() }, bekleyen); return { soru: soru }; }

  // Komut gibi görünen cevap: netleştirme cevabı sayılmaz (kullanıcı konuyu değiştirdi)
  var KOMUT_GIBI = /(?:^|\s)(?:ara|yaz|aç|kapat|kur|çal|hatırlat|uyandır|ekle|gönder|bul|getir|göster|sil|nasıl|ne zaman|nedir|kaç|neden|mi|mı|mu|mü)\??$/;
  var IPTAL = /^(?:vazgeç|vazgeçtim|iptal|iptal et|boş ver|gerek yok|hayır|yok|dur|neyse)[.!]?$/;

  /** Kısa cevap → bekleyen soruyu tamamlar */
  function cevapla(t, ctx) {
    var b = ctx.bekleyen;
    if (!b || Date.now() - b.zaman > SORU_OMRU) { ctx.bekleyen = null; return null; }
    var l = low(t);
    if (IPTAL.test(l)) { ctx.bekleyen = null; return { soru: 'Tamam{ A}, vazgeçtim.', iptal: true }; }
    if (b.tur === 'secim') {
      // "ikincisi", "ilki", "Kaya olan", "Ahmet Kaya", "sonuncusu"
      var sira = [/\b(?:birinci|ilk|1\.?)\S*|^bir$/, /\b(?:ikinci|2\.?)\S*|^iki$/, /\b(?:üçüncü|3\.?)\S*|^üç$/];
      var sec = null;
      b.adaylar.forEach(function (a, i) { if (!sec && sira[i] && sira[i].test(l)) sec = a; });
      if (!sec && /\bson(?:uncu|ki)\S*/.test(l)) sec = b.adaylar[b.adaylar.length - 1];
      if (!sec) {
        var kel = l.replace(/['’]\S*/g, '').split(/\s+/).filter(function (w) { return w.length >= 3 && !/^(?:olan|olanı|olanını|kişi|kişiyi|bey|hanım)$/.test(w); });
        var es = b.adaylar.filter(function (a) { var al = low(a).split(/\s+/); return kel.some(function (w) { return al.some(function (x) { return x === w || x.indexOf(w) === 0 && w.length >= 4; }); }); });
        var ozgun = es.filter(function (a) { var al = low(a).split(/\s+/); return kel.some(function (w) { return b.adaylar.filter(function (z) { return low(z).split(/\s+/).indexOf(w) >= 0; }).length === 1 && al.indexOf(w) >= 0; }); });
        if (ozgun.length === 1) sec = ozgun[0]; else if (es.length === 1) sec = es[0];
      }
      if (!sec) { if (t.split(' ').length > 4 || KOMUT_GIBI.test(l)) { ctx.bekleyen = null; return null; } return { soru: 'Hangisini kastettiğini anlayamadım{ A}: ' + b.adaylar.join(', ') + '?' }; }
      ctx.bekleyen = null;
      return { metin: komut(b.eylem, sec, b.metin, b.eylem === 'whatsapp' ? 'whatsapp' : null) };
    }
    if (b.tur === 'kanal') {
      var k = kanalOf(l) || (/^(?:wp|vatsap|whatsapp|watsap)/.test(l) ? 'whatsapp' : /^(?:mesaj|sms|normal|kısa)/.test(l) ? 'sms' : null);
      if (!k) return null;
      ctx.bekleyen = null;
      if (b.coklu && b.coklu.length > 1) {
        var ekli = b.coklu.map(function (a) { return ek(a, 'e'); }).join(' ve ');
        return { metin: k === 'sms' ? ekli + ' SMS ile ' + b.metin + ' yaz' : "WhatsApp'tan " + ekli + ' ' + b.metin + ' yaz' };
      }
      return { metin: mesajKomutu(k, b.kisi, b.metin) };
    }
    if (t.split(' ').length > (b.tur === 'mesaj_metin' ? 25 : 4) || (b.tur !== 'mesaj_metin' && KOMUT_GIBI.test(l))) { ctx.bekleyen = null; return null; }
    if (b.tur === 'ara') { ctx.bekleyen = null; return { metin: ek(kok(t), 'i') + ' ara' }; }
    if (b.tur === 'rehber') { ctx.bekleyen = null; return { metin: ek(kok(t), 'in') + ' numarası ne' }; }
    if (b.tur === 'rota') { ctx.bekleyen = null; return { metin: temiz(t) + ' rota ayarla' }; }
    if (b.tur === 'cevap_metin') { ctx.bekleyen = null; return { metin: 'cevap ver: ' + temiz(t).replace(/\s+(?:yaz|de)$/i, '') }; }
    if (b.tur === 'mesaj_kisi') {
      var kisi = kok(t);
      if (b.metin) { ctx.bekleyen = null; return { metin: mesajKomutu(b.kanal || 'whatsapp', kisi, b.metin) }; }
      return soruSor(ctx, ek(bas(kisi), 'e') + ' ne yazayım{ A}?', { tur: 'mesaj_metin', kisi: bas(kisi), kanal: b.kanal });
    }
    if (b.tur === 'mesaj_metin') {
      ctx.bekleyen = null;
      var metin = temiz(t).replace(/\s+(?:yaz|de|gönder)$/i, '');
      if (!b.kanal) return soruSor(ctx, "WhatsApp'tan mı göndereyim, SMS ile mi{ A}?", { tur: 'kanal', kisi: b.kisi, metin: metin });
      return { metin: mesajKomutu(b.kanal, b.kisi, metin) };
    }
    return null;
  }

  /**
   * @param {string} metin  kullanıcının cümlesi
   * @param {object} ctx    sohbet ekranının bağlam nesnesi (bu fonksiyon günceller)
   * @param {{mesgul?:boolean}} o  mesgul: başka bir onay/taslak bekleniyorsa (motor onayı, hatırlatma taslağı) netleştirme cevabı aranmaz
   */
  function once(metin, ctx, o) {
    ctx = ctx || {}; o = o || {};
    var TR = root.AsilTR;
    var t = temiz(metin);
    if (TR && TR.fixAsr) t = TR.fixAsr(t);
    t = t.replace(/(\d)\s+(de|da|te|ta|e|a|ye|ya)(?=\s|$)/g, "$1'$2").replace(/^(?:hey\s+)?(?:aşil|asil|aşıl)[,!.\s]+/i, '');
    var l = low(t);
    var degisti = t !== temiz(metin);

    // 1) Sorulan sorunun cevabı
    if (!o.mesgul && ctx.bekleyen) { var c = cevapla(t, ctx); if (c) return c; }

    var kisi = guncelMi(ctx) ? ctx.kisi : null;
    var m;

    // 2) Düzeltme: "hayır, Ahmet Yılmaz'ı" / "Ahmet değil Mehmet" / "WhatsApp'tan değil SMS ile"
    if (ctx.son && guncelMi(ctx, DUZELTME_OMRU) && !o.mesgul && !/\b(?:adı|müşterim|kiracım|ortağım|değil mi)\b/i.test(t)) {
      var yeniKanal = null, yeniKisi = null;
      if ((m = l.match(/^(?:hayır|yok|yanlış|değil)[,.!]?\s+(.+)$/))) {
        var r = m[1].replace(/\s*(?:kastettim|demek istedim|olacak|olsun|diyorum|dedim)$/, '');
        if (/^(?:whats ?app|vatsap|sms|kısa mesaj)\S*\s*(?:ile|olarak)?$/.test(r) || /(?:değil)\s+\S*(?:sms|whats|kısa)/.test(r)) yeniKanal = kanalOf(r.replace(/^.*değil\s+/, ''));
        else if (r.split(' ').length <= 4 && !KOMUT_GIBI.test(r)) yeniKisi = kok(t.slice(t.length - m[1].length));
      } else if ((m = l.match(/^(.+?)\s+değil[,.]?\s+(.+?)$/))) {
        var sag = m[2].replace(/\s*(?:kastettim|olacak|olsun)$/, '');
        if (KANAL_RE.test(m[1]) && KANAL_RE.test(sag)) yeniKanal = kanalOf(sag);
        else if (sag.split(' ').length <= 4 && !KOMUT_GIBI.test(sag)) yeniKisi = kok(t.slice(t.length - m[2].length));
      }
      if (yeniKisi || yeniKanal) {
        var s = ctx.son, ys = komut(yeniKanal ? 'mesaj' : s.eylem, yeniKisi ? bas(yeniKisi) : s.kisi, s.metin, yeniKanal || s.kanal);
        if (ys) return { metin: ys, duzeltme: true, cikarim: true };
      }
    }

    // 3) Bağlam zamirleri
    var zamirAra = /^(?:onu|o kişiyi|onu da|onu bir daha|onu tekrar|onu hemen|tekrar|bir daha|yeniden|geri)\s+(?:ara|arar mısın|arasana|çevir|arayabilir misin)$/.test(l);
    var zamirMesaj = l.match(/^(?:bir de\s+)?(?:ona|o kişiye)\s+(?:de\s+|da\s+)?(?:((?:whats ?app|vatsap|wp)\S*|sms\S*|kısa mesaj\S*)\s+(?:ile\s+)?)?(.*?)\s*(?:diye\s+)?(yaz|gönder|mesaj at|mesaj gönder|at|söyle|ilet)$/);
    var zamirNo = /^(?:onun\s+)?(?:numarası|telefon numarası|telefonu)(?:\s+(?:ne|nedir|kaç|neydi))?$/.test(l) && /^onun|numarası (ne|nedir|neydi)$|^numarası$/.test(l);
    var ayni = l.match(/^(?:aynısını|aynı mesajı|bunu|onu|bu mesajı)\s+(.+?)\s+(?:de|da)\s+(?:gönder|yaz|at|ilet)$/);
    var tekrarEt = /^(?:tekrar et|tekrarla|bir daha yap|aynısını yap|son komutu tekrarla)$/.test(l);

    // Az önce okunan mesaja cevap ("ona tamam yaz", "geliyorum de"): bildirimden doğrudan, onaylı (köprü)
    var sm = ctx.sonMesaj && Date.now() - ctx.sonMesaj.zaman < 15 * 60000 && ctx.kisi === ctx.sonMesaj.kisi ? ctx.sonMesaj : null;
    if (sm && zamirMesaj && !zamirMesaj[1]) {
      var cm = temiz(zamirMesaj[2]).replace(/^mesaj\s*/, '');
      if (!cm) return soruSor(ctx, (sm.grup ? sm.kisi + ' grubuna' : ek(sm.kisi, 'e')) + ' ne yazayım{ A}?', { tur: 'cevap_metin' });
      return { metin: 'cevap ver: ' + cm };
    }
    if (sm && (m = t.match(/^(.{1,80}?)\s+de$/i)) && !KOMUT_GIBI.test(low(m[1])) && !/^(?:sen|bana|ona|o|ben|bu|şu)$/i.test(m[1])) return { metin: 'cevap ver: ' + temiz(m[1]) };

    if (zamirAra || zamirMesaj || zamirNo) {
      var eylem = zamirAra ? 'ara' : zamirMesaj ? 'mesaj' : 'rehber';
      if (!kisi) {
        if (eylem === 'ara' && /^(?:tekrar|bir daha|yeniden|geri)\s/.test(l) && ctx.sonArama && guncelMi({ zaman: ctx.sonArama.zaman })) kisi = ctx.sonArama.kisi;
        else if (eylem === 'ara' && /^geri\s/.test(l)) return { metin: 'en son arayanı geri ara' };
        else if (eylem === 'ara' && /^(?:tekrar|bir daha|yeniden)\s/.test(l)) return { metin: 'son arananı tekrar ara' };
        else return soruSor(ctx, 'Kimi kastettiğini bilemedim{ A}. Adını söyler misin?',
          eylem === 'ara' ? { tur: 'ara' } : eylem === 'rehber' ? { tur: 'rehber' } : { tur: 'mesaj_kisi', kanal: zamirMesaj[1] ? kanalOf(zamirMesaj[1]) : null, metin: temiz(zamirMesaj[2]) || null });
      }
      if (eylem === 'ara') return { metin: ek(kisi, 'i') + ' ara', cikarim: true };
      if (eylem === 'rehber') return { metin: ek(kisi, 'in') + ' numarası ne' };
      var kn = zamirMesaj[1] ? kanalOf(zamirMesaj[1]) : (ctx.kanal || null), mt = temiz(zamirMesaj[2]).replace(/^mesaj\s*/, '') || null;
      if (!mt) return soruSor(ctx, ek(kisi, 'e') + ' ne yazayım{ A}?', { tur: 'mesaj_metin', kisi: kisi, kanal: kn });
      if (!kn) return soruSor(ctx, "WhatsApp'tan mı göndereyim, SMS ile mi{ A}?", { tur: 'kanal', kisi: kisi, metin: mt });
      return { metin: mesajKomutu(kn, kisi, mt) };
    }
    if (ayni) {
      if (!ctx.son || !ctx.son.metin) return soruSor(ctx, 'Hangi mesajı göndereyim{ A}?', { tur: 'mesaj_metin', kisi: bas(kok(ayni[1])), kanal: ctx.kanal || null });
      return { metin: mesajKomutu(ctx.son.kanal || 'whatsapp', bas(kok(t.split(/\s+/).slice(1, -2).join(' ') || ayni[1])), ctx.son.metin) };
    }
    if (tekrarEt) {
      if (!ctx.sonMetin) return { soru: 'Tekrarlayacağım bir komut yok{ A}. Ne yapayım?' };
      return { metin: ctx.sonMetin };
    }

    // 4) Netleştirme: eksik bilgi
    if (/^(?:ara|birini ara|arama yap|telefon et|telefon aç|bir arama yap)$/.test(l)) return soruSor(ctx, 'Kimi arayayım{ A}?', { tur: 'ara' });
    if ((m = l.match(/^(?:(?:whats ?app|vatsap)\S*\s+|sms\s+(?:ile\s+)?|kısa mesaj\S*\s+)?(?:mesaj|sms)\s+(?:at|yaz|gönder|yolla)$|^(?:whats ?app|vatsap)\S*\s+(?:yaz|mesaj)$/)))
      return soruSor(ctx, 'Kime yazayım{ A}?', { tur: 'mesaj_kisi', kanal: kanalOf(l) });
    if (/^(?:rota|yol tarifi|navigasyon)(?:\s+(?:ayarla|oluştur|başlat|aç|ver))?$/.test(l)) return soruSor(ctx, 'Nereye gideceğiz{ A}?', { tur: 'rota' });
    if (/^(?:numara(?:sını)?\s+(?:ver|söyle|bul)|bir numara lazım)$/.test(l)) return soruSor(ctx, 'Kimin numarası{ A}?', { tur: 'rehber' });
    // "Ahmet'e geliyorum yaz" — kanal yok (telefon motoru bunu tanımaz): kanalı sor
    // Zamanlı mesaj: "yarın 9'da Ahmet'e günaydın yaz" → sohbet ekranı hatırlatma kurar, zamanı gelince mesajı hazırlar
    var zm = zamanliMesaj(t);
    if (zm) return { zamanli: zm };
    // Grup: "ofis grubuna toplantı iptal yaz" → WhatsApp (gruplar SMS'te yok)
    if ((m = t.match(/^(.+?)\s+grub(?:una|u['’]?na)\s+(.+?)\s+(?:diye\s+)?(?:yaz|mesaj at|gönder|ilet|söyle)$/i)) && !KANAL_RE.test(l))
      return { metin: "WhatsApp'tan " + m[1] + ' grubuna ' + dolayli(m[2]) + ' yaz' };
    // Birden çok alıcı: "Ahmet'e ve Mehmet'e toplantı iptal yaz"
    if (!KANAL_RE.test(l) && (m = t.match(/^((?:[^\s']+['’](?:y?[ae]),?\s+(?:ve\s+)?)+[^\s']+['’](?:y?[ae]))\s+(.+?)\s+(?:diye\s+)?(?:yaz|mesaj at|gönder|ilet|söyle)$/))) {
      var alicilar = m[1].split(/,?\s+(?:ve\s+)?/).map(function (x) { return bas(x.replace(/['’].*$/, '')); });
      if (alicilar.length >= 2) return soruSor(ctx, "WhatsApp'tan mı göndereyim, SMS ile mi{ A}?", { tur: 'kanal', kisi: alicilar.join(' ve '), coklu: alicilar, metin: dolayli(m[2]) });
    }
    if (!KANAL_RE.test(l) && (m = t.match(/^([^\s']+(?:\s+[^\s']+)?)['’](y?[ae])\s+(.+?)\s+(?:diye\s+)?(?:yaz|mesaj at|gönder|ilet|söyle|bildir|haber ver)$/))) {
      if (!/^(?:takvim|hatırlat|not|listeye?|deftere?)/i.test(m[1])) {
        var kk = bas(m[1]), mm = dolayli(temiz(m[3]));
        if (ctx.kanal && guncelMi(ctx)) return { metin: mesajKomutu(ctx.kanal, kk, mm) };
        return soruSor(ctx, "WhatsApp'tan mı göndereyim, SMS ile mi{ A}?", { tur: 'kanal', kisi: kk, metin: mm });
      }
    }
    if (!KANAL_RE.test(l) && (m = t.match(/^([^\s']+(?:\s+[^\s']+)?)['’](y?[ae])\s+(?:mesaj\s+)?(?:yaz|mesaj at|bir mesaj at)$/)))
      return soruSor(ctx, ek(bas(m[1]), 'e') + ' ne yazayım{ A}?', { tur: 'mesaj_metin', kisi: bas(m[1]), kanal: null });

    return degisti ? { metin: t } : null;
  }

  /**
   * Biten komuttan bağlamı öğrenir.
   * @param {string} metin  yönlendirilen (yeniden yazılmış olabilir) komut
   * @param {{src?:string, card?:object}} sonuc  route() cevabı; telefon kartındaki ad rehberdeki gerçek addır
   * @param {object} ctx
   * @param {{ayristir?:function}} [d]  telefon komutu ayrıştırıcı (köprü / motor)
   */
  function ogren(metin, sonuc, ctx, d) {
    if (!ctx) return;
    d = d || {};
    var P = root.AsilPhone, cmd = null, mk = null;
    try { cmd = P && P.parseCommand ? P.parseCommand(metin) : null; } catch (e) { cmd = null; }
    try { mk = d.ayristir ? d.ayristir(metin) : (root.AsilMotor && root.AsilMotor.ayristir ? root.AsilMotor.ayristir(metin) : null); } catch (e) { mk = null; }
    var eylem = null, kisi = null, mt = null, kanal = null;
    if (cmd && cmd.action === 'call') { eylem = 'ara'; kisi = cmd.who; }
    else if (cmd && cmd.action === 'whatsapp') { eylem = 'whatsapp'; kisi = cmd.who; mt = cmd.text || null; kanal = 'whatsapp'; }
    else if (mk && mk.tip === 'sms') { eylem = 'sms'; kisi = mk.kisi; mt = mk.metin || null; kanal = 'sms'; }
    else if (mk && mk.tip === 'whatsapp_mesaj') { eylem = 'whatsapp'; kisi = mk.kisi; mt = mk.metin || null; kanal = 'whatsapp'; }
    else if (mk && mk.tip === 'ara' && mk.kisi) { eylem = 'ara'; kisi = mk.kisi; }
    else if (mk && (mk.tip === 'whatsapp_bul' || mk.tip === 'whatsapp_ac') && mk.kisi) { eylem = 'bul'; kisi = mk.kisi; }
    else {
      var rm = String(metin).match(/^(.+?)['’]?(?:n[ıiuü]n|[ıiuü]n)\s+(?:telefon\s+)?numarası/i);
      if (rm) { eylem = 'rehber'; kisi = rm[1]; }
    }
    if (!eylem) return;
    var kart = sonuc && sonuc.card;
    var gercek = kart && (kart.type === 'phone' || kart.type === 'person') && kart.name && !/Uygulama|Haritalar|YouTube/.test(kart.sub || '') ? kart.name : null;
    if (gercek && /bulamadım/.test(String(sonuc.text || ''))) gercek = null;
    var ad = gercek || bas(kok(kisi || ''));
    if (!ad) return;
    var simdi = Date.now();
    ctx.kisi = ad; ctx.zaman = simdi;
    if (kanal) ctx.kanal = kanal;
    ctx.son = { eylem: eylem, kisi: ad, metin: mt, kanal: kanal };
    ctx.sonMetin = metin;
    if (eylem === 'ara') ctx.sonArama = { kisi: ad, zaman: simdi };
    ctx.bekleyen = null;
  }

  /** Köprü "Rehberde 2 kişi var" diye sorduğunda: cevap ("ikincisi", "Kaya olan") bu seçimle tamamlanır */
  /** Köprü bir şey sorduğunda (ör. "Ahmet'e ne yazayım?") cevabı bekle */
  function bekle(ctx, b) { if (ctx && b && b.tur) ctx.bekleyen = Object.assign({ zaman: Date.now() }, b); }
  function secimBekle(ctx, secim) { if (ctx && secim && secim.adaylar && secim.adaylar.length) ctx.bekleyen = { tur: 'secim', zaman: Date.now(), eylem: secim.eylem, adaylar: secim.adaylar.slice(), metin: secim.metin || null }; }

  /** Okunan mesajdan bağlam: "ona tamam yaz", "cevap ver" bu sohbete gider (kanal ve bildirim anahtarıyla) */
  function mesajBaglami(ctx, m) {
    if (!ctx || !m || !m.kisi) return;
    ctx.kisi = m.kisi; ctx.zaman = Date.now(); ctx.kanal = m.kanal === 'sms' ? 'sms' : m.kanal === 'whatsapp' ? 'whatsapp' : (ctx.kanal || null);
    ctx.son = { eylem: 'oku', kisi: m.kisi, metin: null, kanal: ctx.kanal };
    ctx.sonMesaj = { kisi: m.kisi, kanal: m.kanal, anahtar: m.anahtar || null, grup: !!m.grup, numara: m.numara || null, zaman: Date.now() };
    ctx.bekleyen = null;
  }

  root.AsilBaglam = { once: once, ogren: ogren, secimBekle: secimBekle, bekle: bekle, mesajBaglami: mesajBaglami, dolayli: dolayli, zamanliMesaj: zamanliMesaj, metinDuzenle: metinDuzenle, ek: ek, kok: kok, _komut: komut };
})(typeof window !== 'undefined' ? window : globalThis);
