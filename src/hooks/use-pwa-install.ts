import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import {
  PENPAL_INSTALL_PROMPT_EVENT,
  resolvePwaInstallState,
  runDeferredInstallPrompt,
  type BeforeInstallPromptEventLike,
  type PromptInstallOutcome,
} from '@/utils/pwaInstall';

declare global {
  interface Window {
    __penpalInstallPrompt?: BeforeInstallPromptEventLike | null;
  }
}

interface NavigatorWithStandalone extends Navigator {
  standalone?: boolean;
}

export interface UsePwaInstallResult {
  shouldShowCard: boolean;
  canPromptInstall: boolean;
  isIosSafari: boolean;
  isAndroid: boolean;
  isStandalone: boolean;
  installing: boolean;
  promptInstall: () => Promise<PromptInstallOutcome>;
}

function readBrowserEnv() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    return {
      userAgent: '',
      maxTouchPoints: 0,
      displayModeStandalone: false,
      navigatorStandalone: false,
      deferredPrompt: null as BeforeInstallPromptEventLike | null,
    };
  }

  const nav = window.navigator as NavigatorWithStandalone | undefined;
  const displayModeStandalone =
    typeof window.matchMedia === 'function'
      ? window.matchMedia('(display-mode: standalone)').matches
      : false;
  const navigatorStandalone = Boolean(nav?.standalone === true);

  return {
    userAgent: nav?.userAgent ?? '',
    maxTouchPoints: nav?.maxTouchPoints ?? 0,
    displayModeStandalone,
    navigatorStandalone,
    deferredPrompt: window.__penpalInstallPrompt ?? null,
  };
}

export function usePwaInstall(): UsePwaInstallResult {
  const initial = useMemo(() => readBrowserEnv(), []);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEventLike | null>(
    initial.deferredPrompt,
  );
  const [displayModeStandalone, setDisplayModeStandalone] = useState<boolean>(
    initial.displayModeStandalone,
  );
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [installing, setInstalling] = useState<boolean>(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      return;
    }

    const syncDeferredPrompt = () => {
      setDeferredPrompt(window.__penpalInstallPrompt ?? null);
    };

    const handleBeforeInstallPrompt = (event: Event) => {
      const promptEvent = event as unknown as BeforeInstallPromptEventLike;
      if (typeof promptEvent?.preventDefault === 'function') {
        promptEvent.preventDefault();
      }
      if (typeof promptEvent?.prompt === 'function') {
        window.__penpalInstallPrompt = promptEvent;
        setDeferredPrompt(promptEvent);
      }
    };

    const handleAppInstalled = () => {
      window.__penpalInstallPrompt = null;
      setDeferredPrompt(null);
      setIsInstalled(true);
      setInstalling(false);
    };

    // Sync once on mount in case beforeinstallprompt fired between initial render and effect.
    syncDeferredPrompt();

    window.addEventListener(PENPAL_INSTALL_PROMPT_EVENT, syncDeferredPrompt);
    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    const mediaQuery =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    const handleDisplayModeChange = (event: MediaQueryListEvent) => {
      setDisplayModeStandalone(event.matches);
    };

    if (mediaQuery) {
      setDisplayModeStandalone(mediaQuery.matches);
      if (typeof mediaQuery.addEventListener === 'function') {
        mediaQuery.addEventListener('change', handleDisplayModeChange);
      } else if (typeof mediaQuery.addListener === 'function') {
        mediaQuery.addListener(handleDisplayModeChange);
      }
    }

    return () => {
      window.removeEventListener(PENPAL_INSTALL_PROMPT_EVENT, syncDeferredPrompt);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      if (mediaQuery) {
        if (typeof mediaQuery.removeEventListener === 'function') {
          mediaQuery.removeEventListener('change', handleDisplayModeChange);
        } else if (typeof mediaQuery.removeListener === 'function') {
          mediaQuery.removeListener(handleDisplayModeChange);
        }
      }
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<PromptInstallOutcome> => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') {
      return 'unavailable';
    }
    const activePrompt = deferredPrompt ?? window.__penpalInstallPrompt ?? null;
    if (!activePrompt || installing) {
      return 'unavailable';
    }

    setInstalling(true);
    try {
      const outcome = await runDeferredInstallPrompt(activePrompt);
      window.__penpalInstallPrompt = null;
      setDeferredPrompt(null);
      if (outcome === 'accepted') {
        setIsInstalled(true);
      }
      return outcome;
    } finally {
      setInstalling(false);
    }
  }, [deferredPrompt, installing]);

  const state = useMemo(
    () =>
      resolvePwaInstallState({
        platformOs: Platform.OS,
        userAgent: initial.userAgent,
        maxTouchPoints: initial.maxTouchPoints,
        displayModeStandalone,
        navigatorStandalone: initial.navigatorStandalone,
        hasDeferredPrompt: Boolean(deferredPrompt),
        isInstalled,
      }),
    [
      deferredPrompt,
      displayModeStandalone,
      initial.maxTouchPoints,
      initial.navigatorStandalone,
      initial.userAgent,
      isInstalled,
    ],
  );

  return {
    shouldShowCard: state.shouldShowCard,
    canPromptInstall: state.canPromptInstall,
    isIosSafari: state.isIosSafari,
    isAndroid: state.isAndroid,
    isStandalone: state.isStandalone,
    installing,
    promptInstall,
  };
}
