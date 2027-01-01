// How each tour guide looks (phase 36, D49): Vina, a girl, and Dara, a boy (phase 35, D45). Both are dressed as a visitor
// must be in a dairy: all the hair under a net and a cap, a white coat, a visitor's badge, the legs covered and closed
// shoes, and nothing that hangs loose. The band of the cap has the checks of a krama, the Cambodian scarf (a loose scarf
// may not go near the machines): red for him, violet for her. What the parts are shaped like is guideMesh.ts's.
import type { GuideId } from '../../contracts';
import type { ClothesColor } from '../walk/clothes';

export type GuideColor =
  | ClothesColor
  | 'skirt' | 'skirtShade' | 'stocking'
  | 'skin' | 'skinShade' | 'blush' | 'blushEdge' | 'lip' | 'mouth' | 'tongue' | 'teeth'
  | 'eyeWhite' | 'iris' | 'pupil' | 'shine' | 'brow' | 'lash'
  | 'hair' | 'net' | 'cap' | 'capShade' | 'checkDark' | 'checkMid' | 'checkLight';

/** A part of the face that stands out of the head, or lies in it: its middle, how far, and how wide each way. */
export type Feature = readonly [xM: number, upM: number, outM: number, acrossM: number, tallM: number];

export interface GuideLook {
  colors: Readonly<Record<GuideColor, number>>;
  /** Trousers, or a skirt with stockings under it. */
  legs: 'trousers' | 'skirt';
  /** A cap with a peak, or a soft one gathered into its band. */
  cap: 'peaked' | 'gathered';
  /** Where the hair begins, from straight ahead round to an ear; and whether it is tied in two buns behind the ears. */
  hairFromRad: number;
  buns: boolean;
  features: readonly Feature[];
  /** Half an eye's height. */
  eyeHighM: number;
  /** Lashes that stand out at the outer corner of each eye. */
  longLashes: boolean;
  /** The brows' half thickness, and how high they arch. */
  browM: number;
  browArchM: number;
  /** The lips' half thickness, upper and lower. */
  lipM: readonly [upper: number, lower: number];
}

const NOSE_AND_CHIN: readonly Feature[] = [
  [0, 0.079, 0.0105, 0.0095, 0.008],
  [0.0085, 0.0755, 0.0036, 0.0062, 0.0052],
  [-0.0085, 0.0755, 0.0036, 0.0062, 0.0052],
  [0, 0.096, 0.0048, 0.0078, 0.016],
  [0.047, 0.066, 0.0052, 0.021, 0.02],
  [-0.047, 0.066, 0.0052, 0.021, 0.02],
  [0, 0.046, 0.0035, 0.024, 0.014],
  [0, 0.017, 0.0042, 0.018, 0.012],
  [0.0385, 0.118, -0.0055, 0.019, 0.016],
  [-0.0385, 0.118, -0.0055, 0.019, 0.016],
];

const DARA_COLORS = {
  coat: 0xf5f7f9,
  coatShade: 0xc6d0da,
  coatInside: 0xaeb9c4,
  shirt: 0x2f86c9,
  trousers: 0x2c3f63,
  dark: 0x232b33,
  shoe: 0xf2f4f5,
  sole: 0x3f8fc6,
  badge: 0xfbfcfd,
  badgeBar: 0xd23b3b,
  badgeText: 0x5f7f99,
  skirt: 0x2c3f63,
  skirtShade: 0x22314d,
  stocking: 0xf2f4f5,
  skin: 0xdca67d,
  skinShade: 0xcc936a,
  blush: 0xe09c7d,
  blushEdge: 0xdea17d,
  lip: 0xa8564a,
  mouth: 0x5d1f22,
  tongue: 0xc9605f,
  teeth: 0xfbf8f2,
  eyeWhite: 0xfbfaf7,
  iris: 0x4a2b18,
  pupil: 0x120c0a,
  shine: 0xffffff,
  brow: 0x1f1815,
  lash: 0x1a1412,
  hair: 0x20222a,
  net: 0x9ecbee,
  cap: 0xf7f9fb,
  capShade: 0xd7e0e8,
  checkDark: 0xc4343a,
  checkMid: 0xe08a8a,
  checkLight: 0xfaf4ee,
} as const satisfies Record<GuideColor, number>;

export const GUIDE_LOOKS: Readonly<Record<GuideId, GuideLook>> = {
  dara: {
    colors: DARA_COLORS,
    legs: 'trousers',
    cap: 'peaked',
    hairFromRad: 1.28,
    buns: false,
    features: NOSE_AND_CHIN,
    eyeHighM: 0.0188,
    longLashes: false,
    browM: 0.0034,
    browArchM: 0.0062,
    lipM: [0.0021, 0.0028],
  },
  vina: {
    colors: {
      ...DARA_COLORS,
      shirt: 0xe06a94,
      sole: 0xe58fb0,
      badgeBar: 0x8a3fa8,
      skirt: 0x33406b,
      skirtShade: 0x252f52,
      stocking: 0xf3eef2,
      skin: 0xe2af88,
      skinShade: 0xd19b75,
      blush: 0xeba08c,
      blushEdge: 0xe6a78a,
      lip: 0xc2555c,
      iris: 0x4f2f1b,
      brow: 0x2b1f1b,
      hair: 0x1d1b22,
      checkDark: 0x8a3fa8,
      checkMid: 0xc79bd8,
      checkLight: 0xfbf5fc,
    },
    legs: 'skirt',
    cap: 'gathered',
    hairFromRad: 1.13,
    buns: true,
    // A smaller nose, and rounder cheeks.
    features: [
      [0, 0.079, 0.0088, 0.0086, 0.0074],
      [0.0074, 0.0755, 0.0028, 0.0056, 0.0048],
      [-0.0074, 0.0755, 0.0028, 0.0056, 0.0048],
      [0, 0.096, 0.0038, 0.0072, 0.016],
      [0.047, 0.066, 0.006, 0.021, 0.02],
      [-0.047, 0.066, 0.006, 0.021, 0.02],
      [0, 0.046, 0.0035, 0.024, 0.014],
      [0, 0.017, 0.0036, 0.016, 0.012],
      [0.0385, 0.118, -0.0055, 0.019, 0.016],
      [-0.0385, 0.118, -0.0055, 0.019, 0.016],
    ],
    eyeHighM: 0.0198,
    longLashes: true,
    browM: 0.0025,
    browArchM: 0.0078,
    lipM: [0.0026, 0.0034],
  },
};
