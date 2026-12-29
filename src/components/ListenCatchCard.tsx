import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { FuriganaText } from '@/components/FuriganaText';
import {
  AnimatedProgressBar,
  DirectionalCardSlide,
  RoundCompletePostcard,
  TactilePressable,
} from '@/components/Motion';
import { PenpalAvatar } from '@/components/PenpalAvatar';
import { getPenpalAccent, PENPALS } from '@/constants/penpals';
import { buildPracticeDeck } from '@/constants/practiceData';
import { Fonts, getPaperCardShadow, Radius, Spacing } from '@/constants/theme';
import { usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { speakWithDeviceVoice, stopAllAudioPlayback } from '@/services/speech';
import type { EchoPracticeItem, PenpalExpression } from '@/types/penpal';

function phraseKey(text: string): string {
  return text.trim().replace(/\s+/g, ' ').toLowerCase();
}

interface ListenCatchCardProps {
  practiceDeck?: EchoPracticeItem[];
  adaptiveKey?: string;
}

export function ListenCatchCard({
  practiceDeck,
  adaptiveKey,
}: ListenCatchCardProps = {}) {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const {
    settings,
    activeLanguage,
    phrases,
    learnerMemory,
    isPhraseSaved,
    toggleSavedPhrase,
  } = usePenpal();

  const penpal = PENPALS[activeLanguage];
  const accent = getPenpalAccent(activeLanguage, isDark);
  const onAccentText = isDark ? '#161412' : '#FFFFFF';
  const onAccentSubText = isDark ? 'rgba(22,20,18,0.75)' : 'rgba(255,255,255,0.85)';

  const activeLevel = settings.levels[activeLanguage] ?? 'seedling';
  const weakSoundHints = useMemo(
    () => learnerMemory[activeLanguage]?.weakSoundHints ?? [],
    [activeLanguage, learnerMemory],
  );
  const liveDeck = useMemo(
    () =>
      practiceDeck ??
      buildPracticeDeck(activeLanguage, phrases, {
        level: activeLevel,
        weakSoundHints,
      }),
    [activeLanguage, activeLevel, phrases, practiceDeck, weakSoundHints],
  );
  const resolvedAdaptiveKey =
    adaptiveKey ?? `${activeLanguage}|${activeLevel}|${weakSoundHints.join('|')}`;

  const [orderedKeys, setOrderedKeys] = useState<string[]>(() =>
    liveDeck.map((item) => phraseKey(item.text)),
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [roundComplete, setRoundComplete] = useState(false);
  const [slideDirection, setSlideDirection] = useState<-1 | 0 | 1>(0);
  const lastAdaptiveKeyRef = useRef<string>(resolvedAdaptiveKey);

  const liveByKey = useMemo(() => {
    const map = new Map<string, EchoPracticeItem>();
    for (const item of liveDeck) {
      map.set(phraseKey(item.text), item);
    }
    return map;
  }, [liveDeck]);

  useEffect(() => {
    const liveKeys = liveDeck.map((item) => phraseKey(item.text));
    if (lastAdaptiveKeyRef.current !== resolvedAdaptiveKey) {
      lastAdaptiveKeyRef.current = resolvedAdaptiveKey;
      setOrderedKeys(liveKeys);
      setCurrentIndex(0);
      setSlideDirection(0);
      setRoundComplete(false);
      return;
    }

    setOrderedKeys((prev) => {
      const liveKeySet = new Set(liveKeys);
      const kept = prev.filter((k) => liveKeySet.has(k));
      const keptSet = new Set(kept);
      const added = liveKeys.filter((k) => !keptSet.has(k));
      if (added.length === 0 && kept.length === prev.length) {
        return prev;
      }
      return [...added, ...kept];
    });
  }, [liveDeck, resolvedAdaptiveKey]);

  const deck = useMemo(() => {
    const ordered: EchoPracticeItem[] = [];
    for (const key of orderedKeys) {
      const found = liveByKey.get(key);
      if (found) ordered.push(found);
    }
    return ordered.length > 0 ? ordered : liveDeck;
  }, [liveByKey, liveDeck, orderedKeys]);

  const safeIndex = deck.length > 0 ? Math.min(currentIndex, deck.length - 1) : 0;
  const currentItem = deck[safeIndex] ?? liveDeck[0];
  const currentItemKey = currentItem ? phraseKey(currentItem.text) : '';

  const [revealed, setRevealed] = useState(false);
  const [meaningVisible, setMeaningVisible] = useState(settings.showMeaningByDefault);
  const [playingMode, setPlayingMode] = useState<'none' | 'normal' | 'slow'>('none');

  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      void stopAllAudioPlayback();
    };
  }, []);

  useEffect(() => {
    setRevealed(false);
    setMeaningVisible(settings.showMeaningByDefault);
    setPlayingMode('none');
  }, [currentItemKey, activeLanguage, settings.showMeaningByDefault]);

  const handlePlay = async (slow = false) => {
    if (!currentItem) return;
    const requested = slow ? 'slow' : 'normal';
    if (playingMode === requested) {
      await stopAllAudioPlayback();
      setPlayingMode('none');
      return;
    }

    setPlayingMode(requested);
    await speakWithDeviceVoice(currentItem.text, activeLanguage, {
      rate: slow ? 0.72 : 0.94,
      onFinish: () => {
        if (isMountedRef.current) {
          setPlayingMode((prev) => (prev === requested ? 'none' : prev));
        }
      },
    }).catch(() => {
      if (isMountedRef.current) setPlayingMode('none');
    });
  };

  const handleStep = async (delta: number) => {
    await stopAllAudioPlayback();
    if (delta > 0 && safeIndex >= deck.length - 1) {
      setRoundComplete(true);
      return;
    }
    if (deck.length <= 1) return;
    setSlideDirection(delta > 0 ? 1 : -1);
    setCurrentIndex((prev) => (prev + delta + deck.length) % deck.length);
  };

  const { warmedUpCount, naturalCount } = useMemo(() => {
    let warmed = 0;
    let natural = 0;
    for (const item of deck) {
      const matched = item.phraseId
        ? phrases.find((p) => p.id === item.phraseId)
        : phrases.find(
            (p) =>
              p.language === activeLanguage &&
              p.text.trim() === item.text.trim(),
          );
      if (matched?.familiarity === 'warming_up') warmed += 1;
      else if (matched?.familiarity === 'natural') natural += 1;
    }
    return { warmedUpCount: warmed, naturalCount: natural };
  }, [activeLanguage, deck, phrases]);

  if (!currentItem) {
    return null;
  }

  const saved = isPhraseSaved(activeLanguage, currentItem.text);
  const deckProgress = roundComplete
    ? 1
    : deck.length > 0
      ? (safeIndex + 1) / deck.length
      : 0;

  const listenExpression: PenpalExpression =
    playingMode !== 'none' ? 'talking' : revealed ? 'happy' : 'listening';

  return (
    <View style={styles.container}>
      {/* Top Meta Row + Animated Progress Bar */}
      <View style={styles.progressHeader}>
        <View style={styles.metaRow}>
          <View
            style={[
              styles.eyebrowPill,
              { backgroundColor: isDark ? penpal.accentSoftDark : penpal.accentSoft },
            ]}>
            <Ionicons name="ear-outline" size={12} color={accent} />
            <Text style={[styles.eyebrowPillText, { color: accent }]}>
              {ui.listen.badge}
            </Text>
          </View>
          <Text style={[styles.counterText, { color: colors.textMuted }]}>
            {fmt(ui.practice.counterOf, {
              current: roundComplete ? deck.length : safeIndex + 1,
              total: deck.length,
            })}
          </Text>
        </View>
        <AnimatedProgressBar
          progress={deckProgress}
          color={accent}
          trackColor={colors.backgroundElement}
        />
      </View>

      {roundComplete ? (
        <RoundCompletePostcard
          language={activeLanguage}
          penpalName={penpal.name}
          accent={accent}
          count={deck.length}
          warmedUpCount={warmedUpCount}
          naturalCount={naturalCount}
          onChatWithPenpal={() => {
            void stopAllAudioPlayback();
            router.navigate('/');
          }}
          onAnotherRound={() => {
            void stopAllAudioPlayback();
            setSlideDirection(0);
            setCurrentIndex(0);
            setRoundComplete(false);
          }}
        />
      ) : (
        <>
          <DirectionalCardSlide
            cardKey={`${activeLanguage}:${currentItemKey}`}
            direction={slideDirection}
            style={styles.slideStage}>
            {/* Large Audio Controls Card */}
            <View
              style={[
                styles.audioHeroCard,
                getPaperCardShadow(isDark),
                {
                  backgroundColor: colors.backgroundPaper,
                  borderColor: colors.border,
                },
              ]}>
              <View style={styles.penpalRow}>
                <PenpalAvatar language={activeLanguage} size={44} expression={listenExpression} />
          <View style={styles.penpalCopy}>
            <Text style={[styles.audioTitle, { color: colors.text }]}>
              {fmt(ui.listen.title, { name: penpal.name })}
            </Text>
            <Text style={[styles.audioSubtitle, { color: colors.textSecondary }]}>
              {ui.listen.subtitle}
            </Text>
          </View>
        </View>

        <View style={styles.bigControlsRow}>
          <TactilePressable
            onPress={() => void handlePlay(false)}
            accessibilityRole="button"
            accessibilityLabel={
              playingMode === 'normal'
                ? ui.common.stop
                : `${ui.common.listen} · ${ui.listen.naturalSpeed}`
            }
            style={[
              styles.bigListenBtn,
              {
                backgroundColor: accent,
              },
            ]}>
            <Ionicons
              name={playingMode === 'normal' ? 'stop' : 'volume-high'}
              size={22}
              color={onAccentText}
            />
            <View>
              <Text style={[styles.bigListenTitle, { color: onAccentText }]}>
                {playingMode === 'normal' ? ui.common.stop : ui.common.listen}
              </Text>
              <Text style={[styles.bigListenSub, { color: onAccentSubText }]}>
                {ui.listen.naturalSpeed}
              </Text>
            </View>
          </TactilePressable>

          <TactilePressable
            onPress={() => void handlePlay(true)}
            accessibilityRole="button"
            accessibilityLabel={
              playingMode === 'slow'
                ? ui.common.stop
                : `${ui.practice.listenSlow075} · ${ui.listen.gentlePace}`
            }
            style={[
              styles.bigSlowBtn,
              {
                backgroundColor:
                  playingMode === 'slow'
                    ? accent
                    : isDark
                      ? penpal.accentSoftDark
                      : penpal.accentSoft,
                borderColor: `${accent}40`,
              },
            ]}>
            <Ionicons
              name={playingMode === 'slow' ? 'stop' : 'ear-outline'}
              size={20}
              color={playingMode === 'slow' ? onAccentText : accent}
            />
            <View>
              <Text
                style={[
                  styles.bigSlowTitle,
                  { color: playingMode === 'slow' ? onAccentText : accent },
                ]}>
                {playingMode === 'slow' ? ui.common.stop : ui.practice.listenSlow075}
              </Text>
              <Text
                style={[
                  styles.bigSlowSub,
                  {
                    color:
                      playingMode === 'slow' ? onAccentSubText : colors.textSecondary,
                  },
                ]}>
                {ui.listen.gentlePace}
              </Text>
            </View>
          </TactilePressable>
        </View>
      </View>

      {/* Veiled / Revealed Stationery Card */}
      <View
        style={[
          styles.paperCard,
          getPaperCardShadow(isDark),
          {
            backgroundColor: colors.backgroundPaper,
            borderColor: revealed ? `${accent}45` : colors.border,
            borderLeftColor: revealed ? accent : colors.borderStrong,
          },
        ]}>
        {!revealed ? (
          <View style={styles.veiledState}>
            <View
              style={[
                styles.veilIconWrap,
                { backgroundColor: colors.backgroundElement },
              ]}>
              <Ionicons name="ear-outline" size={24} color={accent} />
            </View>
            <Text style={[styles.veiledTitle, { color: colors.text }]}>
              {ui.listen.veiledTitle}
            </Text>
            <Text style={[styles.veiledCopy, { color: colors.textSecondary }]}>
              {ui.listen.veiledCopy}
            </Text>
            <TactilePressable
              onPress={() => setRevealed(true)}
              accessibilityRole="button"
              style={[
                styles.revealBtn,
                {
                  backgroundColor: isDark ? penpal.accentSoftDark : penpal.accentSoft,
                  borderColor: `${accent}45`,
                },
              ]}>
              <Ionicons name="eye-outline" size={16} color={accent} />
              <Text style={[styles.revealBtnText, { color: accent }]}>
                {ui.listen.revealWords}
              </Text>
            </TactilePressable>
          </View>
        ) : (
          <View style={styles.revealedState}>
            <View style={styles.revealedHeader}>
              <Text style={[styles.revealedEyebrow, { color: colors.textMuted }]}>
                {ui.flashcards.eyebrowTapWord}
              </Text>
              <TactilePressable
                onPress={() => setRevealed(false)}
                accessibilityRole="button"
                hitSlop={6}
                style={styles.hideLink}>
                <Ionicons name="eye-off-outline" size={14} color={colors.textMuted} />
                <Text style={[styles.hideLinkText, { color: colors.textMuted }]}>
                  {ui.practice.veil}
                </Text>
              </TactilePressable>
            </View>

            <FuriganaText
              segments={currentItem.segments}
              language={activeLanguage}
              showFurigana={settings.showFurigana}
              fontSize={21}
              accentColor={accent}
            />

            <Text style={[styles.contextHint, { color: colors.textSecondary }]}>
              {currentItem.contextHint}
            </Text>

            {/* Collapsible Peek Meaning */}
            <View style={styles.meaningSection}>
              <TactilePressable
                onPress={() => setMeaningVisible((v) => !v)}
                accessibilityRole="button"
                style={styles.meaningToggle}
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
                <Text style={[styles.meaningText, { color: colors.text }]}>
                  {currentItem.meaning}
                </Text>
              ) : null}
            </View>

            {/* Save to Phrasebook Button */}
            <View style={[styles.saveFooter, { borderTopColor: colors.border }]}>
              <TactilePressable
                onPress={() =>
                  toggleSavedPhrase({
                    language: activeLanguage,
                    text: currentItem.text,
                    segments: currentItem.segments,
                    meaning: currentItem.meaning,
                    note: currentItem.contextHint,
                    source: 'practice',
                  })
                }
                accessibilityRole="button"
                style={[
                  styles.bookmarkBtn,
                  {
                    backgroundColor: saved
                      ? isDark
                        ? penpal.accentSoftDark
                        : penpal.accentSoft
                      : colors.backgroundElement,
                    borderColor: saved ? `${accent}50` : 'transparent',
                  },
                ]}>
                <Ionicons
                  name={saved ? 'bookmark' : 'bookmark-outline'}
                  size={15}
                  color={saved ? accent : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.bookmarkBtnText,
                    { color: saved ? accent : colors.textSecondary },
                  ]}>
                  {saved ? ui.flashcards.savedInPhrasebook : ui.flashcards.saveToPhrasebook}
                </Text>
              </TactilePressable>
            </View>
          </View>
        )}
          </View>
          </DirectionalCardSlide>

          {/* Prev / Next Navigation */}
          <View style={styles.stepperRow}>
            <TactilePressable
              haptic="selection"
              onPress={() => void handleStep(-1)}
              accessibilityRole="button"
              style={[
                styles.stepperBtn,
                {
                  backgroundColor: colors.backgroundPaper,
                  borderColor: colors.border,
                },
              ]}>
              <Ionicons name="chevron-back" size={16} color={colors.text} />
              <Text style={[styles.stepperBtnText, { color: colors.text }]}>
                {ui.common.previous}
              </Text>
            </TactilePressable>

            <Text style={[styles.stepperCounter, { color: colors.textMuted }]}>
              {safeIndex + 1} / {deck.length}
            </Text>

            <TactilePressable
              haptic="selection"
              onPress={() => void handleStep(1)}
              accessibilityRole="button"
              style={[
                styles.stepperBtn,
                {
                  backgroundColor: colors.backgroundPaper,
                  borderColor: colors.border,
                },
              ]}>
              <Text style={[styles.stepperBtnText, { color: colors.text }]}>
                {ui.common.next}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={colors.text} />
            </TactilePressable>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.md,
  },
  progressHeader: {
    gap: 6,
  },
  slideStage: {
    gap: Spacing.md,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  eyebrowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
  },
  eyebrowPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  counterText: {
    fontSize: 12,
    fontWeight: '600',
  },
  audioHeroCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  penpalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  avatarCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  penpalCopy: {
    flex: 1,
    gap: 2,
  },
  audioTitle: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  audioSubtitle: {
    fontSize: 12,
    lineHeight: 17,
  },
  bigControlsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: Spacing.sm,
  },
  bigListenBtn: {
    flex: 1.15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: 14,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
  },
  bigListenTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  bigListenSub: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 11,
    fontWeight: '500',
  },
  bigSlowBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingVertical: 14,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  bigSlowTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  bigSlowSub: {
    fontSize: 11,
    fontWeight: '500',
  },
  paperCard: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderLeftWidth: 4,
    padding: Spacing.lg,
  },
  veiledState: {
    alignItems: 'center',
    paddingVertical: Spacing.lg,
    gap: Spacing.sm,
  },
  veilIconWrap: {
    width: 48,
    height: 48,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  veiledTitle: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  veiledCopy: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    maxWidth: 280,
  },
  revealBtn: {
    marginTop: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  revealBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  revealedState: {
    gap: Spacing.sm,
  },
  revealedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  revealedEyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  hideLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  hideLinkText: {
    fontSize: 12,
    fontWeight: '500',
  },
  contextHint: {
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
  saveFooter: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.md,
    marginTop: Spacing.xs,
  },
  bookmarkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  bookmarkBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingTop: Spacing.xs,
  },
  stepperBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 10,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  stepperBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  stepperCounter: {
    fontSize: 12,
    fontWeight: '600',
  },
});
