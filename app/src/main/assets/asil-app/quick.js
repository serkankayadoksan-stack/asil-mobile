/*!
 * Kotasız yerel cevaplar: saat, tarih, hesaplama, yüzde, birim dönüşümü.
 * Hiçbiri buluta gitmez. Dönüş: null | { text }
 */
(function (root) {
  'use strict';
  var TR = root.AsilTR;
  function fmt(n) {
    var r = Math.round(n * 100) / 100;
    return r.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
  }
  function num(s) { return parseFloat(String(s).replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')); }

  var UNITS = [
    // [kaynak regex, hedef regex, çarpan, kaynak adı, hedef adı]
    [/km|kilometre/, /mil/, 0.621371, 'km', 'mil'], [/mil/, /km|kilometre/, 1.609344, 'mil', 'km'],
    [/dönüm/, /metrekare|m2|m²/, 1000, 'dönüm', 'm²'], [/metrekare|m2|m²/, /dönüm/, 0.001, 'm²', 'dönüm'],
    [/hektar/, /dönüm/, 10, 'hektar', 'dönüm'], [/dönüm/, /hektar/, 0.1, 'dönüm', 'hektar'],
    [/hektar/, /metrekare|m2|m²/, 10000, 'hektar', 'm²'], [/metrekare|m2|m²/, /hektar/, 0.0001, 'm²', 'hektar'],
    [/ton/, /kilo|kg/, 1000, 'ton', 'kg'], [/kilo|kg/, /gram/, 1000, 'kg', 'gram'], [/gram/, /kilo|kg/, 0.001, 'gram', 'kg'],
    [/metre\b|\bm\b/, /santim|cm/, 100, 'm', 'cm'], [/santim|cm/, /metre\b/, 0.01, 'cm', 'm'],
    [/litre/, /mililitre|ml/, 1000, 'litre', 'ml'], [/inç|inch/, /santim|cm/, 2.54, 'inç', 'cm'], [/santim|cm/, /inç|inch/, 0.393701, 'cm', 'inç']
  ];

  function answer(text, opts) {
    opts = opts || {};
    var raw = String(text || '').toLocaleLowerCase('tr-TR').replace(/[?!.]+$/, '').trim();
    var t = TR ? TR.numbers(raw) : raw;
    // "250 bin" → 250000, "2 milyon" → 2000000, "1,5 milyon" → 1500000
    t = t.replace(/(\d+(?:[.,]\d+)?)\s*(bin|milyon|1000000|1000)(?=$|[\s'’]|[uüıi]n(?=\s|$))/g, function (_, a, b) { return String(Math.round(parseFloat(a.replace(',', '.')) * (b === 'bin' || b === '1000' ? 1e3 : 1e6))); });
    var now = TR ? TR.trNow(opts.now) : new Date(opts.now || Date.now());
    var m;

    // Saat
    if (/^(şu an )?saat (kaç|kaçta|ne)$|^saat kaç oldu$|^saati söyle$/.test(t))
      return { text: 'Saat ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0') + '.' };

    // Bugünün tarihi / günü
    if (/^(bugün )?(ayın kaçı|günlerden ne|hangi gün|tarih ne|bugünün tarihi( ne)?|bugün ne günü)$|^bugün (ayın kaçı|günlerden ne|hangi gün)$/.test(t))
      return { text: 'Bugün ' + now.getDate() + ' ' + TR.AY[now.getMonth()] + ' ' + now.getFullYear() + ', ' + TR.GUN[now.getDay()] + '.' };

    // "Haftaya cuma ayın kaçı", "ayın 15'i hangi gün"
    if (/(ayın kaçı|hangi gün|ne zaman|günlerden ne)$/.test(t) && TR) {
      var d = TR.date(t, opts.now);
      if (d) return { text: d.label + ' (' + d.iso.split('-').reverse().join('.') + ').' };
    }

    // Yüzde: "3000'in yüzde 18'i", "4500 lira yüzde 20 indirimle"
    if ((m = t.match(/^(\d+(?:[.,]\d+)?)\s*(?:lira|tl)?['’]?(?:n?[iıuü]n)?\s+yüzde\s+(\d+(?:[.,]\d+)?)['’]?(?:[iıuü]|s[iıuü])?(?:\s+(?:kaç|ne|ne kadar|eder|kaç eder|kaç yapar))?$/)))
      return { text: m[1] + ' sayısının yüzde ' + m[2] + "'si " + fmt(num(m[1]) * num(m[2]) / 100) + '.' };
    if ((m = t.match(/^(\d+(?:[.,]\d+)?)\s*(?:lira|tl)?\s+yüzde\s+(\d+(?:[.,]\d+)?)\s+(indirim|zam|kdv)(?:le|li|lı|la)?\s*(?:kaç|ne eder|ne kadar|kaç eder)?$/))) {
      var base = num(m[1]), p = num(m[2]), r = m[3] === 'indirim' ? base * (1 - p / 100) : base * (1 + p / 100);
      return { text: fmt(base) + ' ' + (m[3] === 'indirim' ? 'yüzde ' + m[2] + ' indirimle ' : 'yüzde ' + m[2] + ' ' + (m[3] === 'kdv' ? 'KDV ile ' : 'zamla ')) + fmt(r) + '.' };
    }

    // Dört işlem: "500 çarpı 12", "1250 artı 300 kaç eder", "hesapla 90 bölü 4"
    if ((m = t.match(/^(?:hesapla\s+)?(-?\d+(?:[.,]\d+)?)\s*(artı|\+|eksi|−|-|çarpı|kere|x|×|\*|bölü|\/)\s*(-?\d+(?:[.,]\d+)?)(?:\s*(?:kaç eder|ne eder|kaç yapar|kaç|eder|yapar))?$/))) {
      var a = num(m[1]), b = num(m[3]), op = m[2], res;
      if (/artı|\+/.test(op)) res = a + b; else if (/eksi|−|-/.test(op)) res = a - b;
      else if (/çarpı|kere|x|×|\*/.test(op)) res = a * b; else { if (b === 0) return { text: 'Sıfıra bölme yapılamaz.' }; res = a / b; }
      return { text: fmt(a) + ' ' + ({ '+': 'artı', '-': 'eksi' }[op] || op.replace('*', 'çarpı').replace('/', 'bölü').replace('x', 'çarpı')) + ' ' + fmt(b) + ' = ' + fmt(res) + '.' };
    }

    // Birim: "5 dönüm kaç metrekare", "10 km kaç mil"
    if ((m = t.match(/^(\d+(?:[.,]\d+)?)\s*([a-zçğıöşü²0-9]+)\s+kaç\s+([a-zçğıöşü²0-9]+)(?:\s+(?:eder|yapar))?$/))) {
      for (var i = 0; i < UNITS.length; i++) {
        var u = UNITS[i];
        if (u[0].test(m[2]) && u[1].test(m[3])) return { text: fmt(num(m[1])) + ' ' + u[3] + ' = ' + fmt(num(m[1]) * u[2]) + ' ' + u[4] + '.' };
      }
    }
    return null;
  }

  root.AsilQuick = { answer: answer };
})(typeof window !== 'undefined' ? window : globalThis);
