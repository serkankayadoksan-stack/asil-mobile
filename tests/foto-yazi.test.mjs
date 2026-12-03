// Aşama 8.2 — fotoğraftaki yazı ile arama: yalnız fotoğraflarda arama, sıralama, hassas bilgi gizleme, bekleyen bildirimi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { derinAramaOlustur, hassasGizle } from '../app/src/main/assets/asil-app/telefon/arama/derin-arama.mjs';
import { derinAramaAyristir } from '../app/src/main/assets/asil-app/telefon/arama/arama-ayristirici.mjs';
import { kur } from './yardimci/kopru.mjs';

const GUN = 864e5, SIMDI = Date.now();
// Sahte dizin: fotoğraf kaydının metni = albüm + telefonda okunan yazı
const FOTOLAR = [
  { kaynak: 'fotograf', baslik: 'IMG_2031.jpg', metin: 'Camera T.C. TAPU SENEDİ Ada 1234 Parsel 56 Odunpazarı', zaman: SIMDI - 40 * GUN, uri: 'content://media/1' },
  { kaynak: 'fotograf', baslik: 'tapu_on_yuz.jpg', metin: 'Camera TAPU SENEDİ Tepebaşı', zaman: SIMDI - 90 * GUN, uri: 'content://media/2' },
  { kaynak: 'fotograf', baslik: 'Screenshot_1.png', metin: 'Screenshots Alıcı: Ahmet Yılmaz IBAN TR12 0006 4000 0011 2345 6789 01', zaman: SIMDI - 2 * GUN, uri: 'content://media/3' },
];
function motor({ bekleyen = 0, fotolar = FOTOLAR } = {}) {
  const istekler = [];
  const eklenti = {
    async aramaYap(p) {
      istekler.push(p);
      const t = p.fts.replace(/[*"]/g, '').split(/\s+OR\s+/).map((x) => x.trim()).filter(Boolean);   // basit: herhangi bir eşanlam
      const katla = (s) => s.toLocaleLowerCase('tr-TR').replace(/[çğıöşü]/g, (c) => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u' })[c]);
      const sonuclar = fotolar.filter((f) => p.kaynaklar.includes(f.kaynak) && t.some((w) => katla(`${f.baslik} ${f.metin}`).includes(w)));
      return { sonuclar, kaynakDurumu: { fotograf: { erisim: true, eklenen: 0, ...(bekleyen ? { bekleyen } : {}) } } };
    },
  };
  return { m: derinAramaOlustur({ eklenti, kisiler: async () => [] }), istekler };
}

test('"tapu fotoğrafını bul" yalnız fotoğraflarda arar', () => {
  for (const c of ['tapu fotoğrafını bul', 'fotoğraflarda tapu ara', 'ruhsat fotoğrafı', 'ekran görüntülerinde kargo ara']) {
    const q = derinAramaAyristir(c);
    assert.deepEqual(q.kaynaklar, ['fotograf'], c);
    assert.equal(q.tur, 'fotograf', c);
  }
  assert.ok(derinAramaAyristir('tapu belgesinin fotoğrafını bul').kaynaklar.includes('belge'), 'belge de söylenirse belgeler de aranır');
  assert.equal(derinAramaAyristir('fotoğraf çek'), null);
  assert.equal(derinAramaAyristir('profil fotoğrafımı değiştir'), null);
});

test('fotoğraf yazısıyla bulur; adında geçen önce gelir, alıntı yazıdan', async () => {
  const { m, istekler } = motor();
  const y = await m.ara(derinAramaAyristir('tapu fotoğrafını bul'));
  assert.deepEqual(istekler[0].kaynaklar, ['fotograf']);
  assert.equal(y.sonuclar.length, 2);
  assert.equal(y.sonuclar[0].baslik, 'tapu_on_yuz.jpg', 'dosya adında da geçen önce');
  assert.match(y.konusma, /2 fotoğraf buldum/);
  assert.match(y.konusma, /IMG_2031\.jpg: .*TAPU SENEDİ Ada 1234/);
  assert.match(y.konusma, /"ilkini aç"/);
});

test('sesli okunan alıntıda IBAN / kart / kimlik no gizlenir', async () => {
  const { m } = motor();
  const y = await m.ara(derinAramaAyristir('IBAN yazan fotoğrafı bul'));
  assert.equal(y.sonuclar.length, 1);
  assert.doesNotMatch(y.konusma, /0006 4000/);
  assert.match(y.konusma, /TR•••• 6789|TR•••• \d{4}/);
  assert.equal(hassasGizle('kart 4543 1234 5678 9012'), 'kart •••• 9012');
  assert.equal(hassasGizle('TC 12345678901'), 'TC •••••••8901');
  assert.equal(hassasGizle('ada 1234 parsel 56, 125000 TL, 0532 111 22 33'), 'ada 1234 parsel 56, 125000 TL, 0532 111 22 33');
});

test('yazısı henüz okunmamış fotoğraflar söylenir', async () => {
  const { m } = motor({ bekleyen: 340 });
  const y = await m.ara(derinAramaAyristir('kartvizit fotoğrafını bul'));
  assert.match(y.konusma, /340 fotoğrafın yazısı henüz okunmadı; telefon şarjdayken/);
  const y2 = await motor().m.ara(derinAramaAyristir('tapu fotoğrafını bul'));
  assert.doesNotMatch(y2.konusma, /henüz okunmadı/);
});

test('bulunan fotoğraf açılır ve onayla gönderilir', () => {
  const k = kur(); k.P.dosyalariAyarla([{ ad: 'tapu_on_yuz.jpg', uri: 'content://media/2', kaynak: 'fotograf' }]);
  const p = k.hazirla('ilkini aç'); assert.match(p.say, /tapu_on_yuz\.jpg fotoğrafını açıyorum/); p.run();
  assert.deepEqual(k.yapilan.at(-1), ['openFile', 'content://media/2']);
  const g = k.hazirla("ilk fotoğrafı Zeynep'e gönder");
  assert.match(g.say, /fotoğrafını Zeynep'e WhatsApp'tan göndereyim mi/);
  assert.ok(g.onay);
});
