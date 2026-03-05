# 📱 Home Screen Widget Architecture — Adhan Zen 96

## Overview

Home screen widgets showing the next prayer countdown require **native Android code** outside Expo's managed workflow.

## Recommended Approach

### Package: `react-native-android-widget`

```bash
npx expo install react-native-android-widget
```

### Implementation

1. **Widget Provider** (`src/widgets/NextPrayerWidget.tsx`):
   - Display: mosque name, next prayer name, countdown timer, adhan time
   - Uses `SharedPreferences` for data (written by the main RN app)

2. **Data Flow**:
   ```
   App launch → fetch prayer times → store in SharedPreferences
   Widget reads SharedPreferences → renders countdown
   Background task (AlarmManager) → updates widget every minute
   ```

3. **Required Changes to `app.json`**:
   ```json
   {
     "expo": {
       "plugins": [
         ["react-native-android-widget", {
           "widgets": [{
             "name": "NextPrayerWidget",
             "label": "Next Prayer",
             "minWidth": "250dp",
             "minHeight": "80dp",
             "updatePeriodMillis": 60000
           }]
         }]
       ]
     }
   }
   ```

4. **EAS Build Required**: Yes — this adds native Android code.

## iOS Widget (WidgetKit)

- Requires a **separate Swift WidgetKit extension**
- Not supportable from Expo managed workflow
- Best implemented as a standalone Xcode target sharing data via App Groups
