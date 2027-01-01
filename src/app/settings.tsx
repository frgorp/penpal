import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LevelCheckModal } from '@/components/LevelCheckModal';
import { AnimatedExpand, AnimatedModal, TactilePressable } from '@/components/Motion';
import { PenpalAvatar } from '@/components/PenpalAvatar';
import { PenpalDropdown } from '@/components/PenpalDropdown';
import {
  DEFAULT_CHAT_MODEL,
  DEFAULT_TTS_MODEL,
  PENPALS,
  PROFICIENCY_LEVELS,
} from '@/constants/penpals';
import {
  Fonts,
  getPaperCardShadow,
  MaxContentWidth,
  Radius,
  Spacing,
} from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
import { usePwaInstall } from '@/hooks/use-pwa-install';
import { useTheme } from '@/hooks/use-theme';
import {
  getNativeLanguageOption,
  NATIVE_LANGUAGES,
} from '@/languages/nativeLanguages';
import {
  getPenpalAccent,
  getVisibleLanguages,
} from '@/languages/registry';
import { testGeminiConnection } from '@/services/gemini';
import { CLOUD_ENCRYPTION_MIN_PASSPHRASE_LENGTH } from '@/utils/cloudEncryption';

const WEB_SWITCH_PROPS = { activeThumbColor: '#FFFFFF' } as Record<string, unknown>;

function formatShortCheckedDate(iso?: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function SettingsScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const {
    shouldShowCard: showInstallCard,
    canPromptInstall,
    isIosSafari,
    isStandalone,
    installing: installingPwa,
    promptInstall,
  } = usePwaInstall();
  const {
    firebaseConfigured,
    signingIn,
    user,
    authError,
    signInWithGoogle,
    signOut,
  } = useAuth();
  const {
    settings,
    setActiveLanguage,
    updateSettings,
    setLanguageLevel,
    loadSampleJournal,
    cloudSyncStatus,
    cloudSyncError,
    lastSyncedAt,
    cloudEncryptionState,
    syncNow,
    setupCloudEncryption,
    unlockCloudSync,
    lockCloudSync,
    deleteAllUserData,
    localContext,
    isRefreshingLocalContext,
    localContextError,
    refreshLocalContextNow,
  } = usePenpal();

  const [revealKey, setRevealKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [sampleLoadedNotice, setSampleLoadedNotice] = useState(false);
  const [footerTaps, setFooterTaps] = useState(0);
  const [bonusCardRevealed, setBonusCardRevealed] = useState(settings.unlockBonusLanguages);
  const [levelCheckOpen, setLevelCheckOpen] = useState(false);
  const [managePenpalsOpen, setManagePenpalsOpen] = useState(false);
  const [manualCityDraft, setManualCityDraft] = useState(settings.manualCity ?? '');
  const [passphraseInput, setPassphraseInput] = useState('');
  const [confirmPassphraseInput, setConfirmPassphraseInput] = useState('');
  const [revealPassphrase, setRevealPassphrase] = useState(false);
  const [passphraseSubmitting, setPassphraseSubmitting] = useState(false);
  const [passphraseError, setPassphraseError] = useState<string | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletingAllData, setDeletingAllData] = useState(false);
  const [deleteDataError, setDeleteDataError] = useState<string | null>(null);
  const [deleteDataDoneNotice, setDeleteDataDoneNotice] = useState(false);

  useEffect(() => {
    if (settings.unlockBonusLanguages) {
      setBonusCardRevealed(true);
    }
  }, [settings.unlockBonusLanguages]);

  useEffect(() => {
    setManualCityDraft(settings.manualCity ?? '');
  }, [settings.manualCity]);

  useEffect(() => {
    setPassphraseInput('');
    setConfirmPassphraseInput('');
    setPassphraseError(null);
  }, [cloudEncryptionState, user?.uid]);

  const visibleLanguages = useMemo(
    () => getVisibleLanguages(settings.unlockBonusLanguages, settings.enabledLanguages),
    [settings.enabledLanguages, settings.unlockBonusLanguages],
  );
  const previewStackLanguages = useMemo(
    () => visibleLanguages.slice(0, 4),
    [visibleLanguages],
  );

  const showBonusCard = bonusCardRevealed || settings.unlockBonusLanguages;
  const hasGeminiKey = settings.geminiApiKey.trim().length > 0;
  const activePenpal = PENPALS[settings.activeLanguage];
  const activeLevel = settings.levels[settings.activeLanguage];
  const activeLanguageName = ui.languageNames[settings.activeLanguage];
  const activeAccent = getPenpalAccent(settings.activeLanguage, isDark);
  const activeSoftBg = isDark ? activePenpal.accentSoftDark : activePenpal.accentSoft;
  const primaryTextOnAccent = isDark ? '#161412' : '#FFFFFF';
  const paperShadow = getPaperCardShadow(isDark);
  const selectedNativeOption = getNativeLanguageOption(settings.nativeLanguage);
  const checkedDateLabel = formatShortCheckedDate(
    settings.levelCheckedAt?.[settings.activeLanguage],
  );
  const localContextStatusLine = useMemo(() => {
    if (!localContext?.city) {
      return null;
    }
    const place =
      localContext.region &&
      localContext.region.toLowerCase() !== localContext.city.toLowerCase()
        ? `${localContext.city}, ${localContext.region}`
        : localContext.city;
    const parts: string[] = [place];
    if (localContext.weatherSummary?.trim()) {
      parts.push(localContext.weatherSummary.trim());
    }
    if (localContext.headlines.length > 0) {
      parts.push(
        fmt(ui.settings.localTopicsCount, { count: localContext.headlines.length }),
      );
    }
    return parts.join(' · ');
  }, [fmt, localContext, ui.settings.localTopicsCount]);
  const hasLocalContextCity = Boolean(
    localContext?.city?.trim() || settings.manualCity?.trim(),
  );
  const localContextErrorText =
    localContextError === 'permission_denied'
      ? ui.settings.localContextPermissionDenied
      : localContextError
        ? ui.settings.localContextUnavailable
        : null;
  const canSaveManualCity = Boolean(
    manualCityDraft.trim() && !isRefreshingLocalContext,
  );
  const fei = PENPALS['zh-LM'];
  const feiAccent = getPenpalAccent('zh-LM', isDark);
  const shen = PENPALS['zh-DJ'];
  const shenAccent = getPenpalAccent('zh-DJ', isDark);
  const trey = PENPALS['en-STR'];
  const treyAccent = getPenpalAccent('en-STR', isDark);
  const sal = PENPALS['en-MOB'];
  const salAccent = getPenpalAccent('en-MOB', isDark);

  const handleFooterStampPress = () => {
    if (showBonusCard) return;
    const nextTaps = footerTaps + 1;
    setFooterTaps(nextTaps);
    if (nextTaps >= 5) {
      setBonusCardRevealed(true);
      updateSettings({ unlockBonusLanguages: true });
    }
  };

  const handleKeyButtonPress = () => {
    if (!showBonusCard) {
      setBonusCardRevealed(true);
      return;
    }
    if (!settings.unlockBonusLanguages) {
      setBonusCardRevealed(false);
      setFooterTaps(0);
    }
  };

  const footerWhisper =
    !showBonusCard && footerTaps === 2
      ? ui.settings.easterEggWhisper1
      : !showBonusCard && footerTaps === 3
        ? ui.settings.easterEggWhisper2
        : !showBonusCard && footerTaps === 4
          ? ui.settings.easterEggWhisper3
          : null;

  const handleToggleLocalContext = (enabled: boolean) => {
    updateSettings({ useLocalContext: enabled });
    if (enabled) {
      const savedManual = settings.manualCity?.trim();
      if (savedManual) {
        void refreshLocalContextNow({ manualCity: savedManual });
      } else if (localContext?.city) {
        void refreshLocalContextNow({ manualCity: localContext.city });
      }
    }
  };

  const handleUseMyLocation = () => {
    void refreshLocalContextNow({ useGps: true, force: true });
  };

  const handleRefreshLocalContext = () => {
    const savedManual = settings.manualCity?.trim();
    void refreshLocalContextNow({
      ...(savedManual ? { manualCity: savedManual } : {}),
      force: true,
    });
  };

  const handleSaveManualCity = () => {
    const trimmed = manualCityDraft.trim();
    if (!trimmed || isRefreshingLocalContext) return;
    updateSettings({ manualCity: trimmed });
    void refreshLocalContextNow({ manualCity: trimmed, force: true });
  };

  const handleSubmitPassphrase = async () => {
    if (passphraseSubmitting) return;
    setPassphraseError(null);

    if (cloudEncryptionState === 'needs_setup') {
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
        }
      } finally {
        setPassphraseSubmitting(false);
      }
      return;
    }

    if (cloudEncryptionState === 'needs_unlock') {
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
        }
      } finally {
        setPassphraseSubmitting(false);
      }
    }
  };

  const handleConfirmDeleteAllData = async () => {
    if (deletingAllData) return;
    setDeletingAllData(true);
    setDeleteDataError(null);
    try {
      const res = await deleteAllUserData();
      if (!res.ok) {
        setDeleteDataError(res.error ?? 'Could not delete all data.');
        return;
      }
      setDeleteModalOpen(false);
      setDeleteDataDoneNotice(true);
      setSampleLoadedNotice(false);
      setPassphraseInput('');
      setConfirmPassphraseInput('');
      setPassphraseError(null);
    } finally {
      setDeletingAllData(false);
    }
  };

  const handleTestKey = async () => {
    setTestingKey(true);
    setTestResult(null);
    try {
      const reply = await testGeminiConnection(settings.geminiApiKey, settings.chatModel);
      setTestResult({
        ok: true,
        message: fmt(ui.settings.testConnected, { model: settings.chatModel, reply }),
      });
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : ui.settings.testFailed,
      });
    } finally {
      setTestingKey(false);
    }
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled">
        <View style={styles.pageShell}>
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>{ui.settings.title}</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {ui.settings.subtitle}
            </Text>
          </View>

          {/* Calm Web-only Install Penpal App card (disappears once installed / standalone) */}
          {Platform.OS === 'web' && !isStandalone && showInstallCard ? (
            <View
              testID="pwa-install-card"
              style={[
                styles.card,
                styles.installCard,
                paperShadow,
                {
                  backgroundColor: colors.backgroundPaper,
                  borderColor: colors.border,
                },
              ]}>
              <View style={styles.installHeaderRow}>
                <View
                  style={[
                    styles.installIconBadge,
                    { backgroundColor: activeSoftBg },
                  ]}>
                  <Ionicons
                    name="phone-portrait-outline"
                    size={18}
                    color={activeAccent}
                  />
                </View>
                <View style={styles.installCopy}>
                  <Text style={[styles.sectionTitle, { color: colors.text }]}>
                    {ui.settings.installAppTitle}
                  </Text>
                  <Text style={[styles.installDescText, { color: colors.textSecondary }]}>
                    {ui.settings.installAppDesc}
                  </Text>
                </View>
              </View>

              {canPromptInstall ? (
                <TactilePressable
                  testID="pwa-install-cta"
                  depth="chunky"
                  haptic="light"
                  disabled={installingPwa}
                  onPress={() => void promptInstall()}
                  accessibilityRole="button"
                  accessibilityLabel={ui.settings.installAppCta}
                  style={[
                    styles.installCtaBtn,
                    {
                      backgroundColor: activeAccent,
                      opacity: installingPwa ? 0.72 : 1,
                    },
                  ]}>
                  {installingPwa ? (
                    <ActivityIndicator size="small" color={primaryTextOnAccent} />
                  ) : (
                    <>
                      <Ionicons
                        name="download-outline"
                        size={16}
                        color={primaryTextOnAccent}
                      />
                      <Text
                        style={[
                          styles.installCtaBtnText,
                          { color: primaryTextOnAccent },
                        ]}>
                        {ui.settings.installAppCta}
                      </Text>
                    </>
                  )}
                </TactilePressable>
              ) : (
                <View
                  testID="pwa-install-hint"
                  style={[
                    styles.installHintStrip,
                    { backgroundColor: colors.backgroundElement },
                  ]}>
                  <Ionicons
                    name={isIosSafari ? 'share-outline' : 'ellipsis-vertical'}
                    size={14}
                    color={activeAccent}
                  />
                  <Text
                    style={[styles.installHintText, { color: colors.textSecondary }]}>
                    {isIosSafari
                      ? ui.settings.installAppIosHint
                      : ui.settings.installAppBrowserHint}
                  </Text>
                </View>
              )}
            </View>
          ) : null}

          {/* Account & Firebase Cloud Sync — shown near the top ONLY when configured */}
          {firebaseConfigured ? (
            <View
              style={[
                styles.card,
                paperShadow,
                {
                  backgroundColor: colors.backgroundPaper,
                  borderColor: colors.border,
                },
              ]}>
              <View style={styles.sectionHeaderRow}>
                <Text style={[styles.sectionTitle, { color: colors.text }]}>
                  {ui.settings.cloudSyncTitle}
                </Text>
                {user ? (
                  <View
                    style={[
                      styles.syncBadge,
                      {
                        backgroundColor:
                          cloudSyncStatus === 'error'
                            ? colors.dangerSoft
                            : cloudSyncStatus === 'locked'
                              ? colors.amberSoft
                              : colors.sageSoft,
                      },
                    ]}>
                    <Ionicons
                      name={
                        cloudSyncStatus === 'syncing'
                          ? 'sync-outline'
                          : cloudSyncStatus === 'error'
                            ? 'cloud-offline-outline'
                            : cloudSyncStatus === 'locked'
                              ? 'lock-closed-outline'
                              : 'shield-checkmark-outline'
                      }
                      size={13}
                      color={
                        cloudSyncStatus === 'error'
                          ? colors.danger
                          : cloudSyncStatus === 'locked'
                            ? colors.amber
                            : colors.sage
                      }
                    />
                    <Text
                      style={[
                        styles.syncBadgeText,
                        {
                          color:
                            cloudSyncStatus === 'error'
                              ? colors.danger
                              : cloudSyncStatus === 'locked'
                                ? colors.amber
                                : colors.sage,
                        },
                      ]}>
                      {cloudSyncStatus === 'syncing'
                        ? ui.common.syncing
                        : cloudSyncStatus === 'error'
                          ? ui.common.syncError
                          : cloudSyncStatus === 'locked'
                            ? ui.common.locked
                            : ui.common.synced}
                    </Text>
                  </View>
                ) : null}
              </View>

              {user ? (
                <View style={styles.accountSignedIn}>
                  <View style={styles.accountRow}>
                    <View
                      style={[
                        styles.accountAvatar,
                        { backgroundColor: colors.backgroundElement },
                      ]}>
                      <Text style={[styles.accountAvatarText, { color: activeAccent }]}>
                        {(user.displayName || user.email || 'U').slice(0, 1).toUpperCase()}
                      </Text>
                    </View>
                    <View style={styles.accountMeta}>
                      <Text style={[styles.accountName, { color: colors.text }]} numberOfLines={1}>
                        {user.displayName || ui.settings.googleAccountFallback}
                      </Text>
                      {user.email ? (
                        <Text
                          style={[styles.accountEmail, { color: colors.textSecondary }]}
                          numberOfLines={1}>
                          {user.email}
                        </Text>
                      ) : null}
                      {lastSyncedAt ? (
                        <Text style={[styles.accountSyncedAt, { color: colors.textMuted }]}>
                          {fmt(ui.settings.lastSyncedAt, {
                            time: new Date(lastSyncedAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            }),
                          })}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  {cloudEncryptionState === 'checking' ? (
                    <View style={styles.e2eeCheckingRow}>
                      <ActivityIndicator size="small" color={activeAccent} />
                      <Text style={[styles.helperText, { color: colors.textSecondary }]}>
                        {ui.common.syncing}
                      </Text>
                    </View>
                  ) : cloudEncryptionState === 'needs_setup' ||
                    cloudEncryptionState === 'needs_unlock' ? (
                    <View
                      style={[
                        styles.e2eeBox,
                        {
                          backgroundColor: colors.backgroundElement,
                          borderColor: colors.border,
                        },
                      ]}>
                      <View style={styles.e2eeHeaderRow}>
                        <Ionicons name="lock-closed-outline" size={16} color={activeAccent} />
                        <Text style={[styles.e2eeTitle, { color: colors.text }]}>
                          {cloudEncryptionState === 'needs_setup'
                            ? ui.settings.e2eeSetupTitle
                            : ui.settings.e2eeUnlockTitle}
                        </Text>
                      </View>
                      <Text style={[styles.helperText, { color: colors.textSecondary }]}>
                        {cloudEncryptionState === 'needs_setup'
                          ? ui.settings.e2eeSetupDesc
                          : ui.settings.e2eeUnlockDesc}
                      </Text>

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
                          returnKeyType={cloudEncryptionState === 'needs_setup' ? 'next' : 'done'}
                          onSubmitEditing={
                            cloudEncryptionState === 'needs_unlock'
                              ? () => void handleSubmitPassphrase()
                              : undefined
                          }
                          style={[
                            styles.input,
                            styles.e2eeInputBorder,
                            {
                              backgroundColor: colors.backgroundPaper,
                              borderColor: colors.border,
                              color: colors.text,
                            },
                          ]}
                        />
                        <TactilePressable
                          pressedScale={0.94}
                          onPress={() => setRevealPassphrase((v) => !v)}
                          style={[
                            styles.eyeBtn,
                            styles.e2eeInputBorder,
                            {
                              backgroundColor: colors.backgroundPaper,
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

                      {cloudEncryptionState === 'needs_setup' ? (
                        <TextInput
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
                          returnKeyType="done"
                          onSubmitEditing={() => void handleSubmitPassphrase()}
                          style={[
                            styles.e2eeConfirmInput,
                            {
                              backgroundColor: colors.backgroundPaper,
                              borderColor: colors.border,
                              color: colors.text,
                            },
                          ]}
                        />
                      ) : null}

                      {passphraseError ? (
                        <Text style={[styles.testResultText, { color: colors.danger }]}>
                          {passphraseError}
                        </Text>
                      ) : null}

                      <View style={styles.accountActions}>
                        <TactilePressable
                          depth="chunky"
                          haptic="light"
                          onPress={() => void handleSubmitPassphrase()}
                          disabled={passphraseSubmitting}
                          style={[
                            styles.primaryBtn,
                            {
                              backgroundColor: activeAccent,
                              opacity: passphraseSubmitting ? 0.7 : 1,
                            },
                          ]}>
                          {passphraseSubmitting ? (
                            <ActivityIndicator size="small" color={primaryTextOnAccent} />
                          ) : (
                            <Text style={[styles.primaryBtnText, { color: primaryTextOnAccent }]}>
                              {cloudEncryptionState === 'needs_setup'
                                ? ui.settings.e2eeEncryptAndSync
                                : ui.settings.e2eeUnlockAndSync}
                            </Text>
                          )}
                        </TactilePressable>
                        <TactilePressable
                          pressedScale={0.96}
                          onPress={() => void signOut()}
                          style={[
                            styles.outlineBtn,
                            {
                              backgroundColor: colors.backgroundPaper,
                              borderColor: colors.border,
                            },
                          ]}>
                          <Text style={[styles.outlineBtnText, { color: colors.text }]}>
                            {ui.settings.signOut}
                          </Text>
                        </TactilePressable>
                      </View>

                      {cloudEncryptionState === 'needs_unlock' ? (
                        <TactilePressable
                          pressedScale={0.98}
                          onPress={() => {
                            setDeleteDataError(null);
                            setDeleteModalOpen(true);
                          }}
                          style={styles.forgotLinkBtn}>
                          <Text style={[styles.forgotLinkText, { color: colors.danger }]}>
                            {ui.settings.e2eeForgotPassphrase}
                          </Text>
                        </TactilePressable>
                      ) : null}
                    </View>
                  ) : (
                    <>
                      <View style={styles.e2eePillRow}>
                        <View
                          style={[
                            styles.e2eePill,
                            { backgroundColor: colors.sageSoft },
                          ]}>
                          <Ionicons
                            name="lock-closed-outline"
                            size={12}
                            color={colors.sage}
                          />
                          <Text style={[styles.e2eePillText, { color: colors.sage }]}>
                            {ui.settings.e2eeBadge}
                          </Text>
                        </View>
                      </View>

                      <Text style={[styles.helperText, { color: colors.textSecondary }]}>
                        {ui.settings.cloudSyncSignedInDesc}
                      </Text>

                      <View style={styles.accountActions}>
                        <TactilePressable
                          pressedScale={0.96}
                          haptic="selection"
                          onPress={() => void syncNow()}
                          disabled={cloudSyncStatus === 'syncing'}
                          style={[styles.primaryBtn, { backgroundColor: activeAccent }]}>
                          {cloudSyncStatus === 'syncing' ? (
                            <ActivityIndicator size="small" color={primaryTextOnAccent} />
                          ) : (
                            <Text style={[styles.primaryBtnText, { color: primaryTextOnAccent }]}>
                              {ui.settings.syncNow}
                            </Text>
                          )}
                        </TactilePressable>
                        <TactilePressable
                          pressedScale={0.96}
                          onPress={() => void lockCloudSync()}
                          style={[
                            styles.outlineBtn,
                            {
                              backgroundColor: colors.backgroundElement,
                              borderColor: colors.border,
                            },
                          ]}>
                          <Text style={[styles.outlineBtnText, { color: colors.text }]}>
                            {ui.settings.e2eeLockDevice}
                          </Text>
                        </TactilePressable>
                        <TactilePressable
                          pressedScale={0.96}
                          onPress={() => void signOut()}
                          style={[
                            styles.outlineBtn,
                            {
                              backgroundColor: colors.backgroundElement,
                              borderColor: colors.border,
                            },
                          ]}>
                          <Text style={[styles.outlineBtnText, { color: colors.text }]}>
                            {ui.settings.signOut}
                          </Text>
                        </TactilePressable>
                      </View>
                    </>
                  )}
                </View>
              ) : (
                <View style={styles.accountSignedOut}>
                  <Text style={[styles.helperText, { color: colors.textSecondary }]}>
                    {ui.settings.cloudSyncSignedOutDesc}
                  </Text>

                  <TactilePressable
                    depth="chunky"
                    haptic="light"
                    onPress={() => void signInWithGoogle()}
                    disabled={signingIn}
                    accessibilityRole="button"
                    accessibilityLabel={ui.settings.signInGoogle}
                    style={[
                      styles.googleBtn,
                      {
                        backgroundColor: colors.text,
                        opacity: signingIn ? 0.7 : 1,
                      },
                    ]}>
                    {signingIn ? (
                      <ActivityIndicator size="small" color={colors.background} />
                    ) : (
                      <>
                        <Ionicons name="logo-google" size={16} color={colors.background} />
                        <Text style={[styles.googleBtnText, { color: colors.background }]}>
                          {ui.settings.signInGoogle}
                        </Text>
                      </>
                    )}
                  </TactilePressable>
                </View>
              )}

              {authError || cloudSyncError ? (
                <Text style={[styles.testResultText, { color: colors.danger }]}>
                  {authError || cloudSyncError}
                </Text>
              ) : null}
            </View>
          ) : null}

          {/* Native / Explanation Language (Learner First) */}
          <View
            style={[
              styles.card,
              paperShadow,
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: colors.border,
              },
            ]}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {ui.settings.myLanguageTitle}
              </Text>
              <View style={[styles.nativeBadge, { backgroundColor: activeSoftBg }]}>
                <Text style={[styles.nativeBadgeText, { color: activeAccent }]}>
                  {selectedNativeOption.nativeLabel}
                </Text>
              </View>
            </View>
            <Text style={[styles.helperText, { color: colors.textSecondary }]}>
              {ui.settings.myLanguageDesc}
            </Text>

            <View style={styles.nativeChipsWrap}>
              {NATIVE_LANGUAGES.map((option) => {
                const selected = option.code === settings.nativeLanguage;
                return (
                  <TactilePressable
                    key={option.code}
                    pressedScale={0.96}
                    haptic="selection"
                    onPress={() => updateSettings({ nativeLanguage: option.code })}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${ui.settings.myLanguageTitle}: ${option.nativeLabel}`}
                    style={[
                      styles.nativeChip,
                      {
                        backgroundColor: selected
                          ? activeSoftBg
                          : colors.backgroundElement,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.nativeChipText,
                        { color: selected ? activeAccent : colors.text },
                      ]}>
                      {option.nativeLabel}
                    </Text>
                    {option.nativeLabel !== option.label ? (
                      <Text
                        style={[
                          styles.nativeChipSub,
                          { color: selected ? activeAccent : colors.textMuted },
                        ]}>
                        {option.label}
                      </Text>
                    ) : null}
                  </TactilePressable>
                );
              })}
            </View>
          </View>

          {/* Active Penpal Comfort Level (Compact 5-Step Selector + Manage Penpals CTA) */}
          <View
            style={[
              styles.card,
              paperShadow,
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: colors.border,
              },
            ]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {ui.settings.levelTitle}
            </Text>

            <View style={styles.languageLevelBlock}>
              <View style={styles.activeLangHeaderRow}>
                <View style={styles.activeLangIdentity}>
                  <PenpalAvatar language={settings.activeLanguage} size={40} />
                  <View style={styles.activeLangCopy}>
                    <Text style={[styles.langHeading, { color: activeAccent }]}>
                      {activeLanguageName === activePenpal.nativeLanguageLabel
                        ? `${activePenpal.name} · ${activeLanguageName}`
                        : `${activePenpal.name} · ${activeLanguageName} (${activePenpal.nativeLanguageLabel})`}
                    </Text>
                    {checkedDateLabel ? (
                      <Text style={[styles.checkedDateText, { color: colors.textMuted }]}>
                        {fmt(ui.settings.voiceCheckInDate, { date: checkedDateLabel })}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </View>

              {/* Compact 5-step Level Pill Selector */}
              <View style={styles.levelPillsRow}>
                {PROFICIENCY_LEVELS.map((level) => {
                  const selected = activeLevel === level;
                  return (
                    <TactilePressable
                      key={level}
                      pressedScale={0.95}
                      haptic="selection"
                      onPress={() => setLanguageLevel(settings.activeLanguage, level)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`${ui.levelFullLabels[level]}: ${ui.settings.levelDescriptions[level]}`}
                      style={[
                        styles.levelStepPill,
                        {
                          backgroundColor: selected
                            ? activeAccent
                            : colors.backgroundElement,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.levelStepPillText,
                          {
                            color: selected
                              ? primaryTextOnAccent
                              : colors.textSecondary,
                          },
                        ]}>
                        {ui.levels[level]}
                      </Text>
                    </TactilePressable>
                  );
                })}
              </View>

              {/* Single Calm Description Card for Currently Selected Level */}
              <View
                style={[
                  styles.selectedLevelCard,
                  {
                    backgroundColor: colors.backgroundElement,
                  },
                ]}>
                <Text style={[styles.levelOptionTitle, { color: activeAccent }]}>
                  {ui.levelFullLabels[activeLevel]}
                </Text>
                <Text style={[styles.levelOptionDesc, { color: colors.textSecondary }]}>
                  {ui.settings.levelDescriptions[activeLevel]}
                </Text>
              </View>

              <TactilePressable
                pressedScale={0.96}
                haptic="selection"
                onPress={() => setLevelCheckOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`${ui.settings.checkLevelBtn} · ${activePenpal.name}`}
                style={[
                  styles.levelCheckBtn,
                  {
                    backgroundColor: activeSoftBg,
                  },
                ]}>
                <Ionicons name="mic-outline" size={16} color={activeAccent} />
                <Text style={[styles.levelCheckBtnText, { color: activeAccent }]}>
                  {ui.settings.checkLevelBtn}
                </Text>
                <Ionicons name="chevron-forward" size={15} color={activeAccent} />
              </TactilePressable>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            {/* Single Clean Manage Penpals Row opening PenpalDropdown in Manage Mode */}
            <TactilePressable
              pressedScale={0.98}
              haptic="selection"
              onPress={() => setManagePenpalsOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={fmt(ui.settings.managePenpalsCta, {
                count: visibleLanguages.length,
              })}
              style={[
                styles.managePenpalsRow,
                {
                  backgroundColor: colors.backgroundElement,
                },
              ]}>
              <View style={styles.miniAvatarStack}>
                {previewStackLanguages.map((code, idx) => (
                  <View
                    key={code}
                    style={[
                      styles.miniAvatarRing,
                      {
                        borderColor: colors.backgroundElement,
                        marginLeft: idx === 0 ? 0 : -10,
                        zIndex: previewStackLanguages.length - idx,
                      },
                    ]}>
                    <PenpalAvatar language={code} size={26} />
                  </View>
                ))}
              </View>
              <Text
                style={[styles.managePenpalsLabel, { color: colors.text }]}
                numberOfLines={1}>
                {fmt(ui.settings.managePenpalsCta, { count: visibleLanguages.length })}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
            </TactilePressable>
          </View>

          {/* Gemini API Section */}
          <View
            style={[
              styles.card,
              paperShadow,
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: colors.border,
              },
            ]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {ui.settings.geminiApiTitle}
            </Text>
            <Text style={[styles.helperText, { color: colors.textSecondary }]}>
              {ui.settings.geminiKeyLocalHint}
            </Text>

            <View style={styles.inputRow}>
              <TextInput
                value={settings.geminiApiKey}
                onChangeText={(value) => {
                  setTestResult(null);
                  updateSettings({ geminiApiKey: value });
                }}
                placeholder="AIza..."
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!revealKey}
                autoCapitalize="none"
                autoCorrect={false}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.backgroundElement,
                    color: colors.text,
                  },
                ]}
              />
              <TactilePressable
                pressedScale={0.92}
                onPress={() => setRevealKey((v) => !v)}
                style={[styles.eyeBtn, { backgroundColor: colors.backgroundElement }]}
                accessibilityRole="button"
                accessibilityLabel={
                  revealKey ? ui.settings.a11yHideKey : ui.settings.a11yShowKey
                }>
                <Ionicons
                  name={revealKey ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color={colors.textSecondary}
                />
              </TactilePressable>
            </View>

            <View style={styles.testRow}>
              <TactilePressable
                depth={hasGeminiKey ? 'chunky' : 'flat'}
                haptic={hasGeminiKey ? 'light' : 'selection'}
                onPress={handleTestKey}
                disabled={testingKey || !hasGeminiKey}
                style={[
                  styles.primaryBtn,
                  {
                    backgroundColor: hasGeminiKey
                      ? activeAccent
                      : colors.backgroundSelected,
                    opacity: testingKey ? 0.72 : 1,
                  },
                ]}>
                {testingKey ? (
                  <ActivityIndicator size="small" color={primaryTextOnAccent} />
                ) : (
                  <Text
                    style={[
                      styles.primaryBtnText,
                      {
                        color: hasGeminiKey
                          ? primaryTextOnAccent
                          : colors.textMuted,
                      },
                    ]}>
                    {ui.settings.testConnection}
                  </Text>
                )}
              </TactilePressable>

              {testResult ? (
                <Text
                  style={[
                    styles.testResultText,
                    { color: testResult.ok ? colors.sage : colors.danger },
                  ]}>
                  {testResult.message}
                </Text>
              ) : null}
            </View>
          </View>

          {/* Organic Reading & Audio Aids */}
          <View
            style={[
              styles.card,
              paperShadow,
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: colors.border,
              },
            ]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {ui.settings.learningAidsTitle}
            </Text>

            <View style={styles.switchRow}>
              <View style={styles.switchCopy}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>
                  {ui.settings.showRuby}
                </Text>
                <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>
                  {ui.settings.showRubyDesc}
                </Text>
              </View>
              <Switch
                value={settings.showFurigana}
                onValueChange={(val) => updateSettings({ showFurigana: val })}
                trackColor={{ false: colors.backgroundSelected, true: activeAccent }}
                thumbColor="#FFFFFF"
                {...WEB_SWITCH_PROPS}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={[styles.switchRow, settings.quotaSaverMode ? styles.disabledSwitchRow : null]}>
              <View style={styles.switchCopy}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>
                  {ui.settings.autoPlayReply}
                </Text>
                <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>
                  {settings.quotaSaverMode
                    ? ui.settings.autoPlayPausedQuota
                    : ui.settings.autoPlayReplyDesc}
                </Text>
              </View>
              <Switch
                value={settings.autoPlayReply && !settings.quotaSaverMode}
                disabled={Boolean(settings.quotaSaverMode)}
                onValueChange={(val) => updateSettings({ autoPlayReply: val })}
                trackColor={{ false: colors.backgroundSelected, true: activeAccent }}
                thumbColor="#FFFFFF"
                {...WEB_SWITCH_PROPS}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.switchRow}>
              <View style={styles.switchCopy}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>
                  {ui.settings.quotaSaverTitle}
                </Text>
                <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>
                  {ui.settings.quotaSaverSubtitle}
                </Text>
              </View>
              <Switch
                value={Boolean(settings.quotaSaverMode)}
                onValueChange={(val) => updateSettings({ quotaSaverMode: val })}
                trackColor={{ false: colors.backgroundSelected, true: activeAccent }}
                thumbColor="#FFFFFF"
                {...WEB_SWITCH_PROPS}
                accessibilityLabel={ui.settings.quotaSaverTitle}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.switchRow}>
              <View style={styles.switchCopy}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>
                  {ui.settings.echoBeforeReply}
                </Text>
                <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>
                  {ui.settings.echoBeforeReplyDesc}
                </Text>
              </View>
              <Switch
                value={settings.echoBeforeReply}
                onValueChange={(val) => updateSettings({ echoBeforeReply: val })}
                trackColor={{ false: colors.backgroundSelected, true: activeAccent }}
                thumbColor="#FFFFFF"
                {...WEB_SWITCH_PROPS}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.switchRow}>
              <View style={styles.switchCopy}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>
                  {ui.settings.geminiVoicesTitle}
                </Text>
                <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>
                  {ui.settings.geminiVoicesDesc}
                </Text>
              </View>
              <View
                style={[
                  styles.syncBadge,
                  { backgroundColor: activeSoftBg },
                ]}>
                <Ionicons name="sparkles" size={12} color={activeAccent} />
                <Text style={[styles.syncBadgeText, { color: activeAccent }]}>
                  {settings.quotaSaverMode ? ui.settings.onDemand : ui.settings.alwaysOn}
                </Text>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.switchRow}>
              <View style={styles.switchCopy}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>
                  {ui.settings.showMeaningByDefault}
                </Text>
                <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>
                  {ui.settings.showMeaningByDefaultDesc}
                </Text>
              </View>
              <Switch
                value={settings.showMeaningByDefault}
                onValueChange={(val) => updateSettings({ showMeaningByDefault: val })}
                trackColor={{ false: colors.backgroundSelected, true: activeAccent }}
                thumbColor="#FFFFFF"
                {...WEB_SWITCH_PROPS}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.switchRow}>
              <View style={styles.switchCopy}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>
                  {ui.settings.showAccentHints}
                </Text>
                <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>
                  {ui.settings.showAccentHintsDesc}
                </Text>
              </View>
              <Switch
                value={settings.showPronunciationTips}
                onValueChange={(val) => updateSettings({ showPronunciationTips: val })}
                trackColor={{ false: colors.backgroundSelected, true: activeAccent }}
                thumbColor="#FFFFFF"
                {...WEB_SWITCH_PROPS}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.switchRow}>
              <View style={styles.switchCopy}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>
                  {ui.settings.cameraLiveScan}
                </Text>
                <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>
                  {ui.settings.cameraLiveScanDesc}
                </Text>
              </View>
              <Switch
                value={settings.cameraLiveScanEnabled}
                onValueChange={(val) => updateSettings({ cameraLiveScanEnabled: val })}
                trackColor={{ false: colors.backgroundSelected, true: activeAccent }}
                thumbColor="#FFFFFF"
                {...WEB_SWITCH_PROPS}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.switchRow}>
              <View style={styles.switchCopy}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>
                  {ui.settings.localContextTitle}
                </Text>
                <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>
                  {ui.settings.localContextSubtitle}
                </Text>
              </View>
              <Switch
                value={Boolean(settings.useLocalContext)}
                onValueChange={handleToggleLocalContext}
                trackColor={{ false: colors.backgroundSelected, true: activeAccent }}
                thumbColor="#FFFFFF"
                {...WEB_SWITCH_PROPS}
                accessibilityLabel={ui.settings.localContextTitle}
              />
            </View>

            {settings.useLocalContext ? (
              <AnimatedExpand
                style={[
                  styles.localContextPanel,
                  { backgroundColor: colors.backgroundElement },
                ]}>
                <View style={styles.localContextStatusRow}>
                  <Ionicons
                    name="location-outline"
                    size={15}
                    color={localContextStatusLine ? activeAccent : colors.textMuted}
                    style={styles.localContextStatusIcon}
                  />
                  <Text
                    style={[
                      styles.localContextStatusText,
                      {
                        color: localContextStatusLine
                          ? colors.text
                          : colors.textSecondary,
                      },
                    ]}>
                    {localContextStatusLine ?? ui.settings.localContextNoCity}
                  </Text>
                </View>

                <View style={styles.localContextActionRow}>
                  <TactilePressable
                    pressedScale={0.96}
                    haptic="selection"
                    onPress={handleUseMyLocation}
                    disabled={isRefreshingLocalContext}
                    accessibilityRole="button"
                    accessibilityLabel={ui.settings.useMyLocation}
                    style={[
                      styles.localContextActionPill,
                      {
                        backgroundColor: activeSoftBg,
                        opacity: isRefreshingLocalContext ? 0.78 : 1,
                      },
                    ]}>
                    {isRefreshingLocalContext ? (
                      <ActivityIndicator size="small" color={activeAccent} />
                    ) : (
                      <Ionicons name="locate-outline" size={15} color={activeAccent} />
                    )}
                    <Text
                      style={[styles.localContextActionText, { color: activeAccent }]}
                      numberOfLines={1}>
                      {isRefreshingLocalContext
                        ? ui.settings.detectingLocation
                        : ui.settings.useMyLocation}
                    </Text>
                  </TactilePressable>

                  {hasLocalContextCity ? (
                    <TactilePressable
                      pressedScale={0.96}
                      haptic="selection"
                      onPress={handleRefreshLocalContext}
                      disabled={isRefreshingLocalContext}
                      accessibilityRole="button"
                      accessibilityLabel={ui.settings.refreshLocalContext}
                      style={[
                        styles.localContextRefreshPill,
                        {
                          backgroundColor: colors.backgroundPaper,
                          opacity: isRefreshingLocalContext ? 0.6 : 1,
                        },
                      ]}>
                      <Ionicons
                        name="refresh-outline"
                        size={14}
                        color={colors.textSecondary}
                      />
                      <Text
                        style={[
                          styles.localContextRefreshText,
                          { color: colors.textSecondary },
                        ]}
                        numberOfLines={1}>
                        {ui.settings.refreshLocalContext}
                      </Text>
                    </TactilePressable>
                  ) : null}
                </View>

                <View style={styles.localContextCityRow}>
                  <TextInput
                    value={manualCityDraft}
                    onChangeText={setManualCityDraft}
                    placeholder={ui.settings.manualCityPlaceholder}
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="words"
                    autoCorrect={false}
                    returnKeyType="done"
                    onSubmitEditing={handleSaveManualCity}
                    style={[
                      styles.localContextCityInput,
                      {
                        backgroundColor: colors.backgroundPaper,
                        color: colors.text,
                      },
                    ]}
                  />
                  <TactilePressable
                    pressedScale={0.96}
                    haptic="selection"
                    onPress={handleSaveManualCity}
                    disabled={!canSaveManualCity}
                    accessibilityRole="button"
                    accessibilityLabel={ui.settings.saveCity}
                    style={[
                      styles.localContextSaveBtn,
                      {
                        backgroundColor: canSaveManualCity
                          ? activeAccent
                          : colors.backgroundSelected,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.localContextSaveBtnText,
                        {
                          color: canSaveManualCity
                            ? primaryTextOnAccent
                            : colors.textMuted,
                        },
                      ]}
                      numberOfLines={1}>
                      {ui.settings.saveCity}
                    </Text>
                  </TactilePressable>
                </View>

                {localContextErrorText ? (
                  <Text
                    style={[styles.localContextErrorText, { color: colors.danger }]}>
                    {localContextErrorText}
                  </Text>
                ) : null}

                <Text
                  style={[styles.localContextPrivacyText, { color: colors.textMuted }]}>
                  {ui.settings.localContextPrivacy}
                </Text>
              </AnimatedExpand>
            ) : null}
          </View>

          {/* Advanced Models & Sample Data */}
          <View
            style={[
              styles.card,
              paperShadow,
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: colors.border,
              },
            ]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {ui.settings.modelsPreviewTitle}
            </Text>

            <View style={styles.modelField}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {ui.settings.chatModelLabel}
              </Text>
              <TextInput
                value={settings.chatModel}
                onChangeText={(value) => updateSettings({ chatModel: value })}
                placeholder={DEFAULT_CHAT_MODEL}
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.backgroundElement,
                    color: colors.text,
                  },
                ]}
              />
            </View>

            <View style={styles.modelField}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                {ui.settings.ttsModelLabel}
              </Text>
              <TextInput
                value={settings.ttsModel}
                onChangeText={(value) => updateSettings({ ttsModel: value })}
                placeholder={DEFAULT_TTS_MODEL}
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.backgroundElement,
                    color: colors.text,
                  },
                ]}
              />
            </View>

            <View style={styles.previewRow}>
              <TactilePressable
                pressedScale={0.96}
                haptic="selection"
                onPress={() => {
                  loadSampleJournal();
                  setSampleLoadedNotice(true);
                }}
                style={[styles.secondaryBtn, { backgroundColor: colors.backgroundElement }]}>
                <Ionicons name="sparkles-outline" size={16} color={colors.text} />
                <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                  {fmt(ui.settings.loadSamplesBtn, { count: visibleLanguages.length })}
                </Text>
              </TactilePressable>
              {sampleLoadedNotice ? (
                <Text style={[styles.noticeText, { color: colors.sage }]}>
                  {ui.settings.samplesLoadedNotice}
                </Text>
              ) : null}
            </View>
          </View>

          {/* About Penpal · AI-Generated Project */}
          <View
            style={[
              styles.card,
              paperShadow,
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: colors.border,
              },
            ]}>
            <View style={styles.aboutHeaderRow}>
              <Ionicons name="sparkles-outline" size={16} color={activeAccent} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {ui.settings.aboutTitle}
              </Text>
            </View>
            <Text style={[styles.helperText, { color: colors.textSecondary }]}>
              {ui.settings.aboutBody}
            </Text>
          </View>

          {/* Privacy & Data — Full Wipe (Local + Cloud) */}
          <View
            style={[
              styles.card,
              paperShadow,
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: colors.border,
              },
            ]}>
            <View style={styles.aboutHeaderRow}>
              <Ionicons name="shield-outline" size={16} color={colors.danger} />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                {ui.settings.dataPrivacyTitle}
              </Text>
            </View>
            <Text style={[styles.helperText, { color: colors.textSecondary }]}>
              {ui.settings.dataPrivacyDesc}
            </Text>

            <View style={styles.previewRow}>
              <TactilePressable
                pressedScale={0.96}
                haptic="medium"
                onPress={() => {
                  setDeleteDataError(null);
                  setDeleteDataDoneNotice(false);
                  setDeleteModalOpen(true);
                }}
                style={[
                  styles.dangerOutlineBtn,
                  {
                    backgroundColor: colors.dangerSoft,
                    borderColor: `${colors.danger}55`,
                  },
                ]}>
                <Ionicons name="trash-outline" size={15} color={colors.danger} />
                <Text style={[styles.dangerOutlineBtnText, { color: colors.danger }]}>
                  {ui.settings.deleteAllDataBtn}
                </Text>
              </TactilePressable>

              {deleteDataDoneNotice ? (
                <Text style={[styles.noticeText, { color: colors.sage }]}>
                  {ui.settings.deleteAllDataDone}
                </Text>
              ) : null}
            </View>
          </View>

          {/* Hidden Back-Alley Bonus Card (revealed via 5 footer taps or discreet key icon) */}
          {showBonusCard ? (
            <View
              style={[
                styles.card,
                paperShadow,
                styles.bonusCard,
                {
                  backgroundColor: isDark ? fei.accentSoftDark : fei.accentSoft,
                  borderColor: `${feiAccent}66`,
                },
              ]}>
              <View style={styles.sectionHeaderRow}>
                <View style={styles.bonusTitleRow}>
                  <Ionicons name="sparkles-outline" size={16} color={feiAccent} />
                  <Text
                    style={[styles.sectionTitle, styles.bonusSectionTitle, { color: colors.text }]}
                    numberOfLines={1}>
                    {ui.settings.backAlleyBonus}
                  </Text>
                </View>
                <View
                  style={[
                    styles.bonusBadge,
                    {
                      backgroundColor: settings.unlockBonusLanguages
                        ? feiAccent
                        : colors.backgroundPaper,
                      borderColor: `${feiAccent}45`,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.bonusBadgeText,
                      {
                        color: settings.unlockBonusLanguages
                          ? primaryTextOnAccent
                          : feiAccent,
                      },
                    ]}>
                    {settings.unlockBonusLanguages
                      ? ui.settings.unlocked
                      : ui.settings.hidden}
                  </Text>
                </View>
              </View>

              <View style={styles.bonusToggleBlock}>
                <View style={styles.bonusHeaderRow}>
                  <View style={styles.bonusAvatarStack}>
                    {(['zh-LM', 'zh-DJ', 'en-STR', 'en-MOB'] as const).map((code, idx) => (
                      <View
                        key={code}
                        style={[
                          styles.miniAvatarRing,
                          {
                            borderColor: isDark ? fei.accentSoftDark : fei.accentSoft,
                            marginLeft: idx === 0 ? 0 : -8,
                            zIndex: 4 - idx,
                          },
                        ]}>
                        <PenpalAvatar language={code} size={28} />
                      </View>
                    ))}
                  </View>
                  <Text
                    style={[styles.bonusNamesTitle, { color: colors.text }]}
                    numberOfLines={1}>
                    {fei.name} · {shen.name} · {trey.name} · {sal.name}
                  </Text>
                  <Switch
                    value={settings.unlockBonusLanguages}
                    onValueChange={(val) => updateSettings({ unlockBonusLanguages: val })}
                    trackColor={{ false: colors.backgroundSelected, true: feiAccent }}
                    thumbColor="#FFFFFF"
                    {...WEB_SWITCH_PROPS}
                    accessibilityLabel={ui.settings.backAlleyBonus}
                  />
                </View>

                <Text style={[styles.bonusBodyText, { color: colors.textSecondary }]}>
                  {ui.settings.bonusCardBody}
                </Text>
              </View>

              {settings.unlockBonusLanguages ? (
                <View style={styles.bonusActionRow}>
                  <TactilePressable
                    pressedScale={0.96}
                    onPress={() => {
                      if (!settings.enabledLanguages.includes('zh-LM')) {
                        updateSettings({
                          enabledLanguages: [...settings.enabledLanguages, 'zh-LM'],
                        });
                      }
                      setActiveLanguage('zh-LM');
                      router.navigate('/');
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${fei.name} · ${ui.languageNames['zh-LM']}`}
                    style={[
                      styles.bonusChatBtn,
                      {
                        backgroundColor: feiAccent,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.bonusChatBtnText,
                        { color: primaryTextOnAccent },
                      ]}>
                      {fei.name} ({ui.languageNames['zh-LM']}) →
                    </Text>
                  </TactilePressable>

                  <TactilePressable
                    pressedScale={0.96}
                    onPress={() => {
                      if (!settings.enabledLanguages.includes('zh-DJ')) {
                        updateSettings({
                          enabledLanguages: [...settings.enabledLanguages, 'zh-DJ'],
                        });
                      }
                      setActiveLanguage('zh-DJ');
                      router.navigate('/');
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${shen.name} · ${ui.languageNames['zh-DJ']}`}
                    style={[
                      styles.bonusChatBtn,
                      {
                        backgroundColor: shenAccent,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.bonusChatBtnText,
                        { color: primaryTextOnAccent },
                      ]}>
                      {shen.name} ({ui.languageNames['zh-DJ']}) →
                    </Text>
                  </TactilePressable>

                  <TactilePressable
                    pressedScale={0.96}
                    onPress={() => {
                      if (!settings.enabledLanguages.includes('en-STR')) {
                        updateSettings({
                          enabledLanguages: [...settings.enabledLanguages, 'en-STR'],
                        });
                      }
                      setActiveLanguage('en-STR');
                      router.navigate('/');
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${trey.name} · ${ui.languageNames['en-STR']}`}
                    style={[
                      styles.bonusChatBtn,
                      {
                        backgroundColor: treyAccent,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.bonusChatBtnText,
                        { color: primaryTextOnAccent },
                      ]}>
                      {trey.name} ({ui.languageNames['en-STR']}) →
                    </Text>
                  </TactilePressable>

                  <TactilePressable
                    pressedScale={0.96}
                    onPress={() => {
                      if (!settings.enabledLanguages.includes('en-MOB')) {
                        updateSettings({
                          enabledLanguages: [...settings.enabledLanguages, 'en-MOB'],
                        });
                      }
                      setActiveLanguage('en-MOB');
                      router.navigate('/');
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`${sal.name} · ${ui.languageNames['en-MOB']}`}
                    style={[
                      styles.bonusChatBtn,
                      {
                        backgroundColor: salAccent,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.bonusChatBtnText,
                        { color: primaryTextOnAccent },
                      ]}>
                      {sal.name} ({ui.languageNames['en-MOB']}) →
                    </Text>
                  </TactilePressable>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Discreet 1-line Cloud Sync Footer Note when Firebase is not configured */}
          {!firebaseConfigured ? (
            <View style={styles.firebaseFooterRow}>
              <Ionicons name="cloud-outline" size={13} color={colors.textMuted} />
              <Text style={[styles.firebaseFooterText, { color: colors.textMuted }]}>
                {ui.settings.firebaseFooterNote}
              </Text>
            </View>
          ) : null}

          {/* Understated Stationery Footer Stamp + Discreet Secret Key */}
          <View style={styles.footerStampWrap}>
            <View style={styles.footerStampRow}>
              <TactilePressable
                pressedScale={0.98}
                onPress={handleFooterStampPress}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={ui.settings.footerStamp}>
                <Text style={[styles.footerStampText, { color: colors.textMuted }]}>
                  {ui.settings.footerStamp}
                </Text>
              </TactilePressable>

              <TactilePressable
                pressedScale={0.92}
                onPress={handleKeyButtonPress}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={ui.settings.backAlleyBonus}
                style={[
                  styles.secretKeyBtn,
                  {
                    backgroundColor: showBonusCard
                      ? isDark
                        ? fei.accentSoftDark
                        : fei.accentSoft
                      : 'transparent',
                    opacity: 0.72,
                  },
                ]}>
                <Ionicons
                  name={showBonusCard ? 'sparkles-outline' : 'key-outline'}
                  size={13}
                  color={showBonusCard ? feiAccent : colors.textMuted}
                />
              </TactilePressable>
            </View>

            {footerWhisper ? (
              <Text style={[styles.footerWhisperText, { color: feiAccent }]}>
                {footerWhisper}
              </Text>
            ) : null}
          </View>
        </View>
      </ScrollView>

      <PenpalDropdown
        hideTrigger
        externalOpen={managePenpalsOpen}
        onExternalClose={() => setManagePenpalsOpen(false)}
        initialView="swap"
        activeLanguage={settings.activeLanguage}
        onSelectLanguage={setActiveLanguage}
        onOpenLevelCheck={() => setLevelCheckOpen(true)}
      />

      <LevelCheckModal
        visible={levelCheckOpen}
        language={settings.activeLanguage}
        onClose={() => setLevelCheckOpen(false)}
      />

      <AnimatedModal
        visible={deleteModalOpen}
        variant="dialog"
        onRequestClose={() => {
          if (!deletingAllData) setDeleteModalOpen(false);
        }}
        closeOnBackdropPress={!deletingAllData}
        backdropAccessibilityLabel={ui.common.cancel}
        contentStyle={[
          styles.deleteModalCard,
          paperShadow,
          {
            backgroundColor: colors.backgroundPaper,
            borderColor: colors.border,
          },
        ]}>
        <View style={styles.deleteModalHeader}>
          <View style={[styles.deleteModalIcon, { backgroundColor: colors.dangerSoft }]}>
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
          </View>
          <Text style={[styles.deleteModalTitle, { color: colors.text }]}>
            {ui.settings.deleteAllDataTitle}
          </Text>
        </View>

        <Text style={[styles.helperText, { color: colors.textSecondary }]}>
          {user && firebaseConfigured
            ? ui.settings.deleteAllDataBodySignedIn
            : ui.settings.deleteAllDataBody}
        </Text>

        {deleteDataError ? (
          <Text style={[styles.testResultText, { color: colors.danger }]}>
            {deleteDataError}
          </Text>
        ) : null}

        <View style={styles.deleteModalActions}>
          <TactilePressable
            pressedScale={0.96}
            disabled={deletingAllData}
            onPress={() => setDeleteModalOpen(false)}
            style={[
              styles.outlineBtn,
              {
                backgroundColor: colors.backgroundElement,
                borderColor: colors.border,
              },
            ]}>
            <Text style={[styles.outlineBtnText, { color: colors.text }]}>
              {ui.common.cancel}
            </Text>
          </TactilePressable>

          <TactilePressable
            depth="chunky"
            haptic="medium"
            disabled={deletingAllData}
            onPress={() => void handleConfirmDeleteAllData()}
            style={[
              styles.dangerPrimaryBtn,
              {
                backgroundColor: colors.danger,
                opacity: deletingAllData ? 0.7 : 1,
              },
            ]}>
            {deletingAllData ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.dangerPrimaryBtnText}>
                {ui.settings.deleteAllDataConfirm}
              </Text>
            )}
          </TactilePressable>
        </View>
      </AnimatedModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: Spacing.xxl,
  },
  pageShell: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.lg,
    gap: Spacing.md,
  },
  header: {
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  card: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  installCard: {
    padding: Spacing.md + 2,
    gap: Spacing.sm + 2,
  },
  installHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm + 2,
  },
  installIconBadge: {
    width: 36,
    height: 36,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: 1,
  },
  installCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  installDescText: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  installCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    gap: 7,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radius.pill,
    minHeight: 40,
  },
  installCtaBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  installHintStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    borderRadius: Radius.md,
  },
  installHintText: {
    flex: 1,
    minWidth: 0,
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '500',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  syncBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  syncBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  accountSignedIn: {
    gap: Spacing.md,
  },
  accountSignedOut: {
    gap: Spacing.md,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  accountAvatar: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accountAvatarText: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  accountMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  accountName: {
    fontSize: 15,
    fontWeight: '700',
  },
  accountEmail: {
    fontSize: 12,
  },
  accountSyncedAt: {
    fontSize: 11,
  },
  accountActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  outlineBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  outlineBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: Radius.pill,
  },
  googleBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  helperText: {
    fontSize: 13,
    lineHeight: 19,
  },
  mono: {
    fontFamily: Fonts?.mono,
    fontSize: 12,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    fontSize: 14,
  },
  eyeBtn: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  testRow: {
    gap: Spacing.sm,
    alignItems: 'flex-start',
  },
  primaryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radius.pill,
    minWidth: 140,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  testResultText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
  languageLevelBlock: {
    gap: Spacing.sm,
  },
  nativeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  nativeBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  nativeChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs + 2,
  },
  nativeChip: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  nativeChipText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  nativeChipSub: {
    fontSize: 10.5,
    fontWeight: '500',
  },
  activeLangHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  activeLangIdentity: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  activeLangCopy: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  checkedDateText: {
    fontSize: 11,
    fontWeight: '500',
  },
  levelCheckBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    borderRadius: Radius.pill,
  },
  levelCheckBtnText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
  },
  levelPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  levelStepPill: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radius.pill,
  },
  levelStepPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  selectedLevelCard: {
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    gap: 3,
  },
  managePenpalsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    borderRadius: Radius.md,
  },
  miniAvatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },
  miniAvatarRing: {
    borderRadius: Radius.pill,
    borderWidth: 2,
  },
  managePenpalsLabel: {
    flex: 1,
    minWidth: 0,
    fontSize: 13.5,
    fontWeight: '700',
  },
  aboutHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  langHeading: {
    fontSize: 13,
    fontWeight: '700',
  },
  levelOptionTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  levelOptionDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  disabledSwitchRow: {
    opacity: 0.68,
  },
  switchCopy: {
    flex: 1,
    gap: 2,
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  switchDesc: {
    fontSize: 12,
    lineHeight: 17,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
  },
  localContextPanel: {
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm + 2,
  },
  localContextStatusRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  localContextStatusIcon: {
    marginTop: 2,
    flexShrink: 0,
  },
  localContextStatusText: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '600',
  },
  localContextActionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  localContextActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  localContextActionText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  localContextRefreshPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  localContextRefreshText: {
    fontSize: 12,
    fontWeight: '600',
  },
  localContextCityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  localContextCityInput: {
    flex: 1,
    minWidth: 0,
    height: 40,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    fontSize: 13.5,
  },
  localContextSaveBtn: {
    flexShrink: 0,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  localContextSaveBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  localContextErrorText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
  localContextPrivacyText: {
    fontSize: 11.5,
    lineHeight: 16,
  },
  modelField: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  previewRow: {
    gap: Spacing.sm,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: Radius.md,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  noticeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  bonusCard: {
    borderWidth: 1.5,
  },
  bonusTitleRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bonusSectionTitle: {
    flexShrink: 1,
  },
  bonusBadge: {
    flexShrink: 0,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  bonusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  bonusToggleBlock: {
    gap: Spacing.sm,
  },
  bonusHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  bonusAvatarStack: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
  },
  bonusNamesTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 13.5,
    fontWeight: '600',
  },
  bonusBodyText: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  bonusActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    paddingTop: 2,
  },
  bonusChatBtn: {
    paddingHorizontal: 15,
    paddingVertical: 9,
    borderRadius: Radius.pill,
  },
  bonusChatBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  firebaseFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.xs,
  },
  firebaseFooterText: {
    fontSize: 11.5,
    lineHeight: 16,
    textAlign: 'center',
    flexShrink: 1,
  },
  footerStampWrap: {
    alignItems: 'center',
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
    gap: 6,
  },
  footerStampRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  footerStampText: {
    fontSize: 11,
    fontWeight: '500',
    letterSpacing: 0.2,
  },
  secretKeyBtn: {
    width: 24,
    height: 24,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerWhisperText: {
    fontSize: 11,
    fontWeight: '600',
    fontStyle: 'italic',
  },
  e2eeCheckingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
  },
  e2eeBox: {
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  e2eeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  e2eeTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  e2eeInputBorder: {
    borderWidth: StyleSheet.hairlineWidth,
  },
  e2eeConfirmInput: {
    height: 44,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.md,
    fontSize: 14,
  },
  e2eePillRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  e2eePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  e2eePillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  forgotLinkBtn: {
    alignSelf: 'flex-start',
    paddingTop: 2,
  },
  forgotLinkText: {
    fontSize: 12,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  dangerOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignSelf: 'flex-start',
  },
  dangerOutlineBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  deleteModalCard: {
    width: '100%',
    maxWidth: 400,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  deleteModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  deleteModalIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteModalTitle: {
    fontSize: 17,
    fontWeight: '700',
    flex: 1,
  },
  deleteModalActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  dangerPrimaryBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.md,
    minWidth: 120,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
