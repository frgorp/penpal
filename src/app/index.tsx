import { Ionicons } from '@expo/vector-icons';
import { type Href, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FuriganaText } from '@/components/FuriganaText';
import { LetterTakeawaysModal } from '@/components/LetterTakeawaysModal';
import { LevelCheckModal } from '@/components/LevelCheckModal';
import { MomentBanner } from '@/components/MomentBanner';
import { PenpalDropdown } from '@/components/PenpalDropdown';
import { PushToTalkDock } from '@/components/PushToTalkDock';
import { ReplySparksDrawer } from '@/components/ReplySparksDrawer';
import { TurnCard } from '@/components/TurnCard';
import {
  getPenpalAccent,
  getRubyLabel,
  LEVEL_DESCRIPTIONS,
  PENPALS,
  supportsRubyReadings,
} from '@/constants/penpals';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { usePenpal } from '@/context/PenpalContext';
import { useTheme } from '@/hooks/use-theme';
import { getLanguagePack } from '@/languages/registry';
import {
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
import { playAudioUri, speakWithDeviceVoice, stopAllAudioPlayback } from '@/services/speech';
import type { LanguageCode, PendingTalkPrompt, TurnMessage } from '@/types/penpal';
import { inferLivePenpalExpression } from '@/utils/avatarExpression';

interface EchoSuccessBanner {
  feedback: string;
  mouthTip?: string;
  userAudioUri?: string;
}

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
  const {
    settings,
    activeLanguage,
    activeConversation,
    setActiveLanguage,
    updateSettings,
    startNewConversation,
    appendExchange,
    isPhraseSaved,
    toggleSavedPhrase,
    pendingTalkPrompt,
    setPendingTalkPrompt,
    loadSampleJournal,
  } = usePenpal();

  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [sparksOpen, setSparksOpen] = useState(false);
  const [takeawaysOpen, setTakeawaysOpen] = useState(false);
  const [levelCheckOpen, setLevelCheckOpen] = useState(false);
  const [dismissedLevelCheck, setDismissedLevelCheck] = useState<
    Partial<Record<LanguageCode, boolean>>
  >({});
  const [echoedMessageId, setEchoedMessageId] = useState<string | null>(null);
  const [echoBanner, setEchoBanner] = useState<EchoSuccessBanner | null>(null);
  const [playingEchoAudio, setPlayingEchoAudio] = useState<
    'none' | 'prompt-normal' | 'prompt-slow' | 'user'
  >('none');

  const listRef = useRef<FlatList<TurnMessage>>(null);
  const handledPendingPromptRef = useRef<PendingTalkPrompt | null>(null);
  const pendingTalkPromptRef = useRef<PendingTalkPrompt | null>(pendingTalkPrompt);
  pendingTalkPromptRef.current = pendingTalkPrompt;
  const activeConversationIdRef = useRef<string>(activeConversation.id);
  activeConversationIdRef.current = activeConversation.id;

  const penpal = PENPALS[activeLanguage];
  const accent = getPenpalAccent(activeLanguage, isDark);
  const softAccentBg = isDark ? penpal.accentSoftDark : penpal.accentSoft;
  const onAccentText = isDark ? '#161412' : '#FFFFFF';
  const hasApiKey = settings.geminiApiKey.trim().length > 0;
  const currentLevel = settings.levels[activeLanguage];
  const rubyLabel = getRubyLabel(activeLanguage);

  const takeaways = useMemo(
    () => extractLetterTakeaways(activeConversation.messages),
    [activeConversation.messages],
  );

  const lastMessage =
    activeConversation.messages.length > 0
      ? activeConversation.messages[activeConversation.messages.length - 1]
      : undefined;
  const latestPenpalMessage = lastMessage?.role === 'penpal' ? lastMessage : undefined;
  const needsEchoStep =
    settings.echoBeforeReply &&
    Boolean(latestPenpalMessage) &&
    echoedMessageId !== latestPenpalMessage!.id;

  const liveExpression = useMemo(
    () =>
      inferLivePenpalExpression({
        isRecording,
        isProcessing,
        isPlayingAudio:
          playingEchoAudio === 'prompt-normal' || playingEchoAudio === 'prompt-slow',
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
    setSparksOpen(false);
    setTakeawaysOpen(false);
    setEchoedMessageId(null);
    setEchoBanner(null);
    setPlayingEchoAudio('none');
  }, [activeConversation.id, activeLanguage]);

  useEffect(() => {
    if (!settings.echoBeforeReply) {
      setEchoBanner(null);
      setPlayingEchoAudio('none');
    }
  }, [settings.echoBeforeReply]);

  useEffect(() => {
    const timer = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 80);
    return () => clearTimeout(timer);
  }, [activeConversation.id, activeConversation.messages.length]);

  useEffect(() => {
    return () => {
      void stopAllAudioPlayback();
    };
  }, []);

  const handlePlayEchoPrompt = async (slow = false) => {
    if (!latestPenpalMessage) return;
    const mode = slow ? 'prompt-slow' : 'prompt-normal';
    if (playingEchoAudio === mode) {
      await stopAllAudioPlayback();
      setPlayingEchoAudio('none');
      return;
    }
    setPlayingEchoAudio(mode);
    const finish = () => {
      setPlayingEchoAudio((prev) => (prev === mode ? 'none' : prev));
    };
    try {
      if (latestPenpalMessage.audioUri) {
        await playAudioUri(latestPenpalMessage.audioUri, {
          rate: slow ? 0.78 : 1.0,
          onFinish: finish,
        });
      } else {
        await speakWithDeviceVoice(latestPenpalMessage.text, activeLanguage, {
          rate: slow ? 0.72 : 0.92,
          onFinish: finish,
        });
      }
    } catch {
      await speakWithDeviceVoice(latestPenpalMessage.text, activeLanguage, {
        rate: slow ? 0.72 : 0.92,
        onFinish: finish,
      }).catch(finish);
    }
  };

  const handleReplayEchoUserAudio = async () => {
    const uri = echoBanner?.userAudioUri;
    if (!uri) return;
    if (playingEchoAudio === 'user') {
      await stopAllAudioPlayback();
      setPlayingEchoAudio('none');
      return;
    }
    setPlayingEchoAudio('user');
    try {
      await playAudioUri(uri, {
        rate: 1.0,
        onFinish: () => {
          setPlayingEchoAudio((prev) => (prev === 'user' ? 'none' : prev));
        },
      });
    } catch {
      setPlayingEchoAudio('none');
    }
  };

  const synthesizeAndPlayIfEnabled = async (
    replyText: string,
    turnId: string,
    language: LanguageCode,
  ): Promise<string | undefined> => {
    let savedAudioUri: string | undefined;

    if (settings.useGeminiVoice && settings.geminiApiKey.trim()) {
      try {
        setStatusMessage(`${PENPALS[language].name} is recording a voice reply...`);
        const wavBytes = await synthesizePenpalSpeech({
          apiKey: settings.geminiApiKey,
          ttsModel: settings.ttsModel,
          language,
          text: replyText,
          slow: settings.levels[language] === 'seedling',
        });
        savedAudioUri = await persistWavAudio(wavBytes, turnId);
      } catch {
        // Fall back seamlessly to device speech when Gemini TTS is unavailable or throttled.
        savedAudioUri = undefined;
      }
    }

    if (settings.autoPlayReply) {
      if (savedAudioUri) {
        void playAudioUri(savedAudioUri).catch(() => {
          void speakWithDeviceVoice(replyText, language, {
            rate: settings.levels[language] === 'seedling' ? 0.85 : 0.95,
          });
        });
      } else {
        void speakWithDeviceVoice(replyText, language, {
          rate: settings.levels[language] === 'seedling' ? 0.85 : 0.95,
        });
      }
    }

    return savedAudioUri;
  };

  const handleAudioRecorded = async ({ uri, durationMs }: { uri: string; durationMs: number }) => {
    setErrorBanner(null);
    setSparksOpen(false);
    setPlayingEchoAudio('none');

    const conversationId = activeConversation.id;
    const language = activeLanguage;
    const turnStamp = `${Date.now()}`;

    // Echo-First Step 1: shadow the penpal's latest line aloud before recording your own reply.
    if (needsEchoStep && latestPenpalMessage) {
      const targetMessage = latestPenpalMessage;
      setIsProcessing(true);
      setStatusMessage(
        hasApiKey
          ? `${penpal.name} is listening to your echo...`
          : 'Saving your echo recording...',
      );

      try {
        const persistedUserUri = await persistUserRecording(uri, `echo_${turnStamp}`).catch(
          () => uri,
        );

        let feedback = `Nice echo! Your ear and voice are warmed up — now reply to ${penpal.name} in your own words.`;
        let mouthTip: string | undefined;

        if (hasApiKey) {
          try {
            const encoded = await readAudioUriAsBase64(uri);
            const coach = await evaluateSpokenPracticeWithGemini({
              apiKey: settings.geminiApiKey,
              model: settings.chatModel,
              language,
              targetText: targetMessage.text,
              targetMeaning: targetMessage.meaning ?? '',
              mode: 'echo',
              audioBase64: encoded.base64,
              audioMimeType: encoded.mimeType,
              nativeLanguage: settings.nativeLanguage,
            });
            if (coach.warmFeedback) {
              feedback = coach.warmFeedback;
            }
            const topSpotlight = coach.soundSpotlights?.[0];
            if (topSpotlight) {
              mouthTip = `${topSpotlight.targetWord}: ${topSpotlight.mouthFeelCue}`;
            } else if (coach.rhythmTip) {
              mouthTip = coach.rhythmTip;
            }
          } catch {
            // Keep warm fallback encouragement so Echo-First never blocks conversation.
          }
        }

        if (activeConversationIdRef.current === conversationId) {
          setEchoedMessageId(targetMessage.id);
          setEchoBanner({
            feedback,
            mouthTip,
            userAudioUri: persistedUserUri,
          });
        }
      } finally {
        setIsProcessing(false);
        setStatusMessage(null);
      }
      return;
    }

    if (!hasApiKey) {
      setErrorBanner('Add your Gemini API key in Settings so your penpal can listen and reply.');
      return;
    }

    const capturedPendingPrompt =
      pendingTalkPrompt && pendingTalkPrompt.language === language ? pendingTalkPrompt : null;

    setIsProcessing(true);
    setStatusMessage(`${penpal.name} is listening & writing down what you said...`);

    try {
      const [encoded, persistedUserUri] = await Promise.all([
        readAudioUriAsBase64(uri),
        persistUserRecording(uri, turnStamp),
      ]);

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
        mixedLanguageBridges: geminiResult.mixedLanguageBridges,
        pronunciationCue: geminiResult.pronunciationCue,
        fluency: geminiResult.fluency,
        audioUri: persistedUserUri,
        durationMs,
        inputMode: 'voice',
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
        mood: geminiResult.penpalMood,
        audioUri: penpalAudioUri,
      };

      appendExchange(conversationId, userTurn, penpalTurn, geminiResult.letterTitle);
      setEchoBanner(null);
      if (capturedPendingPrompt && pendingTalkPromptRef.current === capturedPendingPrompt) {
        setPendingTalkPrompt(null);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Something went wrong talking to Gemini.';
      setErrorBanner(message);
    } finally {
      setIsProcessing(false);
      setStatusMessage(null);
    }
  };

  const handleSendText = async (userText: string) => {
    setErrorBanner(null);
    setSparksOpen(false);
    setPlayingEchoAudio('none');
    setEchoBanner(null);
    if (latestPenpalMessage) {
      setEchoedMessageId(latestPenpalMessage.id);
    }
    if (!hasApiKey) {
      setErrorBanner('Add your Gemini API key in Settings so your penpal can reply.');
      return;
    }

    const conversationId = activeConversation.id;
    const language = activeLanguage;
    const turnStamp = `${Date.now()}`;
    const capturedPendingPrompt =
      pendingTalkPrompt && pendingTalkPrompt.language === language ? pendingTalkPrompt : null;

    setIsProcessing(true);
    setStatusMessage(`${penpal.name} is writing back...`);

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
        mood: geminiResult.penpalMood,
        audioUri: penpalAudioUri,
      };

      appendExchange(conversationId, userTurn, penpalTurn, geminiResult.letterTitle);
      if (capturedPendingPrompt && pendingTalkPromptRef.current === capturedPendingPrompt) {
        setPendingTalkPrompt(null);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Something went wrong talking to Gemini.';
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
              />
            </View>

            <View style={styles.headerActions}>
              <Pressable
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
                accessibilityLabel={`Comfort level ${LEVEL_DESCRIPTIONS[currentLevel].shortLabel}. Open 1-minute level check-in.`}>
                <Text style={[styles.levelPillText, { color: colors.textSecondary }]}>
                  {LEVEL_DESCRIPTIONS[currentLevel].shortLabel}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  void stopAllAudioPlayback();
                  setSparksOpen(false);
                  setTakeawaysOpen(false);
                  startNewConversation(activeLanguage);
                }}
                style={[styles.iconPill, { backgroundColor: colors.backgroundElement }]}
                accessibilityRole="button"
                accessibilityLabel="Start a new letter">
                <Ionicons name="add" size={18} color={colors.text} />
              </Pressable>
            </View>
          </View>

          {/* Subtle Letter Title, Echo 1st Toggle, Takeaways & Reading Aid Ribbon */}
          <View style={styles.subHeader}>
            <Text style={[styles.letterTitle, { color: colors.text }]} numberOfLines={1}>
              {activeConversation.title}
            </Text>

            <View style={styles.subHeaderActions}>
              <Pressable
                onPress={() => {
                  void stopAllAudioPlayback();
                  updateSettings({ echoBeforeReply: !settings.echoBeforeReply });
                }}
                style={[
                  styles.echoTogglePill,
                  {
                    backgroundColor: settings.echoBeforeReply
                      ? softAccentBg
                      : colors.backgroundElement,
                    borderColor: settings.echoBeforeReply ? `${accent}48` : 'transparent',
                  },
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: settings.echoBeforeReply }}
                accessibilityLabel={
                  settings.echoBeforeReply
                    ? 'Echo before reply is on. Tap to turn off.'
                    : 'Echo before reply is off. Tap to turn on.'
                }>
                <Ionicons
                  name="repeat-outline"
                  size={12}
                  color={settings.echoBeforeReply ? accent : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.echoToggleText,
                    { color: settings.echoBeforeReply ? accent : colors.textSecondary },
                  ]}>
                  Echo 1st
                </Text>
              </Pressable>

              {takeaways.totalCount >= 1 ? (
                <Pressable
                  onPress={() => {
                    void stopAllAudioPlayback();
                    setTakeawaysOpen(true);
                  }}
                  style={[
                    styles.takeawaysPill,
                    {
                      backgroundColor: softAccentBg,
                      borderColor: `${accent}40`,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`View ${takeaways.totalCount} letter takeaways`}>
                  <Ionicons name="bookmarks-outline" size={13} color={accent} />
                  <Text style={[styles.takeawaysCountText, { color: accent }]}>
                    {takeaways.totalCount}
                  </Text>
                </Pressable>
              ) : null}

              {supportsRubyReadings(activeLanguage) ? (
                <Pressable
                  onPress={() => updateSettings({ showFurigana: !settings.showFurigana })}
                  style={[
                    styles.iconPill,
                    {
                      backgroundColor: settings.showFurigana
                        ? softAccentBg
                        : colors.backgroundElement,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Toggle ${rubyLabel ?? 'reading aid'}`}>
                  <Text
                    style={[
                      styles.furiganaPillText,
                      {
                        color: settings.showFurigana ? accent : colors.textSecondary,
                      },
                    ]}>
                    {getCompactRubyBadge(activeLanguage)}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </View>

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
                    {pendingTalkPrompt.contextLabel || 'Spotted with Lens'}
                  </Text>
                </View>

                <Pressable
                  onPress={() => setPendingTalkPrompt(null)}
                  hitSlop={8}
                  style={[styles.lensDismissBtn, { backgroundColor: colors.backgroundElement }]}
                  accessibilityRole="button"
                  accessibilityLabel="Dismiss Lens prompt">
                  <Ionicons name="close" size={15} color={colors.textSecondary} />
                </Pressable>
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
                  Talk about it into the mic, or send right away:
                </Text>
                <Pressable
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
                  accessibilityLabel={`Ask ${penpal.name} about this`}>
                  <Ionicons name="chatbubble-ellipses-outline" size={13} color={onAccentText} />
                  <Text style={[styles.lensAskBtnText, { color: onAccentText }]}>
                    Ask {penpal.name}
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          {/* First-run / Missing API Key Setup Banner */}
          {!hasApiKey ? (
            <View
              style={[
                styles.setupBanner,
                {
                  backgroundColor: softAccentBg,
                  borderColor: `${accent}40`,
                },
              ]}>
              <View style={styles.setupBannerCopy}>
                <Text style={[styles.setupBannerTitle, { color: colors.text }]}>
                  Connect Gemini to start talking
                </Text>
                <Text style={[styles.setupBannerText, { color: colors.textSecondary }]}>
                  Add your Gemini API key in Settings for voice transcription, gentle recasts, and
                  natural speech — or preview a sample conversation first.
                </Text>
              </View>
              <View style={styles.setupBannerButtons}>
                <Pressable
                  onPress={() => router.push('/settings')}
                  style={[styles.primaryMiniBtn, { backgroundColor: accent }]}>
                  <Text style={[styles.primaryMiniBtnText, { color: onAccentText }]}>
                    Add API Key
                  </Text>
                </Pressable>
                <Pressable
                  onPress={loadSampleJournal}
                  style={[
                    styles.secondaryMiniBtn,
                    {
                      backgroundColor: colors.backgroundPaper,
                      borderColor: colors.border,
                    },
                  ]}>
                  <Text style={[styles.secondaryMiniBtnText, { color: colors.text }]}>
                    Load sample chat
                  </Text>
                </Pressable>
              </View>
            </View>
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
              <Pressable onPress={() => setErrorBanner(null)} hitSlop={8}>
                <Ionicons name="close" size={18} color={colors.danger} />
              </Pressable>
            </View>
          ) : null}

          {/* Conversation Canvas */}
          <FlatList
            ref={listRef}
            data={activeConversation.messages}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.messagesList}
            ListFooterComponent={
              activeConversation.messages.length <= 1 ? (
                <View style={styles.starterFooterWrap}>
                  {showStarterLevelBanner ? (
                    <View
                      style={[
                        styles.levelCheckStarterBanner,
                        {
                          backgroundColor: softAccentBg,
                          borderColor: `${accent}40`,
                        },
                      ]}>
                      <Pressable
                        onPress={() => {
                          void stopAllAudioPlayback();
                          setLevelCheckOpen(true);
                        }}
                        style={styles.levelCheckStarterBody}
                        accessibilityRole="button"
                        accessibilityLabel={`Open 1-minute ${penpal.languageLabel} level check-in`}>
                        <Ionicons name="sparkles-outline" size={15} color={accent} />
                        <Text
                          style={[styles.levelCheckStarterText, { color: accent }]}>
                          Already know some {penpal.languageLabel}? Quick 1-min level check →
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() =>
                          setDismissedLevelCheck((prev) => ({
                            ...prev,
                            [activeLanguage]: true,
                          }))
                        }
                        hitSlop={8}
                        style={styles.levelCheckDismissBtn}
                        accessibilityRole="button"
                        accessibilityLabel="Dismiss level check-in suggestion">
                        <Ionicons name="close" size={14} color={accent} />
                      </Pressable>
                    </View>
                  ) : null}

                  <View style={styles.starterHintWrap}>
                    <Text style={[styles.starterHintText, { color: colors.textMuted }]}>
                      {penpal.starterPromptHint}
                    </Text>
                  </View>
                </View>
              ) : undefined
            }
            renderItem={({ item }) => (
              <TurnCard
                message={item}
                language={activeLanguage}
                showFurigana={settings.showFurigana}
                showMeaningByDefault={settings.showMeaningByDefault}
                showPronunciationTips={settings.showPronunciationTips}
                isPhraseSaved={(text) => isPhraseSaved(activeLanguage, text)}
                onToggleSavePhrase={(phrase) =>
                  toggleSavedPhrase({
                    ...phrase,
                    language: activeLanguage,
                    conversationId: activeConversation.id,
                  })
                }
              />
            )}
          />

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
            onClose={() => setSparksOpen(false)}
          />

          {/* Echo-First Step 1 / Step 2 Companion Strip */}
          {needsEchoStep && latestPenpalMessage ? (
            <View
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
                    Step 1 of 2 · Echo {penpal.name}’s line aloud
                  </Text>
                </View>

                <Pressable
                  onPress={() => {
                    void stopAllAudioPlayback();
                    setPlayingEchoAudio('none');
                    setEchoedMessageId(latestPenpalMessage.id);
                    setEchoBanner(null);
                  }}
                  hitSlop={6}
                  style={[styles.echoSkipBtn, { backgroundColor: colors.backgroundElement }]}
                  accessibilityRole="button"
                  accessibilityLabel="Skip echo step and go straight to reply">
                  <Text style={[styles.echoSkipText, { color: colors.textSecondary }]}>
                    Skip to reply
                  </Text>
                </Pressable>
              </View>

              <View style={styles.echoPromptRow}>
                <Text
                  style={[styles.echoPromptPreview, { color: colors.text }]}
                  numberOfLines={2}>
                  {latestPenpalMessage.text}
                </Text>

                <View style={styles.echoAudioBtns}>
                  <Pressable
                    onPress={() => void handlePlayEchoPrompt(false)}
                    style={[
                      styles.echoMiniBtn,
                      {
                        backgroundColor:
                          playingEchoAudio === 'prompt-normal' ? accent : softAccentBg,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Listen to ${penpal.name}'s line`}>
                    <Ionicons
                      name={playingEchoAudio === 'prompt-normal' ? 'stop' : 'volume-high-outline'}
                      size={12}
                      color={playingEchoAudio === 'prompt-normal' ? onAccentText : accent}
                    />
                    <Text
                      style={[
                        styles.echoMiniBtnText,
                        { color: playingEchoAudio === 'prompt-normal' ? onAccentText : accent },
                      ]}>
                      {playingEchoAudio === 'prompt-normal' ? 'Stop' : 'Listen'}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => void handlePlayEchoPrompt(true)}
                    style={[
                      styles.echoMiniBtn,
                      {
                        backgroundColor:
                          playingEchoAudio === 'prompt-slow'
                            ? accent
                            : colors.backgroundElement,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`Listen to ${penpal.name}'s line slowly`}>
                    <Text
                      style={[
                        styles.echoMiniBtnText,
                        {
                          color:
                            playingEchoAudio === 'prompt-slow'
                              ? onAccentText
                              : colors.textSecondary,
                        },
                      ]}>
                      0.75×
                    </Text>
                  </Pressable>
                </View>
              </View>
            </View>
          ) : echoBanner ? (
            <View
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
                    Step 2 of 2 · Great echo! Now reply in your own words
                  </Text>
                </View>

                <View style={styles.echoStep2Actions}>
                  {echoBanner.userAudioUri ? (
                    <Pressable
                      onPress={() => void handleReplayEchoUserAudio()}
                      style={[
                        styles.echoMiniBtn,
                        {
                          backgroundColor:
                            playingEchoAudio === 'user'
                              ? colors.sage
                              : colors.backgroundPaper,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="Replay your echo recording">
                      <Ionicons
                        name={playingEchoAudio === 'user' ? 'stop' : 'play'}
                        size={11}
                        color={playingEchoAudio === 'user' ? '#FFFFFF' : colors.sage}
                      />
                      <Text
                        style={[
                          styles.echoMiniBtnText,
                          {
                            color: playingEchoAudio === 'user' ? '#FFFFFF' : colors.sage,
                          },
                        ]}>
                        {playingEchoAudio === 'user' ? 'Stop' : 'Replay yours'}
                      </Text>
                    </Pressable>
                  ) : null}

                  <Pressable
                    onPress={() => {
                      void stopAllAudioPlayback();
                      setPlayingEchoAudio('none');
                      setEchoBanner(null);
                    }}
                    hitSlop={6}
                    accessibilityRole="button"
                    accessibilityLabel="Dismiss echo feedback banner">
                    <Ionicons name="close" size={15} color={colors.sage} />
                  </Pressable>
                </View>
              </View>

              <Text style={[styles.echoFeedbackText, { color: colors.text }]}>
                {echoBanner.feedback}
              </Text>

              {echoBanner.mouthTip ? (
                <View style={styles.echoMouthTipRow}>
                  <Ionicons name="ear-outline" size={12} color={colors.sage} />
                  <Text style={[styles.echoMouthTipText, { color: colors.textSecondary }]}>
                    {echoBanner.mouthTip}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {/* Bottom Push-to-Talk Mic Dock */}
          <PushToTalkDock
            language={activeLanguage}
            isProcessing={isProcessing}
            statusMessage={statusMessage}
            customMicHint={
              needsEchoStep
                ? `Step 1 · Hold or tap to echo ${penpal.name}'s line aloud`
                : echoBanner
                  ? `Step 2 · Hold or tap to reply to ${penpal.name}`
                  : undefined
            }
            sparksOpen={sparksOpen}
            onToggleSparks={() => setSparksOpen((prev) => !prev)}
            onRecordingChange={setIsRecording}
            onAudioRecorded={handleAudioRecorded}
            onSendText={handleSendText}
            onError={(msg) => setErrorBanner(msg)}
          />
        </View>

        <LetterTakeawaysModal
          visible={takeawaysOpen}
          letterTitle={activeConversation.title}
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
  subHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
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
  furiganaPillText: {
    fontSize: 11,
    fontWeight: '700',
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
  echoTogglePill: {
    height: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  echoToggleText: {
    fontSize: 11,
    fontWeight: '700',
  },
  takeawaysPill: {
    height: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  takeawaysCountText: {
    fontSize: 11,
    fontWeight: '700',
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
    borderWidth: 1,
    gap: Spacing.sm,
  },
  setupBannerCopy: {
    gap: 3,
  },
  setupBannerTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  setupBannerText: {
    fontSize: 12,
    lineHeight: 18,
  },
  setupBannerButtons: {
    flexDirection: 'row',
    gap: Spacing.sm,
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
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xl,
  },
  starterFooterWrap: {
    gap: Spacing.sm,
  },
  levelCheckStarterBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: Radius.md,
    borderWidth: 1,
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
  starterHintWrap: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
  },
  starterHintText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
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
});
