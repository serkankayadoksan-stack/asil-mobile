// Aşil Mobile eğitim düzeneği: bir cümlenin sohbet ekranında GERÇEKTE hangi yeteneğe gittiğini bulur.
// chat.js → route() sırasını birebir izler (telefon uygulaması modunda):
//   1) motor 'önce' (kişisel hafıza, çoklu görev, derin arama, WhatsApp'ta bul, geri al)
//   2) sohbet yönlendiricisi: takma ad → hatırlatma/alarm → telefon komutu (köprü) → rehber → finans → hesap → nezaket
//   3) motor 'sonra' (takvim, SMS, YouTube, fener, ses, panel, zamanlayıcı, hava) — yalnız genel sohbete düşecekse
//   4) genel sohbet (bulut)
// Sahte rehber/uygulama listesiyle çalışır; gerçek cihaz testi DEĞİLDİR.
import fs from 'node:fs';
import vm from 'node:vm';

const kok = new URL('../../', import.meta.url).pathname;
const A = kok + 'app/src/main/assets/';

// ---- Telefonda kurulu sayılan uygulamalar (köprünün findApp'ı yerine)
export const UYGULAMALAR = ['instagram', 'whatsapp', 'youtube', 'youtube müzik', 'sahibinden', 'kamera', 'galeri', 'haritalar', 'harita', 'google haritalar',
  'spotify', 'chrome', 'gmail', 'telegram', 'ayarlar', 'hesap makinesi', 'saat', 'takvim', 'eon finans', 'facebook', 'twitter', 'x', 'tiktok',
  'netflix', 'trendyol', 'hepsiburada', 'getir', 'yemeksepeti', 'bitaksi', 'uber', 'notlar', 'dosyalar', 'mesajlar', 'telefon', 'rehber', 'emlakjet', 'hepsiemlak'];

function uygulamaVarMi(ham) {
  const t = String(ham || '').toLocaleLowerCase('tr-TR').replace(/['’].*$/, '').replace(/\s+(uygulamasını|uygulamayı|programını)$/, '').trim();
  const koklar = [t, t.replace(/(?:yı|yi|yu|yü|nı|ni|nu|nü)$/, ''), t.replace(/[ıiuü]$/, '')];
  return UYGULAMALAR.some((u) => koklar.includes(u) || t.startsWith(u + ' '));
}

// ---- Tarayıcı betiklerini (router, hatırlatma, köprü…) bu süreçte çalıştır
globalThis.window = globalThis;
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.addEventListener ??= () => {};
globalThis.document ??= { addEventListener() {}, getElementById: () => null };
globalThis.CustomEvent ??= class { constructor(n, o) { this.type = n; this.detail = o?.detail; } };
for (const f of ['site/assets/asil/privacy.js', 'www/asil-bridge.js', 'asil-app/tr-words.js', 'asil-app/quick.js', 'asil-app/reminders.js', 'asil-app/aliases.js', 'asil-app/router.js', 'asil-app/baglam.js', 'asil-app/listeler.js']) {
  vm.runInThisContext(fs.readFileSync(A + f, 'utf8'), { filename: f });
}
await import(A + 'asil-app/telefon/motor.mjs');
const { telefonKomutuAyristir } = await import(A + 'asil-app/telefon/telefon-ayristirici.mjs');
const { hafizaKomutuAyristir } = await import(A + 'asil-app/telefon/hafiza/kisisel-hafiza.mjs');
const { gorevleriBol } = await import(A + 'asil-app/telefon/gorev-bolucu.mjs');

export const SIMDI = new Date(2026, 10, 26, 11, 30); // 26 Kasım 2026 Perşembe 11:30
const R = globalThis.AsilRouter, M = globalThis.AsilMotor, PH = globalThis.AsilPhone;
const P = (t) => { try { return telefonKomutuAyristir(t, { simdi: SIMDI }); } catch { return null; } };

const KOPRU = { call: 'ara', whatsapp: 'whatsapp_mesaj', route: 'rota', music: 'muzik', openApp: 'uygulama_ac',
  callLog: 'cagri_gecmisi', callBack: 'geri_ara', addContact: 'rehber_ekle', shareContact: 'numara_paylas', readMessages: 'mesaj_oku', replyMessage: 'mesaj_cevap', markRead: 'okundu', shareLocation: 'konum_paylas', yerKaydet: 'yer_kaydet', epostaYaz: 'eposta_yaz', yerSil: 'yer_sil', yerler: 'yer_liste',
  gunOzeti: 'gun_ozeti', calRead: 'takvim_oku', calMove: 'takvim_tasi', calDelete: 'takvim_sil', alarmList: 'alarm_liste', alarmCancel: 'alarm_iptal',
  durum: 'cihaz_durum', parlaklik: 'parlaklik', dnd: 'rahatsiz_etme', medya: 'medya', kamera: 'kamera', kisayol: 'kisayol', fileAct: 'dosya_eylem' };
const TUR = { alias: 'takma_ad', contacts: 'rehber', 'fin-elsewhere': 'finans', quick: 'hesap', hello: 'nezaket', thanks: 'nezaket', bye: 'nezaket',
  cancel: 'nezaket', help: 'yardim', cloud: 'sohbet', private: 'ozel', fragment: 'yarim', toolong: 'uzun', empty: 'bos' };

function motorEtiketi(t) {
  if (hafizaKomutuAyristir(t)) return { etiket: 'hafiza' };
  const g = gorevleriBol(t, { telefonAyristir: (x) => P(x), simdi: SIMDI });
  if (g.length >= 2 && g.every((x) => x.tur !== 'bilinmiyor')) return { etiket: 'coklu', veri: g };
  const k = P(t);
  if (!k) return { etiket: 'sohbet' };
  if (k.tip === 'sistem') return { etiket: k.eylem === 'geri_al' ? 'geri_al' : 'sistem', veri: k };
  if (k.tip === 'hatirlatici') return { etiket: 'hatirlatma', veri: k };
  return { etiket: k.tip, veri: k };
}

/** @returns {{etiket:string, veri?:object, yol:string}} */
const LISTE = { not_ekle: 'not_ekle', not_oku: 'not_oku', not_ara: 'not_ara', not_sil: 'not_sil', not_temizle: 'not_sil', listeler: 'liste_oku', liste_olustur: 'liste_ekle',
  ekle: 'liste_ekle', oku: 'liste_oku', cikar: 'liste_cikar', tamam: 'liste_tamam', alinanlari_temizle: 'liste_temizle', temizle: 'liste_temizle', liste_sil: 'liste_temizle', gonder: 'liste_gonder' };
export function karar(metin) {
  // chat.js route(): listeler ve notlar önce ("X aldım" listede yoksa normal akış — burada listede var sayılır)
  const lc = globalThis.AsilListe?.parse(metin);
  if (lc) return { etiket: LISTE[lc.tur] || lc.tur, veri: lc, yol: 'liste' };
  const mu = M.ustlenir(metin);
  if (mu === 'once') return { ...motorEtiketi(metin), yol: 'motor-önce' };
  let skipPhone = false;
  for (;;) {
    const k = R.classify(metin, { skipPhone, now: SIMDI });
    if (k.kind === 'phone') {
      if (k.cmd.action === 'openApp' && !uygulamaVarMi(k.cmd.app)) { skipPhone = true; continue; }   // prepare() null → normal akış
      return { etiket: KOPRU[k.cmd.action], veri: k.cmd, yol: 'köprü' };
    }
    if (k.kind === 'remind') {
      const r = k.rem;
      const e = r.kind === 'place' || r.place ? 'konum_hatirlat' : r.kind === 'routine' || r.kind === 'routine_off' ? 'rutin' : r.tekrar || r.tekrarSoz ? 'hatirlatma_tekrar' : r.kind === 'list' ? 'hatirlatma_liste' : r.kind === 'cancel' ? 'hatirlatma_iptal' : r.kind === 'move' ? 'hatirlatma_ertele' : r.alarm || r.kind === 'alarm' ? 'alarm' : 'hatirlatma';
      return { etiket: e, veri: r, yol: 'hatırlatma' };
    }
    if (mu === 'sonra' && ['cloud', 'private', 'fragment', 'toolong'].includes(k.kind)) return { ...motorEtiketi(metin), yol: 'motor-sonra' };
    return { etiket: TUR[k.kind] || k.kind, veri: k, yol: 'yönlendirici' };
  }
}

// Eş anlamlı etiketler: kullanıcı açısından aynı yetenek
export const ESDEGER = {};
export function uyar(beklenen, bulunan) {
  if (beklenen === bulunan) return true;
  return (ESDEGER[beklenen] || []).includes(bulunan);
}

export { PH };
