// The clothes of a figure (phase 33, D39): the white coat with its collar, pockets and badge, the sleeves, the trousers and the
// shoes, on the joints of skeleton.ts. The QA inspector wears them (bodyMesh.ts), and the tour guides a child's size of the
// same (../guide/guideMesh.ts, phase 35), one of them a skirt and stockings in place of the trousers (phase 36); each has
// colours of their own.
import type { PointM } from '../layout';
import { clamp01, lerp, level, mix, only, smooth, type BodyBuilder, type Ring as RingOf, type Skin as SkinOf } from './bodyBuilder';
import { JOINTS, type JointName } from './skeleton';

export type ClothesColor = 'coat' | 'coatShade' | 'coatInside' | 'shirt' | 'trousers' | 'dark' | 'shoe' | 'sole' | 'badge' | 'badgeBar' | 'badgeText';

type Skin = SkinOf<JointName>;
type Ring = RingOf<ClothesColor, JointName>;
export type Clothes = BodyBuilder<ClothesColor, JointName>;

/** The coat from its hem to the collar: height, half-width across, front to back, and where its middle lies front to back. */
const COAT: readonly (readonly [yM: number, rxM: number, rzM: number, zM: number])[] = [
  [0.6, 0.212, 0.168, 0.008],
  [0.68, 0.206, 0.161, 0.008],
  [0.76, 0.2, 0.154, 0.008],
  [0.84, 0.193, 0.146, 0.008],
  [0.92, 0.184, 0.137, 0.007],
  [0.99, 0.174, 0.126, 0.004],
  [1.06, 0.167, 0.118, 0.001],
  [1.13, 0.167, 0.117, -0.001],
  [1.2, 0.171, 0.121, -0.003],
  [1.27, 0.176, 0.124, -0.003],
  [1.33, 0.178, 0.121, 0.0],
  [1.37, 0.177, 0.112, 0.004],
  [1.4, 0.17, 0.101, 0.008],
  [1.422, 0.148, 0.09, 0.011],
  [1.442, 0.112, 0.08, 0.013],
  [1.456, 0.08, 0.073, 0.014],
];
const COAT_SQUARE = 2.35;

/** Whose the coat is at a point: the chest's, the spine's and the hips', and below them the skirt's panels. */
function coatSkin(xM: number, yM: number, zM: number): Skin {
  if (yM > 1.36) return only('chest');
  if (yM > 1.13) return mix('spine', 'chest', smooth(1.13, 1.27, yM));
  if (yM > 0.97) return mix('hips', 'spine', smooth(0.97, 1.1, yM));
  const swing = smooth(0.97, 0.79, yM);
  const right = smooth(-0.07, 0.07, xM);
  const back = smooth(-0.07, 0.07, zM);
  const parts = [
    ['skirtFL', swing * (1 - right) * (1 - back)],
    ['skirtFR', swing * right * (1 - back)],
    ['skirtBL', swing * (1 - right) * back],
    ['skirtBR', swing * right * back],
    ['hips', 1 - swing],
  ] as const;
  // Four joints a vertex: the smallest of the five gives way to the rest.
  const kept = [...parts].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const total = kept.reduce((sum, [, weight]) => sum + weight, 0);
  return kept.map(([joint, weight]) => [joint, weight / total] as const);
}

/** A point on the coat's front or back at `xM` across and `yM` up, `offM` off the cloth, with its skin. */
function onCoat(side: 'front' | 'back', xM: number, yM: number, offM: number): { p: PointM; skin: Skin } {
  let i = 0;
  while (i + 2 < COAT.length && COAT[i + 1][0] < yM) i++;
  const t = clamp01((yM - COAT[i][0]) / (COAT[i + 1][0] - COAT[i][0]));
  const [rxM, rzM, zM] = [1, 2, 3].map((k) => lerp(COAT[i][k], COAT[i + 1][k], t));
  const across = Math.min(1, Math.abs(xM) / rxM);
  const depth = (1 - across ** COAT_SQUARE) ** (1 / COAT_SQUARE);
  const toward = side === 'front' ? -1 : 1;
  const atZM = zM + toward * rzM * depth;
  // Off the cloth, roughly along its normal.
  const nx = (Math.sign(xM) * across ** (COAT_SQUARE - 1)) / rxM;
  const nz = (toward * depth ** (COAT_SQUARE - 1)) / rzM;
  const length = Math.hypot(nx, nz) || 1;
  return { p: [xM + (offM * nx) / length, yM, atZM + (offM * nz) / length], skin: coatSkin(xM, yM, atZM) };
}

export type Flat = readonly [xM: number, yM: number];

/** A strip on the coat between two edges, each a line of points from its start to its end; it faces out whichever way they run. */
export function strip<C extends string>(body: BodyBuilder<C, JointName>, side: 'front' | 'back', color: C, one: readonly Flat[], other: readonly Flat[], offM: number): void {
  const at = (edge: readonly Flat[], t: number): Flat => {
    const k = Math.min(edge.length - 2, Math.floor(t * (edge.length - 1)));
    const f = t * (edge.length - 1) - k;
    return [lerp(edge[k][0], edge[k + 1][0], f), lerp(edge[k][1], edge[k + 1][1], f)];
  };
  // Seen from outside, x runs right on the back and left on the front; the strip's own turn is its first quad's.
  const [a, b, c] = [one[0], other[0], at(one, 0.5 / (one.length - 1))];
  const turn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const [left, right] = turn > 0 === (side === 'back') ? [one, other] : [other, one];
  const lengthM = one.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - one[i][0], p[1] - one[i][1]), 0);
  const rows = Math.max(one.length - 1, Math.ceil(lengthM / 0.035));
  const widthM = Math.max(...one.map((p, i) => Math.hypot(p[0] - other[Math.min(i, other.length - 1)][0], p[1] - other[Math.min(i, other.length - 1)][1])));
  body.sheet(Math.max(1, Math.ceil(widthM / 0.03)), rows, color, (s, t) => {
    const from = at(left, t);
    const to = at(right, t);
    return onCoat(side, lerp(from[0], to[0], s), lerp(from[1], to[1], s), offM);
  });
}

/** Down to `hemM` over the floor: to the knees, or a shorter one. */
export function coat(body: Clothes, hemM: number = COAT[0][0]): void {
  const cut = COAT.findIndex(([yM]) => yM > hemM);
  const share = (hemM - COAT[cut - 1][0]) / (COAT[cut][0] - COAT[cut - 1][0]);
  const [hemY, hemX, hemZ, hemMid] = COAT[cut].map((to, i) => lerp(COAT[cut - 1][i], to, share));
  const rows = [[hemY, hemX, hemZ, hemMid], ...COAT.slice(cut)];
  body.loft(rows.map(([yM, rxM, rzM, zM]) => level(yM, rxM, rzM, 'coat', coatSkin, { zM, square: COAT_SQUARE })), { segments: 32 });
  // The hem turned in, and the coat's inside as far up as a low camera looks.
  body.loft(
    [
      level(hemY, hemX, hemZ, 'coatShade', coatSkin, { zM: hemMid, square: COAT_SQUARE }),
      level(hemY + 0.004, hemX - 0.012, hemZ - 0.012, 'coatInside', coatSkin, { zM: hemMid, square: COAT_SQUARE }),
      level(hemY + 0.16, hemX - 0.03, hemZ - 0.03, 'coatInside', coatSkin, { zM: hemMid, square: COAT_SQUARE }),
      level(hemY + 0.17, 0.02, 0.02, 'coatInside', coatSkin, { zM: hemMid }),
    ].reverse(),
    { segments: 32 },
  );
  // The shirt in the coat's neck, the collar round it and its two lapels.
  strip(body, 'front', 'shirt', [[0.05, 1.45], [0.028, 1.385], [0.003, 1.315]], [[-0.05, 1.45], [-0.028, 1.385], [-0.003, 1.315]], 0.003);
  body.loft(
    [
      level(1.438, 0.108, 0.086, 'coat', only('chest'), { zM: 0.013, tilt: -0.012 }),
      level(1.47, 0.082, 0.077, 'coat', only('chest'), { zM: 0.012, tilt: -0.014 }),
      level(1.49, 0.07, 0.068, 'coat', only('chest'), { zM: 0.012, tilt: -0.016 }),
      level(1.482, 0.064, 0.062, 'coatShade', only('chest'), { zM: 0.012, tilt: -0.016 }),
      level(1.45, 0.06, 0.058, 'coatShade', only('chest'), { zM: 0.012, tilt: -0.014 }),
    ],
    { segments: 22, arc: [-0.5 * Math.PI + 0.42, 1.5 * Math.PI - 0.42] },
  );
  for (const side of [-1, 1]) {
    const outer: Flat[] = [[side * 0.072, 1.446], [side * 0.082, 1.395], [side * 0.05, 1.36], [side * 0.004, 1.3]];
    const inner: Flat[] = [[side * 0.05, 1.452], [side * 0.03, 1.388], [side * 0.016, 1.35], [side * 0.001, 1.312]];
    strip(body, 'front', 'coat', outer, inner, 0.007);
    strip(body, 'front', 'coatShade', outer.map(([xM, yM]): Flat => [xM + side * 0.004, yM - 0.002]), outer, 0.0065);
    // A pocket at each hip: its mouth, and a seam round it.
    pocket(body, side * 0.108, 0.868, 0.062, 0.075);
  }
  // Their own left breast has a pocket too, with the badge clipped on it.
  pocket(body, -0.093, 1.262, 0.04, 0.05);
  const badge = (xM: number, yM: number, offM: number): { p: PointM; skin: Skin } => ({ p: onCoat('front', -0.093 + xM, 1.247 + yM, offM).p, skin: only('chest') });
  body.sheet(2, 2, 'badge', (s, t) => badge(lerp(0.027, -0.027, s), lerp(-0.042, 0.042, t), 0.009));
  body.sheet(2, 1, 'badgeBar', (s, t) => badge(lerp(0.027, -0.027, s), lerp(0.02, 0.042, t), 0.0105));
  body.sheet(1, 1, 'badgeText', (s, t) => badge(lerp(0.02, -0.004, s), lerp(-0.012, 0.012, t), 0.0105));
  body.sheet(1, 1, 'coatShade', (s, t) => badge(lerp(0.02, -0.02, s), lerp(-0.033, -0.026, t), 0.0105));
  // The edge the coat closes along, and its buttons.
  strip(body, 'front', 'coatShade', [[0.0025, 1.3], [0.0025, 0.95], [0.0025, hemM + 0.002]], [[-0.0025, 1.3], [-0.0025, 0.95], [-0.0025, hemM + 0.002]], 0.003);
  for (const yM of [1.25, 1.12, 0.99, 0.86]) {
    body.sheet(1, 1, 'coatInside', (s, t) => onCoat('front', -0.018 + lerp(0.007, -0.007, s), yM + lerp(-0.007, 0.007, t), 0.0045));
  }
}

function pocket(body: Clothes, xM: number, yM: number, halfM: number, downM: number): void {
  const line = (from: Flat, to: Flat, across: Flat): void =>
    strip(body, 'front', 'coatShade', [[from[0] + across[0], from[1] + across[1]], [to[0] + across[0], to[1] + across[1]]], [[from[0] - across[0], from[1] - across[1]], [to[0] - across[0], to[1] - across[1]]], 0.0035);
  line([xM + halfM, yM - downM], [xM + halfM, yM + 0.004], [0.0022, 0]);
  line([xM - halfM, yM - downM], [xM - halfM, yM + 0.004], [0.0022, 0]);
  line([xM - halfM, yM], [xM + halfM, yM], [0, 0.005]);
  line([xM - halfM, yM - downM], [xM + halfM, yM - downM], [0, 0.0022]);
}

/** Left and right. */
export type Side = -1 | 1;
export const joint = (name: 'arm' | 'fore' | 'hand' | 'grip' | 'thigh' | 'shin' | 'foot' | 'toe', side: Side): JointName => `${name}${side < 0 ? 'L' : 'R'}`;

export function sleeve(body: Clothes, side: Side): void {
  const arm = joint('arm', side);
  const fore = joint('fore', side);
  const [shoulderX, , shoulderZ] = JOINTS[arm].atM;
  const elbowY = JOINTS[fore].atM[1];
  const skin = (yM: number): Skin => (yM > 1.3 ? mix(arm, 'chest', 0.6 * smooth(1.35, 1.424, yM)) : mix(arm, fore, smooth(elbowY + 0.045, elbowY - 0.045, yM)));
  // From the shoulder's round cap down to the cuff: height, half-width across, front to back.
  const rows: readonly (readonly [yM: number, rxM: number, rzM: number, xM?: number])[] = [
    [1.424, 0.018, 0.022, -0.032],
    [1.42, 0.038, 0.04, -0.024],
    [1.405, 0.051, 0.053, -0.013],
    [1.38, 0.057, 0.06, -0.005],
    [1.345, 0.0575, 0.062],
    [1.3, 0.055, 0.06],
    [1.23, 0.051, 0.056],
    [1.17, 0.0485, 0.052],
    [1.145, 0.048, 0.051],
    [1.122, 0.048, 0.051],
    [1.1, 0.0475, 0.0505],
    [1.07, 0.047, 0.05],
    [1.0, 0.0455, 0.048],
    [0.93, 0.043, 0.045],
    [0.89, 0.042, 0.0435],
  ];
  const rings = rows.map(([yM, rxM, rzM, dxM = 0]): Ring => level(yM, rxM, rzM, 'coat', skin(yM), { xM: shoulderX + side * dxM, zM: shoulderZ }));
  rings.push(level(0.888, 0.036, 0.0375, 'coatShade', only(fore), { xM: shoulderX, zM: shoulderZ }));
  rings.push(level(0.93, 0.032, 0.034, 'coatInside', only(fore), { xM: shoulderX, zM: shoulderZ }));
  body.loft(rings, { segments: 14, capStart: true });
}

export function leg(body: Clothes, side: Side): void {
  const thigh = joint('thigh', side);
  const shin = joint('shin', side);
  const foot = joint('foot', side);
  const [xM] = JOINTS[thigh].atM;
  const kneeY = JOINTS[shin].atM[1];
  const skin = (yM: number): Skin => (yM < 0.14 ? mix(shin, foot, 0.35 * smooth(0.14, 0.08, yM)) : mix(thigh, shin, smooth(kneeY + 0.06, kneeY - 0.06, yM)));
  const rows: readonly (readonly [yM: number, rxM: number, rzM: number, zM: number])[] = [
    [0.9, 0.086, 0.1, 0.004],
    [0.8, 0.084, 0.096, 0.002],
    [0.7, 0.077, 0.087, 0.0],
    [0.62, 0.071, 0.079, -0.002],
    [0.55, 0.066, 0.073, -0.004],
    [0.515, 0.064, 0.071, -0.005],
    [0.488, 0.063, 0.07, -0.005],
    [0.46, 0.062, 0.069, -0.003],
    [0.42, 0.061, 0.069, 0.001],
    [0.34, 0.06, 0.069, 0.006],
    [0.24, 0.058, 0.066, 0.006],
    [0.15, 0.057, 0.065, 0.003],
    [0.095, 0.058, 0.067, 0.0],
  ];
  const rings = rows.map(([yM, rxM, rzM, zM]): Ring => level(yM, rxM, rzM, 'trousers', skin(yM), { xM, zM }));
  rings.push(level(0.1, 0.046, 0.054, 'dark', skin(0.1), { xM, zM: 0 }));
  body.loft(rings, { segments: 14 });
}

/** A skirt under the coat, from inside its hem down to `hemM` over the floor. It swings with the coat's, as the legs push it. */
export function skirt<C extends string>(body: BodyBuilder<C | 'skirt' | 'skirtShade', JointName>, coatHemM: number, hemM: number): void {
  const top = coatHemM + 0.08;
  // It widens toward its hem, and its folds are deepest there.
  const row = (yM: number, inM: number, color: 'skirt' | 'skirtShade'): RingOf<C | 'skirt' | 'skirtShade', JointName> => {
    const down = clamp01((top - yM) / (top - hemM));
    return level<C | 'skirt' | 'skirtShade', JointName>(yM, lerp(0.182, 0.207, down) - inM, lerp(0.136, 0.17, down) - inM, color, coatSkin, { zM: 0.008, square: 2.2, pleats: [22, 0.032 * down] });
  };
  body.loft([top, lerp(top, hemM, 0.35), lerp(top, hemM, 0.7), hemM].map((yM) => row(yM, 0, 'skirt')), { segments: 88 });
  body.loft([row(hemM + 0.17, 0.03, 'skirtShade'), row(hemM + 0.06, 0.016, 'skirtShade'), row(hemM + 0.003, 0.006, 'skirtShade'), row(hemM, 0, 'skirtShade')], { segments: 88 });
}

/** A leg in a stocking, from the thigh into the shoe. */
export function stocking<C extends string>(body: BodyBuilder<C | 'stocking', JointName>, side: Side): void {
  const thigh = joint('thigh', side);
  const shin = joint('shin', side);
  const foot = joint('foot', side);
  const [xM] = JOINTS[thigh].atM;
  const kneeY = JOINTS[shin].atM[1];
  const skin = (yM: number): Skin => (yM < 0.14 ? mix(shin, foot, smooth(0.14, 0.09, yM)) : mix(thigh, shin, smooth(kneeY + 0.06, kneeY - 0.06, yM)));
  const rows: readonly (readonly [yM: number, rxM: number, rzM: number, zM: number])[] = [
    [0.86, 0.082, 0.092, 0.002],
    [0.74, 0.077, 0.086, 0.0],
    [0.62, 0.068, 0.075, -0.003],
    [0.55, 0.06, 0.066, -0.005],
    [0.515, 0.0565, 0.063, -0.006],
    [0.488, 0.055, 0.0615, -0.006],
    [0.46, 0.0535, 0.058, -0.003],
    [0.42, 0.0535, 0.058, 0.004],
    [0.36, 0.055, 0.061, 0.01],
    [0.3, 0.053, 0.059, 0.011],
    [0.24, 0.047, 0.052, 0.009],
    [0.18, 0.04, 0.045, 0.006],
    [0.13, 0.0365, 0.042, 0.004],
    [0.085, 0.036, 0.043, 0.002],
  ];
  body.loft(rows.map(([yM, rxM, rzM, zM]) => level<C | 'stocking', JointName>(yM, rxM, rzM, 'stocking', skin(yM), { xM, zM })), { segments: 16 });
}

/** A white safety shoe with a cap over the toes, on a dark sole; the toes bend at the ball. */
export function shoe(body: Clothes, side: Side): void {
  const foot = joint('foot', side);
  const toe = joint('toe', side);
  const [xM] = JOINTS[foot].atM;
  const ballZ = JOINTS[toe].atM[2];
  const skin = (zM: number): Skin => mix(foot, toe, smooth(ballZ + 0.025, ballZ - 0.015, zM));
  // Along the foot from the heel to the toes: half-width, the upper's top, and how far the outline leans out at the toes.
  const rows: readonly (readonly [zM: number, halfM: number, topM: number, outM: number])[] = [
    [0.082, 0.02, 0.062, 0],
    [0.076, 0.031, 0.082, 0],
    [0.05, 0.039, 0.112, 0],
    [0.01, 0.042, 0.12, 0],
    [-0.03, 0.043, 0.108, 0.001],
    [-0.07, 0.046, 0.086, 0.003],
    [-0.11, 0.05, 0.07, 0.005],
    [-0.145, 0.05, 0.062, 0.005],
    [-0.172, 0.043, 0.052, 0.003],
    [-0.188, 0.028, 0.041, 0.001],
  ];
  const SOLE_M = 0.022;
  body.loft(
    rows.map(([zM, halfM, topM, outM]): Ring => ({
      c: [xM + side * outM, (SOLE_M + topM) / 2, zM],
      u: [halfM, 0, 0],
      v: [0, (topM - SOLE_M) / 2, 0],
      color: 'shoe',
      skin: skin(zM),
      square: 2.7,
    })),
    { segments: 14, capStart: true, capEnd: true },
  );
  body.loft(
    [[0.09, 0.018, 0], ...rows.map(([zM, halfM, , outM]) => [zM + 0.002, halfM + 0.005, outM]), [-0.196, 0.018, 0]].map(([zM, halfM, outM]): Ring => ({
      c: [xM + side * outM, SOLE_M / 2 + 0.001, zM],
      u: [halfM, 0, 0],
      v: [0, SOLE_M / 2, 0],
      color: 'sole',
      skin: skin(zM),
      square: 7,
    })),
    { segments: 12, capStart: true, capEnd: true },
  );
}
