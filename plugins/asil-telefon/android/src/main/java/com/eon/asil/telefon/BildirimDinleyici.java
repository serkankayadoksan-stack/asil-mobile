package com.eon.asil.telefon;

import android.app.Notification;
import android.content.Context;
import android.os.Bundle;
import android.os.Parcelable;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import androidx.core.app.NotificationManagerCompat;

/**
 * İSTEĞE BAĞLI bildirim dinleyicisi: yalnızca WhatsApp bildirimlerinin gönderen + metin bilgisini
 * telefonun içinde (uygulamanın özel deposunda) saklar; "şu yazışmayı bul" komutu bu arşivde arar.
 * WhatsApp'ın kendi mesaj geçmişine erişilemez; yalnızca izin verildikten sonra bildirim olarak gelenler görülür.
 * Hiçbir veri dış servise gönderilmez.
 */
public class BildirimDinleyici extends NotificationListenerService {

    static boolean erisimVarMi(Context c) {
        return NotificationManagerCompat.getEnabledListenerPackages(c).contains(c.getPackageName());
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        String paket = sbn.getPackageName();
        if (!"com.whatsapp".equals(paket) && !"com.whatsapp.w4b".equals(paket)) return;
        Notification n = sbn.getNotification();
        if (n == null) return;
        if ((n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return; // "3 yeni mesaj" özetleri
        Bundle e = n.extras;
        if (e == null) return;
        CharSequence baslik = e.getCharSequence(Notification.EXTRA_TITLE);
        Parcelable[] mesajlar = e.getParcelableArray(Notification.EXTRA_MESSAGES);
        if (mesajlar != null && mesajlar.length > 0) {
            Parcelable son = mesajlar[mesajlar.length - 1];
            if (son instanceof Bundle) {
                Bundle b = (Bundle) son;
                CharSequence metin = b.getCharSequence("text");
                CharSequence gonderen = b.getCharSequence("sender");
                kaydet(gonderen != null ? gonderen : baslik, metin, b.getLong("time", sbn.getPostTime()));
                return;
            }
        }
        kaydet(baslik, e.getCharSequence(Notification.EXTRA_TEXT), sbn.getPostTime());
    }

    private void kaydet(CharSequence kisi, CharSequence metin, long zaman) {
        if (kisi == null || metin == null) return;
        String m = metin.toString();
        if (m.matches("^\\d+ yeni mesaj.*") || m.matches("^\\d+ new messages.*")) return;
        BildirimDeposu.ekle(this, kisi.toString(), m, zaman);
    }
}
