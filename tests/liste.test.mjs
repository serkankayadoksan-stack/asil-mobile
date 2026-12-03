// Aşama 7 — listeler, notlar, hafıza düzeltme.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const A = new URL('../app/src/main/assets/asil-app/', import.meta.url).pathname;
function kur() {
  const ctx = { console, JSON, Math, Date, String, Number, RegExp, Array, Object, localStorage: null };
  ctx.window = ctx; ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of ['tr-words.js', 'baglam.js', 'listeler.js']) vm.runInContext(fs.readFileSync(A + f, 'utf8'), ctx, { filename: f });
  let depo = null; const L = ctx.AsilListe;
  L._test.kur({ oku: () => depo, yaz: (s) => { depo = s; } }, () => 1796200000000);
  const s = (t) => { const c = L.parse(t); return c ? L.isle(c) : null; };
  return { s, L, depo: () => JSON.parse(depo) };
}

test('market listesi: ekle, tekrar ekleme, oku, aldım, çıkar, temizle', () => {
  const { s, depo } = kur();
  assert.match(s('market listesine süt, ekmek ve 2 kilo domates ekle').text, /^Süt, Ekmek ve 2 kilo domates market listesine eklendi\{ A\}\. Listede 3 öğe var\.$/);
  assert.match(s('listeye süt ekle').text, /süt zaten listede/);
  assert.match(s('yumurtayı market listesine ekle').text, /^Yumurta market listesine eklendi/);
  assert.match(s('market listemi oku').text, /Market listesinde 4 öğe var: süt, ekmek, 2 kilo domates ve yumurta\./);
  assert.match(s('sütü aldım').text, /süt işaretlendi ✓\{ A\}\. Market listesinde 3 öğe kaldı/);
  assert.match(s('listeden domatesi çıkar').text, /2 kilo domates listeden çıkarıldı/);
  assert.equal(s('peyniri aldım'), null);   // listede yok → normal akış
  assert.match(s('ne almam lazım').text, /2 öğe var: ekmek ve yumurta/);
  assert.match(s('alınanları temizle').text, /1 işaretli öğeyi temizledim/);
  const t = s('market listesini temizle');
  assert.match(t.text, /Market listesindeki 2 öğenin hepsi silinsin mi/); assert.equal(depo().listeler.market.length, 2);
  assert.match(t.onay.run().say, /temizlendi/); assert.equal(depo().listeler.market.length, 0);
});
test('yapılacaklar ve özel liste', () => {
  const { s } = kur();
  assert.match(s('yapılacaklara faturayı öde ve kargoyu al ekle').text, /Faturayı öde ve Kargoyu al yapılacaklara eklendi/);
  assert.match(s('faturayı öde tamam').text, /işaretlendi ✓.*Yapılacaklarda 1 öğe kaldı/);
  assert.match(s('tatil listesi oluştur').text, /Tatil listesi hazır/);
  assert.match(s('tatil listesine pasaport ekle').text, /Pasaport tatil listesine eklendi/);
  assert.match(s('listelerim').text, /Market listesi \(0\), Yapılacaklar \(1\) ve Tatil listesi \(1\)/);
  assert.match(s('bavul listemi oku').text, /"bavul" adında bir listen yok/);
});
test('listeyi göndermek WhatsApp mesajına yönlendirir', () => {
  const { s } = kur();
  s('market listesine süt ve ekmek ekle');
  assert.equal(s('market listesini eşime gönder').yonlendir, "WhatsApp'tan eşime Market listesi: süt, ekmek yaz");
  assert.equal(s('listeyi SMS ile Ahmet\'e gönder').yonlendir, "ahmet'e SMS ile Market listesi: süt, ekmek yaz");
});
test('notlar: al, oku, ara, sil; hassas bilgi yazılmaz', () => {
  const { s } = kur();
  assert.match(s('not al: kombi servisi perşembe gelecek').text, /Not aldım\{ A\}: "Kombi servisi perşembe gelecek"/);
  assert.match(s('arabanın lastiği değişecek diye not al').text, /"Arabanın lastiği değişecek"/);
  assert.match(s('notlarımı oku').text, /2 notun var.*"Arabanın lastiği değişecek", "Kombi servisi perşembe gelecek"/);
  assert.match(s('kombi ile ilgili notlarım').text, /Notun: "Kombi servisi perşembe gelecek"/);
  assert.match(s('son notu sil').text, /Son notu sildim.*lastiği/);
  assert.match(s('not al: kart şifresi 4321').text, /güvenlik için not almıyorum/);
});
test('hafıza düzeltme: etiket kaldırma, ad güncelleme, hafızadan silme, kişi sorusu', async () => {
  const { kisiselHafizaOlustur } = await import(A + 'telefon/hafiza/kisisel-hafiza.mjs');
  let d = null; const H = kisiselHafizaOlustur({ depo: { oku: () => d, yaz: (s) => { d = s; } } });
  const y = (t) => H.isle(H.ayristir(t));
  y('Gökmen müşterim'); y('eşimin adı Ayşe'); y('bunu hatırla: Gökmen pazartesi dönecek');
  assert.match(y('Gökmen hakkında ne biliyorsun').konusma, /Gökmen: müşteri; Gökmen pazartesi dönecek/);
  assert.match(y('Gökmen müşterim değil').konusma, /Sildim: Gökmen: müşteri/);
  assert.match(y('Gökmen hakkında ne biliyorsun').konusma, /^Gökmen: Gökmen pazartesi dönecek\.$/);
  assert.match(y('eşimin adı Ayşe değil Selin').konusma, /Güncelledim \(önceden Ayşe\)/);
  assert.match(y('hafızadan Gökmeni sil').konusma, /Sildim/);
  assert.equal(y('Mehmet hakkında ne biliyorsun'), null);   // bilgi yoksa normal akış
});
