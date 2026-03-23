package com.adhanzen.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.util.Log;

public class DndBootReceiver extends BroadcastReceiver {
    private static final String TAG = "DndBootReceiver";
    private static final int RC_BASE_ACTIVATE = 7000;
    private static final int RC_BASE_DEACTIVATE = 8000;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) return;
        
        Log.i(TAG, "Boot completed, restoring DND alarms");
        SharedPreferences prefs = context.getSharedPreferences("dnd_alarms_prefs", Context.MODE_PRIVATE);
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        
        if (alarmManager == null) return;
        long now = System.currentTimeMillis();

        for (int i = 0; i < 14; i++) {
            long activateMs = prefs.getLong("activate_" + i, 0);
            long deactivateMs = prefs.getLong("deactivate_" + i, 0);

            if (activateMs > now) {
                Intent activateIntent = new Intent(context, DndAlarmReceiver.class);
                activateIntent.setAction("com.adhanzen.DND_ACTIVATE");
                activateIntent.putExtra("dnd_enable", true);
                activateIntent.putExtra("prayer_index", i);
                
                PendingIntent activatePI = PendingIntent.getBroadcast(
                    context, RC_BASE_ACTIVATE + i, activateIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );
                
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, activateMs, activatePI);
                } else {
                    alarmManager.setExact(AlarmManager.RTC_WAKEUP, activateMs, activatePI);
                }
                Log.d(TAG, "Restored ACTIVATE alarm for prayer " + i);
            }

            if (deactivateMs > now) {
                Intent deactivateIntent = new Intent(context, DndAlarmReceiver.class);
                deactivateIntent.setAction("com.adhanzen.DND_DEACTIVATE");
                deactivateIntent.putExtra("dnd_enable", false);
                deactivateIntent.putExtra("prayer_index", i);
                
                PendingIntent deactivatePI = PendingIntent.getBroadcast(
                    context, RC_BASE_DEACTIVATE + i, deactivateIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );
                
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, deactivateMs, deactivatePI);
                } else {
                    alarmManager.setExact(AlarmManager.RTC_WAKEUP, deactivateMs, deactivatePI);
                }
                Log.d(TAG, "Restored DEACTIVATE alarm for prayer " + i);
            }
        }

        // Also restore the daily Headless JS sync alarm
        DndModule.scheduleDailySyncReceiver(context);
    }
}
