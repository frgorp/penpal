import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  type GestureResponderEvent,
  Modal,
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  View,
  type ViewProps,
  type ViewStyle,
} from 'react-native';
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

const AnimatedPressableBase = Animated.createAnimatedComponent(Pressable);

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

export interface TactilePressableProps extends PressableProps {
  /**
   * Target scale while pressed.
   * Defaults to `0.96` (use `0.98` for large cards or `0.92`-`0.93` for compact icon/tab buttons).
   */
  pressedScale?: number;
  /**
   * Opacity multiplier while pressed (multiplied with any base style opacity so disabled dimming stays intact).
   * Defaults to `0.88`.
   */
  pressedOpacity?: number;
  /** Optional ref forwarded to the underlying Pressable host element. */
  ref?: React.Ref<React.ComponentRef<typeof Pressable>>;
}

/**
 * Drop-in tactile replacement for React Native `Pressable` with crisp spring press physics
 * across iOS, Android, and Web. Preserves flex/layout styles, base opacity, function `style`,
 * and function `children` without introducing an extra wrapper view.
 */
export function TactilePressable({
  pressedScale = 0.96,
  pressedOpacity = 0.88,
  disabled,
  style,
  children,
  onPressIn,
  onPressOut,
  ref,
  ...rest
}: TactilePressableProps) {
  const isStyleFn = typeof style === 'function';
  const [isPressed, setIsPressed] = useState(false);

  const resolvedStyle: StyleProp<ViewStyle> = isStyleFn
    ? style({ pressed: !disabled && isPressed })
    : style;

  const flattenedStyle = resolvedStyle ? StyleSheet.flatten(resolvedStyle) : undefined;
  const baseOpacity =
    typeof flattenedStyle?.opacity === 'number' ? flattenedStyle.opacity : 1;
  const baseTransform = Array.isArray(flattenedStyle?.transform)
    ? flattenedStyle.transform
    : undefined;

  const scale = useSharedValue(1);
  const pressOpacity = useSharedValue(1);
  const baseOpacityVal = useSharedValue(baseOpacity);

  useEffect(() => {
    baseOpacityVal.value = baseOpacity;
  }, [baseOpacity, baseOpacityVal]);

  useEffect(() => {
    if (disabled) {
      setIsPressed(false);
      scale.value = withSpring(1, { damping: 18, stiffness: 360, mass: 0.6 });
      pressOpacity.value = withTiming(1, { duration: 150, easing: SMOOTH_EASING });
    }
  }, [disabled, pressOpacity, scale]);

  const handlePressIn = useCallback(
    (event: GestureResponderEvent) => {
      if (!disabled) {
        if (isStyleFn) {
          setIsPressed(true);
        }
        scale.value = withTiming(pressedScale, {
          duration: 85,
          easing: SMOOTH_EASING,
        });
        pressOpacity.value = withTiming(pressedOpacity, {
          duration: 85,
          easing: SMOOTH_EASING,
        });
      }
      onPressIn?.(event);
    },
    [disabled, isStyleFn, onPressIn, pressOpacity, pressedOpacity, pressedScale, scale],
  );

  const handlePressOut = useCallback(
    (event: GestureResponderEvent) => {
      if (isStyleFn) {
        setIsPressed(false);
      }
      scale.value = withSpring(1, {
        damping: 18,
        stiffness: 360,
        mass: 0.6,
      });
      pressOpacity.value = withTiming(1, {
        duration: 150,
        easing: SMOOTH_EASING,
      });
      onPressOut?.(event);
    },
    [isStyleFn, onPressOut, pressOpacity, scale],
  );

  const animStyle = useAnimatedStyle(() => {
    const scaleTransform = { scale: scale.value };
    return {
      opacity: baseOpacityVal.value * pressOpacity.value,
      transform: baseTransform
        ? ([...baseTransform, scaleTransform] as NonNullable<
            Exclude<ViewStyle['transform'], string>
          >)
        : [scaleTransform],
    };
  }, [baseTransform]);

  return (
    <AnimatedPressableBase
      {...rest}
      ref={ref}
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[resolvedStyle, animStyle]}>
      {children}
    </AnimatedPressableBase>
  );
}

export interface AnimatedSheetProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Initial vertical slide offset in px (default `32`). */
  slideOffset?: number;
}

/**
 * Spring-animated modal sheet wrapper driven by `useSharedValue` + `useEffect` so sheets
 * lift smoothly and reliably inside React Native `<Modal>` on iOS, Android, and Web.
 */
export function AnimatedSheet({
  children,
  style,
  slideOffset = 32,
}: AnimatedSheetProps) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(slideOffset);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: 200, easing: SMOOTH_EASING });
    translateY.value = withSpring(0, {
      damping: 22,
      stiffness: 260,
      mass: 0.75,
    });
  }, [opacity, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return <Animated.View style={[style, animStyle]}>{children}</Animated.View>;
}

export interface AnimatedModalProps {
  visible: boolean;
  onRequestClose: () => void;
  variant?: 'sheet' | 'dialog';
  backdropStyle?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  closeOnBackdropPress?: boolean;
  backdropAccessibilityLabel?: string;
  children: React.ReactNode;
}

const MODAL_EXIT_DURATION_MS = 160;
const MODAL_UNMOUNT_DELAY_MS = 175;
const DEFAULT_BACKDROP_SCRIM = 'rgba(22, 20, 18, 0.54)';

/**
 * Cross-platform (iOS, Android, Web) animated modal wrapper around React Native `<Modal>`
 * that drives both entrance AND exit transitions smoothly before unmounting.
 */
export function AnimatedModal({
  visible,
  onRequestClose,
  variant = 'sheet',
  backdropStyle,
  contentStyle,
  closeOnBackdropPress = true,
  backdropAccessibilityLabel = 'Close dialog',
  children,
}: AnimatedModalProps) {
  const isSheet = variant === 'sheet';
  const [mounted, setMounted] = useState(visible);
  const unmountTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const backdropOpacity = useSharedValue(0);
  const contentOpacity = useSharedValue(0);
  const translateY = useSharedValue(isSheet ? 48 : 18);
  const scale = useSharedValue(isSheet ? 1 : 0.94);

  useEffect(() => {
    return () => {
      if (unmountTimerRef.current) {
        clearTimeout(unmountTimerRef.current);
        unmountTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (unmountTimerRef.current) {
      clearTimeout(unmountTimerRef.current);
      unmountTimerRef.current = null;
    }

    if (visible) {
      if (!mounted) {
        backdropOpacity.value = 0;
        contentOpacity.value = 0;
        translateY.value = isSheet ? 48 : 18;
        scale.value = isSheet ? 1 : 0.94;
        setMounted(true);
        return;
      }

      backdropOpacity.value = withTiming(1, {
        duration: 200,
        easing: SMOOTH_EASING,
      });
      contentOpacity.value = withTiming(1, {
        duration: 200,
        easing: SMOOTH_EASING,
      });
      translateY.value = withSpring(0, {
        damping: 22,
        stiffness: 260,
        mass: 0.75,
      });
      scale.value = isSheet
        ? 1
        : withSpring(1, {
            damping: 22,
            stiffness: 280,
            mass: 0.72,
          });
      return;
    }

    if (!mounted) {
      return;
    }

    backdropOpacity.value = withTiming(0, {
      duration: MODAL_EXIT_DURATION_MS,
      easing: SMOOTH_EASING,
    });
    contentOpacity.value = withTiming(0, {
      duration: MODAL_EXIT_DURATION_MS,
      easing: SMOOTH_EASING,
    });
    translateY.value = withTiming(isSheet ? 36 : 14, {
      duration: MODAL_EXIT_DURATION_MS,
      easing: SMOOTH_EASING,
    });
    if (!isSheet) {
      scale.value = withTiming(0.95, {
        duration: MODAL_EXIT_DURATION_MS,
        easing: SMOOTH_EASING,
      });
    }

    unmountTimerRef.current = setTimeout(() => {
      unmountTimerRef.current = null;
      setMounted(false);
    }, MODAL_UNMOUNT_DELAY_MS);
  }, [backdropOpacity, contentOpacity, isSheet, mounted, scale, translateY, visible]);

  const backdropAnimStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const contentAnimStyle = useAnimatedStyle(() => ({
    opacity: contentOpacity.value,
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  if (!mounted) {
    return null;
  }

  const flattenedBackdrop = backdropStyle ? StyleSheet.flatten(backdropStyle) : undefined;
  const scrimColor = flattenedBackdrop?.backgroundColor ?? DEFAULT_BACKDROP_SCRIM;
  const { backgroundColor: _ignoredBg, ...backdropLayoutStyle } = flattenedBackdrop ?? {};

  return (
    <Modal
      visible
      transparent
      animationType="none"
      onRequestClose={onRequestClose}
      {...(Platform.OS === 'android' ? { statusBarTranslucent: true } : {})}>
      <View
        pointerEvents={visible ? 'auto' : 'none'}
        style={[
          styles.modalRoot,
          isSheet ? styles.modalRootSheet : styles.modalRootDialog,
          backdropLayoutStyle,
        ]}>
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: scrimColor },
            backdropAnimStyle,
          ]}
        />
        {closeOnBackdropPress ? (
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onRequestClose}
            accessibilityRole="button"
            accessibilityLabel={backdropAccessibilityLabel}
          />
        ) : null}
        <Animated.View style={[contentStyle, contentAnimStyle]}>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

export interface AnimatedPopoverProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Initial vertical offset in px before springing to 0 (default `6`). */
  slideOffset?: number;
  /** Initial scale before springing to 1 (default `0.94`). */
  initialScale?: number;
  pointerEvents?: ViewProps['pointerEvents'];
}

/**
 * Lightweight spring pop-in wrapper for floating word-tap popovers (`FuriganaText`)
 * and Lens tooltips (`CameraWordOverlay`).
 */
export function AnimatedPopover({
  children,
  style,
  slideOffset = 6,
  initialScale = 0.94,
  pointerEvents,
}: AnimatedPopoverProps) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(slideOffset);
  const scale = useSharedValue(initialScale);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: 160, easing: SMOOTH_EASING });
    translateY.value = withSpring(0, {
      damping: 20,
      stiffness: 320,
      mass: 0.65,
    });
    scale.value = withSpring(1, {
      damping: 20,
      stiffness: 320,
      mass: 0.65,
    });
  }, [opacity, scale, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  return (
    <Animated.View pointerEvents={pointerEvents} style={[style, animStyle]}>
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
  modalRoot: {
    flex: 1,
  },
  modalRootSheet: {
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  modalRootDialog: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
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
