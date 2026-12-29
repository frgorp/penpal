import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  type GestureResponderEvent,
  Modal,
  Platform,
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  Text,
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

import { PenpalAvatar } from '@/components/PenpalAvatar';
import { Fonts, getPaperCardShadow, Radius, Spacing } from '@/constants/theme';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import type { LanguageCode } from '@/types/penpal';

// Cubic-bezier equivalent of easeOutCubic — natively supported by Reanimated on both
// iOS/Android (`withTiming` & layout animations) and Web CSS layout animations without
// triggering "Selected easing is not currently supported on web" warnings.
export const SMOOTH_EASING = Easing.bezier(0.33, 1, 0.68, 1);
export const WAVE_EASING = Easing.bezier(0.37, 0, 0.63, 1);

/**
 * Pure helper that darkens `#RRGGBB` (or `#RGB` / `#RRGGBBAA`) cleanly for 3D
 * ceramic/letterpress bottom lips. Falls back to a translucent ink lip for non-hex values.
 */
export function darkenHexColor(hex: string, factor = 0.24): string {
  const trimmed = hex.trim();
  const match = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(trimmed);
  if (!match) {
    return 'rgba(0, 0, 0, 0.22)';
  }
  const raw = match[1];
  const rgbHex =
    raw.length === 3
      ? `${raw[0]}${raw[0]}${raw[1]}${raw[1]}${raw[2]}${raw[2]}`
      : raw.slice(0, 6);
  const alphaHex = raw.length === 8 ? raw.slice(6, 8) : '';
  const clampedFactor = Math.max(0, Math.min(1, factor));
  const multiplier = 1 - clampedFactor;
  const r = Math.max(0, Math.min(255, Math.round(parseInt(rgbHex.slice(0, 2), 16) * multiplier)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(rgbHex.slice(2, 4), 16) * multiplier)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(rgbHex.slice(4, 6), 16) * multiplier)));
  const toHex = (value: number) => value.toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}${alphaHex}`;
}

function triggerPressHaptic(haptic: 'selection' | 'light' | 'medium'): void {
  if (Platform.OS === 'web') return;
  if (haptic === 'selection') {
    void Haptics.selectionAsync().catch(() => {});
  } else if (haptic === 'light') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  } else {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  }
}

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
   * Defaults to `0.985` when `depth="chunky"` and `0.96` when `depth="flat"`.
   */
  pressedScale?: number;
  /**
   * Opacity multiplier while pressed (multiplied with any base style opacity so disabled dimming stays intact).
   * Defaults to `0.95` when `depth="chunky"` and `0.88` when `depth="flat"`.
   */
  pressedOpacity?: number;
  /**
   * Visual depth profile. `'chunky'` adds a 3D ceramic/letterpress bottom lip (`borderBottomWidth: 4`)
   * that physically depresses (`translateY: 0 -> 2`) and compresses subtly on press.
   * Defaults to `'flat'`.
   */
  depth?: 'flat' | 'chunky';
  /** Optional explicit bottom-lip color override when `depth="chunky"`. */
  lipColor?: string;
  /** Optional gentle native haptic feedback triggered on press-in when enabled. */
  haptic?: 'selection' | 'light' | 'medium';
  /** Optional ref forwarded to the underlying Pressable host element. */
  ref?: React.Ref<React.ComponentRef<typeof Pressable>>;
}

/**
 * Drop-in tactile replacement for React Native `Pressable` with crisp spring press physics
 * across iOS, Android, and Web. Preserves flex/layout styles, base opacity, function `style`,
 * and function `children` without introducing an extra wrapper view.
 */
export function TactilePressable({
  pressedScale,
  pressedOpacity,
  depth = 'flat',
  lipColor,
  haptic,
  disabled,
  style,
  children,
  onPressIn,
  onPressOut,
  ref,
  ...rest
}: TactilePressableProps) {
  const isChunky = depth === 'chunky';
  const effectivePressedScale = pressedScale ?? (isChunky ? 0.985 : 0.96);
  const effectivePressedOpacity = pressedOpacity ?? (isChunky ? 0.95 : 0.88);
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
  const bgHex =
    typeof flattenedStyle?.backgroundColor === 'string'
      ? flattenedStyle.backgroundColor
      : undefined;
  const resolvedLipColor = isChunky
    ? (lipColor ?? (bgHex ? darkenHexColor(bgHex, 0.24) : 'rgba(0, 0, 0, 0.22)'))
    : undefined;
  const chunkyStyle: ViewStyle | undefined = isChunky
    ? {
        borderBottomWidth: 4,
        borderBottomColor: resolvedLipColor,
      }
    : undefined;

  const scale = useSharedValue(1);
  const translateY = useSharedValue(0);
  const pressOpacity = useSharedValue(1);
  const baseOpacityVal = useSharedValue(baseOpacity);

  useEffect(() => {
    baseOpacityVal.value = baseOpacity;
  }, [baseOpacity, baseOpacityVal]);

  useEffect(() => {
    if (disabled) {
      setIsPressed(false);
      scale.value = withSpring(1, { damping: 18, stiffness: 360, mass: 0.6 });
      translateY.value = withSpring(0, { damping: 18, stiffness: 360, mass: 0.6 });
      pressOpacity.value = withTiming(1, { duration: 150, easing: SMOOTH_EASING });
    }
  }, [disabled, pressOpacity, scale, translateY]);

  useEffect(() => {
    if (!isChunky) {
      translateY.value = withSpring(0, { damping: 18, stiffness: 360, mass: 0.6 });
    }
  }, [isChunky, translateY]);

  const handlePressIn = useCallback(
    (event: GestureResponderEvent) => {
      if (!disabled) {
        if (isStyleFn) {
          setIsPressed(true);
        }
        if (haptic) {
          triggerPressHaptic(haptic);
        }
        scale.value = withTiming(effectivePressedScale, {
          duration: 85,
          easing: SMOOTH_EASING,
        });
        if (isChunky) {
          translateY.value = withTiming(2, {
            duration: 80,
            easing: SMOOTH_EASING,
          });
        }
        pressOpacity.value = withTiming(effectivePressedOpacity, {
          duration: 85,
          easing: SMOOTH_EASING,
        });
      }
      onPressIn?.(event);
    },
    [
      disabled,
      effectivePressedOpacity,
      effectivePressedScale,
      haptic,
      isChunky,
      isStyleFn,
      onPressIn,
      pressOpacity,
      scale,
      translateY,
    ],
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
      if (isChunky) {
        translateY.value = withSpring(0, {
          damping: 18,
          stiffness: 360,
          mass: 0.6,
        });
      }
      pressOpacity.value = withTiming(1, {
        duration: 150,
        easing: SMOOTH_EASING,
      });
      onPressOut?.(event);
    },
    [isChunky, isStyleFn, onPressOut, pressOpacity, scale, translateY],
  );

  const animStyle = useAnimatedStyle(() => {
    const pressTransforms = [
      { translateY: translateY.value },
      { scale: scale.value },
    ];
    return {
      opacity: baseOpacityVal.value * pressOpacity.value,
      transform: baseTransform
        ? ([...baseTransform, ...pressTransforms] as NonNullable<
            Exclude<ViewStyle['transform'], string>
          >)
        : pressTransforms,
    };
  }, [baseTransform]);

  return (
    <AnimatedPressableBase
      {...rest}
      ref={ref}
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[resolvedStyle, chunkyStyle, animStyle]}>
      {children}
    </AnimatedPressableBase>
  );
}

export interface AnimatedProgressBarProps {
  /** Completion ratio clamped cleanly to `0..1`. */
  progress: number;
  /** Fill bar color. */
  color: string;
  /** Track background color. */
  trackColor: string;
  /** Track height in px (default `6`). */
  height?: number;
  style?: StyleProp<ViewStyle>;
}

/**
 * Sleek pill progress bar with spring-animated percentage fill and a subtle translucent top sheen.
 */
export function AnimatedProgressBar({
  progress,
  color,
  trackColor,
  height = 6,
  style,
}: AnimatedProgressBarProps) {
  const clamped = Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 0;
  const animatedProgress = useSharedValue(clamped);

  useEffect(() => {
    animatedProgress.value = withSpring(clamped, {
      damping: 22,
      stiffness: 220,
    });
  }, [animatedProgress, clamped]);

  const fillStyle = useAnimatedStyle(() => {
    const pct = Math.max(0, Math.min(100, animatedProgress.value * 100));
    return {
      width: `${pct}%` as `${number}%`,
    };
  });

  const flattened = style ? StyleSheet.flatten(style) : undefined;
  const hasExplicitSizing =
    flattened?.flex !== undefined ||
    flattened?.flexGrow !== undefined ||
    flattened?.width !== undefined;

  const pillRadius = height / 2;
  const sheenHeight = Math.max(1.5, Math.round(height * 0.34));

  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={[
        styles.progressTrack,
        !hasExplicitSizing && styles.progressTrackFullWidth,
        {
          height,
          borderRadius: pillRadius,
          backgroundColor: trackColor,
        },
        style,
      ]}>
      <Animated.View
        style={[
          styles.progressFill,
          {
            backgroundColor: color,
            borderRadius: pillRadius,
          },
          fillStyle,
        ]}>
        <View
          pointerEvents="none"
          style={[
            styles.progressSheen,
            {
              height: sheenHeight,
              borderRadius: pillRadius,
            },
          ]}
        />
      </Animated.View>
    </View>
  );
}

export interface DirectionalCardSlideProps {
  /** Key identifying the active card; changing it smoothly glides the card in. */
  cardKey: string | number;
  /** Horizontal slide direction (`1` = next/from right, `-1` = prev/from left, `0` = fade in place). */
  direction?: -1 | 0 | 1;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

/**
 * Smooth directional horizontal card-glide wrapper driven by Reanimated shared values
 * (zero web layout-animation warnings).
 */
export function DirectionalCardSlide({
  cardKey,
  direction = 0,
  style,
  children,
}: DirectionalCardSlideProps) {
  const prevKeyRef = useRef<string | number>(cardKey);
  const translateX = useSharedValue(0);
  const opacity = useSharedValue(1);

  useEffect(() => {
    if (prevKeyRef.current === cardKey) return;
    prevKeyRef.current = cardKey;
    translateX.value = direction * 24;
    opacity.value = 0.25;
    translateX.value = withSpring(0, {
      damping: 24,
      stiffness: 280,
      mass: 0.72,
    });
    opacity.value = withTiming(1, {
      duration: 200,
      easing: SMOOTH_EASING,
    });
  }, [cardKey, direction, opacity, translateX]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: translateX.value }],
  }));

  return <Animated.View style={[style, animStyle]}>{children}</Animated.View>;
}

export interface RoundCompletePostcardProps {
  language: LanguageCode;
  penpalName: string;
  accent: string;
  count: number;
  warmedUpCount?: number;
  naturalCount?: number;
  onChatWithPenpal: () => void;
  onAnotherRound: () => void;
  style?: StyleProp<ViewStyle>;
}

/**
 * Calm, zero-gamification completion postcard shown at the end of a Practice deck round.
 */
export function RoundCompletePostcard({
  language,
  penpalName,
  accent,
  count,
  warmedUpCount = 0,
  naturalCount = 0,
  onChatWithPenpal,
  onAnotherRound,
  style,
}: RoundCompletePostcardProps) {
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const onAccentText = isDark ? '#161412' : '#FFFFFF';

  const opacity = useSharedValue(0);
  const translateY = useSharedValue(14);
  const scale = useSharedValue(0.96);

  useEffect(() => {
    opacity.value = withTiming(1, { duration: 240, easing: SMOOTH_EASING });
    translateY.value = withSpring(0, { damping: 22, stiffness: 260, mass: 0.75 });
    scale.value = withSpring(1, { damping: 22, stiffness: 260, mass: 0.75 });
  }, [opacity, scale, translateY]);

  const animStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }, { scale: scale.value }],
  }));

  const showChips = warmedUpCount > 0 || naturalCount > 0;
  const chatCtaLabel = fmt(ui.practice.chatWithUsingThese, { name: penpalName });

  return (
    <Animated.View
      style={[
        styles.postcard,
        getPaperCardShadow(isDark),
        {
          backgroundColor: colors.backgroundPaper,
          borderColor: colors.border,
          borderTopColor: accent,
        },
        style,
        animStyle,
      ]}>
      <PenpalAvatar language={language} expression="surprised" size={68} />

      <View style={styles.postcardTextWrap}>
        <Text style={[styles.postcardTitle, { color: colors.text }]}>
          {ui.practice.roundCompleteTitle}
        </Text>
        <Text style={[styles.postcardSubtitle, { color: colors.textSecondary }]}>
          {fmt(ui.practice.roundCompleteSubtitle, { count })}
        </Text>
      </View>

      {showChips ? (
        <View style={styles.postcardChipsRow}>
          {warmedUpCount > 0 ? (
            <View style={[styles.postcardChip, { backgroundColor: colors.amberSoft }]}>
              <View style={[styles.postcardChipDot, { backgroundColor: colors.amber }]} />
              <Text style={[styles.postcardChipText, { color: colors.amber }]}>
                {fmt(ui.practice.warmedUpCount, { count: warmedUpCount })}
              </Text>
            </View>
          ) : null}
          {naturalCount > 0 ? (
            <View style={[styles.postcardChip, { backgroundColor: colors.sageSoft }]}>
              <View style={[styles.postcardChipDot, { backgroundColor: colors.sage }]} />
              <Text style={[styles.postcardChipText, { color: colors.sage }]}>
                {fmt(ui.practice.naturalCount, { count: naturalCount })}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <View style={styles.postcardActions}>
        <TactilePressable
          depth="chunky"
          haptic="light"
          onPress={onChatWithPenpal}
          accessibilityRole="button"
          accessibilityLabel={chatCtaLabel}
          style={[
            styles.postcardHeroBtn,
            {
              backgroundColor: accent,
            },
          ]}>
          <Ionicons name="chatbubble-ellipses-outline" size={16} color={onAccentText} />
          <Text
            style={[styles.postcardHeroBtnText, { color: onAccentText }]}
            numberOfLines={1}>
            {chatCtaLabel}
          </Text>
        </TactilePressable>

        <TactilePressable
          haptic="selection"
          onPress={onAnotherRound}
          accessibilityRole="button"
          accessibilityLabel={ui.practice.anotherRound}
          style={[
            styles.postcardSecondaryBtn,
            {
              backgroundColor: colors.backgroundElement,
              borderColor: colors.border,
            },
          ]}>
          <Ionicons name="refresh-outline" size={15} color={colors.textSecondary} />
          <Text style={[styles.postcardSecondaryBtnText, { color: colors.text }]}>
            {ui.practice.anotherRound}
          </Text>
        </TactilePressable>
      </View>
    </Animated.View>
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
  progressTrack: {
    overflow: 'hidden',
    minWidth: 0,
  },
  progressTrackFullWidth: {
    width: '100%',
  },
  progressFill: {
    height: '100%',
    overflow: 'hidden',
    justifyContent: 'flex-start',
  },
  progressSheen: {
    position: 'absolute',
    top: 1,
    left: 2,
    right: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
  },
  postcard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderTopWidth: 4,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.md,
  },
  postcardTextWrap: {
    alignItems: 'center',
    gap: 5,
  },
  postcardTitle: {
    fontSize: 20,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
    textAlign: 'center',
  },
  postcardSubtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  postcardChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  postcardChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  postcardChipDot: {
    width: 7,
    height: 7,
    borderRadius: Radius.pill,
  },
  postcardChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  postcardActions: {
    width: '100%',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  postcardHeroBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 13,
    borderRadius: Radius.pill,
  },
  postcardHeroBtnText: {
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  postcardSecondaryBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 11,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  postcardSecondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
});
