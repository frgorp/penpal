import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FuriganaText } from '@/components/FuriganaText';
import { AnimatedExpand, TactilePressable } from '@/components/Motion';
import { getPenpalAccent, PENPALS } from '@/constants/penpals';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { speakWithDeviceVoice, stopAllAudioPlayback } from '@/services/speech';
import type { KeyPhrase, LanguageCode } from '@/types/penpal';

interface MomentBannerProps {
  language: LanguageCode;
  scenarioTitle: string;
  pocketPhrases?: KeyPhrase[];
  showFurigana: boolean;
  onStartFreeChat: () => void;
}

export function MomentBanner({
  language,
  scenarioTitle,
  pocketPhrases,
  showFurigana,
  onStartFreeChat,
}: MomentBannerProps) {
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const penpal = PENPALS[language];
  const accent = getPenpalAccent(language, isDark);
  const onAccentText = isDark ? '#161412' : '#FFFFFF';
  const [expanded, setExpanded] = useState(false);
  const [playingIndex, setPlayingIndex] = useState<number | null>(null);

  const phrases = pocketPhrases ?? [];
  const hasPocketPhrases = phrases.length > 0;
  const softAccentBg = isDark ? penpal.accentSoftDark : penpal.accentSoft;

  useEffect(() => {
    setExpanded(false);
    setPlayingIndex(null);
  }, [scenarioTitle, language]);

  const handleSpeakPhrase = async (phrase: KeyPhrase, index: number) => {
    if (playingIndex === index) {
      await stopAllAudioPlayback();
      setPlayingIndex(null);
      return;
    }

    setPlayingIndex(index);
    try {
      await speakWithDeviceVoice(phrase.text, language, {
        rate: 0.86,
        onFinish: () => {
          setPlayingIndex((prev) => (prev === index ? null : prev));
        },
      });
    } catch {
      setPlayingIndex((prev) => (prev === index ? null : prev));
    }
  };

  return (
    <View
      style={[
        styles.postcard,
        {
          backgroundColor: colors.backgroundPaper,
          borderColor: `${accent}42`,
        },
      ]}>
      <View style={styles.topRow}>
        <TactilePressable
          pressedScale={0.98}
          disabled={!hasPocketPhrases}
          onPress={hasPocketPhrases ? () => setExpanded((prev) => !prev) : undefined}
          style={styles.titleBlock}
          accessibilityRole={hasPocketPhrases ? 'button' : undefined}
          accessibilityLabel={
            hasPocketPhrases
              ? `${scenarioTitle} · ${fmt(ui.moments.pocketPhrasesCount, { count: phrases.length })}`
              : scenarioTitle
          }>
          <View style={[styles.sceneBadge, { backgroundColor: softAccentBg }]}>
            <Ionicons name="compass-outline" size={11} color={accent} />
            <Text style={[styles.sceneBadgeText, { color: accent }]}>
              {ui.moments.everydayMomentBadge}
            </Text>
          </View>
          <Text style={[styles.scenarioTitle, { color: colors.text }]} numberOfLines={1}>
            {scenarioTitle}
          </Text>
        </TactilePressable>

        <TactilePressable
          pressedScale={0.95}
          onPress={() => {
            void stopAllAudioPlayback();
            onStartFreeChat();
          }}
          style={[
            styles.freeChatBtn,
            {
              backgroundColor: colors.backgroundElement,
              borderColor: colors.border,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel={ui.practice.freeChat}>
          <Ionicons name="leaf-outline" size={13} color={colors.textSecondary} />
          <Text style={[styles.freeChatText, { color: colors.textSecondary }]}>
            {ui.practice.freeChat}
          </Text>
        </TactilePressable>
      </View>

      {hasPocketPhrases ? (
        <>
          <TactilePressable
            pressedScale={0.98}
            onPress={() => setExpanded((prev) => !prev)}
            style={[
              styles.pocketToggleRow,
              {
                borderTopColor: colors.border,
              },
            ]}
            accessibilityRole="button"
            accessibilityState={{ expanded }}>
            <View style={styles.pocketToggleLeft}>
              <Ionicons name="sparkles-outline" size={13} color={accent} />
              <Text style={[styles.pocketToggleLabel, { color: colors.textSecondary }]}>
                {fmt(ui.moments.pocketPhrasesCount, { count: phrases.length })}
              </Text>
              {expanded ? (
                <Text style={[styles.pocketHint, { color: colors.textMuted }]}>
                  {ui.moments.tapToHear}
                </Text>
              ) : null}
            </View>
            <Ionicons
              name={expanded ? 'chevron-up' : 'chevron-down'}
              size={15}
              color={colors.textMuted}
            />
          </TactilePressable>

          {expanded ? (
            <AnimatedExpand style={styles.phrasesList}>
              {phrases.map((phrase, index) => {
                const isPlaying = playingIndex === index;
                return (
                  <View
                    key={`${phrase.text}-${index}`}
                    style={[
                      styles.phraseRow,
                      {
                        backgroundColor: colors.backgroundElement,
                      },
                    ]}>
                    <View style={styles.phraseCopy}>
                      <FuriganaText
                        segments={phrase.segments}
                        language={language}
                        showFurigana={showFurigana}
                        fontSize={14}
                        accentColor={accent}
                      />
                      <Text style={[styles.phraseMeaning, { color: colors.textSecondary }]}>
                        {phrase.meaning}
                      </Text>
                    </View>

                    <TactilePressable
                      pressedScale={0.94}
                      onPress={() => void handleSpeakPhrase(phrase, index)}
                      style={[
                        styles.hearBtn,
                        {
                          backgroundColor: isPlaying ? accent : softAccentBg,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`${ui.common.hear} ${phrase.text}`}>
                      <Ionicons
                        name={isPlaying ? 'stop' : 'volume-high-outline'}
                        size={15}
                        color={isPlaying ? onAccentText : accent}
                      />
                    </TactilePressable>
                  </View>
                );
              })}
            </AnimatedExpand>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  postcard: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.xs,
    marginBottom: Spacing.xs,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    gap: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  sceneBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  sceneBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  scenarioTitle: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  freeChatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  freeChatText: {
    fontSize: 12,
    fontWeight: '600',
  },
  pocketToggleRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pocketToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pocketToggleLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  pocketHint: {
    fontSize: 11,
  },
  phrasesList: {
    gap: 6,
    paddingTop: 2,
  },
  phraseRow: {
    borderRadius: Radius.sm + 2,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  phraseCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  phraseMeaning: {
    fontSize: 12,
    lineHeight: 16,
  },
  hearBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
