package com.eon.asil.telefon;

import android.content.Context;
import android.net.Uri;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * Aşama 8.1 — belge içeriğini metne çevirir (yalnız telefonda; hiçbir yere gönderilmez).
 * Desteklenen: PDF (metin katmanı; PdfBox-Android, Apache 2.0), Word .docx, Excel .xlsx, PowerPoint .pptx,
 * OpenDocument .odt/.ods/.odp, düz metin (.txt .csv .md .json .xml .html .rtf).
 * Taranmış (resim) PDF'lerin metin katmanı yoksa boş döner; onları Aşama 8.2'deki yazı tanıma okur.
 */
final class BelgeMetni {
    static final int AZAMI_KARAKTER = 20000;          // dizine yazılan en fazla metin
    private static final long AZAMI_BOYUT = 25L * 1024 * 1024;
    private static final int PDF_AZAMI_SAYFA = 40;
    private static volatile boolean pdfHazir = false;

    private BelgeMetni() {}

    /** Bu dosya türünün içeriği okunabilir mi? */
    static boolean destekli(String ad, String mime) {
        String u = uzanti(ad);
        return u.matches("pdf|docx|xlsx|pptx|odt|ods|odp|txt|csv|md|json|xml|html?|rtf|log")
            || resimMi(u, mime)
            || (mime != null && (mime.startsWith("text/") || mime.equals("application/pdf")));
    }

    /** Klasördeki taranmış belge fotoğrafları (Aşama 8.2: yazı tanıma) */
    static boolean resimMi(String u, String mime) {
        return u.matches("jpe?g|png|webp|heic|heif") || (mime != null && mime.startsWith("image/"));
    }

    static String uzanti(String ad) {
        if (ad == null) return "";
        int i = ad.lastIndexOf('.');
        return i < 0 ? "" : ad.substring(i + 1).toLowerCase(java.util.Locale.ROOT);
    }

    /** @return metin (boş olabilir); hata/okunamayan dosyada "" */
    static String oku(Context c, Uri uri, String ad, String mime, long boyut) {
        if (boyut > AZAMI_BOYUT) return "";
        String u = uzanti(ad);
        try {
            if (u.equals("pdf") || "application/pdf".equals(mime)) {
                String s = pdf(c, uri);
                // Metin katmanı yoksa taranmış PDF'tir: ilk sayfaları yazı tanıma okur (Aşama 8.2)
                if (s == null || s.replaceAll("[^\\p{L}]", "").length() < 20) s = YaziTanima.pdf(c, uri, 3);
                return kirp(s);
            }
            if (resimMi(u, mime)) return kirp(YaziTanima.resim(c, uri));
            if (u.matches("docx|xlsx|pptx|odt|ods|odp")) return kirp(ofis(c, uri, u));
            if (u.equals("rtf")) return kirp(rtf(duzMetin(c, uri)));
            if (u.matches("html?|xml")) return kirp(etiketSil(duzMetin(c, uri)));
            return kirp(duzMetin(c, uri));
        } catch (Throwable t) {   // bozuk / şifreli dosya, bellek yetmezliği: dizinleme durmasın
            return "";
        }
    }

    private static String kirp(String s) {
        if (s == null) return "";
        s = s.replaceAll("[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F]", " ").replaceAll("[ \\t]+", " ").replaceAll("\\s*\\n\\s*", "\n").trim();
        return s.length() > AZAMI_KARAKTER ? s.substring(0, AZAMI_KARAKTER) : s;
    }

    private static String duzMetin(Context c, Uri uri) throws Exception {
        try (InputStream in = c.getContentResolver().openInputStream(uri)) {
            if (in == null) return "";
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[8192]; int n; int top = 0;
            while ((n = in.read(buf)) > 0 && top < 400_000) { b.write(buf, 0, n); top += n; }
            byte[] v = b.toByteArray();
            String s = new String(v, StandardCharsets.UTF_8);
            // UTF-8 değilse (eski Windows Türkçe dosyaları) windows-1254 dene
            if (s.contains("�")) s = new String(v, java.nio.charset.Charset.forName("windows-1254"));
            return s;
        }
    }

    // ---------------- Office Open XML / OpenDocument (zip içindeki XML) ----------------
    private static final Pattern WT = Pattern.compile("<(?:w:t|a:t|t|text:p|text:span|text:h)(?:\\s[^>]*)?>([^<]*)</");
    private static String ofis(Context c, Uri uri, String u) throws Exception {
        StringBuilder sb = new StringBuilder();
        List<String[]> slaytlar = new ArrayList<>();
        try (ZipInputStream z = new ZipInputStream(c.getContentResolver().openInputStream(uri))) {
            ZipEntry e;
            while ((e = z.getNextEntry()) != null && sb.length() < AZAMI_KARAKTER * 2) {
                String ad = e.getName();
                boolean al = (u.equals("docx") && (ad.equals("word/document.xml") || ad.matches("word/(header|footer)\\d*\\.xml")))
                    || (u.equals("xlsx") && ad.equals("xl/sharedStrings.xml"))
                    || (u.equals("pptx") && ad.matches("ppt/slides/slide\\d+\\.xml"))
                    || (u.matches("odt|ods|odp") && ad.equals("content.xml"));
                if (!al) continue;
                String xml = akis(z, 3_000_000);
                // paragraf / satır sonlarını koru
                xml = xml.replaceAll("</w:p>|</a:p>|</text:p>|<w:br/>|</si>|<text:line-break/>", "<w:t>\n</w:t>");
                StringBuilder parca = new StringBuilder();
                Matcher m = WT.matcher(xml);
                while (m.find()) { String g = m.group(1); parca.append(xmlCoz(g)); if (!g.equals("\n")) parca.append(' '); }
                String metin = parca.toString().replaceAll(" *\n *", "\n");
                if (u.equals("pptx")) slaytlar.add(new String[] { ad.replaceAll("\\D", ""), metin });
                else sb.append(metin).append('\n');
            }
        }
        if (!slaytlar.isEmpty()) {
            Collections.sort(slaytlar, (a, b) -> Integer.compare(Integer.parseInt(a[0]), Integer.parseInt(b[0])));
            for (String[] s : slaytlar) sb.append(s[1]).append('\n');
        }
        return sb.toString();
    }

    private static String akis(InputStream in, int azami) throws Exception {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[8192]; int n;
        while ((n = in.read(buf)) > 0 && b.size() < azami) b.write(buf, 0, n);
        return b.toString("UTF-8");
    }

    private static String xmlCoz(String s) {
        return s.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&apos;", "'").replace("&amp;", "&");
    }

    private static String etiketSil(String s) {
        return xmlCoz(s.replaceAll("(?is)<(script|style)[^>]*>.*?</\\1>", " ").replaceAll("<[^>]+>", " "));
    }

    private static String rtf(String s) {
        return s.replaceAll("\\\\'([0-9a-fA-F]{2})", " ").replaceAll("\\\\[a-z]+-?\\d* ?", " ").replaceAll("[{}]", " ");
    }

    // ---------------- PDF (metin katmanı) ----------------
    private static String pdf(Context c, Uri uri) throws Exception {
        if (!pdfHazir) {
            synchronized (BelgeMetni.class) {
                if (!pdfHazir) { com.tom_roush.pdfbox.android.PDFBoxResourceLoader.init(c.getApplicationContext()); pdfHazir = true; }
            }
        }
        try (InputStream in = c.getContentResolver().openInputStream(uri);
             com.tom_roush.pdfbox.pdmodel.PDDocument d = com.tom_roush.pdfbox.pdmodel.PDDocument.load(in)) {
            if (d.isEncrypted()) return "";
            com.tom_roush.pdfbox.text.PDFTextStripper s = new com.tom_roush.pdfbox.text.PDFTextStripper();
            s.setStartPage(1);
            s.setEndPage(Math.min(PDF_AZAMI_SAYFA, d.getNumberOfPages()));
            return s.getText(d);
        }
    }

}
