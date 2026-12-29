import React, { useState } from 'react';
import {
  LayoutChangeEvent,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

import type { CameraSampleSign } from '@/constants/cameraSamples';
import { supportsRubyReadings } from '@/constants/penpals';
import { Fonts, Radius } from '@/constants/theme';
import { clampNormalizedBox } from '@/utils/cameraGeometry';

interface SampleSignCanvasProps {
  sign: CameraSampleSign;
  style?: StyleProp<ViewStyle>;
}

const CJK_OR_KANA_REGEX = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7a3\uff00-\uffef]/;

function estimateVisualEmWidth(text: string, isSerifBold: boolean): number {
  let units = 0;
  for (const ch of text) {
    if (CJK_OR_KANA_REGEX.test(ch)) {
      units += 1.04;
    } else if (ch === ' ') {
      units += 0.36;
    } else if (/[.,·・!?'’\-]/.test(ch)) {
      units += 0.42;
    } else if (isSerifBold && /[MW]/.test(ch)) {
      units += 0.92;
    } else if (isSerifBold && /[A-ZÄÖÜÉÈÊÀÇÑ&]/.test(ch)) {
      units += 0.78;
    } else {
      units += isSerifBold ? 0.68 : 0.6;
    }
  }
  return Math.max(2, units);
}

function computeBlockFontSize(
  text: string,
  blockWidthPx: number,
  blockHeightPx: number,
  isLatinScript: boolean,
  isSerifBold: boolean,
): number {
  const letterSpacing = isLatinScript ? 0.3 : 1.5;
  const usableWidth = Math.max(
    24,
    blockWidthPx - 14 - Math.max(0, text.length - 1) * letterSpacing,
  );
  const emUnits = estimateVisualEmWidth(text, isSerifBold);
  const byWidth = (usableWidth * 0.94) / emUnits;
  const byHeight = blockHeightPx * 0.54;
  return Math.max(11, Math.min(28, Math.floor(Math.min(byWidth, byHeight))));
}

export function SampleSignCanvas({ sign, style }: SampleSignCanvasProps) {
  const [size, setSize] = useState({ width: 340, height: 340 / sign.aspectRatio });

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0 && (width !== size.width || height !== size.height)) {
      setSize({ width, height });
    }
  };

  const { palette } = sign;
  const isLatinScript = !supportsRubyReadings(sign.language) && sign.language !== 'ko';

  return (
    <View
      onLayout={handleLayout}
      pointerEvents="none"
      style={[
        styles.board,
        {
          aspectRatio: sign.aspectRatio,
          backgroundColor: palette.background,
        },
        style,
      ]}>
      {/* Outer border drawn as absolute overlay so inner 0..1000 percentages align 1:1 with sibling overlay */}
      <View
        style={[
          styles.outerFrame,
          {
            borderColor: palette.border,
          },
        ]}
      />
      {/* Inner stationery/signage frame */}
      <View
        style={[
          styles.innerFrame,
          {
            borderColor: `${palette.border}66`,
          },
        ]}
      />

      {/* Corner pin dots for tactile board look */}
      <View style={[styles.cornerDot, styles.cornerTL, { backgroundColor: palette.border }]} />
      <View style={[styles.cornerDot, styles.cornerTR, { backgroundColor: palette.border }]} />
      <View style={[styles.cornerDot, styles.cornerBL, { backgroundColor: palette.border }]} />
      <View style={[styles.cornerDot, styles.cornerBR, { backgroundColor: palette.border }]} />

      {/* Top signage header plaque (0..145 vertical band) */}
      <View style={styles.topBand}>
        <View style={[styles.ruleLine, { backgroundColor: `${palette.border}77` }]} />
        <View
          style={[
            styles.headerTagPill,
            {
              backgroundColor: palette.surface,
              borderColor: `${palette.border}88`,
            },
          ]}>
          <Text
            style={[
              styles.headerTagText,
              {
                color: palette.accent,
              },
            ]}
            numberOfLines={1}>
            {sign.headerTag}
          </Text>
        </View>
        <View style={[styles.ruleLine, { backgroundColor: `${palette.border}77` }]} />
      </View>

      {/* Text blocks positioned 1:1 with normalized 0..1000 boxes */}
      {sign.result.blocks.map((block, index) => {
        const box = clampNormalizedBox(block.box);
        const leftPct = (box.xmin / 1000) * 100;
        const topPct = (box.ymin / 1000) * 100;
        const widthPct = ((box.xmax - box.xmin) / 1000) * 100;
        const heightPct = ((box.ymax - box.ymin) / 1000) * 100;

        const blockWidthPx = ((box.xmax - box.xmin) / 1000) * size.width;
        const blockHeightPx = ((box.ymax - box.ymin) / 1000) * size.height;
        const isSerifBold = isLatinScript || index === 0;
        const fontSize = computeBlockFontSize(
          block.originalText,
          blockWidthPx,
          blockHeightPx,
          isLatinScript,
          isSerifBold,
        );

        return (
          <View
            key={block.id}
            style={[
              styles.blockSlot,
              {
                left: `${leftPct}%`,
                top: `${topPct}%`,
                width: `${widthPct}%`,
                height: `${heightPct}%`,
                backgroundColor: `${palette.surface}CC`,
                borderColor: `${palette.border}33`,
              },
            ]}>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
              style={[
                styles.blockText,
                {
                  color: palette.ink,
                  fontSize,
                  fontFamily: isLatinScript || index === 0 ? Fonts?.serif : Fonts?.sans,
                  letterSpacing: isLatinScript ? 0.3 : 1.5,
                },
              ]}>
              {block.originalText}
            </Text>
          </View>
        );
      })}

      {/* Bottom location stamp (875..960 vertical band) */}
      <View style={styles.bottomBand}>
        <View style={[styles.bottomDivider, { backgroundColor: `${palette.border}55` }]} />
        <Text
          style={[
            styles.locationText,
            {
              color: palette.mutedInk,
            },
          ]}
          numberOfLines={1}>
          {sign.location}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  board: {
    width: '100%',
    borderRadius: Radius.lg,
    overflow: 'hidden',
    position: 'relative',
  },
  outerFrame: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderWidth: 5,
    borderRadius: Radius.lg,
  },
  innerFrame: {
    position: 'absolute',
    top: 12,
    right: 12,
    bottom: 12,
    left: 12,
    borderWidth: 1,
    borderRadius: Radius.md - 2,
  },
  cornerDot: {
    position: 'absolute',
    width: 6,
    height: 6,
    borderRadius: Radius.pill,
    opacity: 0.85,
  },
  cornerTL: { top: 15, left: 15 },
  cornerTR: { top: 15, right: 15 },
  cornerBL: { bottom: 15, left: 15 },
  cornerBR: { bottom: 15, right: 15 },
  topBand: {
    position: 'absolute',
    top: '5.5%',
    left: '8%',
    right: '8%',
    height: '8.5%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  ruleLine: {
    flex: 1,
    height: 1,
  },
  headerTagPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  headerTagText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
  },
  blockSlot: {
    position: 'absolute',
    borderRadius: Radius.sm + 2,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  blockText: {
    fontWeight: '700',
    textAlign: 'center',
  },
  bottomBand: {
    position: 'absolute',
    bottom: '4%',
    left: '12%',
    right: '12%',
    alignItems: 'center',
    gap: 5,
  },
  bottomDivider: {
    width: 44,
    height: 1,
  },
  locationText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.6,
    fontFamily: Fonts?.serif,
  },
});
