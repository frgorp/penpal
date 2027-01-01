export interface BeforeInstallPromptEventLike {
  prompt: () => Promise<void> | void;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform?: string }>;
  preventDefault?: () => void;
}

export type PromptInstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

export interface PwaEnvironmentInput {
  platformOs: string;
  userAgent?: string;
  maxTouchPoints?: number;
  displayModeStandalone?: boolean;
  navigatorStandalone?: boolean;
  hasDeferredPrompt?: boolean;
  isInstalled?: boolean;
}

export interface PwaInstallState {
  isWeb: boolean;
  isStandalone: boolean;
  isIosSafari: boolean;
  isAndroid: boolean;
  shouldShowCard: boolean;
  canPromptInstall: boolean;
}

export const PENPAL_INSTALL_PROMPT_EVENT = 'penpal:installprompt';

export function detectIsStandalone(input: {
  displayModeStandalone?: boolean;
  navigatorStandalone?: boolean;
}): boolean {
  return Boolean(input.displayModeStandalone || input.navigatorStandalone);
}

/**
 * Detects iOS / iPadOS Safari (excluding third-party iOS browsers such as Chrome,
 * Firefox, and Edge which use CriOS / FxiOS / EdgiOS tokens).
 */
export function detectIsIosSafari(userAgent: string, maxTouchPoints = 0): boolean {
  if (!userAgent) return false;
  const isIosDevice =
    /iPhone|iPad|iPod/i.test(userAgent) ||
    (/\bMacintosh\b/i.test(userAgent) && maxTouchPoints > 1);
  if (!isIosDevice) return false;
  if (/(CriOS|FxiOS|EdgiOS)/i.test(userAgent)) return false;
  return true;
}

export function detectIsAndroid(userAgent: string): boolean {
  return /Android/i.test(userAgent);
}

export function resolvePwaInstallState(input: PwaEnvironmentInput): PwaInstallState {
  const isWeb = input.platformOs === 'web';
  if (!isWeb) {
    return {
      isWeb: false,
      isStandalone: false,
      isIosSafari: false,
      isAndroid: false,
      shouldShowCard: false,
      canPromptInstall: false,
    };
  }

  const isStandalone = detectIsStandalone(input) || Boolean(input.isInstalled);
  const ua = input.userAgent ?? '';
  const isIosSafari = detectIsIosSafari(ua, input.maxTouchPoints ?? 0);
  const isAndroid = detectIsAndroid(ua);
  const shouldShowCard = !isStandalone;
  const canPromptInstall = shouldShowCard && Boolean(input.hasDeferredPrompt);

  return {
    isWeb: true,
    isStandalone,
    isIosSafari,
    isAndroid,
    shouldShowCard,
    canPromptInstall,
  };
}

export async function runDeferredInstallPrompt(
  deferred: BeforeInstallPromptEventLike | null | undefined,
): Promise<PromptInstallOutcome> {
  if (!deferred || typeof deferred.prompt !== 'function') {
    return 'unavailable';
  }
  try {
    await deferred.prompt();
    const choice = await deferred.userChoice;
    return choice?.outcome === 'accepted' ? 'accepted' : 'dismissed';
  } catch {
    return 'dismissed';
  }
}
