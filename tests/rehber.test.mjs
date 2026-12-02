// Aşama 3 — arama ve rehber: köprünün hazırladığı cevaplar (sahte rehber + sahte çağrı geçmişi).
import test from 'node:test';
import assert from 'node:assert/strict';
import { kur } from './yardimci/kopru.mjs';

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
