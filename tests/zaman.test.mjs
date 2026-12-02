// Aşama 5 — zaman: günlük özet, takvim okuma / bulma / taşıma / silme, alarm, hatırlatma erteleme.
import test from 'node:test';
import assert from 'node:assert/strict';
import { kur, SIMDI } from './yardimci/kopru.mjs';

const sa = 3600e3, gun = 24 * sa;
const g0 = new Date(SIMDI); g0.setHours(0, 0, 0, 0); const BUGUN = g0.getTime();   // SIMDI = 2 Aralık 2026 Çarşamba 15:00
const ETK = [
  { id: 1, baslik: 'Gökmen ile görüşme', bas: BUGUN + 17 * sa, bit: BUGUN + 18 * sa, tumGun: false, yer: 'Ofis' },
  { id: 2, baslik: 'Tapu randevusu', bas: BUGUN + gun + 10 * sa, bit: BUGUN + gun + 11 * sa, tumGun: false, yer: 'Tepebaşı Tapu' },
  { id: 3, baslik: 'Ekip toplantısı', bas: BUGUN + gun + 14 * sa, bit: BUGUN + gun + 15 * sa, tumGun: false, yer: '' },
  { id: 4, baslik: 'Doğum günü', bas: BUGUN + 3 * gun, bit: BUGUN + 4 * gun, tumGun: true, yer: '' },
];
const HAT = [{ id: 'h1', at: BUGUN + 19 * sa, text: 'Faturayı yatır' }, { id: 'h2', at: BUGUN + gun + 9 * sa, text: '📨 WhatsApp\'tan Ahmet\'e günaydın yaz' }];
const k = (o = {}) => kur({ etkinlikler: ETK, hatirlatmalar: HAT, okunmamis: [], ...o });

test('günlük özet: takvim + hatırlatma + cevapsız arama', () => {
  const p = k().hazirla('bugün neler var');
  assert.match(p.say, /^Bugün 1 etkinliğin var: 17:00 Gökmen ile görüşme; 1 hatırlatman var: 19:00 Faturayı yatır; 1 cevapsız araman var \(Mehmet Demir\)\.$/);
  const y = k().hazirla('yarın neler var');
  assert.match(y.say, /^Yarın 2 etkinliğin var: 10:00 Tapu randevusu, 14:00 Ekip toplantısı; 1 hatırlatman var: 09:00 mesaj: WhatsApp'tan Ahmet'e günaydın yaz\.$/);
});
test('takvim okuma: bugün / yarın / bu hafta / boş muyum / sıradaki', () => {
  const { hazirla } = k();
  assert.match(hazirla('bugün takvimimde ne var').say, /Bugün 1 etkinliğin var: 17:00 Gökmen ile görüşme/);
  assert.match(hazirla('yarın takvimimde neler var').say, /Yarın 2 etkinliğin var: 10:00 Tapu randevusu, 14:00 Ekip toplantısı/);
  assert.match(hazirla('yarın boş muyum').say, /Yarın 2 etkinliğin var: .* Bunların dışında boşsun/);
  assert.match(hazirla('sonraki toplantım ne zaman').say, /Sıradaki etkinliğin bugün 17:00: Gökmen ile görüşme, Ofis/);
  assert.match(hazirla('bu hafta toplantılarım').say, /Bu hafta 1 etkinliğin var: yarın 14:00 Ekip toplantısı/);
});
test('etkinlik bulma: "tapu randevusu ne zaman", "Gökmen ile toplantım ne zaman"', () => {
  const { hazirla } = k();
  assert.match(hazirla('tapu randevusu ne zaman').say, /Tapu randevusu yarın 10:00, Tepebaşı Tapu/);
  assert.match(hazirla('Gökmen ile görüşmem ne zaman').say, /Gökmen ile görüşme bugün 17:00/);
});
test('taşıma: onay ister, onayda süre korunarak taşır', () => {
  const { hazirla, yapilan } = k();
  const p = hazirla("Gökmen ile görüşmeyi 18'e al");
  assert.match(p.say, /Gökmen ile görüşme \(bugün 17:00\) etkinliğini bugün 18:00 olarak taşıyayım mı/);
  assert.equal(yapilan.length, 0);
  assert.match(p.onay.run().say, /Taşıdım/);
  assert.deepEqual(yapilan[0], ['calMove', 1, BUGUN + 18 * sa]);
  assert.match(hazirla('tapu randevusunu cumaya taşı').say, /Tapu randevusu \(yarın 10:00\) etkinliğini 4 Aralık Cuma 10:00 olarak/);
  assert.match(hazirla('tapu randevusunu bir saat ertele').say, /yarın 11:00 olarak taşıyayım mı/);
});
test('silme: onay ister; birden çok eşleşmede hangisi diye sorar', () => {
  const { hazirla, yapilan } = k();
  const p = hazirla('tapu randevusunu iptal et');
  assert.match(p.say, /Tapu randevusu \(yarın 10:00\) etkinliğini takviminden sileyim mi/);
  p.onay.run(); assert.deepEqual(yapilan[0], ['calDelete', 2]);
  assert.match(hazirla('yarınki etkinliği sil').say, /2 etkinlik buldum: .* Hangisi/);
  assert.match(hazirla('noter randevusunu sil').say, /"noter" ile ilgili bir etkinlik bulamadım/);
});
test('izin / kilit', () => {
  assert.match(k({ takvimIzin: false }).hazirla('bugün takvimimde ne var').say, /izin vermen gerekiyor/);
  assert.equal(k({ takvimIzin: false }).hazirla('bugün takvimimde ne var').card.actions[0].act, 'perm:takvim');
  assert.match(k({ kilit: true }).hazirla('bugün neler var').say, /kilidini açman/);
});
test('alarm: listeyi saat uygulamasında açar, saatli iptal', () => {
  const { hazirla, yapilan } = k();
  hazirla('alarmlarımı göster').run(); assert.deepEqual(yapilan[0], ['showAlarms']);
  const p = hazirla("7'deki alarmı iptal et"); assert.match(p.say, /07:00 alarmını/); p.run(); assert.deepEqual(yapilan[1], ['dismissAlarm', 7, 0]);
  hazirla('alarmı kapat').run(); assert.deepEqual(yapilan[2], ['dismissAlarm', -1, 0]);
});
test('yeni zaman hesabı ve hatırlatma ayrıştırma', () => {
  const { P, ctx } = k();
  assert.equal(P.yeniZaman("3'e", BUGUN + 10 * sa), BUGUN + gun + 15 * sa);         // 15:00 geçti → yarın 15:00
  assert.equal(P.yeniZaman("yarın 11'e", BUGUN + 17 * sa), BUGUN + gun + 11 * sa);
  assert.equal(P.yeniZaman('cumaya', BUGUN + 17 * sa), BUGUN + 2 * gun + 17 * sa);
  assert.equal(P.yeniZaman('30 dakika', BUGUN + 17 * sa), BUGUN + 17.5 * sa);
  const R = ctx.AsilReminder;
  assert.equal(JSON.stringify(R.parse('fatura hatırlatmasını sil')), JSON.stringify({ kind: 'cancel', all: false, match: 'fatura' }));
  assert.equal(R.parse('hatırlatmayı yarına ertele').to, 'yarına');
  assert.equal(R.parse('15 dakika ertele').to, '15 dakika');
  assert.equal(R.parse('tüm hatırlatmaları sil').all, true);
});
