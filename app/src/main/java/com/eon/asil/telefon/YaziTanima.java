package com.eon.asil.telefon;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.pdf.PdfRenderer;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.ParcelFileDescriptor;

import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import java.io.InputStream;
import java.util.concurrent.TimeUnit;

/**
 * Aşama 8.2 — Fotoğraftaki ve taranmış PDF'teki yazıyı telefonda okur.
 * Google ML Kit yazı tanıma (Latin alfabesi, Türkçe harfler dahil), modeli APK'nın içinde:
 * internet ve Google Play Hizmetleri gerekmez, görüntü telefondan çıkmaz. Ücretsizdir.
 * Ana iş parçacığında ÇAĞRILMAZ (Tasks.await).
 */
final class YaziTanima {
    private YaziTanima() {}

    private static final int AZAMI_KENAR = 2000;      // tanıma için yeterli; bellek dostu
    private static final int AZAMI_KARAKTER = 8000;
    private static volatile TextRecognizer tanici;

    private static TextRecognizer tanici() {
        if (tanici == null) {
            synchronized (YaziTanima.class) {
                if (tanici == null) tanici = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
            }
        }
        return tanici;
    }

    /** Fotoğraftaki yazı; yazı yoksa ya da okunamazsa "" */
    static String resim(Context c, Uri uri) {
        Bitmap b = null;
        try {
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            try (InputStream in = c.getContentResolver().openInputStream(uri)) { BitmapFactory.decodeStream(in, null, o); }
            if (o.outWidth <= 0 || o.outHeight <= 0) return "";
            if (Math.min(o.outWidth, o.outHeight) < 200) return "";   // simge / küçük resim
            int ornek = 1;
            while (Math.max(o.outWidth, o.outHeight) / ornek > AZAMI_KENAR) ornek *= 2;
            BitmapFactory.Options o2 = new BitmapFactory.Options();
            o2.inSampleSize = ornek;
            try (InputStream in = c.getContentResolver().openInputStream(uri)) { b = BitmapFactory.decodeStream(in, null, o2); }
            if (b == null) return "";
            return tani(b, donus(c, uri));
        } catch (Throwable t) {   // bozuk dosya, bellek yetmezliği: dizinleme durmasın
            return "";
        } finally {
            if (b != null) b.recycle();
        }
    }

    /** Metin katmanı olmayan (taranmış) PDF'in ilk sayfalarını okur */
    static String pdf(Context c, Uri uri, int azamiSayfa) {
        StringBuilder sb = new StringBuilder();
        try (ParcelFileDescriptor fd = c.getContentResolver().openFileDescriptor(uri, "r")) {
            if (fd == null) return "";
            try (PdfRenderer r = new PdfRenderer(fd)) {
                int n = Math.min(azamiSayfa, r.getPageCount());
                for (int i = 0; i < n && sb.length() < AZAMI_KARAKTER; i++) {
                    try (PdfRenderer.Page p = r.openPage(i)) {
                        float olcek = Math.min(2f, AZAMI_KENAR / (float) Math.max(p.getWidth(), p.getHeight()));
                        int w = Math.max(1, Math.round(p.getWidth() * olcek)), h = Math.max(1, Math.round(p.getHeight() * olcek));
                        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
                        try {
                            b.eraseColor(Color.WHITE);
                            p.render(b, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                            String s = tani(b, 0);
                            if (!s.isEmpty()) sb.append(s).append('\n');
                        } finally { b.recycle(); }
                    }
                }
            }
        } catch (Throwable t) { /* şifreli / bozuk PDF */ }
        return sb.toString().trim();
    }

    private static String tani(Bitmap b, int donus) throws Exception {
        Text t = Tasks.await(tanici().process(InputImage.fromBitmap(b, donus)), 15, TimeUnit.SECONDS);
        String s = t == null ? "" : t.getText().replaceAll("[ \\t]+", " ").trim();
        // Tek tük harf (gürültü) yazı sayılmaz
        if (s.replaceAll("[^\\p{L}\\p{N}]", "").length() < 4) return "";
        return s.length() > AZAMI_KARAKTER ? s.substring(0, AZAMI_KARAKTER) : s;
    }

    private static int donus(Context c, Uri uri) {
        try (InputStream in = c.getContentResolver().openInputStream(uri)) {
            if (in == null) return 0;
            int o = new ExifInterface(in).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL);
            return o == ExifInterface.ORIENTATION_ROTATE_90 ? 90 : o == ExifInterface.ORIENTATION_ROTATE_180 ? 180 : o == ExifInterface.ORIENTATION_ROTATE_270 ? 270 : 0;
        } catch (Throwable t) { return 0; }
    }
}
