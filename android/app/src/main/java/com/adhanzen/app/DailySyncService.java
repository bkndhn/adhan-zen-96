package com.adhanzen.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import androidx.core.app.NotificationCompat;

import com.facebook.react.HeadlessJsTaskService;
import com.facebook.react.bridge.Arguments;
import com.facebook.react.jstasks.HeadlessJsTaskConfig;

import javax.annotation.Nullable;

/**
 * Headless JS Service that executes a silent JS task to regenerate alarms when app is killed.
 */
public class DailySyncService extends HeadlessJsTaskService {
    private static final String CHANNEL_ID = "daily_sync_channel";
    private static final int NOTIFICATION_ID = 9991;

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannel();
        // Since Android 8+ requires startForegroundService to actually show a notification
        Notification notification = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle("Scheduling Prayers")
                .setContentText("Keeping prayer times up to date...")
                .setSmallIcon(getResources().getIdentifier("ic_notification", "mipmap", getPackageName()))
                .setPriority(NotificationCompat.PRIORITY_MIN)
                .setAutoCancel(true)
                .build();
        startForeground(NOTIFICATION_ID, notification);
    }

    @Override
    protected @Nullable HeadlessJsTaskConfig getTaskConfig(Intent intent) {
        return new HeadlessJsTaskConfig(
                "DailySyncTask",
                Arguments.createMap(),
                120000, // timeout for task max 2 minutes
                true    // allow running in foreground context
        );
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Background Sync",
                    NotificationManager.IMPORTANCE_MIN
            );
            channel.setDescription("Silent channel for background scheduling");
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }
}
