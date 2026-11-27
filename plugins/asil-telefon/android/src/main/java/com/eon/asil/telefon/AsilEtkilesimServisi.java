package com.eon.asil.telefon;

import android.service.voice.VoiceInteractionService;

/**
 * Tam asistan servisi. Bu servis olduğu için Aşil, Ayarlar > Varsayılan uygulamalar > Dijital asistan listesinde görünür.
 * Kullanıcı asistan tuşuna bastığında sistem AsilOturumServisi üzerinden bir oturum açar.
 * Root veya gizli API kullanılmaz; asistan rolünü yalnızca kullanıcı ayarlardan verebilir.
 */
public class AsilEtkilesimServisi extends VoiceInteractionService {
    static volatile boolean hazir = false;

    @Override
    public void onReady() { super.onReady(); hazir = true; }

    @Override
    public void onShutdown() { hazir = false; super.onShutdown(); }
}
