import React, { useMemo } from 'react';
import {
  GestureResponderEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { AnimatedPopover, TactilePressable } from '@/components/Motion';
import { getPenpalAccent } from '@/constants/penpals';
import { Radius } from '@/constants/theme';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import type {
  CameraDetectedBlock,
  CameraDetectedWord,
  CameraTranslationResult,
  LanguageCode,
} from '@/types/penpal';
import {
  clampNormalizedBox,
  findHitWordAtPoint,
  type FrameResizeMode,
  projectNormalizedBoxToFrame,
} from '@/utils/cameraGeometry';

export interface CameraWordOverlayProps {
  mode: 'live' | 'captured';
  result: CameraTranslationResult | null;
  language: LanguageCode;
  frameWidth: number;
  frameHeight: number;
  imageWidth?: number;
  imageHeight?: number;
  resizeMode?: FrameResizeMode;
  selectedWordId?: string | null;
  onSelectWord?: (word: CameraDetectedWord) => void;
  onPressLiveBlock?: (block: CameraDetectedBlock) => void;
}

function extractTapCoords(event: GestureResponderEvent): { x: number; y: number } | null {
  const native = event.nativeEvent as unknown as Record<string, unknown>;
  if (typeof native.locationX === 'number' && typeof native.locationY === 'number') {
    return { x: native.locationX, y: native.locationY };
  }
  if (typeof native.offsetX === 'number' && typeof native.offsetY === 'number') {
    return { x: native.offsetX, y: native.offsetY };
  }
  return null;
}

function collectBoxedWords(result: CameraTranslationResult): CameraDetectedWord[] {
  const byId = new Map<string, CameraDetectedWord>();

  for (const block of result.blocks) {
    for (const word of block.words) {
      if (word.box && !byId.has(word.id)) {
        byId.set(word.id, word);
      }
    }
  }

  for (const word of result.words) {
    if (word.box && !byId.has(word.id)) {
      byId.set(word.id, word);
    }
  }

  return Array.from(byId.values());
}

export function CameraWordOverlay({
  mode,
  result,
  language,
  frameWidth,
  frameHeight,
  imageWidth,
  imageHeight,
  resizeMode = mode === 'live' ? 'cover' : 'contain',
  selectedWordId,
  onSelectWord,
  onPressLiveBlock,
}: CameraWordOverlayProps) {
  const { isDark } = useTheme();
  const { ui } = useI18n();
  const accent = getPenpalAccent(language, isDark);
  const onAccentText = isDark ? '#161412' : '#FFFFFF';

  const boxedWords = useMemo(() => {
    if (!result) return [];
    const words = collectBoxedWords(result);
    // Render larger boxes first so smaller nested/overlapping word boxes sit on top.
    return words.sort((a, b) => {
      const areaA = a.box ? (a.box.xmax - a.box.xmin) * (a.box.ymax - a.box.ymin) : 0;
      const areaB = b.box ? (b.box.xmax - b.box.xmin) * (b.box.ymax - b.box.ymin) : 0;
      return areaB - areaA;
    });
  }, [result]);

  if (!result || frameWidth <= 0 || frameHeight <= 0) {
    return null;
  }

  if (mode === 'live') {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
        {result.blocks.map((block) => {
          const rect = projectNormalizedBoxToFrame(
            block.box,
            frameWidth,
            frameHeight,
            imageWidth,
            imageHeight,
            resizeMode,
          );
          if (rect.width < 4 || rect.height < 4) return null;

          const maxPillWidth = Math.max(120, Math.min(frameWidth - 20, Math.max(rect.width + 24, 175)));
          const clampedLeft = Math.max(
            10,
            Math.min(frameWidth - maxPillWidth - 10, rect.left),
          );
          const clampedTop = Math.max(
            58,
            Math.min(frameHeight - 104, rect.top),
          );

          return (
            <React.Fragment key={block.id}>
              <View
                pointerEvents="none"
                style={[
                  styles.liveRegionOutline,
                  {
                    left: rect.left,
                    top: rect.top,
                    width: rect.width,
                    height: rect.height,
                    borderColor: `${accent}99`,
                  },
                ]}
              />
              <TactilePressable
                pressedScale={0.96}
                onPress={() => onPressLiveBlock?.(block)}
                accessibilityRole="button"
                accessibilityLabel={
                  block.translation
                    ? `${block.originalText}: ${block.translation}`
                    : block.originalText
                }
                style={[
                  styles.livePill,
                  {
                    left: clampedLeft,
                    top: clampedTop,
                    maxWidth: maxPillWidth,
                    borderColor: `${accent}BB`,
                  },
                ]}>
                <View style={styles.livePillTopRow}>
                  <View style={[styles.livePillDot, { backgroundColor: accent }]} />
                  <Text style={styles.livePillOriginal} numberOfLines={1}>
                    {block.originalText}
                  </Text>
                </View>
                {block.translation ? (
                  <Text style={styles.livePillTranslation} numberOfLines={2}>
                    {block.translation}
                  </Text>
                ) : null}
              </TactilePressable>
            </React.Fragment>
          );
        })}
      </View>
    );
  }

  const handleFramePress = (event: GestureResponderEvent) => {
    if (!onSelectWord) return;
    const coords = extractTapCoords(event);
    if (!coords) return;

    const hitWord = findHitWordAtPoint(
      coords.x,
      coords.y,
      boxedWords,
      frameWidth,
      frameHeight,
      imageWidth,
      imageHeight,
      resizeMode,
      14,
    );

    if (hitWord) {
      onSelectWord(hitWord);
      return;
    }

    // Fallback: if the user tapped inside a detected block whose words lack individual boxes,
    // pick the first word from that block.
    for (const block of result.blocks) {
      if (block.words.length === 0) continue;
      const rect = projectNormalizedBoxToFrame(
        block.box,
        frameWidth,
        frameHeight,
        imageWidth,
        imageHeight,
        resizeMode,
      );
      if (
        coords.x >= rect.left - 12 &&
        coords.x <= rect.left + rect.width + 12 &&
        coords.y >= rect.top - 12 &&
        coords.y <= rect.top + rect.height + 12
      ) {
        onSelectWord(block.words[0]);
        return;
      }
    }
  };

  const selectedWordObj = boxedWords.find((w) => w.id === selectedWordId) ?? null;
  const selectedRect =
    selectedWordObj?.box
      ? projectNormalizedBoxToFrame(
          selectedWordObj.box,
          frameWidth,
          frameHeight,
          imageWidth,
          imageHeight,
          resizeMode,
        )
      : null;

  const tooltipMaxWidth = Math.min(230, Math.max(130, frameWidth - 20));
  const tooltipLeft = selectedRect
    ? Math.max(
        10,
        Math.min(
          frameWidth - tooltipMaxWidth - 10,
          selectedRect.left + selectedRect.width / 2 - tooltipMaxWidth / 2,
        ),
      )
    : 10;
  const selectedBoxYmin = selectedWordObj?.box
    ? clampNormalizedBox(selectedWordObj.box).ymin
    : null;
  const placeTooltipBelow = selectedRect
    ? (selectedBoxYmin !== null && selectedBoxYmin < 280) || selectedRect.top < 48
    : false;
  const tooltipTop = selectedRect
    ? placeTooltipBelow
      ? Math.min(frameHeight - 34, selectedRect.top + selectedRect.height + 6)
      : Math.max(8, selectedRect.top - 32)
    : 8;

  return (
    <View style={StyleSheet.absoluteFill}>
      {/* Full-frame Pressable backed by findHitWordAtPoint for forgiving mobile taps */}
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={handleFramePress}
        accessibilityRole="button"
        accessibilityLabel={ui.camera.tapWordOnImage}
      />

      {/* Subtle block frames when a block has no individual word boxes */}
      {result.blocks.map((block) => {
        const hasChildWordBoxes = block.words.some((w) => Boolean(w.box));
        const rect = projectNormalizedBoxToFrame(
          block.box,
          frameWidth,
          frameHeight,
          imageWidth,
          imageHeight,
          resizeMode,
        );
        if (rect.width < 4 || rect.height < 4) return null;

        if (hasChildWordBoxes) {
          return (
            <View
              key={`block-outline-${block.id}`}
              pointerEvents="none"
              style={[
                styles.capturedBlockHint,
                {
                  left: rect.left,
                  top: rect.top,
                  width: rect.width,
                  height: rect.height,
                },
              ]}
            />
          );
        }

        const firstWord = block.words[0];
        const isSelected = Boolean(firstWord && firstWord.id === selectedWordId);
        return (
          <TactilePressable
            key={`block-target-${block.id}`}
            pressedScale={0.96}
            onPress={() => {
              if (firstWord && onSelectWord) {
                onSelectWord(firstWord);
              }
            }}
            hitSlop={6}
            style={[
              styles.wordBox,
              {
                left: rect.left,
                top: rect.top,
                width: rect.width,
                height: rect.height,
                borderColor: isSelected ? accent : 'rgba(255, 250, 242, 0.78)',
                borderWidth: isSelected ? 2.5 : 1.5,
                backgroundColor: isSelected
                  ? `${accent}30`
                  : 'rgba(255, 250, 242, 0.14)',
              },
            ]}
          />
        );
      })}

      {/* Direct word bounding targets */}
      {boxedWords.map((word) => {
        if (!word.box) return null;
        const rect = projectNormalizedBoxToFrame(
          word.box,
          frameWidth,
          frameHeight,
          imageWidth,
          imageHeight,
          resizeMode,
        );
        if (rect.width < 4 || rect.height < 4) return null;

        const isSelected = word.id === selectedWordId;

        return (
          <TactilePressable
            key={word.id}
            pressedScale={0.96}
            onPress={() => onSelectWord?.(word)}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={
              word.meaning ? `${word.text}: ${word.meaning}` : word.text
            }
            style={({ pressed }) => [
              styles.wordBox,
              {
                left: rect.left,
                top: rect.top,
                width: rect.width,
                height: rect.height,
                borderColor: isSelected ? accent : 'rgba(255, 250, 242, 0.78)',
                borderWidth: isSelected ? 2.5 : 1.5,
                backgroundColor: isSelected
                  ? `${accent}33`
                  : pressed
                    ? `${accent}22`
                    : 'rgba(255, 250, 242, 0.12)',
                zIndex: isSelected ? 10 : 2,
              },
            ]}
          />
        );
      })}

      {/* Floating meaning pill anchored to the selected word */}
      {selectedWordObj && selectedRect && selectedWordObj.meaning ? (
        <AnimatedPopover
          key={selectedWordObj.id}
          pointerEvents="none"
          style={[
            styles.selectedTooltip,
            {
              left: tooltipLeft,
              top: tooltipTop,
              maxWidth: tooltipMaxWidth,
              backgroundColor: accent,
            },
          ]}>
          <Text
            style={[styles.selectedTooltipText, { color: onAccentText }]}
            numberOfLines={1}>
            {selectedWordObj.meaning}
          </Text>
        </AnimatedPopover>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  liveRegionOutline: {
    position: 'absolute',
    borderWidth: 1.5,
    borderRadius: Radius.sm,
    backgroundColor: 'rgba(250, 246, 240, 0.08)',
  },
  livePill: {
    position: 'absolute',
    backgroundColor: 'rgba(26, 22, 19, 0.84)',
    borderWidth: 1,
    borderRadius: Radius.md,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 2,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 4,
  },
  livePillTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  livePillDot: {
    width: 6,
    height: 6,
    borderRadius: Radius.pill,
  },
  livePillOriginal: {
    color: 'rgba(247, 243, 234, 0.78)',
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
  },
  livePillTranslation: {
    color: '#FAF6F0',
    fontSize: 13,
    fontWeight: '700',
    lineHeight: 17,
  },
  capturedBlockHint: {
    position: 'absolute',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(255, 250, 242, 0.28)',
    borderRadius: Radius.sm + 2,
  },
  wordBox: {
    position: 'absolute',
    borderRadius: Radius.sm,
    shadowColor: '#000',
    shadowOpacity: 0.22,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
  },
  selectedTooltip: {
    position: 'absolute',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    zIndex: 20,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
    elevation: 5,
  },
  selectedTooltipText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
