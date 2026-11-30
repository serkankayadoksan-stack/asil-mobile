// Aşil'in tek giriş noktası.
//  1) Çoklu görev: cümle birden fazla bağımsız göreve ayrılıyorsa plan sunulur, onaydan sonra sırayla çalışır.
//     Yüksek riskli alt görevler (arama, mesaj, finans kaydı) ayrıca kendi onayını ister.
//  2) Tek görev: önce telefon komutları (cihazda), değilse finans niyet motoru.
//  Bir tarafta yeni komut gelince diğer taraftaki bekleyen işlem iptal olur.

import { gorevleriBol } from './gorev-bolucu.mjs';
import { onaySinyali } from './telefon-ayristirici.mjs';
import { zamanEtiketi } from './tarih-saat.mjs';
import { baslik } from './metin.mjs';

const BEKLEYEN_TURLER = new Set(['onay_gerekli', 'netlestirme']);
const ilkBuyuk = (s) => (s ? s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1) : s);

function gorevOzeti(g, simdi) {
  if (g.tur === 'finans') return `Finans: "${g.metin}"`;
  const k = g.komut || {};
  const z = (t, s, d) => (s != null ? zamanEtiketi(t || zamanEtiketiTarih(s, d, simdi), s, d ?? 0, simdi) : '');
  switch (k.tip) {
    case 'alarm': return `${ilkBuyuk(z(k.tarih, k.saat, k.dakika)) || 'Alarm'} alarm`;
    case 'hatirlatici': return `${ilkBuyuk(z(k.tarih, k.saat, k.dakika))} "${ilkBuyuk(k.icerik || '')}" hatırlatıcısı`.trim();
    case 'takvim_ekle': return `Takvime "${ilkBuyuk(k.baslik)}"${k.saat != null ? ` (${z(k.tarih, k.saat, k.dakika)})` : ''}`;
    case 'ara': return `${baslik(k.kisi || k.numara || '')} aranacak`;
    case 'whatsapp_mesaj': return `${baslik(k.kisi || '')} kişisine WhatsApp mesajı`;
    case 'sms': return `${baslik(k.kisi || '')} kişisine SMS`;
    case 'muzik': return `Müzik: ${k.sorgu || 'rastgele'}`;
    case 'youtube': return `YouTube: ${k.sorgu || 'aç'}`;
    case 'rota': return `Navigasyon: ${k.hedef === '@ev' ? 'ev' : k.hedef === '@is' ? 'iş' : k.hedef}`;
    case 'zamanlayici': return `${Math.round(k.saniye / 60)} dakikalık zamanlayıcı`;
    default: return ilkBuyuk(g.metin);
  }
}
function zamanEtiketiTarih(saat, dakika, simdi) {
  const d = new Date(simdi.getFullYear(), simdi.getMonth(), simdi.getDate(), saat, dakika ?? 0);
  if (d <= simdi) d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * @param {{telefon:object, finans?:object, hafiza?:object, simdi?:()=>Date, saat?:()=>number}} o
 */
export function asilYonlendirici({ telefon, finans, hafiza = null, simdi = () => new Date(), saat = () => Date.now() }) {
  let plan = null; // {id, gorevler, i, sonuclar, durum:'onay'|'bekliyor', bekleyenKaynak}

  const finansYok = () => ({ tur: 'hata', konusma: 'Finans bölümü henüz bağlı değil.', kaynak: 'finans', hata: 'entegrasyon_gerekiyor' });

  async function gorevCalistir(g) {
    if (g.tur === 'telefon') return telefon.komutIsle(g.komut);
    if (g.tur === 'finans') {
      if (!finans) return finansYok();
      const r = await finans.isle(g.metin);
      return { ...r, kaynak: 'finans', finansKaynak: r.kaynak };
    }
    return { tur: 'hata', konusma: `"${g.metin}" kısmını anlayamadım, atladım.`, kaynak: 'plan' };
  }

  async function planIlerle(onceki = []) {
    const satirlar = [...onceki];
    while (plan && plan.i < plan.gorevler.length) {
      const g = plan.gorevler[plan.i];
      const r = await gorevCalistir(g);
      if (BEKLEYEN_TURLER.has(r.tur)) {
        plan.durum = 'bekliyor';
        plan.bekleyenKaynak = g.tur;
        const no = plan.i + 1;
        return { ...r, konusma: [...satirlar, `${no}. görev: ${r.konusma}`].join(' '), plan: planBilgisi(), kaynak: r.kaynak };
      }
      plan.sonuclar.push({ gorev: g, sonuc: r });
      satirlar.push(`${plan.i + 1}) ${r.konusma}`);
      plan.i++;
    }
    const ozet = { tur: 'plan_tamam', konusma: satirlar.join(' '), sonuclar: plan?.sonuclar || [], kaynak: 'plan' };
    plan = null;
    return ozet;
  }

  const planBilgisi = () => (plan ? { id: plan.id, toplam: plan.gorevler.length, sira: plan.i + 1 } : null);

  async function isle(metin) {
    // --- Plan onayı bekleniyor ---
    if (plan?.durum === 'onay') {
      const s = onaySinyali(metin);
      if (s.onay) { plan.durum = 'calisiyor'; return planIlerle(); }
      plan = null;
      if (s.red || s.iptal) return { tur: 'sohbet', konusma: 'Tamam, hiçbirini yapmadım.', kaynak: 'plan' };
    }
    // --- Plan bir alt görevin cevabını bekliyor ---
    if (plan?.durum === 'bekliyor') {
      const sistem = telefon.ayristir(metin);
      if (sistem?.tip === 'sistem' && sistem.eylem !== 'geri_al') { plan = null; telefon.iptalEt(); finans?.iptalEt?.(); return telefon.komutIsle(sistem); }
      const r = plan.bekleyenKaynak === 'finans' ? { ...(await finans.isle(metin)), kaynak: 'finans' } : await telefon.isle(metin);
      if (r && BEKLEYEN_TURLER.has(r.tur)) return { ...r, plan: planBilgisi() };
      if (!r) { plan = null; return null; }
      plan.sonuclar.push({ gorev: plan.gorevler[plan.i], sonuc: r });
      const satir = `${plan.i + 1}) ${r.konusma}`;
      plan.i++; plan.durum = 'calisiyor';
      return planIlerle([satir]);
    }

    // --- Hafıza silme onayı bekleniyor (sesli "evet") ---
    if (hafiza?.bekleyenVar()) {
      const s = onaySinyali(metin); const id = hafiza.bekleyenId();
      if (s.onay) return hafiza.onayla(id, true);
      hafiza.iptalEt();
      if (s.red || s.iptal) return hafiza.onayla(id, false);
    }

    // --- Telefon tarafında onay/seçim bekleniyorsa önce oraya ---
    if (telefon.bekleyenVar()) {
      const r = await telefon.isle(metin);
      if (r) { if (r.tur !== 'sohbet') finans?.iptalEt?.(); if (r.tur === 'sistem') finans?.iptalEt?.(); return r; }
    }

    // --- Kişisel hafıza (yalnızca kullanıcının kendi cümlesi; cihazda kalır) ---
    const hk = hafiza?.ayristir(metin);
    if (hk) {
      const r = hafiza.isle(hk);
      if (r) { telefon.iptalEt(); finans?.iptalEt?.(); return r; }
    }

    // --- Çoklu görev ---
    const gorevler = gorevleriBol(metin, { telefonAyristir: telefon.ayristir, simdi: simdi() });
    if (gorevler.length >= 2 && gorevler.every((g) => g.tur !== 'bilinmiyor')) {
      telefon.iptalEt(); finans?.iptalEt?.();
      plan = { id: `plan_${saat().toString(36)}`, gorevler, i: 0, sonuclar: [], durum: 'onay' };
      const liste = gorevler.map((g, i) => `${i + 1}) ${gorevOzeti(g, simdi())}`).join(', ');
      return { tur: 'plan_onay', konusma: `${gorevler.length} görev anladım: ${liste}. Başlayayım mı?`, onayId: plan.id, gorevler: gorevler.map((g) => ({ tur: g.tur, ozet: gorevOzeti(g, simdi()) })), kaynak: 'plan', duygu: 'dusunceli' };
    }

    // --- Tek görev ---
    const r = await telefon.isle(metin);
    if (r) {
      if (r.tur !== 'sohbet') finans?.iptalEt?.();
      return r;
    }
    if (!finans) return { tur: 'sohbet', konusma: 'Bunu anlayamadım. Finans bölümü henüz bağlı değil; telefon komutlarını kullanabilirsin.', kaynak: 'telefon' };
    telefon.iptalEt();
    const r2 = await finans.isle(metin);
    return { ...r2, kaynak: 'finans', finansKaynak: r2.kaynak };
  }

  async function onayla(onayId, kabul) {
    if (plan && onayId === plan.id && plan.durum === 'onay') {
      if (kabul !== true) { plan = null; return { tur: 'sohbet', konusma: 'Tamam, hiçbirini yapmadım.', kaynak: 'plan' }; }
      plan.durum = 'calisiyor';
      return planIlerle();
    }
    if (String(onayId).startsWith('haf_') && hafiza) return hafiza.onayla(onayId, kabul);
    const r = String(onayId).startsWith('tel_') ? await telefon.onayla(onayId, kabul) : await finans.onayla(onayId, kabul);
    if (plan?.durum === 'bekliyor' && r && !BEKLEYEN_TURLER.has(r.tur)) {
      plan.sonuclar.push({ gorev: plan.gorevler[plan.i], sonuc: r });
      const satir = `${plan.i + 1}) ${r.konusma}`;
      plan.i++; plan.durum = 'calisiyor';
      return planIlerle([satir]);
    }
    return r;
  }

  return { isle, onayla, planVar: () => !!plan, planIptal() { plan = null; } };
}
