import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

import { LEVEL_DESCRIPTIONS, PENPALS } from '@/constants/penpals';
import { Fonts, MaxContentWidth, Radius, Spacing } from '@/constants/theme';
import { usePenpal } from '@/context/PenpalContext';
import { useTheme } from '@/hooks/use-theme';
import {
  ALL_LANGUAGE_PACKS,
  getPenpalAccent,
  getVisibleLanguages,
} from '@/languages/registry';
import type { LanguagePack } from '@/languages/types';
import type { LanguageCode } from '@/types/penpal';

export interface PenpalDropdownProps {
  activeLanguage: LanguageCode;
  onSelectLanguage: (language: LanguageCode) => void;
  onOpenLevelCheck?: () => void;
}

type DropdownView = 'choose' | 'swap';

interface PackGroup {
  familyLabel: string;
  packs: LanguagePack[];
}

function groupPacksByFamily(packs: LanguagePack[]): PackGroup[] {
  const groups: PackGroup[] = [];
  const byFamily = new Map<string, PackGroup>();

  for (const pack of packs) {
    const existing = byFamily.get(pack.familyLabel);
    if (existing) {
      existing.packs.push(pack);
    } else {
      const next: PackGroup = {
        familyLabel: pack.familyLabel,
        packs: [pack],
      };
      byFamily.set(pack.familyLabel, next);
      groups.push(next);
    }
  }

  return groups;
}

export function PenpalDropdown({
  activeLanguage,
  onSelectLanguage,
  onOpenLevelCheck,
}: PenpalDropdownProps): React.JSX.Element {
  const { colors, isDark } = useTheme();
  const { settings, toggleLanguageEnabled, getDialectProgress } = usePenpal();

  const [open, setOpen] = useState(false);
  const [view, setView] = useState<DropdownView>('choose');
  const levelCheckTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (levelCheckTimerRef.current) {
        clearTimeout(levelCheckTimerRef.current);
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
    setView('choose');
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
  };

  const handleChooseLanguage = (code: LanguageCode) => {
    setOpen(false);
    if (code !== activeLanguage) {
      onSelectLanguage(code);
    }
  };

  const handleTriggerLevelCheck = () => {
    if (!onOpenLevelCheck) return;
    setOpen(false);
    if (Platform.OS === 'ios') {
      if (levelCheckTimerRef.current) {
        clearTimeout(levelCheckTimerRef.current);
      }
      levelCheckTimerRef.current = setTimeout(() => {
        levelCheckTimerRef.current = null;
        onOpenLevelCheck();
      }, 180);
    } else {
      onOpenLevelCheck();
    }
  };

  return (
    <>
      <Pressable
        onPress={handleOpen}
        accessibilityRole="button"
        accessibilityLabel={`Switch penpal, currently ${activeProfile.name} for ${activeProfile.languageLabel}`}
        style={({ pressed }) => [
          styles.triggerPill,
          {
            backgroundColor: colors.backgroundPaper,
            borderColor: colors.border,
            shadowColor: colors.shadow,
            opacity: pressed ? 0.86 : 1,
          },
        ]}>
        <View style={[styles.triggerDot, { backgroundColor: activeAccent }]} />
        <View style={[styles.triggerMonogramBadge, { backgroundColor: activeSoftBg }]}>
          <Text style={[styles.triggerMonogramText, { color: activeAccent }]}>
            {activeProfile.monogram}
          </Text>
        </View>
        <Text
          style={[styles.triggerLabel, { color: colors.text }]}
          numberOfLines={1}
          ellipsizeMode="tail">
          {activeProfile.name} · {activeProfile.nativeLanguageLabel}
        </Text>
        <Ionicons name="chevron-down" size={15} color={colors.textSecondary} />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={handleClose}>
        <View style={styles.backdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={handleClose}
            accessibilityLabel="Close penpal selector"
          />

          <View
            style={[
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
                    {view === 'choose' ? 'Your Penpals' : 'Swap Dialects'}
                  </Text>
                  <Text style={[styles.sheetSubtitle, { color: colors.textSecondary }]}>
                    {view === 'choose'
                      ? `${visibleEnabledCodes.length} active ${visibleEnabledCodes.length === 1 ? 'penpal' : 'penpals'} · switch anytime`
                      : 'Toggle dialects in or out — your letters & phrases always stay safe'}
                  </Text>
                </View>

                <Pressable
                  onPress={handleClose}
                  style={[styles.closeBtn, { backgroundColor: colors.backgroundElement }]}
                  accessibilityRole="button"
                  accessibilityLabel="Close penpal menu">
                  <Ionicons name="close" size={18} color={colors.textSecondary} />
                </Pressable>
              </View>

              {/* Header Toggle: Choose penpal vs Swap dialects */}
              <View
                style={[
                  styles.modeToggleBar,
                  { backgroundColor: colors.backgroundElement },
                ]}>
                <Pressable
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
                    Choose penpal
                  </Text>
                </Pressable>

                <Pressable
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
                    Swap dialects
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Modal Body */}
            <ScrollView
              style={styles.bodyScroll}
              contentContainerStyle={styles.bodyContent}
              showsVerticalScrollIndicator={false}>
              {view === 'choose' ? (
                chooseGroups.map((group) => (
                  <View key={group.familyLabel} style={styles.familySection}>
                    <Text style={[styles.familyHeading, { color: colors.textMuted }]}>
                      {group.familyLabel}
                    </Text>

                    <View style={styles.packList}>
                      {group.packs.map((pack) => {
                        const isSelected = pack.code === activeLanguage;
                        const packAccent = getPenpalAccent(pack.code, isDark);
                        const packSoftBg = isDark
                          ? pack.profile.accentSoftDark
                          : pack.profile.accentSoft;
                        const progress = getDialectProgress(pack.code);
                        const levelInfo = LEVEL_DESCRIPTIONS[progress.level];

                        return (
                          <Pressable
                            key={pack.code}
                            onPress={() => handleChooseLanguage(pack.code)}
                            accessibilityRole="button"
                            accessibilityState={{ selected: isSelected }}
                            accessibilityLabel={`Switch to ${pack.profile.name}, ${pack.profile.languageLabel}`}
                            style={({ pressed }) => [
                              styles.packRow,
                              {
                                backgroundColor: isSelected
                                  ? packSoftBg
                                  : colors.backgroundElement,
                                borderColor: isSelected ? packAccent : 'transparent',
                                opacity: pressed ? 0.88 : 1,
                              },
                            ]}>
                            <View
                              style={[
                                styles.avatarCircle,
                                {
                                  backgroundColor: isSelected
                                    ? colors.backgroundPaper
                                    : packSoftBg,
                                  borderColor: `${packAccent}45`,
                                },
                              ]}>
                              <Text style={[styles.avatarMonogram, { color: packAccent }]}>
                                {pack.profile.monogram}
                              </Text>
                            </View>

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
                                      Back-Alley Bonus
                                    </Text>
                                  </View>
                                ) : null}
                              </View>

                              <Text
                                style={[styles.packCityLine, { color: colors.textSecondary }]}
                                numberOfLines={1}>
                                {pack.profile.city} · {pack.profile.languageLabel}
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
                                    {levelInfo.shortLabel}
                                  </Text>
                                </View>

                                <Text
                                  style={[styles.phraseCountText, { color: colors.textMuted }]}
                                  numberOfLines={1}>
                                  {progress.phraseCount}{' '}
                                  {progress.phraseCount === 1 ? 'phrase' : 'phrases'}
                                </Text>
                              </View>
                            </View>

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
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ))
              ) : (
                swapGroups.map((group) => (
                  <View key={group.familyLabel} style={styles.familySection}>
                    <Text style={[styles.familyHeading, { color: colors.textMuted }]}>
                      {group.familyLabel}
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
                                borderColor: isEnabled ? colors.border : colors.border,
                                opacity: isEnabled ? 1 : 0.78,
                              },
                            ]}>
                            <View
                              style={[
                                styles.avatarCircleSmall,
                                {
                                  backgroundColor: packSoftBg,
                                  borderColor: `${packAccent}40`,
                                },
                              ]}>
                              <Text
                                style={[styles.avatarMonogramSmall, { color: packAccent }]}>
                                {pack.profile.monogram}
                              </Text>
                            </View>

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
                                      Back-Alley Bonus
                                    </Text>
                                  </View>
                                ) : null}
                              </View>

                              <Text
                                style={[styles.packCityLine, { color: colors.textSecondary }]}
                                numberOfLines={1}>
                                {pack.profile.city} · {progress.phraseCount}{' '}
                                {progress.phraseCount === 1 ? 'phrase' : 'phrases'}
                                {isLastActive ? ' · keep 1 active' : ''}
                              </Text>
                            </View>

                            <Switch
                              value={isEnabled}
                              disabled={isLastActive}
                              onValueChange={(val) =>
                                toggleLanguageEnabled(pack.code, val)
                              }
                              trackColor={{ true: packAccent }}
                              accessibilityLabel={`${isEnabled ? 'Hide' : 'Show'} ${pack.profile.name} (${pack.profile.languageLabel})`}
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
                <Pressable
                  onPress={handleTriggerLevelCheck}
                  accessibilityRole="button"
                  accessibilityLabel={`Quick 1-minute voice level check for ${activeProfile.name}`}
                  style={({ pressed }) => [
                    styles.levelCheckPill,
                    {
                      backgroundColor: activeSoftBg,
                      borderColor: `${activeAccent}45`,
                      opacity: pressed ? 0.84 : 1,
                    },
                  ]}>
                  <Ionicons name="mic-outline" size={16} color={activeAccent} />
                  <Text
                    style={[styles.levelCheckPillText, { color: activeAccent }]}
                    numberOfLines={2}>
                    Quick 1-min voice level check for {activeProfile.name}
                  </Text>
                  <Ionicons name="chevron-forward" size={15} color={activeAccent} />
                </Pressable>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>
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
