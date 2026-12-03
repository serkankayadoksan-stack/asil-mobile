// Eğitim raporu: her yetenek için eğitim ve sınav setinde doğru anlama oranı.
// Çalıştır: node tests/egitim/rapor.mjs            (özet)
//           node tests/egitim/rapor.mjs --hatalar  (yanlış anlaşılan cümleler)
//           node tests/egitim/rapor.mjs --md > tests/egitim/RAPOR.md
import { karar, uyar } from './karar.mjs';
import { VERI } from './veri.mjs';
import { SINAV2 } from './sinav2.mjs';

const kat = (s) => String(s || '').toLocaleLowerCase('tr-TR').replace(/['’]/g, '').trim();

/** Alan kontrolü: kişi ve mesaj metni (köprü: who/text, motor: kisi/metin) */
function alanlarUyar(k, beklenen) {
  if (!beklenen) return true;
  const v = k.veri || {};
  const al = { ...(v.arama || {}), ...v, kisi: v.kisi ?? v.who ?? v.hedef?.ad, metin: v.metin ?? v.text };
  return Object.entries(beklenen).every(([a, d]) => kat(al[a]).startsWith(kat(d)) || kat(al[a]).replace(/(?:y?[ae]|y?[ıiuü])$/, '') === kat(d));
}

export function olc() {
  const sonuc = [];
  for (const [yetenek, { egitim = [], sinav = [] }] of Object.entries(VERI)) {
    for (const [set, liste] of [['egitim', egitim], ['sinav', sinav], ['sinav2', SINAV2[yetenek] || []]]) {
      for (const o of liste) {
        const [metin, beklenen = yetenek, alanlar] = Array.isArray(o) ? o : [o];
        const k = karar(metin);
        const ok = uyar(beklenen, k.etiket) && alanlarUyar(k, alanlar);
        sonuc.push({ yetenek, set, metin, beklenen, bulunan: k.etiket, yol: k.yol, ok, alanHatasi: uyar(beklenen, k.etiket) && !ok });
      }
    }
  }
  return sonuc;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const s = olc();
  const md = process.argv.includes('--md');
  const yuzde = (a, b) => (b ? Math.round((100 * a) / b) : 100);
  const satirlar = [];
  for (const y of Object.keys(VERI)) {
    const e = s.filter((x) => x.yetenek === y && x.set === 'egitim'), n = s.filter((x) => x.yetenek === y && x.set === 'sinav');
    const eo = e.filter((x) => x.ok).length, no = n.filter((x) => x.ok).length;
    satirlar.push([y, `${eo}/${e.length}`, `%${yuzde(eo, e.length)}`, `${no}/${n.length}`, `%${yuzde(no, n.length)}`]);
  }
  const E = s.filter((x) => x.set === 'egitim'), N = s.filter((x) => x.set === 'sinav'), N2 = s.filter((x) => x.set === 'sinav2');
  const n2T = N2.filter((x) => x.ok).length;
  const eT = E.filter((x) => x.ok).length, nT = N.filter((x) => x.ok).length;
  if (md) {
    console.log('# Aşil Mobile — eğitim raporu\n');
    console.log(`Toplam: eğitim **${eT}/${E.length} (%${yuzde(eT, E.length)})**, sınav **${nT}/${N.length} (%${yuzde(nT, N.length)})**, sınav-2 **${n2T}/${N2.length} (%${yuzde(n2T, N2.length)})**\n`);
    console.log('| Yetenek | Eğitim | % | Sınav | % |\n|---|---|---|---|---|');
    satirlar.forEach((r) => console.log(`| ${r.join(' | ')} |`));
  } else {
    satirlar.forEach((r) => console.log(r[0].padEnd(20), 'eğitim', r[1].padStart(7), r[2].padStart(5), '  sınav', r[3].padStart(6), r[4].padStart(5)));
    console.log(`\nTOPLAM eğitim ${eT}/${E.length} (%${yuzde(eT, E.length)})  sınav ${nT}/${N.length} (%${yuzde(nT, N.length)})  sınav-2 ${n2T}/${N2.length} (%${yuzde(n2T, N2.length)})`);
  }
  if (process.argv.includes('--hatalar')) {
    console.log('\nYANLIŞ ANLAŞILANLAR:');
    for (const x of s.filter((x) => !x.ok)) console.log(`[${x.set}] ${x.yetenek}: "${x.metin}" → ${x.bulunan}${x.alanHatasi ? ' (alan)' : ''} (${x.yol})`);
  }
}
