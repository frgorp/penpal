import type { ImageProps } from 'expo-image';

import type { PenpalId } from '@/types/penpal';

export type PenpalAvatarSource = NonNullable<ImageProps['source']>;

/**
 * Static bundled Ghibli-inspired penpal character portraits (320x320 JPEGs).
 * Kept outside `src/languages/` so the language registry stays 100% pure TypeScript
 * for direct `node --test` execution without Metro asset loaders.
 */
export const PENPAL_AVATARS: Record<PenpalId, PenpalAvatarSource> = {
  haru: require('../../assets/images/penpals/haru.jpg'),
  camille: require('../../assets/images/penpals/camille.jpg'),
  an: require('../../assets/images/penpals/an.jpg'),
  lei: require('../../assets/images/penpals/lei.jpg'),
  wing: require('../../assets/images/penpals/wing.jpg'),
  minji: require('../../assets/images/penpals/minji.jpg'),
  sofia: require('../../assets/images/penpals/sofia.jpg'),
  lukas: require('../../assets/images/penpals/lukas.jpg'),
  maya: require('../../assets/images/penpals/maya.jpg'),
  oliver: require('../../assets/images/penpals/oliver.jpg'),
  beau: require('../../assets/images/penpals/beau.jpg'),
  moqing: require('../../assets/images/penpals/moqing.jpg'),
  fei: require('../../assets/images/penpals/fei.jpg'),
};
