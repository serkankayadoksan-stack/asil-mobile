// Çoklu görev bölücü: "Yarın beni sekizde uyandır, dokuzda Serhat'ı aramamı hatırlat ve bugünkü 1.500 TL
// benzin giderini finansa işle" -> 3 bağımsız görev. Tamamlanmamış parçalar komşusuyla birleştirilir
// ("YouTube'u aç ve caz müziği bul" tek görevdir). Önceki görevin günü sonrakilere taşınır.

import { normal, katla } from './metin.mjs';
import { tarihSaatCoz } from './tarih-saat.mjs';

const AYIRICI = /(\s*[,;]\s*|\s+ve\s+|\s+ayrıca\s+|\s+sonra da\s+|\s+daha sonra\s+|\s+ardından\s+|\s+bir de\s+|\s+sonra\s+)/;

/** Finans motorunun anlayacağı türden tam bir cümle mi? (fiil veya soru içerir) */
export function finansGorevi(f) {
  const islem = /\b(ekle|kaydet|isle|gir|yaz|odendi|odedim|sil|degistir|guncelle|kur|hatirlat)\w*/.test(f);
  const finansNesne = /\b(tl|lira|para|gider|gelir|harca|masraf|fatura|kira|aidat|market|benzin|yakit|elektrik|dogalgaz|finans|finance|butce|bakiye|maas|komisyon|kazan|odeme|odedi|verdi|abonelik|taksit|kredi|havale|eft|ucret)\w*/.test(f) || /\[tutar/.test(f);
  const soru = /(\bne kadar|\bkac\b|\bhangi|\bmi\b|\bmu\b|\bnedir|\bgoster|\blistele|\bkarsilastir|\bkiyasla|\bdurum|\bne\b|\bnasil|\bneye|\bnereye|\ben (cok|fazla)|\bgore\b)/.test(f);
  return finansNesne && (islem || soru);
}

/**
 * @param {string} metin
 * @param {{telefonAyristir:(m:string, o?:object)=>object|null, simdi?:Date}} o
 * @returns {Array<{metin:string, tur:'telefon'|'finans'|'bilinmiyor', komut?:object}>}
 */
export function gorevleriBol(metin, { telefonAyristir, simdi = new Date() }) {
  const ham = String(metin ?? '').trim();
  const parcalar = ham.split(AYIRICI);
  // split ayırıcıları da döndürür: [p0, a0, p1, a1, p2]
  const metinler = []; const ayiricilar = [];
  for (let i = 0; i < parcalar.length; i++) (i % 2 === 0 ? metinler : ayiricilar).push(parcalar[i]);

  const sinifla = (m, varsayilanTarih) => {
    const f = katla(normal(m));
    const komut = telefonAyristir(m, { simdi, varsayilanTarih });
    if (komut) return { tur: 'telefon', komut };
    if (finansGorevi(f)) return { tur: 'finans' };
    return null;
  };

  // Birleştirme: tamamlanmış (sınıflanabilen) iki parça arasında böl; değilse birleştir
  const gruplar = [];
  let tampon = metinler[0] || '';
  for (let i = 1; i < metinler.length; i++) {
    const sonraki = metinler[i];
    if (!sonraki.trim()) { tampon += ayiricilar[i - 1]; continue; }
    if (sinifla(tampon) && sinifla(sonraki)) { gruplar.push(tampon); tampon = sonraki; }
    else tampon = `${tampon}${ayiricilar[i - 1]}${sonraki}`;
  }
  if (tampon.trim()) gruplar.push(tampon);

  // Gün bağlamını taşı: "yarın ... sekizde, dokuzda ..." -> ikinci görev de yarın
  let sonTarih = null;
  return gruplar.map((g) => {
    const m = g.trim();
    const f = katla(normal(m));
    const t = tarihSaatCoz(f, { simdi });
    const s = sinifla(m, t.gunBelirtildi ? undefined : sonTarih) || { tur: 'bilinmiyor' };
    if (t.gunBelirtildi) sonTarih = t.tarih;
    else if (s.komut?.tarih) sonTarih = s.komut.tarih;
    return { metin: m, ...s };
  });
}
