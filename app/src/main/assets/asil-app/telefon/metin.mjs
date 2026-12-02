// Türkçe metin yardımcıları (telefon komutları). Uzunluk korunur: katlanmış metindeki
// konumlar orijinal metne birebir karşılık gelir; böylece mesaj metni Türkçe harfleriyle alınabilir.

const KATLA = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' };

/** Küçük harf + tırnak birleştirme + boşluk sadeleştirme (Türkçe kurallarıyla) */
export function normal(s) {
  return String(s ?? '')
    // Yalnız Latin harfli kelime (Instagram, WiFi, YouTube): İngilizce küçült; "I" → "i" (yoksa "ınstagram" olur)
    .replace(/[A-Za-z][A-Za-z'’]*/g, (w) => (/I/.test(w) && /[a-z]/.test(w) ? w.toLowerCase() : w))
    .replace(/İ/g, 'i').replace(/I/g, 'ı')
    .toLocaleLowerCase('tr-TR')
    .replace(/[’`´‘]/g, "'")
    .replace(/[.!?]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Harf harf katlama: uzunluk değişmez */
export function katla(s) {
  return s.replace(/[çğıöşüâîû]/g, (c) => KATLA[c]);
}

/** Baş harfleri büyüt (konuşma için) */
export function baslik(s) {
  return String(s).split(' ').map((w) => (w ? w.charAt(0).toLocaleUpperCase('tr-TR') + w.slice(1) : w)).join(' ');
}

const SAYI = { bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, onbir: 11, oniki: 12, yirmi: 20, otuz: 30, kirk: 40, elli: 50 };

/** "10", "on", "on beş", "yirmi" -> sayı; tanınmazsa null (katlanmış girdi) */
export function sayiOku(s) {
  if (s == null) return null;
  const t = String(s).trim();
  if (/^\d+$/.test(t)) return Number(t);
  const p = t.split(/\s+/);
  let toplam = 0; let tanindi = false;
  for (const w of p) { if (w in SAYI) { toplam += SAYI[w]; tanindi = true; } else return null; }
  return tanindi ? toplam : null;
}
export const SAYI_KALIBI = '(?:\\d{1,3}|(?:(?:on|yirmi|otuz|kirk|elli)\\s+)?(?:bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz)|on|yirmi|otuz|kirk|elli)';

/** Türkiye'nin 81 ili (+ yaygın kısa adlar), katlanmış */
export const ILLER = new Set(('adana adiyaman afyonkarahisar afyon agri amasya ankara antalya artvin aydin balikesir bilecik bingol bitlis bolu burdur '
  + 'bursa canakkale cankiri corum denizli diyarbakir edirne elazig erzincan erzurum eskisehir gaziantep antep giresun gumushane hakkari hatay '
  + 'isparta mersin istanbul izmir kars kastamonu kayseri kirklareli kirsehir kocaeli izmit konya kutahya malatya manisa kahramanmaras maras '
  + 'mardin mugla mus nevsehir nigde ordu rize sakarya adapazari samsun siirt sinop sivas tekirdag tokat trabzon tunceli sanliurfa urfa usak van '
  + 'yozgat zonguldak aksaray bayburt karaman kirikkale batman sirnak bartin ardahan igdir yalova karabuk kilis osmaniye duzce').split(' '));

/** "ahmet'e" -> "ahmet"; ekli/eksiz aday kök listesi (rehber eşleştirmesi için) */
export function kokAdaylari(kelime) {
  const k = String(kelime).trim();
  if (!k) return [];
  if (k.includes("'")) return [k.split("'")[0]];
  const ekler = ['nin', 'nın', 'nun', 'nün', 'yla', 'yle', 'ya', 'ye', 'yı', 'yi', 'yu', 'yü', 'nı', 'ni', 'nu', 'nü', 'la', 'le', 'da', 'de', 'ta', 'te', 'a', 'e', 'ı', 'i', 'u', 'ü'];
  const out = [k];
  for (const e of ekler) if (k.endsWith(e) && k.length - e.length >= 2) out.push(k.slice(0, -e.length));
  return [...new Set(out)];
}
