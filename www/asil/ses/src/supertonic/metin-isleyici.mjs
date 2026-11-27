// Supertonic 3 metin işleyici (resmi web/helper.js UnicodeProcessor davranışının karşılığı).
// NFKD normalizasyon -> emoji/simge temizliği -> dil etiketi <tr>...</tr> -> unicode_indexer ile kimlikler.

export const SUPERTONIC_DILLER = Object.freeze([
  'en', 'ko', 'ja', 'ar', 'bg', 'cs', 'da', 'de', 'el', 'es', 'et', 'fi', 'fr', 'hi', 'hr', 'hu',
  'id', 'it', 'lt', 'lv', 'nl', 'pl', 'pt', 'ro', 'ru', 'sk', 'sl', 'sv', 'tr', 'uk', 'vi', 'na',
]);

const SIMGE = [
  [/[‐-―−]/g, '-'], [/[‘’‚′]/g, "'"], [/[“”„″«»]/g, '"'],
  [/[\[{]/g, '('], [/[\]}]/g, ')'], [/…/g, '...'], [/[♥☆♡©®™\\]/g, ''], [/@/g, ' at '],
];

/** Modelin göreceği metni hazırlar (dil etiketi dahil). */
export function onIsle(metin, dil = 'tr') {
  if (!SUPERTONIC_DILLER.includes(dil)) throw new Error(`Desteklenmeyen dil: ${dil}`);
  let s = String(metin ?? '').normalize('NFKD');
  s = s.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '');
  for (const [re, y] of SIMGE) s = s.replace(re, y);
  s = s.replace(/\s+/g, ' ').trim();
  if (!s) return null;
  if (!/[.!?;:,'")\]]$/.test(s)) s += '.';
  return `<${dil}>${s}</${dil}>`;
}

/**
 * @param {string[]} metinler  onIsle çıktıları
 * @param {number[]} indexer   unicode_indexer.json (kod noktası -> kimlik, bilinmeyen -1)
 * @returns {{ids: BigInt64Array, uzunluklar: number[], maxUzunluk: number, bilinmeyen: string[]}}
 */
export function kimliklereCevir(metinler, indexer) {
  const satirlar = metinler.map((m) => Array.from(m, (ch) => {
    const cp = ch.codePointAt(0);
    return cp < indexer.length ? indexer[cp] : -1;
  }));
  const bilinmeyen = [];
  metinler.forEach((m, i) => Array.from(m).forEach((ch, j) => { if (satirlar[i][j] === -1) bilinmeyen.push(ch); }));
  const maxUzunluk = Math.max(1, ...satirlar.map((r) => r.length));
  const ids = new BigInt64Array(satirlar.length * maxUzunluk);
  satirlar.forEach((r, i) => r.forEach((v, j) => { ids[i * maxUzunluk + j] = BigInt(v); }));
  return { ids, uzunluklar: satirlar.map((r) => r.length), maxUzunluk, bilinmeyen: [...new Set(bilinmeyen)] };
}

/** [bsz, 1, maxLen] maske: ilk len konum 1, kalan 0 */
export function uzunluktanMaske(uzunluklar, maxLen) {
  const m = new Float32Array(uzunluklar.length * maxLen);
  uzunluklar.forEach((len, i) => m.fill(1, i * maxLen, i * maxLen + Math.min(len, maxLen)));
  return m;
}

/** Uzun metni cümle sınırlarından ≤ max karakterlik parçalara böler (resmi örnekte 300). */
export function uzunMetniBol(metin, max = 300) {
  const cumleler = String(metin).match(/[^.!?]+[.!?]*/g)?.map((x) => x.trim()).filter(Boolean) || [];
  const out = []; let t = '';
  for (const c of cumleler) {
    if ((t + ' ' + c).trim().length > max && t) { out.push(t.trim()); t = c; } else t = `${t} ${c}`;
  }
  if (t.trim()) out.push(t.trim());
  return out.flatMap((p) => (p.length <= max ? [p] : p.match(new RegExp(`.{1,${max}}(\\s|$)`, 'g')).map((x) => x.trim())));
}
