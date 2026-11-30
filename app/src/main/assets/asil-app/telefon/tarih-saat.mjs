// Türkçe tarih/saat çözücü (telefon komutları). Girdi katlanmış metindir (ş->s, ı->i ...).
// "yarın sabah yedi buçukta", "pazartesi saat 14.00", "dokuzda", "akşam 9'da", "3 aralık 10:00", "2 gün sonra"

import { sayiOku } from './metin.mjs';

const GUNLER = ['pazar', 'pazartesi', 'sali', 'carsamba', 'persembe', 'cuma', 'cumartesi']; // JS getDay sırası
const AYLAR = ['ocak', 'subat', 'mart', 'nisan', 'mayis', 'haziran', 'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'aralik'];
const SAAT_KELIME = '(?:on iki|on bir|bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on)';
const EK = "(?:'?\\s*(?:de|da|te|ta|ye|ya|e|a))";

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * @param {string} f  katlanmış metin
 * @param {{simdi?: Date, ogledenSonraVarsay?: boolean}} o
 *   ogledenSonraVarsay: toplantı/hatırlatıcıda "3'te" -> 15:00 (sabah denmediyse, 1–7 arası)
 * @returns {{tarih:string|null, saat:number|null, dakika:number, gunBelirtildi:boolean, saatBelirtildi:boolean}}
 */
export function tarihSaatCoz(f, { simdi = new Date(), ogledenSonraVarsay = false } = {}) {
  let gun = null; // Date
  const bugun = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate());
  const ekle = (n) => { const d = new Date(bugun); d.setDate(d.getDate() + n); return d; };

  // --- Gün ---
  let m;
  if (/\b(yarindan sonra|obur gun)\b/.test(f)) gun = ekle(2);
  else if (/\byarin/.test(f)) gun = ekle(1);
  else if (/\bbugun|\bbu (aksam|sabah|gece|ogle)/.test(f)) gun = ekle(0);
  else if ((m = f.match(/\b(\d{1,2}|bir|iki|uc|dort|bes|alti|yedi)\s+gun\s+sonra/))) gun = ekle(sayiOku(m[1]) || 0);
  else if ((m = f.match(/\b(\d{1,2})[./](\d{1,2})(?:[./](\d{4}))?\b/)) && +m[2] >= 1 && +m[2] <= 12) {
    gun = new Date(m[3] ? +m[3] : bugun.getFullYear(), +m[2] - 1, +m[1]);
    if (!m[3] && gun < bugun) gun.setFullYear(gun.getFullYear() + 1);
  } else if ((m = f.match(new RegExp(`\\b(\\d{1,2})\\s+(${AYLAR.join('|')})`)))) {
    gun = new Date(bugun.getFullYear(), AYLAR.indexOf(m[2]), +m[1]);
    if (gun < bugun) gun.setFullYear(gun.getFullYear() + 1);
  } else {
    // haftanın günü (en uzun eşleşme önce: "cumartesi" > "cuma", "pazartesi" > "pazar")
    const sirali = [...GUNLER].map((g, i) => [g, i]).sort((a, b) => b[0].length - a[0].length);
    for (const [g, i] of sirali) {
      if (new RegExp(`\\b${g}`).test(f)) {
        let fark = (i - bugun.getDay() + 7) % 7;
        if (fark === 0) fark = 7; // "pazartesi" bugün pazartesiyse gelecek hafta
        if (/\bhaftaya\b|\bgelecek hafta\b/.test(f) && fark < 7) fark += 7;
        gun = ekle(fark);
        break;
      }
    }
  }

  // --- Saat ---
  let saat = null; let dakika = 0; let saatBelirtildi = false;
  if ((m = f.match(/\b(\d{1,2})[:.](\d{2})\b/))) { saat = +m[1]; dakika = +m[2]; saatBelirtildi = true; }
  else if ((m = f.match(new RegExp(`\\bsaat\\s+(\\d{1,2}|${SAAT_KELIME})(\\s+bucu[kg]\\w*)?`)))) { saat = sayiOku(m[1]); if (m[2]) dakika = 30; saatBelirtildi = true; }
  else if ((m = f.match(new RegExp(`\\b(\\d{1,2})${EK}(?:\\s|$)`)))) { saat = +m[1]; saatBelirtildi = true; }
  else if ((m = f.match(new RegExp(`\\b(\\d{1,2}|${SAAT_KELIME})\\s+bucu[kg]\\w*`)))) { saat = sayiOku(m[1]); dakika = 30; saatBelirtildi = true; }
  else if ((m = f.match(new RegExp(`\\b(${SAAT_KELIME})(?:de|da|te|ta|ye|ya|e|a)\\b`)))) { saat = sayiOku(m[1]); saatBelirtildi = true; }
  else if ((m = f.match(new RegExp(`\\b(sabah|aksam|gece|ogle(?:den sonra)?)\\s+(\\d{1,2}|${SAAT_KELIME})\\b`)))) { saat = sayiOku(m[2]); saatBelirtildi = true; }
  if (saat != null && /\bceyrek\s+gece/.test(f)) dakika = 15;

  if (saat != null) {
    const sabah = /\bsabah/.test(f);
    if (/\b(aksam|ogleden sonra)\b/.test(f) && saat < 12) saat += 12;
    else if (/\bgece\b/.test(f) && saat >= 7 && saat < 12) saat += 12;
    else if (/\bogle(n|yin)?\b/.test(f) && saat < 6) saat += 12;
    else if (ogledenSonraVarsay && !sabah && saat >= 1 && saat <= 7) saat += 12;
    if (saat > 23 || dakika > 59) { saat = null; saatBelirtildi = false; }
  }

  return { tarih: gun ? iso(gun) : null, saat, dakika, gunBelirtildi: !!gun, saatBelirtildi };
}

/** tarih + saat -> epoch ms (yerel saat) */
export function zamanMs(tarih, saat, dakika = 0) {
  const [y, a, g] = tarih.split('-').map(Number);
  return new Date(y, a - 1, g, saat, dakika, 0, 0).getTime();
}

/** Belirtilmeyen gün: saat bugün geçtiyse yarın */
export function enYakinTarih(saat, dakika, simdi = new Date()) {
  const d = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate(), saat, dakika);
  if (d <= simdi) d.setDate(d.getDate() + 1);
  return iso(d);
}

/** "yarın 07:30", "pazartesi 14:00", "3 Aralık 10:00" */
export function zamanEtiketi(tarih, saat, dakika, simdi = new Date()) {
  const bugun = iso(simdi);
  const yarinD = new Date(simdi); yarinD.setDate(yarinD.getDate() + 1);
  const [y, a, g] = tarih.split('-').map(Number);
  const d = new Date(y, a - 1, g);
  const fark = Math.round((d - new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate())) / 86400000);
  const GUN_TR = ['pazar', 'pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi'];
  const AY_TR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const gunMetni = tarih === bugun ? 'bugün' : tarih === iso(yarinD) ? 'yarın' : fark > 0 && fark < 7 ? GUN_TR[d.getDay()] : `${g} ${AY_TR[a - 1]}`;
  return saat == null ? gunMetni : `${gunMetni} ${pad(saat)}:${pad(dakika)}`;
}
