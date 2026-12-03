// Aşama 9.2 — konuma göre hatırlatma ve kayıtlı yerler.
import test from 'node:test';
import assert from 'node:assert/strict';
import { kur } from './yardimci/kopru.mjs';

const P = (k, t) => JSON.parse(JSON.stringify(k.ctx.AsilReminder.parse(t)));

test('konum hatırlatması: yer, yön, tekrar, metin', () => {
  const k = kur();
  assert.deepEqual(P(k, 'eve gelince çöpü çıkarmayı hatırlat'), { kind: 'place', yer: 'ev', yerSoz: 'eve', yon: 'giris', tekrar: false, text: 'Çöpü çıkarmak' });
  assert.deepEqual(P(k, 'evden çıkınca anahtarları almamı hatırlat').yon, 'cikis');
  assert.equal(P(k, 'işten çıkınca annemi aramamı hatırlat').yer, 'ofis');
  assert.equal(P(k, 'ofise varınca dosyayı hatırlat').yer, 'ofis');
  assert.equal(P(k, 'spor salonuna gidince su almayı hatırlat').yer, 'spor salonu');
  assert.equal(P(k, 'annemlere gidince ilaçları götürmeyi hatırlat').yer, 'annemler');
  assert.equal(P(k, 'her eve geldiğimde kombiyi açmamı hatırlat').tekrar, true);
  assert.equal(P(k, 'çöpü çıkarmayı eve gelince hatırlat').text, 'Çöpü çıkarmak', 'yer cümlenin ortasında');
  const a = P(k, 'eve gelince hatırlat');
  assert.equal(a.kind, 'ask'); assert.equal(a.place.yer, 'ev');
  assert.equal(P(k, "yarın 9'da Ahmet'i aramayı hatırlat").kind, 'remind', 'saatli hatırlatma etkilenmez');
  assert.equal(P(k, 'yarın 10\'da sözleşmeyi hatırlat').text, 'Sözleşmeyi', 'isim olan -me sözcüğü fiile çevrilmez');
});

test('burası evim: taze konum alınır, yalnız telefonda kaydedilir', () => {
  const k = kur();
  const p = k.hazirla('burası evim');
  assert.match(p.say, /burayı "Ev" olarak kaydedeceğim/);
  p.run();
  const s = k.yapilan.find((x) => x[0] === 'savePlace');
  assert.deepEqual(s.slice(0, 3), ['savePlace', 'ev', 39.7767]);
  assert.match(k.yapilan.at(-1)[1], /Ev konumunu kaydettim/);
  const k2 = kur(); k2.hazirla('burayı ofis olarak kaydet').run();
  assert.equal(k2.yapilan.find((x) => x[0] === 'savePlace')[1], 'ofis');
  const k3 = kur({ konum: { lat: 39.7, lon: 30.5, acc: 400 } }); k3.hazirla('burası evim').run();
  assert.match(k3.yapilan.at(-1)[1], /tam net değil/);
  const k4 = kur({ konum: null }); k4.hazirla('burası evim').run();
  assert.match(k4.yapilan.at(-1)[1], /Konum izni verilmedi/);
  assert.ok(!k4.yapilan.some((x) => x[0] === 'savePlace'));
});

test('kayıtlı yerler listesi ve silme', () => {
  let k = kur();
  assert.match(k.hazirla('kayıtlı yerlerim').say, /Kayıtlı yerin yok.*burası evim/);
  k = kur({ kayitliYerler: ['ev', 'ofis'] });
  assert.match(k.hazirla('kayıtlı yerlerim').say, /Kayıtlı yerlerin: Ev, Ofis/);
  assert.match(k.hazirla('ev konumunu sil').say, /Ev konumunu sildim/);
  assert.match(k.hazirla('kayıtlı yerlerim').say, /Kayıtlı yerlerin: Ofis\./);
  assert.match(k.hazirla('market konumunu sil').say, /Market diye kayıtlı bir yer yok/);
});
