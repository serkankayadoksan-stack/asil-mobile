// Aşama 8.1 — belge içinde arama: alıntı, sıralama, bulunan dosyayı açma / paylaşma / gönderme.
import test from 'node:test';
import assert from 'node:assert/strict';
import { kur } from './yardimci/kopru.mjs';
import { alintiCikar, ilgiPuani } from '../app/src/main/assets/asil-app/telefon/arama/derin-arama.mjs';
import { derinAramaAyristir } from '../app/src/main/assets/asil-app/telefon/arama/arama-ayristirici.mjs';

const UZUN = 'Bu sözleşme taraflar arasında imzalanmıştır. Kiracı aylık kira bedelini her ayın beşinde öder. Kiracı depozito olarak iki kira bedeli tutarını peşin olarak ev sahibine teslim eder ve bu tutar tahliyede iade edilir. Diğer hükümler genel hükümlere tabidir.';
const DOSYALAR = [
  { ad: 'kira_sozlesmesi.pdf', uri: 'content://belge/1' },
  { ad: 'tapu.jpg', uri: 'content://belge/2' },
  { ad: 'aidat.docx', uri: 'content://belge/3' },
];

test('alıntı: terimin geçtiği yerden kısa parça', () => {
  const a = alintiCikar(UZUN, [['depozito']]);
  assert.match(a, /depozito olarak iki kira bedeli/);
  assert.ok(a.startsWith('…') && a.length < 200);
  assert.equal(alintiCikar('', [['x']]), '');
  assert.match(alintiCikar(UZUN, [['bulunmayan']]), /^Bu sözleşme/);
});

test('sıralama: dosya adında geçen terim içerikten ağır basar', () => {
  const t = [['kira']];
  const adda = ilgiPuani({ baslik: 'kira_sozlesmesi.pdf', metin: '' }, t);
  const icerikte = ilgiPuani({ baslik: 'belge.pdf', metin: 'aylık kira bedeli' }, t);
  const ikisinde = ilgiPuani({ baslik: 'kira.pdf', metin: 'kira bedeli' }, t);
  assert.ok(ikisinde > adda && adda > icerikte && icerikte > 0);
  assert.equal(ilgiPuani({ baslik: 'tapu.jpg', metin: 'ada parsel' }, t), 0);
});

test('belge içerik soruları belge kaynağında aranır', () => {
  for (const [c, s] of [['kira sözleşmesinde depozito geçen belge', /depozito/], ['hangi belgede tapu harcı yazıyor', /tapu harci/], ['belgelerimde aidat ara', /aidat/], ['depozito yazan pdf', /depozito/]]) {
    const q = derinAramaAyristir(c);
    assert.ok(q && q.kaynaklar.includes('belge'), c);
    assert.match(q.sorgu, s, c);
  }
  assert.equal(derinAramaAyristir("Ahmet'i ara"), null);
});

test('arama yapılmadan dosya eylemi istenirse yönlendirir', () => {
  assert.match(kur().hazirla('ilkini aç').say, /Önce bir belge ya da fotoğraf arayalım/);
});

test('bulunan dosyayı aç ve paylaş', () => {
  const k = kur(); k.P.dosyalariAyarla(DOSYALAR);
  const p = k.hazirla('ilkini aç'); assert.match(p.say, /kira_sozlesmesi\.pdf dosyasını açıyorum/); p.run();
  assert.deepEqual(k.yapilan.at(-1), ['openFile', 'content://belge/1']);
  k.hazirla('ikincisini paylaş').run(); assert.deepEqual(k.yapilan.at(-1), ['shareFile', 'content://belge/2', '']);
  assert.match(k.hazirla('beşinci belgeyi aç').say, /3 dosya vardı; 5\. dosya yok/);
});

test('dosya göndermek onay ister; kişi rehberden seçilir', () => {
  const k = kur(); k.P.dosyalariAyarla(DOSYALAR);
  const p = k.hazirla("üçüncü belgeyi Zeynep'e gönder");
  assert.match(p.say, /aidat\.docx dosyasını Zeynep'e WhatsApp'tan göndereyim mi/);
  assert.ok(!k.yapilan.some((x) => x[0] === 'shareFile'), 'onaysız gönderilmemeli');
  const s = p.onay.run(); assert.deepEqual(k.yapilan.at(-1), ['shareFile', 'content://belge/3', '05301234567']);
  assert.match(s.say, /Zeynep sohbeti dosya ekli açıldı/);
  assert.match(kur().P._test.prepare({ action: 'fileAct', eylem: 'gonder', sira: 0, who: 'Ahmet' }).say, /arayalım/);
  const k2 = kur(); k2.P.dosyalariAyarla(DOSYALAR);
  assert.match(k2.hazirla("ilkini Ahmet'e gönder").say, /birden çok ahmet var: Ahmet Yılmaz, Ahmet Kaya/i);
  const k3 = kur(); k3.P.dosyalariAyarla(DOSYALAR);
  assert.match(k3.hazirla("ilkini Hüseyin'e gönder").say, /Rehberde hüseyin diye birini bulamadım/i);
});

test('kilitliyken dosya açılmaz', () => {
  const k = kur({ kilit: true }); k.P.dosyalariAyarla(DOSYALAR);
  const p = k.hazirla('ilkini aç'); assert.ok(!p.run || !k.yapilan.length);
  assert.doesNotMatch(p.say, /açıyorum/);
});
