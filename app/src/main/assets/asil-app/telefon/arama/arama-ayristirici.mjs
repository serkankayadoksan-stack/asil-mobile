// Derin arama sorgusu ayrıştırıcı: "Geçen ay kimlerle fiyat konuştum?", "Gökmen ile yaptığım WhatsApp konuşmalarını getir",
// "Perlantis kelimesinin geçtiği bütün konuşmaları bul", "Bana gönderilen tapu belgelerini bul",
// "Geçen hafta görüştüğüm müşterileri listele", "Ahmet ile en son ne konuşmuştuk?"

import { normal, katla, sayiOku } from '../metin.mjs';
import { terimGruplari, ftsSorgusu, dizinMetni } from './turkce-norm.mjs';

export const KAYNAKLAR = Object.freeze(['whatsapp', 'sms', 'arama_gecmisi', 'rehber', 'takvim', 'belge', 'fotograf', 'eposta', 'not', 'eon']);
const AYLAR = ['ocak', 'subat', 'mart', 'nisan', 'mayis', 'haziran', 'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'aralik'];

/** Dönem ifadesini [başlangıç, bitiş) ms aralığına çevirir */
export function donemAraligi(f, simdi = new Date()) {
  const g = (y, a, d) => new Date(y, a, d).getTime();
  const Y = simdi.getFullYear(); const A = simdi.getMonth(); const D = simdi.getDate();
  const bugunBas = g(Y, A, D);
  const haftaBasi = (() => { const gun = (simdi.getDay() + 6) % 7; return g(Y, A, D - gun); })();
  let m;
  if (/\bbugun/.test(f)) return { bas: bugunBas, bit: bugunBas + 864e5, etiket: 'bugün' };
  if (/\byarin/.test(f)) return { bas: bugunBas + 864e5, bit: bugunBas + 2 * 864e5, etiket: 'yarın' };
  if (/\bdun\b|\bdunku/.test(f)) return { bas: bugunBas - 864e5, bit: bugunBas, etiket: 'dün' };
  if (/\bgecen hafta/.test(f)) return { bas: haftaBasi - 7 * 864e5, bit: haftaBasi, etiket: 'geçen hafta' };
  if (/\bbu hafta/.test(f)) return { bas: haftaBasi, bit: bugunBas + 864e5, etiket: 'bu hafta' };
  if (/\bgecen ay/.test(f)) return { bas: g(Y, A - 1, 1), bit: g(Y, A, 1), etiket: 'geçen ay' };
  if (/\bbu ay/.test(f)) return { bas: g(Y, A, 1), bit: bugunBas + 864e5, etiket: 'bu ay' };
  if (/\bgecen (yil|sene)/.test(f)) return { bas: g(Y - 1, 0, 1), bit: g(Y, 0, 1), etiket: 'geçen yıl' };
  if (/\bbu (yil|sene)/.test(f)) return { bas: g(Y, 0, 1), bit: bugunBas + 864e5, etiket: 'bu yıl' };
  if ((m = f.match(/\bson\s+(\d{1,3}|bir|iki|uc|dort|bes|alti|yedi|on|otuz)\s*(gun|hafta|ay)/))) {
    const n = sayiOku(m[1]) || 1; const gunSayisi = m[2] === 'gun' ? n : m[2] === 'hafta' ? n * 7 : n * 30;
    return { bas: bugunBas + 864e5 - gunSayisi * 864e5, bit: bugunBas + 864e5, etiket: `son ${n} ${m[2] === 'gun' ? 'gün' : m[2]}` };
  }
  if ((m = f.match(new RegExp(`\\b(${AYLAR.join('|')})\\w*`)))) {
    const ay = AYLAR.indexOf(m[1]); const yil = ay > A ? Y - 1 : Y;
    return { bas: g(yil, ay, 1), bit: g(yil, ay + 1, 1), etiket: `${m[1]} ${yil}` };
  }
  return null;
}

const NESNE = /\b(sms|kisa mesaj|konusma|konus|mesaj|yazisma|sohbet|belge|dosya|pdf|evrak|tapu|sozlesme|fotograf|resim|foto|ekran goruntu|gorustug|gorusme|aradig|aradim|arayan|arama gecmis|cevapsiz|e-?posta|mail|gmail|not(lar|larim)?\b|etkinlik|toplanti|randevu|numara|telefonu)/;
const FIIL = /\b(bul|getir|goster|listele|ara\b|arat|neydi|ne konus|ne yaz|ne dedi|ne demis|kimlerle|kimler|kimi|hangi kisi|gecti|var mi|ne$|nedir|neydi|kac|numarasi$|yaziyor|geciyor|yazan|(?:yazan|gecen)$|cektigim|(?:fotograf|resim|foto)(?:i|u|lari|lar|larim)$|resmi$|gecen (?:belge|dosya|pdf|evrak|fotograf|resim)|(?:belge|dosya|pdf|evrak)(?:de|da|te|ta|lerimde|larimda)\b)/;

/**
 * @param {string} metin
 * @param {{simdi?: Date}} [o]
 * @returns {null | {tur, kaynaklar, kisi, terimler, sorgu, fts, baslangicMs, bitisMs, donemEtiketi, gruplama, yon, enSon, limit}}
 */
export function derinAramaAyristir(metin, { simdi = new Date() } = {}) {
  const n = normal(metin);
  const f = katla(n);
  const enSonKonusma = /\ben son ne (konus|yaz|dedi|demis)|\bson konusma/.test(f);
  const kimlerle = /\bkimlerle\b|\bkimler(i|e)?\b.*\b(konus|yaz|gorus|ara)|\bhangi kisiler/.test(f);
  const belgeAc = /\b(belge|dosya|pdf|evrak|tapu|sozlesme|fotograf|resim)\w*/.test(f) && /\bac\b/.test(f);
  const cagriGecmisi = /\b(kim aradi|kimler aradi|son aramalar\w*|aramalarim\w*|cevapsiz\w*|beni (en son )?(ne zaman )?aradi|en son ne zaman aradi)/.test(f);
  if (!enSonKonusma && !kimlerle && !belgeAc && !cagriGecmisi && !(NESNE.test(f) && FIIL.test(f))) return null;
  // Telefon komutu olan "X'i ara" ile karışmasın: nesne yoksa arama değildir
  if (/^\S+'?(y?[ıiuü])? ara$/.test(f)) return null;

  // --- Kaynaklar ---
  const k = new Set();
  const wp = /\b(whatsapp|whatsap|wp|vatsap)/.test(f);
  if (wp) k.add('whatsapp');
  if (/\bsms|kisa mesaj/.test(f)) k.add('sms');
  if (/\b(konusma|konus|mesaj|yazisma|sohbet|yazdi|dedi|demis)/.test(f) && !k.size) { k.add('whatsapp'); k.add('sms'); }
  if (/\b(gorustug|gorusme|aradig|aradim|arayan|arama gecmis|cevapsiz|kimi aradim|kimler aradi|kim aradi|son aramalar|aramalarim|beni (en son )?(ne zaman )?aradi|en son ne zaman aradi)/.test(f)) { k.add('arama_gecmisi'); if (/gorus/.test(f)) k.add('takvim'); }
  if (/\b(belge|dosya|pdf|evrak|tapu|sozlesme|ruhsat|dekont)/.test(f)) { k.add('belge'); if (!/\bdosyalar(i|imda)\b/.test(f)) k.add('whatsapp'); }
  if (/\b(fotograf|resim|resm|foto|ekran goruntu)\w*/.test(f)) {
    k.add('fotograf');
    // "tapu fotoğrafı": fotoğraf açıkça istendi; belge/dosya da söylenmediyse yalnız fotoğraflarda aranır
    if (!/\b(belge|dosya|pdf|evrak)/.test(f)) { k.delete('belge'); if (!wp) k.delete('whatsapp'); }
  }
  if (/\b(e-?posta|mail|gmail)/.test(f) || /gmail/.test(f)) {
    k.add('eposta');
    // "e-postalarımda sözleşme ara": e-posta açıkça istendi; belge/dosya da söylenmediyse yalnız e-postada
    if (!/\b(belge|dosya|pdf|evrak)/.test(f)) { k.delete('belge'); if (!wp) k.delete('whatsapp'); }
  }
  if (/\bnot(lar|larim|larimda|u)?\b/.test(f)) k.add('not');
  if (/\b(etkinlik|toplanti|randevu|takvim)/.test(f) && !/\b(konus|mesaj|yazis)/.test(f)) k.add('takvim');
  if (/\bnumara(si|sini)?\b|\brehber|\btelefonu (ne|nedir|kac)/.test(f)) k.add('rehber');
  if (/\b(eon|crm|perlantis satis|finans kayit)/.test(f) && /\b(eon|crm)\b/.test(f)) k.add('eon');
  if (kimlerle && !k.size) { k.add('whatsapp'); k.add('sms'); k.add('arama_gecmisi'); }
  if (enSonKonusma && !k.size) { k.add('whatsapp'); k.add('sms'); }

  // --- Kişi ---
  let kisi = null;
  let m = n.match(/^(?:bana\s+|benim\s+)?(.+?)\s*(?:'?(?:yla|yle|la|le)|\s+ile)\s+(?:olan\s+|yaptığım\s+|yaptığımız\s+|ettiğim\s+|en son\s+|son\s+)?/);
  if (m && !/^(bana|benim)$/.test(m[1])) kisi = m[1];
  if (!kisi) {
    const kel = n.split(' ');
    const i = kel.findIndex((w, j) => j <= 3 && /'(?:n?[ıiuü]n)$/.test(w));
    if (i >= 0) kisi = kel.slice(0, i + 1).join(' ').replace(/'(?:n?[ıiuü]n)$/, '');
  }
  if (!kisi) { m = n.match(/(?:^|\s)([^\s]+(?:\s[^\s]+)?)'(?:dan|den|tan|ten)\s+(?:gelen|aldığım)/); if (m) kisi = m[1]; }
  if (!kisi) { m = n.match(/(?:^|\s)([^\s]+)'(?:y?[ıiuü])\s+(?:aradığım|en son)/); if (m) kisi = m[1]; }
  if (!kisi && k.has('rehber')) { m = n.match(/^(.+?)\s+(?:numara|telefon)/); if (m) kisi = m[1].replace(/'.*$/, '').replace(/[ıiuü]n$/, ''); }
  if (kisi) {
    kisi = kisi.replace(/^(?:geçen (?:ay|hafta|yıl)|bu (?:ay|hafta|yıl)|dün|bugün|whatsapp\S*|sms\S*)\s+/g, '').replace(/\s+(?:whatsapp\S*|sms\S*)$/g, '').trim();
    if (!kisi || /^(bana|benim|kimler|kim)$/.test(katla(kisi)) || kisi.split(' ').length > 3) kisi = null;
  }

  // --- Dönem, yön, gruplama ---
  const donem = donemAraligi(f, simdi);
  const yon = /\b(bana gonderilen|bana gelen|bana atilan|gelen|beni arayan|aldigim)\b/.test(f) ? 'gelen' : /\b(gonderdigim|attigim|aradigim|yazdigim)\b/.test(f) ? 'giden' : null;
  const gruplama = kimlerle || /\b(musterileri|kisileri|kimleri) listele|\bgorustugum (musteri|kisi)/.test(f) ? 'kisi' : null;

  // --- Konu terimleri ---
  let govde = n;
  const kelimeKalibi = n.match(/(\S+)\s+kelimesi(?:nin|ni)?\s+geçtiği/);
  if (kelimeKalibi) govde = kelimeKalibi[1];
  const kisiKelimeleri = kisi ? dizinMetni(kisi).split(' ') : [];
  const donemKelimeleri = ['ocak', 'subat', 'mart', 'nisan', 'mayis', 'haziran', 'temmuz', 'agustos', 'eylul', 'ekim', 'kasim', 'aralik', 'son', 'gun', 'hafta', 'ay', 'yil'];
  let terimler = terimGruplari(govde, [...kisiKelimeleri, ...donemKelimeleri, ...(kisiKelimeleri.map((x) => `${x}in`))])
    .filter((g) => !g.every((t) => kisiKelimeleri.includes(t) || kisiKelimeleri.some((kk) => t.startsWith(kk) && t.length - kk.length <= 3)));
  if (gruplama && /\bmusteri/.test(f)) terimler = terimler.filter((g) => !g.includes('musteri')); // CRM yoksa müşteri filtresi uygulanamaz
  if (k.size === 1 && k.has('takvim')) terimler = terimler.filter((g) => !['toplanti', 'randevu', 'etkinlik'].includes(g[0]));
  const sorgu = terimler.length ? terimler.map((g) => g[0]).join(' ') : null;

  return {
    tur: k.size === 1 && k.has('fotograf') ? 'fotograf' : k.has('belge') || k.has('fotograf') ? 'belge' : k.size === 1 && k.has('arama_gecmisi') ? 'arama_kaydi' : k.size === 1 && k.has('takvim') ? 'etkinlik' : 'konusma',
    kaynaklar: [...k],
    kisi,
    terimler,
    sorgu,
    fts: ftsSorgusu(terimler),
    baslangicMs: donem?.bas ?? null,
    bitisMs: donem?.bit ?? null,
    donemEtiketi: donem?.etiket ?? null,
    gruplama,
    yon,
    enSon: enSonKonusma || /\ben son\b/.test(f),
    musteriFiltresi: /\bmusteri/.test(f),
    limit: gruplama ? 300 : enSonKonusma ? 5 : /\b(butun|tum|hepsi|hepsini)\b/.test(f) ? 100 : 20,
  };
}
