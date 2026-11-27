package com.eon.asil.telefon;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/**
 * Asistan girişi: kullanıcı Aşil'i varsayılan dijital asistan seçtiğinde güç/ana ekran tuşuna basılı tutmak
 * (ACTION_ASSIST) veya sesli komut tuşu (VOICE_COMMAND) bu ekranı açar; Aşil ana ekranı "dinliyor" modunda öne gelir.
 */
public class AsistanGirisActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Intent ac = getPackageManager().getLaunchIntentForPackage(getPackageName());
        if (ac != null) {
            ac.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
            ac.putExtra(DinlemeServisi.EKSTRA_UYANDI, true);
            ac.putExtra("asil_kaynak", "asistan_tusu");
            startActivity(ac);
        }
        finish();
    }
}
