process.env.TZ = 'Europe/Istanbul';   // telefonla aynı saat dilimi (GitHub sunucusu UTC)
// Testler için sahte Android köprüsü: rehber, çağrı geçmişi, mesaj arşivi, SMS kutusu.
import fs from 'node:fs';
import vm from 'node:vm';

const A = new URL('../../app/src/main/assets/', import.meta.url).pathname;
export const SIMDI = new Date(2026, 11, 2, 15, 0).getTime();
const REHBER = [['Ahmet Yılmaz', '05321112233'], ['Ahmet Kaya', '05334445566'], ['Mehmet Demir', '05425556677'], ['Annem', '05051112233'], ['Zeynep', '05301234567']];
const GECMIS = [
  { name: 'Mehmet Demir', number: '05425556677', time: SIMDI - 30 * 60e3, type: 'cevapsiz', duration: 0 },
  { name: null, number: '02223334455', time: SIMDI - 2 * 3600e3, type: 'gelen', duration: 60 },
  { name: 'Annem', number: '05051112233', time: SIMDI - 5 * 3600e3, type: 'giden', duration: 120 },
  { name: 'Zeynep', number: '05301234567', time: SIMDI - 26 * 3600e3, type: 'cevapsiz', duration: 0 },
];
const norm = (s) => s.toLocaleLowerCase('tr-TR').replace(/[çğıöşü]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[c]);
export function kur({ izin = true, kilit = false, erisim = true, mesajlar = null, okunmamis = null, sms = null, smsIzin = true, cevapOk = true, cevaplanabilir = [], konum = { lat: 39.7767, lon: 30.5206, acc: 12 }, etkinlikler = null, takvimIzin = true, hatirlatmalar = null, cihaz = {}, parlaklikIzin = true, dndIzin = true, erisilebilirlik = true, calan = null, kayitliYerler = [] } = {}) {
  const yapilan = [];
  const yerler = new Set(kayitliYerler);
  const N = {
    isNative: () => true, listen() {}, stopListening() {}, speak() {}, pauseWake() {},
    findContacts(q) {
      if (kilit) return JSON.stringify({ ok: false, locked: true });
      const n = norm(q); const list = [];
      for (const [name, number] of REHBER) {
        const a = norm(name); const s = a === n ? 4 : a.split(' ').includes(n) ? 3 : a.split(' ').some((w) => w.startsWith(n)) ? 2 : 0;
        if (s) list.push({ name, number, score: s });
      }
      list.sort((x, y) => y.score - x.score);
      return JSON.stringify({ ok: list.length > 0, list });
    },
    findContact(q) { const r = JSON.parse(N.findContacts(q)); return JSON.stringify(r.ok ? { ok: true, name: r.list[0].name, number: r.list[0].number } : r); },
    callLog(filter, limit, since, who) {
      if (kilit) return JSON.stringify({ ok: false, locked: true });
      if (!izin) return JSON.stringify({ ok: false, izin: false });
      const l = GECMIS.filter((x) => (filter === 'hepsi' || (filter === 'cevapsiz' ? ['cevapsiz', 'reddedilen'].includes(x.type) : filter === 'gelen' ? x.type !== 'giden' : x.type === 'giden'))
        && x.time > since && (!who || norm(x.name || '').includes(norm(who)))).slice(0, limit);
      return JSON.stringify({ ok: true, list: l });
    },
    messages(p) {
      if (kilit) return JSON.stringify({ ok: false, locked: true });
      if (!erisim) return JSON.stringify({ ok: true, erisim: false, list: [] });
      const o = JSON.parse(p);
      if (o.okunmamis) return JSON.stringify({ ok: true, erisim: true, bagli: true, list: (okunmamis || []).filter((x) => !o.kanal || x.kanal === o.kanal) });
      const l = (mesajlar || []).filter((x) => (!o.kanal || x.kanal === o.kanal) && (!o.kisi || norm(x.kisi + ' ' + x.sohbet).includes(norm(o.kisi))) && x.zaman > (o.since || 0))
        .sort((a, b) => b.zaman - a.zaman).slice(0, o.limit || 10);
      return JSON.stringify({ ok: true, erisim: true, list: l });
    },
    smsInbox(limit, since, who, q, unread) {
      if (kilit) return JSON.stringify({ ok: false, locked: true });
      if (!smsIzin) return JSON.stringify({ ok: false, izin: false });
      const l = (sms || []).filter((x) => x.zaman > since && (!who || norm(x.kisi).includes(norm(who))) && (!unread || x.okunmamis)).sort((a, b) => b.zaman - a.zaman).slice(0, limit);
      return JSON.stringify({ ok: true, list: l });
    },
    isLocked: () => kilit,
    deviceStatus: () => JSON.stringify({ ok: true, pil: 64, sarjda: false, dolu: false, kablosuz: false, sicaklik: 31, tasarruf: false,
      depoToplam: 256 * 1073741824, depoBos: 40.5 * 1073741824, ...cihaz }),
    setBrightness: (mod, d) => { yapilan.push(['parlaklik', mod, d]); return JSON.stringify(parlaklikIzin ? { ok: true, yuzde: mod === 'seviye' ? d : mod === 'en_yuksek' ? 100 : 70 } : { ok: false, izin: false }); },
    setDnd: (ac) => { yapilan.push(['dnd', ac]); return JSON.stringify(dndIzin ? { ok: true } : { ok: false, izin: false }); },
    addReminder: (at, text) => { yapilan.push(['addReminder', at, text]); return JSON.stringify({ ok: true, id: 'r1', at }); },
    mediaKey: (tus) => { yapilan.push(['medya', tus]); return '{"ok":true}'; },
    nowPlaying: () => JSON.stringify(calan ? { ok: true, caliyor: true, ...calan } : { ok: true, yok: true }),
    openCamera: (mod) => { yapilan.push(['kamera', mod]); return '{"ok":true}'; },
    globalAction: (ad) => { yapilan.push(['kisayol', ad]); return JSON.stringify(erisilebilirlik ? { ok: true } : { ok: false, erisim: false }); },
    openSystemSettings: (ad) => yapilan.push(['ayar', ad]),
    calendarEvents(since, until, q) {
      if (kilit) return JSON.stringify({ ok: false, locked: true });
      if (!takvimIzin) return JSON.stringify({ ok: false, izin: false });
      const qs = norm(q || '').split(' ').filter((w) => w.length >= 2);
      return JSON.stringify({ ok: true, list: (etkinlikler || []).filter((e) => e.bas >= since && e.bas < until && qs.every((w) => norm(e.baslik + ' ' + (e.yer || '')).includes(w))).sort((a, b) => a.bas - b.bas) });
    },
    calendarMove: (id, bas) => { yapilan.push(['calMove', id, bas]); return '{"ok":true}'; },
    calendarDelete: (id) => { yapilan.push(['calDelete', id]); return '{"ok":true}'; },
    listReminders: () => JSON.stringify(hatirlatmalar || []),
    showAlarms: () => { yapilan.push(['showAlarms']); return '{"ok":true}'; },
    dismissAlarm: (h, m) => { yapilan.push(['dismissAlarm', h, m]); return '{"ok":true}'; },
    replyMessage(p) { const o = JSON.parse(p); yapilan.push(['reply', o.sohbet, o.metin, o.kanal, o.anahtar]); return JSON.stringify(cevapOk ? { ok: true } : { ok: false, neden: 'bildirim_yok' }); },
    canReply: (k, s) => cevaplanabilir.includes(s),
    markRead(p) { const o = JSON.parse(p); yapilan.push(['markRead', o.sohbet]); return '{"ok":true}'; },
    call: (n) => { yapilan.push(['call', n]); return '{"ok":true}'; },
    whatsapp: (n, t) => { yapilan.push(['whatsapp', n, t]); return '{"ok":true}'; },
    addContact: (a, n) => { yapilan.push(['addContact', a, n]); return '{"ok":true}'; },
    savePlace: (ad, lat, lon, acc) => { yapilan.push(['savePlace', ad, lat, lon, acc]); yerler.add(ad); return JSON.stringify({ ok: true, ad }); },
    deletePlace: (ad) => yerler.delete(ad),
    places: () => JSON.stringify([...yerler]),
    openFile: (u) => { yapilan.push(['openFile', u]); return '{"ok":true}'; },
    shareFile: (u, n) => { yapilan.push(['shareFile', u, n]); return '{"ok":true}'; },
    share: (t) => yapilan.push(['share', t]), openUrl: (u) => yapilan.push(['openUrl', u]),
  };
  const ctx = { console, JSON, Math, Date: class extends Date { constructor(...a) { super(...(a.length ? a : [SIMDI])); } static now() { return SIMDI; } },
    String, Number, RegExp, Array, Object, encodeURIComponent, parseInt, setTimeout, clearTimeout, localStorage: { getItem: () => null, setItem() {} },
    addEventListener() {}, dispatchEvent() {}, CustomEvent: class {}, document: { addEventListener() {}, getElementById: () => null }, AsilNative: N,
    navigator: { geolocation: { getCurrentPosition: (ok, hata) => (konum ? ok({ coords: { latitude: konum.lat, longitude: konum.lon, accuracy: konum.acc } }) : hata({ code: 1 })) } } };
  ctx.AsilChat = { toast: (t) => yapilan.push(['toast', t]) };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['asil-app/tr-words.js', 'asil-app/reminders.js', 'asil-app/baglam.js', 'www/asil-bridge.js']) vm.runInContext(fs.readFileSync(A + f, 'utf8'), ctx, { filename: f });
  const P = ctx.AsilPhone;
  return { P, yapilan, hazirla: (t) => P._test.prepare(P.parseCommand(t)), ctx };
}

