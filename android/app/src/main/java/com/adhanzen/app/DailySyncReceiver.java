package com.adhanzen.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.util.Log;

/**
 * Receiver triggered daily by AlarmManager to wake up the Headless JS task.
 */
public class DailySyncReceiver extends BroadcastReceiver {
    private static final String TAG = "DailySyncReceiver";

    @Override
    public void onReceive(Context context, Intent intent) {
        Log.i(TAG, "⏰ DailySyncReceiver fired: waking up Headless JS sync task");
        
        Intent serviceIntent = new Intent(context, DailySyncService.class);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.startForegroundService(serviceIntent);
        } else {
            context.startService(serviceIntent);
        }

        // Re-schedule for the next 24 hours just in case
        DndModule.scheduleDailySyncReceiver(context);
    }
}
