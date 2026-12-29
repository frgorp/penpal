import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SpeechStatusBanner } from '@/components/SpeechStatusBanner';
import { getPenpalAccent } from '@/languages/registry';
import { AuthProvider } from '@/context/AuthContext';
import { PenpalProvider, usePenpal } from '@/context/PenpalContext';
import { useTheme } from '@/hooks/use-theme';

SplashScreen.preventAutoHideAsync().catch(() => {});

function PenpalTabsNavigator() {
  const { colors, isDark } = useTheme();
  const { hydrated, activeLanguage } = usePenpal();
  const activeAccent = getPenpalAccent(activeLanguage, isDark);

  useEffect(() => {
    if (hydrated) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [hydrated]);

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <SpeechStatusBanner />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: activeAccent,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarStyle: {
            backgroundColor: colors.backgroundPaper,
            borderTopColor: colors.border,
            ...(Platform.OS === 'web'
              ? {
                  height: 64,
                  paddingTop: 4,
                  paddingBottom: 4,
                }
              : {}),
          },
          ...(Platform.OS === 'web'
            ? {
                tabBarItemStyle: {
                  height: 56,
                  paddingVertical: 4,
                  justifyContent: 'center',
                },
                tabBarIconStyle: {
                  flexGrow: 0,
                  flexShrink: 0,
                  flexBasis: 'auto',
                  height: 26,
                  marginBottom: 2,
                },
              }
            : {}),
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: '600',
            ...(Platform.OS === 'web'
              ? {
                  lineHeight: 14,
                  flexShrink: 0,
                }
              : {}),
          },
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Talk',
            tabBarIcon: ({ focused, size }) => (
              <Ionicons
                name={focused ? 'mic' : 'mic-outline'}
                size={size}
                color={focused ? activeAccent : colors.textMuted}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="practice"
          options={{
            title: 'Practice',
            tabBarIcon: ({ focused, size }) => (
              <Ionicons
                name={focused ? 'sparkles' : 'sparkles-outline'}
                size={size}
                color={focused ? activeAccent : colors.textMuted}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="camera"
          options={{
            title: 'Lens',
            tabBarIcon: ({ focused, size }) => (
              <Ionicons
                name={focused ? 'scan' : 'scan-outline'}
                size={size}
                color={focused ? activeAccent : colors.textMuted}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="journal"
          options={{
            title: 'Journal',
            tabBarIcon: ({ focused, size }) => (
              <Ionicons
                name={focused ? 'book' : 'book-outline'}
                size={size}
                color={focused ? activeAccent : colors.textMuted}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: 'Settings',
            tabBarIcon: ({ focused, size }) => (
              <Ionicons
                name={focused ? 'options' : 'options-outline'}
                size={size}
                color={focused ? activeAccent : colors.textMuted}
              />
            ),
          }}
        />
      </Tabs>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <PenpalProvider>
          <PenpalTabsNavigator />
        </PenpalProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
