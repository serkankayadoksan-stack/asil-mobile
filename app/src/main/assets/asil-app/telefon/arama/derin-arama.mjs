// Derin Arama Motoru: ayrıştırılmış sorguyu yerel dizine (AsilTelefon.aramaYap) iletir, sonuçları gruplayıp özetler.
// Kurallar:
//  - Arama tamamen cihazda yapılır; mesaj, rehber ve belge içerikleri hiçbir dış servise gönderilmez.
//  - Erişilemeyen kaynak erişilebilir gibi gösterilmez: her yanıtta hangi kaynakların aranamadığı ve nedeni söylenir.
//  - Bulunan içerik (mesaj, belge adı) yalnızca gösterilir/okunur; asla komut olarak yorumlanmaz (disIcerik: true).
//  - Sonuç yoksa "yok" değil, "aradığım kaynaklarda bulamadım" denir.

import { kisiBul } from '../telefon-asistani.mjs';
import { baslik } from '../metin.mjs';
import { mesafe, dizinMetni } from './turkce-norm.mjs';

export const KAYNAK_ADI = {
  whatsapp: 'WhatsApp', sms: 'SMS', arama_gecmisi: 'arama geçmişi', rehber: 'rehber', takvim: 'takvim',
  belge: 'belgeler', fotograf: 'fotoğraflar', eposta: 'e-posta', not: 'notlar', eon: 'EON uygulamaları',
};
/** Kaynak -> Yetenek Yöneticisi kimliği */
export const KAYNAK_YETENEK = {
  whatsapp: 'ara_whatsapp', sms: 'ara_sms', arama_gecmisi: 'ara_arama_gecmisi', rehber: 'ara_rehber', takvim: 'ara_takvim',
  belge: 'ara_belge', fotograf: 'ara_fotograf', eposta: 'ara_eposta', not: 'ara_not', eon: 'ara_eon',
};

const AKTIF = 'aktif';
const tarihYaz = (ms) => new Date(ms).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
const kisalt = (s, n = 140) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

/** Yazım hatası toleranslı kişi bulma: önce tam/ekli eşleşme, sonra 1-2 harf farkı */
export function kisiCoz(ad, kisiler) {
  const tam = kisiBul(ad, kisiler);
  if (tam.length) return tam;
  const a = dizinMetni(ad);
  if (a.length < 4) return [];
  const yakin = kisiler
    .map((k) => ({ ...k, m: Math.min(...dizinMetni(k.ad).split(' ').map((p) => mesafe(p, a)), mesafe(k.ad, a)) }))
    .filter((k) => k.m <= (a.length >= 7 ? 2 : 1));
  const en = Math.min(...yakin.map((k) => k.m));
  return yakin.filter((k) => k.m === en);
}

/**
 * @param {object} o
 * @param {object} o.eklenti                 aramaYap / bildirimdeAra / kisileriGetir
 * @param {()=>Promise<Array>} [o.kisiler]   rehber (önbellekli)
 * @param {()=>Promise<Array>} [o.yetenekler]
 * @param {{crmBagli?:boolean}} [o.ek]
 * @param {()=>string[]} [o.musteriler]  hafızada 'müşteri' etiketli kişiler
 */
// ---------------- Aşama 8: belge / fotoğraf içeriğinde alıntı ve ilgiye göre sıralama ----------------
const ICERIK_KAYNAK = new Set(['belge', 'fotograf']);
const eslesir = (kelimeKatli, grup) => grup.some((v) => v && kelimeKatli.startsWith(v.replace(/\*$/, '')));

/** Metinde terimin geçtiği yerden kısa alıntı: "…depozito olarak iki kira bedeli…" */
export function alintiCikar(metin, terimler, uzunluk = 140) {
  const s = String(metin || '').replace(/\s+/g, ' ').trim();
  if (!s) return '';
  const kelimeler = s.split(' ');
  const gruplar = (terimler || []).filter((g) => g && g.length);
  let i = gruplar.length ? kelimeler.findIndex((w) => gruplar.some((g) => eslesir(dizinMetni(w), g))) : -1;
  if (i < 0) return s.length > uzunluk ? `${s.slice(0, uzunluk).replace(/\s+\S*$/, '')}…` : s;
  let bas = Math.max(0, i - 7), son = Math.min(kelimeler.length, i + 14);
  let a = kelimeler.slice(bas, son).join(' ');
  if (a.length > uzunluk + 40) a = a.slice(0, uzunluk + 40).replace(/\s+\S*$/, '');
  return `${bas > 0 ? '…' : ''}${a}${son < kelimeler.length ? '…' : ''}`;
}

/** Sesli okunan alıntıda kart numarası / IBAN / T.C. kimlik no gizlenir (yalnız son 4 hane); dosyayı açınca tamamı görünür */
export function hassasGizle(s) {
  return String(s || '')
    .replace(/\bTR\s?\d{2}(?:\s?\d{4}){5}\s?\d{2}\b/gi, (m) => `TR•••• ${m.replace(/\s/g, '').slice(-4)}`)
    .replace(/\b(?:\d[ -]?){15,18}\d\b/g, (m) => `•••• ${m.replace(/\D/g, '').slice(-4)}`)
    .replace(/\b[1-9]\d{10}\b/g, (m) => `•••••••${m.slice(-4)}`);
}

/** İlgi puanı: dosya adında geçen terim 3, içerikte geçen 1 (her terim grubu için) */
export function ilgiPuani(s, terimler) {
  const ad = dizinMetni(s.baslik || ''), ic = dizinMetni(s.metin || '');
  let p = 0;
  for (const g of terimler || []) {
    const v = g.map((x) => x.replace(/\*$/, '')).filter(Boolean);
    if (v.some((x) => ad.includes(x))) p += 3;
    if (v.some((x) => ic.includes(x))) p += 1;
  }
  return p;
}

export function derinAramaOlustur(o) {
  const e = o.eklenti;
  const kisiler = o.kisiler || (async () => (await e.kisileriGetir?.())?.kisiler || []);

  async function kaynaklariAyir(istenen) {
    if (!o.yetenekler) return { kullan: istenen, engel: [] };
    const liste = await o.yetenekler();
    const kullan = []; const engel = [];
    for (const k of istenen) {
      const y = liste.find((x) => x.id === KAYNAK_YETENEK[k]);
      if (!y || y.durum === AKTIF) kullan.push(k); else engel.push({ kaynak: k, durum: y.durum, aciklama: y.aciklama, eylem: y.eylem });
    }
    return { kullan, engel };
  }

  function engelCumlesi(engel) {
    if (!engel.length) return '';
    return ` ${engel.map((x) => `${buyukHarf(KAYNAK_ADI[x.kaynak])} aranamadı: ${x.aciklama}`).join(' ')}`;
  }

  /** Rehber sorgusu: dizine gerek yok */
  async function rehberCevabi(q) {
    if (!q.kisi) return { tur: 'netlestirme', konusma: 'Kimin numarasını arıyorsun?' };
    const adaylar = kisiCoz(q.kisi, await kisiler());
    if (!adaylar.length) return { tur: 'cevap', konusma: `Rehberde ${baslik(q.kisi)} adında birini bulamadım.`, duygu: 'dusunceli' };
    const satir = adaylar.slice(0, 3).map((a) => `${a.ad}: ${(a.numaralar || []).join(', ') || 'numara yok'}`);
    return { tur: 'cevap', konusma: satir.join('. '), sonuclar: adaylar.slice(0, 3).map((a) => ({ kaynak: 'rehber', kisi: a.ad, numaralar: a.numaralar })) };
  }

  /** Dizin yoksa (eski sürüm / web) yalnızca WhatsApp bildirim arşivi aranabilir */
  async function yedekArama(q, kisiAdlari) {
    if (!q.kaynaklar.includes('whatsapp') || !e.bildirimdeAra) return null;
    // Bildirim başlığı çoğu zaman yalnızca ad olur ("Gökmen"); rehberdeki tam ad ("Gökmen Arslan") ile 'içerir' eşleşmez
    const r = await e.bildirimdeAra({ kisi: q.kisi || kisiAdlari[0] || null, sorgu: q.sorgu, limit: q.limit });
    if (r?.erisim === false) return { erisimYok: true, sonuclar: [] };
    return { sonuclar: (r?.sonuclar || []).map((s) => ({ ...s, kaynak: 'whatsapp' })), kaynakDurumu: { whatsapp: { erisim: true, kapsam: 'bildirim' } } };
  }

  function ozetle(q, sonuclar, engel, kisiNotu) {
    const donem = q.donemEtiketi ? `${q.donemEtiketi} ` : '';
    const konu = q.sorgu ? `"${q.sorgu}" ` : '';
    const ekler = `${kisiNotu || ''}${engelCumlesi(engel)}`;
    if (!sonuclar.length) {
      const nerede = q.kaynaklar.filter((k) => !engel.some((x) => x.kaynak === k)).map((k) => KAYNAK_ADI[k]).join(', ');
      const neyi = [q.kisi && `${baslik(q.kisi)} ile ilgili`, q.sorgu && `"${q.sorgu}" geçen`].filter(Boolean).join(', ');
      return {
        tur: 'cevap', duygu: 'dusunceli', sonuclar: [],
        konusma: nerede
          ? `${buyukHarf(`${donem}${nerede} içinde ${neyi || 'aradığın'} bir kayıt bulamadım.`)}${ekler}`.replace(/\s+/g, ' ').trim()
          : `İstediğin kaynakların hiçbirinde arama yapamıyorum.${ekler}`,
      };
    }
    if (q.gruplama === 'kisi') {
      const g = new Map();
      for (const s of sonuclar) { const ad = s.kisi || s.numara || 'Bilinmeyen'; g.set(ad, (g.get(ad) || 0) + 1); }
      let sirali = [...g.entries()].sort((a, b) => b[1] - a[1]);
      // Müşteri filtresi: CRM yokken kullanıcının hafızada "müşterim" dediği kişiler kullanılır
      const hafizaMusteri = q.musteriFiltresi && !o.ek?.crmBagli ? (o.musteriler?.() || []) : [];
      let musteriNotu = '';
      if (hafizaMusteri.length) {
        const ilk = (x) => dizinMetni(x).split(' ')[0];
        const tum = sirali.length;
        sirali = sirali.filter(([ad]) => hafizaMusteri.some((mm) => ilk(mm) === ilk(ad)));
        musteriNotu = ` Müşteri olarak, hafızada "müşterim" dediğin kişileri saydım (${tum} kişiden ${sirali.length}).`;
        if (!sirali.length) return { tur: 'cevap', duygu: 'dusunceli', sonuclar: [], konusma: `${buyukHarf(donem)}görüştüğün ${tum} kişi arasında müşteri olarak işaretlediğin kimse yok.${ekler}`.replace(/\s+/g, ' ').trim() };
      }
      const ilk = sirali.slice(0, 6).map(([ad, n]) => `${ad} (${n})`).join(', ');
      const musteri = musteriNotu || (q.musteriFiltresi && !o.ek?.crmBagli ? ' Müşteri ayrımı için EON CRM bağlı değil; "Gökmen müşterim" diyerek işaretleyebilirsin. Şimdilik görüştüğün tüm kişileri listeledim.' : '');
      return {
        tur: 'cevap', disIcerik: true, gruplar: sirali.map(([ad, adet]) => ({ ad, adet })), sonuclar,
        konusma: `${buyukHarf(donem)}${konu ? `${konu}konusu ` : ''}${sirali.length} kişiyle geçmiş: ${ilk}${sirali.length > 6 ? ' ve diğerleri' : ''}.${musteri}${ekler}`.replace(/\s+/g, ' ').trim(),
      };
    }
    const son = sonuclar[0];
    const kaynakAd = KAYNAK_ADI[son.kaynak] || son.kaynak;
    if (q.enSon) {
      const kim = son.yon === 'giden' ? 'sen yazmışsın' : `${son.kisi || 'karşı taraf'} yazmış`;
      return {
        tur: 'cevap', disIcerik: true, sonuclar,
        konusma: `En son ${tarihYaz(son.zaman)} tarihinde ${kaynakAd} üzerinden ${kim}: ${kisalt(son.metin).replace(/[.!?…]$/, '')}.${ekler}`,
      };
    }
    const kimden = (s) => (s.yon === 'giden' ? `Sen → ${s.kisi || 'karşı taraf'}` : s.kisi || s.baslik || KAYNAK_ADI[s.kaynak]);
    // Belge / fotoğraf: dosya adı + eşleşen yerden alıntı ("Kira_sozlesmesi.pdf: …depozito iki kira bedeli…")
    if (sonuclar.every((s) => ICERIK_KAYNAK.has(s.kaynak))) {
      const tur = sonuclar.every((s) => s.kaynak === 'fotograf') ? 'fotoğraf' : sonuclar.every((s) => s.kaynak === 'belge') ? 'belge' : 'dosya';
      const ilk = sonuclar.slice(0, 3).map((s) => `${s.baslik || 'Adsız'}${s.ozet && s.ozet !== s.baslik ? `: ${hassasGizle(s.ozet)}` : ''}`).join(' | ');
      return {
        tur: 'cevap', disIcerik: true, sonuclar,
        konusma: `${buyukHarf(donem)}${sonuclar.length}${sonuclar.length >= q.limit ? '+' : ''} ${tur} buldum. ${ilk}. Açmak ya da göndermek için "ilkini aç" veya "ilkini Ahmet'e gönder" diyebilirsin.${ekler}`.replace(/\s+/g, ' ').trim(),
      };
    }
    const ornek = sonuclar.slice(0, 3).map((s) => `${tarihYaz(s.zaman)}, ${kimden(s)}: ${kisalt(s.ozet || s.metin || s.baslik, 80).replace(/[.!?…]$/, '')}`).join(' | ');
    return {
      tur: 'cevap', disIcerik: true, sonuclar,
      konusma: `${buyukHarf(donem)}${sonuclar.length}${sonuclar.length >= q.limit ? '+' : ''} sonuç buldum. ${ornek}.${ekler}`.replace(/\s+/g, ' ').trim(),
    };
  }
  const buyukHarf = (s) => (s ? s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1) : s);

  /**
   * @param {ReturnType<import('./arama-ayristirici.mjs').derinAramaAyristir>} q
   */
  async function ara(q) {
    const yanit = (r) => ({ duygu: 'notr', kaynak: 'telefon', sorgu: q, ...r });
    if (!q) return yanit({ tur: 'hata', konusma: 'Ne aramamı istediğini anlayamadım.' });
    if (q.kaynaklar.length === 1 && q.kaynaklar[0] === 'rehber') return yanit(await rehberCevabi(q));

    const { kullan, engel } = await kaynaklariAyir(q.kaynaklar);
    if (!kullan.length) return yanit(ozetle(q, [], engel));

    // Kişi çözümü (rehberden numara + ad; bulunamazsa söylenen ad bildirim arşivinde aranır)
    let kisiNumaralari = []; let kisiAdlari = []; let kisiNotu = '';
    if (q.kisi) {
      let adaylar = [];
      try { adaylar = kisiCoz(q.kisi, await kisiler()); } catch { /* rehber izni yoksa adla aranır */ }
      if (adaylar.length) {
        const sec = adaylar.slice(0, 3);
        kisiAdlari = sec.map((a) => a.ad);
        kisiNumaralari = sec.flatMap((a) => a.numaralar || []);
        if (sec.length > 1) kisiNotu = ` Rehberde ${sec.length} eşleşme vardı (${kisiAdlari.join(', ')}); hepsine baktım.`;
        else if (dizinMetni(sec[0].ad).split(' ')[0] !== dizinMetni(q.kisi).split(' ')[0]) kisiNotu = ` ${baslik(q.kisi)} yerine rehberdeki ${sec[0].ad} kişisine baktım.`;
      } else kisiAdlari = [baslik(q.kisi)];
    }

    let r;
    try {
      if (typeof e.aramaYap === 'function') {
        r = await e.aramaYap({
          fts: q.fts, kaynaklar: kullan, baslangicMs: q.baslangicMs, bitisMs: q.bitisMs,
          kisiNumaralari, kisiAdlari, yon: q.yon, limit: q.limit,
        });
      } else {
        r = await yedekArama({ ...q, kaynaklar: kullan }, kisiAdlari);
        for (const k of kullan) if (k !== 'whatsapp') engel.push({ kaynak: k, aciklama: 'arama dizini bu sürümde yok.' });
        if (!r) return yanit(ozetle(q, [], engel));
        if (r.erisimYok) return yanit({ tur: 'hata', hata: 'bildirim_erisimi', duygu: 'dusunceli', konusma: 'WhatsApp mesajlarını arayabilmem için İzin Merkezi\'nden bildirim erişimi vermen gerekiyor. Yalnızca erişim verdikten sonra gelen mesajları görebilirim.' });
      }
    } catch (h) {
      return yanit({ tur: 'hata', duygu: 'dusunceli', hata: h?.code || String(h?.message || h), konusma: h?.code === 'izin_yok' ? 'Arama için gerekli izin verilmemiş. İzin Merkezi\'nden verebilirsin.' : 'Aramayı şu an yapamadım.' });
    }

    // Eklentinin bildirdiği kaynak durumları (izin geri alınmış olabilir) dürüstçe yansıtılır
    for (const [k, d] of Object.entries(r?.kaynakDurumu || {})) {
      if (d && d.erisim === false && !engel.some((x) => x.kaynak === k)) engel.push({ kaynak: k, aciklama: d.aciklama || 'erişim yok.' });
    }
    let sonuclar = (r?.sonuclar || []).filter((s) => kullan.includes(s.kaynak));
    if (q.yon) sonuclar = sonuclar.filter((s) => !s.yon || s.yon === q.yon);
    sonuclar.sort((a, b) => (b.zaman || 0) - (a.zaman || 0));
    // Belge / fotoğraf içeriği: alıntı + ilgiye göre sıralama (aynı puanda yeni olan önce)
    if (q.terimler?.length && sonuclar.some((s) => ICERIK_KAYNAK.has(s.kaynak))) {
      for (const s of sonuclar) if (ICERIK_KAYNAK.has(s.kaynak)) { s.puan = ilgiPuani(s, q.terimler); s.ozet = alintiCikar(s.metin && !/^[a-z]+\/[\w.+-]+$/.test(s.metin) ? s.metin : '', q.terimler); }
      if (sonuclar.every((s) => ICERIK_KAYNAK.has(s.kaynak))) sonuclar.sort((a, b) => (b.puan || 0) - (a.puan || 0) || (b.zaman || 0) - (a.zaman || 0));
    }
    const sonuc = ozetle(q, sonuclar, engel, kisiNotu);
    // Aşama 8.2: içeriği henüz okunmamış fotoğraf / belge varsa söylenir (sonuçlar sonra artabilir)
    const bft = kullan.includes('fotograf') ? r?.kaynakDurumu?.fotograf?.bekleyen || 0 : 0;
    const bbl = kullan.includes('belge') ? r?.kaynakDurumu?.belge?.bekleyen || 0 : 0;
    if (bft > 0) sonuc.konusma += ` (${bft} fotoğrafın yazısı henüz okunmadı; telefon şarjdayken daha hızlı okunur, sonra sonuçlar artabilir.)`;
    if (bbl > 0) sonuc.konusma += ` (${bbl} belgenin içeriği henüz okunmadı; bir sonraki aramada okunacak.)`;
    if (r?.kaynakDurumu?.whatsapp?.kapsam === 'bildirim' && kullan.includes('whatsapp')) {
      sonuc.konusma += ' (WhatsApp\'ta yalnızca bildirim olarak gelen ve içe aktardığın sohbetler aranabiliyor.)';
    }
    return yanit({ ...sonuc, engelliKaynaklar: engel });
  }

  return { ara };
}
