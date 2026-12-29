import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FuriganaText } from '@/components/FuriganaText';
import { AnimatedExpand, AnimatedSection } from '@/components/Motion';
import { PENPALS } from '@/constants/penpals';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { getPenpalAccent, getVisibleLanguages } from '@/languages/registry';
import { speakWithDeviceVoice } from '@/services/speech';
import type {
  LanguageCode,
  PenpalConversation,
  PhraseFamiliarity,
  SavedPhrase,
} from '@/types/penpal';

type JournalSection = 'letters' | 'phrases';
type LanguageFilter = 'all' | LanguageCode;
type FamiliarityFilter = 'all' | PhraseFamiliarity;

const FAMILIARITY_FILTERS: { key: FamiliarityFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'new', label: 'New' },
  { key: 'warming_up', label: 'Warming up' },
  { key: 'natural', label: 'Natural' },
];

function formatRelativeDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

function getSourceMeta(source: SavedPhrase['source']): {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
} {
  switch (source) {
    case 'recast':
      return { label: 'Natural recast' };
    case 'penpal':
      return { label: 'From penpal' };
    case 'spoken':
      return { label: 'You said' };
    case 'camera':
      return { label: 'Spotted with Lens', icon: 'scan-outline' };
    case 'practice':
      return { label: 'From practice' };
  }
}

function getNextFamiliarity(current: PhraseFamiliarity): PhraseFamiliarity {
  switch (current) {
    case 'new':
      return 'warming_up';
    case 'warming_up':
      return 'natural';
    case 'natural':
      return 'new';
  }
}

function getFamiliarityDisplay(
  familiarity: PhraseFamiliarity,
  colors: ReturnType<typeof useTheme>['colors'],
): {
  label: string;
  bg: string;
  fg: string;
  dot: string;
} {
  switch (familiarity) {
    case 'natural':
      return {
        label: 'Feels natural',
        bg: colors.sageSoft,
        fg: colors.sage,
        dot: colors.sage,
      };
    case 'warming_up':
      return {
        label: 'Warming up',
        bg: colors.amberSoft,
        fg: colors.amber,
        dot: colors.amber,
      };
    case 'new':
    default:
      return {
        label: 'New',
        bg: colors.backgroundElement,
        fg: colors.textSecondary,
        dot: colors.textMuted,
      };
  }
}

export default function JournalScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { ui } = useI18n();
  const { user } = useAuth();
  const {
    settings,
    conversations,
    phrases,
    cloudSyncStatus,
    setActiveLanguage,
    openConversation,
    deleteConversation,
    removeSavedPhrase,
    updatePhraseFamiliarity,
    setFocusedPracticePhraseId,
    startNewConversation,
    loadSampleJournal,
  } = usePenpal();

  const [section, setSection] = useState<JournalSection>('letters');
  const [filter, setFilter] = useState<LanguageFilter>('all');
  const [familiarityFilter, setFamiliarityFilter] = useState<FamiliarityFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const visibleLanguages = useMemo(
    () => getVisibleLanguages(settings.unlockBonusLanguages, settings.enabledLanguages),
    [settings.enabledLanguages, settings.unlockBonusLanguages],
  );
  const visibleLanguageSet = useMemo(
    () => new Set<LanguageCode>(visibleLanguages),
    [visibleLanguages],
  );
  const penpalNamesList = useMemo(() => {
    const names = visibleLanguages.map((code) => PENPALS[code].name);
    if (names.length === 0) return 'your penpal';
    if (names.length === 1) return names[0];
    if (names.length === 2) return `${names[0]} or ${names[1]}`;
    return `${names.slice(0, -1).join(', ')}, or ${names[names.length - 1]}`;
  }, [visibleLanguages]);

  useEffect(() => {
    if (filter !== 'all' && !visibleLanguageSet.has(filter)) {
      setFilter('all');
    }
  }, [filter, visibleLanguageSet]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleConversations = useMemo(
    () => conversations.filter((conv) => visibleLanguageSet.has(conv.language)),
    [conversations, visibleLanguageSet],
  );

  const visiblePhrases = useMemo(
    () => phrases.filter((phrase) => visibleLanguageSet.has(phrase.language)),
    [phrases, visibleLanguageSet],
  );

  const filteredConversations = useMemo(
    () =>
      visibleConversations.filter((conv) => {
        if (filter !== 'all' && conv.language !== filter) return false;
        if (!normalizedQuery) return true;
        if (conv.title.toLowerCase().includes(normalizedQuery)) return true;
        if (conv.scenarioTitle?.toLowerCase().includes(normalizedQuery)) return true;
        return conv.messages.some(
          (msg) =>
            msg.text.toLowerCase().includes(normalizedQuery) ||
            (msg.meaning?.toLowerCase().includes(normalizedQuery) ?? false),
        );
      }),
    [filter, normalizedQuery, visibleConversations],
  );

  const filteredPhrases = useMemo(
    () =>
      visiblePhrases.filter((phrase) => {
        if (filter !== 'all' && phrase.language !== filter) return false;
        const phraseFamiliarity: PhraseFamiliarity = phrase.familiarity ?? 'new';
        if (familiarityFilter !== 'all' && phraseFamiliarity !== familiarityFilter) {
          return false;
        }
        if (!normalizedQuery) return true;
        if (phrase.text.toLowerCase().includes(normalizedQuery)) return true;
        if (phrase.meaning.toLowerCase().includes(normalizedQuery)) return true;
        if (phrase.note?.toLowerCase().includes(normalizedQuery)) return true;
        return phrase.segments.some(
          (seg) => seg.reading?.toLowerCase().includes(normalizedQuery) ?? false,
        );
      }),
    [familiarityFilter, filter, normalizedQuery, visiblePhrases],
  );

  const languageFilterChips = useMemo<{ key: LanguageFilter; label: string }[]>(
    () => [
      { key: 'all', label: 'All' },
      ...visibleLanguages.map((lang) => ({
        key: lang,
        label: `${PENPALS[lang].nativeLanguageLabel} · ${PENPALS[lang].name}`,
      })),
    ],
    [visibleLanguages],
  );

  const activeNewTargetLanguage: LanguageCode =
    filter === 'all' || !visibleLanguageSet.has(filter) ? settings.activeLanguage : filter;
  const newLetterAccent = getPenpalAccent(activeNewTargetLanguage, isDark);
  const primaryTextOnAccent = isDark ? '#161412' : '#FFFFFF';

  const handleOpenLetter = (conversation: PenpalConversation) => {
    openConversation(conversation.id);
    router.navigate('/');
  };

  const handlePracticePhrase = (phrase: SavedPhrase) => {
    setFocusedPracticePhraseId(phrase.id);
    setActiveLanguage(phrase.language);
    router.navigate('/practice');
  };

  const hasActivePhraseFilters =
    filter !== 'all' || familiarityFilter !== 'all' || normalizedQuery.length > 0;

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <View style={styles.pageShell}>
        <View style={styles.header}>
          <View style={styles.headerTitleBlock}>
            <View style={styles.titleRow}>
              <Text style={[styles.title, { color: colors.text }]}>{ui.journal.title}</Text>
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
                    {cloudSyncStatus === 'syncing' ? ui.common.syncing : ui.common.synced}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
              {ui.journal.subtitle}
            </Text>
            <Text style={[styles.summaryCaption, { color: colors.textMuted }]}>
              {visibleConversations.length}{' '}
              {visibleConversations.length === 1 ? 'letter' : 'letters'} ·{' '}
              {visiblePhrases.length} saved{' '}
              {visiblePhrases.length === 1 ? 'phrase' : 'phrases'}
            </Text>
          </View>

          <Pressable
            onPress={() => {
              startNewConversation(activeNewTargetLanguage);
              router.navigate('/');
            }}
            style={[
              styles.newLetterBtn,
              {
                backgroundColor: newLetterAccent,
              },
            ]}>
            <Ionicons name="add" size={16} color={primaryTextOnAccent} />
            <Text style={[styles.newLetterBtnText, { color: primaryTextOnAccent }]}>
              {ui.talk.newLetter}
            </Text>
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
                {ui.journal.letters} ({filteredConversations.length})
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
                {ui.journal.phrasebook} ({filteredPhrases.length})
              </Text>
            </Pressable>
          </View>

          {/* Search Bar */}
          <View
            style={[
              styles.searchBar,
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: colors.border,
              },
            ]}>
            <Ionicons name="search-outline" size={16} color={colors.textMuted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder={
                section === 'letters'
                  ? ui.journal.searchLetters
                  : ui.journal.searchPhrases
              }
              placeholderTextColor={colors.textMuted}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              accessibilityLabel={section === 'letters' ? 'Search letters' : 'Search phrasebook'}
              style={[styles.searchInput, { color: colors.text }]}
            />
            {searchQuery.length > 0 ? (
              <Pressable
                onPress={() => setSearchQuery('')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
                style={styles.clearSearchBtn}>
                <Ionicons name="close-circle" size={17} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>

          {/* Horizontal Language Filter Strip (scales smoothly to 10+ languages at 390px) */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.filterScroll}
            contentContainerStyle={styles.filterRow}>
            {languageFilterChips.map((item) => {
              const active = filter === item.key;
              const langAccent =
                item.key === 'all'
                  ? colors.text
                  : getPenpalAccent(item.key, isDark);
              const activeBg =
                item.key === 'all'
                  ? colors.text
                  : isDark
                    ? PENPALS[item.key].accentSoftDark
                    : PENPALS[item.key].accentSoft;

              return (
                <Pressable
                  key={item.key}
                  onPress={() => setFilter(item.key)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? activeBg : colors.backgroundElement,
                      borderColor: active ? langAccent : 'transparent',
                    },
                  ]}>
                  {item.key !== 'all' ? (
                    <View
                      style={[
                        styles.filterChipDot,
                        { backgroundColor: langAccent, opacity: active ? 1 : 0.72 },
                      ]}
                    />
                  ) : null}
                  <Text
                    style={[
                      styles.filterChipText,
                      {
                        color: active
                          ? item.key === 'all'
                            ? colors.background
                            : langAccent
                          : colors.textSecondary,
                      },
                    ]}
                    numberOfLines={1}>
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Familiarity Filter Row (Phrasebook only) */}
          {section === 'phrases' ? (
            <AnimatedExpand style={styles.familiarityFilterRow}>
              {FAMILIARITY_FILTERS.map((item) => {
                const active = familiarityFilter === item.key;
                const dotColor =
                  item.key === 'natural'
                    ? colors.sage
                    : item.key === 'warming_up'
                      ? colors.amber
                      : item.key === 'new'
                        ? colors.textMuted
                        : null;
                const activeBg =
                  item.key === 'natural'
                    ? colors.sageSoft
                    : item.key === 'warming_up'
                      ? colors.amberSoft
                      : item.key === 'new'
                        ? colors.backgroundSelected
                        : colors.backgroundPaper;
                const activeBorder =
                  item.key === 'natural'
                    ? colors.sage
                    : item.key === 'warming_up'
                      ? colors.amber
                      : colors.borderStrong;
                const activeFg =
                  item.key === 'natural'
                    ? colors.sage
                    : item.key === 'warming_up'
                      ? colors.amber
                      : colors.text;

                return (
                  <Pressable
                    key={item.key}
                    onPress={() => setFamiliarityFilter(item.key)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    style={[
                      styles.familiarityFilterChip,
                      {
                        backgroundColor: active ? activeBg : 'transparent',
                        borderColor: active ? activeBorder : colors.border,
                      },
                    ]}>
                    {dotColor ? (
                      <View
                        style={[
                          styles.familiarityFilterDot,
                          { backgroundColor: dotColor, opacity: active ? 1 : 0.65 },
                        ]}
                      />
                    ) : null}
                    <Text
                      style={[
                        styles.familiarityFilterText,
                        { color: active ? activeFg : colors.textSecondary },
                      ]}>
                      {item.key === 'all'
                        ? ui.journal.familiarityAll
                        : item.key === 'new'
                          ? ui.journal.familiarityNew
                          : item.key === 'warming_up'
                            ? ui.journal.familiarityWarming
                            : ui.journal.familiarityNatural}
                    </Text>
                  </Pressable>
                );
              })}
            </AnimatedExpand>
          ) : null}
        </View>

        <AnimatedSection key={section} style={styles.listSection} slideOffset={8}>
        {section === 'letters' ? (
          <FlatList<PenpalConversation>
            data={filteredConversations}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View
                style={[
                  styles.emptyState,
                  {
                    backgroundColor: colors.backgroundPaper,
                    borderColor: colors.border,
                  },
                ]}>
                <Ionicons name="search-outline" size={26} color={colors.textMuted} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  {ui.journal.noMatchingLetters}
                </Text>
                <Text style={[styles.emptyCopy, { color: colors.textSecondary }]}>
                  Try another word or clear your search filter to see all your penpal letters.
                </Text>
                <Pressable
                  onPress={() => {
                    setSearchQuery('');
                    setFilter('all');
                  }}
                  style={[styles.sampleBtn, { backgroundColor: colors.backgroundElement }]}>
                  <Text style={[styles.sampleBtnText, { color: colors.text }]}>
                    {ui.common.clearFilters}
                  </Text>
                </Pressable>
              </View>
            }
            renderItem={({ item }) => {
              const penpal = PENPALS[item.language];
              const accent = getPenpalAccent(item.language, isDark);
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
                        <Text style={[styles.badgeText, { color: accent }]}>
                          {penpal.name} · {penpal.nativeLanguageLabel}
                        </Text>
                      </View>
                      {item.scenarioTitle ? (
                        <View
                          style={[
                            styles.momentBadge,
                            { backgroundColor: colors.amberSoft },
                          ]}>
                          <Ionicons name="compass-outline" size={11} color={colors.amber} />
                          <Text style={[styles.momentBadgeText, { color: colors.amber }]}>
                            {ui.journal.momentBadge}
                          </Text>
                        </View>
                      ) : null}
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
                        ? ui.journal.readyToBegin
                        : `${userTurns} ${ui.tabs.talk}`}
                    </Text>
                    <View style={styles.openLinkRow}>
                      <Text style={[styles.openLinkText, { color: accent }]}>
                        {ui.journal.openLetter}
                      </Text>
                      <Ionicons name="chevron-forward" size={14} color={accent} />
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
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              visiblePhrases.length > 0 && hasActivePhraseFilters ? (
                <View
                  style={[
                    styles.emptyState,
                    {
                      backgroundColor: colors.backgroundPaper,
                      borderColor: colors.border,
                    },
                  ]}>
                  <Ionicons name="search-outline" size={26} color={colors.textMuted} />
                  <Text style={[styles.emptyTitle, { color: colors.text }]}>
                    No matching phrases
                  </Text>
                  <Text style={[styles.emptyCopy, { color: colors.textSecondary }]}>
                    Nothing matched your current search or filter. Clear filters to browse all
                    saved phrases.
                  </Text>
                  <Pressable
                    onPress={() => {
                      setSearchQuery('');
                      setFilter('all');
                      setFamiliarityFilter('all');
                    }}
                    style={[styles.sampleBtn, { backgroundColor: colors.backgroundElement }]}>
                    <Text style={[styles.sampleBtnText, { color: colors.text }]}>
                      Clear filters
                    </Text>
                  </Pressable>
                </View>
              ) : (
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
                    Bookmark any natural recast, camera sign, or phrase while talking with{' '}
                    {penpalNamesList} to build your personal voice phrasebook.
                  </Text>
                  <Pressable
                    onPress={loadSampleJournal}
                    style={[styles.sampleBtn, { backgroundColor: colors.backgroundElement }]}>
                    <Text style={[styles.sampleBtnText, { color: colors.text }]}>
                      Load sample letters & phrases
                    </Text>
                  </Pressable>
                </View>
              )
            }
            renderItem={({ item }) => {
              const penpal = PENPALS[item.language];
              const accent = getPenpalAccent(item.language, isDark);
              const sourceMeta = getSourceMeta(item.source);
              const familiarity: PhraseFamiliarity = item.familiarity ?? 'new';
              const famDisplay = getFamiliarityDisplay(familiarity, colors);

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
                        <Text style={[styles.badgeText, { color: accent }]}>
                          {penpal.nativeLanguageLabel}
                        </Text>
                      </View>
                      <View style={styles.sourceMetaRow}>
                        {sourceMeta.icon ? (
                          <Ionicons
                            name={sourceMeta.icon}
                            size={12}
                            color={colors.textMuted}
                          />
                        ) : null}
                        <Text style={[styles.dateText, { color: colors.textMuted }]}>
                          {sourceMeta.label}
                        </Text>
                      </View>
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
                        <Ionicons name="volume-high-outline" size={16} color={accent} />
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
                    accentColor={accent}
                  />

                  <Text style={[styles.phraseMeaning, { color: colors.textSecondary }]}>
                    {item.meaning}
                  </Text>

                  {item.note ? (
                    <Text style={[styles.phraseNote, { color: colors.textMuted }]}>
                      {item.note}
                    </Text>
                  ) : null}

                  <View
                    style={[
                      styles.phraseFooterRow,
                      { borderTopColor: colors.border },
                    ]}>
                    <Pressable
                      onPress={() =>
                        updatePhraseFamiliarity(item.id, getNextFamiliarity(familiarity))
                      }
                      style={({ pressed }) => [
                        styles.familiarityPill,
                        {
                          backgroundColor: famDisplay.bg,
                          opacity: pressed ? 0.8 : 1,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Familiarity: ${famDisplay.label}. Tap to cycle.`}>
                      <View
                        style={[styles.familiarityDot, { backgroundColor: famDisplay.dot }]}
                      />
                      <Text style={[styles.familiarityPillText, { color: famDisplay.fg }]}>
                        {famDisplay.label}
                      </Text>
                    </Pressable>

                    <Pressable
                      onPress={() => handlePracticePhrase(item)}
                      style={({ pressed }) => [
                        styles.practiceAloudBtn,
                        {
                          backgroundColor: isDark
                            ? penpal.accentSoftDark
                            : penpal.accentSoft,
                          opacity: pressed ? 0.82 : 1,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`Practice ${item.text} aloud`}>
                      <Ionicons name="mic-outline" size={14} color={accent} />
                      <Text style={[styles.practiceAloudText, { color: accent }]}>
                        Practice aloud
                      </Text>
                    </Pressable>
                  </View>
                </View>
              );
            }}
          />
        )}
        </AnimatedSection>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  listSection: {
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
    gap: Spacing.sm,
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
  summaryCaption: {
    fontSize: 12,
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
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    height: 40,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    paddingVertical: 0,
  },
  clearSearchBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterScroll: {
    flexGrow: 0,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs + 2,
    paddingRight: Spacing.sm,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radius.pill,
    borderWidth: 1.25,
  },
  filterChipDot: {
    width: 6,
    height: 6,
    borderRadius: Radius.pill,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  familiarityFilterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  familiarityFilterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  familiarityFilterDot: {
    width: 6,
    height: 6,
    borderRadius: Radius.pill,
  },
  familiarityFilterText: {
    fontSize: 11,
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
    gap: Spacing.sm,
  },
  cardIdentity: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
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
  momentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: Radius.pill,
  },
  momentBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  sourceMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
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
  phraseFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.sm,
    marginTop: 2,
  },
  familiarityPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  familiarityDot: {
    width: 7,
    height: 7,
    borderRadius: Radius.pill,
  },
  familiarityPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  practiceAloudBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radius.pill,
  },
  practiceAloudText: {
    fontSize: 12,
    fontWeight: '700',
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
