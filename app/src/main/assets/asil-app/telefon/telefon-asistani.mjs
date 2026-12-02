// Telefon asistanı: ayrıştırılan komutu güvenlik kurallarıyla yerel Android eklentisine iletir.
// Kurallar:
//  - Arama, WhatsApp ve SMS her zaman ONAY ister; yalnızca saf olumlu ifade onaydır.
//  - Onay beklerken gelen başka her cümle bekleyen işlemi iptal eder.
//  - İşlem gerçekten tamamlanmadan "yapıldı" denmez (ör. takvim ekranı açıldıysa "Kaydet'e dokun" denir).
//  - Rehber, mesajlar, adresler ve bildirim arşivi cihazdan çıkmaz; telefon komutları Groq'a gönderilmez.
//  - Yetenek Yöneticisi bir özelliği engelli gösteriyorsa işlem denenmez, nedeni ve çözümü söylenir.

import { telefonKomutuAyristir, onaySinyali } from './telefon-ayristirici.mjs';
import { katla, normal, baslik, kokAdaylari } from './metin.mjs';
import { havaGetir, havaCumlesi } from './hava.mjs';
import { tarihSaatCoz, zamanMs, enYakinTarih, zamanEtiketi } from './tarih-saat.mjs';
import { KOMUT_YETENEK, engelliMi } from './yetenek-yoneticisi.mjs';
import { derinAramaOlustur } from './arama/derin-arama.mjs';

const ONAY_SURESI_MS = 60_000;

/** Türkiye numarasını uluslararası biçime çevirir: 0532 123 45 67 -> 905321234567 */
export function numaraNormal(no) {
  let d = String(no || '').replace(/[^\d+]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = `9${d}`;
  if (d.length === 10 && d.startsWith('5')) d = `90${d}`;
  return d;
}

/** Rehberde ad eşleştirme (ekli söyleyişleri de dener: "annemi", "ahmete") */
export function kisiBul(ham, kisiler) {
  if (!ham) return [];
  const kelimeler = normal(ham).split(' ');
  const sonAdaylar = kokAdaylari(kelimeler[kelimeler.length - 1]);
  const adaylar = sonAdaylar.map((k) => katla([...kelimeler.slice(0, -1), k].join(' ')));
  const puanli = [];
  for (const k of kisiler) {
    const ad = katla(normal(k.ad));
    let puan = 0;
    for (const a of adaylar) {
      if (ad === a) puan = Math.max(puan, 100);
      else if (ad.split(' ')[0] === a) puan = Math.max(puan, 80);
      else if (ad.startsWith(`${a} `) || ad.endsWith(` ${a}`)) puan = Math.max(puan, 60);
      else if (a.length >= 4 && ad.includes(a)) puan = Math.max(puan, 40);
    }
    if (puan) puanli.push({ ...k, puan });
  }
  puanli.sort((x, y) => y.puan - x.puan);
  const en = puanli[0]?.puan;
  return puanli.filter((p) => p.puan === en);
}

function uygulamaBul(ad, uygulamalar) {
  const a = katla(normal(ad));
  const tam = uygulamalar.filter((u) => katla(normal(u.ad)) === a);
  if (tam.length) return tam;
  return uygulamalar.filter((u) => { const x = katla(normal(u.ad)); return x.startsWith(a) || (a.length >= 4 && x.includes(a)); });
}

const ilkBuyuk = (s) => (s ? s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1) : s);

/**
 * @param {object} o
 * @param {object} o.eklenti
 * @param {(k)=>Promise<object>} [o.havaKaynagi]
 * @param {()=>Promise<{enlem,boylam}>} [o.konumAl]
 * @param {{whatsappOtomatikGonder?:boolean}} [o.ayarlar]
 * @param {()=>number} [o.saat]          ms (onay süresi)
 * @param {()=>Date} [o.simdi]           tarih çözümü için
 * @param {object} [o.gecmis]            islemGecmisiOlustur()
 * @param {object} [o.yerler]            kayitliYerlerOlustur()
 * @param {()=>Promise<Array>} [o.yetenekler]  yetenekleriHesapla() sonucu döndüren fonksiyon
 * @param {{crmBagli?:boolean}} [o.derinAramaEk]
 * @param {object} [o.hafiza]          kisiselHafizaOlustur()
 */
export function telefonAsistaniOlustur(o) {
  const e = o.eklenti;
  const saat = o.saat || (() => Date.now());
  const simdi = o.simdi || (() => new Date(saat()));
  const ayar = { whatsappOtomatikGonder: false, ...(o.ayarlar || {}) };
  const gecmis = o.gecmis || null;
  const yerler = o.yerler || null;
  let bekleyen = null;
  let kisiOnbellek = null; let uygulamaOnbellek = null;

  const yanit = (tur, konusma, ek = {}) => ({ tur, konusma, duygu: ek.duygu || 'notr', kaynak: 'telefon', ...ek });
  const kaydet = (tur, ozet, geriAl) => gecmis?.ekle({ tur, ozet, geriAl });

  async function kisiler() {
    if (!kisiOnbellek) kisiOnbellek = (await e.kisileriGetir())?.kisiler || [];
    return kisiOnbellek;
  }
  const derin = derinAramaOlustur({ eklenti: e, kisiler, yetenekler: o.yetenekler, ek: o.derinAramaEk, musteriler: () => o.hafiza?.musteriler?.() || [] });

  function onayIste(islem, konusma) {
    const onayId = `tel_${saat().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    bekleyen = { tur: 'onay', onayId, islem: Object.freeze(islem), ts: saat() };
    return yanit('onay_gerekli', konusma, { onayId, islem: bekleyen.islem, duygu: 'ciddi' });
  }

  function hataYaniti(hata) {
    const kod = hata?.code || hata?.kod;
    const mesaj = {
      whatsapp_yok: 'Telefonda WhatsApp yüklü görünmüyor.',
      izin_yok: 'Bunun için gerekli izin verilmemiş. İzin Merkezi\'nden Aşil\'e izin verebilirsin.',
      uygulama_yok: 'Bu işlemi yapacak uygulama bulunamadı.',
      tanima_yok: 'Bu telefonda konuşma tanıma bulunamadı.',
      takvim_yok: 'Telefonda yazılabilir bir takvim bulunamadı.',
    }[kod];
    return yanit('hata', mesaj || 'Bu işlemi şu an yapamadım.', { duygu: 'dusunceli', hata: kod || String(hata?.message || hata) });
  }

  async function yetenekEngeli(k) {
    if (!o.yetenekler) return null;
    const id = KOMUT_YETENEK[k.tip];
    if (!id) return null;
    const y = (await o.yetenekler()).find((x) => x.id === id);
    if (!engelliMi(y)) return null;
    return yanit('hata', `${y.ad}: ${y.aciklama}`, { hata: y.durum, yetenek: y, duygu: 'dusunceli' });
  }

  // ---------------- Uygulama (onay sonrası) ----------------
  async function uygula(islem) {
    try {
      if (islem.tip === 'ara') {
        const r = await e.ara({ numara: islem.numara });
        kaydet('ara', `${islem.ad} arandı`);
        return yanit('cevap', r?.dogrudan === false ? `${islem.ad} için arama ekranını açtım, arama tuşuna basman yeterli.` : `${islem.ad} aranıyor.`, { komut: islem });
      }
      if (islem.tip === 'whatsapp_mesaj') {
        const r = await e.whatsappMesaj({ numara: islem.numara, metin: islem.metin, otomatikGonder: !!ayar.whatsappOtomatikGonder });
        kaydet('whatsapp', r?.otomatik ? `${islem.ad} kişisine WhatsApp mesajı gönderme istendi` : `${islem.ad} için WhatsApp mesajı hazırlandı`);
        return yanit('cevap', r?.otomatik ? `${islem.ad} kişisine mesajı gönderiyorum.` : `${islem.ad} ile sohbeti mesaj yazılı halde açtım, Gönder'e dokunman yeterli.`, { komut: islem });
      }
      if (islem.tip === 'sms') {
        await e.smsHazirla({ numara: islem.numara, metin: islem.metin });
        kaydet('sms', `${islem.ad} için SMS hazırlandı`);
        return yanit('cevap', `${islem.ad} için SMS'i yazılı halde açtım, gönder düğmesine dokunman yeterli.`, { komut: islem });
      }
      if (islem.tip === 'hatirlatici') return hatirlaticiKur(islem);
    } catch (hata) {
      return hataYaniti(hata);
    }
    return yanit('hata', 'Bu işlemi yapamadım.');
  }

  async function hatirlaticiKur(k) {
    const id = Math.floor(saat() % 2_000_000_000);
    const ms = zamanMs(k.tarih, k.saat, k.dakika);
    const r = await e.hatirlaticiKur({ id, baslik: ilkBuyuk(k.icerik), zamanMs: ms });
    const etiket = zamanEtiketi(k.tarih, k.saat, k.dakika, simdi());
    kaydet('hatirlatici', `${etiket} hatırlatıcı: ${ilkBuyuk(k.icerik)}`, { eylem: 'hatirlaticiIptal', veri: { id } });
    return yanit('cevap', `${ilkBuyuk(etiket)} "${ilkBuyuk(k.icerik)}" diye hatırlatacağım.${r?.tam === false ? ' Tam zamanlı alarm izni olmadığı için birkaç dakika sapabilir.' : ''}`, { komut: { ...k, id } });
  }

  // ---------------- Ana giriş ----------------
  /** Telefon komutuysa yanıt, değilse null döner. */
  async function isle(metin, { varsayilanTarih } = {}) {
    const s = onaySinyali(metin);

    if (bekleyen) {
      const b = bekleyen;
      if (b.tur === 'onay') {
        if (s.onay) return onayla(b.onayId, true);
        if (s.red || s.iptal) { bekleyen = null; return yanit('sohbet', 'Tamam, yapmadım.'); }
        bekleyen = null;
      } else if (b.tur === 'secim') {
        const f = katla(normal(metin));
        const sira = [/\b(birinci|ilk)|\b1\b/, /\bikinci|\b2\b/, /\bucuncu|\b3\b/];
        let secilen = b.adaylar.find((_, i) => sira[i]?.test(f));
        if (!secilen) { const es = b.adaylar.filter((a) => katla(normal(a.ad)).split(' ').some((w) => w.length > 2 && f.includes(w))); if (es.length === 1) secilen = es[0]; }
        if (s.iptal || s.red) { bekleyen = null; return yanit('sohbet', 'Tamam, vazgeçtim.'); }
        bekleyen = null;
        if (secilen) return kisiyleDevam(b.komut, secilen);
      } else if (b.tur === 'metin') {
        bekleyen = null;
        if (s.iptal || s.red) return yanit('sohbet', 'Tamam, mesajı göndermedim.');
        return kisiyleDevam({ ...b.komut, metin: String(metin).trim() }, b.kisi);
      } else if (b.tur === 'eksik') {
        bekleyen = null;
        if (s.iptal || s.red) return yanit('sohbet', 'Tamam, vazgeçtim.');
        const k = { ...b.komut };
        if (b.alan === 'saat') {
          const t = tarihSaatCoz(katla(normal(metin)), { simdi: simdi(), ogledenSonraVarsay: k.tip !== 'alarm' });
          if (t.saat != null) { k.saat = t.saat; k.dakika = t.dakika; if (t.tarih) k.tarih = t.tarih; return komutIsle(k); }
        } else if (b.alan === 'icerik') {
          k.icerik = String(metin).trim(); return komutIsle(k);
        }
      } else if (b.tur === 'yer') {
        bekleyen = null;
        if (s.iptal || s.red) return yanit('sohbet', 'Tamam, kaydetmedim.');
        const adres = String(metin).trim();
        yerler?.kaydet(b.anahtar, adres);
        return komutIsle({ ...b.komut, hedef: adres, kayitliYer: b.anahtar });
      }
    }

    const k = telefonKomutuAyristir(metin, { simdi: simdi(), varsayilanTarih });
    if (!k) return null;
    return komutIsle(k);
  }

  /** Ayrıştırılmış komutu çalıştırır (çoklu görev planı da bunu kullanır). */
  /** "eşimi ara", "annemle en son ne konuştuk": ilişki sözcüğünü hafızadaki ada çevirir (hafızada yoksa olduğu gibi kalır) */
  function hafizaIleCoz(k) {
    const h = o.hafiza;
    if (!h) return k;
    let y = k;
    const ad = k.kisi && h.kisiAdi(k.kisi);
    if (ad) y = { ...y, kisi: ad, iliski: k.kisi };
    const ad2 = k.arama?.kisi && h.kisiAdi(k.arama.kisi);
    if (ad2) y = { ...y, arama: { ...k.arama, kisi: ad2 } };
    return y;
  }

  async function komutIsle(k0) {
    const k = hafizaIleCoz(k0);
    if (k.tip === 'sistem') return sistemKomutu(k);
    // Dizin varsa WhatsApp araması kaynak bazında Derin Arama'da denetlenir (bildirim erişimi yokken içe aktarılan sohbetler aranabilir)
    if (k.tip === 'whatsapp_bul' && typeof e.aramaYap === 'function' && k.arama) return derin.ara(k.arama);
    const engel = await yetenekEngeli(k);
    if (engel) return engel;

    switch (k.tip) {
      case 'ara': case 'whatsapp_mesaj': case 'whatsapp_ac': case 'sms': {
        if (k.numara) return kisiyleDevam(k, { ad: k.numara, numaralar: [k.numara] });
        if (!k.kisi) return yanit('netlestirme', k.tip === 'ara' ? 'Kimi arayayım?' : 'Kime yazayım?', { duygu: 'dusunceli' });
        let liste;
        try { liste = await kisiler(); } catch (h) { return hataYaniti(h); }
        const adaylar = kisiBul(k.kisi, liste);
        if (!adaylar.length) return yanit('netlestirme', `Rehberde ${baslik(k.kisi)} adında birini bulamadım. Adını tekrar söyler misin?`, { duygu: 'dusunceli' });
        if (adaylar.length > 1) {
          const ilk3 = adaylar.slice(0, 3);
          bekleyen = { tur: 'secim', komut: k, adaylar: ilk3, ts: saat() };
          const sira = ['birincisi', 'ikincisi', 'üçüncüsü'];
          return yanit('netlestirme', `Rehberde ${ilk3.length} kişi buldum: ${ilk3.map((a, i) => `${sira[i]} ${a.ad}`).join(', ')}. Hangisi?`, { adaylar: ilk3.map((a) => a.ad), duygu: 'dusunceli' });
        }
        return kisiyleDevam(k, adaylar[0]);
      }
      case 'whatsapp_bul': {
        // Yerel dizin varsa Derin Arama (bildirim arşivi + içe aktarılan sohbetler) kullanılır
        if (typeof e.aramaYap === 'function' && k.arama) return derin.ara(k.arama);
        try {
          const r = await e.bildirimdeAra({ kisi: k.kisi, sorgu: k.sorgu, limit: 5 });
          if (r?.erisim === false) return yanit('hata', 'WhatsApp mesajlarını arayabilmem için İzin Merkezi\'nden bildirim erişimi vermen gerekiyor. Yalnızca erişim verdikten sonra gelen mesajları görebilirim.', { hata: 'bildirim_erisimi', duygu: 'dusunceli' });
          const s2 = r?.sonuclar || [];
          if (!s2.length) {
            const kim = k.kisi ? `${baslik(k.kisi)} ile ilgili ` : '';
            return yanit('cevap', `${kim}${k.sorgu ? `içinde "${k.sorgu}" geçen ` : ''}kayıtlı mesaj bulamadım. Ben yalnızca bildirim olarak gelen mesajları görebiliyorum.`, { duygu: 'dusunceli' });
          }
          const son = s2[0];
          const zaman = new Date(son.zaman).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
          // Bulunan mesaj metni yalnızca gösterilir/okunur; asla komut olarak yorumlanmaz.
          return yanit('cevap', `${s2.length} mesaj buldum. En sonuncusu ${zaman}, ${son.kisi}: ${son.metin}`, { sonuclar: s2, disIcerik: true });
        } catch (h) { return hataYaniti(h); }
      }
      case 'muzik': {
        try { await e.muzikCal({ sorgu: k.sorgu }); kaydet('muzik', `Müzik: ${k.sorgu || 'rastgele'}`); return yanit('cevap', k.sorgu ? `${baslik(k.sorgu)} açılıyor.` : 'Müzik açılıyor.', { komut: k, duygu: 'mutlu' }); } catch (h) { return hataYaniti(h); }
      }
      case 'youtube': {
        try { await e.youtubeAra({ sorgu: k.sorgu }); kaydet('youtube', `YouTube: ${k.sorgu || 'açıldı'}`); return yanit('cevap', k.sorgu ? `YouTube'da "${k.sorgu}" aramasını açtım.` : 'YouTube açılıyor.', { komut: k }); } catch (h) { return hataYaniti(h); }
      }
      case 'uygulama_ac': {
        if (k.ic) return yanit('uygulama_ici', k.ic === 'finans' ? 'Finans ekranını açıyorum.' : 'CRM ekranını açıyorum.', { ekran: k.ic, komut: k });
        try {
          if (!uygulamaOnbellek) uygulamaOnbellek = (await e.uygulamalariGetir())?.uygulamalar || [];
          const es = uygulamaBul(k.uygulama, uygulamaOnbellek);
          if (!es.length) return yanit('netlestirme', `Telefonda ${baslik(k.uygulama)} adında bir uygulama bulamadım.`, { duygu: 'dusunceli' });
          await e.uygulamaAc({ paket: es[0].paket });
          kaydet('uygulama', `${es[0].ad} açıldı`);
          return yanit('cevap', `${es[0].ad} açılıyor.`, { komut: { ...k, paket: es[0].paket } });
        } catch (h) { return hataYaniti(h); }
      }
      case 'hava': {
        try {
          let konum = {};
          if (!k.sehir) {
            if (!o.konumAl) return yanit('netlestirme', 'Hangi şehir için bakayım?', { duygu: 'dusunceli' });
            try { konum = await o.konumAl(); } catch { return yanit('netlestirme', 'Konumuna ulaşamadım. Hangi şehir için bakayım?', { duygu: 'dusunceli' }); }
          }
          const h = await (o.havaKaynagi || havaGetir)({ sehir: k.sehir, gun: k.gun, ...konum });
          return yanit('cevap', havaCumlesi(h, k.gun), { hava: h });
        } catch (h) {
          if (h?.kod === 'sehir_yok') return yanit('netlestirme', `${baslik(k.sehir)} için hava durumu bulamadım. Şehri tekrar söyler misin?`, { duygu: 'dusunceli' });
          return yanit('hata', 'Hava durumuna şu an ulaşamadım, internet bağlantısını kontrol eder misin?', { duygu: 'dusunceli', hata: 'hava_yok' });
        }
      }
      case 'rota': {
        let hedef = k.hedef;
        if (!hedef) return yanit('netlestirme', 'Nereye gitmek istiyorsun?', { duygu: 'dusunceli' });
        if (hedef === '@ev' || hedef === '@is') {
          const anahtar = hedef.slice(1);
          const kayitli = yerler?.al(anahtar);
          if (!kayitli) {
            bekleyen = { tur: 'yer', anahtar, komut: k, ts: saat() };
            return yanit('netlestirme', `${anahtar === 'ev' ? 'Ev' : 'İş'} adresin ne? Bir kez söylersen yalnızca bu telefonda kaydederim.`, { duygu: 'dusunceli' });
          }
          hedef = kayitli;
        }
        try {
          await e.rota({ hedef, mod: k.mod });
          kaydet('rota', `Navigasyon: ${k.kayitliYer || (k.hedef.startsWith('@') ? k.hedef.slice(1) : hedef)}`);
          const ad = k.hedef === '@ev' || k.kayitliYer === 'ev' ? 'Eve' : k.hedef === '@is' || k.kayitliYer === 'is' ? 'İşe' : `${baslik(hedef)} için`;
          return yanit('cevap', `${ad} navigasyon açılıyor.`, { komut: k });
        } catch (h) { return hataYaniti(h); }
      }
      case 'alarm': {
        if (k.saat == null) { bekleyen = { tur: 'eksik', alan: 'saat', komut: k, ts: saat() }; return yanit('netlestirme', 'Alarmı saat kaçta kurayım?', { duygu: 'dusunceli' }); }
        const sonraki = enYakinTarih(k.saat, k.dakika, simdi());
        if (k.tarih && k.tarih !== sonraki) {
          // Saat uygulaması belirli tarihe alarm kuramaz: dürüstçe söyle, hatırlatıcı öner
          const islem = { tip: 'hatirlatici', icerik: 'Uyanma zamanı', tarih: k.tarih, saat: k.saat, dakika: k.dakika };
          return onayIste(islem, `Saat uygulaması alarmı yalnızca bir sonraki ${String(k.saat).padStart(2, '0')}:${String(k.dakika).padStart(2, '0')} için kurabiliyor. ${ilkBuyuk(zamanEtiketi(k.tarih, k.saat, k.dakika, simdi()))} için onun yerine Aşil hatırlatıcısı kurayım mı?`);
        }
        try {
          await e.alarmKur({ saat: k.saat, dakika: k.dakika, etiket: 'Aşil' });
          const etiket = zamanEtiketi(sonraki, k.saat, k.dakika, simdi());
          kaydet('alarm', `Alarm: ${etiket}`);
          return yanit('cevap', `Alarm ${etiket} için kuruldu.`, { komut: { ...k, tarih: sonraki } });
        } catch (h) { return hataYaniti(h); }
      }
      case 'zamanlayici': {
        try {
          await e.zamanlayici({ saniye: k.saniye, etiket: 'Aşil' });
          const dk = Math.floor(k.saniye / 60); const sn = k.saniye % 60;
          const sure = `${dk ? `${dk} dakika` : ''}${dk && sn ? ' ' : ''}${sn ? `${sn} saniye` : ''}`;
          kaydet('zamanlayici', `Zamanlayıcı: ${sure}`);
          return yanit('cevap', `${sure} için zamanlayıcı kuruldu.`, { komut: k });
        } catch (h) { return hataYaniti(h); }
      }
      case 'hatirlatici': {
        if (!k.icerik) { bekleyen = { tur: 'eksik', alan: 'icerik', komut: k, ts: saat() }; return yanit('netlestirme', 'Neyi hatırlatayım?', { duygu: 'dusunceli' }); }
        if (k.saat == null) { bekleyen = { tur: 'eksik', alan: 'saat', komut: k, ts: saat() }; return yanit('netlestirme', 'Saat kaçta hatırlatayım?', { duygu: 'dusunceli' }); }
        const tarih = k.tarih || enYakinTarih(k.saat, k.dakika, simdi());
        if (zamanMs(tarih, k.saat, k.dakika) <= simdi().getTime()) return yanit('netlestirme', 'Bu saat geçmişte kalıyor. Ne zaman hatırlatayım?', { duygu: 'dusunceli' });
        try { return await hatirlaticiKur({ ...k, tarih }); } catch (h) { return hataYaniti(h); }
      }
      case 'takvim_ekle': {
        if (!k.tarih || k.saat == null) { bekleyen = { tur: 'eksik', alan: 'saat', komut: k, ts: saat() }; return yanit('netlestirme', `"${ilkBuyuk(k.baslik)}" için gün ve saati söyler misin?`, { duygu: 'dusunceli' }); }
        try {
          const bas = zamanMs(k.tarih, k.saat, k.dakika);
          const r = await e.takvimEkle({ baslik: ilkBuyuk(k.baslik), baslangicMs: bas, bitisMs: bas + 60 * 60 * 1000 });
          const etiket = zamanEtiketi(k.tarih, k.saat, k.dakika, simdi());
          if (r?.dogrudan) {
            kaydet('takvim', `Takvim: ${etiket} ${ilkBuyuk(k.baslik)}`, { eylem: 'takvimSil', veri: { id: r.id } });
            return yanit('cevap', `${ilkBuyuk(etiket)} "${ilkBuyuk(k.baslik)}" takvime eklendi.`, { komut: k });
          }
          return yanit('cevap', `${ilkBuyuk(etiket)} "${ilkBuyuk(k.baslik)}" için takvimi doldurulmuş açtım. Kaydet'e dokunursan eklenecek.`, { komut: k });
        } catch (h) { return hataYaniti(h); }
      }
      case 'fener': {
        try { await e.fener({ acik: k.acik }); return yanit('cevap', k.acik ? 'Fener açıldı.' : 'Fener kapatıldı.', { komut: k }); } catch (h) { return hataYaniti(h); }
      }
      case 'ses_seviyesi': {
        try {
          await e.sesSeviyesi({ yon: k.yon, kanal: k.kanal || 'medya', yuzde: k.yuzde });
          const zil = k.kanal === 'zil';
          const s = { ac: 'Sesi açtım.', artir: 'Sesi artırdım.', azalt: 'Sesi kıstım.', sessiz: zil ? 'Zil sesini kapattım.' : 'Medya sesini kapattım.',
            titresim: 'Telefonu titreşime aldım.', en_yuksek: 'Sesi sonuna kadar açtım.', en_dusuk: 'Sesi en aza indirdim.', seviye: `Sesi yüzde ${k.yuzde} yaptım.` }[k.yon];
          return yanit('cevap', s || 'Sesi ayarladım.', { komut: k });
        } catch (h) { return hataYaniti(h); }
      }
      case 'ayar_paneli': {
        const ad = { wifi: 'Wi-Fi', bluetooth: 'Bluetooth', internet: 'İnternet', ucak: 'Uçak modu', konum: 'Konum', nfc: 'NFC', ekran: 'Ekran', hotspot: 'Erişim noktası' }[k.tur] || 'Ayar';
        try {
          await e.ayarPaneli({ tur: k.tur });
          if (k.istek === 'ayar' || k.tur === 'ekran') return yanit('cevap', `${ad} ayarlarını açtım.`, { komut: k });
          return yanit('cevap', `Android, uygulamaların ${ad} ayarını kendi başına değiştirmesine izin vermiyor. ${ad} ayarını açtım, ${k.istek === 'kapat' ? 'kapatmak' : 'açmak'} için düğmeye dokunman yeterli.`, { komut: k });
        } catch (h) { return hataYaniti(h); }
      }
      case 'derin_arama': {
        const r = await derin.ara(k.arama);
        if (r.tur === 'cevap' && r.sonuclar?.length) kaydet('arama', `Arama: ${k.arama.sorgu || k.arama.kisi || k.arama.kaynaklar.join(', ')}`);
        return r;
      }
      default: return null;
    }
  }

  async function sistemKomutu(k) {
    if (k.eylem === 'iptal') { bekleyen = null; return yanit('sistem', 'Tamam, iptal ettim.', { eylem: 'iptal' }); }
    if (k.eylem === 'sonlandir') { bekleyen = null; return yanit('sistem', 'Tamam, dinlemeyi kapatıyorum.', { eylem: 'sonlandir' }); }
    if (k.eylem === 'geri_al') {
      if (!gecmis) return yanit('hata', 'İşlem geçmişi kapalı.');
      const r = await gecmis.geriAl();
      if (r.ok) return yanit('cevap', `Geri aldım: ${r.kayit.ozet}.`, { eylem: 'geri_al' });
      if (r.sebep === 'geri_alinacak_yok') return yanit('cevap', 'Geri alınabilecek bir işlem yok. Arama, mesaj ve alarm gibi işlemler geri alınamaz.', { duygu: 'dusunceli' });
      return yanit('hata', 'Son işlemi geri alamadım.', { duygu: 'dusunceli' });
    }
    return null;
  }

  async function kisiyleDevam(k, kisi) {
    const numara = numaraNormal((kisi.numaralar || [])[0]);
    if (!numara) return yanit('hata', `${kisi.ad} için kayıtlı numara yok.`, { duygu: 'dusunceli' });
    if (k.tip === 'ara') return onayIste({ tip: 'ara', numara, ad: kisi.ad }, `${kisi.ad} aransın mı?`);
    if (k.tip === 'whatsapp_ac') {
      try { await e.whatsappSohbetAc({ numara }); kaydet('whatsapp', `${kisi.ad} sohbeti açıldı`); return yanit('cevap', `${kisi.ad} ile WhatsApp sohbetini açtım.`); } catch (h) { return hataYaniti(h); }
    }
    if (!k.metin) {
      bekleyen = { tur: 'metin', komut: k, kisi, ts: saat() };
      return yanit('netlestirme', `${kisi.ad} kişisine ne yazayım?`, { duygu: 'dusunceli' });
    }
    if (k.tip === 'sms') return onayIste({ tip: 'sms', numara, ad: kisi.ad, metin: k.metin }, `${kisi.ad} kişisine SMS ile "${k.metin}" yazayım mı?`);
    return onayIste({ tip: 'whatsapp_mesaj', numara, ad: kisi.ad, metin: k.metin }, `${kisi.ad} kişisine WhatsApp'tan "${k.metin}" yazayım mı?`);
  }

  async function onayla(onayId, kabul) {
    const b = bekleyen;
    if (!b || b.tur !== 'onay' || b.onayId !== onayId) return yanit('hata', 'Onay bekleyen bir işlem yok.');
    bekleyen = null;
    if (kabul !== true) return yanit('sohbet', 'Tamam, yapmadım.');
    if (saat() - b.ts > ONAY_SURESI_MS) return yanit('hata', 'Onay süresi doldu, işlemi yapmadım.', { duygu: 'dusunceli' });
    return uygula(b.islem);
  }

  return {
    isle, komutIsle, onayla,
    ayristir: (metin, ek) => telefonKomutuAyristir(metin, { simdi: simdi(), ...(ek || {}) }),
    bekleyenVar: () => !!bekleyen,
    iptalEt() { bekleyen = null; },
    onbellekTemizle() { kisiOnbellek = null; uygulamaOnbellek = null; },
    ayarlar: ayar,
  };
}
