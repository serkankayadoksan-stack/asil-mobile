// Aşil Mobile uygulama kabuğu: telefon asistanı + çoklu görev planı + finans niyet motoru +
// Yetenek Yöneticisi / İzin Merkezi + işlem geçmişi + (isteğe bağlı) Supertonic erkek sesi.
// Eon Finans kaynak kodu geldiğinde bu dosya onun ana ekranına "Aşil paneli" olarak bağlanacak.

import { AYAR } from './asil-ayar.mjs';
import { eklentiAl } from './asil-telefon/eklenti.mjs';
import { telefonAsistaniOlustur } from './asil-telefon/telefon-asistani.mjs';
import { asilYonlendirici } from './asil-telefon/asil-yonlendirici.mjs';
import { islemGecmisiOlustur, kayitliYerlerOlustur, yerelDepo } from './asil-telefon/islem-gecmisi.mjs';
import { yetenekleriHesapla, DURUM_ADI } from './asil-telefon/yetenek-yoneticisi.mjs';
import { kisiselHafizaOlustur } from './asil-telefon/hafiza/kisisel-hafiza.mjs';
import { surekliKonusmaOlustur } from './asil-telefon/konusma/surekli-konusma.mjs';
import { niyetMotoruOlustur } from './asil/niyet/src/intent-engine.mjs';
import { modelIstemcisi } from './asil/niyet/src/model-client.mjs';

const $ = (id) => document.getElementById(id);
const eklenti = eklentiAl();
const yerel = !eklenti.web;
const ayarAl = (k, v) => { try { const x = localStorage.getItem(`asil_${k}`); return x == null ? v : JSON.parse(x); } catch { return v; } };
const ayarYaz = (k, v) => { try { localStorage.setItem(`asil_${k}`, JSON.stringify(v)); } catch { /* yok */ } };

// ---------------- Finans (Eon Finans bağlanınca gerçek veri motoru verilir) ----------------
// window.EonFinans = { sorguCalistir, hedefBul, islemUygula, hassasTerimler, geriAl? } — Eon Finans kodu sağlayacak.
const EF = globalThis.EonFinans;
function finansMotoru() {
  if (!EF?.sorguCalistir) return null;
  return niyetMotoruOlustur({
    model: AYAR.apiTabani ? modelIstemcisi({ endpoint: `${AYAR.apiTabani}/api/intent`, basliklar: async () => { const t = await AYAR.oturumToken(); return t ? { Authorization: `Bearer ${t}` } : {}; }, credentials: 'omit' }) : undefined,
    sorguCalistir: EF.sorguCalistir, hedefBul: EF.hedefBul, islemUygula: EF.islemUygula, hassasTerimler: EF.hassasTerimler,
  });
}

// ---------------- Yetenekler ----------------
let ses = null;
let durumOnbellek = null; let durumZamani = 0;
async function cihazDurumu(tazele = false) {
  if (!yerel) return { web: true };
  if (!tazele && durumOnbellek && Date.now() - durumZamani < 15000) return durumOnbellek;
  durumOnbellek = await eklenti.durum().catch(() => ({}));
  durumZamani = Date.now();
  return durumOnbellek;
}
const ekBilgi = () => ({ finansBagli: !!EF?.sorguCalistir, crmBagli: !!globalThis.EonCRM, sesHazir: ses?.durum === 'hazir' || ses?.durum === 'konusuyor', apkSurumu: AYAR.apkSurumu !== false, whatsappOtomatik: ayarAl('wa_otomatik', false), surekliKonusma: ayarAl('surekli', false) });
async function yetenekler(tazele) { return yetenekleriHesapla(await cihazDurumu(tazele), ekBilgi()); }

// ---------------- Motorlar ----------------
const gecmis = islemGecmisiOlustur({
  depo: yerelDepo('asil_islem_gecmisi'),
  geriAlicilar: {
    hatirlaticiIptal: (v) => eklenti.hatirlaticiIptal(v),
    takvimSil: (v) => eklenti.takvimSil(v),
    finansGeriAl: (v) => EF?.geriAl ? EF.geriAl(v) : false,
  },
});
const yerler = kayitliYerlerOlustur(yerelDepo('asil_kayitli_yerler'));
// Kişisel hafıza: uygulamanın özel deposunda (WebView localStorage), cihazdan çıkmaz
const hafiza = kisiselHafizaOlustur({ depo: yerelDepo('asil_kisisel_hafiza'), yerler });
const surekli = surekliKonusmaOlustur({ acik: () => ayarAl('surekli', false) });
const telefon = telefonAsistaniOlustur({
  eklenti,
  gecmis,
  hafiza,
  yerler,
  yetenekler: () => yetenekler(false),
  derinAramaEk: { get crmBagli() { return !!globalThis.EonCRM; } },
  konumAl: () => new Promise((coz, red) => navigator.geolocation
    ? navigator.geolocation.getCurrentPosition((p) => coz({ enlem: p.coords.latitude, boylam: p.coords.longitude }), red, { timeout: 8000, maximumAge: 600000 })
    : red(new Error('konum yok'))),
  ayarlar: { whatsappOtomatikGonder: ayarAl('wa_otomatik', false) },
});
const asil = asilYonlendirici({ telefon, finans: finansMotoru(), hafiza });

// ---------------- Ses (isteğe bağlı Supertonic) ----------------
async function sesHazirla() {
  const [{ AsilSesMotoru }, { supertonicAdaptoru }] = await Promise.all([
    import('./asil/ses/src/asil-ses-motoru.mjs'), import('./asil/ses/src/adapters/supertonic-adapter.mjs')]);
  ses = new AsilSesMotoru({ adaptor: supertonicAdaptoru(AYAR.ses), yedekSpeechSynthesis: false });
  ses.on('agiz', (a) => { $('agiz').style.height = `${5 + a.aciklik * 22}px`; $('agiz').style.width = `${a.sekil === 'yuvarlak' ? 22 : a.sekil === 'dar' ? 38 : 34}px`; });
  ses.on('bitti', () => { $('agiz').style.height = '5px'; });
  ses.on('durduruldu', () => { $('agiz').style.height = '5px'; });
  ses.on('yukleniyor', (p) => durum(p.oran != null ? `Aşil'in sesi indiriliyor: %${Math.round(p.oran * 100)}` : 'Aşil\'in sesi hazırlanıyor…'));
  ses.on('hata', ({ hata }) => durum(`Ses kullanılamıyor (${hata?.kod || 'hata'}). Yazılı devam ediyorum.`));
  await ses.kilitAc();
  await ses.hazirla();
  ayarYaz('ses', true);
  durum('Aşil\'in sesi hazır.');
}
async function konus(metin, duygu) {
  if (metin && (ses?.durum === 'hazir' || ses?.durum === 'konusuyor')) await ses.konus(metin, { duygu });
}

// ---------------- Sohbet arayüzü ----------------
function durum(t) { $('durum').textContent = t; }
function balon(kim, metin) {
  const d = document.createElement('div');
  d.className = `balon ${kim}`;
  d.textContent = metin;
  $('akis').appendChild(d);
  $('akis').scrollTop = $('akis').scrollHeight;
  return d;
}

let mesgul = false; let oturumAcik = false;
async function yanitGoster(y, { sesli = false } = {}) {
  const metinYanit = y?.konusma || (y?.devret ? 'Bunu şimdilik yanıtlayamıyorum.' : 'Bunu anlayamadım.');
  const b = balon('asil', metinYanit);
  if (y?.tur === 'uygulama_ici') document.dispatchEvent(new CustomEvent('asil:ekran', { detail: { ekran: y.ekran } }));
  if (y?.yetenek?.eylem) eylemDugmesi(b, y.yetenek);
  if (y?.onayId && (y.tur === 'onay_gerekli' || y.tur === 'plan_onay')) onayDugmeleri(b, y.onayId);
  await konus(metinYanit, y?.duygu);
  const adim = surekli.sonrakiAdim(y, { sesli });
  if (adim === 'bekle') { if (y?.tur === 'sistem' && y.eylem === 'sonlandir') oturumAcik = false; return; }
  await sesliDinle({ devam: adim === 'dinle_cevap', surekliTur: adim === 'dinle' });
}

async function cevapla(metin, ops) {
  if (!metin?.trim()) return;
  balon('ben', metin);
  $('yuz').classList.add('dusunuyor');
  let y;
  try { y = await asil.isle(metin); } catch (e) { y = { tur: 'hata', konusma: 'Bir sorun oluştu, tekrar dener misin?' }; }
  $('yuz').classList.remove('dusunuyor');
  await yanitGoster(y, ops);
}

function onayDugmeleri(b, onayId) {
  const k = document.createElement('div'); k.className = 'onay';
  const evet = document.createElement('button'); evet.className = 'evet'; evet.textContent = 'Evet';
  const hayir = document.createElement('button'); hayir.className = 'hayir'; hayir.textContent = 'Hayır';
  const kapat = () => { evet.disabled = true; hayir.disabled = true; };
  evet.onclick = async () => { kapat(); await yanitGoster(await asil.onayla(onayId, true)); };
  hayir.onclick = async () => { kapat(); await yanitGoster(await asil.onayla(onayId, false)); };
  k.append(evet, hayir); b.appendChild(k);
}

function eylemDugmesi(b, yetenek) {
  const k = document.createElement('div'); k.className = 'onay';
  const d = document.createElement('button'); d.className = 'evet'; d.textContent = yetenek.eylem.tur === 'izin' ? 'İzin ver' : 'Ayarı aç';
  d.onclick = async () => { await yetenekEylemi(yetenek); };
  k.append(d); b.appendChild(k);
}

async function sesliDinle({ devam = false, surekliTur = false } = {}) {
  if (!yerel) { durum('Sesli komut yalnızca Android uygulamasında çalışır. Yazabilirsin.'); return; }
  if (mesgul) return;
  mesgul = true; oturumAcik = true; $('mikrofon').disabled = true; $('yuz').classList.add('dinliyor');
  ses?.durdur();
  durum(devam ? 'Dinliyorum (cevabın)…' : surekliTur ? 'Dinliyorum… ("tamam bu kadar" diyerek bitirebilirsin)' : 'Dinliyorum…');
  let metin = null; let hata = null;
  try { metin = (await eklenti.komutDinle({ dil: 'tr-TR' })).metin; } catch (e) { hata = e?.code || 'hata'; if (!surekli.aktif) durum(e?.message || 'Duyamadım.'); }
  mesgul = false; $('mikrofon').disabled = false; $('yuz').classList.remove('dinliyor');
  const k = surekli.dinlemeSonucu({ metin, hata });
  if (k.eylem === 'cevapla') { durum(''); await cevapla(metin, { sesli: true }); }
  else if (k.eylem === 'kapanis') { balon('ben', metin); await yanitGoster({ tur: 'sistem', eylem: 'sonlandir', konusma: k.konusma, duygu: 'mutlu' }); }
  else if (k.eylem === 'tekrar_dinle') { await sesliDinle({ surekliTur: true }); return; }
  else { oturumAcik = false; if (k.konusma) durum(k.konusma); }
  if (!mesgul) eklenti.dinlemeyeDevam?.().catch(() => {});
}

$('mikrofon').onclick = () => { ses?.durdur(); surekli.basla(); sesliDinle(); };
$('metin').addEventListener('keydown', (e) => { if (e.key === 'Enter') { const t = e.target.value; e.target.value = ''; cevapla(t); } });
eklenti.addListener?.('uyandi', async () => { const h = hafiza.hitap(); const s = h ? `Efendim ${h}?` : 'Efendim?'; durum(s); ses?.durdur(); await konus(s); surekli.basla(); sesliDinle(); });

// ---------------- İzin Merkezi ----------------
async function yetenekEylemi(y) {
  if (!yerel || !y.eylem) return;
  try {
    if (y.eylem.tur === 'izin') await eklenti.izinIste({ izinler: [].concat(y.eylem.deger) });
    else if (y.eylem.deger === 'klasor_ekle') { await eklenti.klasorEkle(); durum('Klasör eklendi; bir sonraki aramada taranacak.'); }
    else await eklenti.ayarAc({ tur: y.eylem.deger });
  } catch (e) { if (e?.code !== 'iptal') durum(e?.message || 'İşlem yapılamadı.'); }
  setTimeout(() => izinMerkeziCiz(true), 900);
}

const GRUPLAR = { ses: 'Ses ve asistan', telefon: 'Telefon kontrolü', uygulama: 'Uygulama işlemleri', arama: 'Arama ve hafıza', sistem: 'Sistem' };
const RENK = { aktif: '#2e7d4f', izin_gerekiyor: '#b5651d', entegrasyon_gerekiyor: '#6b5b95', cihaz_desteklemiyor: '#8a8a8a', android_kisitliyor: '#8a8a8a', gelistirme_asamasinda: '#4a6fa5' };

async function izinMerkeziCiz(tazele = false) {
  const d = await cihazDurumu(tazele);
  const liste = await yetenekler(false);
  const kok = $('izinListesi'); kok.textContent = '';
  const satir = (sol, sagEleman) => { const s = document.createElement('div'); s.className = 'satir'; s.append(sol, sagEleman); kok.appendChild(s); };
  const metin = (ad, alt) => { const x = document.createElement('div'); x.textContent = ad; if (alt) { const k = document.createElement('small'); k.textContent = alt; x.appendChild(k); } return x; };
  const dugme = (yazi, fn, tamam) => { const b = document.createElement('button'); b.textContent = yazi; if (tamam) b.className = 'tamam'; b.onclick = fn; return b; };
  const baslikEkle = (t) => { const h = document.createElement('h3'); h.textContent = t; h.style.cssText = 'font-size:.9rem;margin:16px 0 4px;opacity:.8'; kok.appendChild(h); };

  baslikEkle('Hızlı ayarlar');
  satir(metin('Hey Aşil', yerel ? 'Arka planda dinler; bildirim çubuğunda görünür, pil tüketir.' : 'Yalnızca Android uygulamasında.'),
    dugme(d.dinliyor ? 'Kapat' : 'Aç', async () => {
      if (!yerel) return;
      if (d.dinliyor) await eklenti.dinlemeDurdur();
      else { await eklenti.izinIste({ izinler: ['mikrofon', 'bildirim'] }); try { await eklenti.dinlemeBaslat({ ifadeler: AYAR.uyanmaIfadeleri }); } catch (e) { durum(e?.message || 'Başlatılamadı'); } }
      setTimeout(() => izinMerkeziCiz(true), 600);
    }, d.dinliyor));
  satir(metin('Aşil\'in sesi (Supertonic erkek sesi)', 'İlk kullanımda yaklaşık 400 MB indirir. Wi-Fi önerilir.'),
    dugme(ses?.durum === 'hazir' ? 'Hazır' : 'İndir', async () => { if (ses?.durum !== 'hazir') { try { await sesHazirla(); } catch { durum('Ses indirilemedi. Yazılı devam ediyorum.'); } izinMerkeziCiz(); } }, ses?.durum === 'hazir'));
  { const acik = ayarAl('surekli', false);
    satir(metin('Sürekli konuşma', 'Açıkken Aşil cevap verdikten sonra yeniden dinler; "tamam bu kadar" deyince veya iki kez sessiz kalınca kapanır.'),
      dugme(acik ? 'Açık' : 'Kapalı', () => { ayarYaz('surekli', !acik); izinMerkeziCiz(); }, acik)); }
  if (AYAR.apkSurumu !== false) {
    const acik = ayarAl('wa_otomatik', false);
    satir(metin('WhatsApp otomatik gönderim (yalnızca APK)', 'Varsayılan kapalı. Sesli onaydan sonra Gönder\'e basar; erişilebilirlik izni ister. Google Play sürümünde yoktur.'),
      dugme(acik ? 'Açık' : 'Kapalı', () => { ayarYaz('wa_otomatik', !acik); telefon.ayarlar.whatsappOtomatikGonder = !acik; izinMerkeziCiz(); }, acik));
  }

  if (yerel) {
    baslikEkle('Derin arama dizini');
    const dz = d.dizin || {};
    const adet = Object.values(dz.kaynaklar || {}).reduce((a, b) => a + Number(b || 0), 0);
    satir(metin('Dizin', `${adet} kayıt, yalnızca bu telefonda. ${dz.sonDizin ? `Son güncelleme: ${new Date(dz.sonDizin).toLocaleString('tr-TR')}` : 'Henüz dizinlenmedi.'}`),
      dugme('Şimdi güncelle', async () => { durum('Dizinleniyor…'); try { await eklenti.dizinle(); durum('Dizin güncellendi.'); } catch (e) { durum(e?.message || 'Dizinlenemedi.'); } izinMerkeziCiz(true); }));
    satir(metin('WhatsApp sohbeti içe aktar', 'WhatsApp\'ın eski geçmişine uygulamalar erişemez. Sohbet > ⋮ > Diğer > Sohbeti dışa aktar ile kaydettiğin .txt/.zip dosyasını seç.'),
      dugme('Dosya seç', async () => { try { const r = await eklenti.whatsappSohbetIceAktar(); durum(`${r.eklenen} mesaj içe aktarıldı${r.kisi ? ` (${r.kisi})` : ''}.`); } catch (e) { if (e?.code !== 'iptal') durum(e?.message || 'İçe aktarılamadı.'); } izinMerkeziCiz(true); }));
    satir(metin('Aranacak klasör ekle', `Seçili klasör: ${dz.klasorSayisi || 0}. Örn. İndirilenler veya WhatsApp Documents.`),
      dugme('Klasör seç', () => yetenekEylemi({ eylem: { tur: 'ayar', deger: 'klasor_ekle' } })));
    satir(metin('Dizini sil', 'Aşil\'in arama dizinini siler. Mesajlarına ve dosyalarına dokunmaz.'),
      dugme('Sil', async () => { if (!confirm('Arama dizini silinsin mi?')) return; await eklenti.dizinSil(); durum('Dizin silindi.'); izinMerkeziCiz(true); }));
  }

  let grup = null;
  for (const y of liste) {
    if (y.grup !== grup) { grup = y.grup; baslikEkle(GRUPLAR[grup] || grup); }
    const sol = metin(y.ad, [y.aciklama, y.uyari].filter(Boolean).join(' '));
    const etiket = document.createElement('span'); etiket.textContent = DURUM_ADI[y.durum];
    etiket.style.cssText = `font-size:.75rem;font-weight:700;color:${RENK[y.durum]};flex:none;text-align:right`;
    const sag = document.createElement('div'); sag.style.cssText = 'display:flex;flex-direction:column;gap:6px;align-items:flex-end';
    sag.appendChild(etiket);
    if (y.eylem && y.durum !== 'aktif') sag.appendChild(dugme(y.eylem.tur === 'izin' ? 'İzin ver' : 'Ayarı aç', () => yetenekEylemi(y)));
    else if (y.eylem && y.uyari) sag.appendChild(dugme(y.eylem.tur === 'izin' ? 'İzin ver' : 'Düzelt', () => yetenekEylemi(y)));
    satir(sol, sag);
  }

  baslikEkle('Kişisel hafıza (yalnızca bu telefonda)');
  const hl = hafiza.liste();
  const yl = yerler.hepsi();
  if (!hl.length && !Object.keys(yl).length) satir(metin('Hafıza boş', 'Örnek: "Eşimin adı Ayşe", "Gökmen müşterim", "Bunu hatırla: ..."'), document.createElement('span'));
  const TUR_ADI = { iliski: 'Kişi', etiket: 'Etiket', not: 'Not', tercih: 'Tercih' };
  for (const k of hl) {
    const sag = document.createElement('div'); sag.style.cssText = 'display:flex;gap:6px';
    sag.append(
      dugme('Düzenle', () => { const v = prompt('Yeni değer', k.deger); if (v != null && v.trim()) { if (!hafiza.guncelle(k.id, v.trim())) durum('Bu bilgi güvenlik nedeniyle kaydedilemez.'); izinMerkeziCiz(); } }),
      dugme('Sil', () => { hafiza.sil(k.id); izinMerkeziCiz(); }));
    satir(metin(k.tur === 'not' ? k.deger : `${k.anahtar}: ${k.deger}`, `${TUR_ADI[k.tur] || k.tur} · ${new Date(k.zaman).toLocaleDateString('tr-TR')}`), sag);
  }
  for (const [a, adres] of Object.entries(yl)) satir(metin(`${a === 'ev' ? 'Ev' : a === 'is' ? 'İş' : a} adresi: ${adres}`, 'Kayıtlı yer'), dugme('Sil', () => { yerler.sil(a); izinMerkeziCiz(); }));
  if (hl.length || Object.keys(yl).length) satir(metin('Tümünü sil', 'Geri alınamaz.'), dugme('Sil', () => { if (confirm('Hafızadaki her şey silinsin mi?')) { for (const k of hafiza.liste()) hafiza.sil(k.id); for (const a of Object.keys(yerler.hepsi())) yerler.sil(a); izinMerkeziCiz(); } }));

  baslikEkle('İşlem geçmişi');
  const g = gecmis.liste().slice(0, 15);
  if (!g.length) satir(metin('Henüz işlem yok'), document.createElement('span'));
  for (const k of g) {
    const zaman = new Date(k.zaman).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const sag = k.geriAl && !k.geriAlindi ? dugme('Geri al', async () => { const r = await gecmis.geriAl(k.id); durum(r.ok ? 'Geri alındı.' : 'Geri alınamadı.'); izinMerkeziCiz(); })
      : (() => { const s = document.createElement('small'); s.textContent = k.geriAlindi ? 'Geri alındı' : ''; return s; })();
    satir(metin(k.ozet, zaman), sag);
  }
}
$('ayarDugme').onclick = () => { $('ayarlar').classList.add('acik'); izinMerkeziCiz(true); };
$('ayarlar').onclick = (e) => { if (e.target.id === 'ayarlar') $('ayarlar').classList.remove('acik'); };

// ---------------- Açılış ----------------
(async () => {
  durum(yerel ? `Merhaba ${hafiza.hitap() || 'Big Boss'}. Konuşmak için mikrofona dokun.` : 'Tarayıcı modu: komutları yazabilirsin.');
  balon('asil', 'Hazırım. Örnek: "Yarın beni sekizde uyandır, dokuzda Serhat\'ı aramamı hatırlat", "Pazartesi saat 14.00\'e toplantı ekle", "YouTube\'u aç ve caz müziği bul", "Eve navigasyon başlat", "Geçen ay kimlerle fiyat konuştum?". İzinleri ⚙︎ İzin Merkezi\'nden yönetebilirsin.');
  if (ayarAl('ses', false)) sesHazirla().catch(() => {});
  void oturumAcik;
})();
