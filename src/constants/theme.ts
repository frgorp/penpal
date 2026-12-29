import { Platform, type ViewStyle } from 'react-native';

export const Colors = {
  light: {
    text: '#23201D',
    textSecondary: '#6F6860',
    textMuted: '#999187',
    background: '#FAF6F0',
    backgroundPaper: '#FFFFFF',
    backgroundElement: '#F2ECE3',
    backgroundSelected: '#E7DFD3',
    border: '#E6DED2',
    borderStrong: '#D4C9BA',
    sage: '#4F775A',
    sageSoft: '#EAF2EC',
    amber: '#B97828',
    amberSoft: '#FCF3E3',
    danger: '#C2463B',
    dangerSoft: '#FCEAE8',
    shadow: '#1D1814',
  },
  dark: {
    text: '#F5EFE7',
    textSecondary: '#B7AEA3',
    textMuted: '#867E75',
    background: '#161412',
    backgroundPaper: '#201D1A',
    backgroundElement: '#2A2622',
    backgroundSelected: '#37322D',
    border: '#342F2A',
    borderStrong: '#4A433C',
    sage: '#82B590',
    sageSoft: '#1E2C22',
    amber: '#E4A857',
    amberSoft: '#302618',
    danger: '#E2746A',
    dangerSoft: '#351D1B',
    shadow: '#000000',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light;

export const Fonts = Platform.select({
  ios: {
    sans: 'System',
    serif: 'Georgia',
    rounded: 'ui-rounded',
    mono: 'Menlo',
  },
  android: {
    sans: 'sans-serif',
    serif: 'serif',
    rounded: 'sans-serif',
    mono: 'monospace',
  },
  default: {
    sans: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
    serif: 'Georgia, "Times New Roman", serif',
    rounded: 'system-ui, -apple-system, sans-serif',
    mono: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  },
});

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const Radius = {
  sm: 8,
  md: 14,
  lg: 20,
  pill: 999,
} as const;

export const MaxContentWidth = 680;

export function getPaperCardShadow(isDark: boolean): ViewStyle {
  return {
    shadowColor: '#23201D',
    shadowOpacity: isDark ? 0.24 : 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  };
}
