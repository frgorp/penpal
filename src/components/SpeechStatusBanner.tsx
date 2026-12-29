import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BANNER_ENTERING, BANNER_EXITING, LAYOUT_TRANSITION } from '@/components/Motion';
import { getPenpalAccent, PENPALS } from '@/constants/penpals';
import { Radius, Spacing } from '@/constants/theme';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { stopAllAudioPlayback, useSpeechStatus } from '@/services/speech';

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
    ? status.errorMessage || 'Could not reach Gemini voice right now. Tap Listen again.'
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
          <Pressable
            onPress={() => void stopAllAudioPlayback()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={isError ? 'Dismiss speech error' : 'Cancel speech generation'}
            style={[styles.cancelBtn, { backgroundColor: colors.backgroundElement }]}>
            <Ionicons name="close" size={14} color={colors.textSecondary} />
          </Pressable>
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
