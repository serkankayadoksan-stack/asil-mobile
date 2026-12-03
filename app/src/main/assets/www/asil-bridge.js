/*!
 * asil-bridge.js — Eon Finans / Aşil ↔ Android köprüsü (APK her sayfaya kendisi ekler)
 *
 * 1) Android WebView'de olmayan SpeechRecognition'ı (continuous dahil) telefonun motoruyla doldurur
 *    → Aşil Talk kodu DEĞİŞMEDEN çalışır.
 * 2) Telefon komutları: Aşil'in bulut sohbetine (/api/asil-chat) gidecek cümle bir telefon komutuysa
 *    ("Ahmet'i ara", "WhatsApp'tan ... yaz", "Instagram'ı aç", "... rota", "... çal")
 *    istek Groq'a GİTMEZ; telefonda yapılır ve Aşil cevabı kendi sesiyle söyler.
 * 3) "Hey Aşil" → Aşil Talk açılır ve dinlemeye başlar.
 * 4) Yedek dışa aktarma → İndirilenler/Eon; ödeme hatırlatmaları → Android bildirimi.
 * Tarayıcıda (APK dışında) hiçbir şeyi değiştirmez.
 */
(function () {
  'use strict';
  if (window.AsilPhone) return;
  var N = window.AsilNative;
  var native = !!(N && N.isNative && N.isNative());

  function parse(s) { try { return JSON.parse(s); } catch (e) { return { ok: false, error: String(s) }; } }
  function on(name, fn) { window.addEventListener(name, function (e) { fn(e.detail); }); }

  // ==================================================================
  // 1) SpeechRecognition (tek seferlik ve continuous)
  // ==================================================================
  if (native) {
    var active = null, nativeBusy = false;

    function nativeListen(r) { nativeBusy = true; N.listen(r.lang || 'tr-TR'); }
    function finish(r) {
      if (active === r) active = null;
      setTimeout(function () { r._fire('audioend'); r._fire('end'); }, 0);
    }
    function item(text, final) {
      var res = [{ transcript: text, confidence: 0.9 }];
      res.isFinal = final; res.item = function (i) { return res[i]; };
      return res;
    }
    function list(arr) { arr.item = function (i) { return arr[i]; }; return arr; }

    function NativeRecognition() {
      this.lang = 'tr-TR'; this.continuous = false; this.interimResults = false; this.maxAlternatives = 1;
      this.onstart = this.onresult = this.onerror = this.onend = this.onspeechstart =
        this.onspeechend = this.onaudiostart = this.onaudioend = null;
      this._l = {}; this._final = []; this._stopping = false; this._started = false; this._soft = false;
      this._partial = ''; this._promoteTimer = null;
    }
    var P = NativeRecognition.prototype;
    P.addEventListener = function (t, f) { (this._l[t] = this._l[t] || []).push(f); };
    P.removeEventListener = function (t, f) { this._l[t] = (this._l[t] || []).filter(function (x) { return x !== f; }); };
    P._fire = function (t, ev) {
      ev = ev || {}; ev.type = t; ev.target = this;
      try { if (typeof this['on' + t] === 'function') this['on' + t](ev); } catch (e) { console.error(e); }
      (this._l[t] || []).forEach(function (f) { try { f(ev); } catch (e) { console.error(e); } });
    };
    P.start = function () {
      if (active && active !== this) active.abort();
      active = this; this._final = []; this._stopping = false; this._started = false; this._partial = ''; clearTimeout(this._promoteTimer);
      nativeListen(this);
    };
    P.stop = function () {
      if (active !== this) return;
      this._stopping = true;
      if (!nativeBusy) { promote(this); finish(this); return; }
      N.stopListening();
      // Android, durdurma sonrası kesin sonucu geç verir ya da hiç vermez (yalnız ara sonuç kalır).
      // 600 ms içinde gelmezse son ara sonucu kesin sonuç olarak teslim et ve oturumu kapat.
      var self = this;
      clearTimeout(this._promoteTimer);
      this._promoteTimer = setTimeout(function () {
        if (active !== self) return;
        if (promote(self)) N.abortListening();
      }, 600);
    };
    /** Son ara sonucu kesin sonuca çevirir. Çevirdiyse true. */
    function promote(r) {
      var text = (r._partial || '').trim();
      if (!text) return false;
      r._partial = '';
      r._final.push(item(text, true));
      r._fire('result', { resultIndex: r._final.length - 1, results: list(r._final.slice()) });
      return true;
    }
    P.abort = function () {
      if (active !== this) return;
      this._stopping = true;
      if (nativeBusy) N.abortListening(); else finish(this);
    };

    on('asil:speech-start', function () {
      var r = active; if (!r || r._started) return;
      r._started = true; r._fire('start'); r._fire('audiostart');
    });
    on('asil:speech-begin', function () { if (active) active._fire('speechstart'); });
    on('asil:speech', function (d) {
      var r = active; if (!r || !d) return;
      var text = String(d.text || '');
      if (d.final) {
        if (!text.trim()) text = r._partial;      // boş kesin sonuç → son ara sonucu kullan
        r._partial = ''; clearTimeout(r._promoteTimer);
        if (!String(text || '').trim()) return;
        r._final.push(item(text, true));
        r._fire('result', { resultIndex: r._final.length - 1, results: list(r._final.slice()) });
      } else if (text) {
        r._partial = text;
        if (!r.interimResults) return;
        r._fire('result', { resultIndex: r._final.length, results: list(r._final.concat([item(text, false)])) });
      }
    });
    on('asil:speech-error', function (d) {
      var r = active; if (!r) return;
      var err = (d && d.error) || 'aborted';
      if (r._partial && (r._stopping || err === 'no-speech')) { promote(r); return; }   // ara sonuç kaybolmasın
      // continuous oturumda sessizlik/meşgul hataları sessizce yeniden başlatılır
      if (r.continuous && !r._stopping && (err === 'no-speech' || err === 'busy')) { r._soft = err === 'busy'; return; }
      r._stopping = true;
      r._fire('error', { error: err, message: '' });
    });
    on('asil:speech-end', function () {
      nativeBusy = false;
      var r = active; if (!r) return;
      if (r.continuous && !r._stopping) {
        promote(r);   // oturum kesin sonuç vermeden bittiyse ara sonuç kaybolmasın
        var delay = r._soft ? 400 : 120; r._soft = false;
        setTimeout(function () {
          if (active !== r) return;
          if (r._stopping) finish(r); else nativeListen(r);
        }, delay);
      } else {
        clearTimeout(r._promoteTimer);
        promote(r);
        r._fire('speechend'); finish(r);
      }
    });

    window.SpeechRecognition = NativeRecognition;
    window.webkitSpeechRecognition = NativeRecognition;
  }

  // ==================================================================
  // 1b) speechSynthesis (yalnızca tarayıcıda yoksa; Eon'un M1 sesi bunu kullanmaz)
  // ==================================================================
  if (native && !window.speechSynthesis) {
    var current = null, voicesCache = [];
    function loadVoices() {
      voicesCache = parse(N.voices() || '[]').map(function (v) {
        return { name: v.name, lang: 'tr-TR', localService: !v.network, default: !!v.selected, voiceURI: v.name };
      });
      return voicesCache;
    }
    if (typeof window.SpeechSynthesisUtterance !== 'function') {
      window.SpeechSynthesisUtterance = function (text) {
        this.text = text || ''; this.lang = 'tr-TR'; this.rate = 1; this.pitch = 1; this.volume = 1; this.voice = null;
        this.onstart = this.onend = this.onerror = null;
      };
    }
    var synth = {
      speaking: false, pending: false, paused: false, onvoiceschanged: null,
      getVoices: function () { return voicesCache.length ? voicesCache : loadVoices(); },
      speak: function (u) {
        if (u.voice && u.voice.name) N.setVoice(u.voice.name);
        current = u; synth.speaking = true;
        N.speak(String(u.text || ''), Number(u.rate) || 1, Number(u.pitch) || 1);
      },
      cancel: function () { N.stopSpeaking(); }, pause: function () {}, resume: function () {},
      addEventListener: function (t, f) { if (t === 'voiceschanged') synth.onvoiceschanged = f; }
    };
    on('asil:tts-ready', function () { loadVoices(); if (typeof synth.onvoiceschanged === 'function') synth.onvoiceschanged(); });
    on('asil:tts-start', function () { if (current && typeof current.onstart === 'function') current.onstart({ utterance: current }); });
    on('asil:tts-end', function () {
      synth.speaking = false; var u = current; current = null;
      if (u && typeof u.onend === 'function') u.onend({ utterance: u });
    });
    try { Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true }); } catch (e) { window.speechSynthesis = synth; }
  }

  // ==================================================================
  // 2) Telefon komutları
  // ==================================================================
  function need() { if (!native) return { ok: false, error: 'Bu özellik sadece telefon uygulamasında çalışır' }; }
  function stripSuffix(w) { return String(w || '').trim().replace(/['’][a-zçğıöşü]+$/i, ''); }
  function softStrip(w) { return w.replace(/(y?[ıiuü]|y?[ae])$/i, ''); }

  /** İsim ekli gelebilir: "Ahmet'i", "annemi", "Aliyi" → rehberde dener. */
  /** Rehber takma adı ("annem" → "Ayşe Yılmaz"); tablo yalnız telefonda: localStorage 'asil.aliases' (aliases.js ile aynı kural) */
  function aliasOf(name) {
    // Kişisel hafıza ("Eşimin adı Ayşe" → "eşimi ara")
    try { var hm = window.AsilMotor && window.AsilMotor.hafizaKisi && window.AsilMotor.hafizaKisi(String(name || '')); if (hm) return hm; } catch (e) {}
    try {
      var a = JSON.parse(localStorage.getItem('asil.aliases') || '{}') || {}, n = String(name || '').toLocaleLowerCase('tr-TR').replace(/[’]/g, "'").trim();
      var bare = n.replace(/['][a-zçğıöşü]*$/, '').replace(/(?:n[ıiuü]n|[ıiuü]n|d[ae]n|t[ae]n|d[ae]|t[ae]|y?[ıiuüae])$/, '');
      var tries = [n, n.replace(/['][a-zçğıöşü]*$/, ''), bare, bare.replace(/ğ$/, 'k')];
      for (var i = 0; i < tries.length; i++) if (tries[i] && Object.prototype.hasOwnProperty.call(a, tries[i])) return a[tries[i]];
    } catch (e) {}
    return null;
  }
  function tryNames(fn, name) {
    var al = aliasOf(name);
    if (al) { var ra = parse(fn(al)); if (ra.ok || ra.locked) return ra; }
    var first = stripSuffix(name), r = parse(fn(first));
    if (!r.ok && !r.locked && !/['’]/.test(name)) {
      var alt = softStrip(first);
      if (alt && alt !== first && alt.length >= 2) { var r2 = parse(fn(alt)); if (r2.ok) return r2; }
    }
    return r;
  }

  /** Cümleyi çözer ama hiçbir şey yapmaz. null = telefon komutu değil. */
  // ==================================================================
  // Aşama 3 — arama ve rehber: çağrı geçmişi, geri arama, rehbere ekleme, numara paylaşma
  // ==================================================================
  var GUN_MS = 864e5;
  function gunBasi(now, geri) { var d = new Date(now); d.setHours(0, 0, 0, 0); return d.getTime() - (geri || 0) * GUN_MS; }
  /** "bugün", "dün", "bu hafta", "son 3 gün" → {since, until, etiket} */
  function donem(t, now) {
    now = now || Date.now();
    var m;
    if (/\bbugün\b/.test(t)) return { since: gunBasi(now), etiket: 'Bugün' };
    if (/\bdün\b/.test(t)) return { since: gunBasi(now, 1), until: gunBasi(now), etiket: 'Dün' };
    if (/\bbu hafta\b/.test(t)) { var d = new Date(now), g = (d.getDay() + 6) % 7; return { since: gunBasi(now, g), etiket: 'Bu hafta' }; }
    if ((m = t.match(/\bson (\d+) gün/))) return { since: now - (+m[1]) * GUN_MS, etiket: 'Son ' + m[1] + ' günde' };
    if (/\bgeçen hafta\b/.test(t)) { var d2 = new Date(now), g2 = (d2.getDay() + 6) % 7; return { since: gunBasi(now, g2 + 7), until: gunBasi(now, g2), etiket: 'Geçen hafta' }; }
    return null;
  }
  var NUMARA = /(\+?\d[\d\s()-]{8,}\d)/;

  // ==================================================================
  // Aşama 4.1 — gelen mesajları okuma (bildirim arşivi + SMS kutusu; telefonda kalır)
  // ==================================================================
  function kanalBul(t) {
    if (/whats ?app|vatsap|\bwp\b/.test(t)) return 'whatsapp';
    if (/\bsms|kısa mesaj/.test(t)) return 'sms';
    if (/telegram/.test(t)) return 'telegram';
    if (/instagram|\bdm\b/.test(t)) return 'instagram';
    if (/messenger/.test(t)) return 'messenger';
    return '';
  }
  var KANAL_EKI = /\s*(?:whats ?app|vatsap|wp|sms|kısa mesaj|telegram|instagram|messenger)\S*(?:\s+(?:ile|üzerinden|olarak))?\s*/g;
  // ==================================================================
  // Aşama 8 — bulunan dosyalarla: "ilkini aç", "ikinci belgeyi Ahmet'e gönder", "o fotoğrafı paylaş"
  // ==================================================================
  var SIRA = [/^(?:ilk|birinci)/, /^ikinci/, /^üçüncü/, /^dördüncü/, /^beşinci/];
  var DOSYA_NESNE = /^(?:belge(?:yi)?|dosya(?:yı)?|fotoğraf(?:ı)?|resm(?:i)?|pdf(?:'?i)?|sonuc(?:u)?|evrak(?:ı)?|sözleşme(?:yi)?)$/;
  function dosyaBasi(bas) {
    var w = bas.split(/\s+/).filter(Boolean), sira = null, nesne = false, i = 0;
    if (/^(?:o|bu|şu)$/.test(w[0])) { sira = 0; i = 1; }
    if (w[i] && (SIRA.some(function (r) { return r.test(w[i]); }) || /^son(?:uncu\S*|unu|u)?$/.test(w[i]))) {
      sira = /^son/.test(w[i]) ? -1 : SIRA.findIndex(function (r) { return r.test(w[i]); }); i++;
    }
    if (w[i] && DOSYA_NESNE.test(w[i])) { nesne = true; i++; if (sira === null) sira = 0; }
    return i === w.length && (sira !== null) && (nesne || w.length && !/^(?:o|bu|şu)$/.test(w[w.length - 1])) ? sira : null;
  }
  function dosyaKomutu(t) {
    var m, sira;
    if ((m = t.match(/^(.+?)\s+(?:aç|göster|açar mısın)$/)) && (sira = dosyaBasi(m[1])) !== null) return { action: 'fileAct', eylem: 'ac', sira: sira };
    if ((m = t.match(/^(.+?)\s+paylaş$/)) && (sira = dosyaBasi(m[1])) !== null) return { action: 'fileAct', eylem: 'paylas', sira: sira };
    if (/(?:gönder|at|yolla|ilet)$/.test(t)) {
      var g = t.replace(/\s*(?:whats ?app\S*|vatsap\S*|sms\s+ile)\s*/g, ' ').replace(/\s+/g, ' ').trim(), w = g.split(' ');
      for (var j = 1; j < w.length - 1; j++) {
        if (!/['’]?(?:y?[ae])$/.test(w[j])) continue;
        var kisi = w.slice(j, w.length - 1).join(' ').replace(/['’](?:y?[ae])$/, '').replace(/(?:y?[ae])$/, function (x) { return /['’]/.test(w[j]) ? '' : x; });
        sira = dosyaBasi(w.slice(0, j).join(' '));
        var ham = w.slice(j, w.length - 1).join(' ');
        if (sira !== null) return { action: 'fileAct', eylem: 'gonder', sira: sira, who: /['’]/.test(ham) ? ham.replace(/['’](?:y?[ae])$/, '') : ham.length >= 5 ? ham.replace(/(?:y?[ae])$/, '') : ham };
      }
    }
    return null;
  }

  // ==================================================================
  // Aşama 6 — telefon kontrolü: durum, parlaklık, rahatsız etme, müzik, kamera, kısayollar
  // ==================================================================
  function cihazKomutu(t) {
    var m, g = t.replace(/[?!.]+$/, '').trim();
    if (/\b(?:nasıl|neden|niye|ne demek|nedir)\b/.test(g) && !/ne durumda|nasıl gidiyor/.test(g)) return null;   // bilgi sorusu
    // Durum
    if (/(?:^|\s)(?:pil|batarya|şarj)/.test(g) && /(?:kaç|yüzde|ne durumda|durum|ne kadar|seviye|bitiyor|bitti mi|doldu mu|kaldı|ne zaman dolar|dolmasına)/.test(g) || /^(?:şarjda mı(?:yım)?|şarj oluyor mu|pilim(?:\s+ne)?|şarjım(?:\s+ne)?)$/.test(g))
      return { action: 'durum', konu: 'pil' };
    if (/(?:depolama|hafıza|depo|yer)\w*/.test(g) && /(?:ne durumda|ne kadar|kaldı|doldu mu|durum|var mı|dolu mu)/.test(g) && !/takvim|hatırlat|bu yer|yeri kaydet|kaldığı yer/.test(g) || /ne kadar (?:boş )?yer (?:var|kaldı)/.test(g))
      return { action: 'durum', konu: 'depo' };
    if (/^(?:telefon(?:un)?|cihaz(?:ın)?)\s+(?:durumu|ne durumda|nasıl)$|^telefon durumu$/.test(g)) return { action: 'durum', konu: 'hepsi' };
    // Parlaklık
    if (/parlaklı[kğ]\w*|ekranı (?:aydınlat|karart)/.test(g) && !/ayar(?:lar)?(?:ı|ını)?(?:\s+aç)?$/.test(g)) {
      var yz = g.match(/yüzde\s*(\d{1,3})|%\s*(\d{1,3})/);
      var mod = /otomatik/.test(g) ? (/kapat/.test(g) ? 'otomatik_kapat' : 'otomatik_ac') : yz ? 'seviye' : /sonuna|en (?:yüksek|fazla)|maksimum|tam/.test(g) ? 'en_yuksek'
        : /en (?:düşük|az)|minimum/.test(g) ? 'en_dusuk' : /azalt|düşür|kıs|karart|indir/.test(g) ? 'azalt' : /yarı/.test(g) ? 'seviye' : 'artir';
      return { action: 'parlaklik', mod: mod, deger: yz ? +(yz[1] || yz[2]) : /yarı/.test(g) ? 50 : 0 };
    }
    // Rahatsız etme
    if (/rahatsız etme(?:yin)?|bildirimleri sustur|sessiz saat/.test(g)) {
      var sure = g.match(/(\d+|bir|yarım|iki|üç)\s+(saat|dakika)(?:lik|lığına|liğine|luğuna)?/);
      var dk = sure ? ({ bir: 1, yarım: 0.5, iki: 2, üç: 3 }[sure[1]] || +sure[1]) * (sure[2] === 'saat' ? 60 : 1) : 0;
      return { action: 'dnd', ac: !/kapat|kaldır|bitir|iptal/.test(g), dakika: dk };
    }
    // Müzik kontrolü
    if (/^(?:bu\s+)?(?:şarkı|şarkının adı|çalan şarkı|ne çalıyor|hangi şarkı|bu ne şarkı)(?:\s+(?:ne|nedir|kimin))?$|^bu şarkı kimin$|^ne çalıyor$|^çalan ne$/.test(g)) return { action: 'medya', tus: 'ne' };
    if (/^(?:müziği|şarkıyı|videoyu|müzik|şarkı)?\s*(?:durdur|duraklat|kapat|sustur)$/.test(g) && /müzi|şarkı|video|^(?:durdur|duraklat)$/.test(g)) return { action: 'medya', tus: 'duraklat' };
    if (/^(?:müziği|şarkıyı|videoyu)\s+(?:devam ettir|başlat|oynat|aç|sürdür)$|^müziğe devam(?: et)?$|^(?:müziği )?kaldığı yerden devam(?: et)?$/.test(g)) return { action: 'medya', tus: 'oynat' };
    if (/^(?:sonraki|sıradaki|diğer)\s+(?:şarkı|parça)(?:ya geç)?$|^şarkıyı (?:geç|atla|değiştir)$|^(?:bu şarkıyı )?atla$|^sonraki$/.test(g)) return { action: 'medya', tus: 'sonraki' };
    if (/^(?:önceki)\s+(?:şarkı|parça)(?:ya dön)?$|^önceki$|^(?:şarkıyı|önceki şarkıyı) (?:tekrar|baştan) (?:çal|başlat)$/.test(g)) return { action: 'medya', tus: 'onceki' };
    // Kamera
    if (/^(?:bir\s+)?(?:fotoğraf|resim|foto)\s+(?:çek|çekelim|çekmek istiyorum)$|^(?:kamerayla\s+)?fotoğraf çek$/.test(g)) return { action: 'kamera', mod: 'foto' };
    if (/^(?:bir\s+)?(?:selfie|özçekim|ön kamerayla fotoğraf)\s*(?:çek|çekelim|yap)?$|^ön kamerayı aç$/.test(g)) return { action: 'kamera', mod: 'selfie' };
    if (/^(?:bir\s+)?video\s+(?:çek|kaydet|kaydı başlat|çekelim)$/.test(g)) return { action: 'kamera', mod: 'video' };
    // Kısayollar (Aşil kısayolları erişilebilirlik servisi)
    if (/^(?:ekran(?:ın)?\s+(?:görüntüsü(?:nü)?|resmi(?:ni)?|fotoğrafı(?:nı)?)\s+(?:al|çek)|ss al|ekran görüntüsü)$/.test(g)) return { action: 'kisayol', ad: 'ekran_goruntusu' };
    if (/^(?:ekranı|telefonu)\s+kilitle$|^kilitle$/.test(g)) return { action: 'kisayol', ad: 'kilitle' };
    if (/^ana ekrana? (?:dön|git|geç)$|^ana ekran$/.test(g)) return { action: 'kisayol', ad: 'ana_ekran' };
    if (/^son uygulamalar(?:ı)?(?:\s+(?:aç|göster))?$/.test(g)) return { action: 'kisayol', ad: 'son_uygulamalar' };
    if (/^(?:bildirim paneli(?:ni)?|bildirimleri)\s+(?:aç|göster|indir)$/.test(g)) return { action: 'kisayol', ad: 'bildirimler' };
    if (/^hızlı ayarlar(?:ı)?\s+(?:aç|göster)$/.test(g)) return { action: 'kisayol', ad: 'hizli_ayarlar' };
    return null;
  }

  // ==================================================================
  // Aşama 5 — zaman: günlük özet, takvim okuma / bulma / taşıma / silme, alarmlar
  // ==================================================================
  var GUNLER = 'pazartesi|salı|çarşamba|perşembe|cuma|cumartesi|pazar';
  var ETK = '(?:toplantı|randevu|görüşme|etkinli[kğ]|buluşma|sunum|ziyaret|gösterim|yeme[kğ])';   // k→ğ yumuşaması: etkinliği, yemeği
  /** Dönem: bugün / yarın / bu hafta / haftaya / gün adı / tarih → {since, until, etiket} */
  function gunDonemi(t, now) {
    now = now || Date.now();
    var d = donem(t, now);
    if (d) { if (!d.until) d.until = d.etiket === 'Bugün' ? d.since + GUN_MS : d.etiket === 'Bu hafta' ? d.since + 7 * GUN_MS : now; return d; }
    if (/\byarın\w*/.test(t) && !/öbür gün|yarından sonra/.test(t)) return { since: gunBasi(now, -1), until: gunBasi(now, -2), etiket: 'Yarın' };
    if (/öbür gün|yarından sonra/.test(t)) return { since: gunBasi(now, -2), until: gunBasi(now, -3), etiket: 'Öbür gün' };
    if (/\b(?:haftaya|gelecek hafta|önümüzdeki hafta)\b/.test(t) && !new RegExp('(?:haftaya|gelecek hafta)\\s+(?:' + GUNLER + ')').test(t)) {
      var dd = new Date(now), g = (dd.getDay() + 6) % 7; return { since: gunBasi(now, g - 7), until: gunBasi(now, g - 14), etiket: 'Gelecek hafta' };
    }
    if (/\bbu ay\b/.test(t)) { var a = new Date(now); a.setDate(1); a.setHours(0, 0, 0, 0); var b = new Date(a); b.setMonth(b.getMonth() + 1); return { since: a.getTime(), until: b.getTime(), etiket: 'Bu ay' }; }
    var T = window.AsilTR, gm = t.match(new RegExp('(?:haftaya\\s+|gelecek\\s+)?(?:' + GUNLER + ')|\\d{1,2}\\s+(?:ocak|şubat|mart|nisan|mayıs|haziran|temmuz|ağustos|eylül|ekim|kasım|aralık)'));
    if (T && gm) { var x = T.date(gm[0], now); if (x) { var s = new Date(x.iso + 'T00:00:00').getTime(); return { since: s, until: s + GUN_MS, etiket: x.label }; } }
    return null;
  }
  /** "3'e", "yarın 11'e", "cumaya", "bir saat sonraya", "30 dakika ileri" → yeni başlangıç (ms). eski: etkinliğin eski başlangıcı */
  function yeniZaman(ifade, eski, now) {
    now = now || Date.now();
    var t = String(ifade || '').toLocaleLowerCase('tr-TR').trim(), m;
    if ((m = t.match(/^(?:(\d+|bir|yarım)\s+(saat|dakika|gün))\s*(?:sonraya|ileri|ileriye|sonra)?$/)) || (m = t.match(/^(\d+|bir|yarım)\s+(saat|dakika|gün)$/))) {
      var n = m[1] === 'bir' ? 1 : m[1] === 'yarım' ? 0.5 : +m[1];
      return eski + n * ({ saat: 3600e3, dakika: 60e3, gün: GUN_MS })[m[2]];
    }
    // Yalnız gün: "cumaya", "yarına", "pazartesiye" → aynı saat
    var gunYalin = t.replace(new RegExp('^((?:haftaya\\s+)?(?:' + GUNLER + '|yarın))(?:\\s+günü)?(?:ye|ya|e|a|na|ne)?$'), '$1');
    if (new RegExp('^(?:haftaya\\s+)?(?:' + GUNLER + '|yarın)$').test(gunYalin)) {
      var T = window.AsilTR, x = T && T.date(gunYalin, now);
      if (x) { var e = new Date(eski), y = new Date(x.iso + 'T00:00:00'); y.setHours(e.getHours(), e.getMinutes(), 0, 0); return y.getTime(); }
    }
    var RM = window.AsilReminder;
    if (!RM) return null;
    var norm = t.replace(/(\d{1,2}(?:[:.]\d{2})?)['’]?(?:e|a|ye|ya)(?=\s|$)/g, "$1'de").replace(new RegExp('\\b(' + GUNLER + ')(?:ye|ya|e|a)\\b'), '$1');
    var r = RM.parse(norm + ' hatırlat', now);
    return r && r.at ? r.at : null;
  }
  function zamanKomutu(t) {
    var m, g = t.replace(/[?]+$/, '').trim();
    // Alarmlar (saat uygulaması)
    if (/^(?:alarmlar(?:ım|ımı|ı)?|kurulu alarmlar(?:ı)?)(?:\s+(?:göster|neler|ne|listele|aç))?$/.test(g)) return { action: 'alarmList' };
    if ((m = g.match(/^(?:(.+?)['’]?(?:deki|daki|teki|taki)\s+)?alarm(?:ı|ımı)?\s+(?:iptal et|kapat|sil|kaldır)$/))) return { action: 'alarmCancel', when: m[1] || null };
    // Günlük özet
    if (/^(?:bugün|yarın)?\s*(?:neler var|ne var|programım(?:\s+ne| nasıl)?|beni neler bekliyor|günüm nasıl(?: geçecek)?|ne işlerim var|işlerim neler)$|^(?:bugünkü|yarınki)\s+programım|^(?:bugün|yarın)?\s*programımda\s+(?:neler|ne)\s+var$|^(?:günlük\s+)?özet(?:imi|i)?\s+(?:ver|söyle|oku|çıkar)$|^günlük özet$|^(?:bugün(?:kü)?\s+)?gün(?:ü|ümü)\s+özetle$|^(?:bugünü|yarını)\s+özetle$/.test(g))
      return { action: 'gunOzeti', gun: /yarın/.test(g) ? 1 : 0 };
    // Takvimden silme / taşıma (onaylı)
    if ((m = g.match(new RegExp('^(.*?)\\s*(' + ETK + '\\S*)\\s+(.+?)\\s+(?:al|taşı|ertele|kaydır|çek|yap)$'))) && !/hatırlat/.test(g)) {
      var hedef = m[3].replace(/\s+(?:ileri|sonraya)$/, function (x) { return x; });
      if (/^(?:iptal|sil)/.test(hedef)) return null;
      return { action: 'calMove', query: (m[1] + ' ' + m[2]).trim(), to: hedef };
    }
    if ((m = g.match(new RegExp('^(?:takvimden\\s+)?(.*?)\\s*(' + ETK + '\\S*)\\s+(?:sil|iptal et|kaldır|iptal)$'))) || (m = g.match(/^takvimden\s+(.+?)['’]?(?:y?[ıiuü])?\s+(sil|kaldır)$/)))
      return { action: 'calDelete', query: (m[1] + ' ' + (m[2] && !/^(?:sil|kaldır)$/.test(m[2]) ? m[2] : '')).trim() };
    // Sonraki etkinlik
    if (new RegExp('^(?:bir\\s+)?(?:sonraki|ilk|en yakın|sıradaki)\\s+(?:' + ETK + '\\S*)(?:\\s+(?:ne zaman|ne|nedir|kaçta|saat kaçta))?$').test(g)) return { action: 'calRead', next: true };
    // Bul: "Gökmen ile toplantım ne zaman", "yarınki toplantı saat kaçta", "tapu randevusu ne zaman"
    if ((m = g.match(new RegExp('^(.+?)\\s+(' + ETK + '\\S*)\\s+(?:ne zaman|saat kaçta|kaçta|hangi gün|nerede)$'))) ||
        (m = g.match(new RegExp('^(' + ETK + '\\S*)\\s+(?:ne zaman|saat kaçta|kaçta)$'))))
      return { action: 'calRead', query: m[2] ? m[1] + ' ' + m[2] : m[1], find: true, period: gunDonemi(g) };
    // Oku: "bugün takvimimde ne var", "yarın toplantılarım", "bu hafta randevularım", "takvimimi oku"
    if (/takvim(?:im|imi|imde|ime|de|e)?\b/.test(g) && /(?:ne var|neler var|göster|oku|neler|ne|boş muyum|bak)$/.test(g) || new RegExp('(?:' + ETK + ')(?:larım|lerim|larımı|lerimi|lar|ler)(?:\\s+(?:neler|ne|göster|oku|var mı))?$').test(g) || /\bboş muyum\b|\bmüsait miyim\b/.test(g))
      return { action: 'calRead', period: gunDonemi(g), query: (g.match(new RegExp('(' + ETK + ')(?:lar|ler)')) || [])[1] || '', bos: /boş muyum|müsait miyim/.test(g) };
    return null;
  }

  // Aşama 4.3 — konum paylaşma: "konumumu eşime gönder", "Ahmet'e konum at", "nerede olduğumu annemle paylaş", "konumumu paylaş"
  function konumKomutu(t) {
    var m, kanal = /\bsms|kısa mesaj|mesajla/.test(t) ? 'sms' : 'whatsapp';
    var g = t.replace(/\s*(?:whats ?app|vatsap|sms|kısa mesaj)\S*(?:\s+(?:ile|üzerinden))?\s*/g, ' ').replace(/\s+/g, ' ').trim();
    if (/^(?:konumumu|konum(?:umu)?|bulunduğum yeri|nerede olduğumu|yerimi)\s+(?:paylaş|gönder|at)$/.test(g)) return { action: 'shareLocation', to: null, channel: 'share' };
    if ((m = g.match(/^(?:konumumu|konumu|bulunduğum yeri|nerede olduğumu|yerimi|canlı konumumu)\s+(.+?)['’]?(?:y?[ae]|(?:y?la|y?le)|\s+ile)\s+(?:gönder|at|yolla|paylaş|ilet)$/)) ||
        (m = g.match(/^(.+?)['’]?(?:y?[ae])\s+(?:konumumu|konum|konumu|bulunduğum yeri|nerede olduğumu)\s+(?:gönder|at|yolla|paylaş|ilet)$/)))
      return { action: 'shareLocation', to: m[1].replace(/\s+(?:ile)$/, ''), channel: kanal };
    // Aşama 9.2 — yerler: "burası evim", "burayı ofis olarak kaydet", "kayıtlı yerlerim", "ev konumunu sil"
    if (/^(?:kayıtlı|kaydettiğim)\s+(?:yerler|konumlar)(?:ım|imi|ımı|im)?(?:\s+(?:neler|göster|listele))?$/.test(g)) return { action: 'yerler' };
    if ((m = g.match(/^(?:burası|burayı|bulunduğum yer(?:i)?|şu an olduğum yer(?:i)?)\s+(.+?)(?:\s+(?:olarak|diye)\s+(?:kaydet|işaretle|hatırla|ayarla))?$/)) && !/^(?:neresi|ne|nasıl|kim|güzel|çok|hangi)/.test(m[1]))
      return { action: 'yerKaydet', yer: m[1] };
    if ((m = g.match(/^(.+?)\s+konum(?:u|um)\s+burası$|^(.+?)\s+konumunu\s+(?:buraya|burası olarak)\s+(?:ayarla|kaydet|değiştir)$/))) return { action: 'yerKaydet', yer: m[1] || m[2] };
    if ((m = g.match(/^(.+?)\s+konum(?:unu|umu)\s+(?:sil|unut|kaldır)$/))) return { action: 'yerSil', yer: m[1] };
    return null;
  }

  // Aşama 4.2 — cevaplama: "cevap ver: tamam", "tamam diye cevap ver", "Ahmet'e cevap yaz: geliyorum", "okundu olarak işaretle"
  function cevapKomutu(t) {
    var m;
    if (/^(?:hepsini |bunu |mesajı |mesajları )?okundu(?:\s+olarak)?\s+(?:işaretle|işaretler misin|yap|yapar mısın)$/.test(t)) return { action: 'markRead' };
    if ((m = t.match(/^(?:(\S+(?:\s+\S+)?)['’](?:y?[ae])\s+)?(.+?)\s+(?:diye|olarak)\s+(?:cevap\s+(?:ver|yaz|gönder)|yanıt\s+ver|cevapla|yanıtla)$/)))
      return { action: 'replyMessage', who: m[1] ? m[1].replace(/['’]$/, '') : null, text: m[2] };
    if ((m = t.match(/^(?:(\S+(?:\s+\S+)?)['’]?(?:y?[ae])\s+)?(?:cevap\s+(?:ver|yaz|gönder|at)|yanıt\s+(?:ver|yaz|gönder)|cevapla|yanıtla)(?:\s*[:,]\s*|\s+)?(.*)$/)) && !/^(?:nasıl|ne)\b/.test(t))
      return { action: 'replyMessage', who: m[1] ? m[1].replace(/['’]$/, '') : null, text: (m[2] || '').replace(/^(?:olarak|şunu|şöyle)\s+/, '').trim() || null };
    return null;
  }

  // Aşama 9.3: "maillerimi oku" → "mesajlarımı oku" (kanal: eposta); okuma kalıpları ortak
  var EPOSTA = /(?:^|\s)(?:e-?posta|e-?mail|i?meyl|mail|gmail|outlook)(l[ae]r)?((?:[ıiuü]m[ıi])|(?:[ıiuü]m)|m[ıi]|m|[ıi]n[ıi]|n[ıi]|[ıi]nd[ae]|y[ıi]|[ıi]|d[ae])?(?=$|\s)/;
  function epostaCevir(t) {
    var m = t.match(EPOSTA); if (!m) return null;
    var ek = m[2] || '', y = 'mesaj' + (m[1] ? 'lar' : '');
    if (/^[ıiuü]?m[ıi]$/.test(ek)) y += 'ımı'; else if (/^[ıiuü]?m$/.test(ek)) y += 'ım'; else if (/^[ıi]?n[ıi]$/.test(ek)) y += 'ını'; else if (/^(?:[ıi]|y[ıi])$/.test(ek)) y += 'ı';
    return t.replace(m[0], (m[0].charAt(0) === ' ' ? ' ' : '') + y).replace(/\s+/g, ' ').trim();
  }
  function mesajOkuKomutu(t) {
    // "Ahmet'e mail at: yarın geliyorum" → e-posta uygulaması yeni ileti olarak açılır (göndermeyi kullanıcı yapar)
    var em = t.match(/^(?:(.+?)['’]?(?:y?[ae])\s+)?(?:bir\s+)?(?:e-?posta|e-?mail|mail)\s+(?:at|yaz|gönder|yolla)(?:\s*[:,]\s*|\s+)?(.*)$/);
    if (em && !/^(?:nasıl|ne)/.test(t)) return { action: 'epostaYaz', who: em[1] || null, text: (em[2] || '').replace(/^(?:diye|olarak)\s+/, '').trim() || null };
    var ep = epostaCevir(t);
    if (ep) { var c0 = mesajOkuKomutuIc(ep); if (c0 && c0.action === 'readMessages') { c0.kanal = 'eposta'; return c0; } return null; }
    return mesajOkuKomutuIc(t);
  }
  function mesajOkuKomutuIc(t) {
    var m, kanal = kanalBul(t), d = donem(t), g = t.replace(KANAL_EKI, ' ').replace(/\s+/g, ' ').trim();
    var oku = { action: 'readMessages', kanal: kanal, period: d };
    if (/^(?:hepsini|devamını|kalanları|diğerlerini|tümünü)\s*(?:de\s+)?(?:oku|okur musun|söyle)$/.test(g)) return { action: 'readMessages', mode: 'devam' };
    // Doğrulama kodu (SMS): "kod geldi mi", "gelen kodu oku"
    if (/(?:doğrulama|onay|güvenlik|giriş)?\s*kod(?:u|um)?\s+(?:geldi mi|ne|nedir|oku)$|^gelen kodu oku$|^son kodu oku$/.test(g)) return { action: 'readMessages', mode: 'kod', kanal: 'sms' };
    // Okunmamış / yeni
    if (/^(?:yeni|okunmamış)\s+mesaj(?:ım|lar|larım)?(?:\s+(?:var mı|neler|ne|oku|göster))?$|^okunmamış(?:lar|larım)?\s*(?:neler|ne)?$|^mesajım var mı$|^(?:bana\s+)?(?:kim|kimler)\s+(?:yazdı|yazmış|mesaj attı|mesaj atmış)$|^(?:en son\s+)?kim yazdı$/.test(g) && !/en son/.test(g))
      return Object.assign(oku, { mode: 'okunmamis' });
    // Son mesaj
    if (/^(?:en\s+)?son\s+(?:gelen\s+)?mesaj(?:ı|ım|ımı|ını|lar|ları)?(?:\s+(?:oku|okur musun|ne|nedir|kimden|kimden geldi|kimden gelmiş))?$|^en son kim yazdı$|^son gelen(?:i)? oku$/.test(g) ||
        (kanal && /^(?:en\s+)?son\s+(?:gelen\s+)?(?:oku|okur musun|ne|nedir|kimden)$/.test(g))) return Object.assign(oku, { mode: 'son' });
    // Kişiden: "Ahmet ne yazdı", "Ahmet'in mesajını oku", "Ahmet'ten mesaj var mı", "ofis grubunda ne yazılmış"
    if ((m = g.match(/^(.+?)['’]?(?:n[ıiuü]n|[ıiuü]n)\s+(?:son\s+)?mesaj(?:ı|ını|larını)\s+(?:oku|okur musun|söyle)$/)) ||
        (m = g.match(/^(.+?)\s+(?:bana\s+)?(?:ne\s+(?:yazdı|yazmış|demiş|dedi|gönderdi|göndermiş|atmış|attı)|bir şey yazdı mı|yazdı mı|mesaj attı mı|mesaj atmış mı)$/)) ||
        (m = t.match(/^(.+?)['’]?(?:dan|den|tan|ten)\s+(?:gelen\s+)?(?:son\s+)?(?:(?:whats ?app\S*|telegram\S*)\s+)?(?:mesaj|sms)\S*\s+(?:var mı|oku|okur musun|neler|ne|geldi mi)$/)) ||
        (m = g.match(/^(.+?)\s+grub(?:u|unda|unu)\s+(?:ne(?:ler)?\s+(?:yazılmış|konuşulmuş|yazmışlar|konuşmuşlar|var)|mesajlarını oku|oku)$/))) {
      var kim = m[1].replace(/^(?:bugün|dün|bu hafta)\s+/, '').trim();
      if (/^(?:kim|kimler|biri|birisi|ne)$/.test(kim)) return null;
      if (/grub/.test(g) && !/grub/.test(kim)) kim = kim;   // grup adı sohbet adında aranır
      return Object.assign(oku, { mode: 'kisi', who: kim });
    }
    // Liste / özet
    if (/^(?:gelen\s+)?mesajlar(?:ım|ımı|ı)?\s+(?:oku|okur musun|özetle|neler)$|^(?:bugün|dün|bu hafta)?\s*(?:gelen\s+)?mesajlar(?:ı|ımı)?\s+(?:oku|özetle)$|^(?:bugün|dün)\s+(?:kim|kimler)\s+yazdı$|^mesajları özetle$|^(?:bugün|dün)\s+gelen\s+mesajlar(?:ı)?\s+(?:neler|oku)$/.test(g.replace(/\s+/g, ' ').trim()))
      return Object.assign(oku, { mode: 'liste' });
    return null;
  }
  function rehberKomutu(t) {
    var m, d = donem(t);
    // Geri arama: kimi arayacağını Aşil çağrı geçmişinden bulur (onay ister)
    if (/^(?:(?:en\s+)?son\s+)?(?:beni\s+)?(?:arayanı|arayan kişiyi|arayan numarayı)\s+(?:geri\s+)?(?:ara|arar mısın|arasana|dön)$/.test(t) ||
        /^(?:geri\s+(?:ara|dön|dönüş yap(?:alım)?|arayalım)|geri arama yap|geri arar mısın)$/.test(t)) return { action: 'callBack', filter: 'gelen' };
    if (/^(?:(?:en\s+)?son\s+)?cevapsız\s+(?:aramayı|arayanı|aramaya|çağrıyı|çağrıya)\s+(?:geri\s+)?(?:ara|dön|arar mısın)$|^cevapsız\s+aramalara?\s+dön$/.test(t)) return { action: 'callBack', filter: 'cevapsiz' };
    if (/^(?:(?:en\s+)?son\s+)?(?:arananı|aradığım kişiyi|aradığımı|aradığım numarayı)\s+(?:tekrar\s+|yeniden\s+|bir daha\s+)?ara$|^son numarayı (?:tekrar\s+)?ara$/.test(t)) return { action: 'callBack', filter: 'giden' };
    // Numara paylaşma: "Ahmet'in numarasını Mehmet'e gönder" (kanal belirtilmezse WhatsApp)
    if ((m = t.match(/^(.+?)['’]?(?:n[ıiuü]n|[ıiuü]n)\s+(?:telefon\s+)?numarasını\s+(?:(whats ?app\S*|vatsap\S*|sms\s+ile|sms\S*|mesajla)\s+)?(.+?)['’]?(?:y?[ae])\s+(?:(whats ?app\S*|vatsap\S*|sms\s+ile|sms\S*|mesajla)\s+)?(?:gönder|at|yolla|ilet|paylaş|yaz)$/)))
      return { action: 'shareContact', who: m[1], to: m[3], channel: /sms|mesajla/.test((m[2] || '') + ' ' + (m[4] || '')) ? 'sms' : 'whatsapp' };
    if ((m = t.match(/^(.+?)['’]?(?:n[ıiuü]n|[ıiuü]n)\s+(?:telefon\s+)?numarasını\s+paylaş$/))) return { action: 'shareContact', who: m[1], to: null, channel: 'share' };
    // Rehbere ekleme: "0532 111 22 33 numarasını Ahmet olarak kaydet", "Ahmet'i 0532… olarak rehbere ekle"
    if ((m = t.match(/^(.+?)\s+(?:numarasını|numarayı)\s+(.+?)\s+(?:olarak|adıyla|ismiyle)\s+(?:rehbere\s+|kişilere\s+)?(?:kaydet|ekle)$/)) && NUMARA.test(m[1]))
      return { action: 'addContact', number: m[1].match(NUMARA)[1].replace(/[\s()-]/g, ''), name: m[2] };
    if ((m = t.match(/^(.+?)['’]?(?:y?[ıiuü])?\s+(\+?\d[\d\s()-]{8,}\d)\s+(?:olarak|numarasıyla|numarası ile)\s+(?:rehbere\s+|kişilere\s+)?(?:kaydet|ekle)$/)))
      return { action: 'addContact', name: m[1], number: m[2].replace(/[\s()-]/g, '') };
    if ((m = t.match(/^(?:rehbere|kişilere)\s+(.+?)\s+(\+?\d[\d\s()-]{8,}\d)\s+(?:olarak\s+)?(?:kaydet|ekle)$/))) return { action: 'addContact', name: m[1], number: m[2].replace(/[\s()-]/g, '') };
    if ((m = t.match(/^(.+?)\s+(?:rehbere|kişilere)\s+(?:kaydet|ekle)$/)) && NUMARA.test(m[1])) return { action: 'addContact', name: null, number: m[1].match(NUMARA)[1].replace(/[\s()-]/g, '') };
    if (/^(?:rehbere\s+)?(?:yeni\s+)?(?:kişi|numara)\s+(?:ekle|kaydet)$|^rehbere\s+(?:birini\s+)?ekle$/.test(t)) return { action: 'addContact', name: null, number: null };
    // Çağrı geçmişi
    if (/whats ?app|vatsap|sms|mesaj/.test(t)) return null;
    if (/cevapsız\s+(?:arama|çağrı)|kaç\s+cevapsız/.test(t) && !/\b(?:ara|dön)$/.test(t)) return { action: 'callLog', filter: 'cevapsiz', period: d };
    if ((m = t.match(/^(.+?)\s+(?:beni\s+)?(?:aradı mı|en son ne zaman aradı|ne zaman aradı|beni aradı)\??$/)) && !/^(?:kim|kimler|biri|birisi)$/.test(m[1]))
      return { action: 'callLog', filter: 'gelen', who: m[1].replace(/^(?:bugün|dün|bu hafta)\s+/, ''), period: d };
    if (/(?:^|\s)(?:en son\s+)?kim(?:ler)?\s+(?:aradı|aramış)|(?:^|\s)beni kim(?:ler)? (?:aradı|aramış)|arayanlar\S*|(?:gelen|son gelen) aramalar\S*/.test(t)) return { action: 'callLog', filter: 'gelen', last: /en son/.test(t), period: d };
    if (/(?:^|\s)(?:en son\s+)?kim(?:i|leri)\s+(?:aradım|aramıştım|aramışım)|aradığım (?:kişiler|numaralar)|giden aramalar\S*/.test(t)) return { action: 'callLog', filter: 'giden', last: /en son/.test(t), period: d };
    if (/^(?:son\s+)?aramalar(?:ım|ımı)?(?:\s+(?:neler|göster|listele|oku))?$|arama geçmiş\S*|son aramalar\S*|çağrı geçmiş\S*/.test(t)) return { action: 'callLog', filter: 'hepsi', period: d };
    return null;
  }

  /** Latin harfli marka adları (Instagram, WiFi) İngilizce küçültülür; Türkçe kural "ınstagram" yapıyordu. */
  function lower(s) {
    return String(s || '').replace(/[A-Za-z][A-Za-z'’]*/g, function (w) { return /I/.test(w) && /[a-z]/.test(w) ? w.toLowerCase() : w; }).toLocaleLowerCase('tr-TR');
  }
  // Telefonun kendi özellikleri: uygulama adı değildir ("feneri aç" Telefon uygulamasını açmasın)
  var DEVICE = /(?:^|\s)(?:el\s+)?(?:fener|flaş|ışı[ğk]|lamba|wi-?fi|wi fi|kablosuz|bluetooth|internet|mobil veri|hücresel|uçak mod|konum|gps|hotspot|nfc|ses|zil|medya ses|titreşim|sessiz|parlaklı[kğ]|ekran)/;
  // Komut değil, arama/bilgi isteği: YouTube'da/Google'da bir şey aramak, aynı cümlede birden çok iş
  var NOT_CMD = /youtube['’]?(?:da|de|ta|te)\s+\S|youtube['’]?(?:dan|den|tan|ten)\s+\S.*(?:aç|ara|izle|bul)$|google['’]?(?:da|de)|internette/;
  var MULTI = /(?:ara|yaz|aç|kapat|kur|çal|hatırlat|uyandır|ekle|gönder|at)(?:,|\s+(?:ve|sonra|ardından|daha sonra|bir de)\s)/;

  function parseCommand(text) {
    var t = lower(text)
      .replace(/^\s*(hey\s+)?a[sş][iı]l[,!.\s]*/, '')
      .replace(/^\s*baba[,\s]+/, '')
      .replace(/[.!?]+$/, '').replace(/\s+lütfen$/, '').replace(/\s+/g, ' ').trim();
    var m;
    if (NOT_CMD.test(t) || MULTI.test(t)) return null;
    var rc = dosyaKomutu(t) || cihazKomutu(t) || zamanKomutu(t) || konumKomutu(t) || cevapKomutu(t) || mesajOkuKomutu(t) || rehberKomutu(t);
    if (rc) return rc;
    if (/whats ?app|vatsap|watsap/.test(t)) {
      var w = t.replace(/(whats ?app|vatsap|watsap)(['’]?(tan|dan|ta|da))?/g, ' ').replace(/\s+/g, ' ').trim();
      // Önce kesme işaretli ad ("Ayşe Tan'a …"): iki kelimelik adlar bölünmesin; yoksa ilk kelimenin eki
      // Birden çok alıcı: "Ahmet'e ve Mehmet'e … yaz"
      m = w.match(/^((?:[^\s'’]+['’](?:y?[ae]),?\s+(?:ve\s+)?)+[^\s'’]+['’](?:y?[ae]))\s+(.+?)\s+(?:diye\s+)?(?:yaz|gönder|mesaj at|mesaj gönder|at|söyle|ilet|bildir)$/);
      if (m && /\s/.test(m[1])) return { action: 'whatsapp', who: m[1].split(/,?\s+(?:ve\s+)?/).map(function (x) { return x.replace(/['’].*$/, ''); }).join(' ve '), text: m[2] };
      m = w.match(/^(.+?)['’](?:y?[ae])\s+(.+?)\s+(?:diye\s+)?(?:yaz|gönder|mesaj at|mesaj gönder|at|söyle|ilet|bildir)$/) ||
          w.match(/^(\S+?)(?:y?[ae])\s+(.+?)\s+(?:diye\s+)?(?:yaz|gönder|mesaj at|mesaj gönder|at|söyle|ilet|bildir)$/) ||
          w.match(/^(.+?)['’]?(?:y?[ae])\s+(.+?)\s+(?:diye\s+)?(?:yaz|gönder|mesaj at|mesaj gönder|at|söyle|ilet|bildir)$/);
      if (m) return { action: 'whatsapp', who: m[1], text: m[2] };
      m = w.match(/^(.+?)['’]?(?:y?[ae])\s+(?:mesaj\s+)?(?:yaz|at|gönder)$/);
      if (m) return { action: 'whatsapp', who: m[1], text: '' };
    }
    m = t.match(/^(.+?)\s+(?:bir\s+)?(?:ara|arar mısın|arayabilir misin|arasana|telefon et|telefonla ara|çevir|aramanı istiyorum|ararsın)$/);
    if (m && !/(?:^|\s)(?:bul|getir|göster|sms|mesaj|whats|belge\S*|dosya\S*|pdf\S*|evrak\S*|fotoğraf\S*|resim\S*|görüntü\S*|foto\S*|e-?posta\S*|e-?mail\S*|mail\S*|gmail\S*)(?:\s|$)/.test(m[1])) return { action: 'call', who: m[1].replace(/\s+hemen$/, '') };
    m = t.match(/^(.+?)\s+(?:rota|yol tarifi|navigasyon)(?:\s+(?:ayarla|oluştur|başlat|aç|ver|çiz))?$/) ||
        t.match(/^(.+?)\s+(?:nasıl giderim|götür beni|beni götür)$/);
    if (m) return { action: 'route', destination: m[1].replace(/['’]?(y?[ae]|n[ae])$/, '') };
    m = t.match(/^(?:youtube m[üu]zik(?:['’]?(?:te|ten|de|den))?\s+)?(.+?)\s+(?:çal|oynat|dinlet)$/);
    if (m) return { action: 'music', query: m[1] };
    m = t.match(/^(.+?)\s+(?:uygulamasını\s+|uygulamayı\s+)?(?:aç|açar mısın|açsana|başlat)$/);
    if (m && !DEVICE.test(m[1])) return { action: 'openApp', app: m[1] };
    return null;
  }

  function findApp(raw) {
    var app = stripSuffix(raw), r = parse(N.findApp(app));
    if (!r.ok && !/['’]/.test(raw)) { var alt = softStrip(app); if (alt !== app) { var r2 = parse(N.findApp(alt)); if (r2.ok) return r2; } }
    return r;
  }

  var LOCKED = { say: 'Baba, rehbere bakabilmem için önce telefonun kilidini açman gerekiyor.',
    card: { type: 'action', title: 'Telefon kilitli', button: 'Kilidi aç', action: 'unlock' } };

  function saatYaz(ms, now) {
    var d = new Date(ms), hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    var g0 = gunBasi(now || Date.now());
    if (ms >= g0) return hm;
    if (ms >= g0 - GUN_MS) return 'dün ' + hm;
    return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) + ' ' + hm;
  }
  function kimAdi(x) { return x.name || x.number || 'Gizli numara'; }
  var B_EK = function (ad, hal) { var B = window.AsilBaglam; return B && B.ek ? B.ek(ad, hal) : ad + (hal === 'i' ? "'ı" : hal === 'e' ? "'a" : "'ın"); };

  /** Rehberden tek kişi seçer; aynı puanda birden çok farklı ad varsa {ambig:[…]} döner (Aşil hangisi diye sorar). */
  function pickContact(who) {
    if (!N.findContacts) return tryNames(function (n) { return N.findContact(n); }, who);
    var al = aliasOf(who), denenen = [];
    if (al) denenen.push(al);
    var first = stripSuffix(who); denenen.push(first);
    if (!/['’]/.test(who)) { var alt = softStrip(first); if (alt && alt !== first && alt.length >= 2) denenen.push(alt); }
    for (var i = 0; i < denenen.length; i++) {
      var r = parse(N.findContacts(denenen[i]));
      if (r.locked) return r;
      if (!r.ok || !r.list || !r.list.length) continue;
      var top = r.list[0].score, adlar = [], tops = [];
      r.list.forEach(function (x) { if (x.score === top && adlar.indexOf(x.name) < 0) { adlar.push(x.name); tops.push(x); } });
      if (tops.length >= 2 && top < 4) return { ok: false, ambig: tops.slice(0, 3) };
      return { ok: true, name: r.list[0].name, number: r.list[0].number };
    }
    return { ok: false };
  }
  function secimPlani(r, eylem, metin) {
    var adlar = r.ambig.map(function (x) { return x.name; });
    var liste = adlar.length === 2 ? adlar[0] + ' ve ' + adlar[1] : adlar.slice(0, -1).join(', ') + ' ve ' + adlar[adlar.length - 1];
    var komut = function (ad) { return eylem === 'ara' ? B_EK(ad, 'i') + ' ara' : "WhatsApp'tan " + B_EK(ad, 'e') + ' ' + (metin ? metin + ' yaz' : 'mesaj at'); };
    return { say: 'Rehberde ' + adlar.length + ' kişi var: ' + liste + '. ' + (eylem === 'ara' ? 'Hangisini arayayım?' : 'Hangisine yazayım?'),
             card: { type: 'list', title: 'Hangisi?', rows: r.ambig.map(function (x) { return { left: x.name, sub: x.number }; }),
                     actions: adlar.map(function (ad) { return { label: ad, act: 'say:' + komut(ad) }; }) },
             secim: { eylem: eylem === 'ara' ? 'ara' : 'whatsapp', adaylar: adlar, metin: metin || null } };
  }

  /** Komutu kontrol eder; Aşil'in söyleyeceği cevabı ve (varsa) sonra yapılacak eylemi döner. */
  function prepare(c) {
    var r;
    switch (c.action) {
      case 'readMessages': { var po = mesajOku(c); if (po.baglam) sonOkunan = Object.assign({ zaman: Date.now() }, po.baglam); return po; }
      case 'replyMessage': return mesajaCevap(c);
      case 'shareLocation': return konumPaylas(c);
      case 'yerKaydet': return yerKaydet(c);
      case 'epostaYaz': return epostaYaz(c);
      case 'yerSil': return yerSil(c);
      case 'yerler': return yerListesi();
      case 'gunOzeti': return gunOzeti(c);
      case 'durum': return cihazDurumu(c);
      case 'fileAct': return dosyaEylemi(c);
      case 'parlaklik': return parlaklikAyarla(c);
      case 'dnd': return rahatsizEtme(c);
      case 'medya': return medyaKontrol(c);
      case 'kamera': return N.openCamera ? { say: { foto: 'Kamerayı açıyorum; çekmek için deklanşöre bas.', selfie: 'Ön kamerayı açmayı deniyorum; açılmazsa kamerada çevir düğmesine bas.', video: 'Video kamerasını açıyorum; kayda sen başla.' }[c.mod], run: function () { N.openCamera(c.mod); } } : { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
      case 'kisayol': return kisayol(c);
      case 'calRead': return takvimOku(c);
      case 'calMove': return takvimTasi(c);
      case 'calDelete': return takvimSil(c);
      case 'alarmList': return N.showAlarms ? { say: 'Saat uygulamasındaki alarmlarını açıyorum.', run: function () { N.showAlarms(); } } : { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
      case 'alarmCancel': return alarmIptal(c);
      case 'markRead': return okunduYap();
      case 'callLog': return cagriGecmisi(c);
      case 'callBack': return geriAra(c);
      case 'addContact': return rehbereEkle(c);
      case 'shareContact': return numaraPaylas(c);
      case 'call':
        r = pickContact(c.who);
        if (r.ambig) return secimPlani(r, 'ara');
        if (r.locked) return LOCKED;
        if (!r.ok) return { say: 'Baba, rehberde ' + stripSuffix(c.who) + ' diye birini bulamadım.' };
        return { say: 'Tamam baba, ' + r.name + ' aranıyor.', run: function () { N.call(r.number); },
                 card: { type: 'phone', name: r.name, sub: 'Aranıyor · ' + r.number, actions: [{ label: 'Tekrar ara', act: 'call:' + r.number }, { label: 'WhatsApp', act: 'wa:' + r.number }] } };
      case 'whatsapp':
        if (c.text && window.AsilBaglam && window.AsilBaglam.dolayli) c.text = window.AsilBaglam.dolayli(c.text);
        var grupM = String(c.who || '').match(/^(.+?)\s+grub(?:u|un)$/);
        if (grupM) return grupMesaji(grupM[1], c.text);
        if (/\s+ve\s+|,\s*/.test(c.who || '')) return cokluMesaj(String(c.who).split(/\s*,\s*|\s+ve\s+/), c.text);
        r = pickContact(c.who);
        if (r.ambig) return secimPlani(r, 'whatsapp', c.text);
        if (r.ok && c.text && N.canReply && N.canReply('whatsapp', r.name)) {
          var pd = gonderPlani({ kisi: r.name, kanal: 'whatsapp', anahtar: null, grup: false }, c.text);
          pd.say = pd.say.replace(/ yazayım mı\?$/, ' göndereyim mi? WhatsApp\'ı açmadan gönderebilirim.');
          return pd;
        }
        if (r.locked) return LOCKED;
        if (!r.ok) return { say: 'Baba, rehberde ' + stripSuffix(c.who) + ' diye birini bulamadım.' };
        return { say: 'Tamam baba, ' + r.name + ' için WhatsApp mesajını hazırlıyorum' + (c.text ? ': «' + c.text + '»' : '') + '. Göndermek için sen bas.',
                 run: function () { N.whatsapp(r.number, c.text); },
                 card: { type: 'phone', name: r.name, sub: 'WhatsApp' + (c.text ? ' · “' + c.text + '”' : ''), actions: [{ label: 'WhatsApp\'ı aç', act: 'wa:' + r.number }, { label: 'Ara', act: 'call:' + r.number }] } };
      case 'openApp':
        r = findApp(c.app);
        if (!r.ok) return null; // uygulama değilse normal sohbete devam etsin
        return { say: r.app + ' açılıyor.', run: function () { N.openApp(r.app); },
                 card: { type: 'phone', name: r.app, sub: 'Uygulama', actions: [{ label: 'Tekrar aç', act: 'app:' + r.app }] } };
      case 'route':
        return { say: 'Rotayı hazırlıyorum: ' + c.destination + '.', run: function () { N.route(c.destination); },
                 card: { type: 'phone', name: c.destination, sub: 'Haritalar · rota', actions: [{ label: 'Rotayı aç', act: 'route:' + c.destination }] } };
      case 'music':
        return { say: 'YouTube Müzik\'te açıyorum: ' + c.query + '.', run: function () { N.music(c.query); },
                 card: { type: 'phone', name: c.query, sub: 'YouTube Müzik', actions: [{ label: 'Tekrar çal', act: 'music:' + c.query }] } };
    }
    return null;
  }

  // ---- Mesaj okuma. Mesaj metni yalnız gösterilir / okunur; ASLA komut olarak yorumlanmaz.
  var KANAL_ADI = { whatsapp: 'WhatsApp', sms: 'SMS', telegram: 'Telegram', instagram: 'Instagram', messenger: 'Messenger', eposta: 'E-posta' };
  var KANAL_DE = { whatsapp: "WhatsApp'ta ", sms: "SMS'te ", telegram: "Telegram'da ", instagram: "Instagram'da ", messenger: "Messenger'da ", eposta: '' };
  // Genel gönderen sözcükleri: "bankadan SMS geldi mi", "kargodan mesaj var mı"
  var GENEL_GONDEREN = {
    banka: /akbank|garanti|bbva|yap[ıi] ?kredi|ykb|i[şs] ?bank|isbank|ziraat|halkbank|vak[ıi]f|qnb|finansbank|denizbank|enpara|\bteb\b|\bing\b|kuveyt|albaraka|fibabanka|odeabank|[şs]ekerbank|papara|banka/i,
    kargo: /yurti[çc]i|aras|mng|ptt|s[üu]rat|hepsijet|trendyol ?express|ups|dhl|kolay gelsin|kargo/i,
    operat: /turkcell|vodafone|t[üu]rk ?telekom|bimcell|pttcell/i,
  };
  function bas1(s) { return String(s || '').replace(/(^|\s)(\S)/g, function (_, a, b) { return a + b.toLocaleUpperCase('tr-TR'); }); }
  var okumaKuyrugu = [];
  function medyaMetni(s) {
    s = String(s || '').replace(/\s+/g, ' ').trim();
    if (/^(?:📷|🖼)\s*(?:fotoğraf|photo|resim)?$/i.test(s) || /^fotoğraf$/i.test(s)) return 'bir fotoğraf gönderdi';
    if (/^(?:🎤|🎙)|^sesli mesaj|^voice message/i.test(s)) return 'sesli mesaj gönderdi';
    if (/^(?:🎥|📹)|^video$/i.test(s)) return 'video gönderdi';
    if (/^📄|\.(?:pdf|docx?|xlsx?)\b/i.test(s)) return 'belge gönderdi: ' + s.replace(/^📄\s*/, '');
    if (/^📍|^konum$|^location$/i.test(s)) return 'konum gönderdi';
    if (/^(?:sticker|çıkartma)$/i.test(s)) return 'çıkartma gönderdi';
    return null;
  }
  function alinti(x) {
    var md = medyaMetni(x.metin);
    if (md) return md;
    var s = String(x.metin || '').replace(/\s+/g, ' ').trim();
    return '«' + (s.length > 280 ? s.slice(0, 277) + '…' : s) + '»';
  }
  function kimden(x) { return x.grup && x.kisi && x.sohbet && x.kisi !== x.sohbet ? x.sohbet + ' grubunda ' + x.kisi : x.kisi || x.sohbet || 'Bilinmeyen'; }
  function mesajSatiri(x) { if (x.kanal === 'eposta') return kimden(x) + ' e-posta göndermiş: ' + alinti(x); var md = medyaMetni(x.metin); return kimden(x) + (md ? ' ' + md : ' yazdı: ' + alinti(x)); }
  /** Kanal söylenmediyse "mesaj" e-postayı kapsamaz; e-posta istenince yalnız e-posta */
  function kanalSuz(l, kn) { return (l || []).filter(function (x) { return kn ? x.kanal === kn : x.kanal !== 'eposta'; }); }
  function erisimYok() {
    return { say: 'Mesajları okuyabilmem için bildirim erişimi vermen gerekiyor. Açtıktan sonra gelen mesajları okuyabilirim; hiçbiri telefondan çıkmaz.',
             card: { type: 'action', title: 'Bildirim erişimi', actions: [{ label: 'Erişimi aç', act: 'perm:bildirim' }] } };
  }
  function arsiv(p) {
    if (!N.messages) return { ok: false, eski: true };
    return parse(N.messages(JSON.stringify(p)));
  }
  function smsKutusu(limit, since, who, sorgu, okunmamis) {
    if (!N.smsInbox) return { ok: false, eski: true };
    return parse(N.smsInbox(limit, since || 0, who || '', sorgu || '', !!okunmamis));
  }
  /** Arşiv + SMS kutusu birleşir (aynı mesaj iki yerden gelirse bir kez) */
  function birlestir(a, b) {
    var out = (a || []).slice();
    (b || []).forEach(function (x) {
      if (!out.some(function (y) { return y.metin === x.metin && Math.abs((y.zaman || 0) - (x.zaman || 0)) < 120000; })) out.push(x);
    });
    return out.sort(function (x, y) { return (y.zaman || 0) - (x.zaman || 0); });
  }
  function kartListe(l, baslik) {
    return { type: 'list', title: baslik, rows: l.slice(0, 5).map(function (x) {
      return { left: x.grup ? x.sohbet : (x.kisi || x.sohbet), sub: (KANAL_ADI[x.kanal] || '') + ' · ' + (medyaMetni(x.metin) || String(x.metin || '').slice(0, 80)), right: saatYaz(x.zaman) };
    }), more: l.length > 5 ? (l.length - 5) + ' mesaj daha' : '' };
  }
  function baglamOf(x) { return x ? { kisi: x.grup ? x.sohbet : (x.kisi || x.sohbet), kanal: x.kanal, anahtar: x.anahtar || null, grup: !!x.grup, numara: x.numara || null } : null; }
  function mesajOku(c) {
    if (c.mode === 'devam') {
      if (!okumaKuyrugu.length) return { say: 'Okunacak başka mesaj kalmadı.' };
      var parca = okumaKuyrugu.splice(0, 5);
      return { say: parca.map(function (x, i) { return (i + 1) + '. ' + mesajSatiri(x) + ' (' + saatYaz(x.zaman) + ')'; }).join(' ') + (okumaKuyrugu.length ? ' ' + okumaKuyrugu.length + ' mesaj daha var.' : ''),
               dis: true, baglam: baglamOf(parca[parca.length - 1]) };
    }
    var since = c.period ? c.period.since : 0, kn = c.kanal || '';
    var r, l = [];
    if (c.mode === 'kod') {
      r = smsKutusu(5, Date.now() - 30 * 60000, '', '', false);
      if (r.locked) return LOCKED;
      if (r.eski) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
      if (r.izin === false) return { say: 'SMS\'leri okuyabilmem için izin vermen gerekiyor.', card: { type: 'action', title: 'İzin', actions: [{ label: 'İzin ver', act: 'perm:sms' }] } };
      var kodlu = (r.list || []).filter(function (x) { return /\b\d{4,8}\b/.test(x.metin) && /kod|code|şifre|doğrulama|onay|otp/i.test(x.metin); });
      if (!kodlu.length) return { say: 'Son yarım saatte doğrulama kodu içeren SMS gelmemiş.' };
      var kod = kodlu[0].metin.match(/\b\d{4,8}\b/)[0];
      return { say: kodlu[0].kisi + ' kodu ' + saatYaz(kodlu[0].zaman) + ' gelmiş: ' + kod.split('').join(' ') + '.', card: { type: 'action', title: 'Kod: ' + kod, actions: [{ label: 'Kopyala', act: 'copy:' + kod }] }, dis: true };
    }
    if (c.mode === 'okunmamis') {
      r = arsiv({ okunmamis: true, kanal: kn });
      if (r.locked) return LOCKED;
      if (r.eski) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
      if (!r.erisim) return erisimYok();
      l = kanalSuz(r.list, kn);
      if (kn === 'sms' || !kn) { var s1 = smsKutusu(10, 0, '', '', true); if (s1.ok) l = birlestir(l, s1.list); }
      l.sort(function (x, y) { return (y.zaman || 0) - (x.zaman || 0); });
      if (!l.length) return { say: kn === 'eposta' ? 'Okunmamış e-postan yok (bildirim panelinde duran e-posta yok).' : (kn ? KANAL_DE[kn] : '') + 'okunmamış mesajın yok.' };
      if (kn === 'eposta') {
        okumaKuyrugu = l.slice(1);
        return { say: (l.length === 1 ? '1 okunmamış e-postan var. ' : l.length + ' okunmamış e-postan var. En son ') + mesajSatiri(l[0]) + (okumaKuyrugu.length ? ' "Hepsini oku" dersen diğerlerini de okurum.' : ''),
                 card: kartListe(l, 'Okunmamış e-postalar'), dis: true, baglam: baglamOf(l[0]) };
      }
      var sohbetler = {};
      l.forEach(function (x) { var k = x.grup ? x.sohbet + ' grubu' : (x.kisi || x.sohbet); sohbetler[k] = (sohbetler[k] || 0) + (x.adet || 1); });
      var ad = Object.keys(sohbetler), ozet = ad.slice(0, 4).map(function (k) { return k + (sohbetler[k] > 1 ? ' (' + sohbetler[k] + ')' : ''); }).join(', ');
      okumaKuyrugu = l.slice(1);
      return { say: (ad.length === 1 ? ad[0] + ' sana yazmış' + (sohbetler[ad[0]] > 1 ? ' (' + sohbetler[ad[0]] + ' mesaj)' : '') + '. '
                                      : ad.length + ' sohbette okunmamış mesajın var: ' + ozet + (ad.length > 4 ? ' ve diğerleri' : '') + '. En son ')
                    + mesajSatiri(l[0]) + (okumaKuyrugu.length ? ' Diğerlerini de okuyayım mı? "Hepsini oku" diyebilirsin.' : ''),
               card: kartListe(l, 'Okunmamış mesajlar'), dis: true, baglam: baglamOf(l[0]) };
    }
    var kim = c.who ? stripSuffix(c.who) : '';
    var al = aliasOf(kim); if (al) kim = al;
    var genel = null;
    Object.keys(GENEL_GONDEREN).forEach(function (g) { if (!genel && kim && low(kim).indexOf(g) === 0 && kim.length <= g.length + 3) genel = GENEL_GONDEREN[g]; });
    var aranan = genel ? '' : kim;
    r = arsiv({ kanal: kn === 'sms' ? 'sms' : kn, kisi: aranan, since: since, limit: 30 });
    if (r.locked) return LOCKED;
    if (r.eski) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
    l = r.ok ? kanalSuz(r.list, kn) : [];
    if (!kn || kn === 'sms') { var s2 = smsKutusu(30, since, aranan, '', false); if (s2.ok) l = birlestir(l, s2.list); }
    if (genel) l = l.filter(function (x) { return genel.test((x.kisi || '') + ' ' + (x.sohbet || '')); });
    if (c.period && c.period.until) l = l.filter(function (x) { return x.zaman < c.period.until; });
    if (!l.length) {
      if (!r.erisim && kn !== 'sms') return erisimYok();
      if (kn === 'eposta') return { say: (kim ? bas1(kim) + ' adına' : (c.period ? c.period.etiket + ' ' : '') + 'gelen') + ' e-posta yok. E-postaları bildirimlerinden görüyorum; bildirim erişimi açılmadan önce gelenler ve bildirimi kapalı hesaplar görünmez.' };
      if (kim) return { say: (kn ? KANAL_DE[kn] : '') + bas1(kim) + (genel ? ' mesajı yok.' : ' adına kayıtlı mesaj yok. Ben yalnız bildirim erişimi açıldıktan sonra gelen mesajları görebiliyorum.') };
      return { say: (c.period ? c.period.etiket + ' ' : '') + 'gelen mesaj yok.' };
    }
    if (kn === 'eposta' && c.mode !== 'liste') {   // e-posta: son / kişiden
      okumaKuyrugu = c.mode === 'kisi' ? l.slice(1, 10) : [];
      return { say: (c.mode === 'son' ? 'Son e-posta ' : '') + kimden(l[0]) + (c.mode === 'son' ? ' kişisinden, ' : ' ') + saatYaz(l[0].zaman) + (c.mode === 'son' ? ': ' : ' e-posta göndermiş: ') + alinti(l[0])
                    + (okumaKuyrugu.length ? ' ' + okumaKuyrugu.length + ' e-posta daha var; "hepsini oku" diyebilirsin.' : ''),
               card: kartListe(l, c.mode === 'son' ? 'Son e-posta' : kimden(l[0])), dis: true, baglam: baglamOf(l[0]) };
    }
    if (c.mode === 'son') {
      okumaKuyrugu = [];
      return { say: 'Son mesaj ' + (l[0].grup ? l[0].sohbet + ' grubunda ' + l[0].kisi : l[0].kisi) + ' kişisinden, ' + (KANAL_ADI[l[0].kanal] || '') + ', ' + saatYaz(l[0].zaman) + ': ' + alinti(l[0]),
               card: kartListe(l.slice(0, 1), 'Son mesaj'), dis: true, baglam: baglamOf(l[0]) };
    }
    if (c.mode === 'kisi') {
      var adi = l[0].grup && l[0].sohbet && low(l[0].sohbet).indexOf(low(kim)) >= 0 ? l[0].sohbet + ' grubu' : (l[0].kisi || kim);
      okumaKuyrugu = l.slice(1, 10);
      var adiIn = /grubu$/.test(adi) ? adi + 'nun' : B_EK(adi, 'in');
      return { say: (l.length === 1 ? adi + ' tek mesaj yazmış' : adiIn + ' son mesajı') + ' (' + (KANAL_ADI[l[0].kanal] || '') + ', ' + saatYaz(l[0].zaman) + '): ' + alinti(l[0])
                    + (okumaKuyrugu.length ? ' ' + okumaKuyrugu.length + ' mesaj daha var; "hepsini oku" diyebilirsin.' : ''),
               card: kartListe(l, adi), dis: true, baglam: baglamOf(l[0]) };
    }
    // liste / özet
    var gun = c.period ? l : l.filter(function (x) { return x.zaman > Date.now() - GUN_MS; });
    if (!gun.length) gun = l.slice(0, 10);
    var say = {};
    gun.forEach(function (x) { var k = x.grup ? x.sohbet + ' grubu' : (x.kisi || x.sohbet); say[k] = (say[k] || 0) + 1; });
    var kimler = Object.keys(say).sort(function (a, b) { return say[b] - say[a]; });
    okumaKuyrugu = gun.slice(1, 15);
    return { say: (c.period ? c.period.etiket + ' ' : 'Son 24 saatte ') + gun.length + (kn === 'eposta' ? ' e-posta' : ' mesaj') + ' gelmiş: ' + kimler.slice(0, 4).map(function (k) { return k + (say[k] > 1 ? ' (' + say[k] + ')' : ''); }).join(', ')
                  + (kimler.length > 4 ? ' ve diğerleri' : '') + '. En son ' + mesajSatiri(gun[0]) + (okumaKuyrugu.length ? ' "Hepsini oku" dersen sırayla okurum.' : ''),
             card: kartListe(gun, 'Gelen mesajlar'), dis: true, baglam: baglamOf(gun[0]) };
  }
  function low(s) { return String(s || '').toLocaleLowerCase('tr-TR'); }

  // ---- Cevaplama (Aşama 4.2): her gönderim onaylıdır; mümkünse bildirimden doğrudan, değilse uygulama yazılı açılır
  var sonOkunan = null, CEVAP_OMRU = 15 * 60000;
  function cevapHedefi(who) {
    if (!who) return sonOkunan && Date.now() - sonOkunan.zaman < CEVAP_OMRU ? sonOkunan : null;
    var kim = stripSuffix(who), al = aliasOf(kim); if (al) kim = al;
    var u = arsiv({ okunmamis: true });
    var es = u && u.ok ? (u.list || []).filter(function (x) { return low((x.kisi || '') + ' ' + (x.sohbet || '')).indexOf(low(kim)) >= 0; }) : [];
    if (es.length) return baglamOf(es[0]);
    var a = arsiv({ kisi: kim, limit: 1 });
    if (a && a.ok && a.list && a.list.length) return baglamOf(a.list[0]);
    var sk = smsKutusu(1, 0, kim, '', false);
    if (sk && sk.ok && sk.list && sk.list.length) return baglamOf(sk.list[0]);
    return { kisi: bas1(kim), kanal: null, anahtar: null, grup: false, numara: null, bilinmiyor: true };
  }
  function gonderPlani(h, metin) {
    var kanalAdi = KANAL_ADI[h.kanal] || '';
    var ad = h.grup ? h.kisi + ' grubuna' : B_EK(h.kisi, 'e');
    return {
      say: ad + ({ whatsapp: " WhatsApp'tan", sms: ' SMS ile', telegram: " Telegram'dan", instagram: " Instagram'dan", messenger: " Messenger'dan" }[h.kanal] || '') + ' «' + metin + '» yazayım mı?',
      card: { type: 'phone', name: h.grup ? h.kisi + ' (grup)' : h.kisi, sub: (kanalAdi ? kanalAdi + ' · ' : '') + '«' + metin + '»', actions: [{ label: 'Gönder', act: 'say:Evet' }, { label: 'Vazgeç', act: 'say:Vazgeç' }] },
      onay: { soz: 'Gönderiyorum{ A}.', kisi: h.kisi, metin: metin, run: function () { return gonder(h, metin); }, duzenle: function (yeni) { return gonderPlani(h, yeni); } },
    };
  }
  /** Onaydan sonra çalışır. {say} döner: sohbet ekranı bunu gösterir. */
  function gonder(h, metin) {
    var r = N.replyMessage ? parse(N.replyMessage(JSON.stringify({ anahtar: h.anahtar || '', kanal: h.kanal || '', sohbet: h.kisi, metin: metin }))) : { ok: false };
    if (r.ok) return { say: 'Gönderdim{ A}.' };
    if (r.locked) return { say: 'Göndermek için önce telefonun kilidini açman gerekiyor{ A}.' };
    // Doğrudan olmadı (bildirim kapanmış / süresi dolmuş): uygulamayı mesaj yazılı aç, gönder'e kullanıcı basar
    if (h.kanal === 'sms' && h.numara) { N.openUrl('smsto:' + String(h.numara).replace(/[^\d+]/g, '') + '?body=' + encodeURIComponent(metin)); return { say: 'Bildirim kapandığı için doğrudan gönderemedim; SMS\'i yazılı açtım, göndere sen bas{ A}.' }; }
    if (h.grup || !h.kisi) { N.whatsapp('', metin); return { say: 'Bildirim kapandığı için doğrudan gönderemedim. WhatsApp\'ı mesaj yazılı açtım; sohbeti seçip göndere sen bas{ A}.' }; }
    var w = parse(N.whatsapp(h.kisi, metin));
    if (w.ok) return { say: 'Bildirim kapandığı için doğrudan gönderemedim; WhatsApp\'ı mesaj yazılı açtım, göndere sen bas{ A}.' };
    N.whatsapp('', metin);
    return { say: h.kisi + ' rehberde yok; WhatsApp\'ı mesaj yazılı açtım, sohbeti seçip göndere sen bas{ A}.' };
  }
  function mesajaCevap(c) {
    if (N.isLocked && N.isLocked()) return LOCKED;
    var h = cevapHedefi(c.who);
    if (!h) return { say: 'Kime cevap vereyim? Önce "son gelen mesajı oku" diyebilirsin.' };
    if (h.kanal === 'eposta') return { say: 'E-postalara buradan cevap yazamıyorum; e-posta uygulamasında yazman gerekiyor. Gmail\'i açayım mı?', card: { type: 'action', title: 'E-posta', actions: [{ label: 'Gmail\'i aç', act: 'app:Gmail' }] } };
    if (h.bilinmiyor && !c.text) return { say: B_EK(h.kisi, 'e') + ' ne yazayım?', bekle: { tur: 'cevap_metin' }, baglam: h };
    if (!c.text) return { say: (h.grup ? h.kisi + ' grubuna' : B_EK(h.kisi, 'e')) + ' ne yazayım?', bekle: { tur: 'cevap_metin' }, baglam: h };
    if (h.bilinmiyor) h.kanal = 'whatsapp';
    sonOkunan = Object.assign({ zaman: Date.now() }, h);
    return gonderPlani(h, c.text.replace(/^["'«]|["'»]$/g, ''));
  }
  // ---- Grup ve çoklu alıcı (WhatsApp)
  function grupMesaji(grup, metin) {
    var ad = bas1(grup);
    if (!metin) return { say: ad + ' grubuna ne yazayım?', bekle: { tur: 'cevap_metin' }, baglam: { kisi: ad, kanal: 'whatsapp', grup: true } };
    if (N.canReply && N.canReply('whatsapp', ad)) return gonderPlani({ kisi: ad, kanal: 'whatsapp', grup: true, anahtar: null }, metin);
    return { say: 'Gruplara doğrudan yazamıyorum (grubun açık bildirimi yok). WhatsApp\'ı mesaj yazılı açıyorum; ' + ad + ' grubunu seçip göndere sen bas.',
             run: function () { N.whatsapp('', metin); }, card: { type: 'phone', name: ad + ' (grup)', sub: 'WhatsApp · «' + metin + '»', actions: [] } };
  }
  function cokluMesaj(adlar, metin) {
    var kisiler = [], yok = [];
    for (var i = 0; i < adlar.length; i++) {
      var r = pickContact(adlar[i]);
      if (r.locked) return LOCKED;
      if (r.ambig) return { say: 'Rehberde birden çok ' + stripSuffix(adlar[i]) + ' var: ' + r.ambig.map(function (x) { return x.name; }).join(', ') + '. Tam adını söyler misin?' };
      if (!r.ok) yok.push(bas1(stripSuffix(adlar[i]))); else kisiler.push(r);
    }
    if (yok.length) return { say: 'Rehberde ' + yok.join(' ve ') + ' bulunamadı.' };
    if (!metin) return { say: 'Ne yazayım?' };
    var adStr = kisiler.map(function (k) { return k.name; }).join(', ').replace(/, ([^,]*)$/, ' ve $1');
    return {
      say: adStr + ' kişilerine WhatsApp\'tan «' + metin + '» göndereyim mi?',
      card: { type: 'list', title: 'Alıcılar', rows: kisiler.map(function (k) { return { left: k.name, sub: k.number }; }), actions: [{ label: 'Gönder', act: 'say:Evet' }, { label: 'Vazgeç', act: 'say:Vazgeç' }] },
      onay: { soz: 'Gönderiyorum{ A}.', metin: metin, run: function () {
        var dogrudan = [], kalan = [];
        kisiler.forEach(function (k) {
          var ok = N.canReply && N.canReply('whatsapp', k.name) && parse(N.replyMessage(JSON.stringify({ kanal: 'whatsapp', sohbet: k.name, metin: metin }))).ok;
          (ok ? dogrudan : kalan).push(k);
        });
        if (kalan.length === 1) N.whatsapp(kalan[0].number, metin);
        else if (kalan.length > 1) N.whatsapp('', metin);   // WhatsApp paylaşımında birden çok sohbet seçilebilir
        var parcalar = [];
        if (dogrudan.length) parcalar.push(dogrudan.map(function (k) { return k.name; }).join(', ') + ' kişisine doğrudan gönderdim');
        if (kalan.length === 1) parcalar.push(kalan[0].name + ' için WhatsApp\'ı mesaj yazılı açtım, göndere sen bas');
        if (kalan.length > 1) parcalar.push('WhatsApp\'ı mesaj yazılı açtım; ' + kalan.map(function (k) { return k.name; }).join(', ') + ' sohbetlerini seçip gönder');
        return { say: parcalar.join('; ') + '{ A}.' };
      } },
    };
  }

  // ---- Konum paylaşma: konum yalnız onaydan sonra alınır; harita bağlantısı mesajla gider
  function konumAl(cb, taze) {
    var g = window.navigator && window.navigator.geolocation;
    if (!g) return cb(null, 'yok');
    g.getCurrentPosition(function (p) { cb({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }); },
      function (e) { cb(null, e && e.code === 1 ? 'izin' : 'hata'); }, { enableHighAccuracy: true, timeout: taze ? 25000 : 15000, maximumAge: taze ? 0 : 120000 });
  }
  function konumMetni(k) { return '📍 Konumum: https://maps.google.com/?q=' + k.lat.toFixed(6) + ',' + k.lon.toFixed(6); }
  function bildir(s) { try { if (window.AsilChat && window.AsilChat.toast) window.AsilChat.toast(s); } catch (e) {} }
  // ---- Aşama 9.3: e-posta yazma — alıcı ve gönderim e-posta uygulamasında kullanıcıda (hesaba bağlanılmaz)
  function epostaYaz(c) {
    var kim = c.who ? bas1(stripSuffix(c.who)) : '';
    var url = 'mailto:?' + (c.text ? 'body=' + encodeURIComponent(c.text) : '');
    return { say: 'E-posta uygulamanı yeni ileti olarak açıyorum' + (c.text ? ', metni yazdım' : '') + '; ' + (kim ? 'alıcıya ' + kim + '\'in adresini' : 'alıcıyı') + ' sen seçip gönder\'e basacaksın.',
             run: function () { N.openUrl(url); } };
  }

  // ---- Aşama 9.2: kayıtlı yerler (koordinatlar yalnız telefonda; JS'e yalnız ad döner)
  function yerAd(s) { var RM = window.AsilReminder; var a = String(s || '').replace(/^(?:benim|bizim)\s+/, '').replace(/\s+(?:konumu|konumum)$/, ''); return RM && RM.yerAdi ? RM.yerAdi(a) : a; }
  function yerGoster(a) { return a === 'ev' ? 'Ev' : a === 'ofis' ? 'Ofis' : a.charAt(0).toLocaleUpperCase('tr-TR') + a.slice(1); }
  function yerKaydet(c) {
    if (!N.savePlace) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
    var ad = yerAd(c.yer);
    if (!ad || ad.length < 2) return { say: 'Burayı hangi adla kaydedeyim? Örneğin "burası evim".' };
    return { say: 'Konumunu alıyorum; burayı "' + yerGoster(ad) + '" olarak kaydedeceğim.', run: function () {
      konumAl(function (k, hata) {
        if (!k) return bildir(hata === 'izin' ? 'Konum izni verilmedi' : 'Konum alınamadı; konum servisinin açık olduğundan emin ol');
        var r = parse(N.savePlace(ad, k.lat, k.lon, k.acc || 0));
        if (!r.ok) return bildir('Konumu kaydedemedim');
        bildir(yerGoster(ad) + ' konumunu kaydettim' + (k.acc > 150 ? ' (konum tam net değil; açık alanda tekrar söyleyebilirsin)' : ''));
      }, true);
    } };
  }
  function yerSil(c) {
    if (!N.deletePlace) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
    var ad = yerAd(c.yer);
    return { say: N.deletePlace(ad) ? yerGoster(ad) + ' konumunu sildim.' : yerGoster(ad) + ' diye kayıtlı bir yer yok.' };
  }
  function yerListesi() {
    if (!N.places) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
    var l = parse(N.places()); if (!Array.isArray(l)) l = [];
    if (!l.length) return { say: 'Kayıtlı yerin yok. Bir yerdeyken "burası evim" ya da "burayı ofis olarak kaydet" diyebilirsin.' };
    return { say: 'Kayıtlı yerlerin: ' + l.map(yerGoster).join(', ') + '.' };
  }
  function konumPaylas(c) {
    var hedef = null;
    if (c.to) {
      var gm = String(c.to).match(/^(.+?)\s+grub(?:u|un)$/);
      if (gm) hedef = { kisi: bas1(gm[1]), grup: true };
      else {
        var r = pickContact(c.to);
        if (r.locked) return LOCKED;
        if (r.ambig) return { say: 'Rehberde birden çok ' + stripSuffix(c.to) + ' var: ' + r.ambig.map(function (x) { return x.name; }).join(', ') + '. Tam adını söyler misin?' };
        if (!r.ok) return { say: 'Rehberde ' + stripSuffix(c.to) + ' diye birini bulamadım.' };
        hedef = { kisi: r.name, numara: r.number };
      }
    }
    var kime = !hedef ? 'Konumunu paylaşmak için menüyü açayım mı?' : 'Konumunu ' + (hedef.grup ? hedef.kisi + ' grubuna' : B_EK(hedef.kisi, 'e')) + (c.channel === 'sms' ? ' SMS ile' : " WhatsApp'tan") + ' göndereyim mi?';
    return {
      say: kime,
      card: { type: 'action', title: 'Konum paylaşımı', actions: [{ label: 'Gönder', act: 'say:Evet' }, { label: 'Vazgeç', act: 'say:Vazgeç' }] },
      onay: { soz: 'Gönderiyorum{ A}.', run: function () {
        konumAl(function (k, hata) {
          if (!k) return bildir(hata === 'izin' ? 'Konum izni verilmedi' : 'Konum alınamadı; konum servisinin açık olduğundan emin ol');
          var metin = konumMetni(k);
          if (!hedef) return N.share(metin);
          if (c.channel === 'sms' && hedef.numara) return N.openUrl('smsto:' + String(hedef.numara).replace(/[^\d+]/g, '') + '?body=' + encodeURIComponent(metin));
          if (N.canReply && N.canReply('whatsapp', hedef.kisi) && parse(N.replyMessage(JSON.stringify({ kanal: 'whatsapp', sohbet: hedef.kisi, metin: metin }))).ok) return bildir('Konumunu gönderdim');
          N.whatsapp(hedef.grup ? '' : (hedef.numara || hedef.kisi), metin);
        });
        return { say: 'Konumunu alıyorum{ A}; ' + (!hedef ? 'paylaşma menüsü birazdan açılacak.' : 'mesaj birazdan hazır olacak, göndermediysem gönder\'e sen bas.') };
      } },
    };
  }

  // ---- Bulunan dosyalar (Aşama 8): son derin aramanın belge / fotoğraf sonuçları
  var sonDosyalar = [], sonDosyaZamani = 0;
  function dosyaEylemi(c) {
    if (!sonDosyalar.length || Date.now() - sonDosyaZamani > 30 * 60000) return { say: 'Önce bir belge ya da fotoğraf arayalım; örneğin "tapu belgelerini bul".' };
    var i = c.sira === -1 ? sonDosyalar.length - 1 : c.sira;
    var d = sonDosyalar[i];
    if (!d) return { say: 'Son aramada ' + sonDosyalar.length + ' dosya vardı; ' + (i + 1) + '. dosya yok.' };
    if (N.isLocked && N.isLocked()) return LOCKED;
    if (!N.openFile) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
    var tur = d.kaynak === 'fotograf' ? ' fotoğrafını' : ' dosyasını';
    if (c.eylem === 'ac') return { say: d.ad + tur + ' açıyorum.', run: function () { N.openFile(d.uri); } };
    if (c.eylem === 'paylas') return { say: d.ad + ' için paylaşma menüsünü açıyorum.', run: function () { N.shareFile(d.uri, ''); } };
    var r = pickContact(c.who);
    if (r.locked) return LOCKED;
    if (r.ambig) return { say: 'Rehberde birden çok ' + stripSuffix(c.who) + ' var: ' + r.ambig.map(function (x) { return x.name; }).join(', ') + '. Tam adını söyler misin?' };
    if (!r.ok) return { say: 'Rehberde ' + stripSuffix(c.who) + ' diye birini bulamadım.' };
    // Dosya göndermek geri alınamaz: önce onay
    return { say: d.ad + tur + ' ' + B_EK(r.name, 'e') + " WhatsApp'tan göndereyim mi? Gönder’e WhatsApp’ta sen basacaksın.",
             card: { type: 'phone', name: r.name, sub: d.ad, actions: [{ label: 'Gönder', act: 'say:Evet' }, { label: 'Vazgeç', act: 'say:Vazgeç' }] },
             onay: { soz: 'Gönderiyorum{ A}.', run: function () {
               var s = parse(N.shareFile(d.uri, r.number));
               return { say: s.ok ? 'WhatsApp\'ta ' + r.name + ' sohbeti dosya ekli açıldı; Gönder’e sen bas{ A}.' : 'WhatsApp açılamadı; paylaşma menüsünden gönderebilirsin{ A}.' };
             } } };
  }

  // ---- Telefon kontrolü (Aşama 6)
  function boyut(b) { var gb = b / 1073741824; return gb >= 10 ? Math.round(gb) + ' GB' : gb >= 1 ? gb.toFixed(1).replace('.', ',') + ' GB' : Math.round(b / 1048576) + ' MB'; }
  function sureYaz(ms) { var dk = Math.round(ms / 60000), s = Math.floor(dk / 60), d = dk % 60; return (s ? s + ' saat ' : '') + (d ? d + ' dakika' : '').trim() || '1 dakikadan az'; }
  function cihazDurumu(c) {
    if (!N.deviceStatus) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
    var d = parse(N.deviceStatus()), par = [];
    if (c.konu !== 'depo') {
      var p = 'Pilin yüzde ' + d.pil;
      if (d.dolu) p += ', şarj dolu';
      else if (d.sarjda) p += ', ' + (d.kablosuz ? 'kablosuz ' : '') + 'şarj oluyor' + (d.dolumaKalanMs ? ' (dolmasına yaklaşık ' + sureYaz(d.dolumaKalanMs) + ')' : '');
      else if (d.pil <= 15) p += '; azaldı, şarja takmanı öneririm' + (d.tasarruf ? '' : ' (pil tasarrufunu da açabilirsin)');
      if (d.sicaklik >= 42) p += '. Telefon ısınmış (' + Math.round(d.sicaklik) + ' °C)';
      par.push(p);
    }
    if (c.konu !== 'pil' && d.depoToplam) {
      var orani = Math.round(100 * (d.depoToplam - d.depoBos) / d.depoToplam);
      par.push((c.konu === 'hepsi' ? 'depolamada ' : 'Depolamada ') + boyut(d.depoBos) + ' boş yer var (' + boyut(d.depoToplam) + '\'ın yüzde ' + orani + '\'i dolu)' + (orani >= 90 ? '; yer azalıyor' : ''));
    }
    return { say: par.join('; ') + '.', card: { type: 'action', title: c.konu === 'depo' ? 'Depolama' : 'Pil', actions: [{ label: c.konu === 'depo' ? 'Depolama ayarları' : 'Pil ayarları', act: 'ayar:' + (c.konu === 'depo' ? 'depolama' : 'pil') }] } };
  }
  function izinKarti(baslik, ayar) { return { type: 'action', title: baslik, actions: [{ label: 'İzni aç', act: 'ayar:' + ayar }] }; }
  function parlaklikAyarla(c) {
    if (!N.setBrightness) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
    var r = parse(N.setBrightness(c.mod, c.deger || 0));
    if (r.izin === false) return { say: 'Parlaklığı değiştirebilmem için "Sistem ayarlarını değiştirme" iznini bir kez açman gerekiyor.', card: izinKarti('Parlaklık izni', 'parlaklik_izni') };
    if (!r.ok) return { say: 'Parlaklığı değiştiremedim.' };
    return { say: c.mod === 'otomatik_ac' ? 'Otomatik parlaklığı açtım.' : c.mod === 'otomatik_kapat' ? 'Otomatik parlaklığı kapattım.' : 'Parlaklığı yüzde ' + r.yuzde + ' yaptım.' };
  }
  function rahatsizEtme(c) {
    if (!N.setDnd) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
    var r = parse(N.setDnd(c.ac));
    if (r.izin === false) return { say: 'Rahatsız etme modunu açıp kapatabilmem için "Rahatsız Etmeyin erişimi"ni bir kez vermen gerekiyor.', card: izinKarti('Rahatsız etme izni', 'rahatsiz_izni') };
    if (!r.ok) return { say: 'Rahatsız etme modunu değiştiremedim.' };
    if (!c.ac) return { say: 'Rahatsız etme modunu kapattım; bildirimler açık.' };
    if (c.dakika && N.addReminder) {
      var at = Date.now() + c.dakika * 60000, a = parse(N.addReminder(at, '🔕 Rahatsız etme kapat'));
      if (a.ok) return { say: 'Rahatsız etme modunu açtım; ' + saatYaz(at) + '\'de kendiliğinden kapatacağım. Öncelikli kişiler yine ulaşabilir.', card: { type: 'action', title: 'Rahatsız etme', actions: [{ label: 'Şimdi kapat', act: 'say:rahatsız etme modunu kapat' }] } };
    }
    return { say: 'Rahatsız etme modunu açtım. Öncelikli kişiler yine ulaşabilir; kapatmak için "rahatsız etme modunu kapat" de.' };
  }
  function medyaKontrol(c) {
    if (c.tus === 'ne') {
      if (!N.nowPlaying) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
      var r = parse(N.nowPlaying());
      if (r.erisim === false) return erisimYok();
      if (r.yok || !r.baslik) return { say: 'Şu an çalan bir şey görmüyorum.' };
      return { say: (r.caliyor ? 'Çalan: ' : 'Son çalan: ') + r.baslik + (r.sanatci ? ', ' + r.sanatci : '') + (r.uygulama ? ' (' + r.uygulama + ')' : '') + '.' };
    }
    if (!N.mediaKey) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
    return { say: { duraklat: 'Durdurdum.', oynat: 'Devam ettiriyorum.', sonraki: 'Sonraki şarkıya geçtim.', onceki: 'Önceki şarkıya döndüm.' }[c.tus], run: function () { N.mediaKey(c.tus); } };
  }
  function kisayol(c) {
    if (!N.globalAction) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
    var ad = { ekran_goruntusu: 'Ekran görüntüsü', kilitle: 'Ekranı kilitleme', ana_ekran: 'Ana ekran', son_uygulamalar: 'Son uygulamalar', bildirimler: 'Bildirim paneli', hizli_ayarlar: 'Hızlı ayarlar' }[c.ad];
    var sor = function () { return parse(N.globalAction(c.ad)); };
    return { say: { ekran_goruntusu: 'Ekran görüntüsünü alıyorum.', kilitle: 'Ekranı kilitliyorum.', ana_ekran: 'Ana ekrana dönüyorum.', son_uygulamalar: 'Son uygulamaları açıyorum.', bildirimler: 'Bildirim panelini açıyorum.', hizli_ayarlar: 'Hızlı ayarları açıyorum.' }[c.ad],
             run: function () {
               var r = sor();
               if (r.erisim === false) { bildir(ad + ' için "Aşil kısayolları" erişilebilirlik servisini bir kez açman gerekiyor'); if (N.openSystemSettings) N.openSystemSettings('erisilebilirlik'); }
               else if (r.locked) bildir('Önce telefonun kilidini aç');
               else if (!r.ok) bildir(ad + ' bu telefonda yapılamadı');
             } };
  }

  // ---- Takvim (Aşama 5): okuma serbest, taşıma / silme HER ZAMAN onaylı
  function takvim(since, until, q, limit) {
    if (!N.calendarEvents) return { ok: false, eski: true };
    return parse(N.calendarEvents(since, until, q || '', limit || 20));
  }
  var TAKVIM_IZIN = { type: 'action', title: 'İzin', actions: [{ label: 'İzin ver', act: 'perm:takvim' }] };
  function takvimHatasi(r) {
    if (r.locked) return LOCKED;
    if (r.eski) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
    if (r.izin === false) return { say: 'Takvimine bakabilmem için izin vermen gerekiyor. Takvim bilgilerin telefondan çıkmaz.', card: TAKVIM_IZIN };
    return { say: 'Takvimi okuyamadım.' };
  }
  function etkSaati(e) { return e.tumGun ? 'tüm gün' : saatYaz(e.bas).replace(/^(?:dün )/, ''); }
  function gunEtiketi(ms, now) {
    now = now || Date.now();
    var g0 = gunBasi(now), d = new Date(ms);
    var hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    if (ms >= g0 && ms < g0 + GUN_MS) return 'bugün ' + hm;
    if (ms >= g0 + GUN_MS && ms < g0 + 2 * GUN_MS) return 'yarın ' + hm;
    return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' }) + ' ' + hm;
  }
  function etkKarti(l, baslik) {
    return { type: 'list', title: baslik, rows: l.slice(0, 6).map(function (e) { return { left: e.baslik, sub: e.yer || '', right: e.tumGun ? 'tüm gün' : gunEtiketi(e.bas).replace(/^bugün /, ''), act: 'calOpen:' + e.id }; }),
             more: l.length > 6 ? (l.length - 6) + ' etkinlik daha' : '' };
  }
  function sorguTemiz(q) {
    return String(q || '').replace(/\b(?:yarınki|bugünkü|haftaki|sonraki|bu|benim|olan|ile|la|le|ki)\b/g, ' ')
      .replace(new RegExp('\\b(?:' + GUNLER + ')(?:ki|yi|yı|ye|ya)?\\b', 'g'), ' ')
      .replace(new RegExp('(' + ETK + ')\\S*', 'g'), '').replace(/['’]\S*/g, '').replace(/\s+/g, ' ').trim();
  }
  function takvimOku(c) {
    var now = Date.now(), p = c.period, q = sorguTemiz(c.query);
    if (c.next) { var rn = takvim(now, now + 60 * GUN_MS, '', 1); if (!rn.ok) return takvimHatasi(rn); if (!rn.list.length) return { say: 'Önümüzdeki iki ayda takviminde etkinlik yok.' };
      var e1 = rn.list[0]; return { say: 'Sıradaki etkinliğin ' + gunEtiketi(e1.bas) + ': ' + e1.baslik + (e1.yer ? ', ' + e1.yer : '') + '.', card: etkKarti(rn.list, 'Sıradaki') }; }
    var since = p ? p.since : (c.find ? now - 3600e3 : gunBasi(now)), until = p ? p.until : (c.find ? now + 60 * GUN_MS : gunBasi(now) + (c.query ? 7 : 1) * GUN_MS);
    var r = takvim(since, until, c.find ? q : '', 30);
    if (!r.ok) return takvimHatasi(r);
    var l = r.list;
    if (c.query && !c.find) l = l.filter(function (e) { return new RegExp(c.query, 'i').test(e.baslik); }).concat([]).length ? l.filter(function (e) { return new RegExp(c.query, 'i').test(e.baslik); }) : l;
    var et = p ? p.etiket : (c.query && !c.find ? 'Önümüzdeki 7 günde' : 'Bugün');
    if (c.find) {
      if (!l.length) return { say: (q ? '"' + q + '" ile ilgili ' : '') + 'yaklaşan bir etkinlik bulamadım.' };
      return { say: l[0].baslik + ' ' + gunEtiketi(l[0].bas) + (l[0].yer ? ', ' + l[0].yer : '') + '.' + (l.length > 1 ? ' Buna benzeyen ' + (l.length - 1) + ' etkinlik daha var.' : ''), card: etkKarti(l, 'Bulunanlar') };
    }
    if (c.bos) {
      if (!l.length) return { say: et + ' takviminde bir şey yok, boşsun.' };
      return { say: et + ' ' + l.length + ' etkinliğin var: ' + l.slice(0, 3).map(function (e) { return etkSaati(e) + ' ' + e.baslik; }).join(', ') + '. Bunların dışında boşsun.', card: etkKarti(l, et) };
    }
    if (!l.length) return { say: et + ' takviminde ' + (c.query ? c.query + ' yok.' : 'bir şey yok.') };
    var list = l.slice(0, 4).map(function (e) { return (p && p.until - p.since > GUN_MS || !p && c.query ? gunEtiketi(e.bas) : etkSaati(e)) + ' ' + e.baslik; }).join(', ');
    return { say: et + ' ' + l.length + ' etkinliğin var: ' + list + (l.length > 4 ? ' ve diğerleri.' : '.'), card: etkKarti(l, et) };
  }
  function adayBul(query, p) {
    var now = Date.now(), q = sorguTemiz(query);
    var r = takvim(p ? p.since : now - 3600e3, p ? p.until : now + 60 * GUN_MS, q, 10);
    if (!r.ok) return { hata: takvimHatasi(r) };
    var l = r.list;
    if (!l.length && q) { r = takvim(p ? p.since : now - 3600e3, p ? p.until : now + 60 * GUN_MS, '', 10); l = r.ok ? r.list.filter(function (e) { return new RegExp(ETK, 'i').test(e.baslik) || !q; }) : []; if (l.length !== 1) l = []; }
    if (!l.length) return { hata: { say: (q ? '"' + q + '" ile ilgili ' : '') + 'bir etkinlik bulamadım.' } };
    if (l.length > 1 && !(p && l.length <= 1)) return { hata: { say: l.length + ' etkinlik buldum: ' + l.slice(0, 3).map(function (e) { return e.baslik + ' (' + gunEtiketi(e.bas) + ')'; }).join(', ') + '. Hangisi? Gününü ya da adını söyler misin?', card: etkKarti(l, 'Hangisi?') } };
    return { e: l[0] };
  }
  function takvimTasi(c) {
    var b = adayBul(c.query, gunDonemi(c.query));
    if (b.hata) return b.hata;
    var e = b.e, yeni = yeniZaman(c.to, e.bas);
    if (!yeni) return { say: e.baslik + ' etkinliğini ne zamana alayım? Örneğin "saat 3\'e" ya da "cumaya".' };
    if (!N.calendarMove) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
    return { say: e.baslik + ' (' + gunEtiketi(e.bas) + ') etkinliğini ' + gunEtiketi(yeni) + ' olarak taşıyayım mı?',
             card: { type: 'action', title: e.baslik, actions: [{ label: 'Taşı', act: 'say:Evet' }, { label: 'Vazgeç', act: 'say:Vazgeç' }] },
             onay: { soz: 'Gönderiyorum{ A}.', run: function () {
               var r = parse(N.calendarMove(e.id, yeni));
               if (r.izin === false) { if (N.requestCalendarPermission) N.requestCalendarPermission(); return { say: 'Takvimi değiştirmek için izin gerekiyor; izin verince tekrar söyle{ A}.' }; }
               return { say: r.ok ? 'Taşıdım{ A}: ' + e.baslik + ', ' + gunEtiketi(yeni) + '.' : 'Taşıyamadım{ A}; bu etkinlik salt okunur bir takvimde olabilir.' };
             } } };
  }
  function takvimSil(c) {
    var b = adayBul(c.query, gunDonemi(c.query));
    if (b.hata) return b.hata;
    var e = b.e;
    if (!N.calendarDelete) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
    return { say: e.baslik + ' (' + gunEtiketi(e.bas) + ') etkinliğini takviminden sileyim mi?',
             card: { type: 'action', title: e.baslik, actions: [{ label: 'Sil', act: 'say:Evet' }, { label: 'Vazgeç', act: 'say:Vazgeç' }] },
             onay: { soz: 'Gönderiyorum{ A}.', run: function () {
               var r = parse(N.calendarDelete(e.id));
               if (r.izin === false) { if (N.requestCalendarPermission) N.requestCalendarPermission(); return { say: 'Takvimi değiştirmek için izin gerekiyor; izin verince tekrar söyle{ A}.' }; }
               return { say: r.ok ? 'Sildim{ A}: ' + e.baslik + '.' : 'Silemedim{ A}; bu etkinlik salt okunur bir takvimde olabilir.' };
             } } };
  }
  function alarmIptal(c) {
    if (!N.dismissAlarm) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
    var h = -1, mi = 0;
    if (c.when) { var m = String(c.when).match(/(\d{1,2})(?:[:.](\d{2}))?/); if (m) { h = +m[1]; mi = m[2] ? +m[2] : 0; if (/akşam|gece/.test(c.when) && h < 12) h += 12; } }
    return { say: (h >= 0 ? String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0') + ' alarmını' : 'Sıradaki alarmı') + ' saat uygulamasında kapatıyorum; onay isterse dokunman gerekebilir.',
             run: function () { N.dismissAlarm(h, mi); } };
  }
  // ---- Günlük özet: takvim + hatırlatmalar + cevapsız aramalar + okunmamış mesajlar (hepsi telefonda)
  function gunOzeti(c) {
    if (N.isLocked && N.isLocked()) return LOCKED;
    var now = Date.now(), bas = gunBasi(now, -(c.gun || 0)), bit = bas + GUN_MS, gun = c.gun ? 'Yarın' : 'Bugün', parca = [], kart = [];
    var t = takvim(c.gun ? bas : now - 3600e3, bit, '', 20);
    if (t.ok) {
      if (t.list.length) { parca.push(t.list.length + ' etkinliğin var: ' + t.list.slice(0, 4).map(function (e) { return etkSaati(e) + ' ' + e.baslik; }).join(', ') + (t.list.length > 4 ? ' ve diğerleri' : '')); t.list.slice(0, 4).forEach(function (e) { kart.push({ left: e.baslik, sub: 'Takvim', right: etkSaati(e) }); }); }
      else parca.push('takviminde ' + (c.gun ? '' : 'kalan ') + 'bir şey yok');
    } else if (t.izin === false) parca.push('takvimine bakmak için izin gerekiyor');
    try {
      var rl = parse(N.listReminders ? N.listReminders() : '[]'); if (!Array.isArray(rl)) rl = [];
      var hg = rl.filter(function (x) { return x.at >= (c.gun ? bas : now) && x.at < bit && !/^[🌅🌙]/u.test(String(x.text)); });
      if (hg.length) { parca.push(hg.length + ' hatırlatman var: ' + hg.slice(0, 3).map(function (x) { return saatYaz(x.at) + ' ' + String(x.text).replace(/^📨\s*/, 'mesaj: '); }).join(', ')); hg.slice(0, 3).forEach(function (x) { kart.push({ left: String(x.text).replace(/^📨\s*/, ''), sub: 'Hatırlatma', right: saatYaz(x.at) }); }); }
    } catch (e) {}
    if (!c.gun) {
      var cg = N.callLog ? parse(N.callLog('cevapsiz', 10, gunBasi(now), '')) : null;
      if (cg && cg.ok && cg.list.length) parca.push(cg.list.length + ' cevapsız araman var (' + cg.list.slice(0, 2).map(kimAdi).join(', ') + ')');
      var ok = N.messages ? parse(N.messages(JSON.stringify({ okunmamis: true }))) : null;
      if (ok && ok.ok && ok.erisim) {
        var om = kanalSuz(ok.list, ''), oe = kanalSuz(ok.list, 'eposta');
        if (om.length) parca.push(om.length + ' sohbette okunmamış mesajın var');
        if (oe.length) parca.push(oe.length + ' okunmamış e-postan var');
      }
    }
    if (!parca.length) return { say: gun + ' için kayıtlı bir şey yok.' };
    return { say: gun + ' ' + parca.join('; ') + '.', card: kart.length ? { type: 'list', title: gun, rows: kart } : null };
  }

  function okunduYap() {
    var h = sonOkunan && Date.now() - sonOkunan.zaman < CEVAP_OMRU ? sonOkunan : null;
    if (!h) return { say: 'Hangi sohbeti okundu yapayım? Önce mesajı okuyayım.' };
    if (!N.markRead) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
    var r = parse(N.markRead(JSON.stringify({ anahtar: h.anahtar || '', kanal: h.kanal || '', sohbet: h.kisi })));
    return { say: r.ok ? h.kisi + ' sohbetini okundu olarak işaretledim.' : 'Bu uygulama bildirimden okundu işaretlemeye izin vermiyor.' };
  }

  // ---- Çağrı geçmişi (telefonda okunur; hiçbir yere gönderilmez)
  function gecmis(filter, limit, period, who) {
    if (!N.callLog) return { ok: false, eski: true };
    var r = parse(N.callLog(filter, limit, period ? period.since : 0, who || ''));
    if (r.ok && period && period.until) r.list = r.list.filter(function (x) { return x.time < period.until; });
    return r;
  }
  var IZIN_KARTI = { type: 'action', title: 'İzin', actions: [{ label: 'İzin ver', act: 'perm:callLog' }] };
  function gecmisHatasi(r) {
    if (r.locked) return LOCKED;
    if (r.eski) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
    if (r.izin === false) return { say: 'Arama geçmişine bakabilmem için izin vermen gerekiyor. Kayıtlar telefondan çıkmaz.', card: IZIN_KARTI };
    return { say: 'Arama geçmişini okuyamadım.' };
  }
  function cagriGecmisi(c) {
    var p = c.period, kim = c.who ? stripSuffix(c.who) : '';
    var r = gecmis(c.filter, c.last ? 1 : 10, p, kim);
    if (!r.ok) return gecmisHatasi(r);
    var l = r.list, ne = c.filter === 'cevapsiz' ? 'cevapsız araman' : c.filter === 'giden' ? 'aradığın' : c.filter === 'gelen' ? 'seni arayan' : 'arama';
    var ön = p ? p.etiket + ' ' : '';
    if (!l.length) {
      if (kim) return { say: (p ? p.etiket.toLocaleLowerCase('tr-TR') + ' ' : '') + 'arama geçmişinde ' + kim + ' görünmüyor.'.replace(/^./, function (x) { return x; }) };
      return { say: (ön || '') + (c.filter === 'cevapsiz' ? 'cevapsız araman yok.' : c.filter === 'giden' ? 'kimseyi aramamışsın.' : c.filter === 'gelen' ? 'seni arayan olmamış.' : 'arama kaydı yok.') };
    }
    var satirlar = l.slice(0, 5).map(function (x) {
      return { left: kimAdi(x), sub: { cevapsiz: 'Cevapsız', reddedilen: 'Reddedilen', giden: 'Giden', gelen: 'Gelen' }[x.type] || '', right: saatYaz(x.time),
               act: x.number ? 'call:' + x.number : null };
    });
    var kart = { type: 'list', title: c.filter === 'cevapsiz' ? 'Cevapsız aramalar' : 'Arama geçmişi', rows: satirlar,
                 actions: l[0].number ? [{ label: kimAdi(l[0]) + ' ara', act: 'call:' + l[0].number }] : [] };
    if (kim) return { say: kimAdi(l[0]) + ' seni en son ' + saatYaz(l[0].time) + ' aradı' + (l[0].type === 'cevapsiz' ? ', cevapsız kalmış.' : '.'), card: kart };
    if (c.last) return { say: 'En son ' + (c.filter === 'giden' ? kimAdi(l[0]) + ' kişisini aradın, ' : kimAdi(l[0]) + ' aradı, ') + saatYaz(l[0].time) + (l[0].type === 'cevapsiz' ? ', cevapsız.' : '.'), card: kart };
    var adlar = l.slice(0, 3).map(function (x) { return kimAdi(x) + ' (' + saatYaz(x.time) + ')'; }).join(', ');
    var sayi = l.length >= 10 ? '10\'dan fazla' : String(l.length);
    if (c.filter === 'cevapsiz') return { say: (ön ? ön : '') + sayi + ' cevapsız araman var: ' + adlar + (l.length > 3 ? ' ve diğerleri.' : '.'), card: kart };
    return { say: (ön ? ön + 'son ' : 'Son ') + (c.filter === 'giden' ? 'aradıkların: ' : c.filter === 'gelen' ? 'seni arayanlar: ' : 'aramalar: ') + adlar + (l.length > 3 ? ' ve diğerleri.' : '.'), card: kart };
  }
  function geriAra(c) {
    var r = gecmis(c.filter, 1, null, '');
    if (!r.ok) return gecmisHatasi(r);
    var x = r.list[0];
    if (!x || !x.number) return { say: c.filter === 'cevapsiz' ? 'Geri dönülecek cevapsız arama bulamadım.' : 'Arama geçmişinde numara bulamadım.' };
    var ad = kimAdi(x), soz = c.filter === 'giden' ? 'En son ' + ad + ' kişisini aradın' : 'En son ' + ad + ' aradı';
    // Kişiyi Aşil kendisi buldu → aramadan önce onay
    return { say: soz + ' (' + saatYaz(x.time) + (x.type === 'cevapsiz' ? ', cevapsız' : '') + '). Arayayım mı?',
             card: { type: 'phone', name: ad, sub: x.number, actions: [{ label: 'Ara', act: 'call:' + x.number }, { label: 'Vazgeç', act: 'say:Vazgeç' }] },
             onay: { kisi: ad, run: function () { N.call(x.number); } } };
  }
  function rehbereEkle(c) {
    if (!c.number) return { say: c.name ? c.name + ' için numarayı söyler misin? Örneğin "' + c.name + '\'ı 0532 123 45 67 olarak kaydet".' : 'Kimi ekleyeyim? Örneğin "Ahmet\'i 0532 123 45 67 olarak rehbere kaydet".' };
    var ad = c.name ? c.name.replace(/['’].*$/, '').replace(/(?:^|\s)\S/g, function (x) { return x.toLocaleUpperCase('tr-TR'); }) : '';
    if (!N.addContact) return { say: 'Bu özellik için uygulamanın yeni sürümü gerekiyor.' };
    return { say: (ad ? ad + ' (' + c.number + ')' : c.number) + ' için rehber ekranını açıyorum. Kaydet\'e dokunman yeterli.',
             run: function () { N.addContact(ad, c.number); },
             card: { type: 'phone', name: ad || c.number, sub: 'Rehbere ekle · ' + c.number, actions: [] } };
  }
  function numaraPaylas(c) {
    var k = pickContact(c.who);
    if (k.locked) return LOCKED;
    if (k.ambig) { var pl = secimPlani(k, 'ara'); pl.say = pl.say.replace('Hangisini arayayım?', 'Hangisinin numarasını göndereyim?'); pl.card.actions = []; pl.secim = null; return pl; }
    if (!k.ok) return { say: 'Rehberde ' + stripSuffix(c.who) + ' diye birini bulamadım.' };
    var metin = k.name + ': ' + k.number;
    if (c.channel === 'share' || !c.to) return { say: k.name + ' numarasını paylaşmak için menüyü açıyorum.', run: function () { N.share(metin); } };
    var t = pickContact(c.to);
    if (t.locked) return LOCKED;
    if (t.ambig) return { say: 'Rehberde birden çok ' + stripSuffix(c.to) + ' var: ' + t.ambig.map(function (x) { return x.name; }).join(', ') + '. Tam adını söyler misin?' };
    if (!t.ok) return { say: 'Rehberde ' + stripSuffix(c.to) + ' diye birini bulamadım.' };
    if (c.channel === 'sms') return { say: t.name + ' için SMS hazırlıyorum: "' + metin + '". Göndermek için sen bas.',
      run: function () { N.openUrl('smsto:' + t.number.replace(/[^\d+]/g, '') + '?body=' + encodeURIComponent(metin)); },
      card: { type: 'phone', name: t.name, sub: 'SMS · ' + metin, actions: [] } };
    return { say: t.name + ' için WhatsApp mesajını hazırlıyorum: "' + metin + '". Göndermek için sen bas.',
      run: function () { N.whatsapp(t.number, metin); },
      card: { type: 'phone', name: t.name, sub: 'WhatsApp · ' + metin, actions: [{ label: 'WhatsApp\'ı aç', act: 'wa:' + t.number }] } };
  }

  function runCommand(c) {
    switch (c.action) {
      case 'call': return AsilPhone.call(c.who);
      case 'whatsapp': return AsilPhone.whatsapp(c.who, c.text);
      case 'openApp': return AsilPhone.openApp(c.app);
      case 'route': return AsilPhone.route(c.destination);
      case 'music': return AsilPhone.music(c.query);
    }
  }

  var AsilPhone = {
    available: native,
    on: on,
    parseCommand: parseCommand,
    _test: { prepare: prepare, donem: donem },
    yeniZaman: function (ifade, eski) { return yeniZaman(ifade, eski); },
    dosyalariAyarla: function (l) { sonDosyalar = (l || []).slice(0, 10); sonDosyaZamani = Date.now(); },
    prepare: function (c) { return native ? prepare(c) : null; },
    findContact: function (name) { return need() || tryNames(function (n) { return N.findContact(n); }, name); },
    call: function (who) { return need() || tryNames(function (n) { return N.call(n); }, who); },
    whatsapp: function (who, text) { return need() || tryNames(function (n) { return N.whatsapp(n, text || ''); }, who || ''); },
    openApp: function (name) { return need() || (function () { var f = findApp(name); return f.ok ? parse(N.openApp(f.app)) : f; })(); },
    route: function (dest) { return need() || parse(N.route(dest)); },
    music: function (q) { return need() || parse(N.music(q)); },
    openUrl: function (url) { return need() || parse(N.openUrl(url)); },
    voices: function () { return native ? parse(N.voices()) : []; },
    setVoice: function (name) { return native && N.setVoice(name); },
    speak: function (text, rate, pitch) { if (native) N.speak(text, rate || 1, pitch || 1); },
    openHome: function () { if (native) N.openHome(); },
    openTest: function () { if (native) N.openTest(); },
    wake: {
      enabled: function () { return native && N.wakeEnabled(); },
      running: function () { return native && N.wakeRunning(); },
      set: function (v) { if (native) N.setWakeEnabled(!!v); },
      pause: function () { if (native) N.pauseWake(); },
      resume: function () { if (native) N.resumeWake(); },
      canOpenFromBackground: function () { return native && N.canOpenFromBackground(); },
      requestOpenFromBackground: function () { if (native) N.requestOpenFromBackground(); }
    },
    /** Test sayfası için: çöz + hemen uygula. */
    tryCommand: function (text) {
      var c = parseCommand(text); if (!c) return null;
      c.result = runCommand(c); return c;
    }
  };
  window.AsilPhone = AsilPhone;
  if (!native) return;

  // ==================================================================
  // 2b) Aşil'in bulut sohbetine bağlantı: telefon komutları Groq'a gitmez
  // ==================================================================
  var origFetch = window.fetch;
  window.fetch = function (input, init) {
    try {
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      var path = url.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
      if (path === '/api/asil-chat' && init && String(init.method).toUpperCase() === 'POST' && typeof init.body === 'string') {
        var body = JSON.parse(init.body);
        var cmd = parseCommand(body && body.text);
        var plan = cmd && prepare(cmd);
        if (plan) {
          if (plan.run) {
            // Aşil cevabını söylesin, sonra eylem (arama/WhatsApp diğer uygulamayı öne getirir)
            var wait = Math.min(5000, 900 + plan.say.length * 65);
            setTimeout(plan.run, wait);
          }
          return Promise.resolve(new Response(JSON.stringify({ reply: plan.say }),
            { status: 200, headers: { 'Content-Type': 'application/json' } }));
        }
      }
      // Aşil girişi: oturum (12 saat) bitince kayıtlı parolayla sessizce yenile; parola yoksa uygulama içinde sor
      if (/^\/api\/asil-chat/.test(path)) return withAuth(input, init);
    } catch (e) { console.warn('asil-bridge fetch', e); }
    return origFetch.apply(this, arguments);
  };

  /** 401 → parola JS'e hiç gelmeden yerel kod oturumu yeniler (asil_session çerezi), istek başlıksız tekrarlanır. */
  var renewing = null;
  function renewSession() {
    if (renewing) return renewing;
    renewing = new Promise(function (res) {
      var done = function (e) { window.removeEventListener('asil:auth', done); renewing = null; res(!!(e && e.detail)); };
      window.addEventListener('asil:auth', done);
      N.renewSession();
    });
    return renewing;
  }
  function withAuth(input, init) {
    return origFetch(input, init).then(function (r) {
      if (r.status !== 401) return r;
      return renewSession().then(function (ok) { return ok ? origFetch(input, init) : r; });
    });
  }

  // ==================================================================
  // 3) "Hey Aşil" → Aşil Talk'u aç, sesli konuşmayı başlat
  // ==================================================================
  var waking = false;
  on('asil:wake', function () {
    // Yalnızca Eon Finans ekranında: Aşil Talk'u aç. (Aşil sohbet ekranı kendi sesli modunu açar.)
    if (!document.getElementById('eon-asil') || window.AsilChat) return;
    if (waking) return; waking = true;
    var t0 = Date.now(), clicked = false;
    (function step() {
      var root = document.getElementById('asil-voice-root');
      if (!root) {
        var cat = document.getElementById('eon-asil');
        if (cat && !clicked) { clicked = true; cat.click(); }
      } else {
        var btn = root.querySelector('#voice-session');
        if (btn && !btn.disabled) {
          if (btn.getAttribute('aria-pressed') !== 'true') btn.click();
          waking = false; return;
        }
      }
      if (Date.now() - t0 < 8000) setTimeout(step, 250);
      else { waking = false; N.resumeWake(); }
    })();
  });

  // ==================================================================
  // 4) Yedek dışa aktarma (blob indirmeleri) → İndirilenler/Eon
  // ==================================================================
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest && e.target.closest('a[download]');
    if (!a) return;
    var href = a.href || '';
    if (!/^(blob:|data:)/.test(href)) return;
    e.preventDefault();
    var name = a.getAttribute('download') || 'eon-dosya';
    origFetch(href).then(function (r) { return r.blob(); }).then(function (b) {
      return new Promise(function (res, rej) {
        var fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = rej; fr.readAsDataURL(b);
      });
    }).then(function (dataUrl) { N.saveFile(name, dataUrl); })
      .catch(function (err) { console.warn('asil-bridge download', err); });
  }, true);

  // ==================================================================
  // 4b) Web bildirimleri → Android bildirimi
  // ==================================================================
  function NativeNotification(title, opt) {
    opt = opt || {};
    N.notify(String(title || ''), String(opt.body || ''), String(opt.tag || 'eon'));
    this.title = title; this.body = opt.body; this.onclick = null; this.onclose = null;
  }
  NativeNotification.permission = 'granted';
  NativeNotification.requestPermission = function (cb) { if (typeof cb === 'function') cb('granted'); return Promise.resolve('granted'); };
  NativeNotification.prototype.close = function () {};
  try { Object.defineProperty(window, 'Notification', { value: NativeNotification, configurable: true, writable: true }); }
  catch (e) { window.Notification = NativeNotification; }
  if (window.ServiceWorkerRegistration) {
    window.ServiceWorkerRegistration.prototype.showNotification = function (title, opt) {
      new NativeNotification(title, opt); return Promise.resolve();
    };
  }
})();
