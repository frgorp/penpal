import { Ionicons } from '@expo/vector-icons';
import * as Font from 'expo-font';
import { DarkTheme, DefaultTheme, Tabs, ThemeProvider } from 'expo-router';
import { BottomTabBar, type BottomTabBarProps } from 'expo-router/js-tabs';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect, useMemo } from 'react';
import { Easing, Platform, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { SMOOTH_EASING, TactilePressable } from '@/components/Motion';
import { SpeechStatusBanner } from '@/components/SpeechStatusBanner';
import { WebAuthGate } from '@/components/WebAuthGate';
import { MaxContentWidth } from '@/constants/theme';
import { AuthProvider } from '@/context/AuthContext';
import { PenpalProvider, usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { getPenpalAccent } from '@/languages/registry';

SplashScreen.preventAutoHideAsync().catch(() => {});

// Bust any browser cache poisoned by earlier deploys that rewrote missing
// `/assets/node_modules/.../Ionicons.*.ttf` requests to `200 text/html` with
// `immutable`. Registering `'ionicons'` synchronously at module scope populates
// `expo-font`'s `loadPromises['ionicons']` before any `<Ionicons>` child mounts,
// so icon components never fetch the poisoned Metro asset URL.
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  void Font.loadAsync({ ionicons: '/fonts/ionicons-v2.ttf' }).catch(() => {});
}

function AnimatedTabIcon({
  focused,
  activeName,
  inactiveName,
  size,
  activeColor,
  inactiveColor,
}: {
  focused: boolean;
  activeName: keyof typeof Ionicons.glyphMap;
  inactiveName: keyof typeof Ionicons.glyphMap;
  size: number;
  activeColor: string;
  inactiveColor: string;
}) {
  const scale = useSharedValue(focused ? 1.08 : 1);
  const pillOpacity = useSharedValue(focused ? 1 : 0);

  useEffect(() => {
    scale.value = withSpring(focused ? 1.08 : 1, {
      damping: 14,
      stiffness: 260,
      mass: 0.6,
    });
    pillOpacity.value = withTiming(focused ? 1 : 0, {
      duration: 180,
      easing: SMOOTH_EASING,
    });
  }, [focused, pillOpacity, scale]);

  const iconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const pillStyle = useAnimatedStyle(() => ({
    opacity: pillOpacity.value,
    transform: [{ scaleX: 0.75 + 0.25 * pillOpacity.value }],
  }));

  return (
    <Animated.View style={[styles.tabIconWrap, iconStyle]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.tabActivePill,
          { backgroundColor: `${activeColor}1C` },
          pillStyle,
        ]}
      />
      <Ionicons
        name={focused ? activeName : inactiveName}
        size={size}
        color={focused ? activeColor : inactiveColor}
      />
    </Animated.View>
  );
}

type TabScreenOptions = Exclude<
  React.ComponentProps<typeof Tabs>['screenOptions'],
  ((...args: never[]) => unknown) | undefined
>;
type TabBarButtonProps = Parameters<NonNullable<TabScreenOptions['tabBarButton']>>[0];

function TactileTabBarButton({
  ref: _ref,
  href: _href,
  hoverEffect: _hoverEffect,
  pressColor: _pressColor,
  pressOpacity: _pressOpacity,
  style,
  children,
  ...rest
}: TabBarButtonProps) {
  return (
    <TactilePressable
      {...rest}
      pressedScale={0.92}
      pressedOpacity={0.85}
      style={style}>
      {children}
    </TactilePressable>
  );
}

const renderTabBarButton = (props: TabBarButtonProps) => (
  <TactileTabBarButton {...props} />
);

function WebCenteredTabBar(props: BottomTabBarProps) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.webTabBarOuter,
        {
          backgroundColor: colors.backgroundPaper,
          borderTopColor: colors.border,
        },
        Platform.OS === 'web'
          ? ({
              paddingBottom: 'env(safe-area-inset-bottom, 0px)',
            } as unknown as ViewStyle)
          : { paddingBottom: props.insets.bottom },
      ]}>
      <BottomTabBar {...props} />
    </View>
  );
}

const renderWebCenteredTabBar = (props: BottomTabBarProps) => (
  <WebCenteredTabBar {...props} />
);

function PenpalTabsNavigator() {
  const { colors, isDark } = useTheme();
  const { ui } = useI18n();
  const { hydrated, activeLanguage } = usePenpal();
  const activeAccent = getPenpalAccent(activeLanguage, isDark);

  useEffect(() => {
    if (hydrated) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [hydrated]);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});

    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.backgroundColor = colors.background;
      document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
      document.body.style.backgroundColor = colors.background;
      const rootEl = document.getElementById('root');
      if (rootEl) {
        rootEl.style.backgroundColor = colors.background;
      }

      const themeMetas = Array.from(
        document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'),
      );
      let hasFallbackMeta = false;
      for (const meta of themeMetas) {
        const media = (meta.getAttribute('media') ?? '').toLowerCase();
        if (media.includes('prefers-color-scheme: light')) {
          if (!isDark) {
            meta.setAttribute('content', colors.background);
          }
        } else if (media.includes('prefers-color-scheme: dark')) {
          if (isDark) {
            meta.setAttribute('content', colors.background);
          }
        } else {
          meta.setAttribute('content', colors.background);
          hasFallbackMeta = true;
        }
      }
      if (!hasFallbackMeta) {
        const meta = document.createElement('meta');
        meta.setAttribute('name', 'theme-color');
        meta.setAttribute('content', colors.background);
        document.head.appendChild(meta);
      }
    }
  }, [colors.background, isDark]);

  const navTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      dark: isDark,
      colors: {
        ...base.colors,
        primary: activeAccent,
        background: colors.background,
        card: colors.backgroundPaper,
        text: colors.text,
        border: colors.border,
        notification: activeAccent,
      },
    };
  }, [activeAccent, colors.background, colors.backgroundPaper, colors.border, colors.text, isDark]);

  return (
    <ThemeProvider value={navTheme}>
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <WebAuthGate>
          <SpeechStatusBanner />
          <Tabs
            tabBar={Platform.OS === 'web' ? renderWebCenteredTabBar : undefined}
            screenOptions={{
              headerShown: false,
              animation: 'shift',
              sceneStyle: {
                backgroundColor: colors.background,
              },
              transitionSpec: {
                animation: 'timing',
                config: {
                  duration: 210,
                  easing: Easing.out(Easing.cubic),
                },
              },
              tabBarButton: renderTabBarButton,
              tabBarActiveTintColor: activeAccent,
              tabBarInactiveTintColor: colors.textMuted,
              tabBarStyle: {
                backgroundColor: Platform.OS === 'web' ? 'transparent' : colors.backgroundPaper,
                borderTopColor: Platform.OS === 'web' ? 'transparent' : colors.border,
                ...(Platform.OS === 'web'
                  ? {
                      borderTopWidth: 0,
                      elevation: 0,
                      width: '100%',
                      maxWidth: MaxContentWidth,
                      alignSelf: 'center',
                      height: 64,
                      paddingTop: 4,
                      paddingBottom: 4,
                    }
                  : {}),
              },
              ...(Platform.OS === 'web'
                ? {
                    tabBarLabelPosition: 'below-icon',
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
            title: ui.tabs.talk,
            tabBarIcon: ({ focused, size }) => (
              <AnimatedTabIcon
                focused={focused}
                activeName="mic"
                inactiveName="mic-outline"
                size={size}
                activeColor={activeAccent}
                inactiveColor={colors.textMuted}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="practice"
          options={{
            title: ui.tabs.practice,
            tabBarIcon: ({ focused, size }) => (
              <AnimatedTabIcon
                focused={focused}
                activeName="sparkles"
                inactiveName="sparkles-outline"
                size={size}
                activeColor={activeAccent}
                inactiveColor={colors.textMuted}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="camera"
          options={{
            title: ui.tabs.lens,
            tabBarIcon: ({ focused, size }) => (
              <AnimatedTabIcon
                focused={focused}
                activeName="scan"
                inactiveName="scan-outline"
                size={size}
                activeColor={activeAccent}
                inactiveColor={colors.textMuted}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="journal"
          options={{
            title: ui.tabs.journal,
            tabBarIcon: ({ focused, size }) => (
              <AnimatedTabIcon
                focused={focused}
                activeName="book"
                inactiveName="book-outline"
                size={size}
                activeColor={activeAccent}
                inactiveColor={colors.textMuted}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="settings"
          options={{
            title: ui.tabs.settings,
            tabBarIcon: ({ focused, size }) => (
              <AnimatedTabIcon
                focused={focused}
                activeName="options"
                inactiveName="options-outline"
                size={size}
                activeColor={activeAccent}
                inactiveColor={colors.textMuted}
              />
            ),
          }}
        />
        </Tabs>
        </WebAuthGate>
      </View>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const { colors } = useTheme();
  return (
    <SafeAreaProvider style={{ backgroundColor: colors.background }}>
      <AuthProvider>
        <PenpalProvider>
          <PenpalTabsNavigator />
        </PenpalProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
  },
  webTabBarOuter: {
    width: '100%',
    alignItems: 'center',
    flexShrink: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  tabIconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 42,
    height: 28,
  },
  tabActivePill: {
    position: 'absolute',
    width: 42,
    height: 28,
    borderRadius: 14,
  },
});
