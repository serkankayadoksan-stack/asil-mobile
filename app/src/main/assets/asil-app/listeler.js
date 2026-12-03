/*!
 * listeler.js — Aşil'in listeleri ve notları (Aşama 7). Tamamen telefonda (uygulamanın yerel deposu); buluta gitmez.
 *
 * Listeler: market (alışveriş), yapılacaklar ve kullanıcının açtığı özel listeler ("tatil listesi").
 *   "market listesine süt ve ekmek ekle", "sütü aldım", "listeden ekmeği çıkar", "market listemi oku",
 *   "yapılacaklara faturayı öde ekle", "faturayı ödedim", "alınanları temizle", "market listesini eşime gönder"
 * Notlar: "not al: kombi servisi perşembe", "notlarımı oku", "kombi ile ilgili notlarım", "son notu sil"
 *
 * parse(metin) → komut | null ; isle(komut) → { text, card?, onay?, yonlendir? }
 */
(function (root) {
  'use strict';

  var ANAHTAR = 'asil.liste.v1';
  var depo = {
    oku: function () { try { return root.localStorage ? root.localStorage.getItem(ANAHTAR) : null; } catch (e) { return null; } },
    yaz: function (s) { try { if (root.localStorage) root.localStorage.setItem(ANAHTAR, s); } catch (e) { /* yer yok */ } },
  };
  var simdi = function () { return Date.now(); };

  function low(s) { return String(s || '').replace(/[A-Za-z][A-Za-z'’]*/g, function (w) { return /I/.test(w) && /[a-z]/.test(w) ? w.toLowerCase() : w; }).toLocaleLowerCase('tr-TR'); }
  function kat(s) { return low(s).replace(/[çğıöşü]/g, function (c) { return { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' }[c]; }).replace(/['’]/g, '').replace(/\s+/g, ' ').trim(); }
  function bas(s) { s = String(s || '').trim(); return s ? s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1) : s; }
  function temiz(s) { return String(s || '').replace(/[.!?]+$/, '').replace(/\s+/g, ' ').trim(); }

  function veri() {
    var v; try { v = JSON.parse(depo.oku() || 'null'); } catch (e) { v = null; }
    if (!v || typeof v !== 'object') v = {};
    if (!v.listeler) v.listeler = { market: [], yapilacaklar: [] };
    if (!v.adlar) v.adlar = { market: 'Market listesi', yapilacaklar: 'Yapılacaklar' };
    if (!v.notlar) v.notlar = [];
    return v;
  }
  function kaydet(v) { depo.yaz(JSON.stringify(v)); }
  function yeniId() { return simdi().toString(36) + Math.random().toString(36).slice(2, 5); }

  // Kart / IBAN / şifre gibi bilgiler listeye ve nota da yazılmaz (hafızayla aynı kural)
  function hassas(s) {
    var t = low(s);
    return /(?:^|\s)(?:şifre\S*|parola\S*|pin|cvv|cvc)\s*[:=]?\s*\S{3,}/.test(t) || /\btr\d{2}\s?(?:\d{4}\s?){5}\d{2}\b/.test(t) || /\b(?:\d[ -]?){15,16}\b/.test(t) || /\b\d{11}\b/.test(t) && /tc|kimlik/.test(t);
  }

  /** Liste adını çözer: "market", "alışveriş", "bakkal" → market; "yapılacak", "iş" → yapilacaklar; diğerleri özel */
  function listeAnahtari(ad) {
    var a = kat(ad).replace(/\s*(?:listesi|listesine|listesini|listesinde|listesinden|listem|listemi|listemde|listemden|listeye|liste)$/, '').replace(/^(?:benim|bu)\s+/, '').trim();
    if (!a || /^(?:market|alisveris|bakkal|supermarket|manav|pazar|alinacaklar|alinacak)/.test(a)) return 'market';
    if (/^(?:yapilacak|is|isler|gorev|todo|yapacaklarim)/.test(a)) return 'yapilacaklar';
    return a;
  }
  function listeAdi(v, k) { return v.adlar[k] || bas(k) + ' listesi'; }

  /** "süt, ekmek ve 2 kilo domates" → ["süt", "ekmek", "2 kilo domates"] ; belirtme eki istenirse kaldırılır */
  function ogeler(s, belirtme) {
    return temiz(s).split(/\s*,\s*|\s+ve\s+|\s+bir de\s+|\s+ile\s+/).map(function (x) {
      x = x.replace(/^(?:bir de|bir|biraz)\s+/i, '').trim();
      if (belirtme) x = x.replace(/['’](?:y?[ıiuü]|n[ıiuü])$/, '').replace(/([aeıioöuü])y[ıiuü]$/, '$1').replace(/([^aeıioöuü\s])[ıiuü]$/, function (m0, c, off, str) { return str.length >= 5 ? c : m0; });
      return x;
    }).filter(function (x) { return x.length >= 2; });
  }

  // ---------------------------------------------------------------- ayrıştırma
  function parse(metin) {
    var t = low(temiz(metin)).replace(/^(?:hey\s+)?aşil[,!.\s]+/, ''), m;
    if (!t) return null;
    // ----- Notlar
    if ((m = t.match(/^(?:bir\s+|bunu\s+|şunu\s+|şöyle\s+bir\s+)?not\s+(?:al|et|yaz|ekle|düş)\s*[:,]?\s+(.{2,})$/)) || (m = t.match(/^not\s*:\s*(.{2,})$/)) || (m = t.match(/^notlarıma\s+(?:ekle|yaz)\s*[:,]?\s+(.{2,})$/)))
      return { tur: 'not_ekle', metin: temiz(String(metin).replace(/^.*?(?:not\s+(?:al|et|yaz|ekle|düş)|not\s*:|notlarıma\s+(?:ekle|yaz))\s*[:,]?\s*/i, '')) };
    if ((m = t.match(/^(.{2,}?)\s+(?:diye\s+)?not\s+(?:al|et|düş)$/))) return { tur: 'not_ekle', metin: temiz(String(metin).replace(/\s+(?:diye\s+)?not\s+(?:al|et|düş)[.!]?$/i, '')) };
    if (/^(?:notlar(?:ım|ımı)?|tüm notlarım)(?:\s+(?:oku|göster|neler|ne|listele))?$/.test(t)) return { tur: 'not_oku' };
    if (/^son\s+not(?:um|u|umu)?(?:\s+(?:ne|nedir|oku|göster))?$/.test(t)) return { tur: 'not_oku', son: true };
    if ((m = t.match(/^(.+?)\s+(?:ile ilgili|hakkındaki|hakkında)\s+not(?:lar)?(?:ım|ımı|u|ları)?(?:\s+(?:oku|göster|neler|ne|var mı))?$/)) || (m = t.match(/^notlarımda\s+(.+?)\s+(?:ara|bul|geçeni bul|geçenleri bul)$/)))
      return { tur: 'not_ara', sorgu: m[1] };
    if (/^son\s+notu\s+(?:sil|kaldır)$/.test(t)) return { tur: 'not_sil', son: true };
    if ((m = t.match(/^(.+?)\s+not(?:unu|larını)\s+(?:sil|kaldır)$/))) return { tur: 'not_sil', sorgu: m[1] };
    if (/^(?:bütün|tüm)?\s*notlar(?:ımı|ı)\s+(?:sil|temizle)$/.test(t)) return { tur: 'not_temizle' };

    // ----- Listeler
    if (/^listeler(?:im)?(?:\s+(?:neler|ne|göster))?$/.test(t)) return { tur: 'listeler' };
    if ((m = t.match(/^(.+?)\s+listesi\s+(?:oluştur|aç|yap|başlat)$/))) return { tur: 'liste_olustur', liste: m[1] };
    // Ekle
    if ((m = t.match(/^(.+?)\s+listes(?:ine|i)\s+(.+?)\s+(?:ekle|yaz|koy|kaydet)$/))) return { tur: 'ekle', liste: m[1], ogeler: ogeler(m[2]) };
    if ((m = t.match(/^listeye\s+(.+?)\s+(?:ekle|yaz|koy)$/))) return { tur: 'ekle', liste: null, ogeler: ogeler(m[1]) };
    if ((m = t.match(/^(?:yapılacaklara|yapılacaklar listesine|yapılacaklarıma)\s+(.+?)\s+(?:ekle|yaz|koy)$/))) return { tur: 'ekle', liste: 'yapılacaklar', ogeler: ogeler(m[1]) };
    if ((m = t.match(/^(.+?)\s+(.+?)\s+listesine\s+(?:ekle|yaz|koy)$/))) return { tur: 'ekle', liste: m[2], ogeler: ogeler(m[1], true) };
    if ((m = t.match(/^(.+?)\s+(?:listeye|yapılacaklara|yapılacaklar listesine|alışverişe)\s+(?:ekle|yaz|koy)$/)))
      return { tur: 'ekle', liste: /yapılacak/.test(t) ? 'yapılacaklar' : /alışveriş/.test(t) ? 'market' : null, ogeler: ogeler(m[1], true) };
    if ((m = t.match(/^(.+?)\s+(?:almam|almamız|alınması|alınacak)\s+(?:lazım|gerek)$/)) && !/^(?:ne|neler|neyi|başka ne)$/.test(m[1])) return { tur: 'ekle', liste: 'market', ogeler: ogeler(m[1]) };
    // Oku
    if ((m = t.match(/^(?:(.+?)\s+)?listem(?:i|de)?(?:\s+(?:oku|göster|ne|neler|nedir|ne var|neler var|var mı))?$/)) || (m = t.match(/^(.+?)\s+listes(?:i|ini|inde)\s*(?:oku|göster|ne var|neler var|neler)?$/)) && !/(?:sil|temizle|gönder|at|boşalt)$/.test(t))
      return { tur: 'oku', liste: m[1] || null };
    if (/^listede ne(?:ler)? var$|^listeyi (?:oku|göster)$/.test(t)) return { tur: 'oku', liste: null };
    if (/^yapılacaklar(?:ım)?(?:\s+(?:neler|ne|oku|göster|listesi))?$/.test(t)) return { tur: 'oku', liste: 'yapılacaklar' };
    if (/^(?:ne almam lazım|ne alacaktım|marketten ne alacaktım|alınacaklar(?:\s+neler)?)$/.test(t)) return { tur: 'oku', liste: 'market' };
    // Çıkar
    if ((m = t.match(/^(?:(.+?)\s+)?listes?(?:inden|den|imden)\s+(.+?)\s+(?:çıkar|sil|kaldır|at)$/))) return { tur: 'cikar', liste: m[1] || null, ogeler: ogeler(m[2], true) };
    if ((m = t.match(/^(.+?)\s+(?:(.+?)\s+)?listes?(?:inden|den)\s+(?:çıkar|sil|kaldır|at)$/))) return { tur: 'cikar', liste: m[2] || null, ogeler: ogeler(m[1], true) };
    // Temizle / sil / gönder
    if (/^(?:alınanları|aldıklarımı|tamamlananları|yapılanları|işaretlileri)\s+(?:temizle|sil|kaldır)$/.test(t)) return { tur: 'alinanlari_temizle', liste: null };
    if ((m = t.match(/^(?:(.+?)\s+)?liste(?:sini|si|yi|mi|mizi)\s+(?:temizle|boşalt|sıfırla)$/))) return { tur: 'temizle', liste: m[1] || null };
    if ((m = t.match(/^(.+?)\s+listesini\s+sil$/)) && !/^(?:market|alışveriş|yapılacaklar)$/.test(m[1])) return { tur: 'liste_sil', liste: m[1] };
    if ((m = t.match(/^(?:(.+?)\s+)?liste(?:sini|si|yi|mi|mizi)\s+(?:(whats ?app\S*|sms\s+ile)\s+)?(.+?)['’]?(?:y?[ae])\s+(?:(whats ?app\S*|sms\s+ile)\s+)?(?:gönder|at|yolla|ilet)$/)))
      return { tur: 'gonder', liste: m[1] || null, kime: m[3], kanal: /sms/.test((m[2] || '') + (m[4] || '')) ? 'sms' : 'whatsapp' };
    // Tamamlandı: "sütü aldım", "süt alındı", "faturayı ödedim", "X yapıldı / tamam" — yalnız listede varsa (yoksa null)
    if ((m = t.match(/^(.+?)\s+(?:aldım|alındı|aldık|tamam|yapıldı|yaptım|hallettim|halloldu|bitti|ödedim|ödendi|tamamlandı)$/)) && !/[:]|cevap|yanıt|\blira\b|\btl\b|₺|\bdiye\b|\d+\s*(?:bin|lira)/.test(t)) return { tur: 'tamam', ogeler: ogeler(m[1], true), kosullu: true };
    return null;
  }

  // ---------------------------------------------------------------- işleme
  function bul(liste, oge) {
    var q = kat(oge), kok = q.replace(/(?:lar|ler)$/, '');
    for (var i = 0; i < liste.length; i++) {
      var x = kat(liste[i].metin);
      // "domates" ↔ "2 kilo domates", "süt" ↔ "süt (2 litre)"
      if (x === q || x === kok || x.indexOf(kok) === 0 && kok.length >= 3 || kok.indexOf(x) === 0 && x.length >= 3 || (' ' + x + ' ').indexOf(' ' + kok) >= 0 && kok.length >= 3) return i;
    }
    return -1;
  }
  function listeKarti(v, k) {
    var l = v.listeler[k] || [];
    return { type: 'list', title: listeAdi(v, k), rows: l.slice(0, 12).map(function (x) { return { left: (x.alindi ? '✓ ' : '') + x.metin, sub: x.alindi ? 'Alındı' : '' }; }),
             more: l.length > 12 ? (l.length - 12) + ' öğe daha' : '' };
  }
  /** "Market listesi" → "Market listesine / listesinde"; "Yapılacaklar" → "Yapılacaklara / Yapılacaklarda" */
  function ekli(ad, hal) {
    if (/listesi$/i.test(ad)) return ad + (hal === 'e' ? 'ne' : 'nde');
    var u = (low(ad).match(/[aeıioöuü]/g) || ['a']).pop(), kalin = /[aıou]/.test(u);
    return ad + (hal === 'e' ? (kalin ? 'a' : 'e') : (/[çfhkpsşt]$/i.test(ad) ? 't' : 'd') + (kalin ? 'a' : 'e'));
  }
  function sirala(arr) { return arr.length <= 1 ? arr.join('') : arr.slice(0, -1).join(', ') + ' ve ' + arr[arr.length - 1]; }
  var sonListe = 'market';

  function isle(c) {
    var v = veri(), k, l, i;
    switch (c.tur) {
      case 'not_ekle':
        if (!c.metin || c.metin.length < 2) return { text: 'Ne not alayım{ A}?' };
        if (hassas(c.metin)) return { text: 'Şifre, kart, IBAN veya kimlik numarası gibi bilgileri güvenlik için not almıyorum{ A}.' };
        v.notlar.push({ id: yeniId(), metin: bas(c.metin), zaman: simdi() }); kaydet(v);
        return { text: 'Not aldım{ A}: "' + bas(c.metin) + '".', card: { type: 'action', title: 'Not', actions: [{ label: 'Notlarım', act: 'say:notlarımı oku' }] } };
      case 'not_oku':
        if (!v.notlar.length) return { text: 'Hiç notun yok{ A}. "Not al: …" diyebilirsin.' };
        if (c.son) return { text: 'Son notun: "' + v.notlar[v.notlar.length - 1].metin + '".' };
        return { text: v.notlar.length + ' notun var{ A}. Son ' + Math.min(3, v.notlar.length) + ' not: ' + v.notlar.slice(-3).reverse().map(function (x) { return '"' + x.metin + '"'; }).join(', ') + '.',
                 card: { type: 'list', title: 'Notlar', rows: v.notlar.slice(-10).reverse().map(function (x) { return { left: x.metin, right: new Date(x.zaman).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) }; }) } };
      case 'not_ara': {
        var w = kat(c.sorgu).split(' ').filter(function (x) { return x.length >= 3; }).map(function (x) { return x.slice(0, Math.max(3, x.length - 2)); });
        var es = v.notlar.filter(function (x) { var t = kat(x.metin); return w.length && w.every(function (q) { return t.indexOf(q) >= 0; }); });
        if (!es.length) return { text: '"' + c.sorgu + '" ile ilgili notun yok{ A}.' };
        return { text: es.length === 1 ? 'Notun: "' + es[0].metin + '".' : es.length + ' not buldum: ' + es.slice(-3).reverse().map(function (x) { return '"' + x.metin + '"'; }).join(', ') + '.' };
      }
      case 'not_sil': {
        if (!v.notlar.length) return { text: 'Silinecek not yok{ A}.' };
        if (c.son) { var s = v.notlar.pop(); kaydet(v); return { text: 'Son notu sildim{ A}: "' + s.metin + '".' }; }
        var q = kat(c.sorgu), idx = -1;
        for (i = v.notlar.length - 1; i >= 0; i--) if (kat(v.notlar[i].metin).indexOf(q.slice(0, Math.max(3, q.length - 2))) >= 0) { idx = i; break; }
        if (idx < 0) return { text: '"' + c.sorgu + '" ile ilgili not bulamadım{ A}.' };
        var sn = v.notlar.splice(idx, 1)[0]; kaydet(v); return { text: 'Sildim{ A}: "' + sn.metin + '".' };
      }
      case 'not_temizle':
        if (!v.notlar.length) return { text: 'Silinecek not yok{ A}.' };
        return { text: v.notlar.length + ' notun hepsini sileyim mi{ A}? Bu geri alınamaz.', card: { type: 'action', title: 'Notlar', actions: [{ label: 'Sil', act: 'say:Evet' }, { label: 'Vazgeç', act: 'say:Vazgeç' }] },
                 onay: { soz: 'Siliyorum{ A}.', sonucGoster: true, run: function () { var v2 = veri(), n = v2.notlar.length; v2.notlar = []; kaydet(v2); return { say: n + ' notu sildim{ A}.' }; } } };
      case 'listeler': {
        var ad = Object.keys(v.listeler).map(function (x) { var n = v.listeler[x].filter(function (o) { return !o.alindi; }).length; return listeAdi(v, x) + ' (' + n + ')'; });
        return { text: 'Listelerin: ' + sirala(ad) + '.' };
      }
      case 'liste_olustur':
        k = listeAnahtari(c.liste);
        if (!v.listeler[k]) { v.listeler[k] = []; v.adlar[k] = bas(temiz(c.liste)) + ' listesi'; kaydet(v); }
        sonListe = k;
        return { text: listeAdi(v, k) + ' hazır{ A}. "' + bas(temiz(c.liste)) + ' listesine … ekle" diyebilirsin.' };
      case 'ekle': {
        if (!c.ogeler || !c.ogeler.length) return { text: 'Listeye ne ekleyeyim{ A}?' };
        k = c.liste ? listeAnahtari(c.liste) : sonListe;
        if (c.ogeler.some(hassas)) return { text: 'Bu bilgiyi güvenlik için listeye yazmıyorum{ A}.' };
        if (!v.listeler[k]) { v.listeler[k] = []; v.adlar[k] = bas(temiz(c.liste)) + ' listesi'; }
        l = v.listeler[k];
        var eklenen = [], zaten = [];
        c.ogeler.forEach(function (o) { var j = bul(l, o); if (j >= 0 && !l[j].alindi) zaten.push(l[j].metin); else if (j >= 0) { l[j].alindi = false; eklenen.push(l[j].metin); } else { l.push({ id: yeniId(), metin: o, alindi: false, zaman: simdi() }); eklenen.push(o); } });
        kaydet(v); sonListe = k;
        var acik = l.filter(function (x) { return !x.alindi; }).length;
        return { text: (eklenen.length ? sirala(eklenen.map(bas)) + ' ' + ekli(listeAdi(v, k), 'e').toLocaleLowerCase('tr-TR') + ' eklendi' : '') + (zaten.length ? (eklenen.length ? '; ' : '') + sirala(zaten) + ' zaten listede' : '') + '{ A}. Listede ' + acik + ' öğe var.',
                 card: listeKarti(v, k) };
      }
      case 'oku': {
        k = c.liste ? listeAnahtari(c.liste) : sonListe;
        l = v.listeler[k];
        if (!l) return { text: '"' + c.liste + '" adında bir listen yok{ A}. Listelerin: ' + sirala(Object.keys(v.listeler).map(function (x) { return listeAdi(v, x); })) + '.' };
        sonListe = k;
        var ac = l.filter(function (x) { return !x.alindi; });
        if (!ac.length) return { text: listeAdi(v, k) + ' boş{ A}.' + (l.length ? ' (Hepsi alınmış.)' : ''), card: l.length ? listeKarti(v, k) : null };
        return { text: ekli(listeAdi(v, k), 'de') + ' ' + ac.length + ' öğe var: ' + sirala(ac.map(function (x) { return x.metin; })) + '.', card: listeKarti(v, k) };
      }
      case 'cikar': case 'tamam': {
        var adaylar = c.liste ? [listeAnahtari(c.liste)] : [sonListe].concat(Object.keys(v.listeler).filter(function (x) { return x !== sonListe; }));
        var bulunan = [], yok = [], hangi = null;
        c.ogeler.forEach(function (o) {
          for (var a = 0; a < adaylar.length; a++) {
            var ll = v.listeler[adaylar[a]] || [], j = bul(ll, o);
            if (j >= 0 && (c.tur === 'cikar' || !ll[j].alindi)) { if (c.tur === 'cikar') bulunan.push(ll.splice(j, 1)[0].metin); else { ll[j].alindi = true; bulunan.push(ll[j].metin); } hangi = adaylar[a]; return; }
          }
          yok.push(o);
        });
        if (!bulunan.length) return c.kosullu ? null : { text: sirala(yok) + ' listede yok{ A}.' };   // "X aldım" listede yoksa normal akışa bırak
        kaydet(v); sonListe = hangi;
        var kalan = v.listeler[hangi].filter(function (x) { return !x.alindi; }).length;
        return { text: (c.tur === 'cikar' ? sirala(bulunan) + ' listeden çıkarıldı' : sirala(bulunan) + ' işaretlendi ✓') + '{ A}. ' + (kalan ? ekli(listeAdi(v, hangi), 'de') + ' ' + kalan + ' öğe kaldı.' : listeAdi(v, hangi) + (c.tur === 'cikar' ? ' boşaldı.' : ' tamamlandı!')), card: listeKarti(v, hangi) };
      }
      case 'alinanlari_temizle': {
        var top = 0;
        Object.keys(v.listeler).forEach(function (x) { var n = v.listeler[x].length; v.listeler[x] = v.listeler[x].filter(function (o) { return !o.alindi; }); top += n - v.listeler[x].length; });
        kaydet(v);
        return { text: top ? top + ' işaretli öğeyi temizledim{ A}.' : 'Temizlenecek işaretli öğe yok{ A}.' };
      }
      case 'temizle': case 'liste_sil': {
        k = c.liste ? listeAnahtari(c.liste) : sonListe;
        if (!v.listeler[k]) return { text: '"' + c.liste + '" adında bir listen yok{ A}.' };
        var silAd = listeAdi(v, k), tumu = c.tur === 'liste_sil';
        return { text: (tumu ? silAd + ' tamamen silinsin mi' : ekli(silAd, 'de') + 'ki ' + v.listeler[k].length + ' öğenin hepsi silinsin mi') + '{ A}?', card: { type: 'action', title: silAd, actions: [{ label: 'Sil', act: 'say:Evet' }, { label: 'Vazgeç', act: 'say:Vazgeç' }] },
                 onay: { soz: 'Siliyorum{ A}.', sonucGoster: true, run: function () { var v2 = veri(); if (tumu) { delete v2.listeler[k]; delete v2.adlar[k]; } else v2.listeler[k] = []; kaydet(v2); return { say: silAd + (tumu ? ' silindi{ A}.' : ' temizlendi{ A}.') }; } } };
      }
      case 'gonder': {
        k = c.liste ? listeAnahtari(c.liste) : sonListe;
        l = (v.listeler[k] || []).filter(function (x) { return !x.alindi; });
        if (!l.length) return { text: listeAdi(v, k) + ' boş; gönderecek bir şey yok{ A}.' };
        var metin = listeAdi(v, k) + ': ' + l.map(function (x) { return x.metin; }).join(', ');
        var kime = c.kime.replace(/['’].*$/, ''), B = root.AsilBaglam, kimeE = B && B.ek ? B.ek(kime, 'e') : kime + "'e";
        return { yonlendir: c.kanal === 'sms' ? kimeE + ' SMS ile ' + metin + ' yaz' : "WhatsApp'tan " + kimeE + ' ' + metin + ' yaz' };
      }
    }
    return null;
  }

  root.AsilListe = {
    parse: parse, isle: isle,
    _test: { kur: function (d, s) { depo = d; if (s) simdi = s; sonListe = 'market'; }, veri: veri },
  };
})(typeof window !== 'undefined' ? window : globalThis);
