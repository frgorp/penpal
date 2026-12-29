import { Ionicons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated from 'react-native-reanimated';

import { FuriganaText } from '@/components/FuriganaText';
import { AnimatedExpand, DRAWER_ENTERING, TactilePressable } from '@/components/Motion';
import { getPenpalAccent, PENPALS } from '@/constants/penpals';
import {
  buildClarificationHints,
  extractClarificationWords,
  OFFLINE_REPLY_SPARKS,
} from '@/constants/practiceData';
import { Fonts, Radius, Spacing } from '@/constants/theme';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { generateReplySparksWithGemini } from '@/services/geminiPractice';
import { speakWithDeviceVoice, stopAllAudioPlayback } from '@/services/speech';
import type {
  LanguageCode,
  NativeLanguageCode,
  ProficiencyLevel,
  ReplySpark,
  TurnMessage,
} from '@/types/penpal';

interface ReplySparksDrawerProps {
  visible: boolean;
  conversationId: string;
  language: LanguageCode;
  level: ProficiencyLevel;
  messages: TurnMessage[];
  scenarioContext?: string;
  nativeLanguage?: NativeLanguageCode;
  apiKey: string;
  chatModel: string;
  showFurigana: boolean;
  showMeaningByDefault: boolean;
  onInsertPrompt?: (text: string) => void;
  onClose: () => void;
}

function pickOfflineSparks(language: LanguageCode, seed: number): ReplySpark[] {
  const pool = OFFLINE_REPLY_SPARKS[language] ?? [];
  if (pool.length <= 3) {
    return pool;
  }
  const start = ((seed % pool.length) + pool.length) % pool.length;
  const picked: ReplySpark[] = [];
  for (let i = 0; i < 3; i += 1) {
    picked.push(pool[(start + i) % pool.length]);
  }
  return picked;
}

export function ReplySparksDrawer({
  visible,
  conversationId,
  language,
  level,
  messages,
  scenarioContext,
  nativeLanguage,
  apiKey,
  chatModel,
  showFurigana,
  showMeaningByDefault,
  onInsertPrompt,
  onClose,
}: ReplySparksDrawerProps) {
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const penpal = PENPALS[language];
  const accent = getPenpalAccent(language, isDark);
  const onAccentText = isDark ? '#161412' : '#FFFFFF';
  const hasApiKey = apiKey.trim().length > 0;

  const lastPenpalMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'penpal') {
        return messages[i];
      }
    }
    return undefined;
  }, [messages]);

  const conversationTurnKey = `${conversationId}:${language}:${lastPenpalMessage?.id ?? 'none'}:${messages.length}`;
  const cacheKey = `${conversationId}:${language}:${level}:${lastPenpalMessage?.id ?? 'none'}:${messages.length}:${nativeLanguage ?? 'en'}:${scenarioContext ?? ''}:${hasApiKey ? 'live' : 'offline'}`;

  const clarificationWords = useMemo(
    () => extractClarificationWords(lastPenpalMessage),
    [lastPenpalMessage],
  );

  const [selectedWordIndex, setSelectedWordIndex] = useState(0);
  const [level2Open, setLevel2Open] = useState(false);

  const [cachedKey, setCachedKey] = useState<string | null>(null);
  const [liveSparks, setLiveSparks] = useState<ReplySpark[] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [usedFallback, setUsedFallback] = useState(false);
  const [offlineSeed, setOfflineSeed] = useState(0);
  const [meaningVisibility, setMeaningVisibility] = useState<Record<string, boolean>>({});
  const [playingKey, setPlayingKey] = useState<string | null>(null);

  const requestCounterRef = useRef(0);
  const inFlightKeyRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  const bodyScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Collapse Level 2 and reset clarification word selection when conversation advances or language switches.
  useEffect(() => {
    setLevel2Open(false);
    setSelectedWordIndex(0);
  }, [conversationTurnKey]);

  // Reset cached contextual sparks whenever conversation, language, skill level, turn, or context changes.
  useEffect(() => {
    requestCounterRef.current += 1;
    inFlightKeyRef.current = null;
    setCachedKey(null);
    setLiveSparks(null);
    setIsLoading(false);
    setUsedFallback(false);
    setMeaningVisibility({});
    setPlayingKey(null);
  }, [cacheKey]);

  // Collapse Level 2 and reset active audio highlight whenever the drawer itself closes.
  useEffect(() => {
    if (!visible) {
      setLevel2Open(false);
      setPlayingKey(null);
    }
  }, [visible]);

  // Keep per-card meaning visibility aligned with the user's default preference when toggled in Settings.
  useEffect(() => {
    setMeaningVisibility({});
  }, [showMeaningByDefault]);

  const selectedWord =
    clarificationWords.length > 0
      ? clarificationWords[Math.min(selectedWordIndex, clarificationWords.length - 1)]
      : undefined;

  const clarificationHints = useMemo(
    () => buildClarificationHints(language, lastPenpalMessage, selectedWord),
    [language, lastPenpalMessage, selectedWord],
  );

  const fetchLiveSparks = useCallback(async () => {
    if (!hasApiKey) {
      setLiveSparks(null);
      setCachedKey(cacheKey);
      setUsedFallback(true);
      setOfflineSeed((prev) => prev + 1);
      return;
    }

    const requestId = requestCounterRef.current + 1;
    requestCounterRef.current = requestId;
    inFlightKeyRef.current = cacheKey;
    setIsLoading(true);
    setUsedFallback(false);
    setPlayingKey(null);

    try {
      const results = await generateReplySparksWithGemini({
        apiKey,
        model: chatModel,
        language,
        level,
        history: messages,
        scenarioContext,
        nativeLanguage,
      });

      if (!mountedRef.current || requestCounterRef.current !== requestId) {
        return;
      }

      if (results.length > 0) {
        setLiveSparks(results.slice(0, 3));
        setUsedFallback(false);
      } else {
        setLiveSparks(null);
        setUsedFallback(true);
      }
      setCachedKey(cacheKey);
    } catch {
      if (!mountedRef.current || requestCounterRef.current !== requestId) {
        return;
      }
      setLiveSparks(null);
      setUsedFallback(true);
      setCachedKey(cacheKey);
    } finally {
      if (requestCounterRef.current === requestId) {
        inFlightKeyRef.current = null;
        if (mountedRef.current) {
          setIsLoading(false);
        }
      }
    }
  }, [
    apiKey,
    cacheKey,
    chatModel,
    hasApiKey,
    language,
    level,
    messages,
    nativeLanguage,
    scenarioContext,
  ]);

  // Only fetch Level 2 Gemini reply inspiration when BOTH the drawer AND Level 2 are open.
  useEffect(() => {
    if (!visible || !level2Open) return;
    if (!hasApiKey) return;
    if (cachedKey === cacheKey || inFlightKeyRef.current === cacheKey) return;
    void fetchLiveSparks();
  }, [cacheKey, cachedKey, fetchLiveSparks, hasApiKey, level2Open, visible]);

  const displayedSparks = useMemo(() => {
    if (hasApiKey && liveSparks && liveSparks.length > 0 && cachedKey === cacheKey) {
      return liveSparks.slice(0, 3);
    }
    return pickOfflineSparks(language, offlineSeed);
  }, [cacheKey, cachedKey, hasApiKey, language, liveSparks, offlineSeed]);

  if (!visible) {
    return null;
  }

  const handleListen = async (key: string, text: string, rate: number) => {
    if (playingKey === key) {
      await stopAllAudioPlayback();
      setPlayingKey(null);
      return;
    }

    setPlayingKey(key);
    try {
      await speakWithDeviceVoice(text, language, {
        rate,
        onFinish: () => {
          setPlayingKey((prev) => (prev === key ? null : prev));
        },
      });
    } catch {
      setPlayingKey((prev) => (prev === key ? null : prev));
    }
  };

  const handleToggleMeaning = (key: string) => {
    setMeaningVisibility((prev) => {
      const current = prev[key] ?? showMeaningByDefault;
      return { ...prev, [key]: !current };
    });
  };

  const handleRefreshSparks = () => {
    if (isLoading) return;
    if (hasApiKey) {
      void fetchLiveSparks();
    } else {
      setPlayingKey(null);
      setOfflineSeed((prev) => prev + 1);
    }
  };

  const softAccentBg = isDark ? penpal.accentSoftDark : penpal.accentSoft;
  const listenLabel = ui.common.listen;
  const stopLabel = ui.common.stop;
  const peekMeaningLabel = ui.turnCard.peekMeaning;
  const hideMeaningLabel = ui.turnCard.hideMeaning;
  const levelLabel = ui.levels[level];
  const drawerHeaderTitle = fmt(ui.sparks.askInLanguage, {
    language: ui.languageNames[language],
  });
  const level2ToggleLabel = level2Open
    ? ui.sparks.hideReplyIdeas
    : ui.sparks.showReplyIdeas;
  const level2TitleLabel = ui.sparks.replyInspiration;
  const refreshLabel = ui.sparks.refresh;
  const askHowToSayPromptText = fmt(ui.sparks.askHowToSayPrompt, {
    language: ui.languageNames[language],
  });
  const askHowToSayStarterText = `${ui.sparks.askHowToSayStarter.replace(/[…]+$/, '').trimEnd()} `;

  return (
    <Animated.View
      entering={DRAWER_ENTERING}
      style={[
        styles.drawer,
        {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
        },
      ]}>
      {/* Drawer Header: Level 1 Focus */}
      <View style={styles.headerRow}>
        <View style={styles.headerTitleGroup}>
          <View style={[styles.sparkIconBadge, { backgroundColor: softAccentBg }]}>
            <Ionicons name="help-buoy-outline" size={14} color={accent} />
          </View>
          <View style={styles.headerTextWrap}>
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {drawerHeaderTitle}
            </Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>
              {fmt(ui.sparks.subtitle, { name: penpal.name })}
            </Text>
          </View>
        </View>

        <TactilePressable
          pressedScale={0.94}
          onPress={() => {
            void stopAllAudioPlayback();
            setLevel2Open(false);
            onClose();
          }}
          style={[styles.headerIconBtn, { backgroundColor: colors.backgroundElement }]}
          accessibilityRole="button"
          accessibilityLabel={ui.dock.a11yHideHints}>
          <Ionicons name="close" size={16} color={colors.textSecondary} />
        </TactilePressable>
      </View>

      <ScrollView
        ref={bodyScrollRef}
        style={styles.bodyScroll}
        contentContainerStyle={styles.bodyContent}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled>
        {/* Level 1: Compact Tutoring Chip ("Ask how to say … in <Language>?") */}
        {onInsertPrompt ? (
          <TactilePressable
            pressedScale={0.98}
            haptic="selection"
            onPress={() => {
              void stopAllAudioPlayback();
              setLevel2Open(false);
              onInsertPrompt(askHowToSayStarterText);
            }}
            style={[
              styles.askHowToSayChip,
              {
                backgroundColor: softAccentBg,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={`${ui.sparks.askHowToSayLabel}: ${askHowToSayPromptText}`}>
            <View
              style={[
                styles.askHowToSayIconWrap,
                { backgroundColor: colors.backgroundPaper },
              ]}>
              <Ionicons name="chatbubble-ellipses-outline" size={14} color={accent} />
            </View>
            <View style={styles.askHowToSayTextWrap}>
              <Text style={[styles.askHowToSayLabel, { color: accent }]} numberOfLines={1}>
                {ui.sparks.askHowToSayLabel}
              </Text>
              <Text
                style={[styles.askHowToSayPrompt, { color: colors.textSecondary }]}
                numberOfLines={2}>
                {askHowToSayPromptText}
              </Text>
            </View>
            <Ionicons name="create-outline" size={15} color={accent} />
          </TactilePressable>
        ) : (
          <View
            style={[
              styles.askHowToSayChip,
              {
                backgroundColor: softAccentBg,
              },
            ]}>
            <View
              style={[
                styles.askHowToSayIconWrap,
                { backgroundColor: colors.backgroundPaper },
              ]}>
              <Ionicons name="chatbubble-ellipses-outline" size={14} color={accent} />
            </View>
            <View style={styles.askHowToSayTextWrap}>
              <Text style={[styles.askHowToSayLabel, { color: accent }]} numberOfLines={1}>
                {ui.sparks.askHowToSayLabel}
              </Text>
              <Text
                style={[styles.askHowToSayPrompt, { color: colors.textSecondary }]}
                numberOfLines={2}>
                {askHowToSayPromptText}
              </Text>
            </View>
          </View>
        )}

        {/* Level 1: Clarification Word Chips */}
        {clarificationWords.length > 0 ? (
          <View style={styles.wordPickerSection}>
            <Text style={[styles.wordPickerLabel, { color: colors.textMuted }]}>
              {ui.sparks.askAboutWord}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.wordChipsRow}>
              {clarificationWords.map((word, idx) => {
                const isSelected = idx === Math.min(selectedWordIndex, clarificationWords.length - 1);
                return (
                  <TactilePressable
                    key={`${word.text}-${idx}`}
                    pressedScale={0.95}
                    onPress={() => setSelectedWordIndex(idx)}
                    style={[
                      styles.wordChip,
                      {
                        backgroundColor: isSelected ? accent : colors.backgroundPaper,
                        borderColor: isSelected ? accent : colors.border,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={fmt(ui.sparks.clarifyMeaningWord, { word: word.text })}>
                    <Text
                      style={[
                        styles.wordChipText,
                        { color: isSelected ? onAccentText : colors.text },
                      ]}
                      numberOfLines={1}>
                      {word.text}
                    </Text>
                  </TactilePressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {/* Level 1: 3 Clarification & Meaning Cards */}
        <View style={styles.cardsList}>
          {clarificationHints.map((hint) => {
            const key = `clarify-${hint.id}`;
            const isMeaningShown = meaningVisibility[key] ?? showMeaningByDefault;
            const isPlaying = playingKey === key;
            const hintLabel = ui.sparks.clarifyLabels[hint.kind];
            const hintMeaning =
              hint.kind === 'meaning'
                ? selectedWord?.text
                  ? fmt(ui.sparks.clarifyMeaningWord, { word: selectedWord.text })
                  : ui.sparks.clarifyMeaningGeneric
                : hint.kind === 'repeat'
                  ? ui.sparks.clarifyRepeatMeaning
                  : ui.sparks.clarifySlowerMeaning;

            return (
              <View
                key={hint.id}
                style={[
                  styles.hintCard,
                  {
                    backgroundColor: colors.backgroundPaper,
                    borderColor:
                      hint.kind === 'meaning' ? `${accent}42` : colors.border,
                  },
                ]}>
                <View style={styles.cardTopRow}>
                  <View style={[styles.vibePill, { backgroundColor: softAccentBg }]}>
                    <Text
                      style={[styles.vibePillText, { color: accent }]}
                      numberOfLines={1}>
                      {hintLabel}
                    </Text>
                  </View>

                  <TactilePressable
                    pressedScale={0.95}
                    onPress={() => void handleListen(key, hint.text, 0.85)}
                    style={[
                      styles.actionPill,
                      {
                        backgroundColor: isPlaying ? accent : softAccentBg,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={
                      isPlaying ? stopLabel : `${listenLabel}: ${hintLabel}`
                    }>
                    <Ionicons
                      name={isPlaying ? 'stop' : 'volume-high-outline'}
                      size={13}
                      color={isPlaying ? onAccentText : accent}
                    />
                    <Text
                      style={[
                        styles.actionPillText,
                        { color: isPlaying ? onAccentText : accent },
                      ]}>
                      {isPlaying ? stopLabel : listenLabel}
                    </Text>
                  </TactilePressable>
                </View>

                <FuriganaText
                  segments={hint.segments}
                  language={language}
                  showFurigana={showFurigana}
                  fontSize={15}
                  accentColor={accent}
                />

                <View style={styles.meaningWrap}>
                  <TactilePressable
                    pressedScale={0.96}
                    onPress={() => handleToggleMeaning(key)}
                    hitSlop={6}
                    style={styles.meaningToggle}>
                    <Ionicons
                      name={isMeaningShown ? 'eye-off-outline' : 'eye-outline'}
                      size={13}
                      color={colors.textMuted}
                    />
                    <Text style={[styles.meaningToggleText, { color: colors.textMuted }]}>
                      {isMeaningShown ? hideMeaningLabel : peekMeaningLabel}
                    </Text>
                  </TactilePressable>
                  {isMeaningShown ? (
                    <AnimatedExpand>
                      <Text style={[styles.meaningText, { color: colors.textSecondary }]}>
                        {hintMeaning}
                      </Text>
                    </AnimatedExpand>
                  ) : null}
                </View>
              </View>
            );
          })}
        </View>

        {/* Level 2 Progressive Toggle (Collapsed by default inside the drawer) */}
        <TactilePressable
          pressedScale={0.97}
          onPress={() => {
            setLevel2Open((prev) => {
              const next = !prev;
              if (next) {
                setTimeout(() => {
                  bodyScrollRef.current?.scrollToEnd({ animated: true });
                }, 60);
              }
              return next;
            });
          }}
          style={[
            styles.level2ToggleBtn,
            {
              backgroundColor: level2Open ? softAccentBg : colors.backgroundElement,
              borderColor: level2Open ? `${accent}45` : colors.border,
            },
          ]}
          accessibilityRole="button"
          accessibilityState={{ expanded: level2Open }}
          accessibilityLabel={level2ToggleLabel}>
          <View style={styles.level2ToggleLeft}>
            <Ionicons
              name={level2Open ? 'bulb' : 'bulb-outline'}
              size={14}
              color={level2Open ? accent : colors.textSecondary}
            />
            <Text
              style={[
                styles.level2ToggleText,
                { color: level2Open ? accent : colors.textSecondary },
              ]}>
              {level2ToggleLabel}
            </Text>
          </View>
          <Ionicons
            name={level2Open ? 'chevron-up' : 'chevron-down'}
            size={15}
            color={level2Open ? accent : colors.textMuted}
          />
        </TactilePressable>

        {/* Level 2: Reply Inspiration (only rendered & fetched when expanded) */}
        {level2Open ? (
          <AnimatedExpand style={styles.level2Section}>
            <View style={styles.level2HeaderRow}>
              <View style={styles.level2TitleGroup}>
                <Text style={[styles.level2Title, { color: colors.text }]}>
                  {level2TitleLabel}
                </Text>
                <View style={[styles.modeBadge, { backgroundColor: softAccentBg }]}>
                  <Text style={[styles.modeBadgeText, { color: accent }]} numberOfLines={1}>
                    {levelLabel}
                  </Text>
                </View>
                {!hasApiKey || usedFallback ? (
                  <View style={[styles.modeBadge, { backgroundColor: colors.backgroundElement }]}>
                    <Text style={[styles.modeBadgeText, { color: colors.textMuted }]}>
                      {ui.sparks.starterIdeas}
                    </Text>
                  </View>
                ) : null}
              </View>

              <TactilePressable
                pressedScale={0.95}
                onPress={handleRefreshSparks}
                disabled={isLoading}
                style={[
                  styles.refreshPill,
                  {
                    backgroundColor: colors.backgroundElement,
                    opacity: isLoading ? 0.55 : 1,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={refreshLabel}>
                <Ionicons name="refresh-outline" size={13} color={colors.textSecondary} />
                <Text style={[styles.refreshPillText, { color: colors.textSecondary }]}>
                  {refreshLabel}
                </Text>
              </TactilePressable>
            </View>

            <Text style={[styles.level2Subtitle, { color: colors.textMuted }]}>
              {ui.sparks.level2Subtitle}
            </Text>

            {isLoading ? (
              <View
                style={[
                  styles.loadingBox,
                  {
                    backgroundColor: colors.backgroundPaper,
                    borderColor: colors.border,
                  },
                ]}>
                <ActivityIndicator size="small" color={accent} />
                <Text style={[styles.loadingText, { color: colors.textSecondary }]}>
                  {fmt(ui.sparks.loadingSparks, { name: penpal.name })}
                </Text>
              </View>
            ) : (
              <View style={styles.cardsList}>
                {displayedSparks.map((spark, index) => {
                  const key = `spark-${index}-${spark.text}`;
                  const isMeaningShown = meaningVisibility[key] ?? showMeaningByDefault;
                  const isPlaying = playingKey === key;

                  return (
                    <View
                      key={key}
                      style={[
                        styles.hintCard,
                        {
                          backgroundColor: colors.backgroundPaper,
                          borderColor: colors.border,
                        },
                      ]}>
                      <View style={styles.cardTopRow}>
                        {spark.vibe ? (
                          <View style={[styles.vibePill, { backgroundColor: softAccentBg }]}>
                            <Text
                              style={[styles.vibePillText, { color: accent }]}
                              numberOfLines={1}>
                              {spark.vibe}
                            </Text>
                          </View>
                        ) : (
                          <View />
                        )}

                        <TactilePressable
                          pressedScale={0.95}
                          onPress={() => void handleListen(key, spark.text, 0.88)}
                          style={[
                            styles.actionPill,
                            {
                              backgroundColor: isPlaying ? accent : softAccentBg,
                            },
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={isPlaying ? stopLabel : listenLabel}>
                          <Ionicons
                            name={isPlaying ? 'stop' : 'volume-high-outline'}
                            size={13}
                            color={isPlaying ? onAccentText : accent}
                          />
                          <Text
                            style={[
                              styles.actionPillText,
                              { color: isPlaying ? onAccentText : accent },
                            ]}>
                            {isPlaying ? stopLabel : listenLabel}
                          </Text>
                        </TactilePressable>
                      </View>

                      <FuriganaText
                        segments={spark.segments}
                        language={language}
                        showFurigana={showFurigana}
                        fontSize={15}
                        accentColor={accent}
                      />

                      <View style={styles.meaningWrap}>
                        <TactilePressable
                          pressedScale={0.96}
                          onPress={() => handleToggleMeaning(key)}
                          hitSlop={6}
                          style={styles.meaningToggle}>
                          <Ionicons
                            name={isMeaningShown ? 'eye-off-outline' : 'eye-outline'}
                            size={13}
                            color={colors.textMuted}
                          />
                          <Text style={[styles.meaningToggleText, { color: colors.textMuted }]}>
                            {isMeaningShown ? hideMeaningLabel : peekMeaningLabel}
                          </Text>
                        </TactilePressable>
                        {isMeaningShown ? (
                          <AnimatedExpand>
                            <Text style={[styles.meaningText, { color: colors.textSecondary }]}>
                              {spark.meaning}
                            </Text>
                          </AnimatedExpand>
                        ) : null}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </AnimatedExpand>
        ) : null}
      </ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  drawer: {
    borderTopWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  headerTitleGroup: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  sparkIconBadge: {
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  title: {
    fontSize: 13,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  subtitle: {
    fontSize: 11,
    lineHeight: 15,
  },
  headerIconBtn: {
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyScroll: {
    maxHeight: 290,
  },
  bodyContent: {
    gap: Spacing.sm,
    paddingBottom: 4,
  },
  askHowToSayChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
  },
  askHowToSayIconWrap: {
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  askHowToSayTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  askHowToSayLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  askHowToSayPrompt: {
    fontSize: 11.5,
    lineHeight: 15,
  },
  wordPickerSection: {
    gap: 5,
  },
  wordPickerLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  wordChipsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: Spacing.sm,
  },
  wordChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    borderWidth: 1,
    maxWidth: 180,
  },
  wordChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  cardsList: {
    gap: Spacing.sm,
  },
  hintCard: {
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    gap: 6,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  vibePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
    maxWidth: 170,
  },
  vibePillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  actionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  actionPillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  meaningWrap: {
    gap: 3,
    marginTop: 1,
  },
  meaningToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
  },
  meaningToggleText: {
    fontSize: 11,
    fontWeight: '500',
  },
  meaningText: {
    fontSize: 12,
    lineHeight: 17,
    fontStyle: 'italic',
  },
  level2ToggleBtn: {
    borderRadius: Radius.pill,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  level2ToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  level2ToggleText: {
    fontSize: 12,
    fontWeight: '600',
  },
  level2Section: {
    gap: Spacing.xs + 2,
    paddingTop: 2,
  },
  level2HeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  level2TitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  level2Title: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  level2Subtitle: {
    fontSize: 11,
    lineHeight: 15,
  },
  modeBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  modeBadgeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  refreshPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  refreshPillText: {
    fontSize: 11,
    fontWeight: '600',
  },
  loadingBox: {
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  loadingText: {
    fontSize: 13,
    fontWeight: '500',
  },
});
