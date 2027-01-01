import { Ionicons } from '@expo/vector-icons';
import React, { type ComponentRef, useEffect, useRef, useState } from 'react';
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
 *
 * Always keeps `children` (Expo Router `<Tabs>`) mounted underneath and renders the
 * gate as an opaque `StyleSheet.absoluteFill` overlay (`zIndex: 9999`) with DOM
 * `inert`/`aria-hidden` isolation so Expo Router's root navigator never unmounts or
 * remounts across auth state transitions.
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
  const childrenWrapRef = useRef<ComponentRef<typeof View>>(null);

  // Reset BYOK bypass whenever the signed-in user changes or signs out.
  useEffect(() => {
    setAllowByokBypass(false);
  }, [user?.uid]);

  const isGateActive =
    Platform.OS === 'web' &&
    firebaseConfigured &&
    process.env.EXPO_PUBLIC_WEB_REQUIRE_AUTH !== 'false';

  const authLoading = !authReady || !hydrated;
  const activeAccent = getPenpalAccent(activeLanguage, isDark);
  const onAccentText = isDark ? '#161412' : '#FFFFFF';
  const paperShadow = getPaperCardShadow(isDark);

  let gateContent: React.ReactNode = null;

  if (isGateActive) {
    // 1. Resolving Firebase auth session or fetching host-provisioned shared Gemini key
    if (authLoading || (user && webSharedKeyStatus === 'loading')) {
      gateContent = (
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
        </View>
      );
    } else if (!user) {
      // 2. Signed out -> welcoming stationery Google Sign-In card
      gateContent = (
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
        </>
      );
    } else if (
      webSharedKeyStatus === 'unauthorized' &&
      !allowByokBypass &&
      !settings.geminiApiKey.trim()
    ) {
      // 3. Signed in, not on host tester allowlist, and no personal Gemini key yet
      gateContent = (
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
        </>
      );
    }
  }

  const isBlocking = gateContent !== null;

  // Keep underlying tab DOM completely non-interactive and hidden from keyboard/AT while gated.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = childrenWrapRef.current as unknown as HTMLElement | null;
    if (!node) return;
    if ('inert' in node) {
      node.inert = isBlocking;
    }
    if (isBlocking) {
      node.setAttribute('aria-hidden', 'true');
    } else {
      node.removeAttribute('aria-hidden');
    }
  }, [isBlocking]);

  if (!isGateActive) {
    return <>{children}</>;
  }

  return (
    <View style={styles.container}>
      <View
        ref={childrenWrapRef}
        style={styles.childrenWrap}
        pointerEvents={isBlocking ? 'none' : 'auto'}
        accessibilityElementsHidden={isBlocking}
        importantForAccessibility={isBlocking ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>

      {isBlocking ? (
        <View
          style={[StyleSheet.absoluteFill, styles.overlay, { backgroundColor: colors.background }]}
          accessibilityViewIsModal>
          <ScrollView
            style={styles.overlayScroll}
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
                },
              ]}>
              <View style={styles.cardClip}>
                <View style={[styles.cardAccentBar, { backgroundColor: activeAccent }]} />
                <View style={styles.cardBody}>{gateContent}</View>
              </View>
            </View>
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    width: '100%',
    position: 'relative',
  },
  childrenWrap: {
    flex: 1,
    width: '100%',
  },
  overlay: {
    zIndex: 9999,
    elevation: 9999,
  },
  overlayScroll: {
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
  },
  cardClip: {
    width: '100%',
    borderRadius: Radius.lg - 1,
    overflow: 'hidden',
  },
  cardAccentBar: {
    width: '100%',
    height: 3.5,
  },
  cardBody: {
    width: '100%',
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
