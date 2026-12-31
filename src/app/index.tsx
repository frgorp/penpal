import { Ionicons } from '@expo/vector-icons';
import { type Href, useFocusEffect, useRouter } from 'expo-router';
import React, {
  type ComponentRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FuriganaText } from '@/components/FuriganaText';
import { LetterTakeawaysModal } from '@/components/LetterTakeawaysModal';
import { LevelCheckModal } from '@/components/LevelCheckModal';
import { MomentBanner } from '@/components/MomentBanner';
import {
  AnimatedExpand,
  AnimatedSection,
  DRAWER_ENTERING,
  TactilePressable,
} from '@/components/Motion';
import { PenpalAvatar } from '@/components/PenpalAvatar';
import { PenpalDropdown } from '@/components/PenpalDropdown';
import { PenpalProfileModal } from '@/components/PenpalProfileModal';
import { PushToTalkDock } from '@/components/PushToTalkDock';
import { ReplySparksDrawer } from '@/components/ReplySparksDrawer';
import { TurnCard } from '@/components/TurnCard';
import {
  type FocusedDrillAttempt,
  type FocusedDrillTarget,
  VoiceFeedbackCard,
} from '@/components/VoiceFeedbackCard';
import {
  getPenpalAccent,
  getRubyLabel,
  PENPALS,
  supportsRubyReadings,
} from '@/constants/penpals';
import { getOfflineEchoDemoCoach } from '@/constants/practiceData';
import {
  Fonts,
  getPaperCardShadow,
  MaxContentWidth,
  Radius,
  Spacing,
} from '@/constants/theme';
import { usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { getLanguagePack, getUserAccentGuide } from '@/languages/registry';
import {
  MIN_SPEECH_AUDIO_BASE64_CHARS,
  persistUserRecording,
  persistWavAudio,
  readAudioUriAsBase64,
} from '@/services/audioFiles';
import {
  sendTextTurnToGemini,
  sendVoiceTurnToGemini,
  synthesizePenpalSpeech,
} from '@/services/gemini';
import { evaluateSpokenPracticeWithGemini } from '@/services/geminiPractice';
import { fallbackSegmentText } from '@/services/penpalPrompt';
import { extractLetterTakeaways } from '@/services/practicePrompt';
import {
  playAudioUri,
  reportSpeechError,
  speakWithDeviceVoice,
  stopAllAudioPlayback,
} from '@/services/speech';
import type {
  EchoCoachResponse,
  EchoPracticeItem,
  GeminiTurnResponse,
  GentleRecast,
  LanguageCode,
  PendingTalkPrompt,
  PracticeTarget,
  SoundSpotlight,
  TextSegment,
  TurnMessage,
} from '@/types/penpal';
import { inferLivePenpalExpression } from '@/utils/avatarExpression';

interface EchoReviewState {
  targetMessageId: string;
  heardText?: string;
  heardSegments?: TextSegment[];
  feedback: string;
  mouthTip?: string;
  spotlightWord?: string;
  pronunciationCue?: SoundSpotlight;
  soundSpotlights?: SoundSpotlight[];
  naturalVariant?: GentleRecast;
  userAudioUri?: string;
}

interface PendingVoiceReview {
  conversationId: string;
  language: LanguageCode;
  turnStamp: string;
  durationMs: number;
  persistedUserUri: string;
  geminiResult: GeminiTurnResponse;
  capturedPendingPrompt: PendingTalkPrompt | null;
}

const RESUME_SNAP_SETTLE_MS = 260;
const RESUME_SNAP_FALLBACK_MS = 650;
const BOTTOM_THRESHOLD_PX = 24;

function getCompactRubyBadge(language: LanguageCode): string {
  const pack = getLanguagePack(language);
  if (pack.rubySystem === 'furigana') return 'ふり';
  if (pack.rubySystem === 'pinyin') return '拼音';
  if (pack.rubySystem === 'jyutping') return '粵拼';
  return getRubyLabel(language) ?? 'Ruby';
}

export default function TalkScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const {
    hydrated,
    settings,
    conversations,
    activeLanguage,
    activeConversation,
    setActiveLanguage,
    updateSettings,
    recordLearnerTurnMemory,
    getLearnerMemoryForPrompt,
    recordPenpalFact,
    isGeneratingStarterTopic,
    generatingStarterConversationId,
    startNewConversation,
    appendExchange,
    isPhraseSaved,
    toggleSavedPhrase,
    pendingTalkPrompt,
    setPendingTalkPrompt,
    loadSampleJournal,
  } = usePenpal();

  const hasLoadedSampleOrRealChats = useMemo(
    () =>
      activeConversation.messages.length > 1 ||
      conversations.some((conv) => conv.messages.length > 1),
    [activeConversation.messages.length, conversations],
  );

  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [setupBannerState, setSetupBannerState] = useState<'expanded' | 'collapsed' | 'dismissed'>(
    () => (hasLoadedSampleOrRealChats ? 'collapsed' : 'expanded'),
  );
  const [sparksOpen, setSparksOpen] = useState(false);
  const [takeawaysOpen, setTakeawaysOpen] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);
  const [accentGuideOpen, setAccentGuideOpen] = useState(false);
  const [levelCheckOpen, setLevelCheckOpen] = useState(false);
  const [profileLanguage, setProfileLanguage] = useState<LanguageCode | null>(null);
  const [dismissedLevelCheck, setDismissedLevelCheck] = useState<
    Partial<Record<LanguageCode, boolean>>
  >({});
  const [echoedMessageId, setEchoedMessageId] = useState<string | null>(null);
  const [echoReview, setEchoReview] = useState<EchoReviewState | null>(null);
  const [echoStep2Ready, setEchoStep2Ready] = useState(false);
  const [activePracticeTarget, setActivePracticeTarget] = useState<{
    target: PracticeTarget;
    messageId: string;
  } | null>(null);
  const [practiceReview, setPracticeReview] = useState<EchoReviewState | null>(null);
  const [practiceDoneNotice, setPracticeDoneNotice] = useState(false);
  const [playingPracticeStripAudio, setPlayingPracticeStripAudio] = useState(false);
  const [askHowToSayDraft, setAskHowToSayDraft] = useState<string | null>(null);
  const [pendingVoiceReview, setPendingVoiceReview] = useState<PendingVoiceReview | null>(null);
  const [focusedDrill, setFocusedDrill] = useState<FocusedDrillTarget | null>(null);
  const [focusedDrillAttempt, setFocusedDrillAttempt] = useState<FocusedDrillAttempt | null>(null);
  const [isCommittingReview, setIsCommittingReview] = useState(false);
  const [playingEchoAudio, setPlayingEchoAudio] = useState<
    'none' | 'prompt-normal' | 'prompt-slow' | 'user'
  >('none');

  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const isFocusedRef = useRef<boolean>(true);
  const needsResumeSnapRef = useRef<boolean>(true);
  const pendingAnimatedBottomScrollRef = useRef<boolean>(false);
  const userScrolledAwayRef = useRef<boolean>(false);
  const scrollMetricsRef = useRef<{
    offsetY: number;
    contentHeight: number;
    viewportHeight: number;
  }>({
    offsetY: 0,
    contentHeight: 0,
    viewportHeight: 0,
  });
  const snapRafRef = useRef<number | null>(null);
  const snapRaf2Ref = useRef<number | null>(null);
  const resumeSnapSettleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handledPendingPromptRef = useRef<PendingTalkPrompt | null>(null);
  const pendingTalkPromptRef = useRef<PendingTalkPrompt | null>(pendingTalkPrompt);
  pendingTalkPromptRef.current = pendingTalkPrompt;
  const activeConversationIdRef = useRef<string>(activeConversation.id);
  activeConversationIdRef.current = activeConversation.id;

  const penpal = PENPALS[activeLanguage];
  const activePack = getLanguagePack(activeLanguage);
  const accent = getPenpalAccent(activeLanguage, isDark);
  const softAccentBg = isDark ? penpal.accentSoftDark : penpal.accentSoft;
  const onAccentText = isDark ? '#161412' : '#FFFFFF';
  const hasApiKey = settings.geminiApiKey.trim().length > 0;
  const currentLevel = settings.levels[activeLanguage];
  const rubyLabel = getRubyLabel(activeLanguage);
  const hasActiveControls = settings.echoBeforeReply || accentGuideOpen;
  const localizedLanguageName = ui.languageNames[activeLanguage];
  const defaultStarterTitle = `New chat with ${penpal.name}`;
  const displayConversationTitle =
    activeConversation.title === defaultStarterTitle
      ? fmt(ui.talk.newChatTitle, { name: penpal.name })
      : activeConversation.title;

  const takeaways = useMemo(
    () => extractLetterTakeaways(activeConversation.messages),
    [activeConversation.messages],
  );

  const lastMessage =
    activeConversation.messages.length > 0
      ? activeConversation.messages[activeConversation.messages.length - 1]
      : undefined;
  const latestPenpalMessage = lastMessage?.role === 'penpal' ? lastMessage : undefined;
  const latestEchoTargetText =
    latestPenpalMessage?.practiceTarget?.text ?? latestPenpalMessage?.text;
  const latestEchoTargetSegments = latestPenpalMessage?.practiceTarget
    ? latestPenpalMessage.practiceTarget.segments.length > 0
      ? latestPenpalMessage.practiceTarget.segments
      : fallbackSegmentText(latestPenpalMessage.practiceTarget.text, activeLanguage)
    : latestPenpalMessage?.segments;
  const isDeferringStarterMessage = Boolean(
    generatingStarterConversationId &&
      generatingStarterConversationId === activeConversation.id &&
      !activeConversation.scenarioId &&
      activeConversation.messages.length <= 1,
  );

  const needsEchoStep =
    !isDeferringStarterMessage &&
    settings.echoBeforeReply &&
    Boolean(latestPenpalMessage) &&
    echoedMessageId !== latestPenpalMessage!.id;

  const liveExpression = useMemo(
    () =>
      inferLivePenpalExpression({
        isRecording,
        isProcessing,
        isPlayingAudio:
          playingEchoAudio === 'prompt-normal' ||
          playingEchoAudio === 'prompt-slow' ||
          playingPracticeStripAudio,
        hintsOpen: sparksOpen,
        spottedWord: Boolean(pendingTalkPrompt && pendingTalkPrompt.language === activeLanguage),
        messageMood: latestPenpalMessage?.mood,
      }),
    [
      activeLanguage,
      isProcessing,
      isRecording,
      latestPenpalMessage?.mood,
      pendingTalkPrompt,
      playingEchoAudio,
      playingPracticeStripAudio,
      sparksOpen,
    ],
  );

  const showStarterLevelBanner =
    activeConversation.messages.length <= 1 &&
    !settings.levelCheckedAt?.[activeLanguage] &&
    !dismissedLevelCheck[activeLanguage];

  useEffect(() => {
    if (!pendingTalkPrompt) {
      handledPendingPromptRef.current = null;
      return;
    }
    if (handledPendingPromptRef.current !== pendingTalkPrompt) {
      handledPendingPromptRef.current = pendingTalkPrompt;
      if (pendingTalkPrompt.language !== activeLanguage) {
        setActiveLanguage(pendingTalkPrompt.language);
      }
    }
  }, [activeLanguage, pendingTalkPrompt, setActiveLanguage]);

  useEffect(() => {
    if (hasLoadedSampleOrRealChats && setupBannerState === 'expanded') {
      setSetupBannerState('collapsed');
    }
  }, [hasLoadedSampleOrRealChats, setupBannerState]);

  useEffect(() => {
    setSparksOpen(false);
    setTakeawaysOpen(false);
    setControlsOpen(false);
    setAccentGuideOpen(false);
    setEchoedMessageId(null);
    setEchoReview(null);
    setEchoStep2Ready(false);
    setActivePracticeTarget(null);
    setPracticeReview(null);
    setPracticeDoneNotice(false);
    setPlayingPracticeStripAudio(false);
    setAskHowToSayDraft(null);
    setPendingVoiceReview(null);
    setFocusedDrill(null);
    setFocusedDrillAttempt(null);
    setIsCommittingReview(false);
    setPlayingEchoAudio('none');
  }, [activeConversation.id, activeLanguage]);

  useEffect(() => {
    if (!settings.echoBeforeReply) {
      setEchoReview(null);
      setEchoStep2Ready(false);
      setPlayingEchoAudio('none');
    }
  }, [settings.echoBeforeReply]);

  const clearScrollTimers = useCallback(() => {
    if (snapRafRef.current !== null) {
      cancelAnimationFrame(snapRafRef.current);
      snapRafRef.current = null;
    }
    if (snapRaf2Ref.current !== null) {
      cancelAnimationFrame(snapRaf2Ref.current);
      snapRaf2Ref.current = null;
    }
    if (resumeSnapSettleTimerRef.current !== null) {
      clearTimeout(resumeSnapSettleTimerRef.current);
      resumeSnapSettleTimerRef.current = null;
    }
  }, []);

  const cancelPendingAutoScroll = useCallback(() => {
    needsResumeSnapRef.current = false;
    pendingAnimatedBottomScrollRef.current = false;
    clearScrollTimers();
  }, [clearScrollTimers]);

  const scrollToBottomNow = useCallback((animated: boolean) => {
    scrollRef.current?.scrollToEnd({ animated });
  }, []);

  const flushResumeSnap = useCallback(
    (doubleFrame = false) => {
      if (!needsResumeSnapRef.current || !isFocusedRef.current || userScrolledAwayRef.current) {
        return;
      }

      if (snapRafRef.current !== null) {
        cancelAnimationFrame(snapRafRef.current);
        snapRafRef.current = null;
      }
      if (snapRaf2Ref.current !== null) {
        cancelAnimationFrame(snapRaf2Ref.current);
        snapRaf2Ref.current = null;
      }

      const executeSnap = () => {
        if (!needsResumeSnapRef.current || !isFocusedRef.current || userScrolledAwayRef.current) {
          return;
        }
        scrollToBottomNow(false);

        const { contentHeight, viewportHeight } = scrollMetricsRef.current;
        if (resumeSnapSettleTimerRef.current !== null) {
          clearTimeout(resumeSnapSettleTimerRef.current);
        }
        const settleDelay =
          contentHeight > 0 && viewportHeight > 0
            ? RESUME_SNAP_SETTLE_MS
            : RESUME_SNAP_FALLBACK_MS;
        resumeSnapSettleTimerRef.current = setTimeout(() => {
          resumeSnapSettleTimerRef.current = null;
          needsResumeSnapRef.current = false;
        }, settleDelay);
      };

      snapRafRef.current = requestAnimationFrame(() => {
        snapRafRef.current = null;
        if (doubleFrame) {
          snapRaf2Ref.current = requestAnimationFrame(() => {
            snapRaf2Ref.current = null;
            executeSnap();
          });
        } else {
          executeSnap();
        }
      });
    },
    [scrollToBottomNow],
  );

  const flushAnimatedBottomScroll = useCallback(() => {
    if (
      !pendingAnimatedBottomScrollRef.current ||
      !isFocusedRef.current ||
      userScrolledAwayRef.current
    ) {
      return;
    }
    pendingAnimatedBottomScrollRef.current = false;
    if (snapRafRef.current !== null) {
      cancelAnimationFrame(snapRafRef.current);
    }
    snapRafRef.current = requestAnimationFrame(() => {
      snapRafRef.current = null;
      if (!isFocusedRef.current || userScrolledAwayRef.current) return;
      scrollToBottomNow(true);
    });
  }, [scrollToBottomNow]);

  const handleChatScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
      const y = Math.max(0, contentOffset.y);
      const maxOffset = Math.max(0, contentSize.height - layoutMeasurement.height);
      const distanceFromBottom = maxOffset - y;
      const prevY = scrollMetricsRef.current.offsetY;

      scrollMetricsRef.current = {
        offsetY: y,
        contentHeight: contentSize.height,
        viewportHeight: layoutMeasurement.height,
      };

      // Detect manual upward scroll (covers Web mouse wheel/trackpad/scrollTop as well as native).
      if (y < prevY - 4 && distanceFromBottom > BOTTOM_THRESHOLD_PX) {
        cancelPendingAutoScroll();
        userScrolledAwayRef.current = true;
        return;
      }

      if (distanceFromBottom <= BOTTOM_THRESHOLD_PX) {
        userScrolledAwayRef.current = false;
      }
    },
    [cancelPendingAutoScroll],
  );

  const activeLanguageOpenedAt = settings.settingUpdatedAt?.activeLanguage ?? '';
  const messageCountRef = useRef(activeConversation.messages.length);
  messageCountRef.current = activeConversation.messages.length;

  const prevScrollStateRef = useRef<{
    id: string;
    count: number;
    hydrated: boolean;
    openedAt: string;
    initialized: boolean;
  }>({
    id: activeConversation.id,
    count: activeConversation.messages.length,
    hydrated,
    openedAt: activeLanguageOpenedAt,
    initialized: false,
  });

  useEffect(() => {
    const prev = prevScrollStateRef.current;
    const currentId = activeConversation.id;
    const currentCount = activeConversation.messages.length;
    const isInitialMount = !prev.initialized;
    const justHydrated = !isInitialMount && !prev.hydrated && hydrated;
    const switchedConversation = !isInitialMount && prev.id !== currentId;
    const reopenedConversation =
      !isInitialMount &&
      !switchedConversation &&
      Boolean(activeLanguageOpenedAt) &&
      prev.openedAt !== activeLanguageOpenedAt;
    const addedNewMessages =
      !isInitialMount &&
      !justHydrated &&
      !switchedConversation &&
      currentCount > prev.count;

    prevScrollStateRef.current = {
      id: currentId,
      count: currentCount,
      hydrated,
      openedAt: activeLanguageOpenedAt,
      initialized: true,
    };

    if (switchedConversation) {
      scrollMetricsRef.current = {
        offsetY: 0,
        contentHeight: 0,
        viewportHeight: 0,
      };
    }

    if (isInitialMount || justHydrated || switchedConversation || reopenedConversation) {
      clearScrollTimers();
      userScrolledAwayRef.current = false;
      pendingAnimatedBottomScrollRef.current = false;
      needsResumeSnapRef.current = true;
      if (isFocusedRef.current) {
        flushResumeSnap(true);
      }
      return;
    }

    if (addedNewMessages) {
      clearScrollTimers();
      userScrolledAwayRef.current = false;
      needsResumeSnapRef.current = false;
      pendingAnimatedBottomScrollRef.current = true;
      if (isFocusedRef.current) {
        flushAnimatedBottomScroll();
      }
    }
  }, [
    activeConversation.id,
    activeConversation.messages.length,
    activeLanguageOpenedAt,
    clearScrollTimers,
    flushAnimatedBottomScroll,
    flushResumeSnap,
    hydrated,
  ]);

  useFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;
      if (
        needsResumeSnapRef.current ||
        (!userScrolledAwayRef.current && messageCountRef.current > 1)
      ) {
        needsResumeSnapRef.current = true;
        flushResumeSnap(true);
      }
      return () => {
        isFocusedRef.current = false;
        clearScrollTimers();
      };
    }, [clearScrollTimers, flushResumeSnap]),
  );

  const hasBottomReviewPanel = Boolean(
    pendingVoiceReview || echoReview || practiceReview || isProcessing,
  );
  const prevBottomReviewPanelRef = useRef(hasBottomReviewPanel);
  useEffect(() => {
    const justOpened = !prevBottomReviewPanelRef.current && hasBottomReviewPanel;
    prevBottomReviewPanelRef.current = hasBottomReviewPanel;
    if (justOpened && isFocusedRef.current && !userScrolledAwayRef.current) {
      requestAnimationFrame(() => {
        if (isFocusedRef.current && !userScrolledAwayRef.current) {
          scrollToBottomNow(true);
        }
      });
    }
  }, [hasBottomReviewPanel, scrollToBottomNow]);

  useEffect(() => {
    return () => {
      clearScrollTimers();
      void stopAllAudioPlayback();
    };
  }, [clearScrollTimers]);

  const synthesizeAndPlayIfEnabled = async (
    replyText: string,
    turnId: string,
    language: LanguageCode,
  ): Promise<string | undefined> => {
    if (settings.quotaSaverMode) {
      return undefined;
    }

    let savedAudioUri: string | undefined;

    if (settings.geminiApiKey.trim()) {
      try {
        const langName = ui.languageNames[language];
        setStatusMessage(fmt(ui.talk.generatingVoiceStatus, { language: langName }));
        const wavBytes = await synthesizePenpalSpeech({
          apiKey: settings.geminiApiKey,
          ttsModel: settings.ttsModel,
          language,
          text: replyText,
          slow:
            settings.levels[language] === 'first_words' ||
            settings.levels[language] === 'seedling',
          onStageChange: (stage) => {
            setStatusMessage(
              stage === 'designing_voice'
                ? fmt(ui.talk.designingVoiceStatus, { language: langName })
                : fmt(ui.talk.generatingVoiceStatus, { language: langName }),
            );
          },
        });
        savedAudioUri = await persistWavAudio(wavBytes, turnId);
      } catch (err) {
        savedAudioUri = undefined;
        if (settings.autoPlayReply) {
          const message =
            err instanceof Error && err.message.trim()
              ? err.message
              : ui.speechBanner.voiceErrorFallback;
          reportSpeechError(language, message);
        }
      }
    }

    if (settings.autoPlayReply && !settings.quotaSaverMode && savedAudioUri) {
      void playAudioUri(savedAudioUri, {
        language,
        source: 'gemini',
      }).catch(() => {});
    }

    return savedAudioUri;
  };

  const buildEchoReviewFromCoach = (
    targetMessageId: string,
    coach: EchoCoachResponse,
    userAudioUri: string,
  ): EchoReviewState => {
    const heardText = coach.heardText || undefined;
    const heardSegments = coach.heardText ? coach.heardSegments : undefined;
    const feedback = coach.warmFeedback?.trim() || ui.talk.echoRecordedFallback;
    const naturalVariant = coach.naturalVariant;
    let mouthTip: string | undefined;
    let spotlightWord: string | undefined;
    let pronunciationCue: SoundSpotlight | undefined;
    let soundSpotlights: SoundSpotlight[] | undefined;

    const spotlights = coach.soundSpotlights ?? [];
    if (spotlights.length > 0) {
      soundSpotlights = spotlights;
      const [primary, ...extraSpotlights] = spotlights;
      const extraCueLines = extraSpotlights.map((spot) => {
        const label = spot.soundLabel
          ? `${spot.soundLabel} (${spot.targetWord})`
          : spot.targetWord;
        const heardPart = spot.whatWasHeard ? `${spot.whatWasHeard} ` : '';
        return `${fmt(ui.talk.alsoWatch, { label })}: ${heardPart}${spot.mouthFeelCue}`;
      });
      const rhythmLine =
        coach.rhythmTip && !primary.mouthFeelCue.includes(coach.rhythmTip)
          ? coach.rhythmTip
          : undefined;
      const fullMouthFeelCue = [primary.mouthFeelCue, ...extraCueLines, rhythmLine]
        .filter(Boolean)
        .join('\n\n');
      pronunciationCue = {
        targetWord: primary.targetWord,
        soundLabel: primary.soundLabel,
        whatWasHeard: primary.whatWasHeard,
        mouthFeelCue: fullMouthFeelCue,
      };
      spotlightWord = primary.targetWord;
      mouthTip = fullMouthFeelCue;
    } else if (coach.rhythmTip) {
      mouthTip = coach.rhythmTip;
    }

    return {
      targetMessageId,
      heardText,
      heardSegments,
      feedback,
      mouthTip,
      spotlightWord,
      pronunciationCue,
      soundSpotlights,
      naturalVariant,
      userAudioUri,
    };
  };

  const handlePlayPracticeStripPhrase = async (text: string) => {
    if (playingPracticeStripAudio) {
      await stopAllAudioPlayback();
      setPlayingPracticeStripAudio(false);
      return;
    }
    setPlayingEchoAudio('none');
    setPlayingPracticeStripAudio(true);
    try {
      await speakWithDeviceVoice(text, activeLanguage, {
        rate: 0.9,
        onFinish: () => setPlayingPracticeStripAudio(false),
      });
    } catch {
      setPlayingPracticeStripAudio(false);
    }
  };

  const handleStartPracticeTarget = (target: PracticeTarget, messageId: string) => {
    void stopAllAudioPlayback();
    setPlayingEchoAudio('none');
    setPlayingPracticeStripAudio(false);
    setSparksOpen(false);
    setAskHowToSayDraft(null);
    setPendingVoiceReview(null);
    setEchoReview(null);
    setEchoStep2Ready(false);
    setFocusedDrill(null);
    setFocusedDrillAttempt(null);
    setPracticeReview(null);
    setPracticeDoneNotice(false);
    setActivePracticeTarget({ target, messageId });
  };

  const handleSkipPracticeTarget = () => {
    void stopAllAudioPlayback();
    setPlayingPracticeStripAudio(false);
    if (latestPenpalMessage && activePracticeTarget?.messageId === latestPenpalMessage.id) {
      setEchoedMessageId(latestPenpalMessage.id);
    }
    setActivePracticeTarget(null);
    setPracticeReview(null);
    setFocusedDrill(null);
    setFocusedDrillAttempt(null);
  };

  const handleAudioRecorded = async ({ uri, durationMs }: { uri: string; durationMs: number }) => {
    setErrorBanner(null);
    setSparksOpen(false);
    setPlayingEchoAudio('none');
    setPlayingPracticeStripAudio(false);
    setPracticeDoneNotice(false);
    setAskHowToSayDraft(null);

    const conversationId = activeConversation.id;
    const language = activeLanguage;
    const turnStamp = `${Date.now()}`;

    // Focused single-word / single-phrase micro-drill (keeps the pending reply/echo intact).
    if (focusedDrill) {
      const drillTarget = focusedDrill;
      setIsProcessing(true);
      setStatusMessage(
        hasApiKey
          ? fmt(ui.talk.drillListeningStatus, { name: penpal.name, text: drillTarget.text })
          : ui.talk.savingPracticeClip,
      );

      try {
        const persistedDrillUri = await persistUserRecording(uri, `drill_${turnStamp}`).catch(
          () => uri,
        );

        let warmFeedback = ui.talk.drillSavedNoKey;
        let mouthTip: string | undefined;
        let heardText: string | undefined;
        let heardSegments: TextSegment[] | undefined;

        if (hasApiKey) {
          try {
            const encoded = await readAudioUriAsBase64(uri);
            const coach = await evaluateSpokenPracticeWithGemini({
              apiKey: settings.geminiApiKey,
              model: settings.chatModel,
              language,
              targetText: drillTarget.text,
              targetMeaning: drillTarget.meaning ?? '',
              mode: 'echo',
              audioBase64: encoded.base64,
              audioMimeType: encoded.mimeType,
              nativeLanguage: settings.nativeLanguage,
            });
            if (coach.heardText) {
              heardText = coach.heardText;
              heardSegments = coach.heardSegments;
            }
            warmFeedback = coach.warmFeedback?.trim() || ui.talk.drillRecordedFallback;

            const spotlights = coach.soundSpotlights ?? [];
            if (spotlights.length > 0) {
              const spotlightLines = spotlights.map((spot) => {
                const header = spot.soundLabel
                  ? `${spot.soundLabel} (${spot.targetWord})`
                  : spot.targetWord;
                const heardPart = spot.whatWasHeard ? `${spot.whatWasHeard} — ` : '';
                return `${header}: ${heardPart}${spot.mouthFeelCue}`;
              });
              if (
                coach.rhythmTip &&
                !spotlightLines.some((line) => line.includes(coach.rhythmTip!))
              ) {
                spotlightLines.push(coach.rhythmTip);
              }
              mouthTip = spotlightLines.join('\n');
            } else if (coach.rhythmTip) {
              mouthTip = coach.rhythmTip;
            }
          } catch (err) {
            const reason =
              err instanceof Error && err.message.trim()
                ? err.message.trim()
                : ui.talk.drillAnalysisFallbackReason;
            warmFeedback = fmt(ui.talk.drillAnalysisError, { reason });
          }
        }

        if (activeConversationIdRef.current === conversationId) {
          setFocusedDrillAttempt({
            heardText,
            heardSegments,
            warmFeedback,
            mouthTip,
            userAudioUri: persistedDrillUri,
          });
        }
      } finally {
        setIsProcessing(false);
        setStatusMessage(null);
      }
      return;
    }

    // Focused single-phrase guided repeat practice (works even when Echo 1st is OFF,
    // and evaluates ONLY against the taught phrase ZZZ — never the wrapper reply!).
    if (activePracticeTarget) {
      const { target, messageId } = activePracticeTarget;
      setPracticeReview(null);
      setIsProcessing(true);
      setStatusMessage(
        hasApiKey
          ? fmt(ui.talk.drillListeningStatus, { name: penpal.name, text: target.text })
          : ui.talk.savingPracticeClip,
      );

      try {
        const persistedUserUri = await persistUserRecording(uri, `practice_${turnStamp}`).catch(
          () => uri,
        );

        let nextReview: EchoReviewState;

        if (hasApiKey) {
          try {
            const encoded = await readAudioUriAsBase64(uri);
            const coach = await evaluateSpokenPracticeWithGemini({
              apiKey: settings.geminiApiKey,
              model: settings.chatModel,
              language,
              targetText: target.text,
              targetMeaning: target.meaning,
              mode: 'echo',
              audioBase64: encoded.base64,
              audioMimeType: encoded.mimeType,
              nativeLanguage: settings.nativeLanguage,
            });
            nextReview = buildEchoReviewFromCoach(messageId, coach, persistedUserUri);
          } catch (err) {
            const reason =
              err instanceof Error && err.message.trim()
                ? err.message.trim()
                : ui.talk.echoAnalysisFallbackReason;
            nextReview = {
              targetMessageId: messageId,
              feedback: fmt(ui.talk.echoAnalysisError, { reason }),
              userAudioUri: persistedUserUri,
            };
          }
        } else {
          const demoItem: EchoPracticeItem = {
            id: `practice_${messageId}`,
            language,
            text: target.text,
            segments:
              target.segments.length > 0
                ? target.segments
                : fallbackSegmentText(target.text, language),
            meaning: target.meaning,
            contextHint: target.tip ?? '',
            source: 'curated',
          };
          const demoCoach = getOfflineEchoDemoCoach(demoItem);
          nextReview = buildEchoReviewFromCoach(messageId, demoCoach, persistedUserUri);
        }

        if (activeConversationIdRef.current === conversationId) {
          setPracticeReview(nextReview);
        }
      } finally {
        setIsProcessing(false);
        setStatusMessage(null);
      }
      return;
    }

    // Echo-First Step 1: shadow the penpal's latest line (or ONLY its practiceTarget when present)
    // aloud, then show immediate feedback so the learner can retry before advancing to Step 2.
    if (needsEchoStep && latestPenpalMessage) {
      const targetMessage = latestPenpalMessage;
      const echoTarget = targetMessage.practiceTarget;
      const targetTextForEcho = echoTarget?.text ?? targetMessage.text;
      const targetMeaningForEcho = echoTarget?.meaning ?? targetMessage.meaning ?? '';
      setEchoReview(null);
      setIsProcessing(true);
      setStatusMessage(
        hasApiKey
          ? echoTarget
            ? fmt(ui.talk.drillListeningStatus, { name: penpal.name, text: echoTarget.text })
            : fmt(ui.talk.echoListeningStatus, { name: penpal.name })
          : ui.talk.savingEchoClip,
      );

      try {
        const persistedUserUri = await persistUserRecording(uri, `echo_${turnStamp}`).catch(
          () => uri,
        );

        let nextReview: EchoReviewState = {
          targetMessageId: targetMessage.id,
          feedback: ui.talk.echoSavedNoKey,
          userAudioUri: persistedUserUri,
        };

        if (hasApiKey) {
          try {
            const encoded = await readAudioUriAsBase64(uri);
            const coach = await evaluateSpokenPracticeWithGemini({
              apiKey: settings.geminiApiKey,
              model: settings.chatModel,
              language,
              targetText: targetTextForEcho,
              targetMeaning: targetMeaningForEcho,
              mode: 'echo',
              audioBase64: encoded.base64,
              audioMimeType: encoded.mimeType,
              nativeLanguage: settings.nativeLanguage,
            });
            nextReview = buildEchoReviewFromCoach(targetMessage.id, coach, persistedUserUri);
          } catch (err) {
            const reason =
              err instanceof Error && err.message.trim()
                ? err.message.trim()
                : ui.talk.echoAnalysisFallbackReason;
            nextReview = {
              targetMessageId: targetMessage.id,
              feedback: fmt(ui.talk.echoAnalysisError, { reason }),
              userAudioUri: persistedUserUri,
            };
          }
        } else if (echoTarget) {
          const demoItem: EchoPracticeItem = {
            id: `echo_${targetMessage.id}`,
            language,
            text: echoTarget.text,
            segments:
              echoTarget.segments.length > 0
                ? echoTarget.segments
                : fallbackSegmentText(echoTarget.text, language),
            meaning: echoTarget.meaning,
            contextHint: echoTarget.tip ?? '',
            source: 'curated',
          };
          const demoCoach = getOfflineEchoDemoCoach(demoItem);
          nextReview = buildEchoReviewFromCoach(targetMessage.id, demoCoach, persistedUserUri);
        }

        if (activeConversationIdRef.current === conversationId) {
          setEchoReview(nextReview);
        }
      } finally {
        setIsProcessing(false);
        setStatusMessage(null);
      }
      return;
    }

    if (!hasApiKey) {
      setErrorBanner(ui.talk.apiKeyErrorVoice);
      return;
    }

    const capturedPendingPrompt =
      pendingTalkPrompt && pendingTalkPrompt.language === language ? pendingTalkPrompt : null;

    setPendingVoiceReview(null);
    setIsProcessing(true);
    setStatusMessage(fmt(ui.talk.listeningStatus, { name: penpal.name }));

    try {
      const [encoded, persistedUserUri] = await Promise.all([
        readAudioUriAsBase64(uri),
        persistUserRecording(uri, turnStamp),
      ]);

      if (!encoded.base64 || encoded.base64.trim().length < MIN_SPEECH_AUDIO_BASE64_CHARS) {
        setErrorBanner(ui.dock.shortRecordingError);
        return;
      }

      const geminiResult = await sendVoiceTurnToGemini({
        apiKey: settings.geminiApiKey,
        model: settings.chatModel,
        language,
        level: settings.levels[language],
        history: activeConversation.messages,
        audioBase64: encoded.base64,
        audioMimeType: encoded.mimeType,
        scenarioContext: activeConversation.scenarioContext,
        nativeLanguage: settings.nativeLanguage,
        learnerMemory: getLearnerMemoryForPrompt(language),
      });

      if (activeConversationIdRef.current === conversationId) {
        setPendingVoiceReview({
          conversationId,
          language,
          turnStamp,
          durationMs,
          persistedUserUri,
          geminiResult,
          capturedPendingPrompt,
        });
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : ui.talk.geminiGenericError;
      setErrorBanner(message);
    } finally {
      setIsProcessing(false);
      setStatusMessage(null);
    }
  };

  const handleCommitPendingVoiceReview = async () => {
    if (!pendingVoiceReview || isCommittingReview) return;
    const review = pendingVoiceReview;

    setIsCommittingReview(true);
    setIsProcessing(true);
    setStatusMessage(
      !settings.quotaSaverMode && hasApiKey
        ? fmt(ui.talk.generatingVoiceStatus, {
            language: ui.languageNames[review.language],
          })
        : null,
    );

    try {
      const userTurnId = `msg_user_${review.turnStamp}`;
      const penpalTurnId = `msg_penpal_${review.turnStamp}`;
      const userTime = new Date().toISOString();
      const penpalAudioUri = await synthesizeAndPlayIfEnabled(
        review.geminiResult.penpalReplyText,
        penpalTurnId,
        review.language,
      );
      const penpalTime = new Date().toISOString();

      const userTurn: TurnMessage = {
        id: userTurnId,
        role: 'user',
        createdAt: userTime,
        text: review.geminiResult.heardText,
        segments: review.geminiResult.heardSegments,
        meaning: review.geminiResult.heardMeaning,
        recast: review.geminiResult.recast,
        grammarTip: review.geminiResult.grammarTip,
        mixedLanguageBridges: review.geminiResult.mixedLanguageBridges,
        pronunciationCue: review.geminiResult.pronunciationCue,
        fluency: review.geminiResult.fluency,
        audioUri: review.persistedUserUri,
        durationMs: review.durationMs,
        inputMode: 'voice',
      };

      const penpalTurn: TurnMessage = {
        id: penpalTurnId,
        role: 'penpal',
        createdAt: penpalTime,
        text: review.geminiResult.penpalReplyText,
        segments: review.geminiResult.penpalReplySegments,
        meaning: review.geminiResult.penpalReplyMeaning,
        keyPhrases: review.geminiResult.keyPhrases,
        expressionNotes: review.geminiResult.expressionNotes,
        practiceTarget: review.geminiResult.practiceTarget,
        mood: review.geminiResult.penpalMood,
        audioUri: penpalAudioUri,
      };

      appendExchange(
        review.conversationId,
        userTurn,
        penpalTurn,
        review.geminiResult.letterTitle,
      );
      recordLearnerTurnMemory(
        review.language,
        review.geminiResult.pronunciationCue,
        review.geminiResult.mixedLanguageBridges,
      );
      if (review.geminiResult.penpalFact) {
        recordPenpalFact(review.language, review.geminiResult.penpalFact);
      }
      setPendingVoiceReview(null);
      setFocusedDrill(null);
      setFocusedDrillAttempt(null);
      setEchoStep2Ready(false);
      setEchoReview(null);
      if (penpalTurn.practiceTarget && activeConversationIdRef.current === review.conversationId) {
        setActivePracticeTarget({
          target: penpalTurn.practiceTarget,
          messageId: penpalTurnId,
        });
        setPracticeReview(null);
        setPracticeDoneNotice(false);
      } else {
        setActivePracticeTarget(null);
        setPracticeReview(null);
        setPracticeDoneNotice(false);
      }
      if (
        review.capturedPendingPrompt &&
        pendingTalkPromptRef.current === review.capturedPendingPrompt
      ) {
        setPendingTalkPrompt(null);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : ui.talk.continueChatError;
      setErrorBanner(message);
    } finally {
      setIsCommittingReview(false);
      setIsProcessing(false);
      setStatusMessage(null);
    }
  };

  const handleSendText = async (userText: string) => {
    setErrorBanner(null);
    setSparksOpen(false);
    setPlayingEchoAudio('none');
    setPlayingPracticeStripAudio(false);
    setEchoReview(null);
    setEchoStep2Ready(false);
    setActivePracticeTarget(null);
    setPracticeReview(null);
    setPracticeDoneNotice(false);
    setAskHowToSayDraft(null);
    setPendingVoiceReview(null);
    setFocusedDrill(null);
    setFocusedDrillAttempt(null);
    if (latestPenpalMessage) {
      setEchoedMessageId(latestPenpalMessage.id);
    }
    if (!hasApiKey) {
      setErrorBanner(ui.talk.apiKeyErrorText);
      return;
    }

    const conversationId = activeConversation.id;
    const language = activeLanguage;
    const turnStamp = `${Date.now()}`;
    const capturedPendingPrompt =
      pendingTalkPrompt && pendingTalkPrompt.language === language ? pendingTalkPrompt : null;

    setIsProcessing(true);
    setStatusMessage(fmt(ui.talk.writingBackStatus, { name: penpal.name }));

    try {
      const geminiResult = await sendTextTurnToGemini({
        apiKey: settings.geminiApiKey,
        model: settings.chatModel,
        language,
        level: settings.levels[language],
        history: activeConversation.messages,
        userText,
        scenarioContext: activeConversation.scenarioContext,
        nativeLanguage: settings.nativeLanguage,
        learnerMemory: getLearnerMemoryForPrompt(language),
      });

      const userTurnId = `msg_user_${turnStamp}`;
      const penpalTurnId = `msg_penpal_${turnStamp}`;
      const userTime = new Date().toISOString();
      const penpalAudioUri = await synthesizeAndPlayIfEnabled(
        geminiResult.penpalReplyText,
        penpalTurnId,
        language,
      );
      const penpalTime = new Date().toISOString();

      const userTurn: TurnMessage = {
        id: userTurnId,
        role: 'user',
        createdAt: userTime,
        text: geminiResult.heardText,
        segments: geminiResult.heardSegments,
        meaning: geminiResult.heardMeaning,
        recast: geminiResult.recast,
        grammarTip: geminiResult.grammarTip,
        mixedLanguageBridges: geminiResult.mixedLanguageBridges,
        fluency: geminiResult.fluency,
        inputMode: 'text',
      };

      const penpalTurn: TurnMessage = {
        id: penpalTurnId,
        role: 'penpal',
        createdAt: penpalTime,
        text: geminiResult.penpalReplyText,
        segments: geminiResult.penpalReplySegments,
        meaning: geminiResult.penpalReplyMeaning,
        keyPhrases: geminiResult.keyPhrases,
        expressionNotes: geminiResult.expressionNotes,
        practiceTarget: geminiResult.practiceTarget,
        mood: geminiResult.penpalMood,
        audioUri: penpalAudioUri,
      };

      appendExchange(conversationId, userTurn, penpalTurn, geminiResult.letterTitle);
      recordLearnerTurnMemory(language, undefined, geminiResult.mixedLanguageBridges);
      if (geminiResult.penpalFact) {
        recordPenpalFact(language, geminiResult.penpalFact);
      }
      if (penpalTurn.practiceTarget && activeConversationIdRef.current === conversationId) {
        setActivePracticeTarget({
          target: penpalTurn.practiceTarget,
          messageId: penpalTurnId,
        });
        setPracticeReview(null);
        setPracticeDoneNotice(false);
      }
      if (capturedPendingPrompt && pendingTalkPromptRef.current === capturedPendingPrompt) {
        setPendingTalkPrompt(null);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : ui.talk.geminiGenericError;
      setErrorBanner(message);
    } finally {
      setIsProcessing(false);
      setStatusMessage(null);
    }
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.pageShell}>
          {/* Top Header: Penpal Dropdown + Level Pill + New Letter */}
          <View
            style={[
              styles.header,
              {
                borderBottomColor: colors.border,
                backgroundColor: colors.background,
              },
            ]}>
            <View style={styles.dropdownWrap}>
              <PenpalDropdown
                activeLanguage={activeLanguage}
                activeExpression={liveExpression}
                onSelectLanguage={(lang) => {
                  void stopAllAudioPlayback();
                  setSparksOpen(false);
                  setTakeawaysOpen(false);
                  setActiveLanguage(lang);
                }}
                onOpenLevelCheck={() => {
                  void stopAllAudioPlayback();
                  setLevelCheckOpen(true);
                }}
                onOpenProfile={(lang) => {
                  void stopAllAudioPlayback();
                  setProfileLanguage(lang);
                }}
              />
            </View>

            <View style={styles.headerActions}>
              <TactilePressable
                pressedScale={0.95}
                haptic="selection"
                onPress={() => {
                  void stopAllAudioPlayback();
                  setLevelCheckOpen(true);
                }}
                style={[
                  styles.levelPill,
                  {
                    backgroundColor: colors.backgroundElement,
                    borderColor: colors.border,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={fmt(ui.talk.a11yLevelPill, {
                  level: ui.levels[currentLevel],
                })}>
                <Text style={[styles.levelPillText, { color: colors.textSecondary }]}>
                  {ui.levels[currentLevel]}
                </Text>
              </TactilePressable>

              <TactilePressable
                pressedScale={0.94}
                haptic="selection"
                onPress={() => {
                  void stopAllAudioPlayback();
                  setSparksOpen(false);
                  setTakeawaysOpen(false);
                  startNewConversation(activeLanguage);
                }}
                style={[styles.iconPill, { backgroundColor: colors.backgroundElement }]}
                accessibilityRole="button"
                accessibilityLabel={ui.talk.a11yNewLetter}>
                <Ionicons name="add" size={18} color={colors.text} />
              </TactilePressable>
            </View>
          </View>

          {/* Single-row sleek Title Bar: Letter Title + Takeaways (when > 0) + Tune Controls */}
          <View style={styles.subHeader}>
            <Text style={[styles.letterTitle, { color: colors.text }]} numberOfLines={1}>
              {displayConversationTitle}
            </Text>

            <View style={styles.subHeaderActions}>
              {takeaways.totalCount >= 1 ? (
                <TactilePressable
                  pressedScale={0.95}
                  haptic="selection"
                  onPress={() => {
                    void stopAllAudioPlayback();
                    setTakeawaysOpen(true);
                  }}
                  style={[
                    styles.takeawaysPill,
                    {
                      backgroundColor: softAccentBg,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={fmt(ui.talk.a11yViewTakeaways, {
                    count: takeaways.totalCount,
                  })}>
                  <Ionicons name="bookmarks-outline" size={13} color={accent} />
                  <Text style={[styles.takeawaysCountText, { color: accent }]}>
                    {takeaways.totalCount}
                  </Text>
                </TactilePressable>
              ) : null}

              <TactilePressable
                pressedScale={0.94}
                haptic="selection"
                onPress={() => setControlsOpen((prev) => !prev)}
                style={[
                  styles.tuneButton,
                  {
                    backgroundColor:
                      controlsOpen || hasActiveControls
                        ? softAccentBg
                        : colors.backgroundElement,
                  },
                ]}
                accessibilityRole="button"
                accessibilityState={{ expanded: controlsOpen }}
                accessibilityLabel={ui.talk.tuneControls}>
                <Ionicons
                  name="options-outline"
                  size={15}
                  color={
                    controlsOpen || hasActiveControls ? accent : colors.textSecondary
                  }
                />
                {hasActiveControls ? (
                  <View
                    style={[
                      styles.controlsActiveDot,
                      {
                        backgroundColor: accent,
                        borderColor: colors.background,
                      },
                    ]}
                  />
                ) : null}
              </TactilePressable>
            </View>
          </View>

          {/* Collapsible Tune Controls Panel (Echo 1st, Accent Guide, Reading Aid) */}
          {controlsOpen ? (
            <AnimatedExpand
              style={[
                styles.controlsPanel,
                getPaperCardShadow(isDark),
                {
                  backgroundColor: colors.backgroundPaper,
                  borderColor: colors.border,
                },
              ]}>
              <View style={styles.controlsPillsRow}>
                <TactilePressable
                  pressedScale={0.95}
                  haptic="selection"
                  onPress={() => {
                    void stopAllAudioPlayback();
                    updateSettings({ echoBeforeReply: !settings.echoBeforeReply });
                  }}
                  style={[
                    styles.controlPill,
                    {
                      backgroundColor: settings.echoBeforeReply
                        ? softAccentBg
                        : colors.backgroundElement,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: settings.echoBeforeReply }}
                  accessibilityLabel={
                    settings.echoBeforeReply ? ui.talk.a11yEchoOn : ui.talk.a11yEchoOff
                  }>
                  <Ionicons
                    name="repeat-outline"
                    size={13}
                    color={settings.echoBeforeReply ? accent : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.controlPillText,
                      { color: settings.echoBeforeReply ? accent : colors.textSecondary },
                    ]}>
                    {ui.talk.echoFirst}
                  </Text>
                </TactilePressable>

                <TactilePressable
                  pressedScale={0.95}
                  haptic="selection"
                  onPress={() => setAccentGuideOpen((prev) => !prev)}
                  style={[
                    styles.controlPill,
                    {
                      backgroundColor: accentGuideOpen
                        ? softAccentBg
                        : colors.backgroundElement,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: accentGuideOpen }}
                  accessibilityLabel={fmt(ui.talk.a11yToggleAccentGuide, {
                    language: localizedLanguageName,
                  })}>
                  <Ionicons
                    name="ear-outline"
                    size={13}
                    color={accentGuideOpen ? accent : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.controlPillText,
                      { color: accentGuideOpen ? accent : colors.textSecondary },
                    ]}>
                    {ui.talk.accent}
                  </Text>
                </TactilePressable>

                {supportsRubyReadings(activeLanguage) ? (
                  <TactilePressable
                    pressedScale={0.95}
                    haptic="selection"
                    onPress={() => updateSettings({ showFurigana: !settings.showFurigana })}
                    style={[
                      styles.controlPill,
                      {
                        backgroundColor: settings.showFurigana
                          ? softAccentBg
                          : colors.backgroundElement,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: settings.showFurigana }}
                    accessibilityLabel={fmt(ui.common.a11yToggleRuby, {
                      label: rubyLabel ?? getCompactRubyBadge(activeLanguage),
                    })}>
                    <Ionicons
                      name="text-outline"
                      size={13}
                      color={settings.showFurigana ? accent : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.controlPillText,
                        {
                          color: settings.showFurigana ? accent : colors.textSecondary,
                        },
                      ]}>
                      {rubyLabel ?? getCompactRubyBadge(activeLanguage)}
                    </Text>
                  </TactilePressable>
                ) : null}
              </View>
            </AnimatedExpand>
          ) : null}

          {/* Native Accent Guide Card (toggleable via Controls -> Accent) */}
          {accentGuideOpen ? (
            <AnimatedExpand
              style={[
                styles.accentGuideCard,
                getPaperCardShadow(isDark),
                {
                  backgroundColor: colors.backgroundPaper,
                  borderColor: colors.border,
                },
              ]}>
              <View style={styles.accentGuideHeader}>
                <View style={styles.accentGuideTitleRow}>
                  <Ionicons name="ear-outline" size={14} color={accent} />
                  <Text style={[styles.accentGuideTitle, { color: accent }]} numberOfLines={1}>
                    {fmt(ui.talk.accentGuideTitle, {
                      city: penpal.city,
                      language: localizedLanguageName,
                    })}
                  </Text>
                </View>
                <TactilePressable
                  pressedScale={0.94}
                  onPress={() => setAccentGuideOpen(false)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={ui.common.close}>
                  <Ionicons name="close" size={16} color={colors.textSecondary} />
                </TactilePressable>
              </View>
              <View
                style={[
                  styles.accentGuideMouthBox,
                  {
                    backgroundColor: colors.backgroundElement,
                  },
                ]}>
                <Text style={[styles.accentGuideMouthLabel, { color: accent }]}>
                  {ui.talk.accentGuideAimFor}
                </Text>
                <Text style={[styles.accentGuideMouthText, { color: colors.text }]}>
                  {getUserAccentGuide(activePack)}
                </Text>
              </View>
              <Text style={[styles.accentGuideFoot, { color: colors.textMuted }]}>
                {fmt(ui.talk.accentGuideFoot, { name: penpal.name })}
              </Text>
            </AnimatedExpand>
          ) : null}

          {/* Everyday Moment Postcard Banner (when started from Practice -> Everyday Moments) */}
          {activeConversation.scenarioTitle ? (
            <MomentBanner
              language={activeLanguage}
              scenarioTitle={activeConversation.scenarioTitle}
              pocketPhrases={activeConversation.scenarioPocketPhrases}
              showFurigana={settings.showFurigana}
              onStartFreeChat={() => {
                setSparksOpen(false);
                startNewConversation(activeLanguage);
              }}
            />
          ) : null}

          {/* Camera Lens -> Talk Handoff Banner */}
          {pendingTalkPrompt && pendingTalkPrompt.language === activeLanguage ? (
            <View
              style={[
                styles.lensPromptBanner,
                {
                  backgroundColor: colors.backgroundPaper,
                  borderColor: `${accent}48`,
                },
              ]}>
              <View style={styles.lensPromptHeader}>
                <View
                  style={[
                    styles.lensBadge,
                    {
                      backgroundColor: softAccentBg,
                    },
                  ]}>
                  <Ionicons name="scan-outline" size={12} color={accent} />
                  <Text style={[styles.lensBadgeText, { color: accent }]}>
                    {pendingTalkPrompt.contextLabel &&
                    pendingTalkPrompt.contextLabel !== 'Spotted with Lens'
                      ? pendingTalkPrompt.contextLabel
                      : ui.journal.sourceCamera}
                  </Text>
                </View>

                <TactilePressable
                  pressedScale={0.94}
                  onPress={() => setPendingTalkPrompt(null)}
                  hitSlop={8}
                  style={[styles.lensDismissBtn, { backgroundColor: colors.backgroundElement }]}
                  accessibilityRole="button"
                  accessibilityLabel={ui.common.close}>
                  <Ionicons name="close" size={15} color={colors.textSecondary} />
                </TactilePressable>
              </View>

              <View style={styles.lensPromptWordWrap}>
                <FuriganaText
                  segments={
                    pendingTalkPrompt.segments && pendingTalkPrompt.segments.length > 0
                      ? pendingTalkPrompt.segments
                      : fallbackSegmentText(pendingTalkPrompt.promptText, activeLanguage)
                  }
                  language={activeLanguage}
                  showFurigana={settings.showFurigana}
                  fontSize={16}
                  accentColor={accent}
                />
                {pendingTalkPrompt.meaning ? (
                  <Text style={[styles.lensPromptMeaning, { color: colors.textSecondary }]}>
                    {pendingTalkPrompt.meaning}
                  </Text>
                ) : null}
              </View>

              <View style={styles.lensPromptFooter}>
                <Text style={[styles.lensNudgeText, { color: colors.textMuted }]}>
                  {ui.talk.lensPromptNudge}
                </Text>
                <TactilePressable
                  pressedScale={0.95}
                  onPress={() => {
                    void handleSendText(pendingTalkPrompt.promptText);
                  }}
                  disabled={isProcessing}
                  style={[
                    styles.lensAskBtn,
                    {
                      backgroundColor: accent,
                      opacity: isProcessing ? 0.6 : 1,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={fmt(ui.lens.askPenpal, { name: penpal.name })}>
                  <Ionicons name="chatbubble-ellipses-outline" size={13} color={onAccentText} />
                  <Text style={[styles.lensAskBtnText, { color: onAccentText }]}>
                    {fmt(ui.talk.askPenpal, { name: penpal.name })}
                  </Text>
                </TactilePressable>
              </View>
            </View>
          ) : null}

          {/* First-run / Missing API Key Setup Banner */}
          {!hasApiKey && setupBannerState !== 'dismissed' ? (
            setupBannerState === 'collapsed' ? (
              <View
                style={[
                  styles.setupBannerCompact,
                  {
                    backgroundColor: softAccentBg,
                  },
                ]}>
                <Ionicons name="key-outline" size={14} color={accent} />
                <Text
                  style={[styles.setupBannerCompactText, { color: colors.text }]}
                  numberOfLines={1}>
                  {ui.talk.offlineCompactNote}
                </Text>
                <TactilePressable
                  pressedScale={0.95}
                  haptic="selection"
                  onPress={() => router.push('/settings')}
                  accessibilityRole="button"
                  accessibilityLabel={ui.talk.openSettings}
                  style={[styles.compactMiniBtn, { backgroundColor: accent }]}>
                  <Text style={[styles.compactMiniBtnText, { color: onAccentText }]}>
                    {ui.tabs.settings}
                  </Text>
                </TactilePressable>
                <TactilePressable
                  pressedScale={0.94}
                  onPress={() => setSetupBannerState('dismissed')}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel={ui.common.close}
                  style={styles.setupDismissBtn}>
                  <Ionicons name="close" size={15} color={colors.textSecondary} />
                </TactilePressable>
              </View>
            ) : (
              <View
                style={[
                  styles.setupBanner,
                  {
                    backgroundColor: softAccentBg,
                  },
                ]}>
                <View style={styles.setupBannerHeader}>
                  <Text style={[styles.setupBannerTitle, { color: colors.text }]}>
                    {ui.talk.apiKeyNeededTitle}
                  </Text>
                  <TactilePressable
                    pressedScale={0.94}
                    onPress={() => setSetupBannerState('collapsed')}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={ui.common.close}
                    style={styles.setupDismissBtn}>
                    <Ionicons name="close" size={16} color={colors.textSecondary} />
                  </TactilePressable>
                </View>
                <Text style={[styles.setupBannerText, { color: colors.textSecondary }]}>
                  {ui.talk.apiKeyNeededBody}
                </Text>
                <View style={styles.setupBannerButtons}>
                  <TactilePressable
                    depth="chunky"
                    haptic="light"
                    onPress={() => router.push('/settings')}
                    accessibilityRole="button"
                    accessibilityLabel={ui.talk.openSettings}
                    style={[styles.primaryMiniBtn, { backgroundColor: accent }]}>
                    <Text style={[styles.primaryMiniBtnText, { color: onAccentText }]}>
                      {ui.talk.openSettings}
                    </Text>
                  </TactilePressable>
                  <TactilePressable
                    pressedScale={0.95}
                    haptic="selection"
                    onPress={() => {
                      loadSampleJournal();
                      setSetupBannerState('collapsed');
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={ui.talk.loadSample}
                    style={[
                      styles.secondaryMiniBtn,
                      {
                        backgroundColor: colors.backgroundPaper,
                      },
                    ]}>
                    <Text style={[styles.secondaryMiniBtnText, { color: colors.text }]}>
                      {ui.talk.loadSample}
                    </Text>
                  </TactilePressable>
                </View>
              </View>
            )
          ) : null}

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
              <TactilePressable
                pressedScale={0.94}
                onPress={() => setErrorBanner(null)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={ui.common.close}>
                <Ionicons name="close" size={18} color={colors.danger} />
              </TactilePressable>
            </View>
          ) : null}

          {/* Conversation Canvas */}
          <AnimatedSection
            key={activeConversation.id}
            style={styles.flex}
            slideOffset={6}>
            <ScrollView
              ref={scrollRef}
              testID="talk-chat-scroll"
              style={styles.flex}
              contentContainerStyle={[
                styles.messagesList,
                activeConversation.messages.length <= 1 && styles.messagesListStarter,
              ]}
              onLayout={(event) => {
                const nextHeight = Math.round(event.nativeEvent.layout.height);
                const prevHeight = scrollMetricsRef.current.viewportHeight;
                scrollMetricsRef.current.viewportHeight = nextHeight;
                if (nextHeight <= 0) return;

                if (needsResumeSnapRef.current) {
                  flushResumeSnap(false);
                } else if (pendingAnimatedBottomScrollRef.current) {
                  flushAnimatedBottomScroll();
                } else if (
                  prevHeight > 0 &&
                  nextHeight < prevHeight - 4 &&
                  isFocusedRef.current &&
                  !userScrolledAwayRef.current
                ) {
                  requestAnimationFrame(() => {
                    if (isFocusedRef.current && !userScrolledAwayRef.current) {
                      scrollToBottomNow(true);
                    }
                  });
                }
              }}
              onContentSizeChange={(_w, h) => {
                const nextHeight = Math.round(h);
                scrollMetricsRef.current.contentHeight = nextHeight;
                if (nextHeight <= 0) return;

                if (needsResumeSnapRef.current) {
                  flushResumeSnap(false);
                } else if (pendingAnimatedBottomScrollRef.current) {
                  flushAnimatedBottomScroll();
                }
              }}
              onScrollBeginDrag={() => {
                cancelPendingAutoScroll();
                userScrolledAwayRef.current = true;
              }}
              onScroll={handleChatScroll}
              scrollEventThrottle={16}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}>
              {activeConversation.messages.length <= 1 && showStarterLevelBanner ? (
                <View style={styles.starterTopBannerWrap}>
                  <View
                    style={[
                      styles.levelCheckStarterBanner,
                      {
                        backgroundColor: softAccentBg,
                      },
                    ]}>
                    <TactilePressable
                      pressedScale={0.97}
                      haptic="selection"
                      onPress={() => {
                        void stopAllAudioPlayback();
                        setLevelCheckOpen(true);
                      }}
                      style={styles.levelCheckStarterBody}
                      accessibilityRole="button"
                      accessibilityLabel={fmt(ui.talk.alreadyKnowLevelCheck, {
                        language: localizedLanguageName,
                      })}>
                      <Ionicons name="sparkles-outline" size={15} color={accent} />
                      <Text style={[styles.levelCheckStarterText, { color: accent }]}>
                        {fmt(ui.talk.alreadyKnowLevelCheck, {
                          language: localizedLanguageName,
                        })}
                      </Text>
                    </TactilePressable>
                    <TactilePressable
                      pressedScale={0.94}
                      onPress={() =>
                        setDismissedLevelCheck((prev) => ({
                          ...prev,
                          [activeLanguage]: true,
                        }))
                      }
                      hitSlop={8}
                      style={styles.levelCheckDismissBtn}
                      accessibilityRole="button"
                      accessibilityLabel={ui.common.close}>
                      <Ionicons name="close" size={14} color={accent} />
                    </TactilePressable>
                  </View>
                </View>
              ) : null}

              {isDeferringStarterMessage ? (
                <View
                  testID="talk-starter-loading"
                  style={[
                    styles.starterLoadingCard,
                    getPaperCardShadow(isDark),
                    {
                      backgroundColor: colors.backgroundPaper,
                      borderColor: colors.border,
                      borderLeftColor: accent,
                    },
                  ]}>
                  <View style={styles.starterLoadingHeader}>
                    <PenpalAvatar
                      language={activeLanguage}
                      expression="talking"
                      size={38}
                    />
                    <View style={styles.starterLoadingMeta}>
                      <Text style={[styles.starterLoadingName, { color: colors.text }]}>
                        {penpal.name}
                      </Text>
                      <Text style={[styles.starterLoadingCity, { color: colors.textMuted }]}>
                        {penpal.city}
                      </Text>
                    </View>
                    <ActivityIndicator size="small" color={accent} />
                  </View>
                  <View style={styles.starterLoadingLines}>
                    <View
                      style={[
                        styles.starterSkeletonLine,
                        { backgroundColor: colors.backgroundElement, width: '88%' },
                      ]}
                    />
                    <View
                      style={[
                        styles.starterSkeletonLine,
                        { backgroundColor: colors.backgroundElement, width: '64%' },
                      ]}
                    />
                  </View>
                  <Text style={[styles.starterLoadingStatus, { color: colors.textMuted }]}>
                    {fmt(ui.talk.writingBackStatus, { name: penpal.name })}
                  </Text>
                </View>
              ) : (
                activeConversation.messages.map((item, idx) => {
                  const isLast = idx === activeConversation.messages.length - 1;
                  const trimLastMargin = isLast && activeConversation.messages.length > 1;
                  return (
                    <View
                      key={item.id}
                      testID={isLast ? 'talk-last-turn-wrap' : undefined}
                      style={trimLastMargin ? styles.lastTurnWrap : undefined}>
                      <TurnCard
                        message={item}
                        language={activeLanguage}
                        showFurigana={settings.showFurigana}
                        showMeaningByDefault={settings.showMeaningByDefault}
                        showPronunciationTips={settings.showPronunciationTips}
                        activePracticeMessageId={activePracticeTarget?.messageId ?? null}
                        onPracticeTarget={handleStartPracticeTarget}
                        onPressPenpalProfile={() => setProfileLanguage(activeLanguage)}
                        isPhraseSaved={(text) => isPhraseSaved(activeLanguage, text)}
                        onToggleSavePhrase={(phrase) =>
                          toggleSavedPhrase({
                            ...phrase,
                            language: activeLanguage,
                            conversationId: activeConversation.id,
                          })
                        }
                      />
                    </View>
                  );
                })
              )}

              {activeConversation.messages.length <= 1 && !isDeferringStarterMessage ? (
                <View style={styles.starterHintWrap}>
                  <Text style={[styles.starterHintText, { color: colors.textMuted }]}>
                    {penpal.starterPromptHint}
                  </Text>
                  {!activeConversation.scenarioId ? (
                    <TactilePressable
                      pressedScale={0.96}
                      haptic="selection"
                      disabled={isGeneratingStarterTopic}
                      onPress={() => {
                        void stopAllAudioPlayback();
                        setSparksOpen(false);
                        setTakeawaysOpen(false);
                        startNewConversation(activeLanguage);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={ui.talk.differentTopic}
                      style={[
                        styles.differentTopicBtn,
                        {
                          backgroundColor: colors.backgroundPaper,
                          borderColor: colors.border,
                          opacity: isGeneratingStarterTopic ? 0.7 : 1,
                        },
                      ]}>
                      {isGeneratingStarterTopic ? (
                        <ActivityIndicator size="small" color={accent} />
                      ) : (
                        <Ionicons name="shuffle-outline" size={14} color={accent} />
                      )}
                      <Text style={[styles.differentTopicBtnText, { color: accent }]}>
                        {ui.talk.differentTopic}
                      </Text>
                    </TactilePressable>
                  ) : null}
                </View>
              ) : null}
            </ScrollView>
          </AnimatedSection>

          {/* Collapsible Hint Responses Drawer above Mic Dock */}
          <ReplySparksDrawer
            visible={sparksOpen}
            conversationId={activeConversation.id}
            language={activeLanguage}
            level={currentLevel}
            messages={activeConversation.messages}
            scenarioContext={activeConversation.scenarioContext}
            nativeLanguage={settings.nativeLanguage}
            apiKey={settings.geminiApiKey}
            chatModel={settings.chatModel}
            showFurigana={settings.showFurigana}
            showMeaningByDefault={settings.showMeaningByDefault}
            onInsertPrompt={(starter) => {
              void stopAllAudioPlayback();
              setPlayingEchoAudio('none');
              setPlayingPracticeStripAudio(false);
              setSparksOpen(false);
              setActivePracticeTarget(null);
              setPracticeReview(null);
              setPracticeDoneNotice(false);
              setAskHowToSayDraft(starter);
            }}
            onClose={() => setSparksOpen(false)}
          />

          {/* Immediate Feedback & Retry Card for Echo, Practice Phrase, or Spoken Response */}
          {pendingVoiceReview ? (
            <VoiceFeedbackCard
              mode="response"
              language={pendingVoiceReview.language}
              showFurigana={settings.showFurigana}
              heardText={pendingVoiceReview.geminiResult.heardText}
              heardSegments={pendingVoiceReview.geminiResult.heardSegments}
              recast={pendingVoiceReview.geminiResult.recast}
              grammarTip={pendingVoiceReview.geminiResult.grammarTip}
              fluency={pendingVoiceReview.geminiResult.fluency}
              pronunciationCue={pendingVoiceReview.geminiResult.pronunciationCue}
              userAudioUri={pendingVoiceReview.persistedUserUri}
              isCommitting={isCommittingReview}
              focusedDrill={focusedDrill}
              focusedDrillAttempt={focusedDrillAttempt}
              onStartFocusedDrill={(target) => {
                setFocusedDrill(target);
                setFocusedDrillAttempt(null);
              }}
              onExitFocusedDrill={() => {
                setFocusedDrill(null);
                setFocusedDrillAttempt(null);
              }}
              onRetry={() => {
                setFocusedDrill(null);
                setFocusedDrillAttempt(null);
                setPendingVoiceReview(null);
              }}
              onContinue={() => void handleCommitPendingVoiceReview()}
            />
          ) : activePracticeTarget && practiceReview ? (
            <VoiceFeedbackCard
              mode="echo"
              language={activeLanguage}
              showFurigana={settings.showFurigana}
              echoTargetText={activePracticeTarget.target.text}
              heardText={practiceReview.heardText}
              heardSegments={practiceReview.heardSegments}
              warmFeedback={practiceReview.feedback}
              recast={practiceReview.naturalVariant}
              pronunciationCue={practiceReview.pronunciationCue}
              mouthTip={practiceReview.mouthTip}
              spotlightWord={practiceReview.spotlightWord}
              userAudioUri={practiceReview.userAudioUri}
              focusedDrill={focusedDrill}
              focusedDrillAttempt={focusedDrillAttempt}
              onStartFocusedDrill={(target) => {
                setFocusedDrill(target);
                setFocusedDrillAttempt(null);
              }}
              onExitFocusedDrill={() => {
                setFocusedDrill(null);
                setFocusedDrillAttempt(null);
              }}
              onRetry={() => {
                setFocusedDrill(null);
                setFocusedDrillAttempt(null);
                setPracticeReview(null);
              }}
              onContinue={() => {
                if (
                  latestPenpalMessage &&
                  activePracticeTarget.messageId === latestPenpalMessage.id
                ) {
                  setEchoedMessageId(latestPenpalMessage.id);
                }
                setFocusedDrill(null);
                setFocusedDrillAttempt(null);
                setPracticeReview(null);
                setActivePracticeTarget(null);
                setPracticeDoneNotice(true);
              }}
            />
          ) : activePracticeTarget ? (
            <Animated.View
              entering={DRAWER_ENTERING}
              style={[
                styles.echoStrip,
                {
                  backgroundColor: colors.backgroundPaper,
                  borderTopColor: `${accent}38`,
                },
              ]}>
              <View style={styles.echoStripHeader}>
                <View style={[styles.echoStepBadge, { backgroundColor: softAccentBg }]}>
                  <Ionicons name="mic-outline" size={12} color={accent} />
                  <Text style={[styles.echoStepBadgeText, { color: accent }]} numberOfLines={1}>
                    {fmt(ui.talk.repeatAfterPenpal, { name: penpal.name })}
                  </Text>
                </View>

                <TactilePressable
                  pressedScale={0.95}
                  haptic="selection"
                  onPress={handleSkipPracticeTarget}
                  hitSlop={6}
                  style={[styles.echoSkipBtn, { backgroundColor: colors.backgroundElement }]}
                  accessibilityRole="button"
                  accessibilityLabel={ui.talk.skipPracticePhrase}>
                  <Text style={[styles.echoSkipText, { color: colors.textSecondary }]}>
                    {ui.talk.skipPracticePhrase}
                  </Text>
                </TactilePressable>
              </View>

              <View style={styles.practiceStripBody}>
                <View style={styles.practiceStripPhraseWrap}>
                  <FuriganaText
                    segments={
                      activePracticeTarget.target.segments.length > 0
                        ? activePracticeTarget.target.segments
                        : fallbackSegmentText(activePracticeTarget.target.text, activeLanguage)
                    }
                    language={activeLanguage}
                    showFurigana={settings.showFurigana}
                    fontSize={16}
                    accentColor={accent}
                  />
                </View>

                <TactilePressable
                  pressedScale={0.94}
                  haptic="selection"
                  onPress={() =>
                    void handlePlayPracticeStripPhrase(activePracticeTarget.target.text)
                  }
                  style={[
                    styles.practiceStripListenBtn,
                    {
                      backgroundColor: playingPracticeStripAudio ? accent : softAccentBg,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={
                    playingPracticeStripAudio
                      ? ui.common.stop
                      : `${ui.common.listen} ${activePracticeTarget.target.text}`
                  }>
                  <Ionicons
                    name={playingPracticeStripAudio ? 'stop' : 'volume-high'}
                    size={14}
                    color={playingPracticeStripAudio ? onAccentText : accent}
                  />
                </TactilePressable>
              </View>
            </Animated.View>
          ) : askHowToSayDraft !== null ? (
            <Animated.View
              entering={DRAWER_ENTERING}
              style={[
                styles.echoStrip,
                {
                  backgroundColor: colors.backgroundPaper,
                  borderTopColor: `${accent}38`,
                },
              ]}>
              <View style={styles.echoStripHeader}>
                <View style={[styles.echoStepBadge, { backgroundColor: softAccentBg }]}>
                  <Ionicons name="chatbubble-ellipses-outline" size={12} color={accent} />
                  <Text style={[styles.echoStepBadgeText, { color: accent }]} numberOfLines={1}>
                    {ui.sparks.askHowToSayLabel}
                  </Text>
                </View>

                <TactilePressable
                  pressedScale={0.94}
                  onPress={() => setAskHowToSayDraft(null)}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={ui.common.close}>
                  <Ionicons name="close" size={16} color={colors.textSecondary} />
                </TactilePressable>
              </View>

              <View style={styles.askDraftRow}>
                <TextInput
                  value={askHowToSayDraft}
                  onChangeText={setAskHowToSayDraft}
                  autoFocus
                  editable={!isProcessing}
                  placeholder={ui.talk.typeMessagePlaceholder}
                  placeholderTextColor={colors.textMuted}
                  returnKeyType="send"
                  onSubmitEditing={() => {
                    const cleaned = askHowToSayDraft.trim();
                    if (!cleaned || isProcessing) return;
                    setAskHowToSayDraft(null);
                    void handleSendText(cleaned);
                  }}
                  style={[
                    styles.askDraftInput,
                    {
                      backgroundColor: colors.backgroundElement,
                      color: colors.text,
                    },
                  ]}
                />
                <TactilePressable
                  pressedScale={0.94}
                  haptic="selection"
                  onPress={() => {
                    const cleaned = askHowToSayDraft.trim();
                    if (!cleaned || isProcessing) return;
                    setAskHowToSayDraft(null);
                    void handleSendText(cleaned);
                  }}
                  disabled={!askHowToSayDraft.trim() || isProcessing}
                  accessibilityRole="button"
                  accessibilityLabel={ui.common.send}
                  style={[
                    styles.askDraftSendBtn,
                    {
                      backgroundColor:
                        askHowToSayDraft.trim() && !isProcessing
                          ? accent
                          : colors.backgroundSelected,
                    },
                  ]}>
                  <Ionicons
                    name="arrow-up"
                    size={16}
                    color={askHowToSayDraft.trim() && !isProcessing ? onAccentText : '#FFFFFF'}
                  />
                </TactilePressable>
              </View>
            </Animated.View>
          ) : echoReview && needsEchoStep ? (
            <VoiceFeedbackCard
              mode="echo"
              language={activeLanguage}
              showFurigana={settings.showFurigana}
              echoTargetText={latestEchoTargetText}
              heardText={echoReview.heardText}
              heardSegments={echoReview.heardSegments}
              warmFeedback={echoReview.feedback}
              recast={echoReview.naturalVariant}
              pronunciationCue={echoReview.pronunciationCue}
              mouthTip={echoReview.mouthTip}
              spotlightWord={echoReview.spotlightWord}
              userAudioUri={echoReview.userAudioUri}
              focusedDrill={focusedDrill}
              focusedDrillAttempt={focusedDrillAttempt}
              onStartFocusedDrill={(target) => {
                setFocusedDrill(target);
                setFocusedDrillAttempt(null);
              }}
              onExitFocusedDrill={() => {
                setFocusedDrill(null);
                setFocusedDrillAttempt(null);
              }}
              onRetry={() => {
                setFocusedDrill(null);
                setFocusedDrillAttempt(null);
                setEchoReview(null);
              }}
              onContinue={() => {
                setEchoedMessageId(echoReview.targetMessageId);
                setFocusedDrill(null);
                setFocusedDrillAttempt(null);
                setEchoReview(null);
                setEchoStep2Ready(true);
              }}
            />
          ) : needsEchoStep && latestPenpalMessage ? (
            <Animated.View
              entering={DRAWER_ENTERING}
              style={[
                styles.echoStrip,
                {
                  backgroundColor: colors.backgroundPaper,
                  borderTopColor: `${accent}38`,
                },
              ]}>
              <View style={styles.echoStripHeader}>
                <View style={[styles.echoStepBadge, { backgroundColor: softAccentBg }]}>
                  <Ionicons name="repeat-outline" size={12} color={accent} />
                  <Text style={[styles.echoStepBadgeText, { color: accent }]} numberOfLines={1}>
                    {latestPenpalMessage.practiceTarget
                      ? fmt(ui.talk.repeatAfterPenpal, { name: penpal.name })
                      : fmt(ui.talk.step1EchoLine, { name: penpal.name })}
                  </Text>
                </View>

                <TactilePressable
                  pressedScale={0.95}
                  onPress={() => {
                    void stopAllAudioPlayback();
                    setPlayingEchoAudio('none');
                    setPlayingPracticeStripAudio(false);
                    setEchoedMessageId(latestPenpalMessage.id);
                    setEchoReview(null);
                    setEchoStep2Ready(true);
                  }}
                  hitSlop={6}
                  style={[styles.echoSkipBtn, { backgroundColor: colors.backgroundElement }]}
                  accessibilityRole="button"
                  accessibilityLabel={
                    latestPenpalMessage.practiceTarget
                      ? ui.talk.skipPracticePhrase
                      : ui.talk.skipToReply
                  }>
                  <Text style={[styles.echoSkipText, { color: colors.textSecondary }]}>
                    {latestPenpalMessage.practiceTarget
                      ? ui.talk.skipPracticePhrase
                      : ui.talk.skipToReply}
                  </Text>
                </TactilePressable>
              </View>

              {latestPenpalMessage.practiceTarget && latestEchoTargetSegments ? (
                <View style={styles.practiceStripBody}>
                  <View style={styles.practiceStripPhraseWrap}>
                    <FuriganaText
                      segments={latestEchoTargetSegments}
                      language={activeLanguage}
                      showFurigana={settings.showFurigana}
                      fontSize={16}
                      accentColor={accent}
                    />
                  </View>

                  <TactilePressable
                    pressedScale={0.94}
                    haptic="selection"
                    onPress={() =>
                      void handlePlayPracticeStripPhrase(latestPenpalMessage.practiceTarget!.text)
                    }
                    style={[
                      styles.practiceStripListenBtn,
                      {
                        backgroundColor: playingPracticeStripAudio ? accent : softAccentBg,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={
                      playingPracticeStripAudio
                        ? ui.common.stop
                        : `${ui.common.listen} ${latestPenpalMessage.practiceTarget.text}`
                    }>
                    <Ionicons
                      name={playingPracticeStripAudio ? 'stop' : 'volume-high'}
                      size={14}
                      color={playingPracticeStripAudio ? onAccentText : accent}
                    />
                  </TactilePressable>
                </View>
              ) : null}
            </Animated.View>
          ) : practiceDoneNotice ? (
            <Animated.View
              entering={DRAWER_ENTERING}
              style={[
                styles.echoStrip,
                {
                  backgroundColor: colors.sageSoft,
                  borderTopColor: `${colors.sage}40`,
                },
              ]}>
              <View style={styles.echoStripHeader}>
                <View style={styles.echoStep2TitleRow}>
                  <Ionicons name="checkmark-circle" size={14} color={colors.sage} />
                  <Text
                    style={[styles.echoStep2Title, { color: colors.sage }]}
                    numberOfLines={1}>
                    {ui.talk.practicePhraseDone}
                  </Text>
                </View>

                <TactilePressable
                  pressedScale={0.94}
                  onPress={() => setPracticeDoneNotice(false)}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={ui.common.close}>
                  <Ionicons name="close" size={15} color={colors.sage} />
                </TactilePressable>
              </View>
            </Animated.View>
          ) : echoStep2Ready ? (
            <Animated.View
              entering={DRAWER_ENTERING}
              style={[
                styles.echoStrip,
                {
                  backgroundColor: colors.sageSoft,
                  borderTopColor: `${colors.sage}40`,
                },
              ]}>
              <View style={styles.echoStripHeader}>
                <View style={styles.echoStep2TitleRow}>
                  <Ionicons name="checkmark-circle" size={14} color={colors.sage} />
                  <Text
                    style={[styles.echoStep2Title, { color: colors.sage }]}
                    numberOfLines={1}>
                    {fmt(ui.talk.step2ReplyToPenpal, { name: penpal.name })}
                  </Text>
                </View>

                <TactilePressable
                  pressedScale={0.94}
                  onPress={() => setEchoStep2Ready(false)}
                  hitSlop={6}
                  accessibilityRole="button"
                  accessibilityLabel={ui.common.close}>
                  <Ionicons name="close" size={15} color={colors.sage} />
                </TactilePressable>
              </View>
            </Animated.View>
          ) : null}

          {/* Bottom Push-to-Talk Mic Dock */}
          <PushToTalkDock
            language={activeLanguage}
            isProcessing={isProcessing}
            disabled={isDeferringStarterMessage}
            statusMessage={statusMessage}
            customMicHint={
              focusedDrill
                ? fmt(ui.talk.micHintDrill, { text: focusedDrill.text })
                : pendingVoiceReview
                  ? ui.talk.micHintRetryReply
                  : activePracticeTarget
                    ? fmt(ui.talk.micHintPracticePhrase, {
                        phrase: activePracticeTarget.target.text,
                      })
                    : echoReview && needsEchoStep
                      ? ui.talk.micHintRetryEcho
                      : needsEchoStep
                        ? latestPenpalMessage?.practiceTarget
                          ? fmt(ui.talk.micHintPracticePhrase, {
                              phrase: latestPenpalMessage.practiceTarget.text,
                            })
                          : fmt(ui.talk.micHintEchoStep1, { name: penpal.name })
                        : echoStep2Ready
                          ? fmt(ui.talk.micHintEchoStep2, { name: penpal.name })
                          : undefined
            }
            sparksOpen={sparksOpen}
            onToggleSparks={() => {
              setAskHowToSayDraft(null);
              setSparksOpen((prev) => !prev);
            }}
            onRecordingChange={(recording) => {
              setIsRecording(recording);
              if (recording) {
                setPlayingPracticeStripAudio(false);
                setAskHowToSayDraft(null);
                setPracticeDoneNotice(false);
              }
            }}
            onAudioRecorded={handleAudioRecorded}
            onSendText={handleSendText}
            onError={(msg) => setErrorBanner(msg)}
          />
        </View>

        <LetterTakeawaysModal
          visible={takeawaysOpen}
          letterTitle={displayConversationTitle}
          language={activeLanguage}
          takeaways={takeaways}
          showFurigana={settings.showFurigana}
          isPhraseSaved={(text) => isPhraseSaved(activeLanguage, text)}
          onToggleSavePhrase={(phrase) =>
            toggleSavedPhrase({
              ...phrase,
              language: activeLanguage,
              conversationId: activeConversation.id,
            })
          }
          onPracticeAloud={() => {
            setTakeawaysOpen(false);
            router.push('/practice' as Href);
          }}
          onClose={() => setTakeawaysOpen(false)}
        />

        <LevelCheckModal
          visible={levelCheckOpen}
          language={activeLanguage}
          onClose={() => setLevelCheckOpen(false)}
        />

        <PenpalProfileModal
          visible={profileLanguage !== null}
          language={profileLanguage ?? activeLanguage}
          onClose={() => setProfileLanguage(null)}
        />
      </KeyboardAvoidingView>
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
  dropdownWrap: {
    flex: 1,
    minWidth: 0,
    alignItems: 'flex-start',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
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
  subHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  iconPill: {
    height: 30,
    minWidth: 30,
    paddingHorizontal: 9,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tuneButton: {
    position: 'relative',
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsActiveDot: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 7,
    height: 7,
    borderRadius: Radius.pill,
    borderWidth: 1.5,
  },
  controlsPanel: {
    marginHorizontal: Spacing.lg,
    marginTop: 2,
    marginBottom: Spacing.xs,
    paddingHorizontal: Spacing.sm + 2,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  controlsPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  controlPill: {
    height: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    borderRadius: Radius.pill,
  },
  controlPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  letterTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    fontWeight: '600',
    fontFamily: Fonts?.serif,
  },
  levelPill: {
    height: 30,
    paddingHorizontal: 10,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelPillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  takeawaysPill: {
    height: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    borderRadius: Radius.pill,
  },
  takeawaysCountText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  accentGuideCard: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.xs,
    marginBottom: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 7,
  },
  accentGuideHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  accentGuideTitleRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  accentGuideTitle: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  accentGuideMouthBox: {
    borderRadius: Radius.sm + 2,
    paddingHorizontal: 10,
    paddingVertical: 7,
    gap: 3,
  },
  accentGuideMouthLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.35,
    textTransform: 'uppercase',
  },
  accentGuideMouthText: {
    fontSize: 12,
    lineHeight: 17,
  },
  accentGuideFoot: {
    fontSize: 11,
    lineHeight: 15,
  },
  lensPromptBanner: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.xs,
    marginBottom: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    gap: 8,
  },
  lensPromptHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  lensBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  lensBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  lensDismissBtn: {
    width: 26,
    height: 26,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lensPromptWordWrap: {
    gap: 2,
  },
  lensPromptMeaning: {
    fontSize: 13,
    lineHeight: 18,
  },
  lensPromptFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  lensNudgeText: {
    fontSize: 11,
    flex: 1,
    minWidth: 140,
  },
  lensAskBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.pill,
  },
  lensAskBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  setupBanner: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
    gap: Spacing.sm,
  },
  setupBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  setupBannerTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    fontWeight: '700',
  },
  setupBannerText: {
    fontSize: 12,
    lineHeight: 18,
  },
  setupBannerButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  setupBannerCompact: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  setupBannerCompactText: {
    flex: 1,
    minWidth: 0,
    fontSize: 12,
    fontWeight: '600',
  },
  compactMiniBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    flexShrink: 0,
  },
  compactMiniBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  setupDismissBtn: {
    padding: 2,
    flexShrink: 0,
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
  },
  secondaryMiniBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  errorBanner: {
    marginHorizontal: Spacing.lg,
    marginTop: Spacing.sm,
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
  messagesList: {
    flexGrow: 1,
    justifyContent: 'flex-end',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
    overflow: 'hidden',
  },
  messagesListStarter: {
    justifyContent: 'flex-start',
  },
  lastTurnWrap: {
    marginBottom: -Spacing.md,
  },
  starterTopBannerWrap: {
    paddingBottom: Spacing.md,
  },
  levelCheckStarterBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: Radius.md,
  },
  levelCheckStarterBody: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  levelCheckStarterText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  levelCheckDismissBtn: {
    padding: 4,
  },
  starterLoadingCard: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 3.5,
    padding: Spacing.md + 2,
    marginBottom: Spacing.md,
    gap: Spacing.md,
  },
  starterLoadingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  starterLoadingMeta: {
    flex: 1,
    minWidth: 0,
  },
  starterLoadingName: {
    fontSize: 15,
    fontWeight: '700',
  },
  starterLoadingCity: {
    fontSize: 12,
    marginTop: 1,
  },
  starterLoadingLines: {
    gap: 10,
    paddingVertical: 4,
  },
  starterSkeletonLine: {
    height: 15,
    borderRadius: Radius.pill,
  },
  starterLoadingStatus: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  starterHintWrap: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  starterHintText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  differentTopicBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  differentTopicBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  echoStrip: {
    borderTopWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 9,
    gap: 6,
  },
  echoStripHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  echoStepBadge: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    alignSelf: 'flex-start',
  },
  echoStepBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    flexShrink: 1,
  },
  echoSkipBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    flexShrink: 0,
  },
  echoSkipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  echoPromptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  echoPromptPreview: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  echoAudioBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 0,
  },
  echoMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  echoMiniBtnText: {
    fontSize: 11,
    fontWeight: '600',
  },
  echoStep2TitleRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  echoStep2Title: {
    flex: 1,
    fontSize: 11,
    fontWeight: '700',
  },
  echoStep2Actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  echoFeedbackText: {
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
  echoMouthTipRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
  },
  echoMouthTipText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
  },
  practiceStripBody: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  practiceStripPhraseWrap: {
    flex: 1,
    minWidth: 0,
  },
  practiceStripListenBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  askDraftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  askDraftInput: {
    flex: 1,
    height: 40,
    borderRadius: Radius.pill,
    paddingHorizontal: Spacing.md + 2,
    fontSize: 14,
  },
  askDraftSendBtn: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
