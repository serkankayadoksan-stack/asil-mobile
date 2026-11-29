# AŞİL — EON Finans v23, aşama 1
Bu sürüm kişisel test içindir; Vercel Hobby ticari kullanım için uygun değildir. Gerçek finans verisini ayrı bir test alanına girmeyin. Farklı alan adları tarayıcı verisini kendiliğinden paylaşmaz.
## Kurulum
Node 22.x; Vercel Framework Other, output public. Mevcut build komutu korunur. Vercel Settings > Environment Variables bölümünde hedef ortam için aşağıdaki değerleri tanımlayın:
- GROQ_API_KEY: Groq anahtarınız.
- ASIL_FREE_PLAN_CONFIRMED: yes (yalnızca gerçekten Free ise; otomatik plan doğrulaması değildir).
- ASIL_APP_PASSWORD: en az 16 karakterlik rastgele parola.
- ASIL_PUBLIC_ORIGIN: hedef uygulamanın tam HTTPS origin'i, sonda / yok.
- UPSTASH_REDIS_REST_URL: Upstash HTTPS REST endpoint'i (https://...upstash.io).
- UPSTASH_REDIS_REST_TOKEN: aynı veritabanının yazma yetkili REST token'ı. Sadece sunucuda saklanır.
REDIS_URL eski TCP yöntemi içindir ve artık okunmaz. REST'e geçerken aynı veritabanını kullanın; sayaç anahtarları değiştirilmemiştir. Yeni ücretli kaynak açmayın.
## Kota politikası
Tek kaynak: lib/quota-policy.mjs (QUOTA_LIMITS). Sabit UTC gün ve epoch dakika dilimleri:
- Günlük 120 istek / 180000 tahmini birim (v23.9: birim ≈ token = ceil(bayt/3) + çıktı rezervi; Groq ücretsiz plan 200.000 token/gün altında).
- Dakikalık 10 istek / 7200 tahmini birim.
Tahmini birim = JSON mesajlarının UTF-8 bayt sayısı + maksimum yanıt token sınırı; gerçek Groq token sayısı değildir. EVAL atomik rezervasyon yapar, Redis başarısızsa Groq çağrılmaz. Groq ayrıca kendi sınırını uygular.
## Doğrulama
Yayın sonrası /api/asil-chat/status?check=1 adresine giriş yapın (kullanıcı eon). enabled yapılandırmayı, redis:ready ise tek salt-okuma EVAL bağlantısını doğrular. Ardından genel sohbeti ve Android mikrofon/ses akışını test edin. Preview için ayrıca ortam ayarları gerekir; mevcut production sırlarını kopyalamayın. denge.v2, denge.prefs ve M1 önbelleği bu aşamada değiştirilmez.


## v23.4 — Kalıcı kaynak yapısı

HTML `public/index.html`, stiller `public/assets/app.css` ve `public/assets/asil/*.css`, ana uygulama `public/assets/app.js`. Karakter, ortak gizlilik ve izin modülleri ayrı dosyalardır. Ana uygulamanın mevcut ortak sözcüksel kapsamı davranış değişikliği riskini azaltmak için korunur. API ve sunucu mantığı `api/`, `lib/` altında. Kaynak dosyaları artık derleme sırasında yamanmaz. `npm run prepare:assets` yalnızca mevcut M1 arşivini bütünlük doğrulaması ile açar. `npm test` kod testleri; `npm run test:browser` ayrı tarayıcı regresyonu. `npm run verify:migration` sadece v23.4 ilk taşıma için orijinal bayt düzeyinde eşdeğerlik kontrolü. Eski kaynak ve test zinciri Vercel dpl_95vbhkpBkHJcm9S9vA8c6ep7zkr2 içinde arşivlenmiştir. M1 ses testleri simüle edilen motorla çalışır; gerçek Android testi değildir.

## v23.11–v23.12 (Aşil sunucu)
- **Akışlı cevap:** istemci `{"stream":true}` + `Accept: application/x-ndjson` gönderirse cevap `{"d":…}` satırlarıyla akar, sonda `{"done":true,"reply":…}`. Eski istemciler için JSON yolu aynen çalışır. Ek ortam değişkeni gerekmez.
- **Derin arama:** istemci `{"search":true}` gönderirse Groq'un yerleşik `browser_search` aracı açılır (yalnız `openai/gpt-oss-*`). Cevap akışsız gelir; kota rezervi `SEARCH_UNITS` (4000) kadar büyüktür. Günlük 180.000 birimle yaklaşık 25–35 arama yapılabilir; normal sohbet bundan payını alır.
- Loglarda yine yalnızca sayılar var (`search:1` alanı eklendi).
