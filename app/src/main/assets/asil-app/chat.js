/*!
 * Aşil sohbet — ChatGPT benzeri arayüz.
 * Yönlendirme: telefon komutu → rehber → yerel yardım → bulut yapay zekâ (Groq, sadece genel sohbet).
 * Finans işleri bu uygulamada yok: Eon Finans ayrı bir uygulama ve kendi Aşil'i var.
 * Sohbetler bu telefonda (IndexedDB) saklanır.
 */
(function () {
  'use strict';
  var N = window.AsilNative;
  var native = !!(N && N.isNative && N.isNative());
  var P = window.AsilPhone || { available: false, on: function (n, f) { window.addEventListener(n, function (e) { f(e.detail); }); } };
  var $ = function (id) { return document.getElementById(id); };
  var CAT = '/assets/asil/';

  var state = { chats: [], cur: null, busy: false, voice: false, locked: false, quotaUntil: 0, remDraft: null, baglam: {} };

  // ------------------------------------------------------------ yardımcılar
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function parse(s) { try { return JSON.parse(s); } catch (e) { return { ok: false }; } }
  function toast(t) { var el = $('toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { el.hidden = true; }, 2200); }
  function isLocked() { try { return native && N.isLocked && N.isLocked(); } catch (e) { return false; } }

  function address() {
    try {
      var v = JSON.parse(localStorage.getItem('eon.asil.personality.v12'));
      if (v == null) return 'Big Boss';
      if (v.noAddress) return '';
      return typeof v.address === 'string' && v.address.length <= 24 ? v.address : '';
    } catch (e) { return 'Big Boss'; }
  }
  /** "{ A}" yer tutucusu ve "Baba," hitabı → kullanıcının seçtiği hitap . */
  function personalize(t) {
    var a = address();
    t = String(t || '').replace(/\{ A\}/g, a ? ' ' + a : '');
    if (a) {
      t = t.replace(/(^|[.!?]\s+)Baba(?=[,:!])/g, function (_, p) { return p + a; }).replace(/,\s*baba(?=[\s,.!?]|$)/gi, ', ' + a)
        .replace(/(^|[.!?]\s+)(Tamam|Olur|Anladım|Merhaba|Selam|Tabii|Hazırım)\s+baba(?=[,.!?])/gi, function (_, p, w) { return p + w + ' ' + a; });
    } else {
      t = t.replace(/(^|[.!?]\s+)Baba[,!]\s*/g, '$1').replace(/,\s*baba(?=[,.!?]|$)/gi, '').replace(/(Tamam|Olur|Anladım|Merhaba|Selam|Tabii|Hazırım)\s+baba(?=[,.!?])/gi, '$1');
    }
    return t;
  }
  function md(t) {
    var lines = esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').split('\n'), out = [], list = false;
    lines.forEach(function (l) {
      var m = l.match(/^\s*(?:[-•*]|\d+[.)])\s+(.*)$/);
      if (m) { if (!list) { out.push('<ul>'); list = true; } out.push('<li>' + m[1] + '</li>'); }
      else { if (list) { out.push('</ul>'); list = false; } out.push(l + '\n'); }
    });
    if (list) out.push('</ul>');
    return out.join('').replace(/\n$/, '');
  }
  function plain(t) { return String(t || '').replace(/\*\*/g, '').replace(/^\s*[-•*]\s+/gm, ''); }

  // ------------------------------------------------------------ depolama (telefonda)
  var DB = (function () {
    var dbp = null, mem = {};
    function open() {
      if (dbp) return dbp;
      dbp = new Promise(function (res, rej) {
        try {
          var r = indexedDB.open('asil-sohbet', 1);
          r.onupgradeneeded = function () { r.result.createObjectStore('chats', { keyPath: 'id' }); };
          r.onsuccess = function () { res(r.result); };
          r.onerror = function () { rej(r.error); };
        } catch (e) { rej(e); }
      });
      return dbp;
    }
    function run(mode, fn) {
      return open().then(function (db) {
        return new Promise(function (res, rej) {
          var t = db.transaction('chats', mode), req = fn(t.objectStore('chats'));
          t.oncomplete = function () { res(req && 'result' in req ? req.result : undefined); };
          t.onerror = function () { rej(t.error); };
        });
      });
    }
    return {
      all: function () { return run('readonly', function (s) { return s.getAll(); }).catch(function () { return Object.values(mem); }); },
      put: function (c) { mem[c.id] = c; return run('readwrite', function (s) { return s.put(JSON.parse(JSON.stringify(c))); }).catch(function () {}); },
      del: function (id) { delete mem[id]; return run('readwrite', function (s) { return s.delete(id); }).catch(function () {}); },
      clear: function () { mem = {}; return run('readwrite', function (s) { return s.clear(); }).catch(function () {}); }
    };
  })();

  function newChat() {
    state.cur = { id: uid(), title: 'Yeni sohbet', created: Date.now(), updated: Date.now(), messages: [] };
    renderThread(); renderList(); closeDrawer();
    $('input').focus({ preventScroll: true });
  }
  function ensureChat() { if (!state.cur) newChat(); }
  // Sohbet kaydı anahtarı (yan panel): kapalıyken yeni mesajlar telefona yazılmaz
  var KAYIT_KEY = 'asil.sohbet-kaydi.v1';
  function kayitAcik() { try { return localStorage.getItem(KAYIT_KEY) !== 'kapali'; } catch (e) { return true; } }
  function paintKayit() {
    var b = $('kayitAnahtari'), acik = kayitAcik(); if (!b) return;
    b.setAttribute('aria-checked', String(acik)); b.textContent = acik ? 'Açık' : 'Kapalı';
    var info = $('arsivBilgisi'); if (info) info.textContent = acik ? 'Sohbetler yalnızca bu telefonda saklanır.' : 'Kayıt kapalı · yeni mesajlar saklanmıyor.';
  }
  function save() {
    var c = state.cur; if (!c || !c.messages.length) return;
    if (!kayitAcik()) return;
    c.updated = Date.now();
    if (c.title === 'Yeni sohbet') {
      var first = c.messages.find(function (m) { return m.role === 'user'; });
      if (first) c.title = first.text.length > 42 ? first.text.slice(0, 40).trim() + '…' : first.text;
    }
    if (!state.chats.some(function (x) { return x.id === c.id; })) state.chats.unshift(c);
    DB.put(c); renderList();
  }
  function openChat(id) {
    var c = state.chats.find(function (x) { return x.id === id; });
    if (!c) return;
    state.cur = c; renderThread(); renderList(); closeDrawer();
  }

  // ------------------------------------------------------------ çizim
  var thread = $('thread'), empty = $('empty');

  var CHIPS = [
    ['Hatırlatmalarım neler?', 'Hatırlatma'],
    ['Geçen ay kimlerle fiyat konuştum?', 'Derin arama · telefonda'],
    ['Annemi ara', 'Telefon'],
    ['YouTube Müzikte Tarkan çal', 'Müzik'],
    ['Eskişehir Garına rota ayarla', 'Harita'],
    ['Bana kısa bir motivasyon cümlesi söyle', 'Yapay zekâ sohbet']
  ];
  function renderEmpty() {
    var a = address();
    $('hello').textContent = 'Ne yapalım' + (a ? ', ' + a : '') + '?';
    $('chips').innerHTML = CHIPS.map(function (c) { return '<button class="chip" data-say="' + esc(c[0]) + '">' + esc(c[0]) + '<small>' + esc(c[1]) + '</small></button>'; }).join('');
  }

  function renderThread() {
    Array.from(thread.querySelectorAll('.msg')).forEach(function (n) { n.remove(); });
    var msgs = state.cur ? state.cur.messages : [];
    empty.hidden = msgs.length > 0;
    if (!msgs.length) renderEmpty();
    msgs.forEach(function (m) { thread.appendChild(msgEl(m)); });
    scrollDown(true);
  }
  function scrollDown(instant) {
    requestAnimationFrame(function () { thread.scrollTo({ top: thread.scrollHeight, behavior: instant ? 'auto' : 'smooth' }); });
  }

  var SRC = { phone: 'Telefon', contacts: 'Rehber · telefonda', cloud: 'Yapay zekâ', web: 'İnternet araması', search: 'Derin arama · telefonda', local: 'Aşil' };
  var IC = {
    copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>',
    speak: '<svg viewBox="0 0 24 24"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
    share: '<svg viewBox="0 0 24 24"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>',
    del: '<svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>'
  };

  function msgEl(m) {
    var el = document.createElement('div');
    el.className = 'msg ' + m.role;
    el.dataset.id = m.id;
    if (m.role === 'user') {
      el.innerHTML = '<div class="bubble">' + esc(m.text) + '</div>';
      return el;
    }
    el.innerHTML = '<div class="who"><img src="' + CAT + 'idle.webp" alt="" onerror="this.style.visibility=\'hidden\'">Aşil</div>' +
      (m.pending ? '<div class="typing"><i></i><i></i><i></i></div>' : '<div class="text">' + md(m.text) + '</div>') +
      (m.card ? cardHtml(m.card) : '') +
      (m.pending ? '' : '<div class="tools"><button data-tool="copy" aria-label="Kopyala">' + IC.copy + '</button>' +
        '<button data-tool="speak" aria-label="Sesli oku">' + IC.speak + '</button>' +
        '<button data-tool="share" aria-label="Paylaş">' + IC.share + '</button>' +
        (m.src ? '<span class="src">' + esc(SRC[m.src] || '') + '</span>' : '') + '</div>');
    return el;
  }

  function cardHtml(c) {
    var h = '<div class="card">';
    if (c.title && c.type !== 'person') h += '<div class="ch">' + esc(c.title) + '</div>';
    if (c.type === 'stats') {
      h += '<div class="stats">' + c.stats.map(function (s) { return '<div><small>' + esc(s.label) + '</small><b class="' + (s.tone ? 'tone-' + s.tone : '') + '">' + esc(s.value) + '</b></div>'; }).join('') + '</div>';
      if (c.rows && c.rows.length) h += '<div class="rt">' + esc(c.rowsTitle || '') + '</div>' + rows(c.rows);
    } else if (c.type === 'list') {
      h += rows(c.rows) + (c.more ? '<div class="more">' + esc(c.more) + '</div>' : '');
    } else if (c.type === 'person' || c.type === 'phone') {
      var ini = String(c.name || c.title || '?').trim().charAt(0).toLocaleUpperCase('tr-TR');
      h += '<div class="person"><div class="av">' + esc(ini) + '</div><div><b>' + esc(c.name || c.title) + '</b><small>' + esc(c.sub || c.number || '') + '</small></div></div>';
    }
    if (c.actions && c.actions.length) {
      h += '<div class="acts">' + c.actions.map(function (a, i) { return '<button class="' + (i === 0 ? 'pri' : '') + '" data-act="' + esc(a.act) + '">' + esc(a.label) + '</button>'; }).join('') + '</div>';
    } else if (c.type === 'action') {
      h += '<div class="acts"><button class="pri" data-act="' + esc(c.action + (c.retry ? '|' + c.retry : '')) + '">' + esc(c.button) + '</button></div>';
    }
    return h + '</div>';
  }
  function rows(list) {
    return (list || []).map(function (r) {
      return '<div class="row"><div class="l"><b>' + esc(r.left) + '</b>' + (r.sub ? '<small>' + esc(r.sub) + '</small>' : '') + '</div>' +
        '<div class="r ' + (r.tone ? 'tone-' + r.tone : '') + '">' + esc(r.right || '') + '</div></div>';
    }).join('');
  }

  function renderList() {
    var list = $('chatList');
    if (state.locked) { list.innerHTML = '<div class="locked">Geçmiş sohbetler için telefonun kilidini aç.</div>'; return; }
    var q = ($('search').value || '').toLocaleLowerCase('tr-TR').trim();
    var chats = state.chats.slice().sort(function (a, b) { return b.updated - a.updated; }).filter(function (c) {
      if (!q) return true;
      return c.title.toLocaleLowerCase('tr-TR').indexOf(q) >= 0 || c.messages.some(function (m) { return String(m.text).toLocaleLowerCase('tr-TR').indexOf(q) >= 0; });
    });
    if (!chats.length) { list.innerHTML = '<div class="locked">' + (q ? 'Sonuç yok.' : 'Henüz sohbet yok.') + '</div>'; return; }
    var now = new Date(), d0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    var groups = [['Bugün', d0], ['Dün', d0 - 864e5], ['Son 7 gün', d0 - 7 * 864e5], ['Daha eski', -Infinity]], html = '', gi = -1;
    chats.forEach(function (c) {
      var g = groups.findIndex(function (x) { return c.updated >= x[1]; });
      if (g !== gi) { gi = g; html += '<h6>' + groups[g][0] + '</h6>'; }
      html += '<div class="it' + (state.cur && state.cur.id === c.id ? ' cur' : '') + '" data-open="' + c.id + '"><span>' + esc(c.title) + '</span>' +
        '<button class="del" data-del="' + c.id + '" aria-label="Sil">' + IC.del + '</button></div>';
    });
    list.innerHTML = html;
  }

  // ------------------------------------------------------------ mesaj akışı
  function push(m) {
    ensureChat();
    m.id = m.id || uid(); m.at = Date.now();
    state.cur.messages.push(m);
    empty.hidden = true;
    var el = msgEl(m); thread.appendChild(el); scrollDown();
    return el;
  }

  async function handle(text, fromVoice) {
    text = String(text || '').trim();
    if (!text || state.busy) return null;
    // Aşil'in kendi bulduğu kişiyi aramadan önce sorduğu onay ("En son Ahmet aradı. Arayayım mı?")
    var to = state.telOnay; state.telOnay = null;
    if (to && Date.now() - to.at < 90000) {
      var tl = text.toLocaleLowerCase('tr-TR').replace(/[.!?]+$/, '').trim();
      // Göndermeden önce mesajı düzeltme: "sonuna görüşürüz ekle", "tamam yerine olur yaz", "mesajı değiştir: …"
      var BD = window.AsilBaglam, yeniMetin = to.duzenle && to.metin && BD && BD.metinDuzenle ? BD.metinDuzenle(to.metin, text) : null;
      if (yeniMetin) {
        var p2 = to.duzenle(yeniMetin);
        state.telOnay = { run: p2.onay.run, soz: p2.onay.soz, metin: p2.onay.metin, duzenle: p2.onay.duzenle, at: Date.now() };
        push({ role: 'user', text: text });
        var md = { role: 'asil', text: personalize('Düzelttim{ A}. ' + p2.say), card: p2.card || null, src: 'phone' }; push(md); save();
        if (fromVoice || state.voice) speak(md.text);
        return null;
      }
      if (/^(?:evet|ara|arayabilirsin|tamam|olur|onaylıyorum|evet ara|ara lütfen|hadi|gönder|evet gönder|gönderebilirsin|yolla|at)(?:\s+(?:aşil|lütfen))?$/.test(tl)) {
        push({ role: 'user', text: text });
        if (to.sonucGoster || (to.soz && /Gönder/.test(to.soz))) {   // gönderim / silme: sonucu bekle, ne olduğunu söyle
          var res = null; try { res = to.run(); } catch (e) { res = { say: 'Gönderemedim{ A}.' }; }
          var mg = { role: 'asil', text: personalize((res && res.say) || 'Gönderdim{ A}.'), src: 'phone' }; push(mg); save();
          if (fromVoice || state.voice) return speak(mg.text);
          return null;
        }
        var mo = { role: 'asil', text: personalize(to.soz || 'Arıyorum{ A}.'), src: 'phone' }; push(mo); save();
        var go = function () { try { to.run(); } catch (e) {} };
        if (fromVoice || state.voice) return speak(mo.text).then(go);
        setTimeout(go, 600); return null;
      }
      if (/^(?:hayır|yok|vazgeç|vazgeçtim|arama|iptal|dur|boş ver|gönderme|yazma)(?:\s+(?:aşil|lütfen))?$/.test(tl)) {
        push({ role: 'user', text: text }); var mn = { role: 'asil', text: personalize(to.sonucGoster ? 'Tamam{ A}, silmedim.' : to.soz && /Gönder/.test(to.soz) ? 'Tamam{ A}, göndermedim.' : 'Tamam{ A}, aramadım.'), src: 'phone' }; push(mn); save();
        if (fromVoice || state.voice) speak(mn.text);
        return null;
      }
    }
    state.busy = true; setSub('Düşünüyor…');
    push({ role: 'user', text: text });
    var pending = push({ role: 'asil', text: '', pending: true });
    var r, q = (fromVoice || state.voice) ? speechQueue() : null;
    live = { el: pending, q: q }; activeQ = q;
    // Bağlam: ses tanıma düzeltmesi, "onu ara", "hayır X'i", eksik bilgide soru (baglam.js; tamamen telefonda)
    var B = window.AsilBaglam, komutMetni = text, b = null;
    try {
      var mesgul = !!(state.remDraft || (window.AsilMotor && window.AsilMotor.bekliyor && window.AsilMotor.bekliyor()));
      b = B ? B.once(text, state.baglam, { mesgul: mesgul }) : null;
    } catch (e) { console.error(e); b = null; }
    if (b && b.metin) komutMetni = b.metin;
    try {
      if (b && b.soru) r = { text: b.soru, src: 'local' };
      else if (b && b.zamanli) r = zamanliMesajKur(b.zamanli);
      else { cikarim = !!(b && b.cikarim); r = await route(komutMetni); cikarim = false; }
      if (B && !(b && b.soru)) B.ogren(komutMetni, r, state.baglam);
      if (B && r.secim) B.secimBekle(state.baglam, r.secim);
      if (B && r.baglam && B.mesajBaglami) B.mesajBaglami(state.baglam, r.baglam);   // okunan mesaj → "ona tamam yaz"
      if (B && r.bekle && B.bekle) B.bekle(state.baglam, r.bekle);                   // köprünün sorusu ("ne yazayım?")   // "Rehberde 2 kişi var" → cevap seçimle tamamlanır
      if (r.onay) { state.telOnay = { run: r.onay.run, soz: r.onay.soz, metin: r.onay.metin, duzenle: r.onay.duzenle, sonucGoster: r.onay.sonucGoster, at: Date.now() }; r.run = null; }
    }
    catch (e) { console.error(e); r = { text: 'Bir şeyler ters gitti{ A}. Tekrar dener misin?', src: 'local' }; }
    finally { live = null; }
    r.text = personalize(r.text);
    // bekleyen balonu gerçek cevapla değiştir
    var idx = state.cur.messages.findIndex(function (m) { return m.pending; });
    var msg = { id: pending.dataset.id, role: 'asil', text: r.text, card: r.card || null, src: r.src || 'local', at: Date.now() };
    if (r.cloudPair) msg.q = text;
    if (idx >= 0) state.cur.messages[idx] = msg;
    pending.replaceWith(msgEl(msg)); scrollDown();
    state.busy = false; setSub(); save();
    if (window.AsilMetrics) AsilMetrics.turn((r.src === 'cloud' || r.src === 'web') ? 'cloud' : (r.src || 'local'), !!fromVoice);
    // Akışla gelen cevap cümle cümle zaten okunuyor (r.spoken) → tekrar okuma, sıranın bitmesini bekle
    var said = function () { return (r.spoken && q ? q.done : speak(r.text)).then(function () { if (activeQ === q) activeQ = null; }); };
    if (r.run) {
      if (fromVoice || state.voice) return said().then(r.run);   // önce söyle, sonra yap; mikrofon bu sırada kapalı
      setTimeout(r.run, 900);
    } else if (fromVoice || state.voice) {
      return said();
    }
    if (activeQ === q) activeQ = null;
    return null;
  }

  function lockReply(what) {
    return { text: what + ' bilgisi için önce telefonun kilidini açman gerekiyor{ A}.', src: 'local',
      card: { type: 'action', title: 'Kilit', button: 'Kilidi aç', action: 'unlock' } };
  }

  // ------------------------------------------------------------ finans: ayrı uygulama
  // Finans kayıtları Eon Finans'ta; Aşil Mobile onlara ulaşmaz ve buluta da sormaz (bulut kayıtları bilmez, uydururdu).
  var FIN_ELSEWHERE = 'Finans kayıtlarına buradan ulaşmıyorum{ A}. Harcama, gelir, fatura ve bütçe işleri için Eon Finans uygulamasını aç; oradaki Aşil bunları yapıyor.';

  // ------------------------------------------------------------ hatırlatma, alarm, takma ad
  function remReply(r, locked) {
    var RM = window.AsilReminder;
    if (r.kind === 'move') return remMove(r, locked);
    if (r.kind === 'routine' || r.kind === 'routine_off') return rutinKur(r, locked);
    if (r.kind === 'place') return konumHatirlatKur(r);
    if (r.kind === 'ask' && r.place) { state.remDraft = { place: r.place, t: Date.now() }; return { text: yerGoster(r.place.yer) + (r.place.yon === 'cikis' ? 'den çıkınca' : 'e gelince') + ' neyi hatırlatayım{ A}?', src: 'phone' }; }
    if (r.kind === 'list' || r.kind === 'cancel') {
      if (!native || !N.listReminders) return { text: 'Hatırlatmalar sadece telefon uygulamasında çalışır{ A}.', src: 'local' };
      if (locked) return lockReply('Hatırlatma');
      var list = tumHatirlatmalar();
      if (!list.length) return { text: 'Kurulu hatırlatman yok{ A}.', src: 'phone' };
      var fmt = function (x) { return remSaat(x) + ' — ' + remAd(x); };
      if (r.kind === 'cancel' && r.match) {   // "fatura hatırlatmasını sil"
        var es = remBul(list, r.match);
        if (!es.length) return { text: '"' + r.match + '" ile ilgili hatırlatma bulamadım{ A}.', src: 'phone', card: { type: 'list', title: 'Hatırlatmalar', rows: list.slice(0, 6).map(remSatir) } };
        if (es.length === 1) { remIptal(es[0]); return { text: 'İptal ettim{ A}: ' + fmt(es[0]) + '.', src: 'phone' }; }
        list = es;
      }
      if (r.kind === 'cancel' && !r.match && (r.all || list.length === 1)) {
        list.forEach(remIptal);
        return { text: list.length === 1 ? 'İptal ettim{ A}: ' + fmt(list[0]) + '.' : list.length + ' hatırlatmanın hepsini iptal ettim{ A}.', src: 'phone' };
      }
      return { text: (r.kind === 'cancel' ? 'Hangisini iptal edeyim{ A}?' : list.length + ' hatırlatman var{ A}.'), src: 'phone',
        card: { type: 'list', title: 'Hatırlatmalar', rows: list.slice(0, 8).map(remSatir),
          actions: r.kind === 'cancel' ? list.slice(0, 4).map(function (x) { return { label: 'İptal: ' + remAd(x).slice(0, 18), act: 'remCancel:' + x.id }; }) : [] } };
    }
    if (r.kind === 'ask') {
      if (r.missing === 'past') return { text: 'O saat geçti{ A}. Başka bir saat söyler misin?', src: 'phone' };
      state.remDraft = { at: r.at || null, when: r.when || '', text: r.text || '', alarm: !!r.alarm, tekrar: r.tekrar || '', tekrarSoz: r.tekrarSoz || '', t: Date.now() };
      return { text: r.missing === 'text' ? 'Neyi hatırlatayım{ A}?' : (r.alarm ? 'Alarmı saat kaçta kurayım{ A}?' : 'Ne zaman hatırlatayım{ A}? Örneğin "yarın saat 3\'te" ya da "20 dakika sonra".'), src: 'phone' };
    }
    if (!native || !N.addReminder) return { text: 'Hatırlatma ve alarm sadece telefon uygulamasında kurulabilir{ A}.', src: 'local' };
    if (r.kind === 'alarm') {
      var a = parse(N.setAlarm(r.hour, r.minute, r.label));
      if (!a.ok) return { text: 'Saat uygulamasında alarm kuramadım{ A}. İstersen aynı saate hatırlatma kurayım: "' + r.when + ' hatırlat" de.', src: 'phone' };
      return { text: 'Tamam{ A}, ' + r.when + ' için alarm kurdum.', src: 'phone' };
    }
    if (r.tekrar) {   // Aşama 9: tekrarlayan hatırlatma
      if (!N.addRepeating) return { text: 'Tekrarlayan hatırlatma için uygulamanın yeni sürümü gerekiyor{ A}.', src: 'phone' };
      var rr = parse(N.addRepeating(r.at, r.text, r.tekrar));
      if (!rr.ok) return { text: 'Tekrarlayan hatırlatmayı kuramadım{ A}.', src: 'phone' };
      return { text: 'Tamam{ A}, ' + r.when + ' "' + r.text + '" diye hatırlatacağım; ilki ' + remWhen(r.at).toLocaleLowerCase('tr-TR') + '.' + (r.guessed ? ' Saat söylemediğin için ' + r.when.split(' ').pop() + ' olarak kurdum.' : '') +
          (rr.exact === false ? ' Telefonda tam saat izni kapalı olduğu için birkaç dakika sapabilir.' : '') + ' Durdurmak için "' + r.text.toLocaleLowerCase('tr-TR').split(' ')[0] + ' hatırlatmasını sil" demen yeterli.', src: 'phone',
        card: { type: 'action', title: 'Tekrarlayan hatırlatma', actions: [{ label: 'Durdur', act: 'remCancel:' + rr.id }] } };
    }
    var res = parse(N.addReminder(r.at, r.text));
    if (!res.ok) return { text: 'Hatırlatmayı kuramadım{ A}.', src: 'phone' };
    return { text: 'Tamam{ A}, ' + r.when + ' "' + r.text + '" diye hatırlatacağım.' + (r.guessed ? ' Saat söylemediğin için saati ' + r.when.split(' saat ')[1] + ' olarak kurdum.' : '') +
        (res.exact === false ? ' Telefonda tam saat izni kapalı olduğu için birkaç dakika sapabilir.' : ''), src: 'phone',
      card: { type: 'action', title: 'Hatırlatma', actions: [{ label: 'İptal et', act: 'remCancel:' + res.id }] } };
  }
  // ---- Aşama 9: rutinler. "🌅 bugün ne var" (sabah özeti) / "🌙 yarın ne var" (akşam özeti) tekrarlayan hatırlatma olarak saklanır.
  var RUTIN_ISARET = { sabah: '🌅', aksam: '🌙' }, RUTIN_KOMUT = { sabah: 'bugün ne var', aksam: 'yarın ne var' }, RUTIN_AD = { sabah: 'Sabah özeti', aksam: 'Akşam özeti' };
  // ---- Aşama 9.2: konuma göre hatırlatma
  function yerGoster(a) { return a === 'ev' ? 'Ev' : a === 'ofis' ? 'Ofis' : String(a).charAt(0).toLocaleUpperCase('tr-TR') + String(a).slice(1); }
  function yerBul(ad) {
    var l = N.places ? parse(N.places()) : []; if (!Array.isArray(l)) l = [];
    if (l.indexOf(ad) >= 0) return ad;
    var kok = String(ad).split(' ')[0].slice(0, Math.max(3, String(ad).split(' ')[0].length - 1));
    var es = l.filter(function (y) { return y.indexOf(ad) === 0 || ad.indexOf(y) === 0 || y.split(' ')[0].indexOf(kok) === 0; });
    return es.length === 1 ? es[0] : null;
  }
  function konumHatirlatKur(r) {
    if (!native || !N.addPlaceReminder) return { text: 'Konuma göre hatırlatma için uygulamanın yeni sürümü gerekiyor{ A}.', src: 'phone' };
    var yer = yerBul(r.yer);
    var nerede = r.yon === 'cikis' ? 'çıkınca' : 'gelince';
    if (!yer) return { text: yerGoster(r.yer) + ' konumunu henüz bilmiyorum{ A}. ' + yerGoster(r.yer) + 'deyken "burası ' + (r.yer === 'ev' ? 'evim' : r.yer) + '" de, kaydedeyim; sonra "' + r.yerSoz + ' ' + (r.yon === 'cikis' ? 'çıkınca' : 'gelince') + ' …" diye hatırlatma kurabilirim.', src: 'phone' };
    var res = parse(N.addPlaceReminder(JSON.stringify({ yer: yer, yon: r.yon, metin: r.text, tekrar: !!r.tekrar })));
    if (!res.ok) return { text: res.gms === false ? 'Bu telefonda Google Play Hizmetleri olmadığı için konuma göre hatırlatma kuramıyorum{ A}.' : 'Hatırlatmayı kuramadım{ A}.', src: 'phone' };
    var ne = (r.tekrar ? 'Her ' : '') + r.yerSoz + ' ' + (r.tekrar ? (r.yon === 'cikis' ? 'çıktığında' : 'geldiğinde') : nerede);
    var t = 'Tamam{ A}, ' + ne.charAt(0).toLocaleLowerCase('tr-TR') + ne.slice(1) + ' "' + r.text + '" diye hatırlatacağım.';
    if (!res.izin || !res.arkaPlan) return { text: t + ' Bunun için konum iznini "Her zaman izin ver" yapman gerekiyor; uygulama kapalıyken de çalışsın. Konumun telefondan çıkmaz.', src: 'phone',
      card: { type: 'action', title: 'Konum izni', actions: [{ label: 'İzin ver', act: 'perm:arkaKonum' }, { label: 'İptal et', act: 'remCancel:' + res.id }] } };
    return { text: t, src: 'phone', card: { type: 'action', title: 'Konum hatırlatması', actions: [{ label: 'İptal et', act: 'remCancel:' + res.id }] } };
  }
  /** Saatli + konumlu hatırlatmalar tek listede */
  function tumHatirlatmalar() {
    var l = parse(N.listReminders()); if (!Array.isArray(l)) l = [];
    var k = N.listPlaceReminders ? parse(N.listPlaceReminders()) : []; if (!Array.isArray(k)) k = [];
    return l.concat(k.map(function (x) { return { id: x.id, text: x.metin, konum: x.yer, yon: x.yon, tekrar: x.tekrar ? 'konum' : '', at: Infinity }; }));
  }
  function remIptal(x) { if (x.konum) N.cancelPlaceReminder(x.id); else N.cancelReminder(x.id); }
  function remAd(x) { var t = String(x.text || ''); return t.indexOf('🌅') === 0 ? RUTIN_AD.sabah : t.indexOf('🌙') === 0 ? RUTIN_AD.aksam : t.replace(/^📨\s*/, 'Mesaj: '); }
  function remSaat(x) {
    if (x.konum) return (x.tekrar ? 'Her ' : '') + yerGoster(x.konum) + (x.yon === 'cikis' ? "'den çıkınca" : "'e gelince");
    if (!x.tekrar) return remWhen(x.at);
    var T = window.AsilTR, d = T.trNow(x.at), RM = window.AsilReminder;
    var soz = x.tekrar === 'haftalik' ? 'her ' + ['pazar', 'pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi'][d.getDay()] : '';
    var y = RM.tekrarYaz(x.tekrar, d.getHours(), d.getMinutes(), soz);
    return y.charAt(0).toLocaleUpperCase('tr-TR') + y.slice(1);
  }
  function remSatir(x) { return { left: remAd(x), right: remSaat(x) }; }
  function rutinKur(r, locked) {
    if (!native || !N.listReminders) return { text: 'Rutinler sadece telefon uygulamasında çalışır{ A}.', src: 'local' };
    var isaret = RUTIN_ISARET[r.tur], ad = RUTIN_AD[r.tur];
    var list = parse(N.listReminders()); if (!Array.isArray(list)) list = [];
    var eski = list.filter(function (x) { return String(x.text).indexOf(isaret) === 0; });
    if (r.kind === 'routine_off') {
      if (!eski.length) return { text: ad + ' zaten kurulu değil{ A}.', src: 'phone' };
      eski.forEach(function (x) { N.cancelReminder(x.id); });
      return { text: ad + 'ni kapattım{ A}.', src: 'phone' };
    }
    if (!N.addRepeating) return { text: 'Rutinler için uygulamanın yeni sürümü gerekiyor{ A}.', src: 'phone' };
    eski.forEach(function (x) { N.cancelReminder(x.id); });   // aynı rutinden bir tane olur: saati değişir
    var res = parse(N.addRepeating(r.at, isaret + ' ' + RUTIN_KOMUT[r.tur], r.tekrar));
    if (!res.ok) return { text: ad + 'ni kuramadım{ A}.', src: 'phone' };
    return { text: 'Tamam{ A}, ' + r.when + ' ' + (r.tur === 'sabah' ? 'günün' : 'yarının') + ' özetini bildirim olarak göndereceğim: takvim, hatırlatmalar' + (r.tur === 'sabah' ? ', cevapsız aramalar ve okunmamış mesajlar' : '') +
        '. Bildirime dokununca ayrıntısını sesli okurum.' + (eski.length ? ' Eski saati değiştirdim.' : '') + (res.exact === false ? ' Telefonda tam saat izni kapalı olduğu için birkaç dakika sapabilir.' : ''), src: 'phone',
      card: { type: 'action', title: ad, actions: [{ label: 'Kapat', act: 'remCancel:' + res.id }] } };
  }
  /** Hatırlatmada metin araması (Türkçe harf ve ek farkını tolere eder) */
  function remBul(list, q) {
    var kat = function (s) { return String(s || '').toLocaleLowerCase('tr-TR').replace(/[çğıöşü]/g, function (c) { return { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' }[c]; }); };
    var w = kat(q).split(/\s+/).filter(function (x) { return x.length >= 3; }).map(function (x) { return x.slice(0, Math.max(3, x.length - 2)); });
    return list.filter(function (x) { var t = kat(remAd(x) + ' ' + x.text); return w.length && w.every(function (k) { return t.indexOf(k) >= 0; }); });
  }
  /** Erteleme / taşıma: "hatırlatmayı yarına ertele", "fatura hatırlatmasını 5'e al", "10 dakika ertele" */
  function remMove(r, locked) {
    if (!native || !N.listReminders) return { text: 'Hatırlatmalar sadece telefon uygulamasında çalışır{ A}.', src: 'local' };
    if (locked) return lockReply('Hatırlatma');
    var list = parse(N.listReminders()); if (!Array.isArray(list)) list = [];
    var hedef = r.match ? remBul(list, r.match) : list;
    var YZ = window.AsilPhone && window.AsilPhone.yeniZaman;
    // Az önce çalan hatırlatmayı ertele (listeden düşmüştür)
    if (!r.match && r.snooze && N.lastFiredReminder) {
      var lf = parse(N.lastFiredReminder());
      if (lf && lf.text && Date.now() - lf.at < 30 * 60000) {
        var at0 = YZ ? YZ(r.to, Date.now()) : Date.now() + 600000;
        var res0 = parse(N.addReminder(at0, lf.text));
        return res0.ok ? { text: 'Tamam{ A}, "' + lf.text.replace(/^📨\s*/, '') + '" hatırlatmasını ' + remWhen(at0) + ' için erteledim.', src: 'phone' } : { text: 'Erteleyemedim{ A}.', src: 'phone' };
      }
    }
    if (!hedef.length) return { text: r.match ? '"' + r.match + '" ile ilgili hatırlatma bulamadım{ A}.' : 'Ertelenecek hatırlatma yok{ A}.', src: 'phone' };
    if (hedef.length > 1) return { text: 'Hangi hatırlatmayı erteleyeyim{ A}? Adını söyler misin, örneğin "fatura hatırlatmasını yarına ertele".', src: 'phone',
      card: { type: 'list', title: 'Hatırlatmalar', rows: hedef.slice(0, 6).map(function (x) { return { left: x.text, right: remWhen(x.at) }; }) } };
    var x = hedef[0], at = YZ ? YZ(r.to, x.at) : null;
    if (!at || at < Date.now()) return { text: '"' + x.text + '" hatırlatmasını ne zamana alayım{ A}? Örneğin "yarına" ya da "saat 5\'e".', src: 'phone' };
    var res = parse(N.moveReminder(x.id, at));
    return res.ok ? { text: 'Tamam{ A}, "' + x.text + '" hatırlatmasını ' + remWhen(at) + ' olarak değiştirdim.', src: 'phone', card: { type: 'action', title: 'Hatırlatma', actions: [{ label: 'İptal et', act: 'remCancel:' + res.id }] } }
                  : { text: 'Değiştiremedim{ A}.', src: 'phone' };
  }
  /** "yarın 9'da Ahmet'e günaydın yaz": zamanı gelince bildirim; dokununca Aşil mesajı hazırlar (gönderim yine onaylı) */
  function zamanliMesajKur(z) {
    var RM = window.AsilReminder, r = RM && RM.parse(z.zaman + ' hatırlat');
    if (!r || r.kind === 'ask' || !r.at) return { text: 'Mesajı ne zaman göndereyim{ A}? Örneğin "yarın 9\'da Ahmet\'e günaydın yaz".', src: 'phone' };
    if (!native || !N.addReminder) return { text: 'Zamanlı mesaj sadece telefon uygulamasında kurulabilir{ A}.', src: 'local' };
    var res = parse(N.addReminder(r.at, '📨 ' + z.komut));
    if (!res.ok) return { text: 'Zamanlı mesajı kuramadım{ A}.', src: 'phone' };
    return { text: 'Tamam{ A}. ' + remWhen(r.at) + ' bildirim gelecek; dokununca "' + z.komut + '" mesajını hazırlarım, göndermeden önce sorarım.', src: 'phone',
      card: { type: 'action', title: 'Zamanlı mesaj', actions: [{ label: 'İptal et', act: 'remCancel:' + res.id }] } };
  }
  function remWhen(ms) {
    var T = window.AsilTR, d = T.trNow(ms), now = T.trNow(Date.now()), tm = T.trNow(Date.now() + 864e5);
    var same = function (a, b) { return a.toDateString() === b.toDateString(); };
    return (same(d, now) ? 'Bugün' : same(d, tm) ? 'Yarın' : d.getDate() + ' ' + T.AY[d.getMonth()]) + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  /** "Ne zaman hatırlatayım?" / "Neyi hatırlatayım?" sorusuna gelen cevap */
  function remFollow(text) {
    var d = state.remDraft; state.remDraft = null;
    if (!d || Date.now() - d.t > 120000) return null;
    var t = String(text).trim();
    if (/^(vazgeç|iptal|boş ver|gerek yok|hayır)[.!]?$/i.test(t)) return { text: 'Tamam{ A}, kurmadım.', src: 'phone' };
    if (d.place) {
      if (t.split(/\s+/).length > 12) return null;
      var kp = window.AsilRouter.classify(t, { skipPhone: true }).kind;
      if (['cloud', 'private', 'fragment', 'quick'].indexOf(kp) < 0) return null;
      var pl = {}; for (var kk0 in d.place) pl[kk0] = d.place[kk0];
      pl.text = t.charAt(0).toLocaleUpperCase('tr-TR') + t.slice(1).replace(/[.!?]+$/, '');
      return konumHatirlatKur(pl);
    }
    var RM = window.AsilReminder, r;
    if (d.at) {   // zaman belli, metin bekleniyor
      if (t.split(/\s+/).length > 12) return null;
      var kk = window.AsilRouter.classify(t, { skipPhone: true }).kind;   // başka bir komutsa ("hatırlatmayı iptal et", "annemi ara") taslak bırakılır
      if (['cloud', 'private', 'fragment', 'quick'].indexOf(kk) < 0) return null;
      r = { kind: 'remind', at: d.at, when: d.when, tekrar: d.tekrar || undefined, text: t.charAt(0).toLocaleUpperCase('tr-TR') + t.slice(1).replace(/[.!?]+$/, '') };
      return remReply(r);
    }
    r = RM.parse((d.tekrarSoz ? d.tekrarSoz + ' ' : '') + t + ' ' + (d.text || '') + (d.alarm ? ' uyandır' : ' hatırlat'));
    if (!r || r.kind === 'ask' && r.missing === 'time') return null;
    return remReply(r);
  }
  function aliasReply(a, locked) {
    var AL = window.AsilAlias;
    if (a.kind === 'list') {
      var all = AL.all(), ks = Object.keys(all);
      if (!ks.length) return { text: 'Kayıtlı takma adın yok{ A}. Örneğin "annem dediğimde Ayşe Yılmaz\'ı anla" diyebilirsin.', src: 'contacts' };
      if (locked) return lockReply('Rehber');
      return { text: ks.length + ' takma adın var{ A}.', src: 'contacts', card: { type: 'list', title: 'Takma adlar', rows: ks.map(function (k) { return { left: k, right: all[k] }; }) } };
    }
    if (a.kind === 'forget') return { text: AL.forget(a.alias) ? '"' + a.alias + '" takma adını sildim{ A}.' : '"' + a.alias + '" diye bir takma ad yok{ A}.', src: 'contacts' };
    if (!native) return { text: 'Rehber sadece telefon uygulamasında açılır.', src: 'local' };
    if (locked) return lockReply('Rehber');
    var c = P.findContact ? P.findContact(a.target) : parse(N.findContact(a.target));
    if (c.locked) return lockReply('Rehber');
    if (!c.ok) return { text: 'Rehberde ' + a.target + ' diye birini bulamadım{ A}; takma adı kaydetmedim.', src: 'contacts' };
    if (!AL.set(a.alias, c.name)) return { text: 'Takma adı kaydedemedim{ A}.', src: 'contacts' };
    return { text: 'Tamam{ A}, "' + a.alias + '" dediğinde ' + c.name + ' kişisini anlayacağım. Arama, WhatsApp ve numara sorularında bu adı kullanabilirsin.', src: 'contacts' };
  }

  // ------------------------------------------------------------ Aşil Mobile motoru (telefon/motor.mjs)
  // Kişisel hafıza, derin arama, çoklu görev planı, takvim, SMS, YouTube, fener, ses, paneller, zamanlayıcı, hava, geri al.
  var motorYetenek = {};
  function motorCevap(y) {
    if (!y || y.tur === 'yok') return null;
    var text = String(y.konusma || '').trim();
    if (!text) return null;
    var arama = !!((y.sonuclar && y.sonuclar[0] && y.sonuclar[0].kaynak) || y.gruplar);
    var r = { text: text, src: arama ? 'search' : 'phone' };
    if (y.tur === 'onay_gerekli' || y.tur === 'plan_onay') {
      r.card = { type: 'action', title: y.tur === 'plan_onay' ? 'Görev planı' : 'Onay',
        actions: y.onayId ? [{ label: 'Evet', act: 'motor:' + y.onayId + '|1' }, { label: 'Hayır', act: 'motor:' + y.onayId + '|0' }]
                          : [{ label: 'Evet', act: 'say:Evet' }, { label: 'Hayır', act: 'say:Hayır' }] };
    } else if (y.yetenek && y.yetenek.eylem) {
      var yid = 'y' + Date.now().toString(36); motorYetenek[yid] = y.yetenek;
      r.card = { type: 'action', title: y.yetenek.ad || 'İzin', actions: [{ label: y.yetenek.eylem.tur === 'izin' ? 'İzin ver' : 'Ayarı aç', act: 'motorYetenek:' + yid }] };
    } else if (y.sonuclar && y.sonuclar.length && !y.gruplar && y.sonuclar[0] && y.sonuclar[0].kaynak) {
      r.card = { type: 'list', title: 'Bulunanlar', rows: y.sonuclar.slice(0, 5).map(function (x) {
        var ad = x.kisi || x.baslik || x.ad || x.numara || (x.kaynak === 'belge' ? 'Belge' : 'Kayıt');
        var zm = x.zaman || x.tarih;
        return { left: ad, sub: String(x.ozet || x.metin || (x.numaralar || []).join(', ') || '').slice(0, 90), right: zm ? new Date(zm).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) : '' };
      }), more: y.sonuclar.length > 5 ? (y.sonuclar.length - 5) + ' sonuç daha' : '' };
      // Aşama 8: bulunan dosyalar → "ilkini aç", "ikinciyi Ahmet'e gönder"
      var dosyalar = y.sonuclar.filter(function (x) { return x.uri && (x.kaynak === 'belge' || x.kaynak === 'fotograf'); }).slice(0, 10)
        .map(function (x) { return { ad: x.baslik || 'Dosya', uri: x.uri, kaynak: x.kaynak }; });
      if (dosyalar.length && window.AsilPhone && window.AsilPhone.dosyalariAyarla) {
        window.AsilPhone.dosyalariAyarla(dosyalar);
        r.card.actions = [{ label: 'Aç', act: 'say:ilkini aç' }, { label: 'Paylaş', act: 'say:ilkini paylaş' }];
      }
    }
    if (y.tur === 'sistem' && y.eylem === 'sonlandir' && state.voice) r.run = endVoice;
    return r;
  }
  async function motorReply(text) {
    var M = window.AsilMotor;
    if (!M) return null;
    try { return motorCevap(await M.isle(text)); } catch (e) { console.error(e); return { text: 'Bu işlemi şu an yapamadım{ A}.', src: 'phone' }; }
  }
  /** Sohbete Aşil cevabı ekler (kart düğmelerinden gelen sonuçlar için) */
  function sayReply(r) {
    if (!r) return;
    var m = { role: 'asil', text: personalize(r.text), card: r.card || null, src: r.src || 'local' };
    push(m); save();
    if (state.voice) speak(m.text).then(function () { if (r.run) r.run(); });
    else if (r.run) setTimeout(r.run, 600);
  }
  // Çoklu görev planındaki finans parçaları: Aşil Mobile kayıt yapmaz, Eon Finans'a yönlendirir
  window.AsilFinansKoprusu = {
    isle: function () { return Promise.resolve({ tur: 'cevap', konusma: personalize(FIN_ELSEWHERE) }); },
    iptalEt: function () {}
  };

  var cikarim = false;   // bu komuttaki kişi bağlamdan çıkarıldı mı (onay gerekir)
  async function route(text, skipPhone) {
    var locked = isLocked();
    // Listeler ve notlar (listeler.js; telefonda). "X aldım" listede yoksa normal akışa düşer.
    var LS = window.AsilListe, lc = LS && LS.parse(text);
    if (lc) {
      if (locked && /^(?:not_oku|not_ara|oku|listeler|gonder)$/.test(lc.tur)) return lockReply('Not ve liste');
      var lr = LS.isle(lc);
      if (lr && lr.yonlendir) return route(lr.yonlendir);
      if (lr) return { text: lr.text, card: lr.card || null, src: 'local', onay: lr.onay };
    }
    var M = window.AsilMotor, mu = M ? M.ustlenir(text) : null;
    if (mu === 'once') {
      if (locked) { M.iptalEt(); return lockReply('Kişisel bilgi ve telefon araması'); }
      var mr = await motorReply(text);
      if (mr) return mr;
    }
    if (state.remDraft) { var rf = remFollow(text); if (rf) return rf; }
    var k = window.AsilRouter.classify(text, { skipPhone: skipPhone || !native });
    switch (k.kind) {
      case 'phone': {
        var plan = P.prepare && P.prepare(k.cmd);
        // Kişiyi Aşil bağlamdan çıkardıysa ("onu ara", "hayır X'i") aramadan önce sorar
        if (plan && cikarim && k.cmd.action === 'call' && plan.run && plan.card && plan.card.name)
          return { text: plan.card.name + ' aransın mı{ A}?', src: 'phone', card: { type: 'phone', name: plan.card.name, sub: plan.card.sub ? plan.card.sub.replace(/^Aranıyor · /, '') : '', actions: [{ label: 'Ara', act: 'say:Evet' }, { label: 'Vazgeç', act: 'say:Vazgeç' }] }, onay: { run: plan.run } };
        if (plan) return { text: plan.say, src: 'phone', run: plan.run, card: plan.card, secim: plan.secim, onay: plan.onay, baglam: plan.baglam, bekle: plan.bekle };
        return route(text, true); // ör. böyle bir uygulama yok → normal akış
      }
      case 'contacts': {
        if (!native) return { text: 'Rehber sadece telefon uygulamasında açılır.', src: 'local' };
        if (locked) return lockReply('Rehber');
        var c = P.findContact ? P.findContact(k.who) : parse(N.findContact(k.who));
        if (c.locked) return lockReply('Rehber');
        if (!c.ok) return { text: 'Rehberde ' + k.who + ' diye birini bulamadım{ A}.', src: 'contacts' };
        return { text: c.name + ': ' + c.number, src: 'contacts',
          card: { type: 'person', name: c.name, number: c.number,
            actions: [{ label: 'Ara', act: 'call:' + c.number }, { label: 'WhatsApp', act: 'wa:' + c.number }, { label: 'Kopyala', act: 'copy:' + c.number }] } };
      }
      case 'fin-elsewhere': return { text: FIN_ELSEWHERE, src: 'local' };
      case 'remind': return remReply(k.rem, locked);
      case 'alias': return aliasReply(k.alias, locked);
      case 'quick': { var qa = window.AsilQuick.answer(k.text || text); if (qa) return { text: qa.text, src: 'local' }; return cloud(text); }
      case 'bye': return { text: 'Görüşürüz{ A}.', src: 'local' };
      case 'cancel': return { text: 'Tamam{ A}, bir şey yapmadım.', src: 'local' };
      case 'thanks': return { text: 'Rica ederim{ A}.', src: 'local' };
      case 'hello': return { text: 'Merhaba{ A}! Ne yapalım?', src: 'local' };
      case 'help':
        return { src: 'local', text: 'Telefonunda şunlara ulaşabiliyorum{ A}:\n' +
          '- Rehber ve arama: "Annemi ara", "Ahmet\'in numarası ne?"\n' +
          '- WhatsApp: "WhatsApp\'tan Ahmet\'e geliyorum yaz" (mesajı hazırlarım, gönder\'e sen basarsın)\n' +
          '- Uygulama, harita, müzik: "Instagram\'ı aç", "Gara rota ayarla", "Tarkan çal"\n' +
          '- Hatırlatma ve alarm: "Yarın saat 3\'te Ahmet\'i aramayı hatırlat", "20 dakika sonra hatırlat", "Sabah 7\'de uyandır", "Hatırlatmalarım neler"\n' +
          '- Takma ad: "Annem dediğimde Ayşe Yılmaz\'ı anla" → sonra "annemi ara"\n' +
          '- Hafıza: "Eşimin adı Ayşe" → "eşimi ara", "Gökmen müşterim", "Bunu hatırla: …", "Benim hakkımda ne biliyorsun"\n' +
          '- Derin arama (telefonda): "Gökmen ile WhatsApp konuşmalarını getir", "Geçen ay kimlerle fiyat konuştum?", "Tapu belgelerini bul"\n' +
          '- Takvim, SMS, YouTube, fener, ses, Wi-Fi/Bluetooth, zamanlayıcı, hava: "Pazartesi 14.00\'e toplantı ekle", "Feneri aç", "Sesi aç"\n' +
          '- Birden çok iş tek cümlede: "Yarın sekizde uyandır, dokuzda Serhat\'ı aramamı hatırlat"\n' +
          '- Hesap ve saat: "500 çarpı 12", "5 dönüm kaç metrekare", "Haftaya cuma ayın kaçı"\n' +
          '- Genel sohbet ve bilgi sorularında yapay zekâyı kullanırım.\n' +
          'Şu an ulaşamadıklarım: banka hesapların, e-postalar ve WhatsApp\'ın eski geçmişi (yalnız bildirim arşivi ve içe aktardığın sohbetler). ' +
          'Rehber, mesaj ve dosyaların telefonda kalır, yapay zekâya gönderilmez. Finans işleri için Eon Finans uygulaması ayrı.' };
      default:
        if (mu === 'sonra' && ['cloud', 'private', 'fragment', 'toolong'].indexOf(k.kind) >= 0) {
          var my = null;
          try { my = await window.AsilMotor.isle(text); } catch (e) { my = null; }
          // Hava servisine (Open-Meteo) ulaşılamazsa internet aramasıyla denenir
          if (!(my && my.hata === 'hava_yok')) { var mr2 = motorCevap(my); if (mr2) return mr2; }
        }
        return cloud(text, k.kind);
    }
  }

  function cloudAllowed() { try { return localStorage.getItem('asil.chat.cloud') === '1'; } catch (e) { return false; } }
  function cloudHistory() {
    var pairs = [];
    (state.cur ? state.cur.messages : []).forEach(function (m) {
      if (m.role === 'asil' && (m.src === 'cloud' || m.src === 'web') && m.q && m.text) pairs.push([m.q.slice(0, 300), m.text.slice(0, 900)]);
    });
    // Kota için: en fazla son 2 tam çift ve ~1.200 bayt (en eski çift önce düşer)
    var out = [];
    pairs.slice(-2).forEach(function (p) {
      if (window.ASILPrivacy && (ASILPrivacy.isPrivate(p[0]) || ASILPrivacy.isPrivate(p[1]))) return;
      out.push({ role: 'user', content: p[0] }, { role: 'assistant', content: p[1] });
    });
    var bytes = function (x) { return new TextEncoder().encode(JSON.stringify(x)).length; };
    while (out.length && bytes(out) > 1200) out.splice(0, 2);
    return out;
  }

  // ------------------------------------------------------------ akış (streaming)
  // Bulut cevabı geldikçe balon dolar; sesli modda cümle tamamlandıkça sırayla okunur (ilk ses ~1 sn).
  var live = null;     // handle() kurar: { el: bekleyen balon, q: konuşma sırası | null }
  var activeQ = null;  // şu an okunan sıra (Aşil'e dokununca tümü susar)
  /** Akan metni cümlelere böler. İlk cümle hemen gider (hızlı başlangıç); sonrakiler çok kısaysa birleştirilir. */
  function sentenceSplitter(emit) {
    var buf = '', hold = '', first = true;
    var RX = /^([\s\S]*?[.!?…]+)(\s+)(?=[A-ZÇĞİÖŞÜ0-9"'(“])/;
    function out(s) {
      var c = hold ? hold + ' ' + s : s;
      if (!first && c.length < 40) { hold = c; return; }
      hold = ''; first = false; emit(c);
    }
    return {
      push: function (d) {
        buf += d; var m;
        while ((m = RX.exec(buf))) { var s = m[1].trim(); buf = buf.slice(m[0].length); if (s) out(s); }
      },
      flush: function () { var rest = ((hold ? hold + ' ' : '') + buf).trim(); hold = buf = ''; if (rest) emit(rest); }
    };
  }
  /** Cümleleri sırayla seslendirir (M1 ya da Android). stop() hem çalanı hem kalanları susturur. */
  function speechQueue() {
    var chain = Promise.resolve(), stopped = false, n = 0;
    return {
      add: function (s) {
        n++;
        chain = chain.then(function () { if (stopped) return; return speak(personalize(s)); }).catch(function () {});
      },
      stop: function () { stopped = true; if (speaking) speaking.stop(); },
      get done() { return chain; }, get count() { return n; }, get stopped() { return stopped; }
    };
  }
  /** NDJSON akışını okur: {"d":"parça"} … {"done":true,"reply":"…"} | {"error":"…"} */
  async function readLive(r, ctx, bump) {
    var reader = r.body.getReader(), dec = new TextDecoder(), buf = '', shown = '', fin = null, err = null, broken = false;
    var textEl = null, paintT = 0;
    function paint() {
      paintT = 0;
      if (!textEl) {
        textEl = document.createElement('div'); textEl.className = 'text';
        var t = ctx.el.querySelector('.typing'); if (t) t.replaceWith(textEl); else ctx.el.appendChild(textEl);
      }
      textEl.innerHTML = md(personalize(shown)); scrollDown();
    }
    var split = ctx.q ? sentenceSplitter(function (s) { ctx.q.add(s); }) : null;
    function line(l) {
      if (!l.trim()) return; var o; try { o = JSON.parse(l); } catch (e) { return; }
      if (typeof o.d === 'string') {
        if (shown.length + o.d.length > 900) o.d = o.d.slice(0, Math.max(0, 900 - shown.length));
        shown += o.d; if (split) split.push(o.d);
        if (!paintT) paintT = setTimeout(paint, 40);   // rAF kilit ekranında durabilir; kısa zamanlayıcı yeterli
      } else if (o.done) fin = typeof o.reply === 'string' ? o.reply : null;
      else if (o.error) err = String(o.error);
    }
    try {
      for (;;) {
        var x = await reader.read();
        if (x.done) break;
        bump();
        buf += dec.decode(x.value, { stream: true });
        var parts = buf.split('\n'); buf = parts.pop(); parts.forEach(line);
      }
      line(buf + dec.decode());
    } catch (e) { broken = true; }
    if (paintT) { clearTimeout(paintT); paint(); }
    var text = String(fin != null && fin.trim() ? fin : shown).trim().slice(0, 900);
    if (!text) { if (split) split.flush(); return null; }   // hiç metin yok → çağıran hata mesajı verir
    if (split) split.flush();
    if ((err || broken) && fin == null) text += ' …';
    if (window.AsilMetrics && (err || broken)) AsilMetrics.error('stream_cut');
    return { text: text, src: 'cloud', cloudPair: true, spoken: !!(split && ctx.q.count) };
  }

  // Derin arama: güncel bilgi isteyen sorular Groq'un internet aramasıyla cevaplanır (kota payı büyük, günde ~20 civarı)
  var SEARCH = /(?:^|\s)(?:araştır|derin ara|internette ara|internetten (?:bak|ara|bul)|web'?de ara|google'?la|güncel|son dakika|haber(?:ler|leri|lerde)?|gündem|dolar|euro|avro|sterlin|gram altın|altın fiyat|çeyrek altın|bitcoin|borsa|bist|hava durumu|hava nasıl|yağmur yağacak|kar yağacak|maç(?:ı|ın)? (?:kaç|sonu|skor|ne zaman)|skor|kim kazandı|deprem|vizyonda|nöbetçi eczane|trafik durumu|benzin fiyat|akaryakıt fiyat)(?=$|[\s.,?!'’])/i;
  function wantsSearch(t) { return SEARCH.test(String(t || '').toLocaleLowerCase('tr-TR')); }

  async function cloud(text, gate) {
    gate = gate || window.AsilRouter.classify(text, { skipPhone: true }).kind;
    if (gate === 'toolong') return { text: 'Bu mesaj yapay zekâ için çok uzun{ A}. Biraz kısaltır mısın?', src: 'local' };
    if (gate === 'private')
      return { text: 'Bu mesaj özel ya da finansal bilgi içeriyor olabilir; dış yapay zekâya göndermiyorum{ A}. Finans soruları için Eon Finans uygulamasındaki Aşil\'e sorabilirsin.', src: 'local' };
    if (gate === 'fragment') return { text: 'Cümlen yarım kaldı galiba{ A}. Tekrar söyler misin?', src: 'local' };
    if (!cloudAllowed())
      return { text: 'Genel sorular için bulut yapay zekâyı (Groq) kullanıyorum. Telefon, rehber ve mesaj bilgilerin gönderilmez; sadece bu soruyu ve önceki genel sohbeti gönderirim. Güncel sorularda (hava, döviz, haber) soru internet aramasına da gider. İzin verir misin?',
        src: 'local', card: { type: 'action', title: 'Bulut sohbet izni', button: 'İzin ver ve gönder', action: 'allowCloud', retry: text } };
    if (state.quotaUntil > Date.now()) {
      return { text: 'Yapay zekâ kullanım sınırı ' + Math.ceil((state.quotaUntil - Date.now()) / 1000) + ' saniye sonra yenilenecek{ A}. Telefon işleri çalışmaya devam ediyor.', src: 'local' };
    }
    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 25000);
    var ctx = live, wantStream = !!(ctx && window.ReadableStream && window.TextDecoder);
    try {
      var payload = { text: text, history: cloudHistory(), preferences: { length: 'normal', tone: 'normal', noAddress: true } };
      var search = wantsSearch(text);
      if (wantStream) payload.stream = true;
      if (search) { payload.search = true; setSub('İnternette arıyor…'); if (state.voice) $('vstate').textContent = 'İnternette arıyorum…'; clearTimeout(timer); timer = setTimeout(function () { ctl.abort(); }, 32000); }
      var r = await fetch('/api/asil-chat', {
        method: 'POST', credentials: 'same-origin', cache: 'no-store', signal: ctl.signal,
        headers: wantStream ? { 'Content-Type': 'application/json', 'Accept': 'application/x-ndjson' } : { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (r.status === 429) {
        var q = {}; try { q = await r.json(); } catch (e) {}
        var secs = Math.max(5, +q.retryAfterSeconds || 60);
        state.quotaUntil = Date.now() + secs * 1000;
        if (window.AsilMetrics) AsilMetrics.quota(q.source, q.reason);
        var daily = /^daily/.test(q.reason || '');
        var who = q.source === 'groq' ? 'Groq\'un kendi kullanım sınırı' : daily ? 'Günlük yapay zekâ sınırı' : 'Dakikalık yapay zekâ sınırı';
        var wait = daily ? (secs > 3600 ? 'yarın yenilenecek' : Math.ceil(secs / 60) + ' dakika sonra yenilenecek')
                         : 'yaklaşık ' + secs + ' saniye sonra yenilenecek';
        return { text: who + ' doldu{ A}; ' + wait + '. Telefon işleri çalışmaya devam ediyor.', src: 'local' };
      }
      if (r.status === 413) return { text: 'Bu mesaj sunucu için fazla uzun{ A}. Daha kısa yazar mısın?', src: 'local' };
      if (r.status === 502) return { text: 'Yapay zekâ boş ya da hatalı cevap verdi{ A}. Bir daha dener misin?', src: 'local' };
      if (r.status === 401) return { text: 'Yapay zekâ girişi yapılamadı{ A}. Ayarlar\'dan Aşil parolasını yeniden girebilirsin.', src: 'local' };
      if (r.status === 400) return { text: 'Bu mesajı dış yapay zekâya göndermedim; özel bilgi içeriyor olabilir{ A}.', src: 'local' };
      if (r.status === 403) return { text: 'Yapay zekâ sunucusu bu uygulamayı tanımadı. Uygulamadaki sunucu adresi Vercel\'deki adresle aynı olmalı.', src: 'local' };
      if (r.status === 503) return { text: 'Yapay zekâ bağlantısında geçici bir sorun var{ A}. Biraz sonra tekrar deneyelim.', src: 'local' };
      if (!r.ok) throw new Error('http ' + r.status);
      if (wantStream && r.body && /ndjson/.test(r.headers.get('content-type') || '')) {
        // akış: her parçada zaman aşımı yenilenir (15 sn sessizlik = koptu)
        var got = await readLive(r, ctx, function () { clearTimeout(timer); timer = setTimeout(function () { ctl.abort(); }, 15000); });
        if (!got) throw new Error('empty');
        return got;
      }
      var p = await r.json();   // eski sunucu: tek parça JSON
      if (typeof p.reply !== 'string' || !p.reply.trim()) throw new Error('empty');
      return { text: p.reply.trim().slice(0, 900), src: search ? 'web' : 'cloud', cloudPair: true };
    } catch (e) {
      return { text: navigator.onLine === false ? 'İnternet yok{ A}. Telefon işleri çalışıyor; genel sohbet için internet gerekiyor.' : 'Yapay zekâya şu an ulaşamadım{ A}. Biraz sonra tekrar dener misin?', src: 'local' };
    } finally { clearTimeout(timer); }
  }

  function setSub(t) {
    $('sub').textContent = t || (state.locked ? 'Kilitli mod' : state.quotaUntil > Date.now() ? 'Yapay zekâ beklemede' : 'Telefon asistanın');
  }

  // ------------------------------------------------------------ ses
  // Cümle sonu kuralı Eon Finans Aşil Talk ile ORTAK: ASILVoiceFlow.silenceFor (voice-flow.js)
  var VF = window.ASILVoiceFlow;
  function gateFor(text) { return VF && VF.silenceFor ? VF.silenceFor(text) : 1600; }
  var turnEndAt = 0;      // son konuşma etkinliği (cümle sonu) — gecikme ölçümü için
  var speaking = null;    // { stop } aktif konuşma

  // Ses tercihi: 'm1' (Supertonic erkek ses, kuruluysa; değilse telefon sesi) | 'android' (telefonun TTS sesi)
  function voicePref() { try { return localStorage.getItem('asil.chat.voice') || 'm1'; } catch (e) { return 'm1'; } }
  var m1Failed = false;
  function speak(text) {
    // Cevabın TAMAMI okunur (sunucu zaten en fazla 900 karakter döner); eskiden 600'de kesiliyordu
    var t = plain(text).slice(0, 3000);
    spokenNow = (spokenNow + ' ' + t).slice(-1200);   // bu turda okunanlar (cümle cümle okumada öncekiler de)
    if (voicePref() !== 'm1' || m1Failed || !window.AsilM1) return speakAndroid(t);
    return (async function () {
      var startedAt = turnEndAt; turnEndAt = 0;
      setCat('speak'); if (native) N.pauseWake();
      speaking = { stop: function () { window.AsilM1.stop(); } };
      var r = await window.AsilM1.speak(t, {
        onStart: function () { if (startedAt && window.AsilMetrics) AsilMetrics.latency(Date.now() - startedAt); },
        onLoading: function () { if (state.voice) $('vstate').textContent = 'Ses hazırlanıyor…'; }
      });
      speaking = null; setCat('idle');
      if (r === 'unavailable') { m1Failed = true; turnEndAt = startedAt; return speakAndroid(t); }   // M1 kurulu değil
      if (r === 'failed') {          // M1 yüklenemedi → Android sesine en fazla BİR kez geç
        m1Failed = true;
        if (window.AsilMetrics) AsilMetrics.error('m1_failed');
        toast('M1 sesi açılamadı; telefonun sesi kullanılıyor');
        turnEndAt = startedAt;
        return speakAndroid(t);
      }
    })();
  }
  function speakAndroid(t) {
    return new Promise(function (res) {
      var finished = false;
      var done = function () {
        if (finished) return; finished = true;
        window.removeEventListener('asil:tts-end', onEnd); window.removeEventListener('asil:tts-start', onStart);
        clearTimeout(guard); speaking = null; setCat('idle'); res();
      };
      var onEnd = function () { done(); };
      var onStart = function () { if (turnEndAt && window.AsilMetrics) AsilMetrics.latency(Date.now() - turnEndAt); turnEndAt = 0; };
      // Güvenlik süresi yalnızca TTS hiç 'bitti' demezse devreye girer; uzun cevapta konuşmayı KESMEZ
      // (Türkçe TTS ≈ 13-15 karakter/sn; payla birlikte karakter başına 150 ms, en az 20 sn, en fazla 4 dk)
      var guard = setTimeout(done, Math.max(20000, Math.min(240000, 3000 + t.length * 150)));
      speaking = { stop: function () { stopSpeaking(); done(); } };
      setCat('speak');
      if (native) { window.addEventListener('asil:tts-end', onEnd); window.addEventListener('asil:tts-start', onStart); N.speak(t, 1, 0.95); }
      else if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
        var u = new SpeechSynthesisUtterance(t); u.lang = 'tr-TR'; u.onstart = onStart; u.onend = done; u.onerror = done; speechSynthesis.speak(u);
      } else done();
    });
  }
  function stopSpeaking() { try { if (native) N.stopSpeaking(); else if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} }

  /**
   * Bir konuşma turu dinler (sürekli tanıma). Son etkinlikten sonra uyarlanabilir süre (silenceFor) dolunca
   * tur kapanır. Aynı anda tek oturum; eski oturumdan gelen olaylar nesil (gen) numarasıyla yok sayılır.
   */
  var turnGen = 0, currentRec = null;
  function listenTurn(onPartial) {
    return new Promise(function (res) {
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { res({ error: 'unsupported' }); return; }
      stopListening();
      var gen = ++turnGen, r = new SR(), finals = '', partial = '', last = Date.now(), heard = false, err = null, closing = false, timer = null;
      r.lang = 'tr-TR'; r.interimResults = true; r.continuous = true;
      var text = function () { return (finals + ' ' + partial).replace(/\s+/g, ' ').trim(); };
      var close = function () { if (closing) return; closing = true; clearTimeout(timer); clearTimeout(idle); turnEndAt = last; try { r.abort(); } catch (e) {} };
      var arm = function () {
        clearTimeout(timer);
        var t = text(); if (!t) return;
        timer = setTimeout(close, Math.max(0, gateFor(t) - (Date.now() - last)));
      };
      r.onresult = function (e) {
        if (gen !== turnGen || closing) return;
        var f = '', p = '';
        for (var i = 0; i < e.results.length; i++) { if (e.results[i].isFinal) f += ' ' + e.results[i][0].transcript; else p += ' ' + e.results[i][0].transcript; }
        finals = f.trim(); partial = p.trim(); last = Date.now(); heard = true;
        if (onPartial) onPartial(text());
        arm();
      };
      r.onspeechstart = function () { if (gen === turnGen) { last = Date.now(); clearTimeout(timer); } };
      r.onerror = function (e) { if (gen === turnGen) err = e.error; };
      r.onend = function () {
        clearTimeout(timer); clearTimeout(idle);
        if (currentRec === r) currentRec = null;
        res({ text: gen === turnGen ? text() : '', error: heard ? null : err, stale: gen !== turnGen });
      };
      var idle = setTimeout(function () { if (!heard) close(); }, 9000);
      currentRec = r;
      try { r.start(); } catch (e) { currentRec = null; res({ error: 'start' }); }
    });
  }
  function stopListening() { turnGen++; try { currentRec && currentRec.abort(); } catch (e) {} currentRec = null; }

  // Yazdırma (mikrofon tuşu): konuşulanı kutuya yazar
  async function dictate() {
    var btn = $('micBtn');
    if (btn.classList.contains('on')) { stopListening(); return; }
    btn.classList.add('on');
    var before = $('input').value.trim();
    var r = await listenTurn(function (p) { $('input').value = (before ? before + ' ' : '') + p; grow(); });
    btn.classList.remove('on');
    if (r.text) { $('input').value = (before ? before + ' ' : '') + r.text; grow(); }
    else asrError(r.error);
  }

  function asrError(code) {
    if (!code) return;
    if (window.AsilMetrics) AsilMetrics.error(code);
    if (code === 'not-allowed') toast('Mikrofon izni gerekli');
    else if (code === 'offline-unavailable' || code === 'language-unavailable') toast('Bu telefonda cihaz içi Türkçe ses tanıma yok; yazarak sorabilirsin');
  }

  // Ses tanımanın nerede yapıldığı (gizlilik göstergesi)
  var asrMode = 'none';
  function paintAsr() {
    var el = $('vasr'); if (!el) return;
    if (asrMode === 'device') { el.textContent = 'Ses tanıma: telefonda'; el.classList.remove('warn'); }
    else if (asrMode === 'system') { el.textContent = 'Ses tanıma: Google (çevrimdışı Türkçe paketi yoksa internet kullanır)'; el.classList.add('warn'); }
    else el.textContent = '';
  }
  P.on('asil:speech-mode', function (m) { asrMode = m || 'none'; paintAsr(); if (window.AsilMetrics) AsilMetrics.asr(asrMode); });

  // Sesli mod (ChatGPT'deki ses modu gibi)
  /** Aşil kartındaki ses halkası: hazir | dinliyor | dusunuyor | konusuyor */
  function setCat(pose) {
    var d = pose === 'speak' ? 'konusuyor' : pose === 'think' ? 'dusunuyor' : state.voice ? 'dinliyor' : 'hazir';
    var el = $('vring'); if (el && el.dataset.sesDurumu !== d) el.dataset.sesDurumu = d;
    var et = { dinliyor: 'Dinliyor', dusunuyor: 'Hazırlıyor', konusuyor: 'Konuşuyor' }[d] || '';
    var sa = $('sesAsama'); if (sa && sa.textContent !== et) sa.textContent = et;
    var img = $('vcat'); if (img) img.setAttribute('src', CAT + (pose === 'speak' ? 'speak.webp' : pose === 'think' ? 'think.webp' : 'idle.webp'));
  }
  async function voiceMode() {
    if (state.voice) return;
    if (!(window.SpeechRecognition || window.webkitSpeechRecognition)) { toast('Bu cihazda ses tanıma yok'); return; }
    state.voice = true; $('voice').hidden = false; paintAsr();
    // ChatGPT ses modu gibi: kullanıcı "Bitir"e basana kadar açık kalır; yalnızca 1 dk hiç konuşma olmazsa kapanır
    var SILENCE_CLOSE_MS = 60000, quietSince = Date.now(), carry = null;
    while (state.voice) {
      var r;
      if (carry) { r = { text: carry }; carry = null; }   // Aşil konuşurken araya girilen cümle
      else {
        $('vstate').textContent = Date.now() - quietSince > 12000 ? 'Dinliyorum… (bitirmek için Bitir)' : 'Dinliyorum…';
        $('vtext').textContent = ''; $('vring').classList.add('listen'); setCat('idle');
        r = await listenTurn(function (p) { $('vtext').textContent = p; });
        $('vring').classList.remove('listen');
      }
      if (!state.voice || r.stale) break;
      if (!r.text) {
        if (r.error === 'not-allowed' || r.error === 'offline-unavailable' || r.error === 'language-unavailable') { asrError(r.error); break; }
        if (Date.now() - quietSince > SILENCE_CLOSE_MS) { toast('Sesli mod kapandı (1 dakika sessizlik)'); break; }
        if (r.error && r.error !== 'no-speech') await new Promise(function (ok) { setTimeout(ok, 800); });   // hata döngüsünü yavaşlat
        continue;
      }
      $('vtext').textContent = r.text; $('vstate').textContent = 'Düşünüyor…'; setCat('think');
      var bye = window.AsilRouter.isBye(r.text);   // "konuşmayı bitir", "kapat", "görüşürüz", "bu kadar" …
      $('vstate').textContent = bargeOn() ? 'Konuşuyor · araya girebilirsin' : 'Konuşuyor · halkaya dokun, susar';
      var hp = handle(r.text, true);
      if (bargeOn() && !bye) { var got = await bargeDuring(hp); if (got) carry = got; }
      else await hp;
      quietSince = Date.now();
      if (bye) break;
    }
    endVoice();
  }
  // ---- Otomatik araya girme (deneysel, Ayarlar'dan açılır): Aşil konuşurken mikrofon da dinler;
  // kullanıcı Aşil'in kendi sözü olmayan en az 2 kelime söylerse ses susar ve o cümle yeni tur olur.
  function bargeOn() { try { return localStorage.getItem('asil.chat.barge') === '1'; } catch (e) { return false; } }
  var spokenNow = '';   // şu an okunan metin (yankı ayıklama için)
  function foldW(t) { return String(t || '').toLocaleLowerCase('tr-TR').replace(/[^a-zçğıöşü0-9\s]/g, ' ').split(/\s+/).filter(function (w) { return w.length > 1; }); }
  /** Mikrofonun duyduğu, Aşil'in kendi sesinin yankısı mı? (kelimelerin çoğu okunan metinde geçiyorsa evet) */
  function isEcho(heard) {
    var h = foldW(heard), s = foldW(spokenNow); if (!h.length) return true; if (!s.length) return false;
    var hit = h.filter(function (w) { return s.some(function (x) { return x === w || x.indexOf(w) === 0 && w.length >= 4; }); }).length;
    return hit / h.length >= 0.6;
  }
  async function bargeDuring(hp) {
    var done = false; hp.then(function () { done = true; });
    spokenNow = '';
    var wait = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
    while (!done && state.voice) {
      if (!speaking) { await Promise.race([hp, wait(150)]); continue; }   // ses başlayana kadar bekle
      await wait(400);                                                    // kendi cümlemizin kuyruğunu duymamak için
      if (done || !speaking) continue;
      var cut = false;
      var r = await Promise.race([
        listenTurn(function (p) {
          if (cut || foldW(p).length < 2 || isEcho(p)) return;
          cut = true;
          if (activeQ) activeQ.stop(); else if (speaking) speaking.stop();
          $('vstate').textContent = 'Dinliyorum…'; $('vtext').textContent = p; $('vring').classList.add('listen');
        }),
        hp.then(function () { return cut ? new Promise(function () {}) : 'done'; })   // kesilmediyse konuşma bitince dinlemeyi bırak
      ]);
      if (r === 'done') { stopListening(); break; }
      $('vring').classList.remove('listen');
      if (cut && r && r.text && !isEcho(r.text)) { await hp; return r.text; }
    }
    await hp;
    return null;
  }

  function endVoice() {
    state.voice = false; stopListening(); if (activeQ) activeQ.stop(); if (speaking) speaking.stop(); else stopSpeaking();
    $('voice').hidden = true; setCat('idle');
    if (window.AsilM1) window.AsilM1.close();   // büyük modeli bellekten bırak
    if (native) N.resumeWake();
  }
  // Araya girme (ilk aşama): Aşil konuşurken ona dokununca susar ve hemen dinlemeye döner
  $('vring').addEventListener('click', function () {
    if (activeQ) activeQ.stop(); else if (speaking) speaking.stop();
    else if (!state.voice) voiceMode();   // boştayken halkaya dokunmak sesli modu açar
  });
  $('voiceCut').addEventListener('click', function () { if (window.AsilMetrics) AsilMetrics.cut(); toast('Not edildi: erken kesme'); });
  // Mikrofon seviyesi → dinleme küresi (ChatGPT ses modu gibi sesle büyür). Ani sıçramayı yumuşatır.
  var genlikYumusak = 0;
  P.on('asil:rms', function (db) {
    if (!state.voice) return;
    var hedef = Math.max(0, Math.min(10, (+db || 0) + 1)) / 11;
    genlikYumusak += (hedef - genlikYumusak) * (hedef > genlikYumusak ? 0.6 : 0.25);
    $('vring').style.setProperty('--genlik', genlikYumusak.toFixed(3));
  });

  // ------------------------------------------------------------ kart eylemleri
  function doAct(act) {
    var i = act.indexOf(':'), k = i < 0 ? act : act.slice(0, i), v = i < 0 ? '' : act.slice(i + 1);
    if (k.indexOf('|') > 0) { v = k.slice(k.indexOf('|') + 1); k = k.slice(0, k.indexOf('|')); }
    if (k === 'call' && native) return N.call(v);
    if (k === 'wa' && native) return N.whatsapp(v, '');
    if (k === 'copy') return copy(v);
    if (k === 'unlock') { if (native && N.unlock) N.unlock(); return; }
    if (k === 'perm' && v === 'callLog') { if (native && N.requestCallLogPermission) N.requestCallLogPermission(); return; }
    if (k === 'perm' && v === 'sms') { if (native && N.requestSmsPermission) N.requestSmsPermission(); return; }
    if (k === 'ayar') { if (native && N.openSystemSettings) N.openSystemSettings(v); return; }
    if (k === 'perm' && v === 'takvim') { if (native && N.requestCalendarPermission) N.requestCalendarPermission(); return; }
    if (k === 'calOpen' && native && N.calendarOpen) { N.calendarOpen(+v); return; }
    if (k === 'perm' && v === 'arkaKonum') { if (native && N.requestBackgroundLocation) N.requestBackgroundLocation(); return; }
    if (k === 'perm' && v === 'bildirim') { if (native && N.openNotificationAccess) N.openNotificationAccess(); return; }
    if (k === 'allowCloud') {
      try { localStorage.setItem('asil.chat.cloud', '1'); } catch (e) {}
      toast('İzin verildi');
      if (v) { dropConsent(v); handle(v); }
      return;
    }
    if (k === 'say') return handle(v);
    if (k === 'motor' && window.AsilMotor) {
      var p2 = v.split('|');
      return AsilMotor.onayla(p2[0], p2[1] === '1').then(function (y) { sayReply(motorCevap(y)); }, function () { toast('İşlem yapılamadı'); });
    }
    if (k === 'motorYetenek' && window.AsilMotor && motorYetenek[v]) return AsilMotor.yetenekEylemi(motorYetenek[v]);
    if (k === 'remCancel' && native && N.cancelReminder) {
      var ok = /^k/.test(v) && N.cancelPlaceReminder ? N.cancelPlaceReminder(v) : N.cancelReminder(v);   // "k…" = konum hatırlatması
      var m = { role: 'asil', text: personalize(ok ? 'Hatırlatmayı iptal ettim{ A}.' : 'Bu hatırlatma artık yok{ A}; zamanı geçmiş ya da iptal edilmiş olabilir.'), src: 'phone' };
      push(m); save(); if (state.voice) speak(m.text); return;
    }
    if (k === 'app' && native) return N.openApp(v);
    if (k === 'route' && native) return N.route(v);
    if (k === 'music' && native) return N.music(v);
  }
  /** İzin kartını ve onu tetikleyen kullanıcı mesajını kaldırır; mesaj izinle yeniden gönderilir (çift balon olmaz). */
  function dropConsent(text) {
    var ms = state.cur ? state.cur.messages : [];
    for (var i = ms.length - 1; i > 0; i--) {
      var m = ms[i];
      if (m.card && m.card.action === 'allowCloud' && m.card.retry === text && ms[i - 1].role === 'user') {
        [ms[i - 1].id, m.id].forEach(function (id) { var el = thread.querySelector('.msg[data-id="' + id + '"]'); if (el) el.remove(); });
        ms.splice(i - 1, 2);
        break;
      }
    }
  }
  function copy(t) {
    var ok = function () { toast('Kopyalandı'); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, fallback); else fallback();
    function fallback() { var a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); ok(); } catch (e) {} a.remove(); }
  }
  function share(t) {
    if (native && N.share) N.share(t);
    else if (navigator.share) navigator.share({ text: t }).catch(function () {});
    else copy(t);
  }
  function msgText(id) {
    var m = state.cur && state.cur.messages.find(function (x) { return x.id === id; });
    if (!m) return '';
    var t = m.text;
    if (m.card) {
      var c = m.card;
      if (c.stats) t += '\n' + c.stats.map(function (s) { return s.label + ': ' + s.value; }).join(' · ');
      if (c.rows) t += '\n' + c.rows.map(function (r) { return '- ' + r.left + (r.right ? ': ' + r.right : ''); }).join('\n');
    }
    return t;
  }

  // ------------------------------------------------------------ çekmece ve ayarlar
  function openDrawer() { paintKayit(); renderList(); $('drawer').classList.add('open'); $('scrim').hidden = false; }
  function closeDrawer() { $('drawer').classList.remove('open'); $('scrim').hidden = true; }

  function openSettings(hedef) {
    closeDrawer();
    hedef = typeof hedef === 'string' ? hedef : '';
    var assistant = native && N.isAssistant ? N.isAssistant() : false;
    var wake = native && N.wakeEnabled ? N.wakeEnabled() : false;
    var overlay = native && N.canOpenFromBackground ? N.canOpenFromBackground() : false;
    var voices = native ? parse(N.voices() || '[]') : [];
    var h = '';
    h += '<div class="sgroup">Asistan</div>';
    h += '<div class="srow"><div class="l">Güç tuşuyla aç<small>' + (assistant ? 'Açık: güç tuşuna uzun bas → Aşil' : 'Dijital asistan olarak Aşil\'i seç') + '</small></div>' +
      '<button class="sbtn" data-set="assistant">' + (assistant ? 'Ayarlar' : 'Ayarla') + '</button></div>';
    if (!assistant) h += '<ol class="steps"><li>Açılan ekranda <b>Dijital asistan uygulaması</b> → <b>Aşil</b>.</li><li>Ayarlar → Ek ayarlar → Hareket kısayolları → <b>Dijital asistanı başlat</b> → Güç tuşu.</li></ol>';
    if (native && N.addTile) h += '<div class="srow"><div class="l">Hızlı ayarlar kutucuğu<small>Bildirim panelinden tek dokunuşla sesli Aşil</small></div><button class="sbtn" data-set="tile">Ekle</button></div>';
    h += '<div class="srow"><div class="l">“Hey Aşil”<small>Arka planda dinler, telefon içinde çalışır</small></div><button class="sw' + (wake ? ' on' : '') + '" data-set="wake" aria-label="Hey Aşil"></button></div>';
    h += '<div class="srow"><div class="l">Arka plandan açılma<small>' + (overlay ? 'İzin verildi' : '"Hey Aşil" deyince ekranı açabilmesi için') + '</small></div>' +
      (overlay ? '' : '<button class="sbtn" data-set="overlay">İzin ver</button>') + '</div>';
    var asr = native && N.asrInfo ? parse(N.asrInfo()) : {};
    h += '<div class="sgroup">Ses</div>';
    h += '<div class="srow"><div class="l">Sadece cihazda ses tanı<small>' + (asr.onDeviceAvailable ? 'Bu telefonda cihaz içi tanıma var' : 'Cihaz içi tanıma bulunamadı; açarsan sesli giriş kapanır, yazarak sorarsın') + '</small></div>' +
      '<button class="sw' + (asr.strict ? ' on' : '') + '" data-set="asrStrict" aria-label="Sadece cihazda ses tanı"></button></div>';
    if (native && !asr.onDeviceAvailable) h += '<ol class="steps"><li>Sesin internete gitmemesi için: <b>Google</b> uygulaması → profil resmi → <b>Ayarlar</b> → <b>Ses</b> (veya Google Asistan → Diller) → <b>Çevrimdışı konuşma tanıma</b> → <b>Türkçe</b>\'yi indir.</li><li>Aşil zaten "önce çevrimdışı" ister; paket inince Google sesi telefonda tanır.</li></ol>';
    h += '<div class="srow"><div class="l">Araya girme (deneysel)<small>Aşil konuşurken sen konuşmaya başlarsan susar ve seni dinler. Hoparlörde yankı yaparsa kapat.</small></div>' +
      '<button class="sw' + (bargeOn() ? ' on' : '') + '" data-set="barge" aria-label="Araya girme"></button></div>';
    var vp = voicePref();
    h += '<div class="srow"><div class="l">Aşil\'in sesi<small>M1: erkek ses (kurulu değilse telefonun sesi kullanılır)</small></div><select data-set="voice">' +
      '<option value="m1"' + (vp === 'm1' ? ' selected' : '') + '>M1 · erkek ses</option>' +
      voices.map(function (v) { return '<option value="' + esc(v.name) + '"' + (vp !== 'm1' && v.selected ? ' selected' : '') + '>Telefon · ' + esc(v.name.replace(/^tr-tr-x-/, '').replace(/-(local|network)$/, '')) + (v.network ? ' (internet)' : '') + '</option>'; }).join('') +
      '</select></div>';
    h += '<div class="sgroup">Gizlilik</div>';
    h += '<div class="srow"><div class="l">Bulut yapay zekâ<small>Sadece genel sohbet Groq\'a gider; rehber, mesaj ve dosyalar gitmez</small></div><button class="sw' + (cloudAllowed() ? ' on' : '') + '" data-set="cloud" aria-label="Bulut yapay zekâ"></button></div>';
    if (native) h += '<div class="srow"><div class="l">Aşil parolası<small>Telefonda kayıtlı; değiştiyse sil, bir sonraki sohbette sorar</small></div><button class="sbtn" data-set="forget">Sil</button></div>';
    h += '<div class="srow"><div class="l">Sohbet geçmişi<small>' + state.chats.length + ' sohbet bu telefonda kayıtlı</small></div><button class="sbtn danger" data-set="wipe">Hepsini sil</button></div>';
    if (window.AsilMetrics) {
      var ms = AsilMetrics.summary();
      h += '<div class="sgroup">Ölçüm (cihaz testi)</div>';
      h += '<div class="mgrid"><div><small>Tur</small><b>' + ms.turns + '</b></div><div><small>Yerel çözülme</small><b>' + (ms.localRate == null ? '–' : '%' + ms.localRate) + '</b></div>' +
        '<div><small>Cümle sonu → ses p50 / p95</small><b>' + (ms.p50 == null ? '–' : (ms.p50 / 1000).toFixed(1) + ' / ' + (ms.p95 / 1000).toFixed(1) + ' sn') + '</b></div>' +
        '<div><small>Erken kesme</small><b>' + ms.cuts + (ms.cutRate == null ? '' : ' (%' + ms.cutRate + ')') + '</b></div></div>';
      h += '<div class="srow"><div class="l">Raporu kopyala<small>Yalnızca sayılar; konuşma metni yok</small></div><button class="sbtn" data-set="mcopy">Kopyala</button><button class="sbtn" data-set="mreset">Sıfırla</button></div>';
    }
    h += '<div id="izinMerkezi">' + (state.locked ? '<div class="sgroup">İzin Merkezi ve kayıtlı bilgiler</div><p class="hint">Görmek için telefonun kilidini aç.</p>' : '<p class="hint">İzin Merkezi yükleniyor…</p>') + '</div>';
    h += '<p class="hint" style="margin-top:14px">Eon Aşil ' + (native ? esc(N.version()) : 'web') + '</p>';
    $('sheetBody').innerHTML = h; $('sheet').hidden = false;
    if (!hedef) $('sheetBody').scrollTop = 0;
    if (!state.locked && window.AsilMotor) AsilMotor.izinMerkeziCiz($('izinMerkezi'), { tazele: true, hedef: hedef });
  }

  function onSetting(el) {
    var k = el.dataset.set;
    if (k === 'assistant') { if (native && N.assistantSettings) N.assistantSettings(); return; }
    if (k === 'wake') { var on = !el.classList.contains('on'); el.classList.toggle('on', on); if (native) N.setWakeEnabled(on); return; }
    if (k === 'overlay') { if (native) N.requestOpenFromBackground(); return; }
    if (k === 'cloud') { var c = !el.classList.contains('on'); el.classList.toggle('on', c); try { localStorage.setItem('asil.chat.cloud', c ? '1' : '0'); } catch (e) {} return; }
    if (k === 'barge') { var bg = !el.classList.contains('on'); el.classList.toggle('on', bg); try { localStorage.setItem('asil.chat.barge', bg ? '1' : '0'); } catch (e) {} return; }
    if (k === 'tile') {
      if (!N.addTile()) toast('Bildirim panelini aşağı çek → kalem simgesi → "Aşil" kutucuğunu sürükle');
      return;
    }
    if (k === 'asrStrict') { var st = !el.classList.contains('on'); el.classList.toggle('on', st); if (native && N.setAsrStrict) N.setAsrStrict(st); return; }
    if (k === 'mcopy') { var info = native && N.asrInfo ? parse(N.asrInfo()) : {}; copy(AsilMetrics.report({ apk: native ? N.version() : 'web', asr: (info.onDeviceAvailable ? 'cihaz içi var' : 'cihaz içi yok') + (info.strict ? ', sadece cihazda' : '') })); return; }
    if (k === 'mreset') { AsilMetrics.reset(); openSettings(); toast('Ölçüm sıfırlandı'); return; }
    if (k === 'forget') { if (native) N.forgetAuth(); toast('Parola silindi'); return; }
    if (k === 'wipe') {
      if (el.dataset.armed) { DB.clear(); state.chats = []; newChat(); $('sheet').hidden = true; toast('Sohbetler silindi'); }
      else { el.dataset.armed = '1'; el.textContent = 'Emin misin?'; setTimeout(function () { delete el.dataset.armed; el.textContent = 'Hepsini sil'; }, 3000); }
    }
  }

  // ------------------------------------------------------------ kilit
  function applyLock() {
    var was = state.locked;
    state.locked = isLocked();
    $('lockbar').hidden = !state.locked;
    if (state.locked && !was) {
      // Kilitliyken eski sohbetler (kişisel bilgi içerebilir) gösterilmez
      state.cur = null; newChat();
    }
    if (!state.locked && was) renderList();
    setSub();
  }

  // ------------------------------------------------------------ olaylar
  var input = $('input'), box = document.querySelector('.box');
  function grow() {
    input.style.height = 'auto'; input.style.height = Math.min(140, input.scrollHeight) + 'px';
    box.classList.toggle('has', !!input.value.trim());
  }
  input.addEventListener('input', grow);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  });
  function send() {
    var t = input.value.trim();
    if (!t) { input.focus(); return; }
    input.value = ''; grow(); handle(t);
  }
  $('sendBtn').addEventListener('click', send);
  $('micBtn').addEventListener('click', dictate);
  // Koyu mikrofon düğmesi: dokun → sesli mod (aç/kapat); basılı tut → söylediğini kutuya yazdır
  (function () {
    var vb = $('voiceBtn'), timer = 0, long = false;
    vb.addEventListener('pointerdown', function () { long = false; clearTimeout(timer); timer = setTimeout(function () { long = true; if (!state.voice) dictate(); }, 450); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (n) { vb.addEventListener(n, function () { clearTimeout(timer); }); });
    vb.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    vb.addEventListener('click', function () {
      if (long) { long = false; return; }
      if ($('micBtn').classList.contains('on')) { dictate(); return; }   // yazdırma açıksa durdur
      if (state.voice) endVoice(); else voiceMode();
    });
  })();
  $('topSettings').addEventListener('click', openSettings);
  $('openMemory').addEventListener('click', function () { openSettings('hafiza'); });
  $('drawerClose').addEventListener('click', closeDrawer);
  $('kayitAnahtari').addEventListener('click', function () {
    var acik = kayitAcik();
    try { localStorage.setItem(KAYIT_KEY, acik ? 'kapali' : 'acik'); } catch (e) {}
    paintKayit();
    if (!acik) save();   // yeniden açılınca açık sohbet hemen kaydedilir
    toast(acik ? 'Sohbet kaydı kapandı' : 'Sohbet kaydı açıldı');
  });
  // Ses animasyonu: Halka / Yörünge (seçim telefonda hatırlanır)
  (function () {
    var sec = $('animasyonSec'), ring = $('vring'), KEY = 'asil.ses-animasyonu.v1';
    if (!sec || !ring) return;
    var OK = ['halka', 'yorunge', 'chatgpt'];
    var v = 'chatgpt'; try { v = localStorage.getItem(KEY) || 'chatgpt'; } catch (e) {}
    if (OK.indexOf(v) < 0) v = 'chatgpt';
    sec.value = v; ring.dataset.animasyon = v;
    sec.addEventListener('change', function () {
      var x = OK.indexOf(sec.value) < 0 ? 'chatgpt' : sec.value;
      ring.dataset.animasyon = x;
      try { localStorage.setItem(KEY, x); } catch (e) {}
    });
  })();
  $('menuBtn').addEventListener('click', openDrawer);
  $('scrim').addEventListener('click', closeDrawer);
  $('newBtn').addEventListener('click', newChat);
  $('drawerNew').addEventListener('click', newChat);
  $('search').addEventListener('input', renderList);
  $('openSettings').addEventListener('click', openSettings);
  $('sheetClose').addEventListener('click', function () { $('sheet').hidden = true; });
  $('sheet').addEventListener('click', function (e) { if (e.target.id === 'sheet') $('sheet').hidden = true; var s = e.target.closest('[data-set]'); if (s && s.tagName !== 'SELECT') onSetting(s); });
  $('sheet').addEventListener('change', function (e) {
    if (e.target.dataset.set !== 'voice') return;
    var v = e.target.value;
    try { localStorage.setItem('asil.chat.voice', v === 'm1' ? 'm1' : 'android'); } catch (x) {}
    if (v !== 'm1' && native) N.setVoice(v);
    m1Failed = false;
    speak('Sesim böyle olsun mu?');
  });
  $('unlockBtn').addEventListener('click', function () { doAct('unlock'); });
  $('voiceClose').addEventListener('click', endVoice);
  $('voiceStop').addEventListener('click', endVoice);

  $('chatList').addEventListener('click', function (e) {
    var d = e.target.closest('[data-del]');
    if (d) {
      e.stopPropagation();
      var id = d.dataset.del;
      state.chats = state.chats.filter(function (c) { return c.id !== id; }); DB.del(id);
      if (state.cur && state.cur.id === id) newChat(); else renderList();
      return;
    }
    var o = e.target.closest('[data-open]'); if (o) openChat(o.dataset.open);
  });
  thread.addEventListener('click', function (e) {
    var chip = e.target.closest('[data-say]'); if (chip) { handle(chip.dataset.say); return; }
    var a = e.target.closest('[data-act]'); if (a) { doAct(a.dataset.act); return; }
    var tool = e.target.closest('[data-tool]');
    if (tool) {
      var id = tool.closest('.msg').dataset.id, txt = msgText(id);
      if (tool.dataset.tool === 'copy') copy(txt);
      else if (tool.dataset.tool === 'speak') speak(txt);
      else share(txt);
    }
  });

  P.on('asil:tile', function (code) { toast(code === '2' ? 'Aşil kutucuğu eklendi' : code === '1' ? 'Kutucuk zaten ekli' : 'Kutucuk eklenmedi'); });
  P.on('asil:wake', function () { ready.then(function () { applyLock(); voiceMode(); }); });
  P.on('asil:assist', function () { ready.then(function () { applyLock(); voiceMode(); }); });
  P.on('asil:unlocked', function () { applyLock(); toast('Kilit açıldı'); });
  // Zamanlı mesaj bildirimine dokunuldu: komutu sohbete yaz (gönderim yine onaylı)
  P.on('asil:komut', function (d) { try { d = typeof d === 'string' ? JSON.parse(d) : d; } catch (e) {} var k = d && (d.komut || d); if (typeof k === 'string' && k) setTimeout(function () { handle(k); }, 400); });
  P.on('asil:perm', function (d) { try { d = typeof d === 'string' ? JSON.parse(d) : d; } catch (e) {} if (d && (d.izin === 'callLog' || d.izin === 'sms' || d.izin === 'takvim')) toast(d.ok ? 'İzin verildi; tekrar sorabilirsin' : 'İzin verilmedi');
    if (d && d.izin === 'arkaKonum') toast(d.ok ? 'Konum izni tamam; konum hatırlatmaların çalışacak' : 'Konum hatırlatması için "Her zaman izin ver" seçilmeli'); });
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) applyLock();
    else if (!state.voice && window.AsilM1) window.AsilM1.close();
  });

  // ------------------------------------------------------------ başlat
  var ready = DB.all().then(function (all) {
    state.chats = (all || []).filter(function (c) { return c && c.messages && c.messages.length; });
    state.locked = isLocked();
    $('lockbar').hidden = !state.locked;
    newChat(); setSub();
    if (/[?&]voice=1/.test(location.search)) setTimeout(voiceMode, 250);
  });

  window.AsilChat = { handle: handle, route: route, state: state, voiceMode: voiceMode, newChat: newChat, toast: toast };
})();
