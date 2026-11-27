package com.eon.asil.telefon;

import android.accessibilityservice.AccessibilityService;
import android.content.ComponentName;
import android.content.Context;
import android.provider.Settings;
import android.text.TextUtils;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

import java.util.List;

/**
 * İSTEĞE BAĞLI erişilebilirlik servisi: kullanıcı sesli onay verdiyse, Aşil'in yazılı açtığı WhatsApp
 * mesajında "Gönder" düğmesine bir kez basar. Kullanıcı Ayarlar > Erişilebilirlik'ten açmadıkça çalışmaz.
 *
 * Güvenlik: yalnızca son 15 saniyede Aşil tarafından istenen tek bir gönderim için çalışır; mesaj kutusundaki
 * metin Aşil'in açtığı metinle eşleşmiyorsa basmaz. WhatsApp arayüzü değişirse düğme bulunamayabilir;
 * o durumda mesaj yazılı halde kalır ve kullanıcı kendisi gönderir.
 */
public class WhatsAppGonderici extends AccessibilityService {

    private static final long GECERLILIK_MS = 15000;
    private static volatile long istekZamani = 0;
    private static volatile String beklenenMetin = null;

    static void gonderimIste(String metin) {
        beklenenMetin = metin;
        istekZamani = System.currentTimeMillis();
    }

    static boolean etkinMi(Context c) {
        String etkin = Settings.Secure.getString(c.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        if (etkin == null) return false;
        String bu = new ComponentName(c, WhatsAppGonderici.class).flattenToString();
        TextUtils.SimpleStringSplitter s = new TextUtils.SimpleStringSplitter(':');
        s.setString(etkin);
        while (s.hasNext()) if (s.next().equalsIgnoreCase(bu)) return true;
        return false;
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        if (istekZamani == 0 || System.currentTimeMillis() - istekZamani > GECERLILIK_MS) return;
        CharSequence paketCs = event.getPackageName();
        if (paketCs == null) return;
        String paket = paketCs.toString();
        if (!paket.equals("com.whatsapp") && !paket.equals("com.whatsapp.w4b")) return;
        AccessibilityNodeInfo kok = getRootInActiveWindow();
        if (kok == null) return;
        if (!metinEslesiyor(kok, paket)) return;
        List<AccessibilityNodeInfo> dugmeler = kok.findAccessibilityNodeInfosByViewId(paket + ":id/send");
        for (AccessibilityNodeInfo d : dugmeler) {
            AccessibilityNodeInfo t = d;
            while (t != null && !t.isClickable()) t = t.getParent();
            if (t != null && t.performAction(AccessibilityNodeInfo.ACTION_CLICK)) {
                istekZamani = 0;
                beklenenMetin = null;
                return;
            }
        }
    }

    private boolean metinEslesiyor(AccessibilityNodeInfo kok, String paket) {
        String beklenen = beklenenMetin;
        if (beklenen == null || beklenen.isEmpty()) return false;
        List<AccessibilityNodeInfo> kutular = kok.findAccessibilityNodeInfosByViewId(paket + ":id/entry");
        for (AccessibilityNodeInfo k : kutular) {
            CharSequence t = k.getText();
            if (t != null && t.toString().trim().equals(beklenen.trim())) return true;
        }
        return false;
    }

    @Override
    public void onInterrupt() { }
}
