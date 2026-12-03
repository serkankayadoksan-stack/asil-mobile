// Kişisel Hafıza Motoru: kullanıcının açıkça söylediği bilgileri telefonda saklar ve komutlarda kullanır.
// Kurallar:
//  - Yalnızca kullanıcının AÇIKÇA söylediği bilgi kaydedilir; Aşil kendi çıkarımını hafızaya yazmaz.
//  - Hafıza cihazdan çıkmaz; Groq'a / hiçbir dış servise gönderilmez.
//  - Kart numarası, IBAN, şifre, PIN, T.C. kimlik no gibi bilgiler hiç kaydedilmez.
//  - Kullanıcı her kaydı görebilir, düzenleyebilir, silebilir. Tümünü silme onay ister.
//  - Bulunan mesaj/belge içerikleri (dış içerik) hafızaya yazılamaz: yalnızca kullanıcının kendi cümlesi işlenir.

import { normal, katla, baslik } from '../metin.mjs';
import { bellekDeposu } from '../islem-gecmisi.mjs';

/** İlişki sözcükleri: söylenen biçim -> kanonik anahtar */
const ILISKILER = {
  esim: 'eşim', karim: 'eşim', kocam: 'eşim', hanimim: 'eşim', annem: 'annem', babam: 'babam', ablam: 'ablam', abim: 'abim',
  kardesim: 'kardeşim', oglum: 'oğlum', kizim: 'kızım', patronum: 'patronum', mudurum: 'müdürüm', ortagim: 'ortağım',
  sekreterim: 'sekreterim', avukatim: 'avukatım', muhasebecim: 'muhasebecim', 'mali musavirim': 'mali müşavirim',
  doktorum: 'doktorum', ustam: 'ustam', sevgilim: 'sevgilim', kayinvalidem: 'kayınvalidem', kayinpederim: 'kayınpederim',
  dayim: 'dayım', amcam: 'amcam', teyzem: 'teyzem', halam: 'halam', yegenim: 'yeğenim', arkadasim: 'arkadaşım', komsum: 'komşum',
};
const ILISKI_KALIP = Object.keys(ILISKILER).sort((a, b) => b.length - a.length).join('|');
/** Etiketler: "Gökmen müşterim" */
const ETIKETLER = { musterim: 'müşteri', tedarikcim: 'tedarikçi', kiracim: 'kiracı', 'ev sahibim': 'ev sahibi', calisanim: 'çalışan', personelim: 'çalışan', danismanim: 'danışman', emlakcim: 'emlakçı',
  bankacim: 'bankacı', sigortacim: 'sigortacı', noterim: 'noter', tamircim: 'tamirci', kuaforum: 'kuaför', berberim: 'berber', mimarim: 'mimar', muteahhidim: 'müteahhit',
  'is arkadasim': 'iş arkadaşı', hocam: 'hoca', ogretmenim: 'öğretmen', saticim: 'satıcı', soforum: 'şoför', 'ev arkadasim': 'ev arkadaşı' };
const ETIKET_KALIP = Object.keys(ETIKETLER).sort((a, b) => b.length - a.length).join('|');

// Hassas: asla kaydedilmez
const HASSAS = [
  /\b(?:\d[ -]?){13,19}\b/, // kart numarası
  /\bTR\s?\d{2}(?:\s?\d{4}){5}\s?\d{0,2}\b/i, // IBAN
  /\b(sifre|parola|pin|cvv|cvc|guvenlik kodu|tc kimlik|kimlik no|t\.?c\.? no|iban|kart numara)/,
  /\b\d{11}\b/, // T.C. kimlik no biçimi
];
export const hassasMi = (metin) => { const f = katla(normal(metin)); const ham = String(metin); return HASSAS.some((r) => r.test(f) || r.test(ham)); };

/** Ekli ilişki sözcüğünü çözer: "eşimi", "eşime", "eşimin", "annemle" -> 'eşim' / 'annem' */
export function iliskiCoz(soz) {
  const f = katla(normal(soz)).replace(/'/g, '');
  const m = f.match(new RegExp(`^(${ILISKI_KALIP})(?:[iuae]|[iu]n|n[iu]n|y[iuae]|y?l[ae]|d[ae]n|t[ae]n|d[ae]|t[ae])?$`));
  return m ? ILISKILER[m[1]] : null;
}

/**
 * Hafıza komutunu ayrıştırır. Hafızayla ilgili değilse null.
 * @returns {null|{eylem:'kaydet'|'sor'|'listele'|'unut'|'hepsini_sil'|'reddet', tur?, anahtar?, deger?, metin?}}
 */
export function hafizaKomutuAyristir(metin) {
  const n = normal(metin).replace(/[.!?]+$/, '');
  const f = katla(n);
  if (!f) return null;
  let m;

  if (/^(hafizan(i|daki her seyi)? (tamamen )?(sil|temizle|bosalt)|benimle ilgili her seyi unut|hafizayi (sil|temizle))$/.test(f)) return { eylem: 'hepsini_sil' };
  if (/^(benim hakkimda ne(ler)? (biliyorsun|kayitli)|hakkimda ne(ler)? (biliyorsun|kayitli)|ne(ler)? biliyorsun (benim )?hakkimda|hafizanda ne(ler)? var|neleri hatirliyorsun|ne hatirliyorsun|hafizani goster|kayitli bilgilerim)$/.test(f)) return { eylem: 'listele' };

  // "bunu hatırla: X", "şunu unutma: X", "hatırla, X", "aklında tut X"
  const ham = String(metin).trim().replace(/[.!]+$/, '');
  if ((m = ham.match(/^(?:bunu |şunu |şu bilgiyi )?(?:hatırla|unutma|aklında tut|not al hafızana|hafızana kaydet|kaydet hafızana)\s*[:,-]?\s+(.{3,})$/i))) {
    if (hassasMi(m[1])) return { eylem: 'reddet', metin: m[1] };
    return { eylem: 'kaydet', tur: 'not', anahtar: null, deger: m[1].trim() };
  }

  // Aşama 7 — düzeltme: "Gökmen müşterim değil", "eşimin adı Ayşe değil Selin", "hafızadan Gökmen'i sil", "Gökmen hakkında ne biliyorsun"
  if ((m = f.match(new RegExp(`^(${ILISKI_KALIP})(?:in|nin|un|nun) adi ([a-z ]{2,30}?) degil,? ([a-z ]{2,30})$`)))) {
    return { eylem: 'kaydet', tur: 'iliski', anahtar: ILISKILER[m[1]], deger: baslik(orijinal(n, f, m[3])) };
  }
  if ((m = f.match(new RegExp(`^([a-z]{2,20}(?: (?!artik)[a-z]{2,20})?) (?:artik )?(${ETIKET_KALIP}) degil$`)))) {
    return { eylem: 'unut', metin: `${orijinal(n, f, m[1])}`, sadeceEtiket: ETIKETLER[m[2]] };
  }
  if ((m = f.match(new RegExp(`^([a-z]{2,20}(?: (?!artik)[a-z]{2,20})?) (?:artik )?(${ILISKI_KALIP}) degil$`)))) {
    return { eylem: 'unut', metin: orijinal(n, f, m[1]), sadeceIliski: ILISKILER[m[2]] };
  }
  if ((m = n.match(/^(?:hafızandan|hafızadan|hafızanda)\s+(.+?)['’]?(?:y?[ıiuü]|n[ıiuü]n)?\s+(?:sil|çıkar|kaldır|unut)$/))) return { eylem: 'unut', metin: m[1] };
  if ((m = f.match(/^([a-z]{2,20}(?: [a-z]{2,20})?) hakkinda ne(?:ler)? (?:biliyorsun|kayitli|hatirliyorsun)$/))) return { eylem: 'sor', tur: 'kisi', anahtar: baslik(orijinal(n, f, m[1])) };

  // "X'i unut", "eşimin adını unut", "Gökmen'in müşteri olduğunu unut"
  if ((m = n.match(/^(.+?)\s+unut$/))) {
    const hedef = m[1].replace(/\s+(?:adını|olduğunu|bilgisini|notunu)$/, '').replace(/'?(?:n?[ıiuü]n|y?[ıiuü])$/, '');
    return { eylem: 'unut', metin: hedef };
  }

  // İlişki: "eşimin adı Ayşe", "annemin ismi Fatma Yılmaz"
  if ((m = f.match(new RegExp(`^(${ILISKI_KALIP})(?:in|nin) (adi|ismi) (.+)$`)))) {
    if (/^(ne|nedir|neydi)$/.test(m[3])) return { eylem: 'sor', tur: 'iliski', anahtar: ILISKILER[m[1]] };
    return { eylem: 'kaydet', tur: 'iliski', anahtar: ILISKILER[m[1]], deger: baslik(orijinal(n, f, m[3])) };
  }
  // "Ayşe benim eşim", "Serhat Kaya patronum"
  if ((m = f.match(new RegExp(`^([a-z ]{2,40}?) (?:benim )?(${ILISKI_KALIP})(?:dir|dur|tir|tur)?$`)))) {
    if (!/^(o|bu|su|kim)$/.test(m[1])) return { eylem: 'kaydet', tur: 'iliski', anahtar: ILISKILER[m[2]], deger: baslik(orijinal(n, f, m[1])) };
  }
  // Kişisel bilgi: "doğum günüm 5 Mart", "eşimin doğum günü 12 Haziran", "ofisin adresi …", "en sevdiğim yemek mantı"
  if (new RegExp(`^(?:(?:benim|(?:${ILISKI_KALIP})(?:in|nin|un|nun)|ofisin|evimin|isyerimin|arabamin) )?(?:dogum gunu\\w*|evlilik yildonumu\\w*|adres\\w*|plaka\\w*|kan grub\\w*|ayakkabi numara\\w*|beden\\w*|en sevdigim \\S+) \\S.{1,60}$`).test(f)
      && !/\b(ne|nedir|neydi|ne zaman|kac|nerede|neresi)\??$/.test(f)
      && !/\b(yazan|gecen|yaziyor|geciyor|fotograf\w*|resim\w*|belge\w*|dosya\w*|pdf\w*|bul|ara|getir|goster)$/.test(f)) {
    if (hassasMi(n)) return { eylem: 'reddet', metin: n };
    return { eylem: 'kaydet', tur: 'not', anahtar: null, deger: String(metin).trim().replace(/[.!]+$/, '') };
  }
  // Zincir ilişki: "Elif kardeşimin eşi", "Murat eşimin abisi"
  if ((m = f.match(new RegExp(`^([a-z]{2,20}(?: [a-z]{2,20})?) ((?:${ILISKI_KALIP})(?:in|nin|un|nun) [a-z]{2,20})$`)))) {
    return { eylem: 'kaydet', tur: 'etiket', anahtar: baslik(orijinal(n, f, m[1])), deger: orijinal(n, f, m[2]) };
  }
  // "eşim kim", "eşimin adı ne", "patronum kim"
  if ((m = f.match(new RegExp(`^(${ILISKI_KALIP}) kim(dir)?$`)))) return { eylem: 'sor', tur: 'iliski', anahtar: ILISKILER[m[1]] };

  // Etiket: "Gökmen müşterim", "Ahmet Yılmaz benim kiracım"
  if ((m = f.match(new RegExp(`^([a-z ]{2,40}?) (?:benim )?(${ETIKET_KALIP})(?:dir|dur|tir|tur)?$`)))) {
    return { eylem: 'kaydet', tur: 'etiket', anahtar: baslik(orijinal(n, f, m[1])), deger: ETIKETLER[m[2]] };
  }
  // "Gökmen kim", "Gökmen müşterim mi"
  if ((m = f.match(/^([a-z]{2,20}(?: [a-z]{2,20})?) kim(dir)?$/))) return { eylem: 'sor', tur: 'kisi', anahtar: baslik(orijinal(n, f, m[1])) };

  // Tercih: "bana Big Boss de", "bana Gökhan Bey diye hitap et"
  if (/(?:hatırla|unutma|kaydet)$/i.test(ham) && hassasMi(ham)) return { eylem: 'reddet', metin: ham };
  if ((m = ham.match(/^bana\s+(.{2,30}?)\s+(?:de|diye hitap et|diye seslen)$/i))) return { eylem: 'kaydet', tur: 'tercih', anahtar: 'hitap', deger: m[1].trim() };

  return null;
}

/** "eşim" -> {sen:"eşin", tamlayan:"eşinin"}; "patronum" -> "patronun"/"patronunun" (ünlü uyumu) */
export function iyelik(anahtar) {
  const sen = anahtar.replace(/m$/, 'n');
  const unlu = [...sen].reverse().find((c) => 'aeıioöuü'.includes(c)) || 'e';
  const ek = { a: 'ın', ı: 'ın', e: 'in', i: 'in', o: 'un', u: 'un', ö: 'ün', ü: 'ün' }[unlu];
  return { sen, tamlayan: sen + ek };
}

/** Katlanmış metindeki parçanın orijinal (Türkçe harfli) karşılığı — katla uzunluğu korur */
function orijinal(n, f, parca) {
  const i = f.indexOf(parca);
  return i >= 0 ? n.slice(i, i + parca.length) : parca;
}

/**
 * @param {{depo?: {oku:()=>string|null, yaz:(s:string)=>void}, saat?: ()=>number, yerler?: object}} o
 */
export function kisiselHafizaOlustur({ depo = bellekDeposu(), saat = () => Date.now(), yerler = null } = {}) {
  const oku = () => { try { const v = JSON.parse(depo.oku() || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
  const yaz = (l) => depo.yaz(JSON.stringify(l));
  let bekleyenSilme = null;

  function kaydet(tur, anahtar, deger) {
    if (hassasMi(`${anahtar || ''} ${deger}`)) return { ok: false, sebep: 'hassas' };
    const l = oku();
    const ayni = l.findIndex((x) => x.tur === tur && anahtar && x.anahtar === anahtar);
    const kayit = { id: ayni >= 0 ? l[ayni].id : `h_${saat().toString(36)}${Math.random().toString(36).slice(2, 5)}`, tur, anahtar, deger, zaman: saat() };
    const onceki = ayni >= 0 ? l[ayni].deger : null;
    if (ayni >= 0) l[ayni] = kayit; else l.push(kayit);
    yaz(l);
    return { ok: true, kayit, onceki };
  }

  function sil(id) { const l = oku(); const y = l.filter((x) => x.id !== id); yaz(y); return y.length !== l.length; }
  function guncelle(id, deger) {
    if (hassasMi(deger)) return false;
    const l = oku(); const k = l.find((x) => x.id === id); if (!k) return false;
    k.deger = deger; k.zaman = saat(); yaz(l); return true;
  }

  /** Komutlardaki kişi sözünü çözer: "eşimi" -> "Ayşe" (hafızada yoksa null) */
  function kisiAdi(soz) {
    const a = iliskiCoz(soz);
    if (!a) return null;
    return oku().find((x) => x.tur === 'iliski' && x.anahtar === a)?.deger || null;
  }
  const etiketi = (ad) => oku().filter((x) => x.tur === 'etiket' && katla(x.anahtar) === katla(ad)).map((x) => x.deger);
  const hitap = () => oku().find((x) => x.tur === 'tercih' && x.anahtar === 'hitap')?.deger || null;

  function cumle(k) {
    if (k.tur === 'iliski') return `${baslik(iyelik(k.anahtar).sen)}: ${k.deger}`;
    if (k.tur === 'etiket') return `${k.anahtar}: ${k.deger}`;
    if (k.tur === 'tercih') return `Hitap: ${k.deger}`;
    return k.deger;
  }

  const y = (tur, konusma, ek = {}) => ({ tur, konusma, kaynak: 'hafiza', duygu: 'notr', ...ek });

  /** Ayrıştırılmış hafıza komutunu işler */
  function isle(c) {
    switch (c.eylem) {
      case 'reddet':
        return y('cevap', 'Şifre, kart, IBAN veya kimlik numarası gibi bilgileri güvenlik için hafızaya almıyorum.', { duygu: 'ciddi' });
      case 'kaydet': {
        const r = kaydet(c.tur, c.anahtar, c.deger);
        if (!r.ok) return isle({ eylem: 'reddet' });
        const neyi = c.tur === 'iliski' ? `${baslik(iyelik(c.anahtar).tamlayan)} adı ${c.deger}` : c.tur === 'etiket' ? `${c.anahtar} ${c.deger}` : c.tur === 'tercih' ? `sana "${c.deger}" diye hitap edeceğim` : `"${c.deger}"`;
        return y('cevap', `${r.onceki ? `Güncelledim (önceden ${r.onceki}): ` : 'Tamam, hatırlayacağım: '}${neyi}.`, { kayit: r.kayit, duygu: 'mutlu' });
      }
      case 'sor': {
        if (c.tur === 'iliski') {
          const k = oku().find((x) => x.tur === 'iliski' && x.anahtar === c.anahtar);
          return k ? y('cevap', `${baslik(iyelik(c.anahtar).sen)} ${k.deger}.`) : y('cevap', `${baslik(iyelik(c.anahtar).tamlayan)} adını bana söylemedin. Söylersen hatırlarım.`, { duygu: 'dusunceli' });
        }
        const et = etiketi(c.anahtar);
        const not = oku().filter((x) => x.tur === 'not' && katla(x.deger).includes(katla(c.anahtar)));
        const ilis = oku().filter((x) => x.tur === 'iliski' && katla(x.deger).split(' ')[0] === katla(c.anahtar).split(' ')[0]);
        const parca = [...ilis.map((x) => `${iyelik(x.anahtar).sen}`), ...et, ...not.map((x) => x.deger)];
        if (!parca.length) return null; // hafızada yoksa normal akışa (ör. rehber/arama) bırak
        return y('cevap', `${c.anahtar}: ${parca.join('; ')}.`);
      }
      case 'listele': {
        const l = oku();
        const yerSayisi = Object.keys(yerler?.hepsi?.() || {}).length;
        if (!l.length && !yerSayisi) return y('cevap', 'Hafızamda senin söylediğin bir bilgi yok. "Eşimin adı Ayşe" ya da "bunu hatırla: ..." diyebilirsin.');
        const sat = l.slice(-10).map(cumle);
        if (yerSayisi) sat.push(`${yerSayisi} kayıtlı adres (${Object.keys(yerler.hepsi()).join(', ')})`);
        return y('cevap', `Bildiklerim: ${sat.join('; ')}.${l.length > 10 ? ` Toplam ${l.length} kayıt; hepsini İzin Merkezi > Kişisel hafıza'da görebilirsin.` : ''}`, { kayitlar: l });
      }
      case 'unut': {
        const K = (s) => katla(normal(s || ''));   // büyük/küçük harf farkı olmadan ("Gökmen" = "gökmen")
        const h = K(c.metin);
        const a = iliskiCoz(c.metin);
        const l = oku();
        const silinecek = c.sadeceIliski ? l.filter((x) => x.tur === 'iliski' && x.anahtar === c.sadeceIliski && K(x.deger).split(' ')[0] === h.split(' ')[0])
          : c.sadeceEtiket ? l.filter((x) => x.tur === 'etiket' && K(x.anahtar) === h && x.deger === c.sadeceEtiket) : l.filter((x) => (a && x.tur === 'iliski' && x.anahtar === a)
          || K(x.anahtar) === h || K(x.deger).split(' ')[0] === h.split(' ')[0] || (h.length >= 4 && K(x.deger).includes(h)));
        const yerAnahtar = /^(ev|evim|ev adresim)$/.test(h) ? 'ev' : /^(is|isim|is adresim|ofis)$/.test(h) ? 'is' : null;
        if (yerAnahtar && yerler?.al(yerAnahtar)) { yerler.sil(yerAnahtar); return y('cevap', `${yerAnahtar === 'ev' ? 'Ev' : 'İş'} adresini sildim.`); }
        if (!silinecek.length) return y('cevap', `Hafızamda "${c.metin}" ile ilgili bir şey yok.`, { duygu: 'dusunceli' });
        yaz(l.filter((x) => !silinecek.includes(x)));
        return y('cevap', `Sildim: ${silinecek.map(cumle).join('; ')}.`, { silinen: silinecek.length });
      }
      case 'hepsini_sil': {
        bekleyenSilme = { onayId: `haf_${saat().toString(36)}`, ts: saat() };
        return y('onay_gerekli', 'Hafızadaki tüm bilgileri ve kayıtlı adresleri sileyim mi? Bu geri alınamaz.', { onayId: bekleyenSilme.onayId, duygu: 'ciddi' });
      }
      default: return null;
    }
  }

  function onayla(onayId, kabul) {
    const b = bekleyenSilme; bekleyenSilme = null;
    if (!b || b.onayId !== onayId) return y('hata', 'Onay bekleyen bir işlem yok.');
    if (kabul !== true) return y('sohbet', 'Tamam, hiçbir şeyi silmedim.');
    if (saat() - b.ts > 60_000) return y('hata', 'Onay süresi doldu, silmedim.');
    yaz([]);
    for (const k of Object.keys(yerler?.hepsi?.() || {})) yerler.sil(k);
    return y('cevap', 'Hafızayı tamamen sildim.');
  }

  return {
    ayristir: hafizaKomutuAyristir, isle, onayla, kisiAdi, etiketi, hitap,
    liste: oku, sil, guncelle, kaydet,
    bekleyenVar: () => !!bekleyenSilme, bekleyenId: () => bekleyenSilme?.onayId || null, iptalEt() { bekleyenSilme = null; },
    musteriler: () => oku().filter((x) => x.tur === 'etiket' && x.deger === 'müşteri').map((x) => x.anahtar),
  };
}
