import type { CameraDetectedWord, NormalizedBox } from '@/types/penpal';

export interface ProjectedRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export type FrameResizeMode = 'contain' | 'cover';

const MIN_COORD = 0;
const MAX_COORD = 1000;
const MIN_SPAN = 1;

function toFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clampCoord(value: number): number {
  return Math.min(MAX_COORD, Math.max(MIN_COORD, value));
}

/**
 * Clamps normalized Gemini Vision bounding box coordinates into [0, 1000]
 * and guarantees strictly positive dimensions (`ymax > ymin` and `xmax > xmin`).
 */
export function clampNormalizedBox(box: Partial<NormalizedBox>): NormalizedBox {
  const rawYmin = clampCoord(toFiniteNumber(box.ymin, MIN_COORD));
  const rawXmin = clampCoord(toFiniteNumber(box.xmin, MIN_COORD));
  const rawYmax = clampCoord(toFiniteNumber(box.ymax, MAX_COORD));
  const rawXmax = clampCoord(toFiniteNumber(box.xmax, MAX_COORD));

  let ymin = Math.min(rawYmin, rawYmax);
  let ymax = Math.max(rawYmin, rawYmax);
  let xmin = Math.min(rawXmin, rawXmax);
  let xmax = Math.max(rawXmin, rawXmax);

  if (ymax <= ymin) {
    if (ymin <= MAX_COORD - MIN_SPAN) {
      ymax = ymin + MIN_SPAN;
    } else {
      ymin = MAX_COORD - MIN_SPAN;
      ymax = MAX_COORD;
    }
  }

  if (xmax <= xmin) {
    if (xmin <= MAX_COORD - MIN_SPAN) {
      xmax = xmin + MIN_SPAN;
    } else {
      xmin = MAX_COORD - MIN_SPAN;
      xmax = MAX_COORD;
    }
  }

  return { ymin, xmin, ymax, xmax };
}

/**
 * Maps a normalized 0..1000 `[ymin, xmin, ymax, xmax]` box onto a rendered container frame,
 * accounting for `contain` letterboxing/pillarboxing or `cover` cropping when image dimensions
 * are provided.
 */
export function projectNormalizedBoxToFrame(
  box: NormalizedBox,
  frameWidth: number,
  frameHeight: number,
  imageWidth?: number,
  imageHeight?: number,
  resizeMode: FrameResizeMode = 'contain',
): ProjectedRect {
  if (
    !Number.isFinite(frameWidth) ||
    !Number.isFinite(frameHeight) ||
    frameWidth <= 0 ||
    frameHeight <= 0
  ) {
    return { left: 0, top: 0, width: 0, height: 0 };
  }

  const clamped = clampNormalizedBox(box);

  let renderedWidth = frameWidth;
  let renderedHeight = frameHeight;
  let offsetX = 0;
  let offsetY = 0;

  if (
    typeof imageWidth === 'number' &&
    typeof imageHeight === 'number' &&
    Number.isFinite(imageWidth) &&
    Number.isFinite(imageHeight) &&
    imageWidth > 0 &&
    imageHeight > 0
  ) {
    const scaleX = frameWidth / imageWidth;
    const scaleY = frameHeight / imageHeight;
    const scale = resizeMode === 'cover' ? Math.max(scaleX, scaleY) : Math.min(scaleX, scaleY);

    renderedWidth = imageWidth * scale;
    renderedHeight = imageHeight * scale;
    offsetX = (frameWidth - renderedWidth) / 2;
    offsetY = (frameHeight - renderedHeight) / 2;
  }

  const left = offsetX + (clamped.xmin / MAX_COORD) * renderedWidth;
  const top = offsetY + (clamped.ymin / MAX_COORD) * renderedHeight;
  const width = ((clamped.xmax - clamped.xmin) / MAX_COORD) * renderedWidth;
  const height = ((clamped.ymax - clamped.ymin) / MAX_COORD) * renderedHeight;

  return { left, top, width, height };
}

/**
 * Finds the best matching word whose projected bounding box contains `(x, y)`
 * (expanded by `paddingPx` for comfortable mobile taps).
 *
 * Ranking priority:
 * 1. Exact box hits beat padding-only hits.
 * 2. Among exact hits (e.g. overlapping boxes), the smallest box wins (tie-broken by center distance).
 * 3. Among padding-only hits, the closest box edge wins (tie-broken by smallest area, then center distance).
 */
export function findHitWordAtPoint(
  x: number,
  y: number,
  words: CameraDetectedWord[],
  frameWidth: number,
  frameHeight: number,
  imageWidth?: number,
  imageHeight?: number,
  resizeMode: FrameResizeMode = 'contain',
  paddingPx = 10,
): CameraDetectedWord | null {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(frameWidth) ||
    !Number.isFinite(frameHeight) ||
    frameWidth <= 0 ||
    frameHeight <= 0 ||
    words.length === 0
  ) {
    return null;
  }

  const pad = Number.isFinite(paddingPx) ? Math.max(0, paddingPx) : 10;

  let bestWord: CameraDetectedWord | null = null;
  let bestExact = false;
  let bestEdgeDistSq = Number.POSITIVE_INFINITY;
  let bestArea = Number.POSITIVE_INFINITY;
  let bestCenterDistSq = Number.POSITIVE_INFINITY;

  for (const word of words) {
    if (!word.box) {
      continue;
    }

    const rect = projectNormalizedBoxToFrame(
      word.box,
      frameWidth,
      frameHeight,
      imageWidth,
      imageHeight,
      resizeMode,
    );

    const right = rect.left + rect.width;
    const bottom = rect.top + rect.height;

    if (
      x < rect.left - pad ||
      x > right + pad ||
      y < rect.top - pad ||
      y > bottom + pad
    ) {
      continue;
    }

    const dx = x < rect.left ? rect.left - x : x > right ? x - right : 0;
    const dy = y < rect.top ? rect.top - y : y > bottom ? y - bottom : 0;
    const edgeDistSq = dx * dx + dy * dy;
    const isExact = edgeDistSq === 0;
    const area = Math.max(1, rect.width * rect.height);
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const centerDistSq = (x - cx) * (x - cx) + (y - cy) * (y - cy);

    const isBetter =
      !bestWord ||
      (isExact && !bestExact) ||
      (isExact === bestExact &&
        (isExact
          ? area < bestArea || (area === bestArea && centerDistSq < bestCenterDistSq)
          : edgeDistSq < bestEdgeDistSq ||
            (edgeDistSq === bestEdgeDistSq &&
              (area < bestArea || (area === bestArea && centerDistSq < bestCenterDistSq)))));

    if (isBetter) {
      bestWord = word;
      bestExact = isExact;
      bestEdgeDistSq = edgeDistSq;
      bestArea = area;
      bestCenterDistSq = centerDistSq;
    }
  }

  return bestWord;
}
