import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AnimatedModal, TactilePressable } from '@/components/Motion';
import { PenpalAvatar } from '@/components/PenpalAvatar';
import { Fonts, getPaperCardShadow, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import { getLanguagePack, getPenpalAccent, getUserAccentGuide } from '@/languages/registry';
import type { LanguageCode } from '@/types/penpal';
import { getFactFreshnessStage, MAX_PENPAL_FACTS } from '@/utils/penpalMemory';

export interface PenpalProfileModalProps {
  visible: boolean;
  language: LanguageCode;
  onClose: () => void;
}

export function PenpalProfileModal({
  visible,
  language,
  onClose,
}: PenpalProfileModalProps): React.JSX.Element {
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const {
    settings,
    activeLanguage,
    activeConversation,
    conversations,
    deleteConversation,
    getPenpalFacts,
    togglePinPenpalFact,
    removePenpalFact,
  } = usePenpal();

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    if (!visible) {
      setConfirmDeleteOpen(false);
    }
  }, [visible, language]);

  const targetConversation =
    language === activeLanguage
      ? activeConversation
      : conversations.find((c) => c.language === language);

  const handleRequestClose = () => {
    if (confirmDeleteOpen) {
      setConfirmDeleteOpen(false);
      return;
    }
    onClose();
  };

  const handleConfirmDeleteChat = () => {
    if (targetConversation) {
      deleteConversation(targetConversation.id);
    }
    setConfirmDeleteOpen(false);
    onClose();
  };

  const pack = getLanguagePack(language);
  const profile = pack.profile;
  const accent = getPenpalAccent(language, isDark);
  const softAccentBg = isDark ? profile.accentSoftDark : profile.accentSoft;
  const onAccentText = isDark ? '#161412' : '#FFFFFF';
  const level = settings.levels[language] ?? 'seedling';
  const accentGuide = getUserAccentGuide(pack);
  const activeFacts = getPenpalFacts(language).slice(0, MAX_PENPAL_FACTS);

  const showNativeName =
    Boolean(profile.nativeName?.trim()) &&
    profile.nativeName.trim().toLowerCase() !== profile.name.trim().toLowerCase();

  const titleText = fmt(ui.profile.title, { name: profile.name });
  const ctaLabel = fmt(ui.profile.startChatCta, { name: profile.name });

  return (
    <AnimatedModal
      visible={visible}
      onRequestClose={handleRequestClose}
      variant="sheet"
      backdropStyle={styles.backdrop}
      backdropAccessibilityLabel={confirmDeleteOpen ? ui.common.cancel : ui.common.close}
      contentStyle={[
        styles.sheet,
        getPaperCardShadow(isDark),
        {
          backgroundColor: colors.backgroundPaper,
          borderColor: colors.border,
          borderWidth: isDark ? StyleSheet.hairlineWidth : 0,
        },
      ]}>
      {/* Top Header Bar */}
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
          {titleText}
        </Text>

        <TactilePressable
          pressedScale={0.92}
          haptic="selection"
          onPress={onClose}
          style={[styles.closeBtn, { backgroundColor: colors.backgroundElement }]}
          accessibilityRole="button"
          accessibilityLabel={ui.common.close}>
          <Ionicons name="close" size={18} color={colors.textSecondary} />
        </TactilePressable>
      </View>

      {/* Scrollable Stationery Body */}
      <ScrollView
        style={styles.bodyScroll}
        contentContainerStyle={styles.bodyContent}
        showsVerticalScrollIndicator={false}>
        {/* Warm Hero Card */}
        <View
          style={[
            styles.heroCard,
            getPaperCardShadow(isDark),
            {
              backgroundColor: softAccentBg,
            },
          ]}>
          <View style={styles.heroTopRow}>
            <PenpalAvatar language={language} size={76} expression="happy" />

            <View style={styles.heroIdentity}>
              <View style={styles.heroNameRow}>
                <Text style={[styles.heroName, { color: colors.text }]} numberOfLines={1}>
                  {profile.name}
                </Text>
                {showNativeName ? (
                  <Text
                    style={[styles.heroNativeName, { color: accent }]}
                    numberOfLines={1}>
                    {profile.nativeName}
                  </Text>
                ) : null}
              </View>

              <Text
                style={[styles.heroOrigin, { color: colors.textSecondary }]}
                numberOfLines={2}>
                {profile.city} · {ui.languageNames[language]}
              </Text>

              <View style={[styles.levelChip, { backgroundColor: colors.backgroundPaper }]}>
                <View style={[styles.levelDot, { backgroundColor: accent }]} />
                <Text
                  style={[styles.levelChipText, { color: accent }]}
                  numberOfLines={1}>
                  {ui.levels[level]}
                </Text>
              </View>
            </View>
          </View>

          <Text style={[styles.heroBio, { color: colors.text }]}>{profile.bio}</Text>
        </View>

        {/* Organically Decaying Penpal Memories */}
        <View style={styles.memoriesSection}>
          <View style={styles.sectionHeaderBlock}>
            <View style={styles.insetHeadingRow}>
              <Ionicons name="sparkles-outline" size={14} color={accent} />
              <Text style={[styles.sectionTitle, { color: colors.text }]} numberOfLines={1}>
                {ui.profile.thingsYouLearned}
              </Text>
            </View>
            <Text style={[styles.decayHint, { color: colors.textMuted }]}>
              {ui.profile.decayHint}
            </Text>
          </View>

          {activeFacts.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: colors.backgroundElement,
                },
              ]}>
              <View style={[styles.emptyIconCircle, { backgroundColor: softAccentBg }]}>
                <Ionicons name="heart-outline" size={19} color={accent} />
              </View>
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                {fmt(ui.profile.emptyMemories, { name: profile.name })}
              </Text>
            </View>
          ) : (
            <View style={styles.factsList}>
              {activeFacts.map((fact) => {
                const stage = getFactFreshnessStage(fact);
                if (stage === 'expired') return null;

                const isPinned = stage === 'pinned';
                const isFading = stage === 'fading';
                const categoryLabel = fact.category
                  ? ui.profile.categories[fact.category]
                  : undefined;

                const badgeBg = isPinned
                  ? colors.backgroundPaper
                  : isFading
                    ? colors.amberSoft
                    : colors.sageSoft;
                const badgeColor = isPinned
                  ? accent
                  : isFading
                    ? colors.amber
                    : colors.sage;
                const badgeLabel = isPinned
                  ? ui.profile.pinnedBadge
                  : isFading
                    ? ui.profile.fadingBadge
                    : ui.profile.freshBadge;

                return (
                  <View
                    key={fact.id}
                    style={[
                      styles.factCard,
                      {
                        backgroundColor: isPinned
                          ? softAccentBg
                          : colors.backgroundElement,
                        opacity: isFading ? 0.72 : 1,
                      },
                    ]}>
                    <View style={styles.factMetaRow}>
                      <View style={styles.factBadgesWrap}>
                        <View style={[styles.statusBadge, { backgroundColor: badgeBg }]}>
                          {isPinned ? (
                            <Ionicons name="pin" size={10} color={badgeColor} />
                          ) : (
                            <View
                              style={[
                                styles.statusDot,
                                { backgroundColor: badgeColor },
                              ]}
                            />
                          )}
                          <Text
                            style={[styles.statusBadgeText, { color: badgeColor }]}
                            numberOfLines={1}>
                            {badgeLabel}
                          </Text>
                        </View>

                        {categoryLabel ? (
                          <View
                            style={[
                              styles.categoryBadge,
                              { backgroundColor: colors.backgroundPaper },
                            ]}>
                            <Text
                              style={[
                                styles.categoryBadgeText,
                                { color: colors.textMuted },
                              ]}
                              numberOfLines={1}>
                              {categoryLabel}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.factActions}>
                        <TactilePressable
                          pressedScale={0.9}
                          haptic="selection"
                          hitSlop={6}
                          onPress={() => togglePinPenpalFact(language, fact.id)}
                          accessibilityRole="button"
                          accessibilityState={{ selected: Boolean(fact.pinned) }}
                          accessibilityLabel={
                            fact.pinned ? ui.profile.unpinMemory : ui.profile.pinMemory
                          }
                          style={[
                            styles.factActionBtn,
                            isPinned && { backgroundColor: colors.backgroundPaper },
                          ]}>
                          <Ionicons
                            name={fact.pinned ? 'pin' : 'pin-outline'}
                            size={14}
                            color={fact.pinned ? accent : colors.textMuted}
                          />
                        </TactilePressable>

                        <TactilePressable
                          pressedScale={0.9}
                          haptic="selection"
                          hitSlop={6}
                          onPress={() => removePenpalFact(language, fact.id)}
                          accessibilityRole="button"
                          accessibilityLabel={ui.profile.forgetMemory}
                          style={styles.factActionBtn}>
                          <Ionicons name="close" size={15} color={colors.textMuted} />
                        </TactilePressable>
                      </View>
                    </View>

                    <Text
                      style={[
                        styles.factText,
                        {
                          color: isFading ? colors.textSecondary : colors.text,
                          fontWeight: isFading ? '400' : '500',
                        },
                      ]}>
                      {fact.text}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>

        {/* Compact Calm Accent Guide Inset Card */}
        <View
          style={[
            styles.accentGuideCard,
            {
              backgroundColor: colors.backgroundElement,
            },
          ]}>
          <View style={styles.insetHeadingRow}>
            <Ionicons name="ear-outline" size={14} color={accent} />
            <Text style={[styles.insetHeading, { color: accent }]} numberOfLines={1}>
              {ui.profile.accentGuideHeading}
            </Text>
          </View>
          <Text style={[styles.accentGuideText, { color: colors.textSecondary }]}>
            {accentGuide}
          </Text>
        </View>
      </ScrollView>

      {/* Bottom Chunky Primary CTA + Delete Chat Action */}
      <View
        style={[
          styles.footer,
          {
            borderTopColor: colors.border,
            backgroundColor: colors.backgroundPaper,
          },
        ]}>
        <TactilePressable
          depth="chunky"
          haptic="light"
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={ctaLabel}
          style={[styles.ctaButton, { backgroundColor: accent }]}>
          <Ionicons name="chatbubble-ellipses-outline" size={16} color={onAccentText} />
          <Text style={[styles.ctaButtonText, { color: onAccentText }]} numberOfLines={1}>
            {ctaLabel}
          </Text>
        </TactilePressable>

        {targetConversation ? (
          <TactilePressable
            pressedScale={0.97}
            haptic="selection"
            onPress={() => setConfirmDeleteOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={ui.profile.deleteChatBtn}
            style={[
              styles.deleteChatBtn,
              {
                backgroundColor: colors.dangerSoft,
                borderColor: `${colors.danger}40`,
              },
            ]}>
            <Ionicons name="trash-outline" size={14} color={colors.danger} />
            <Text style={[styles.deleteChatBtnText, { color: colors.danger }]} numberOfLines={1}>
              {ui.profile.deleteChatBtn}
            </Text>
          </TactilePressable>
        ) : null}
      </View>

      {/* Delete Chat Confirmation Overlay — tapping anywhere outside cancels */}
      {confirmDeleteOpen ? (
        <Pressable
          onPress={() => setConfirmDeleteOpen(false)}
          accessibilityRole="button"
          accessibilityLabel={ui.common.cancel}
          style={styles.confirmOverlay}>
          <Pressable
            onPress={(e) => e.stopPropagation()}
            accessible={false}
            style={[
              styles.confirmCard,
              getPaperCardShadow(isDark),
              {
                backgroundColor: colors.backgroundPaper,
                borderColor: colors.border,
              },
            ]}>
            <View style={styles.confirmHeader}>
              <View style={[styles.confirmIcon, { backgroundColor: colors.dangerSoft }]}>
                <Ionicons name="trash-outline" size={18} color={colors.danger} />
              </View>
              <Text style={[styles.confirmTitle, { color: colors.text }]}>
                {fmt(ui.profile.deleteChatTitle, { name: profile.name })}
              </Text>
            </View>

            <Text style={[styles.confirmBody, { color: colors.textSecondary }]}>
              {fmt(ui.profile.deleteChatBody, { name: profile.name })}
            </Text>

            <View style={styles.confirmActions}>
              <TactilePressable
                pressedScale={0.96}
                haptic="selection"
                onPress={() => setConfirmDeleteOpen(false)}
                accessibilityRole="button"
                accessibilityLabel={ui.common.cancel}
                style={[
                  styles.confirmCancelBtn,
                  {
                    backgroundColor: colors.backgroundElement,
                    borderColor: colors.border,
                  },
                ]}>
                <Text style={[styles.confirmCancelText, { color: colors.text }]}>
                  {ui.common.cancel}
                </Text>
              </TactilePressable>

              <TactilePressable
                depth="chunky"
                haptic="medium"
                onPress={handleConfirmDeleteChat}
                accessibilityRole="button"
                accessibilityLabel={ui.profile.deleteChatConfirm}
                style={[styles.confirmDeleteBtn, { backgroundColor: colors.danger }]}>
                <Text style={styles.confirmDeleteText}>
                  {ui.profile.deleteChatConfirm}
                </Text>
              </TactilePressable>
            </View>
          </Pressable>
        </Pressable>
      ) : null}
    </AnimatedModal>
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
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 19,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  bodyScroll: {
    flexShrink: 1,
  },
  bodyContent: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md + 2,
    gap: Spacing.md + 2,
  },
  heroCard: {
    borderRadius: Radius.lg,
    padding: Spacing.md + 2,
    gap: Spacing.sm + 2,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  heroIdentity: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  heroNameRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    gap: 7,
  },
  heroName: {
    fontSize: 21,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  heroNativeName: {
    fontSize: 15,
    fontWeight: '600',
  },
  heroOrigin: {
    fontSize: 13,
    lineHeight: 18,
  },
  levelChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    marginTop: 2,
  },
  levelDot: {
    width: 6,
    height: 6,
    borderRadius: Radius.pill,
  },
  levelChipText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  heroBio: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  accentGuideCard: {
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    gap: 6,
  },
  insetHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  insetHeading: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  accentGuideText: {
    fontSize: 13,
    lineHeight: 19,
  },
  memoriesSection: {
    gap: Spacing.sm + 2,
  },
  sectionHeaderBlock: {
    gap: 4,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
  },
  decayHint: {
    fontSize: 12,
    lineHeight: 17,
  },
  emptyCard: {
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.xl,
    alignItems: 'center',
    gap: Spacing.sm,
  },
  emptyIconCircle: {
    width: 40,
    height: 40,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    fontSize: 13.5,
    lineHeight: 19,
    textAlign: 'center',
  },
  factsList: {
    gap: Spacing.sm,
  },
  factCard: {
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    gap: 7,
  },
  factMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  factBadgesWrap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: Radius.pill,
  },
  statusBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.15,
  },
  categoryBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
  categoryBadgeText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  factActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    flexShrink: 0,
  },
  factActionBtn: {
    width: 28,
    height: 28,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  factText: {
    fontSize: 14,
    lineHeight: 20,
  },
  footer: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: Spacing.sm,
  },
  ctaButton: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: Spacing.lg,
    paddingVertical: 13,
    borderRadius: Radius.pill,
  },
  ctaButtonText: {
    fontSize: 14.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  deleteChatBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 9,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  deleteChatBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  confirmOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(22, 20, 18, 0.52)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
    zIndex: 20,
  },
  confirmCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  confirmHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  confirmIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  confirmTitle: {
    fontSize: 16,
    fontWeight: '700',
    flex: 1,
  },
  confirmBody: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  confirmActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
  },
  confirmCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  confirmCancelText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  confirmDeleteBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: Radius.md,
  },
  confirmDeleteText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
