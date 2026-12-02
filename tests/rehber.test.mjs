// Aşama 3 — arama ve rehber: köprünün hazırladığı cevaplar (sahte rehber + sahte çağrı geçmişi).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const A = new URL('../app/src/main/assets/', import.meta.url).pathname;
const SIMDI = new Date(2026, 11, 2, 15, 0).getTime();
const REHBER = [['Ahmet Yılmaz', '05321112233'], ['Ahmet Kaya', '05334445566'], ['Mehmet Demir', '05425556677'], ['Annem', '05051112233'], ['Zeynep', '05301234567']];
const GECMIS = [
  { name: 'Mehmet Demir', number: '05425556677', time: SIMDI - 30 * 60e3, type: 'cevapsiz', duration: 0 },
  { name: null, number: '02223334455', time: SIMDI - 2 * 3600e3, type: 'gelen', duration: 60 },
  { name: 'Annem', number: '05051112233', time: SIMDI - 5 * 3600e3, type: 'giden', duration: 120 },
  { name: 'Zeynep', number: '05301234567', time: SIMDI - 26 * 3600e3, type: 'cevapsiz', duration: 0 },
];
const norm = (s) => s.toLocaleLowerCase('tr-TR').replace(/[çğıöşü]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[c]);
function kur({ izin = true, kilit = false } = {}) {
  const yapilan = [];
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
    call: (n) => { yapilan.push(['call', n]); return '{"ok":true}'; },
    whatsapp: (n, t) => { yapilan.push(['whatsapp', n, t]); return '{"ok":true}'; },
    addContact: (a, n) => { yapilan.push(['addContact', a, n]); return '{"ok":true}'; },
    share: (t) => yapilan.push(['share', t]), openUrl: (u) => yapilan.push(['openUrl', u]),
  };
  const ctx = { console, JSON, Math, Date: class extends Date { constructor(...a) { super(...(a.length ? a : [SIMDI])); } static now() { return SIMDI; } },
    String, Number, RegExp, Array, Object, encodeURIComponent, parseInt, setTimeout, clearTimeout, localStorage: { getItem: () => null, setItem() {} },
    addEventListener() {}, dispatchEvent() {}, CustomEvent: class {}, document: { addEventListener() {}, getElementById: () => null }, navigator: {}, AsilNative: N };
  ctx.window = ctx; ctx.globalThis = ctx;
  vm.createContext(ctx);
  for (const f of ['asil-app/tr-words.js', 'asil-app/baglam.js', 'www/asil-bridge.js']) vm.runInContext(fs.readFileSync(A + f, 'utf8'), ctx, { filename: f });
  const P = ctx.AsilPhone;
  return { P, yapilan, hazirla: (t) => P._test.prepare(P.parseCommand(t)), ctx };
}

test('aynı adda iki kişi: sorar, seçenekleri ve seçimi verir', () => {
  const { hazirla } = kur();
  const p = hazirla("Ahmet'i ara");
  assert.match(p.say, /2 kişi var: Ahmet Yılmaz ve Ahmet Kaya\. Hangisini arayayım/);
  assert.equal(p.run, undefined);
  assert.equal(JSON.stringify(p.secim.adaylar), JSON.stringify(['Ahmet Yılmaz', 'Ahmet Kaya']));
  assert.equal(p.card.actions[1].act, "say:Ahmet Kaya'yı ara");
});
test('tam ad tekse sormadan arar', () => {
  const { hazirla, yapilan } = kur();
  const p = hazirla("Ahmet Kaya'yı ara"); assert.match(p.say, /Ahmet Kaya aranıyor/); p.run(); assert.deepEqual(yapilan[0], ['call', '05334445566']);
  assert.match(hazirla("Mehmet'i ara").say, /Mehmet Demir aranıyor/);
});
test('WhatsApp\'ta da aynı ad seçimi sorulur, mesaj korunur', () => {
  const { hazirla } = kur();
  const p = hazirla("WhatsApp'tan Ahmet'e geliyorum yaz");
  assert.match(p.say, /Hangisine yazayım/); assert.equal(p.secim.metin, 'geliyorum'); assert.equal(p.secim.eylem, 'whatsapp');
});
test('seçim cevabı: "ikincisi", "Kaya olan", "Ahmet Yılmaz"', () => {
  const { ctx } = kur(); const B = ctx.AsilBaglam;
  for (const [cevap, beklenen] of [['ikincisi', "Ahmet Kaya'yı ara"], ['Kaya olan', "Ahmet Kaya'yı ara"], ['Ahmet Yılmaz', "Ahmet Yılmaz'ı ara"], ['ilki', "Ahmet Yılmaz'ı ara"], ['sonuncusu', "Ahmet Kaya'yı ara"]]) {
    const c = {}; B.secimBekle(c, { eylem: 'ara', adaylar: ['Ahmet Yılmaz', 'Ahmet Kaya'] });
    assert.equal(B.once(cevap, c).metin, beklenen, cevap);
  }
  const c2 = {}; B.secimBekle(c2, { eylem: 'ara', adaylar: ['Ahmet Yılmaz', 'Ahmet Kaya'] });
  assert.match(B.once('bilmiyorum', c2).soru, /Hangisini kastettiğini/);
});
test('cevapsız aramalar ve en son kim aradı', () => {
  const { hazirla } = kur();
  assert.match(hazirla('cevapsız aramalarım').say, /2 cevapsız araman var: Mehmet Demir \(14:30\), Zeynep \(dün 13:00\)/);
  assert.match(hazirla('bugün cevapsız aramam var mı').say, /Bugün 1 cevapsız araman var: Mehmet Demir/);
  assert.match(hazirla('en son kim aradı').say, /En son Mehmet Demir aradı, 14:30, cevapsız/);
  assert.match(hazirla('en son kimi aradım').say, /En son Annem kişisini aradın, 10:00/);
  assert.match(hazirla('Zeynep beni aradı mı').say, /Zeynep seni en son dün 13:00 aradı, cevapsız kalmış/);
  assert.match(hazirla('Ahmet beni aradı mı').say, /ahmet görünmüyor/);
  assert.match(hazirla('bugün kimler aradı').say, /Bugün son seni arayanlar: Mehmet Demir \(14:30\), 02223334455 \(13:00\)/);
});
test('geri arama: kişiyi geçmişten bulur, aramadan önce onay ister', () => {
  const { hazirla, yapilan } = kur();
  const p = hazirla('en son arayanı geri ara');
  assert.match(p.say, /En son Mehmet Demir aradı \(14:30, cevapsız\)\. Arayayım mı\?/);
  assert.equal(p.run, undefined); assert.ok(p.onay);
  p.onay.run(); assert.deepEqual(yapilan[0], ['call', '05425556677']);
  assert.match(hazirla('son arananı tekrar ara').say, /En son Annem kişisini aradın/);
});
test('izin yoksa izin kartı, kilitliyken kilit uyarısı', () => {
  assert.match(kur({ izin: false }).hazirla('cevapsız aramalarım').say, /izin vermen gerekiyor/);
  assert.equal(kur({ izin: false }).hazirla('cevapsız aramalarım').card.actions[0].act, 'perm:callLog');
  assert.match(kur({ kilit: true }).hazirla('cevapsız aramalarım').say, /kilidini açman/);
  assert.match(kur({ kilit: true }).hazirla("Ahmet'i ara").say, /kilidini açman/);
});
test('rehbere ekleme: ekranı doldurup açar, kaydetmeye kullanıcı dokunur', () => {
  const { hazirla, yapilan } = kur();
  const p = hazirla('0532 111 22 33 numarasını Kemal Usta olarak kaydet');
  assert.match(p.say, /Kemal Usta \(05321112233\) için rehber ekranını açıyorum/); p.run(); assert.deepEqual(yapilan[0], ['addContact', 'Kemal Usta', '05321112233']);
  assert.match(hazirla('yeni kişi ekle').say, /Kimi ekleyeyim/);
});
test('numara paylaşma: WhatsApp / SMS / paylaş menüsü; aynı ad seçimi', () => {
  const { hazirla, yapilan } = kur();
  const p = hazirla("Mehmet'in numarasını Zeynep'e gönder");
  assert.match(p.say, /Zeynep için WhatsApp mesajını hazırlıyorum: "Mehmet Demir: 05425556677"/); p.run(); assert.deepEqual(yapilan[0], ['whatsapp', '05301234567', 'Mehmet Demir: 05425556677']);
  const s = hazirla("Mehmet'in numarasını SMS ile Zeynep'e gönder"); s.run(); assert.match(yapilan[1][1], /^smsto:05301234567\?body=Mehmet%20Demir/);
  hazirla("Zeynep'in numarasını paylaş").run(); assert.deepEqual(yapilan[2], ['share', 'Zeynep: 05301234567']);
  assert.match(hazirla("Ahmet'in numarasını Zeynep'e gönder").say, /Hangisinin numarasını göndereyim/);
});
