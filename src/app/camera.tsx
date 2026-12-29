import { Ionicons } from '@expo/vector-icons';
import {
  CameraType,
  CameraView,
  useCameraPermissions,
} from 'expo-camera';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useIsFocused, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  LayoutChangeEvent,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CameraWordOverlay } from '@/components/CameraWordOverlay';
import { SampleSignCanvas } from '@/components/SampleSignCanvas';
import { WordInspectorCard } from '@/components/WordInspectorCard';
import { CAMERA_SAMPLE_SIGNS } from '@/constants/cameraSamples';
import { getVisibleLanguages, PENPALS, supportsRubyReadings } from '@/constants/penpals';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { usePenpal } from '@/context/PenpalContext';
import { useTheme } from '@/hooks/use-theme';
import { translateCameraImageWithGemini } from '@/services/cameraTranslation';
import { stopAllAudioPlayback } from '@/services/speech';
import type {
  CameraDetectedBlock,
  CameraDetectedWord,
  CameraTranslationResult,
  LanguageCode,
} from '@/types/penpal';

const LIVE_SCAN_INITIAL_DELAY_MS = 900;
const LIVE_SCAN_INTERVAL_MS = 3500;
const LIVE_SCAN_ERROR_BACKOFF_MS = 6000;

type LensViewMode = 'live' | 'captured' | 'sample';

interface CapturedPhotoState {
  uri: string;
  base64: string;
  mimeType: string;
  width?: number;
  height?: number;
}

function getFirstWord(result: CameraTranslationResult | null): CameraDetectedWord | null {
  if (!result) return null;
  if (result.words.length > 0) return result.words[0];
  for (const block of result.blocks) {
    if (block.words.length > 0) return block.words[0];
  }
  return null;
}

function findWordById(
  result: CameraTranslationResult | null,
  wordId: string | null,
): CameraDetectedWord | null {
  if (!result || !wordId) return null;
  const fromFlat = result.words.find((w) => w.id === wordId);
  if (fromFlat) return fromFlat;
  for (const block of result.blocks) {
    const found = block.words.find((w) => w.id === wordId);
    if (found) return found;
  }
  return null;
}

function extractBase64FromUri(uri: string): string {
  const trimmed = uri.trim();
  if (trimmed.startsWith('data:')) {
    const commaIdx = trimmed.indexOf(',');
    if (commaIdx !== -1) {
      return trimmed.slice(commaIdx + 1).trim();
    }
  }
  return '';
}

function clampAspectRatio(width?: number, height?: number): number {
  if (!width || !height || width <= 0 || height <= 0) {
    return 0.75;
  }
  return Math.max(0.62, Math.min(1.45, width / height));
}

export default function CameraLensScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const { colors, isDark } = useTheme();
  const {
    settings,
    activeLanguage,
    setActiveLanguage,
    updateSettings,
  } = usePenpal();

  const [permission, requestPermission] = useCameraPermissions();

  const [viewMode, setViewMode] = useState<LensViewMode>('live');
  const [facing, setFacing] = useState<CameraType>('back');
  const [torchEnabled, setTorchEnabled] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraAvailable, setCameraAvailable] = useState(Platform.OS !== 'web');
  const [cameraMountError, setCameraMountError] = useState<string | null>(null);

  const [liveResult, setLiveResult] = useState<CameraTranslationResult | null>(null);
  const [liveScanning, setLiveScanning] = useState(false);
  const [lastLiveFrame, setLastLiveFrame] = useState<CapturedPhotoState | null>(null);
  const [liveFrameSize, setLiveFrameSize] = useState({ width: 0, height: 0 });

  const [capturedPhoto, setCapturedPhoto] = useState<CapturedPhotoState | null>(null);
  const [capturedResult, setCapturedResult] = useState<CameraTranslationResult | null>(null);
  const [isAnalyzingCapture, setIsAnalyzingCapture] = useState(false);

  const [sampleIndex, setSampleIndex] = useState(0);
  const [frozenFrameSize, setFrozenFrameSize] = useState({ width: 0, height: 0 });

  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const cameraRef = useRef<CameraView | null>(null);
  const isMountedRef = useRef(true);
  const liveAbortRef = useRef<AbortController | null>(null);
  const captureAbortRef = useRef<AbortController | null>(null);
  const liveBusyRef = useRef(false);
  const activeShutterPromiseRef = useRef<Promise<unknown> | null>(null);
  const viewModeRef = useRef<LensViewMode>(viewMode);
  const activeLanguageRef = useRef<LanguageCode>(activeLanguage);

  viewModeRef.current = viewMode;
  activeLanguageRef.current = activeLanguage;

  const penpal = PENPALS[activeLanguage];
  const visibleLanguages = getVisibleLanguages(settings.unlockBonusLanguages);
  const isCompactSwitcher = visibleLanguages.length >= 5;
  const hasApiKey = settings.geminiApiKey.trim().length > 0;
  const languageSamples = CAMERA_SAMPLE_SIGNS[activeLanguage];
  const currentSample = languageSamples[sampleIndex % languageSamples.length] ?? languageSamples[0];

  const shouldMountCamera =
    isFocused &&
    viewMode === 'live' &&
    Boolean(permission?.granted) &&
    cameraAvailable &&
    !cameraMountError;

  // Track unmount cleanly.
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      liveAbortRef.current?.abort();
      captureAbortRef.current?.abort();
      void stopAllAudioPlayback();
    };
  }, []);

  // Check web camera availability safely without throwing.
  useEffect(() => {
    if (Platform.OS !== 'web') {
      setCameraAvailable(true);
      return;
    }

    let active = true;
    CameraView.isAvailableAsync()
      .then((available) => {
        if (active) {
          setCameraAvailable(Boolean(available));
        }
      })
      .catch(() => {
        if (active) {
          setCameraAvailable(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // Reset readiness whenever CameraView unmounts, and stop audio / scans on blur.
  useEffect(() => {
    if (!shouldMountCamera) {
      setCameraReady(false);
      liveAbortRef.current?.abort();
      setLiveScanning(false);
    }
  }, [shouldMountCamera]);

  useEffect(() => {
    if (!isFocused) {
      liveAbortRef.current?.abort();
      setLiveScanning(false);
      void stopAllAudioPlayback();
    }
  }, [isFocused]);

  const analyzeCapturedImage = useCallback(
    async (
      photo: CapturedPhotoState,
      targetLanguage: LanguageCode,
      preferredWordText?: string,
    ) => {
      captureAbortRef.current?.abort();
      setErrorBanner(null);

      if (!settings.geminiApiKey.trim()) {
        setIsAnalyzingCapture(false);
        return;
      }

      const controller = new AbortController();
      captureAbortRef.current = controller;
      setIsAnalyzingCapture(true);

      try {
        const result = await translateCameraImageWithGemini({
          apiKey: settings.geminiApiKey,
          model: settings.chatModel,
          imageBase64: photo.base64,
          mimeType: photo.mimeType,
          preferredLanguage: targetLanguage,
          mode: 'capture',
          signal: controller.signal,
        });

        if (
          !isMountedRef.current ||
          controller.signal.aborted ||
          viewModeRef.current !== 'captured'
        ) {
          return;
        }

        setCapturedResult(result);
        const preferred = preferredWordText
          ? result.words.find(
              (w) => w.text.trim().toLowerCase() === preferredWordText.trim().toLowerCase(),
            )
          : undefined;
        const first = preferred ?? getFirstWord(result);
        setSelectedWordId(first?.id ?? null);
      } catch (err) {
        if (controller.signal.aborted || !isMountedRef.current) {
          return;
        }
        const message =
          err instanceof Error
            ? err.message
            : 'Could not read text from this photo right now.';
        setErrorBanner(message);
      } finally {
        if (isMountedRef.current && captureAbortRef.current === controller) {
          setIsAnalyzingCapture(false);
        }
      }
    },
    [settings.chatModel, settings.geminiApiKey],
  );

  // Serialized Live Scan loop: captures a lightweight frame ~3.5s after the previous scan finishes.
  useEffect(() => {
    if (
      !isFocused ||
      viewMode !== 'live' ||
      !shouldMountCamera ||
      !cameraReady ||
      !settings.cameraLiveScanEnabled ||
      !hasApiKey ||
      isAnalyzingCapture
    ) {
      return;
    }

    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const scheduleNext = (delayMs: number) => {
      if (cancelled || !isMountedRef.current) return;
      timerId = setTimeout(() => {
        void runSingleLiveScan();
      }, delayMs);
    };

    const runSingleLiveScan = async () => {
      if (
        cancelled ||
        !isMountedRef.current ||
        viewModeRef.current !== 'live' ||
        !cameraRef.current ||
        liveBusyRef.current
      ) {
        return;
      }

      liveBusyRef.current = true;
      setLiveScanning(true);
      const controller = new AbortController();
      liveAbortRef.current = controller;

      let nextDelay = LIVE_SCAN_INTERVAL_MS;

      try {
        const shutterPromise = cameraRef.current.takePictureAsync({
          base64: true,
          quality: 0.45,
          shutterSound: false,
        });
        activeShutterPromiseRef.current = shutterPromise;
        const picture = await shutterPromise;
        if (activeShutterPromiseRef.current === shutterPromise) {
          activeShutterPromiseRef.current = null;
        }

        if (
          cancelled ||
          controller.signal.aborted ||
          !isMountedRef.current ||
          viewModeRef.current !== 'live' ||
          !picture
        ) {
          return;
        }

        const rawBase64 = picture.base64 || extractBase64FromUri(picture.uri);
        if (!rawBase64) {
          return;
        }

        const displayUri =
          picture.uri || `data:image/jpeg;base64,${rawBase64}`;

        const result = await translateCameraImageWithGemini({
          apiKey: settings.geminiApiKey,
          model: settings.chatModel,
          imageBase64: rawBase64,
          mimeType: 'image/jpeg',
          preferredLanguage: activeLanguage,
          mode: 'live',
          signal: controller.signal,
        });

        if (
          cancelled ||
          controller.signal.aborted ||
          !isMountedRef.current ||
          viewModeRef.current !== 'live' ||
          activeLanguageRef.current !== activeLanguage
        ) {
          return;
        }

        setLiveResult(result);
        setLastLiveFrame({
          uri: displayUri,
          base64: rawBase64,
          mimeType: 'image/jpeg',
          width: picture.width,
          height: picture.height,
        });
        setErrorBanner(null);
      } catch (err) {
        if (!cancelled && !controller.signal.aborted && isMountedRef.current) {
          const message = err instanceof Error ? err.message : '';
          if (message && (message.includes('API key') || message.includes('rate limit'))) {
            setErrorBanner(message);
          }
          nextDelay = LIVE_SCAN_ERROR_BACKOFF_MS;
        }
      } finally {
        liveBusyRef.current = false;
        if (isMountedRef.current) {
          setLiveScanning(false);
        }
        if (!cancelled && isMountedRef.current && viewModeRef.current === 'live') {
          scheduleNext(nextDelay);
        }
      }
    };

    scheduleNext(LIVE_SCAN_INITIAL_DELAY_MS);

    return () => {
      cancelled = true;
      if (timerId) {
        clearTimeout(timerId);
      }
      liveAbortRef.current?.abort();
      liveBusyRef.current = false;
      setLiveScanning(false);
    };
  }, [
    activeLanguage,
    cameraReady,
    hasApiKey,
    isAnalyzingCapture,
    isFocused,
    settings.cameraLiveScanEnabled,
    settings.chatModel,
    settings.geminiApiKey,
    shouldMountCamera,
    viewMode,
  ]);

  const handleSelectLanguage = (nextLang: LanguageCode) => {
    if (nextLang === activeLanguage) return;
    void stopAllAudioPlayback();
    liveAbortRef.current?.abort();
    setErrorBanner(null);
    setLiveResult(null);
    setActiveLanguage(nextLang);

    if (viewMode === 'sample') {
      setSampleIndex(0);
      const nextSample = CAMERA_SAMPLE_SIGNS[nextLang][0];
      setSelectedWordId(getFirstWord(nextSample?.result ?? null)?.id ?? null);
    } else if (viewMode === 'captured' && capturedPhoto && hasApiKey) {
      setCapturedResult(null);
      setSelectedWordId(null);
      void analyzeCapturedImage(capturedPhoto, nextLang);
    }
  };

  const handleOpenSample = (index = 0) => {
    void stopAllAudioPlayback();
    liveAbortRef.current?.abort();
    captureAbortRef.current?.abort();
    setIsAnalyzingCapture(false);
    setErrorBanner(null);

    const safeIdx = index % languageSamples.length;
    const chosen = languageSamples[safeIdx];
    setSampleIndex(safeIdx);
    setViewMode('sample');
    setSelectedWordId(getFirstWord(chosen?.result ?? null)?.id ?? null);
  };

  const handleNextSample = () => {
    const nextIdx = (sampleIndex + 1) % languageSamples.length;
    handleOpenSample(nextIdx);
  };

  const handleReturnToCamera = () => {
    void stopAllAudioPlayback();
    captureAbortRef.current?.abort();
    setIsAnalyzingCapture(false);
    setErrorBanner(null);
    setViewMode('live');
  };

  const handleCapturePhoto = async () => {
    if (!shouldMountCamera) {
      if (cameraAvailable && !cameraMountError && !permission?.granted) {
        await handleRequestCameraPermission();
      }
      return;
    }

    if (!cameraReady || !cameraRef.current || isAnalyzingCapture) return;

    liveAbortRef.current?.abort();
    setLiveScanning(false);
    setErrorBanner(null);

    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }

    try {
      // Wait for any in-flight lightweight live shutter grab to settle before taking high-res photo.
      if (activeShutterPromiseRef.current) {
        await activeShutterPromiseRef.current.catch(() => {});
      }

      const shutterPromise = cameraRef.current.takePictureAsync({
        base64: true,
        quality: 0.72,
      });
      activeShutterPromiseRef.current = shutterPromise;
      const picture = await shutterPromise;
      if (activeShutterPromiseRef.current === shutterPromise) {
        activeShutterPromiseRef.current = null;
      }

      if (!picture || !isMountedRef.current) return;

      const rawBase64 = picture.base64 || extractBase64FromUri(picture.uri);
      const displayUri =
        picture.uri || (rawBase64 ? `data:image/jpeg;base64,${rawBase64}` : '');

      if (!displayUri) {
        setErrorBanner('Could not capture photo data from the camera. Please try again.');
        return;
      }

      const photo: CapturedPhotoState = {
        uri: displayUri,
        base64: rawBase64,
        mimeType: 'image/jpeg',
        width: picture.width,
        height: picture.height,
      };

      setCapturedPhoto(photo);
      setCapturedResult(null);
      setSelectedWordId(null);
      setViewMode('captured');

      if (rawBase64 && hasApiKey) {
        await analyzeCapturedImage(photo, activeLanguage);
      }
    } catch (err) {
      if (!isMountedRef.current) return;
      const message =
        err instanceof Error ? err.message : 'Could not capture a photo right now.';
      setErrorBanner(message);
    }
  };

  const handleFreezeFromLive = (block?: CameraDetectedBlock) => {
    liveAbortRef.current?.abort();
    setLiveScanning(false);
    setErrorBanner(null);

    if (Platform.OS !== 'web') {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }

    if (lastLiveFrame) {
      const preferredWord = block?.words[0];
      setCapturedPhoto(lastLiveFrame);
      setCapturedResult(liveResult);
      setSelectedWordId(preferredWord?.id ?? getFirstWord(liveResult)?.id ?? null);
      setViewMode('captured');

      if (hasApiKey && lastLiveFrame.base64) {
        void analyzeCapturedImage(lastLiveFrame, activeLanguage, preferredWord?.text);
      }
      return;
    }

    void handleCapturePhoto();
  };

  const handlePickPhoto = async () => {
    void stopAllAudioPlayback();
    liveAbortRef.current?.abort();
    setLiveScanning(false);
    setErrorBanner(null);

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        base64: true,
        quality: 0.75,
      });

      if (result.canceled || !result.assets?.length) {
        return;
      }

      const asset = result.assets[0];
      const mimeType = asset.mimeType || 'image/jpeg';
      const rawBase64 = asset.base64 || extractBase64FromUri(asset.uri);
      const displayUri =
        asset.uri || (rawBase64 ? `data:${mimeType};base64,${rawBase64}` : '');

      if (!displayUri) {
        setErrorBanner('Could not open that photo. Try choosing another image.');
        return;
      }

      const photo: CapturedPhotoState = {
        uri: displayUri,
        base64: rawBase64,
        mimeType,
        width: asset.width,
        height: asset.height,
      };

      setCapturedPhoto(photo);
      setCapturedResult(null);
      setSelectedWordId(null);
      setViewMode('captured');

      if (!rawBase64) {
        setErrorBanner('Could not read image data from that photo. Please try a JPEG or PNG image.');
        return;
      }

      if (hasApiKey) {
        await analyzeCapturedImage(photo, activeLanguage);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Could not open your photo library.';
      setErrorBanner(message);
    }
  };

  const handleRequestCameraPermission = async () => {
    setErrorBanner(null);
    if (permission && !permission.granted && !permission.canAskAgain && Platform.OS !== 'web') {
      await Linking.openSettings().catch(() => {});
      return;
    }
    const response = await requestPermission();
    if (!response.granted) {
      setErrorBanner(
        'Camera access is off. You can enable it anytime in Settings, pick a photo, or explore sample signs below.',
      );
    }
  };

  const handleLiveLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setLiveFrameSize({ width, height });
    }
  };

  const handleFrozenLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0) {
      setFrozenFrameSize((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height },
      );
    }
  };

  const activeResult: CameraTranslationResult | null =
    viewMode === 'sample'
      ? currentSample.result
      : viewMode === 'captured'
        ? capturedResult
        : liveResult;

  const selectedWord = useMemo(
    () => findWordById(activeResult, selectedWordId) ?? getFirstWord(activeResult),
    [activeResult, selectedWordId],
  );

  const supportsRuby = supportsRubyReadings(activeLanguage);

  const subHeaderTitle =
    viewMode === 'sample'
      ? currentSample.title
      : viewMode === 'captured'
        ? 'Frozen photo · tap a word'
        : `Camera Lens · ${penpal.city}`;

  const capturedAspectRatio = clampAspectRatio(capturedPhoto?.width, capturedPhoto?.height);

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.pageShell}>
        {/* Top Penpal Switcher (matches Talk screen proportions for 390px) */}
        <View
          style={[
            styles.header,
            {
              borderBottomColor: colors.border,
              backgroundColor: colors.background,
            },
          ]}>
          <View
            style={[
              styles.languageSwitcher,
              { backgroundColor: colors.backgroundElement },
            ]}>
            {visibleLanguages.map((lang) => {
              const profile = PENPALS[lang];
              const selected = lang === activeLanguage;
              return (
                <Pressable
                  key={lang}
                  onPress={() => handleSelectLanguage(lang)}
                  style={[
                    styles.languageTab,
                    isCompactSwitcher && styles.languageTabCompact,
                    selected && {
                      backgroundColor: colors.backgroundPaper,
                      shadowColor: colors.shadow,
                      shadowOpacity: 0.08,
                      shadowRadius: 4,
                      shadowOffset: { width: 0, height: 1 },
                      elevation: 2,
                    },
                  ]}>
                  <View
                    style={[
                      styles.languageTabTop,
                      isCompactSwitcher && styles.languageTabTopCompact,
                    ]}>
                    <View
                      style={[
                        styles.langDot,
                        isCompactSwitcher && styles.langDotCompact,
                        { backgroundColor: profile.accent, opacity: selected ? 1 : 0.45 },
                      ]}
                    />
                    <Text
                      style={[
                        styles.languageTabText,
                        isCompactSwitcher && styles.languageTabTextCompact,
                        { color: selected ? colors.text : colors.textSecondary },
                      ]}
                      numberOfLines={1}>
                      {profile.name}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.languageTabSubtext,
                      isCompactSwitcher && styles.languageTabSubtextCompact,
                      { color: selected ? profile.accent : colors.textMuted },
                    ]}
                    numberOfLines={1}>
                    {profile.nativeLanguageLabel}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Sub-header with Lens title & Ruby toggle */}
        <View style={styles.subHeader}>
          <Text style={[styles.subTitle, { color: colors.text }]} numberOfLines={1}>
            {subHeaderTitle}
          </Text>

          <View style={styles.headerActions}>
            {supportsRuby ? (
              <Pressable
                onPress={() => updateSettings({ showFurigana: !settings.showFurigana })}
                style={[
                  styles.iconPill,
                  {
                    backgroundColor: settings.showFurigana
                      ? isDark
                        ? penpal.accentSoftDark
                        : penpal.accentSoft
                      : colors.backgroundElement,
                  },
                ]}
                accessibilityLabel={
                  activeLanguage === 'ja'
                    ? 'Toggle Japanese Furigana'
                    : 'Toggle Chinese Pinyin'
                }>
                <Text
                  style={[
                    styles.furiganaPillText,
                    {
                      color: settings.showFurigana ? penpal.accent : colors.textSecondary,
                    },
                  ]}>
                  {activeLanguage === 'ja' ? 'ふり' : '拼音'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {errorBanner ? (
          <View
            style={[
              styles.errorBanner,
              {
                backgroundColor: colors.dangerSoft,
                borderColor: `${colors.danger}45`,
              },
            ]}>
            <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
            <Text style={[styles.errorBannerText, { color: colors.danger }]}>
              {errorBanner}
            </Text>
            <Pressable onPress={() => setErrorBanner(null)} hitSlop={8}>
              <Ionicons name="close" size={18} color={colors.danger} />
            </Pressable>
          </View>
        ) : null}

        {viewMode === 'live' ? (
          <ScrollView
            key="lens-live"
            style={styles.flex}
            contentContainerStyle={styles.liveScrollContent}
            showsVerticalScrollIndicator={false}>
            {/* Live Viewfinder Frame */}
            <View
              onLayout={handleLiveLayout}
              style={[
                styles.viewfinderFrame,
                shouldMountCamera && styles.viewfinderFrameLive,
                {
                  backgroundColor: shouldMountCamera ? '#141210' : colors.backgroundPaper,
                  borderColor: colors.border,
                },
              ]}>
              {shouldMountCamera ? (
                <>
                  <CameraView
                    ref={cameraRef}
                    style={StyleSheet.absoluteFill}
                    facing={facing}
                    enableTorch={facing === 'back' && torchEnabled}
                    animateShutter={false}
                    onCameraReady={() => setCameraReady(true)}
                    onMountError={(event) => {
                      setCameraReady(false);
                      setCameraMountError(
                        event.message || 'Camera preview is unavailable on this device.',
                      );
                    }}
                  />

                  {/* Live floating translation overlay */}
                  <CameraWordOverlay
                    mode="live"
                    result={liveResult}
                    language={activeLanguage}
                    frameWidth={liveFrameSize.width}
                    frameHeight={liveFrameSize.height}
                    imageWidth={lastLiveFrame?.width}
                    imageHeight={lastLiveFrame?.height}
                    resizeMode="cover"
                    onPressLiveBlock={(block) => handleFreezeFromLive(block)}
                  />

                  {/* Floating Top Bar inside Viewfinder */}
                  <View style={styles.viewfinderTopBar}>
                    <Pressable
                      onPress={() =>
                        updateSettings({
                          cameraLiveScanEnabled: !settings.cameraLiveScanEnabled,
                        })
                      }
                      accessibilityRole="button"
                      accessibilityLabel="Toggle live scan"
                      style={[
                        styles.liveTogglePill,
                        {
                          backgroundColor: settings.cameraLiveScanEnabled
                            ? 'rgba(24, 21, 18, 0.78)'
                            : 'rgba(24, 21, 18, 0.56)',
                          borderColor: settings.cameraLiveScanEnabled
                            ? `${penpal.accent}CC`
                            : 'rgba(255, 255, 255, 0.25)',
                        },
                      ]}>
                      {liveScanning ? (
                        <ActivityIndicator size="small" color={penpal.accent} />
                      ) : (
                        <View
                          style={[
                            styles.liveStatusDot,
                            {
                              backgroundColor:
                                settings.cameraLiveScanEnabled && hasApiKey
                                  ? penpal.accent
                                  : 'rgba(255,255,255,0.45)',
                            },
                          ]}
                        />
                      )}
                      <Text style={styles.liveToggleText}>
                        {settings.cameraLiveScanEnabled
                          ? hasApiKey
                            ? liveScanning
                              ? 'Scanning...'
                              : 'Live Scan'
                            : 'Live · Add key'
                          : 'Live Off'}
                      </Text>
                    </Pressable>

                    <View style={styles.viewfinderTopRight}>
                      {Platform.OS !== 'web' && facing === 'back' ? (
                        <Pressable
                          onPress={() => setTorchEnabled((v) => !v)}
                          accessibilityRole="button"
                          accessibilityLabel={torchEnabled ? 'Turn torch off' : 'Turn torch on'}
                          style={[
                            styles.viewfinderIconBtn,
                            torchEnabled && { backgroundColor: penpal.accent },
                          ]}>
                          <Ionicons
                            name={torchEnabled ? 'flash' : 'flash-off-outline'}
                            size={18}
                            color="#FFFFFF"
                          />
                        </Pressable>
                      ) : null}

                      <Pressable
                        onPress={() => {
                          setFacing((prev) => {
                            const next = prev === 'back' ? 'front' : 'back';
                            if (next === 'front') setTorchEnabled(false);
                            return next;
                          });
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Flip camera"
                        style={styles.viewfinderIconBtn}>
                        <Ionicons name="camera-reverse-outline" size={19} color="#FFFFFF" />
                      </Pressable>
                    </View>
                  </View>

                  {/* Translucent Bottom Live-Caption Bar */}
                  <View style={styles.liveCaptionBarWrap}>
                    {!hasApiKey ? (
                      <View style={styles.liveCaptionCard}>
                        <View style={styles.liveCaptionCopy}>
                          <Text style={styles.liveCaptionSummary}>
                            Add a Gemini key for instant translations
                          </Text>
                          <Text style={styles.liveCaptionText}>
                            Or tap Samples below to try interactive signs offline.
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => router.push('/settings')}
                          style={[styles.liveCaptionCta, { backgroundColor: penpal.accent }]}>
                          <Text style={styles.liveCaptionCtaText}>Settings</Text>
                        </Pressable>
                      </View>
                    ) : liveResult && liveResult.fullTranslation ? (
                      <View style={styles.liveCaptionCard}>
                        <View style={styles.liveCaptionCopy}>
                          <Text style={styles.liveCaptionSummary} numberOfLines={1}>
                            {liveResult.sceneSummary}
                          </Text>
                          <Text style={styles.liveCaptionText} numberOfLines={3}>
                            {liveResult.fullTranslation}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() => handleFreezeFromLive()}
                          style={[styles.liveCaptionCta, { backgroundColor: penpal.accent }]}>
                          <Ionicons name="hand-left-outline" size={14} color="#FFFFFF" />
                          <Text style={styles.liveCaptionCtaText}>Freeze & pick words</Text>
                        </Pressable>
                      </View>
                    ) : (
                      <View style={styles.liveHintPill}>
                        <Text style={styles.liveHintText} numberOfLines={2}>
                          {liveScanning
                            ? `Looking for ${penpal.languageLabel} signs & menus...`
                            : liveResult?.sceneSummary ||
                              'Point at a sign, menu, or book — tap Capture to pick any word.'}
                        </Text>
                      </View>
                    )}
                  </View>
                </>
              ) : (
                /* Warm Stationery Fallback Card when camera is unavailable or permission not granted */
                <View style={styles.fallbackCard}>
                  <View
                    style={[
                      styles.fallbackEmblem,
                      {
                        backgroundColor: isDark ? penpal.accentSoftDark : penpal.accentSoft,
                      },
                    ]}>
                    <Ionicons name="scan-outline" size={28} color={penpal.accent} />
                  </View>

                  <Text style={[styles.fallbackTitle, { color: colors.text }]}>
                    {cameraMountError || !cameraAvailable
                      ? 'Explore signs & photos with Lens'
                      : 'Point, translate & tap any word'}
                  </Text>

                  <Text style={[styles.fallbackCopy, { color: colors.textSecondary }]}>
                    {cameraMountError
                      ? 'Live camera preview isn’t available on this device. Choose any photo from your library or try an interactive sample sign below.'
                      : !cameraAvailable
                        ? 'No onboard camera was detected in this browser. Pick a photo to translate or tap a sample sign to explore offline.'
                        : `Allow camera access to translate ${penpal.languageLabel} menus, street signs, and book pages live — or try an interactive sample sign right away.`}
                  </Text>

                  <View style={styles.fallbackButtonsRow}>
                    {cameraAvailable && !cameraMountError && !permission?.granted ? (
                      <Pressable
                        onPress={() => void handleRequestCameraPermission()}
                        style={[styles.primaryPillBtn, { backgroundColor: penpal.accent }]}>
                        <Ionicons name="camera-outline" size={16} color="#FFFFFF" />
                        <Text style={styles.primaryPillBtnText}>
                          {permission && !permission.canAskAgain && Platform.OS !== 'web'
                            ? 'Open Settings'
                            : 'Enable Camera'}
                        </Text>
                      </Pressable>
                    ) : null}

                    <Pressable
                      onPress={() => void handlePickPhoto()}
                      style={[
                        styles.secondaryPillBtn,
                        {
                          backgroundColor: colors.backgroundElement,
                          borderColor: colors.border,
                        },
                      ]}>
                      <Ionicons name="images-outline" size={16} color={colors.text} />
                      <Text style={[styles.secondaryPillBtnText, { color: colors.text }]}>
                        Choose a Photo
                      </Text>
                    </Pressable>
                  </View>

                  {/* Interactive Sample Sign Previews for active language */}
                  <View style={[styles.samplePreviewSection, { borderTopColor: colors.border }]}>
                    <Text style={[styles.samplePreviewHeading, { color: colors.textMuted }]}>
                      Try a sample {penpal.languageLabel} sign (offline)
                    </Text>
                    <View style={styles.samplePreviewList}>
                      {languageSamples.map((sample, idx) => (
                        <Pressable
                          key={sample.id}
                          onPress={() => handleOpenSample(idx)}
                          style={({ pressed }) => [
                            styles.samplePreviewItem,
                            {
                              backgroundColor: colors.backgroundElement,
                              borderColor: pressed ? penpal.accent : colors.border,
                            },
                          ]}>
                          <View
                            style={[
                              styles.sampleColorSwatch,
                              {
                                backgroundColor: sample.palette.background,
                                borderColor: sample.palette.border,
                              },
                            ]}>
                            <Text
                              style={[
                                styles.sampleSwatchTag,
                                { color: sample.palette.ink },
                              ]}
                              numberOfLines={1}>
                              {penpal.monogram}
                            </Text>
                          </View>
                          <View style={styles.samplePreviewCopy}>
                            <Text
                              style={[styles.samplePreviewTitle, { color: colors.text }]}
                              numberOfLines={1}>
                              {sample.title}
                            </Text>
                            <Text
                              style={[
                                styles.samplePreviewSub,
                                { color: colors.textSecondary },
                              ]}
                              numberOfLines={1}>
                              {sample.subtitle}
                            </Text>
                          </View>
                          <Ionicons
                            name="chevron-forward"
                            size={16}
                            color={colors.textMuted}
                          />
                        </Pressable>
                      ))}
                    </View>
                  </View>
                </View>
              )}
            </View>

            {/* Shutter Dock below Viewfinder */}
            <View
              style={[
                styles.shutterDock,
                {
                  backgroundColor: colors.backgroundPaper,
                  borderColor: colors.border,
                },
              ]}>
              <Pressable
                onPress={() => void handlePickPhoto()}
                accessibilityRole="button"
                accessibilityLabel="Choose photo from library"
                style={({ pressed }) => [
                  styles.dockSideBtn,
                  { opacity: pressed ? 0.72 : 1 },
                ]}>
                <View
                  style={[
                    styles.dockSideIconCircle,
                    { backgroundColor: colors.backgroundElement },
                  ]}>
                  <Ionicons name="images-outline" size={20} color={colors.text} />
                </View>
                <Text style={[styles.dockSideLabel, { color: colors.textSecondary }]}>
                  Photo
                </Text>
              </Pressable>

              <View style={styles.shutterCenterWrap}>
                <Pressable
                  onPress={() => void handleCapturePhoto()}
                  disabled={
                    (shouldMountCamera && !cameraReady) ||
                    isAnalyzingCapture ||
                    (!shouldMountCamera && (!cameraAvailable || Boolean(cameraMountError)))
                  }
                  accessibilityRole="button"
                  accessibilityLabel="Capture photo to select words"
                  style={({ pressed }) => [
                    styles.shutterOuterRing,
                    {
                      borderColor: shouldMountCamera ? penpal.accent : colors.borderStrong,
                      opacity:
                        (shouldMountCamera && !cameraReady) ||
                        (!shouldMountCamera && (!cameraAvailable || Boolean(cameraMountError)))
                          ? 0.45
                          : pressed
                            ? 0.88
                            : 1,
                      transform: [{ scale: pressed ? 0.95 : 1 }],
                    },
                  ]}>
                  <View
                    style={[
                      styles.shutterInnerDisc,
                      {
                        backgroundColor: shouldMountCamera
                          ? penpal.accent
                          : colors.backgroundSelected,
                      },
                    ]}>
                    <Ionicons
                      name="camera"
                      size={24}
                      color={shouldMountCamera ? '#FFFFFF' : colors.textSecondary}
                    />
                  </View>
                </Pressable>
                <Text style={[styles.shutterHint, { color: colors.textSecondary }]}>
                  {shouldMountCamera
                    ? cameraReady
                      ? 'Capture to pick words'
                      : 'Starting camera...'
                    : 'Capture'}
                </Text>
              </View>

              <Pressable
                onPress={() => handleOpenSample(0)}
                accessibilityRole="button"
                accessibilityLabel="Try sample sign"
                style={({ pressed }) => [
                  styles.dockSideBtn,
                  { opacity: pressed ? 0.72 : 1 },
                ]}>
                <View
                  style={[
                    styles.dockSideIconCircle,
                    {
                      backgroundColor: isDark ? penpal.accentSoftDark : penpal.accentSoft,
                    },
                  ]}>
                  <Ionicons name="sparkles-outline" size={20} color={penpal.accent} />
                </View>
                <Text style={[styles.dockSideLabel, { color: penpal.accent }]}>
                  Samples
                </Text>
              </Pressable>
            </View>
          </ScrollView>
        ) : (
          /* Captured Photo / Sample Freeze Mode */
          <ScrollView
            key="lens-frozen"
            style={styles.flex}
            contentContainerStyle={styles.capturedScrollContent}
            showsVerticalScrollIndicator={false}>
            {/* Top Action Bar */}
            <View style={styles.actionBar}>
              <Pressable
                onPress={handleReturnToCamera}
                accessibilityRole="button"
                accessibilityLabel="Return to live camera"
                style={[
                  styles.barPill,
                  {
                    backgroundColor: colors.backgroundPaper,
                    borderColor: colors.border,
                  },
                ]}>
                <Ionicons name="camera-outline" size={15} color={colors.text} />
                <Text style={[styles.barPillText, { color: colors.text }]}>Camera</Text>
              </Pressable>

              <View style={styles.actionBarRight}>
                <Pressable
                  onPress={() => void handlePickPhoto()}
                  accessibilityRole="button"
                  accessibilityLabel="Pick another photo"
                  style={[
                    styles.barPill,
                    {
                      backgroundColor: colors.backgroundPaper,
                      borderColor: colors.border,
                    },
                  ]}>
                  <Ionicons name="images-outline" size={15} color={colors.text} />
                  <Text style={[styles.barPillText, { color: colors.text }]}>Pick photo</Text>
                </Pressable>

                {viewMode === 'sample' ? (
                  <Pressable
                    onPress={handleNextSample}
                    accessibilityRole="button"
                    accessibilityLabel="Next sample sign"
                    style={[
                      styles.barPill,
                      {
                        backgroundColor: isDark ? penpal.accentSoftDark : penpal.accentSoft,
                        borderColor: `${penpal.accent}55`,
                      },
                    ]}>
                    <Ionicons name="swap-horizontal-outline" size={15} color={penpal.accent} />
                    <Text style={[styles.barPillText, { color: penpal.accent }]}>
                      Next sample
                    </Text>
                  </Pressable>
                ) : (
                  <Pressable
                    onPress={() => {
                      if (capturedPhoto && hasApiKey && !isAnalyzingCapture) {
                        void analyzeCapturedImage(capturedPhoto, activeLanguage);
                      }
                    }}
                    disabled={!capturedPhoto || !hasApiKey || isAnalyzingCapture}
                    accessibilityRole="button"
                    accessibilityLabel="Re-scan captured photo"
                    style={[
                      styles.barPill,
                      {
                        backgroundColor: isDark ? penpal.accentSoftDark : penpal.accentSoft,
                        borderColor: `${penpal.accent}55`,
                        opacity: !hasApiKey || isAnalyzingCapture ? 0.5 : 1,
                      },
                    ]}>
                    <Ionicons name="refresh-outline" size={15} color={penpal.accent} />
                    <Text style={[styles.barPillText, { color: penpal.accent }]}>Re-scan</Text>
                  </Pressable>
                )}
              </View>
            </View>

            {/* Frozen Captured Photo or Sample Sign with Interactive Word Overlay */}
            <View
              key={`frozen-frame-${viewMode}`}
              onLayout={handleFrozenLayout}
              style={[
                styles.frozenFrame,
                {
                  aspectRatio:
                    viewMode === 'sample' ? currentSample.aspectRatio : capturedAspectRatio,
                  backgroundColor: viewMode === 'sample' ? 'transparent' : '#1A1714',
                  borderColor: colors.border,
                },
              ]}>
              {viewMode === 'sample' ? (
                <SampleSignCanvas sign={currentSample} style={StyleSheet.absoluteFill} />
              ) : capturedPhoto ? (
                <Image
                  source={{ uri: capturedPhoto.uri }}
                  style={StyleSheet.absoluteFill}
                  resizeMode="contain"
                />
              ) : null}

              <CameraWordOverlay
                mode="captured"
                result={activeResult}
                language={activeLanguage}
                frameWidth={frozenFrameSize.width}
                frameHeight={frozenFrameSize.height}
                imageWidth={viewMode === 'captured' ? capturedPhoto?.width : undefined}
                imageHeight={viewMode === 'captured' ? capturedPhoto?.height : undefined}
                resizeMode="contain"
                selectedWordId={selectedWord?.id ?? null}
                onSelectWord={(word) => {
                  setSelectedWordId(word.id);
                  if (Platform.OS !== 'web') {
                    void Haptics.selectionAsync().catch(() => {});
                  }
                }}
              />

              {/* Floating status badge only while analyzing so text on the image is never obscured */}
              {isAnalyzingCapture ? (
                <View style={styles.frozenBadgeWrap} pointerEvents="none">
                  <View style={styles.frozenBadge}>
                    <ActivityIndicator size="small" color="#FAF6F0" />
                    <Text style={styles.frozenBadgeText}>
                      Reading {penpal.languageLabel} words...
                    </Text>
                  </View>
                </View>
              ) : null}
            </View>

            {/* Non-occluding tap-to-inspect hint pill right below the frozen image */}
            {!isAnalyzingCapture && activeResult && activeResult.words.length > 0 ? (
              <View style={styles.tapHintRow}>
                <View
                  style={[
                    styles.tapHintPill,
                    {
                      backgroundColor: colors.backgroundElement,
                      borderColor: colors.border,
                    },
                  ]}>
                  <Ionicons name="hand-left-outline" size={13} color={penpal.accent} />
                  <Text style={[styles.tapHintText, { color: colors.textSecondary }]}>
                    Tap any word on the image
                  </Text>
                </View>
                {viewMode === 'sample' ? (
                  <Text style={[styles.sampleTagText, { color: colors.textMuted }]}>
                    Offline sample
                  </Text>
                ) : null}
              </View>
            ) : null}

            {/* Missing API key prompt on a real captured photo */}
            {viewMode === 'captured' && !hasApiKey && !activeResult ? (
              <View
                style={[
                  styles.apiPromptCard,
                  {
                    backgroundColor: isDark ? penpal.accentSoftDark : penpal.accentSoft,
                    borderColor: `${penpal.accent}45`,
                  },
                ]}>
                <Text style={[styles.apiPromptTitle, { color: colors.text }]}>
                  Connect Gemini to read this photo
                </Text>
                <Text style={[styles.apiPromptText, { color: colors.textSecondary }]}>
                  Add your Gemini API key in Settings so Lens can detect and translate every word
                  on your photo — or preview a sample sign offline.
                </Text>
                <View style={styles.apiPromptBtns}>
                  <Pressable
                    onPress={() => router.push('/settings')}
                    style={[styles.primaryMiniBtn, { backgroundColor: penpal.accent }]}>
                    <Text style={styles.primaryMiniBtnText}>Add API Key</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handleOpenSample(0)}
                    style={[
                      styles.secondaryMiniBtn,
                      {
                        backgroundColor: colors.backgroundPaper,
                        borderColor: colors.border,
                      },
                    ]}>
                    <Text style={[styles.secondaryMiniBtnText, { color: colors.text }]}>
                      Try Sample Sign
                    </Text>
                  </Pressable>
                </View>
              </View>
            ) : null}

            {/* Analyzing placeholder card when capture result has not arrived yet */}
            {viewMode === 'captured' && isAnalyzingCapture && !activeResult ? (
              <View
                style={[
                  styles.analyzingCard,
                  {
                    backgroundColor: colors.backgroundPaper,
                    borderColor: colors.border,
                  },
                ]}>
                <ActivityIndicator size="small" color={penpal.accent} />
                <View style={styles.analyzingCopy}>
                  <Text style={[styles.analyzingTitle, { color: colors.text }]}>
                    {penpal.name} is looking closely at your photo...
                  </Text>
                  <Text style={[styles.analyzingSub, { color: colors.textSecondary }]}>
                    Finding each word so you can tap, listen, and save favorites.
                  </Text>
                </View>
              </View>
            ) : null}

            {/* Word Inspector Card */}
            {activeResult ? (
              <WordInspectorCard
                result={activeResult}
                language={activeLanguage}
                selectedWord={selectedWord}
                showFurigana={settings.showFurigana}
                onSelectWord={(word) => setSelectedWordId(word.id)}
              />
            ) : null}
          </ScrollView>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  pageShell: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: Spacing.sm,
  },
  languageSwitcher: {
    flex: 1,
    flexDirection: 'row',
    padding: 3,
    borderRadius: Radius.md,
  },
  languageTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    paddingVertical: 6,
    paddingHorizontal: 6,
    borderRadius: Radius.sm + 2,
  },
  languageTabCompact: {
    paddingHorizontal: 3,
    paddingVertical: 5,
  },
  languageTabTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  languageTabTopCompact: {
    gap: 3,
  },
  langDot: {
    width: 6,
    height: 6,
    borderRadius: Radius.pill,
  },
  langDotCompact: {
    width: 5,
    height: 5,
  },
  languageTabText: {
    fontSize: 12,
    fontWeight: '700',
  },
  languageTabTextCompact: {
    fontSize: 11,
  },
  languageTabSubtext: {
    fontSize: 10,
    fontWeight: '600',
  },
  languageTabSubtextCompact: {
    fontSize: 9.5,
  },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xs,
    gap: Spacing.sm,
  },
  subTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    fontFamily: Fonts?.serif,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  iconPill: {
    height: 30,
    minWidth: 30,
    paddingHorizontal: 9,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  furiganaPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  errorBanner: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
  liveScrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xl,
    gap: Spacing.md,
  },
  viewfinderFrame: {
    width: '100%',
    minHeight: 380,
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  viewfinderFrameLive: {
    aspectRatio: 0.75,
    maxHeight: 520,
  },
  viewfinderTopBar: {
    position: 'absolute',
    top: 12,
    left: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    zIndex: 10,
  },
  liveTogglePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  liveStatusDot: {
    width: 8,
    height: 8,
    borderRadius: Radius.pill,
  },
  liveToggleText: {
    color: '#FAF6F0',
    fontSize: 12,
    fontWeight: '700',
  },
  viewfinderTopRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  viewfinderIconBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    backgroundColor: 'rgba(24, 21, 18, 0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveCaptionBarWrap: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    zIndex: 10,
  },
  liveCaptionCard: {
    backgroundColor: 'rgba(22, 20, 18, 0.84)',
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  liveCaptionCopy: {
    gap: 3,
  },
  liveCaptionSummary: {
    color: 'rgba(247, 243, 234, 0.76)',
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  liveCaptionText: {
    color: '#FAF6F0',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
  liveCaptionCta: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
  },
  liveCaptionCtaText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  liveHintPill: {
    alignSelf: 'center',
    backgroundColor: 'rgba(22, 20, 18, 0.72)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  liveHintText: {
    color: '#FAF6F0',
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  fallbackCard: {
    padding: Spacing.lg,
    alignItems: 'center',
    gap: Spacing.md,
  },
  fallbackEmblem: {
    width: 56,
    height: 56,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: Spacing.xs,
  },
  fallbackTitle: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
    textAlign: 'center',
  },
  fallbackCopy: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    maxWidth: 340,
  },
  fallbackButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  primaryPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.pill,
  },
  primaryPillBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  secondaryPillBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  samplePreviewSection: {
    width: '100%',
    marginTop: Spacing.xs,
    paddingTop: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: Spacing.sm,
  },
  samplePreviewHeading: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  samplePreviewList: {
    gap: Spacing.sm,
  },
  samplePreviewItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.sm + 2,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  sampleColorSwatch: {
    width: 38,
    height: 38,
    borderRadius: Radius.sm,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sampleSwatchTag: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  samplePreviewCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  samplePreviewTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  samplePreviewSub: {
    fontSize: 12,
  },
  shutterDock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Radius.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  dockSideBtn: {
    alignItems: 'center',
    gap: 5,
    minWidth: 64,
  },
  dockSideIconCircle: {
    width: 44,
    height: 44,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dockSideLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  shutterCenterWrap: {
    alignItems: 'center',
    gap: 6,
  },
  shutterOuterRing: {
    width: 72,
    height: 72,
    borderRadius: Radius.pill,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 4,
  },
  shutterInnerDisc: {
    width: 58,
    height: 58,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterHint: {
    fontSize: 11,
    fontWeight: '600',
  },
  capturedScrollContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xxl,
    gap: Spacing.md,
  },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  actionBarRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
  },
  barPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  barPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  frozenFrame: {
    width: '100%',
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  frozenBadgeWrap: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    right: 10,
    alignItems: 'center',
    zIndex: 15,
  },
  frozenBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(24, 21, 18, 0.76)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  frozenBadgeText: {
    color: '#FAF6F0',
    fontSize: 11,
    fontWeight: '700',
  },
  tapHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  tapHintPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tapHintText: {
    fontSize: 12,
    fontWeight: '600',
  },
  sampleTagText: {
    fontSize: 11,
    fontWeight: '600',
  },
  apiPromptCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  apiPromptTitle: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  apiPromptText: {
    fontSize: 13,
    lineHeight: 19,
  },
  apiPromptBtns: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: 2,
  },
  primaryMiniBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
  },
  primaryMiniBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  secondaryMiniBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  secondaryMiniBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  analyzingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
  },
  analyzingCopy: {
    flex: 1,
    gap: 3,
  },
  analyzingTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  analyzingSub: {
    fontSize: 12,
    lineHeight: 18,
  },
});
