// Dara's body (phase 35, D45): the inspector's white coat, trousers and shoes at boy's size (../walk/clothes.ts), and hands,
// a face and a cap of his own, as one skinned mesh coloured by vertex: one material, one draw call. He is dressed as a
// visitor must be in a dairy: a hair net under a peaked cap, whose band has the red and white checks of a krama, the
// Cambodian scarf (a loose scarf may not go near the machines), a coat, a visitor's badge and closed shoes.
import type * as THREE from 'three';
import type { PointM } from '../layout';
import { BodyBuilder, clamp01, lerp, level, mix, only, smooth, type Ring as RingOf, type Skin as SkinOf } from '../walk/bodyBuilder';
import { coat, joint, leg, shoe, sleeve, type ClothesColor, type Side } from '../walk/clothes';
import { BOY_JOINT_NAMES, BOY_JOINTS, BOY_SCALE, CHIN_M, HEAD_SCALE, LID_M, MOUTH_OPEN_M, type BoyJoint } from './boySkeleton';

const COLORS = {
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
  skin: 0xdca67d,
  skinShade: 0xcc936a,
  blush: 0xe09c7d,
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
  kramaRed: 0xc4343a,
  kramaWhite: 0xfaf4ee,
  kramaPink: 0xe08a8a,
} as const satisfies Record<ClothesColor, number> & Record<string, number>;
type ColorName = keyof typeof COLORS;

type Skin = SkinOf<BoyJoint>;
type Ring = RingOf<ColorName, BoyJoint>;
type Body = BodyBuilder<ColorName, BoyJoint>;
type Point = { p: PointM; skin: Skin };

const IN_HEAD = only<BoyJoint>('head');
/** A shorter coat than the inspector's, at a grown-up's size: over the knees it would hide how small he is. */
const COAT_HEM_M = 0.72;
/** The chin's height as the head is modelled, before it is drawn at HEAD_SCALE. */
const CHIN = CHIN_M / HEAD_SCALE;

export function buildBoy(): THREE.BufferGeometry {
  const body: Body = new BodyBuilder(COLORS, BOY_JOINT_NAMES);
  body.scale = BOY_SCALE;
  coat(body, COAT_HEM_M);
  for (const side of [-1, 1] as const) {
    sleeve(body, side);
    leg(body, side);
    shoe(body, side);
  }
  body.scale = 1;
  for (const side of [-1, 1] as const) hand(body, side);
  body.scale = HEAD_SCALE;
  for (const side of [-1, 1] as const) {
    ear(body, side);
    eye(body, side);
  }
  neck(body);
  face(body);
  mouth(body);
  hair(body);
  cap(body);
  return body.build();
}

/** A bare hand, open and a little rounded, the palm toward the thigh and the thumb in front. */
function hand(body: Body, side: Side): void {
  const wrist = joint('hand', side);
  const fore = joint('fore', side);
  const grip = joint('grip', side);
  const [xM, yM, zM] = BOY_JOINTS[wrist].atM;
  const at = (dyM: number, rxM: number, rzM: number, skin: Skin, dzM = 0): Ring => level(yM + dyM, rxM, rzM, 'skin', skin, { xM, zM: zM + dzM, square: 2.5 });
  body.loft(
    [
      at(0.045, 0.0195, 0.0225, only(fore)),
      at(0.016, 0.0185, 0.0215, mix<BoyJoint>(fore, wrist, 0.3)),
      at(-0.008, 0.0165, 0.0235, mix<BoyJoint>(fore, wrist, 0.8)),
      at(-0.026, 0.0155, 0.0295, only(wrist), -0.001),
      at(-0.048, 0.0145, 0.0335, only(wrist), -0.001),
      at(-0.066, 0.0125, 0.0335, only(wrist)),
      at(-0.076, 0.009, 0.031, mix<BoyJoint>(wrist, grip, 0.5)),
    ],
    { segments: 14, capEnd: true },
  );
  const fingers: readonly (readonly [dzM: number, lengthM: number, radiusM: number])[] = [[-0.0245, 0.058, 0.0082], [-0.0083, 0.0645, 0.0085], [0.0083, 0.06, 0.0083], [0.024, 0.047, 0.0074]];
  for (const [dzM, lengthM, radiusM] of fingers) {
    const fan = dzM * 0.14;
    const root: PointM = [xM, yM - 0.068, zM + dzM];
    const middle: PointM = [xM - side * 0.0035, yM - 0.07 - lengthM * 0.5, zM + dzM + fan];
    const tip: PointM = [xM - side * 0.012, yM - 0.07 - lengthM * 0.96, zM + dzM + fan * 1.8];
    body.bar([root, middle, tip], [radiusM, radiusM * 0.95, radiusM * 0.72], 'skin', only<BoyJoint>(grip), 7);
  }
  body.bar(
    [[xM - side * 0.002, yM - 0.014, zM - 0.018], [xM - side * 0.008, yM - 0.036, zM - 0.041], [xM - side * 0.012, yM - 0.061, zM - 0.052], [xM - side * 0.014, yM - 0.075, zM - 0.055]],
    [0.0115, 0.0102, 0.0084, 0.0058],
    'skin',
    only<BoyJoint>(wrist),
    7,
  );
}

function neck(body: Body): void {
  body.loft(
    [
      level(CHIN - 0.062, 0.043, 0.045, 'skinShade', only<BoyJoint>('neck'), { zM: 0.012 }),
      level(CHIN - 0.02, 0.0405, 0.043, 'skinShade', only<BoyJoint>('neck'), { zM: 0.012 }),
      level(CHIN + 0.02, 0.041, 0.045, 'skinShade', mix<BoyJoint>('neck', 'head', 0.6), { zM: 0.012 }),
    ],
    { segments: 16 },
  );
}

/** The head without its features: height over the chin, half-width, and how far it reaches to the front and to the back. */
const HEAD: readonly (readonly [upM: number, rxM: number, frontM: number, backM: number])[] = [
  [-0.004, 0.02, 0.026, 0.05],
  [-0.002, 0.036, 0.058, 0.056],
  [0.003, 0.0475, 0.071, 0.061],
  [0.011, 0.057, 0.0785, 0.066],
  [0.023, 0.066, 0.0835, 0.073],
  [0.04, 0.0745, 0.0868, 0.082],
  [0.06, 0.081, 0.0888, 0.09],
  [0.085, 0.085, 0.0905, 0.097],
  [0.115, 0.0862, 0.092, 0.102],
  [0.145, 0.087, 0.0933, 0.105],
  [0.175, 0.086, 0.092, 0.104],
  [0.2, 0.0805, 0.0855, 0.098],
  [0.225, 0.068, 0.072, 0.083],
  [0.245, 0.047, 0.05, 0.058],
  [0.257, 0.02, 0.021, 0.026],
  [0.26, 0.001, 0.001, 0.001],
];
const HEAD_BACK_M = 0.006;

/** HEAD at any height, its rows joined by smooth curves. */
function headAt(upM: number): readonly [rxM: number, frontM: number, backM: number] {
  let i = 0;
  while (i + 2 < HEAD.length && HEAD[i + 1][0] < upM) i++;
  const [before, from, to, after] = [HEAD[Math.max(0, i - 1)], HEAD[i], HEAD[i + 1], HEAD[Math.min(HEAD.length - 1, i + 2)]];
  const spanM = to[0] - from[0];
  const t = clamp01((upM - from[0]) / spanM);
  const curve = (k: 1 | 2 | 3): number => {
    const slopeIn = ((to[k] - before[k]) / (to[0] - before[0])) * spanM;
    const slopeOut = ((after[k] - from[k]) / (after[0] - from[0])) * spanM;
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * from[k] + (t3 - 2 * t2 + t) * slopeIn + (3 * t2 - 2 * t3) * to[k] + (t3 - t2) * slopeOut;
  };
  return [curve(1), curve(2), curve(3)];
}

/** The nose, cheeks, chin and lips stand out of the head, and the eyes lie in it: middle, how far, and how wide each way. */
const FEATURES: readonly (readonly [xM: number, upM: number, outM: number, acrossM: number, tallM: number])[] = [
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

/** How far the face stands out at a point of it, over the plain head. */
const standsOutM = (xM: number, upM: number): number =>
  FEATURES.reduce((sum, [atM, atUpM, outM, acrossM, tallM]) => sum + outM * Math.exp(-(((xM - atM) / acrossM) ** 2 + ((upM - atUpM) / tallM) ** 2) / 2), 0);

/** The z of the face's front at a point of it; `plain` leaves the features out. */
function faceZ(xM: number, upM: number, plain = false): number {
  const [rxM, frontM] = headAt(upM);
  return HEAD_BACK_M - frontM * Math.sqrt(Math.max(0, 1 - (xM / rxM) ** 2)) - (plain ? 0 : standsOutM(xM, upM));
}

const MOUTH = { upM: 0.0465, halfM: 0.0235, smileM: 0.0068 } as const;
/** How much of the jaw's slide a point across the mouth takes: all of it in the middle, none in the corners. */
const jawAt = (across: number): number => 1 - Math.abs(across) ** 3.4;
/** The upper lip's line, corners up. */
const smileUpM = (across: number): number => MOUTH.upM + MOUTH.smileM * across * across;

function face(body: Body): void {
  const [columns, rows] = [48, 40];
  const point = (s: number, t: number): { xM: number; upM: number; zM: number; ahead: number } => {
    // Close together in front, where the features are, and far apart under the cap and the net.
    const u = 1 - 2 * s;
    const rad = Math.PI * (0.4 * u + 0.6 * u ** 3);
    const upM = t < 0.72 ? lerp(-0.004, 0.16, t / 0.72) : lerp(0.16, 0.26, (t - 0.72) / 0.28);
    const [rxM, frontM, backM] = headAt(upM);
    const cos = Math.cos(rad);
    const xM = rxM * Math.sin(rad);
    const plainM = HEAD_BACK_M - (cos > 0 ? frontM : backM) * cos;
    return { xM, upM, zM: plainM - (cos > 0 ? standsOutM(xM, upM) * smooth(0, 0.35, cos) : 0), ahead: cos };
  };
  body.sheet(
    columns,
    rows,
    (s, t) => {
      const { xM, upM, ahead } = point(s, t);
      if (upM < 0.004) return 'skinShade';
      const cheek = Math.hypot((Math.abs(xM) - 0.05) / 0.016, (upM - 0.068) / 0.0125);
      return ahead > 0 && cheek < 1 ? 'blush' : 'skin';
    },
    (s, t) => {
      const { xM, upM, zM, ahead } = point(s, t);
      // The chin goes with the jaw, less and less toward the cheeks and the lips' corners.
      const chin = 0.72 * smooth(MOUTH.upM + 0.004, MOUTH.upM - 0.014, upM) * smooth(0.15, 0.7, ahead);
      return { p: [xM, CHIN + upM, zM], skin: mix<BoyJoint>('head', 'jaw', chin) };
    },
  );
}

/** Eyes shut, as he is modelled: the white, the iris and its shine under a lid that slides up, lashes at its edge, and a brow. */
function eye(body: Body, side: Side): void {
  const [midM, upM, halfM, highM] = [side * 0.0385, 0.1185, 0.0205, 0.0188];
  /** The eyeball's front: a point of the eye, −1 to 1 each way, `offM` off it. */
  const ball = (a: number, b: number, offM: number): PointM => {
    const xM = midM + a * halfM;
    return [xM, CHIN + upM + b * highM, faceZ(xM, upM, true) + 0.0025 - 0.0042 * Math.max(0, 1 - a * a - b * b) - offM];
  };
  const disc = (color: ColorName, skin: Skin, radii: readonly number[], [a0, b0]: readonly [number, number], tall: number, offM: number): void => {
    const segments = 20;
    // Rings from the rim to the middle.
    body.sheet(
      segments,
      radii.length - 1,
      color,
      (s, t) => {
        const radius = radii[Math.round(t * (radii.length - 1))];
        const rad = s * 2 * Math.PI;
        // Seen from in front, +x lies to the left.
        return { p: ball(a0 - radius * Math.cos(rad), b0 + radius * tall * Math.sin(rad), offM), skin };
      },
    );
  };
  // A little wider than high, and its upper edge flatter than a circle's: the lid's skin covers what is over.
  disc('eyeWhite', IN_HEAD, [1, 0.8, 0.55, 0.28, 0], [0, 0], 1, 0);
  const inward = side * -0.06;
  const looks = only<BoyJoint>('eyes');
  disc('iris', looks, [0.82, 0.55, 0.28, 0], [inward, -0.05], halfM / highM, 0.0013);
  disc('pupil', looks, [0.46, 0.22, 0], [inward, -0.05], halfM / highM, 0.0024);
  // The light comes from up on their left for both eyes.
  disc('shine', looks, [0.19, 0], [inward + 0.28, 0.25], halfM / highM, 0.0034);
  disc('shine', looks, [0.09, 0], [inward - 0.27, -0.36], halfM / highM, 0.0034);

  const lid = (s: number, t: number, offM: number): Point => {
    const a = side * -1 * lerp(-1, 1, s) * side; // from their left to their right, as seen: +x first
    const half = Math.sqrt(Math.max(0, 1 - (a * 0.985) ** 2));
    const top = 1.12 * half + 0.1;
    const down = t * (top + half * 0.98);
    const [xM, yM, zM] = ball(a * 1.04, top - down, offM);
    return { p: [xM, yM, zM], skin: mix<BoyJoint>('head', 'lids', clamp01((down * highM) / LID_M)) };
  };
  body.sheet(12, 6, 'skin', (s, t) => lid(s, 1 - t, 0.0046));
  body.sheet(12, 1, 'lash', (s, t) => lid(s, lerp(1.04, 0.89, t), 0.0055));
  // The brow: thick in the middle of it, thin at its ends.
  const browM = [0.2, 0.55, 0.85, 1, 0.8, 0.3];
  body.bar(
    browM.map((_, i): PointM => {
      const f = i / (browM.length - 1);
      const xM = side * lerp(0.0175, 0.0615, f);
      const highUpM = 0.1535 + 0.0062 * Math.sin(Math.PI * Math.min(1, f * 0.88 + 0.1)) - 0.004 * f;
      return [xM, CHIN + highUpM, faceZ(xM, highUpM) - 0.0008];
    }),
    browM.map((share) => 0.0034 * share),
    'brow',
    only<BoyJoint>('brows'),
    6,
  );
}

/** The mouth wide open, as he is modelled: its dark inside with teeth and tongue, and the lips round it. */
function mouth(body: Body): void {
  /** Across the mouth from −1 to 1, and down from the upper lip's line to the lower one's. */
  const at = (across: number, down: number, offM: number): Point => {
    const xM = across * MOUTH.halfM;
    const opens = jawAt(across);
    const upM = smileUpM(across);
    return { p: [xM, CHIN + upM - down * opens * MOUTH_OPEN_M, faceZ(xM, upM) + 0.004 * down * opens - offM], skin: mix<BoyJoint>('head', 'jaw', down * opens) };
  };
  // Seen from in front, +x lies to the left.
  const patch = (color: ColorName, halfWide: number, from: number, to: number, offM: number, columns = 12): void =>
    body.sheet(columns, 3, color, (s, t) => at(lerp(halfWide, -halfWide, s), lerp(to, from, t), offM));
  patch('mouth', 1, 0, 1, 0.0008);
  patch('teeth', 0.78, 0.03, 0.27, 0.0013);
  patch('tongue', 0.6, 0.66, 0.98, 0.0013);
  const line = Array.from({ length: 11 }, (_, i) => lerp(1.06, -1.06, i / 10));
  const lip = (down: 0 | 1, radiusM: number): void => {
    for (let i = 0; i + 1 < line.length; i++) {
      const ends = [line[i], line[i + 1]] as const;
      // Short bars, each between two points: a lip's skin changes hands along it.
      body.sheet(1, 2, 'lip', (s, t) => {
        const across = ends[s < 0.5 ? 0 : 1];
        const thick = radiusM * Math.sqrt(Math.max(0.12, 1 - (across / 1.08) ** 2));
        const { p, skin } = at(across, down, 0.0016 + 0.0012 * (1 - (2 * t - 1) ** 2));
        return { p: [p[0], p[1] + (2 * t - 1) * thick + (down === 1 ? -thick * 0.6 : thick * 0.5), p[2]], skin };
      });
    }
  };
  lip(0, 0.0021);
  lip(1, 0.0028);
}

function ear(body: Body, side: Side): void {
  const upM = 0.099;
  const ring = (outM: number, tallM: number, deepM: number, color: ColorName): Ring => ({ c: [side * (0.0835 + outM), CHIN + upM + outM * 0.12, 0.012 + outM * 0.5], u: [0, tallM, 0], v: [0, 0, deepM], color, skin: IN_HEAD });
  body.loft([ring(-0.006, 0.018, 0.01, 'skin'), ring(0.002, 0.0225, 0.013, 'skin'), ring(0.0085, 0.025, 0.0155, 'skin'), ring(0.0125, 0.0235, 0.0145, 'skin'), ring(0.0118, 0.0165, 0.0095, 'skinShade'), ring(0.0085, 0.008, 0.005, 'skinShade')], { segments: 14, capEnd: true });
}

/** His black hair, all of it under a net, whose pale elastic shows from ear to ear round the back of the head. */
function hair(body: Body): void {
  const rows: readonly (readonly [upM: number, offM: number, color: ColorName])[] = [[0.052, 0, 'net'], [0.0535, 0.0048, 'net'], [0.0605, 0.0056, 'net'], [0.0607, 0.0046, 'hair'], [0.085, 0.0062, 'hair'], [0.115, 0.007, 'hair'], [0.155, 0.0066, 'hair']];
  // From in front of one ear round the back to the other; both ends lie on the skin.
  const FROM_RAD = 1.28;
  body.sheet(
    30,
    rows.length - 1,
    (_, t) => rows[Math.round(t * (rows.length - 1))][2],
    (s, t) => {
      const [upM, offM] = rows[Math.round(t * (rows.length - 1))];
      const round = lerp(FROM_RAD, 2 * Math.PI - FROM_RAD, 1 - s);
      const cos = Math.cos(round);
      const back = smooth(0.25, -0.85, cos);
      // Lower down the nape than before the ears.
      const atUpM = upM + (1 - back) * 0.03 * (1 - t);
      const [rxM, frontM, backM] = headAt(atUpM);
      const off = -0.0015 + (offM + 0.0015) * smooth(0, 0.07, Math.min(s, 1 - s));
      return { p: [(rxM + off) * Math.sin(round), CHIN + atUpM, HEAD_BACK_M - ((cos > 0 ? frontM : backM) + off) * cos], skin: IN_HEAD };
    },
  );
}

function cap(body: Body): void {
  const ring = (upM: number, rxM: number, rzM: number, tilt: number, color: ColorName): Ring => level(CHIN + upM, rxM, rzM, color, IN_HEAD, { zM: HEAD_BACK_M + 0.004, tilt });
  // The band: a dark edge inside, then two rows of checks on it.
  const [lowM, highM, checks] = [0.147, 0.183, 34];
  const bandAt = (rad: number, up: number, offM: number): PointM => {
    const rxM = lerp(0.0945, 0.0965, up) + offM;
    const rzM = lerp(0.1055, 0.1075, up) + offM;
    const tilt = lerp(0.019, 0.015, up);
    return [rxM * Math.sin(rad), CHIN + lerp(lowM, highM, up) + tilt * Math.cos(rad), HEAD_BACK_M + 0.004 - rzM * Math.cos(rad)];
  };
  body.loft([ring(lowM + 0.006, 0.087, 0.098, 0.019, 'capShade'), ring(lowM, 0.0935, 0.1045, 0.019, 'capShade'), ring(lowM + 0.002, 0.0945, 0.1055, 0.019, 'kramaWhite')], { segments: 34 });
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < checks; i++) {
      const color: ColorName = row % 2 === i % 2 ? (row === 1 ? 'kramaRed' : 'kramaRed') : row === 1 ? 'kramaPink' : 'kramaWhite';
      body.sheet(1, 1, color, (s, t) => ({ p: bandAt(2 * Math.PI * ((i + 1 - s) / checks), lerp(row / 3, (row + 1) / 3, t), 0), skin: IN_HEAD }));
    }
  }
  body.loft(
    [
      ring(highM - 0.001, 0.0968, 0.1078, 0.015, 'cap'),
      ring(0.202, 0.0982, 0.1092, 0.011, 'cap'),
      ring(0.224, 0.0945, 0.105, 0.007, 'cap'),
      ring(0.245, 0.0835, 0.093, 0.004, 'cap'),
      ring(0.261, 0.063, 0.0705, 0.002, 'cap'),
      ring(0.2695, 0.036, 0.0405, 0.001, 'cap'),
      ring(0.272, 0.012, 0.0135, 0, 'cap'),
    ],
    { segments: 32, capEnd: true },
  );
  body.loft([ring(0.2705, 0.0085, 0.0085, 0, 'capShade'), ring(0.2745, 0.0075, 0.0075, 0, 'capShade'), ring(0.2765, 0.004, 0.004, 0, 'capShade')], { segments: 8, capEnd: true });
  // The peak: from the band out over the forehead, its sides lower than its middle; white on top, shaded under.
  const HALF_RAD = 1.12;
  const peak = (across: number, out: number, dropM: number): PointM => {
    const [xM, yM, zM] = bandAt(across * HALF_RAD, 0.1, 0.0005);
    const reachM = 0.052 * Math.cos((across * Math.PI) / 2) ** 0.55 * out;
    return [xM * (1 + 0.1 * out * (1 - across * across)), yM - dropM - 0.16 * reachM - 0.006 * out * across * across, zM - reachM];
  };
  body.sheet(16, 4, 'cap', (s, t) => ({ p: peak(lerp(1, -1, s), 1 - t, 0), skin: IN_HEAD }));
  body.sheet(16, 4, 'capShade', (s, t) => ({ p: peak(lerp(-1, 1, s), 1 - t, 0.0028), skin: IN_HEAD }));
  body.sheet(16, 1, 'capShade', (s, t) => ({ p: peak(lerp(1, -1, s), 1, lerp(0.0028, 0, t)), skin: IN_HEAD }));
}
