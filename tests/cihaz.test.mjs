// Aşama 6 — telefon kontrolü: durum, parlaklık, rahatsız etme, müzik, kamera, kısayollar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { kur, SIMDI } from './yardimci/kopru.mjs';

test('pil ve depolama durumu', () => {
  assert.match(kur().hazirla('pilim kaç').say, /^Pilin yüzde 64\.$/);
  assert.match(kur({ cihaz: { sarjda: true, pil: 80, dolumaKalanMs: 35 * 60000 } }).hazirla('şarj ne durumda').say, /yüzde 80, şarj oluyor \(dolmasına yaklaşık 35 dakika\)/);
  assert.match(kur({ cihaz: { pil: 9 } }).hazirla('pilim kaç').say, /azaldı, şarja takmanı öneririm/);
  assert.match(kur({ cihaz: { pil: 50, sicaklik: 45 } }).hazirla('pilim kaç').say, /Telefon ısınmış \(45 °C\)/);
  assert.match(kur().hazirla('ne kadar yer kaldı').say, /Depolamada 41 GB boş yer var \(256 GB'ın yüzde 84'i dolu\)/);
  assert.match(kur().hazirla('telefonun durumu').say, /Pilin yüzde 64; depolamada 41 GB/);
});
test('parlaklık: değer, artır, otomatik; izin yoksa izin kartı', () => {
  let k = kur(); assert.match(k.hazirla('parlaklığı yüzde 40 yap').say, /yüzde 40 yaptım/); assert.deepEqual(k.yapilan[0], ['parlaklik', 'seviye', 40]);
  k = kur(); assert.match(k.hazirla('parlaklığı sonuna kadar aç').say, /yüzde 100/);
  k = kur(); assert.match(k.hazirla('otomatik parlaklığı aç').say, /Otomatik parlaklığı açtım/);
  const i = kur({ parlaklikIzin: false }).hazirla('parlaklığı artır');
  assert.match(i.say, /Sistem ayarlarını değiştirme/); assert.equal(i.card.actions[0].act, 'ayar:parlaklik_izni');
});
test('rahatsız etme: aç / kapat / süreli (kendiliğinden kapanır)', () => {
  let k = kur(); assert.match(k.hazirla('rahatsız etme modunu aç').say, /açtım/); assert.deepEqual(k.yapilan[0], ['dnd', true]);
  k = kur(); assert.match(k.hazirla('rahatsız etmeyi kapat').say, /kapattım/); assert.deepEqual(k.yapilan[0], ['dnd', false]);
  k = kur(); const p = k.hazirla('1 saatliğine rahatsız etme modunu aç');
  assert.match(p.say, /16:00'de kendiliğinden kapatacağım/);
  assert.deepEqual(k.yapilan[1], ['addReminder', SIMDI + 3600e3, '🔕 Rahatsız etme kapat']);
  assert.match(kur({ dndIzin: false }).hazirla('rahatsız etme modunu aç').say, /Rahatsız Etmeyin erişimi/);
});
test('müzik: tuşlar ve çalan şarkı', () => {
  const k = kur();
  for (const [s, t] of [['müziği durdur', 'duraklat'], ['müziğe devam et', 'oynat'], ['sonraki şarkı', 'sonraki'], ['önceki şarkı', 'onceki']]) k.hazirla(s).run();
  assert.deepEqual(k.yapilan.map((x) => x[1]), ['duraklat', 'oynat', 'sonraki', 'onceki']);
  assert.match(kur({ calan: { baslik: 'Şımarık', sanatci: 'Tarkan', uygulama: 'YouTube Music' } }).hazirla('bu şarkı ne').say, /Çalan: Şımarık, Tarkan \(YouTube Music\)/);
  assert.match(kur().hazirla('ne çalıyor').say, /çalan bir şey görmüyorum/);
});
test('kamera ve kısayollar; erişilebilirlik kapalıysa ayar açılır', () => {
  let k = kur(); k.hazirla('selfie çek').run(); assert.deepEqual(k.yapilan[0], ['kamera', 'selfie']);
  k = kur(); k.hazirla('ekran görüntüsü al').run(); assert.deepEqual(k.yapilan[0], ['kisayol', 'ekran_goruntusu']);
  k = kur({ erisilebilirlik: false }); k.hazirla('ekranı kilitle').run();
  assert.match(k.yapilan[1][1], /Aşil kısayolları/); assert.deepEqual(k.yapilan[2], ['ayar', 'erisilebilirlik']);
});
test('bilgi soruları komut sayılmaz', () => {
  const { P } = kur();
  for (const t of ['pil nasıl uzun gider', 'parlaklık neden düşüyor', 'rahatsız etme modu nedir']) assert.equal(P.parseCommand(t), null, t);
});
