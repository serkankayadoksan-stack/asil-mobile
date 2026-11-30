// Dönem çözümleyici: göreli dönemleri (geçen ay, son 3 ay...) gerçek tarih aralığına çevirir.
// Tüm tarihler 'YYYY-MM-DD' metni; saat dilimi kayması olmaması için UTC aritmetiği kullanılır.

import { LIMITLER } from './intent-schema.mjs';

export function bugunIstanbul(now = new Date()) {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
  return p; // en-CA biçimi zaten YYYY-MM-DD
}

const pad = (n) => String(n).padStart(2, '0');
export const fmt = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

export function parseISO(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return { y, m, d };
}

export function gecerliTarih(s) {
  return parseISO(s) !== null;
}

export function ayinSonGunu(y, m) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

function toDate({ y, m, d }) {
  return new Date(Date.UTC(y, m - 1, d));
}

function fromDate(dt) {
  return fmt(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function gunEkle(iso, gun) {
  const dt = toDate(parseISO(iso));
  dt.setUTCDate(dt.getUTCDate() + gun);
  return fromDate(dt);
}

export function ayEkle(y, m, delta) {
  const toplam = y * 12 + (m - 1) + delta;
  return { y: Math.floor(toplam / 12), m: (toplam % 12) + 1 };
}

export function gunFarki(a, b) {
  return Math.round((toDate(parseISO(b)) - toDate(parseISO(a))) / 86400000);
}

function ayAraligi(y, m) {
  return { baslangic: fmt(y, m, 1), bitis: fmt(y, m, ayinSonGunu(y, m)) };
}

function haftaBasi(iso) {
  const dt = toDate(parseISO(iso));
  const gun = (dt.getUTCDay() + 6) % 7; // Pazartesi = 0
  dt.setUTCDate(dt.getUTCDate() - gun);
  return fromDate(dt);
}

/**
 * @param {{donem:string,n?:number,baslangic?:string,bitis?:string}} p
 * @param {string} bugun YYYY-MM-DD
 * @returns {{baslangic:string,bitis:string}|null}
 */
export function donemCoz(p, bugun) {
  if (!p || !p.donem) return null;
  const t = parseISO(bugun);
  if (!t) throw new Error('Geçersiz bugün tarihi');
  switch (p.donem) {
    case 'bugun': return { baslangic: bugun, bitis: bugun };
    case 'dun': { const d = gunEkle(bugun, -1); return { baslangic: d, bitis: d }; }
    case 'bu_hafta': { const b = haftaBasi(bugun); return { baslangic: b, bitis: gunEkle(b, 6) }; }
    case 'gecen_hafta': { const b = gunEkle(haftaBasi(bugun), -7); return { baslangic: b, bitis: gunEkle(b, 6) }; }
    case 'gelecek_hafta': { const b = gunEkle(haftaBasi(bugun), 7); return { baslangic: b, bitis: gunEkle(b, 6) }; }
    case 'bu_ay': return ayAraligi(t.y, t.m);
    case 'gecen_ay': { const a = ayEkle(t.y, t.m, -1); return ayAraligi(a.y, a.m); }
    case 'gelecek_ay': { const a = ayEkle(t.y, t.m, 1); return ayAraligi(a.y, a.m); }
    case 'bu_yil': return { baslangic: fmt(t.y, 1, 1), bitis: fmt(t.y, 12, 31) };
    case 'gecen_yil': return { baslangic: fmt(t.y - 1, 1, 1), bitis: fmt(t.y - 1, 12, 31) };
    case 'son_n_gun': {
      const n = sinirliN(p.n); if (!n) return null;
      return { baslangic: gunEkle(bugun, -(n - 1)), bitis: bugun };
    }
    case 'son_n_ay': {
      // İçinde bulunulan ay dahil: son 3 ay = eylül başı .. bugün (bugün kasımsa)
      const n = sinirliN(p.n); if (!n) return null;
      const a = ayEkle(t.y, t.m, -(n - 1));
      return { baslangic: fmt(a.y, a.m, 1), bitis: bugun };
    }
    case 'ozel':
      if (!gecerliTarih(p.baslangic) || !gecerliTarih(p.bitis)) return null;
      return { baslangic: p.baslangic, bitis: p.bitis };
    default: return null;
  }
}

function sinirliN(n) {
  return Number.isInteger(n) && n >= 1 && n <= LIMITLER.maxN ? n : null;
}

/** Bir aralığı aynı uzunlukta geriye kaydırır; tam ay aralıkları ay bazında kayar. */
export function oncekiDonem({ baslangic, bitis }) {
  const b = parseISO(baslangic); const e = parseISO(bitis);
  const tamAy = b.d === 1 && e.d === ayinSonGunu(e.y, e.m);
  if (tamAy) {
    const aySayisi = (e.y * 12 + e.m) - (b.y * 12 + b.m) + 1;
    const yb = ayEkle(b.y, b.m, -aySayisi); const ye = ayEkle(e.y, e.m, -aySayisi);
    return { baslangic: fmt(yb.y, yb.m, 1), bitis: fmt(ye.y, ye.m, ayinSonGunu(ye.y, ye.m)) };
  }
  const uzunluk = gunFarki(baslangic, bitis) + 1;
  return { baslangic: gunEkle(baslangic, -uzunluk), bitis: gunEkle(baslangic, -1) };
}

/** Geçen yılın aynı aralığı. */
export function gecenYilAyni({ baslangic, bitis }) {
  const b = parseISO(baslangic); const e = parseISO(bitis);
  const eGun = Math.min(e.d, ayinSonGunu(e.y - 1, e.m));
  return { baslangic: fmt(b.y - 1, b.m, Math.min(b.d, ayinSonGunu(b.y - 1, b.m))), bitis: fmt(e.y - 1, e.m, eGun) };
}

const AY_ADLARI = ['ocak', 'subat', 'mart', 'nisan', 'mayis', 'haziran', 'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'aralik'];
export const AY_ADLARI_TR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];

/** Katlanmış metinde ay adı -> 1..12. "martta", "eylulde", "ekim'in" gibi ekleri kapsar. */
export function ayNumarasi(kelime) {
  const i = AY_ADLARI.findIndex((a) => kelime.startsWith(a));
  return i >= 0 ? i + 1 : null;
}

export const AY_KALIBI = `(${AY_ADLARI.join('|')})[a-z']*`;

/** Yıl belirtilmemiş ay: gelecekteyse geçen yıl kabul edilir (harcama soruları geçmişe bakar). */
export function yilsizAy(ay, bugun, { gelecegeBak = false } = {}) {
  const t = parseISO(bugun);
  let y = t.y;
  if (!gelecegeBak && ay > t.m) y -= 1;
  if (gelecegeBak && ay < t.m) y += 1;
  return y;
}

/** İnsan için okunur etiket: "Ekim 2026", "1–15 Ekim 2026" */
export function aralikEtiketi({ baslangic, bitis }) {
  const b = parseISO(baslangic); const e = parseISO(bitis);
  if (!b || !e) return '';
  if (b.d === 1 && e.d === ayinSonGunu(e.y, e.m) && b.y === e.y && b.m === e.m) return `${AY_ADLARI_TR[b.m - 1]} ${b.y}`;
  if (b.d === 1 && b.m === 1 && e.m === 12 && e.d === 31 && b.y === e.y) return `${b.y} yılı`;
  if (baslangic === bitis) return `${b.d} ${AY_ADLARI_TR[b.m - 1]} ${b.y}`;
  const sol = b.y === e.y ? `${b.d} ${AY_ADLARI_TR[b.m - 1]}` : `${b.d} ${AY_ADLARI_TR[b.m - 1]} ${b.y}`;
  return `${sol} – ${e.d} ${AY_ADLARI_TR[e.m - 1]} ${e.y}`;
}
