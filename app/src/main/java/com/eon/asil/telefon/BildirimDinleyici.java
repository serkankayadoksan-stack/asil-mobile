package com.eon.asil.telefon;

import android.app.Notification;
import android.content.Context;
import android.os.Bundle;
import android.os.Parcelable;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import androidx.core.app.NotificationManagerCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.HashMap;
import java.util.Map;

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
    }

    private static volatile BildirimDinleyici aktif;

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
                out.put(son);
            }
        } catch (Exception ignored) { }
        return out;
    }
}
