/*!
 * Türkçe yazılı sayılar, göreli tarihler ve sık ses tanıma hataları (saf fonksiyonlar).
 *  AsilTR.numbers("bin iki yüz elli lira")  → "1250 lira"
 *  AsilTR.date("haftaya cuma", now)         → { iso: "2026-12-04", label: "4 Aralık Cuma" }
 *  AsilTR.fixAsr("vatsaptan yaz")           → "whatsapptan yaz"
 * Saat dilimi: Europe/Istanbul (UTC+3, yaz saati yok).
 */
(function (root) {
  'use strict';
  var ONES = { 'sıfır': 0, 'bir': 1, 'iki': 2, 'üç': 3, 'dört': 4, 'beş': 5, 'altı': 6, 'yedi': 7, 'sekiz': 8, 'dokuz': 9 };
  var TENS = { 'on': 10, 'yirmi': 20, 'otuz': 30, 'kırk': 40, 'elli': 50, 'altmış': 60, 'yetmiş': 70, 'seksen': 80, 'doksan': 90 };
  var SCALES = { 'bin': 1e3, 'milyon': 1e6, 'milyar': 1e9 };
  var AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

  function isNumWord(w) { return w in ONES || w in TENS || w === 'yüz' || w in SCALES || w === 'buçuk'; }

  /** Ardışık sayı kelimelerini rakama çevirir. Tek başına "bir" (bir şey, bir fıkra) değiştirilmez. */
  function numbers(text) {
    var words = String(text || '').split(/(\s+)/), out = [], i = 0;
    while (i < words.length) {
      var w = words[i].toLocaleLowerCase('tr-TR');
      if (!isNumWord(w)) { out.push(words[i]); i++; continue; }
      // sayı dizisini topla (aradaki boşluklarla)
      var j = i, seq = [];
      while (j < words.length) {
        var x = words[j].toLocaleLowerCase('tr-TR');
        if (/^\s+$/.test(words[j])) { j++; continue; }
        if (!isNumWord(x)) break;
        seq.push(x); j++;
      }
      // sondaki boşlukları geri ver
      while (j > i && /^\s+$/.test(words[j - 1])) j--;
      if (seq.length === 1 && (seq[0] === 'bir' || seq[0] === 'on' || seq[0] === 'buçuk')) { out.push(words[i]); i++; continue; }
      var total = 0, cur = 0, half = false;
      seq.forEach(function (x) {
        if (x in ONES) cur += ONES[x];
        else if (x in TENS) cur += TENS[x];
        else if (x === 'yüz') cur = (cur || 1) * 100;
        else if (x === 'buçuk') half = true;
        else if (x in SCALES) { total += (cur || 1) * SCALES[x]; cur = 0; if (half) { total += SCALES[x] / 2; half = false; } }
      });
      total += cur;
      if (half) total += 0.5;
      out.push(String(total));
      i = j;
    }
    return out.join('');
  }

  // ---------- tarih (Europe/Istanbul) ----------
  function trNow(now) {
    var d = now ? new Date(now) : new Date();
    // UTC+3 sabit: İstanbul'un duvar saatini UTC alanlarında tut
    return new Date(d.getTime() + (3 * 60 + d.getTimezoneOffset()) * 60000);
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function add(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function label(d) { return d.getDate() + ' ' + AY[d.getMonth()] + ' ' + GUN[d.getDay()]; }
  /** Türkçe uyumlu kelime sınırı */
  function W(p) { return new RegExp('(?:^|\\s)' + p + "(?=$|[\\s.,?!'’])"); }
  var GUNN = ['pazar', 'pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi'];

  /** Metindeki göreli tarihi çözer; yoksa null. */
  function date(text, now) {
    var t = numbers(String(text || '').toLocaleLowerCase('tr-TR'));
    var base = trNow(now); base.setHours(0, 0, 0, 0);
    var m, d = null;
    // Not: JS'de \b Türkçe harflerde (ö, ü, ı…) çalışmaz; kelime sınırı için boşluk/başlangıç/son kullanılır
    if (W('bugün').test(t)) d = base;
    else if (W('yarın').test(t)) d = add(base, 1);
    else if (W('(?:öbür gün|ertesi gün|yarından sonra)').test(t)) d = add(base, 2);
    else if (W('dün').test(t)) d = add(base, -1);
    else if ((m = t.match(/(\d{1,2})\s*gün\s*sonra/))) d = add(base, +m[1]);
    else if ((m = t.match(/(\d{1,2})\s*hafta\s*sonra/))) d = add(base, 7 * m[1]);
    else if ((m = t.match(W('(haftaya|gelecek hafta|önümüzdeki hafta|bu)\\s+(pazartesi|salı|çarşamba|perşembe|cuma|cumartesi|pazar)')))) {
      var target = GUNN.indexOf(m[2]), cur = base.getDay();
      var monThis = add(base, -((cur + 6) % 7));                 // bu haftanın pazartesisi
      var offs = (target + 6) % 7;                              // pazartesi=0 … pazar=6
      d = add(monThis, offs + (m[1] === 'bu' ? 0 : 7));
      if (m[1] === 'bu' && d < base) d = add(d, 7);              // "bu cuma" geçtiyse gelecek cuma
    } else if ((m = t.match(W('(pazartesi|salı|çarşamba|perşembe|cuma|cumartesi|pazar)(?:\\s+günü)?')))) {
      var tg = GUNN.indexOf(m[1]), diff = (tg - base.getDay() + 7) % 7;
      d = add(base, diff === 0 ? 7 : diff);                     // en yakın gelecek gün
    } else if ((m = t.match(/\bayın\s+(\d{1,2})/)) || (m = t.match(/\b(\d{1,2})['’]?(?:s[iıuü]|[iıuü]|n[dt][ae])?\s*(?:ında|inde|ünde|unda)?\s*$/)) && /ayın/.test(t)) {
      var day = +m[1];
      d = new Date(base.getFullYear(), base.getMonth(), day);
      if (day < base.getDate()) d = new Date(base.getFullYear(), base.getMonth() + 1, day);  // geçtiyse gelecek ay
    } else if ((m = t.match(/\b(\d{1,2})\s+(ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)\b/))) {
      var mo = AY.map(function (a) { return a.toLocaleLowerCase('tr-TR'); }).indexOf(m[2]);
      d = new Date(base.getFullYear(), mo, +m[1]);
      if (d < base) d = new Date(base.getFullYear() + 1, mo, +m[1]);
    }
    return d ? { iso: iso(d), label: label(d) } : null;
  }

  // ---------- sık ses tanıma hataları (yalnız komut kelimeleri; isim/kategori değiştirilmez) ----------
  // Büyük/küçük harf duyarsız; yalnız komut ve marka kelimeleri (kişi adlarına dokunulmaz)
  var ASR = [[/\b(?:vat|vats|wats|whats|vots|wots|uots)\s?(?:sap|app|ap)\b/gi, 'whatsapp'], [/\bwhatsap\b/gi, 'whatsapp'], [/\bvatsab/gi, 'whatsapp'],
             [/\byu\s?tu[pb]e?\b|\byoutub\b|\byutup\b/gi, 'youtube'], [/\binsta\b|\binsta\s?g[ıi]ram\b/gi, 'instagram'], [/\bharita lar\b/gi, 'haritalar'],
             [/\b(?:blu\s?tut|blu\s?tooth|bluetut|blutus)\b/gi, 'bluetooth'], [/\b(?:vay\s?fay|vayfay|vi\s?fi|wi\s?fi|vay fi)\b/gi, 'wifi'],
             [/\b(?:es\s?em\s?es|esemes|s\s?m\s?s)\b/gi, 'SMS'], [/\balarım\b/gi, 'alarm'], [/\bfener i\b/gi, 'feneri'],
             [/\bspoti\s?fay\b|\bspotifay\b/gi, 'Spotify'], [/\btelegıram\b/gi, 'Telegram'], [/\bsahibinden\s?\.?\s?com\b/gi, 'sahibinden'],
             [/\b(?:jimeyl|cimeyl|ci meyl)\b/gi, 'Gmail'], [/\byoutube müzük\b/gi, 'YouTube Müzik']];
  function fixAsr(text) {
    var t = String(text || '');
    ASR.forEach(function (r) { t = t.replace(r[0], r[1]); });
    return t;
  }

  root.AsilTR = { numbers: numbers, date: date, fixAsr: fixAsr, trNow: trNow, AY: AY, GUN: GUN };
})(typeof window !== 'undefined' ? window : globalThis);
