// AŞİL v17 — Niyet şeması ve whitelist sabitleri
// Bu dosya hem tarayıcıda hem Vercel sunucusunda aynen kullanılır.

export const SCHEMA_VERSION = '17.0';

export const NIYETLER = ['sorgu', 'islem', 'sohbet', 'belirsiz'];

export const SORGU_TIPLERI = [
  'harcama_toplam',       // belli dönem/kategori/alan toplam gider
  'gelir_toplam',         // toplam gelir
  'kategori_dagilim',     // giderlerin kategori dağılımı
  'fatura_listesi',       // faturalar (ödeme durumu filtresiyle)
  'yaklasan_odemeler',    // vadesi gelen ödemeler
  'abonelik_listesi',     // aktif abonelikler
  'butce_durum',          // bütçe hedefi / aşım durumu
  'karsilastirma',        // iki dönemin karşılaştırması
  'en_yuksek_harcamalar', // en büyük tekil harcamalar
  'bakiye_ozet',          // gelir - gider özeti
];

export const ISLEM_TIPLERI = [
  'hatirlatma_ekle',
  'odeme_isaretle',
  'kayit_ekle',
  'kayit_duzenle',
  'kayit_sil', // şemada var ki model niyeti açıkça bildirsin; motor HER ZAMAN reddeder
];

// Model ne üretirse üretsin bu işlemler asla uygulanmaz.
export const YASAKLI_ISLEMLER = new Set(['kayit_sil']);

export const ALANLAR = ['ev', 'ofis', 'tumu'];

export const DONEMLER = [
  'bugun', 'dun', 'bu_hafta', 'gecen_hafta', 'gelecek_hafta',
  'bu_ay', 'gecen_ay', 'gelecek_ay', 'bu_yil', 'gecen_yil',
  'son_n_gun', 'son_n_ay', 'ozel',
];

export const VARSAYILAN_KATEGORILER = [
  'market', 'kira', 'aidat', 'elektrik', 'su', 'dogalgaz', 'internet', 'telefon',
  'ulasim', 'yakit', 'yemek', 'saglik', 'egitim', 'eglence', 'giyim', 'abonelik',
  'vergi', 'sigorta', 'kredi', 'maas', 'ofis_gideri', 'diger',
];

export const ODEME_DURUMLARI = ['odendi', 'odenmedi', 'gecikmis', 'hepsi'];
export const ISLEM_DURUMLARI = ['yok', 'onay_bekliyor'];
export const OLCUTLER = ['harcama_toplam', 'gelir_toplam'];
export const DUYGULAR = ['notr', 'mutlu', 'endiseli', 'dusunceli', 'sasirmis', 'ciddi'];
export const EKSIK_ALANLAR = ['sorgu_tipi', 'donem', 'kategori', 'alan', 'hedef', 'tarih', 'tutar'];

export const LIMITLER = {
  maxMetin: 500,       // Groq'a gidecek en uzun metin
  maxIslem: 5,         // tek cümlede en fazla algılanan işlem
  maxHedefUzunluk: 80,
  maxN: 36,            // son_n_ay / son_n_gun üst sınırı
  enEskiYil: 2015,
  gelecekToleransGun: 400,
};

// Yer tutucu biçimi: [TUTAR_1], [TARIH_1] vb. Model yalnızca bunları geri yazabilir.
export const YER_TUTUCU_RE = /^\[(TUTAR|SAYI|KAYIT)_\d{1,2}\]$/;

const nullable = (type) => ({ type: [type, 'null'] });
const nullableEnum = (values) => ({ type: ['string', 'null'], enum: [...values, null] });

function donemNesnesi() {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['donem', 'n', 'baslangic', 'bitis'],
    properties: {
      donem: nullableEnum(DONEMLER),
      n: { ...nullable('integer'), description: 'son_n_gun/son_n_ay için sayı, diğerlerinde null' },
      baslangic: { ...nullable('string'), description: 'YYYY-MM-DD, yalnızca donem=ozel ise' },
      bitis: { ...nullable('string'), description: 'YYYY-MM-DD, yalnızca donem=ozel ise' },
    },
  };
}

/**
 * Groq Structured Outputs (strict:true) uyumlu JSON şeması.
 * Strict kurallar: tüm alanlar required, her nesnede additionalProperties:false,
 * isteğe bağlı alanlar ["tip","null"] ile. minimum/maximum gibi anahtarlar
 * strict modda doğrulanmadığı için kullanılmıyor; sınırları validator uygular.
 */
export function buildIntentSchema({ kategoriler = VARSAYILAN_KATEGORILER } = {}) {
  const donem = donemNesnesi();
  return {
    type: 'object',
    additionalProperties: false,
    required: [
      'niyet', 'sorgu_tipi', 'alan', 'donem', 'n', 'baslangic', 'bitis',
      'kategori', 'karsilastirma', 'olcut', 'odeme_durumu', 'islemler', 'islem_durumu',
      'duygu', 'eksik_bilgi', 'onceki_soruya_atif', 'guven',
    ],
    properties: {
      niyet: { type: 'string', enum: NIYETLER },
      sorgu_tipi: nullableEnum(SORGU_TIPLERI),
      alan: nullableEnum(ALANLAR),
      donem: donem.properties.donem,
      n: donem.properties.n,
      baslangic: donem.properties.baslangic,
      bitis: donem.properties.bitis,
      kategori: nullableEnum(kategoriler),
      karsilastirma: {
        anyOf: [donem, { type: 'null' }],
        description: 'Yalnızca sorgu_tipi=karsilastirma ise ikinci dönem',
      },
      olcut: { ...nullableEnum(OLCUTLER), description: 'Karşılaştırmada neyin kıyaslandığı: gider mi gelir mi' },
      odeme_durumu: nullableEnum(ODEME_DURUMLARI),
      islemler: {
        type: 'array',
        description: 'Kullanıcının istediği her değişiklik ayrı öğe. Sorgularda boş dizi.',
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['tip', 'hedef', 'tarih', 'tutar_ref', 'kategori'],
          properties: {
            tip: { type: 'string', enum: ISLEM_TIPLERI },
            hedef: { ...nullable('string'), description: 'Kısa hedef tanımı, ör. "elektrik faturası"' },
            tarih: { ...nullable('string'), description: 'YYYY-MM-DD veya null' },
            tutar_ref: { ...nullable('string'), description: 'Metindeki [TUTAR_n] yer tutucusu veya null' },
            kategori: nullableEnum(kategoriler),
          },
        },
      },
      islem_durumu: { type: 'string', enum: ISLEM_DURUMLARI },
      duygu: { type: 'string', enum: DUYGULAR },
      eksik_bilgi: { type: 'array', items: { type: 'string', enum: EKSIK_ALANLAR } },
      onceki_soruya_atif: { type: 'boolean' },
      guven: { type: 'number', description: '0 ile 1 arası' },
    },
  };
}

/** Boş (tüm alanları null) niyet nesnesi — yerel ayrıştırıcı ve birleştirme için. */
export function bosNiyet() {
  return {
    niyet: 'belirsiz', sorgu_tipi: null, alan: null, donem: null, n: null,
    baslangic: null, bitis: null, kategori: null, karsilastirma: null, olcut: null,
    odeme_durumu: null, islemler: [], islem_durumu: 'yok', duygu: 'notr',
    eksik_bilgi: [], onceki_soruya_atif: false, guven: 0,
  };
}
