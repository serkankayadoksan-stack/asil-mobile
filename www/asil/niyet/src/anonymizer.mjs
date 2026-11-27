// Gizlilik katmanı: Groq'a gidecek metinden kişisel ve finansal ayrıntıları ayıklar.
// Gerçek değerler yalnızca cihazdaki `harita` içinde kalır; model sadece yer tutucu görür.

import { LIMITLER } from './intent-schema.mjs';

const SAYI_KELIMELERI = {
  sifir: 0, bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9,
  on: 10, yirmi: 20, otuz: 30, kirk: 40, elli: 50, altmis: 60, yetmis: 70, seksen: 80, doksan: 90,
};
const KATLA_MAP = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'İ': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u' };
const k = (s) => s.toLocaleLowerCase('tr-TR').replace(/[çğıİöşü]/g, (c) => KATLA_MAP[c] || c);

/** "iki bin beş yüz" -> 2500 ; tanınmazsa null */
export function kelimeSayi(ifade) {
  const parcalar = k(ifade).split(/\s+/).filter(Boolean);
  if (!parcalar.length) return null;
  let toplam = 0; let grup = 0; let tanindi = false;
  for (const p of parcalar) {
    if (p in SAYI_KELIMELERI) { grup += SAYI_KELIMELERI[p]; tanindi = true; } else if (p === 'yuz') { grup = (grup || 1) * 100; tanindi = true; } else if (p === 'bin') { toplam += (grup || 1) * 1000; grup = 0; tanindi = true; } else if (p === 'milyon') { toplam += (grup || 1) * 1e6; grup = 0; tanindi = true; } else return null;
  }
  return tanindi ? toplam + grup : null;
}

/** "1.250,50" -> 1250.5 ; "1250" -> 1250 ; "2,5" -> 2.5 */
export function tutarCoz(ham) {
  let s = String(ham).replace(/[^\d.,]/g, '');
  if (!s) return null;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d+(,\d{1,2})$/.test(s)) s = s.replace(',', '.');
  else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) s = s.replace(/,/g, '');
  else s = s.replace(/,/g, '');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

const SAYI_KELIME_KALIBI = '(?:(?:sıfır|bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on|yirmi|otuz|kırk|elli|altmış|yetmiş|seksen|doksan|yüz|bin|milyon)\\s*)+';
const PARA_BIRIMI = "(?:tl|lira|₺|try|kuruş|dolar|euro|avro|\\$|€)(?:[’'][a-zçğıöşü]+|[a-zçğıöşü]{0,5})";

// "şifrem X", "parola: X", "pin 1234" -> sır değeri her zaman gizlenir
const SIR_RE = /((?:şifre|sifre|parola|password|passcode|pin|cvv|cvc|güvenlik kodu|guvenlik kodu|onay kodu|sms kodu)[a-zçğıöşü]*\s*(?:[:=]|olarak|\bis\b)?\s*)([^\s,.;]+)/giu;

const KURALLAR = [
  { tur: 'EPOSTA', re: /[\w.+-]+@[\w-]+\.[\w.-]+/g },
  { tur: 'IBAN', re: /\bTR\s?\d{2}(?:\s?\d{4}){5}\s?\d{2}\b/gi },
  { tur: 'KART', re: /\b(?:\d[ -]?){15,18}\d\b/g },
  { tur: 'TELEFON', re: /(?:\+90[\s-]?|\b0)?5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}\b/g },
  { tur: 'TCKN', re: /\b[1-9]\d{10}\b/g },
];

/**
 * @param {string} metin
 * @param {{hassasTerimler?: string[]}} opts  Cihazdaki kayıtlardan gelen kişi/firma/alıcı adları
 * @returns {{metin:string, harita:Object<string,{tur:string,ham:string,deger?:number}>, kesildi:boolean}}
 */
export function anonimlestir(metin, { hassasTerimler = [] } = {}) {
  let s = String(metin ?? '');
  let kesildi = false;
  if (s.length > LIMITLER.maxMetin) { s = s.slice(0, LIMITLER.maxMetin); kesildi = true; }
  const harita = {};
  const sayac = {};
  const yerTutucu = (tur, ham, deger) => {
    sayac[tur] = (sayac[tur] || 0) + 1;
    const anahtar = `[${tur}_${sayac[tur]}]`;
    harita[anahtar] = { tur, ham, ...(deger !== undefined ? { deger } : {}) };
    return anahtar;
  };

  // 0) Şifre/PIN değerleri
  s = s.replace(SIR_RE, (_, anahtar, deger) => { yerTutucu('GIZLI', deger); return `${anahtar}[GIZLI]`; });

  // 1) Kimlik ve hesap bilgileri: tamamen gizlenir, geri dönüştürülmez.
  for (const { tur, re } of KURALLAR) s = s.replace(re, (m) => yerTutucu('GIZLI', m) && `[${tur}]`);

  // 2) Cihazdaki kayıtlara ait özel adlar (uzun olan önce, kısmi çakışmayı önlemek için)
  const terimler = [...new Set(hassasTerimler.filter((t) => t && t.length >= 3))].sort((a, b) => b.length - a.length);
  for (const t of terimler) {
    const re = new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'giu');
    s = s.replace(re, (m) => yerTutucu('KAYIT', m));
  }

  // 3) Para tutarları: rakamla veya yazıyla, para birimiyle birlikte
  // A2: kelimeden/başlangıçtan sonra ayrık eksi ("market - 500 lira") sayıya bitiştirilir.
  // Rakamdan sonra gelen tire (tarih/sayı aralığı) eksi sayılmaz.
  s = s.replace(/(^|[\p{L}'’)]\s*)(?:-|−)\s+(?=(?:₺\s?)?\d)/gu, '$1-');
  // Eksi işareti korunur: "-500 lira" / "eksi 500 lira" -> deger: -500 (motor geçersiz sayar)
  const isaretli = (m) => { const v = tutarCoz(m); return v !== null && /^\s*(?:-|−|eksi\s)/iu.test(m) ? -v : v; }; // tire yalnızca sayıya bitişikse eksi sayılır
  s = s.replace(new RegExp(`(?:(?<![\\p{L}\\d.])(?:-|−)(?=[\\d₺])|(?<![\\p{L}])eksi\\s+)?(?:₺\\s?)?\\d[\\d.,]*\\s?${PARA_BIRIMI}`, 'giu'), (m) => yerTutucu('TUTAR', m.trim(), isaretli(m)));
  s = s.replace(new RegExp(`(?:(?<![\\p{L}\\d.])(?:-|−))?₺\\s?\\d[\\d.,]*`, 'gu'), (m) => yerTutucu('TUTAR', m.trim(), isaretli(m)));
  s = s.replace(new RegExp(`(?<![\\p{L}])(eksi\\s+)?${SAYI_KELIME_KALIBI}${PARA_BIRIMI}`, 'giu'), (m, eksi) => {
    const sayiKismi = m.replace(new RegExp(PARA_BIRIMI + '$', 'iu'), '').replace(/^eksi\s+/iu, '').trim();
    const deger = kelimeSayi(sayiKismi);
    if (deger === null) return m;
    return yerTutucu('TUTAR', m.trim(), eksi ? -deger : deger); // A1: "eksi beş yüz lira" -> -500
  });

  // 4) Kalan büyük sayılar (yıl, gün numarası ve gg.aa.yyyy tarihleri hariç): fiş no, abone no vb.
  s = s.replace(/\b\d[\d.,/]{2,}\b/g, (m) => {
    if (/^\d{1,2}[./]\d{1,2}[./]\d{4}$/.test(m)) return m; // tarih
    const n = Number(m);
    if (/^\d{4}$/.test(m) && n >= LIMITLER.enEskiYil && n <= 2100) return m; // yıl
    return yerTutucu('SAYI', m, tutarCoz(m));
  });

  return { metin: s, harita, kesildi };
}

/** Modelin döndürdüğü [TUTAR_1] referansını cihazda gerçek değere çevirir. */
export function yerTutucuCoz(ref, harita) {
  if (!ref || !harita || !harita[ref]) return null;
  return harita[ref];
}

/** Metinde hâlâ ham hassas veri kalmış mı? (Sunucu tarafı ikinci kontrol için) */
export function hamVeriKaldiMi(metin) {
  return KURALLAR.some(({ re }) => new RegExp(re.source, re.flags.replace('g', '')).test(metin))
    || /\d[\d.,]*\s?(tl|lira|₺)/i.test(metin);
}

// ---------------- Modele gidecek metin: ikinci, daha sıkı katman ----------------
// Yerel ayrıştırıcı birinci katmanın çıktısıyla çalışır (marka/kategori adları korunur).
// Groq'a gidecek metne ek olarak: bilinmeyen özel adlar, para birimi yazılmamış tutarlar ve
// büyük sayılar da maskelenir. Güvenli maskeleme yapılamazsa istek engellenir.

const GUVENLI_BUYUK_HARF = new Set([
  'aşil', 'asil', 'eon', 'tl', 'try', 'kdv', 'sgk', 'iban',
  'ocak', 'şubat', 'mart', 'nisan', 'mayıs', 'haziran', 'temmuz', 'ağustos', 'eylül', 'ekim', 'kasım', 'aralık',
  'pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi', 'pazar',
  'migros', 'bim', 'a101', 'şok', 'carrefour', 'netflix', 'spotify', 'youtube', 'disney', 'exxen', 'blutv',
  'turkcell', 'vodafone', 'enerjisa', 'superonline', 'türknet', 'igdaş', 'esgaz', 'opet', 'shell', 'getir', 'yemeksepeti',
]);
// Cümle başında büyük harfle yazılabilen sık kelimeler (kişi adı sanılmasın)
const SIK_KELIME = new Set(['bu', 'şu', 'o', 'geçen', 'gelecek', 'peki', 'ya', 'ne', 'kaç', 'hangi', 'ben', 'bana', 'benim', 'bizim', 'son', 'tüm', 'toplam',
  'evet', 'hayır', 'tamam', 'merhaba', 'selam', 'günaydın', 'ofis', 'ofiste', 'ev', 'evde', 'market', 'markete', 'kira', 'elektrik', 'su', 'fatura', 'faturalar',
  'faturayı', 'faturamı', 'faturası', 'faturasını', 'bütçe', 'bütçem', 'gelir', 'gelirim', 'gider', 'harcama', 'harcamalar', 'abonelik', 'aboneliklerim', 'yarın', 'bugün', 'dün', 'önceki',
  'şifrem', 'şifre', 'parola', 'lütfen', 'acaba', 'hatırlat', 'ekle', 'sil', 'göster', 'bir', 'iki', 'üç', 'yakıt', 'benzin', 'internet', 'telefon', 'doğalgaz', 'aidat']);

const ADRES_RE = /(?<![\p{L}])(adres\p{L}*|sokak\p{L}*|sokağ\p{L}*|sk\.|cadde\p{L}*|cad\.|mahalle\p{L}*|mah\.|bulvar\p{L}*|apartman\p{L}*|apt\.?|kapı no|kapi no|daire no|posta kodu|site\s+blok|blok\s+no)(?![\p{L}])/iu;

const KATLA2 = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'İ': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u' };
const kat = (w) => w.toLocaleLowerCase('tr-TR').replace(/[çğıİöşü]/g, (c) => KATLA2[c] || c);
// Sık Türkçe adlar ve soyadlar (katlanmış). Eşleşen kelime modele gitmez.
const ADLAR = new Set(('ahmet mehmet mustafa ali huseyin hasan ibrahim ismail osman yusuf murat omer ramazan halil suleyman abdullah mahmut recep '
  + 'salih fatih kadir emre hakan burak serkan kemal cem emir enes eren furkan gokhan ilker kaan kerem mert onur ozan selim sinan tolga ugur volkan '
  + 'yasin yunus baris berk cagri erkan erdem sefa tuncay levent orhan nihat cengiz serdar sercan umut taner tamer bulent adem ayhan '
  + 'fatma ayse emine hatice zeynep elif meryem merve zehra esra ozlem yasemin sevgi kubra busra tugba gulsum hulya derya ebru sibel aslihan burcu '
  + 'ceren damla dilek ece gamze irem melek pinar seda selin sena songul sule tuba yeliz gizem ozge nazli asli '
  + 'yilmaz kaya demir sahin celik yildiz yildirim ozturk aydin ozdemir arslan dogan kilic cetin koc ozkan simsek polat erdogan korkmaz ozcan cakir '
  + 'aksoy kocak tekin bulut gunes uysal turan bozkurt ').trim().split(/\s+/));
const YAKIN_KALIP = /^(i[cç]in|ad[ıi]na|ile|beye?|hanim|hanıma?)$/i;
// Kalıp öncesinde maskelenmeyecek sık kelimeler (kategori, zaman, finans)
const SOZLUK = new Set(('bu su o ay yil hafta gun bugun dun yarin ev ofis is market kira fatura elektrik dogalgaz internet telefon aidat okul kurs '
  + 'benzin yakit yemek araba arac tamir bakim sigorta vergi kredi borc hediye ders tatil saglik ilac eczane giyim abonelik netflix spotify '
  + 'harcama gider gelir odeme toplam hepsi tum bunun onun bunlar ne kac hangi ve de da ki bir iki uc dort bes').split(' '));

function kucukHarfAdlariMaskele(s, yeni) {
  const parcalar = s.split(/(\s+)/);
  const kelimeIdx = parcalar.map((p, i) => (/\S/.test(p) ? i : -1)).filter((i) => i >= 0);
  const maskele = new Set();
  kelimeIdx.forEach((i, k) => {
    const ham = parcalar[i]; if (ham.startsWith('[')) return;
    const kok = kat(ham.replace(/['’].*$/, '').replace(/[^\p{L}]/gu, ''));
    if (ADLAR.has(kok)) maskele.add(i);
    if (YAKIN_KALIP.test(kat(ham.replace(/[^\p{L}]/gu, '')))) {
      // "ahmet yilmaz icin": kalıptan önceki en fazla 2 bilinmeyen kelime
      for (let g = 1; g <= 2 && k - g >= 0; g++) {
        const j = kelimeIdx[k - g]; const w = parcalar[j];
        if (w.startsWith('[')) break;
        const wk = kat(w.replace(/[^\p{L}]/gu, ''));
        if (!wk || SOZLUK.has(wk) || /\d/.test(w)) break;
        maskele.add(j);
      }
    }
  });
  if (!maskele.size) return s;
  let onceki = false;
  return parcalar.map((p, i) => {
    if (maskele.has(i)) { const sonuc = onceki ? '' : yeni(); onceki = true; return sonuc; }
    if (/\S/.test(p)) onceki = false;
    return p;
  }).join('').replace(/\s{2,}/g, ' ');
}

const ODEME_FIILI = '(?:öde|ode|verdi|verdim|verdik|harca|tuttu|geldi|aldım|aldim|yatır|yatir|gönder|gonder|ekle|kaydet|borç|borc|tutarında|liralık)';

/**
 * @returns {{ok:boolean, metin?:string, sebep?:string}}
 */
export function modeleGidecekMetin(ham, { hassasTerimler = [] } = {}) {
  // A6: serbest adres cihazdan çıkmaz (güvenli maskeleme sınırı belirsiz olduğu için istek engellenir)
  if (ADRES_RE.test(String(ham ?? ''))) return { ok: false, sebep: 'adres' };
  let { metin: s } = anonimlestir(ham, { hassasTerimler });
  let kisi = 0;
  // A5: küçük harfle yazılmış kişi adları — sık Türkçe ad/soyad listesi + "X için/adına/ile" kalıbı
  s = kucukHarfAdlariMaskele(s, () => `[KISI_${++kisi}]`);
  // Para birimi yazılmamış tutar: "75 ödedim", "300 ekle"
  s = s.replace(new RegExp(`(?<![\\[\\w])-?\\d[\\d.,]*(?=\\s*(?:lira|tl)?\\s*${ODEME_FIILI})`, 'giu'), '[TUTAR]');
  // Gün (1–31) ve yıl dışındaki tüm çıplak sayılar
  s = s.replace(/(?<![[\w.\/])\d[\d.,]*(?![\w\]])/g, (m) => {
    const n = Number(m);
    if (/^\d{1,2}$/.test(m) && n >= 1 && n <= 31) return m;
    if (/^\d{4}$/.test(m) && n >= 2015 && n <= 2100) return m;
    if (/^\d{1,2}[./]\d{1,2}[./]\d{4}$/.test(m)) return m;
    return '[SAYI]';
  });
  // Büyük harfle başlayan bilinmeyen kelimeler: olası kişi/firma adı
  s = s.replace(/(^|[^\p{L}\[_])(\p{Lu}[\p{L}'’]*)/gu, (tam, on, kelime, ofs) => {
    const kok = kelime.split(/['’]/)[0].toLocaleLowerCase('tr-TR');
    if (/^(?:IBAN|KART|TELEFON|TCKN|EPOSTA|GIZLI|TUTAR|SAYI|KAYIT|KISI)$/.test(kelime)) return tam;
    if (GUVENLI_BUYUK_HARF.has(kok) || SIK_KELIME.has(kok)) return tam;
    const cumleBasi = ofs === 0 || /[.!?]\s*$/.test(s.slice(0, ofs + on.length));
    if (cumleBasi && kelime.length <= 3) return tam;
    kisi += 1;
    return `${on}[KISI_${kisi}]`;
  });
  // Ardışık kişi yer tutucularını tek ada indir ("[KISI_1] [KISI_2]" -> "[KISI_1]")
  s = s.replace(/\[KISI_(\d+)\](?:\s+\[KISI_\d+\])+/g, '[KISI_$1]');

  // Son kontrol: maskelenmemiş hassas iz kaldıysa engelle
  if (hamVeriKaldiMi(s)) return { ok: false, sebep: 'ham_veri' };
  if (/(?<![[\w])\d{3,}(?![\w\]])/.test(s.replace(/\b(20\d{2})\b/g, '').replace(/\d{1,2}[./]\d{1,2}[./]\d{4}/g, ''))) return { ok: false, sebep: 'sayi' };
  for (const m of s.matchAll(/(?<![\p{L}])(?:şifre|sifre|parola|password|pin|cvv)[a-zçğıöşü]*(?![\p{L}])\s*[:=]?\s*([^\s,.;]+)/giu)) {
    if (m[1] !== '[GIZLI]') return { ok: false, sebep: 'sir' };
  }
  return { ok: true, metin: s };
}
