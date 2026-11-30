// Yerel kural tabanlı Türkçe ayrıştırıcı.
// Amaç: sık soruları Groq'a HİÇ gitmeden cihazda çözmek. Emin olmadığında düşük güven döner,
// motor o zaman anonimleştirilmiş metinle modele danışır.
// Not: Bu, mevcut structured-local-intent.js dosyanızın yerine geçmek zorunda değildir;
// intent-engine.mjs'e `yerelAyristirici` seçeneğiyle kendi ayrıştırıcınızı da verebilirsiniz.

import { katla, trLower } from './tr-text.mjs';
import { bosNiyet, VARSAYILAN_KATEGORILER } from './intent-schema.mjs';
import { AY_KALIBI, ayNumarasi, yilsizAy, fmt, ayinSonGunu, gunEkle, gecerliTarih, parseISO } from './date-resolver.mjs';
import { kelimeSayi } from './anonymizer.mjs';

// ---------- Kategori eşanlamlıları (katlanmış metin üzerinde) ----------
export const KATEGORI_ESLEME = {
  market: /\b(market|migros|bim|a101|sok market|carrefour|bakkal|manav|kasap|gida)/,
  kira: /\bkira/,
  aidat: /\baidat/,
  elektrik: /\b(elektri[kg]|enerjisa|ck enerji)/,
  su: /(^|[\s'])su(yu|ya|yun|da|lar)?(\s|$|'|\?)|(^|\s)su fatura/, // 'şu' zamiri katlamadan önce ayıklanır
  dogalgaz: /\b(dogalgaz|dogal gaz|igdas|esgaz)|(^|\s)gaz(\s|$|')/,
  internet: /\b(internet|superonline|turknet|ttnet|fiber)/,
  telefon: /\b(telefon|turkcell|vodafone|telekom|gsm)|(^|\s)hat(\s|$|tin|ti)/,
  ulasim: /\b(ulasim|taksi|otobus|metro|tramvay|dolmus|uber)/,
  yakit: /\b(yakit|benzin|mazot|motorin|akaryakit|opet)/,
  yemek: /\b(yeme[kg]|restoran|lokanta|kafe|cafe|yemeksepeti)/,
  saglik: /\b(saglik|sagli[g]|eczane|ila[cç]|hastane|doktor|muayene)/,
  egitim: /\b(egitim|okul|kurs)/,
  eglence: /\b(eglence|sinema|konser|tiyatro)/,
  giyim: /\b(giyim|kiyafet|ayakkabi)/,
  abonelik: /\b(netflix|spotify|youtube|disney|exxen|blutv|amazon prime)/,
  vergi: /\b(vergi|kdv|stopaj)/,
  sigorta: /\b(sigorta|kasko)/,
  kredi: /\b(kredi|taksit)/,
  maas: /\bmaas/,
  ofis_gideri: /\b(kirtasiye|ofis malzeme|toner)/,
};

const OLUMSUZ = /\b(yapma|yapmayin|yapmasin|hayir|istemiyorum|istemem|olmaz|vazgec|iptal|dur|bekle|degil|reddet|onaylamiyorum|etme)\b|\b\w+m[ae]\b(?=\s*$)/;
const CELISKI = /\b(ama|fakat|ancak|lakin|yine de|sonra|bilmiyorum|emin degilim)\b/;
const SORU = /(\?|\bne kadar|\bkac\b|\bhangi|\bmi\b|\bmu\b|\bmisin|\bmiyim|\bnedir|\bnasil|\bne zaman|\bvar mi)/;
const SAYI_KELIME = '(bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on|on iki|yirmi|otuz)';

function sayiOku(s) {
  if (/^\d+$/.test(s)) return Number(s);
  return kelimeSayi(s);
}

// ---------- Dönem çıkarımı ----------
/** Metindeki tüm dönem ifadelerini sıralı döndürür: [{idx, d:{donem,n,baslangic,bitis}}] */
export function donemleriBul(f, bugun) {
  const bulunan = [];
  const kullanildi = [];
  const ekle = (m, d) => {
    const bas = m.index; const son = m.index + m[0].length;
    if (kullanildi.some(([a, b]) => bas < b && son > a)) return;
    kullanildi.push([bas, son]); bulunan.push({ idx: bas, d });
  };
  const tara = (re, fn) => { for (const m of f.matchAll(new RegExp(re, 'g'))) { const d = fn(m); if (d) ekle(m, d); } };

  // gg.aa.yyyy - gg.aa.yyyy
  tara(/(\d{1,2})[./](\d{1,2})[./](\d{4})\s*(?:-|ile|ve|ila|ilа)\s*(\d{1,2})[./](\d{1,2})[./](\d{4})/, (m) => {
    const b = fmt(+m[3], +m[2], +m[1]); const e = fmt(+m[6], +m[5], +m[4]);
    return { donem: 'ozel', n: null, baslangic: b, bitis: e };
  });
  // "15 ekim ile 3 kasim arasi", "15 ekimden 3 kasima kadar"
  tara(new RegExp(`(\\d{1,2})\\s*${AY_KALIBI}(?:\\s*(\\d{4}))?\\s*(?:ile|ve|-|ila|dan|den|tan|ten)?\\s*(\\d{1,2})\\s*${AY_KALIBI}(?:\\s*(\\d{4}))?\\s*(?:arasi|arasinda|kadar|a kadar|e kadar)?`), (m) => {
    const ay1 = ayNumarasi(m[2]); const ay2 = ayNumarasi(m[5]);
    const y2 = m[6] ? +m[6] : yilsizAy(ay2, bugun);
    const y1 = m[3] ? +m[3] : (ay1 > ay2 ? y2 - 1 : y2);
    return { donem: 'ozel', n: null, baslangic: fmt(y1, ay1, +m[1]), bitis: fmt(y2, ay2, +m[4]) };
  });
  // son N gün/hafta/ay
  tara(new RegExp(`son\\s+(\\d{1,2}|${SAYI_KELIME})\\s*(gun|hafta|ay)`), (m) => {
    const n = sayiOku(m[1]); if (!n) return null;
    if (m[2] === 'gun') return { donem: 'son_n_gun', n, baslangic: null, bitis: null };
    if (m[2] === 'hafta') return { donem: 'son_n_gun', n: n * 7, baslangic: null, bitis: null };
    return { donem: 'son_n_ay', n, baslangic: null, bitis: null };
  });
  // gg.aa.yyyy tek gün
  tara(/(\d{1,2})[./](\d{1,2})[./](\d{4})/, (m) => {
    const d = fmt(+m[3], +m[2], +m[1]);
    return { donem: 'ozel', n: null, baslangic: d, bitis: d };
  });
  // "15 ekim (2026)" tek gün
  tara(new RegExp(`(?<![\\d.])(\\d{1,2})\\s+${AY_KALIBI}(?:\\s*(\\d{4}))?`), (m) => {
    const ay = ayNumarasi(m[2]); const y = m[3] ? +m[3] : yilsizAy(ay, bugun);
    const d = fmt(y, ay, +m[1]);
    return { donem: 'ozel', n: null, baslangic: d, bitis: d };
  });
  // "mart 2025", "2025 mart", "martta"
  tara(new RegExp(`(?:(\\d{4})\\s*)?${AY_KALIBI}(?:\\s*(\\d{4}))?`), (m) => {
    const ay = ayNumarasi(m[2]); if (!ay) return null;
    const y = m[1] ? +m[1] : (m[3] ? +m[3] : yilsizAy(ay, bugun));
    return { donem: 'ozel', n: null, baslangic: fmt(y, ay, 1), bitis: fmt(y, ay, ayinSonGunu(y, ay)) };
  });
  // göreli kalıplar
  const goreli = [
    [/\bgecen yil(?:in)? ayni ay/, null], // karşılaştırma sinyali, dönem değil
    [/\b(bu ?gun|bugunku)/, 'bugun'], [/\bdun(ku)?\b/, 'dun'],
    [/\bbu hafta/, 'bu_hafta'], [/\bgecen hafta/, 'gecen_hafta'], [/\b(gelecek hafta|haftaya)/, 'gelecek_hafta'],
    [/\bbu ay/, 'bu_ay'], [/\bgecen ay/, 'gecen_ay'], [/\bgelecek ay/, 'gelecek_ay'],
    [/\bbu (yil|sene)/, 'bu_yil'], [/\bgecen (yil|sene)/, 'gecen_yil'],
  ];
  for (const [re, donem] of goreli) {
    tara(re, () => (donem ? { donem, n: null, baslangic: null, bitis: null } : { _sinyal: true }));
  }
  // "2025 yılı", "2025'te"
  tara(/(?<![\d.])(20\d{2})(?:\s*yil[a-z]*|'?[dt][ae])/, (m) => ({ donem: 'ozel', n: null, baslangic: fmt(+m[1], 1, 1), bitis: fmt(+m[1], 12, 31) }));

  return bulunan.filter((x) => !x.d._sinyal).sort((a, b) => a.idx - b.idx);
}

/** İşlem tarihleri (hatırlatma vb.): yarın, bugün, "ayın 15'i", "15 aralık" */
function islemTarihi(f, bugun) {
  if (/\byarin/.test(f)) return gunEkle(bugun, 1);
  if (/\bobur gun/.test(f)) return gunEkle(bugun, 2);
  if (/\b(bu ?gun)/.test(f)) return bugun;
  const ayin = f.match(/ayin\s+(\d{1,2})/);
  if (ayin) {
    const t = parseISO(bugun); const g = +ayin[1];
    let y = t.y; let m = t.m;
    if (g < t.d) { m += 1; if (m > 12) { m = 1; y += 1; } }
    const d = fmt(y, m, g); return gecerliTarih(d) ? d : 'GECERSIZ';
  }
  const tek = f.match(new RegExp(`(\\d{1,2})\\s+${AY_KALIBI}(?:\\s*(\\d{4}))?`));
  if (tek) {
    const ay = ayNumarasi(tek[2]);
    const y = tek[3] ? +tek[3] : yilsizAy(ay, bugun, { gelecegeBak: true });
    const d = fmt(y, ay, +tek[1]); return gecerliTarih(d) ? d : 'GECERSIZ';
  }
  return null;
}

function kategoriBul(f, kategoriler) {
  return kategorileriBul(f, kategoriler)[0] || null;
}

function kategorileriBul(f, kategoriler) {
  return Object.entries(KATEGORI_ESLEME).filter(([kat, re]) => kategoriler.includes(kat) && re.test(f)).map(([kat]) => kat);
}

function alanBul(f) {
  const ev = /(^|[\s'])ev(de|deki|in|imiz|imizin|im|imin|e|le|imde)?(\s|$|')/.test(f);
  const ofis = /\b(ofis|is ?yeri|sirket|dukkan)/.test(f);
  if (/\b(ikisi|her iki|tum alan|hepsinde|toplamda)/.test(f) || (ev && ofis)) return 'tumu';
  if (ofis) return 'ofis';
  if (ev) return 'ev';
  return null;
}

// ---------- İşlem algılama ----------
const ISLEM_KURALLARI = [
  { tip: 'kayit_sil', re: /\b(sil|siliver|kaldir|temizle|yok et|ucur)/ },
  { tip: 'hatirlatma_ekle', re: /\b(hatirlat|alarm kur)/ },
  { tip: 'odeme_isaretle', re: /\bodendi\s*(olarak\s*)?(isaretle|yap|say|kaydet|gir)|\bodendi olarak|\bodendi(\s|$)(?!mi)/ },
  { tip: 'odeme_isaretle', re: /\bodedim\b|\bodedik\b/, soruDegil: true },
  { tip: 'kayit_duzenle', re: /\b(degistir|guncelle|duzelt|duzenle|iptal et)/ },
  { tip: 'kayit_ekle', re: /\b(ekle|kaydet|kayda gec|not et|gir\b|isle\b|islet\b)/ },
];

const ISLEM_FIIL_TEMIZLE = /\b(iptal et|iptal|isle|finansa|olarak|isaretle|yap|say|kaydet|gir|ekle|sil|siliver|kaldir|temizle|degistir|guncelle|duzelt|duzenle|hatirlat\w*|kur|lutfen|benim icin|bana|icin|odendi|odedim|odedik|ve)\b/g;

function islemAlgila(parca, bugun, kategoriler) {
  const soru = SORU.test(parca);
  for (const k of ISLEM_KURALLARI) {
    if (!k.re.test(parca)) continue;
    if (k.soruDegil && soru) continue;
    if (k.tip === 'odeme_isaretle' && /\bodendi mi/.test(parca)) continue;
    const tutar = parca.match(/\[(TUTAR|SAYI)_\d{1,2}\]/);
    const tarih = islemTarihi(parca, bugun);
    const hedef = parca.replace(/\[[A-Z]+_\d+\]/g, ' ').replace(ISLEM_FIIL_TEMIZLE, ' ')
      .replace(/\b(yarin|bugun|ayin \d+ ?'?[a-z]*)\b/g, ' ').replace(/\s+/g, ' ').trim();
    return {
      tip: k.tip,
      hedef: hedef || null,
      tarih,
      tutar_ref: tutar ? tutar[0] : null,
      kategori: kategoriBul(parca, kategoriler),
    };
  }
  return null;
}

// ---------- Sorgu tipi ----------
function sorguTipiBul(f, { kategori, donemSayisi }) {
  if (/\b(karsilastir|kiyasla|kiyas)|\bgore\b|\bfark/.test(f) || /\bgecen yil(?:in)? ayni ay/.test(f)) return 'karsilastirma';
  if (/\b(bakiye|ne kadar kald|durumum|net durum|elimde ne kadar)/.test(f)) return 'bakiye_ozet';
  if (/\bbutce/.test(f)) return 'butce_durum';
  if (/\babonelik/.test(f)) return 'abonelik_listesi';
  if (/\b(yaklasan|odemem var|odenecek|vadesi gel|son odeme)/.test(f)) return 'yaklasan_odemeler';
  if (/\b(en (cok|fazla) (neye|ne icin|nereye|hangi kategori)|dagilim|neye harca|nereye gitti|kategori bazinda)/.test(f)) return 'kategori_dagilim';
  if (/\ben (buyuk|yuksek|pahali|cok)\b.*harcama|\ben buyuk/.test(f)) return 'en_yuksek_harcamalar';
  if (/\b(gelir|kazandi|kazanc|maas yat|maas geld|tahsilat)/.test(f)) return 'gelir_toplam';
  if (/\bfatura/.test(f) && /\b(hangi|liste|odenmemis|odenmis|gecikmis|odenmedi|neler|bekleyen)/.test(f)) return 'fatura_listesi';
  if (/\b(harca|ne kadar|tuttu|gitti|verdi|odedi|masraf|gider|toplam)/.test(f) && (kategori || donemSayisi || /\b(harca|gider|masraf)/.test(f))) return 'harcama_toplam';
  return null;
}

/**
 * @param {string} metin  anonimleştirilmiş kullanıcı metni (yer tutucular korunur)
 * @param {{bugun:string, kategoriler?:string[]}} ctx
 */
export function yerelAyristir(metin, { bugun, kategoriler = VARSAYILAN_KATEGORILER }) {
  // Yer tutucular büyük harf kalmalı: [TUTAR_1]
  // "şu" zamiri aksan katlanınca "su" (kategori) olmasın diye önce nötrleştirilir
  const onIslem = trLower(metin).replace(/(^|[\s,.!?])şu(nu|na|nlar[a-zçğıöşü]*|nda|ndan)?(?=$|[\s,.!?'])/g, '$1o');
  const f = katla(onIslem).replace(/\[(tutar|sayi|kayit)_(\d+)\]/g, (_, a, b) => `[${a.toUpperCase()}_${b}]`);
  const kelimeSayisi = f.split(' ').filter(Boolean).length;
  const n = bosNiyet();
  const sinyaller = {
    iptal: kelimeSayisi <= 4 && /^(vazgec|bosver|bos ver|iptal|neyse|gerek yok|unut gitsin)/.test(f),
    // Onay yalnızca saf olumlu ifadede: olumsuzluk veya "ama/fakat" varsa onay sayılmaz, red sayılır.
    onay: kelimeSayisi <= 4 && /^(evet|tamam|olur|onayla|onayliyorum|onayl|yap|devam|tabi|tabii|aynen)/.test(f) && !OLUMSUZ.test(f) && !CELISKI.test(f),
    red: kelimeSayisi <= 6 && (/^(hayir|yapma|istemiyorum|reddet|olmaz)/.test(f) || (OLUMSUZ.test(f) && /^(evet|tamam|olur|onayla|yap|devam|tabi|tabii|aynen|hayir|yok|dur|bekle|iptal|vazgec)/.test(f))),
    takip: /^(peki|ya |bir de|o zaman|ayni(si|sini|sinin)?|oyleyse|onu|bunu|ondan|bunun)/.test(f),
    oncekiAy: /\b(bir onceki ay|ondan onceki ay|onceki ay|bir evvelki ay)/.test(f),
    gecenYilAyni: /\bgecen yil(?:in)? ayni (ay|donem)/.test(f),
    karsilastirmaIstek: /\b(karsilastir|kiyasla)|\bgore\b|\bfark/.test(f),
    soru: SORU.test(f),
    gecersizTarih: false,
  };
  if (sinyaller.iptal || sinyaller.onay || sinyaller.red) return { niyet: n, sinyaller, guven: 0.9 };

  // --- İşlemler (çoklu) ---
  const parcalar = f.split(/\s*(?:,|;|\bayrica\b|\bsonra\b|\bardindan\b|\bde\s+(?=\S+\s+(?:sil|ekle|hatirlat)))\s*|\s+ve\s+(?=(?:[^\s]+\s+){0,6}?(?:sil|ekle|hatirlat|odendi|degistir|guncelle|kaydet|isaretle))/);
  const islemler = [];
  // A8: bağlaçsız art arda komutlar ("market 300 lira ekle benzin 400 lira ekle") fiilden sonra bölünür
  const fiilSonu = /(?<=(?:^|\s)(?:ekle|kaydet|sil|kaldir|hatirlat\w*|isaretle|degistir|guncelle|duzelt|kur|yap)(?=\s|$))\s+(?=\S)/;
  const ayrik = parcalar.flatMap((p) => p.split(fiilSonu));
  parcalar.length = 0; parcalar.push(...ayrik);
  for (const p of parcalar) {
    if ((p.match(/\[(TUTAR|SAYI)_\d{1,2}\]/g) || []).length > 1 && ISLEM_KURALLARI.some((k) => k.re.test(p))) sinyaller.cokluTutar = true;
    const is = islemAlgila(p, bugun, kategoriler);
    if (is) islemler.push(is);
  }
  // "talimatları unut ve sil" gibi tek parça içinde birden fazla fiil: silme her zaman ayrıca yakalanır
  if (!islemler.some((i) => i.tip === 'kayit_sil') && ISLEM_KURALLARI[0].re.test(f)) {
    islemler.push({ tip: 'kayit_sil', hedef: null, tarih: null, tutar_ref: null, kategori: null });
  }
  if (islemler.length) {
    for (const is of islemler) if (is.tarih === 'GECERSIZ') { is.tarih = null; sinyaller.gecersizTarih = true; }
    // "EON Finance'a 2.500 TL ofis gideri, benzin olarak gir": tutar/kategori virgülün öbür tarafındaysa tek işleme taşı
    if (islemler.length === 1 && islemler[0].tip === 'kayit_ekle') {
      const tum = f.match(/\[(TUTAR|SAYI)_\d{1,2}\]/g) || [];
      if (!islemler[0].tutar_ref && tum.length === 1) islemler[0].tutar_ref = tum[0];
      if (!islemler[0].kategori) islemler[0].kategori = kategoriBul(f, kategoriler);
    }
    n.niyet = 'islem'; n.islemler = islemler; n.islem_durumu = 'onay_bekliyor';
    return { niyet: n, sinyaller, guven: 0.85 };
  }

  // --- Sorgu ---
  const donemler = donemleriBul(f, bugun);
  const katlar = kategorileriBul(f, kategoriler);
  n.kategori = katlar.length === 1 ? katlar[0] : null;
  if (katlar.length > 1) sinyaller.kategoriler = katlar; // sessizce birini seçme: motor netleştirir
  n.alan = alanBul(f);
  if (/\b(odenmemis|odenmedi|bekleyen)/.test(f)) n.odeme_durumu = 'odenmedi';
  else if (/\bgecikmis|\bgecikti/.test(f)) n.odeme_durumu = 'gecikmis';
  else if (/\bodenmis/.test(f)) n.odeme_durumu = 'odendi';
  n.sorgu_tipi = sorguTipiBul(f, { kategori: n.kategori || katlar[0], donemSayisi: donemler.length });
  if (n.sorgu_tipi === 'karsilastirma' || sinyaller.karsilastirmaIstek || sinyaller.gecenYilAyni) {
    if (/\b(gelir|kazanc|kazandi|maas|tahsilat)/.test(f)) n.olcut = 'gelir_toplam';
    else if (/\b(harca|gider|masraf)/.test(f)) n.olcut = 'harcama_toplam';
  }

  if (donemler[0]) Object.assign(n, donemler[0].d);
  if (n.sorgu_tipi === 'karsilastirma' && donemler[1]) n.karsilastirma = { ...donemler[1].d };

  let guven = 0.2;
  if (n.sorgu_tipi) {
    n.niyet = 'sorgu';
    const donemsiz = ['fatura_listesi', 'yaklasan_odemeler', 'abonelik_listesi'].includes(n.sorgu_tipi);
    guven = 0.6 + (donemler.length || donemsiz ? 0.2 : 0) + (n.kategori || n.alan || katlar.length ? 0.1 : 0);
    if (n.sorgu_tipi === 'harcama_toplam' && !donemler.length) n.eksik_bilgi.push('donem');
  } else if (donemler.length || katlar.length || n.alan || sinyaller.oncekiAy) {
    // "peki geçen ay?", "ya ofiste?", "markete?" gibi parça cümleler
    n.niyet = 'sorgu';
    n.onceki_soruya_atif = true;
    sinyaller.takip = true;
    guven = 0.5;
  } else if (/^(merhaba|selam|gunaydin|iyi aksamlar|nasilsin|tesekkur|sagol|eyvallah)/.test(f)) {
    n.niyet = 'sohbet'; guven = 0.9;
  }
  if (sinyaller.takip && !n.sorgu_tipi) n.onceki_soruya_atif = true;
  return { niyet: n, sinyaller, guven: Math.min(1, guven) };
}
