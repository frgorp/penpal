import { NativeModules, Platform } from 'react-native';

import { inferNativeLanguageFromLocales } from '@/languages/nativeLanguages';
import type { NativeLanguageCode } from '@/types/penpal';

/**
 * Collects the device's ordered system locale tags across Android, iOS, and Web
 * without requiring an extra native Expo module.
 */
export function getSystemLocaleCandidates(): string[] {
  const candidates: string[] = [];

  try {
    if (Platform.OS === 'android') {
      const androidLocale = (
        NativeModules.I18nManager as { localeIdentifier?: unknown } | undefined
      )?.localeIdentifier;
      if (typeof androidLocale === 'string' && androidLocale.trim().length > 0) {
        candidates.push(androidLocale.trim());
      }
    } else if (Platform.OS === 'ios') {
      const iosSettings = (
        NativeModules.SettingsManager as
          | { settings?: { AppleLanguages?: unknown; AppleLocale?: unknown } }
          | undefined
      )?.settings;
      if (Array.isArray(iosSettings?.AppleLanguages)) {
        for (const lang of iosSettings.AppleLanguages) {
          if (typeof lang === 'string' && lang.trim().length > 0) {
            candidates.push(lang.trim());
          }
        }
      }
      if (typeof iosSettings?.AppleLocale === 'string' && iosSettings.AppleLocale.trim()) {
        candidates.push(iosSettings.AppleLocale.trim());
      }
    } else if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
      if (Array.isArray(navigator.languages)) {
        for (const lang of navigator.languages) {
          if (typeof lang === 'string' && lang.trim().length > 0) {
            candidates.push(lang.trim());
          }
        }
      }
      if (typeof navigator.language === 'string' && navigator.language.trim().length > 0) {
        candidates.push(navigator.language.trim());
      }
    }
  } catch {
    // Fall through to Intl detection below.
  }

  try {
    const intlLocale = Intl.DateTimeFormat().resolvedOptions().locale;
    if (typeof intlLocale === 'string' && intlLocale.trim().length > 0) {
      candidates.push(intlLocale.trim());
    }
  } catch {
    // Ignore environments without Intl locale resolution.
  }

  return candidates;
}

/**
 * Infers the initial UI & explanation language from the device's system language
 * on first app launch, falling back to 'en' if unsupported.
 */
export function detectSystemNativeLanguage(): NativeLanguageCode {
  return inferNativeLanguageFromLocales(getSystemLocaleCandidates());
}
