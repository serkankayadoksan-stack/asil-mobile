# Aşil Mobile eğitim düzeneği

Her aşamada aynı döngü:
1. Yetenekleri netleştir → `veri.mjs`'e eğitim cümleleri (her komut ≥30: düzgün, günlük, kısa, "Aşil," ile, ses tanıma bozuk yazım).
2. Ayrı bir **sınav** seti yaz (geliştirirken bakılmaz).
3. Kodla → `node tests/egitim/rapor.mjs --hatalar` → düzelt → tekrar.
4. Düzeltmeden sonra yeni bir **kör sınav** (`sinav2.mjs`) yaz ve düzeltmeden ölç.
5. Geçme şartı (CI'da `tests/egitim.test.mjs`): eğitim %100, sınavlar ≥%95, genel sorular hiçbir telefon işi başlatmaz.

`karar.mjs` sohbet ekranının gerçek sırasını izler (motor önce → hatırlatma → köprü komutu → rehber → finans → hesap → motor sonra → bulut).
Sahte rehber/uygulama listesiyle çalışır; telefonda deneme en son aşamada.

- `BASLANGIC.md` — Aşama 1 başlamadan önceki ölçüm (%82 / %77)
- `RAPOR.md` — son ölçüm
