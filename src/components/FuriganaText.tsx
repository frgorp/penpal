import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { getLanguagePack } from '@/languages/registry';
import { speakWithDeviceVoice } from '@/services/speech';
import type { LanguageCode, TextSegment } from '@/types/penpal';

interface FuriganaTextProps {
  segments: TextSegment[];
  language: LanguageCode;
  showFurigana: boolean;
  fontSize?: number;
  color?: string;
  accentColor?: string;
  interactive?: boolean;
}

const NON_SPOKEN_REGEX = /^[\s.,!?;:¿¡()«»「」『』、。！？…—–-]+$/;

export function FuriganaText({
  segments,
  language,
  showFurigana,
  fontSize = 17,
  color,
  accentColor,
  interactive = true,
}: FuriganaTextProps) {
  const { colors } = useTheme();
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const textColor = color ?? colors.text;
  const readingColor = colors.textSecondary;
  const { rubySystem } = getLanguagePack(language);
  const supportsRuby = rubySystem !== 'none';
  const usesSpacedRuby = rubySystem === 'pinyin' || rubySystem === 'jyutping';
  const hasAnyReading =
    supportsRuby && showFurigana && segments.some((seg) => Boolean(seg.reading));

  const handlePressSegment = (segment: TextSegment, index: number) => {
    if (!interactive) return;
    const cleaned = segment.text.trim();
    if (!cleaned || NON_SPOKEN_REGEX.test(cleaned)) return;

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

  return (
    <View style={styles.container}>
      {segments.map((segment, index) => {
        const isWhitespaceOrPunctuation = NON_SPOKEN_REGEX.test(segment.text);
        const showRuby = supportsRuby && showFurigana && Boolean(segment.reading);
        const isHighlighted = activeIndex === index;

        if (!interactive || isWhitespaceOrPunctuation) {
          return (
            <View key={`${index}-${segment.text}`} style={styles.segmentColumn}>
              {hasAnyReading ? (
                <Text style={[styles.readingPlaceholder, { fontSize: Math.max(10, fontSize * 0.58) }]}>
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
            accessibilityLabel={`Hear ${segment.text}`}
            style={({ pressed }) => [
              styles.segmentColumn,
              styles.tappableSegment,
              showRuby && usesSpacedRuby && styles.pinyinSegmentSpacing,
              (pressed || isHighlighted) && {
                backgroundColor: accentColor ? `${accentColor}22` : colors.backgroundSelected,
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
              <Text style={[styles.readingPlaceholder, { fontSize: Math.max(10, Math.round(fontSize * 0.58)) }]}>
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
  );
}

const styles = StyleSheet.create({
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
});
