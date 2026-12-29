import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FuriganaText } from '@/components/FuriganaText';
import { getPenpalAccent, PENPALS } from '@/constants/penpals';
import { EVERYDAY_MOMENTS } from '@/constants/practiceData';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { speakWithDeviceVoice, stopAllAudioPlayback } from '@/services/speech';
import type { EverydayMoment } from '@/types/penpal';

export function MomentsGrid() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { locale, ui } = useI18n();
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
          {locale === 'en'
            ? `Everyday moments in ${penpal.city}`
            : `${ui.practice.moments} · ${penpal.city}`}
        </Text>
        <Text style={[styles.introCopy, { color: colors.textSecondary }]}>
          {locale === 'en'
            ? `Tap any pocket phrase to hear it first, then step right into the scene with ${penpal.name}.`
            : `${ui.turnCard.keyPhrases} · ${ui.common.hear} → ${ui.tabs.talk} (${penpal.name})`}
        </Text>
      </View>

      {moments.map((moment) => (
        <View
          key={moment.id}
          style={[
            styles.momentCard,
            {
              backgroundColor: colors.backgroundPaper,
              borderColor: colors.border,
              borderTopColor: accent,
            },
          ]}>
          {/* Location Pill */}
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

          {/* Serif Title & Summary */}
          <View style={styles.headerBlock}>
            <Text style={[styles.momentTitle, { color: colors.text }]}>{moment.title}</Text>
            <Text style={[styles.settingSummary, { color: colors.textSecondary }]}>
              {moment.settingSummary}
            </Text>
          </View>

          {/* Pocket Phrases */}
          <View style={[styles.phrasesSection, { borderTopColor: colors.border }]}>
            <Text style={[styles.phrasesHeading, { color: colors.textMuted }]}>
              {locale === 'en'
                ? 'POCKET PHRASES · TAP TO HEAR'
                : `${ui.turnCard.keyPhrases} · ${ui.common.hear}`}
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
                    <Pressable
                      onPress={() => handleHearPocketPhrase(phrase.text, phraseKey)}
                      accessibilityRole="button"
                      accessibilityLabel={`Hear ${phrase.text}`}
                      style={({ pressed }) => [
                        styles.speakerBadge,
                        {
                          backgroundColor: isSpeaking
                            ? accent
                            : colors.backgroundPaper,
                          opacity: pressed ? 0.85 : 1,
                        },
                      ]}>
                      <Ionicons
                        name={isSpeaking ? 'stop' : 'volume-high-outline'}
                        size={15}
                        color={isSpeaking ? onAccentText : accent}
                      />
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Step into this moment CTA */}
          <Pressable
            onPress={() => handleStepIntoMoment(moment)}
            accessibilityRole="button"
            accessibilityLabel={`Step into ${moment.title} with ${penpal.name}`}
            style={({ pressed }) => [
              styles.stepButton,
              {
                backgroundColor: accent,
                opacity: pressed ? 0.9 : 1,
              },
            ]}>
            <Ionicons name="chatbubbles-outline" size={16} color={onAccentText} />
            <Text style={[styles.stepButtonText, { color: onAccentText }]}>
              {locale === 'en'
                ? 'Step into this moment'
                : `${ui.tabs.talk} · ${penpal.name}`}
            </Text>
            <Ionicons name="arrow-forward" size={16} color={onAccentText} />
          </Pressable>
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
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  locationText: {
    fontSize: 11,
    fontWeight: '700',
  },
  headerBlock: {
    gap: 5,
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
