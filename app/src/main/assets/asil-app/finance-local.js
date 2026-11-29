/*!
 * finance-local.js — Aşil sohbetinin finans soruları için yerel motoru.
 * Eon Finans kayıtlarını (localStorage 'denge.v2') TELEFONDA okur; hiçbir veri buluta gitmez.
 * Dönüş: null (finans sorusu değil) | { text, card?, needsFinanceApp? }
 */
(function (root) {
  'use strict';
  var AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var AYN = AY.map(function (a) { return fold(a); });
  var TL = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', maximumFractionDigits: 0 });
  var CATS = ['Market', 'Benzin', 'Kişisel harcama', 'Kira', 'Aidat', 'Kredi & taksit', 'Çek & senet', 'Vergi', 'Elektrik', 'Su',
    'Doğalgaz', 'İnternet', 'Telefon', 'Ulaşım', 'Sağlık', 'Eğitim', 'Eğlence', 'Ofis kirası', 'Personel', 'Danışman payı',
    'İlan paketi', 'Reklam', 'Muhasebe', 'Faturalar', 'Kırtasiye', 'Komisyon', 'Danışman', 'Eon Software', 'Diğer gelirler'];

  var BILL_CATS = ['Elektrik', 'Su', 'Doğalgaz', 'İnternet', 'Telefon', 'Faturalar'];

  function fold(s) {
    return String(s || '').toLocaleLowerCase('tr-TR').replace(/̇/g, '')
      .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
      .replace(/[^a-z0-9& ]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDays(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  function daysIn(y, m) { return new Date(y, m, 0).getDate(); }
  function money(n) { return TL.format(Math.round(n || 0)); }

  function load(storage) {
    try {
      var raw = (storage || root.localStorage).getItem('denge.v2');
      if (!raw) return null;
      var d = JSON.parse(raw);
      if (!d || !Array.isArray(d.tx)) return null;
      return { tx: d.tx, bills: d.bills || [], plans: d.plans || [] };
    } catch (e) { return null; }
  }

  // ---------- Dönem ----------
  function period(t, now) {
    var y = now.getFullYear(), m = now.getMonth() + 1, today = iso(now);
    var mm;
    if (/\bbugun\b/.test(t)) return { from: today, to: today, label: 'Bugün', phrase: 'bugun' };
    if (/\bdun\b/.test(t)) { var d = iso(addDays(now, -1)); return { from: d, to: d, label: 'Dün', phrase: 'dun' }; }
    if (/gecen hafta/.test(t)) {
      var s = addDays(now, -((now.getDay() + 6) % 7) - 7);
      return { from: iso(s), to: iso(addDays(s, 6)), label: 'Geçen hafta', phrase: 'gecen hafta' };
    }
    if (/bu hafta|haftalik/.test(t)) return { from: iso(addDays(now, -((now.getDay() + 6) % 7))), to: today, label: 'Bu hafta', phrase: 'bu hafta' };
    if ((mm = t.match(/son (\d{1,3}) gun/))) return { from: iso(addDays(now, -(+mm[1] - 1))), to: today, label: 'Son ' + mm[1] + ' gün', phrase: 'son ' + mm[1] + ' gun' };
    if (/gecen yil|gecen sene/.test(t)) return { from: (y - 1) + '-01-01', to: (y - 1) + '-12-31', label: (y - 1) + ' yılı', phrase: 'gecen yil' };
    if (/bu yil|bu sene|yillik/.test(t)) return { from: y + '-01-01', to: today, label: y + ' yılı', phrase: 'bu yil' };
    if (/gecen ay|onceki ay/.test(t)) {
      var py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1;
      return { from: py + '-' + pad(pm) + '-01', to: py + '-' + pad(pm) + '-' + pad(daysIn(py, pm)), label: AY[pm - 1] + ' ' + py, phrase: 'gecen ay' };
    }
    for (var i = 0; i < 12; i++) {
      if (new RegExp('\\b' + AYN[i] + '(da|de|ta|te|in|nin|daki|deki|ayi|ayinda)?\\b').test(t)) {
        var yy = (mm = t.match(/\b(20\d\d)\b/)) ? +mm[1] : (i + 1 > m ? y - 1 : y);
        return { from: yy + '-' + pad(i + 1) + '-01', to: yy + '-' + pad(i + 1) + '-' + pad(daysIn(yy, i + 1)), label: AY[i] + ' ' + yy, phrase: AYN[i] + ' ' + yy };
      }
    }
    return { from: y + '-' + pad(m) + '-01', to: today, label: 'Bu ay (' + AY[m - 1] + ')', isDefault: true, phrase: 'bu ay' };
  }

  function area(t) {
    if (/\bofis(in|te|e|i|teki)?\b|is yeri|isyeri/.test(t)) return 'ofis';
    if (/\bev(in|de|e|i|deki|e ait)?\b|evimiz|evim/.test(t)) return 'ev';
    return null;
  }
  function category(t) {
    var best = null, bestScore = 0;
    CATS.forEach(function (c) {
      var words = fold(c).replace(/&/g, ' ').split(' ').filter(Boolean);
      // Türkçe ünsüz yumuşaması: elektrik → elektriğe, market → markete
      // Kısa kelimeler (su, kira…) tam kelime + Türkçe ek ile eşleşir: "su" → "suya" evet, "sürer" hayır
      var ok = words.every(function (w) {
        return w.length <= 4 ? new RegExp('\\b' + w + '(y?[iuae]|n[iu]n|l[ae]ri?|y[ae]|d[ae]|t[ae])?\\b').test(t)
                             : new RegExp('\\b' + w.slice(0, -1)).test(t);
      });
      var score = words.length * 100 + words.join('').length;
      if (ok && score > bestScore) { best = c; bestScore = score; }
    });
    if (!best && /\bkredi|taksit/.test(t)) best = 'Kredi & taksit';
    if (!best && /\bcek|senet/.test(t)) best = 'Çek & senet';
    if (!best && /\bdogal ?gaz|\bgaz\b/.test(t)) best = 'Doğalgaz';
    return best;
  }
  function areaLabel(a) { return a === 'ev' ? 'Ev' : a === 'ofis' ? 'Ofis' : 'Ev + ofis'; }

  function inRange(x, p) { return x.date >= p.from && x.date <= p.to; }

  // ---------- Yaklaşan ödemeler (faturalar + planlar) ----------
  function events(d, from, to, now) {
    var out = [], today = iso(now), cur = today.slice(0, 7);
    d.plans.forEach(function (p) {
      if (!p || !p.date) return;
      var overdue = !p.done && p.date < from;
      if ((p.date >= from && p.date <= to) || overdue)
        out.push({ date: p.date, dir: p.dir, title: p.title || p.cat, amount: +p.amount, area: p.area, done: !!p.done });
    });
    d.bills.forEach(function (b) {
      if (!b || !b.day) return;
      var y = +from.slice(0, 4), m = +from.slice(5, 7);
      for (var k = 0; k < 3; k++) {
        var ym = y + '-' + pad(m), date = ym + '-' + pad(Math.min(b.day, daysIn(y, m)));
        var done = !!(b.paid && b.paid[ym]);
        if (!(b.since && date < b.since)) {
          if ((date >= from && date <= to) || (!done && date < from && ym === cur))
            out.push({ date: date, dir: 'out', title: b.name, amount: +b.amount, area: b.area, done: done, bill: true });
        }
        m++; if (m > 12) { m = 1; y++; }
        if (y + '-' + pad(m) > to.slice(0, 7)) break;
      }
    });
    return out.sort(function (a, b) { return a.date.localeCompare(b.date); });
  }

  function dayDiff(a, b) { return Math.round((new Date(a) - new Date(b)) / 86400000); }
  function whenText(date, today) {
    var dd = dayDiff(date, today);
    if (dd < 0) return (-dd) + ' gün gecikti';
    if (dd === 0) return 'Bugün';
    if (dd === 1) return 'Yarın';
    return dd + ' gün sonra';
  }

  // ---------- Ana giriş ----------
  var FIN = /harca|gider|masraf|odedim|odedik|odeme|fatura|gelir|kazan|tahsil|komisyon|\bnet\b|\bkar\b|zarar|bakiye|\bdurum|ozet|butce|finans|\bkira|aidat|elektri|dogalgaz|market|benzin|\bvade|borc|taksit|\bpara\b|\blira\b|kac tl|kasa|son \d* ?(islem|kayit)/;
  // Finans gibi görünen ama olmayan konular (hava durumu, kar yağışı, trafik, maç…)
  var NOT_FIN = /hava|sicaklik|yagmur|kar yag|kar yagi|karli|trafik|\bmac\b|skor|yol durumu|saat kac|deprem|oran[i]?\b|yasal|kanun|mevzuat|nasil hesaplan|ne demek|\bnedir\b|tavsiye|\boner/;

  function core(t, opts, slots) {
    var now = opts.now || new Date();

    var d = load(opts.storage);
    // Kayıt yazma isteği → finans ekranına yönlendir (onaylı akış orada)
    if (/\b(ekle|kaydet|gir|yaz)\b/.test(t) || /(harcadim|odedim|aldim|tahsil ettim|geldi)\b/.test(t) && /\d/.test(t)) {
      return { text: 'Yeni kaydı Eon Finans ekranında, onaylı adımlarla ekliyoruz. Açayım mı?', needsFinanceApp: true,
        card: { type: 'action', title: 'Kayıt ekle', button: 'Eon Finans\'ı aç', action: 'openFinance' } };
    }
    if (!d) return { text: 'Eon Finans\'ta henüz kayıt yok. Finans ekranındaki örnek veriler hesaba katılmaz.',
      card: { type: 'action', title: 'Eon Finans', button: 'Finans ekranını aç', action: 'openFinance' } };

    var p = period(t, now), a = area(t), c = category(t), today = iso(now);
    var cats = /kiraikisi/.test(t) ? ['Kira', 'Ofis kirası'] : c ? [c] : null;
    if (cats && cats.length > 1) c = null;
    var it = intentOf(t, c);
    slots.phrase = p.phrase; slots.area = a; slots.cat = cats && cats.length > 1 ? 'both' : c; slots.intent = it;
    // Belirsizlik: "kira" hem ev hem ofis kirası olabilir → tek soru sor
    if (c === 'Kira' && !a && !opts.noAsk && it === 'spend' &&
        d.tx.some(function (x) { return x && x.cat === 'Kira'; }) && d.tx.some(function (x) { return x && x.cat === 'Ofis kirası'; })) {
      slots.pending = 'kira';
      return { text: 'Ev kirası mı, ofis kirası mı?', ask: true,
        card: { type: 'action', title: 'Hangisi?', actions: [{ label: 'Ev kirası', act: 'say:Ev kirası' }, { label: 'Ofis kirası', act: 'say:Ofis kirası' }, { label: 'İkisi de', act: 'say:İkisi de' }] } };
    }
    var aWord = a && !(c && fold(c).indexOf(a) === 0) ? areaLabel(a).toLocaleLowerCase('tr-TR') + ' ' : '';
    var match = function (x) { return (!a || x.area === a) && (!cats || cats.indexOf(x.cat) >= 0); };

    var past = !p.isDefault && p.to < today;
    // Geçmiş dönemde fatura sorusu → o dönemin fatura giderleri ("Geçen ay faturalarım")
    if (past && /fatura/.test(t) && (!c || c === 'Faturalar')) {
      var bt = d.tx.filter(function (x) { return x && x.date && x.type === 'gider' && inRange(x, p) && (!a || x.area === a) && BILL_CATS.indexOf(x.cat) >= 0; });
      var bs = bt.reduce(function (s, x) { return s + (+x.amount || 0); }, 0);
      if (!bt.length) return { text: p.label + ' için fatura gideri kaydı yok.' };
      return { text: p.label + ' faturalar: ' + money(bs) + ' (' + bt.length + ' kayıt).',
        card: { type: 'stats', title: 'Faturalar · ' + p.label + ' · ' + areaLabel(a),
          stats: [{ label: 'Toplam', value: money(bs), tone: 'out' }, { label: 'Kayıt', value: String(bt.length) }],
          rows: topCats(bt).slice(0, 6).map(function (r) { return { left: r[0], right: money(r[1]) }; }), rowsTitle: 'Kalemler' } };
    }

    // Yaklaşan / geciken ödemeler
    if (!past && (/yaklasan|vadesi|\bvade|ne odeyecegim|odemelerim|odenecek|gecik|borcum|bekleyen|hatirlat/.test(t) ||
        (/fatura/.test(t) && !/harca|ne kadar/.test(t)))) {
      var to = iso(addDays(now, /bu hafta/.test(t) ? 7 : 14));
      var ev = events(d, today, to, now).filter(function (e) { return !e.done && (!a || e.area === a); });
      if (!ev.length) return { text: 'Önümüzdeki iki haftada bekleyen ödeme ya da tahsilat görünmüyor. 👍' };
      var outSum = ev.filter(function (e) { return e.dir !== 'in'; }).reduce(function (s, e) { return s + e.amount; }, 0);
      var late = ev.filter(function (e) { return e.date < today; }).length;
      return {
        text: (late ? late + ' geciken kalem var. ' : '') + 'Önümüzdeki 2 haftada ' + money(outSum) + ' ödeme bekliyor.',
        card: { type: 'list', title: 'Yaklaşan ödemeler' + (a ? ' · ' + areaLabel(a) : ''),
          rows: ev.slice(0, 8).map(function (e) {
            return { left: e.title, sub: whenText(e.date, today) + ' · ' + (e.dir === 'in' ? 'Tahsilat' : e.area === 'ev' ? 'Ev' : 'Ofis'),
              right: (e.dir === 'in' ? '+' : '−') + money(e.amount), tone: e.date < today ? 'late' : e.dir === 'in' ? 'in' : '' };
          }), more: ev.length > 8 ? (ev.length - 8) + ' kalem daha' : '' }
      };
    }

    var tx = d.tx.filter(function (x) { return x && x.date && inRange(x, p) && match(x); });
    var gider = tx.filter(function (x) { return x.type === 'gider'; });
    var gelir = tx.filter(function (x) { return x.type === 'gelir'; });
    var sum = function (l) { return l.reduce(function (s, x) { return s + (+x.amount || 0); }, 0); };

    // Son işlemler
    var mm = t.match(/son (\d{1,2})? ?(harcama|islem|kayit|gider)/);
    if (mm) {
      var n = +(mm[1] || 5);
      var list = d.tx.filter(function (x) { return x && x.date && match(x) && (mm[2] !== 'harcama' && mm[2] !== 'gider' || x.type === 'gider'); })
        .sort(function (x, y) { return y.date.localeCompare(x.date); }).slice(0, n);
      if (!list.length) return { text: 'Uygun kayıt bulamadım.' };
      return { text: 'Son ' + list.length + ' kayıt:', card: { type: 'list', title: 'Son kayıtlar',
        rows: list.map(function (x) { return { left: x.cat + (x.note ? ' · ' + x.note : ''), sub: x.date.split('-').reverse().join('.') + ' · ' + areaLabel(x.area),
          right: (x.type === 'gelir' ? '+' : '−') + money(x.amount), tone: x.type === 'gelir' ? 'in' : '' }; }) } };
    }

    var wantsIncome = /gelir|kazan|tahsil|komisyon|ciro/.test(t) && !/gider|harca/.test(t);
    var wantsNet = /net|kar\b|zarar|durum|ozet|bakiye|ne durumda|butce|kasa/.test(t) && !c;

    if (wantsNet || (!wantsIncome && !/harca|gider|masraf|odedim|ne kadar|kac tl/.test(t) && !c)) {
      var gi = sum(gelir), ge = sum(gider), net = gi - ge;
      return {
        text: p.label + ': ' + money(gi) + ' gelir, ' + money(ge) + ' gider. Net ' + (net >= 0 ? '+' : '−') + money(Math.abs(net)) + '.',
        card: { type: 'stats', title: p.label + ' · ' + areaLabel(a),
          stats: [{ label: 'Gelir', value: money(gi), tone: 'in' }, { label: 'Gider', value: money(ge), tone: 'out' },
                  { label: 'Net', value: (net >= 0 ? '+' : '−') + money(Math.abs(net)), tone: net >= 0 ? 'in' : 'out' }],
          rows: topCats(gider).slice(0, 4).map(function (r) { return { left: r[0], right: money(r[1]) }; }), rowsTitle: 'En çok gider' }
      };
    }

    var listT = wantsIncome ? gelir : gider, total = sum(listT);
    var what = (cats && cats.length > 1 ? 'Kira (ev + ofis)' : c ? c : wantsIncome ? 'Gelir' : 'Harcama');
    if (!listT.length) return { text: p.label + ' için ' + aWord + what.toLocaleLowerCase('tr-TR') + ' kaydı yok.' };
    var card = { type: 'stats', title: what + ' · ' + p.label + ' · ' + areaLabel(a),
      stats: [{ label: 'Toplam', value: money(total), tone: wantsIncome ? 'in' : 'out' }, { label: 'Kayıt', value: String(listT.length) }] };
    if (!c) { card.rows = topCats(listT).slice(0, 5).map(function (r) { return { left: r[0], right: money(r[1]) }; }); card.rowsTitle = 'Kategoriler'; }
    else { card.rows = listT.slice().sort(function (x, y) { return y.date.localeCompare(x.date); }).slice(0, 5)
      .map(function (x) { return { left: x.date.split('-').reverse().join('.'), sub: x.note || areaLabel(x.area), right: money(x.amount) }; }); card.rowsTitle = 'Son kayıtlar'; }
    return { text: p.label + ' ' + aWord + what.toLocaleLowerCase('tr-TR') + ': ' + money(total) + ' (' + listT.length + ' kayıt).', card: card };
  }

  // ---------- Niyet ve takip soruları (yerel bağlam) ----------
  function intentOf(t, c) {
    if (/\b(ekle|kaydet|gir|yaz)\b/.test(t) || /(harcadim|odedim|aldim|tahsil ettim|geldi)\b/.test(t) && /\d/.test(t)) return 'write';
    if (/son \d* ?(harcama|islem|kayit|gider)/.test(t)) return 'last';
    if (/yaklasan|vadesi|\bvade|ne odeyecegim|odemelerim|odenecek|gecik|borcum|bekleyen|hatirlat/.test(t)) return 'upcoming';
    if (/fatura/.test(t) && !/harca|ne kadar/.test(t)) return 'bills';
    if (/gelir|kazan|tahsil|komisyon|ciro/.test(t) && !/gider|harca/.test(t)) return 'income';
    if (!c && /\bnet\b|\bkar\b|zarar|\bdurum|ozet|bakiye|ne durumda|butce|kasa/.test(t)) return 'net';
    if (c || /harca|gider|masraf|odedim|ne kadar|kac tl/.test(t)) return 'spend';
    return null;
  }
  var INTENT_WORDS = { spend: 'ne kadar harcadim', income: 'gelir ne kadar', net: 'durum ozet', upcoming: 'yaklasan odemeler',
    bills: 'faturalar', last: 'son 5 islem' };
  var FOLLOW_START = /^(peki|ya|ve|bir de|bi de|ayni|o zaman)\b/;

  /** Kısa takip cümlesi mi? ("Peki geçen ay?", "Ofisin?", "Ya market?", "İkisi de") */
  function isFollow(t, ctx) {
    if (!ctx || NOT_FIN.test(t)) return false;
    var words = t.split(' ').filter(Boolean);
    if (words.length > 6) return false;
    if (ctx.pending && /^(ev|ofis|evin|ofisin|ev kirasi|ofis kirasi|ikisi( de)?|her ikisi|ikisini)\b/.test(t)) return true;
    var hasSlot = !period(t, new Date()).isDefault || /\bbu ay\b/.test(t) || !!area(t) || !!category(t);
    var it = intentOf(t, category(t));
    return hasSlot && (!it || it === 'spend' && !/harca|odedim|ne kadar/.test(t) || FOLLOW_START.test(t));
  }

  function synth(t, ctx) {
    var p = period(t, new Date()), a = area(t), c = category(t), it = intentOf(t, c);
    var explicitPeriod = !p.isDefault || /\bbu ay\b/.test(t);
    var cat = c, ar = a;
    if (ctx.pending === 'kira') {
      if (/ikisi|her ikisi/.test(t)) cat = 'kiraikisi';
      else if (a === 'ofis' || /ofis kirasi/.test(t)) { cat = 'Ofis kirası'; ar = 'ofis'; }
      else if (a === 'ev' || /ev kirasi/.test(t)) { cat = 'Kira'; ar = 'ev'; }
    }
    if (!cat && ctx.cat && (!it || it === 'spend')) cat = ctx.cat === 'both' ? 'kiraikisi' : ctx.cat;
    if (!ar && ctx.area && !(cat && cat !== ctx.cat && /kira/.test(fold(cat)))) ar = ctx.area;
    // Ev ↔ ofis değişince kira kategorisini çevir
    if (cat === 'Kira' && ar === 'ofis') cat = 'Ofis kirası';
    if (cat === 'Ofis kirası' && ar === 'ev') cat = 'Kira';
    var intent = it && it !== 'spend' ? it : (cat ? 'spend' : (it || ctx.intent || 'net'));
    return [explicitPeriod ? p.phrase : (ctx.phrase || 'bu ay'), ar || '', cat ? (cat === 'kiraikisi' ? 'kiraikisi' : fold(cat)) : '', INTENT_WORDS[intent] || '']
      .join(' ').replace(/\s+/g, ' ').trim();
  }

  /**
   * opts.context: önceki finans cevabının ctx'i (5 dk geçerli). Dönüşe ctx eklenir; follow=true ise takip sorusuydu.
   */
  function answer(text, opts) {
    opts = opts || {};
    var now = opts.now || new Date();
    var ctx = opts.context && (Date.now() - (opts.context.at || 0) < 5 * 60000) ? opts.context : null;
    var t = fold(text), follow = false;
    if (isFollow(t, ctx)) { t = synth(t, ctx); follow = true; }
    else {
      if (!FIN.test(t) || NOT_FIN.test(t)) return null;
      // Telefon komutları ve genel sorular finans sayılmasın
      if (/\b(ara|aramak|whatsapp|mesaj at|cal|rota)\b/.test(t) && !/\bharca|gider|gelir|odeme\b/.test(t)) return null;
    }
    var slots = {};
    var r = core(t, opts, slots);
    if (!r) return null;
    r.follow = follow;
    r.ctx = { at: Date.now(), phrase: slots.phrase, area: slots.area, cat: slots.cat, intent: slots.intent, pending: slots.pending || null };
    return r;
  }

  function topCats(list) {
    var m = {};
    list.forEach(function (x) { m[x.cat] = (m[x.cat] || 0) + (+x.amount || 0); });
    return Object.keys(m).map(function (k) { return [k, m[k]]; }).sort(function (a, b) { return b[1] - a[1]; });
  }

  root.AsilFinanceLocal = { answer: answer, fold: fold, period: period, load: load, isFinance: function (t) { return FIN.test(fold(t)); } };
})(typeof window !== 'undefined' ? window : globalThis);
