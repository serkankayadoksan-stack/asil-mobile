// Whitelist doğrulayıcı: modelden (veya yerel ayrıştırıcıdan) gelen niyeti
// güvenli, normalleştirilmiş bir nesneye çevirir. Tanınmayan her şey atılır.

import {
  NIYETLER, SORGU_TIPLERI, ISLEM_TIPLERI, YASAKLI_ISLEMLER, ALANLAR, DONEMLER,
  VARSAYILAN_KATEGORILER, ODEME_DURUMLARI, DUYGULAR, OLCUTLER, EKSIK_ALANLAR, LIMITLER,
  YER_TUTUCU_RE, bosNiyet,
} from './intent-schema.mjs';
import { donemCoz, gecerliTarih, parseISO, gunEkle, gunFarki } from './date-resolver.mjs';

const enumMu = (liste, v) => typeof v === 'string' && liste.includes(v);
const temizMetin = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>{}]/g, '').trim().slice(0, max) || null : null);

/**
 * @param {any} ham  JSON.parse sonucu
 * @param {{bugun:string, kategoriler?:string[]}} ctx
 * @returns {{ok:boolean, niyet:object, hatalar:string[], uyarilar:string[], netlestir:string[]}}
 *   hatalar  -> niyet kullanılamaz, netleştirme şart
 *   netlestir-> eksik/şüpheli alanlar (kullanıcıya sorulacak)
 */
export function niyetDogrula(ham, { bugun, kategoriler = VARSAYILAN_KATEGORILER }) {
  const hatalar = []; const uyarilar = []; const netlestir = new Set();
  const n = bosNiyet();

  if (!ham || typeof ham !== 'object' || Array.isArray(ham)) {
    return { ok: false, niyet: n, hatalar: ['json_nesne_degil'], uyarilar, netlestir: [] };
  }

  // --- niyet ---
  if (enumMu(NIYETLER, ham.niyet)) n.niyet = ham.niyet;
  else hatalar.push('gecersiz_niyet');

  // --- sorgu tipi ---
  if (ham.sorgu_tipi != null) {
    if (enumMu(SORGU_TIPLERI, ham.sorgu_tipi)) n.sorgu_tipi = ham.sorgu_tipi;
    else { hatalar.push('whitelist_disi_sorgu'); }
  }

  // --- alan ---
  if (ham.alan != null) {
    if (enumMu(ALANLAR, ham.alan)) n.alan = ham.alan; else uyarilar.push('gecersiz_alan_atildi');
  }

  // --- kategori ---
  if (ham.kategori != null) {
    if (enumMu(kategoriler, ham.kategori)) n.kategori = ham.kategori;
    else { uyarilar.push('bilinmeyen_kategori'); netlestir.add('kategori'); }
  }

  // --- karşılaştırma ölçütü ---
  if (ham.olcut != null) {
    if (enumMu(OLCUTLER, ham.olcut)) n.olcut = ham.olcut; else uyarilar.push('gecersiz_olcut_atildi');
  }

  // --- ödeme durumu ---
  if (ham.odeme_durumu != null) {
    if (enumMu(ODEME_DURUMLARI, ham.odeme_durumu)) n.odeme_durumu = ham.odeme_durumu;
    else uyarilar.push('gecersiz_odeme_durumu_atildi');
  }

  // --- ana dönem ---
  const ana = donemDogrula(ham, bugun, 'ana', uyarilar, netlestir);
  Object.assign(n, ana.alanlar);
  n._aralik = ana.aralik;

  // --- karşılaştırma dönemi ---
  if (ham.karsilastirma != null && typeof ham.karsilastirma === 'object') {
    const ikinci = donemDogrula(ham.karsilastirma, bugun, 'karsilastirma', uyarilar, netlestir);
    if (ikinci.aralik) { n.karsilastirma = ikinci.alanlar; n._karsilastirmaAralik = ikinci.aralik; }
  }

  // --- işlemler ---
  const islemler = Array.isArray(ham.islemler) ? ham.islemler : [];
  if (islemler.length > LIMITLER.maxIslem) uyarilar.push('fazla_islem_kesildi');
  for (const is of islemler.slice(0, LIMITLER.maxIslem)) {
    if (!is || !enumMu(ISLEM_TIPLERI, is.tip)) { hatalar.push('whitelist_disi_islem'); continue; }
    const tarih = is.tarih == null ? null : (gecerliTarih(is.tarih) ? is.tarih : (netlestir.add('tarih'), uyarilar.push('gecersiz_islem_tarihi'), null));
    const tutarRef = typeof is.tutar_ref === 'string' && YER_TUTUCU_RE.test(is.tutar_ref) ? is.tutar_ref : null;
    if (is.tutar_ref != null && !tutarRef) uyarilar.push('gecersiz_tutar_ref_atildi');
    n.islemler.push({
      tip: is.tip,
      hedef: temizMetin(is.hedef, LIMITLER.maxHedefUzunluk),
      tarih,
      tutar_ref: tutarRef,
      kategori: enumMu(kategoriler, is.kategori) ? is.kategori : null,
      yasakli: YASAKLI_ISLEMLER.has(is.tip),
    });
  }

  // Model ne derse desin: işlem varsa durum her zaman onay_bekliyor, yoksa 'yok'.
  n.islem_durumu = n.islemler.length ? 'onay_bekliyor' : 'yok';
  if (ham.islem_durumu != null && ham.islem_durumu !== n.islem_durumu) uyarilar.push('islem_durumu_motor_tarafindan_ayarlandi');
  if (n.islemler.length && n.niyet !== 'islem') { n.niyet = 'islem'; uyarilar.push('niyet_isleme_cekildi'); }
  if (n.niyet === 'islem' && !n.islemler.length) { hatalar.push('islem_niyeti_bos'); }

  // --- duygu, eksik bilgi, atıf, güven ---
  n.duygu = enumMu(DUYGULAR, ham.duygu) ? ham.duygu : 'notr';
  if (Array.isArray(ham.eksik_bilgi)) for (const e of ham.eksik_bilgi) if (enumMu(EKSIK_ALANLAR, e)) netlestir.add(e);
  n.onceki_soruya_atif = ham.onceki_soruya_atif === true;
  n.guven = typeof ham.guven === 'number' && Number.isFinite(ham.guven) ? Math.min(1, Math.max(0, ham.guven)) : 0;

  // --- anlamsal tutarlılık ---
  if (n.niyet === 'sorgu') {
    if (!n.sorgu_tipi) netlestir.add('sorgu_tipi');
    const donemGerekli = !['abonelik_listesi', 'yaklasan_odemeler', 'fatura_listesi'].includes(n.sorgu_tipi);
    if (donemGerekli && !n._aralik && !netlestir.has('tarih')) netlestir.add('donem');
    if (n.sorgu_tipi === 'karsilastirma' && !n._karsilastirmaAralik) netlestir.add('donem');
  }
  if (n.sorgu_tipi !== 'karsilastirma') { n.karsilastirma = null; delete n._karsilastirmaAralik; }

  return { ok: hatalar.length === 0, niyet: n, hatalar, uyarilar, netlestir: [...netlestir] };
}

function donemDogrula(kaynak, bugun, etiket, uyarilar, netlestir) {
  const alanlar = { donem: null, n: null, baslangic: null, bitis: null };
  if (kaynak.donem == null) return { alanlar, aralik: null };
  if (!enumMu(DONEMLER, kaynak.donem)) { uyarilar.push(`${etiket}_gecersiz_donem`); netlestir.add('donem'); return { alanlar, aralik: null }; }
  alanlar.donem = kaynak.donem;
  if (kaynak.donem === 'son_n_gun' || kaynak.donem === 'son_n_ay') {
    const sayi = Number.isInteger(kaynak.n) ? kaynak.n : null;
    if (!sayi || sayi < 1 || sayi > LIMITLER.maxN) { uyarilar.push(`${etiket}_n_sinir_disi`); netlestir.add('donem'); return { alanlar: { ...alanlar, donem: null }, aralik: null }; }
    alanlar.n = sayi;
  }
  if (kaynak.donem === 'ozel') {
    let b = kaynak.baslangic; let e = kaynak.bitis;
    if (!gecerliTarih(b) || !gecerliTarih(e)) { uyarilar.push(`${etiket}_gecersiz_tarih`); netlestir.add('tarih'); return { alanlar: { ...alanlar, donem: null }, aralik: null }; }
    if (gunFarki(b, e) < 0) { [b, e] = [e, b]; uyarilar.push(`${etiket}_tarihler_yer_degistirildi`); }
    if (parseISO(b).y < LIMITLER.enEskiYil) { uyarilar.push(`${etiket}_cok_eski_tarih`); netlestir.add('tarih'); return { alanlar: { ...alanlar, donem: null }, aralik: null }; }
    if (gunFarki(gunEkle(bugun, LIMITLER.gelecekToleransGun), e) > 0) { uyarilar.push(`${etiket}_cok_ileri_tarih`); netlestir.add('tarih'); return { alanlar: { ...alanlar, donem: null }, aralik: null }; }
    alanlar.baslangic = b; alanlar.bitis = e;
  }
  const aralik = donemCoz(alanlar, bugun);
  if (!aralik) { netlestir.add('donem'); return { alanlar: { ...alanlar, donem: null }, aralik: null }; }
  return { alanlar, aralik };
}

/**
 * Doğrulanmış niyeti YALNIZCA şema alanlarına indirger (iç alanlar ve bilinmeyen anahtarlar düşer).
 * Sunucu istemciye sadece bunu döndürür.
 */
export function semayaIndirge(n) {
  const d = (o) => (o ? { donem: o.donem ?? null, n: o.n ?? null, baslangic: o.baslangic ?? null, bitis: o.bitis ?? null } : null);
  return {
    niyet: n.niyet, sorgu_tipi: n.sorgu_tipi, alan: n.alan, ...d(n), kategori: n.kategori,
    karsilastirma: d(n.karsilastirma), olcut: n.olcut ?? null, odeme_durumu: n.odeme_durumu,
    islemler: (n.islemler || []).map((i) => ({ tip: i.tip, hedef: i.hedef, tarih: i.tarih, tutar_ref: i.tutar_ref, kategori: i.kategori })),
    islem_durumu: n.islem_durumu, duygu: n.duygu, eksik_bilgi: [...(n.eksik_bilgi || [])],
    onceki_soruya_atif: n.onceki_soruya_atif, guven: n.guven,
  };
}

/** Uygulamanın yerel veri motoruna gidecek nihai, salt-okunur sorgu nesnesi. */
export function sorguNesnesi(niyet) {
  return Object.freeze({
    tip: niyet.sorgu_tipi,
    alan: niyet.alan || 'tumu',
    kategori: niyet.kategori,
    odemeDurumu: niyet.odeme_durumu,
    aralik: niyet._aralik ? { ...niyet._aralik } : null,
    karsilastirmaAralik: niyet._karsilastirmaAralik ? { ...niyet._karsilastirmaAralik } : null,
  });
}
