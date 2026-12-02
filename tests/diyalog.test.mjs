// Aşama 2 kapısı: bağlam, düzeltme, netleştirme ve ses tanıma düzeltmesi — çok turlu konuşmalar.
// Ayrıntı: node tests/egitim/diyalog.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { DIYALOG_EGITIM, DIYALOG_SINAV, DIYALOG_SINAV2, oynat } from './egitim/diyalog.mjs';

for (const [ad, liste, esik] of [['eğitim', DIYALOG_EGITIM, 1], ['sınav', DIYALOG_SINAV, 0.95], ['kör sınav', DIYALOG_SINAV2, 0.9]]) {
  test(`diyalog ${ad}: en az %${esik * 100}`, () => {
    const sonuc = liste.map((s) => oynat(s));
    const hatali = sonuc.filter((t) => !t.every((x) => x.ok)).map((t) => t.map((x) => `${x.soz} → ${x.bulunan}`).join(' | '));
    assert.ok((liste.length - hatali.length) / liste.length >= esik, hatali.join('\n'));
  });
}

test('bağlam 10 dakika sonra unutulur, zamir soru doğurur', async () => {
  const B = globalThis.AsilBaglam;
  const ctx = { kisi: 'Ahmet Yılmaz', zaman: Date.now() - 11 * 60 * 1000 };
  assert.match(B.once('onu ara', ctx).soru, /Kimi kastettiğini/);
});

test('başka bir onay beklenirken netleştirme cevabı aranmaz', () => {
  const B = globalThis.AsilBaglam;
  const ctx = { bekleyen: { tur: 'ara', zaman: Date.now() } };
  assert.equal(B.once('evet', ctx, { mesgul: true }), null);
});
