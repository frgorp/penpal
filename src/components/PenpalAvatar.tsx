import { Image } from 'expo-image';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { getPenpalAccent, PENPALS } from '@/constants/penpals';
import { PENPAL_AVATARS } from '@/constants/penpalAvatars';
import { Fonts } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { LanguageCode } from '@/types/penpal';

export interface PenpalAvatarProps {
  language: LanguageCode;
  size?: number;
  showRing?: boolean;
  style?: StyleProp<ViewStyle>;
}

const PORTRAIT_CREAM_BG = '#FAF6F0';

export function PenpalAvatar({
  language,
  size = 40,
  showRing = true,
  style,
}: PenpalAvatarProps): React.JSX.Element {
  const { isDark } = useTheme();
  const profile = PENPALS[language];
  const accent = getPenpalAccent(language, isDark);
  const softBg = isDark ? profile.accentSoftDark : profile.accentSoft;
  const source = PENPAL_AVATARS[profile.id];

  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    setLoadError(false);
  }, [profile.id]);

  const borderWidth = showRing ? (size >= 36 ? 2 : 1.5) : 0;
  const radius = size / 2;
  const showImage = Boolean(source) && !loadError;

  return (
    <View
      style={[
        styles.frame,
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: showImage ? PORTRAIT_CREAM_BG : softBg,
          borderWidth,
          borderColor: showRing ? `${accent}90` : 'transparent',
        },
        style,
      ]}>
      {showImage ? (
        <Image
          source={source}
          style={styles.image}
          contentFit="cover"
          transition={140}
          accessibilityLabel={`${profile.name} portrait`}
          onError={() => setLoadError(true)}
        />
      ) : (
        <Text
          style={[
            styles.monogram,
            {
              color: accent,
              fontSize: Math.max(11, Math.round(size * 0.42)),
            },
          ]}>
          {profile.monogram}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  monogram: {
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
});
