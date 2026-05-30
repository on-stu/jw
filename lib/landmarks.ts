/** Subject's right eye (appears on the left side of a front-facing photo). */
export const RIGHT_EYE_INDICES = [
  33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161,
  246,
] as const;

/** Subject's left eye (appears on the right side of a front-facing photo). */
export const LEFT_EYE_INDICES = [
  362, 382, 381, 380, 374, 373, 390, 249, 263, 466, 388, 387, 386, 385, 384,
  398,
] as const;

/** Tight nose region — tip, nostrils, columella only (excludes upper bridge near eyes). */
export const NOSE_INDICES = [
  4, 1, 2, 19, 94, 98, 327, 49, 279, 131, 360, 219, 218, 166,
] as const;

/** Upper lip landmarks used to cap how low the nose crop can extend. */
export const UPPER_LIP_INDICES = [13, 82, 81, 80, 78, 191, 312, 311, 310] as const;

/** Lower eyelid landmarks used to cap how high the nose crop can extend. */
export const LOWER_EYELID_INDICES = [
  145, 153, 154, 155, 133, 173, 157, 158, 159,
  374, 373, 380, 381, 382, 390, 386, 385, 384,
] as const;

export const MOUTH_INDICES = [
  61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 308, 324, 318, 402, 317,
  14, 87, 178, 88, 95, 78, 191, 80, 81, 82, 13, 312, 311, 310, 415,
] as const;

export type NormalizedLandmark = {
  x: number;
  y: number;
  z?: number;
};
