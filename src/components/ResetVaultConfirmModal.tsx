import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AnimatedModal, TactilePressable } from '@/components/Motion';
import {
  Fonts,
  getPaperCardShadow,
  Radius,
  Spacing,
} from '@/constants/theme';
import { useI18n } from '@/hooks/use-i18n';
import { useTheme } from '@/hooks/use-theme';
import {
  DELETE_CONFIRM_KEYWORD,
  isDeleteConfirmationValid,
} from '@/utils/resetVaultConfirm';

export type ResetVaultConfirmMode = 'forgot_password' | 'wipe_all';

export interface ResetVaultConfirmModalProps {
  visible: boolean;
  mode: ResetVaultConfirmMode;
  /** Signed-in account email or display label when erasing cloud data. */
  accountEmail?: string | null;
  /** Whether Firebase Cloud documents are also erased alongside local storage. */
  includesCloudData: boolean;
  /** Invoked after typing `DELETE` and confirming; should wipe data and report `{ ok, error? }`. */
  onConfirm: () => Promise<{ ok: boolean; error?: string }>;
  /** Called when the user cancels or after deletion succeeds cleanly. */
  onClose: () => void;
}

/**
 * Unmistakable high-friction danger confirmation modal shared by `WebAuthGate` (forgotten
 * sync password recovery) and `Settings` (forgot passphrase & full account data wipe).
 *
 * Requires explicitly typing `DELETE` to arm the crimson destructive action so learners
 * never accidentally wipe their encrypted cloud vault or local penpal history.
 */
export function ResetVaultConfirmModal({
  visible,
  mode,
  accountEmail,
  includesCloudData,
  onConfirm,
  onClose,
}: ResetVaultConfirmModalProps) {
  const { colors, isDark } = useTheme();
  const { ui } = useI18n();

  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Always clear typed confirmation & transient errors whenever the dialog opens or closes.
  useEffect(() => {
    setConfirmText('');
    setError(null);
    setDeleting(false);
  }, [visible]);

  const canConfirm = isDeleteConfirmationValid(confirmText);
  const paperShadow = getPaperCardShadow(isDark);

  // High-contrast crimson tones tuned for legible white button text in both light & dark mode.
  const crimsonStrong = isDark ? '#C83E37' : '#B83B3B';
  const dangerBorder = isDark ? '#E2746A' : '#B83B3B';
  const dangerLockedBg = isDark ? '#3A2322' : '#E9CBC9';
  const dangerLockedText = isDark ? '#9E7471' : '#8F5B58';

  const title =
    mode === 'forgot_password'
      ? ui.resetVault.titleForgotPassword
      : ui.resetVault.titleWipeAll;

  const confirmCtaLabel =
    mode === 'forgot_password'
      ? ui.resetVault.confirmForgotPasswordCta
      : ui.resetVault.confirmWipeAllCta;

  const bullets = [
    includesCloudData
      ? ui.resetVault.bulletConversationsCloud
      : ui.resetVault.bulletConversationsLocal,
    ui.resetVault.bulletPhrasesMemories,
    includesCloudData
      ? mode === 'forgot_password'
        ? ui.resetVault.bulletEncryptionReset
        : ui.resetVault.bulletEncryptionWipe
      : ui.resetVault.bulletSettingsLocal,
  ];

  const handleConfirmPress = async () => {
    if (!canConfirm || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      const res = await onConfirm();
      if (!res.ok) {
        setError(res.error ?? ui.webAuth.vaultErrorBody);
        return;
      }
      setConfirmText('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : ui.webAuth.vaultErrorBody);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AnimatedModal
      visible={visible}
      variant="dialog"
      onRequestClose={() => {
        if (!deleting) onClose();
      }}
      closeOnBackdropPress={!deleting}
      backdropAccessibilityLabel={ui.resetVault.cancelKeepData}
      backdropStyle={{
        backgroundColor: isDark
          ? 'rgba(12, 6, 6, 0.78)'
          : 'rgba(30, 12, 12, 0.68)',
      }}
      contentStyle={styles.modalContentWrap}>
      <View
        testID="reset-vault-confirm-modal"
        style={[
          styles.card,
          paperShadow,
          {
            backgroundColor: colors.backgroundPaper,
            borderColor: dangerBorder,
          },
        ]}>
        <View style={styles.cardClip}>
          {/* Unmistakable 5px crimson danger header bar */}
          <View style={[styles.dangerTopBar, { backgroundColor: crimsonStrong }]} />

          <ScrollView
            style={styles.cardScroll}
            contentContainerStyle={styles.cardBody}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            {/* Warning hero: 52px circular crimson badge + uppercase danger pill */}
            <View style={styles.heroWrap}>
              <View
                style={[
                  styles.warningHalo,
                  { backgroundColor: colors.dangerSoft },
                ]}>
                <View
                  style={[
                    styles.warningCircle,
                    { backgroundColor: crimsonStrong },
                  ]}>
                  <Ionicons name="warning" size={28} color="#FFFFFF" />
                </View>
              </View>

              <View
                style={[
                  styles.dangerBadgePill,
                  {
                    backgroundColor: colors.dangerSoft,
                    borderColor: `${dangerBorder}66`,
                  },
                ]}>
                <Ionicons name="alert-circle" size={12} color={colors.danger} />
                <Text style={[styles.dangerBadgeText, { color: colors.danger }]}>
                  {ui.resetVault.dangerBadge}
                </Text>
              </View>
            </View>

            {/* Bold serif headline */}
            <Text style={[styles.title, { color: colors.text }]}>{title}</Text>

            {/* Signed-in account email pill when erasing cloud data */}
            {includesCloudData && accountEmail ? (
              <View
                testID="reset-vault-account-pill"
                style={[
                  styles.accountPill,
                  {
                    backgroundColor: colors.backgroundElement,
                    borderColor: colors.borderStrong,
                  },
                ]}>
                <Ionicons
                  name="person-circle-outline"
                  size={15}
                  color={colors.textSecondary}
                />
                <Text
                  style={[styles.accountPillText, { color: colors.text }]}
                  numberOfLines={1}>
                  {accountEmail}
                </Text>
              </View>
            ) : null}

            {/* High-visibility red-tinted warning box */}
            <View
              style={[
                styles.warningBox,
                {
                  backgroundColor: colors.dangerSoft,
                  borderColor: dangerBorder,
                },
              ]}>
              <Text style={[styles.warningBoxLead, { color: colors.danger }]}>
                {ui.resetVault.cannotBeUndoneLead}
              </Text>
              <View style={styles.bulletList}>
                {bullets.map((line, index) => (
                  <View key={index} style={styles.bulletRow}>
                    <Ionicons
                      name="close-circle"
                      size={16}
                      color={colors.danger}
                      style={styles.bulletIcon}
                    />
                    <Text style={[styles.bulletText, { color: colors.text }]}>
                      {line}
                    </Text>
                  </View>
                ))}
              </View>
            </View>

            {/* Type-DELETE-to-confirm safety friction */}
            <View style={styles.confirmFieldWrap}>
              <Text style={[styles.confirmPromptLabel, { color: colors.text }]}>
                {ui.resetVault.typeToConfirmPrompt}
              </Text>
              <View style={styles.confirmInputWrap}>
                <TextInput
                  testID="reset-vault-confirm-input"
                  value={confirmText}
                  onChangeText={(val) => {
                    setConfirmText(val);
                    if (error) setError(null);
                  }}
                  placeholder={DELETE_CONFIRM_KEYWORD}
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  spellCheck={false}
                  editable={!deleting}
                  returnKeyType="done"
                  accessibilityLabel={ui.resetVault.typeToConfirmPrompt}
                  onSubmitEditing={() => {
                    if (canConfirm && !deleting) {
                      void handleConfirmPress();
                    }
                  }}
                  style={[
                    styles.confirmInput,
                    Platform.OS === 'web'
                      ? ({ outlineStyle: 'none' } as Record<string, unknown>)
                      : null,
                    {
                      backgroundColor: canConfirm
                        ? colors.dangerSoft
                        : colors.background,
                      borderColor: canConfirm ? dangerBorder : `${dangerBorder}66`,
                      borderWidth: canConfirm ? 2 : 1.5,
                      color: colors.text,
                    },
                  ]}
                />
                {canConfirm ? (
                  <View style={styles.confirmMatchedIcon} pointerEvents="none">
                    <Ionicons
                      name="checkmark-circle"
                      size={20}
                      color={colors.danger}
                    />
                  </View>
                ) : null}
              </View>
            </View>

            {/* Error banner if deletion fails */}
            {error ? (
              <View
                testID="reset-vault-error-banner"
                style={[
                  styles.errorBanner,
                  {
                    backgroundColor: colors.dangerSoft,
                    borderColor: dangerBorder,
                  },
                ]}>
                <Ionicons name="alert-circle" size={16} color={colors.danger} />
                <Text style={[styles.errorText, { color: colors.danger }]}>
                  {error}
                </Text>
              </View>
            ) : null}

            {/* Prominent safe escape + locked-until-DELETE crimson destructive button */}
            <View style={styles.actionsStack}>
              <TactilePressable
                testID="reset-vault-cancel-btn"
                haptic="selection"
                disabled={deleting}
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel={ui.resetVault.cancelKeepData}
                style={[
                  styles.cancelBtn,
                  {
                    backgroundColor: colors.backgroundElement,
                    borderColor: colors.borderStrong,
                    opacity: deleting ? 0.55 : 1,
                  },
                ]}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={17}
                  color={colors.text}
                />
                <Text style={[styles.cancelBtnText, { color: colors.text }]}>
                  {ui.resetVault.cancelKeepData}
                </Text>
              </TactilePressable>

              <TactilePressable
                testID="reset-vault-confirm-btn"
                depth={canConfirm ? 'chunky' : 'flat'}
                haptic="medium"
                disabled={!canConfirm || deleting}
                onPress={() => {
                  void handleConfirmPress();
                }}
                accessibilityRole="button"
                accessibilityLabel={confirmCtaLabel}
                accessibilityState={{ disabled: !canConfirm || deleting }}
                style={[
                  styles.dangerConfirmBtn,
                  {
                    backgroundColor: canConfirm ? crimsonStrong : dangerLockedBg,
                    opacity: deleting ? 0.78 : canConfirm ? 1 : 0.72,
                  },
                ]}>
                {deleting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons
                    name={canConfirm ? 'trash' : 'lock-closed-outline'}
                    size={17}
                    color={canConfirm ? '#FFFFFF' : dangerLockedText}
                  />
                )}
                <Text
                  style={[
                    styles.dangerConfirmBtnText,
                    { color: canConfirm ? '#FFFFFF' : dangerLockedText },
                  ]}>
                  {deleting ? ui.resetVault.deletingProgress : confirmCtaLabel}
                </Text>
              </TactilePressable>
            </View>
          </ScrollView>
        </View>
      </View>
    </AnimatedModal>
  );
}

const styles = StyleSheet.create({
  modalContentWrap: {
    width: '100%',
    maxWidth: 444,
    maxHeight: '92%',
  },
  card: {
    width: '100%',
    maxHeight: '100%',
    borderRadius: Radius.lg,
    borderWidth: 1.5,
  },
  cardClip: {
    width: '100%',
    maxHeight: '100%',
    borderRadius: Radius.lg - 1.5,
    overflow: 'hidden',
  },
  dangerTopBar: {
    width: '100%',
    height: 5,
  },
  cardScroll: {
    width: '100%',
  },
  cardBody: {
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.lg + 2,
    paddingBottom: Spacing.xl,
    alignItems: 'center',
  },
  heroWrap: {
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  warningHalo: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  warningCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  dangerBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
  title: {
    fontFamily: Fonts?.serif,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: Spacing.sm + 2,
  },
  accountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radius.pill,
    borderWidth: 1,
    marginBottom: Spacing.md,
  },
  accountPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    flexShrink: 1,
  },
  warningBox: {
    width: '100%',
    borderRadius: Radius.md,
    borderWidth: 1,
    padding: Spacing.md,
    gap: Spacing.sm,
    marginBottom: Spacing.md + 2,
  },
  warningBoxLead: {
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '700',
  },
  bulletList: {
    gap: Spacing.xs + 3,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  bulletIcon: {
    marginTop: 1,
    flexShrink: 0,
  },
  bulletText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500',
  },
  confirmFieldWrap: {
    width: '100%',
    gap: 6,
    marginBottom: Spacing.md + 2,
  },
  confirmPromptLabel: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
  },
  confirmInputWrap: {
    width: '100%',
    position: 'relative',
    justifyContent: 'center',
  },
  confirmInput: {
    width: '100%',
    minHeight: 46,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingRight: 40,
    paddingVertical: Spacing.sm + 2,
    fontSize: 15,
    fontWeight: '700',
    fontFamily: Fonts?.mono,
    letterSpacing: 1.4,
  },
  confirmMatchedIcon: {
    position: 'absolute',
    right: 12,
  },
  errorBanner: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    marginBottom: Spacing.md,
  },
  errorText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '600',
  },
  actionsStack: {
    width: '100%',
    gap: Spacing.sm + 2,
  },
  cancelBtn: {
    width: '100%',
    minHeight: 46,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  dangerConfirmBtn: {
    width: '100%',
    minHeight: 50,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  dangerConfirmBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
    textAlign: 'center',
    flexShrink: 1,
  },
});
