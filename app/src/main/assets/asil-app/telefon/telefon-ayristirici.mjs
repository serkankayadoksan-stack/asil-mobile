// Telefon komutu ayrıştırıcı (tamamen cihazda, kural tabanlı Türkçe).
// Telefon komutu değilse null döner; o zaman cümle finans niyet motoruna gider.
//
// Tipler: sistem | ara | whatsapp_mesaj | whatsapp_bul | whatsapp_ac | sms | muzik | youtube | uygulama_ac | hava | rota
//         alarm | zamanlayici | hatirlatici | takvim_ekle | fener | ses_seviyesi | ayar_paneli | derin_arama

import { normal, katla, sayiOku, SAYI_KALIBI, ILLER } from './metin.mjs';
import { derinAramaAyristir } from './arama/arama-ayristirici.mjs';
import { tarihSaatCoz } from './tarih-saat.mjs';

const W = "(?:whatsapp|whatsap|watsap|vatsap|wp|wap)['a-z]*";
const MESAJ_FIIL = "(?:diye\\s+)?(?:yaz|yazar misin|yazsana|mesaj(?:i)?\\s+(?:at|gonder|yolla|ilet|yaz)|mesaj\\s+atar misin|gonder|yolla|ilet|de|soyle|bildir|haber ver)";
// Finans nesneleri: bu kelimeler geçen hatırlatmalar finans motoruna bırakılır (fatura/ödeme kaydına bağlanır)
const FINANS_NESNE = /\b(fatura|kira|aidat|odeme|taksit|kredi|abonelik|borc|vergi|sigorta prim)/;

/** Onay/red sinyalleri (yalnızca saf olumlu ifade onaydır) */
export function onaySinyali(metin) {
  const f = katla(normal(metin));
  const kelime = f.split(' ').filter(Boolean).length;
  const olumsuz = /\b(yapma|yapmayin|hayir|istemiyorum|istemem|olmaz|vazgec|iptal|dur|bekle|degil|reddet|gonderme|arama|etme)\b/.test(f);
  const celiski = /\b(ama|fakat|ancak|lakin|yine de|bilmiyorum|emin degilim)\b/.test(f);
  const olumlu = /^(evet|tamam|olur|onayla|onayliyorum|gonder|ara|yap|devam|tabi|tabii|aynen|basla|baslayabilirsin|evet gonder|evet ara)\b/.test(f);
  return {
    onay: kelime <= 4 && olumlu && !olumsuz && !celiski,
    red: kelime <= 6 && (olumsuz || /^(hayir|yok)\b/.test(f)),
    iptal: kelime <= 4 && /^(vazgec|bosver|iptal|neyse|gerek yok)/.test(f),
  };
}

/** Metinden WhatsApp kelimesini çıkarır; konumlar katlanmış metinden alınır, orijinal harfler korunur */
function kelimeCikar(n, f, kalip) {
  const re = new RegExp(`\\s*\\b${kalip}\\s*`, 'g');
  const parcalar = []; let son = 0;
  for (const mm of f.matchAll(re)) { parcalar.push(n.slice(son, mm.index)); son = mm.index + mm[0].length; }
  parcalar.push(n.slice(son));
  return parcalar.join(' ').replace(/\s+/g, ' ').trim();
}
const wpCikar = (n, f) => kelimeCikar(n, f, W);

/** Zaman/tarih ve dolgu kelimelerini atar: hatırlatıcı ve takvim başlığı için */
function zamanSozcukleriniAt(n, ekAtla = []) {
  const atla = new RegExp(`^(yarin|yarindan|bugun|bu|obur|sonra|sabah|aksam|ogle|oglen|ogleden|gece|saat|bucuk\\S*|ceyrek|gun|hafta|haftaya|gelecek|pazartesi\\S*|sali\\S*|carsamba\\S*|persembe\\S*|cuma\\S*|cumartesi\\S*|pazar\\S*|ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik|bana|beni|lutfen|icin|bir|${ekAtla.join('|')})$`);
  const sayi = /^(\d[\d.:/]*|on iki|on bir|bir|iki|uc|dort|bes|alti|yedi|sekiz|dokuz|on)('?(de|da|te|ta|ye|ya|e|a|den|dan|ten|tan))?$/;
  return n.split(' ').filter((w) => { const k = katla(w).replace(/'/g, "'"); return !atla.test(k.replace(/'.*$/, '')) && !sayi.test(k); }).join(' ').trim();
}

/** "X'e Y yaz", "X'e mesaj at: Y" kalıbından kişi ve metni çıkarır (WhatsApp / SMS ortak) */
function mesajCoz(t) {
  const tf = katla(t);
  let mesaj = null;
  const ortaFiil = tf.match(/\s(mesaj(?:i)?\s+(?:at|gonder|yolla|yaz))\s*:?\s+(.+)$/);
  let govde = t;
  if (ortaFiil && !new RegExp(`${MESAJ_FIIL}$`).test(tf)) {
    govde = t.slice(0, ortaFiil.index); mesaj = t.slice(ortaFiil.index + ortaFiil[0].length - ortaFiil[2].length);
  } else {
    const sf = tf.match(new RegExp(`\\s+${MESAJ_FIIL}$`));
    if (sf) govde = t.slice(0, sf.index);
  }
  const kel = govde.split(' ').filter(Boolean);
  let i = kel.findIndex((w, j) => j <= 2 && /'(?:y?[ae])$/.test(w));
  if (i < 0) i = 0;
  const kisi = kel.slice(0, i + 1).join(' ').replace(/'(?:y?[ae])$/, '');
  if (mesaj == null) mesaj = kel.slice(i + 1).join(' ').replace(/^(?:mesaj(?:ı)?\s*:?\s*)/, '').trim();
  // "toplantının saat üçte olduğunu" -> "toplantı saat üçte" (bildir kalıbı)
  mesaj = (mesaj || '').replace(/^["']|["']$/g, '').replace(/\s+(olduğunu|olacağını|geldiğini|geleceğimi|geldiğimi)$/, (m, e) => ({ 'olduğunu': '', 'olacağını': '', 'geldiğini': ' geldi', 'geleceğimi': ' geleceğim', 'geldiğimi': ' geldim' })[e]).replace(/nın|nin|nun|nün/, (x, ofs, s) => (ofs < s.indexOf(' ') || s.indexOf(' ') < 0 ? '' : x)).trim();
  return { kisi: kisi || null, metin: mesaj || null };
}

/**
 * @param {string} metin
 * @param {{simdi?: Date, varsayilanTarih?: string}} [o]  varsayilanTarih: çoklu görevde önceki görevden gelen gün
 * @returns {null | {tip:string, [k:string]:any}}
 */
export function telefonKomutuAyristir(metin, o = {}) {
  const n = normal(metin);
  const f = katla(n);
  if (!f) return null;
  const simdi = o.simdi || new Date();

  // ---------- Sistem: iptal / sonlandır / geri al ----------
  if (/^(iptal et|iptal|vazgec|vazgectim|dur)$/.test(f)) return { tip: 'sistem', eylem: 'iptal' };
  if (/^(sonlandir|dinlemeyi (kapat|bitir|sonlandir|durdur)|konusmayi (bitir|sonlandir)|gorusuruz|tamam bu kadar|sustur)$/.test(f)) return { tip: 'sistem', eylem: 'sonlandir' };
  if (/^(son islemi |sonuncuyu )?geri al\b/.test(f)) return { tip: 'sistem', eylem: 'geri_al' };

  // ---------- Fener ----------
  if (/\b(el )?fener/.test(f)) return { tip: 'fener', acik: !/\b(kapat|sondur)/.test(f) };

  // ---------- Ses seviyesi ----------
  if (/\bsesi?(ni)?\b|\bsessize\b|\bsessiz mod/.test(f) && /\b(ac|artir|yukselt|kis|azalt|dusur|kapat|sessize al|sessiz)\b/.test(f) && !/\basil'?in sesi/.test(f)) {
    const yon = /\b(sessize|sessiz mod|kapat)\b/.test(f) ? 'sessiz' : /\b(kis|azalt|dusur)\b/.test(f) ? 'azalt' : /\b(artir|yukselt)\b/.test(f) ? 'artir' : 'ac';
    return { tip: 'ses_seviyesi', yon };
  }

  // ---------- Ayar panelleri (Android 10+ uygulamaların açıp kapatmasına izin vermez) ----------
  const panel = f.match(/\b(wi-?fi|wifi|kablosuz|internet|mobil veri\w*|bluetooth|bluetut)\b/);
  if (panel && /\b(ac|kapat|baglan|degistir)\b/.test(f)) {
    const tur = /bluetooth|bluetut/.test(panel[1]) ? 'bluetooth' : /mobil veri|internet/.test(panel[1]) ? 'internet' : 'wifi';
    return { tip: 'ayar_paneli', tur, istek: /\bkapat\b/.test(f) ? 'kapat' : 'ac' };
  }

  // ---------- Zamanlayıcı ----------
  const zm = f.match(new RegExp(`(${SAYI_KALIBI})\\s*(saniye|dakika|saat)(?:lik)?`));
  if (zm && /\b(zamanlayici|sayac|geri sayim|sonra haber ver|sonra uyar|sonra hatirlat|kur)\b/.test(f) && !/\b(alarm|uyandir)/.test(f) && !FINANS_NESNE.test(f)) {
    const sayi = sayiOku(zm[1]);
    if (sayi) return { tip: 'zamanlayici', saniye: sayi * ({ saniye: 1, dakika: 60, saat: 3600 })[zm[2]] };
  }

  // ---------- Alarm / uyandır ----------
  if ((/\balarm/.test(f) || /\buyandir/.test(f)) && !/\b(kapat|sil|iptal)\b/.test(f)) {
    const t = tarihSaatCoz(f.replace(/\balarm\w*/g, ' '), { simdi });
    return { tip: 'alarm', saat: t.saat, dakika: t.saat == null ? null : t.dakika, tarih: t.tarih || o.varsayilanTarih || null };
  }

  // ---------- Hatırlatıcı (finans nesneleri hariç) ----------
  if (/\bhatirla(t|tma|tici)/.test(f) && !FINANS_NESNE.test(f)) {
    const t = tarihSaatCoz(f, { simdi, ogledenSonraVarsay: true });
    let icerik = zamanSozcukleriniAt(n, ['hatirlat\\S*', 'kur', 'olustur', 'ekle', 'bunu', 'sunu']);
    icerik = icerik.replace(/(m[ae]m[ıi]|m[ae]y[ıi]|m[ae]sını|m[ae]sini)$/, '').replace(/^[,;:\s]+|[,;:\s]+$/g, '').trim();
    return { tip: 'hatirlatici', icerik: icerik || null, saat: t.saat, dakika: t.dakika, tarih: t.tarih || o.varsayilanTarih || null };
  }

  // ---------- Takvim ----------
  if (/\b(toplanti|randevu|gorusme|etkinlik|takvim|bulusma|davet)\w*/.test(f) && /\b(ekle|koy|olustur|kaydet|planla|yaz|ayarla)\b/.test(f)) {
    const t = tarihSaatCoz(f, { simdi, ogledenSonraVarsay: true });
    const baslik = zamanSozcukleriniAt(n, ['ekle', 'koy', 'olustur', 'kaydet', 'planla', 'yaz', 'ayarla', 'takvim\\S*'])
      .replace(/^[,;:\s]+|[,;:\s]+$/g, '').replace(/[ıiuü]$/, (x, ofs, s) => (/(yı|yi|yu|yü)$/.test(s) ? '' : x)).trim();
    return { tip: 'takvim_ekle', baslik: baslik || 'Etkinlik', tarih: t.tarih || o.varsayilanTarih || null, saat: t.saat, dakika: t.dakika };
  }

  // ---------- Hava durumu ----------
  if (/\b(hava(si|lar|lari)?\b|derece|sicaklik|yagmur|yagis|kar yag|soguk mu|sicak mi|semsiye)/.test(f)
      && /\b(kac|nasil|ne|olacak|yagacak|var mi|durumu|soguk|sicak|derece)\b/.test(f) && !/\bhavale/.test(f)) {
    let sehir = null;
    const ap = n.match(/([a-zçğıöşü]+)'(?:da|de|ta|te|daki|deki)(?=\s|$)/);
    if (ap) sehir = ap[1];
    if (!sehir) {
      for (const w of n.split(' ')) {
        const kf = katla(w).replace(/'.*$/, '');
        const kok = [kf, kf.replace(/(da|de|ta|te|daki|deki|nda|nde)$/, '')].find((x) => ILLER.has(x));
        if (kok) { sehir = w.replace(/'.*$/, '').slice(0, kok.length); break; }
      }
    }
    if (sehir && /^(bugun|yarin|burada|surada|disarida|evde|ofiste|simdi)$/.test(katla(sehir))) sehir = null;
    return { tip: 'hava', sehir, gun: /\byarin\b/.test(f) ? 1 : 0 };
  }

  // ---------- Rota ----------
  if (/\b(rota|yol tarifi|navigasyon|yolu goster|gotur|nasil giderim|yol tarifini)/.test(f)) {
    let hedef = null;
    let m = n.match(/rotay[ıi]\s+(.+?)\s+(?:olarak\s+)?(?:ayarla|yap|kur|aç|baslat|başlat)/);
    if (!m) m = n.match(/^(?:bana\s+|beni\s+)?(.+?)'?(?:y?[ae])\s+(?:yürüyerek\s+|yaya\s+|arabayla\s+|bisikletle\s+)?(?:bir\s+)?(?:rota|yol tarifi|navigasyon|nasıl giderim|götür)/);
    if (!m) m = n.match(/(?:rota|yol tarifi|navigasyon)\w*\s+(.+?)(?:\s+(?:ayarla|aç|başlat|oluştur|çiz|ver))?$/);
    if (m) hedef = m[1].replace(/^(beni|bana)\s+/, '').replace(/'(?:y?[ae])$/, '').trim();
    if (hedef && /^(ayarla|ac|aç|baslat|başlat)$/.test(hedef)) hedef = null;
    // eve / işe / ofise -> kayıtlı yer anahtarı
    if (hedef) { const hk = katla(hedef); if (/^(ev|eve|evim|evime)$/.test(hk)) hedef = '@ev'; else if (/^(is|ise|isyeri|isyerine|ofis|ofise)$/.test(hk)) hedef = '@is'; }
    const mod = /yuruyerek|yaya/.test(f) ? 'w' : /bisiklet/.test(f) ? 'b' : 'd';
    return { tip: 'rota', hedef, mod };
  }

  // ---------- WhatsApp: yazışma bul ----------
  const wpVar = new RegExp(`\\b${W}`).test(f);
  if (wpVar && /\b(yazisma|mesaj|konusma|sohbet)\w*/.test(f) && /\b(bul|ara|getir|goster|oku|neydi|ne yazmis|ne demis)\b/.test(f)) {
    const t = wpCikar(n, f);
    const kel = t.split(' ');
    let kisi = null; let sorgu = null; let kisiSon = -1;
    let m = t.match(/^(.+?)\s*(?:'?(?:yla|yle|la|le)|\s+ile)\s+(?:olan\s+|yaptığım\s+|yaptığımız\s+|ettiğim\s+)?(?:yazışma|mesaj|konuşma|sohbet)/);
    if (m) { kisi = m[1]; kisiSon = m[1].split(' ').length; }
    if (!kisi) {
      const i = kel.findIndex((w, j) => j <= 2 && /'(?:n?[ıiuü]n)$/.test(w));
      if (i >= 0) { kisi = kel.slice(0, i + 1).join(' ').replace(/'(?:n?[ıiuü]n)$/, ''); kisiSon = i + 1; }
    }
    if (!kisi) {
      m = t.match(/^(.+?)'?(?:dan|den|tan|ten)\s+(?:gelen\s+)?(?:mesaj|yazışma)/);
      if (m) { kisi = m[1]; kisiSon = m[1].split(' ').length; }
    }
    if (kisi) kisi = kisi.replace(/^(?:bana|benim)\s+/, '').trim();
    const ilgi = t.match(/^(.*?)\s+(?:hakkında(?:ki)?|ile ilgili|konulu)(?=\s|$)/);
    if (ilgi) sorgu = ilgi[1].split(' ').slice(Math.max(0, kisiSon)).join(' ').trim() || null;
    const icinde = t.match(/içinde\s+(.+?)\s+geçen/) || t.match(/^(.*?)\s+geçen\s+(?:mesaj|yazışma)/);
    if (!sorgu && icinde) sorgu = icinde[1].replace(/^.*\s(?:içinde)\s/, '').split(' ').slice(icinde[0].startsWith('içinde') ? 0 : Math.max(0, kisiSon)).join(' ').trim() || null;
    return { tip: 'whatsapp_bul', kisi, sorgu, arama: derinAramaAyristir(metin, { simdi }) };
  }

  // ---------- WhatsApp: mesaj gönder ----------
  if (wpVar && (new RegExp(`${MESAJ_FIIL}$`).test(f) || /\bmesaj/.test(f))) {
    return { tip: 'whatsapp_mesaj', ...mesajCoz(wpCikar(n, f)) };
  }

  // ---------- SMS ----------
  if (/\b(sms|kisa mesaj|mesaj)\b/.test(f) && /\b(sms|kisa mesaj)\b/.test(f) && new RegExp(`${MESAJ_FIIL}$`).test(f)) {
    return { tip: 'sms', ...mesajCoz(kelimeCikar(n, f, "(?:sms|kisa mesaj)['a-z]*(?:\\s+(?:ile|olarak))?")) };
  }

  // ---------- "X'e ... bildir / haber ver" (kanal belirtilmeden): WhatsApp mesajı olarak hazırlanır ----------
  if (/\b(bildir|haber ver)$/.test(f) && /'(?:y?[ae])\s/.test(n)) {
    return { tip: 'whatsapp_mesaj', ...mesajCoz(n), kanalVarsayildi: true };
  }

  // ---------- Arama ----------
  if (/\b(ara|arar misin|arasana|arayalim|aramak istiyorum|telefon et|telefonla ara|cevir)$/.test(f) && !/\b(youtube|google|internette)\b/.test(f)) {
    const govde = n.replace(/(?:^|\s+)(ara|arar mısın|arasana|arayalım|aramak istiyorum|telefon et|telefonla ara|çevir)$/, '').replace(/^(?:beni\s+|bana\s+)/, '').trim();
    const no = govde.replace(/[\s()-]/g, '').match(/\+?\d{10,13}/);
    if (no) return { tip: 'ara', numara: no[0], kisi: null };
    if (!govde || /^(şunu|onu|bunu|birini)$/.test(govde)) return { tip: 'ara', kisi: null, numara: null };
    return { tip: 'ara', kisi: govde.replace(/\s+(?:numarasını|numarayı|telefonunu)$/, '').replace(/'(?:y?[ıiuü]|n[ıiuü])$/, '').trim(), numara: null };
  }

  // ---------- YouTube (video) ----------
  if (/\byoutube/.test(f) && !/\byoutube (muzik|music)/.test(f)) {
    const atla = /^(youtube\S*|ac|ve|bul|ara|izle|izlet|goster|video\S*|bana|bir|lutfen|acar|misin|icin|uzerinden|sonra)$/;
    const sorgu = n.split(' ').filter((w) => !atla.test(katla(w).replace(/'/g, ''))).join(' ').trim();
    return { tip: 'youtube', sorgu: sorgu || null };
  }

  // ---------- Müzik ----------
  const muzikKelime = /\b(youtube muzik|youtube music|yt music|muzik|sarki|calma listesi|playlist)\w*/.test(f);
  if ((muzikKelime && /\b(ac|cal|baslat|dinlet|koy|calsana|acar misin|cal bakalim)\b/.test(f)) || /\b(cal|calsana|dinlet)$/.test(f)) {
    const atla = /^(youtube|music|muzik\S*|yt|sarki\S*|calma|listesi\S*|playlist\S*|ac|cal|baslat|dinlet|koy|calsana|acar|misin|bakalim|bana|biraz|bir|lutfen|youtube'?(?:dan|tan|den|ten)|muzikten|muzikte|ten|den)$/;
    const sorgu = n.split(' ').filter((w) => !atla.test(katla(w).replace(/'/g, ''))).join(' ').trim();
    return { tip: 'muzik', sorgu: sorgu || null };
  }

  // ---------- Derin arama (konuşma, belge, arama geçmişi, rehber, takvim) ----------
  { const q = derinAramaAyristir(metin, { simdi }); if (q) return { tip: 'derin_arama', arama: q }; }

  // ---------- WhatsApp'ı / sohbeti aç ----------
  if (wpVar && /\b(ac|acar misin|baslat)$/.test(f)) {
    const m = wpCikar(n, f).match(/^(.+?)\s*(?:'?(?:yla|yle|la|le)|\s+ile)\s+(?:olan\s+)?(?:sohbet|yazışma)/);
    return m ? { tip: 'whatsapp_ac', kisi: m[1] } : { tip: 'uygulama_ac', uygulama: 'whatsapp' };
  }

  // ---------- Uygulama aç ----------
  if (/\b(ac|acar misin|acsana|baslat|calistir)$/.test(f)) {
    if (/\b(crm|musteri)\w*/.test(f) && /\b(program|uygulama|ekran|sayfa|eon|crm)\w*/.test(f)) return { tip: 'uygulama_ac', ic: 'crm' };
    if (/\b(finans|finance|butce|harcama|gider)\w*/.test(f) && /\b(program|uygulama|ekran|sayfa|eon|finans|finance)\w*/.test(f)) return { tip: 'uygulama_ac', uygulama: 'eon finans' };   // ayrı uygulama
    const ad = n.replace(/(?:^|\s+)(aç|açar mısın|açsana|başlat|çalıştır)$/, '')
      .replace(/\s+(uygulamasını|uygulamayı|uygulaması|programını|programlarını|programı|uygulamalarını)$/, '')
      .replace(/'(?:[ıiuü]|y[ıiuü]|n[ıiuü])$/, '')
      .trim();
    if (ad && ad.split(' ').length <= 4) return { tip: 'uygulama_ac', uygulama: ad };
  }
  return null;
}
