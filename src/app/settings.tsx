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
import { usePenpal } from '@/context/PenpalContext';
import { useTheme } from '@/hooks/use-theme';
import { testGeminiConnection } from '@/services/gemini';
import type { LanguageCode, ProficiencyLevel } from '@/types/penpal';

const LEVELS: ProficiencyLevel[] = ['seedling', 'growing', 'conversational'];
const LANGUAGES: LanguageCode[] = ['ja', 'fr', 'zh-TW'];

export default function SettingsScreen() {
  const { colors, isDark } = useTheme();
  const { settings, updateSettings, setLanguageLevel, loadSampleJournal } = usePenpal();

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
              Configure Gemini voice, comfort levels, and reading aids
            </Text>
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
                  Show hiragana above Japanese kanji and Pinyin above Traditional Chinese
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
                  Load sample Japanese, French & Chinese chats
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
