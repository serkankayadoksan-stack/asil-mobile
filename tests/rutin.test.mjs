// Aşama 9.1 — rutinler (sabah / akşam özeti) ve tekrarlayan hatırlatmalar.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { kur, SIMDI } from './yardimci/kopru.mjs';

const root = new URL('..', import.meta.url).pathname;
const ctx = { console, Intl, Date, JSON, Math, String, Number, RegExp, Array, Object, parseFloat };
ctx.window = ctx; ctx.globalThis = ctx;
for (const f of ['tr-words.js', 'reminders.js']) vm.runInNewContext(fs.readFileSync(root + 'app/src/main/assets/asil-app/' + f, 'utf8'), ctx, { filename: f });
const R = ctx.AsilReminder;
const now = new Date('2026-12-03T09:00:00+03:00');   // Perşembe 09:00 İstanbul
const ist = (ms) => new Date(ms).toLocaleString('sv-SE', { timeZone: 'Europe/Istanbul' }).slice(0, 16);
const p = (t, n = now) => { const r = R.parse(t, n); return r && { ...r, at: r.at ? ist(r.at) : undefined }; };

test('sabah / akşam özeti rutini', () => {
  assert.deepEqual([p("her sabah 8'de günümü özetle").kind, p("her sabah 8'de günümü özetle").at, p("her sabah 8'de günümü özetle").tekrar], ['routine', '2026-12-04 08:00', 'gunluk']);
  assert.equal(p('sabah özetini aç').at, '2026-12-04 08:00', 'saat söylenmezse 08:00');
  assert.deepEqual([p("her akşam 9'da yarını özetle").tur, p("her akşam 9'da yarını özetle").at], ['aksam', '2026-12-03 21:00']);
  assert.equal(p('akşam özeti kur').at, '2026-12-03 21:00');
  const hi = p('hafta içi her sabah 7 buçukta sabah özeti kur', new Date('2026-12-04T09:00:00+03:00'));   // cuma → ilki pazartesi
  assert.deepEqual([hi.tekrar, hi.at, hi.when], ['haftaici', '2026-12-07 07:30', 'hafta içi her gün 07:30']);
  assert.equal(JSON.stringify(R.parse('sabah özetini kapat', now)), '{"kind":"routine_off","tur":"sabah"}');
  assert.equal(JSON.stringify(R.parse('akşam özetini iptal et', now)), '{"kind":"routine_off","tur":"aksam"}');
  assert.equal(p('günümü özetle'), null, 'şimdi okunur, rutin değil');
});

test('tekrarlayan hatırlatma: kural, ilk zaman, metin', () => {
  let r = p("her gün saat 9'da ilacımı içmemi hatırlat");
  assert.deepEqual([r.tekrar, r.at, r.text, r.when], ['gunluk', '2026-12-04 09:00', 'İlacımı içmemi', 'her gün 09:00']);
  r = p("her pazartesi 10'da haftalık toplantıyı hatırlat");
  assert.deepEqual([r.tekrar, r.at, r.when], ['haftalik', '2026-12-07 10:00', 'her pazartesi 10:00']);
  r = p("her perşembe 8'de pazarı hatırlat");
  assert.equal(r.at, '2026-12-10 08:00', 'bugünün saati geçtiyse gelecek hafta');
  r = p("her ayın 5'inde kirayı hatırlat");
  assert.deepEqual([r.tekrar, r.at, r.guessed], ['aylik:5', '2026-12-05 09:00', true]);
  r = p("her ayın 2'sinde aidatı hatırlat");
  assert.equal(r.at, '2027-01-02 09:00', 'bu ayın günü geçti → gelecek ay');
  r = p("hafta sonları 10'da pazara gitmeyi hatırlat");
  assert.deepEqual([r.tekrar, r.at], ['haftasonu', '2026-12-05 10:00']);
  r = p("her gün 3'te çay molası hatırlat");
  assert.equal(r.at, '2026-12-03 15:00');
  r = p('her gün ilaç içmeyi hatırlat');
  assert.deepEqual([r.kind, r.missing, r.tekrarSoz], ['ask', 'time', 'her gün']);
  assert.equal(p("yarın 9'da Ahmet'i aramayı hatırlat").tekrar, undefined);
  assert.equal(p("her ayın 40'ında hatırlat").kind, 'ask', 'geçersiz gün sorulur');
});

test('günlük özet şimdi: rutin hatırlatmaları sayılmaz', () => {
  const k = kur({ hatirlatmalar: [{ id: 'a', at: SIMDI + 3600e3, text: '🌅 bugün ne var', tekrar: 'gunluk' }, { id: 'b', at: SIMDI + 2 * 3600e3, text: 'Ahmeti aramak' }] });
  const s = k.hazirla('günümü özetle').say;
  assert.match(s, /1 hatırlatman var: 17:00 Ahmeti aramak/);
  assert.doesNotMatch(s, /🌅|bugün ne var/);
});
