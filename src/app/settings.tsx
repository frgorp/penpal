import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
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

import {
  DEFAULT_CHAT_MODEL,
  DEFAULT_TTS_MODEL,
  LEVEL_DESCRIPTIONS,
  PENPALS,
} from '@/constants/penpals';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { usePenpal } from '@/context/PenpalContext';
import { useTheme } from '@/hooks/use-theme';
import { testGeminiConnection } from '@/services/gemini';
import type { LanguageCode, ProficiencyLevel } from '@/types/penpal';

const LEVELS: ProficiencyLevel[] = ['seedling', 'growing', 'conversational'];
const LANGUAGES: LanguageCode[] = ['ja', 'fr', 'zh-TW', 'zh-HEN'];

export default function SettingsScreen() {
  const { colors, isDark } = useTheme();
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
    updateSettings,
    setLanguageLevel,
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

  const activeAccent = PENPALS[settings.activeLanguage].accent;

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
            <Text style={[styles.title, { color: colors.text }]}>Settings</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Configure Google cloud sync, Gemini voice, and reading aids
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
                Account & Cloud Sync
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
                      ? 'Syncing...'
                      : cloudSyncStatus === 'error'
                        ? 'Sync error'
                        : 'Synced'}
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
                  Your letters, phrasebook, and comfort levels sync automatically to Firebase. Your
                  Gemini API key stays private on this device.
                </Text>

                <View style={styles.accountActions}>
                  <Pressable
                    onPress={() => void syncNow()}
                    disabled={cloudSyncStatus === 'syncing'}
                    style={[styles.primaryBtn, { backgroundColor: activeAccent }]}>
                    {cloudSyncStatus === 'syncing' ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.primaryBtnText}>Sync Now</Text>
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
                    <Text style={[styles.outlineBtnText, { color: colors.text }]}>Sign Out</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.accountSignedOut}>
                <Text style={[styles.helperText, { color: colors.textSecondary }]}>
                  Sign in with Google to keep your penpal letters, saved phrases, and comfort levels
                  retained across devices. Your Gemini API key always stays local.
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
                          Continue with Google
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
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Gemini API</Text>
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
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>Test Connection</Text>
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

          {/* Organic Comfort Level per Language */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: colors.border,
              },
            ]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Penpal Comfort Level
            </Text>
            <Text style={[styles.helperText, { color: colors.textSecondary }]}>
              Each penpal adapts sentence length, vocabulary, and speaking pace organically.
            </Text>

            {LANGUAGES.map((lang) => {
              const penpal = PENPALS[lang];
              const current = settings.levels[lang];
              return (
                <View key={lang} style={styles.languageLevelBlock}>
                  <Text style={[styles.langHeading, { color: penpal.accent }]}>
                    {penpal.name} · {penpal.languageLabel} ({penpal.nativeLanguageLabel})
                  </Text>
                  <View style={styles.levelOptions}>
                    {LEVELS.map((level) => {
                      const info = LEVEL_DESCRIPTIONS[level];
                      const selected = current === level;
                      return (
                        <Pressable
                          key={level}
                          onPress={() => setLanguageLevel(lang, level)}
                          style={[
                            styles.levelOptionCard,
                            {
                              backgroundColor: selected
                                ? isDark
                                  ? penpal.accentSoftDark
                                  : penpal.accentSoft
                                : colors.backgroundElement,
                              borderColor: selected ? penpal.accent : 'transparent',
                            },
                          ]}>
                          <View style={styles.levelOptionHeader}>
                            <Text style={[styles.levelOptionTitle, { color: colors.text }]}>
                              {info.label}
                            </Text>
                            {selected ? (
                              <Ionicons
                                name="checkmark-circle"
                                size={18}
                                color={penpal.accent}
                              />
                            ) : null}
                          </View>
                          <Text style={[styles.levelOptionDesc, { color: colors.textSecondary }]}>
                            {info.description}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              );
            })}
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
              Reading & Voice Aids
            </Text>

            <View style={styles.switchRow}>
              <View style={styles.switchCopy}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>
                  Furigana & Pinyin
                </Text>
                <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>
                  Show hiragana above Japanese kanji and Pinyin above Chinese characters
                </Text>
              </View>
              <Switch
                value={settings.showFurigana}
                onValueChange={(val) => updateSettings({ showFurigana: val })}
                trackColor={{ true: activeAccent }}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.switchRow}>
              <View style={styles.switchCopy}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>
                  Auto-play penpal replies
                </Text>
                <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>
                  Hear your penpal speak as soon as they answer
                </Text>
              </View>
              <Switch
                value={settings.autoPlayReply}
                onValueChange={(val) => updateSettings({ autoPlayReply: val })}
                trackColor={{ true: activeAccent }}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.switchRow}>
              <View style={styles.switchCopy}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>
                  Gemini natural voice (TTS)
                </Text>
                <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>
                  Uses expressive Gemini audio replies; falls back to device voice automatically
                </Text>
              </View>
              <Switch
                value={settings.useGeminiVoice}
                onValueChange={(val) => updateSettings({ useGeminiVoice: val })}
                trackColor={{ true: activeAccent }}
              />
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.switchRow}>
              <View style={styles.switchCopy}>
                <Text style={[styles.switchLabel, { color: colors.text }]}>
                  Always show English meaning
                </Text>
                <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>
                  Off by default so you absorb meaning naturally before peeking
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
                  Sound & mouth-feel tips
                </Text>
                <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>
                  Show gentle tongue, lip, and tone cues on voice turns when helpful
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
                  Camera Lens live scan
                </Text>
                <Text style={[styles.switchDesc, { color: colors.textSecondary }]}>
                  Auto-translate signs in the live camera viewfinder; turn off for capture-only mode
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
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Models & Preview</Text>

            <View style={styles.modelField}>
              <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
                Multimodal conversation & transcription model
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
                Gemini TTS voice model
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
                  Load sample chats for all 4 penpals
                </Text>
              </Pressable>
              {sampleLoadedNotice ? (
                <Text style={[styles.noticeText, { color: colors.sage }]}>
                  Sample chats & phrases added to Talk and Journal!
                </Text>
              ) : null}
            </View>
          </View>
        </View>
      </ScrollView>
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
  },
  levelOptionTitle: {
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
});
