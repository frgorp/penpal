import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FuriganaText } from '@/components/FuriganaText';
import { TactilePressable } from '@/components/Motion';
import { PenpalAvatar } from '@/components/PenpalAvatar';
import { getPenpalAccent, PENPALS } from '@/constants/penpals';
import { EVERYDAY_MOMENTS } from '@/constants/practiceData';
import { Fonts, getPaperCardShadow, Radius, Spacing } from '@/constants/theme';
import { usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { speakWithDeviceVoice, stopAllAudioPlayback } from '@/services/speech';
import type { EverydayMoment } from '@/types/penpal';

export function MomentsGrid() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const { settings, activeLanguage, startScenarioConversation } = usePenpal();
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const penpal = PENPALS[activeLanguage];
  const accent = getPenpalAccent(activeLanguage, isDark);
  const onAccentText = isDark ? '#161412' : '#FFFFFF';
  const moments = EVERYDAY_MOMENTS[activeLanguage] ?? [];

  useEffect(() => {
    setSpeakingKey(null);
  }, [activeLanguage]);

  const handleHearPocketPhrase = (phraseText: string, key: string) => {
    if (speakingKey === key) {
      void stopAllAudioPlayback();
      setSpeakingKey(null);
      return;
    }

    setSpeakingKey(key);
    void speakWithDeviceVoice(phraseText, activeLanguage, {
      rate: 0.86,
      onFinish: () => {
        setSpeakingKey((prev) => (prev === key ? null : prev));
      },
    }).catch(() => {
      setSpeakingKey((prev) => (prev === key ? null : prev));
    });
  };

  const handleStepIntoMoment = (moment: EverydayMoment) => {
    void stopAllAudioPlayback();
    setSpeakingKey(null);
    startScenarioConversation(moment);
    router.navigate('/');
  };

  return (
    <View style={styles.container}>
      <View style={styles.introBlock}>
        <Text style={[styles.introTitle, { color: colors.text }]}>
          {fmt(ui.moments.introTitle, { city: penpal.city })}
        </Text>
        <Text style={[styles.introCopy, { color: colors.textSecondary }]}>
          {fmt(ui.moments.introCopy, { name: penpal.name })}
        </Text>
      </View>

      {moments.map((moment) => (
        <View
          key={moment.id}
          style={[
            styles.momentCard,
            getPaperCardShadow(isDark),
            {
              backgroundColor: colors.backgroundPaper,
              borderColor: colors.border,
              borderTopColor: accent,
            },
          ]}>
          {/* Postcard Header: Warm Penpal Avatar + Location & Serif Title */}
          <View style={styles.postcardHeaderRow}>
            <PenpalAvatar language={activeLanguage} size={40} expression="happy" />
            <View style={styles.postcardHeaderMeta}>
              <View
                style={[
                  styles.locationPill,
                  {
                    backgroundColor: isDark ? penpal.accentSoftDark : penpal.accentSoft,
                  },
                ]}>
                <Ionicons name="location-outline" size={13} color={accent} />
                <Text style={[styles.locationText, { color: accent }]} numberOfLines={1}>
                  {moment.location}
                </Text>
              </View>
              <Text style={[styles.momentTitle, { color: colors.text }]}>{moment.title}</Text>
            </View>
          </View>

          <Text style={[styles.settingSummary, { color: colors.textSecondary }]}>
            {moment.settingSummary}
          </Text>

          {/* Pocket Phrases */}
          <View style={[styles.phrasesSection, { borderTopColor: colors.border }]}>
            <Text style={[styles.phrasesHeading, { color: colors.textMuted }]}>
              {ui.moments.pocketPhrasesHeading}
            </Text>
            <View style={styles.phrasesList}>
              {moment.pocketPhrases.map((phrase, idx) => {
                const phraseKey = `${moment.id}-${idx}`;
                const isSpeaking = speakingKey === phraseKey;
                return (
                  <View
                    key={phraseKey}
                    style={[
                      styles.pocketChip,
                      {
                        backgroundColor: isSpeaking
                          ? isDark
                            ? penpal.accentSoftDark
                            : penpal.accentSoft
                          : colors.backgroundElement,
                        borderColor: isSpeaking ? `${accent}55` : 'transparent',
                      },
                    ]}>
                    <View style={styles.pocketChipBody}>
                      <FuriganaText
                        segments={phrase.segments}
                        language={activeLanguage}
                        showFurigana={settings.showFurigana}
                        fontSize={15}
                        color={isSpeaking ? accent : colors.text}
                        accentColor={accent}
                      />
                      <Text style={[styles.pocketMeaning, { color: colors.textSecondary }]}>
                        {phrase.meaning}
                      </Text>
                    </View>
                    <TactilePressable
                      pressedScale={0.94}
                      onPress={() => handleHearPocketPhrase(phrase.text, phraseKey)}
                      accessibilityRole="button"
                      accessibilityLabel={
                        isSpeaking
                          ? ui.common.stop
                          : fmt(ui.echo.hearWord, { word: phrase.text })
                      }
                      style={[
                        styles.speakerBadge,
                        {
                          backgroundColor: isSpeaking
                            ? accent
                            : colors.backgroundPaper,
                        },
                      ]}>
                      <Ionicons
                        name={isSpeaking ? 'stop' : 'volume-high-outline'}
                        size={15}
                        color={isSpeaking ? onAccentText : accent}
                      />
                    </TactilePressable>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Step into this moment CTA */}
          <TactilePressable
            depth="chunky"
            haptic="light"
            onPress={() => handleStepIntoMoment(moment)}
            accessibilityRole="button"
            accessibilityLabel={`${ui.moments.stepIntoMoment} · ${moment.title}`}
            style={[
              styles.stepButton,
              {
                backgroundColor: accent,
              },
            ]}>
            <Ionicons name="chatbubbles-outline" size={16} color={onAccentText} />
            <Text style={[styles.stepButtonText, { color: onAccentText }]}>
              {ui.moments.stepIntoMoment}
            </Text>
            <Ionicons name="arrow-forward" size={16} color={onAccentText} />
          </TactilePressable>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.md,
  },
  introBlock: {
    gap: 3,
    paddingHorizontal: 2,
  },
  introTitle: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  introCopy: {
    fontSize: 13,
    lineHeight: 19,
  },
  momentCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderTopWidth: 3,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  postcardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  postcardHeaderMeta: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  locationText: {
    fontSize: 11,
    fontWeight: '700',
  },
  momentTitle: {
    fontSize: 19,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  settingSummary: {
    fontSize: 13,
    lineHeight: 20,
  },
  phrasesSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.md,
    gap: Spacing.sm,
  },
  phrasesHeading: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  phrasesList: {
    gap: Spacing.sm,
  },
  pocketChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 1,
  },
  pocketChipBody: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  pocketMeaning: {
    fontSize: 12,
    lineHeight: 17,
  },
  speakerBadge: {
    width: 34,
    height: 34,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: 12,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
  },
  stepButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
