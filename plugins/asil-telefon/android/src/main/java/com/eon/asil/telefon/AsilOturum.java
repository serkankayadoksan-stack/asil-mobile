package com.eon.asil.telefon;

import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.service.voice.VoiceInteractionSession;
import android.util.Log;

/**
 * Asistan oturumu: güç tuşuna basılı tutma / köşeden kaydırma / "asistan" hareketiyle açılır.
 * Aşil'in ana ekranını "Efendim?" modunda öne getirir ve oturumu kapatır (ekran içeriği okunmaz, ekran görüntüsü alınmaz).
 */
public class AsilOturum extends VoiceInteractionSession {
    AsilOturum(Context c) { super(c); }

    @Override
    public void onShow(Bundle args, int showFlags) {
        super.onShow(args, showFlags);
        Context c = getContext();
        Intent ac = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        if (ac != null) {
            ac.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
            ac.putExtra(DinlemeServisi.EKSTRA_UYANDI, true);
            ac.putExtra("asil_kaynak", "asistan_oturumu");
            try {
                c.startActivity(ac); // Görünür asistan oturumu arka plandan etkinlik başlatabilir
            } catch (Exception e) {
                Log.w("AsilOturum", "Doğrudan açılamadı, asistan etkinliği olarak deneniyor", e);
                try { startAssistantActivity(ac); } catch (Exception ignored) { }
            }
        }
        hide();
    }
}
