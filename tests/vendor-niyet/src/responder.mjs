// Yerel yorumlayıcı: sonuçları cihazda doğal Türkçe konuşmaya çevirir.
// Finans sonuçları hiçbir zaman Groq'a gitmez; cümleyi bu dosya kurar.

import { aralikEtiketi } from './date-resolver.mjs';

export const KATEGORI_ADI = {
  market: 'market', kira: 'kira', aidat: 'aidat', elektrik: 'elektrik', su: 'su', dogalgaz: 'doğalgaz',
  internet: 'internet', telefon: 'telefon', ulasim: 'ulaşım', yakit: 'yakıt', yemek: 'yemek',
  saglik: 'sağlık', egitim: 'eğitim', eglence: 'eğlence', giyim: 'giyim', abonelik: 'abonelik',
  vergi: 'vergi', sigorta: 'sigorta', kredi: 'kredi', maas: 'maaş', ofis_gideri: 'ofis gideri', diger: 'diğer',
};

const ALAN_EKI = { ev: 'Evde ', ofis: 'Ofiste ', tumu: '' };

/** 1250.5 -> "1.250 lira 50 kuruş" */
export function tlOku(tutar) {
  if (typeof tutar !== 'number' || !Number.isFinite(tutar)) return 'bilinmeyen tutar';
  const negatif = tutar < 0; const t = Math.abs(tutar);
  const lira = Math.floor(t + 1e-9); const kurus = Math.round((t - lira) * 100);
  const metin = `${lira.toLocaleString('tr-TR')} lira${kurus ? ` ${kurus} kuruş` : ''}`;
  return negatif ? `eksi ${metin}` : metin;
}

const katAdi = (k) => KATEGORI_ADI[k] || k;
const ilkHarfBuyuk = (s) => s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1);

/**
 * @param {object} sorgu  sorguNesnesi() çıktısı (+ olcut)
 * @param {object} sonuc  uygulamanın yerel veri motorunun döndürdüğü sonuç (sözleşme README'de)
 * @returns {{konusma:string, duygu:string}}
 */
export function yanitOlustur(sorgu, sonuc) {
  const donem = sorgu.aralik ? aralikEtiketi(sorgu.aralik) : '';
  const alan = ALAN_EKI[sorgu.alan] ?? '';
  const kat = sorgu.kategori ? `${katAdi(sorgu.kategori)} için ` : '';
  if (!sonuc) return { konusma: 'Bu bilgi kayıtlarda görünmüyor. İstersen ilgili kaydı birlikte ekleyebiliriz.', duygu: 'dusunceli' };

  switch (sorgu.tip) {
    case 'harcama_toplam':
    case 'gelir_toplam': {
      const fiil = sorgu.tip === 'gelir_toplam' ? 'gelir kaydı' : 'harcama';
      if (!sonuc.adet && !sonuc.toplam) return { konusma: `${donem} döneminde ${alan.toLocaleLowerCase('tr-TR')}${kat}kayıtlı ${fiil} görünmüyor.`.replace(/\s+/g, ' ').trim(), duygu: 'dusunceli' };
      const ozne = sorgu.tip === 'gelir_toplam' ? 'toplam gelir' : 'toplam harcama';
      return { konusma: `${alan}${donem} döneminde ${kat}${ozne} ${tlOku(sonuc.toplam)}${sonuc.adet ? `, ${sonuc.adet} kayıt` : ''}.`, duygu: 'notr' };
    }
    case 'karsilastirma': {
      const a = sonuc.ana?.toplam ?? 0; const b = sonuc.ikinci?.toplam ?? 0;
      const d1 = donem; const d2 = sorgu.karsilastirmaAralik ? aralikEtiketi(sorgu.karsilastirmaAralik) : 'önceki dönem';
      const neyi = sorgu.olcut === 'gelir_toplam' ? 'gelir' : 'harcama';
      if (!b) return { konusma: `${ilkHarfBuyuk(d1)} ${kat}${neyi} ${tlOku(a)}. ${d2} için karşılaştıracak kayıt yok.`, duygu: 'dusunceli' };
      const fark = a - b; const yuzde = Math.round((Math.abs(fark) / b) * 100);
      if (fark === 0) return { konusma: `${ilkHarfBuyuk(d1)} ile ${d2} arasında ${kat}${neyi} aynı: ${tlOku(a)}.`, duygu: 'notr' };
      const yon = fark > 0 ? 'fazla' : 'az';
      const harcamaArtti = neyi === 'harcama' && fark > 0;
      const duygu = harcamaArtti && yuzde >= 20 ? 'endiseli' : (neyi === 'harcama' && fark < 0) || (neyi === 'gelir' && fark > 0) ? 'mutlu' : 'notr';
      return { konusma: `${ilkHarfBuyuk(d1)} ${kat}${neyi} ${tlOku(a)}. Bu, ${d2} dönemine göre ${tlOku(Math.abs(fark))}, yani yüzde ${yuzde} ${yon}.`, duygu };
    }
    case 'kategori_dagilim': {
      const k = [...(sonuc.kalemler || [])].sort((x, y) => y.tutar - x.tutar).slice(0, 3);
      if (!k.length) return { konusma: `${donem} döneminde kayıtlı harcama görünmüyor.`, duygu: 'dusunceli' };
      const liste = k.map((x) => `${katAdi(x.kategori)} ${tlOku(x.tutar)}`).join(', ');
      return { konusma: `${alan}${donem} döneminde en çok harcama yapılan kalemler: ${liste}.`, duygu: 'dusunceli' };
    }
    case 'fatura_listesi':
    case 'yaklasan_odemeler': {
      const k = sonuc.kalemler || [];
      if (!k.length) return { konusma: sorgu.tip === 'yaklasan_odemeler' ? 'Bu aralıkta bekleyen ödeme görünmüyor.' : 'Bu kritere uyan fatura görünmüyor.', duygu: 'mutlu' };
      const ilk = k.slice(0, 3).map((x) => `${x.etiket} ${tlOku(x.tutar)}`).join(', ');
      const kalan = k.length > 3 ? ` ve ${k.length - 3} kayıt daha` : '';
      const toplam = k.reduce((t, x) => t + (x.tutar || 0), 0);
      return { konusma: `${k.length} kayıt var: ${ilk}${kalan}. Toplam ${tlOku(toplam)}.`, duygu: k.some((x) => x.durum === 'gecikmis') ? 'endiseli' : 'notr' };
    }
    case 'abonelik_listesi': {
      const k = sonuc.kalemler || [];
      if (!k.length) return { konusma: 'Kayıtlı aktif abonelik görünmüyor.', duygu: 'notr' };
      const toplam = sonuc.aylikToplam ?? k.reduce((t, x) => t + (x.tutar || 0), 0);
      return { konusma: `${k.length} aktif abonelik var, aylık toplam ${tlOku(toplam)}.`, duygu: 'notr' };
    }
    case 'butce_durum': {
      const { butce, harcanan } = sonuc;
      if (!butce) return { konusma: 'Bu dönem için tanımlı bir bütçe görünmüyor. İstersen birlikte belirleyebiliriz.', duygu: 'dusunceli' };
      const kalan = butce - harcanan; const oran = Math.round((harcanan / butce) * 100);
      if (kalan < 0) return { konusma: `${alan}bütçe ${tlOku(-kalan)} aşılmış. Harcama bütçenin yüzde ${oran}'i seviyesinde.`, duygu: 'endiseli' };
      return { konusma: `${alan}bütçenin yüzde ${oran}'i kullanıldı, ${tlOku(kalan)} kaldı.`, duygu: oran >= 85 ? 'endiseli' : 'mutlu' };
    }
    case 'en_yuksek_harcamalar': {
      const k = (sonuc.kalemler || []).slice(0, 3);
      if (!k.length) return { konusma: `${donem} döneminde kayıtlı harcama görünmüyor.`, duygu: 'dusunceli' };
      return { konusma: `${donem} döneminin en büyük harcamaları: ${k.map((x) => `${x.etiket} ${tlOku(x.tutar)}`).join(', ')}.`, duygu: 'dusunceli' };
    }
    case 'bakiye_ozet': {
      const net = (sonuc.gelir || 0) - (sonuc.gider || 0);
      return { konusma: `${donem} döneminde gelir ${tlOku(sonuc.gelir || 0)}, gider ${tlOku(sonuc.gider || 0)}. Net durum ${tlOku(net)}.`, duygu: net >= 0 ? 'mutlu' : 'endiseli' };
    }
    default:
      return { konusma: 'Bu soruyu yanıtlayamadım.', duygu: 'dusunceli' };
  }
}

// ---------- Netleştirme ----------
const SORULAR = {
  sorgu_tipi: 'Neye bakayım: harcamalara mı, gelirlere mi, yoksa faturalara mı?',
  donem: 'Hangi dönem için bakayım? Bu ay, geçen ay ya da belli bir tarih aralığı söyleyebilirsin.',
  tarih: 'Tarihi anlayamadım. Gün ve ay olarak tekrar söyler misin? Örneğin 15 Ekim.',
  kategori: 'Bu kategoriyi tanımadım. Market, fatura, yakıt gibi bir kategori söyler misin?',
  alan: 'Ev için mi, ofis için mi bakayım?',
  hedef: 'Hangi kayıt için? Örneğin elektrik faturası.',
  tutar: 'Tutarı söyler misin?',
};

/** Sesli arayüz için tek seferde tek soru sorulur. */
export function netlestirmeSorusu(eksikler) {
  const sira = ['tarih', 'sorgu_tipi', 'donem', 'kategori', 'hedef', 'tutar', 'alan'];
  const ilk = sira.find((e) => eksikler.includes(e)) || eksikler[0];
  return SORULAR[ilk] || 'Bunu tam anlayamadım, biraz daha açık söyler misin?';
}

const ISLEM_ADI = {
  hatirlatma_ekle: 'hatırlatma kurma', odeme_isaretle: 'ödendi olarak işaretleme',
  kayit_ekle: 'yeni kayıt ekleme', kayit_duzenle: 'kayıt düzenleme', kayit_sil: 'kayıt silme',
};

export function islemOzeti(is) {
  const hedef = is.hedefEtiket || is.hedef;
  return `${hedef ? `${hedef} için ` : ''}${ISLEM_ADI[is.tip]}`;
}

export function onaySorusu(is) {
  switch (is.tip) {
    case 'odeme_isaretle': return `${is.hedefEtiket} ödendi olarak işaretlensin mi?`;
    case 'hatirlatma_ekle': return `${is.hedefEtiket || is.hedef} için ${aralikEtiketi({ baslangic: is.tarih, bitis: is.tarih })} tarihine hatırlatma kurayım mı?`;
    case 'kayit_ekle': return `${is.kategori ? `${ilkHarfBuyuk(katAdi(is.kategori))} kategorisine ` : ''}${tlOku(is.tutar)} tutarında kayıt eklensin mi?`;
    case 'kayit_duzenle': return `${is.hedefEtiket} kaydı${is.tutar != null ? ` ${tlOku(is.tutar)} olarak` : ''} güncellensin mi?`;
    default: return 'Bu işlemi onaylıyor musun?';
  }
}
