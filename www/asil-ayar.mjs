// Aşil uygulama ayarları — kurulumda yalnızca burayı düzenleyin.
export const AYAR = {
  // Aşil niyet motorunun sunucu uç noktası (Vercel). APK içinden mutlak adres gerekir.
  // Boş bırakılırsa karmaşık finans cümleleri yalnızca cihazda çözülmeye çalışılır.
  apiTabani: '',                       // ör. 'https://eon-finans.vercel.app'
  oturumToken: async () => null,       // mevcut v18 oturum token'ınızı döndüren fonksiyon

  // "Hey Aşil" uyanma ifadeleri (Vosk Türkçe modeli bu kelimeleri tanımalı; README'deki nota bakın)
  uyanmaIfadeleri: ['hey aşil', 'aşil'],

  // APK (mağaza dışı) sürümü mü? false yapılırsa Google Play'e uymayan WhatsApp otomatik gönderim tamamen gizlenir.
  apkSurumu: true,

  // Supertonic 3 erkek sesi (ilk kullanımda ~400 MB indirir). Kullanıcı onayı olmadan indirilmez.
  ses: { ses: 'M2', adim: 5 },
};
