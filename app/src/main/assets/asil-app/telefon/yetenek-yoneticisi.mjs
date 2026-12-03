// Yetenek Yöneticisi: her özelliğin GERÇEK çalışma durumunu cihazdan gelen bilgiye göre hesaplar.
// Hiçbir özellik varsayımla "aktif" gösterilmez; bilgi yoksa "izin gerekiyor" veya ilgili durum döner.

export const DURUM = Object.freeze({
  AKTIF: 'aktif',
  IZIN: 'izin_gerekiyor',
  ENTEGRASYON: 'entegrasyon_gerekiyor',
  CIHAZ: 'cihaz_desteklemiyor',
  ANDROID: 'android_kisitliyor',
  GELISTIRME: 'gelistirme_asamasinda',
});

export const DURUM_ADI = {
  aktif: 'Aktif', izin_gerekiyor: 'İzin gerekiyor', entegrasyon_gerekiyor: 'Entegrasyon gerekiyor',
  cihaz_desteklemiyor: 'Cihaz desteklemiyor', android_kisitliyor: 'Android tarafından kısıtlanıyor', gelistirme_asamasinda: 'Geliştirme aşamasında',
};

const izinVar = (d, k) => d?.[k] === 'granted' || d?.[k] === true;

/**
 * @param {object} d  eklenti.durum() çıktısı (yerel). Web'de {web:true}.
 * @param {{finansBagli?:boolean, crmBagli?:boolean, sesHazir?:boolean, apkSurumu?:boolean, whatsappOtomatik?:boolean}} ek
 * @returns {Array<{id:string, ad:string, grup:string, durum:string, aciklama:string, eylem?:{tur:'izin'|'ayar', deger:string|string[]}, uyari?:string}>}
 */
export function yetenekleriHesapla(d = {}, ek = {}) {
  const web = !!d.web;
  const y = [];
  const ekle = (id, ad, grup, durum, aciklama, eylem, uyari) => y.push({ id, ad, grup, durum, aciklama, ...(eylem ? { eylem } : {}), ...(uyari ? { uyari } : {}) });
  const yerelGerek = (id, ad, grup) => ekle(id, ad, grup, DURUM.CIHAZ, 'Yalnızca Android uygulamasında çalışır.');

  // --- Ses ve asistan ---
  if (web) yerelGerek('hey_asil', 'Hey Aşil (sesle uyandırma)', 'ses');
  else if (!izinVar(d, 'mikrofon')) ekle('hey_asil', 'Hey Aşil (sesle uyandırma)', 'ses', DURUM.IZIN, 'Mikrofon izni gerekiyor.', { tur: 'izin', deger: ['mikrofon', 'bildirim'] });
  else if (!izinVar(d, 'bildirim')) ekle('hey_asil', 'Hey Aşil (sesle uyandırma)', 'ses', DURUM.IZIN, '"Aşil dinliyor" bildirimi için bildirim izni gerekiyor.', { tur: 'izin', deger: ['bildirim'] });
  else ekle('hey_asil', 'Hey Aşil (sesle uyandırma)', 'ses', DURUM.AKTIF, d.dinliyor ? 'Dinliyor.' : 'Hazır; ayarlardan açabilirsin.', undefined,
    [!d.ustteGosterme && 'Uygulama kapalıyken açılabilmesi için "Diğer uygulamaların üzerinde göster" izni önerilir.', d.hyperOs && !d.pilMuaf && 'HyperOS: Otomatik başlatma ve pil kısıtlamasını kaldırmazsan dinleme durdurulabilir.'].filter(Boolean).join(' ') || undefined);

  if (web) yerelGerek('sesli_komut', 'Sesli komut', 'ses');
  else if (!d.konusmaTanima) ekle('sesli_komut', 'Sesli komut', 'ses', DURUM.CIHAZ, 'Telefonda konuşma tanıma hizmeti bulunamadı (Google uygulaması gerekli).');
  else if (!izinVar(d, 'mikrofon')) ekle('sesli_komut', 'Sesli komut', 'ses', DURUM.IZIN, 'Mikrofon izni gerekiyor.', { tur: 'izin', deger: ['mikrofon'] });
  else ekle('sesli_komut', 'Sesli komut', 'ses', DURUM.AKTIF, 'Telefonun konuşma tanıması kullanılır; çoğu cihazda internet ister.');

  if (web) yerelGerek('varsayilan_asistan', 'Varsayılan dijital asistan', 'ses');
  else if (d.rolAsistan) ekle('varsayilan_asistan', 'Varsayılan dijital asistan', 'ses', DURUM.AKTIF, 'Güç tuşuna basılı tutunca veya asistan hareketiyle Aşil açılır.',
    undefined, d.tanimaHedefi ? undefined : 'Telefonda Google konuşma tanıması bulunamadı; sesle yazma ve sesli komut çalışmayabilir.');
  else ekle('varsayilan_asistan', 'Varsayılan dijital asistan', 'ses', DURUM.IZIN, `Ayarlar > Varsayılan uygulamalar > Dijital asistan uygulaması > Aşil.${d.hyperOs ? ' HyperOS: ayrıca Ek ayarlar > Düğme kısayolları > Güç düğmesine basılı tut > Asistan seçilmeli.' : ''} Aşil seçilince sesle yazma Google tanımasına aktarılarak çalışmaya devam eder.`, { tur: 'ayar', deger: 'asistan' });

  ekle('ses_motoru', 'Aşil\'in erkek sesi (Supertonic)', 'ses', ek.sesHazir ? DURUM.AKTIF : DURUM.ENTEGRASYON, ek.sesHazir ? 'Cihazda hazır.' : 'Ses modeli indirilmedi (~400 MB). İndirilene kadar yanıtlar yazılı.');
  ekle('surekli_konusma', 'Sürekli konuşma modu', 'ses', web ? DURUM.CIHAZ : ek.surekliKonusma ? DURUM.AKTIF : DURUM.IZIN, web ? 'Yalnızca Android uygulamasında.' : ek.surekliKonusma ? 'Açık: cevaptan sonra yeniden dinler.' : 'İsteğe bağlı; Hızlı ayarlar\'dan açılır.');
  if (web) yerelGerek('voice_interaction', 'Tam asistan servisi', 'ses');
  else ekle('voice_interaction', 'Tam asistan servisi', 'ses', d.asistanServisi ? DURUM.AKTIF : DURUM.IZIN,
    d.asistanServisi ? 'Sistem asistan servisi çalışıyor. Kilit ekranı üstünde açılma kapalı (güvenlik).' : 'Aşil varsayılan dijital asistan seçilince çalışır.', d.asistanServisi ? undefined : { tur: 'ayar', deger: 'asistan' });

  // --- Telefon kontrolü ---
  if (web) yerelGerek('arama', 'Telefon araması', 'telefon');
  else if (!izinVar(d, 'kisiler')) ekle('arama', 'Telefon araması', 'telefon', DURUM.IZIN, 'Kişiyi bulmak için rehber izni gerekiyor.', { tur: 'izin', deger: ['kisiler', 'telefon'] });
  else if (izinVar(d, 'telefon')) ekle('arama', 'Telefon araması', 'telefon', DURUM.AKTIF, 'Onaydan sonra doğrudan arar.');
  else ekle('arama', 'Telefon araması', 'telefon', DURUM.AKTIF, 'Onaydan sonra arama ekranını açar, arama tuşuna sen basarsın.', { tur: 'izin', deger: ['telefon'] }, 'Doğrudan arama için telefon izni verebilirsin.');

  if (web) yerelGerek('sms', 'SMS hazırlama', 'telefon');
  else if (!izinVar(d, 'kisiler')) ekle('sms', 'SMS hazırlama', 'telefon', DURUM.IZIN, 'Rehber izni gerekiyor.', { tur: 'izin', deger: ['kisiler'] });
  else ekle('sms', 'SMS hazırlama', 'telefon', d.smsUygulama === false ? DURUM.CIHAZ : DURUM.AKTIF, d.smsUygulama === false ? 'Mesajlaşma uygulaması bulunamadı.' : 'Mesaj yazılı açılır, gönderme düğmesine sen basarsın.');

  if (web) yerelGerek('alarm', 'Alarm ve zamanlayıcı', 'telefon');
  else ekle('alarm', 'Alarm ve zamanlayıcı', 'telefon', d.saatUygulamasi === false ? DURUM.CIHAZ : DURUM.AKTIF, d.saatUygulamasi === false ? 'Saat uygulaması alarm isteğini kabul etmiyor.' : 'Saat uygulamasına kurulur. Saat uygulaması yalnızca bir sonraki aynı saate alarm kurabilir.');

  if (web) yerelGerek('hatirlatici', 'Hatırlatıcı', 'telefon');
  else if (!izinVar(d, 'bildirim')) ekle('hatirlatici', 'Hatırlatıcı', 'telefon', DURUM.IZIN, 'Bildirim izni gerekiyor.', { tur: 'izin', deger: ['bildirim'] });
  else ekle('hatirlatici', 'Hatırlatıcı', 'telefon', DURUM.AKTIF, 'Aşil bildirimi olarak gelir.', d.tamAlarm === false ? { tur: 'ayar', deger: 'tam_alarm' } : undefined, d.tamAlarm === false ? 'Tam zamanlı alarm izni yok; hatırlatma birkaç dakika gecikebilir.' : undefined);

  if (web) yerelGerek('takvim', 'Takvim kaydı', 'telefon');
  else if (!izinVar(d, 'takvim')) ekle('takvim', 'Takvim kaydı', 'telefon', DURUM.IZIN, 'İzin yoksa takvim ekranı doldurulmuş açılır, Kaydet\'e sen basarsın. Doğrudan ekleme için takvim izni.', { tur: 'izin', deger: ['takvim'] });
  else ekle('takvim', 'Takvim kaydı', 'telefon', DURUM.AKTIF, 'Doğrudan varsayılan takvime eklenir; geri alınabilir.');

  ekle('navigasyon', 'Navigasyon', 'telefon', web ? DURUM.AKTIF : DURUM.AKTIF, d.harita === false ? 'Google Haritalar yok; varsayılan harita uygulaması açılır.' : 'Google Haritalar navigasyonu.');
  ekle('hava', 'Hava durumu', 'telefon', DURUM.AKTIF, 'Open-Meteo (ücretsiz). Şehir söylemezsen konum izni ister.');
  if (web) { yerelGerek('fener', 'Fener', 'telefon'); yerelGerek('ses_seviyesi', 'Ses seviyesi', 'telefon'); } else {
    ekle('fener', 'Fener', 'telefon', d.fenerVar === false ? DURUM.CIHAZ : DURUM.AKTIF, d.fenerVar === false ? 'Bu cihazda flaş bulunamadı.' : 'Açma/kapama.');
    ekle('ses_seviyesi', 'Ses seviyesi', 'telefon', DURUM.AKTIF, 'Medya sesi artır/azalt/sessiz.');
  }
  ekle('wifi_bluetooth', 'Wi-Fi / Bluetooth / mobil veri', 'telefon', web ? DURUM.CIHAZ : DURUM.ANDROID, 'Android 10+ uygulamaların bunları açıp kapatmasına izin vermez; Aşil ilgili ayar panelini açar, düğmeye sen basarsın.');
  ekle('uygulama_ac', 'Uygulama açma', 'telefon', web ? DURUM.CIHAZ : DURUM.AKTIF, 'Telefondaki uygulamaları adıyla açar.');

  // --- Uygulama işlemleri ---
  if (web) yerelGerek('whatsapp_mesaj', 'WhatsApp mesajı', 'uygulama');
  else if (d.whatsapp === false) ekle('whatsapp_mesaj', 'WhatsApp mesajı', 'uygulama', DURUM.ENTEGRASYON, 'WhatsApp yüklü değil.');
  else if (!izinVar(d, 'kisiler')) ekle('whatsapp_mesaj', 'WhatsApp mesajı', 'uygulama', DURUM.IZIN, 'Rehber izni gerekiyor.', { tur: 'izin', deger: ['kisiler'] });
  else ekle('whatsapp_mesaj', 'WhatsApp mesajı', 'uygulama', DURUM.AKTIF, 'Onaydan sonra mesaj yazılı açılır, Gönder\'e sen basarsın.');

  if (!ek.apkSurumu) ekle('whatsapp_otomatik', 'WhatsApp otomatik gönderim', 'uygulama', DURUM.ANDROID, 'Google Play sürümünde bulunmaz (erişilebilirlik politikası).');
  else if (!ek.whatsappOtomatik) ekle('whatsapp_otomatik', 'WhatsApp otomatik gönderim', 'uygulama', DURUM.IZIN, 'İsteğe bağlı, varsayılan kapalı. Ayarlardan açılır ve erişilebilirlik izni ister.');
  else if (!d.erisilebilirlik) ekle('whatsapp_otomatik', 'WhatsApp otomatik gönderim', 'uygulama', DURUM.IZIN, 'Erişilebilirlik izni gerekiyor.', { tur: 'ayar', deger: 'erisilebilirlik' });
  else ekle('whatsapp_otomatik', 'WhatsApp otomatik gönderim', 'uygulama', DURUM.AKTIF, 'Sesli onaydan sonra Gönder\'e bir kez basar. WhatsApp arayüzü değişirse çalışmayabilir.');

  if (web) yerelGerek('whatsapp_arsiv', 'WhatsApp yazışma arama', 'uygulama');
  else ekle('whatsapp_arsiv', 'WhatsApp yazışma arama', 'uygulama', d.bildirimErisimi ? DURUM.AKTIF : DURUM.IZIN,
    d.bildirimErisimi ? 'Yalnızca izin verildikten sonra bildirim olarak gelen mesajlar aranır. WhatsApp\'ın eski geçmişine erişilemez.' : 'Bildirim erişimi gerekiyor.', d.bildirimErisimi ? undefined : { tur: 'ayar', deger: 'bildirim_erisimi' });

  ekle('muzik', 'YouTube Music', 'uygulama', DURUM.AKTIF, d.ytMuzik === false ? 'YouTube Music yok; web sürümü açılır.' : 'Arar ve çalar.');
  ekle('youtube', 'YouTube video arama', 'uygulama', DURUM.AKTIF, d.youtube === false ? 'YouTube yok; web sürümü açılır.' : 'YouTube\'da arama sonuçlarını açar.');
  ekle('gmail', 'Gmail', 'uygulama', DURUM.GELISTIRME, 'Aşama 3.');
  ekle('eon_finans', 'EON Finance', 'uygulama', ek.finansBagli ? DURUM.AKTIF : DURUM.ENTEGRASYON, ek.finansBagli ? 'Finans niyet motoru bağlı.' : 'Ayrı uygulama: finans işleri Eon Finans\'taki Aşil\'de.');
  ekle('eon_crm', 'EON CRM', 'uygulama', ek.crmBagli ? DURUM.AKTIF : DURUM.ENTEGRASYON, 'EON CRM kaynak kodu / API bilgisi gerekiyor.');
  ekle('eon_business', 'EON Business', 'uygulama', DURUM.ENTEGRASYON, 'EON Business kaynak kodu / API bilgisi gerekiyor.');

  // --- Arama ve hafıza ---
  derinAramaYetenekleri(d, ek, ekle, yerelGerek);
  { const ak = y.filter((x) => x.id.startsWith('ara_') && x.durum === DURUM.AKTIF).map((x) => x.ad.replace('Arama: ', ''));
    ekle('derin_arama', 'Derin arama', 'arama', ak.length ? DURUM.AKTIF : web ? DURUM.CIHAZ : DURUM.IZIN,
      ak.length ? `Cihaz içi dizin. Aranabilen: ${ak.join(', ')}. İçerik hiçbir dış servise gönderilmez.` : web ? 'Yalnızca Android uygulamasında çalışır.' : 'Aranabilecek kaynak yok; aşağıdaki izinleri ver.'); }
  ekle('kisisel_hafiza', 'Kişisel hafıza', 'arama', DURUM.AKTIF, 'Yalnızca açıkça söylediklerin, yalnızca bu telefonda. Şifre/kart/IBAN/kimlik no kaydedilmez. Aşağıdan görüntüle, düzenle, sil.');
  ekle('pil', 'Pil kısıtlaması', 'sistem', web ? DURUM.CIHAZ : d.pilMuaf ? DURUM.AKTIF : DURUM.IZIN, d.pilMuaf ? `Android pil optimizasyonundan muaf.${d.hyperOs ? ' HyperOS\'un kendi "Pil tasarrufu: Kısıtlama yok" ayarı ayrıdır; uygulama ayarlarından kontrol et.' : ''}` : 'Telefonun Aşil\'i uyutmaması için kaldırılmalı.', d.pilMuaf ? undefined : { tur: 'ayar', deger: 'pil' });
  if (d.hyperOs) {
    ekle('hyperos_otobaslat', 'HyperOS otomatik başlatma', 'sistem', DURUM.IZIN, 'Otomatik başlat açılmalı; yoksa HyperOS Hey Aşil servisini kapatabilir. Android bunu uygulamaya bildirmediği için durumu doğrulanamaz.', { tur: 'ayar', deger: 'hyperos_otobaslat' });
    ekle('hyperos_arka_plan', 'HyperOS: arka planda açılır pencereler', 'sistem', DURUM.IZIN, '"Arka planda çalışırken açılır pencereleri göster" açılmalı; kapalıysa "Hey Aşil" deyince Aşil öne gelemez, yalnızca "Aşil seni duydu" bildirimi çıkar. Durumu doğrulanamaz.', { tur: 'ayar', deger: 'hyperos_izinler' });
  }
  return y;
}

/** Komut tipi -> yetenek kimliği */
export const KOMUT_YETENEK = {
  ara: 'arama', sms: 'sms', whatsapp_mesaj: 'whatsapp_mesaj', whatsapp_ac: 'whatsapp_mesaj', whatsapp_bul: 'whatsapp_arsiv',
  alarm: 'alarm', zamanlayici: 'alarm', hatirlatici: 'hatirlatici', takvim_ekle: 'takvim', rota: 'navigasyon', hava: 'hava',
  fener: 'fener', ses_seviyesi: 'ses_seviyesi', ayar_paneli: 'wifi_bluetooth', uygulama_ac: 'uygulama_ac', muzik: 'muzik', youtube: 'youtube',
  // derin_arama kaynak bazında Derin Arama Motoru'nda denetlenir (bir kaynak engelli diye tüm arama durmaz)
};

/** Komut çalıştırılmadan önce engelleyici durumlar (takvim izni yoksa ekran açılır: engellemez) */
export function engelliMi(yetenek) {
  if (!yetenek) return false;
  if (yetenek.id === 'takvim' || yetenek.id === 'wifi_bluetooth') return false; // yedek yol var
  return [DURUM.IZIN, DURUM.ENTEGRASYON, DURUM.CIHAZ, DURUM.GELISTIRME].includes(yetenek.durum);
}

/** Derin arama: her kaynak ayrı yetenek. SMS ve arama geçmişi okuma Google Play'de yalnızca varsayılan SMS/telefon uygulamalarına
 *  verildiği için yalnızca APK sürümünde açılır. */
function derinAramaYetenekleri(d, ek, ekle, yerelGerek) {
  const web = !!d.web;
  const G = 'arama';
  const dz = d.dizin || {};
  const adet = (k) => (dz.kaynaklar?.[k] ? ` Dizinde ${dz.kaynaklar[k]} kayıt.` : '');
  if (web) {
    ['ara_whatsapp', 'ara_sms', 'ara_arama_gecmisi', 'ara_rehber', 'ara_takvim', 'ara_belge', 'ara_fotograf'].forEach((id) => yerelGerek(id, AD[id], G));
  } else {
    const iceAktarim = dz.whatsappIceAktarim || 0;
    if (d.bildirimErisimi || iceAktarim) ekle('ara_whatsapp', AD.ara_whatsapp, G, DURUM.AKTIF, `${d.bildirimErisimi ? 'Bildirim erişimi verildikten sonra gelen mesajlar' : 'Yalnızca içe aktardığın sohbetler'}${iceAktarim ? ` ve içe aktarılan ${iceAktarim} sohbet` : ''} aranır. WhatsApp'ın kendi eski geçmişine erişilemez; eski sohbet için WhatsApp > Sohbeti dışa aktar > Aşil.${adet('whatsapp')}`,
      d.bildirimErisimi ? undefined : { tur: 'ayar', deger: 'bildirim_erisimi' });
    else ekle('ara_whatsapp', AD.ara_whatsapp, G, DURUM.IZIN, 'Bildirim erişimi gerekiyor ya da WhatsApp\'tan sohbeti dışa aktarıp Aşil\'e paylaşmalısın.', { tur: 'ayar', deger: 'bildirim_erisimi' });

    for (const [id, izin, ad] of [['ara_sms', 'sms', 'SMS'], ['ara_arama_gecmisi', 'aramaGecmisi', 'Arama geçmişi']]) {
      if (!ek.apkSurumu) ekle(id, AD[id], G, DURUM.ANDROID, `Google Play, ${ad} okumayı yalnızca varsayılan ${id === 'ara_sms' ? 'SMS' : 'telefon'} uygulamasına izin verir; bu özellik yalnızca APK sürümünde var.`);
      else if (!izinVar(d, izin)) ekle(id, AD[id], G, DURUM.IZIN, `${ad} okuma izni gerekiyor (yalnızca cihazda aranır, dışarı gönderilmez).`, { tur: 'izin', deger: [izin] });
      else ekle(id, AD[id], G, DURUM.AKTIF, `Cihazdaki ${ad.toLocaleLowerCase('tr-TR')} kayıtları aranır.${adet(id === 'ara_sms' ? 'sms' : 'arama_gecmisi')}`);
    }
    ekle('ara_rehber', AD.ara_rehber, G, izinVar(d, 'kisiler') ? DURUM.AKTIF : DURUM.IZIN, izinVar(d, 'kisiler') ? 'Ad ve numaraya göre.' : 'Rehber izni gerekiyor.', izinVar(d, 'kisiler') ? undefined : { tur: 'izin', deger: ['kisiler'] });
    ekle('ara_takvim', AD.ara_takvim, G, izinVar(d, 'takvim') ? DURUM.AKTIF : DURUM.IZIN, izinVar(d, 'takvim') ? `Etkinlik başlığı, açıklaması ve yerine göre.${adet('takvim')}` : 'Takvim izni gerekiyor.', izinVar(d, 'takvim') ? undefined : { tur: 'izin', deger: ['takvim'] });
    if (dz.klasorSayisi) ekle('ara_belge', AD.ara_belge, G, DURUM.AKTIF, `Seçtiğin ${dz.klasorSayisi} klasördeki dosyaların adı ve içeriği (PDF, Word, Excel, PowerPoint, metin) telefonda aranır.${adet('belge')}`);
    else ekle('ara_belge', AD.ara_belge, G, DURUM.IZIN, 'Android tüm dosyalara erişimi kısıtlar; aranacak klasörü (ör. İndirilenler, WhatsApp Documents) bir kez seçmen gerekiyor.', { tur: 'ayar', deger: 'klasor_ekle' });
    ekle('ara_fotograf', AD.ara_fotograf, G, izinVar(d, 'medya') ? DURUM.AKTIF : DURUM.IZIN, izinVar(d, 'medya') ? `Fotoğraf adı, albümü, tarihi ve fotoğraftaki yazıya göre (ör. "tapu fotoğrafını bul"). Yazı telefonda okunur, fotoğraf hiçbir yere gönderilmez.${adet('fotograf')}` : 'Fotoğraf erişim izni gerekiyor.', izinVar(d, 'medya') ? undefined : { tur: 'izin', deger: ['medya'] });
  }
  if (web) yerelGerek('ara_eposta', AD.ara_eposta, G);
  else if (d.bildirimErisimi) ekle('ara_eposta', AD.ara_eposta, G, DURUM.AKTIF, `Gmail, Outlook ve diğer e-posta uygulamalarından gelen bildirimler (gönderen, konu, önizleme) aranır; hesabına bağlanılmaz, hiçbir şey telefondan çıkmaz. Bildirim erişiminden önceki e-postalar görünmez.${adet('eposta')}`);
  else ekle('ara_eposta', AD.ara_eposta, G, DURUM.IZIN, 'Bildirim erişimi gerekiyor; e-postalar bildirimlerinden okunur.', { tur: 'ayar', deger: 'bildirim_erisimi' });
  ekle('ara_not', AD.ara_not, G, DURUM.ENTEGRASYON, 'Not uygulamalarının çoğu verisini paylaşmaz; hangi not uygulamasını kullandığın bilinmeli.');
  ekle('ara_eon', AD.ara_eon, G, ek.crmBagli || ek.finansBagli ? DURUM.AKTIF : DURUM.ENTEGRASYON, ek.crmBagli || ek.finansBagli ? 'Bağlı EON uygulamalarında.' : 'EON CRM / Finance kaynak kodu teslim edilince bağlanacak.');
  ekle('pdf_icerik', 'Belge ve fotoğraf içi metin arama', G, web ? DURUM.ANDROID : DURUM.AKTIF, 'PDF, Word, Excel, PowerPoint ve fotoğraftaki yazı telefonda okunur (Aşama 8).');
  ekle('anlamsal_arama', 'Anlamsal (vektör) arama', G, DURUM.GELISTIRME, 'Şimdilik eşanlamlı ve kök eşleştirme kullanılıyor; cihaz içi vektör modeli sonraki sürümde.');
}

const AD = {
  ara_whatsapp: 'Arama: WhatsApp', ara_sms: 'Arama: SMS', ara_arama_gecmisi: 'Arama: Arama geçmişi', ara_rehber: 'Arama: Rehber',
  ara_takvim: 'Arama: Takvim', ara_belge: 'Arama: Belgeler', ara_fotograf: 'Arama: Fotoğraflar', ara_eposta: 'Arama: E-posta',
  ara_not: 'Arama: Notlar', ara_eon: 'Arama: EON uygulamaları',
};
