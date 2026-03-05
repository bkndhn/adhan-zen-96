const { withMainApplication, withDangerousMod, withAndroidManifest } = require('@expo/config-plugins');
const { mergeContents } = require('@expo/config-plugins/build/utils/generateCode');
const fs = require('fs');
const path = require('path');

/**
 * Expo config plugin to add a native Android module for DND (Do Not Disturb) control.
 * 
 * Compatible with React Native 0.81+ which uses Kotlin MainApplication.
 * 
 * This module exposes:
 *   - isNotificationPolicyAccessGranted() -> boolean
 *   - setDndMode(enable: boolean) -> void
 *   - openDndAccessSettings() -> void
 *   - scheduleDndAlarm(activateMs, deactivateMs, prayerType) -> void  [NEW]
 *   - cancelAllDndAlarms() -> void  [NEW]
 * 
 * Also adds DndAlarmReceiver BroadcastReceiver that directly toggles DND
 * via AlarmManager — works even when app is killed.
 */
function withDndModule(config) {
    // Step 1: Add the native Java module files via dangerousMod
    config = withDangerousMod(config, [
        'android',
        async (config) => {
            const projectRoot = config.modRequest.projectRoot;
            const packageName = config.android?.package || 'com.adhanzen.app';
            const packagePath = packageName.replace(/\./g, '/');
            const moduleDirPath = path.join(
                projectRoot,
                'android',
                'app',
                'src',
                'main',
                'java',
                ...packagePath.split('/')
            );

            // Ensure directory exists
            fs.mkdirSync(moduleDirPath, { recursive: true });

            // Write DndModule.java — native bridge with AlarmManager scheduling
            const dndModuleContent = `package ${packageName};

import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;
import android.content.SharedPreferences;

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
}
`;
            fs.writeFileSync(path.join(moduleDirPath, 'DndModule.java'), dndModuleContent);

            // Write DndAlarmReceiver.java — BroadcastReceiver that toggles DND directly in Java
            const dndReceiverContent = `package ${packageName};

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
`;
            fs.writeFileSync(path.join(moduleDirPath, 'DndAlarmReceiver.java'), dndReceiverContent);

            // Write DndBootReceiver.java — Restores alarms natively on BOOT_COMPLETED
            const dndBootReceiverContent = `package ${packageName};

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
    }
}
`;
            fs.writeFileSync(path.join(moduleDirPath, 'DndBootReceiver.java'), dndBootReceiverContent);

            // Write DndPackage.java
            const dndPackageContent = `package ${packageName};

import com.facebook.react.ReactPackage;
import com.facebook.react.bridge.NativeModule;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.uimanager.ViewManager;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

public class DndPackage implements ReactPackage {
    @Override
    public List<NativeModule> createNativeModules(ReactApplicationContext reactContext) {
        List<NativeModule> modules = new ArrayList<>();
        modules.add(new DndModule(reactContext));
        return modules;
    }

    @Override
    public List<ViewManager> createViewManagers(ReactApplicationContext reactContext) {
        return Collections.emptyList();
    }
}
`;
            fs.writeFileSync(path.join(moduleDirPath, 'DndPackage.java'), dndPackageContent);

            return config;
        },
    ]);

    // Step 2: Register receivers and permissions in AndroidManifest.xml
    config = withAndroidManifest(config, (config) => {
        const manifest = config.modResults;
        const application = manifest.manifest.application?.[0];
        if (!application) return config;

        // --- Add required permissions ---
        if (!manifest.manifest['uses-permission']) {
            manifest.manifest['uses-permission'] = [];
        }
        const permissions = manifest.manifest['uses-permission'];

        // RECEIVE_BOOT_COMPLETED — needed so backgroundSync restarts after reboot
        if (!permissions.some(p => p.$?.['android:name'] === 'android.permission.RECEIVE_BOOT_COMPLETED')) {
            permissions.push({ $: { 'android:name': 'android.permission.RECEIVE_BOOT_COMPLETED' } });
        }

        // SCHEDULE_EXACT_ALARM — needed for AlarmManager.setExactAndAllowWhileIdle() on Android 12+
        if (!permissions.some(p => p.$?.['android:name'] === 'android.permission.SCHEDULE_EXACT_ALARM')) {
            permissions.push({ $: { 'android:name': 'android.permission.SCHEDULE_EXACT_ALARM' } });
        }

        // USE_EXACT_ALARM — alternative for Android 14+ where SCHEDULE_EXACT_ALARM may be restricted
        if (!permissions.some(p => p.$?.['android:name'] === 'android.permission.USE_EXACT_ALARM')) {
            permissions.push({ $: { 'android:name': 'android.permission.USE_EXACT_ALARM' } });
        }

        // --- Add DndAlarmReceiver ---
        const receivers = application.receiver || [];
        const dndReceiverAdded = receivers.some(
            (r) => r.$?.['android:name'] === '.DndAlarmReceiver'
        );

        if (!dndReceiverAdded) {
            if (!application.receiver) application.receiver = [];
            application.receiver.push({
                $: {
                    'android:name': '.DndAlarmReceiver',
                    'android:enabled': 'true',
                    'android:exported': 'false',
                },
                'intent-filter': [
                    {
                        action: [
                            { $: { 'android:name': 'com.adhanzen.DND_ACTIVATE' } },
                            { $: { 'android:name': 'com.adhanzen.DND_DEACTIVATE' } },
                        ],
                    },
                ],
            });
        }

        // --- Add DndBootReceiver ---
        const bootReceiverAdded = receivers.some(
            (r) => r.$?.['android:name'] === '.DndBootReceiver'
        );

        if (!bootReceiverAdded) {
            application.receiver.push({
                $: {
                    'android:name': '.DndBootReceiver',
                    'android:enabled': 'true',
                    'android:exported': 'true',
                },
                'intent-filter': [
                    {
                        action: [
                            { $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } },
                            { $: { 'android:name': 'android.intent.action.QUICKBOOT_POWERON' } }
                        ],
                    },
                ],
            });
        }

        return config;
    });

    // Step 3: Register the package in MainApplication (Kotlin — RN 0.81+)
    config = withMainApplication(config, (config) => {
        let contents = config.modResults.contents;

        // Skip if already added
        if (contents.includes('DndPackage')) {
            return config;
        }

        // Add import at the top (after package declaration)
        config.modResults.contents = mergeContents({
            tag: 'dnd-module-import',
            src: contents,
            newSrc: `import ${config.android?.package || 'com.adhanzen.app'}.DndPackage`,
            anchor: /^import /m,
            offset: 0,
            comment: '//',
        }).contents;

        // Add DndPackage() to the packages.apply block
        config.modResults.contents = config.modResults.contents.replace(
            /(PackageList\(this\)\.packages\.apply\s*\{[^}]*)(})/,
            '$1              add(DndPackage())\n            $2'
        );

        return config;
    });

    return config;
}

module.exports = withDndModule;
