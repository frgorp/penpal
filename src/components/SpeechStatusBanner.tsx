import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  BANNER_ENTERING,
  BANNER_EXITING,
  LAYOUT_TRANSITION,
  TactilePressable,
} from '@/components/Motion';
import { getPenpalAccent, PENPALS } from '@/constants/penpals';
import { Radius, Spacing } from '@/constants/theme';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import type { UiTranslations } from '@/i18n/translations';
import {
  SPEECH_TIMEOUT_FALLBACK_NOTICE,
  SPEECH_TIMEOUT_STOPPED_NOTICE,
  stopAllAudioPlayback,
  useSpeechStatus,
} from '@/services/speech';

export function localizeSpeechError(raw: string | undefined, ui: UiTranslations): string {
  const cleaned = raw?.trim();
  if (!cleaned) {
    return ui.speechBanner.voiceUnavailable;
  }
  switch (cleaned) {
    case 'Add your Gemini API key in Settings to hear voices.':
      return ui.speechBanner.apiKeyNeededForVoice;
    case 'Gemini API key issue — playing with device voice.':
      return ui.speechBanner.apiKeyFallbackDevice;
    case 'Gemini voice is temporarily busy — playing with device voice.':
      return ui.speechBanner.busyFallbackDevice;
    case 'Could not generate Gemini voice right now. Tap Listen to try again.':
      return ui.speechBanner.voiceErrorFallback;
    case 'Could not reach Gemini voice right now. Tap Listen again.':
      return ui.speechBanner.voiceUnavailable;
    case SPEECH_TIMEOUT_FALLBACK_NOTICE:
      return ui.speechBanner.timedOutFallback;
    case SPEECH_TIMEOUT_STOPPED_NOTICE:
      return ui.speechBanner.timedOutStopped;
    default: {
      const lower = cleaned.toLowerCase();
      if (lower.includes('voice took too long')) {
        return ui.speechBanner.timedOutFallback;
      }
      if (lower.includes('voice timed out')) {
        return ui.speechBanner.timedOutStopped;
      }
      return cleaned;
    }
  }
}

/**
 * Lightweight global floating pill that glides in from the top to show Gemini TTS progress
 * (`designing_voice`, `generating`) and clean error notices (`error`).
 */
export function SpeechStatusBanner() {
  const status = useSpeechStatus();
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const insets = useSafeAreaInsets();

  const visible =
    status.phase === 'designing_voice' ||
    status.phase === 'generating' ||
    status.phase === 'error';

  const language = status.language;
  const profile = language ? PENPALS[language] : undefined;
  const accent = language ? getPenpalAccent(language, isDark) : colors.sage;
  const isError = status.phase === 'error';
  const label = isError
    ? localizeSpeechError(status.errorMessage, ui)
    : status.phase === 'designing_voice'
      ? fmt(ui.speechBanner.designingVoice, { name: profile?.name ?? 'Penpal' })
      : fmt(ui.speechBanner.generatingVoice, { name: profile?.name ?? 'Penpal' });

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.overlay,
        {
          top: Math.max(insets.top + 8, 12),
        },
      ]}>
      {visible ? (
        <Animated.View
          entering={BANNER_ENTERING}
          exiting={BANNER_EXITING}
          layout={LAYOUT_TRANSITION}
          style={[
            styles.pill,
            {
              backgroundColor: isError ? colors.dangerSoft : colors.backgroundPaper,
              borderColor: isError ? `${colors.danger}66` : `${accent}66`,
              shadowColor: colors.shadow,
            },
          ]}>
          {isError ? (
            <Ionicons name="alert-circle-outline" size={16} color={colors.danger} />
          ) : (
            <ActivityIndicator size="small" color={accent} />
          )}
          <Text
            style={[styles.pillText, { color: isError ? colors.danger : colors.text }]}
            numberOfLines={2}>
            {label}
          </Text>
          <TactilePressable
            pressedScale={0.94}
            onPress={() => void stopAllAudioPlayback()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={isError ? ui.common.close : ui.common.cancel}
            style={[styles.cancelBtn, { backgroundColor: colors.backgroundElement }]}>
            <Ionicons name="close" size={14} color={colors.textSecondary} />
          </TactilePressable>
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: Spacing.lg,
    right: Spacing.lg,
    alignItems: 'center',
    zIndex: 1000,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingLeft: Spacing.md,
    paddingRight: Spacing.xs + 2,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.pill,
    borderWidth: 1.2,
    maxWidth: 420,
    shadowOpacity: 0.16,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  cancelBtn: {
    width: 24,
    height: 24,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
