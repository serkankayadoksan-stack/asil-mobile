// Türkçe metin normalleştirici: TTS modelinin doğru okuması için sayıları, tutarları,
// yüzdeleri, tarihleri ve kısaltmaları yazıya çevirir. Saf JS, bağımlılık yok.

const BIRLER = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const ONLAR = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];
const BUYUK = ['', 'bin', 'milyon', 'milyar', 'trilyon'];

function ucBasamak(n) {
  const y = Math.floor(n / 100); const o = Math.floor((n % 100) / 10); const b = n % 10;
  const parca = [];
  if (y) parca.push(y === 1 ? 'yüz' : `${BIRLER[y]} yüz`);
  if (o) parca.push(ONLAR[o]);
  if (b) parca.push(BIRLER[b]);
  return parca.join(' ');
}

/** 1250 -> "bin iki yüz elli" ; 0 -> "sıfır" */
export function sayiYazi(sayi) {
  let n = Math.floor(Math.abs(Number(sayi)));
  if (!Number.isFinite(n)) return String(sayi);
  if (n === 0) return 'sıfır';
  const gruplar = [];
  let i = 0;
  while (n > 0 && i < BUYUK.length) {
    const g = n % 1000;
    if (g) {
      // "bir bin" denmez: "bin"
      const metin = i === 1 && g === 1 ? 'bin' : `${ucBasamak(g)}${BUYUK[i] ? ` ${BUYUK[i]}` : ''}`;
      gruplar.unshift(metin);
    }
    n = Math.floor(n / 1000); i++;
  }
  return (sayi < 0 ? 'eksi ' : '') + gruplar.join(' ');
}

/** "1.250,50" | "1250.5" | "1250" -> sayı */
export function trSayiCoz(ham) {
  let s = String(ham).trim().replace(/^[−–]\s*/, '-');
  const sign = s.startsWith('-') ? -1 : 1;
  s = s.replace(/^[+-]\s*/, '');
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d+,\d+$/.test(s)) s = s.replace(',', '.');
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
  const n = Number(s);
  return s && Number.isFinite(n) ? sign * n : null;
}

function ondalikYazi(n, ham) {
  const tam = Math.floor(Math.abs(n));
  const text = String(ham ?? n).trim().replace(/^[+−–-]\s*/, '');
  let kesir = '';
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(text)) kesir = text.split(',')[1] || '';
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)) kesir = text.split('.')[1] || '';
  else kesir = text.split(/[.,]/)[1] || '';
  const digits = kesir.split('').map(d => sayiYazi(Number(d))).join(' ');
  return (n < 0 ? 'eksi ' : '') + sayiYazi(tam) + (kesir ? ` virgül ${digits}` : '');
}

const AYLAR = ['ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık'];

const KISALTMALAR = [
  [/\bvb\./gi, 've benzeri'], [/\bvs\./gi, 've saire'], [/\börn\./gi, 'örneğin'],
  [/\bDr\./g, 'doktor'], [/\bNo\b\.?/g, 'numara'], [/\bKDV\b/g, 'ka de ve'],
  [/\bTL\b/g, 'lira'], [/\bTRY\b/g, 'lira'], [/\bSGK\b/g, 'se ge ka'], [/\bEON\b/g, 'eon'],
];

/**
 * @param {string} metin
 * @returns {string} TTS'e verilecek metin
 */
export function sesIcinNormallestir(metin) {
  let s = String(metin ?? '');
  s = s.replace(/[*_#`>|~]/g, ' ')                          // markdown kalıntıları
    .replace(/https?:\/\/\S+/g, 'bağlantı')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ''); // emoji

  // ₺1.250,50 / 1.250,50 TL / 1.250 lira 50 kuruş
  s = s.replace(/([+−–-]\s*)?₺\s*([+−–-]\s*)?(\d+(?:[.,]\d+)*)/g, (_, a, b, n) => `${a || b || ''}${n} lira`);
  s = s.replace(/([+−–-]\s*)?(\d+(?:[.,]\d+)*)\s*(?:TL|TRY|lira)\b/gi, (m, sign, n) => {
    const v = trSayiCoz(n); if (v === null) return m;
    const cents = Math.round((v + Number.EPSILON) * 100);
    if (!Number.isSafeInteger(cents)) return m;
    const tam = Math.floor(cents / 100); const kurus = cents % 100;
    return `${sign && /[-−–]/.test(sign) ? 'eksi ' : ''}${sayiYazi(tam)} lira${kurus ? ` ${sayiYazi(kurus)} kuruş` : ''}`;
  });
  s = s.replace(/%\s?([+−–-]?\s*\d+(?:[.,]\d+)*)/g, (m, n) => { const v = trSayiCoz(n); return v === null ? m : `yüzde ${ondalikYazi(v, n)}`; });
  // 26.11.2026 -> yirmi altı kasım iki bin yirmi altı
  s = s.replace(/\b(\d{1,2})[./](\d{1,2})[./](\d{4})\b/g, (m, g, a, y) => {
    const ay = Number(a); if (ay < 1 || ay > 12) return m;
    return `${sayiYazi(Number(g))} ${AYLAR[ay - 1]} ${sayiYazi(Number(y))}`;
  });
  // saat 14:30
  s = s.replace(/\b(\d{1,2}):(\d{2})\b/g, (_, h, d) => `${sayiYazi(Number(h))}${Number(d) ? ` ${sayiYazi(Number(d))}` : ''}`);
  // sıra sayıları: 3. -> üçüncü (basit; yalnızca kelime öncesi)
  s = s.replace(/\b(\d{1,2})\.\s(?=[a-zçğıöşü])/g, (_, n) => `${siraSayi(Number(n))} `);
  for (const [re, yerine] of KISALTMALAR) s = s.replace(re, yerine);
  // kalan sayılar
  s = s.replace(/\d[\d.,]*\d|\d/g, (m) => {
    const v = trSayiCoz(m); return v === null ? m : ondalikYazi(v, m);
  });
  return s.replace(/\s+/g, ' ').trim();
}

const SIRA_EKI = { 1: 'inci', 2: 'nci', 3: 'üncü', 4: 'üncü', 5: 'inci', 6: 'ncı', 7: 'nci', 8: 'inci', 9: 'uncu', 10: 'uncu', 20: 'nci', 30: 'uncu', 40: 'ıncı', 50: 'nci', 60: 'ıncı', 70: 'inci', 80: 'inci', 90: 'ıncı' };
export function siraSayi(n) {
  const yazi = sayiYazi(n).replace(/dört$/, 'dörd');
  const anahtar = n % 10 || n % 100;
  const ek = SIRA_EKI[anahtar] || 'inci';
  // "üç" + "üncü" -> "üçüncü"; "bir"+"inci" -> "birinci"; "altı"+"ncı" -> "altıncı"
  return yazi + ek;
}

/**
 * Akıcı başlangıç için metni cümle/öbek parçalarına böler.
 * İlk parça kısa tutulur (ilk ses hızlı gelsin), sonrakiler maxUzunluk'a kadar birleştirilir.
 */
export function parcala(metin, { ilkMax = 90, maxUzunluk = 220 } = {}) {
  const cumleler = String(metin).match(/[^.!?…]+[.!?…]*/g)?.map((c) => c.trim()).filter(Boolean) || [];
  const sonuc = [];
  for (const c of cumleler) {
    const limit = sonuc.length === 0 ? ilkMax : maxUzunluk;
    if (c.length > limit) {
      // uzun cümleyi virgüllerden böl
      let tampon = '';
      for (const p of c.split(/(?<=,)\s*/)) {
        if ((tampon + ' ' + p).trim().length > (sonuc.length === 0 ? ilkMax : maxUzunluk) && tampon) { sonuc.push(tampon.trim()); tampon = p; } else tampon = `${tampon} ${p}`;
      }
      if (tampon.trim()) sonuc.push(tampon.trim());
    } else if (sonuc.length > 0 && (sonuc[sonuc.length - 1] + ' ' + c).length <= maxUzunluk && sonuc.length > 1) {
      sonuc[sonuc.length - 1] += ` ${c}`;
    } else {
      sonuc.push(c);
    }
  }
  return sonuc;
}
