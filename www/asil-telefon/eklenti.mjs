// Yerel Android eklentisine (AsilTelefon) erişim. APK içinde gerçek eklenti, tarayıcıda web yedeği kullanılır.
// Web yedeği yalnızca bağlantı açar (tel:, wa.me, harita); arka plan dinleme, rehber, bildirim arşivi yoktur.

export function eklentiAl() {
  const cap = globalThis.Capacitor;
  if (cap?.isNativePlatform?.() && typeof cap.registerPlugin === 'function') return cap.registerPlugin('AsilTelefon');
  return webEklentisi();
}

export function webEklentisi(ac = (url) => globalThis.open?.(url, '_blank')) {
  const desteklenmiyor = (ad) => async () => { throw Object.assign(new Error(`${ad} yalnızca Android uygulamasında çalışır`), { code: 'uygulama_yok' }); };
  return {
    web: true,
    async kisileriGetir() { return { kisiler: [] }; },
    async ara({ numara }) { ac(`tel:${numara}`); return { dogrudan: false }; },
    async whatsappMesaj({ numara, metin }) { ac(`https://wa.me/${numara}?text=${encodeURIComponent(metin || '')}`); return { otomatik: false }; },
    async whatsappSohbetAc({ numara }) { ac(`https://wa.me/${numara}`); return {}; },
    async muzikCal({ sorgu }) { ac(`https://music.youtube.com/search?q=${encodeURIComponent(sorgu || '')}`); return {}; },
    async rota({ hedef, mod }) { ac(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(hedef)}&travelmode=${{ w: 'walking', b: 'bicycling' }[mod] || 'driving'}`); return {}; },
    async bildirimdeAra() { return { erisim: false, sonuclar: [] }; },
    async youtubeAra({ sorgu }) { ac(sorgu ? `https://www.youtube.com/results?search_query=${encodeURIComponent(sorgu)}` : 'https://www.youtube.com'); return {}; },
    async smsHazirla({ numara, metin }) { ac(`sms:${numara}?body=${encodeURIComponent(metin || '')}`); return {}; },
    hatirlaticiKur: desteklenmiyor('Hatırlatıcı'),
    hatirlaticiIptal: desteklenmiyor('Hatırlatıcı'),
    takvimEkle: desteklenmiyor('Takvim'),
    takvimSil: desteklenmiyor('Takvim'),
    sesSeviyesi: desteklenmiyor('Ses seviyesi'),
    ayarPaneli: desteklenmiyor('Ayar paneli'),
    uygulamalariGetir: async () => ({ uygulamalar: [] }),
    uygulamaAc: desteklenmiyor('Uygulama açma'),
    // Derin arama dizini yalnızca Android'de; web'de aramaYap bilerek yok (motor dürüst yedek yola düşer)
    dizinle: desteklenmiyor('Arama dizini'),
    dizinSil: desteklenmiyor('Arama dizini'),
    klasorEkle: desteklenmiyor('Klasör seçimi'),
    whatsappSohbetIceAktar: desteklenmiyor('Sohbet içe aktarma'),
    alarmKur: desteklenmiyor('Alarm'),
    zamanlayici: desteklenmiyor('Zamanlayıcı'),
    fener: desteklenmiyor('Fener'),
    komutDinle: desteklenmiyor('Konuşma tanıma'),
    dinlemeBaslat: desteklenmiyor('Hey Aşil'),
    dinlemeDurdur: async () => ({}),
    dinlemeyeDevam: async () => ({}),
    durum: async () => ({ web: true }),
    izinIste: async () => ({}),
    ayarAc: desteklenmiyor('Ayarlar'),
    addListener: async () => ({ remove() {} }),
  };
}
