import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { AnimatedExpand } from '@/components/Motion';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getLanguagePack } from '@/languages/registry';
import { speakWithDeviceVoice } from '@/services/speech';
import {
  getCachedWordTranslationSync,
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
  const supportsRuby = rubySystem !== 'none';
  const usesSpacedRuby = rubySystem === 'pinyin' || rubySystem === 'jyutping';
  const hasAnyReading =
    supportsRuby && showFurigana && segments.some((seg) => Boolean(seg.reading));

  const speakSegment = (cleaned: string, index: number) => {
    setActiveIndex(index);
    speakWithDeviceVoice(cleaned, language, {
      rate: 0.85,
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
        reading: segment.reading,
        loading: false,
        translation: cached,
      });
      return;
    }

    setTappedWord({
      index,
      word: cleaned,
      reading: segment.reading,
      loading: true,
      translation: null,
    });

    void lookupWordTranslation({
      word: cleaned,
      reading: segment.reading,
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
        reading: segment.reading,
        loading: false,
        translation: result,
      });
    });
  };

  const resolvedAccent = accentColor ?? colors.sage;

  return (
    <View style={styles.wrapper}>
      <View style={styles.container}>
        {segments.map((segment, index) => {
          const isWhitespaceOrPunctuation = NON_SPOKEN_REGEX.test(segment.text);
          const showRuby = supportsRuby && showFurigana && Boolean(segment.reading);
          const isHighlighted = activeIndex === index || tappedWord?.index === index;

          if (!interactive || isWhitespaceOrPunctuation) {
            return (
              <View key={`${index}-${segment.text}`} style={styles.segmentColumn}>
                {hasAnyReading ? (
                  <Text
                    style={[
                      styles.readingPlaceholder,
                      { fontSize: Math.max(10, fontSize * 0.58) },
                    ]}>
                    {' '}
                  </Text>
                ) : null}
                <Text
                  style={[
                    styles.surfaceText,
                    {
                      fontSize,
                      lineHeight: Math.round(fontSize * 1.42),
                      color: textColor,
                    },
                  ]}>
                  {segment.text}
                </Text>
              </View>
            );
          }

          return (
            <Pressable
              key={`${index}-${segment.text}`}
              onPress={() => handlePressSegment(segment, index)}
              accessibilityRole="button"
              accessibilityLabel={`Hear and translate ${segment.text}`}
              style={({ pressed }) => [
                styles.segmentColumn,
                styles.tappableSegment,
                showRuby && usesSpacedRuby && styles.pinyinSegmentSpacing,
                (pressed || isHighlighted) && {
                  backgroundColor: accentColor
                    ? `${accentColor}22`
                    : colors.backgroundSelected,
                },
              ]}>
              {showRuby ? (
                <Text
                  style={[
                    styles.readingText,
                    {
                      fontSize: Math.max(10, Math.round(fontSize * 0.58)),
                      color: isHighlighted && accentColor ? accentColor : readingColor,
                    },
                  ]}>
                  {segment.reading}
                </Text>
              ) : hasAnyReading ? (
                <Text
                  style={[
                    styles.readingPlaceholder,
                    { fontSize: Math.max(10, fontSize * 0.58) },
                  ]}>
                  {' '}
                </Text>
              ) : null}
              <Text
                style={[
                  styles.surfaceText,
                  {
                    fontSize,
                    lineHeight: Math.round(fontSize * 1.42),
                    color: isHighlighted && accentColor ? accentColor : textColor,
                  },
                ]}>
                {segment.text}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {showTranslationOnTap && tappedWord ? (
        <AnimatedExpand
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
                {tappedWord.word}
              </Text>
              {tappedWord.reading ? (
                <Text style={[styles.translationReading, { color: colors.textMuted }]}>
                  {tappedWord.reading}
                </Text>
              ) : null}
            </View>

            {tappedWord.loading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color={resolvedAccent} />
                <Text style={[styles.translationMeaning, { color: colors.textMuted }]}>
                  Translating...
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
              </>
            ) : null}
          </View>

          <View style={styles.translationActions}>
            <Pressable
              onPress={() => speakSegment(tappedWord.word, tappedWord.index)}
              hitSlop={6}
              style={[styles.chipIconBtn, { backgroundColor: colors.backgroundPaper }]}
              accessibilityRole="button"
              accessibilityLabel={`Replay ${tappedWord.word}`}>
              <Ionicons name="volume-high-outline" size={13} color={resolvedAccent} />
            </Pressable>
            <Pressable
              onPress={() => {
                lookupSeqRef.current += 1;
                setTappedWord(null);
              }}
              hitSlop={6}
              style={[styles.chipIconBtn, { backgroundColor: colors.backgroundPaper }]}
              accessibilityRole="button"
              accessibilityLabel="Dismiss word translation">
              <Ionicons name="close" size={13} color={colors.textMuted} />
            </Pressable>
          </View>
        </AnimatedExpand>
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
