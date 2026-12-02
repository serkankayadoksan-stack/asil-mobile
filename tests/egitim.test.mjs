// Aşil Mobile eğitim kapısı: her yetenekte eğitim %100, sınav ve sınav-2 en az %95; tuzak cümleler telefon işi yapmaz.
// Ayrıntılı rapor: node tests/egitim/rapor.mjs --hatalar
import test from 'node:test';
import assert from 'node:assert/strict';
import { olc } from './egitim/rapor.mjs';

const s = olc();
const oran = (l) => l.filter((x) => x.ok).length / Math.max(1, l.length);

test('eğitim seti %100', () => {
  const hata = s.filter((x) => x.set === 'egitim' && !x.ok).map((x) => `${x.metin} → ${x.bulunan}`);
  assert.deepEqual(hata, []);
});
for (const set of ['sinav', 'sinav2']) {
  test(`${set} en az %95 (her yetenek en az %80)`, () => {
    const l = s.filter((x) => x.set === set);
    assert.ok(oran(l) >= 0.95, `${set}: %${Math.round(100 * oran(l))}`);
    for (const y of new Set(l.map((x) => x.yetenek))) {
      const ly = l.filter((x) => x.yetenek === y);
      assert.ok(oran(ly) >= 0.8, `${set}/${y}: %${Math.round(100 * oran(ly))}`);
    }
  });
}
test('güvenlik: genel sorular hiçbir telefon işi başlatmaz', () => {
  const tel = new Set(['ara', 'whatsapp_mesaj', 'sms', 'uygulama_ac', 'fener', 'ses_seviyesi', 'ayar_paneli', 'alarm', 'hatirlatma', 'takvim_ekle', 'rota', 'muzik', 'youtube', 'zamanlayici']);
  const kotu = s.filter((x) => x.yetenek === 'sohbet' && tel.has(x.bulunan)).map((x) => `${x.metin} → ${x.bulunan}`);
  assert.deepEqual(kotu, []);
});
