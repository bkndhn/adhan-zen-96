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
import { requestNotificationPermission, schedulePrayerNotifications, showPersistentNotification } from './src/native/notifications';

import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import { LanguageProvider, useLanguage } from './src/i18n/LanguageContext';
import { RamadanProvider } from './src/contexts/RamadanContext';
import { ThemeProvider, useTheme } from './src/theme/ThemeContext';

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

export type RootStackParamList = {
  Onboarding: undefined;
  MainTabs: undefined;
  MosqueAdmin: undefined;
  SuperAdmin: undefined;
  MosqueDetails: { locationId: string };
};

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator<RootStackParamList>();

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
            case 'Qibla': icon = '🧭'; break;
            case 'Qaza': icon = '📿'; break;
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
        name="Qibla"
        component={QiblaScreen}
        options={{ tabBarLabel: t('qibla') }}
      />
      <Tab.Screen
        name="Qaza"
        component={QazaScreen}
        options={{ tabBarLabel: t('tracker') }}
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
          />
        )}
      </Tab.Screen>
    </Tab.Navigator>
  );
};

const MainApp = () => {
  const [isOnboarded, setIsOnboarded] = useState<boolean | null>(null);
  const { isDark, colors } = useTheme();

  useEffect(() => {
    checkOnboarded().then((onboarded) => {
      setIsOnboarded(onboarded);
      if (onboarded) {
        // Register background sync + notifications on app start
        registerBackgroundSync().catch(console.error);
        requestNotificationPermission().catch(console.error);
      }
    });
  }, []);

  // DND access prompt — check on every app open
  useEffect(() => {
    const checkDndAccess = async () => {
      try {
        const dndEnabled = await AsyncStorage.getItem('dndEnabled');
        if (dndEnabled !== 'true') return; // User hasn't enabled DND feature

        const { status } = await Notifications.getPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert(
            '🔇 DND Access Required',
            'Adhan Zen needs notification access to manage Do Not Disturb mode during prayers. Please enable it in your device settings.',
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
      } catch { }
    };

    // Check on mount
    checkDndAccess();

    // Check when app returns to foreground
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') checkDndAccess();
    });
    return () => sub.remove();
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
              <MosqueAdminPanel onBack={() => navigation.goBack()} />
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
              <MainApp />
            </LanguageProvider>
          </RamadanProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
