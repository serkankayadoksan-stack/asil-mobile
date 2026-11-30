// Türkçe metin yardımcıları: küçük harf, aksan katlama, kelime eşleme.

export function trLower(s) {
  return String(s ?? '').toLocaleLowerCase('tr-TR');
}

const KATLA = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'İ': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' };

/** "Geçen ay MARKETE ne kadar?" -> "gecen ay markete ne kadar?" */
export function katla(s) {
  return trLower(s).replace(/[çğıİöşüâîû]/g, (c) => KATLA[c] || c)
    .replace(/[’'`´]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Kelime başında eşleşme (Türkçe ekleri kapsamak için sonu serbest). */
export function kokVar(metin, kok) {
  const re = new RegExp(`(^|[^a-z0-9])${kok}`, 'i');
  return re.test(metin);
}

/** Tam kelime + izin verilen ekler. */
export function kelimeVar(metin, kelime, ekler = '') {
  const ekKalip = ekler ? `(${ekler})?` : '';
  const re = new RegExp(`(^|[^a-z0-9])${kelime}${ekKalip}('?[a-z]{0,4})?($|[^a-z0-9])`, 'i');
  return re.test(metin);
}

export function herhangiKok(metin, kokler) {
  return kokler.some((k) => kokVar(metin, k));
}
