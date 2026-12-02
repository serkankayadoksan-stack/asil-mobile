// Aşama 4.3 — konum paylaşma, çoklu alıcı, grup, mesaj düzeltme, dolaylı anlatım, zamanlı mesaj.
import test from 'node:test';
import assert from 'node:assert/strict';
import { kur } from './yardimci/kopru.mjs';

test('konum: onaydan önce alınmaz; onayda harita bağlantısı WhatsApp\'a gider', () => {
  const { hazirla, yapilan } = kur();
  const p = hazirla('konumumu Mehmet\'e gönder');
  assert.match(p.say, /Konumunu Mehmet Demir'e WhatsApp'tan göndereyim mi\?/);
  assert.equal(yapilan.length, 0);
  assert.match(p.onay.run().say, /Konumunu alıyorum/);
  assert.deepEqual(yapilan[0], ['whatsapp', '05425556677', '📍 Konumum: https://maps.google.com/?q=39.776700,30.520600']);
});
test('konum: SMS ile, paylaş menüsü, grup; açık bildirim varsa doğrudan', () => {
  let k = kur(); k.hazirla('konumumu SMS ile Zeynep\'e gönder').onay.run(); assert.match(k.yapilan[0][1], /^smsto:05301234567\?body=%F0%9F%93%8D/);
  k = kur(); k.hazirla('konumumu paylaş').onay.run(); assert.equal(k.yapilan[0][0], 'share');
  k = kur(); assert.match(k.hazirla('ofis grubuna konum at').say, /Konumunu Ofis grubuna WhatsApp'tan/);
  k = kur({ cevaplanabilir: ['Mehmet Demir'] }); k.hazirla("Mehmet'e konum at").onay.run(); assert.equal(k.yapilan[0][0], 'reply'); assert.deepEqual(k.yapilan[1], ['toast', 'Konumunu gönderdim']);
});
test('konum izni yoksa söyler, hiçbir şey göndermez', () => {
  const k = kur({ konum: null });
  k.hazirla("Mehmet'e konum at").onay.run();
  assert.deepEqual(k.yapilan, [['toast', 'Konum izni verilmedi']]);
});
test('çoklu alıcı: onay, bildirimi olana doğrudan, kalanlar WhatsApp paylaşımında', () => {
  const k = kur({ cevaplanabilir: ['Mehmet Demir'] });
  const p = k.hazirla("WhatsApp'tan Mehmet'e ve Zeynep'e toplantı iptal yaz");
  assert.match(p.say, /Mehmet Demir ve Zeynep kişilerine WhatsApp'tan «toplantı iptal» göndereyim mi/);
  const r = p.onay.run();
  assert.equal(k.yapilan[0][0], 'reply'); assert.deepEqual(k.yapilan[1], ['whatsapp', '05301234567', 'toplantı iptal']);
  assert.match(r.say, /Mehmet Demir kişisine doğrudan gönderdim; Zeynep için WhatsApp'ı mesaj yazılı açtım/);
  assert.match(kur().hazirla("WhatsApp'tan Ahmet'e ve Zeynep'e selam yaz").say, /birden çok ahmet var/);
});
test('grup mesajı: bildirim varsa doğrudan (onaylı), yoksa sohbet seçtirir', () => {
  assert.match(kur({ cevaplanabilir: ['Ofis'] }).hazirla("WhatsApp'tan ofis grubuna toplantı iptal yaz").say, /Ofis grubuna WhatsApp'tan «toplantı iptal» yazayım mı/);
  const k = kur(); const p = k.hazirla("WhatsApp'tan ofis grubuna toplantı iptal yaz");
  assert.match(p.say, /Ofis grubunu seçip göndere sen bas/); p.run(); assert.deepEqual(k.yapilan[0], ['whatsapp', '', 'toplantı iptal']);
});
test('göndermeden önce düzeltme: onay planı yeni metinle yenilenir', () => {
  const k = kur({ cevaplanabilir: ['Mehmet Demir'] }); const B = k.ctx.AsilBaglam;
  const p = k.hazirla("WhatsApp'tan Mehmet'e saat üçte geliyorum yaz");
  const y = B.metinDuzenle(p.onay.metin, 'sonuna görüşürüz ekle');
  const p2 = p.onay.duzenle(y);
  assert.match(p2.say, /«saat üçte geliyorum görüşürüz» yazayım mı/);
  const p3 = p2.onay.duzenle(B.metinDuzenle(p2.onay.metin, 'üçte yerine dörtte yaz'));
  p3.onay.run(); assert.deepEqual(k.yapilan[0].slice(0, 3), ['reply', 'Mehmet Demir', 'saat dörtte geliyorum görüşürüz']);
});
test('dolaylı anlatım: "geç kalacağımı söyle" → «Geç kalacağım»', () => {
  const k = kur(); const B = k.ctx.AsilBaglam;
  const p = k.hazirla("WhatsApp'tan Mehmet'e geç kalacağımı söyle");
  assert.match(p.say, /«Geç kalacağım»/);
  const c = {}; const b = B.once("Zeynep'e toplantıda olduğumu söyle", c);
  assert.match(b.soru, /WhatsApp'tan mı/); assert.equal(B.once('whatsapp', c).metin, "WhatsApp'tan Zeynep'e Toplantıdayım yaz");
});
test('çoklu alıcı (kanal söylenmeden): önce kanalı sorar', () => {
  const B = kur().ctx.AsilBaglam; const c = {};
  assert.match(B.once("Mehmet'e ve Zeynep'e akşam yemek var yaz", c).soru, /WhatsApp'tan mı/);
  assert.equal(B.once('whatsapp', c).metin, "WhatsApp'tan Mehmet'e ve Zeynep'e akşam yemek var yaz");
});
test('zamanlı mesaj: zaman ve komut ayrılır', () => {
  const B = kur().ctx.AsilBaglam;
  assert.deepEqual(JSON.parse(JSON.stringify(B.once("yarın 9'da Ahmet'e günaydın yaz", {}).zamanli)), { zaman: "yarın 9'da", komut: "Ahmet'e günaydın yaz" });
  assert.deepEqual(JSON.parse(JSON.stringify(B.once("WhatsApp'tan akşam 7'de eşime yoldayım yaz", {}).zamanli)), { zaman: "akşam 7'de", komut: "WhatsApp'tan eşime yoldayım yaz" });
  assert.equal(B.once("Ahmet'e yarın görüşürüz yaz", {}).zamanli, undefined);   // "yarın" mesajın içinde: zamanlı değil
});
