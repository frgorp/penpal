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
import { MomentBanner } from '@/components/MomentBanner';
import { PushToTalkDock } from '@/components/PushToTalkDock';
import { ReplySparksDrawer } from '@/components/ReplySparksDrawer';
import { TurnCard } from '@/components/TurnCard';
import {
  getVisibleLanguages,
  LEVEL_DESCRIPTIONS,
  PENPALS,
  supportsRubyReadings,
} from '@/constants/penpals';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { usePenpal } from '@/context/PenpalContext';
import { useTheme } from '@/hooks/use-theme';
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
import { fallbackSegmentText } from '@/services/penpalPrompt';
import { extractLetterTakeaways } from '@/services/practicePrompt';
import { playAudioUri, speakWithDeviceVoice, stopAllAudioPlayback } from '@/services/speech';
import type { LanguageCode, PendingTalkPrompt, TurnMessage } from '@/types/penpal';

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

  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [sparksOpen, setSparksOpen] = useState(false);
  const [takeawaysOpen, setTakeawaysOpen] = useState(false);
  const listRef = useRef<FlatList<TurnMessage>>(null);
  const handledPendingPromptRef = useRef<PendingTalkPrompt | null>(null);
  const pendingTalkPromptRef = useRef<PendingTalkPrompt | null>(pendingTalkPrompt);
  pendingTalkPromptRef.current = pendingTalkPrompt;

  const penpal = PENPALS[activeLanguage];
  const visibleLanguages = getVisibleLanguages(settings.unlockBonusLanguages);
  const isCompactSwitcher = visibleLanguages.length >= 5;
  const hasApiKey = settings.geminiApiKey.trim().length > 0;
  const currentLevel = settings.levels[activeLanguage];

  const takeaways = useMemo(
    () => extractLetterTakeaways(activeConversation.messages),
    [activeConversation.messages],
  );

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
  }, [activeConversation.id, activeLanguage]);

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
    if (!hasApiKey) {
      setErrorBanner('Add your Gemini API key in Settings so your penpal can listen and reply.');
      return;
    }

    const conversationId = activeConversation.id;
    const language = activeLanguage;
    const turnStamp = `${Date.now()}`;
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

  const handleSendText = async (userText: string) => {
    setErrorBanner(null);
    setSparksOpen(false);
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
          {/* Top Penpal Switcher */}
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
                    onPress={() => {
                      void stopAllAudioPlayback();
                      setSparksOpen(false);
                      setTakeawaysOpen(false);
                      setActiveLanguage(lang);
                    }}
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

          {/* Subtle Letter Title, Level & Reading Aid Ribbon */}
          <View style={styles.subHeader}>
            <Text style={[styles.letterTitle, { color: colors.text }]} numberOfLines={1}>
              {activeConversation.title}
            </Text>

            <View style={styles.headerActions}>
              <Pressable
                onPress={() => router.push('/settings')}
                style={[styles.levelPill, { backgroundColor: colors.backgroundElement }]}>
                <Text style={[styles.levelPillText, { color: colors.textSecondary }]}>
                  {LEVEL_DESCRIPTIONS[currentLevel].shortLabel}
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
                      backgroundColor: isDark ? penpal.accentSoftDark : penpal.accentSoft,
                      borderColor: `${penpal.accent}40`,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`View ${takeaways.totalCount} letter takeaways`}>
                  <Ionicons name="bookmarks-outline" size={13} color={penpal.accent} />
                  <Text style={[styles.takeawaysCountText, { color: penpal.accent }]}>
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

              <Pressable
                onPress={() => {
                  void stopAllAudioPlayback();
                  setSparksOpen(false);
                  setTakeawaysOpen(false);
                  startNewConversation(activeLanguage);
                }}
                style={[styles.iconPill, { backgroundColor: colors.backgroundElement }]}
                accessibilityLabel="Start a new letter">
                <Ionicons name="add" size={18} color={colors.text} />
              </Pressable>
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
                  borderColor: `${penpal.accent}48`,
                },
              ]}>
              <View style={styles.lensPromptHeader}>
                <View
                  style={[
                    styles.lensBadge,
                    {
                      backgroundColor: isDark ? penpal.accentSoftDark : penpal.accentSoft,
                    },
                  ]}>
                  <Ionicons name="scan-outline" size={12} color={penpal.accent} />
                  <Text style={[styles.lensBadgeText, { color: penpal.accent }]}>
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
                  accentColor={penpal.accent}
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
                      backgroundColor: penpal.accent,
                      opacity: isProcessing ? 0.6 : 1,
                    },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`Ask ${penpal.name} about this`}>
                  <Ionicons name="chatbubble-ellipses-outline" size={13} color="#FFFFFF" />
                  <Text style={styles.lensAskBtnText}>Ask {penpal.name}</Text>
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
                  backgroundColor: isDark ? penpal.accentSoftDark : penpal.accentSoft,
                  borderColor: `${penpal.accent}40`,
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
                  style={[styles.primaryMiniBtn, { backgroundColor: penpal.accent }]}>
                  <Text style={styles.primaryMiniBtnText}>Add API Key</Text>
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
                <View style={styles.starterHintWrap}>
                  <Text style={[styles.starterHintText, { color: colors.textMuted }]}>
                    {penpal.starterPromptHint}
                  </Text>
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
            apiKey={settings.geminiApiKey}
            chatModel={settings.chatModel}
            showFurigana={settings.showFurigana}
            showMeaningByDefault={settings.showMeaningByDefault}
            onClose={() => setSparksOpen(false)}
          />

          {/* Bottom Push-to-Talk Mic Dock */}
          <PushToTalkDock
            language={activeLanguage}
            isProcessing={isProcessing}
            statusMessage={statusMessage}
            sparksOpen={sparksOpen}
            onToggleSparks={() => setSparksOpen((prev) => !prev)}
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
    fontSize: 15,
    fontWeight: '600',
    fontFamily: Fonts?.serif,
  },
  levelPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  levelPillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  takeawaysPill: {
    height: 30,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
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
  starterHintWrap: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
  },
  starterHintText: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
});
