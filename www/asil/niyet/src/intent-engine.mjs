// AŞİL v17 — JSON Intent Engine (orkestratör)
// Akış: anonimleştir -> yerel ayrıştır -> (gerekirse) Groq -> bağlamla birleştir -> whitelist doğrula
//       -> sorgu: yerel veri motoru + yerel yorum | işlem: onay önerisi | eksik: netleştirme

import { VARSAYILAN_KATEGORILER, YASAKLI_ISLEMLER } from './intent-schema.mjs';
import { anonimlestir, yerTutucuCoz, modeleGidecekMetin } from './anonymizer.mjs';
import { yerelAyristir as varsayilanAyristirici } from './local-parser.mjs';
import { BaglamYoneticisi } from './context-manager.mjs';
import { niyetDogrula, sorguNesnesi } from './intent-validator.mjs';
import { bugunIstanbul } from './date-resolver.mjs';
import { yanitOlustur, netlestirmeSorusu, onaySorusu, islemOzeti, KATEGORI_ADI } from './responder.mjs';
import { katla } from './tr-text.mjs';

/** Bozuk / kod bloklu / önü-arkası metinli JSON'u güvenle ayrıştırmayı dener. */
export function guvenliJsonAyristir(girdi) {
  if (girdi && typeof girdi === 'object') return girdi;
  if (typeof girdi !== 'string') return null;
  const s = girdi.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
  try { return JSON.parse(s); } catch { /* devam */ }
  const bas = s.indexOf('{'); const son = s.lastIndexOf('}');
  if (bas >= 0 && son > bas) {
    try { return JSON.parse(s.slice(bas, son + 1)); } catch { /* devam */ }
  }
  return null;
}

const ONAY_SURESI_MS = 2 * 60 * 1000;
const HEDEF_GEREKEN = new Set(['odeme_isaretle', 'kayit_duzenle', 'hatirlatma_ekle']);

/**
 * @param {object} o
 * @param {(sorgu:object)=>Promise<object>} o.sorguCalistir  Mevcut yerel veri motorunuz (localStorage). ZORUNLU.
 * @param {(girdi:{metin:string,bugun:string,baglam:object,kategoriler:string[]})=>Promise<object|string>} [o.model]
 *        /api/intent çağrısı. Yalnızca anonim metin + yapısal bağlam alır.
 * @param {(hedef:string, islem:object)=>Promise<Array<{id:string,etiket:string}>>} [o.hedefBul]  Cihazda kayıt arama
 * @param {(islem:object)=>Promise<any>} [o.islemUygula]  Mevcut onay mekanizmanızın uygulama fonksiyonu
 * @param {()=>string[]} [o.hassasTerimler]  Cihazdaki alıcı/kişi/firma adları (Groq'a gitmemesi için)
 * @param {(metin:string,ctx:object)=>object} [o.yerelAyristirici]  structured-local-intent.js adaptörü
 * @param {()=>string} [o.bugun]
 * @param {string[]} [o.kategoriler]
 * @param {number} [o.guvenEsigi]
 * @param {object} [o.baglamAyarlari]
 */
export function niyetMotoruOlustur(o) {
  if (typeof o?.sorguCalistir !== 'function') throw new Error('sorguCalistir zorunludur');
  const kategoriler = o.kategoriler || VARSAYILAN_KATEGORILER;
  const bugunAl = o.bugun || (() => bugunIstanbul());
  const ayristir = o.yerelAyristirici || varsayilanAyristirici;
  const esik = o.guvenEsigi ?? 0.7;
  const baglam = new BaglamYoneticisi(o.baglamAyarlari);
  const saat = o.baglamAyarlari?.saat || (() => Date.now());
  let bekleyenOnay = null; // {onayId, islem, ts}
  let islemKuyrugu = [];   // çoklu işlemde sıradakiler
  let sonHarita = {};

  const yanit = (tur, konusma, ek = {}) => ({ tur, konusma, duygu: ek.duygu || 'notr', ...ek });
  const netlestir = (eksikler, ek = {}) => yanit('netlestirme', ek.konusma || netlestirmeSorusu(eksikler), { duygu: 'dusunceli', eksikler, ...ek });

  async function isle(hamMetin) {
    const bugun = bugunAl();
    const terimler = o.hassasTerimler ? o.hassasTerimler() : [];
    const anon = anonimlestir(hamMetin, { hassasTerimler: terimler });
    sonHarita = anon.harita;
    const yerel = ayristir(anon.metin, { bugun, kategoriler });
    const s = yerel.sinyaller || {};

    // --- Sesli onay / red ---
    if (bekleyenOnay && (s.onay || s.red)) return onayla(bekleyenOnay.onayId, s.onay === true);
    // A3: onay beklerken gelen başka her cümle bekleyen onayı geçersiz kılar
    if (bekleyenOnay) { bekleyenOnay = null; islemKuyrugu = []; }
    const coklu = baglam.bekleyenAl('coklu_islem');
    if (coklu && (s.onay || s.red)) {
      baglam.bekleyenTemizle();
      if (s.red) return yanit('sohbet', 'Tamam, hiçbir işlem yapmadım.');
      islemKuyrugu = coklu.kuyruk.slice(1);
      sonHarita = coklu.harita || {};
      return islemHazirla(coklu.kuyruk[0], bugun);
    }
    if (s.iptal) {
      baglam.bekleyenTemizle(); bekleyenOnay = null; islemKuyrugu = [];
      return yanit('sohbet', 'Tamam, vazgeçtim.');
    }

    // --- Hedef seçimi bekleniyorsa ---
    const secim = baglam.bekleyenAl('hedef_secimi');
    if (secim) {
      const aday = adaySec(anon.metin, secim.adaylar);
      if (aday) { baglam.bekleyenTemizle(); return oneriOlustur({ ...secim.islem, hedefId: aday.id, hedefEtiket: aday.etiket }); }
    }

    // --- Ham niyet: yerel mi, model mi? ---
    let ham = yerel.niyet; let kaynak = 'yerel';
    const baglamIstegi = ham.onceki_soruya_atif || s.takip || s.oncekiAy || s.gecenYilAyni || (s.karsilastirmaIstek && ham.sorgu_tipi === 'karsilastirma');
    const baglamlaCozulur = baglamIstegi && (baglam.sonSorgu() || baglam.bekleyenAl('netlestirme'));
    const netlestirmeyeCevap = baglam.bekleyenAl('netlestirme') && (ham.kategori || ham.donem || ham.alan);
    if (yerel.guven < esik && !baglamlaCozulur && !netlestirmeyeCevap) {
      if (!o.model) return netlestir(['sorgu_tipi'], { konusma: 'Bunu tam anlayamadım. Örneğin "bu ay markete ne kadar harcadım" gibi sorabilirsin.' });
      const guvenli = modeleGidecekMetin(hamMetin, { hassasTerimler: terimler });
      if (!guvenli.ok) return gizlilikReddi();
      let cikti;
      try {
        cikti = await o.model({ metin: guvenli.metin, bugun, baglam: baglam.modelOzeti(), kategoriler });
      } catch (e) {
        if (String(e?.message) === 'kota_gunluk') return yanit('hata', 'Bugünlük akıllı yorum limitine ulaştın. Basit sorularını yine de yanıtlayabilirim.', { duygu: 'dusunceli', hata: 'kota_gunluk' });
        return yanit('hata', 'Şu an bağlantıda sorun var. Soruyu biraz daha açık sorarsan kendim çözmeye çalışırım.', { duygu: 'dusunceli', hata: String(e?.message || e) });
      }
      const ayrismis = guvenliJsonAyristir(cikti);
      if (!ayrismis) return netlestir(['sorgu_tipi'], { konusma: 'Bunu tam anlayamadım, biraz daha açık söyler misin?', hata: 'bozuk_json' });
      ham = ayrismis; kaynak = 'model';
    }

    if (ham.niyet === 'sohbet') {
      const guvenli = modeleGidecekMetin(hamMetin, { hassasTerimler: terimler });
      if (!guvenli.ok) return gizlilikReddi();
      return yanit('sohbet', null, { devret: true, metin: guvenli.metin, kaynak });
    }

    // --- Bağlamla birleştir + doğrula ---
    const birlesik = ham.niyet === 'islem' ? { niyet: ham, olcut: null, kaynak: 'dogrudan' } : baglam.birlestir(ham, s, bugun);
    const v = niyetDogrula(birlesik.niyet, { bugun, kategoriler });

    if (!v.ok) {
      return netlestir(['sorgu_tipi'], { konusma: 'Bunu güvenle anlayamadım. Biraz daha açık söyler misin?', hatalar: v.hatalar, kaynak });
    }
    if (v.niyet.niyet === 'islem') return islemleriIsle(v.niyet, bugun, s);
    if (v.niyet.niyet === 'belirsiz') return netlestir(['sorgu_tipi'], { kaynak });

    // Birden fazla kategori: sessizce birini seçme, sor
    if (s.kategoriler?.length > 1 && !v.niyet.kategori) {
      const adlar = s.kategoriler.map((k) => KATEGORI_ADI[k] || k);
      baglam.bekleyenAyarla({ tur: 'netlestirme', eksik: ['kategori'], kismi: { ...birlesik.niyet, kategori: null }, olcut: birlesik.olcut });
      return netlestir(['kategori'], { konusma: `${adlar.join(' ve ')} için ayrı ayrı bakabilirim. Önce hangisiyle başlayayım?`, sebep: 'coklu_kategori', kategoriler: s.kategoriler, kaynak });
    }

    const eksik = [...v.netlestir];
    if (s.gecersizTarih) eksik.push('tarih');
    if (eksik.length) {
      baglam.bekleyenAyarla({ tur: 'netlestirme', eksik, kismi: { ...birlesik.niyet, kategori: eksik.includes('kategori') ? null : birlesik.niyet.kategori }, olcut: birlesik.olcut });
      return netlestir(eksik, { kaynak, uyarilar: v.uyarilar });
    }

    // --- Sorgu: hesap YALNIZCA yerel veri motorunda ---
    const sorgu = Object.freeze({ ...sorguNesnesi(v.niyet), olcut: birlesik.olcut || v.niyet.olcut || (v.niyet.sorgu_tipi === 'karsilastirma' ? 'harcama_toplam' : null) });
    let sonuc;
    try { sonuc = await o.sorguCalistir(sorgu); } catch (e) {
      return yanit('hata', 'Kayıtlarını okurken bir sorun oluştu.', { duygu: 'dusunceli', hata: String(e?.message || e) });
    }
    baglam.sorguKaydet(v.niyet, v.niyet._aralik, sorgu.olcut);
    const { konusma, duygu } = yanitOlustur(sorgu, sonuc);
    return yanit('cevap', konusma, { duygu, sorgu, sonuc, kaynak: birlesik.kaynak === 'baglam' ? `${kaynak}+baglam` : kaynak, uyarilar: v.uyarilar });
  }

  async function islemleriIsle(niyet, bugun, s) {
    const islemler = niyet.islemler;
    if (islemler.some((i) => i.yasakli || YASAKLI_ISLEMLER.has(i.tip))) {
      bekleyenOnay = null; islemKuyrugu = [];
      return yanit('red', 'Kayıt silme işlemini güvenlik nedeniyle ben yapamıyorum. Silmek istediğin kaydı uygulamadan kendin silebilirsin.', { duygu: 'ciddi' });
    }
    if (s.gecersizTarih) return netlestir(['tarih']);
    if (s.cokluTutar) {
      return netlestir(['tutar'], { konusma: 'Tek işlemde birden fazla tutar duydum. Her harcamayı ayrı ayrı söyler misin?', sebep: 'coklu_tutar' });
    }
    if (islemler.length > 1) {
      baglam.bekleyenAyarla({ tur: 'coklu_islem', kuyruk: islemler, harita: sonHarita });
      const liste = islemler.map(islemOzeti).join(', ');
      return netlestir([], { konusma: `${islemler.length} işlem anladım: ${liste}. Bunları sırayla, her birini ayrı onayınla yapayım mı?`, sebep: 'coklu_islem' });
    }
    return islemHazirla(islemler[0], bugun);
  }

  async function islemHazirla(is, bugun) {
    const taslak = { tip: is.tip, hedef: is.hedef, tarih: is.tarih, kategori: is.kategori, tutar: null, hedefId: null, hedefEtiket: null };
    if (is.tutar_ref) {
      const t = yerTutucuCoz(is.tutar_ref, sonHarita);
      if (t && typeof t.deger === 'number') taslak.tutar = t.deger;
    }
    if (is.tip === 'kayit_ekle' && taslak.tutar == null) return netlestir(['tutar']);
    if (taslak.tutar != null && !(taslak.tutar > 0)) return netlestir(['tutar'], { konusma: 'Tutar sıfırdan büyük olmalı. Doğru tutarı söyler misin?', sebep: 'gecersiz_tutar' });
    if (is.tip === 'hatirlatma_ekle' && !taslak.tarih) return netlestir(['tarih'], { konusma: 'Hangi gün hatırlatayım?' });
    if (is.tip === 'hatirlatma_ekle' && taslak.tarih < bugun) return netlestir(['tarih'], { konusma: 'Bu tarih geçmişte kalıyor. Hangi gün hatırlatayım?' });
    if (HEDEF_GEREKEN.has(is.tip)) {
      if (!taslak.hedef || taslak.hedef.length < 2) return netlestir(['hedef']);
      if (!o.hedefBul) return netlestir(['hedef'], { konusma: 'Bu kaydı bulamadım.' });
      const adaylar = (await o.hedefBul(taslak.hedef, taslak)) || [];
      if (!adaylar.length) return netlestir(['hedef'], { konusma: 'Bununla eşleşen bir kayıt bulamadım. Kaydın adını söyler misin?' });
      if (adaylar.length > 1) {
        const ilk3 = adaylar.slice(0, 3);
        baglam.bekleyenAyarla({ tur: 'hedef_secimi', islem: taslak, adaylar: ilk3 });
        const sira = ['birincisi', 'ikincisi', 'üçüncüsü'];
        return netlestir(['hedef'], { konusma: `Birden fazla kayıt buldum: ${ilk3.map((a, i) => `${sira[i]} ${a.etiket}`).join(', ')}. Hangisi?`, adaylar: ilk3 });
      }
      taslak.hedefId = adaylar[0].id; taslak.hedefEtiket = adaylar[0].etiket;
    }
    return oneriOlustur(taslak);
  }

  function gizlilikReddi() {
    return yanit('red', 'Bu mesajda şifre ya da özel bilgi olabilir. Güvenliğin için dış servise göndermedim. Özel bilgileri çıkarıp tekrar söyler misin?', { duygu: 'ciddi', hata: 'gizlilik' });
  }

  function oneriOlustur(islem) {
    if (typeof o.islemUygula !== 'function') {
      return yanit('hata', 'Bu işlemi uygulayacak bağlantı kurulmamış. Kayıtlarında hiçbir değişiklik yapılmadı.', { duygu: 'dusunceli', hata: 'islem_adaptoru_yok' });
    }
    const onayId = `onay_${saat().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    const dondurulmus = Object.freeze({ ...islem });
    bekleyenOnay = { onayId, islem: dondurulmus, ts: saat() };
    return yanit('onay_gerekli', onaySorusu(dondurulmus), { islem: dondurulmus, onayId, duygu: 'ciddi' });
  }

  /** Mevcut onay arayüzünüz (buton) veya sesli "evet/hayır" bu fonksiyonu çağırır. */
  async function onayla(onayId, kabul) {
    const b = bekleyenOnay;
    if (!b || b.onayId !== onayId) return yanit('hata', 'Onay bekleyen bir işlem bulunamadı.', { duygu: 'dusunceli' });
    bekleyenOnay = null;
    // A4: yalnızca boolean true onaydır; 'evet', 1, 'hayır' gibi değerler red sayılır
    if (kabul !== true) kabul = false;
    if (saat() - b.ts > ONAY_SURESI_MS) { islemKuyrugu = []; return yanit('hata', 'Onay süresi doldu, işlemi yapmadım. İstersen tekrar söyle.', { duygu: 'dusunceli' }); }
    if (YASAKLI_ISLEMLER.has(b.islem.tip)) return yanit('red', 'Bu işlemi yapamam.', { duygu: 'ciddi' });
    let sonuc;
    if (!kabul) {
      sonuc = yanit('sohbet', 'Tamam, hiçbir şeyi değiştirmedim.');
    } else {
      if (typeof o.islemUygula !== 'function') {
        islemKuyrugu = [];
        return yanit('hata', 'Bu işlemi uygulayacak bağlantı kurulmamış. Kayıtlarında hiçbir değişiklik yapılmadı.', { duygu: 'dusunceli', hata: 'islem_adaptoru_yok' });
      }
      let uygulamaSonucu;
      try { uygulamaSonucu = await o.islemUygula(b.islem); } catch (e) {
        islemKuyrugu = [];
        return yanit('hata', 'İşlem uygulanırken bir sorun oluştu, kayıtlarda değişiklik yapılmadı.', { duygu: 'endiseli', hata: String(e?.message || e) });
      }
      // Başarı yalnızca açıkça bildirilirse: true veya {ok:true}
      const basarili = uygulamaSonucu === true || uygulamaSonucu?.ok === true;
      if (!basarili) {
        islemKuyrugu = [];
        return yanit('hata', 'İşlem tamamlanamadı, kayıtlarda değişiklik yapılmadı.', { duygu: 'endiseli', hata: 'islem_basarisiz', uygulamaSonucu });
      }
      sonuc = yanit('onaylandi', 'Tamam, işlem yapıldı.', { islem: b.islem, uygulamaSonucu, duygu: 'mutlu' });
    }
    if (islemKuyrugu.length) {
      const sonraki = islemKuyrugu.shift();
      const devam = await islemHazirla(sonraki, bugunAl());
      return { ...devam, konusma: `${sonuc.konusma} Sıradaki: ${devam.konusma}`, onceki: sonuc };
    }
    return sonuc;
  }

  return {
    isle,
    onayla,
    baglam,
    bekleyenOnay: () => bekleyenOnay,
    /** Dışarıdan iptal (ör. telefon komutu geldiğinde): bekleyen onay, işlem kuyruğu ve netleştirme düşer; bağlam korunur. */
    iptalEt() { bekleyenOnay = null; islemKuyrugu = []; baglam.bekleyenTemizle(); },
    sifirla() { baglam.sifirla(); bekleyenOnay = null; islemKuyrugu = []; },
  };
}

function adaySec(metin, adaylar) {
  const f = katla(metin);
  const sira = [/\b(birinci|ilk|1)/, /\b(ikinci|2)/, /\b(ucuncu|3)/];
  for (let i = 0; i < adaylar.length; i++) if (sira[i].test(f)) return adaylar[i];
  const eslesen = adaylar.filter((a) => katla(a.etiket).split(' ').some((k) => k.length > 2 && f.includes(k)));
  return eslesen.length === 1 ? eslesen[0] : null;
}
