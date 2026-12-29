import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { AnimatedPopover, TactilePressable } from '@/components/Motion';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { getLanguagePack } from '@/languages/registry';
import { speakWithDeviceVoice } from '@/services/speech';
import {
  getCachedWordTranslationSync,
  lookupWordLocally,
  lookupWordTranslation,
  type WordTranslationResult,
} from '@/services/wordLookup';
import type { LanguageCode, TextSegment } from '@/types/penpal';

interface FuriganaTextProps {
  segments: TextSegment[];
  language: LanguageCode;
  showFurigana: boolean;
  fontSize?: number;
  color?: string;
  accentColor?: string;
  interactive?: boolean;
  /** Show an inline context-aware translation pill below when the user taps a word/phrase. Defaults to true. */
  showTranslationOnTap?: boolean;
}

const NON_SPOKEN_REGEX = /^[\s.,!?;:¿¡()«»「」『』、。！？…—–-]+$/;

interface TappedWordState {
  index: number;
  word: string;
  reading?: string;
  loading: boolean;
  translation: WordTranslationResult | null;
}

function getSegmentDisplayReading(
  segment: TextSegment,
  usesSpacedRuby: boolean,
): string | undefined {
  if (segment.reading?.trim()) {
    return segment.reading.trim();
  }
  if (segment.parts && segment.parts.length > 0) {
    const hasPartReading = segment.parts.some((part) => Boolean(part.reading?.trim()));
    if (!hasPartReading) return undefined;
    if (usesSpacedRuby) {
      const readings = segment.parts
        .map((part) => part.reading?.trim())
        .filter((r): r is string => Boolean(r));
      return readings.length > 0 ? readings.join(' ') : undefined;
    }
    return segment.parts.map((part) => part.reading?.trim() || part.text).join('');
  }
  return undefined;
}

export function FuriganaText({
  segments,
  language,
  showFurigana,
  fontSize = 17,
  color,
  accentColor,
  interactive = true,
  showTranslationOnTap = true,
}: FuriganaTextProps) {
  const { colors } = useTheme();
  const { ui } = useI18n();
  const { settings } = usePenpal();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [tappedWord, setTappedWord] = useState<TappedWordState | null>(null);
  const lookupSeqRef = useRef(0);

  const fullSentence = useMemo(
    () => segments.map((s) => s.text).join('').trim(),
    [segments],
  );

  // Clear any open translation chip when the sentence or language changes.
  useEffect(() => {
    lookupSeqRef.current += 1;
    setActiveIndex(null);
    setTappedWord(null);
  }, [fullSentence, language]);

  const textColor = color ?? colors.text;
  const readingColor = colors.textSecondary;
  const { rubySystem } = getLanguagePack(language);
  const usesSpacedRuby = rubySystem === 'pinyin' || rubySystem === 'jyutping';
  const isQuotaSaver = Boolean(settings.quotaSaverMode);
  const hasApiKey = settings.geminiApiKey.trim().length > 0;
  const hasAnyReading =
    showFurigana &&
    segments.some(
      (seg) =>
        Boolean(seg.reading) || Boolean(seg.parts?.some((part) => Boolean(part.reading))),
    );

  const speakSegment = (cleaned: string, index: number) => {
    setActiveIndex(index);
    speakWithDeviceVoice(cleaned, language, {
      rate: 0.85,
      preferDeviceVoice: isQuotaSaver,
      onFinish: () => {
        setActiveIndex((prev) => (prev === index ? null : prev));
      },
    }).catch(() => {
      setActiveIndex((prev) => (prev === index ? null : prev));
    });
  };

  const handlePressSegment = (segment: TextSegment, index: number) => {
    if (!interactive) return;
    const cleaned = segment.text.trim();
    if (!cleaned || NON_SPOKEN_REGEX.test(cleaned)) return;

    speakSegment(cleaned, index);

    if (!showTranslationOnTap) {
      return;
    }

    const displayReading = getSegmentDisplayReading(segment, usesSpacedRuby);
    const seq = ++lookupSeqRef.current;
    const cached = getCachedWordTranslationSync({
      word: cleaned,
      language,
      contextSentence: fullSentence,
    });

    if (cached) {
      setTappedWord({
        index,
        word: cleaned,
        reading: displayReading ?? cached.reading,
        loading: false,
        translation: cached,
      });
      return;
    }

    if (!hasApiKey || isQuotaSaver) {
      const localHit = lookupWordLocally(cleaned, language);
      if (localHit) {
        setTappedWord({
          index,
          word: cleaned,
          reading: displayReading ?? localHit.reading,
          loading: false,
          translation: localHit,
        });
        return;
      }
      if (!hasApiKey) {
        // Offline without a local gloss: avoid flashing a spinner that immediately disappears.
        setTappedWord(null);
        return;
      }
    }

    setTappedWord({
      index,
      word: cleaned,
      reading: displayReading,
      loading: true,
      translation: null,
    });

    void lookupWordTranslation({
      word: cleaned,
      reading: displayReading,
      language,
      contextSentence: fullSentence,
    }).then((result) => {
      if (lookupSeqRef.current !== seq) return;
      if (!result) {
        setTappedWord((prev) => (prev && prev.index === index ? null : prev));
        return;
      }
      setTappedWord({
        index,
        word: cleaned,
        reading: displayReading ?? result.reading,
        loading: false,
        translation: result,
      });
    });
  };

  const resolvedAccent = accentColor ?? colors.sage;
  const readingFontSize = Math.max(10, Math.round(fontSize * 0.58));
  const surfaceLineHeight = Math.round(fontSize * 1.42);

  const renderSegmentBody = (segment: TextSegment, isHighlighted: boolean) => {
    const activeReadingColor = isHighlighted && accentColor ? accentColor : readingColor;
    const activeSurfaceColor = isHighlighted && accentColor ? accentColor : textColor;

    if (segment.parts && segment.parts.length > 0) {
      return (
        <View style={styles.partsRow}>
          {segment.parts.map((part, partIdx) => {
            const showPartRuby = showFurigana && Boolean(part.reading);
            return (
              <View key={`${partIdx}-${part.text}`} style={styles.segmentColumn}>
                {showPartRuby ? (
                  <Text
                    style={[
                      styles.readingText,
                      {
                        fontSize: readingFontSize,
                        color: activeReadingColor,
                      },
                    ]}>
                    {part.reading}
                  </Text>
                ) : hasAnyReading ? (
                  <Text style={[styles.readingPlaceholder, { fontSize: readingFontSize }]}>
                    {' '}
                  </Text>
                ) : null}
                <Text
                  style={[
                    styles.surfaceText,
                    {
                      fontSize,
                      lineHeight: surfaceLineHeight,
                      color: activeSurfaceColor,
                    },
                  ]}>
                  {part.text}
                </Text>
              </View>
            );
          })}
        </View>
      );
    }

    const showRuby = showFurigana && Boolean(segment.reading);
    return (
      <>
        {showRuby ? (
          <Text
            style={[
              styles.readingText,
              {
                fontSize: readingFontSize,
                color: activeReadingColor,
              },
            ]}>
            {segment.reading}
          </Text>
        ) : hasAnyReading ? (
          <Text style={[styles.readingPlaceholder, { fontSize: readingFontSize }]}>{' '}</Text>
        ) : null}
        <Text
          style={[
            styles.surfaceText,
            {
              fontSize,
              lineHeight: surfaceLineHeight,
              color: activeSurfaceColor,
            },
          ]}>
          {segment.text}
        </Text>
      </>
    );
  };

  return (
    <View style={styles.wrapper}>
      <View style={styles.container}>
        {segments.map((segment, index) => {
          const isWhitespaceOrPunctuation = NON_SPOKEN_REGEX.test(segment.text);
          const hasSegmentRuby =
            showFurigana &&
            (Boolean(segment.reading) ||
              Boolean(segment.parts?.some((part) => Boolean(part.reading))));
          const isHighlighted = activeIndex === index || tappedWord?.index === index;

          if (!interactive || isWhitespaceOrPunctuation) {
            return (
              <View
                key={`${index}-${segment.text}`}
                style={[
                  styles.segmentColumn,
                  hasSegmentRuby && usesSpacedRuby && styles.pinyinSegmentSpacing,
                ]}>
                {renderSegmentBody(segment, false)}
              </View>
            );
          }

          return (
            <TactilePressable
              key={`${index}-${segment.text}`}
              pressedScale={0.94}
              pressedOpacity={0.9}
              onPress={() => handlePressSegment(segment, index)}
              accessibilityRole="button"
              accessibilityLabel={`${ui.common.hear} ${segment.text}`}
              style={({ pressed }) => [
                styles.segmentColumn,
                styles.tappableSegment,
                hasSegmentRuby && usesSpacedRuby && styles.pinyinSegmentSpacing,
                (pressed || isHighlighted) && {
                  backgroundColor: accentColor
                    ? `${accentColor}22`
                    : colors.backgroundSelected,
                },
              ]}>
              {renderSegmentBody(segment, isHighlighted)}
            </TactilePressable>
          );
        })}
      </View>

      {showTranslationOnTap && tappedWord ? (
        <AnimatedPopover
          key={`${tappedWord.index}-${tappedWord.word}`}
          style={[
            styles.translationChip,
            {
              backgroundColor: colors.backgroundElement,
              borderColor: `${resolvedAccent}40`,
            },
          ]}>
          <View style={styles.translationCopy}>
            <View style={styles.translationTopLine}>
              <Text style={[styles.translationWord, { color: resolvedAccent }]}>
                {tappedWord.translation?.word || tappedWord.word}
              </Text>
              {tappedWord.reading || tappedWord.translation?.reading ? (
                <Text style={[styles.translationReading, { color: colors.textMuted }]}>
                  {tappedWord.reading || tappedWord.translation?.reading}
                </Text>
              ) : null}
              {tappedWord.translation?.grammarTag ? (
                <View
                  style={[
                    styles.grammarTagPill,
                    {
                      backgroundColor: `${resolvedAccent}1C`,
                      borderColor: `${resolvedAccent}40`,
                    },
                  ]}>
                  <Text style={[styles.grammarTagText, { color: resolvedAccent }]}>
                    {tappedWord.translation.grammarTag}
                  </Text>
                </View>
              ) : null}
            </View>

            {tappedWord.loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={resolvedAccent} />
                <Text style={[styles.translationMeaning, { color: colors.textMuted }]}>
                  {ui.common.translating}
                </Text>
              </View>
            ) : tappedWord.translation ? (
              <>
                <Text style={[styles.translationMeaning, { color: colors.text }]}>
                  {tappedWord.translation.meaning}
                </Text>
                {tappedWord.translation.literal ? (
                  <Text style={[styles.translationLiteral, { color: colors.textSecondary }]}>
                    {tappedWord.translation.literal}
                  </Text>
                ) : null}
                {tappedWord.translation.pronunciationNote ? (
                  <View style={styles.pronunciationNoteRow}>
                    <Ionicons name="ear-outline" size={11} color={resolvedAccent} />
                    <Text
                      style={[
                        styles.pronunciationNoteText,
                        { color: colors.textSecondary },
                      ]}>
                      {tappedWord.translation.pronunciationNote}
                    </Text>
                  </View>
                ) : null}
              </>
            ) : null}
          </View>

          <View style={styles.translationActions}>
            <TactilePressable
              pressedScale={0.94}
              onPress={() => speakSegment(tappedWord.word, tappedWord.index)}
              hitSlop={6}
              style={[styles.chipIconBtn, { backgroundColor: colors.backgroundPaper }]}
              accessibilityRole="button"
              accessibilityLabel={`${ui.common.hear} ${tappedWord.word}`}>
              <Ionicons name="volume-high-outline" size={13} color={resolvedAccent} />
            </TactilePressable>
            <TactilePressable
              pressedScale={0.94}
              onPress={() => {
                lookupSeqRef.current += 1;
                setTappedWord(null);
              }}
              hitSlop={6}
              style={[styles.chipIconBtn, { backgroundColor: colors.backgroundPaper }]}
              accessibilityRole="button"
              accessibilityLabel={ui.common.close}>
              <Ionicons name="close" size={13} color={colors.textMuted} />
            </TactilePressable>
          </View>
        </AnimatedPopover>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: 6,
  },
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
  },
  segmentColumn: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  partsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  tappableSegment: {
    borderRadius: 6,
    paddingHorizontal: 1,
  },
  pinyinSegmentSpacing: {
    paddingHorizontal: 3,
  },
  readingText: {
    fontFamily: Fonts?.sans,
    lineHeight: 13,
    marginBottom: -1,
    letterSpacing: 0.2,
  },
  readingPlaceholder: {
    lineHeight: 13,
    marginBottom: -1,
    opacity: 0,
  },
  surfaceText: {
    fontFamily: Fonts?.sans,
  },
  translationChip: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  translationCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  translationTopLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 6,
  },
  translationWord: {
    fontSize: 13,
    fontWeight: '700',
  },
  translationReading: {
    fontSize: 11,
    fontWeight: '500',
  },
  grammarTagPill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  grammarTagText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  translationMeaning: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  translationLiteral: {
    fontSize: 11,
    lineHeight: 15,
  },
  pronunciationNoteRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    marginTop: 1,
  },
  pronunciationNoteText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '500',
  },
  translationActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  chipIconBtn: {
    width: 24,
    height: 24,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
