import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FuriganaText } from '@/components/FuriganaText';
import { AnimatedExpand, AnimatedSection, TactilePressable } from '@/components/Motion';
import { PenpalAvatar } from '@/components/PenpalAvatar';
import { PENPALS } from '@/constants/penpals';
import { Fonts, getPaperCardShadow, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import type { UiTranslations } from '@/i18n/translations';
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

const FAMILIARITY_FILTERS: FamiliarityFilter[] = [
  'all',
  'new',
  'warming_up',
  'natural',
];

function formatRelativeDate(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

function getSourceMeta(
  source: SavedPhrase['source'],
  ui: UiTranslations,
): {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
} {
  switch (source) {
    case 'recast':
      return { label: ui.journal.sourceRecast };
    case 'penpal':
      return { label: ui.journal.sourcePenpal };
    case 'spoken':
      return { label: ui.journal.sourceSpoken };
    case 'camera':
      return { label: ui.journal.sourceCamera, icon: 'scan-outline' };
    case 'practice':
      return { label: ui.journal.sourcePractice };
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
  ui: UiTranslations,
): {
  label: string;
  bg: string;
  fg: string;
  dot: string;
} {
  switch (familiarity) {
    case 'natural':
      return {
        label: ui.journal.feelsNatural,
        bg: colors.sageSoft,
        fg: colors.sage,
        dot: colors.sage,
      };
    case 'warming_up':
      return {
        label: ui.journal.familiarityWarming,
        bg: colors.amberSoft,
        fg: colors.amber,
        dot: colors.amber,
      };
    case 'new':
    default:
      return {
        label: ui.journal.familiarityNew,
        bg: colors.backgroundElement,
        fg: colors.textSecondary,
        dot: colors.textMuted,
      };
  }
}

export default function JournalScreen() {
  const router = useRouter();
  const { colors, isDark } = useTheme();
  const { locale, ui, fmt } = useI18n();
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
    if (names.length === 0) return ui.dropdown.yourPenpals;
    if (names.length === 1) return names[0];
    if (locale === 'en') {
      if (names.length === 2) return `${names[0]} or ${names[1]}`;
      return `${names.slice(0, -1).join(', ')}, or ${names[names.length - 1]}`;
    }
    if (locale === 'zh-TW' || locale === 'zh-CN' || locale === 'yue' || locale === 'ja') {
      return names.join('、');
    }
    return names.join(', ');
  }, [locale, ui.dropdown.yourPenpals, visibleLanguages]);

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
      { key: 'all', label: ui.common.all },
      ...visibleLanguages.map((lang) => ({
        key: lang,
        label: `${PENPALS[lang].nativeLanguageLabel} · ${PENPALS[lang].name}`,
      })),
    ],
    [ui.common.all, visibleLanguages],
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
              {visibleConversations.length === 1
                ? ui.journal.letterSingular
                : ui.journal.letterPlural}{' '}
              · {visiblePhrases.length}{' '}
              {visiblePhrases.length === 1
                ? ui.journal.phraseSingular
                : ui.journal.phrasePlural}
            </Text>
          </View>

          <TactilePressable
            pressedScale={0.96}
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
          </TactilePressable>
        </View>

        {/* Section Switcher: Letters vs Phrases */}
        <View style={styles.controlsWrap}>
          <View style={[styles.segmentedBar, { backgroundColor: colors.backgroundElement }]}>
            <TactilePressable
              pressedScale={0.96}
              haptic="selection"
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
            </TactilePressable>
            <TactilePressable
              pressedScale={0.96}
              haptic="selection"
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
            </TactilePressable>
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
              accessibilityLabel={
                section === 'letters' ? ui.journal.searchLetters : ui.journal.searchPhrases
              }
              style={[styles.searchInput, { color: colors.text }]}
            />
            {searchQuery.length > 0 ? (
              <TactilePressable
                pressedScale={0.92}
                onPress={() => setSearchQuery('')}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={ui.common.clearFilters}
                style={styles.clearSearchBtn}>
                <Ionicons name="close-circle" size={17} color={colors.textMuted} />
              </TactilePressable>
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
                <TactilePressable
                  key={item.key}
                  pressedScale={0.96}
                  haptic="selection"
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
                </TactilePressable>
              );
            })}
          </ScrollView>

          {/* Familiarity Filter Row (Phrasebook only) */}
          {section === 'phrases' ? (
            <AnimatedExpand style={styles.familiarityFilterRow}>
              {FAMILIARITY_FILTERS.map((key) => {
                const active = familiarityFilter === key;
                const dotColor =
                  key === 'natural'
                    ? colors.sage
                    : key === 'warming_up'
                      ? colors.amber
                      : key === 'new'
                        ? colors.textMuted
                        : null;
                const activeBg =
                  key === 'natural'
                    ? colors.sageSoft
                    : key === 'warming_up'
                      ? colors.amberSoft
                      : key === 'new'
                        ? colors.backgroundSelected
                        : colors.backgroundPaper;
                const activeBorder =
                  key === 'natural'
                    ? colors.sage
                    : key === 'warming_up'
                      ? colors.amber
                      : colors.borderStrong;
                const activeFg =
                  key === 'natural'
                    ? colors.sage
                    : key === 'warming_up'
                      ? colors.amber
                      : colors.text;

                return (
                  <TactilePressable
                    key={key}
                    pressedScale={0.96}
                    haptic="selection"
                    onPress={() => setFamiliarityFilter(key)}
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
                      {key === 'all'
                        ? ui.journal.familiarityAll
                        : key === 'new'
                          ? ui.journal.familiarityNew
                          : key === 'warming_up'
                            ? ui.journal.familiarityWarming
                            : ui.journal.familiarityNatural}
                    </Text>
                  </TactilePressable>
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
                  {visibleConversations.length === 0
                    ? ui.journal.noLettersTitle
                    : ui.journal.noMatchingLetters}
                </Text>
                <Text style={[styles.emptyCopy, { color: colors.textSecondary }]}>
                  {ui.journal.noMatchingLettersBody}
                </Text>
                <TactilePressable
                  pressedScale={0.96}
                  onPress={() => {
                    setSearchQuery('');
                    setFilter('all');
                  }}
                  style={[styles.sampleBtn, { backgroundColor: colors.backgroundElement }]}>
                  <Text style={[styles.sampleBtnText, { color: colors.text }]}>
                    {ui.common.clearFilters}
                  </Text>
                </TactilePressable>
              </View>
            }
            renderItem={({ item }) => {
              const penpal = PENPALS[item.language];
              const accent = getPenpalAccent(item.language, isDark);
              const lastMessage = item.messages[item.messages.length - 1];
              const userTurns = item.messages.filter((m) => m.role === 'user').length;
              const displayTitle =
                item.title === `New chat with ${penpal.name}`
                  ? fmt(ui.talk.newChatTitle, { name: penpal.name })
                  : item.title;

              return (
                <TactilePressable
                  pressedScale={0.98}
                  onPress={() => handleOpenLetter(item)}
                  style={[
                    styles.card,
                    getPaperCardShadow(isDark),
                    {
                      backgroundColor: colors.backgroundPaper,
                      borderColor: colors.border,
                    },
                  ]}>
                  <View style={styles.cardTopRow}>
                    <View style={styles.letterSenderRow}>
                      <PenpalAvatar language={item.language} expression="happy" size={36} />
                      <View style={styles.letterSenderCopy}>
                        <View style={styles.letterSenderMetaRow}>
                          <Text
                            style={[styles.letterSenderName, { color: accent }]}
                            numberOfLines={1}>
                            {penpal.name} · {penpal.nativeLanguageLabel}
                          </Text>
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
                        </View>
                        <Text style={[styles.dateText, { color: colors.textMuted }]}>
                          {formatRelativeDate(item.updatedAt)}
                        </Text>
                      </View>
                    </View>

                    <TactilePressable
                      pressedScale={0.92}
                      haptic="selection"
                      onPress={() => deleteConversation(item.id)}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={`${ui.common.close}: ${displayTitle}`}>
                      <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
                    </TactilePressable>
                  </View>

                  <Text style={[styles.cardTitle, { color: colors.text }]}>{displayTitle}</Text>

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
                        : `${userTurns} ${
                            userTurns === 1
                              ? ui.journal.turnSingular
                              : ui.journal.turnPlural
                          }`}
                    </Text>
                    <View style={styles.openLinkRow}>
                      <Text style={[styles.openLinkText, { color: accent }]}>
                        {ui.journal.openLetter}
                      </Text>
                      <Ionicons name="chevron-forward" size={14} color={accent} />
                    </View>
                  </View>
                </TactilePressable>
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
                    {ui.journal.noMatchingPhrases}
                  </Text>
                  <Text style={[styles.emptyCopy, { color: colors.textSecondary }]}>
                    {ui.journal.noMatchingPhrasesBody}
                  </Text>
                  <TactilePressable
                    pressedScale={0.96}
                    onPress={() => {
                      setSearchQuery('');
                      setFilter('all');
                      setFamiliarityFilter('all');
                    }}
                    style={[styles.sampleBtn, { backgroundColor: colors.backgroundElement }]}>
                    <Text style={[styles.sampleBtnText, { color: colors.text }]}>
                      {ui.common.clearFilters}
                    </Text>
                  </TactilePressable>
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
                    {ui.journal.noPhrasesTitle}
                  </Text>
                  <Text style={[styles.emptyCopy, { color: colors.textSecondary }]}>
                    {fmt(ui.journal.noPhrasesBody, { names: penpalNamesList })}
                  </Text>
                  <TactilePressable
                    pressedScale={0.96}
                    onPress={loadSampleJournal}
                    style={[styles.sampleBtn, { backgroundColor: colors.backgroundElement }]}>
                    <Text style={[styles.sampleBtnText, { color: colors.text }]}>
                      {ui.journal.loadSamples}
                    </Text>
                  </TactilePressable>
                </View>
              )
            }
            renderItem={({ item }) => {
              const penpal = PENPALS[item.language];
              const accent = getPenpalAccent(item.language, isDark);
              const sourceMeta = getSourceMeta(item.source, ui);
              const familiarity: PhraseFamiliarity = item.familiarity ?? 'new';
              const famDisplay = getFamiliarityDisplay(familiarity, colors, ui);

              return (
                <View
                  style={[
                    styles.card,
                    getPaperCardShadow(isDark),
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
                      <TactilePressable
                        pressedScale={0.92}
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
                        accessibilityRole="button"
                        accessibilityLabel={`${ui.common.hear}: ${item.text}`}>
                        <Ionicons name="volume-high-outline" size={16} color={accent} />
                      </TactilePressable>
                      <TactilePressable
                        pressedScale={0.92}
                        onPress={() => removeSavedPhrase(item.id)}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel={`${ui.common.close}: ${item.text}`}>
                        <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
                      </TactilePressable>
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
                    <TactilePressable
                      pressedScale={0.96}
                      haptic="selection"
                      onPress={() =>
                        updatePhraseFamiliarity(item.id, getNextFamiliarity(familiarity))
                      }
                      style={[
                        styles.familiarityPill,
                        {
                          backgroundColor: famDisplay.bg,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={famDisplay.label}>
                      <View
                        style={[styles.familiarityDot, { backgroundColor: famDisplay.dot }]}
                      />
                      <Text style={[styles.familiarityPillText, { color: famDisplay.fg }]}>
                        {famDisplay.label}
                      </Text>
                    </TactilePressable>

                    <TactilePressable
                      pressedScale={0.96}
                      onPress={() => handlePracticePhrase(item)}
                      style={[
                        styles.practiceAloudBtn,
                        {
                          backgroundColor: isDark
                            ? penpal.accentSoftDark
                            : penpal.accentSoft,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`${ui.journal.practiceAloud}: ${item.text}`}>
                      <Ionicons name="mic-outline" size={14} color={accent} />
                      <Text style={[styles.practiceAloudText, { color: accent }]}>
                        {ui.journal.practiceAloud}
                      </Text>
                    </TactilePressable>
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
  letterSenderRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 2,
  },
  letterSenderCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  letterSenderMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  letterSenderName: {
    fontSize: 12.5,
    fontWeight: '700',
    flexShrink: 1,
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
