// The QA inspector's body (phase 33, D39), modelled in code as the machines are: rings of points drawn along each limb,
// skinned to the skeleton (skeleton.ts) and coloured by vertex, so the whole figure is one mesh, one material and one draw
// call, about 7,700 triangles. Hygiene clothing for a dairy: hair net, mask, safety glasses, white coat, gloves and safety
// shoes; "QA" on the back, which is what the camera behind them sees most.
import type * as THREE from 'three';
import type { PointM } from '../layout';
import { BodyBuilder, lerp, level, mix, only, type Ring as RingOf, type Skin as SkinOf } from './bodyBuilder';
import { coat, joint, leg, shoe, sleeve, strip, type ClothesColor, type Flat, type Side } from './clothes';
import { JOINT_NAMES, JOINTS, type JointName } from './skeleton';

const COLORS = {
  coat: 0xf3f5f7,
  coatShade: 0xc9d2da,
  coatInside: 0xaeb9c4,
  shirt: 0x5b88b8,
  trousers: 0x3b4d63,
  shoe: 0xeef1f3,
  sole: 0x59646f,
  skin: 0xd3a27f,
  hairNet: 0x9ecbee,
  hairNetBand: 0x6ea9dc,
  mask: 0xdcebf5,
  maskFold: 0xbcd3e4,
  glove: 0x2f7fd2,
  letters: 0x1767b0,
  dark: 0x232b33,
  eyeWhite: 0xf6f5f1,
  iris: 0x4a3524,
  brow: 0x4b3626,
  badge: 0xfbfcfd,
  tabletCase: 0x2a333c,
  screen: 0xbfe3ff,
  screenBar: 0x2a78c2,
  screenLine: 0x5f7f99,
  screenOk: 0x23a567,
  badgeBar: 0x1767b0,
  badgeText: 0x5f7f99,
} as const satisfies Record<ClothesColor, number> & Record<string, number>;
type ColorName = keyof typeof COLORS;

type Skin = SkinOf<JointName>;
type Ring = RingOf<ColorName, JointName>;
type Body = BodyBuilder<ColorName, JointName>;

export function buildBody(): THREE.BufferGeometry {
  const body: Body = new BodyBuilder(COLORS, JOINT_NAMES);
  coat(body);
  letters(body);
  for (const side of [-1, 1] as const) {
    sleeve(body, side);
    hand(body, side);
    leg(body, side);
    shoe(body, side);
  }
  head(body);
  tablet(body);
  return body.build();
}

/** "QA" across the shoulders, in the app's accent: strokes laid on the cloth, so it bends with the back. */
function letters(body: Body): void {
  const [topM, baseM, strokeM] = [1.338, 1.188, 0.028];
  const midM = (topM + baseM) / 2;
  // Q: a ring in 20 steps, and its tail.
  const [qx, rx, ry] = [-0.068, 0.058, (topM - baseM) / 2];
  const round = (r: number): Flat[] => Array.from({ length: 21 }, (_, i) => [qx + (rx - r) * Math.cos((i / 20) * 2 * Math.PI), midM + (ry - r) * Math.sin((i / 20) * 2 * Math.PI)] as const);
  strip(body, 'back', 'letters', round(strokeM), round(0), 0.0045);
  strip(body, 'back', 'letters', [[qx + 0.004, midM - 0.024], [qx + 0.046, baseM - 0.014]], [[qx + 0.03, midM - 0.016], [qx + 0.075, baseM - 0.008]], 0.0055);
  // A: two legs and a bar.
  const [ax, half] = [0.07, 0.062];
  strip(body, 'back', 'letters', [[ax - half, baseM], [ax - strokeM * 0.55, topM]], [[ax - half + strokeM * 1.08, baseM], [ax + strokeM * 0.4, topM]], 0.0045);
  strip(body, 'back', 'letters', [[ax + half - strokeM * 1.08, baseM], [ax - strokeM * 0.4, topM]], [[ax + half, baseM], [ax + strokeM * 0.55, topM]], 0.005);
  strip(body, 'back', 'letters', [[ax - 0.036, baseM + 0.036], [ax - 0.036, baseM + 0.06]], [[ax + 0.036, baseM + 0.036], [ax + 0.036, baseM + 0.06]], 0.0055);
}

/** A gloved hand, the palm toward the thigh and the thumb in front. */
function hand(body: Body, side: Side): void {
  const wrist = joint('hand', side);
  const fore = joint('fore', side);
  const grip = joint('grip', side);
  const [xM, yM, zM] = JOINTS[wrist].atM;
  const at = (dyM: number, rxM: number, rzM: number, skin: Skin, dzM = 0): Ring => level(yM + dyM, rxM, rzM, 'glove', skin, { xM, zM: zM + dzM, square: 2.6 });
  body.loft(
    [
      at(0.05, 0.029, 0.032, only(fore)),
      at(0.02, 0.027, 0.031, mix(fore, wrist, 0.3)),
      at(-0.01, 0.0225, 0.032, mix(fore, wrist, 0.8)),
      at(-0.03, 0.02, 0.038, only(wrist), -0.002),
      at(-0.055, 0.0185, 0.0425, only(wrist), -0.001),
      at(-0.078, 0.0165, 0.0425, only(wrist)),
      at(-0.09, 0.012, 0.039, mix(wrist, grip, 0.5)),
    ],
    { segments: 14, capEnd: true },
  );
  // Fingers half closed, as a hand hangs: each knuckle a little further in toward the palm (−side is the palm's side).
  const fingers: readonly (readonly [dzM: number, lengthM: number])[] = [[-0.031, 0.072], [-0.0105, 0.08], [0.0105, 0.075], [0.0305, 0.06]];
  for (const [dzM, lengthM] of fingers) {
    const root: PointM = [xM, yM - 0.082, zM + dzM];
    const middle: PointM = [xM - side * 0.008, yM - 0.082 - lengthM * 0.48, zM + dzM];
    const tip: PointM = [xM - side * 0.03, yM - 0.082 - lengthM * 0.86, zM + dzM];
    body.bar([root, middle, tip], [0.0103, 0.0098, 0.0074], 'glove', only(grip), 7);
  }
  body.bar(
    [[xM - side * 0.004, yM - 0.022, zM - 0.024], [xM - side * 0.014, yM - 0.05, zM - 0.05], [xM - side * 0.02, yM - 0.084, zM - 0.058]],
    [0.0135, 0.0115, 0.0085],
    'glove',
    only(wrist),
    7,
  );
}

function head(body: Body): void {
  const inHead = only('head');
  // Neck and face; the hair net and the mask cover most of both.
  body.loft(
    [
      level(1.43, 0.056, 0.058, 'skin', only('neck'), { zM: 0.014 }),
      level(1.485, 0.052, 0.055, 'skin', only('neck'), { zM: 0.012 }),
      level(1.512, 0.052, 0.062, 'skin', mix('neck', 'head', 0.6), { zM: -0.002 }),
      level(1.526, 0.053, 0.073, 'skin', inHead, { zM: -0.012, tilt: -0.006 }),
      level(1.55, 0.063, 0.086, 'skin', inHead, { zM: -0.006 }),
      level(1.58, 0.07, 0.093, 'skin', inHead),
      level(1.61, 0.0735, 0.0935, 'skin', inHead, { zM: 0.003 }),
      level(1.64, 0.0755, 0.097, 'skin', inHead, { zM: 0.005 }),
      level(1.67, 0.075, 0.096, 'skin', inHead, { zM: 0.007 }),
      level(1.7, 0.066, 0.084, 'skin', inHead, { zM: 0.009 }),
    ],
    { segments: 24, capEnd: true },
  );
  // The hair net: an elastic band from the forehead down to the nape, and the gathered cap over it.
  const net = (yM: number, rxM: number, rzM: number, tilt: number, color: ColorName, deepFrac = 0): Ring =>
    level(yM, rxM, rzM, color, inHead, { zM: 0.016, tilt, pleats: deepFrac ? [13, deepFrac] : undefined });
  body.loft(
    [
      net(1.606, 0.078, 0.104, 0.06, 'hairNetBand'),
      net(1.608, 0.0835, 0.1095, 0.06, 'hairNetBand'),
      net(1.619, 0.0855, 0.1115, 0.059, 'hairNetBand'),
      net(1.62, 0.0865, 0.1125, 0.059, 'hairNet', 0.012),
      net(1.65, 0.099, 0.124, 0.045, 'hairNet', 0.026),
      net(1.685, 0.102, 0.126, 0.03, 'hairNet', 0.024),
      net(1.72, 0.093, 0.115, 0.018, 'hairNet', 0.026),
      net(1.748, 0.07, 0.088, 0.008, 'hairNet', 0.03),
      net(1.762, 0.036, 0.046, 0.002, 'hairNet', 0.04),
    ],
    { segments: 40, capEnd: true },
  );
  // The mask, from ear to ear, with two folds, and its loops.
  const cover = (yM: number, rxM: number, rzM: number, zM: number, color: ColorName): Ring => level(yM, rxM, rzM, color, inHead, { zM });
  body.loft(
    [
      cover(1.503, 0.044, 0.066, -0.012, 'mask'),
      cover(1.512, 0.0565, 0.0815, -0.013, 'mask'),
      cover(1.53, 0.0635, 0.0905, -0.012, 'mask'),
      cover(1.5305, 0.066, 0.093, -0.012, 'maskFold'),
      cover(1.534, 0.066, 0.0935, -0.012, 'mask'),
      cover(1.553, 0.071, 0.0985, -0.0085, 'mask'),
      cover(1.5535, 0.0735, 0.101, -0.0085, 'maskFold'),
      cover(1.557, 0.0735, 0.1015, -0.0085, 'mask'),
      cover(1.582, 0.0755, 0.106, -0.004, 'mask'),
      cover(1.598, 0.0755, 0.1055, 0.001, 'mask'),
      cover(1.601, 0.0735, 0.097, 0.003, 'maskFold'),
    ],
    { segments: 20, arc: [Math.PI * 0.98, Math.PI * 2.02] },
  );
  for (const side of [-1, 1]) {
    for (const [fromY, toY] of [[1.592, 1.612], [1.532, 1.576]]) {
      body.bar([[side * 0.0715, fromY, -0.004], [side * 0.0775, (fromY + toY) / 2, 0.018], [side * 0.0785, toY, 0.036]], [0.0016, 0.0016, 0.0016], 'mask', inHead, 5);
    }
    // An eye, its iris and pupil, and the brow over it.
    const eye = (color: ColorName, xM: number, yM: number, zM: number, halfW: number, halfH: number, bulgeM: number): void =>
      body.loft(
        [
          { c: [xM, yM, zM], u: [halfW, 0, side * xM * 0.12], v: [0, halfH, 0], color, skin: inHead },
          { c: [xM, yM, zM - bulgeM * 0.8], u: [halfW * 0.7, 0, 0], v: [0, halfH * 0.7, 0], color, skin: inHead },
          { c: [xM, yM, zM - bulgeM], u: [halfW * 0.2, 0, 0], v: [0, halfH * 0.2, 0], color, skin: inHead },
        ],
        { segments: 12, capEnd: true },
      );
    const eyeX = side * 0.0305;
    eye('eyeWhite', eyeX, 1.621, -0.0835, 0.0145, 0.0078, 0.0048);
    eye('iris', eyeX - side * 0.001, 1.621, -0.0869, 0.0064, 0.0066, 0.0022);
    eye('dark', eyeX - side * 0.001, 1.621, -0.0885, 0.003, 0.0031, 0.0012);
    body.bar([[side * 0.014, 1.636, -0.0905], [side * 0.03, 1.6405, -0.0885], [side * 0.047, 1.6365, -0.0785]], [0.0026, 0.0032, 0.0018], 'brow', inHead, 5);
    // Safety glasses: a rim round each lens, the bridge between them and the arm back under the net.
    const lens: PointM[] = Array.from({ length: 13 }, (_, i) => {
      const rad = (i / 12) * 2 * Math.PI;
      const cos = Math.sign(Math.cos(rad)) * Math.abs(Math.cos(rad)) ** 0.7;
      const sin = Math.sign(Math.sin(rad)) * Math.abs(Math.sin(rad)) ** 0.7;
      const xM = side * 0.0335 + 0.0265 * cos;
      return [xM, 1.62 + 0.0185 * sin, -0.107 + 9 * Math.max(0, Math.abs(xM) - 0.02) ** 2];
    });
    body.bar(lens, lens.map(() => 0.0019), 'dark', inHead, 5);
    body.bar([[side * 0.0598, 1.625, -0.0925], [side * 0.076, 1.626, -0.06], [side * 0.081, 1.624, 0.0]], [0.0024, 0.0024, 0.0022], 'dark', inHead, 5);
  }
  body.bar([[-0.008, 1.626, -0.1072], [0, 1.6275, -0.1085], [0.008, 1.626, -0.1072]], [0.0019, 0.0019, 0.0019], 'dark', inHead, 5);
}

/** The tablet in their left hand, its long side along the forearm and its screen to the palm's far side. */
export const TABLET = { halfWidthM: 0.09, halfLengthM: 0.125, halfDepthM: 0.0045 } as const;

function tablet(body: Body): void {
  const skin = only('handL');
  const [xM, yM, zM] = JOINTS.handL.atM;
  // Lying in the palm: the back of it against the fingers, the screen facing away from the palm, toward the body (+x).
  const centre: PointM = [xM + 0.036, yM - 0.075, zM - 0.02];
  const { halfWidthM, halfLengthM, halfDepthM } = TABLET;
  body.box(centre, [halfDepthM, halfLengthM, halfWidthM], 'tabletCase', skin);
  const faceX = centre[0] + halfDepthM;
  const panel = (color: ColorName, offM: number, fromZ: number, toZ: number, fromY: number, toY: number): void =>
    body.sheet(1, 1, color, (s, t) => ({ p: [faceX + offM, centre[1] + lerp(fromY, toY, t), centre[2] + lerp(-fromZ, -toZ, s)], skin }));
  panel('screen', 0.0006, -halfWidthM + 0.008, halfWidthM - 0.008, -halfLengthM + 0.012, halfLengthM - 0.012);
  panel('screenBar', 0.0012, -halfWidthM + 0.008, halfWidthM - 0.008, halfLengthM - 0.036, halfLengthM - 0.012);
  for (let i = 0; i < 5; i++) {
    const topM = halfLengthM - 0.05 - i * 0.032;
    panel('screenLine', 0.0012, -halfWidthM + 0.04, halfWidthM - 0.022 - (i % 2) * 0.026, topM - 0.012, topM);
    panel('screenOk', 0.0012, -halfWidthM + 0.018, -halfWidthM + 0.031, topM - 0.0125, topM + 0.0005);
  }
}
