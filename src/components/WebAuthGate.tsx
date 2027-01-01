import { Ionicons } from '@expo/vector-icons';
import React, { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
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
import { CLOUD_ENCRYPTION_MIN_PASSPHRASE_LENGTH } from '@/utils/cloudEncryption';
import {
  isWebAuthGateActive,
  resolveWebAuthGateStage,
} from '@/utils/webAuthGate';

interface WebAuthGateProps {
  children: React.ReactNode;
}

/**
 * Full-screen warm stationery sign-in & E2EE passcode gate for hosted Web deployments.
 *
 * Only activates when `Platform.OS === 'web'`, Firebase is configured, and
 * `EXPO_PUBLIC_WEB_REQUIRE_AUTH !== 'false'`. On native platforms or unconfigured
 * local/offline Web builds, renders `children` directly with zero blocking.
 *
 * Always keeps `children` (Expo Router `<Tabs>`) mounted underneath and renders the
 * gate as an opaque `StyleSheet.absoluteFill` overlay (`zIndex: 9999`) with DOM
 * `inert`/`aria-hidden` isolation so Expo Router's root navigator never unmounts or
 * remounts across auth or passcode state transitions.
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
    cloudEncryptionState,
    cloudSyncStatus,
    cloudSyncError,
    syncNow,
    setupCloudEncryption,
    unlockCloudSync,
    deleteAllUserData,
  } = usePenpal();

  const [allowByokBypass, setAllowByokBypass] = useState(false);
  const [passphraseInput, setPassphraseInput] = useState('');
  const [confirmPassphraseInput, setConfirmPassphraseInput] = useState('');
  const [revealPassphrase, setRevealPassphrase] = useState(false);
  const [passphraseSubmitting, setPassphraseSubmitting] = useState(false);
  const [passphraseError, setPassphraseError] = useState<string | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resettingVault, setResettingVault] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const childrenWrapRef = useRef<ComponentRef<typeof View>>(null);
  const confirmInputRef = useRef<ComponentRef<typeof TextInput>>(null);

  // Reset BYOK bypass whenever the signed-in user changes or signs out.
  useEffect(() => {
    setAllowByokBypass(false);
  }, [user?.uid]);

  // Clear local passphrase & confirmation state whenever user or encryption stage changes
  // so passphrases never linger in React state after unlock, lock, or sign-out.
  useEffect(() => {
    setPassphraseInput('');
    setConfirmPassphraseInput('');
    setPassphraseError(null);
    setRevealPassphrase(false);
    setResetConfirmOpen(false);
    setResetError(null);
  }, [user?.uid, cloudEncryptionState]);

  const isGateActive = isWebAuthGateActive({
    platformOs: Platform.OS,
    firebaseConfigured,
    requireAuthEnv: process.env.EXPO_PUBLIC_WEB_REQUIRE_AUTH,
  });

  const stage = resolveWebAuthGateStage({
    isGateActive,
    authReady,
    hydrated,
    hasUser: Boolean(user),
    webSharedKeyStatus,
    allowByokBypass,
    hasManualGeminiKey: settings.geminiApiKey.trim().length > 0,
    cloudEncryptionState,
    cloudSyncStatus,
  });

  const activeAccent = getPenpalAccent(activeLanguage, isDark);
  const onAccentText = isDark ? '#161412' : '#FFFFFF';
  const paperShadow = getPaperCardShadow(isDark);
  const accountLabel =
    user?.email || user?.displayName || ui.settings.googleAccountFallback;

  const handleSubmitPassphrase = async () => {
    if (passphraseSubmitting || resettingVault) return;
    setPassphraseError(null);

    if (stage === 'setup_passcode') {
      if (passphraseInput.length < CLOUD_ENCRYPTION_MIN_PASSPHRASE_LENGTH) {
        setPassphraseError(ui.settings.e2eePassphraseTooShort);
        return;
      }
      if (passphraseInput !== confirmPassphraseInput) {
        setPassphraseError(ui.settings.e2eePassphraseMismatch);
        return;
      }
      setPassphraseSubmitting(true);
      try {
        const res = await setupCloudEncryption(passphraseInput);
        if (!res.ok) {
          setPassphraseError(
            res.errorCode === 'invalid_passphrase'
              ? ui.settings.e2eePassphraseTooShort
              : (res.error ?? ui.settings.e2eeWrongPassphrase),
          );
        } else {
          setPassphraseInput('');
          setConfirmPassphraseInput('');
          setRevealPassphrase(false);
        }
      } finally {
        setPassphraseSubmitting(false);
      }
      return;
    }

    if (stage === 'unlock_passcode') {
      if (!passphraseInput) {
        setPassphraseError(ui.settings.e2eeWrongPassphrase);
        return;
      }
      setPassphraseSubmitting(true);
      try {
        const res = await unlockCloudSync(passphraseInput);
        if (!res.ok) {
          setPassphraseError(
            res.errorCode === 'wrong_passphrase'
              ? ui.settings.e2eeWrongPassphrase
              : (res.error ?? ui.settings.e2eeWrongPassphrase),
          );
        } else {
          setPassphraseInput('');
          setRevealPassphrase(false);
        }
      } finally {
        setPassphraseSubmitting(false);
      }
    }
  };

  const handleConfirmResetVault = async () => {
    if (resettingVault || passphraseSubmitting) return;
    setResettingVault(true);
    setResetError(null);
    try {
      const res = await deleteAllUserData();
      if (!res.ok) {
        setResetError(res.error ?? ui.webAuth.vaultErrorBody);
        return;
      }
      setResetConfirmOpen(false);
      setPassphraseInput('');
      setConfirmPassphraseInput('');
      setPassphraseError(null);
      setRevealPassphrase(false);
    } finally {
      setResettingVault(false);
    }
  };

  const renderAccountPill = () => (
    <View
      style={[
        styles.accountPill,
        {
          backgroundColor: colors.backgroundElement,
          borderColor: colors.border,
        },
      ]}>
      <Ionicons name="person-circle-outline" size={15} color={colors.textSecondary} />
      <Text
        style={[styles.accountPillText, { color: colors.textSecondary }]}
        numberOfLines={1}>
        {accountLabel}
      </Text>
    </View>
  );

  let gateContent: React.ReactNode = null;

  if (stage === 'loading') {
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
  } else if (stage === 'sign_in') {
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
  } else if (stage === 'unauthorized') {
    gateContent = (
      <>
        <View style={styles.singleAvatarWrap}>
          <PenpalAvatar language={activeLanguage} expression="confused" size={64} />
        </View>

        <Text style={[styles.title, { color: colors.text }]}>
          {ui.webAuth.notAllowedTitle}
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {fmt(ui.webAuth.notAllowedBody, { email: user?.email ?? '' })}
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
  } else if (stage === 'checking_passcode') {
    gateContent = (
      <View style={styles.loadingWrap}>
        <View style={styles.avatarBadgeWrap}>
          <PenpalAvatar language={activeLanguage} expression="happy" size={68} />
          <View
            style={[
              styles.avatarLockBadge,
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: colors.border,
              },
            ]}>
            <Ionicons name="lock-closed-outline" size={14} color={activeAccent} />
          </View>
        </View>
        <ActivityIndicator
          size="small"
          color={activeAccent}
          style={styles.loadingSpinner}
        />
        <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
          {ui.webAuth.checkingVault}
        </Text>
      </View>
    );
  } else if (stage === 'passcode_error') {
    gateContent = (
      <>
        <View style={styles.avatarBadgeWrap}>
          <PenpalAvatar language={activeLanguage} expression="confused" size={64} />
          <View
            style={[
              styles.avatarLockBadge,
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: colors.border,
              },
            ]}>
            <Ionicons name="cloud-offline-outline" size={14} color={colors.danger} />
          </View>
        </View>

        {renderAccountPill()}

        <Text style={[styles.title, { color: colors.text }]}>
          {ui.webAuth.vaultErrorTitle}
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {ui.webAuth.vaultErrorBody}
        </Text>

        {cloudSyncError ? (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: colors.dangerSoft,
              },
            ]}>
            <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
            <Text style={[styles.errorText, { color: colors.danger }]}>
              {cloudSyncError}
            </Text>
          </View>
        ) : null}

        <View style={styles.actionsStack}>
          <TactilePressable
            depth="chunky"
            haptic="light"
            onPress={() => {
              void syncNow();
            }}
            accessibilityRole="button"
            accessibilityLabel={ui.common.retry}
            style={[
              styles.primaryBtn,
              {
                backgroundColor: activeAccent,
              },
            ]}>
            <Ionicons name="refresh-outline" size={17} color={onAccentText} />
            <Text style={[styles.primaryBtnText, { color: onAccentText }]}>
              {ui.common.retry}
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
  } else if (stage === 'setup_passcode' || stage === 'unlock_passcode') {
    const isSetup = stage === 'setup_passcode';
    const inlinePasscodeError =
      passphraseError || (!isSetup ? cloudSyncError : null);

    if (!isSetup && resetConfirmOpen) {
      gateContent = (
        <>
          <View
            style={[
              styles.dangerIconWrap,
              { backgroundColor: colors.dangerSoft },
            ]}>
            <Ionicons name="trash-outline" size={26} color={colors.danger} />
          </View>

          {renderAccountPill()}

          <Text style={[styles.title, { color: colors.text }]}>
            {ui.webAuth.resetVaultConfirmTitle}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {fmt(ui.webAuth.resetVaultConfirmBody, { email: accountLabel })}
          </Text>

          {resetError ? (
            <View
              style={[
                styles.errorBanner,
                {
                  backgroundColor: colors.dangerSoft,
                },
              ]}>
              <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
              <Text style={[styles.errorText, { color: colors.danger }]}>
                {resetError}
              </Text>
            </View>
          ) : null}

          <View style={styles.actionsStack}>
            <TactilePressable
              depth="chunky"
              haptic="medium"
              disabled={resettingVault}
              onPress={() => {
                void handleConfirmResetVault();
              }}
              accessibilityRole="button"
              accessibilityLabel={ui.webAuth.resetVaultConfirmCta}
              style={[
                styles.primaryBtn,
                {
                  backgroundColor: colors.danger,
                  opacity: resettingVault ? 0.72 : 1,
                },
              ]}>
              {resettingVault ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="trash-outline" size={17} color="#FFFFFF" />
              )}
              <Text style={[styles.primaryBtnText, { color: '#FFFFFF' }]}>
                {ui.webAuth.resetVaultConfirmCta}
              </Text>
            </TactilePressable>

            <TactilePressable
              haptic="selection"
              disabled={resettingVault}
              onPress={() => {
                setResetConfirmOpen(false);
                setResetError(null);
              }}
              accessibilityRole="button"
              accessibilityLabel={ui.webAuth.cancelCta}
              style={[
                styles.secondaryBtn,
                {
                  backgroundColor: colors.backgroundElement,
                  borderColor: colors.border,
                  opacity: resettingVault ? 0.6 : 1,
                },
              ]}>
              <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                {ui.webAuth.cancelCta}
              </Text>
            </TactilePressable>
          </View>
        </>
      );
    } else {
      gateContent = (
        <>
          <View style={styles.avatarBadgeWrap}>
            <PenpalAvatar language={activeLanguage} expression="happy" size={64} />
            <View
              style={[
                styles.avatarLockBadge,
                {
                  backgroundColor: colors.backgroundPaper,
                  borderColor: colors.border,
                },
              ]}>
              <Ionicons name="lock-closed-outline" size={14} color={activeAccent} />
            </View>
          </View>

          {renderAccountPill()}

          <Text style={[styles.title, { color: colors.text }]}>
            {isSetup ? ui.settings.e2eeSetupTitle : ui.settings.e2eeUnlockTitle}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {isSetup ? ui.settings.e2eeSetupDesc : ui.settings.e2eeUnlockDesc}
          </Text>

          <View style={styles.formStack}>
            <View style={styles.inputRow}>
              <TextInput
                value={passphraseInput}
                onChangeText={(val) => {
                  setPassphraseInput(val);
                  setPassphraseError(null);
                }}
                placeholder={ui.settings.e2eePassphrasePlaceholder}
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!revealPassphrase}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete={isSetup ? 'new-password' : 'current-password'}
                textContentType={isSetup ? 'newPassword' : 'password'}
                editable={!passphraseSubmitting}
                returnKeyType={isSetup ? 'next' : 'done'}
                onSubmitEditing={() => {
                  if (isSetup) {
                    confirmInputRef.current?.focus();
                  } else {
                    void handleSubmitPassphrase();
                  }
                }}
                style={[
                  styles.passphraseInput,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
              <TactilePressable
                pressedScale={0.94}
                disabled={passphraseSubmitting}
                onPress={() => setRevealPassphrase((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel={revealPassphrase ? 'Hide passphrase' : 'Show passphrase'}
                style={[
                  styles.eyeBtn,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}>
                <Ionicons
                  name={revealPassphrase ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color={colors.textSecondary}
                />
              </TactilePressable>
            </View>

            {isSetup ? (
              <TextInput
                ref={confirmInputRef}
                value={confirmPassphraseInput}
                onChangeText={(val) => {
                  setConfirmPassphraseInput(val);
                  setPassphraseError(null);
                }}
                placeholder={ui.settings.e2eeConfirmPlaceholder}
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!revealPassphrase}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="new-password"
                textContentType="newPassword"
                editable={!passphraseSubmitting}
                returnKeyType="done"
                onSubmitEditing={() => {
                  void handleSubmitPassphrase();
                }}
                style={[
                  styles.confirmInput,
                  {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                ]}
              />
            ) : null}
          </View>

          {inlinePasscodeError ? (
            <View
              style={[
                styles.errorBanner,
                {
                  backgroundColor: colors.dangerSoft,
                },
              ]}>
              <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
              <Text style={[styles.errorText, { color: colors.danger }]}>
                {inlinePasscodeError}
              </Text>
            </View>
          ) : null}

          <View style={styles.actionsStack}>
            <TactilePressable
              depth="chunky"
              haptic="light"
              disabled={passphraseSubmitting}
              onPress={() => {
                void handleSubmitPassphrase();
              }}
              accessibilityRole="button"
              accessibilityLabel={
                isSetup
                  ? ui.settings.e2eeEncryptAndSync
                  : ui.settings.e2eeUnlockAndSync
              }
              style={[
                styles.primaryBtn,
                {
                  backgroundColor: activeAccent,
                  opacity: passphraseSubmitting ? 0.74 : 1,
                },
              ]}>
              {passphraseSubmitting ? (
                <ActivityIndicator size="small" color={onAccentText} />
              ) : (
                <Ionicons
                  name={isSetup ? 'lock-closed-outline' : 'lock-open-outline'}
                  size={17}
                  color={onAccentText}
                />
              )}
              <Text style={[styles.primaryBtnText, { color: onAccentText }]}>
                {isSetup
                  ? ui.settings.e2eeEncryptAndSync
                  : ui.settings.e2eeUnlockAndSync}
              </Text>
            </TactilePressable>

            <TactilePressable
              haptic="selection"
              disabled={passphraseSubmitting}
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
                  opacity: passphraseSubmitting ? 0.6 : 1,
                },
              ]}>
              <Ionicons name="log-out-outline" size={16} color={colors.textSecondary} />
              <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                {ui.webAuth.signOutCta}
              </Text>
            </TactilePressable>
          </View>

          {!isSetup ? (
            <TactilePressable
              pressedScale={0.98}
              disabled={passphraseSubmitting}
              onPress={() => {
                setResetError(null);
                setResetConfirmOpen(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={ui.settings.e2eeForgotPassphrase}
              style={styles.forgotLinkBtn}>
              <Text style={[styles.forgotLinkText, { color: colors.danger }]}>
                {ui.settings.e2eeForgotPassphrase}
              </Text>
            </TactilePressable>
          ) : null}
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
  avatarBadgeWrap: {
    position: 'relative',
    marginBottom: Spacing.md,
  },
  avatarLockBadge: {
    position: 'absolute',
    right: -4,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerIconWrap: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  accountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    maxWidth: '100%',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderRadius: Radius.pill,
    borderWidth: 1,
    marginBottom: Spacing.md,
  },
  accountPillText: {
    fontSize: 12.5,
    fontWeight: '500',
    flexShrink: 1,
  },
  title: {
    fontFamily: Fonts?.serif,
    fontSize: 25,
    lineHeight: 31,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: Spacing.sm,
  },
  subtitle: {
    fontSize: 14.5,
    lineHeight: 21,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  formStack: {
    width: '100%',
    gap: Spacing.sm + 2,
    marginBottom: Spacing.lg,
  },
  inputRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  passphraseInput: {
    flex: 1,
    minHeight: 46,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    fontSize: 15,
  },
  eyeBtn: {
    width: 46,
    height: 46,
    borderRadius: Radius.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmInput: {
    width: '100%',
    minHeight: 46,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    fontSize: 15,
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
  forgotLinkBtn: {
    marginTop: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    paddingHorizontal: Spacing.sm,
  },
  forgotLinkText: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
});
