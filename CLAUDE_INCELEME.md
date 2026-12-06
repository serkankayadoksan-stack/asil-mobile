# Claude için inceleme isteği

Eon Finans 23.10.3 kaynak kodunu incele. Öncelik finans modülünün sesli abonelik komutları, güvenli yönlendirme ve yanıt anında mikrofonun tekrar açılmaması. Bu bir kod inceleme talebi; kodu, APK’yı veya gerçek kullanıcı verilerini hiçbir yere yayımlama. Önce kendi başına raporla; düzeltmeyi yeni bir çalışma olarak öner.

## Telefonda gözlenen sorun
M1 “hazır” ve uygulama konuşmayı “abone umarız” olarak yazdı. Cevap “Bu sürümde genel sohbet kapalı” oldu. Dinleme artık yazı üretebiliyor, ama komut doğru çözülemedi. Bu görüntü sesin gerçekten hoparlörden duyulduğunu veya diğer komutların doğru anlaşıldığını kanıtlamaz. M1 ses çıkışı, Vosk ise Türkçe ses girişi.

## İnceleme başlıkları
1. AudioRecord yaşam döngüsü, iptal, kısa konuşma, uzun duraklama, izin, arka plana geçiş; Android köprüsü ile M1 sıralaması ve yankı engeli.
2. Düşük güvenli/eksik abonelik komutunda güvenli takip sorusu öner. Yanlış konuşmayı kendiliğinden yazma talimatına çevirmesin. Onaysız kayıt olmasın; abonelik numarası sohbete, günlüğe veya ağ servisine gitmesin.
3. “Doğalgaz abone numarasını kaydet”, “abone umarız”, “Peki geçen ay?”, yanlış Ev/Ofis, iptal, kısa “evet” ve sessizlik için beklenen sonuçları yaz. Yalnızca sentetik/izinli test verisi kullan.
4. Örnek kayıtların geri gelmediğini, gerçek kayıt/yedeklerin korunmasını ve M1'in yeniden açılışta gereksiz model indirmediğini kontrol et.

Öncelikli bulgular: dosya/işlev, yeniden üretim adımı, kullanıcı etkisi, düşük riskli düzeltme, test. Okuma, otomatik test, simülasyon ve gerçek cihaz kanıtını ayrı işaretle. Elde olmayan cihaz testini geçti sayma.
