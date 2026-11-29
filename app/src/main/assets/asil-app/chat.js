/*!
 * Aşil sohbet — ChatGPT benzeri arayüz.
 * Yönlendirme: telefon komutu → rehber → finans (telefonda) → yerel yardım → bulut yapay zekâ (Groq, sadece genel sohbet).
 * Sohbetler bu telefonda (IndexedDB) saklanır.
 */
(function () {
  'use strict';
  var N = window.AsilNative;
  var native = !!(N && N.isNative && N.isNative());
  var P = window.AsilPhone || { available: false, on: function (n, f) { window.addEventListener(n, function (e) { f(e.detail); }); } };
  var F = window.AsilFinanceLocal;
  var $ = function (id) { return document.getElementById(id); };
  var CAT = '/assets/asil/';

  var state = { chats: [], cur: null, busy: false, voice: false, locked: false, quotaUntil: 0 };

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
  /** "{ A}" yer tutucusu ve "Baba," hitabı → kullanıcının seçtiği hitap (Eon Finans ayarıyla aynı). */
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
  function save() {
    var c = state.cur; if (!c || !c.messages.length) return;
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
    ['Bu ay ne harcadım?', 'Finans · telefonda'],
    ['Yaklaşan ödemeler', 'Fatura ve vadeler'],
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

  var SRC = { phone: 'Telefon', finance: 'Finans · telefonda', contacts: 'Rehber · telefonda', cloud: 'Yapay zekâ', local: 'Aşil' };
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
    state.busy = true; setSub('Düşünüyor…');
    push({ role: 'user', text: text });
    var pending = push({ role: 'asil', text: '', pending: true });
    var r;
    try { r = await route(text); }
    catch (e) { console.error(e); r = { text: 'Bir şeyler ters gitti{ A}. Tekrar dener misin?', src: 'local' }; }
    r.text = personalize(r.text);
    // bekleyen balonu gerçek cevapla değiştir
    var idx = state.cur.messages.findIndex(function (m) { return m.pending; });
    var msg = { id: pending.dataset.id, role: 'asil', text: r.text, card: r.card || null, src: r.src || 'local', at: Date.now() };
    if (r.cloudPair) msg.q = text;
    if (idx >= 0) state.cur.messages[idx] = msg;
    pending.replaceWith(msgEl(msg)); scrollDown();
    state.busy = false; setSub(); save();
    if (r.run) {
      if (fromVoice || state.voice) speak(r.text).then(r.run);
      else setTimeout(r.run, 900);
    } else if (fromVoice || state.voice) {
      return speak(r.text);
    }
    return null;
  }

  function lockReply(what) {
    return { text: what + ' bilgisi için önce telefonun kilidini açman gerekiyor{ A}.', src: 'local',
      card: { type: 'action', title: 'Kilit', button: 'Kilidi aç', action: 'unlock' } };
  }

  function contactQuery(text) {
    var t = text.toLocaleLowerCase('tr-TR');
    var m = t.match(/^(.+?)['’]?(?:n[ıiuü]n|[ıiuü]n|y[ıiuü]n)\s+(?:telefon\s+)?(?:numaras[ıi]|telefonu|numaras[ıi] ne|telefon numaras[ıi])\b/) ||
            t.match(/^(.+?)\s+numaras[ıi]n[ıi]\s+(?:ver|söyle|bul|göster)/);
    return m ? m[1].trim() : null;
  }

  async function route(text) {
    var locked = isLocked();
    var t = text.toLocaleLowerCase('tr-TR');

    // 1) Telefon komutu (arama, WhatsApp, uygulama, rota, müzik)
    if (native && P.parseCommand) {
      var cmd = P.parseCommand(text);
      var plan = cmd && P.prepare && P.prepare(cmd);
      if (plan) return { text: plan.say, src: 'phone', run: plan.run, card: plan.card };
    }

    // 2) Rehberden numara
    var who = contactQuery(text);
    if (who) {
      if (!native) return { text: 'Rehber sadece telefon uygulamasında açılır.', src: 'local' };
      if (locked) return lockReply('Rehber');
      var c = P.findContact ? P.findContact(who) : parse(N.findContact(who));
      if (!c.ok) return { text: 'Rehberde ' + who + ' diye birini bulamadım{ A}.', src: 'contacts' };
      return { text: c.name + ': ' + c.number, src: 'contacts',
        card: { type: 'person', name: c.name, number: c.number,
          actions: [{ label: 'Ara', act: 'call:' + c.number }, { label: 'WhatsApp', act: 'wa:' + c.number }, { label: 'Kopyala', act: 'copy:' + c.number }] } };
    }

    // 3) Finans (telefondaki kayıtlardan)
    var fa = F && F.answer(text);
    if (fa) {
      if (locked) return lockReply('Finans');
      if (fa.card && fa.card.type === 'action' && fa.card.action === 'openFinance') fa.card.actions = [{ label: fa.card.button, act: 'openFinance' }];
      return { text: fa.text, card: fa.card, src: 'finance' };
    }

    // 4) Kısa nezaket cümleleri (kotayı harcamasın)
    if (/^(teşekkür(ler| ederim)?|sağ ?ol(un)?|eyvallah|çok sağ ?ol)[.! ]*$/.test(t)) return { text: 'Rica ederim{ A}.', src: 'local' };
    if (/^(merhaba|selam|selamün aleyküm|günaydın|iyi akşamlar|hey aşil|aşil)[.!, ]*$/.test(t)) return { text: 'Merhaba{ A}! Ne yapalım?', src: 'local' };

    // 4b) Yerel yardım
    if (/neler yapabilirsin|ne yapabilirsin|ne işe yarıyorsun|nasıl kullan/.test(t)) {
      return { src: 'local', text: 'Şunları yapabilirim{ A}:\n- Finans: "Bu ay ne harcadım?", "Yaklaşan ödemeler", "Geçen ay elektrik"\n' +
        '- Telefon: "Annemi ara", "WhatsApp\'tan Ahmet\'e geliyorum yaz", "Instagram\'ı aç"\n- Yol ve müzik: "Gara rota ayarla", "Tarkan çal"\n' +
        '- Rehber: "Ahmet\'in numarası ne?"\n- Genel sohbet ve sorular (yapay zekâ ile)\nTelefon ve finans bilgilerin telefonda kalır.' };
    }

    // 5) Bulut yapay zekâ (yalnızca genel sohbet)
    return cloud(text);
  }

  // Ses tanımanın kopardığı parçalar kotayı harcamasın (Eon Finans v23.8 ile aynı kural)
  var FRAG_START = ['için', 'ile', 'gibi', 'kadar', 'diye', 'olarak', 've', 'veya', 'ki'];
  var FRAG_END = ['için', 've', 'ile', 'veya', 'diye', 'gibi', 'kadar', 'olarak', 'ama', 'fakat'];
  function fragment(text) {
    var w = String(text).toLocaleLowerCase('tr-TR').replace(/[^a-zçğıöşü0-9\s]/g, ' ').trim().split(/\s+/).filter(Boolean);
    if (w.length < 2 || w.length > 4) return false;
    return FRAG_START.indexOf(w[0]) >= 0 || FRAG_END.indexOf(w[w.length - 1]) >= 0;
  }
  function cloudAllowed() { try { return localStorage.getItem('asil.chat.cloud') === '1'; } catch (e) { return false; } }
  function cloudHistory() {
    var pairs = [];
    (state.cur ? state.cur.messages : []).forEach(function (m) {
      if (m.role === 'asil' && m.src === 'cloud' && m.q && m.text) pairs.push([m.q.slice(0, 300), m.text.slice(0, 900)]);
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

  async function cloud(text) {
    if (text.length > 300) return { text: 'Bu mesaj yapay zekâ için çok uzun{ A}. Biraz kısaltır mısın?', src: 'local' };
    if (window.ASILPrivacy && ASILPrivacy.isPrivate(text))
      return { text: 'Bu mesaj özel ya da finansal bilgi içeriyor olabilir; dış yapay zekâya göndermiyorum{ A}. Finans sorularını "bu ay ne harcadım" gibi sorarsan telefondaki kayıtlardan cevaplarım.', src: 'local' };
    if (fragment(text)) return { text: 'Cümlen yarım kaldı galiba{ A}. Tekrar söyler misin?', src: 'local' };
    if (!cloudAllowed())
      return { text: 'Genel sorular için bulut yapay zekâyı (Groq) kullanıyorum. Telefon, rehber ve finans bilgilerin gönderilmez; sadece bu soruyu ve önceki genel sohbeti gönderirim. İzin verir misin?',
        src: 'local', card: { type: 'action', title: 'Bulut sohbet izni', button: 'İzin ver ve gönder', action: 'allowCloud', retry: text } };
    if (state.quotaUntil > Date.now()) {
      return { text: 'Yapay zekâ kullanım sınırı ' + Math.ceil((state.quotaUntil - Date.now()) / 1000) + ' saniye sonra yenilenecek{ A}. Telefon ve finans işleri çalışmaya devam ediyor.', src: 'local' };
    }
    var ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 25000);
    try {
      var r = await fetch('/api/asil-chat', {
        method: 'POST', credentials: 'same-origin', cache: 'no-store', signal: ctl.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text, history: cloudHistory(), preferences: { length: 'normal', tone: 'normal', noAddress: true } })
      });
      if (r.status === 429) {
        var q = {}; try { q = await r.json(); } catch (e) {}
        var secs = Math.max(5, +q.retryAfterSeconds || 60);
        state.quotaUntil = Date.now() + secs * 1000;
        var daily = /^daily/.test(q.reason || '');
        var who = q.source === 'groq' ? 'Groq\'un kendi kullanım sınırı' : daily ? 'Günlük yapay zekâ sınırı' : 'Dakikalık yapay zekâ sınırı';
        var wait = daily ? (secs > 3600 ? 'yarın yenilenecek' : Math.ceil(secs / 60) + ' dakika sonra yenilenecek')
                         : 'yaklaşık ' + secs + ' saniye sonra yenilenecek';
        return { text: who + ' doldu{ A}; ' + wait + '. Telefon ve finans işleri çalışmaya devam ediyor.', src: 'local' };
      }
      if (r.status === 413) return { text: 'Bu mesaj sunucu için fazla uzun{ A}. Daha kısa yazar mısın?', src: 'local' };
      if (r.status === 502) return { text: 'Yapay zekâ boş ya da hatalı cevap verdi{ A}. Bir daha dener misin?', src: 'local' };
      if (r.status === 401) return { text: 'Yapay zekâ girişi yapılamadı{ A}. Ayarlar\'dan Aşil parolasını yeniden girebilirsin.', src: 'local' };
      if (r.status === 400) return { text: 'Bu mesajı dış yapay zekâya göndermedim; özel bilgi içeriyor olabilir{ A}.', src: 'local' };
      if (r.status === 403) return { text: 'Yapay zekâ sunucusu bu uygulamayı tanımadı. Uygulamadaki sunucu adresi Vercel\'deki adresle aynı olmalı.', src: 'local' };
      if (r.status === 503) return { text: 'Yapay zekâ bağlantısında geçici bir sorun var{ A}. Biraz sonra tekrar deneyelim.', src: 'local' };
      if (!r.ok) throw new Error('http ' + r.status);
      var p = await r.json();
      if (typeof p.reply !== 'string' || !p.reply.trim()) throw new Error('empty');
      return { text: p.reply.trim().slice(0, 900), src: 'cloud', cloudPair: true };
    } catch (e) {
      return { text: navigator.onLine === false ? 'İnternet yok{ A}. Telefon ve finans işleri çalışıyor; genel sohbet için internet gerekiyor.' : 'Yapay zekâya şu an ulaşamadım{ A}. Biraz sonra tekrar dener misin?', src: 'local' };
    } finally { clearTimeout(timer); }
  }

  function setSub(t) {
    $('sub').textContent = t || (state.locked ? 'Kilitli mod' : state.quotaUntil > Date.now() ? 'Yapay zekâ beklemede' : 'Telefon asistanın');
  }

  // ------------------------------------------------------------ ses
  function speak(text) {
    var t = plain(text).slice(0, 600);
    return new Promise(function (res) {
      var done = function () { window.removeEventListener('asil:tts-end', onEnd); clearTimeout(guard); setCat('idle'); res(); };
      var onEnd = function () { done(); };
      var guard = setTimeout(done, Math.min(30000, 2500 + t.length * 90));
      setCat('speak');
      if (native) { window.addEventListener('asil:tts-end', onEnd); N.speak(t, 1, 0.95); }
      else if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
        var u = new SpeechSynthesisUtterance(t); u.lang = 'tr-TR'; u.onend = done; u.onerror = done; speechSynthesis.speak(u);
      } else done();
    });
  }
  function stopSpeaking() { try { if (native) N.stopSpeaking(); else if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} }

  function listenOnce(onPartial) {
    return new Promise(function (res) {
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { res({ error: 'unsupported' }); return; }
      var r = new SR(), final = '', err = null;
      r.lang = 'tr-TR'; r.interimResults = true; r.continuous = false;
      r.onresult = function (e) {
        var part = '';
        for (var i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) final += e.results[i][0].transcript; else part += e.results[i][0].transcript;
        }
        if (onPartial) onPartial((final + ' ' + part).trim());
      };
      r.onerror = function (e) { err = e.error; };
      r.onend = function () { listenOnce.cur = null; res({ text: final.trim(), error: err }); };
      listenOnce.cur = r;
      try { r.start(); } catch (e) { res({ error: 'start' }); }
    });
  }
  function stopListening() { try { listenOnce.cur && listenOnce.cur.abort(); } catch (e) {} }

  // Yazdırma (mikrofon tuşu): konuşulanı kutuya yazar
  async function dictate() {
    var btn = $('micBtn');
    if (btn.classList.contains('on')) { stopListening(); return; }
    btn.classList.add('on');
    var before = $('input').value.trim();
    var r = await listenOnce(function (p) { $('input').value = (before ? before + ' ' : '') + p; grow(); });
    btn.classList.remove('on');
    if (r.text) { $('input').value = (before ? before + ' ' : '') + r.text; grow(); }
    else if (r.error === 'not-allowed') toast('Mikrofon izni gerekli');
  }

  // Sesli mod (ChatGPT'deki ses modu gibi)
  function setCat(pose) {
    var src = CAT + (pose === 'speak' ? 'speak.webp' : pose === 'think' ? 'think.webp' : 'idle.webp');
    var img = $('vcat'); if (img && img.getAttribute('src') !== src) img.setAttribute('src', src);
  }
  async function voiceMode() {
    if (state.voice) return;
    if (!(window.SpeechRecognition || window.webkitSpeechRecognition)) { toast('Bu cihazda ses tanıma yok'); return; }
    state.voice = true; $('voice').hidden = false;
    var misses = 0;
    while (state.voice) {
      $('vstate').textContent = 'Dinliyorum…'; $('vtext').textContent = ''; $('vring').classList.add('listen'); setCat('idle');
      var r = await listenOnce(function (p) { $('vtext').textContent = p; });
      $('vring').classList.remove('listen');
      if (!state.voice) break;
      if (!r.text) {
        if (r.error === 'not-allowed') { toast('Mikrofon izni gerekli'); break; }
        if (++misses >= 2) break;
        continue;
      }
      misses = 0;
      $('vtext').textContent = r.text; $('vstate').textContent = 'Düşünüyor…'; setCat('think');
      if (/^(tamam|teşekkürler|sağ ?ol|görüşürüz|kapat|bitir)\.?$/i.test(r.text.trim())) { await handle(r.text, true); break; }
      $('vstate').textContent = 'Konuşuyor…';
      await handle(r.text, true);
    }
    endVoice();
  }
  function endVoice() {
    state.voice = false; stopListening(); stopSpeaking();
    $('voice').hidden = true; setCat('idle');
    if (native) N.resumeWake();
  }
  P.on('asil:rms', function (db) {
    if (!state.voice) return;
    var s = 1 + Math.max(0, Math.min(10, +db || 0)) / 28;
    $('vring').style.transform = 'scale(' + s.toFixed(3) + ')';
  });

  // ------------------------------------------------------------ kart eylemleri
  function doAct(act) {
    var i = act.indexOf(':'), k = i < 0 ? act : act.slice(0, i), v = i < 0 ? '' : act.slice(i + 1);
    if (k.indexOf('|') > 0) { v = k.slice(k.indexOf('|') + 1); k = k.slice(0, k.indexOf('|')); }
    if (k === 'call' && native) return N.call(v);
    if (k === 'wa' && native) return N.whatsapp(v, '');
    if (k === 'copy') return copy(v);
    if (k === 'openFinance') { if (native && N.openFinance) N.openFinance(); else location.href = '/'; return; }
    if (k === 'unlock') { if (native && N.unlock) N.unlock(); return; }
    if (k === 'allowCloud') {
      try { localStorage.setItem('asil.chat.cloud', '1'); } catch (e) {}
      toast('İzin verildi');
      if (v) { dropConsent(v); handle(v); }
      return;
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
  function openDrawer() { renderList(); $('drawer').classList.add('open'); $('scrim').hidden = false; }
  function closeDrawer() { $('drawer').classList.remove('open'); $('scrim').hidden = true; }

  function openSettings() {
    closeDrawer();
    var assistant = native && N.isAssistant ? N.isAssistant() : false;
    var wake = native && N.wakeEnabled ? N.wakeEnabled() : false;
    var overlay = native && N.canOpenFromBackground ? N.canOpenFromBackground() : false;
    var voices = native ? parse(N.voices() || '[]') : [];
    var h = '';
    h += '<div class="sgroup">Asistan</div>';
    h += '<div class="srow"><div class="l">Güç tuşuyla aç<small>' + (assistant ? 'Açık: güç tuşuna uzun bas → Aşil' : 'Dijital asistan olarak Aşil\'i seç') + '</small></div>' +
      '<button class="sbtn" data-set="assistant">' + (assistant ? 'Ayarlar' : 'Ayarla') + '</button></div>';
    if (!assistant) h += '<ol class="steps"><li>Açılan ekranda <b>Dijital asistan uygulaması</b> → <b>Aşil</b>.</li><li>Ayarlar → Ek ayarlar → Hareket kısayolları → <b>Dijital asistanı başlat</b> → Güç tuşu.</li></ol>';
    h += '<div class="srow"><div class="l">“Hey Aşil”<small>Arka planda dinler, telefon içinde çalışır</small></div><button class="sw' + (wake ? ' on' : '') + '" data-set="wake" aria-label="Hey Aşil"></button></div>';
    h += '<div class="srow"><div class="l">Arka plandan açılma<small>' + (overlay ? 'İzin verildi' : '"Hey Aşil" deyince ekranı açabilmesi için') + '</small></div>' +
      (overlay ? '' : '<button class="sbtn" data-set="overlay">İzin ver</button>') + '</div>';
    h += '<div class="sgroup">Ses</div>';
    h += '<div class="srow"><div class="l">Aşil\'in sesi<small>Telefonun Türkçe sesleri</small></div><select data-set="voice">' +
      (voices.length ? voices.map(function (v) { return '<option value="' + esc(v.name) + '"' + (v.selected ? ' selected' : '') + '>' + esc(v.name.replace(/^tr-tr-x-/, '').replace(/-(local|network)$/, '')) + (v.network ? ' (internet)' : '') + '</option>'; }).join('') : '<option>Varsayılan</option>') +
      '</select></div>';
    h += '<div class="sgroup">Gizlilik</div>';
    h += '<div class="srow"><div class="l">Bulut yapay zekâ<small>Sadece genel sohbet Groq\'a gider; telefon ve finans bilgisi gitmez</small></div><button class="sw' + (cloudAllowed() ? ' on' : '') + '" data-set="cloud" aria-label="Bulut yapay zekâ"></button></div>';
    if (native) h += '<div class="srow"><div class="l">Aşil parolası<small>Telefonda kayıtlı; değiştiyse sil, bir sonraki sohbette sorar</small></div><button class="sbtn" data-set="forget">Sil</button></div>';
    h += '<div class="srow"><div class="l">Sohbet geçmişi<small>' + state.chats.length + ' sohbet bu telefonda kayıtlı</small></div><button class="sbtn danger" data-set="wipe">Hepsini sil</button></div>';
    h += '<p class="hint" style="margin-top:14px">Eon Aşil ' + (native ? esc(N.version()) : 'web') + '</p>';
    $('sheetBody').innerHTML = h; $('sheet').hidden = false;
  }

  function onSetting(el) {
    var k = el.dataset.set;
    if (k === 'assistant') { if (native && N.assistantSettings) N.assistantSettings(); return; }
    if (k === 'wake') { var on = !el.classList.contains('on'); el.classList.toggle('on', on); if (native) N.setWakeEnabled(on); return; }
    if (k === 'overlay') { if (native) N.requestOpenFromBackground(); return; }
    if (k === 'cloud') { var c = !el.classList.contains('on'); el.classList.toggle('on', c); try { localStorage.setItem('asil.chat.cloud', c ? '1' : '0'); } catch (e) {} return; }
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
      // Kilitliyken eski sohbetler (finans cevapları içerebilir) gösterilmez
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
    if (!t) { voiceMode(); return; }
    input.value = ''; grow(); handle(t);
  }
  $('sendBtn').addEventListener('click', send);
  $('micBtn').addEventListener('click', dictate);
  $('menuBtn').addEventListener('click', openDrawer);
  $('scrim').addEventListener('click', closeDrawer);
  $('newBtn').addEventListener('click', newChat);
  $('drawerNew').addEventListener('click', newChat);
  $('search').addEventListener('input', renderList);
  $('openFinance').addEventListener('click', function () { doAct('openFinance'); });
  $('openSettings').addEventListener('click', openSettings);
  $('sheetClose').addEventListener('click', function () { $('sheet').hidden = true; });
  $('sheet').addEventListener('click', function (e) { if (e.target.id === 'sheet') $('sheet').hidden = true; var s = e.target.closest('[data-set]'); if (s && s.tagName !== 'SELECT') onSetting(s); });
  $('sheet').addEventListener('change', function (e) { if (e.target.dataset.set === 'voice' && native) { N.setVoice(e.target.value); speak('Sesim böyle olsun mu?'); } });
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

  P.on('asil:wake', function () { ready.then(function () { applyLock(); voiceMode(); }); });
  P.on('asil:assist', function () { ready.then(function () { applyLock(); voiceMode(); }); });
  P.on('asil:unlocked', function () { applyLock(); toast('Kilit açıldı'); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) applyLock(); });

  // ------------------------------------------------------------ başlat
  var ready = DB.all().then(function (all) {
    state.chats = (all || []).filter(function (c) { return c && c.messages && c.messages.length; });
    state.locked = isLocked();
    $('lockbar').hidden = !state.locked;
    newChat(); setSub();
    if (/[?&]voice=1/.test(location.search)) setTimeout(voiceMode, 250);
  });

  window.AsilChat = { handle: handle, route: route, state: state, voiceMode: voiceMode, newChat: newChat };
})();
