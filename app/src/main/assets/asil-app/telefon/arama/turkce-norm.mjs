// Derin arama için Türkçe normalleştirme: katlama, basit kök bulma (çekim ekleri), eşanlamlı genişletme,
// SQLite FTS4 sorgusu üretme. Yerel dizinleyici (Java) aynı katlama kuralını uygular: küçük harf (tr),
// ç→c ğ→g ı→i ö→o ş→s ü→u, harf/rakam dışı her şey boşluk.

const KATLA = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' };

/** Dizin ve sorgu için ortak katlama (Java tarafındaki Dizinleyici.katla ile birebir) */
export function dizinMetni(s) {
  return String(s ?? '')
    .replace(/İ/g, 'i').replace(/I/g, 'ı')
    .toLocaleLowerCase('tr-TR')
    .replace(/[çğıöşüâîû]/g, (c) => KATLA[c])
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Uzundan kısaya: en uzun ek önce denenir
const EKLER = [
  'larimizdan', 'lerimizden', 'larindaki', 'lerindeki', 'larindan', 'lerinden', 'lariyla', 'leriyle',
  'larini', 'lerini', 'larina', 'lerine', 'larinin', 'lerinin', 'lardan', 'lerden', 'larda', 'lerde',
  'lari', 'leri', 'lar', 'ler',
  'mizin', 'nizin', 'imiz', 'umuz', 'iniz', 'unuz', 'miz', 'niz',
  'sinin', 'sunun', 'sini', 'sunu', 'sina', 'sine', 'sinda', 'sinde', 'si', 'su',
  'nin', 'nun', 'yla', 'yle', 'dan', 'den', 'tan', 'ten', 'nda', 'nde', 'ndan', 'nden',
  'ini', 'unu', 'ina', 'ine', 'inda', 'inde', 'in', 'un', 'yi', 'yu', 'ya', 'ye', 'da', 'de', 'ta', 'te', 'la', 'le',
  'im', 'um', 'i', 'u', 'a', 'e',
];

// Kök bulmada ek sanılmaması gereken kelimeler (sonu ek gibi biten kökler)
const KORUNAN = new Set(['dosya', 'tapu', 'kira', 'belge', 'ucret', 'fatura', 'satis', 'odeme', 'adres', 'teklif', 'daire', 'arsa', 'villa', 'banka', 'kredi', 'ipotek', 'emlak', 'proje', 'site', 'blok', 'kapora', 'depozito', 'aidat', 'vergi', 'harc', 'noter']);

/** Kaba kök: çekim eklerini atar (en az 3 harf kalır). "belgelerini" -> "belge", "perlantisin" -> "perlantis" */
export function kok(kelime) {
  let w = dizinMetni(kelime).replace(/\s+/g, '');
  if (w.length <= 3 || /^\d+$/.test(w)) return w;
  for (let tur = 0; tur < 2; tur++) {
    if (KORUNAN.has(w)) break;
    const ek = EKLER.find((e) => w.endsWith(e) && w.length - e.length >= (e.length === 1 ? 5 : 3));
    if (!ek) break;
    w = w.slice(0, -ek.length);
  }
  return w;
}

/** Konu genişletme (kısmi anlamsal benzerlik: eşanlamlı ve ilişkili kelimeler) */
export const ESANLAM = {
  fiyat: ['fiyat', 'ucret', 'teklif', 'pazarlik', 'indirim', 'kac para', 'bedel', 'tl', 'lira'],
  ucret: ['ucret', 'fiyat', 'bedel', 'tl'],
  tapu: ['tapu', 'iskan', 'kat irtifak', 'kat mulkiyet'],
  sozlesme: ['sozlesme', 'kontrat', 'protokol', 'mukavele'],
  toplanti: ['toplanti', 'gorusme', 'randevu', 'bulusma'],
  odeme: ['odeme', 'havale', 'eft', 'dekont', 'transfer'],
  fatura: ['fatura', 'dekont', 'makbuz'],
  kira: ['kira', 'kiraci', 'kontrat'],
  satis: ['satis', 'satildi', 'satilik', 'alici'],
  musteri: ['musteri', 'alici', 'kiraci'],
  adres: ['adres', 'konum', 'lokasyon'],
};

const DOLGU = new Set(('mail mailler maillerim maillerimde mailde mailleri maillerimi mailimde gmail gmailde eposta epostalar epostalarim epostalarimda epostada e posta postalar postalarim postalarimda postada outlook outlookta gelen fotografi fotografini fotograflarda fotograflarimda fotograflarim fotografta resmi resmini resimlerde foto fotolar fotolarda ekran goruntusu goruntusunu goruntuleri goruntulerini goruntulerinde goruntulerimde cektigim cekilen yaziyor geciyor yazan hangi belgede dosyada belgelerimde dosyalarimda pdfte pdfde evrakta bana benim bizim ile ve veya bir bu su o icin gibi olan yaptigim yaptigimiz ettigim gecen butun tum hepsi '
  + 'kelime kelimesi kelimesinin kelimesini gectigi gecen icinde hakkinda hakkindaki ilgili konulu bul getir goster listele ara arat '
  + 'neler ne kim kimler kimlerle kimi konustum konustugum konusmustuk konustuk konusmalari konusmalarini konusma konusmayi '
  + 'mesaj mesajlar mesajlari mesajlarini mesaji mesajini mesajlarimi yazisma yazismalari yazismalarini yazismayi sohbet sohbeti sohbetleri '
  + 'whatsapp whatsapptan whatsappta whatsapptaki wp sms smsler smslerde en son son kez gonderilen gonderdigim gelen giden attigi gonderdigi '
  + 'yazdigi dedigi demisti yazmisti belge belgeler belgeleri belgelerini belgeyi dosya dosyalar dosyalari dosyalarini pdf evrak evraklari '
  + 'fotograf fotograflar fotograflari resim resimler resimleri gorustugum gorusmeler aradigim arayan aramalar aramalari musterileri kisileri '
  + 'ayinda ayindaki ayi gunde gunluk haftada aradim aradigim aradi numara numarasi numarasini telefonu telefon '
  + 'ac acar acsana yarin yarinki toplantilarimi toplantilarim randevularimi randevularim etkinliklerimi '
  + 'olan oldugu var mi midir nedir neydi lutfen acaba tarafindan bugun dun hafta haftaki ay ayki yil yilki sene bu').split(' '));

/**
 * Serbest metinden arama terim grupları üretir. Her grup bir kavramdır (eşanlamlılar OR, gruplar AND).
 * @returns {string[][]}
 */
export function terimGruplari(metin, ekDolgu = []) {
  const dolgu = new Set([...DOLGU, ...ekDolgu.map(dizinMetni)]);
  const gruplar = [];
  // "ahmet'in", "whatsapp'ta" gibi kesme işaretli eklerini at
  const temiz = String(metin ?? '').replace(/['’`][^\s'’`]*/g, '');
  for (const ham of dizinMetni(temiz).split(' ')) {
    if (!ham || dolgu.has(ham) || ham.length < 2 || /^(konus|yazis|mesajlas|gorus|aradi|gonder|bulus)/.test(ham)) continue;
    const k = kok(ham);
    if (!k || dolgu.has(k) || k.length < 2) continue;
    const es = ESANLAM[k] || Object.values(ESANLAM).find((g) => g[0] === k) || [k];
    // çok kelimeli eşanlamlılar FTS'de ifade olarak aranır
    gruplar.push([...new Set(es.map((x) => dizinMetni(x)))]);
  }
  return gruplar;
}

/** FTS4 standart sorgu sözdizimi: OR, örtük AND'den önce bağlanır -> "a* OR b* c*" = (a OR b) AND c */
export function ftsSorgusu(gruplar) {
  const terim = (t) => (t.includes(' ') ? `"${t}"` : (t.length >= 3 ? `${t}*` : t));
  return gruplar
    .map((g) => g.filter((t) => /^[a-z0-9 ]+$/.test(t)).map(terim).join(' OR '))
    .filter(Boolean)
    .join(' ');
}

/** Yazım hatası toleransı (kişi adları için): Levenshtein mesafesi */
export function mesafe(a, b) {
  a = dizinMetni(a); b = dizinMetni(b);
  const m = a.length; const n = b.length;
  if (Math.abs(m - n) > 2) return 99;
  const d = Array.from({ length: m + 1 }, (_, i) => [i]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return d[m][n];
}
