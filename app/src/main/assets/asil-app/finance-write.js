/*!
 * finance-write.js — Aşil sohbetinden Eon Finans'a sesle/yazıyla kayıt ekleme, son kaydı silme ve düzeltme.
 * Kurallar Eon Finans Aşil Talk ile aynı: önce taslak + özet, kullanıcı onaylamadan HİÇBİR şey yazılmaz.
 * Yazım: localStorage 'denge.v2' (Eon Finans'ın kendi deposu), ASILBackup.parse ile doğrulanır, geri okunup kontrol edilir.
 * Faturaya/plana bağlı kayıtlar burada silinmez/değiştirilmez (bağlantı bütünlüğü Eon Finans'ta korunur).
 * Hiçbir kayıt buluta gönderilmez.
 */
(function (root) {
  'use strict';
  var KEY = 'denge.v2', ERASE = 'denge.backup.erase.v1';
  var CATS = { gider: { ev: ['Market', 'Benzin', 'Kişisel harcama', 'Kira', 'Aidat', 'Kredi & taksit', 'Çek & senet', 'Vergi', 'Elektrik', 'Su', 'Doğalgaz', 'İnternet', 'Telefon', 'Ulaşım', 'Sağlık', 'Eğitim', 'Eğlence', 'Diğer'],
                       ofis: ['Ofis kirası', 'Aidat', 'Personel', 'Danışman payı', 'Market', 'Benzin', 'Çek & senet', 'Kredi & taksit', 'Vergi', 'İlan paketi', 'Reklam', 'Muhasebe', 'Elektrik', 'Doğalgaz', 'Faturalar', 'Ulaşım', 'Kırtasiye', 'Diğer'] },
               gelir: { ofis: ['Komisyon', 'Danışman', 'Eon Software', 'Diğer gelirler'] } };
  // Eon Finans app.js KW tablosuyla aynı anahtarlar (katlanmış: ç→c, ş→s …)
  var KW = { 'Market': ['market', 'migros', 'a101', 'bim', 'sok', 'alisveris', 'bakkal', 'manav', 'kasap', 'carrefour'], 'Kira': ['ev kira', 'kira'], 'Aidat': ['aidat'],
    'Elektrik': ['elektrik'], 'Su': ['su', 'su fatura', 'iski', 'aski'], 'Doğalgaz': ['dogalgaz', 'gaz'], 'İnternet': ['internet', 'fiber'], 'Telefon': ['telefon', 'gsm'],
    'Benzin': ['benzin', 'yakit', 'akaryakit', 'mazot', 'motorin', 'opet', 'shell', 'petrol ofisi', 'depo doldur'], 'Kişisel harcama': ['kisisel', 'giyim', 'kiyafet', 'kuafor', 'berber', 'kozmetik', 'ayakkabi'],
    'Ulaşım': ['taksi', 'otobus', 'otopark', 'kopru', 'otoyol', 'ulasim', 'bilet'], 'Sağlık': ['eczane', 'hastane', 'doktor', 'ilac', 'saglik'], 'Eğitim': ['okul', 'kurs', 'egitim'],
    'Eğlence': ['sinema', 'restoran', 'yemek', 'kafe', 'eglence'], 'Personel': ['maas', 'personel', 'prim', 'hakedis'], 'İlan paketi': ['sahibinden', 'ilan', 'emlakjet', 'hepsiemlak'],
    'Reklam': ['reklam', 'instagram', 'google', 'brosur', 'tabela'], 'Vergi': ['vergi', 'kdv', 'stopaj', 'sgk'], 'Muhasebe': ['muhasebe', 'mali musavir'],
    'Kırtasiye': ['kirtasiye', 'kagit', 'toner', 'kartvizit'], 'Kredi & taksit': ['kredi', 'taksit', 'ekstre', 'kart borcu'], 'Çek & senet': ['cek', 'senet'], 'Ofis kirası': ['ofis kira'],
    'Faturalar': ['fatura'], 'Danışman payı': ['danisman payi'], 'Diğer': ['diger'],
    'Komisyon': ['komisyon', 'satis', 'satistan', 'sattik', 'kiralama', 'kiralik', 'kiraladik', 'kapora'], 'Danışman': ['danisman', 'masa ucreti', 'masa parasi'],
    'Eon Software': ['eon', 'yazilim', 'software', 'lisans', 'sanal maket', 'crm'], 'Diğer gelirler': ['danismanlik', 'ekspertiz', 'degerleme', 'faiz', 'kira geliri'] };
  var TL = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY', minimumFractionDigits: 0, maximumFractionDigits: 2 });
  var AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

  function fold(s) {
    return String(s || '').toLocaleLowerCase('tr-TR').replace(/̇/g, '')
      .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
      .replace(/[^a-z0-9& ]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function has(t, re) { return new RegExp('(?:^| )(?:' + re + ')(?= |$)').test(t); }
  function pad(n) { return String(n).padStart(2, '0'); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today(now) { var T = root.AsilTR; var d = T && T.trNow ? T.trNow(now) : (now ? new Date(now) : new Date()); return iso(d); }
  function addDays(isoDay, n) { var p = isoDay.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2]); d.setDate(d.getDate() + n); return iso(d); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function money(n) { return TL.format(n); }
  function dayLabel(d, now) {
    var t = today(now); if (d === t) return 'Bugün'; if (d === addDays(t, -1)) return 'Dün'; if (d === addDays(t, 1)) return 'Yarın';
    var p = d.split('-'); return (+p[2]) + ' ' + AY[+p[1] - 1];
  }

  // ---------- tutar ----------
  /** Metindeki para tutarlarını bulur (yazıyla söylenenler dahil). Tarih ifadeleri önceden çıkarılmış olmalı. */
  function cleanBrands(t) { return String(t).replace(/a101/g, 'a-yüzbir'); }
  function amounts(lowerText) {
    var t = cleanBrands(lowerText);
    t = t.replace(/(\d{1,3}(?:\.\d{3})+)(?![\d])/g, function (m) { return m.replace(/\./g, ''); });      // 1.500 → 1500
    t = t.replace(/(\d+(?:[.,]\d+)?)\s*(bin|milyon)(?=$|[^a-zçğıöşü])/g, function (_, n, s) { return String(Math.round(parseFloat(n.replace(',', '.')) * (s === 'bin' ? 1e3 : 1e6) * 100) / 100); });
    if (root.AsilTR && root.AsilTR.numbers) t = root.AsilTR.numbers(t);
    var out = [], re = /(\d+(?:,\d{1,2})?)(?:\s*(?:lira\S*|tl|₺))?/g, m;
    while ((m = re.exec(t))) out.push(parseFloat(m[1].replace(',', '.')));
    // yalnız "bir" kelimesi tutar olabilir: "bir lira"
    if (!out.length && /(?:^|\s)bir\s+(?:lira|tl)/.test(t)) out.push(1);
    return out;
  }

  // ---------- tarih (geçmişe dönük + gelecek vadeli) ----------
  var NUMW = { bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10 };
  function recordDate(f, now) {
    var t = today(now), m;
    if (has(f, 'evvelsi gun|onceki gun')) return { date: addDays(t, -2), expr: /evvelsi gun|onceki gun/ };
    if (has(f, 'dun')) return { date: addDays(t, -1), expr: /(?:^| )dun(?= |$)/ };
    if (has(f, 'bugun')) return { date: t, expr: /bugun/ };
    if (has(f, 'yarin')) return { date: addDays(t, 1), expr: /yarin/ };
    if (has(f, 'haftaya|gelecek hafta')) return { date: addDays(t, 7), expr: /haftaya|gelecek hafta/ };
    if ((m = f.match(/(?:^| )(\d{1,3}|bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on) (gun|hafta) (once|sonra)(?= |$)/))) {
      var n = (NUMW[m[1]] || +m[1]) * (m[2] === 'hafta' ? 7 : 1) * (m[3] === 'once' ? -1 : 1);
      if (Math.abs(n) <= 3650) return { date: addDays(t, n), expr: new RegExp(m[0].trim()) };
    }
    if ((m = f.match(/(?:^| )(\d{1,2}) (ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)(?:da|de|ta|te|in|nin)?(?= |$)/))) {
      var mo = AY.map(fold).indexOf(m[2]), y = +t.slice(0, 4), d = y + '-' + pad(mo + 1) + '-' + pad(+m[1]);
      return { date: d, expr: new RegExp(m[0].trim()) };
    }
    return null;
  }

  // ---------- kategori / alan ----------
  function category(f, type) {
    var list = type === 'gelir' ? CATS.gelir.ofis : uniq(CATS.gider.ev.concat(CATS.gider.ofis)), best = '', bl = 0;
    list.forEach(function (c) {
      (KW[c] || []).concat([fold(c)]).forEach(function (k) {
        if (k.length <= bl) return;
        var hit = k.indexOf(' ') >= 0 ? f.indexOf(k) >= 0
          : k.length <= 3 ? has(f, k)
          : has(f, k.replace(/k$/, '[kg]').replace(/p$/, '[pb]').replace(/t$/, '[td]') + '[a-z]{0,8}');   // elektriğe, kirası, benzine
        if (hit) { best = c; bl = k.length; }
      });
    });
    return best;
  }
  function uniq(a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); }
  function area(f) {
    if (has(f, 'ofis[a-z]{0,5}|is ?yeri[a-z]{0,4}|sirket[a-z]{0,4}')) return 'ofis';
    if (has(f, 'ev|eve|evde|evin|evim[a-z]{0,4}|kisisel')) return 'ev';
    return '';
  }

  // ---------- niyet ----------
  var WRITE = 'harcadim|harcadik|odedim|odedik|verdim|verdik|isle|finansa isle|ekle|ekler misin|kaydet|kaydeder misin|yaz|gir|tahsil ettim|tahsil ettik|tahsil edildi|aldim|aldik|geldi|yatti|odeyecegim|odenecek';
  var QUESTION = /(?:^| )(?:ne kadar|kac|nedir|neler|nasil|hangi|mi|mu|mı|misin|musun|miydi|mudur|ne zaman)(?= |$)|\?/;
  /** "500 lira market harcadım", "ofise 1200 lira elektrik ekle", "15 bin komisyon tahsil ettim" → kayıt niyeti */
  function isAdd(text) {
    var f = fold(text), low = String(text).toLocaleLowerCase('tr-TR');
    if (QUESTION.test(low.replace(/ekler misin|kaydeder misin|yazar misin|yazar mısın|girer misin|girer mısın|ekleyebilir misin/g, ''))) return false;
    if (!has(f, WRITE)) return false;
    if (/(?:^| )(?:hatirlat[a-z]*|alarm[a-z]*|mesaj[a-z]*|whatsapp[a-z]*|not al|sms[a-z]*)(?= |$)/.test(f)) return false;
    var money = /(?:\d|(?:^|\s)(?:bir|on|yüz|bin)\s)\s*(?:lira|tl|₺)|₺/.test(low.replace(/\s+/g, ' ')) || /\d\s*(?:lira|tl)/.test(low);
    var fin = has(f, 'gider[a-z]{0,4}|gelir[a-z]{0,4}|harcama[a-z]{0,4}|masraf[a-z]{0,4}');
    var cat = category(f, 'gider') || category(f, 'gelir');
    // "100 kelimelik yazı yaz", "3 kişi geldi" kayıt değildir: para birimi, kategori ya da gider/gelir kelimesi şart
    return (amounts(cleanBrands(low)).length > 0 || fin) && (money || fin || !!cat);
  }
  var DEL = /(?:^| )(?:son|en son|az onceki?|demin(?:ki)?|biraz onceki?|sonuncu)(?: (?:eklenen|ekledigin|girdigin|yazdigin|kaydettigin))? ?(?:kaydi|kayit|islemi|harcamayi|gideri|geliri|ekledigini|girdigini|kaydettigini|yazdigini|yu)? ?(?:sil|siler misin|kaldir|geri al|iptal et)(?= |$)/;
  function isDelete(text) { var f = fold(text); return DEL.test(' ' + f) && !/(?:^| )(?:mesaj|hatirlat|alarm|not)/.test(f); }
  var EDIT = /(?:^| )(?:son|en son|az onceki) (?:kaydin|islemin|harcamanin|giderin|gelirin) (?:tutarini|tutari|kategorisini|tarihini) /;
  function isEdit(text) { return EDIT.test(' ' + fold(text)); }

  // ---------- taslak ----------
  /** Cümleden taslak çıkarır; prev verilirse eksikler onunla tamamlanır (takip cevabı: "ofis", "750 lira", "dün"). */
  function draft(text, prev, now) {
    var low = String(text).toLocaleLowerCase('tr-TR'), f = fold(text), t0 = today(now);
    var dt = recordDate(f, now);
    // tarih ifadesini tutar aramasından çıkar ("3 gün önce" tutar değildir)
    var lowNoDate = dt ? fold(low).replace(dt.expr, ' ') : f;
    var lowAmt = dt ? low.replace(/\d{1,3}\s*(?:gün|hafta)\s*(?:önce|sonra)|\d{1,2}\s+(?:ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)\S*/g, ' ') : low;
    var nums = amounts(lowAmt);
    var received = has(f, 'tahsil edildi|tahsil ettim|tahsil ettik|geldi|yatti|hesaba gecti') || /(?:para|odeme|ucret)\S* aldi[mk]/.test(f);
    var waiting = has(f, 'odeyecegim|odenecek|bekliyorum|bekliyor|bekleyen|vadeli|henuz|odenmedi|edilmedi');
    var income = category(lowNoDate, 'gelir'), expense = category(lowNoDate, 'gider');
    var explicitIncome = has(f, 'gelir[a-z]{0,4}|tahsil[a-z]{0,8}|alacak');
    var explicitExpense = has(f, 'gider[a-z]{0,3}|harcadi[mk]|harcama|masraf|odedi[mk]|odeyecegim|odenecek|verdi[mk]');
    var type = explicitIncome ? 'gelir' : explicitExpense ? 'gider' : (received || income) ? 'gelir' : expense ? 'gider' : (prev && prev.type) || 'gider';
    var d = prev ? JSON.parse(JSON.stringify(prev)) : { id: uid(), type: type, area: '', cat: '', amount: 0, date: t0, note: '', pending: false };
    var typeChanged = !prev || prev.type !== type;
    if (!prev || explicitIncome || explicitExpense || received || income || expense) d.type = type;
    if (nums.length > 1) d.multi = true; else if (nums.length === 1) { d.amount = Math.round(nums[0] * 100) / 100; delete d.multi; }
    var cat = d.type === 'gelir' ? income : expense;
    if (cat) d.cat = cat; else if (typeChanged && prev) d.cat = '';
    var a = d.type === 'gelir' ? 'ofis' : area(f);
    if (a) d.area = a;
    if (d.type === 'gider' && d.cat === 'Kira' && d.area === 'ofis') d.cat = 'Ofis kirası';
    if (!d.area && d.cat && d.cat !== 'Faturalar') {
      if (d.cat === 'Benzin' || CATS.gider.ev.indexOf(d.cat) < 0) d.area = 'ofis';
      else if (CATS.gider.ofis.indexOf(d.cat) < 0) d.area = 'ev';
    }
    if (d.area === 'ofis' && ['Su', 'Telefon', 'İnternet'].indexOf(d.cat) >= 0) d.cat = 'Faturalar';
    if (d.type === 'gider' && d.cat === 'Faturalar' && d.area === 'ev') d.cat = '';
    if (dt) d.date = dt.date;
    if (received || has(f, 'odedi[mk]|harcadi[mk]|verdi[mk]|odendi')) d.pending = false;
    else if (waiting || d.date > t0) d.pending = true;
    else if (!prev) d.pending = d.type === 'gelir' ? null : false;
    var note = String(text).match(/(?:not|açıklama)\s*:\s*(.+)$/i);
    if (note) d.note = note[1].trim().slice(0, 80);
    else if (!d.note || (prev && prev.note === prev.cat)) d.note = d.cat;
    return d;
  }
  function allowed(d) { var g = CATS[d.type] && CATS[d.type][d.area]; return !!(g && g.indexOf(d.cat) >= 0); }
  /** Eksik/şüpheli alan varsa sorulacak soru; tamamsa '' */
  function question(d, now) {
    if (d.multi) return 'Birden fazla tutar duydum. Karışmasın diye tek tek söyler misin? Hiçbir kayıt oluşturmadım.';
    if (!d.cat && !(d.amount > 0)) return 'Ne ekleyeyim? Örneğin "420 lira market ekle" diyebilirsin.';
    if (!d.area) return 'Ev için mi, ofis için mi?';
    if (!allowed(d)) return 'Hangi kategoriye ekleyeyim? Örneğin market, benzin, elektrik ya da komisyon.';
    if (!(d.amount > 0) || !Number.isFinite(d.amount) || d.amount > 1e9) return 'Tutar ne kadar?';
    if (d.pending === null) return 'Tahsil edildi mi, yoksa bekleyen tahsilat mı?';
    if (!d.pending && d.date > today(now)) return 'Gelecek tarihli bir ödeme gerçekleşmiş olamaz. İşlem hangi gün oldu?';
    return '';
  }
  function statusWord(d) { return d.pending ? (d.type === 'gelir' ? 'bekleyen tahsilat' : 'planlı ödeme') : d.type; }
  function summary(d, now) {
    return dayLabel(d.date, now) + ', ' + (d.area === 'ev' ? 'Ev' : 'Ofis') + ', ' + d.cat + ', ' + money(d.amount) + ' ' + statusWord(d) + '.';
  }
  function card(d, now) {
    return { type: 'fin-draft', title: d.pending ? 'Planlı kayıt' : (d.type === 'gelir' ? 'Gelir kaydı' : 'Gider kaydı'),
      rows: [{ left: 'Tarih', right: dayLabel(d.date, now) }, { left: 'Alan', right: d.area === 'ev' ? 'Ev' : 'Ofis' },
             { left: 'Kategori', right: d.cat }, { left: 'Tutar', right: money(d.amount), tone: d.type === 'gelir' ? 'in' : 'out' },
             { left: 'Durum', right: statusWord(d) }] };
  }

  // ---------- depo ----------
  function backup() { return root.ASILBackup || null; }
  function read(storage) {
    var B = backup(); if (!B) return { error: 'module' };
    var raw; try { raw = storage.getItem(KEY); } catch (e) { return { error: 'storage' }; }
    try { if (storage.getItem(ERASE) === 'pending') return { error: 'erasing' }; } catch (e) {}
    if (raw == null) return { error: 'missing' };          // Eon Finans hiç açılmamış: yedekten kurtarma ihtimali varken yeni depo oluşturmayız
    var s = B.parse(raw); if (!s) return { error: 'shape' };
    return { state: s, raw: raw };
  }
  function write(storage, state, before) {
    var B = backup(), raw = JSON.stringify(state);
    if (!B.parse(raw)) return 'shape';
    try { if (storage.getItem(KEY) !== before) return 'stale'; storage.setItem(KEY, raw); } catch (e) { return 'storage'; }
    try { if (storage.getItem(KEY) !== raw) return 'verify'; } catch (e) { return 'verify'; }
    return '';
  }
  function itemOf(d, now) {
    return d.pending
      ? { kind: 'plan', item: { id: d.id, area: d.area, amount: d.amount, cat: d.cat, date: d.date, title: (d.note || d.cat).slice(0, 60), dir: d.type === 'gelir' ? 'in' : 'out', since: today(now), done: null } }
      : { kind: 'tx', item: { id: d.id, area: d.area, amount: d.amount, cat: d.cat, date: d.date, note: d.note || d.cat, type: d.type } };
  }
  var LISTS = { tx: 'tx', plan: 'plans' };
  /** Onaylanmış taslağı yazar. Dönüş {ok, kind, id} | {ok:false, error} */
  function commit(d, opts) {
    opts = opts || {}; var storage = opts.storage || root.localStorage;
    if (question(d, opts.now)) return { ok: false, error: 'invalid' };
    var r = read(storage); if (r.error) return { ok: false, error: r.error };
    var x = itemOf(d, opts.now), list = r.state[LISTS[x.kind]];
    if (list.some(function (it) { return it.id === x.item.id; })) return { ok: false, error: 'duplicate' };
    list.push(x.item);
    var e = write(storage, r.state, r.raw);
    return e ? { ok: false, error: e } : { ok: true, kind: x.kind, id: x.item.id };
  }
  function linked(state, kind, id) {
    if (kind === 'tx') {
      var tx = state.tx.find(function (t) { return t.id === id; });
      if (tx && (tx.billId || tx.planId)) return true;
      if (state.plans.some(function (p) { return p.done === id; })) return true;
      if (state.bills.some(function (b) { return b.paid && Object.keys(b.paid).some(function (k) { return b.paid[k] === id; }); })) return true;
    } else if (kind === 'plan') {
      var p = state.plans.find(function (x) { return x.id === id; });
      if (p && p.done) return true;
    }
    return false;
  }
  /** Kimliğinden oluşturulma zamanı (uid = Date.now base36 + rastgele) */
  function bornAt(id) { var n = parseInt(String(id).slice(0, 8), 36); return Number.isFinite(n) && n > 1.5e12 && n < 4e12 ? n : 0; }
  /** En son EKLENEN kayıt (tarihi değil, eklenme zamanı). Bağlı kayıtlar atlanmaz; çağıran reddeder. */
  function last(opts) {
    opts = opts || {}; var r = read(opts.storage || root.localStorage); if (r.error) return { error: r.error };
    var best = null;
    [['tx', r.state.tx], ['plan', r.state.plans]].forEach(function (p) {
      p[1].forEach(function (it) { var b = bornAt(it.id); if (b && (!best || b > best.at)) best = { kind: p[0], item: it, at: b }; });
    });
    if (!best) return { error: 'none' };
    best.linked = linked(r.state, best.kind, best.item.id);
    return best;
  }
  function describe(rec, now) {
    var it = rec.item, isTx = rec.kind === 'tx';
    var type = isTx ? it.type : (it.dir === 'in' ? 'gelir' : 'gider');
    return dayLabel(it.date, now) + ', ' + (it.area === 'ev' ? 'Ev' : 'Ofis') + ', ' + (it.cat || it.title || '') + ', ' + money(+it.amount) + ' ' + (isTx ? type : (type === 'gelir' ? 'bekleyen tahsilat' : 'planlı ödeme'));
  }
  /** Kaydı siler (yalnız bağlantısız ve beklenen içerikle birebir aynıysa). */
  function remove(kind, id, expect, opts) {
    opts = opts || {}; var storage = opts.storage || root.localStorage;
    var r = read(storage); if (r.error) return { ok: false, error: r.error };
    var list = r.state[LISTS[kind]], i = list.findIndex(function (x) { return x.id === id; });
    if (i < 0) return { ok: false, error: 'gone' };
    if (expect && JSON.stringify(list[i]) !== JSON.stringify(expect)) return { ok: false, error: 'changed' };
    if (linked(r.state, kind, id)) return { ok: false, error: 'linked' };
    list.splice(i, 1);
    var e = write(storage, r.state, r.raw);
    return e ? { ok: false, error: e } : { ok: true };
  }
  /** Son kaydın tutarını/tarihini/kategorisini değiştirir (onaydan sonra). patch: {amount?, date?, cat?} */
  function update(kind, id, expect, patch, opts) {
    opts = opts || {}; var storage = opts.storage || root.localStorage;
    var r = read(storage); if (r.error) return { ok: false, error: r.error };
    var list = r.state[LISTS[kind]], i = list.findIndex(function (x) { return x.id === id; });
    if (i < 0) return { ok: false, error: 'gone' };
    if (expect && JSON.stringify(list[i]) !== JSON.stringify(expect)) return { ok: false, error: 'changed' };
    if (linked(r.state, kind, id)) return { ok: false, error: 'linked' };
    var next = Object.assign({}, list[i], patch);
    if (kind === 'tx' && next.note === list[i].cat && patch.cat) next.note = patch.cat;
    list[i] = next;
    var e = write(storage, r.state, r.raw);
    return e ? { ok: false, error: e } : { ok: true, item: next };
  }
  /** "son kaydın tutarını 600 yap" → {amount:600}; "tarihini dün yap" → {date}; "kategorisini benzin yap" → {cat} */
  function editPatch(text, rec, now) {
    var f = fold(text), low = String(text).toLocaleLowerCase('tr-TR'), it = rec.item;
    var type = rec.kind === 'tx' ? it.type : (it.dir === 'in' ? 'gelir' : 'gider');
    if (/tutar/.test(f)) { var n = amounts(low.replace(/^.*?tutar\S*/, '')); return n.length === 1 && n[0] > 0 ? { amount: Math.round(n[0] * 100) / 100 } : null; }
    if (/tarih/.test(f)) { var dt = recordDate(f.replace(/^.*?tarih\S*/, ''), now); return dt ? { date: dt.date } : null; }
    if (/kategori/.test(f)) {
      var c = category(f.replace(/^.*?kategori\S*/, ''), type), g = CATS[type] && CATS[type][it.area];
      if (c === 'Kira' && it.area === 'ofis') c = 'Ofis kirası';
      return c && g && g.indexOf(c) >= 0 ? { cat: c } : null;
    }
    return null;
  }
  var ERR = { missing: 'Eon Finans kayıtlarını henüz bu telefonda bulamadım. Eon Finans\'ı bir kez açıp kapatır mısın? Sonra eklerim.',
    erasing: 'Eon Finans\'ta silme işlemi yarım kalmış görünüyor. Önce Eon Finans\'ı açıp tamamlamalısın.',
    shape: 'Eon Finans kayıtlarını güvenle okuyamadım; hiçbir şey yazmadım. Eon Finans\'ta kayıt denetimini çalıştırır mısın?',
    module: 'Kayıt doğrulama modülü yüklenemedi; güvenlik için yazmadım.', storage: 'Telefon depolamasına yazılamadı; kayıt eklenmedi.',
    verify: 'Kayıt yazıldıktan sonra doğrulanamadı. Eon Finans\'ta kontrol etmeni öneririm.', stale: 'Eon Finans kayıtları bu sırada değişti; hiçbir şey yazmadım. Bir daha onaylar mısın?',
    duplicate: 'Bu kayıt zaten eklenmiş.', linked: 'Bu kayıt bir faturaya ya da plana bağlı. Bağlantı bozulmasın diye bunu Eon Finans\'tan değiştirmelisin.',
    gone: 'O kaydı artık bulamıyorum; Eon Finans\'ta silinmiş olabilir.', changed: 'Kayıt bu arada Eon Finans\'ta değişmiş; güvenlik için dokunmadım.',
    none: 'Aşil ya da Eon Finans ile eklenmiş bir kayıt bulamadım.', invalid: 'Taslak eksik; kaydetmedim.' };

  root.AsilFinanceWrite = { isAdd: isAdd, isDelete: isDelete, isEdit: isEdit, draft: draft, question: question, summary: summary, card: card,
    commit: commit, last: last, remove: remove, update: update, editPatch: editPatch, describe: describe, amounts: amounts, recordDate: recordDate,
    category: category, fold: fold, errorText: function (e) { return ERR[e] || 'Kayıt işlemi tamamlanamadı; hiçbir şey değişmedi.'; } };
})(typeof window !== 'undefined' ? window : globalThis);
