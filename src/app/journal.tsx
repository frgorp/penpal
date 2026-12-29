import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FuriganaText } from '@/components/FuriganaText';
import { PENPALS } from '@/constants/penpals';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { usePenpal } from '@/context/PenpalContext';
import { useTheme } from '@/hooks/use-theme';
import { speakWithDeviceVoice } from '@/services/speech';
import type { LanguageCode, PenpalConversation, SavedPhrase } from '@/types/penpal';

type JournalSection = 'letters' | 'phrases';
type LanguageFilter = 'all' | LanguageCode;

function formatRelativeDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export default function JournalScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { user } = useAuth();
  const {
    settings,
    conversations,
    phrases,
    cloudSyncStatus,
    openConversation,
    deleteConversation,
    removeSavedPhrase,
    startNewConversation,
    loadSampleJournal,
  } = usePenpal();

  const [section, setSection] = useState<JournalSection>('letters');
  const [filter, setFilter] = useState<LanguageFilter>('all');

  const filteredConversations = useMemo(
    () =>
      conversations.filter((conv) => (filter === 'all' ? true : conv.language === filter)),
    [conversations, filter],
  );

  const filteredPhrases = useMemo(
    () => phrases.filter((phrase) => (filter === 'all' ? true : phrase.language === filter)),
    [phrases, filter],
  );

  const handleOpenLetter = (conversation: PenpalConversation) => {
    openConversation(conversation.id);
    router.navigate('/');
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.pageShell}>
        <View style={styles.header}>
          <View style={styles.headerTitleBlock}>
            <View style={styles.titleRow}>
              <Text style={[styles.title, { color: colors.text }]}>Journal</Text>
              {user ? (
                <View style={[styles.cloudPill, { backgroundColor: colors.sageSoft }]}>
                  <Ionicons
                    name={
                      cloudSyncStatus === 'syncing'
                        ? 'sync-outline'
                        : 'cloud-done-outline'
                    }
                    size={12}
                    color={colors.sage}
                  />
                  <Text style={[styles.cloudPillText, { color: colors.sage }]}>
                    {cloudSyncStatus === 'syncing' ? 'Syncing' : 'Synced'}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              Past penpal letters & phrases you’ve spoken
            </Text>
          </View>

          <Pressable
            onPress={() => {
              startNewConversation(filter === 'all' ? settings.activeLanguage : filter);
              router.navigate('/');
            }}
            style={[
              styles.newLetterBtn,
              {
                backgroundColor:
                  PENPALS[filter === 'all' ? settings.activeLanguage : filter].accent,
              },
            ]}>
            <Ionicons name="add" size={16} color="#FFFFFF" />
            <Text style={styles.newLetterBtnText}>New</Text>
          </Pressable>
        </View>

        {/* Section Switcher: Letters vs Phrases */}
        <View style={styles.controlsWrap}>
          <View style={[styles.segmentedBar, { backgroundColor: colors.backgroundElement }]}>
            <Pressable
              onPress={() => setSection('letters')}
              style={[
                styles.segmentBtn,
                section === 'letters' && { backgroundColor: colors.backgroundPaper },
              ]}>
              <Text
                style={[
                  styles.segmentBtnText,
                  { color: section === 'letters' ? colors.text : colors.textSecondary },
                ]}>
                Letters ({filteredConversations.length})
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setSection('phrases')}
              style={[
                styles.segmentBtn,
                section === 'phrases' && { backgroundColor: colors.backgroundPaper },
              ]}>
              <Text
                style={[
                  styles.segmentBtnText,
                  { color: section === 'phrases' ? colors.text : colors.textSecondary },
                ]}>
                Phrasebook ({filteredPhrases.length})
              </Text>
            </Pressable>
          </View>

          {/* Language Filter Chips */}
          <View style={styles.filterRow}>
            {(
              [
                { key: 'all', label: 'All' },
                { key: 'ja', label: '日本語 · Haru' },
                { key: 'fr', label: 'Français · Camille' },
                { key: 'zh-TW', label: '繁體中文 · An' },
                { key: 'zh-HEN', label: '河南话 · Lei' },
              ] as const
            ).map((item) => {
              const active = filter === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setFilter(item.key)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? colors.text : colors.backgroundElement,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.filterChipText,
                      { color: active ? colors.background : colors.textSecondary },
                    ]}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {section === 'letters' ? (
          <FlatList<PenpalConversation>
            data={filteredConversations}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => {
              const penpal = PENPALS[item.language];
              const lastMessage = item.messages[item.messages.length - 1];
              const userTurns = item.messages.filter((m) => m.role === 'user').length;

              return (
                <Pressable
                  onPress={() => handleOpenLetter(item)}
                  style={({ pressed }) => [
                    styles.card,
                    {
                      backgroundColor: colors.backgroundPaper,
                      borderColor: colors.border,
                      opacity: pressed ? 0.92 : 1,
                    },
                  ]}>
                  <View style={styles.cardTopRow}>
                    <View style={styles.cardIdentity}>
                      <View
                        style={[
                          styles.badge,
                          {
                            backgroundColor: isDark
                              ? penpal.accentSoftDark
                              : penpal.accentSoft,
                          },
                        ]}>
                        <Text style={[styles.badgeText, { color: penpal.accent }]}>
                          {penpal.name} · {penpal.nativeLanguageLabel}
                        </Text>
                      </View>
                      <Text style={[styles.dateText, { color: colors.textMuted }]}>
                        {formatRelativeDate(item.updatedAt)}
                      </Text>
                    </View>

                    <Pressable
                      onPress={() => deleteConversation(item.id)}
                      hitSlop={10}
                      accessibilityLabel={`Delete ${item.title}`}>
                      <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
                    </Pressable>
                  </View>

                  <Text style={[styles.cardTitle, { color: colors.text }]}>{item.title}</Text>

                  {lastMessage ? (
                    <Text
                      style={[styles.cardSnippet, { color: colors.textSecondary }]}
                      numberOfLines={2}>
                      {lastMessage.text}
                    </Text>
                  ) : null}

                  <View style={styles.cardFooter}>
                    <Text style={[styles.metaText, { color: colors.textMuted }]}>
                      {userTurns === 0
                        ? 'Ready to begin'
                        : `${userTurns} spoken ${userTurns === 1 ? 'turn' : 'turns'}`}
                    </Text>
                    <View style={styles.openLinkRow}>
                      <Text style={[styles.openLinkText, { color: penpal.accent }]}>
                        Open letter
                      </Text>
                      <Ionicons name="chevron-forward" size={14} color={penpal.accent} />
                    </View>
                  </View>
                </Pressable>
              );
            }}
          />
        ) : (
          <FlatList<SavedPhrase>
            data={filteredPhrases}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            ListEmptyComponent={
              <View
                style={[
                  styles.emptyState,
                  {
                    backgroundColor: colors.backgroundPaper,
                    borderColor: colors.border,
                  },
                ]}>
                <Ionicons name="bookmark-outline" size={28} color={colors.textMuted} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  No saved phrases yet
                </Text>
                <Text style={[styles.emptyCopy, { color: colors.textSecondary }]}>
                  Bookmark any natural recast or phrase while talking with Haru, Camille, An, or
                  Lei to build your personal voice phrasebook.
                </Text>
                <Pressable
                  onPress={loadSampleJournal}
                  style={[styles.sampleBtn, { backgroundColor: colors.backgroundElement }]}>
                  <Text style={[styles.sampleBtnText, { color: colors.text }]}>
                    Load sample letters & phrases
                  </Text>
                </Pressable>
              </View>
            }
            renderItem={({ item }) => {
              const penpal = PENPALS[item.language];
              return (
                <View
                  style={[
                    styles.card,
                    {
                      backgroundColor: colors.backgroundPaper,
                      borderColor: colors.border,
                    },
                  ]}>
                  <View style={styles.cardTopRow}>
                    <View style={styles.cardIdentity}>
                      <View
                        style={[
                          styles.badge,
                          {
                            backgroundColor: isDark
                              ? penpal.accentSoftDark
                              : penpal.accentSoft,
                          },
                        ]}>
                        <Text style={[styles.badgeText, { color: penpal.accent }]}>
                          {penpal.nativeLanguageLabel}
                        </Text>
                      </View>
                      <Text style={[styles.dateText, { color: colors.textMuted }]}>
                        {item.source === 'recast' ? 'Natural recast' : 'From penpal'}
                      </Text>
                    </View>

                    <View style={styles.phraseActions}>
                      <Pressable
                        onPress={() =>
                          speakWithDeviceVoice(item.text, item.language, { rate: 0.86 })
                        }
                        style={[
                          styles.speakPhraseBtn,
                          {
                            backgroundColor: isDark
                              ? penpal.accentSoftDark
                              : penpal.accentSoft,
                          },
                        ]}
                        accessibilityLabel={`Hear ${item.text}`}>
                        <Ionicons name="volume-high-outline" size={16} color={penpal.accent} />
                      </Pressable>
                      <Pressable
                        onPress={() => removeSavedPhrase(item.id)}
                        hitSlop={10}
                        accessibilityLabel="Remove phrase">
                        <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
                      </Pressable>
                    </View>
                  </View>

                  <FuriganaText
                    segments={item.segments}
                    language={item.language}
                    showFurigana={settings.showFurigana}
                    fontSize={18}
                    accentColor={penpal.accent}
                  />

                  <Text style={[styles.phraseMeaning, { color: colors.textSecondary }]}>
                    {item.meaning}
                  </Text>

                  {item.note ? (
                    <Text style={[styles.phraseNote, { color: colors.textMuted }]}>
                      {item.note}
                    </Text>
                  ) : null}
                </View>
              );
            }}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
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
    paddingTop: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  title: {
    fontSize: 26,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  headerTitleBlock: {
    flex: 1,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  cloudPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  cloudPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  newLetterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radius.pill,
  },
  newLetterBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  controlsWrap: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.sm,
    gap: Spacing.sm,
  },
  segmentedBar: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: Radius.md,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radius.sm + 2,
    alignItems: 'center',
  },
  segmentBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xs,
    paddingBottom: Spacing.xxl,
    gap: Spacing.md,
  },
  card: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  dateText: {
    fontSize: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  cardSnippet: {
    fontSize: 14,
    lineHeight: 20,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  metaText: {
    fontSize: 12,
  },
  openLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  openLinkText: {
    fontSize: 12,
    fontWeight: '700',
  },
  phraseActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  speakPhraseBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  phraseMeaning: {
    fontSize: 14,
    lineHeight: 20,
  },
  phraseNote: {
    fontSize: 12,
    fontStyle: 'italic',
  },
  emptyState: {
    borderRadius: Radius.lg,
    borderWidth: 1,
    padding: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  emptyCopy: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  sampleBtn: {
    marginTop: Spacing.sm,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.pill,
  },
  sampleBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
});
