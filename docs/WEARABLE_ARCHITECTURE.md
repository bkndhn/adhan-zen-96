# ⌚ Wearable Companion Architecture — Adhan Zen 96

## Overview

Wearable apps (Apple Watch / WearOS) deliver prayer alerts directly on the wrist. Both platforms require **separate native projects** since React Native does not run on wearables.

## Apple Watch (watchOS)

### Approach: SwiftUI WatchKit App
- **Language**: Swift + SwiftUI
- **Shared Data**: Use **WatchConnectivity** framework to sync prayer times from the paired iPhone app
- **Notifications**: Schedule local `UNNotificationRequest` on the watch using synced times
- **Complications**: Show next prayer countdown directly on the watch face

### Key Components
| Component | Purpose |
|-----------|---------|
| `ContentView.swift` | Main watch interface with prayer list |
| `PrayerComplication.swift` | Watch face complication showing next prayer |
| `WatchSessionDelegate` | Handles iPhone ↔ Watch communication |
| `PrayerNotificationManager` | Schedules haptic + audio alerts |

### Data Flow
```
iPhone app → WatchConnectivity → Watch app → local notifications
```

## WearOS (Wear OS by Google)

### Approach: Jetpack Compose for Wear OS
- **Language**: Kotlin + Compose
- **Shared Data**: Use **DataClient** from Wearable Data Layer API
- **Notifications**: Standard Android `NotificationManager` on Wear
- **Tiles**: Show next prayer in a Wear OS Tile (similar to widgets)

### Key Components
| Component | Purpose |
|-----------|---------|
| `PrayerWearActivity.kt` | Main Wear UI with prayer cards |
| `PrayerTileService.kt` | Wear OS Tile showing countdown |
| `DataSyncService.kt` | Syncs times from phone |
| `PrayerAlarmReceiver.kt` | Scheduled prayer alerts |

## Recommended Timeline

1. **Phase 1**: Ship the core mobile app with push notifications
2. **Phase 2**: Build WearOS companion (larger Android user base)
3. **Phase 3**: Build watchOS companion (premium feature)

> **Note**: Both wearable projects live outside the React Native codebase as separate native projects that share data via platform-specific sync APIs.
