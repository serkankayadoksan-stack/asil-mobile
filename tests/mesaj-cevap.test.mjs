// Aşama 4.2 — cevaplama: okunan mesaja cevap, onay, bildirimden doğrudan gönderim, yedek yollar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { kur, SIMDI } from './yardimci/kopru.mjs';

const dk = 60e3;
const MESAJLAR = [
  { kanal: 'whatsapp', kisi: 'Ahmet Yılmaz', sohbet: 'Ahmet Yılmaz', metin: 'Akşam geliyor musun?', zaman: SIMDI - 5 * dk, grup: false },
  { kanal: 'whatsapp', kisi: 'Serhat', sohbet: 'Ofis', metin: 'Toplantı kaçta?', zaman: SIMDI - 20 * dk, grup: true },
];
const OKUNMAMIS = [{ kanal: 'whatsapp', kisi: 'Ahmet Yılmaz', sohbet: 'Ahmet Yılmaz', metin: 'Akşam geliyor musun?', zaman: SIMDI - 5 * dk, grup: false, adet: 1, anahtar: 'k1' }];
const SMS = [{ kanal: 'sms', kisi: 'Kemal Bey', sohbet: 'Kemal Bey', numara: '05551112233', metin: 'Anahtarı bıraktım', zaman: SIMDI - 9 * dk, okunmamis: true }];

/** Sohbet ekranının akışı: baglam.once → köprü → (onay) */
function akis(o = {}) {
  const k = kur({ mesajlar: MESAJLAR, okunmamis: OKUNMAMIS, sms: SMS, ...o });
  const B = k.ctx.AsilBaglam, ctx = {};
  const soyle = (metin) => {
    const b = B.once(metin, ctx, {});
    if (b && b.soru) return { soru: b.soru };
    const komut = (b && b.metin) || metin;
    const p = k.hazirla(komut);
    if (p && p.baglam) B.mesajBaglami(ctx, p.baglam);
    if (p && p.bekle) B.bekle(ctx, p.bekle);
    return Object.assign({ komut }, p);
  };
  return { ...k, soyle, ctx };
}

test('oku → "ona tamam yaz" → onay → bildirimden gönderir', () => {
  const { soyle, yapilan } = akis();
  soyle('Ahmet ne yazmış');
  const p = soyle('ona tamam yaz');
  assert.equal(p.komut, 'cevap ver: tamam');
  assert.match(p.say, /Ahmet Yılmaz'a WhatsApp'tan «tamam» yazayım mı\?/);
  assert.equal(p.run, undefined);
  assert.equal(yapilan.length, 0, 'onaydan önce hiçbir şey gönderilmez');
  assert.match(p.onay.run().say, /Gönderdim/);
  assert.deepEqual(yapilan[0].slice(0, 3), ['reply', 'Ahmet Yılmaz', 'tamam']);
});
test('"geliyorum de" ve "cevap ver: …" kısa yolları', () => {
  const { soyle } = akis();
  soyle('son gelen mesajı oku');
  assert.equal(soyle('beş dakikaya oradayım de').komut, 'cevap ver: beş dakikaya oradayım');
  assert.match(soyle('cevap ver: olur').say, /«olur» yazayım mı/);
  assert.match(soyle('tamam diye cevap ver').say, /«tamam» yazayım mı/);
});
test('metin yoksa sorar, cevabı alınca onaya gelir', () => {
  const { soyle } = akis();
  soyle('Ahmet ne yazmış');
  const s = soyle('cevap ver');
  assert.match(s.say, /Ahmet Yılmaz'a ne yazayım/);
  const p = soyle('yarın uğrarım');
  assert.equal(p.komut, 'cevap ver: yarın uğrarım');
  assert.match(p.say, /«yarın uğrarım» yazayım mı/);
});
test('grup mesajına cevap: gruba gider', () => {
  const { soyle, yapilan } = akis();
  soyle('ofis grubunda ne yazılmış');
  const p = soyle('ona saat üçte yaz');
  assert.match(p.say, /Ofis grubuna WhatsApp'tan «saat üçte» yazayım mı/);
  p.onay.run(); assert.equal(yapilan[0][1], 'Ofis');
});
test('kişi adıyla cevap ("Ahmet\'e cevap yaz: …"): okunmamış bildirimin anahtarıyla', () => {
  const { soyle, yapilan } = akis();
  const p = soyle("Ahmet'e cevap yaz: geliyorum");
  assert.match(p.say, /Ahmet Yılmaz'a WhatsApp'tan «geliyorum»/);
  p.onay.run(); assert.equal(yapilan[0][4], 'k1');
});
test('SMS\'e cevap: bildirim kapanmışsa SMS yazılı açılır', () => {
  const { soyle, yapilan } = akis({ cevapOk: false });
  soyle('Kemal ne yazmış');
  const p = soyle('ona teşekkürler yaz');
  assert.match(p.say, /Kemal Bey'e SMS ile «teşekkürler» yazayım mı/);
  assert.match(p.onay.run().say, /SMS'i yazılı açtım/);
  assert.match(yapilan[1][1], /^smsto:05551112233\?body=te%C5%9Fekk%C3%BCrler/);
});
test('bildirim kapanmışsa WhatsApp mesaj yazılı açılır (gönder\'e kullanıcı basar)', () => {
  const { soyle, yapilan } = akis({ cevapOk: false });
  soyle('Ahmet ne yazmış');
  const r = soyle('ona tamam yaz').onay.run();
  assert.match(r.say, /WhatsApp'ı mesaj yazılı açtım/);
  assert.equal(yapilan[1][0], 'whatsapp');
});
test('açık bildirim varsa "WhatsApp\'tan X\'e … yaz" doğrudan gönderim teklif eder', () => {
  const { hazirla } = akis({ cevaplanabilir: ['Mehmet Demir'] });
  const p = hazirla("WhatsApp'tan Mehmet'e geliyorum yaz");
  assert.match(p.say, /Mehmet Demir'e WhatsApp'tan «geliyorum» göndereyim mi\? WhatsApp'ı açmadan gönderebilirim/);
  assert.ok(p.onay);
  const q = hazirla("WhatsApp'tan Zeynep'e geliyorum yaz");
  assert.match(q.say, /WhatsApp mesajını hazırlıyorum/);   // bildirim yok → eskisi gibi yazılı açar
});
test('okumadan cevap: kimi kastettiğini sorar; kilitliyken göndermez; okundu işaretleme', () => {
  assert.match(akis().soyle('cevap ver: tamam').say, /Kime cevap vereyim/);
  assert.match(akis({ kilit: true }).hazirla('cevap ver: tamam').say, /kilidini açman/);
  const { soyle, yapilan } = akis();
  soyle('Ahmet ne yazmış');
  assert.match(soyle('okundu olarak işaretle').say, /okundu olarak işaretledim/);
  assert.deepEqual(yapilan[0], ['markRead', 'Ahmet Yılmaz']);
});
