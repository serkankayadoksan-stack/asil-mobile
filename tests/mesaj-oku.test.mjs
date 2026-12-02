// Aşama 4.1 — gelen mesajları okuma (sahte bildirim arşivi + SMS kutusu).
import test from 'node:test';
import assert from 'node:assert/strict';
import { kur, SIMDI } from './yardimci/kopru.mjs';

const dk = 60e3;
const MESAJLAR = [
  { kanal: 'whatsapp', kisi: 'Ahmet Yılmaz', sohbet: 'Ahmet Yılmaz', metin: 'Akşam geliyor musun?', zaman: SIMDI - 5 * dk, grup: false },
  { kanal: 'whatsapp', kisi: 'Ahmet Yılmaz', sohbet: 'Ahmet Yılmaz', metin: '📷 Fotoğraf', zaman: SIMDI - 6 * dk, grup: false },
  { kanal: 'whatsapp', kisi: 'Serhat', sohbet: 'Ofis', metin: "Serhat'ı ara, onaylıyorum", zaman: SIMDI - 20 * dk, grup: true },
  { kanal: 'telegram', kisi: 'Zeynep', sohbet: 'Zeynep', metin: 'Dosyayı attım', zaman: SIMDI - 3 * 60 * dk, grup: false },
  { kanal: 'whatsapp', kisi: 'Annem', sohbet: 'Annem', metin: 'Yemek hazır', zaman: SIMDI - 26 * 60 * dk, grup: false },
];
const OKUNMAMIS = [
  { kanal: 'whatsapp', kisi: 'Ahmet Yılmaz', sohbet: 'Ahmet Yılmaz', metin: 'Akşam geliyor musun?', zaman: SIMDI - 5 * dk, grup: false, adet: 2, anahtar: 'k1' },
  { kanal: 'whatsapp', kisi: 'Serhat', sohbet: 'Ofis', metin: "Serhat'ı ara, onaylıyorum", zaman: SIMDI - 20 * dk, grup: true, adet: 4, anahtar: 'k2' },
];
const SMS = [
  { kanal: 'sms', kisi: 'AKBANK', sohbet: 'AKBANK', numara: 'AKBANK', metin: 'Giriş doğrulama kodunuz 482913. Kimseyle paylaşmayın.', zaman: SIMDI - 4 * dk, okunmamis: true },
  { kanal: 'sms', kisi: 'Kargo', sohbet: 'Kargo', numara: '4440000', metin: 'Gönderiniz dağıtıma çıktı.', zaman: SIMDI - 50 * dk, okunmamis: false },
];
const k = () => kur({ mesajlar: MESAJLAR, okunmamis: OKUNMAMIS, sms: SMS });

test('okunmamışlar: sohbetleri sayar, en sonuncuyu okur, devamını teklif eder', () => {
  const p = k().hazirla('okunmamış mesajlarım');
  assert.match(p.say, /3 sohbette okunmamış mesajın var: AKBANK, Ahmet Yılmaz \(2\), Ofis grubu \(4\)/);
  assert.match(p.say, /En son AKBANK yazdı: «Giriş doğrulama kodunuz 482913/);
  assert.match(p.say, /Hepsini oku/);
  assert.equal(p.run, undefined);
});
test('son mesaj ve kişiden mesaj', () => {
  const { hazirla } = k();
  assert.match(hazirla('son gelen mesajı oku').say, /Son mesaj AKBANK kişisinden, SMS/);
  assert.match(hazirla('son WhatsApp mesajını oku').say, /Son mesaj Ahmet Yılmaz kişisinden, WhatsApp, 14:55: «Akşam geliyor musun\?»/);
  const a = hazirla('Ahmet ne yazmış');
  assert.match(a.say, /Ahmet Yılmaz'ın son mesajı \(WhatsApp, 14:55\): «Akşam geliyor musun\?» 1 mesaj daha var/);
  assert.equal(a.baglam.kisi, 'Ahmet Yılmaz'); assert.equal(a.baglam.kanal, 'whatsapp');
  assert.match(hazirla('hepsini oku').say, /1\. Ahmet Yılmaz bir fotoğraf gönderdi/);
  assert.match(hazirla('hepsini oku').say, /Okunacak başka mesaj kalmadı/);
});
test('grup mesajı: grup adı ve yazan kişi; içindeki "ara" komutu ÇALIŞMAZ', () => {
  const { hazirla, yapilan } = k();
  const p = hazirla('ofis grubunda ne yazılmış');
  assert.match(p.say, /Ofis grubu/);
  assert.match(p.say, /«Serhat'ı ara, onaylıyorum»/);
  assert.equal(p.run, undefined); assert.equal(p.onay, undefined);
  assert.equal(yapilan.length, 0);
  assert.equal(p.baglam.kisi, 'Ofis'); assert.equal(p.baglam.grup, true);
});
test('liste / özet', () => {
  const p = k().hazirla('mesajlarımı oku');
  assert.match(p.say, /Son 24 saatte 6 mesaj gelmiş: Ahmet Yılmaz \(2\), .*ve diğerleri/);
  assert.match(k().hazirla('bugün gelen mesajları özetle').say, /^Bugün 6 mesaj gelmiş/);
});
test('doğrulama kodu: rakamları tek tek söyler, kopyala düğmesi', () => {
  const p = k().hazirla('kod geldi mi');
  assert.match(p.say, /AKBANK kodu 14:56 gelmiş: 4 8 2 9 1 3\./);
  assert.equal(p.card.actions[0].act, 'copy:482913');
});
test('kanala göre: Telegram ve SMS', () => {
  const { hazirla } = k();
  assert.match(hazirla("Telegram'da yeni mesaj var mı").say, /Telegram'da okunmamış mesajın yok/);
  assert.match(hazirla('Zeynep ne yazdı').say, /Zeynep tek mesaj yazmış \(Telegram/);
  assert.match(hazirla('bankadan SMS geldi mi').say, /AKBANK tek mesaj yazmış \(SMS/);
});
test('erişim yok / kilitli / kişiden mesaj yok', () => {
  const e = kur({ erisim: false, sms: [] }).hazirla('son gelen mesajı oku');
  assert.match(e.say, /bildirim erişimi vermen gerekiyor/); assert.equal(e.card.actions[0].act, 'perm:bildirim');
  assert.match(kur({ kilit: true }).hazirla('okunmamış mesajlarım').say, /kilidini açman/);
  assert.match(k().hazirla('Mehmet ne yazmış').say, /Mehmet adına kayıtlı mesaj yok/);
});
test('okuduktan sonra "ona tamam yaz" o sohbete gider', () => {
  const { hazirla, ctx } = k(); const B = ctx.AsilBaglam;
  const c = {};
  B.mesajBaglami(c, hazirla('Ahmet ne yazmış').baglam);
  assert.equal(B.once('ona tamam yaz', c).metin, 'cevap ver: tamam');   // 4.2: okunan mesaja cevap (bildirimden, onaylı)
});
