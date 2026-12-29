import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { AnimatedModal, TactilePressable } from '@/components/Motion';
import { PenpalAvatar } from '@/components/PenpalAvatar';
import { PENPALS } from '@/constants/penpals';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { usePenpal } from '@/context/PenpalContext';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import {
  ALL_LANGUAGE_PACKS,
  getPenpalAccent,
  getVisibleLanguages,
} from '@/languages/registry';
import type { LanguagePack } from '@/languages/types';
import type { LanguageCode, LanguageFamily, PenpalExpression } from '@/types/penpal';

export type PenpalDropdownView = 'choose' | 'swap';

export interface PenpalDropdownProps {
  activeLanguage: LanguageCode;
  activeExpression?: PenpalExpression;
  onSelectLanguage: (language: LanguageCode) => void;
  onOpenLevelCheck?: () => void;
  onOpenProfile?: (language: LanguageCode) => void;
  externalOpen?: boolean;
  onExternalClose?: () => void;
  initialView?: PenpalDropdownView;
  hideTrigger?: boolean;
}

const WEB_SWITCH_PROPS = { activeThumbColor: '#FFFFFF' } as Record<string, unknown>;

type DropdownView = PenpalDropdownView;

interface PackGroup {
  family: LanguageFamily;
  packs: LanguagePack[];
}

function groupPacksByFamily(packs: LanguagePack[]): PackGroup[] {
  const groups: PackGroup[] = [];
  const byFamily = new Map<LanguageFamily, PackGroup>();

  for (const pack of packs) {
    const existing = byFamily.get(pack.family);
    if (existing) {
      existing.packs.push(pack);
    } else {
      const next: PackGroup = {
        family: pack.family,
        packs: [pack],
      };
      byFamily.set(pack.family, next);
      groups.push(next);
    }
  }

  return groups;
}

export function PenpalDropdown({
  activeLanguage,
  activeExpression,
  onSelectLanguage,
  onOpenLevelCheck,
  onOpenProfile,
  externalOpen,
  onExternalClose,
  initialView = 'choose',
  hideTrigger = false,
}: PenpalDropdownProps): React.JSX.Element {
  const { colors, isDark } = useTheme();
  const { ui, fmt } = useI18n();
  const { settings, toggleLanguageEnabled, getDialectProgress } = usePenpal();

  const [internalOpen, setInternalOpen] = useState(false);
  const [view, setView] = useState<DropdownView>(initialView);
  const levelCheckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const profileTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isControlled = typeof externalOpen === 'boolean';
  const open = isControlled ? externalOpen : internalOpen;

  useEffect(() => {
    if (isControlled && externalOpen) {
      setView(initialView);
    }
  }, [externalOpen, initialView, isControlled]);

  useEffect(() => {
    return () => {
      if (levelCheckTimerRef.current) {
        clearTimeout(levelCheckTimerRef.current);
      }
      if (profileTimerRef.current) {
        clearTimeout(profileTimerRef.current);
      }
    };
  }, []);

  const activeProfile = PENPALS[activeLanguage];
  const activeAccent = getPenpalAccent(activeLanguage, isDark);
  const activeSoftBg = isDark ? activeProfile.accentSoftDark : activeProfile.accentSoft;

  const visibleEnabledCodes = useMemo(
    () => getVisibleLanguages(settings.unlockBonusLanguages, settings.enabledLanguages),
    [settings.enabledLanguages, settings.unlockBonusLanguages],
  );

  const visibleEnabledSet = useMemo(
    () => new Set<LanguageCode>(visibleEnabledCodes),
    [visibleEnabledCodes],
  );

  const chooseGroups = useMemo(() => {
    const visiblePacks = ALL_LANGUAGE_PACKS.filter((pack) =>
      visibleEnabledSet.has(pack.code),
    );
    return groupPacksByFamily(visiblePacks);
  }, [visibleEnabledSet]);

  const swapGroups = useMemo(() => {
    const manageablePacks = ALL_LANGUAGE_PACKS.filter(
      (pack) => !pack.hiddenByDefault || settings.unlockBonusLanguages,
    );
    return groupPacksByFamily(manageablePacks);
  }, [settings.unlockBonusLanguages]);

  const handleOpen = () => {
    setView(initialView);
    setInternalOpen(true);
  };

  const handleClose = () => {
    if (isControlled) {
      onExternalClose?.();
    } else {
      setInternalOpen(false);
    }
  };

  const handleChooseLanguage = (code: LanguageCode) => {
    handleClose();
    if (code !== activeLanguage) {
      onSelectLanguage(code);
    }
  };

  const handleTriggerLevelCheck = () => {
    if (!onOpenLevelCheck) return;
    handleClose();
    if (Platform.OS === 'ios') {
      if (levelCheckTimerRef.current) {
        clearTimeout(levelCheckTimerRef.current);
      }
      levelCheckTimerRef.current = setTimeout(() => {
        levelCheckTimerRef.current = null;
        onOpenLevelCheck();
      }, 220);
    } else {
      onOpenLevelCheck();
    }
  };

  const handleTriggerOpenProfile = (code: LanguageCode) => {
    if (!onOpenProfile) return;
    handleClose();
    if (profileTimerRef.current) {
      clearTimeout(profileTimerRef.current);
    }
    profileTimerRef.current = setTimeout(() => {
      profileTimerRef.current = null;
      onOpenProfile(code);
    }, 220);
  };

  return (
    <>
      {!hideTrigger ? (
        <TactilePressable
          pressedScale={0.96}
          haptic="selection"
          onPress={handleOpen}
          accessibilityRole="button"
          accessibilityLabel={`${ui.dropdown.yourPenpals}: ${activeProfile.name} · ${ui.languageNames[activeLanguage]}`}
          style={[
            styles.triggerPill,
            {
              backgroundColor: colors.backgroundPaper,
              borderColor: colors.border,
              shadowColor: colors.shadow,
            },
          ]}>
          <PenpalAvatar language={activeLanguage} size={26} expression={activeExpression} />
          <Text
            style={[styles.triggerLabel, { color: colors.text }]}
            numberOfLines={1}
            ellipsizeMode="tail">
            {activeProfile.name} · {activeProfile.nativeLanguageLabel}
          </Text>
          <Ionicons name="chevron-down" size={15} color={colors.textSecondary} />
        </TactilePressable>
      ) : null}

      <AnimatedModal
        visible={open}
        onRequestClose={handleClose}
        variant="sheet"
        backdropStyle={styles.backdrop}
        backdropAccessibilityLabel={ui.common.close}
        contentStyle={[
          styles.sheet,
          {
            backgroundColor: colors.backgroundPaper,
            borderColor: colors.border,
            shadowColor: colors.shadow,
          },
        ]}>
        {/* Modal Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <View style={styles.headerTopRow}>
            <View style={styles.headerTitleBlock}>
              <Text style={[styles.sheetTitle, { color: colors.text }]}>
                {view === 'choose' ? ui.dropdown.yourPenpals : ui.dropdown.managePenpals}
              </Text>
              <Text style={[styles.sheetSubtitle, { color: colors.textSecondary }]}>
                {view === 'choose'
                  ? fmt(ui.dropdown.chooseSubtitle, { count: visibleEnabledCodes.length })
                  : ui.dropdown.swapSubtitle}
              </Text>
            </View>

            <TactilePressable
              pressedScale={0.92}
              onPress={handleClose}
              style={[styles.closeBtn, { backgroundColor: colors.backgroundElement }]}
              accessibilityRole="button"
              accessibilityLabel={ui.common.close}>
              <Ionicons name="close" size={18} color={colors.textSecondary} />
            </TactilePressable>
          </View>

          {/* Header Toggle: Choose penpal vs Swap dialects */}
          <View
            style={[
              styles.modeToggleBar,
              { backgroundColor: colors.backgroundElement },
            ]}>
            <TactilePressable
              pressedScale={0.96}
              haptic="selection"
              onPress={() => setView('choose')}
              accessibilityRole="button"
              accessibilityState={{ selected: view === 'choose' }}
              style={[
                styles.modeToggleBtn,
                view === 'choose' && {
                  backgroundColor: colors.backgroundPaper,
                  shadowColor: colors.shadow,
                  shadowOpacity: 0.08,
                  shadowRadius: 3,
                  shadowOffset: { width: 0, height: 1 },
                  elevation: 1,
                },
              ]}>
              <Ionicons
                name="chatbubbles-outline"
                size={14}
                color={view === 'choose' ? activeAccent : colors.textSecondary}
              />
              <Text
                style={[
                  styles.modeToggleText,
                  { color: view === 'choose' ? colors.text : colors.textSecondary },
                ]}>
                {ui.dropdown.yourPenpals}
              </Text>
            </TactilePressable>

            <TactilePressable
              pressedScale={0.96}
              haptic="selection"
              onPress={() => setView('swap')}
              accessibilityRole="button"
              accessibilityState={{ selected: view === 'swap' }}
              style={[
                styles.modeToggleBtn,
                view === 'swap' && {
                  backgroundColor: colors.backgroundPaper,
                  shadowColor: colors.shadow,
                  shadowOpacity: 0.08,
                  shadowRadius: 3,
                  shadowOffset: { width: 0, height: 1 },
                  elevation: 1,
                },
              ]}>
              <Ionicons
                name="swap-horizontal-outline"
                size={14}
                color={view === 'swap' ? activeAccent : colors.textSecondary}
              />
              <Text
                style={[
                  styles.modeToggleText,
                  { color: view === 'swap' ? colors.text : colors.textSecondary },
                ]}>
                {ui.dropdown.managePenpals}
              </Text>
            </TactilePressable>
          </View>
        </View>

        {/* Modal Body */}
        <ScrollView
          style={styles.bodyScroll}
          contentContainerStyle={styles.bodyContent}
          showsVerticalScrollIndicator={false}>
          {view === 'choose' ? (
            chooseGroups.map((group) => (
              <View key={group.family} style={styles.familySection}>
                <Text style={[styles.familyHeading, { color: colors.textMuted }]}>
                  {ui.languageFamilies[group.family]}
                </Text>

                <View style={styles.packList}>
                  {group.packs.map((pack) => {
                    const isSelected = pack.code === activeLanguage;
                    const packAccent = getPenpalAccent(pack.code, isDark);
                    const packSoftBg = isDark
                      ? pack.profile.accentSoftDark
                      : pack.profile.accentSoft;
                    const progress = getDialectProgress(pack.code);

                    const rowContent = (
                      <>
                        <PenpalAvatar language={pack.code} size={44} />

                        <View style={styles.packMeta}>
                          <View style={styles.packTitleRow}>
                            <Text
                              style={[styles.packName, { color: colors.text }]}
                              numberOfLines={1}>
                              {pack.profile.name} · {pack.profile.nativeLanguageLabel}
                            </Text>
                            {pack.hiddenByDefault ? (
                              <View
                                style={[
                                  styles.bonusPill,
                                  {
                                    backgroundColor: colors.backgroundPaper,
                                    borderColor: `${packAccent}55`,
                                  },
                                ]}>
                                <Text
                                  style={[styles.bonusPillText, { color: packAccent }]}
                                  numberOfLines={1}>
                                  {ui.settings.backAlleyBonus}
                                </Text>
                              </View>
                            ) : null}
                          </View>

                          <Text
                            style={[styles.packCityLine, { color: colors.textSecondary }]}
                            numberOfLines={1}>
                            {pack.profile.city} · {ui.languageNames[pack.code]}
                          </Text>

                          <View style={styles.packBadgesRow}>
                            <View
                              style={[
                                styles.metaChip,
                                {
                                  backgroundColor: colors.backgroundPaper,
                                  borderColor: colors.border,
                                },
                              ]}>
                              <Text
                                style={[styles.metaChipText, { color: packAccent }]}
                                numberOfLines={1}>
                                {ui.levels[progress.level]}
                              </Text>
                            </View>

                            <Text
                              style={[styles.phraseCountText, { color: colors.textMuted }]}
                              numberOfLines={1}>
                              {progress.phraseCount}{' '}
                              {progress.phraseCount === 1
                                ? ui.journal.phraseSingular
                                : ui.journal.phrasePlural}
                            </Text>
                          </View>
                        </View>
                      </>
                    );

                    if (isSelected && onOpenProfile) {
                      return (
                        <View
                          key={pack.code}
                          style={[
                            styles.packRow,
                            {
                              backgroundColor: packSoftBg,
                              borderColor: packAccent,
                            },
                          ]}>
                          <TactilePressable
                            pressedScale={0.98}
                            haptic="selection"
                            onPress={() => handleChooseLanguage(pack.code)}
                            accessibilityRole="button"
                            accessibilityState={{ selected: true }}
                            accessibilityLabel={`${pack.profile.name} · ${ui.languageNames[pack.code]}`}
                            style={styles.packRowMainTap}>
                            {rowContent}
                          </TactilePressable>

                          <View style={styles.packRowTrailing}>
                            <TactilePressable
                              pressedScale={0.92}
                              haptic="selection"
                              hitSlop={6}
                              onPress={() => handleTriggerOpenProfile(pack.code)}
                              accessibilityRole="button"
                              accessibilityLabel={fmt(ui.profile.viewProfileA11y, {
                                name: pack.profile.name,
                              })}
                              style={[
                                styles.profileIconBtn,
                                { backgroundColor: colors.backgroundPaper },
                              ]}>
                              <Ionicons
                                name="person-circle-outline"
                                size={20}
                                color={packAccent}
                              />
                            </TactilePressable>

                            <Ionicons
                              name="checkmark-circle"
                              size={22}
                              color={packAccent}
                            />
                          </View>
                        </View>
                      );
                    }

                    return (
                      <TactilePressable
                        key={pack.code}
                        pressedScale={0.98}
                        haptic="selection"
                        onPress={() => handleChooseLanguage(pack.code)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        accessibilityLabel={`${pack.profile.name} · ${ui.languageNames[pack.code]}`}
                        style={[
                          styles.packRow,
                          {
                            backgroundColor: isSelected
                              ? packSoftBg
                              : colors.backgroundElement,
                            borderColor: isSelected ? packAccent : 'transparent',
                          },
                        ]}>
                        {rowContent}

                        {isSelected ? (
                          <Ionicons
                            name="checkmark-circle"
                            size={22}
                            color={packAccent}
                          />
                        ) : (
                          <Ionicons
                            name="chevron-forward"
                            size={16}
                            color={colors.textMuted}
                          />
                        )}
                      </TactilePressable>
                    );
                  })}
                </View>
              </View>
            ))
          ) : (
            swapGroups.map((group) => (
              <View key={group.family} style={styles.familySection}>
                <Text style={[styles.familyHeading, { color: colors.textMuted }]}>
                  {ui.languageFamilies[group.family]}
                </Text>

                <View style={styles.packList}>
                  {group.packs.map((pack) => {
                    const isEnabled = visibleEnabledSet.has(pack.code);
                    const isLastActive =
                      isEnabled && visibleEnabledCodes.length <= 1;
                    const packAccent = getPenpalAccent(pack.code, isDark);
                    const packSoftBg = isDark
                      ? pack.profile.accentSoftDark
                      : pack.profile.accentSoft;
                    const progress = getDialectProgress(pack.code);

                    return (
                      <View
                        key={pack.code}
                        style={[
                          styles.swapRow,
                          {
                            backgroundColor: isEnabled
                              ? colors.backgroundElement
                              : colors.background,
                            borderColor: colors.border,
                            opacity: isEnabled ? 1 : 0.78,
                          },
                        ]}>
                        <PenpalAvatar language={pack.code} size={44} />

                        <View style={styles.packMeta}>
                          <View style={styles.packTitleRow}>
                            <Text
                              style={[styles.packName, { color: colors.text }]}
                              numberOfLines={1}>
                              {pack.profile.name} · {pack.profile.nativeLanguageLabel}
                            </Text>
                            {pack.hiddenByDefault ? (
                              <View
                                style={[
                                  styles.bonusPill,
                                  {
                                    backgroundColor: packSoftBg,
                                    borderColor: `${packAccent}55`,
                                  },
                                ]}>
                                <Text
                                  style={[styles.bonusPillText, { color: packAccent }]}
                                  numberOfLines={1}>
                                  {ui.settings.backAlleyBonus}
                                </Text>
                              </View>
                            ) : null}
                          </View>

                          <Text
                            style={[styles.packCityLine, { color: colors.textSecondary }]}
                            numberOfLines={1}>
                            {pack.profile.city} · {ui.languageNames[pack.code]} ·{' '}
                            {progress.phraseCount}{' '}
                            {progress.phraseCount === 1
                              ? ui.journal.phraseSingular
                              : ui.journal.phrasePlural}
                            {isLastActive ? ` · ${ui.dropdown.keepOneActive}` : ''}
                          </Text>
                        </View>

                        <Switch
                          value={isEnabled}
                          disabled={isLastActive}
                          onValueChange={(val) =>
                            toggleLanguageEnabled(pack.code, val)
                          }
                          trackColor={{
                            false: colors.backgroundSelected,
                            true: packAccent,
                          }}
                          thumbColor="#FFFFFF"
                          {...WEB_SWITCH_PROPS}
                          accessibilityLabel={`${pack.profile.name} · ${ui.languageNames[pack.code]}`}
                        />
                      </View>
                    );
                  })}
                </View>
              </View>
            ))
          )}
        </ScrollView>

        {/* Footer Level Check Pill */}
        {view === 'choose' && onOpenLevelCheck ? (
          <View
            style={[
              styles.footer,
              {
                borderTopColor: colors.border,
                backgroundColor: colors.backgroundPaper,
              },
            ]}>
            <TactilePressable
              pressedScale={0.96}
              haptic="selection"
              onPress={handleTriggerLevelCheck}
              accessibilityRole="button"
              accessibilityLabel={`${ui.dropdown.checkMyLevel} · ${activeProfile.name}`}
              style={[
                styles.levelCheckPill,
                {
                  backgroundColor: activeSoftBg,
                  borderColor: `${activeAccent}45`,
                },
              ]}>
              <Ionicons name="mic-outline" size={16} color={activeAccent} />
              <Text
                style={[styles.levelCheckPillText, { color: activeAccent }]}
                numberOfLines={2}>
                {ui.dropdown.checkMyLevel} · {activeProfile.name}
              </Text>
              <Ionicons name="chevron-forward" size={15} color={activeAccent} />
            </TactilePressable>
          </View>
        ) : null}
      </AnimatedModal>
    </>
  );
}

const styles = StyleSheet.create({
  triggerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 6,
    paddingLeft: 9,
    paddingRight: 11,
    borderRadius: Radius.pill,
    borderWidth: 1,
    flexShrink: 1,
    minWidth: 0,
    maxWidth: 260,
    shadowOpacity: 0.06,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
    elevation: 1,
  },
  triggerDot: {
    width: 7,
    height: 7,
    borderRadius: Radius.pill,
    flexShrink: 0,
  },
  triggerMonogramBadge: {
    width: 24,
    height: 24,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  triggerMonogramText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  triggerLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    flexShrink: 1,
    minWidth: 0,
  },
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
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: Spacing.md,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  headerTitleBlock: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  sheetTitle: {
    fontSize: 19,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  sheetSubtitle: {
    fontSize: 12,
    lineHeight: 17,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeToggleBar: {
    flexDirection: 'row',
    padding: 3,
    borderRadius: Radius.md,
    gap: 4,
  },
  modeToggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: Radius.sm + 2,
  },
  modeToggleText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  bodyScroll: {
    flexShrink: 1,
  },
  bodyContent: {
    padding: Spacing.lg,
    gap: Spacing.lg,
  },
  familySection: {
    gap: Spacing.sm,
  },
  familyHeading: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.65,
    paddingHorizontal: 2,
  },
  packList: {
    gap: Spacing.sm,
  },
  packRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    borderRadius: Radius.md,
    borderWidth: 1.5,
  },
  packRowMainTap: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  packRowTrailing: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  profileIconBtn: {
    width: 34,
    height: 34,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swapRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  avatarCircle: {
    width: 42,
    height: 42,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarMonogram: {
    fontSize: 18,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  avatarCircleSmall: {
    width: 36,
    height: 36,
    borderRadius: Radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarMonogramSmall: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Fonts?.serif,
  },
  packMeta: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  packTitleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  packName: {
    fontSize: 14.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  bonusPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  bonusPillText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  packCityLine: {
    fontSize: 12,
  },
  packBadgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  metaChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  metaChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  phraseCountText: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  footer: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  levelCheckPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: 11,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  levelCheckPillText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '700',
    lineHeight: 17,
  },
});
