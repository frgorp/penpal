import type { ImageProps } from 'expo-image';
import { Platform } from 'react-native';

import type { PenpalExpression, PenpalId } from '@/types/penpal';
import type { AvatarEntry } from '@/utils/avatarExpression';

export type PenpalAvatarSource = NonNullable<ImageProps['source']>;
export type PenpalAvatarEntry = AvatarEntry<PenpalAvatarSource>;

/**
 * On standalone Android release builds, `scripts/build-apk.sh` injects `assets/images/penpals/`
 * directly into APK `assets/penpals/` via `mcj repack --replace-dir`, so adding or updating
 * portraits stays on the fast zero-Gradle repack path.
 */
const USE_ANDROID_APK_ASSETS = Platform.OS === 'android' && !__DEV__;

function androidAssetUri(filename: string): PenpalAvatarSource {
  return { uri: `file:///android_asset/penpals/${filename}` };
}

function buildAndroidAssetAvatars(
  bundled: Partial<Record<PenpalId, PenpalAvatarEntry>>,
): Partial<Record<PenpalId, PenpalAvatarEntry>> {
  const result: Partial<Record<PenpalId, PenpalAvatarEntry>> = {};
  for (const [id, entry] of Object.entries(bundled) as [PenpalId, PenpalAvatarEntry | undefined][]) {
    if (!entry) continue;
    const expressions: Partial<Record<PenpalExpression, PenpalAvatarSource>> = {};
    if (entry.expressions?.listening) expressions.listening = androidAssetUri(`${id}_listening.jpg`);
    if (entry.expressions?.talking) expressions.talking = androidAssetUri(`${id}_talking.jpg`);
    if (entry.expressions?.confused) expressions.confused = androidAssetUri(`${id}_confused.jpg`);
    if (entry.expressions?.surprised) expressions.surprised = androidAssetUri(`${id}_surprised.jpg`);
    result[id] = {
      default: androidAssetUri(`${id}.jpg`),
      ...(Object.keys(expressions).length > 0 ? { expressions } : {}),
    };
  }
  return result;
}

/**
 * Static bundled Ghibli-inspired penpal character portraits (`320x320` default + optional
 * `280x280` expression sprites).
 *
 * Kept outside `src/languages/` so the language registry stays 100% pure TypeScript
 * for direct `node --test` execution without Metro asset loaders.
 *
 * Optional Expressions Invariant:
 * Every entry's `expressions` map is strictly optional — new characters or partial sprite
 * sets only need `default` (or can even be omitted entirely for monogram fallback), and
 * `resolveAvatarEntry()` gracefully falls back to `default` for any missing expression.
 */
export const PENPAL_AVATARS_BUNDLED: Partial<Record<PenpalId, PenpalAvatarEntry>> = {
  haru: {
    default: require('../../assets/images/penpals/haru.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/haru_listening.jpg'),
      talking: require('../../assets/images/penpals/haru_talking.jpg'),
      confused: require('../../assets/images/penpals/haru_confused.jpg'),
      surprised: require('../../assets/images/penpals/haru_surprised.jpg'),
    },
  },
  aoi: {
    default: require('../../assets/images/penpals/aoi.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/aoi_listening.jpg'),
      talking: require('../../assets/images/penpals/aoi_talking.jpg'),
      confused: require('../../assets/images/penpals/aoi_confused.jpg'),
      surprised: require('../../assets/images/penpals/aoi_surprised.jpg'),
    },
  },
  daiki: {
    default: require('../../assets/images/penpals/daiki.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/daiki_listening.jpg'),
      talking: require('../../assets/images/penpals/daiki_talking.jpg'),
      confused: require('../../assets/images/penpals/daiki_confused.jpg'),
      surprised: require('../../assets/images/penpals/daiki_surprised.jpg'),
    },
  },
  mio: {
    default: require('../../assets/images/penpals/mio.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/mio_listening.jpg'),
      talking: require('../../assets/images/penpals/mio_talking.jpg'),
      confused: require('../../assets/images/penpals/mio_confused.jpg'),
      surprised: require('../../assets/images/penpals/mio_surprised.jpg'),
    },
  },
  camille: {
    default: require('../../assets/images/penpals/camille.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/camille_listening.jpg'),
      talking: require('../../assets/images/penpals/camille_talking.jpg'),
      confused: require('../../assets/images/penpals/camille_confused.jpg'),
      surprised: require('../../assets/images/penpals/camille_surprised.jpg'),
    },
  },
  an: {
    default: require('../../assets/images/penpals/an.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/an_listening.jpg'),
      talking: require('../../assets/images/penpals/an_talking.jpg'),
      confused: require('../../assets/images/penpals/an_confused.jpg'),
      surprised: require('../../assets/images/penpals/an_surprised.jpg'),
    },
  },
  lei: {
    default: require('../../assets/images/penpals/lei.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/lei_listening.jpg'),
      talking: require('../../assets/images/penpals/lei_talking.jpg'),
      confused: require('../../assets/images/penpals/lei_confused.jpg'),
      surprised: require('../../assets/images/penpals/lei_surprised.jpg'),
    },
  },
  wing: {
    default: require('../../assets/images/penpals/wing.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/wing_listening.jpg'),
      talking: require('../../assets/images/penpals/wing_talking.jpg'),
      confused: require('../../assets/images/penpals/wing_confused.jpg'),
      surprised: require('../../assets/images/penpals/wing_surprised.jpg'),
    },
  },
  minji: {
    default: require('../../assets/images/penpals/minji.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/minji_listening.jpg'),
      talking: require('../../assets/images/penpals/minji_talking.jpg'),
      confused: require('../../assets/images/penpals/minji_confused.jpg'),
      surprised: require('../../assets/images/penpals/minji_surprised.jpg'),
    },
  },
  sofia: {
    default: require('../../assets/images/penpals/sofia.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/sofia_listening.jpg'),
      talking: require('../../assets/images/penpals/sofia_talking.jpg'),
      confused: require('../../assets/images/penpals/sofia_confused.jpg'),
      surprised: require('../../assets/images/penpals/sofia_surprised.jpg'),
    },
  },
  lukas: {
    default: require('../../assets/images/penpals/lukas.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/lukas_listening.jpg'),
      talking: require('../../assets/images/penpals/lukas_talking.jpg'),
      confused: require('../../assets/images/penpals/lukas_confused.jpg'),
      surprised: require('../../assets/images/penpals/lukas_surprised.jpg'),
    },
  },
  maya: {
    default: require('../../assets/images/penpals/maya.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/maya_listening.jpg'),
      talking: require('../../assets/images/penpals/maya_talking.jpg'),
      confused: require('../../assets/images/penpals/maya_confused.jpg'),
      surprised: require('../../assets/images/penpals/maya_surprised.jpg'),
    },
  },
  oliver: {
    default: require('../../assets/images/penpals/oliver.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/oliver_listening.jpg'),
      talking: require('../../assets/images/penpals/oliver_talking.jpg'),
      confused: require('../../assets/images/penpals/oliver_confused.jpg'),
      surprised: require('../../assets/images/penpals/oliver_surprised.jpg'),
    },
  },
  beau: {
    default: require('../../assets/images/penpals/beau.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/beau_listening.jpg'),
      talking: require('../../assets/images/penpals/beau_talking.jpg'),
      confused: require('../../assets/images/penpals/beau_confused.jpg'),
      surprised: require('../../assets/images/penpals/beau_surprised.jpg'),
    },
  },
  wyatt: {
    default: require('../../assets/images/penpals/wyatt.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/wyatt_listening.jpg'),
      talking: require('../../assets/images/penpals/wyatt_talking.jpg'),
      confused: require('../../assets/images/penpals/wyatt_confused.jpg'),
      surprised: require('../../assets/images/penpals/wyatt_surprised.jpg'),
    },
  },
  becky: {
    default: require('../../assets/images/penpals/becky.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/becky_listening.jpg'),
      talking: require('../../assets/images/penpals/becky_talking.jpg'),
      confused: require('../../assets/images/penpals/becky_confused.jpg'),
      surprised: require('../../assets/images/penpals/becky_surprised.jpg'),
    },
  },
  sal: {
    default: require('../../assets/images/penpals/sal.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/sal_listening.jpg'),
      talking: require('../../assets/images/penpals/sal_talking.jpg'),
      confused: require('../../assets/images/penpals/sal_confused.jpg'),
      surprised: require('../../assets/images/penpals/sal_surprised.jpg'),
    },
  },
  trey: {
    default: require('../../assets/images/penpals/trey.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/trey_listening.jpg'),
      talking: require('../../assets/images/penpals/trey_talking.jpg'),
      confused: require('../../assets/images/penpals/trey_confused.jpg'),
      surprised: require('../../assets/images/penpals/trey_surprised.jpg'),
    },
  },
  moqing: {
    default: require('../../assets/images/penpals/moqing.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/moqing_listening.jpg'),
      talking: require('../../assets/images/penpals/moqing_talking.jpg'),
      confused: require('../../assets/images/penpals/moqing_confused.jpg'),
      surprised: require('../../assets/images/penpals/moqing_surprised.jpg'),
    },
  },
  fei: {
    default: require('../../assets/images/penpals/fei.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/fei_listening.jpg'),
      talking: require('../../assets/images/penpals/fei_talking.jpg'),
      confused: require('../../assets/images/penpals/fei_confused.jpg'),
      surprised: require('../../assets/images/penpals/fei_surprised.jpg'),
    },
  },
  shen: {
    default: require('../../assets/images/penpals/shen.jpg'),
    expressions: {
      listening: require('../../assets/images/penpals/shen_listening.jpg'),
      talking: require('../../assets/images/penpals/shen_talking.jpg'),
      confused: require('../../assets/images/penpals/shen_confused.jpg'),
      surprised: require('../../assets/images/penpals/shen_surprised.jpg'),
    },
  },
};

export const PENPAL_AVATARS: Partial<Record<PenpalId, PenpalAvatarEntry>> =
  USE_ANDROID_APK_ASSETS
    ? buildAndroidAssetAvatars(PENPAL_AVATARS_BUNDLED)
    : PENPAL_AVATARS_BUNDLED;

export type { PenpalExpression };
