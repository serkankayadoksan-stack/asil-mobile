// Hatırlatma/alarm cümleleri ve rehber takma adları. Çalıştır: node --test tests/reminders.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('..', import.meta.url).pathname;
const ctx = { console, Intl, Date, JSON, Math, String, Number, RegExp, Array, Object, parseFloat };
ctx.window = ctx; ctx.globalThis = ctx;
for (const f of ['tr-words.js', 'reminders.js', 'aliases.js']) vm.runInNewContext(fs.readFileSync(root + 'app/src/main/assets/asil-app/' + f, 'utf8'), ctx, { filename: f });
const R = ctx.AsilReminder, A = ctx.AsilAlias;
const now = new Date('2026-11-29T10:00:00+03:00');   // Pazar 10:00 İstanbul
const ist = ms => new Date(ms).toLocaleString('sv-SE', { timeZone: 'Europe/Istanbul' }).slice(0, 16);
const p = t => { const r = R.parse(t, now); return r && { ...r, at: r.at ? ist(r.at) : undefined }; };

test('gün + saat; "saat 3" öğleden sonradır', () => {
  assert.deepEqual([p("yarın saat 3'te Ahmet'i aramayı hatırlat").at, p("yarın saat 3'te Ahmet'i aramayı hatırlat").text], ['2026-11-30 15:00', "Ahmet'i aramak"]);
  assert.equal(p('saat 15:30da Mehmeti aramayı hatırlat').at, '2026-11-29 15:30');
  assert.equal(p("akşam 8'de ilacımı içmemi hatırlat").at, '2026-11-29 20:00');
  assert.equal(p("gece 11'de çöpü çıkarmayı hatırlat").at, '2026-11-29 23:00');
  assert.equal(p('yarın üçte dişçiyi hatırlat').at, '2026-11-30 15:00');
  assert.equal(p("saat 9'da toplantıyı hatırlat").at, '2026-11-29 21:00');   // sabah 9 geçti → akşam 9
});
test('göreli süre', () => {
  assert.equal(p('10 dakika sonra ocağı kontrol etmeyi hatırlat').at, '2026-11-29 10:10');
  assert.equal(p('yarım saat sonra çamaşırları hatırlat').at, '2026-11-29 10:30');
  assert.equal(p('2 saat sonra fırını kapatmayı hatırlat').text, 'Fırını kapatmak');
  assert.equal(p('bir saat sonra hatırlat').missing, 'text');
});
test('saat söylenmezse 09:00 ve "tahmin" işareti; tarih ekleri', () => {
  const r = p('5 aralıkta vergi ödemesini hatırlat');
  assert.equal(r.at, '2026-12-05 09:00'); assert.equal(r.guessed, true);
  assert.equal(p('haftaya cuma kira ödemeyi hatırlat').at, '2026-12-04 09:00');
  assert.equal(p('bu akşam annemi aramayı hatırlatır mısın').text, 'Annemi aramak');
});
test('alarm, liste, iptal, eksik bilgi, soru', () => {
  assert.deepEqual([p("sabah 7'de uyandır").kind, p("sabah 7'de uyandır").hour, p('yarın sabah 7 buçukta uyandır').minute], ['alarm', 7, 30]);
  assert.equal(p('hatırlatmalarım neler').kind, 'list');
  assert.equal(p('hatırlatmayı iptal et').kind, 'cancel');
  assert.equal(p('bana hatırlat').missing, 'time');
  assert.equal(p('hatırlatma kurabiliyor musun?'), null);
  assert.equal(p('annemi ara'), null);
});
test('takma ad: kur, çöz, sil', () => {
  const m = {}; const st = { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = v; } };
  const a = A.parse("annem dediğimde Ayşe Yılmaz'ı anla");
  assert.deepEqual({ ...a }, { kind: 'set', alias: 'annem', target: 'Ayşe Yılmaz' });
  assert.deepEqual({ ...A.parse("Mehmet Kaya'yı ortak olarak kaydet") }, { kind: 'set', alias: 'ortak', target: 'Mehmet Kaya' });
  assert.equal(A.parse('bu ne demek'), null);
  A.set('annem', 'Ayşe Yılmaz', st); A.set('ortak', 'Mehmet Kaya', st);
  assert.equal(A.resolve('annemi', st), 'Ayşe Yılmaz');
  assert.equal(A.resolve('anneme', st), 'Ayşe Yılmaz');
  assert.equal(A.resolve('ortağa', st), 'Mehmet Kaya');
  assert.equal(A.resolve('ahmet', st), null);
  assert.equal(A.forget('annem', st), true);
  assert.equal(A.resolve('annemi', st), null);
});
