import { Ionicons } from '@expo/vector-icons';
import { useIsFocused } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EchoStudio } from '@/components/EchoStudio';
import { FlashcardsStudio } from '@/components/FlashcardsStudio';
import { LevelCheckModal } from '@/components/LevelCheckModal';
import { ListenCatchCard } from '@/components/ListenCatchCard';
import { MomentsGrid } from '@/components/MomentsGrid';
import { AnimatedSection } from '@/components/Motion';
import { PenpalDropdown } from '@/components/PenpalDropdown';
import { RecallDeck } from '@/components/RecallDeck';
import {
  getPenpalAccent,
  getRubyLabel,
  PENPALS,
  supportsRubyReadings,
} from '@/constants/penpals';
import { buildPracticeDeck } from '@/constants/practiceData';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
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
  { key: 'cards', label: 'Cards', icon: 'layers-outline', activeIcon: 'layers' },
  { key: 'moments', label: 'Moments', icon: 'compass-outline', activeIcon: 'compass' },
  { key: 'recall', label: 'Recall', icon: 'bulb-outline', activeIcon: 'bulb' },
  { key: 'listen', label: 'Listen', icon: 'ear-outline', activeIcon: 'ear' },
];

export default function PracticeScreen() {
  const isFocused = useIsFocused();
  const { colors, isDark } = useTheme();
  const { ui } = useI18n();
  const {
    settings,
    activeLanguage,
    phrases,
    learnerMemory,
    setActiveLanguage,
    updateSettings,
    focusedPracticePhraseId,
    setFocusedPracticePhraseId,
  } = usePenpal();

  const [mode, setMode] = useState<PracticeMode>('echo');
  const [targetEchoPhraseId, setTargetEchoPhraseId] = useState<string | null>(null);
  const [levelCheckOpen, setLevelCheckOpen] = useState(false);

  const penpal = PENPALS[activeLanguage];
  const accent = getPenpalAccent(activeLanguage, isDark);
  const softAccentBg = isDark ? penpal.accentSoftDark : penpal.accentSoft;
  const supportsRuby = supportsRubyReadings(activeLanguage);
  const rubyLabel = getRubyLabel(activeLanguage);
  const activeLevel = settings.levels[activeLanguage] ?? 'seedling';
  const weakSoundHints = useMemo(
    () => learnerMemory[activeLanguage]?.weakSoundHints ?? [],
    [activeLanguage, learnerMemory],
  );
  const adaptivePracticeDeck = useMemo(
    () =>
      buildPracticeDeck(activeLanguage, phrases, {
        level: activeLevel,
        weakSoundHints,
      }),
    [activeLanguage, activeLevel, phrases, weakSoundHints],
  );
  const adaptiveDeckKey = useMemo(
    () => `${activeLanguage}|${activeLevel}|${weakSoundHints.join('|')}`,
    [activeLanguage, activeLevel, weakSoundHints],
  );
  const primaryFocusHint = weakSoundHints[0];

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
        {/* Top Penpal Dropdown Header + Ruby Reading Pill */}
        <View
          style={[
            styles.header,
            {
              borderBottomColor: colors.border,
              backgroundColor: colors.background,
            },
          ]}>
          <View style={styles.dropdownSlot}>
            <PenpalDropdown
              activeLanguage={activeLanguage}
              onSelectLanguage={handleSelectLanguage}
              onOpenLevelCheck={() => {
                void stopAllAudioPlayback();
                setLevelCheckOpen(true);
              }}
            />
          </View>

          {supportsRuby && rubyLabel ? (
            <Pressable
              onPress={() => updateSettings({ showFurigana: !settings.showFurigana })}
              style={[
                styles.rubyPill,
                {
                  backgroundColor: settings.showFurigana
                    ? isDark
                      ? penpal.accentSoftDark
                      : penpal.accentSoft
                    : colors.backgroundElement,
                  borderColor: settings.showFurigana ? `${accent}45` : 'transparent',
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Toggle ${rubyLabel}`}>
              <Text
                style={[
                  styles.rubyPillText,
                  {
                    color: settings.showFurigana ? accent : colors.textSecondary,
                  },
                ]}
                numberOfLines={1}>
                {rubyLabel}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {/* Sub-header with Practice title & comfort level pill */}
        <View style={styles.subHeader}>
          <Text style={[styles.subTitle, { color: colors.text }]} numberOfLines={1}>
            {ui.tabs.practice} · {penpal.name}
          </Text>
          <Pressable
            onPress={() => {
              void stopAllAudioPlayback();
              setLevelCheckOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel={ui.dropdown.checkMyLevel}
            style={({ pressed }) => [
              styles.levelChip,
              {
                backgroundColor: colors.backgroundElement,
                borderColor: colors.border,
                opacity: pressed ? 0.8 : 1,
              },
            ]}>
            <Ionicons name="sparkles-outline" size={11} color={accent} />
            <Text style={[styles.levelChipText, { color: colors.textSecondary }]} numberOfLines={1}>
              {ui.levels[activeLevel]}
            </Text>
          </Pressable>
        </View>

        {/* Subtle Focus Chip when recent Talk accent feedback is active */}
        {primaryFocusHint ? (
          <View style={styles.focusChipWrap}>
            <View
              style={[
                styles.focusChip,
                {
                  backgroundColor: softAccentBg,
                  borderColor: `${accent}35`,
                },
              ]}>
              <Ionicons name="ear-outline" size={13} color={accent} />
              <Text style={[styles.focusChipLabel, { color: accent }]} numberOfLines={1}>
                Focusing on:
              </Text>
              <Text style={[styles.focusChipText, { color: colors.text }]} numberOfLines={1}>
                {primaryFocusHint}
              </Text>
              {weakSoundHints.length > 1 ? (
                <Text style={[styles.focusChipMore, { color: colors.textMuted }]}>
                  +{weakSoundHints.length - 1}
                </Text>
              ) : null}
            </View>
          </View>
        ) : null}

        {/* 5-Pill Mode Switcher: Echo · Cards · Moments · Recall · Listen (390px-safe stacked layout) */}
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
                    size={15}
                    color={selected ? accent : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.modePillText,
                      { color: selected ? colors.text : colors.textSecondary },
                    ]}
                    numberOfLines={1}>
                    {ui.practice[item.key]}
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
          <AnimatedSection key={`${activeLanguage}:${mode}`} slideOffset={10}>
            {mode === 'echo' ? (
              <EchoStudio
                initialPhraseId={targetEchoPhraseId}
                onConsumedInitialPhrase={handleConsumedInitialPhrase}
                nativeLanguage={settings.nativeLanguage}
                practiceDeck={adaptivePracticeDeck}
                adaptiveKey={adaptiveDeckKey}
              />
            ) : mode === 'cards' ? (
              <FlashcardsStudio />
            ) : mode === 'moments' ? (
              <MomentsGrid />
            ) : mode === 'recall' ? (
              <RecallDeck
                nativeLanguage={settings.nativeLanguage}
                practiceDeck={adaptivePracticeDeck}
                adaptiveKey={adaptiveDeckKey}
              />
            ) : (
              <ListenCatchCard
                practiceDeck={adaptivePracticeDeck}
                adaptiveKey={adaptiveDeckKey}
              />
            )}
          </AnimatedSection>
        </ScrollView>
      </View>

      <LevelCheckModal
        visible={levelCheckOpen}
        language={activeLanguage}
        onClose={() => setLevelCheckOpen(false)}
      />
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
  dropdownSlot: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-start',
  },
  rubyPill: {
    height: 32,
    paddingHorizontal: 11,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  rubyPillText: {
    fontSize: 11,
    fontWeight: '700',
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
    minWidth: 0,
    fontSize: 16,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  levelChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    flexShrink: 0,
  },
  levelChipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  focusChipWrap: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xs,
  },
  focusChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignSelf: 'flex-start',
    maxWidth: '100%',
  },
  focusChipLabel: {
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 0,
  },
  focusChipText: {
    fontSize: 11.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  focusChipMore: {
    fontSize: 10.5,
    fontWeight: '700',
    flexShrink: 0,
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
    minWidth: 0,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingVertical: 7,
    paddingHorizontal: 2,
    borderRadius: Radius.sm + 2,
  },
  modePillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xxl,
  },
});
