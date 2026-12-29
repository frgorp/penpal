import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { FuriganaText } from '@/components/FuriganaText';
import { AnimatedExpand, TactilePressable } from '@/components/Motion';
import { PenpalAvatar } from '@/components/PenpalAvatar';
import { getPenpalAccent, PENPALS } from '@/constants/penpals';
import { Fonts, getPaperCardShadow, Radius, Spacing } from '@/constants/theme';
import { usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { fallbackSegmentText } from '@/services/penpalPrompt';
import {
  playAudioUri,
  speakWithDeviceVoice,
  stopAllAudioPlayback,
  useSpeechStatus,
} from '@/services/speech';
import type {
  ExpressionKind,
  ExpressionNote,
  FluencyTier,
  KeyPhrase,
  LanguageCode,
  NativeLanguageCode,
  PracticeTarget,
  TextSegment,
  TurnMessage,
} from '@/types/penpal';

interface TurnCardProps {
  message: TurnMessage;
  language: LanguageCode;
  showFurigana: boolean;
  showMeaningByDefault: boolean;
  showPronunciationTips?: boolean;
  activePracticeMessageId?: string | null;
  onPracticeTarget?: (target: PracticeTarget, messageId: string) => void;
  onPressPenpalProfile?: () => void;
  isPhraseSaved: (text: string) => boolean;
  onToggleSavePhrase: (phrase: {
    text: string;
    segments: TextSegment[];
    meaning: string;
    note?: string;
    source: 'recast' | 'penpal' | 'spoken';
  }) => void;
}

function formatDuration(durationMs?: number): string {
  if (!durationMs || durationMs <= 0) return '';
  const totalSec = Math.max(1, Math.round(durationMs / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

const EXPRESSION_KIND_ICONS: Record<ExpressionKind, keyof typeof Ionicons.glyphMap> = {
  idiom: 'book-outline',
  concept: 'compass-outline',
  dialect: 'location-outline',
  slang: 'flame-outline',
  accent: 'musical-notes-outline',
};

const FLUENCY_TIERS: FluencyTier[] = [1, 2, 3, 4];

const STANDARD_ENGLISH_CONTRACTIONS: [RegExp, string][] = [
  [/\bi'm\b/g, 'i am'],
  [/\byou're\b/g, 'you are'],
  [/\bwe're\b/g, 'we are'],
  [/\bthey're\b/g, 'they are'],
  [/\bit's\b/g, 'it is'],
  [/\bthat's\b/g, 'that is'],
  [/\bthere's\b/g, 'there is'],
  [/\bwhat's\b/g, 'what is'],
  [/\bwho's\b/g, 'who is'],
  [/\bhow's\b/g, 'how is'],
  [/\blet's\b/g, 'let us'],
  [/\bdon't\b/g, 'do not'],
  [/\bdoesn't\b/g, 'does not'],
  [/\bdidn't\b/g, 'did not'],
  [/\bcan't\b/g, 'cannot'],
  [/\bwon't\b/g, 'will not'],
  [/\bisn't\b/g, 'is not'],
  [/\baren't\b/g, 'are not'],
  [/\bwasn't\b/g, 'was not'],
  [/\bweren't\b/g, 'were not'],
  [/\bhaven't\b/g, 'have not'],
  [/\bhasn't\b/g, 'has not'],
  [/\bwouldn't\b/g, 'would not'],
  [/\bcouldn't\b/g, 'could not'],
  [/\bshouldn't\b/g, 'should not'],
  [/\bi've\b/g, 'i have'],
  [/\byou've\b/g, 'you have'],
  [/\bwe've\b/g, 'we have'],
  [/\bthey've\b/g, 'they have'],
  [/\bi'll\b/g, 'i will'],
  [/\byou'll\b/g, 'you will'],
  [/\bwe'll\b/g, 'we will'],
  [/\bthey'll\b/g, 'they will'],
  [/\bi'd\b/g, 'i would'],
  [/\byou'd\b/g, 'you would'],
  [/\bwe'd\b/g, 'we would'],
];

function normalizeEnglishForMeaningMatch(raw: string): string {
  let normalized = raw
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[“”"]/g, ' ');
  for (const [pattern, expansion] of STANDARD_ENGLISH_CONTRACTIONS) {
    normalized = normalized.replace(pattern, expansion);
  }
  return normalized
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isRedundantIntraLingualMeaning(
  text: string,
  meaning: string | undefined,
  language: LanguageCode,
  nativeLanguage: NativeLanguageCode,
): boolean {
  if (!meaning || !meaning.trim()) return true;
  if (!language.startsWith('en-') || nativeLanguage !== 'en') return false;
  const normText = normalizeEnglishForMeaningMatch(text);
  const normMeaning = normalizeEnglishForMeaningMatch(meaning);
  return normText.length > 0 && normText === normMeaning;
}

function normalizePhraseForDedupe(raw: string): string {
  return raw
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\u3000.,!?。、！？「」『』'"’‘“”()（）·・\-—–~〜…]+/g, '')
    .trim();
}

function getFluencyTierColor(tier: FluencyTier, accent: string, isDark: boolean): string {
  switch (tier) {
    case 1:
      return isDark ? '#E4B166' : '#C98C3E';
    case 2:
      return isDark ? '#E3A14B' : '#B57424';
    case 3:
      return isDark ? '#68BFA7' : '#3F826F';
    case 4:
      return accent;
  }
}

export function TurnCard({
  message,
  language,
  showFurigana,
  showMeaningByDefault,
  showPronunciationTips = true,
  activePracticeMessageId = null,
  onPracticeTarget,
  onPressPenpalProfile,
  isPhraseSaved,
  onToggleSavePhrase,
}: TurnCardProps) {
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const { settings } = usePenpal();
  const penpal = PENPALS[language];
  const accent = getPenpalAccent(language, isDark);
  const softAccentBg = isDark ? penpal.accentSoftDark : penpal.accentSoft;
  const onAccentText = isDark ? '#161412' : '#FFFFFF';
  const [meaningVisible, setMeaningVisible] = useState(showMeaningByDefault);
  const [playingMode, setPlayingMode] = useState<'none' | 'normal' | 'slow'>('none');
  const [playingPracticeMode, setPlayingPracticeMode] = useState<'none' | 'normal' | 'slow'>(
    'none',
  );
  const speechStatus = useSpeechStatus();
  const isGeneratingSpeech =
    speechStatus.phase === 'generating' || speechStatus.phase === 'designing_voice';
  const [pronunciationExpanded, setPronunciationExpanded] = useState(false);
  const [playingCueWord, setPlayingCueWord] = useState(false);
  const [playingUpgrade, setPlayingUpgrade] = useState(false);
  const [expandedNotes, setExpandedNotes] = useState<Record<number, boolean>>({});
  const [playingNoteIndex, setPlayingNoteIndex] = useState<number | null>(null);
  const [keyPhrasesExpanded, setKeyPhrasesExpanded] = useState(false);

  const dedupedKeyPhrases = useMemo(() => {
    if (!message.keyPhrases || message.keyPhrases.length === 0) return [];
    const noteExpressions = new Set(
      (message.expressionNotes ?? [])
        .map((note) => normalizePhraseForDedupe(note.expression))
        .filter(Boolean),
    );
    const practiceNorm = message.practiceTarget?.text
      ? normalizePhraseForDedupe(message.practiceTarget.text)
      : '';
    if (practiceNorm) {
      noteExpressions.add(practiceNorm);
    }
    const seen = new Set<string>();
    return message.keyPhrases.filter((phrase) => {
      const normalized = normalizePhraseForDedupe(phrase.text);
      if (!normalized) return true;
      if (noteExpressions.has(normalized) || seen.has(normalized)) return false;
      seen.add(normalized);
      return true;
    });
  }, [message.expressionNotes, message.keyPhrases, message.practiceTarget?.text]);

  useEffect(() => {
    setMeaningVisible(showMeaningByDefault);
  }, [showMeaningByDefault]);

  useEffect(() => {
    setPlayingMode('none');
    setPlayingPracticeMode('none');
    setPronunciationExpanded(false);
    setPlayingCueWord(false);
    setPlayingUpgrade(false);
    setExpandedNotes({});
    setPlayingNoteIndex(null);
    setKeyPhrasesExpanded(false);
  }, [message.id]);

  const handlePlayMessage = async (slow = false) => {
    const requestedMode = slow ? 'slow' : 'normal';
    if (playingMode === requestedMode) {
      await stopAllAudioPlayback();
      setPlayingMode('none');
      return;
    }

    setPlayingPracticeMode('none');
    setPlayingMode(requestedMode);
    const finish = () => setPlayingMode('none');

    try {
      if (message.audioUri) {
        await playAudioUri(message.audioUri, {
          rate: slow ? 0.78 : 1.0,
          onFinish: finish,
        });
      } else {
        await speakWithDeviceVoice(message.text, language, {
          rate: slow ? 0.72 : 0.94,
          onFinish: finish,
        });
      }
    } catch {
      await speakWithDeviceVoice(message.text, language, {
        rate: slow ? 0.72 : 0.94,
        onFinish: finish,
      }).catch(finish);
    }
  };

  const handlePlayPracticeTarget = async (slow = false) => {
    if (!message.practiceTarget) return;
    const requestedMode = slow ? 'slow' : 'normal';
    if (playingPracticeMode === requestedMode) {
      await stopAllAudioPlayback();
      setPlayingPracticeMode('none');
      return;
    }

    setPlayingMode('none');
    setPlayingPracticeMode(requestedMode);
    const finish = () =>
      setPlayingPracticeMode((prev) => (prev === requestedMode ? 'none' : prev));

    try {
      await speakWithDeviceVoice(message.practiceTarget.text, language, {
        rate: slow ? 0.75 : 0.94,
        onFinish: finish,
      });
    } catch {
      finish();
    }
  };

  if (message.role === 'user') {
    const recastSaved = message.recast ? isPhraseSaved(message.recast.text) : false;
    const fluency = message.fluency;
    const upgradeSuggestion =
      fluency?.upgradeSuggestion &&
      fluency.upgradeSuggestion.text.trim().length > 0 &&
      fluency.upgradeSuggestion.text.trim() !== message.recast?.text.trim()
        ? fluency.upgradeSuggestion
        : undefined;
    const upgradeSaved = upgradeSuggestion ? isPhraseSaved(upgradeSuggestion.text) : false;
    const pronunciationCue =
      showPronunciationTips && message.inputMode === 'voice'
        ? message.pronunciationCue
        : undefined;
    const cueBg = isDark ? '#25202B' : '#F3EFF7';
    const cueAccent = isDark ? '#C3B1DC' : '#6B5785';
    const cuePillBg = isDark ? '#322B3B' : '#E7DFF1';

    const handleSpeakCueWord = async (targetWord: string) => {
      if (playingCueWord) {
        await stopAllAudioPlayback();
        setPlayingCueWord(false);
        return;
      }
      setPlayingCueWord(true);
      try {
        await speakWithDeviceVoice(targetWord, language, {
          rate: 0.8,
          onFinish: () => setPlayingCueWord(false),
        });
      } catch {
        setPlayingCueWord(false);
      }
    };

    const handleSpeakUpgrade = async (text: string) => {
      if (playingUpgrade) {
        await stopAllAudioPlayback();
        setPlayingUpgrade(false);
        return;
      }
      setPlayingUpgrade(true);
      try {
        await speakWithDeviceVoice(text, language, {
          rate: 0.88,
          onFinish: () => setPlayingUpgrade(false),
        });
      } catch {
        setPlayingUpgrade(false);
      }
    };

    return (
      <View style={styles.userWrapper}>
        <View
          style={[
            styles.userCard,
            getPaperCardShadow(isDark),
            {
              backgroundColor: colors.backgroundPaper,
              borderColor: colors.border,
            },
          ]}>
          <View style={styles.cardHeader}>
            <View style={styles.roleBadgeRow}>
              <Ionicons
                name={message.inputMode === 'text' ? 'create-outline' : 'mic-outline'}
                size={14}
                color={colors.textSecondary}
              />
              <Text style={[styles.roleLabel, { color: colors.textSecondary }]}>
                {ui.journal.sourceSpoken}
                {message.durationMs ? ` · ${formatDuration(message.durationMs)}` : ''}
              </Text>
            </View>

            {message.audioUri ? (
              <TactilePressable
                pressedScale={0.95}
                haptic="selection"
                onPress={() => handlePlayMessage(false)}
                accessibilityRole="button"
                accessibilityLabel={playingMode !== 'none' ? ui.common.stop : ui.common.listen}
                style={[
                  styles.smallPillButton,
                  {
                    backgroundColor:
                      playingMode !== 'none' ? softAccentBg : colors.backgroundElement,
                  },
                ]}>
                <Ionicons
                  name={playingMode !== 'none' ? 'stop' : 'play'}
                  size={12}
                  color={playingMode !== 'none' ? accent : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.smallPillLabel,
                    { color: playingMode !== 'none' ? accent : colors.textSecondary },
                  ]}>
                  {playingMode !== 'none' ? ui.common.stop : ui.common.listen}
                </Text>
              </TactilePressable>
            ) : null}
          </View>

          <FuriganaText
            segments={message.segments}
            language={language}
            showFurigana={showFurigana}
            fontSize={16}
            accentColor={accent}
          />

          {fluency ? (
            <View
              style={[
                styles.fluencyRow,
                {
                  backgroundColor: colors.backgroundElement,
                },
              ]}
              accessibilityLabel={fmt(ui.turnCard.a11ySpeakingVibe, {
                vibe: fluency.vibeLabel,
              })}>
              <View style={styles.fluencyBars}>
                {FLUENCY_TIERS.map((step) => {
                  const lit = step <= fluency.tier;
                  return (
                    <View
                      key={step}
                      style={[
                        styles.fluencyBar,
                        {
                          backgroundColor: lit
                            ? getFluencyTierColor(step, accent, isDark)
                            : colors.backgroundSelected,
                        },
                      ]}
                    />
                  );
                })}
              </View>
              <Text
                style={[
                  styles.fluencyVibeLabel,
                  { color: getFluencyTierColor(fluency.tier, accent, isDark) },
                ]}>
                {fluency.vibeLabel}
              </Text>
            </View>
          ) : null}

          {message.mixedLanguageBridges && message.mixedLanguageBridges.length > 0 ? (
            <View style={styles.bridgesRow}>
              {message.mixedLanguageBridges.map((bridge, idx) => (
                <TactilePressable
                  key={`${bridge.english}-${idx}`}
                  pressedScale={0.95}
                  haptic="selection"
                  onPress={() => speakWithDeviceVoice(bridge.target, language, { rate: 0.85 })}
                  accessibilityRole="button"
                  accessibilityLabel={`${ui.common.hear} ${bridge.target}`}
                  style={[
                    styles.bridgePill,
                    {
                      backgroundColor: colors.amberSoft,
                    },
                  ]}>
                  <Text style={[styles.bridgeEnglish, { color: colors.amber }]}>
                    {bridge.english}
                  </Text>
                  <Ionicons name="arrow-forward" size={11} color={colors.amber} />
                  <Text style={[styles.bridgeTarget, { color: colors.text }]}>
                    {bridge.target}
                  </Text>
                  <Ionicons name="volume-medium-outline" size={13} color={colors.amber} />
                </TactilePressable>
              ))}
            </View>
          ) : null}

          {message.recast ? (
            <View
              style={[
                styles.recastBox,
                {
                  backgroundColor: colors.sageSoft,
                },
              ]}>
              <View style={styles.recastHeader}>
                <View style={styles.roleBadgeRow}>
                  <Ionicons name="sparkles-outline" size={14} color={colors.sage} />
                  <Text style={[styles.recastLabel, { color: colors.sage }]}>
                    {ui.turnCard.naturally}
                  </Text>
                </View>

                <View style={styles.recastActions}>
                  <TactilePressable
                    pressedScale={0.94}
                    haptic="selection"
                    onPress={() =>
                      speakWithDeviceVoice(message.recast!.text, language, { rate: 0.88 })
                    }
                    style={styles.iconActionBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`${ui.common.hear} · ${ui.turnCard.naturally}`}>
                    <Ionicons name="volume-high-outline" size={16} color={colors.sage} />
                  </TactilePressable>
                  <TactilePressable
                    pressedScale={0.94}
                    haptic="selection"
                    onPress={() =>
                      onToggleSavePhrase({
                        text: message.recast!.text,
                        segments: message.recast!.segments,
                        meaning: message.recast!.meaning || message.meaning || '',
                        note: message.recast!.note,
                        source: 'recast',
                      })
                    }
                    style={styles.iconActionBtn}
                    accessibilityRole="button"
                    accessibilityLabel={
                      recastSaved ? ui.takeaways.saved : ui.takeaways.savePhrase
                    }>
                    <Ionicons
                      name={recastSaved ? 'bookmark' : 'bookmark-outline'}
                      size={16}
                      color={colors.sage}
                    />
                  </TactilePressable>
                </View>
              </View>

              <FuriganaText
                segments={message.recast.segments}
                language={language}
                showFurigana={showFurigana}
                fontSize={16}
                accentColor={colors.sage}
              />

              {message.recast.note ? (
                <Text style={[styles.recastNote, { color: colors.textSecondary }]}>
                  {message.recast.note}
                </Text>
              ) : null}
            </View>
          ) : null}

          {message.grammarTip ? (
            <View
              style={[
                styles.grammarTipBox,
                {
                  backgroundColor: colors.amberSoft,
                },
              ]}>
              <View style={styles.recastHeader}>
                <View style={styles.roleBadgeRow}>
                  <Ionicons name="bulb-outline" size={14} color={colors.amber} />
                  <Text style={[styles.recastLabel, { color: colors.amber }]}>
                    {ui.feedback.grammarNudge}
                  </Text>
                </View>

                {message.grammarTip.naturalSnippet ? (
                  <TactilePressable
                    pressedScale={0.94}
                    haptic="selection"
                    onPress={() =>
                      speakWithDeviceVoice(message.grammarTip!.naturalSnippet!, language, {
                        rate: 0.86,
                      })
                    }
                    style={styles.iconActionBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`${ui.common.hear} ${message.grammarTip.naturalSnippet}`}>
                    <Ionicons name="volume-high-outline" size={16} color={colors.amber} />
                  </TactilePressable>
                ) : null}
              </View>

              {message.grammarTip.spokenSnippet || message.grammarTip.naturalSnippet ? (
                <View style={styles.grammarDiffRow}>
                  {message.grammarTip.spokenSnippet ? (
                    <Text
                      style={[
                        styles.grammarSpokenPill,
                        {
                          backgroundColor: colors.backgroundPaper,
                          color: colors.textSecondary,
                        },
                      ]}>
                      {message.grammarTip.spokenSnippet}
                    </Text>
                  ) : null}
                  {message.grammarTip.spokenSnippet && message.grammarTip.naturalSnippet ? (
                    <Ionicons name="arrow-forward" size={12} color={colors.amber} />
                  ) : null}
                  {message.grammarTip.naturalSnippet ? (
                    <Text
                      style={[
                        styles.grammarNaturalPill,
                        {
                          backgroundColor: colors.backgroundPaper,
                          color: colors.text,
                        },
                      ]}>
                      {message.grammarTip.naturalSnippet}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              <Text style={[styles.grammarTipText, { color: colors.text }]}>
                {message.grammarTip.tip}
              </Text>
            </View>
          ) : null}

          {upgradeSuggestion ? (
            <View
              style={[
                styles.upgradeBox,
                {
                  backgroundColor: softAccentBg,
                },
              ]}>
              <View style={styles.recastHeader}>
                <View style={styles.roleBadgeRow}>
                  <Ionicons name="flame-outline" size={14} color={accent} />
                  <Text style={[styles.recastLabel, { color: accent }]}>
                    {ui.turnCard.soundMoreLocal}
                  </Text>
                </View>

                <View style={styles.recastActions}>
                  <TactilePressable
                    pressedScale={0.95}
                    haptic="selection"
                    onPress={() => void handleSpeakUpgrade(upgradeSuggestion.text)}
                    style={[
                      styles.upgradeListenPill,
                      {
                        backgroundColor: playingUpgrade ? accent : colors.backgroundPaper,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={
                      playingUpgrade
                        ? ui.common.stop
                        : `${ui.common.listen} · ${ui.turnCard.soundMoreLocal}`
                    }>
                    <Ionicons
                      name={playingUpgrade ? 'stop' : 'volume-high-outline'}
                      size={12}
                      color={playingUpgrade ? onAccentText : accent}
                    />
                    <Text
                      style={[
                        styles.upgradeListenText,
                        { color: playingUpgrade ? onAccentText : accent },
                      ]}>
                      {playingUpgrade ? ui.common.stop : ui.common.listen}
                    </Text>
                  </TactilePressable>

                  <TactilePressable
                    pressedScale={0.94}
                    haptic="selection"
                    onPress={() =>
                      onToggleSavePhrase({
                        text: upgradeSuggestion.text,
                        segments:
                          upgradeSuggestion.segments.length > 0
                            ? upgradeSuggestion.segments
                            : [{ text: upgradeSuggestion.text }],
                        meaning: upgradeSuggestion.meaning || message.meaning || '',
                        note: upgradeSuggestion.note,
                        source: 'recast',
                      })
                    }
                    style={styles.iconActionBtn}
                    accessibilityRole="button"
                    accessibilityLabel={
                      upgradeSaved ? ui.takeaways.saved : ui.takeaways.savePhrase
                    }>
                    <Ionicons
                      name={upgradeSaved ? 'bookmark' : 'bookmark-outline'}
                      size={16}
                      color={accent}
                    />
                  </TactilePressable>
                </View>
              </View>

              <FuriganaText
                segments={
                  upgradeSuggestion.segments.length > 0
                    ? upgradeSuggestion.segments
                    : [{ text: upgradeSuggestion.text }]
                }
                language={language}
                showFurigana={showFurigana}
                fontSize={16}
                accentColor={accent}
              />

              {upgradeSuggestion.meaning ? (
                <Text style={[styles.upgradeMeaning, { color: colors.textSecondary }]}>
                  {upgradeSuggestion.meaning}
                </Text>
              ) : null}

              {upgradeSuggestion.note ? (
                <Text style={[styles.recastNote, { color: colors.textSecondary }]}>
                  {upgradeSuggestion.note}
                </Text>
              ) : null}
            </View>
          ) : null}

          {pronunciationCue ? (
            pronunciationExpanded ? (
              <AnimatedExpand
                style={[
                  styles.pronunciationCard,
                  {
                    backgroundColor: cueBg,
                  },
                ]}>
                <TactilePressable
                  pressedScale={0.98}
                  haptic="selection"
                  onPress={() => setPronunciationExpanded(false)}
                  style={styles.pronunciationHeader}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: true }}
                  accessibilityLabel={`${ui.common.close} · ${ui.feedback.accentHint}`}>
                  <View style={styles.pronunciationHeaderLeft}>
                    <Ionicons name="ear-outline" size={14} color={cueAccent} />
                    <Text
                      style={[styles.pronunciationTitle, { color: cueAccent }]}
                      numberOfLines={1}>
                      {ui.feedback.accentHint} · {pronunciationCue.soundLabel}
                    </Text>
                  </View>
                  <Ionicons name="chevron-up" size={15} color={cueAccent} />
                </TactilePressable>

                <View style={styles.pronunciationWordRow}>
                  <Text style={[styles.pronunciationWord, { color: colors.text }]}>
                    {pronunciationCue.targetWord}
                  </Text>
                  <TactilePressable
                    pressedScale={0.95}
                    haptic="selection"
                    onPress={() => void handleSpeakCueWord(pronunciationCue.targetWord)}
                    style={[
                      styles.pronunciationHearBtn,
                      {
                        backgroundColor: playingCueWord ? cueAccent : cuePillBg,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`${ui.common.hear} ${pronunciationCue.targetWord}`}>
                    <Ionicons
                      name={playingCueWord ? 'stop' : 'volume-high-outline'}
                      size={13}
                      color={playingCueWord ? '#FFFFFF' : cueAccent}
                    />
                    <Text
                      style={[
                        styles.pronunciationHearText,
                        { color: playingCueWord ? '#FFFFFF' : cueAccent },
                      ]}>
                      {playingCueWord ? ui.common.stop : `${ui.common.hear} 0.8×`}
                    </Text>
                  </TactilePressable>
                </View>

                <Text style={[styles.pronunciationObserved, { color: colors.textSecondary }]}>
                  {pronunciationCue.whatWasHeard}
                </Text>

                <View
                  style={[
                    styles.mouthFeelBox,
                    {
                      backgroundColor: colors.backgroundPaper,
                    },
                  ]}>
                  <Text style={[styles.mouthFeelLabel, { color: cueAccent }]}>
                    {ui.turnCard.tryFeeling}
                  </Text>
                  <Text style={[styles.mouthFeelText, { color: colors.text }]}>
                    {pronunciationCue.mouthFeelCue}
                  </Text>
                </View>
              </AnimatedExpand>
            ) : (
              <TactilePressable
                pressedScale={0.96}
                haptic="selection"
                onPress={() => setPronunciationExpanded(true)}
                style={[
                  styles.pronunciationCollapsedPill,
                  {
                    backgroundColor: cueBg,
                  },
                ]}
                accessibilityRole="button"
                accessibilityState={{ expanded: false }}
                accessibilityLabel={`${ui.feedback.accentHint} · ${pronunciationCue.soundLabel}`}>
                <Ionicons name="ear-outline" size={13} color={cueAccent} />
                <Text
                  style={[styles.pronunciationPillLabel, { color: cueAccent }]}
                  numberOfLines={1}>
                  {ui.feedback.accentHint} · {pronunciationCue.soundLabel}
                </Text>
                <Ionicons name="chevron-down" size={13} color={cueAccent} />
              </TactilePressable>
            )
          ) : null}
        </View>
      </View>
    );
  }

  const handleSpeakNote = async (index: number, expression: string) => {
    if (playingNoteIndex === index) {
      await stopAllAudioPlayback();
      setPlayingNoteIndex(null);
      return;
    }
    setPlayingNoteIndex(index);
    try {
      await speakWithDeviceVoice(expression, language, {
        rate: 0.85,
        onFinish: () => {
          setPlayingNoteIndex((prev) => (prev === index ? null : prev));
        },
      });
    } catch {
      setPlayingNoteIndex((prev) => (prev === index ? null : prev));
    }
  };

  const toggleNoteExpanded = (index: number) => {
    setExpandedNotes((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  const keyPhraseToggleLabel =
    dedupedKeyPhrases.length === 1
      ? ui.talk.phraseToKeepSingle
      : fmt(ui.talk.phrasesToKeep, { count: dedupedKeyPhrases.length });

  return (
    <View style={styles.penpalWrapper}>
      <View
        style={[
          styles.penpalCard,
          getPaperCardShadow(isDark),
          {
            backgroundColor: colors.backgroundPaper,
            borderColor: colors.border,
            borderLeftColor: accent,
          },
        ]}>
        <View style={styles.cardHeader}>
          {onPressPenpalProfile ? (
            <TactilePressable
              pressedScale={0.97}
              haptic="selection"
              onPress={onPressPenpalProfile}
              accessibilityRole="button"
              accessibilityLabel={fmt(ui.profile.viewProfileA11y, { name: penpal.name })}
              style={styles.penpalIdentity}>
              <PenpalAvatar
                language={language}
                size={40}
                expression={
                  playingMode !== 'none' || playingPracticeMode !== 'none'
                    ? 'talking'
                    : (message.mood ?? 'happy')
                }
              />
              <View style={styles.penpalIdentityText}>
                <Text style={[styles.penpalName, { color: colors.text }]} numberOfLines={1}>
                  {penpal.name}
                </Text>
                <Text style={[styles.penpalCity, { color: colors.textMuted }]} numberOfLines={1}>
                  {penpal.city} · {ui.turnCard.tapWords}
                </Text>
              </View>
            </TactilePressable>
          ) : (
            <View style={styles.penpalIdentity}>
              <PenpalAvatar
                language={language}
                size={40}
                expression={
                  playingMode !== 'none' || playingPracticeMode !== 'none'
                    ? 'talking'
                    : (message.mood ?? 'happy')
                }
              />
              <View style={styles.penpalIdentityText}>
                <Text style={[styles.penpalName, { color: colors.text }]} numberOfLines={1}>
                  {penpal.name}
                </Text>
                <Text style={[styles.penpalCity, { color: colors.textMuted }]} numberOfLines={1}>
                  {penpal.city} · {ui.turnCard.tapWords}
                </Text>
              </View>
            </View>
          )}

          <View style={styles.audioControls}>
            <TactilePressable
              pressedScale={0.95}
              haptic="selection"
              onPress={() => handlePlayMessage(false)}
              accessibilityRole="button"
              accessibilityLabel={playingMode === 'normal' ? ui.common.stop : ui.common.listen}
              style={[
                styles.smallPillButton,
                {
                  backgroundColor:
                    playingMode === 'normal' ? accent : softAccentBg,
                },
              ]}>
              {playingMode === 'normal' && isGeneratingSpeech ? (
                <ActivityIndicator size="small" color={onAccentText} />
              ) : (
                <Ionicons
                  name={playingMode === 'normal' ? 'stop' : 'volume-high'}
                  size={13}
                  color={playingMode === 'normal' ? onAccentText : accent}
                />
              )}
              <Text
                style={[
                  styles.smallPillLabel,
                  { color: playingMode === 'normal' ? onAccentText : accent },
                ]}>
                {playingMode === 'normal'
                  ? isGeneratingSpeech
                    ? 'Gemini...'
                    : ui.common.stop
                  : ui.common.listen}
              </Text>
            </TactilePressable>

            <TactilePressable
              pressedScale={0.95}
              haptic="selection"
              onPress={() => handlePlayMessage(true)}
              accessibilityRole="button"
              accessibilityLabel={playingMode === 'slow' ? ui.common.stop : `${ui.common.slow} 0.75×`}
              style={[
                styles.smallPillButton,
                {
                  backgroundColor:
                    playingMode === 'slow' ? accent : colors.backgroundElement,
                },
              ]}>
              {playingMode === 'slow' && isGeneratingSpeech ? (
                <ActivityIndicator size="small" color={onAccentText} />
              ) : null}
              <Text
                style={[
                  styles.smallPillLabel,
                  { color: playingMode === 'slow' ? onAccentText : colors.textSecondary },
                ]}>
                0.75×
              </Text>
            </TactilePressable>
          </View>
        </View>

        <View style={styles.penpalBody}>
          <FuriganaText
            segments={message.segments}
            language={language}
            showFurigana={showFurigana}
            fontSize={18}
            accentColor={accent}
          />
        </View>

        {!isRedundantIntraLingualMeaning(
          message.text,
          message.meaning,
          language,
          settings.nativeLanguage,
        ) ? (
          <View style={styles.meaningSection}>
            <TactilePressable
              pressedScale={0.96}
              haptic="selection"
              onPress={() => setMeaningVisible((v) => !v)}
              style={styles.meaningToggle}
              accessibilityRole="button"
              accessibilityState={{ expanded: meaningVisible }}
              hitSlop={6}>
              <Ionicons
                name={meaningVisible ? 'eye-off-outline' : 'eye-outline'}
                size={14}
                color={colors.textMuted}
              />
              <Text style={[styles.meaningToggleText, { color: colors.textMuted }]}>
                {meaningVisible ? ui.turnCard.hideMeaning : ui.turnCard.peekMeaning}
              </Text>
            </TactilePressable>
            {meaningVisible ? (
              <AnimatedExpand>
                <Text style={[styles.meaningText, { color: colors.textSecondary }]}>
                  {message.meaning}
                </Text>
              </AnimatedExpand>
            ) : null}
          </View>
        ) : null}

        {message.practiceTarget ? (() => {
          const target = message.practiceTarget;
          const targetSegments =
            target.segments && target.segments.length > 0
              ? target.segments
              : fallbackSegmentText(target.text, language);
          const targetSaved = isPhraseSaved(target.text);
          const isActivePractice = activePracticeMessageId === message.id;
          const showTargetMeaning = !isRedundantIntraLingualMeaning(
            target.text,
            target.meaning,
            language,
            settings.nativeLanguage,
          );

          return (
            <View
              style={[
                styles.practiceTargetCard,
                {
                  backgroundColor: softAccentBg,
                  borderLeftColor: accent,
                },
              ]}>
              <View style={styles.practiceTargetHeader}>
                <View style={styles.roleBadgeRow}>
                  <Ionicons name="mic-outline" size={13} color={accent} />
                  <Text style={[styles.practiceTargetEyebrow, { color: accent }]}>
                    {ui.talk.trySayingLabel}
                  </Text>
                </View>

                <TactilePressable
                  pressedScale={0.94}
                  haptic="selection"
                  onPress={() =>
                    onToggleSavePhrase({
                      text: target.text,
                      segments: targetSegments,
                      meaning: target.meaning,
                      note: target.tip,
                      source: 'penpal',
                    })
                  }
                  hitSlop={6}
                  style={styles.iconActionBtn}
                  accessibilityRole="button"
                  accessibilityLabel={
                    targetSaved ? ui.takeaways.saved : ui.takeaways.savePhrase
                  }>
                  <Ionicons
                    name={targetSaved ? 'bookmark' : 'bookmark-outline'}
                    size={16}
                    color={accent}
                  />
                </TactilePressable>
              </View>

              <FuriganaText
                segments={targetSegments}
                language={language}
                showFurigana={showFurigana}
                fontSize={17}
                accentColor={accent}
              />

              {showTargetMeaning ? (
                <Text style={[styles.practiceTargetMeaning, { color: colors.textSecondary }]}>
                  {target.meaning}
                </Text>
              ) : null}

              {target.tip?.trim() ? (
                <Text style={[styles.practiceTargetTip, { color: colors.textMuted }]}>
                  {target.tip.trim()}
                </Text>
              ) : null}

              <View style={styles.practiceTargetActions}>
                <View style={styles.practiceTargetListenRow}>
                  <TactilePressable
                    pressedScale={0.95}
                    haptic="selection"
                    onPress={() => void handlePlayPracticeTarget(false)}
                    accessibilityRole="button"
                    accessibilityLabel={
                      playingPracticeMode === 'normal'
                        ? ui.common.stop
                        : `${ui.common.listen} ${target.text}`
                    }
                    style={[
                      styles.practiceListenPill,
                      {
                        backgroundColor:
                          playingPracticeMode === 'normal' ? accent : colors.backgroundPaper,
                      },
                    ]}>
                    {playingPracticeMode === 'normal' && isGeneratingSpeech ? (
                      <ActivityIndicator size="small" color={onAccentText} />
                    ) : (
                      <Ionicons
                        name={playingPracticeMode === 'normal' ? 'stop' : 'volume-high'}
                        size={12}
                        color={playingPracticeMode === 'normal' ? onAccentText : accent}
                      />
                    )}
                    <Text
                      style={[
                        styles.practiceListenLabel,
                        { color: playingPracticeMode === 'normal' ? onAccentText : accent },
                      ]}>
                      {playingPracticeMode === 'normal' ? ui.common.stop : ui.common.listen}
                    </Text>
                  </TactilePressable>

                  <TactilePressable
                    pressedScale={0.95}
                    haptic="selection"
                    onPress={() => void handlePlayPracticeTarget(true)}
                    accessibilityRole="button"
                    accessibilityLabel={
                      playingPracticeMode === 'slow'
                        ? ui.common.stop
                        : `${ui.common.slow} 0.75× ${target.text}`
                    }
                    style={[
                      styles.practiceListenPill,
                      {
                        backgroundColor:
                          playingPracticeMode === 'slow' ? accent : colors.backgroundPaper,
                      },
                    ]}>
                    {playingPracticeMode === 'slow' && isGeneratingSpeech ? (
                      <ActivityIndicator size="small" color={onAccentText} />
                    ) : null}
                    <Text
                      style={[
                        styles.practiceListenLabel,
                        {
                          color:
                            playingPracticeMode === 'slow'
                              ? onAccentText
                              : colors.textSecondary,
                        },
                      ]}>
                      0.75×
                    </Text>
                  </TactilePressable>
                </View>

                {onPracticeTarget ? (
                  <TactilePressable
                    depth="chunky"
                    haptic="light"
                    onPress={() => {
                      void stopAllAudioPlayback();
                      setPlayingMode('none');
                      setPlayingPracticeMode('none');
                      onPracticeTarget(target, message.id);
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isActivePractice }}
                    accessibilityLabel={`${ui.talk.trySayingCta}: ${target.text}`}
                    style={[
                      styles.practiceCtaButton,
                      {
                        backgroundColor: accent,
                        opacity: isActivePractice ? 0.92 : 1,
                      },
                    ]}>
                    <Ionicons
                      name={isActivePractice ? 'radio-button-on' : 'mic'}
                      size={13}
                      color={onAccentText}
                    />
                    <Text
                      style={[styles.practiceCtaLabel, { color: onAccentText }]}
                      numberOfLines={1}>
                      {ui.talk.trySayingCta}
                    </Text>
                  </TactilePressable>
                ) : null}
              </View>
            </View>
          );
        })() : null}

        {message.expressionNotes && message.expressionNotes.length > 0 ? (
          <View style={[styles.expressionNotesSection, { borderTopColor: colors.border }]}>
            <View style={styles.expressionPillsRow}>
              {message.expressionNotes.map((note: ExpressionNote, idx: number) => {
                const icon = EXPRESSION_KIND_ICONS[note.kind] ?? EXPRESSION_KIND_ICONS.concept;
                const kindLabel =
                  ui.turnCard.expressionKinds[note.kind] ?? ui.turnCard.expressionKinds.concept;
                const isOpen = Boolean(expandedNotes[idx]);
                return (
                  <TactilePressable
                    key={`${note.expression}-${idx}`}
                    pressedScale={0.95}
                    haptic="selection"
                    onPress={() => toggleNoteExpanded(idx)}
                    style={[
                      styles.expressionPill,
                      {
                        backgroundColor: isOpen ? softAccentBg : colors.backgroundElement,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: isOpen }}
                    accessibilityLabel={`${note.expression} · ${kindLabel}`}>
                    <Ionicons
                      name={icon}
                      size={12}
                      color={isOpen ? accent : colors.textSecondary}
                    />
                    <Text
                      style={[
                        styles.expressionPillWord,
                        { color: isOpen ? accent : colors.text },
                      ]}
                      numberOfLines={1}>
                      {note.expression}
                    </Text>
                    <Text
                      style={[
                        styles.expressionPillKind,
                        { color: isOpen ? accent : colors.textMuted },
                      ]}
                      numberOfLines={1}>
                      · {kindLabel}
                    </Text>
                    <Ionicons
                      name={isOpen ? 'chevron-up' : 'chevron-down'}
                      size={12}
                      color={isOpen ? accent : colors.textMuted}
                    />
                  </TactilePressable>
                );
              })}
            </View>

            {message.expressionNotes.map((note: ExpressionNote, idx: number) => {
              if (!expandedNotes[idx]) return null;
              const icon = EXPRESSION_KIND_ICONS[note.kind] ?? EXPRESSION_KIND_ICONS.concept;
              const kindLabel =
                ui.turnCard.expressionKinds[note.kind] ?? ui.turnCard.expressionKinds.concept;
              const noteSegments =
                note.segments && note.segments.length > 0
                  ? note.segments
                  : [{ text: note.expression }];
              const saved = isPhraseSaved(note.expression);
              const isPlaying = playingNoteIndex === idx;

              return (
                <AnimatedExpand
                  key={`expanded-${note.expression}-${idx}`}
                  style={[
                    styles.expressionCard,
                    {
                      backgroundColor: colors.backgroundElement,
                    },
                  ]}>
                  <View style={styles.expressionCardHeader}>
                    <View style={[styles.expressionKindBadge, { backgroundColor: softAccentBg }]}>
                      <Ionicons name={icon} size={11} color={accent} />
                      <Text style={[styles.expressionKindBadgeText, { color: accent }]}>
                        {kindLabel}
                      </Text>
                    </View>

                    <View style={styles.recastActions}>
                      <TactilePressable
                        pressedScale={0.95}
                        haptic="selection"
                        onPress={() => void handleSpeakNote(idx, note.expression)}
                        style={[
                          styles.upgradeListenPill,
                          {
                            backgroundColor: isPlaying ? accent : colors.backgroundPaper,
                          },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={
                          isPlaying ? ui.common.stop : `${ui.common.listen} ${note.expression}`
                        }>
                        <Ionicons
                          name={isPlaying ? 'stop' : 'volume-high-outline'}
                          size={12}
                          color={isPlaying ? onAccentText : accent}
                        />
                        <Text
                          style={[
                            styles.upgradeListenText,
                            { color: isPlaying ? onAccentText : accent },
                          ]}>
                          {isPlaying ? ui.common.stop : ui.common.listen}
                        </Text>
                      </TactilePressable>

                      <TactilePressable
                        pressedScale={0.94}
                        haptic="selection"
                        onPress={() =>
                          onToggleSavePhrase({
                            text: note.expression,
                            segments: noteSegments,
                            meaning:
                              note.everydayEquivalent ||
                              note.literalMeaning ||
                              note.explanation,
                            note: note.explanation,
                            source: 'penpal',
                          })
                        }
                        style={styles.iconActionBtn}
                        accessibilityRole="button"
                        accessibilityLabel={
                          saved ? ui.takeaways.saved : ui.takeaways.savePhrase
                        }>
                        <Ionicons
                          name={saved ? 'bookmark' : 'bookmark-outline'}
                          size={16}
                          color={saved ? accent : colors.textSecondary}
                        />
                      </TactilePressable>
                    </View>
                  </View>

                  <FuriganaText
                    segments={noteSegments}
                    language={language}
                    showFurigana={showFurigana}
                    fontSize={16}
                    accentColor={accent}
                  />

                  {note.literalMeaning ? (
                    <Text style={[styles.expressionLiteral, { color: colors.textMuted }]}>
                      {ui.turnCard.literally} “
                      {note.literalMeaning
                        .trim()
                        .replace(/^literally:?\s*/i, '')
                        .replace(/^[“”"']+|[“”"']+$/g, '')}
                      ”
                    </Text>
                  ) : null}

                  <Text style={[styles.expressionExplanation, { color: colors.textSecondary }]}>
                    {note.explanation}
                  </Text>

                  {note.everydayEquivalent ? (
                    <View
                      style={[
                        styles.expressionEquivBox,
                        {
                          backgroundColor: colors.backgroundPaper,
                        },
                      ]}>
                      <Text style={[styles.expressionEquivLabel, { color: colors.textMuted }]}>
                        {ui.turnCard.everyday}
                      </Text>
                      <Text style={[styles.expressionEquivText, { color: colors.text }]}>
                        {note.everydayEquivalent}
                      </Text>
                    </View>
                  ) : null}
                </AnimatedExpand>
              );
            })}
          </View>
        ) : null}

        {dedupedKeyPhrases.length > 0 ? (
          <View style={[styles.keyPhrasesSection, { borderTopColor: colors.border }]}>
            <TactilePressable
              pressedScale={0.97}
              haptic="selection"
              onPress={() => setKeyPhrasesExpanded((prev) => !prev)}
              style={styles.keyPhrasesToggle}
              accessibilityRole="button"
              accessibilityState={{ expanded: keyPhrasesExpanded }}
              accessibilityLabel={keyPhraseToggleLabel}
              hitSlop={6}>
              <Ionicons
                name={keyPhrasesExpanded ? 'bookmark' : 'bookmark-outline'}
                size={13}
                color={keyPhrasesExpanded ? accent : colors.textMuted}
              />
              <Text
                style={[
                  styles.keyPhrasesToggleText,
                  { color: keyPhrasesExpanded ? accent : colors.textMuted },
                ]}>
                {keyPhraseToggleLabel}
              </Text>
              <Ionicons
                name={keyPhrasesExpanded ? 'chevron-up' : 'chevron-down'}
                size={13}
                color={keyPhrasesExpanded ? accent : colors.textMuted}
              />
            </TactilePressable>

            {keyPhrasesExpanded ? (
              <AnimatedExpand style={styles.keyPhrasesList}>
                {dedupedKeyPhrases.map((phrase: KeyPhrase, idx: number) => {
                  const saved = isPhraseSaved(phrase.text);
                  return (
                    <View
                      key={`${phrase.text}-${idx}`}
                      style={[
                        styles.phraseChip,
                        {
                          backgroundColor: saved ? softAccentBg : colors.backgroundElement,
                        },
                      ]}>
                      <TactilePressable
                        pressedScale={0.97}
                        haptic="selection"
                        onPress={() => speakWithDeviceVoice(phrase.text, language, { rate: 0.85 })}
                        accessibilityRole="button"
                        accessibilityLabel={`${ui.common.hear} ${phrase.text}`}
                        style={styles.phraseChipBody}>
                        <Text style={[styles.phraseChipText, { color: colors.text }]}>
                          {phrase.text}
                        </Text>
                        <Text style={[styles.phraseChipMeaning, { color: colors.textSecondary }]}>
                          {phrase.meaning}
                        </Text>
                      </TactilePressable>
                      <TactilePressable
                        pressedScale={0.94}
                        haptic="selection"
                        onPress={() =>
                          onToggleSavePhrase({
                            text: phrase.text,
                            segments: phrase.segments,
                            meaning: phrase.meaning,
                            source: 'penpal',
                          })
                        }
                        hitSlop={8}
                        style={styles.phraseSaveBtn}
                        accessibilityRole="button"
                        accessibilityLabel={
                          saved ? ui.takeaways.saved : ui.takeaways.savePhrase
                        }>
                        <Ionicons
                          name={saved ? 'bookmark' : 'bookmark-outline'}
                          size={16}
                          color={saved ? accent : colors.textSecondary}
                        />
                      </TactilePressable>
                    </View>
                  );
                })}
              </AnimatedExpand>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  userWrapper: {
    paddingLeft: Spacing.lg,
    marginBottom: Spacing.md,
  },
  userCard: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  penpalWrapper: {
    paddingRight: Spacing.sm,
    marginBottom: Spacing.md,
  },
  penpalCard: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 4,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  roleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  roleLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  penpalIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
    minWidth: 0,
  },
  penpalIdentityText: {
    flex: 1,
    minWidth: 0,
  },
  avatarCircle: {
    width: 34,
    height: 34,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  penpalName: {
    fontSize: 14,
    fontWeight: '700',
  },
  penpalCity: {
    fontSize: 11,
  },
  audioControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  smallPillButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  smallPillLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  penpalBody: {
    paddingTop: 2,
  },
  bridgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  bridgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  bridgeEnglish: {
    fontSize: 12,
    fontWeight: '600',
  },
  bridgeTarget: {
    fontSize: 13,
    fontWeight: '600',
  },
  recastBox: {
    marginTop: Spacing.xs,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 6,
  },
  recastHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  recastLabel: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  recastActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconActionBtn: {
    padding: 4,
  },
  recastNote: {
    fontSize: 12,
    lineHeight: 17,
  },
  grammarTipBox: {
    marginTop: Spacing.xs,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    gap: 6,
  },
  grammarDiffRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  grammarSpokenPill: {
    fontSize: 12,
    fontWeight: '500',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.sm,
    overflow: 'hidden',
  },
  grammarNaturalPill: {
    fontSize: 13,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.sm,
    overflow: 'hidden',
  },
  grammarTipText: {
    fontSize: 12,
    lineHeight: 18,
  },
  pronunciationCollapsedPill: {
    marginTop: 2,
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  pronunciationPillLabel: {
    fontSize: 12,
    fontWeight: '600',
    flexShrink: 1,
  },
  pronunciationCard: {
    marginTop: Spacing.xs,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 8,
  },
  pronunciationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  pronunciationHeaderLeft: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pronunciationTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.15,
    flexShrink: 1,
  },
  pronunciationWordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  pronunciationWord: {
    fontSize: 16,
    fontWeight: '700',
    flexShrink: 1,
  },
  pronunciationHearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  pronunciationHearText: {
    fontSize: 12,
    fontWeight: '600',
  },
  pronunciationObserved: {
    fontSize: 13,
    lineHeight: 19,
  },
  mouthFeelBox: {
    borderRadius: Radius.sm + 2,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 3,
  },
  mouthFeelLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  mouthFeelText: {
    fontSize: 13,
    lineHeight: 19,
  },
  meaningSection: {
    marginTop: 2,
    gap: 4,
  },
  meaningToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
  },
  meaningToggleText: {
    fontSize: 12,
    fontWeight: '500',
  },
  meaningText: {
    fontSize: 14,
    lineHeight: 20,
    fontStyle: 'italic',
  },
  keyPhrasesSection: {
    marginTop: Spacing.xs,
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  keyPhrasesToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
  },
  keyPhrasesToggleText: {
    fontSize: 12,
    fontWeight: '600',
  },
  keyPhrasesList: {
    gap: 6,
  },
  phraseChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    gap: Spacing.sm,
  },
  phraseChipBody: {
    flex: 1,
    gap: 2,
  },
  phraseChipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  phraseChipMeaning: {
    fontSize: 12,
  },
  phraseSaveBtn: {
    padding: 4,
  },
  fluencyRow: {
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.md,
  },
  fluencyBars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 0,
  },
  fluencyBar: {
    width: 15,
    height: 5,
    borderRadius: Radius.pill,
  },
  fluencyVibeLabel: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
  upgradeBox: {
    marginTop: Spacing.xs,
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 6,
  },
  upgradeListenPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  upgradeListenText: {
    fontSize: 11,
    fontWeight: '600',
  },
  upgradeMeaning: {
    fontSize: 12,
    lineHeight: 17,
    fontStyle: 'italic',
  },
  expressionNotesSection: {
    marginTop: Spacing.xs,
    paddingTop: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  expressionPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  expressionPill: {
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  expressionPillWord: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
  expressionPillKind: {
    fontSize: 11,
    fontWeight: '500',
    flexShrink: 1,
  },
  expressionCard: {
    borderRadius: Radius.md,
    padding: Spacing.md,
    gap: 6,
  },
  expressionCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  expressionKindBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  expressionKindBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.25,
    textTransform: 'uppercase',
  },
  expressionLiteral: {
    fontSize: 12,
    fontStyle: 'italic',
    lineHeight: 17,
  },
  expressionExplanation: {
    fontSize: 13,
    lineHeight: 19,
  },
  expressionEquivBox: {
    marginTop: 2,
    borderRadius: Radius.sm + 2,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 2,
  },
  expressionEquivLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.35,
  },
  expressionEquivText: {
    fontSize: 13,
    fontWeight: '600',
  },
  practiceTargetCard: {
    marginTop: Spacing.xs,
    borderRadius: Radius.md,
    borderLeftWidth: 3,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    gap: 6,
  },
  practiceTargetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  practiceTargetEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.25,
    textTransform: 'uppercase',
  },
  practiceTargetMeaning: {
    fontSize: 13,
    lineHeight: 18,
  },
  practiceTargetTip: {
    fontSize: 12,
    lineHeight: 17,
  },
  practiceTargetActions: {
    marginTop: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  practiceTargetListenRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  practiceListenPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  practiceListenLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  practiceCtaButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  practiceCtaLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
});
