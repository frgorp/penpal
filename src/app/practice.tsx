import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EchoStudio } from '@/components/EchoStudio';
import { ListenCatchCard } from '@/components/ListenCatchCard';
import { MomentsGrid } from '@/components/MomentsGrid';
import { RecallDeck } from '@/components/RecallDeck';
import { getVisibleLanguages, PENPALS, supportsRubyReadings } from '@/constants/penpals';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { usePenpal } from '@/context/PenpalContext';
import { useTheme } from '@/hooks/use-theme';
import { stopAllAudioPlayback } from '@/services/speech';
import type { LanguageCode, PracticeMode } from '@/types/penpal';

const PRACTICE_MODES: {
  key: PracticeMode;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'echo', label: 'Echo', icon: 'mic-outline', activeIcon: 'mic' },
  { key: 'moments', label: 'Moments', icon: 'compass-outline', activeIcon: 'compass' },
  { key: 'recall', label: 'Recall', icon: 'bulb-outline', activeIcon: 'bulb' },
  { key: 'listen', label: 'Listen', icon: 'ear-outline', activeIcon: 'ear' },
];

export default function PracticeScreen() {
  const isFocused = useIsFocused();
  const { colors, isDark } = useTheme();
  const {
    settings,
    activeLanguage,
    phrases,
    setActiveLanguage,
    updateSettings,
    focusedPracticePhraseId,
    setFocusedPracticePhraseId,
  } = usePenpal();

  const [mode, setMode] = useState<PracticeMode>('echo');
  const [targetEchoPhraseId, setTargetEchoPhraseId] = useState<string | null>(null);

  const penpal = PENPALS[activeLanguage];
  const visibleLanguages = getVisibleLanguages(settings.unlockBonusLanguages);
  const isCompactSwitcher = visibleLanguages.length >= 5;
  const supportsRuby = supportsRubyReadings(activeLanguage);

  // Route handoff from Journal phrasebook -> focus that saved phrase in Echo studio.
  useEffect(() => {
    if (!focusedPracticePhraseId) return;
    const matched = phrases.find((p) => p.id === focusedPracticePhraseId);
    if (matched && matched.language !== activeLanguage) {
      setActiveLanguage(matched.language);
    }
    setMode('echo');
    setTargetEchoPhraseId(focusedPracticePhraseId);
    setFocusedPracticePhraseId(null);
  }, [
    activeLanguage,
    focusedPracticePhraseId,
    phrases,
    setActiveLanguage,
    setFocusedPracticePhraseId,
  ]);

  // Stop audio cleanly on unmount or tab blur.
  useEffect(() => {
    return () => {
      void stopAllAudioPlayback();
    };
  }, []);

  useEffect(() => {
    if (!isFocused) {
      void stopAllAudioPlayback();
    }
  }, [isFocused]);

  const handleSelectLanguage = (lang: LanguageCode) => {
    if (lang === activeLanguage) return;
    void stopAllAudioPlayback();
    setActiveLanguage(lang);
  };

  const handleSelectMode = (nextMode: PracticeMode) => {
    if (nextMode === mode) return;
    void stopAllAudioPlayback();
    setMode(nextMode);
  };

  const handleConsumedInitialPhrase = useCallback(() => {
    setTargetEchoPhraseId(null);
  }, []);

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.pageShell}>
        {/* Top Penpal Switcher (matching Talk & Lens proportions for 390px) */}
        <View
          style={[
            styles.header,
            {
              borderBottomColor: colors.border,
              backgroundColor: colors.background,
            },
          ]}>
          <View
            style={[
              styles.languageSwitcher,
              { backgroundColor: colors.backgroundElement },
            ]}>
            {visibleLanguages.map((lang) => {
              const profile = PENPALS[lang];
              const selected = lang === activeLanguage;
              return (
                <Pressable
                  key={lang}
                  onPress={() => handleSelectLanguage(lang)}
                  style={[
                    styles.languageTab,
                    isCompactSwitcher && styles.languageTabCompact,
                    selected && {
                      backgroundColor: colors.backgroundPaper,
                      shadowColor: colors.shadow,
                      shadowOpacity: 0.08,
                      shadowRadius: 4,
                      shadowOffset: { width: 0, height: 1 },
                      elevation: 2,
                    },
                  ]}>
                  <View
                    style={[
                      styles.languageTabTop,
                      isCompactSwitcher && styles.languageTabTopCompact,
                    ]}>
                    <View
                      style={[
                        styles.langDot,
                        isCompactSwitcher && styles.langDotCompact,
                        { backgroundColor: profile.accent, opacity: selected ? 1 : 0.45 },
                      ]}
                    />
                    <Text
                      style={[
                        styles.languageTabText,
                        isCompactSwitcher && styles.languageTabTextCompact,
                        { color: selected ? colors.text : colors.textSecondary },
                      ]}
                      numberOfLines={1}>
                      {profile.name}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.languageTabSubtext,
                      isCompactSwitcher && styles.languageTabSubtextCompact,
                      { color: selected ? profile.accent : colors.textMuted },
                    ]}
                    numberOfLines={1}>
                    {profile.nativeLanguageLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Sub-header with Practice title & Ruby toggle */}
        <View style={styles.subHeader}>
          <Text style={[styles.subTitle, { color: colors.text }]} numberOfLines={1}>
            Practice with {penpal.name}
          </Text>

          <View style={styles.headerActions}>
            {supportsRuby ? (
              <Pressable
                onPress={() => updateSettings({ showFurigana: !settings.showFurigana })}
                style={[
                  styles.iconPill,
                  {
                    backgroundColor: settings.showFurigana
                      ? isDark
                        ? penpal.accentSoftDark
                        : penpal.accentSoft
                      : colors.backgroundElement,
                  },
                ]}
                accessibilityLabel={
                  activeLanguage === 'ja'
                    ? 'Toggle Japanese Furigana'
                    : 'Toggle Chinese Pinyin'
                }>
                <Text
                  style={[
                    styles.furiganaPillText,
                    {
                      color: settings.showFurigana ? penpal.accent : colors.textSecondary,
                    },
                  ]}>
                  {activeLanguage === 'ja' ? 'ふり' : '拼音'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* 4-Pill Mode Switcher: Echo · Moments · Recall · Listen */}
        <View style={styles.modeBarWrap}>
          <View
            style={[
              styles.modeBar,
              { backgroundColor: colors.backgroundElement },
            ]}>
            {PRACTICE_MODES.map((item) => {
              const selected = mode === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => handleSelectMode(item.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  style={[
                    styles.modePill,
                    selected && {
                      backgroundColor: colors.backgroundPaper,
                      shadowColor: colors.shadow,
                      shadowOpacity: 0.08,
                      shadowRadius: 4,
                      shadowOffset: { width: 0, height: 1 },
                      elevation: 2,
                    },
                  ]}>
                  <Ionicons
                    name={selected ? item.activeIcon : item.icon}
                    size={14}
                    color={selected ? penpal.accent : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.modePillText,
                      { color: selected ? colors.text : colors.textSecondary },
                    ]}
                    numberOfLines={1}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Active Practice Mode Content */}
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          {mode === 'echo' ? (
            <EchoStudio
              initialPhraseId={targetEchoPhraseId}
              onConsumedInitialPhrase={handleConsumedInitialPhrase}
            />
          ) : mode === 'moments' ? (
            <MomentsGrid />
          ) : mode === 'recall' ? (
            <RecallDeck />
          ) : (
            <ListenCatchCard />
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  pageShell: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: Spacing.sm,
  },
  languageSwitcher: {
    flex: 1,
    flexDirection: 'row',
    padding: 3,
    borderRadius: Radius.md,
  },
  languageTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: Radius.sm + 2,
  },
  languageTabCompact: {
    paddingHorizontal: 3,
    paddingVertical: 5,
  },
  languageTabTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  languageTabTopCompact: {
    gap: 3,
  },
  langDot: {
    width: 6,
    height: 6,
    borderRadius: Radius.pill,
  },
  langDotCompact: {
    width: 5,
    height: 5,
  },
  languageTabText: {
    fontSize: 12,
    fontWeight: '700',
  },
  languageTabTextCompact: {
    fontSize: 11,
  },
  languageTabSubtext: {
    fontSize: 10,
    fontWeight: '600',
  },
  languageTabSubtextCompact: {
    fontSize: 9.5,
  },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
    gap: Spacing.sm,
  },
  subTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconPill: {
    height: 30,
    minWidth: 30,
    paddingHorizontal: 9,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  furiganaPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  modeBarWrap: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.sm,
  },
  modeBar: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: Radius.md,
    gap: 2,
  },
  modePill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: Radius.sm + 2,
  },
  modePillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xxl,
  },
});
