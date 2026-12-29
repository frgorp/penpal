import { ALL_LANGUAGE_PACKS } from '@/languages/registry';
import type { CameraSampleSign, CameraSampleSignPalette } from '@/languages/types';
import type { LanguageCode } from '@/types/penpal';

export type { CameraSampleSign, CameraSampleSignPalette };

export const CAMERA_SAMPLE_SIGNS: Record<LanguageCode, CameraSampleSign[]> =
  ALL_LANGUAGE_PACKS.reduce(
    (acc, pack) => {
      acc[pack.code] = pack.cameraSampleSigns;
      return acc;
    },
    {} as Record<LanguageCode, CameraSampleSign[]>,
  );
