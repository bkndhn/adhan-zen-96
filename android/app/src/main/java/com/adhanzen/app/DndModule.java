package com.adhanzen.app;

import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;
import android.content.SharedPreferences;

import java.util.Calendar;

import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.Promise;

public class DndModule extends ReactContextBaseJavaModule {
    private static final String TAG = "DndModule";
    private final ReactApplicationContext reactContext;

    // Request codes for pending intents — unique per prayer + activate/deactivate
    // We use a base and add offsets for each prayer type
    private static final int RC_BASE_ACTIVATE = 7000;
    private static final int RC_BASE_DEACTIVATE = 8000;

    public DndModule(ReactApplicationContext reactContext) {
        super(reactContext);
        this.reactContext = reactContext;
    }

    @Override
    public String getName() {
        return "DndModule";
    }

    @ReactMethod
    public void isNotificationPolicyAccessGranted(Promise promise) {
        try {
            NotificationManager nm = (NotificationManager) reactContext.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                promise.resolve(nm.isNotificationPolicyAccessGranted());
            } else {
                promise.resolve(false);
            }
        } catch (Exception e) {
            promise.reject("DND_ERROR", e.getMessage());
        }
    }

    @ReactMethod
    public void setDndMode(boolean enable, Promise promise) {
        try {
            NotificationManager nm = (NotificationManager) reactContext.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                if (!nm.isNotificationPolicyAccessGranted()) {
                    promise.reject("DND_NO_ACCESS", "DND access not granted");
                    return;
                }
                if (enable) {
                    nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALARMS);
                } else {
                    nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALL);
                }
                promise.resolve(true);
            } else {
                promise.reject("DND_NOT_SUPPORTED", "DND not supported on this device");
            }
        } catch (Exception e) {
            promise.reject("DND_ERROR", e.getMessage());
        }
    }

    @ReactMethod
    public void openDndAccessSettings(Promise promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                Intent intent = new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS);
                intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                reactContext.startActivity(intent);
                promise.resolve(true);
            } else {
                promise.resolve(false);
            }
        } catch (Exception e) {
            promise.reject("DND_ERROR", e.getMessage());
        }
    }

    /**
     * Schedule a DND alarm pair (activate + deactivate) using AlarmManager.
     * This works even when the app is killed — the BroadcastReceiver handles it.
     * 
     * @param activateMs   Unix timestamp in ms for when to activate DND
     * @param deactivateMs Unix timestamp in ms for when to deactivate DND
     * @param prayerIndex  An integer index (0-6) to make unique pending intents per prayer
     */
    @ReactMethod
    public void scheduleDndAlarm(double activateMs, double deactivateMs, int prayerIndex, Promise promise) {
        try {
            AlarmManager alarmManager = (AlarmManager) reactContext.getSystemService(Context.ALARM_SERVICE);
            if (alarmManager == null) {
                promise.reject("DND_ERROR", "AlarmManager not available");
                return;
            }

            Context appContext = reactContext.getApplicationContext();

            // Save to SharedPreferences for BootReceiver to restore
            SharedPreferences prefs = appContext.getSharedPreferences("dnd_alarms_prefs", Context.MODE_PRIVATE);
            prefs.edit()
                 .putLong("activate_" + prayerIndex, (long) activateMs)
                 .putLong("deactivate_" + prayerIndex, (long) deactivateMs)
                 .apply();

            // Schedule ACTIVATE alarm
            if (activateMs > System.currentTimeMillis()) {
                Intent activateIntent = new Intent(appContext, DndAlarmReceiver.class);
                activateIntent.setAction("com.adhanzen.DND_ACTIVATE");
                activateIntent.putExtra("dnd_enable", true);
                activateIntent.putExtra("prayer_index", prayerIndex);

                int activateRC = RC_BASE_ACTIVATE + prayerIndex;
                PendingIntent activatePI = PendingIntent.getBroadcast(
                    appContext, activateRC, activateIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    alarmManager.setExactAndAllowWhileIdle(
                        AlarmManager.RTC_WAKEUP, (long) activateMs, activatePI
                    );
                } else {
                    alarmManager.setExact(
                        AlarmManager.RTC_WAKEUP, (long) activateMs, activatePI
                    );
                }
                Log.d(TAG, "Scheduled DND activate alarm for prayer " + prayerIndex + " at " + (long) activateMs);
            }

            // Schedule DEACTIVATE alarm
            if (deactivateMs > System.currentTimeMillis()) {
                Intent deactivateIntent = new Intent(appContext, DndAlarmReceiver.class);
                deactivateIntent.setAction("com.adhanzen.DND_DEACTIVATE");
                deactivateIntent.putExtra("dnd_enable", false);
                deactivateIntent.putExtra("prayer_index", prayerIndex);

                int deactivateRC = RC_BASE_DEACTIVATE + prayerIndex;
                PendingIntent deactivatePI = PendingIntent.getBroadcast(
                    appContext, deactivateRC, deactivateIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );

                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                    alarmManager.setExactAndAllowWhileIdle(
                        AlarmManager.RTC_WAKEUP, (long) deactivateMs, deactivatePI
                    );
                } else {
                    alarmManager.setExact(
                        AlarmManager.RTC_WAKEUP, (long) deactivateMs, deactivatePI
                    );
                }
                Log.d(TAG, "Scheduled DND deactivate alarm for prayer " + prayerIndex + " at " + (long) deactivateMs);
            }

            promise.resolve(true);
        } catch (Exception e) {
            Log.e(TAG, "Failed to schedule DND alarm", e);
            promise.reject("DND_ERROR", e.getMessage());
        }
    }

    /**
     * Cancel all DND alarms (both activate and deactivate for all prayers)
     */
    @ReactMethod
    public void cancelAllDndAlarms(Promise promise) {
        try {
            AlarmManager alarmManager = (AlarmManager) reactContext.getSystemService(Context.ALARM_SERVICE);
            if (alarmManager == null) {
                promise.resolve(false);
                return;
            }

            Context appContext = reactContext.getApplicationContext();

            // Cancel all possible prayer indices (0-13 to cover today+tomorrow for 7 prayer types)
            for (int i = 0; i < 14; i++) {
                // Cancel activate
                Intent activateIntent = new Intent(appContext, DndAlarmReceiver.class);
                activateIntent.setAction("com.adhanzen.DND_ACTIVATE");
                PendingIntent activatePI = PendingIntent.getBroadcast(
                    appContext, RC_BASE_ACTIVATE + i, activateIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );
                alarmManager.cancel(activatePI);

                // Cancel deactivate
                Intent deactivateIntent = new Intent(appContext, DndAlarmReceiver.class);
                deactivateIntent.setAction("com.adhanzen.DND_DEACTIVATE");
                PendingIntent deactivatePI = PendingIntent.getBroadcast(
                    appContext, RC_BASE_DEACTIVATE + i, deactivateIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
                );
                alarmManager.cancel(deactivatePI);
            }

            // Clear SharedPreferences
            appContext.getSharedPreferences("dnd_alarms_prefs", Context.MODE_PRIVATE).edit().clear().apply();

            Log.d(TAG, "Cancelled all DND alarms");
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("DND_ERROR", e.getMessage());
        }
    }

    /**
     * Helper to statically schedule the Daily Sync Alarm for 1:00 AM tomorrow
     * Called from React Native when app opens, and from BootReceiver.
     */
    public static void scheduleDailySyncReceiver(Context context) {
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return;

        Intent syncIntent = new Intent(context, DailySyncReceiver.class);
        PendingIntent syncPI = PendingIntent.getBroadcast(
            context, 9000, syncIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        Calendar calendar = Calendar.getInstance();
        calendar.setTimeInMillis(System.currentTimeMillis());
        calendar.set(Calendar.HOUR_OF_DAY, 1);
        calendar.set(Calendar.MINUTE, 0);
        calendar.set(Calendar.SECOND, 0);

        // If it's already past 1:00 AM today, schedule for tomorrow
        if (calendar.getTimeInMillis() <= System.currentTimeMillis()) {
            calendar.add(Calendar.DAY_OF_YEAR, 1);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            alarmManager.setExactAndAllowWhileIdle(
                AlarmManager.RTC_WAKEUP, calendar.getTimeInMillis(), syncPI
            );
        } else {
            alarmManager.setExact(
                AlarmManager.RTC_WAKEUP, calendar.getTimeInMillis(), syncPI
            );
        }
        Log.i(TAG, "⏰ Scheduled DailySyncReceiver for: " + calendar.getTime().toString());
    }

    @ReactMethod
    public void registerDailySyncAlarm(Promise promise) {
        try {
            scheduleDailySyncReceiver(reactContext.getApplicationContext());
            promise.resolve(true);
        } catch (Exception e) {
            promise.reject("SYNC_ERROR", e.getMessage());
        }
    }
}
