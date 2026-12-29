import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LevelCheckModal } from '@/components/LevelCheckModal';
import { PenpalAvatar } from '@/components/PenpalAvatar';
import {
  DEFAULT_CHAT_MODEL,
  DEFAULT_TTS_MODEL,
  LEVEL_DESCRIPTIONS,
  PENPALS,
  PROFICIENCY_LEVELS,
} from '@/constants/penpals';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import {
  getNativeLanguageOption,
  NATIVE_LANGUAGES,
} from '@/languages/nativeLanguages';
import {
  ALL_LANGUAGE_PACKS,
  getPenpalAccent,
  getVisibleLanguages,
} from '@/languages/registry';
import { testGeminiConnection } from '@/services/gemini';
import type { LanguageCode } from '@/types/penpal';

function formatShortCheckedDate(iso?: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export default function SettingsScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { locale, ui, fmt } = useI18n();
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
    toggleLanguageEnabled,
    getDialectProgress,
    loadSampleJournal,
    cloudSyncStatus,
    cloudSyncError,
    lastSyncedAt,
    syncNow,
  } = usePenpal();

  const [revealKey, setRevealKey] = useState(false);
  const [testingKey, setTestingKey] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [sampleLoadedNotice, setSampleLoadedNotice] = useState(false);
  const [footerTaps, setFooterTaps] = useState(0);
  const [bonusCardRevealed, setBonusCardRevealed] = useState(settings.unlockBonusLanguages);
  const [levelCheckOpen, setLevelCheckOpen] = useState(false);

  useEffect(() => {
    if (settings.unlockBonusLanguages) {
      setBonusCardRevealed(true);
    }
  }, [settings.unlockBonusLanguages]);

  const visibleLanguages = useMemo(
    () => getVisibleLanguages(settings.unlockBonusLanguages, settings.enabledLanguages),
    [settings.enabledLanguages, settings.unlockBonusLanguages],
  );
  const manageablePacks = useMemo(
    () =>
      ALL_LANGUAGE_PACKS.filter(
        (pack) => !pack.hiddenByDefault || settings.unlockBonusLanguages,
      ),
    [settings.unlockBonusLanguages],
  );
  const enabledLanguageSet = useMemo(
    () => new Set<LanguageCode>(visibleLanguages),
    [visibleLanguages],
  );

  const showBonusCard = bonusCardRevealed || settings.unlockBonusLanguages;
  const activePenpal = PENPALS[settings.activeLanguage];
  const activeAccent = getPenpalAccent(settings.activeLanguage, isDark);
  const activeSoftBg = isDark ? activePenpal.accentSoftDark : activePenpal.accentSoft;
  const primaryTextOnAccent = isDark ? '#161412' : '#FFFFFF';
  const selectedNativeOption = getNativeLanguageOption(settings.nativeLanguage);
  const checkedDateLabel = formatShortCheckedDate(
    settings.levelCheckedAt?.[settings.activeLanguage],
  );
  const fei = PENPALS['zh-LM'];
  const feiAccent = getPenpalAccent('zh-LM', isDark);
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
      ? "Someone's knocking at the back alley..."
      : !showBonusCard && footerTaps === 3
        ? '2 more taps...'
        : !showBonusCard && footerTaps === 4
          ? '1 more tap...'
          : null;

  const handleTestKey = async () => {
    setTestingKey(true);
    setTestResult(null);
    try {
      const reply = await testGeminiConnection(settings.geminiApiKey, settings.chatModel);
      setTestResult({ ok: true, message: `Connected (${settings.chatModel}): ${reply}` });
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Connection test failed.',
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

          {/* Account & Firebase Cloud Sync */}
          <View
            style={[
              styles.card,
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
                          : colors.sageSoft,
                    },
                  ]}>
                  <Ionicons
                    name={
                      cloudSyncStatus === 'syncing'
                        ? 'sync-outline'
                        : cloudSyncStatus === 'error'
                          ? 'cloud-offline-outline'
                          : 'cloud-done-outline'
                    }
                    size={13}
                    color={cloudSyncStatus === 'error' ? colors.danger : colors.sage}
                  />
                  <Text
                    style={[
                      styles.syncBadgeText,
                      { color: cloudSyncStatus === 'error' ? colors.danger : colors.sage },
                    ]}>
                    {cloudSyncStatus === 'syncing'
                      ? ui.common.syncing
                      : cloudSyncStatus === 'error'
                        ? ui.common.syncError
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
                      {user.displayName || 'Google Account'}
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
                        Last synced{' '}
                        {new Date(lastSyncedAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </Text>
                    ) : null}
                  </View>
                </View>

                <Text style={[styles.helperText, { color: colors.textSecondary }]}>
                  {ui.settings.cloudSyncSignedInDesc}
                </Text>

                <View style={styles.accountActions}>
                  <Pressable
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
                  </Pressable>
                  <Pressable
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
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.accountSignedOut}>
                <Text style={[styles.helperText, { color: colors.textSecondary }]}>
                  {ui.settings.cloudSyncSignedOutDesc}
                </Text>

                {firebaseConfigured ? (
                  <Pressable
                    onPress={() => void signInWithGoogle()}
                    disabled={signingIn}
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
                  </Pressable>
                ) : (
                  <View
                    style={[
                      styles.firebaseHintBox,
                      {
                        backgroundColor: colors.backgroundElement,
                        borderColor: colors.border,
                      },
                    ]}>
                    <Ionicons
                      name="cloud-outline"
                      size={16}
                      color={colors.textSecondary}
                    />
                    <Text style={[styles.firebaseHintText, { color: colors.textSecondary }]}>
                      Firebase isn’t configured yet. Add{' '}
                      <Text style={styles.mono}>EXPO_PUBLIC_FIREBASE_*</Text> keys in{' '}
                      <Text style={styles.mono}>.env</Text> (see{' '}
                      <Text style={styles.mono}>.env.example</Text>) to turn on Google login and
                      Firestore sync.
                    </Text>
                  </View>
                )}
              </View>
            )}

            {authError || cloudSyncError ? (
              <Text style={[styles.testResultText, { color: colors.danger }]}>
                {authError || cloudSyncError}
              </Text>
            ) : null}
          </View>

          {/* Gemini API Section */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: colors.border,
              },
            ]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {ui.settings.geminiApiTitle}
            </Text>
            <Text style={[styles.helperText, { color: colors.textSecondary }]}>
              Your key stays stored locally on this device (or set{' '}
              <Text style={styles.mono}>EXPO_PUBLIC_GEMINI_API_KEY</Text> in{' '}
              <Text style={styles.mono}>.env</Text>).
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
              <Pressable
                onPress={() => setRevealKey((v) => !v)}
                style={[styles.eyeBtn, { backgroundColor: colors.backgroundElement }]}
                accessibilityLabel={revealKey ? 'Hide API key' : 'Show API key'}>
                <Ionicons
                  name={revealKey ? 'eye-off-outline' : 'eye-outline'}
                  size={18}
                  color={colors.textSecondary}
                />
              </Pressable>
            </View>

            <View style={styles.testRow}>
              <Pressable
                onPress={handleTestKey}
                disabled={testingKey || !settings.geminiApiKey.trim()}
                style={[
                  styles.primaryBtn,
                  {
                    backgroundColor:
                      settings.geminiApiKey.trim() && !testingKey
                        ? activeAccent
                        : colors.backgroundSelected,
                  },
                ]}>
                {testingKey ? (
                  <ActivityIndicator size="small" color={primaryTextOnAccent} />
                ) : (
                  <Text
                    style={[
                      styles.primaryBtnText,
                      {
                        color:
                          settings.geminiApiKey.trim() && !testingKey
                            ? primaryTextOnAccent
                            : colors.textMuted,
                      },
                    ]}>
                    {ui.settings.testConnection}
                  </Text>
                )}
              </Pressable>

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

          {/* Native / Explanation Language */}
          <View
            style={[
              styles.card,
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
                  <Pressable
                    key={option.code}
                    onPress={() => updateSettings({ nativeLanguage: option.code })}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`Set explanation language to ${option.label}`}
                    style={({ pressed }) => [
                      styles.nativeChip,
                      {
                        backgroundColor: selected
                          ? activeSoftBg
                          : colors.backgroundElement,
                        borderColor: selected ? activeAccent : 'transparent',
                        opacity: pressed ? 0.85 : 1,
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
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Organic Comfort Level (Active Penpal Expanded + Compact Dialect Swap List) */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: colors.border,
              },
            ]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {ui.settings.levelTitle}
            </Text>
            <Text style={[styles.helperText, { color: colors.textSecondary }]}>
              {ui.settings.levelDesc}
            </Text>

            {/* Active Penpal Expanded Level Picker + 1-Min Voice Check-In */}
            <View style={styles.languageLevelBlock}>
              <View style={styles.activeLangHeaderRow}>
                <View style={styles.activeLangIdentity}>
                  <PenpalAvatar language={settings.activeLanguage} size={40} />
                  <View style={styles.activeLangCopy}>
                    <Text style={[styles.langHeading, { color: activeAccent }]}>
                      {activePenpal.name} · {activePenpal.languageLabel} (
                      {activePenpal.nativeLanguageLabel})
                    </Text>
                    {checkedDateLabel ? (
                      <Text style={[styles.checkedDateText, { color: colors.textMuted }]}>
                        Voice check-in · {checkedDateLabel}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </View>

              <Pressable
                onPress={() => setLevelCheckOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`Take 1-minute voice level check with ${activePenpal.name}`}
                style={({ pressed }) => [
                  styles.levelCheckBtn,
                  {
                    backgroundColor: activeSoftBg,
                    borderColor: `${activeAccent}50`,
                    opacity: pressed ? 0.86 : 1,
                  },
                ]}>
                <Ionicons name="mic-outline" size={16} color={activeAccent} />
                <Text style={[styles.levelCheckBtnText, { color: activeAccent }]}>
                  {ui.settings.checkLevelBtn}
                </Text>
                <Ionicons name="chevron-forward" size={15} color={activeAccent} />
              </Pressable>

              <View style={styles.levelOptions}>
                {PROFICIENCY_LEVELS.map((level, index) => {
                  const info = LEVEL_DESCRIPTIONS[level];
                  const selected = settings.levels[settings.activeLanguage] === level;
                  const translatedName = ui.levels[level] || info.shortLabel;
                  const levelTitle =
                    locale === 'en' ? info.label : `${index + 1} · ${translatedName}`;
                  const levelDescription =
                    ui.settings.levelDescriptions[level] || info.description;
                  return (
                    <Pressable
                      key={level}
                      onPress={() => setLanguageLevel(settings.activeLanguage, level)}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`${levelTitle}: ${levelDescription}`}
                      style={[
                        styles.levelOptionCard,
                        {
                          backgroundColor: selected
                            ? activeSoftBg
                            : colors.backgroundElement,
                          borderColor: selected ? activeAccent : colors.border,
                        },
                      ]}>
                      <View style={styles.levelOptionHeader}>
                        <Text
                          style={[
                            styles.levelOptionTitle,
                            { color: selected ? activeAccent : colors.text },
                          ]}>
                          {levelTitle}
                        </Text>
                        {selected ? (
                          <Ionicons
                            name="checkmark-circle"
                            size={18}
                            color={activeAccent}
                          />
                        ) : null}
                      </View>
                      <Text style={[styles.levelOptionDesc, { color: colors.textSecondary }]}>
                        {levelDescription}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            {/* Compact Languages & Dialects Swap List (scales to 12+ languages) */}
            <View style={styles.dialectsSection}>
              <Text style={[styles.subsectionTitle, { color: colors.text }]}>
                {ui.settings.dialectsSwapTitle}
              </Text>
              <Text style={[styles.helperText, { color: colors.textSecondary }]}>
                Tap a penpal to focus their level above, or toggle dialects in/out of your
                dropdown without losing saved letters or phrases.
              </Text>

              <View style={styles.dialectList}>
                {manageablePacks.map((pack) => {
                  const packAccent = getPenpalAccent(pack.code, isDark);
                  const packSoftBg = isDark
                    ? pack.profile.accentSoftDark
                    : pack.profile.accentSoft;
                  const isEnabled = enabledLanguageSet.has(pack.code);
                  const isFocused = pack.code === settings.activeLanguage;
                  const isLastActive = isEnabled && visibleLanguages.length <= 1;
                  const progress = getDialectProgress(pack.code);
                  const levelInfo = LEVEL_DESCRIPTIONS[progress.level];

                  return (
                    <View
                      key={pack.code}
                      style={[
                        styles.dialectRow,
                        {
                          backgroundColor: isFocused
                            ? packSoftBg
                            : colors.backgroundElement,
                          borderColor: isFocused ? packAccent : 'transparent',
                          opacity: isEnabled ? 1 : 0.72,
                        },
                      ]}>
                      <Pressable
                        onPress={() => {
                          if (!isEnabled) {
                            toggleLanguageEnabled(pack.code, true);
                          }
                          setActiveLanguage(pack.code);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Focus ${pack.profile.name} (${pack.profile.languageLabel})`}
                        style={styles.dialectRowMain}>
                        <PenpalAvatar language={pack.code} size={34} />

                        <View style={styles.dialectRowMeta}>
                          <View style={styles.dialectTitleRow}>
                            <Text
                              style={[styles.dialectName, { color: colors.text }]}
                              numberOfLines={1}>
                              {pack.profile.name} · {pack.profile.nativeLanguageLabel}
                            </Text>
                            <View
                              style={[
                                styles.dialectLevelPill,
                                {
                                  backgroundColor: colors.backgroundPaper,
                                  borderColor: colors.border,
                                },
                              ]}>
                              <Text
                                style={[
                                  styles.dialectLevelPillText,
                                  { color: packAccent },
                                ]}>
                                {ui.levels[progress.level] ?? levelInfo.shortLabel}
                              </Text>
                            </View>
                          </View>

                          <Text
                            style={[
                              styles.dialectProgressText,
                              { color: colors.textSecondary },
                            ]}
                            numberOfLines={1}>
                            {progress.conversationCount}{' '}
                            {progress.conversationCount === 1
                              ? ui.journal.letterSingular
                              : ui.journal.letterPlural}{' '}
                            · {progress.phraseCount}{' '}
                            {progress.phraseCount === 1
                              ? ui.journal.phraseSingular
                              : ui.journal.phrasePlural}
                            {progress.naturalPhraseCount > 0
                              ? ` · ${progress.naturalPhraseCount} ${ui.journal.familiarityNatural.toLowerCase()}`
                              : ''}
                          </Text>
                        </View>
                      </Pressable>

                      <Switch
                        value={isEnabled}
                        disabled={isLastActive}
                        onValueChange={(val) => toggleLanguageEnabled(pack.code, val)}
                        trackColor={{ true: packAccent }}
                        accessibilityLabel={`Toggle ${pack.profile.name} (${pack.profile.languageLabel})`}
                      />
                    </View>
                  );
                })}
              </View>
            </View>
          </View>

          {/* Organic Reading & Audio Aids */}
          <View
            style={[
              styles.card,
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
                trackColor={{ true: activeAccent }}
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
                    ? 'Paused while Save API quota is on — tap Listen anytime to hear replies.'
                    : ui.settings.autoPlayReplyDesc}
                </Text>
              </View>
              <Switch
                value={settings.autoPlayReply && !settings.quotaSaverMode}
                disabled={Boolean(settings.quotaSaverMode)}
                onValueChange={(val) => updateSettings({ autoPlayReply: val })}
                trackColor={{ true: activeAccent }}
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
                trackColor={{ true: activeAccent }}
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
                trackColor={{ true: activeAccent }}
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
                  {settings.quotaSaverMode ? 'On-demand' : ui.settings.alwaysOn}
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
                trackColor={{ true: activeAccent }}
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
                trackColor={{ true: activeAccent }}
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
                trackColor={{ true: activeAccent }}
              />
            </View>
          </View>

          {/* Advanced Models & Sample Data */}
          <View
            style={[
              styles.card,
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
              <Pressable
                onPress={() => {
                  loadSampleJournal();
                  setSampleLoadedNotice(true);
                }}
                style={[styles.secondaryBtn, { backgroundColor: colors.backgroundElement }]}>
                <Ionicons name="sparkles-outline" size={16} color={colors.text} />
                <Text style={[styles.secondaryBtnText, { color: colors.text }]}>
                  {fmt(ui.settings.loadSamplesBtn, { count: visibleLanguages.length })}
                </Text>
              </Pressable>
              {sampleLoadedNotice ? (
                <Text style={[styles.noticeText, { color: colors.sage }]}>
                  Sample chats & phrases added to Talk and Journal!
                </Text>
              ) : null}
            </View>
          </View>

          {/* About Penpal · AI-Generated Project */}
          <View
            style={[
              styles.card,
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
              Penpal&apos;s codebase, user interface, and offline sample conversations &amp; signs
              are AI-generated under human direction. Live voice conversation, gentle recasts,
              pronunciation coaching, level check-ins, and Camera Lens translations are powered by
              the Google Gemini API at runtime using your own API key.
            </Text>
          </View>

          {/* Hidden Back-Alley Bonus Card (revealed via 5 footer taps or discreet key icon) */}
          {showBonusCard ? (
            <View
              style={[
                styles.card,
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
                    <PenpalAvatar language="zh-LM" size={30} />
                    <PenpalAvatar language="en-STR" size={30} />
                    <PenpalAvatar language="en-MOB" size={30} />
                  </View>
                  <Text
                    style={[styles.bonusNamesTitle, { color: colors.text }]}
                    numberOfLines={1}>
                    {fei.name} · {trey.name} · {sal.name}
                  </Text>
                  <Switch
                    value={settings.unlockBonusLanguages}
                    onValueChange={(val) => updateSettings({ unlockBonusLanguages: val })}
                    trackColor={{ true: feiAccent }}
                    accessibilityLabel="Unlock hidden Back-Alley Bonus penpals"
                  />
                </View>

                <Text style={[styles.bonusBodyText, { color: colors.textSecondary }]}>
                  {ui.settings.bonusCardBody}
                </Text>
              </View>

              {settings.unlockBonusLanguages ? (
                <View style={styles.bonusActionRow}>
                  <Pressable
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
                    accessibilityLabel="Chat with Fei"
                    style={({ pressed }) => [
                      styles.bonusChatBtn,
                      {
                        backgroundColor: feiAccent,
                        opacity: pressed ? 0.88 : 1,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.bonusChatBtnText,
                        { color: primaryTextOnAccent },
                      ]}>
                      Fei (流氓中文) →
                    </Text>
                  </Pressable>

                  <Pressable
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
                    accessibilityLabel="Chat with Trey"
                    style={({ pressed }) => [
                      styles.bonusChatBtn,
                      {
                        backgroundColor: treyAccent,
                        opacity: pressed ? 0.88 : 1,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.bonusChatBtnText,
                        { color: primaryTextOnAccent },
                      ]}>
                      Trey (Southside) →
                    </Text>
                  </Pressable>

                  <Pressable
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
                    accessibilityLabel="Chat with Sal"
                    style={({ pressed }) => [
                      styles.bonusChatBtn,
                      {
                        backgroundColor: salAccent,
                        opacity: pressed ? 0.88 : 1,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.bonusChatBtnText,
                        { color: primaryTextOnAccent },
                      ]}>
                      Sal (Mobster) →
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Understated Stationery Footer Stamp + Discreet Secret Key */}
          <View style={styles.footerStampWrap}>
            <View style={styles.footerStampRow}>
              <Pressable
                onPress={handleFooterStampPress}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Penpal version stamp">
                <Text style={[styles.footerStampText, { color: colors.textMuted }]}>
                  Penpal · Crafted for organic conversation · v1.0
                </Text>
              </Pressable>

              <Pressable
                onPress={handleKeyButtonPress}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Secret bonus penpal key"
                style={({ pressed }) => [
                  styles.secretKeyBtn,
                  {
                    backgroundColor: showBonusCard
                      ? isDark
                        ? fei.accentSoftDark
                        : fei.accentSoft
                      : 'transparent',
                    opacity: pressed ? 0.65 : 0.72,
                  },
                ]}>
                <Ionicons
                  name={showBonusCard ? 'sparkles-outline' : 'key-outline'}
                  size={13}
                  color={showBonusCard ? feiAccent : colors.textMuted}
                />
              </Pressable>
            </View>

            {footerWhisper ? (
              <Text style={[styles.footerWhisperText, { color: feiAccent }]}>
                {footerWhisper}
              </Text>
            ) : null}
          </View>
        </View>
      </ScrollView>

      <LevelCheckModal
        visible={levelCheckOpen}
        language={settings.activeLanguage}
        onClose={() => setLevelCheckOpen(false)}
      />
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
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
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
  firebaseHintBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  firebaseHintText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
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
    borderWidth: 1.25,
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
    borderWidth: 1,
  },
  levelCheckBtnText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
  },
  dialectsSection: {
    gap: Spacing.sm,
  },
  subsectionTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  dialectList: {
    gap: Spacing.sm,
  },
  dialectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: 9,
    borderRadius: Radius.md,
    borderWidth: 1.25,
  },
  dialectRowMain: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  dialectAvatarSmall: {
    width: 34,
    height: 34,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  dialectMonogramSmall: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  dialectRowMeta: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  dialectTitleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  dialectName: {
    fontSize: 13.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  dialectLevelPill: {
    paddingHorizontal: 7,
    paddingVertical: 1.5,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dialectLevelPillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  dialectProgressText: {
    fontSize: 11.5,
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
  levelOptions: {
    gap: Spacing.sm,
  },
  levelOptionCard: {
    borderRadius: Radius.md,
    borderWidth: 1.5,
    padding: Spacing.md,
    gap: 4,
  },
  levelOptionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  levelOptionTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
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
    gap: 4,
    flexShrink: 0,
  },
  bonusNamesTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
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
});
