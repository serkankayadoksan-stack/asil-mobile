// Aşil → Eon Finans kayıt ekleme/silme/düzeltme (finance-write.js). Çalıştır: node --test tests/finance-write.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('..', import.meta.url).pathname;
const ctx = { console, Intl, Date, JSON, Math, String, Number, RegExp, Array, Object, Set, Map, TextEncoder, parseFloat, parseInt };
ctx.window = ctx; ctx.globalThis = ctx;
for (const f of ['app/src/main/assets/asil-app/tr-words.js', 'eon-finans/public/assets/asil/finance-backup.js', 'app/src/main/assets/asil-app/finance-write.js'])
  vm.runInNewContext(fs.readFileSync(root + f, 'utf8'), ctx, { filename: f });
const W = ctx.AsilFinanceWrite;
const now = new Date('2026-11-29T10:00:00+03:00');
const sum = t => { const d = W.draft(t, null, now); return W.question(d, now) || W.summary(d, now); };
const mem = () => { const m = {}; return { m, getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; };
const seed = s => { s.m['denge.v2'] = JSON.stringify({ tx: [{ id: 'old1', type: 'gider', area: 'ev', cat: 'Su', amount: 100, date: '2026-11-01' }], bills: [], plans: [], cfgs: [] }); };

test('kayıt niyeti: para birimi/kategori olmadan yazma sayılmaz', () => {
  for (const t of ['Eve 500 lira market harcadım', 'ofise 1200 lira elektrik ekle', '15 bin komisyon tahsil ettim', 'gider ekle', 'market 300 lira ekler misin'])
    assert.equal(W.isAdd(t), true, t);
  for (const t of ['100 kelimelik bir yazı yaz', '3 kişi geldi', 'bu ay ne kadar harcadım', 'kaydettin mi', 'ahmete whatsapptan yaz 500 lira gönderdim', 'finansa kayıt ekleyebilir misin'])
    assert.equal(W.isAdd(t), false, t);
});

test('taslak: tutar, tarih, alan, kategori, gelir/gider', () => {
  assert.equal(sum('Ofise 1200 lira elektrik ekle'), 'Bugün, Ofis, Elektrik, ₺1.200 gider.');
  assert.equal(sum('15 bin komisyon tahsil ettim'), 'Bugün, Ofis, Komisyon, ₺15.000 gelir.');
  assert.equal(sum('dün 750 TL benzin aldım'), 'Dün, Ofis, Benzin, ₺750 gider.');
  assert.equal(sum('bin iki yüz elli lira kira ödedim'), 'Bugün, Ev, Kira, ₺1.250 gider.');
  assert.equal(sum('3 gün önce 200 lira eczane ödedim'), '26 Kasım, Ev, Sağlık, ₺200 gider.');
  assert.equal(sum('elektriğe 900 lira ödedim'), 'Ev için mi, ofis için mi?');
  assert.match(sum('500 lira market ve 200 lira benzin harcadım'), /Birden fazla tutar/);
  assert.match(sum('komisyon geliri ekle 20 bin'), /Tahsil edildi mi/);
  assert.equal(sum('yarın ofis 5000 lira vergi ödeyeceğim'), 'Yarın, Ofis, Vergi, ₺5.000 planlı ödeme.');
  assert.equal(W.amounts('a101 den 340 lira').join(), '340');
});

test('takip cevaplarıyla taslak tamamlanır', () => {
  let d = W.draft('gider ekle', null, now);
  assert.match(W.question(d, now), /Ne ekleyeyim/);
  d = W.draft('450 lira', d, now); d = W.draft('market', d, now);
  assert.equal(W.question(d, now), 'Ev için mi, ofis için mi?');
  d = W.draft('ofis', d, now);
  assert.equal(W.summary(d, now), 'Bugün, Ofis, Market, ₺450 gider.');
});

test('silme/düzeltme niyeti', () => {
  for (const t of ['son kaydı sil', 'son eklediğini sil', 'az önceki kaydı siler misin', 'sonuncuyu sil']) assert.equal(W.isDelete(t), true, t);
  for (const t of ['kaydı silebilir misin', 'son mesajı sil']) assert.equal(W.isDelete(t), false, t);
  assert.equal(W.isEdit('son kaydın tutarını 600 lira yap'), true);
});

test('yazma: Eon Finans deposu yoksa oluşturmaz; varsa doğrulayıp ekler, tekrarı reddeder', () => {
  const s = mem();
  assert.equal(W.commit(W.draft('eve 500 lira market harcadım', null, now), { storage: s, now }).error, 'missing');
  seed(s);
  const d = W.draft('eve 500 lira market harcadım', null, now);
  const r = W.commit(d, { storage: s, now });
  assert.equal(r.ok, true); assert.equal(r.kind, 'tx');
  assert.equal(W.commit(d, { storage: s, now }).error, 'duplicate');
  const st = JSON.parse(s.m['denge.v2']);
  assert.equal(st.tx.length, 2);
  assert.deepEqual(st.tx[1], { id: d.id, area: 'ev', amount: 500, cat: 'Market', date: '2026-11-29', note: 'Market', type: 'gider' });
});

test('planlı ödeme plans listesine yazılır', () => {
  const s = mem(); seed(s);
  const r = W.commit(W.draft('yarın ofis 5000 lira vergi ödeyeceğim', null, now), { storage: s, now });
  assert.equal(r.kind, 'plan');
  const p = JSON.parse(s.m['denge.v2']).plans[0];
  assert.equal(p.dir, 'out'); assert.equal(p.date, '2026-11-30'); assert.equal(p.done, null); assert.equal(p.title, 'Vergi');
});

test('son kayıt: düzeltme ve silme yalnız değişmemişse; bağlı kayda dokunulmaz', () => {
  const s = mem(); seed(s);
  W.commit(W.draft('eve 500 lira market harcadım', null, now), { storage: s, now });
  const L = W.last({ storage: s });
  assert.equal(W.describe(L, now), 'Bugün, Ev, Market, ₺500 gider');
  const p = W.editPatch('son kaydın tutarını 650 lira yap', L, now);
  assert.deepEqual({ ...p }, { amount: 650 });
  assert.equal(W.update(L.kind, L.item.id, L.item, p, { storage: s }).ok, true);
  assert.equal(W.remove(L.kind, L.item.id, L.item, { storage: s }).error, 'changed');   // eski içerikle silinmez
  const L2 = W.last({ storage: s });
  assert.deepEqual({ ...W.editPatch('son kaydın kategorisini benzin yap', L2, now) }, { cat: 'Benzin' });
  assert.deepEqual({ ...W.editPatch('son kaydın tarihini dün yap', L2, now) }, { date: '2026-11-28' });
  assert.equal(W.remove(L2.kind, L2.item.id, L2.item, { storage: s }).ok, true);
  assert.equal(JSON.parse(s.m['denge.v2']).tx.length, 1);
  // faturaya bağlı kayıt
  const st = JSON.parse(s.m['denge.v2']);
  st.tx.push({ id: Date.now().toString(36) + 'abcdef', type: 'gider', area: 'ev', cat: 'Elektrik', amount: 900, date: '2026-11-29', billId: 'b1' });
  s.m['denge.v2'] = JSON.stringify(st);
  const L3 = W.last({ storage: s });
  assert.equal(L3.linked, true);
  assert.equal(W.remove(L3.kind, L3.item.id, L3.item, { storage: s }).error, 'linked');
});

test('silme işlemi yarımda ya da depo bozuksa yazmaz', () => {
  const s = mem(); seed(s); s.m['denge.backup.erase.v1'] = 'pending';
  assert.equal(W.commit(W.draft('eve 500 lira market harcadım', null, now), { storage: s, now }).error, 'erasing');
  const s2 = mem(); s2.m['denge.v2'] = '{"tx":[{"id":"x"}]}';
  assert.equal(W.commit(W.draft('eve 500 lira market harcadım', null, now), { storage: s2, now }).error, 'shape');
});
