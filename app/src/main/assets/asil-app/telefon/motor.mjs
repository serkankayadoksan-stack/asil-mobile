// Aşil Mobile motoru bu sohbet ekranına bağlanır: kişisel hafıza, derin arama, çoklu görev planı, takvim, SMS,
// YouTube, fener, ses seviyesi, Wi-Fi/Bluetooth paneli, zamanlayıcı, hava, işlem geçmişi / geri al, Yetenek Yöneticisi ve İzin Merkezi.
// Arama, WhatsApp mesajı, hatırlatma, alarm, uygulama/müzik/rota ve Eon Finans işleri sohbet ekranının kendi akışında kalır (chat.js).
// Rehber, mesajlar, bildirim arşivi ve hafıza telefondan çıkmaz; bu motorun hiçbir işi yapay zekâya gitmez.
import { koprusuEklentisi } from './eklenti-koprusu.mjs';
import { telefonAsistaniOlustur } from './telefon-asistani.mjs';
import { asilYonlendirici } from './asil-yonlendirici.mjs';
import { gorevleriBol } from './gorev-bolucu.mjs';
import { islemGecmisiOlustur, kayitliYerlerOlustur, yerelDepo } from './islem-gecmisi.mjs';
import { yetenekleriHesapla, DURUM_ADI } from './yetenek-yoneticisi.mjs';
import { kisiselHafizaOlustur } from './hafiza/kisisel-hafiza.mjs';

const eklenti = koprusuEklentisi();
const yerel = !eklenti.web;

// ---------------- Cihaz durumu ve yetenekler ----------------
let durumOnbellek = null; let durumZamani = 0;
async function cihazDurumu(tazele = false) {
  if (!yerel) return { web: true };
  if (!tazele && durumOnbellek && Date.now() - durumZamani < 15000) return durumOnbellek;
  durumOnbellek = await eklenti.durum().catch(() => ({}));
  durumZamani = Date.now();
  return durumOnbellek;
}
const ekBilgi = () => ({ finansBagli: false, crmBagli: false, sesHazir: true, apkSurumu: true, whatsappOtomatik: false, surekliKonusma: true });
// Bu ekranın kendi sistemiyle çalışan ya da bu sürümde olmayan özellikler İzin Merkezi listesinde gösterilmez
const GIZLI = new Set(['ses_motoru', 'surekli_konusma', 'voice_interaction', 'whatsapp_otomatik', 'hey_asil']);
async function yetenekler(tazele) { return yetenekleriHesapla(await cihazDurumu(tazele), ekBilgi()); }

// ---------------- Motorlar ----------------
const gecmis = islemGecmisiOlustur({
  depo: yerelDepo('asil_islem_gecmisi'),
  geriAlicilar: {
    hatirlaticiIptal: (v) => eklenti.hatirlaticiIptal(v),
    takvimSil: (v) => eklenti.takvimSil(v),
    finansGeriAl: () => false,
  },
});
const yerler = kayitliYerlerOlustur(yerelDepo('asil_kayitli_yerler'));
const hafiza = kisiselHafizaOlustur({ depo: yerelDepo('asil_kisisel_hafiza'), yerler });
const telefon = telefonAsistaniOlustur({
  eklenti, gecmis, hafiza, yerler,
  yetenekler: () => yetenekler(false),
  derinAramaEk: { crmBagli: false },
  konumAl: () => new Promise((coz, red) => (navigator.geolocation
    ? navigator.geolocation.getCurrentPosition((p) => coz({ enlem: p.coords.latitude, boylam: p.coords.longitude }), red, { timeout: 8000, maximumAge: 600000 })
    : red(new Error('konum yok')))),
  ayarlar: { whatsappOtomatikGonder: false },
});

// Finans parçaları (çoklu görev planı içinde): Aşil Mobile kayıt yapmaz; chat.js → AsilFinansKoprusu Eon Finans'a yönlendirir
const finans = {
  async isle(metin) {
    const F = globalThis.AsilFinansKoprusu;
    if (!F) return { tur: 'hata', konusma: 'Finans bağlantısı hazır değil.' };
    return F.isle(metin);
  },
  async onayla(_id, kabul) { return finans.isle(kabul ? 'evet' : 'vazgeç'); },
  iptalEt() { globalThis.AsilFinansKoprusu?.iptalEt?.(); },
};
const asil = asilYonlendirici({ telefon, finans, hafiza });

// Motorun üstlendiği tek görev türleri (sohbet ekranının kendi karşılığı olmayanlar)
const MOTOR_TURLERI = new Set(['derin_arama', 'whatsapp_bul', 'whatsapp_ac', 'takvim_ekle', 'sms', 'youtube', 'fener', 'ses_seviyesi', 'ayar_paneli', 'zamanlayici', 'hava']);

function tip(metin) {
  try { return telefon.ayristir(metin) || null; } catch { return null; }
}

/** Bu cümle motorun işi mi? 'once' = sohbet yönlendiricisinden önce, 'sonra' = yalnız genel sohbete düşecekse */
function ustlenir(metin) {
  if (bekliyor()) return 'once';
  // Çağrı geçmişi, geri arama, rehbere ekleme, numara paylaşma: sohbet ekranının köprüsü yapar (rehber seçimi ve onayla)
  try { const kc = globalThis.AsilPhone?.parseCommand?.(metin); if (kc && ['callLog', 'callBack', 'addContact', 'shareContact', 'readMessages', 'replyMessage', 'markRead', 'shareLocation', 'gunOzeti', 'calRead', 'calMove', 'calDelete', 'alarmList', 'alarmCancel', 'durum', 'parlaklik', 'dnd', 'medya', 'kamera', 'kisayol', 'fileAct', 'yerKaydet', 'yerSil', 'yerler', 'epostaYaz'].includes(kc.action)) return null; } catch { /* yok */ }
  try { if (hafiza.ayristir(metin)) return 'once'; } catch { /* yok */ }
  const g = (() => { try { return gorevleriBol(metin, { telefonAyristir: telefon.ayristir, simdi: new Date() }); } catch { return []; } })();
  if (g.length >= 2 && g.every((x) => x.tur !== 'bilinmiyor')) return 'once';
  const k = tip(metin);
  if (!k) return null;
  if (k.tip === 'derin_arama') {
    const ks = k.arama?.kaynaklar || [];
    if (ks.length === 1 && ks[0] === 'rehber' && !k.arama?.sorgu) return null;   // "Ahmet'in numarası ne": sohbet ekranının rehber kartı
    return 'once';
  }
  if (k.tip === 'whatsapp_bul') return 'once';
  if (k.tip === 'sistem' && k.eylem === 'geri_al') return 'once';
  if (MOTOR_TURLERI.has(k.tip)) return 'sonra';
  return null;
}
function bekliyor() { return asil.planVar() || telefon.bekleyenVar() || hafiza.bekleyenVar(); }

// ---------------- İzin Merkezi (Ayarlar sayfasında) ----------------
const GRUPLAR = { ses: 'Ses ve asistan', telefon: 'Telefon kontrolü', uygulama: 'Uygulama işlemleri', arama: 'Arama ve hafıza', sistem: 'Sistem' };
const RENK = { aktif: '#2f6b4c', izin_gerekiyor: '#a84a22', entegrasyon_gerekiyor: '#6b5b95', cihaz_desteklemiyor: '#8a8a8a', android_kisitliyor: '#8a8a8a', gelistirme_asamasinda: '#4a6fa5' };
const TUR_ADI = { iliski: 'Kişi', etiket: 'Etiket', not: 'Not', tercih: 'Tercih' };

function bildir(t) { globalThis.AsilChat?.toast?.(t); }

async function yetenekEylemi(y, yeniden) {
  if (!yerel || !y?.eylem) return;
  try {
    if (y.eylem.tur === 'izin') await eklenti.izinIste({ izinler: [].concat(y.eylem.deger) });
    else if (y.eylem.deger === 'klasor_ekle') { await eklenti.klasorEkle(); bildir('Klasör eklendi; sonraki aramada taranacak'); }
    else await eklenti.ayarAc({ tur: y.eylem.deger });
  } catch (e) { if (e?.code !== 'iptal') bildir(e?.message || 'İşlem yapılamadı'); }
  if (yeniden) setTimeout(yeniden, 900);
}

/** İzin Merkezi + derin arama dizini + kişisel hafıza + işlem geçmişi, verilen kutuya çizilir. */
async function izinMerkeziCiz(kok, { tazele = false, hedef } = {}) {
  if (!kok) return;
  const yeniden = () => izinMerkeziCiz(kok, { tazele: true });
  const d = await cihazDurumu(tazele);
  const liste = (await yetenekler(false)).filter((y) => !GIZLI.has(y.id));
  kok.textContent = '';
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
  const baslik = (t, id) => { const h = el('div', 'sgroup', t); if (id) h.id = id; kok.appendChild(h); return h; };
  const satir = (ad, alt, ...sag) => {
    const s = el('div', 'srow'); const l = el('div', 'l', ad);
    if (alt) l.appendChild(el('small', null, alt));
    s.appendChild(l); sag.filter(Boolean).forEach((x) => s.appendChild(x)); kok.appendChild(s); return s;
  };
  const dugme = (yazi, fn, cls) => { const b = el('button', `sbtn${cls ? ` ${cls}` : ''}`, yazi); b.onclick = fn; return b; };

  // Derin arama
  baslik('Derin arama (yalnızca bu telefonda)');
  if (!yerel) satir('Derin arama', 'Yalnızca Android uygulamasında çalışır.');
  else {
    const dz = d.dizin || {};
    const adet = Object.values(dz.kaynaklar || {}).reduce((a, b) => a + Number(b || 0), 0);
    satir('Arama dizini', `${adet} kayıt. ${dz.sonDizin ? `Son güncelleme: ${new Date(dz.sonDizin).toLocaleString('tr-TR')}` : 'Henüz dizinlenmedi.'}`,
      dugme('Güncelle', async (e) => { e.target.disabled = true; e.target.textContent = 'Dizinleniyor…'; try { await eklenti.dizinle(); bildir('Dizin güncellendi'); } catch (x) { bildir(x?.message || 'Dizinlenemedi'); } yeniden(); }));
    satir('WhatsApp bildirim arşivi', d.bildirimErisimi ? 'Açık: gelen WhatsApp mesajları telefonda arşivlenir ve aranır.' : 'Kapalı. Açarsan bundan sonra gelen WhatsApp mesajları telefonda arşivlenir.',
      d.bildirimErisimi ? null : dugme('Aç', () => yetenekEylemi({ eylem: { tur: 'ayar', deger: 'bildirim_erisimi' } }, yeniden)));
    satir('WhatsApp sohbeti içe aktar', 'Eski geçmiş için: WhatsApp sohbet › ⋮ › Diğer › Sohbeti dışa aktar ile kaydettiğin .txt/.zip dosyasını seç.',
      dugme('Dosya seç', async () => { try { const r = await eklenti.whatsappSohbetIceAktar(); bildir(`${r.eklenen || 0} mesaj içe aktarıldı${r.kisi ? ` (${r.kisi})` : ''}`); } catch (x) { if (x?.code !== 'iptal') bildir(x?.message || 'İçe aktarılamadı'); } yeniden(); }));
    satir('Aranacak klasör', `Seçili klasör: ${dz.klasorSayisi || 0}. Örn. İndirilenler veya WhatsApp Documents.`,
      dugme('Klasör seç', () => yetenekEylemi({ eylem: { tur: 'ayar', deger: 'klasor_ekle' } }, yeniden)));
    satir('Dizini sil', 'Aşil\'in arama dizinini siler; mesajlarına ve dosyalarına dokunmaz.',
      dugme('Sil', async () => { if (!confirm('Arama dizini silinsin mi?')) return; await eklenti.dizinSil().catch(() => {}); bildir('Dizin silindi'); yeniden(); }, 'danger'));
  }

  // Yetenekler
  let grup = null;
  for (const y of liste) {
    if (y.grup !== grup) { grup = y.grup; baslik(GRUPLAR[grup] || grup); }
    const etiket = el('span', 'ydurum', DURUM_ADI[y.durum]); etiket.style.color = RENK[y.durum] || '';
    const sag = el('div', 'ysag'); sag.appendChild(etiket);
    if (y.eylem && (y.durum !== 'aktif' || y.uyari)) sag.appendChild(dugme(y.eylem.tur === 'izin' ? 'İzin ver' : y.durum === 'aktif' ? 'Düzelt' : 'Ayarı aç', () => yetenekEylemi(y, yeniden)));
    satir(y.ad, [y.aciklama, y.uyari].filter(Boolean).join(' '), sag);
  }

  // Kişisel hafıza
  baslik('Kayıtlı bilgiler (yalnızca bu telefonda)', 'kisiselHafizaBaslik');
  const hl = hafiza.liste(); const yl = yerler.hepsi();
  const takma = (() => { try { return JSON.parse(localStorage.getItem('asil.aliases') || '{}') || {}; } catch { return {}; } })();
  if (!hl.length && !Object.keys(yl).length && !Object.keys(takma).length) satir('Henüz kayıt yok', 'Örnek: "Eşimin adı Ayşe", "Gökmen müşterim", "Bunu hatırla: Perlantis toplantısı salı", "Bana patron de".');
  for (const k of hl) {
    satir(k.tur === 'not' ? k.deger : `${k.anahtar}: ${k.deger}`, `${TUR_ADI[k.tur] || k.tur} · ${new Date(k.zaman).toLocaleDateString('tr-TR')}`,
      dugme('Düzenle', () => { const v = prompt('Yeni değer', k.deger); if (v != null && v.trim()) { if (!hafiza.guncelle(k.id, v.trim())) bildir('Bu bilgi güvenlik nedeniyle kaydedilemez'); yeniden(); } }),
      dugme('Sil', () => { hafiza.sil(k.id); yeniden(); }, 'danger'));
  }
  for (const [a, ad] of Object.entries(takma)) {
    satir(`"${a}" → ${ad}`, 'Rehber takma adı',
      dugme('Sil', () => { const t = { ...takma }; delete t[a]; try { localStorage.setItem('asil.aliases', JSON.stringify(t)); } catch { /* yok */ } yeniden(); }, 'danger'));
  }
  for (const [a, adres] of Object.entries(yl)) satir(`${a === 'ev' ? 'Ev' : a === 'is' ? 'İş' : a} adresi: ${adres}`, 'Kayıtlı yer', dugme('Sil', () => { yerler.sil(a); yeniden(); }, 'danger'));
  if (hl.length || Object.keys(yl).length) {
    satir('Tümünü sil', 'Hafıza ve kayıtlı yerler silinir; geri alınamaz.', dugme('Sil', () => {
      if (!confirm('Hafızadaki her şey silinsin mi?')) return;
      for (const k of hafiza.liste()) hafiza.sil(k.id); for (const a of Object.keys(yerler.hepsi())) yerler.sil(a); yeniden();
    }, 'danger'));
  }

  // İşlem geçmişi
  baslik('İşlem geçmişi');
  const g = gecmis.liste().slice(0, 15);
  if (!g.length) satir('Henüz işlem yok');
  for (const k of g) {
    const zaman = new Date(k.zaman).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    satir(k.ozet, zaman, k.geriAl && !k.geriAlindi
      ? dugme('Geri al', async () => { const r = await gecmis.geriAl(k.id); bildir(r.ok ? 'Geri alındı' : 'Geri alınamadı'); yeniden(); })
      : (k.geriAlindi ? el('small', 'ydurum', 'Geri alındı') : null));
  }
  if (hedef === 'hafiza') document.getElementById('kisiselHafizaBaslik')?.scrollIntoView({ block: 'start' });
}

globalThis.AsilMotor = {
  yerel,
  ustlenir,
  bekliyor,
  isle: (metin) => asil.isle(metin),
  /** Telefon komutunu yalnız çözer (bağlam öğrenmek için; hiçbir şey yapmaz) */
  ayristir: (metin) => tip(metin),
  onayla: (id, kabul) => asil.onayla(id, kabul),
  iptalEt() { asil.planIptal(); telefon.iptalEt(); hafiza.iptalEt?.(); },
  /** "eşim", "annem" gibi ilişki sözcüğünü hafızadaki ada çevirir (yoksa null) */
  hafizaKisi: (soz) => { try { return hafiza.kisiAdi(soz) || null; } catch { return null; } },
  hitap: () => { try { return hafiza.hitap(); } catch { return null; } },
  izinMerkeziCiz,
  yetenekEylemi,
  durum: cihazDurumu,
};
globalThis.dispatchEvent?.(new CustomEvent('asil:motor-hazir'));
