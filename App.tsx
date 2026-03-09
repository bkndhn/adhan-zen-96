import React, { useState, useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Text, ActivityIndicator, View, Animated, Alert, Platform, AppState } from 'react-native';
import * as Linking from 'expo-linking';
import * as Notifications from 'expo-notifications';

import { registerBackgroundSync } from './src/native/backgroundSync';
import { requestNotificationPermission, stopTonePreview } from './src/native/notifications';
import { registerPushToken } from './src/native/pushService';
import { checkAndPromptDndAccess } from './src/native/dndService';
import { prefetchMonthlyPrayerTimes } from './src/utils/offlineCache';
import { useAnalytics } from './src/hooks/useAnalytics';

import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { widgetTaskHandler } from './src/widgets/widgetTaskHandler';

registerWidgetTaskHandler(widgetTaskHandler);

import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { LanguageProvider, useLanguage } from './src/i18n/LanguageContext';
import { RamadanProvider } from './src/contexts/RamadanContext';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';
import { AuthProvider } from './src/contexts/AuthContext';

import { HomeScreen } from './src/screens/HomeScreen';
import { NearbyScreen } from './src/screens/NearbyScreen';
import { QiblaScreen } from './src/screens/QiblaScreen';
import { QazaScreen } from './src/screens/QazaScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { PrayerTrackerScreen } from './src/screens/PrayerTrackerScreen';
import { MosqueAdminPanel } from './src/screens/MosqueAdminPanel';
import { SuperAdminPanel } from './src/screens/SuperAdminPanel';
import { MosqueDetailsScreen } from './src/screens/MosqueDetailsScreen';
import { OnboardingFlow, checkOnboarded } from './src/screens/OnboardingFlow';
import { ErrorBoundary } from './src/components/ErrorBoundary';
import { MosqueMapScreen } from './src/screens/MosqueMapScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { AnalyticsDashboardScreen } from './src/screens/AnalyticsDashboardScreen';
import { TasbihScreen } from './src/screens/TasbihScreen';
import { ZakatCalculatorScreen } from './src/screens/ZakatCalculatorScreen';
import { IslamicCalendarScreen } from './src/screens/IslamicCalendarScreen';

export type RootStackParamList = {
  Onboarding: undefined;
  MainTabs: undefined;
  MosqueAdmin: undefined;
  SuperAdmin: undefined;
  MosqueDetails: { locationId: string };
  Profile: undefined;
  AnalyticsDashboard: { locationId: string; mosqueName: string };
  Tasbih: undefined;
  Zakat: undefined;
  IslamicCalendar: undefined;
};

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator<RootStackParamList>();

// Module-level ref for active foreground azaan/iqamah sound
let _activeForegroundSound: any = null;

export function stopActiveForegroundSound() {
  if (_activeForegroundSound) {
    try { _activeForegroundSound.stopAsync(); _activeForegroundSound.unloadAsync(); } catch { }
    _activeForegroundSound = null;
  }
  // Also stop any preview sound
  stopTonePreview().catch(() => { });
}

const TabNavigator = () => {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const { colors, isDark } = useTheme();
  const [selectedLocationId, setSelectedLocationId] = useState<string | undefined>(undefined);

  useEffect(() => {
    AsyncStorage.getItem('selectedLocationId').then((id) => {
      if (id) setSelectedLocationId(id);
    });
  }, []);

  const handleLocationSelect = async (locationId: string) => {
    setSelectedLocationId(locationId);
    await AsyncStorage.setItem('selectedLocationId', locationId);
  };

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.tabBarActive,
        tabBarInactiveTintColor: colors.tabBarInactive,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: colors.tabBarBg,
          borderTopWidth: 1,
          borderTopColor: colors.borderLight,
          elevation: 24,
          shadowColor: colors.shadow,
          shadowOffset: { width: 0, height: -4 },
          shadowOpacity: 0.08,
          shadowRadius: 8,
          height: 64 + insets.bottom,
          paddingBottom: 8 + insets.bottom,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '700',
          letterSpacing: 0.3,
        },
        tabBarItemStyle: {
          paddingVertical: 4,
        },
        tabBarIcon: ({ focused, color }) => {
          let icon = '';
          let size = focused ? 22 : 20;
          switch (route.name) {
            case 'Home': icon = '🏠'; break;
            case 'Nearby': icon = '🕌'; break;
            case 'Map': icon = '🗺️'; break;
            case 'Qibla': icon = '🧭'; break;
            case 'Tracker': icon = '📊'; break;
            case 'Settings': icon = '⚙️'; break;
          }
          return (
            <View style={{ alignItems: 'center', justifyContent: 'center', minWidth: 44, minHeight: 32 }}>
              {focused && (
                <View style={{
                  position: 'absolute',
                  top: -4,
                  width: 28,
                  height: 3,
                  borderRadius: 2,
                  backgroundColor: colors.primary,
                }} />
              )}
              <Text style={{ fontSize: size, opacity: focused ? 1 : 0.7 }}>{icon}</Text>
            </View>
          );
        },
      })}
    >
      <Tab.Screen
        name="Home"
        options={{ tabBarLabel: t('home') }}
      >
        {() => (
          <HomeScreen
            selectedLocationId={selectedLocationId}
            onLocationSelect={handleLocationSelect}
          />
        )}
      </Tab.Screen>
      <Tab.Screen
        name="Nearby"
        options={{ tabBarLabel: t('nearby') }}
      >
        {({ navigation }) => (
          <NearbyScreen
            onLocationSelect={handleLocationSelect}
            onNavigateToHome={() => navigation.navigate('Home')}
            onMosqueDetails={(id) => {
              navigation.getParent()?.navigate('MosqueDetails', { locationId: id });
            }}
          />
        )}
      </Tab.Screen>
      <Tab.Screen
        name="Map"
        options={{ tabBarLabel: 'Map' }}
      >
        {({ navigation }) => (
          <MosqueMapScreen
            onLocationSelect={handleLocationSelect}
            onNavigateToHome={() => navigation.navigate('Home')}
            onMosqueDetails={(id) => {
              navigation.getParent()?.navigate('MosqueDetails', { locationId: id });
            }}
          />
        )}
      </Tab.Screen>
      <Tab.Screen
        name="Qibla"
        component={QiblaScreen}
        options={{ tabBarLabel: t('qibla') }}
      />
      <Tab.Screen
        name="Tracker"
        component={PrayerTrackerScreen}
        options={{ tabBarLabel: 'Tracker' }}
      />
      <Tab.Screen
        name="Settings"
        options={{ tabBarLabel: t('settings') }}
      >
        {({ navigation }) => (
          <SettingsScreen
            onOpenAdmin={() => navigation.getParent()?.navigate('MosqueAdmin')}
            onOpenSuperAdmin={() => navigation.getParent()?.navigate('SuperAdmin')}
            onOpenProfile={() => navigation.getParent()?.navigate('Profile')}
          />
        )}
      </Tab.Screen>
    </Tab.Navigator>
  );
};

const MainApp = () => {
  const [isOnboarded, setIsOnboarded] = useState<boolean | null>(null);
  const { isDark, colors } = useTheme();
  const { trackEvent } = useAnalytics();

  useEffect(() => {
    checkOnboarded().then((onboarded) => {
      setIsOnboarded(onboarded);
      if (onboarded) {
        // Register background sync + notifications + push token on app start
        registerBackgroundSync().catch(console.error);
        requestNotificationPermission().catch(console.error);
        registerPushToken().catch(console.error);

        // Check DND access permission
        checkAndPromptDndAccess().catch(console.error);

        // Prefetch monthly prayer data for offline use
        AsyncStorage.getItem('selectedLocationId').then(id => {
          if (id) {
            prefetchMonthlyPrayerTimes(id).catch(() => { });
            trackEvent('app_open', id);
          } else {
            trackEvent('app_open');
          }
        });
      }
    });
  }, []);

  // Notification permission prompt — always check, rate-limited to avoid annoyance
  useEffect(() => {
    let lastPromptTime = 0;
    const PROMPT_INTERVAL = 30 * 60 * 1000; // 30 minutes

    const checkNotifPermission = async () => {
      try {
        const now = Date.now();
        if (now - lastPromptTime < PROMPT_INTERVAL) return;

        const { status } = await Notifications.getPermissionsAsync();
        if (status !== 'granted') {
          const { status: newStatus } = await Notifications.requestPermissionsAsync();
          if (newStatus !== 'granted') {
            lastPromptTime = now;
            Alert.alert(
              '🔔 Notification Permission Required',
              'Adhan Zen needs notification access to send Adhan alerts, Iqamah reminders, and manage Do Not Disturb during prayers. Please enable notifications.',
              [
                {
                  text: 'Open Settings', onPress: () => {
                    if (Platform.OS === 'android') {
                      Linking.openSettings();
                    } else {
                      Linking.openURL('app-settings:');
                    }
                  }
                },
                { text: 'Later', style: 'cancel' },
              ],
              { cancelable: true }
            );
          }
        }
      } catch { }
    };

    // Check on mount
    checkNotifPermission();

    // Check when app returns to foreground (also re-check DND)
    // Also stop any playing foreground sound when app goes to background (power button pressed)
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        checkNotifPermission();
        checkAndPromptDndAccess().catch(console.error);
      } else if (state === 'background' || state === 'inactive') {
        // Stop any foreground azaan/iqamah sound when user presses power button or switches away
        stopActiveForegroundSound();
      }
    });

    // Foreground notification listener — plays custom tone when adhan/iqamah notification fires
    // Since shouldPlaySound is always true, the channel sound will start playing immediately.
    // For 'custom'/'user' tones, we dismiss the notification to stop channel sound, then play our own audio.
    // For 'default' tone, we do nothing — the channel sound is the desired system default.
    // DND is handled entirely by native AlarmManager + BroadcastReceiver (no JS needed)
    const dndSub = Notifications.addNotificationReceivedListener(async (notification) => {
      const data = notification.request.content.data;
      if (!data) return;

      // Handle custom tone playback for adhan/iqamah in foreground
      if ((data.type === 'adhan_alert' || data.type === 'iqamah_reminder') && !data.dndActive) {
        const toneType = data.toneType;
        // Only override for 'custom' (app default) and 'user' (user picked)
        // 'default' tone is handled by the notification channel sound — don't interfere
        if (toneType === 'custom' || toneType === 'user') {
          // Dismiss the notification immediately to stop the channel sound from playing
          try {
            await Notifications.dismissNotificationAsync(notification.request.identifier);
          } catch { }

          try {
            const { Audio } = require('expo-av');
            await Audio.setAudioModeAsync({
              allowsRecordingIOS: false,
              staysActiveInBackground: true,
              playsInSilentModeIOS: true,
              shouldDuckAndroid: false,
              playThroughEarpieceAndroid: false,
            });

            let sound: any;
            if (toneType === 'custom') {
              const asset = require('./assets/sounds/azaan_default.mp3');
              const result = await Audio.Sound.createAsync(asset);
              sound = result.sound;
            } else if (toneType === 'user') {
              const uriKey = data.type === 'adhan_alert' ? 'userToneAdhanUri' : 'userToneIqamahUri';
              const uri = await AsyncStorage.getItem(uriKey);
              if (uri) {
                const result = await Audio.Sound.createAsync({ uri });
                sound = result.sound;
              }
            }

            if (sound) {
              _activeForegroundSound = sound;
              await sound.playAsync();
              sound.setOnPlaybackStatusUpdate((status: any) => {
                if (status.didJustFinish) {
                  sound.unloadAsync().catch(() => { });
                  if (_activeForegroundSound === sound) _activeForegroundSound = null;
                }
              });
              setTimeout(async () => {
                try { await sound.stopAsync(); await sound.unloadAsync(); } catch { }
                if (_activeForegroundSound === sound) _activeForegroundSound = null;
              }, 30000);
            }
          } catch (err) {
            console.error('Foreground tone playback error:', err);
          }
        }
      } else if (data.type === 'admin_push') {
        // Dismiss system heads-up and show an in-app popup
        try {
          await Notifications.dismissNotificationAsync(notification.request.identifier);
        } catch { }
        Alert.alert(
          notification.request.content.title || 'New Announcement',
          notification.request.content.body || '',
          [{ text: 'Close', style: 'cancel' }]
        );
      }
    });

    return () => {
      sub.remove();
      dndSub.remove();
    };
  }, []);

  if (isOnboarded === null) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f0fdf4' }}>
        <View style={{
          backgroundColor: '#fff', borderRadius: 24, padding: 40,
          alignItems: 'center', elevation: 4,
          shadowColor: '#059669', shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.1, shadowRadius: 12,
        }}>
          <ActivityIndicator size="large" color="#059669" />
          <Text style={{ marginTop: 16, color: '#059669', fontSize: 16, fontWeight: '600' }}>
            ☪ Adhan Zen
          </Text>
        </View>
      </View>
    );
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'light'} />
      <NavigationContainer>
        <Stack.Navigator
          initialRouteName={isOnboarded ? 'MainTabs' : 'Onboarding'}
          screenOptions={{ headerShown: false }}
        >
          <Stack.Screen name="Onboarding">
            {({ navigation }) => (
              <OnboardingFlow
                onComplete={() => {
                  setIsOnboarded(true);
                  navigation.reset({ index: 0, routes: [{ name: 'MainTabs' }] });
                }}
              />
            )}
          </Stack.Screen>
          <Stack.Screen name="MainTabs" component={TabNavigator} />
          <Stack.Screen name="MosqueAdmin">
            {({ navigation }) => (
              <MosqueAdminPanel
                onBack={() => navigation.goBack()}
                onOpenAnalytics={(locationId, mosqueName) =>
                  navigation.navigate('AnalyticsDashboard', { locationId, mosqueName })
                }
              />
            )}
          </Stack.Screen>
          <Stack.Screen name="SuperAdmin">
            {({ navigation }) => (
              <SuperAdminPanel onBack={() => navigation.goBack()} />
            )}
          </Stack.Screen>
          <Stack.Screen name="MosqueDetails">
            {({ navigation, route }) => (
              <MosqueDetailsScreen
                locationId={(route.params as any)?.locationId}
                onBack={() => navigation.goBack()}
                onSelectForPrayer={async (id) => {
                  await AsyncStorage.setItem('selectedLocationId', id);
                  navigation.navigate('MainTabs');
                }}
              />
            )}
          </Stack.Screen>
          <Stack.Screen name="Profile">
            {({ navigation }) => (
              <ProfileScreen onBack={() => navigation.goBack()} />
            )}
          </Stack.Screen>
          <Stack.Screen name="AnalyticsDashboard">
            {({ navigation, route }) => (
              <AnalyticsDashboardScreen
                locationId={(route.params as any)?.locationId}
                mosqueName={(route.params as any)?.mosqueName || 'Mosque'}
                onBack={() => navigation.goBack()}
              />
            )}
          </Stack.Screen>
          <Stack.Screen name="Tasbih">
            {({ navigation }) => <TasbihScreen onBack={() => navigation.goBack()} />}
          </Stack.Screen>
          <Stack.Screen name="Zakat">
            {({ navigation }) => <ZakatCalculatorScreen onBack={() => navigation.goBack()} />}
          </Stack.Screen>
          <Stack.Screen name="IslamicCalendar">
            {({ navigation }) => <IslamicCalendarScreen onBack={() => navigation.goBack()} />}
          </Stack.Screen>
        </Stack.Navigator>
      </NavigationContainer>
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <ThemeProvider>
          <RamadanProvider>
            <LanguageProvider>
              <AuthProvider>
                <MainApp />
              </AuthProvider>
            </LanguageProvider>
          </RamadanProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
