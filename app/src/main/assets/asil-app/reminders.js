/*!
 * reminders.js — "yarın saat 3'te Ahmet'i aramayı hatırlat", "10 dakika sonra ocağı hatırlat", "sabah 7'de uyandır",
 * "hatırlatmalarım neler", "hatırlatmayı iptal et" cümlelerini çözer (saf fonksiyon, test edilebilir).
 * Saat dilimi: Europe/Istanbul (UTC+3). Hatırlatmalar telefonda saklanır (Reminders.kt), buluta gitmez.
 */
(function (root) {
  'use strict';
  var TR = function () { return root.AsilTR; };
  function low(t) { return String(t || '').toLocaleLowerCase('tr-TR').replace(/[’]/g, "'").replace(/\s+/g, ' ').trim(); }
  function W(p) { return new RegExp('(?:^|\\s)(?:' + p + ")(?=$|[\\s.,?!'])"); }
  var SFX = "(?:['’]?(?:d[ae]|t[ae]|y[ae]|[ae]|ta|te))?";   // 3'te, 7'de, 15:30'da

  var TRIGGER = /hatırlat|hatırlatma kur|alarm kur|alarm ayarla|alarmı .*kur|alarmı? kur|alarm$|uyandır|uyar beni|beni uyar|^beni .*kaldır$/;
  // Alarmlar saat uygulamasında (köprü açar); burada yalnız Aşil hatırlatmaları
  var LIST = /^(?:(?:bütün|tüm|kurulu|bekleyen)\s+)?(?:hatırlatmalar(?:ım|ımı)?)(?:\s+(?:neler|ne|hangileri|göster|listele|var mı))?\s*\??$|(?:hangi|ne)\s+hatırlatma(?:lar)?(?:ım)?\s+var|hatırlat(?:ma|ıcı)lar(?:ım)?ı?\s+(?:göster|listele|oku)|kurduğum\s+(?:hatırlatma|hatırlatıcı)|ne(?:ler)?\s+hatırlatacaksın|^hatırlat(?:ma|ıcı)larım\s*\??$/;
  // Aşama 5: tek tek iptal ve erteleme
  var CANCEL_ONE = /^(.+?)\s+hatırlat(?:ma|ıcı)s?(?:ını|ı|ini|i)\s+(?:iptal\s+et|sil|kaldır)$/;
  var MOVE = /^(?:(.+?)\s+)?hatırlat(?:ma|ıcı)\S*\s+(.+?)\s+(?:ertele|al|kaydır|taşı)$/;
  var SNOOZE = /^(?:(\d+|bir|yarım|on|beş|on beş|yirmi|otuz)\s+(dakika|saat)\s+)?(?:daha\s+)?ertele$/;
  var CANCEL = /hatırlat(?:ma|ıcı)(?:yı|ları|larımı|mı|ıları)?\s+(?:iptal\s+et|sil|kaldır|temizle)|(?:son|bütün|tüm)\s+hatırlat(?:ma|ıcı)\S*\s+(?:iptal|sil|kaldır|temizle)/;

  /** Saat ifadesi: {h, m, part, expr} ya da null */
  function clock(t) {
    var m, part = '';
    var P = /(sabah|öğle(?:n|yin)?|öğleden sonra|ikindi|akşam(?:üstü)?|gece)/;
    var pm = t.match(W(P.source.slice(1, -1)));
    if (pm) part = pm[0].trim();
    if ((m = t.match(new RegExp('(?:saat\\s+)?(\\d{1,2})[:.](\\d{2})' + SFX + '(?=$|[\\s.,?!])'))))
      return { h: +m[1], m: +m[2], part: part, explicit24: +m[1] > 12 || /^0/.test(m[1]), expr: m[0] };
    if ((m = t.match(new RegExp('(?:saat\\s+)?(\\d{1,2})\\s*buçuk' + "(?:['’]?t[ae])?" + '(?=$|[\\s.,?!])'))))
      return { h: +m[1], m: 30, part: part, explicit24: +m[1] > 12, expr: m[0] };
    if ((m = t.match(new RegExp('(?:saat\\s+)?(\\d{1,2})\\s*(?:ç?eyrek\\s+geçe|ü?çeyrek\\s+geçe)'))))
      return { h: +m[1], m: 15, part: part, explicit24: false, expr: m[0] };
    if ((m = t.match(new RegExp('saat\\s+(\\d{1,2})' + SFX + '(?=$|[\\s.,?!])'))) ||
        (m = t.match(new RegExp('(?:^|\\s)(\\d{1,2})' + "['’](?:d[ae]|t[ae])" + '(?=$|[\\s.,?!])'))) ||
        (part && (m = t.match(new RegExp(P.source + '\\s+(?:saat\\s+)?(\\d{1,2})' + SFX + '(?=$|[\\s.,?!])'))) && (m = [m[0], m[2]])))
      return { h: +m[1], m: 0, part: part, explicit24: +m[1] > 12, expr: m[0] };
    if (part) return { h: { 'sabah': 9, 'öğle': 12, 'öğlen': 12, 'öğleyin': 12, 'öğleden sonra': 15, 'ikindi': 16, 'akşam': 19, 'akşamüstü': 18, 'gece': 22 }[part] || 9, m: 0, part: part, guessed: true, expr: pm[0] };
    return null;
  }
  function to24(c) {
    var h = c.h;
    if (c.explicit24 || c.guessed) return h;
    if (/akşam|öğleden sonra|ikindi/.test(c.part)) return h < 12 ? h + 12 : h;
    if (/gece/.test(c.part)) return h >= 6 && h < 12 ? h + 12 : h === 12 ? 0 : h;
    if (/öğle/.test(c.part)) return h < 6 ? h + 12 : h;
    if (/sabah/.test(c.part)) return h === 12 ? 0 : h;
    return h;   // belirsiz: karar resolve()'da
  }

  /** İçerik: tetik ve zaman ifadeleri çıkarılır; "aramayı" → "aramak" */
  function content(raw, t, exprs) {
    var s = t.replace(/(?:^|\s)bu\s+(?=akşam|sabah|gece|öğle)/g, ' ');
    exprs.forEach(function (e) { if (e) s = s.replace(e, ' '); });
    s = s.replace(/(?:^|\s)(?:bana|beni|lütfen|aşil|baba|diye|için|tekrar|bir\s+de)(?=$|\s)/g, ' ')
      .replace(/(?:hatırlatır\s+mısın|hatırlatabilir\s+misin|hatırlatma\s+kur|hatırlat(?:ır mısın)?|alarm\s+(?:kur|ayarla)|uyandır(?:ır mısın)?|uyar(?:ır mısın)?|alarmı?|kaldır$|erkenden)/g, ' ')
      .replace(/(?:^|\s)(?:saat|bugün|yarın|öbür gün|haftaya|gelecek hafta|önümüzdeki hafta|sonra|günü|akşam|sabah|öğlen|öğleden|gece)(?=$|\s)/g, ' ')
      .replace(/[,.!?]+/g, ' ').replace(/\s+/g, ' ').trim();
    s = s.replace(/(\S+?)(m[ae])(y[ıi])$/, function (_, stem, ma) { return stem + (ma === 'ma' ? 'mak' : 'mek'); });   // aramayı → aramak
    s = s.replace(/(\S+?)(m[ae])(m)$/, function (_, stem, ma) { return stem + (ma === 'ma' ? 'mak' : 'mek'); });       // ilacımı içmem → içmek (kaba)
    if (!s) return '';
    return s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1);
  }

  // "üçte", "on birde", "yedi buçukta" → "3'te", "11'de", "7 buçukta"
  var HW = { 'on iki': 12, 'on bir': 11, 'bir': 1, 'iki': 2, 'üç': 3, 'dört': 4, 'beş': 5, 'altı': 6, 'yedi': 7, 'sekiz': 8, 'dokuz': 9, 'on': 10 };
  function hourWords(t) {
    return t.replace(/(^|\s)(on iki|on bir|bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on)(?:['’]?(d[ae]|t[ae])|(\s+buçuk))(?=$|[\s.,?!])/g,
      function (_, sp, w, sfx, half) { return sp + HW[w] + (sfx ? "'" + sfx : half); });
  }
  function istanbulMs(y, mo, d, h, mi) { return Date.UTC(y, mo, d, h - 3, mi); }   // İstanbul duvar saati → UTC ms

  /**
   * @returns {null | {kind:'list'} | {kind:'cancel'} | {kind:'remind', at:number, text:string, when:string, guessed?:boolean}
   *   | {kind:'alarm', hour:number, minute:number, label:string, when:string} | {kind:'ask', text:string, missing:'time'|'text'}}
   */
  function temizle(s) { return s ? String(s).replace(/\b(?:yarınki|bugünkü|akşamki|sabahki|son|benim|olan)\b/g, ' ').replace(/['’]\S*/g, '').replace(/\s+/g, ' ').trim() || null : null; }

  function parse(text, now) {
    var t = hourWords(low(text));
    if (!t) return null;
    if (LIST.test(t)) return { kind: 'list' };
    var mm;
    if ((mm = t.match(SNOOZE))) return { kind: 'move', match: null, to: mm[1] ? mm[1] + ' ' + mm[2] : '10 dakika', snooze: true };
    if ((mm = t.match(MOVE)) && !/^(?:bütün|tüm)$/.test(mm[1] || '')) return { kind: 'move', match: temizle(mm[1]), to: mm[2] };
    if ((mm = t.match(CANCEL_ONE)) && !/^(?:son|bütün|tüm|bu|o)$/.test(mm[1])) return { kind: 'cancel', all: false, match: temizle(mm[1]) };
    if (CANCEL.test(t)) return { kind: 'cancel', all: /bütün|tüm|hepsi|larımı|ları/.test(t) };
    if (!TRIGGER.test(t)) return null;
    if (/\?\s*$/.test(t) && !/hatırlatır\s+mısın|hatırlatabilir\s+misin|uyandırır\s+mısın/.test(t) && /(?:mi|mı|mu|mü)(?:sin|sın|sun|sün)?\s*\?$/.test(t)) return null;   // "hatırlatma kurabiliyor musun?" → bilgi sorusu
    var alarm = /uyandır|alarm|^beni .*kaldır$/.test(t);
    var T = TR(), nowMs = now ? +new Date(now) : Date.now();
    var n = T && T.numbers ? T.numbers(t.replace(/(^|\s)bir\s+(saat|dakika|dk)(?=\s)/g, '$11 $2')) : t;
    n = n.replace(/(\d{1,2}\s+(?:ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık))(?:['’]?(?:t[ae]|d[ae]|ında|inde|ünde|unda|nda|nde))(?=$|\s)/g, '$1');
    var base = T.trNow(nowMs);   // İstanbul duvar saati (yerel alanlarda)
    var exprs = [], at = null, when = '', guessed = false;

    // 1) göreli: "10 dakika sonra", "yarım saat sonra", "1.5 saat sonra", "2 saat 15 dakika sonra"
    var rel = n.match(/(?:(\d+(?:[.,]5)?|yarım)\s*saat\s*)?(?:(\d+)\s*(?:dakika|dk)\s*)?(?:sonra|içinde)(?=$|\s)/);
    if (rel && (rel[1] || rel[2])) {
      var hrs = rel[1] === 'yarım' ? 0.5 : rel[1] ? parseFloat(rel[1].replace(',', '.')) : 0, mins = rel[2] ? +rel[2] : 0;
      var total = Math.round(hrs * 60 + mins);
      if (total > 0 && total <= 7 * 24 * 60) {
        at = nowMs + total * 60000; exprs.push(rel[0]);
        when = total < 60 ? total + ' dakika sonra' : (total % 60 ? Math.floor(total / 60) + ' saat ' + total % 60 + ' dakika sonra' : total / 60 + ' saat sonra');
        // içerik metninden göreli ifadenin yazıyla halini de çıkar
        exprs.push(/(?:yarım|bir|iki|üç|dört|beş|on|on beş|yirmi|otuz|kırk|elli|\d+)(?:\s+buçuk)?\s*(?:saat|dakika|dk)(?:\s+(?:\S+\s+)?(?:dakika|dk))?\s*(?:sonra|içinde)/);
      }
    }
    // 2) gün + saat
    if (at == null) {
      var day = T.date(n, nowMs), c = clock(n);
      if (day) exprs.push(/(?:haftaya|gelecek hafta|önümüzdeki hafta|bu)?\s*(?:bugün|yarın|öbür gün|ertesi gün|yarından sonra|pazartesi|salı|çarşamba|perşembe|cuma|cumartesi|pazar)(?:\s+günü)?|\d{1,2}\s+(?:ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)\S*|ayın\s+\d{1,2}\S*/);
      if (!day && !c) return { kind: 'ask', missing: 'time', alarm: alarm, text: content(text, n, []) };
      if (c) exprs.push(c.expr);
      var y, mo, d;
      if (day) { var p = day.iso.split('-'); y = +p[0]; mo = +p[1] - 1; d = +p[2]; }
      else { y = base.getFullYear(); mo = base.getMonth(); d = base.getDate(); }
      var h = c ? to24(c) : 9, mi = c ? c.m : 0;
      if (h > 23 || mi > 59) return { kind: 'ask', missing: 'time', alarm: alarm, text: content(text, n, exprs) };
      guessed = !c || !!c.guessed;
      var ambiguous = c && !c.explicit24 && !c.part && !c.guessed && c.h >= 1 && c.h <= 12;
      if (ambiguous && c.h <= 6) h = c.h + 12;                                    // "saat 3'te" → 15:00
      at = istanbulMs(y, mo, d, h, mi);
      if (ambiguous && c.h >= 7 && c.h <= 11 && at <= nowMs && istanbulMs(y, mo, d, h + 12, mi) > nowMs) { h += 12; at = istanbulMs(y, mo, d, h, mi); }   // sabah geçtiyse akşam
      if (!day && at <= nowMs) { at += 86400000; }                              // saat bugün geçtiyse yarın
      if (at <= nowMs) return { kind: 'ask', missing: 'past', alarm: alarm, text: content(text, n, exprs) };
      var dd = T.trNow(at), today = T.trNow(nowMs), tomorrow = T.trNow(nowMs + 86400000);
      var same = function (a, b) { return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); };
      var dayWord = same(dd, today) ? 'bugün' : same(dd, tomorrow) ? 'yarın' : dd.getDate() + ' ' + T.AY[dd.getMonth()] + ' ' + T.GUN[dd.getDay()];
      when = dayWord + ' saat ' + String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0');
      if (alarm && (dayWord === 'bugün' || dayWord === 'yarın') && !/hatırlat/.test(t))
        return { kind: 'alarm', hour: h, minute: mi, label: content(text, n, exprs) || 'Aşil alarmı', when: when, guessed: guessed };
    }
    var body = content(text, n, exprs);
    if (!body) return { kind: 'ask', missing: 'text', at: at, when: when, alarm: alarm };
    return { kind: 'remind', at: at, text: body, when: when, guessed: guessed };
  }

  root.AsilReminder = { parse: parse, clock: clock };
})(typeof window !== 'undefined' ? window : globalThis);
