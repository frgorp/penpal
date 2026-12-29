import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { FuriganaText } from '@/components/FuriganaText';
import { AnimatedExpand, TactilePressable } from '@/components/Motion';
import { PenpalAvatar } from '@/components/PenpalAvatar';
import { getPenpalAccent, PENPALS, supportsRubyReadings } from '@/constants/penpals';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { speakWithDeviceVoice, stopAllAudioPlayback } from '@/services/speech';
import type {
  CameraDetectedWord,
  CameraTranslationResult,
  LanguageCode,
  TextSegment,
} from '@/types/penpal';

interface WordInspectorCardProps {
  result: CameraTranslationResult;
  language: LanguageCode;
  selectedWord: CameraDetectedWord | null;
  showFurigana: boolean;
  onSelectWord: (word: CameraDetectedWord) => void;
}

function buildWordSegments(
  word: CameraDetectedWord,
  language: LanguageCode,
): TextSegment[] {
  if (!supportsRubyReadings(language)) {
    const tokens = word.text.split(/(\s+)/).filter((t) => t.length > 0);
    return tokens.length > 0 ? tokens.map((text) => ({ text })) : [{ text: word.text }];
  }

  return [
    {
      text: word.text,
      ...(word.reading ? { reading: word.reading } : {}),
    },
  ];
}

export function WordInspectorCard({
  result,
  language,
  selectedWord,
  showFurigana,
  onSelectWord,
}: WordInspectorCardProps) {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const {
    isPhraseSaved,
    toggleSavedPhrase,
    setPendingTalkPrompt,
    setActiveLanguage,
  } = usePenpal();

  const penpal = PENPALS[language];
  const accent = getPenpalAccent(language, isDark);
  const softAccentBg = isDark ? penpal.accentSoftDark : penpal.accentSoft;
  const onAccentText = isDark ? '#161412' : '#FFFFFF';
  const [playingMode, setPlayingMode] = useState<'none' | 'normal' | 'slow'>('none');
  const [fullExpanded, setFullExpanded] = useState(result.words.length === 0);

  useEffect(() => {
    setPlayingMode('none');
  }, [selectedWord?.id, language]);

  useEffect(() => {
    if (result.words.length === 0 && result.fullTranslation) {
      setFullExpanded(true);
    }
  }, [result.fullTranslation, result.words.length]);

  useEffect(() => {
    return () => {
      void stopAllAudioPlayback();
    };
  }, []);

  const selectedSegments = useMemo(
    () => (selectedWord ? buildWordSegments(selectedWord, language) : []),
    [language, selectedWord],
  );

  const saved = selectedWord ? isPhraseSaved(language, selectedWord.text) : false;

  const handleSpeakWord = async (slow = false) => {
    if (!selectedWord) return;
    const requested = slow ? 'slow' : 'normal';
    if (playingMode === requested) {
      await stopAllAudioPlayback();
      setPlayingMode('none');
      return;
    }

    setPlayingMode(requested);
    try {
      await speakWithDeviceVoice(selectedWord.text, language, {
        rate: slow ? 0.72 : 0.94,
        onFinish: () => setPlayingMode('none'),
      });
    } catch {
      setPlayingMode('none');
    }
  };

  const handleToggleSave = () => {
    if (!selectedWord) return;
    toggleSavedPhrase({
      language,
      text: selectedWord.text,
      segments: selectedSegments,
      meaning: selectedWord.meaning,
      note: selectedWord.note,
      source: 'camera',
    });
    if (Platform.OS !== 'web') {
      void Haptics.selectionAsync().catch(() => {});
    }
  };

  const handleAskPenpal = () => {
    if (!selectedWord) return;
    void stopAllAudioPlayback();
    setPendingTalkPrompt({
      language,
      promptText: selectedWord.text,
      contextLabel: ui.journal.sourceCamera,
      segments: selectedSegments,
      meaning: selectedWord.meaning,
    });
    setActiveLanguage(language);
    router.navigate('/');
  };

  const handleChipPress = (word: CameraDetectedWord) => {
    onSelectWord(word);
    if (Platform.OS !== 'web') {
      void Haptics.selectionAsync().catch(() => {});
    }
  };

  return (
    <View style={styles.container}>
      {/* Cozy scene caption & word count */}
      <View style={styles.sceneRow}>
        <View style={styles.sceneLeft}>
          <PenpalAvatar
            language={language}
            expression={selectedWord ? 'surprised' : 'happy'}
            size={28}
          />
          <Text style={[styles.sceneSummary, { color: colors.textSecondary }]} numberOfLines={2}>
            {result.sceneSummary}
          </Text>
        </View>
        {result.words.length > 0 ? (
          <View
            style={[
              styles.countBadge,
              { backgroundColor: softAccentBg },
            ]}>
            <Text style={[styles.countBadgeText, { color: accent }]}>
              {fmt(ui.lens.wordsDetected, { count: result.words.length })}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Horizontal selectable word strip */}
      {result.words.length > 0 ? (
        <View style={styles.wordStripSection}>
          <Text style={[styles.tapWordHint, { color: colors.textMuted }]}>
            {ui.lens.tapWordHint}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}>
            {result.words.map((word) => {
              const active = selectedWord?.id === word.id;
              return (
                <TactilePressable
                  key={word.id}
                  pressedScale={0.96}
                  onPress={() => handleChipPress(word)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.wordChip,
                    {
                      backgroundColor: active ? accent : colors.backgroundPaper,
                      borderColor: active ? accent : colors.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.wordChipText,
                      { color: active ? onAccentText : colors.text },
                    ]}>
                    {word.text}
                  </Text>
                </TactilePressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Selected Word Spotlight Card */}
      {selectedWord ? (
        <View
          style={[
            styles.inspectorCard,
            {
              backgroundColor: colors.backgroundPaper,
              borderColor: colors.border,
              borderLeftColor: accent,
              shadowColor: '#23201D',
              shadowOpacity: isDark ? 0.24 : 0.06,
            },
          ]}>
          <View style={styles.wordTopRow}>
            <View style={styles.wordScriptWrap}>
              <FuriganaText
                segments={selectedSegments}
                language={language}
                showFurigana={showFurigana}
                fontSize={23}
                accentColor={accent}
              />
            </View>

            <View style={styles.audioControls}>
              <TactilePressable
                pressedScale={0.95}
                onPress={() => void handleSpeakWord(false)}
                accessibilityRole="button"
                accessibilityLabel={`${ui.common.listen}: ${selectedWord.text}`}
                style={[
                  styles.audioPill,
                  {
                    backgroundColor:
                      playingMode === 'normal' ? accent : softAccentBg,
                  },
                ]}>
                <Ionicons
                  name={playingMode === 'normal' ? 'stop' : 'volume-high'}
                  size={14}
                  color={playingMode === 'normal' ? onAccentText : accent}
                />
                <Text
                  style={[
                    styles.audioPillText,
                    { color: playingMode === 'normal' ? onAccentText : accent },
                  ]}>
                  {playingMode === 'normal' ? ui.common.stop : ui.common.listen}
                </Text>
              </TactilePressable>

              <TactilePressable
                pressedScale={0.95}
                onPress={() => void handleSpeakWord(true)}
                accessibilityRole="button"
                accessibilityLabel={`${ui.common.slow}: ${selectedWord.text}`}
                style={[
                  styles.audioPill,
                  {
                    backgroundColor:
                      playingMode === 'slow' ? accent : colors.backgroundElement,
                  },
                ]}>
                <Text
                  style={[
                    styles.audioPillText,
                    { color: playingMode === 'slow' ? onAccentText : colors.textSecondary },
                  ]}>
                  0.75×
                </Text>
              </TactilePressable>
            </View>
          </View>

          {selectedWord.meaning ? (
            <Text style={[styles.meaningText, { color: colors.text }]}>
              {selectedWord.meaning}
            </Text>
          ) : null}

          {selectedWord.note ? (
            <View
              style={[
                styles.noteBox,
                {
                  backgroundColor: colors.sageSoft,
                },
              ]}>
              <Ionicons
                name="leaf-outline"
                size={14}
                color={colors.sage}
                style={styles.noteIcon}
              />
              <Text style={[styles.noteText, { color: colors.textSecondary }]}>
                {selectedWord.note}
              </Text>
            </View>
          ) : null}

          <View style={styles.actionRow}>
            <TactilePressable
              pressedScale={0.96}
              onPress={handleToggleSave}
              accessibilityRole="button"
              accessibilityLabel={saved ? ui.common.saved : ui.common.save}
              style={[
                styles.actionBtn,
                {
                  backgroundColor: saved ? softAccentBg : colors.backgroundElement,
                  borderColor: saved ? `${accent}66` : colors.border,
                },
              ]}>
              <Ionicons
                name={saved ? 'bookmark' : 'bookmark-outline'}
                size={15}
                color={saved ? accent : colors.text}
              />
              <Text
                style={[
                  styles.actionBtnText,
                  { color: saved ? accent : colors.text },
                ]}
                numberOfLines={1}>
                {saved ? ui.common.saved : ui.common.save}
              </Text>
            </TactilePressable>

            <TactilePressable
              pressedScale={0.96}
              onPress={handleAskPenpal}
              accessibilityRole="button"
              accessibilityLabel={fmt(ui.lens.askPenpal, { name: penpal.name })}
              style={[
                styles.actionBtn,
                styles.askPenpalBtn,
                {
                  backgroundColor: accent,
                  borderColor: accent,
                },
              ]}>
              <Ionicons name="chatbubble-ellipses-outline" size={15} color={onAccentText} />
              <Text
                style={[styles.actionBtnText, { color: onAccentText }]}
                numberOfLines={1}>
                {fmt(ui.lens.askPenpal, { name: penpal.name })}
              </Text>
            </TactilePressable>
          </View>
        </View>
      ) : (
        <View
          style={[
            styles.emptyCard,
            {
              backgroundColor: colors.backgroundPaper,
              borderColor: colors.border,
            },
          ]}>
          <Text style={[styles.emptyTitle, { color: colors.text }]}>
            {ui.lens.noWordsTitle}
          </Text>
          <Text style={[styles.emptyCopy, { color: colors.textSecondary }]}>
            {ui.lens.noWordsBody}
          </Text>
        </View>
      )}

      {/* Collapsible Full Sign Translation */}
      {result.blocks.length > 0 || result.fullTranslation ? (
        <View
          style={[
            styles.fullCard,
            {
              backgroundColor: colors.backgroundPaper,
              borderColor: colors.border,
            },
          ]}>
          <TactilePressable
            pressedScale={0.98}
            onPress={() => setFullExpanded((prev) => !prev)}
            accessibilityRole="button"
            accessibilityState={{ expanded: fullExpanded }}
            style={styles.fullHeader}>
            <View style={styles.fullHeaderLeft}>
              <Ionicons name="document-text-outline" size={16} color={accent} />
              <Text style={[styles.fullHeaderTitle, { color: colors.text }]}>
                {ui.lens.fullSignTranslation}
              </Text>
            </View>
            <View style={styles.fullHeaderRight}>
              {result.blocks.length > 0 ? (
                <Text style={[styles.fullBlockCount, { color: colors.textMuted }]}>
                  {result.blocks.length}{' '}
                  {result.blocks.length === 1 ? ui.lens.lineSingular : ui.lens.linePlural}
                </Text>
              ) : null}
              <Ionicons
                name={fullExpanded ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={colors.textSecondary}
              />
            </View>
          </TactilePressable>

          {fullExpanded ? (
            <AnimatedExpand style={[styles.fullBody, { borderTopColor: colors.border }]}>
              {result.fullTranslation ? (
                <Text style={[styles.fullTranslationText, { color: colors.textSecondary }]}>
                  {result.fullTranslation}
                </Text>
              ) : null}

              {result.blocks.map((block) => (
                <View
                  key={block.id}
                  style={[
                    styles.blockRow,
                    {
                      backgroundColor: colors.backgroundElement,
                    },
                  ]}>
                  <View style={styles.blockRowTop}>
                    <View style={styles.blockSegmentsWrap}>
                      <FuriganaText
                        segments={block.segments}
                        language={language}
                        showFurigana={showFurigana}
                        fontSize={16}
                        accentColor={accent}
                      />
                    </View>
                    <TactilePressable
                      pressedScale={0.92}
                      onPress={() =>
                        void speakWithDeviceVoice(block.originalText, language, { rate: 0.9 })
                      }
                      hitSlop={8}
                      accessibilityRole="button"
                      accessibilityLabel={`${ui.common.hear}: ${block.originalText}`}
                      style={[
                        styles.lineSpeakBtn,
                        { backgroundColor: colors.backgroundPaper },
                      ]}>
                      <Ionicons name="volume-medium-outline" size={15} color={accent} />
                    </TactilePressable>
                  </View>
                  {block.translation ? (
                    <Text style={[styles.blockTranslation, { color: colors.textSecondary }]}>
                      {block.translation}
                    </Text>
                  ) : null}
                </View>
              ))}
            </AnimatedExpand>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.sm + 2,
  },
  sceneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  sceneLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 0,
  },
  sceneSummary: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    fontFamily: Fonts?.serif,
  },
  countBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  wordStripSection: {
    gap: 4,
  },
  tapWordHint: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  chipsRow: {
    gap: 7,
    paddingVertical: 2,
  },
  wordChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  wordChipText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  inspectorCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderLeftWidth: 4,
    padding: Spacing.md + 2,
    gap: Spacing.sm + 2,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  wordTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  wordScriptWrap: {
    flex: 1,
    minWidth: 0,
  },
  audioControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 2,
  },
  audioPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  audioPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  meaningText: {
    fontSize: 15.5,
    lineHeight: 21,
    fontWeight: '600',
  },
  noteBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  noteIcon: {
    marginTop: 2,
  },
  noteText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    paddingTop: 2,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  askPenpalBtn: {
    flex: 1,
    minWidth: 165,
  },
  actionBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  emptyCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  emptyCopy: {
    fontSize: 13,
    lineHeight: 19,
  },
  fullCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
  },
  fullHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    gap: Spacing.sm,
  },
  fullHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  fullHeaderTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  fullHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fullBlockCount: {
    fontSize: 12,
    fontWeight: '500',
  },
  fullBody: {
    borderTopWidth: StyleSheet.hairlineWidth,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  fullTranslationText: {
    fontSize: 13,
    lineHeight: 20,
    fontStyle: 'italic',
    paddingHorizontal: 4,
    paddingBottom: 4,
  },
  blockRow: {
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 6,
  },
  blockRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  blockSegmentsWrap: {
    flex: 1,
    minWidth: 0,
  },
  lineSpeakBtn: {
    width: 30,
    height: 30,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  blockTranslation: {
    fontSize: 12,
    lineHeight: 17,
  },
});
