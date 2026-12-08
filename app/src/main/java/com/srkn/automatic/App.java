package com.srkn.automatic;

import android.app.Application;
import android.app.NotificationChannel;
import android.app.NotificationManager;

public class App extends Application {
    @Override
    public void onCreate() {
        super.onCreate();
        Diag.init(this);
        NotificationChannel ch = new NotificationChannel(KeeperService.CHANNEL, "Arka ekran saati koruması",
                NotificationManager.IMPORTANCE_LOW);
        ch.setDescription("Saat arka ekrandayken durumunu gösterir");
        ch.setShowBadge(false);
        getSystemService(NotificationManager.class).createNotificationChannel(ch);
    }
}
