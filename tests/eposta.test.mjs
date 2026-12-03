// Aşama 9.3 — e-posta: bildirimlerden okuma, mesajlardan ayrı tutma, cevap yerine uygulamayı açma, yeni e-posta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { kur, SIMDI } from './yardimci/kopru.mjs';

const dk = 60e3;
const MESAJLAR = [
  { kanal: 'eposta', kisi: 'Akbank', sohbet: 'Akbank', metin: 'Hesap ekstreniz hazır\nKasım dönemi ekstreniz ektedir.', zaman: SIMDI - 10 * dk, grup: false },
  { kanal: 'whatsapp', kisi: 'Ahmet Yılmaz', sohbet: 'Ahmet Yılmaz', metin: 'Akşam geliyor musun?', zaman: SIMDI - 5 * dk, grup: false },
  { kanal: 'eposta', kisi: 'Gökmen Demir', sohbet: 'Gökmen Demir', metin: 'Teklif\nDaire için teklifimiz ektedir.', zaman: SIMDI - 30 * dk, grup: false },
];
const OKUNMAMIS = [
  { kanal: 'eposta', kisi: 'Gökmen Demir', sohbet: 'Gökmen Demir', metin: 'Teklif\nDaire için teklifimiz ektedir.', zaman: SIMDI - 30 * dk, grup: false, adet: 1, anahtar: 'e1' },
  { kanal: 'whatsapp', kisi: 'Ahmet Yılmaz', sohbet: 'Ahmet Yılmaz', metin: 'Akşam geliyor musun?', zaman: SIMDI - 5 * dk, grup: false, adet: 1, anahtar: 'w1' },
];
const k = (o = {}) => kur({ mesajlar: MESAJLAR, okunmamis: OKUNMAMIS, sms: [], ...o });

test('okunmamış e-postalar yalnız e-postaları okur', () => {
  const p = k().hazirla('okunmamış maillerim');
  assert.match(p.say, /^1 okunmamış e-postan var\. Gökmen Demir e-posta göndermiş: «Teklif Daire için teklifimiz ektedir\.»/);
  assert.doesNotMatch(p.say, /Ahmet/);
  assert.match(k({ okunmamis: [] }).hazirla('yeni mail var mı').say, /Okunmamış e-postan yok/);
});

test('"mesajlarım" e-postaları kapsamaz', () => {
  const p = k().hazirla('okunmamış mesajlarım');
  assert.match(p.say, /Ahmet Yılmaz sana yazmış/);
  assert.doesNotMatch(p.say, /Gökmen|e-posta/);
  assert.doesNotMatch(k().hazirla('mesajlarımı oku').say, /Akbank|Gökmen/);
});

test('son e-posta ve kişiden e-posta', () => {
  assert.match(k().hazirla('son maili oku').say, /^Son e-posta Akbank kişisinden, 14:50: «Hesap ekstreniz hazır/);
  assert.match(k().hazirla("Gökmen'den mail geldi mi").say, /Gökmen Demir 14:30 e-posta göndermiş: «Teklif/);
  assert.match(k().hazirla('bankadan e-posta var mı').say, /Akbank/);
  assert.match(k().hazirla("Hüseyin'den mail geldi mi").say, /Hüseyin adına e-posta yok\. E-postaları bildirimlerinden görüyorum/);
});

test('e-postaya cevap buradan yazılmaz (WhatsApp\'a düşmez); uygulama önerilir', () => {
  const x = k(); x.hazirla('son maili oku');
  const c = x.P._test.prepare({ action: 'replyMessage', who: 'Akbank', text: 'tamam' });
  assert.match(c.say, /E-postalara buradan cevap yazamıyorum/);
  assert.ok(!c.onay, 'gönderim planı olmamalı');
  assert.ok(!x.yapilan.some((y) => y[0] === 'whatsapp' || y[0] === 'reply'));
});

test('yeni e-posta: uygulama metinle açılır, alıcıyı ve göndermeyi kullanıcı yapar', () => {
  const x = k(); const p = x.hazirla("Ahmet'e mail at: yarın 10'da görüşelim");
  assert.match(p.say, /yeni ileti olarak açıyorum, metni yazdım; alıcıya Ahmet'in adresini sen seçip/);
  p.run(); assert.deepEqual(x.yapilan.at(-1), ['openUrl', 'mailto:?body=' + encodeURIComponent("yarın 10'da görüşelim")]);
});

test('günlük özet: okunmamış mesaj ve e-posta ayrı sayılır', () => {
  const s = k().hazirla('bugün ne var').say;
  assert.match(s, /1 sohbette okunmamış mesajın var; 1 okunmamış e-postan var/);
});
