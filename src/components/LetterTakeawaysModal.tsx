import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { FuriganaText } from '@/components/FuriganaText';
import { AnimatedSheet } from '@/components/Motion';
import { getPenpalAccent, PENPALS } from '@/constants/penpals';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { fallbackSegmentText } from '@/services/penpalPrompt';
import type { LetterTakeaways } from '@/services/practicePrompt';
import { speakWithDeviceVoice, stopAllAudioPlayback } from '@/services/speech';
import type { LanguageCode, TextSegment } from '@/types/penpal';

interface SaveablePhrasePayload {
  text: string;
  segments: TextSegment[];
  meaning: string;
  note?: string;
  source: 'recast' | 'penpal' | 'spoken';
}

interface LetterTakeawaysModalProps {
  visible: boolean;
  letterTitle: string;
  language: LanguageCode;
  takeaways: LetterTakeaways;
  showFurigana: boolean;
  isPhraseSaved: (text: string) => boolean;
  onToggleSavePhrase: (phrase: SaveablePhrasePayload) => void;
  onPracticeAloud: () => void;
  onClose: () => void;
}

export function LetterTakeawaysModal({
  visible,
  letterTitle,
  language,
  takeaways,
  showFurigana,
  isPhraseSaved,
  onToggleSavePhrase,
  onPracticeAloud,
  onClose,
}: LetterTakeawaysModalProps) {
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const penpal = PENPALS[language];
  const accent = getPenpalAccent(language, isDark);
  const softAccentBg = isDark ? penpal.accentSoftDark : penpal.accentSoft;
  const onAccentText = isDark ? '#161412' : '#FFFFFF';

  const [playingKey, setPlayingKey] = useState<string | null>(null);

  const allSaveableItems = useMemo(() => {
    const items: SaveablePhrasePayload[] = [];
    const seen = new Set<string>();

    const addUnique = (payload: SaveablePhrasePayload) => {
      const normalized = payload.text.trim();
      if (!normalized || seen.has(normalized)) return;
      seen.add(normalized);
      items.push({ ...payload, text: normalized });
    };

    for (const bridge of takeaways.bridges) {
      addUnique({
        text: bridge.target,
        segments:
          bridge.segments && bridge.segments.length > 0
            ? bridge.segments
            : fallbackSegmentText(bridge.target, language),
        meaning: bridge.english,
        note: `Bridged from “${bridge.english}”`,
        source: 'spoken',
      });
    }

    for (const recast of takeaways.recasts) {
      addUnique({
        text: recast.text,
        segments: recast.segments,
        meaning: recast.meaning,
        note: recast.note,
        source: 'recast',
      });
    }

    for (const phrase of takeaways.keyPhrases) {
      addUnique({
        text: phrase.text,
        segments: phrase.segments,
        meaning: phrase.meaning,
        source: 'penpal',
      });
    }

    return items;
  }, [language, takeaways]);

  const unsavedItems = useMemo(
    () => allSaveableItems.filter((item) => !isPhraseSaved(item.text)),
    [allSaveableItems, isPhraseSaved],
  );

  const handleSpeak = async (key: string, text: string, rate = 0.86) => {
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

  const handleSaveAll = () => {
    const toggled = new Set<string>();
    for (const item of unsavedItems) {
      if (toggled.has(item.text)) continue;
      toggled.add(item.text);
      onToggleSavePhrase(item);
    }
  };

  const handleClose = () => {
    void stopAllAudioPlayback();
    setPlayingKey(null);
    onClose();
  };

  const handlePractice = () => {
    void stopAllAudioPlayback();
    setPlayingKey(null);
    onPracticeAloud();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}>
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handleClose}
          accessibilityLabel={ui.common.close}
        />

        <AnimatedSheet
          style={[
            styles.sheet,
            {
              backgroundColor: colors.backgroundPaper,
              borderColor: colors.border,
              shadowColor: colors.shadow,
            },
          ]}>
          {/* Header */}
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={styles.headerText}>
              <View style={[styles.kickerBadge, { backgroundColor: softAccentBg }]}>
                <Ionicons name="bookmarks-outline" size={11} color={accent} />
                <Text style={[styles.kickerText, { color: accent }]}>
                  {ui.takeaways.title}
                </Text>
              </View>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
                {letterTitle}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                {fmt(ui.takeaways.subtitle, {
                  count: takeaways.totalCount,
                  name: penpal.name,
                })}
              </Text>
            </View>

            <Pressable
              onPress={handleClose}
              style={[styles.closeBtn, { backgroundColor: colors.backgroundElement }]}
              accessibilityRole="button"
              accessibilityLabel={ui.common.close}>
              <Ionicons name="close" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>

          {/* Body */}
          <ScrollView
            style={styles.bodyScroll}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}>
            {takeaways.totalCount === 0 ? (
              <View
                style={[
                  styles.emptyBox,
                  {
                    backgroundColor: colors.backgroundElement,
                    borderColor: colors.border,
                  },
                ]}>
                <Ionicons name="bookmarks-outline" size={24} color={colors.textMuted} />
                <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                  {ui.takeaways.empty}
                </Text>
              </View>
            ) : null}

            {/* Section 1: Words you bridged */}
            {takeaways.bridges.length > 0 ? (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="swap-horizontal-outline" size={14} color={colors.amber} />
                  <Text style={[styles.sectionTitle, { color: colors.amber }]}>
                    {ui.takeaways.bridgedWords}
                  </Text>
                </View>

                <View style={styles.cardList}>
                  {takeaways.bridges.map((bridge, idx) => {
                    const saved = isPhraseSaved(bridge.target);
                    const playId = `bridge-${idx}-${bridge.target}`;
                    const isPlaying = playingKey === playId;
                    const segments =
                      bridge.segments && bridge.segments.length > 0
                        ? bridge.segments
                        : fallbackSegmentText(bridge.target, language);

                    return (
                      <View
                        key={playId}
                        style={[
                          styles.itemCard,
                          {
                            backgroundColor: colors.amberSoft,
                            borderColor: `${colors.amber}35`,
                          },
                        ]}>
                        <View style={styles.itemBody}>
                          <View style={styles.bridgeRow}>
                            <Text style={[styles.bridgeEnglish, { color: colors.amber }]}>
                              {bridge.english}
                            </Text>
                            <Ionicons name="arrow-forward" size={12} color={colors.amber} />
                            <View style={styles.bridgeTargetWrap}>
                              <FuriganaText
                                segments={segments}
                                language={language}
                                showFurigana={showFurigana}
                                fontSize={16}
                                accentColor={colors.amber}
                              />
                            </View>
                          </View>
                        </View>

                        <View style={styles.itemActions}>
                          <Pressable
                            onPress={() => void handleSpeak(playId, bridge.target, 0.85)}
                            style={styles.iconBtn}
                            accessibilityLabel={`Hear ${bridge.target}`}>
                            <Ionicons
                              name={isPlaying ? 'stop-circle' : 'volume-high-outline'}
                              size={18}
                              color={colors.amber}
                            />
                          </Pressable>
                          <Pressable
                            onPress={() =>
                              onToggleSavePhrase({
                                text: bridge.target,
                                segments,
                                meaning: bridge.english,
                                note: `Bridged from “${bridge.english}”`,
                                source: 'spoken',
                              })
                            }
                            style={styles.iconBtn}
                            accessibilityLabel={
                              saved ? ui.takeaways.saved : ui.takeaways.savePhrase
                            }>
                            <Ionicons
                              name={saved ? 'bookmark' : 'bookmark-outline'}
                              size={17}
                              color={colors.amber}
                            />
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* Section 2: Natural phrasing */}
            {takeaways.recasts.length > 0 ? (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="sparkles-outline" size={14} color={colors.sage} />
                  <Text style={[styles.sectionTitle, { color: colors.sage }]}>
                    {ui.takeaways.naturalPhrasing}
                  </Text>
                </View>

                <View style={styles.cardList}>
                  {takeaways.recasts.map((recast, idx) => {
                    const saved = isPhraseSaved(recast.text);
                    const playId = `recast-${idx}-${recast.text}`;
                    const isPlaying = playingKey === playId;

                    return (
                      <View
                        key={playId}
                        style={[
                          styles.itemCard,
                          {
                            backgroundColor: colors.sageSoft,
                            borderColor: `${colors.sage}35`,
                          },
                        ]}>
                        <View style={styles.itemBody}>
                          <FuriganaText
                            segments={recast.segments}
                            language={language}
                            showFurigana={showFurigana}
                            fontSize={16}
                            accentColor={colors.sage}
                          />
                          {recast.meaning ? (
                            <Text style={[styles.itemMeaning, { color: colors.textSecondary }]}>
                              {recast.meaning}
                            </Text>
                          ) : null}
                          {recast.note ? (
                            <Text style={[styles.itemNote, { color: colors.textMuted }]}>
                              {recast.note}
                            </Text>
                          ) : null}
                        </View>

                        <View style={styles.itemActions}>
                          <Pressable
                            onPress={() => void handleSpeak(playId, recast.text, 0.88)}
                            style={styles.iconBtn}
                            accessibilityLabel={`Hear ${recast.text}`}>
                            <Ionicons
                              name={isPlaying ? 'stop-circle' : 'volume-high-outline'}
                              size={18}
                              color={colors.sage}
                            />
                          </Pressable>
                          <Pressable
                            onPress={() =>
                              onToggleSavePhrase({
                                text: recast.text,
                                segments: recast.segments,
                                meaning: recast.meaning,
                                note: recast.note,
                                source: 'recast',
                              })
                            }
                            style={styles.iconBtn}
                            accessibilityLabel={
                              saved ? ui.takeaways.saved : ui.takeaways.savePhrase
                            }>
                            <Ionicons
                              name={saved ? 'bookmark' : 'bookmark-outline'}
                              size={17}
                              color={colors.sage}
                            />
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* Section 3: Memorable phrases */}
            {takeaways.keyPhrases.length > 0 ? (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Ionicons name="bookmark-outline" size={14} color={accent} />
                  <Text style={[styles.sectionTitle, { color: accent }]}>
                    {ui.takeaways.memorablePhrases}
                  </Text>
                </View>

                <View style={styles.cardList}>
                  {takeaways.keyPhrases.map((phrase, idx) => {
                    const saved = isPhraseSaved(phrase.text);
                    const playId = `phrase-${idx}-${phrase.text}`;
                    const isPlaying = playingKey === playId;

                    return (
                      <View
                        key={playId}
                        style={[
                          styles.itemCard,
                          {
                            backgroundColor: colors.backgroundElement,
                            borderColor: saved ? `${accent}50` : colors.border,
                          },
                        ]}>
                        <View style={styles.itemBody}>
                          <FuriganaText
                            segments={phrase.segments}
                            language={language}
                            showFurigana={showFurigana}
                            fontSize={16}
                            accentColor={accent}
                          />
                          <Text style={[styles.itemMeaning, { color: colors.textSecondary }]}>
                            {phrase.meaning}
                          </Text>
                        </View>

                        <View style={styles.itemActions}>
                          <Pressable
                            onPress={() => void handleSpeak(playId, phrase.text, 0.86)}
                            style={styles.iconBtn}
                            accessibilityLabel={`Hear ${phrase.text}`}>
                            <Ionicons
                              name={isPlaying ? 'stop-circle' : 'volume-high-outline'}
                              size={18}
                              color={accent}
                            />
                          </Pressable>
                          <Pressable
                            onPress={() =>
                              onToggleSavePhrase({
                                text: phrase.text,
                                segments: phrase.segments,
                                meaning: phrase.meaning,
                                source: 'penpal',
                              })
                            }
                            style={styles.iconBtn}
                            accessibilityLabel={
                              saved ? ui.takeaways.saved : ui.takeaways.savePhrase
                            }>
                            <Ionicons
                              name={saved ? 'bookmark' : 'bookmark-outline'}
                              size={17}
                              color={saved ? accent : colors.textSecondary}
                            />
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </ScrollView>

          {/* Footer actions */}
          <View
            style={[
              styles.footer,
              {
                borderTopColor: colors.border,
                backgroundColor: colors.backgroundPaper,
              },
            ]}>
            <Pressable
              onPress={handleSaveAll}
              disabled={unsavedItems.length === 0}
              style={[
                styles.secondaryBtn,
                {
                  backgroundColor:
                    unsavedItems.length === 0 ? colors.sageSoft : colors.backgroundElement,
                  borderColor:
                    unsavedItems.length === 0 ? `${colors.sage}40` : colors.border,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel={
                unsavedItems.length === 0 ? ui.takeaways.allSaved : ui.takeaways.saveAll
              }>
              <Ionicons
                name={unsavedItems.length === 0 ? 'checkmark-circle' : 'bookmarks-outline'}
                size={15}
                color={unsavedItems.length === 0 ? colors.sage : colors.text}
              />
              <Text
                style={[
                  styles.secondaryBtnText,
                  { color: unsavedItems.length === 0 ? colors.sage : colors.text },
                ]}
                numberOfLines={1}>
                {unsavedItems.length === 0 ? ui.takeaways.allSaved : ui.takeaways.saveAll}
              </Text>
            </Pressable>

            <Pressable
              onPress={handlePractice}
              style={[styles.primaryBtn, { backgroundColor: accent }]}
              accessibilityRole="button"
              accessibilityLabel={ui.takeaways.practiceAloud}>
              <Ionicons name="mic-outline" size={15} color={onAccentText} />
              <Text style={[styles.primaryBtnText, { color: onAccentText }]} numberOfLines={1}>
                {ui.takeaways.practiceAloud}
              </Text>
            </Pressable>
          </View>
        </AnimatedSheet>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(22, 20, 18, 0.54)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xl,
  },
  sheet: {
    width: '100%',
    maxWidth: MaxContentWidth,
    maxHeight: '86%',
    borderRadius: Radius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    shadowOpacity: 0.22,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  kickerBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.pill,
  },
  kickerText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.35,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
    lineHeight: 23,
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 16,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bodyScroll: {
    flexShrink: 1,
  },
  bodyContent: {
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  emptyBox: {
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyText: {
    fontSize: 13.5,
    lineHeight: 19,
    textAlign: 'center',
  },
  section: {
    gap: Spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.35,
    textTransform: 'uppercase',
  },
  cardList: {
    gap: Spacing.sm,
  },
  itemCard: {
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  itemBody: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  bridgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  bridgeEnglish: {
    fontSize: 13,
    fontWeight: '700',
  },
  bridgeTargetWrap: {
    flexShrink: 1,
  },
  itemMeaning: {
    fontSize: 13,
    lineHeight: 18,
  },
  itemNote: {
    fontSize: 12,
    lineHeight: 17,
    fontStyle: 'italic',
  },
  itemActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingTop: 2,
  },
  iconBtn: {
    padding: 4,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  secondaryBtn: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  primaryBtn: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: Radius.pill,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
