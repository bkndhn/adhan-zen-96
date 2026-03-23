package com.adhanzen.app;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.util.Log;

/**
 * BroadcastReceiver triggered by AlarmManager to toggle system DND.
 * This runs directly in the Android OS — no JS bridge, no app process needed.
 * Works even when the app is completely killed.
 */
public class DndAlarmReceiver extends BroadcastReceiver {
    private static final String TAG = "DndAlarmReceiver";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;

        String action = intent.getAction();
        boolean enableDnd = intent.getBooleanExtra("dnd_enable", false);
        int prayerIndex = intent.getIntExtra("prayer_index", -1);

        Log.d(TAG, "DND alarm received: action=" + action + " enable=" + enableDnd + " prayer=" + prayerIndex);

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) {
            Log.w(TAG, "DND not supported below Android M");
            return;
        }

        try {
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) {
                Log.e(TAG, "NotificationManager is null");
                return;
            }

            if (!nm.isNotificationPolicyAccessGranted()) {
                Log.w(TAG, "DND policy access not granted, cannot toggle DND");
                return;
            }

            if (enableDnd || "com.adhanzen.DND_ACTIVATE".equals(action)) {
                nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALARMS);
                Log.i(TAG, "✅ DND ACTIVATED for prayer " + prayerIndex);
            } else {
                nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALL);
                Log.i(TAG, "✅ DND DEACTIVATED for prayer " + prayerIndex);
            }
        } catch (Exception e) {
            Log.e(TAG, "Failed to toggle DND", e);
        }
    }
}
