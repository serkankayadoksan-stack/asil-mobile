package com.eon.asil.telefon;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.RemoteInput;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.os.Parcelable;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import androidx.core.app.NotificationManagerCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * İSTEĞE BAĞLI bildirim dinleyicisi (Aşil Mobile — mesajlaşma).
 * Mesajlaşma uygulamalarının (WhatsApp, SMS, Telegram, Instagram, Messenger) bildirimlerinden gönderen, sohbet ve
 * metni telefonun içinde (uygulamanın özel deposunda) saklar. "Son gelen mesajı oku", "Ahmet ne yazmış" bu arşive bakar.
 * Okunmamış = hâlâ bildirim panelinde duran mesajlar (getActiveNotifications).
 * Uygulamaların kendi geçmişine erişilemez; yalnız izin verildikten sonra bildirim olarak gelenler görülür.
 * Hiçbir veri dış servise gönderilmez; mesaj metni hiçbir zaman komut olarak yorumlanmaz.
 */
public class BildirimDinleyici extends NotificationListenerService {

    static final Map<String, String> KANAL = new HashMap<>();
    static {
        KANAL.put("com.whatsapp", "whatsapp");
        KANAL.put("com.whatsapp.w4b", "whatsapp");
        KANAL.put("com.google.android.apps.messaging", "sms");
        KANAL.put("com.android.mms", "sms");
        KANAL.put("com.samsung.android.messaging", "sms");
        KANAL.put("com.android.messaging", "sms");
        KANAL.put("org.telegram.messenger", "telegram");
        KANAL.put("org.telegram.messenger.web", "telegram");
        KANAL.put("org.thunderdog.challegram", "telegram");
        KANAL.put("com.instagram.android", "instagram");
        KANAL.put("com.facebook.orca", "messenger");
        // Aşama 9.3: e-posta (yalnız bildirimde görünen gönderen, konu ve önizleme; hesaba bağlanılmaz)
        KANAL.put("com.google.android.gm", "eposta");
        KANAL.put("com.microsoft.office.outlook", "eposta");
        KANAL.put("com.samsung.android.email.provider", "eposta");
        KANAL.put("com.yahoo.mobile.client.android.mail", "eposta");
        KANAL.put("ch.protonmail.android", "eposta");
        KANAL.put("ru.yandex.mail", "eposta");
        KANAL.put("com.android.email", "eposta");
    }

    private static volatile BildirimDinleyici aktif;

    /** Aşama 4.2: sohbet başına son "yanıtla" eylemi (bildirim kapansa da bir süre kullanılabilir). Yalnız bellekte. */
    private static final class Cevap { final Notification.Action eylem; final Notification.Action okundu; final long zaman;
        Cevap(Notification.Action e, Notification.Action o, long z) { eylem = e; okundu = o; zaman = z; } }
    private static final Map<String, Cevap> CEVAPLAR = new ConcurrentHashMap<>();
    private static final long CEVAP_OMRU = 6L * 60 * 60 * 1000;   // 6 saat

    static String katla(String s) {
        return s == null ? "" : s.toLowerCase(new Locale("tr", "TR")).replace('ş', 's').replace('ı', 'i').replace('ğ', 'g')
            .replace('ü', 'u').replace('ö', 'o').replace('ç', 'c').replaceAll("[^a-z0-9 ]", " ").replaceAll("\\s+", " ").trim();
    }
    private static String anahtar(String kanal, String sohbet) { return kanal + "|" + katla(sohbet); }

    /** Bildirimdeki yanıtla (RemoteInput) ve okundu eylemlerini bulur; WearableExtender eylemleri de denenir. */
    private static Notification.Action[] eylemler(Notification n) {
        Notification.Action yanit = null, okundu = null;
        java.util.List<Notification.Action> l = new java.util.ArrayList<>();
        if (n.actions != null) java.util.Collections.addAll(l, n.actions);
        try { l.addAll(new Notification.WearableExtender(n).getActions()); } catch (Exception ignored) { }
        for (Notification.Action a : l) {
            if (a == null) continue;
            int sem = android.os.Build.VERSION.SDK_INT >= 28 ? a.getSemanticAction() : 0;
            String ad = a.title == null ? "" : katla(a.title.toString());
            RemoteInput[] ri = a.getRemoteInputs();
            if (ri != null && ri.length > 0 && (yanit == null || sem == Notification.Action.SEMANTIC_ACTION_REPLY)) yanit = a;
            else if ((ri == null || ri.length == 0) && okundu == null && (sem == 2 /* MARK_AS_READ */ || ad.contains("okundu") || ad.contains("mark as read") || ad.equals("read"))) okundu = a;
        }
        return new Notification.Action[] { yanit, okundu };
    }

    private static void eylemSakla(StatusBarNotification sbn) {
        String kanal = KANAL.get(sbn.getPackageName());
        Notification n = sbn.getNotification();
        if (kanal == null || n == null || (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0 || n.extras == null) return;
        Notification.Action[] e = eylemler(n);
        if (e[0] == null) return;
        CharSequence sb = n.extras.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE);
        if (sb == null) sb = n.extras.getCharSequence(Notification.EXTRA_TITLE);
        String sohbet = temizBaslik(sb);
        if (sohbet == null) return;
        Cevap c = new Cevap(e[0], e[1], System.currentTimeMillis());
        CEVAPLAR.put(anahtar(kanal, sohbet), c);
        CEVAPLAR.put("#" + sbn.getKey(), c);
    }

    private static Cevap bul(String bildirimAnahtari, String kanal, String sohbet) {
        long simdi = System.currentTimeMillis();
        CEVAPLAR.entrySet().removeIf(x -> simdi - x.getValue().zaman > CEVAP_OMRU);
        if (bildirimAnahtari != null && !bildirimAnahtari.isEmpty()) { Cevap c = CEVAPLAR.get("#" + bildirimAnahtari); if (c != null) return c; }
        if (sohbet == null || sohbet.isEmpty()) return null;
        String k = katla(sohbet);
        if (kanal != null && !kanal.isEmpty()) { Cevap c = CEVAPLAR.get(kanal + "|" + k); if (c != null) return c; }
        // Kanal bilinmiyorsa ya da ad kısmen söylendiyse ("Ahmet" → "Ahmet Yılmaz"): tek eşleşme varsa o
        Cevap tek = null; int adet = 0;
        for (Map.Entry<String, Cevap> x : CEVAPLAR.entrySet()) {
            if (x.getKey().startsWith("#")) continue;
            String[] p = x.getKey().split("\\|", 2);
            if (kanal != null && !kanal.isEmpty() && !kanal.equals(p[0])) continue;
            if (p[1].equals(k) || p[1].startsWith(k + " ") || (" " + p[1] + " ").contains(" " + k + " ")) { tek = x.getValue(); adet++; }
        }
        return adet == 1 ? tek : null;
    }

    /** Bu sohbete bildirimden doğrudan cevap verilebilir mi? */
    public static boolean cevaplanabilir(String kanal, String sohbet) { return bul(null, kanal, sohbet) != null; }

    /** Bildirimin "yanıtla" alanını doldurup gönderir (uygulama açılmaz). {ok, neden} */
    public static JSONObject cevapla(Context ctx, String bildirimAnahtari, String kanal, String sohbet, String metin) {
        JSONObject o = new JSONObject();
        try {
            Cevap c = bul(bildirimAnahtari, kanal, sohbet);
            if (c == null) return o.put("ok", false).put("neden", "bildirim_yok");
            RemoteInput[] ri = c.eylem.getRemoteInputs();
            Intent i = new Intent();
            Bundle b = new Bundle();
            for (RemoteInput r : ri) b.putCharSequence(r.getResultKey(), metin);
            RemoteInput.addResultsToIntent(ri, i, b);
            c.eylem.actionIntent.send(ctx, 0, i);
            return o.put("ok", true);
        } catch (PendingIntent.CanceledException e) {
            try { return o.put("ok", false).put("neden", "suresi_doldu"); } catch (Exception x) { return o; }
        } catch (Exception e) {
            try { return o.put("ok", false).put("neden", "hata"); } catch (Exception x) { return o; }
        }
    }

    /** Sohbeti okundu olarak işaretler (uygulama bu eylemi sunuyorsa). */
    public static JSONObject okunduYap(Context ctx, String bildirimAnahtari, String kanal, String sohbet) {
        JSONObject o = new JSONObject();
        try {
            Cevap c = bul(bildirimAnahtari, kanal, sohbet);
            if (c == null || c.okundu == null) return o.put("ok", false).put("neden", "eylem_yok");
            c.okundu.actionIntent.send(ctx, 0, new Intent());
            return o.put("ok", true);
        } catch (Exception e) {
            try { return o.put("ok", false).put("neden", "hata"); } catch (Exception x) { return o; }
        }
    }

    public static boolean erisimVarMi(Context c) {
        return NotificationManagerCompat.getEnabledListenerPackages(c).contains(c.getPackageName());
    }

    @Override public void onListenerConnected() { aktif = this; }
    @Override public void onListenerDisconnected() { if (aktif == this) aktif = null; }
    @Override public void onDestroy() { if (aktif == this) aktif = null; super.onDestroy(); }

    /** Bildirimden mesaj(lar)ı çıkarır: [{kanal, sohbet, kisi, metin, zaman, grup}] */
    static JSONArray coz(StatusBarNotification sbn, boolean hepsi) {
        JSONArray out = new JSONArray();
        String kanal = KANAL.get(sbn.getPackageName());
        if (kanal == null) return out;
        Notification n = sbn.getNotification();
        if (n == null || (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return out;   // "3 yeni mesaj" özetleri
        Bundle e = n.extras;
        if (e == null) return out;
        CharSequence baslik = e.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence sohbetBasligi = e.getCharSequence(Notification.EXTRA_CONVERSATION_TITLE);
        boolean grup = e.getBoolean(Notification.EXTRA_IS_GROUP_CONVERSATION, false) || sohbetBasligi != null;
        String sohbet = temizBaslik(sohbetBasligi != null ? sohbetBasligi : baslik);
        Parcelable[] mesajlar = e.getParcelableArray(Notification.EXTRA_MESSAGES);
        try {
            if (mesajlar != null && mesajlar.length > 0) {
                int bas = hepsi ? 0 : mesajlar.length - 1;
                for (int i = bas; i < mesajlar.length; i++) {
                    if (!(mesajlar[i] instanceof Bundle)) continue;
                    Bundle b = (Bundle) mesajlar[i];
                    CharSequence metin = b.getCharSequence("text");
                    CharSequence gonderen = b.getCharSequence("sender");
                    Object kisiNesne = b.get("sender_person");
                    if (gonderen == null && android.os.Build.VERSION.SDK_INT >= 28 && kisiNesne instanceof android.app.Person) gonderen = ((android.app.Person) kisiNesne).getName();
                    if (metin == null) continue;
                    String kisi = gonderen != null ? gonderen.toString() : sohbet;
                    out.put(kayit(kanal, sohbet, kisi, metin.toString(), b.getLong("time", sbn.getPostTime()), grup && gonderen != null && !gonderen.toString().equals(sohbet)));
                }
                if (out.length() > 0) return out;
            }
            CharSequence metin = e.getCharSequence(Notification.EXTRA_BIG_TEXT);
            if (metin == null) metin = e.getCharSequence(Notification.EXTRA_TEXT);
            if (metin != null && sohbet != null) {
                String m = metin.toString(), kisi = sohbet;
                // Eski grup biçimi: "Ahmet: mesaj"
                int iki = m.indexOf(": ");
                if (grup && iki > 0 && iki < 40) { kisi = m.substring(0, iki); m = m.substring(iki + 2); }
                out.put(kayit(kanal, sohbet, kisi, m, sbn.getPostTime(), grup));
            }
        } catch (Exception ignored) { }
        return out;
    }

    private static String temizBaslik(CharSequence s) {
        if (s == null) return null;
        // WhatsApp grup başlığı: "Ofis (3 mesaj)" / "Ofis: Ahmet"
        return s.toString().replaceAll("\\s*\\(\\d+\\s+(?:yeni\\s+)?(?:mesaj|messages?)\\)$", "").trim();
    }

    private static JSONObject kayit(String kanal, String sohbet, String kisi, String metin, long zaman, boolean grup) throws Exception {
        JSONObject o = new JSONObject();
        o.put("kanal", kanal); o.put("sohbet", sohbet == null ? kisi : sohbet); o.put("kisi", kisi);
        o.put("metin", metin); o.put("zaman", zaman); o.put("grup", grup);
        return o;
    }

    private static boolean sistemMesaji(String m) {
        return m.matches("^\\d+ (?:yeni )?(?:mesaj|new messages?).*") || m.matches("(?i)^(?:checking for new messages|yeni mesajlar kontrol ediliyor).*")
            || m.matches("(?i)^.*(?:sesli arama|görüntülü arama|missed (?:voice|video) call|cevapsız (?:sesli|görüntülü)).*$") && m.length() < 60;
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try { eylemSakla(sbn); } catch (Exception ignored) { }
        JSONArray l = coz(sbn, true);
        for (int i = 0; i < l.length(); i++) {
            JSONObject o = l.optJSONObject(i);
            if (o == null || sistemMesaji(o.optString("metin"))) continue;
            BildirimDeposu.ekle(this, o.optString("kanal"), o.optString("sohbet"), o.optString("kisi"), o.optString("metin"), o.optLong("zaman"), o.optBoolean("grup"));
        }
    }

    /** Okunmamış: panelde duran mesaj bildirimleri (sohbet başına son mesaj + adet). Dinleyici bağlı değilse null. */
    public static JSONArray okunmamislar() {
        BildirimDinleyici d = aktif;
        if (d == null) return null;
        JSONArray out = new JSONArray();
        try {
            StatusBarNotification[] hepsi = d.getActiveNotifications();
            if (hepsi == null) return out;
            for (StatusBarNotification sbn : hepsi) {
                JSONArray l = coz(sbn, true);
                if (l.length() == 0) continue;
                JSONObject son = l.optJSONObject(l.length() - 1);
                if (son == null || sistemMesaji(son.optString("metin"))) continue;
                son.put("adet", l.length());
                son.put("anahtar", sbn.getKey());
                try { eylemSakla(sbn); } catch (Exception ignored) { }
                son.put("cevaplanabilir", bul(sbn.getKey(), null, null) != null);
                out.put(son);
            }
        } catch (Exception ignored) { }
        return out;
    }
}
