// Aşil sohbetinin yerel finans motoru — örnek kayıtlarla regresyon testleri.
// Çalıştır: node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const src = fs.readFileSync(new URL('../app/src/main/assets/asil-app/finance-local.js', import.meta.url), 'utf8');
const store = {};
const ctx = { localStorage: { getItem: k => store[k] ?? null }, Intl, Date, JSON, Math, String, Number, RegExp, Array, Object };
ctx.window = ctx; ctx.globalThis = ctx;
vm.runInNewContext(src, ctx);
const F = ctx.AsilFinanceLocal;
const now = new Date('2026-11-29T12:00:00');

store['denge.v2'] = JSON.stringify({
  tx: [
    { id: '1', type: 'gider', area: 'ev', cat: 'Su', amount: 400, date: '2026-11-08' },
    { id: '2', type: 'gider', area: 'ev', cat: 'Elektrik', amount: 1450, date: '2026-11-13' },
    { id: '3', type: 'gider', area: 'ev', cat: 'Elektrik', amount: 1300, date: '2026-10-13' },
    { id: '4', type: 'gider', area: 'ofis', cat: 'Faturalar', amount: 750, date: '2026-10-12' },
    { id: '5', type: 'gider', area: 'ev', cat: 'Doğalgaz', amount: 2100, date: '2026-10-24' },
    { id: '6', type: 'gider', area: 'ofis', cat: 'Ofis kirası', amount: 30000, date: '2026-11-05' },
    { id: '7', type: 'gelir', area: 'ofis', cat: 'Komisyon', amount: 86000, date: '2026-11-11' },
    { id: '8', type: 'gider', area: 'ev', cat: 'Market', amount: 1200, date: '2026-11-20', note: 'Migros' },
    { id: '9', type: 'gider', area: 'ev', cat: 'Kira', amount: 22000, date: '2026-11-03' }
  ],
  bills: [{ id: 'b', name: 'Doğalgaz', area: 'ev', cat: 'Doğalgaz', amount: 3500, day: 24, paid: {} }],
  plans: [{ id: 'p', dir: 'in', area: 'ofis', title: 'Kapora', cat: 'Diğer gelirler', amount: 15000, date: '2026-12-02', done: null }]
});

const ask = q => F.answer(q, { now });

test('finans olmayan sorular yerel motora takılmaz (buluta gider)', () => {
  for (const q of ['Bu iş ne kadar sürer?', 'Bugün hava durumu nasıl', 'Yarın kar yağacak mı', "Ahmet'i ara", 'Trafik durumu ne', 'Ne kadar uzakta']) {
    assert.equal(ask(q), null, q);
  }
});

test('son N işlem yerelde listelenir', () => {
  const r = ask('Son 5 işlem');
  assert.ok(r && r.card && r.card.type === 'list');
  assert.equal(r.card.rows.length, 5);
  assert.match(r.card.rows[0].sub, /^20\.11\.2026/);
});

test('geçmiş dönem fatura sorusu geçmiş giderleri verir, yaklaşanları değil', () => {
  const r = ask('Geçen ay faturalarım');
  assert.match(r.text, /^Ekim 2026 faturalar: ₺4\.150/);
  assert.ok(!/bekliyor/.test(r.text));
});

test('kategori ve Türkçe ekler', () => {
  assert.match(ask('Bu ay elektriğe ne kadar ödedim').text, /elektrik: ₺1\.450/);
  assert.match(ask('Bu ay suya ne ödedim').text, /su: ₺400/);
  // Hem ev kirası hem ofis kirası kaydı var → önce tek soru sorulur
  const k = ask('Kirayı ne kadar ödedim');
  assert.equal(k.ask, true); assert.equal(k.text, 'Ev kirası mı, ofis kirası mı?');
  assert.match(F.answer('ev', { now, context: k.ctx }).text, /kira: ₺22\.000/);
  assert.match(ask('Ofis kirası ne kadar').text, /ofis kirası: ₺30\.000/);
  assert.match(ask('Geçen ay elektrik').text, /Ekim 2026 elektrik: ₺1\.300/);
});

test('özet, gelir ve yaklaşan ödemeler', () => {
  assert.match(ask('Bu ay durum ne').text, /₺86\.000 gelir.*₺55\.050 gider/);
  assert.match(ask('Bu ay ne kazandım').text, /gelir: ₺86\.000/);
  const up = ask('Yaklaşan ödemeler');
  assert.ok(up.card.rows.some(r => r.left === 'Doğalgaz'));
  assert.ok(up.card.rows.some(r => r.left === 'Kapora'));
});

test('kayıt yazma isteği finans ekranına yönlendirilir', () => {
  const r = ask('Market 500 lira harcadım');
  assert.equal(r.needsFinanceApp, true);
});

test('takip soruları yerel bağlamı kullanır, konu değişince bağlam bitmez ama tahmin de etmez', () => {
  let r = ask('Bu ay elektrik ne kadar');
  assert.match(r.text, /elektrik: ₺1\.450/);
  r = F.answer('Peki geçen ay?', { now, context: r.ctx });
  assert.equal(r.follow, true); assert.match(r.text, /^Ekim 2026 elektrik: ₺1\.300/);
  r = F.answer('Ofisin?', { now, context: r.ctx });
  assert.equal(r.follow, true); assert.match(r.text, /Ekim 2026 için ofis elektrik kaydı yok/);
  assert.equal(F.answer('Bugün hava nasıl', { now, context: r.ctx }), null);
  // bağlam yokken tek kelime takip sayılmaz
  assert.equal(F.answer('Ofisin?', { now }), null);
});

test('kira belirsizliği: "ikisi de" iki kirayı toplar', () => {
  const k = ask('Kira ne kadar');
  assert.equal(k.ask, true);
  const both = F.answer('İkisi de', { now, context: k.ctx });
  assert.match(both.text, /kira \(ev \+ ofis\): ₺52\.000/);
});

test('bağlam 5 dakika sonra geçersiz', () => {
  const r = ask('Bu ay elektrik ne kadar');
  const old = Object.assign({}, r.ctx, { at: Date.now() - 6 * 60000 });
  assert.equal(F.answer('Peki geçen ay?', { now, context: old }), null);
});
