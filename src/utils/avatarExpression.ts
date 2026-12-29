import type { PenpalExpression } from '@/types/penpal';

export interface AvatarEntry<T> {
  default: T;
  /** Strictly optional per-character expression overrides; missing expressions fall back to `default`. */
  expressions?: Partial<Record<PenpalExpression, T>>;
}

export interface LivePenpalExpressionState {
  isRecording?: boolean;
  isProcessing?: boolean;
  isPlayingAudio?: boolean;
  hintsOpen?: boolean;
  hasSkippedPrompt?: boolean;
  spottedWord?: boolean;
  messageMood?: PenpalExpression;
}

/**
 * Resolves the best sprite for a requested expression while guaranteeing graceful fallback:
 * if a character lacks the requested expression (or has no `expressions` map at all),
 * seamlessly skips it and returns `entry.default`.
 */
export function resolveAvatarEntry<T>(
  entry: AvatarEntry<T> | undefined,
  expression?: PenpalExpression,
): T | undefined {
  if (!entry) {
    return undefined;
  }
  if (!expression) {
    return entry.default;
  }
  return entry.expressions?.[expression] ?? entry.default;
}

/**
 * Deterministically infers a live reactive penpal expression from UI interaction state.
 * Priority: listening > talking > confused > surprised > messageMood > happy.
 */
export function inferLivePenpalExpression(
  state: LivePenpalExpressionState,
): PenpalExpression {
  if (state.isRecording || state.isProcessing) {
    return 'listening';
  }
  if (state.isPlayingAudio) {
    return 'talking';
  }
  if (state.hintsOpen || state.hasSkippedPrompt) {
    return 'confused';
  }
  if (state.spottedWord) {
    return 'surprised';
  }
  if (state.messageMood) {
    return state.messageMood;
  }
  return 'happy';
}
