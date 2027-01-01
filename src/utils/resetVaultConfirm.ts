/**
 * Pure, Node-importable confirmation helper for permanent vault deletion & sync-password reset.
 *
 * Keeps destructive type-to-confirm validation deterministic and directly testable under
 * `node --test` without pulling in React Native or Expo modules.
 */

export const DELETE_CONFIRM_KEYWORD = 'DELETE';

/**
 * Returns `true` only when the user explicitly types `DELETE` (case-insensitive,
 * ignoring leading/trailing whitespace) to unlock permanent data erasure.
 */
export function isDeleteConfirmationValid(input: string): boolean {
  return input.trim().toUpperCase() === DELETE_CONFIRM_KEYWORD;
}
