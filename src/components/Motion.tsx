import React, { useEffect } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOut,
  FadeOutDown,
  FadeOutUp,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

// Cubic-bezier equivalent of easeOutCubic — natively supported by Reanimated on both
// iOS/Android (`withTiming` & layout animations) and Web CSS layout animations without
// triggering "Selected easing is not currently supported on web" warnings.
export const SMOOTH_EASING = Easing.bezier(0.33, 1, 0.68, 1);
const WAVE_EASING = Easing.bezier(0.37, 0, 0.63, 1);

export const LAYOUT_TRANSITION = LinearTransition.duration(220).easing(SMOOTH_EASING);

export const SHEET_ENTERING = FadeInDown.duration(260)
  .springify()
  .damping(22)
  .stiffness(240)
  .mass(0.8);

export const DRAWER_ENTERING = FadeInDown.duration(220)
  .springify()
  .damping(24)
  .stiffness(260);

export const DRAWER_EXITING = FadeOutDown.duration(160).easing(SMOOTH_EASING);

export const BANNER_ENTERING = FadeInUp.duration(240)
  .springify()
  .damping(22)
  .stiffness(260);

export const BANNER_EXITING = FadeOutUp.duration(170).easing(SMOOTH_EASING);

export const CARD_ENTERING = FadeInUp.duration(240).easing(SMOOTH_EASING);

export const EXPAND_ENTERING = FadeInDown.duration(180).easing(SMOOTH_EASING);

export const EXPAND_EXITING = FadeOut.duration(120);

export const SECTION_ENTERING = FadeIn.duration(200).easing(SMOOTH_EASING);

/**
 * Spring-animated modal sheet wrapper so dialogs lift gracefully onto screen.
 */
export function AnimatedSheet({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Animated.View entering={SHEET_ENTERING} style={style}>
      {children}
    </Animated.View>
  );
}

/**
 * Smooth cross-fade + subtle vertical rise for switching Practice modes, Journal tabs,
 * or conversation canvases without jarring hard cuts.
 */
export function AnimatedSection({
  children,
  style,
  slideOffset = 8,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  slideOffset?: number;
}) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(slideOffset);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: 220, easing: SMOOTH_EASING });
    translateY.value = withSpring(0, { damping: 22, stiffness: 260, mass: 0.7 });
  }, [opacity, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return <Animated.View style={[style, animStyle]}>{children}</Animated.View>;
}

/**
 * Smoothly animated expanding container for collapsible notes, meanings, and tips.
 */
export function AnimatedExpand({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Animated.View entering={EXPAND_ENTERING} style={style}>
      {children}
    </Animated.View>
  );
}

const WAVE_BAR_CONFIGS = [
  { min: 0.35, max: 0.95, duration: 380, delay: 0 },
  { min: 0.45, max: 1.0, duration: 310, delay: 90 },
  { min: 0.3, max: 0.85, duration: 420, delay: 160 },
  { min: 0.4, max: 1.0, duration: 340, delay: 60 },
  { min: 0.35, max: 0.9, duration: 400, delay: 130 },
];

function WaveBar({
  color,
  min,
  max,
  duration,
  delay,
}: {
  color: string;
  min: number;
  max: number;
  duration: number;
  delay: number;
}) {
  const scaleY = useSharedValue(min);

  useEffect(() => {
    scaleY.value = withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(max, { duration, easing: WAVE_EASING }),
          withTiming(min, { duration, easing: WAVE_EASING }),
        ),
        -1,
        false,
      ),
    );
  }, [delay, duration, max, min, scaleY]);

  const barStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: scaleY.value }],
  }));

  return <Animated.View style={[styles.waveBar, { backgroundColor: color }, barStyle]} />;
}

/**
 * Compact 5-bar live voice waveform shown while recording so the mic feels alive.
 */
export function RecordingWaveform({ color }: { color: string }) {
  return (
    <View style={styles.waveRow} pointerEvents="none">
      {WAVE_BAR_CONFIGS.map((cfg, idx) => (
        <WaveBar key={idx} color={color} {...cfg} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  waveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    height: 14,
  },
  waveBar: {
    width: 2.5,
    height: 14,
    borderRadius: 2,
  },
});
