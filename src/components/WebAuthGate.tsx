import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { TactilePressable } from '@/components/Motion';
import { PenpalAvatar } from '@/components/PenpalAvatar';
import {
  Fonts,
  getPaperCardShadow,
  Radius,
  Spacing,
} from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { getPenpalAccent } from '@/languages/registry';

interface WebAuthGateProps {
  children: React.ReactNode;
}

/**
 * Full-screen warm stationery sign-in gate for hosted Web deployments.
 *
 * Only activates when `Platform.OS === 'web'`, Firebase is configured, and
 * `EXPO_PUBLIC_WEB_REQUIRE_AUTH !== 'false'`. On native platforms or unconfigured
 * local/offline Web builds, renders `children` directly with zero blocking.
 */
export function WebAuthGate({ children }: WebAuthGateProps) {
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const {
    firebaseConfigured,
    authReady,
    signingIn,
    user,
    authError,
    signInWithGoogle,
    signOut,
  } = useAuth();
  const {
    hydrated,
    settings,
    activeLanguage,
    webSharedKeyStatus,
  } = usePenpal();

  const [allowByokBypass, setAllowByokBypass] = useState(false);

  // Reset BYOK bypass whenever the signed-in user changes or signs out.
  useEffect(() => {
    setAllowByokBypass(false);
  }, [user?.uid]);

  const isGateActive =
    Platform.OS === 'web' &&
    firebaseConfigured &&
    process.env.EXPO_PUBLIC_WEB_REQUIRE_AUTH !== 'false';

  if (!isGateActive) {
    return <>{children}</>;
  }

  const authLoading = !authReady || !hydrated;
  const activeAccent = getPenpalAccent(activeLanguage, isDark);
  const onAccentText = isDark ? '#161412' : '#FFFFFF';
  const paperShadow = getPaperCardShadow(isDark);

  const renderCardFrame = (content: React.ReactNode) => (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View
          style={[
            styles.card,
            paperShadow,
            {
              backgroundColor: colors.backgroundPaper,
              borderColor: colors.border,
              borderTopColor: activeAccent,
            },
          ]}>
          {content}
        </View>
      </ScrollView>
    </View>
  );

  // 1. Resolving Firebase auth session or fetching host-provisioned shared Gemini key
  if (authLoading || (user && webSharedKeyStatus === 'loading')) {
    return renderCardFrame(
      <View style={styles.loadingWrap}>
        <PenpalAvatar language={activeLanguage} expression="happy" size={68} />
        <ActivityIndicator
          size="small"
          color={activeAccent}
          style={styles.loadingSpinner}
        />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
          {ui.webAuth.checkingAccess}
        </Text>
      </View>,
    );
  }

  // 2. Signed out -> welcoming stationery Google Sign-In card
  if (!user) {
    return renderCardFrame(
      <>
        <View style={styles.avatarTrio} accessibilityLabel="Penpal friends">
          <View style={styles.avatarSideLeft}>
            <PenpalAvatar language="fr" expression="happy" size={52} />
          </View>
          <View style={styles.avatarCenter}>
            <PenpalAvatar language="ja" expression="happy" size={68} />
          </View>
          <View style={styles.avatarSideRight}>
            <PenpalAvatar language="zh-TW" expression="happy" size={52} />
          </View>
        </View>

        <Text style={[styles.title, { color: colors.text }]}>
          {ui.webAuth.title}
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {ui.webAuth.subtitle}
        </Text>

        {authError ? (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: colors.dangerSoft,
              },
            ]}>
            <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
            <Text style={[styles.errorText, { color: colors.danger }]}>
              {authError}
            </Text>
          </View>
        ) : null}

        <TactilePressable
          depth="chunky"
          haptic="light"
          disabled={signingIn}
          onPress={() => {
            void signInWithGoogle();
          }}
          accessibilityRole="button"
          accessibilityLabel={signingIn ? ui.webAuth.signingIn : ui.webAuth.signInCta}
          style={[
            styles.primaryBtn,
            {
              backgroundColor: activeAccent,
              opacity: signingIn ? 0.76 : 1,
            },
          ]}>
          {signingIn ? (
            <ActivityIndicator size="small" color={onAccentText} />
          ) : (
            <Ionicons name="logo-google" size={18} color={onAccentText} />
          )}
          <Text style={[styles.primaryBtnText, { color: onAccentText }]}>
            {signingIn ? ui.webAuth.signingIn : ui.webAuth.signInCta}
          </Text>
        </TactilePressable>
      </>,
    );
  }

  // 3. Signed in, not on host tester allowlist, and no personal Gemini key yet
  if (
    webSharedKeyStatus === 'unauthorized' &&
    !allowByokBypass &&
    !settings.geminiApiKey.trim()
  ) {
    return renderCardFrame(
      <>
        <View style={styles.singleAvatarWrap}>
          <PenpalAvatar language={activeLanguage} expression="confused" size={64} />
        </View>

        <Text style={[styles.title, { color: colors.text }]}>
          {ui.webAuth.notAllowedTitle}
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {fmt(ui.webAuth.notAllowedBody, { email: user.email ?? '' })}
        </Text>

        {authError ? (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: colors.dangerSoft,
              },
            ]}>
            <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
            <Text style={[styles.errorText, { color: colors.danger }]}>
              {authError}
            </Text>
          </View>
        ) : null}

        <View style={styles.actionsStack}>
          <TactilePressable
            depth="chunky"
            haptic="light"
            onPress={() => setAllowByokBypass(true)}
            accessibilityRole="button"
            accessibilityLabel={ui.webAuth.useOwnKeyCta}
            style={[
              styles.primaryBtn,
              {
                backgroundColor: activeAccent,
              },
            ]}>
            <Ionicons name="key-outline" size={17} color={onAccentText} />
            <Text style={[styles.primaryBtnText, { color: onAccentText }]}>
              {ui.webAuth.useOwnKeyCta}
            </Text>
          </TactilePressable>

          <TactilePressable
            haptic="selection"
            onPress={() => {
              void signOut();
            }}
            accessibilityRole="button"
            accessibilityLabel={ui.webAuth.signOutCta}
            style={[
              styles.secondaryBtn,
              {
                backgroundColor: colors.backgroundElement,
                borderColor: colors.border,
              },
            ]}>
            <Ionicons name="log-out-outline" size={16} color={colors.textSecondary} />
            <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
              {ui.webAuth.signOutCta}
            </Text>
          </TactilePressable>
        </View>
      </>,
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    width: '100%',
  },
  scrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderTopWidth: 3,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xxl,
    alignItems: 'center',
  },
  loadingWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
  },
  loadingSpinner: {
    marginTop: Spacing.lg,
  },
  loadingText: {
    marginTop: Spacing.md,
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  avatarTrio: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    marginBottom: Spacing.lg,
  },
  avatarSideLeft: {
    marginRight: -10,
    marginBottom: 4,
    zIndex: 1,
  },
  avatarCenter: {
    zIndex: 2,
  },
  avatarSideRight: {
    marginLeft: -10,
    marginBottom: 4,
    zIndex: 1,
  },
  singleAvatarWrap: {
    marginBottom: Spacing.lg,
  },
  title: {
    fontFamily: Fonts?.serif,
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: Spacing.xl,
  },
  errorBanner: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    marginBottom: Spacing.lg,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  actionsStack: {
    width: '100%',
    gap: Spacing.sm + 2,
  },
  primaryBtn: {
    width: '100%',
    minHeight: 50,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryBtn: {
    width: '100%',
    minHeight: 46,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
