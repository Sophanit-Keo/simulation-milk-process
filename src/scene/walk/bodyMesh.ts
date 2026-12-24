// The QA inspector's body (phase 33, D39), modelled in code as the machines are: rings of points drawn along each limb,
// skinned to the skeleton (skeleton.ts) and coloured by vertex, so the whole figure is one mesh, one material and one draw
// call, about 7,700 triangles. Hygiene clothing for a dairy: hair net, mask, safety glasses, white coat, gloves and safety
// shoes; "QA" on the back, which is what the camera behind them sees most.
import * as THREE from 'three';
import type { PointM } from '../layout';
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
} as const;
type ColorName = keyof typeof COLORS;

type Skin = readonly (readonly [joint: JointName, weight: number])[];

/** One ring of a loft: an ellipse round `c` spanned by the half-axes `u` and `v`; `square` over 2 draws it toward a rectangle. */
interface Ring {
  c: PointM;
  u: PointM;
  v: PointM;
  color: ColorName;
  skin: Skin | ((xM: number, yM: number, zM: number) => Skin);
  square?: number;
  /** Waves round the ring, as a gathered cap has: how many, and how deep as a share of the radius. */
  pleats?: readonly [count: number, depthFrac: number];
}

interface LoftOptions {
  segments: number;
  /** Part of the way round, in radians from `u` toward `v`; all of it if left out. */
  arc?: readonly [fromRad: number, toRad: number];
  capStart?: boolean;
  capEnd?: boolean;
}

const only = (joint: JointName): Skin => [[joint, 1]];
const mix = (a: JointName, b: JointName, share: number): Skin => (share <= 0 ? only(a) : share >= 1 ? only(b) : [[a, 1 - share], [b, share]]);
const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
const smooth = (from: number, to: number, value: number): number => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

const _cross = new THREE.Vector3();
const _u = new THREE.Vector3();
const _v = new THREE.Vector3();
const _along = new THREE.Vector3();

class BodyBuilder {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly skinIndices: number[] = [];
  private readonly skinWeights: number[] = [];
  private readonly normals: number[] = [];
  private readonly indices: number[] = [];
  private readonly palette = new Map<ColorName, THREE.Color>();
  private partStart = 0;
  private partIndexStart = 0;

  private color(name: ColorName): THREE.Color {
    let color = this.palette.get(name);
    if (!color) {
      color = new THREE.Color(COLORS[name]);
      this.palette.set(name, color);
    }
    return color;
  }

  private vertex(xM: number, yM: number, zM: number, colorName: ColorName, skin: Skin): number {
    this.positions.push(xM, yM, zM);
    const color = this.color(colorName);
    this.colors.push(color.r, color.g, color.b);
    for (let i = 0; i < 4; i++) {
      this.skinIndices.push(i < skin.length ? JOINT_NAMES.indexOf(skin[i][0]) : 0);
      this.skinWeights.push(i < skin.length ? skin[i][1] : 0);
    }
    return this.positions.length / 3 - 1;
  }

  /** Ends a part: its normals are smooth within it, and hard against the next. */
  private endPart(): void {
    const { positions, normals, indices } = this;
    const count = positions.length / 3;
    for (let i = this.partStart * 3; i < count * 3; i++) normals[i] = 0;
    for (let i = this.partIndexStart; i < indices.length; i += 3) {
      const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
      _u.set(positions[b] - positions[a], positions[b + 1] - positions[a + 1], positions[b + 2] - positions[a + 2]);
      _v.set(positions[c] - positions[a], positions[c + 1] - positions[a + 1], positions[c + 2] - positions[a + 2]);
      _cross.crossVectors(_u, _v);
      for (const at of [a, b, c]) {
        normals[at] += _cross.x;
        normals[at + 1] += _cross.y;
        normals[at + 2] += _cross.z;
      }
    }
    for (let i = this.partStart; i < count; i++) {
      _u.set(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]);
      if (_u.lengthSq() === 0) _u.set(0, 1, 0);
      _u.normalize().toArray(normals, i * 3);
    }
    this.partStart = count;
    this.partIndexStart = indices.length;
  }

  /** A skin drawn over rings, one after another. */
  loft(rings: readonly Ring[], { segments, arc, capStart = false, capEnd = false }: LoftOptions): void {
    const columns = arc ? segments + 1 : segments;
    const starts = rings.map((ring) => {
      const first = this.positions.length / 3;
      for (let k = 0; k < columns; k++) {
        const rad = arc ? lerp(arc[0], arc[1], k / segments) : (k / segments) * 2 * Math.PI;
        const cos = Math.cos(rad);
        const sin = Math.sin(rad);
        const power = 2 / (ring.square ?? 2);
        const wave = ring.pleats ? 1 + ring.pleats[1] * Math.cos(ring.pleats[0] * rad) : 1;
        const a = Math.sign(cos) * Math.abs(cos) ** power * wave;
        const b = Math.sign(sin) * Math.abs(sin) ** power * wave;
        const xM = ring.c[0] + a * ring.u[0] + b * ring.v[0];
        const yM = ring.c[1] + a * ring.u[1] + b * ring.v[1];
        const zM = ring.c[2] + a * ring.u[2] + b * ring.v[2];
        this.vertex(xM, yM, zM, ring.color, typeof ring.skin === 'function' ? ring.skin(xM, yM, zM) : ring.skin);
      }
      return first;
    });
    // Which way round a triangle faces out depends on which way the rings follow each other.
    const first = rings[0];
    const last = rings[rings.length - 1];
    _cross.crossVectors(_u.set(...first.u), _v.set(...first.v));
    _along.set(last.c[0] - first.c[0], last.c[1] - first.c[1], last.c[2] - first.c[2]);
    const outward = _cross.dot(_along) < 0;
    const triangle = (a: number, b: number, c: number): void => {
      if (outward) this.indices.push(a, b, c);
      else this.indices.push(a, c, b);
    };
    for (let r = 0; r + 1 < rings.length; r++) {
      for (let k = 0; k < segments; k++) {
        const next = arc ? k + 1 : (k + 1) % segments;
        triangle(starts[r] + k, starts[r + 1] + k, starts[r] + next);
        triangle(starts[r] + next, starts[r + 1] + k, starts[r + 1] + next);
      }
    }
    const cap = (ring: Ring, start: number, end: boolean): void => {
      const middle = this.vertex(...ring.c, ring.color, typeof ring.skin === 'function' ? ring.skin(...ring.c) : ring.skin);
      for (let k = 0; k < segments; k++) {
        const next = arc ? k + 1 : (k + 1) % segments;
        if (end) triangle(start + k, middle, start + next);
        else triangle(start + next, middle, start + k);
      }
    };
    if (capStart) cap(first, starts[0], false);
    if (capEnd) cap(last, starts[rings.length - 1], true);
    this.endPart();
  }

  /** A sheet of quads: `at(s, t)` for s and t from 0 to 1, its front where s runs right and t runs up. */
  sheet(columns: number, rows: number, color: ColorName, at: (s: number, t: number) => { p: PointM; skin: Skin }): void {
    const first = this.positions.length / 3;
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= columns; c++) {
        const { p, skin } = at(c / columns, r / rows);
        this.vertex(...p, color, skin);
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < columns; c++) {
        const a = first + r * (columns + 1) + c;
        this.indices.push(a, a + 1, a + columns + 1, a + 1, a + columns + 2, a + columns + 1);
      }
    }
    this.endPart();
  }

  /** A box between two corners, turned about its middle; hard edges. */
  box(centre: PointM, half: PointM, color: ColorName, skin: Skin, turn?: THREE.Euler): void {
    const quaternion = turn ? new THREE.Quaternion().setFromEuler(turn) : null;
    for (const [axis, sign] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]] as const) {
      const [p, q] = axis === 0 ? [1, 2] : axis === 1 ? [2, 0] : [0, 1];
      const first = this.positions.length / 3;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const corner = [0, 0, 0];
        corner[axis] = sign * half[axis];
        corner[p] = a * half[p] * sign;
        corner[q] = b * half[q];
        _u.set(corner[0], corner[1], corner[2]);
        if (quaternion) _u.applyQuaternion(quaternion);
        this.vertex(centre[0] + _u.x, centre[1] + _u.y, centre[2] + _u.z, color, skin);
      }
      this.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
      this.endPart();
    }
  }

  /** A round bar through points, `radii` at each. */
  bar(points: readonly PointM[], radii: readonly number[], color: ColorName, skin: Skin, segments = 6): void {
    const rings = points.map((point, i): Ring => {
      const from = points[Math.max(0, i - 1)];
      const to = points[Math.min(points.length - 1, i + 1)];
      const along = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
      const side = new THREE.Vector3(1, 0, 0);
      if (Math.abs(along.x) > 0.8) side.set(0, 1, 0);
      const u = side.addScaledVector(along, -side.dot(along)).normalize();
      const v = new THREE.Vector3().crossVectors(u, along);
      return {
        c: point,
        u: u.multiplyScalar(radii[i]).toArray(),
        v: v.multiplyScalar(radii[i]).toArray(),
        color,
        skin,
      };
    });
    this.loft(rings, { segments, capStart: true, capEnd: true });
  }

  build(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.skinIndices, 4));
    geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.skinWeights, 4));
    geometry.setIndex(this.indices);
    return geometry;
  }
}

/** A level ring: half-widths across (x) and front to back (z), the front edge raised by `tilt`. */
const level = (yM: number, rxM: number, rzM: number, color: ColorName, skin: Ring['skin'], more: { zM?: number; xM?: number; tilt?: number; square?: number; pleats?: Ring['pleats'] } = {}): Ring => ({
  c: [more.xM ?? 0, yM, more.zM ?? 0],
  u: [rxM, 0, 0],
  v: [0, -(more.tilt ?? 0), rzM],
  color,
  skin,
  square: more.square,
  pleats: more.pleats,
});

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

type Flat = readonly [xM: number, yM: number];

/** A strip on the coat between two edges, each a line of points from its start to its end; it faces out whichever way they run. */
function strip(body: BodyBuilder, side: 'front' | 'back', color: ColorName, one: readonly Flat[], other: readonly Flat[], offM: number): void {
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

export function buildBody(): THREE.BufferGeometry {
  const body = new BodyBuilder();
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

function coat(body: BodyBuilder): void {
  const rings = COAT.map(([yM, rxM, rzM, zM]) => level(yM, rxM, rzM, 'coat', coatSkin, { zM, square: COAT_SQUARE }));
  body.loft(rings, { segments: 32 });
  // The hem turned in, and the coat's inside as far up as a low camera looks.
  const [hemY, hemX, hemZ, hemMid] = COAT[0];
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
  body.sheet(2, 1, 'letters', (s, t) => badge(lerp(0.027, -0.027, s), lerp(0.02, 0.042, t), 0.0105));
  body.sheet(1, 1, 'screenLine', (s, t) => badge(lerp(0.02, -0.004, s), lerp(-0.012, 0.012, t), 0.0105));
  body.sheet(1, 1, 'coatShade', (s, t) => badge(lerp(0.02, -0.02, s), lerp(-0.033, -0.026, t), 0.0105));
  // The edge the coat closes along, and its buttons.
  strip(body, 'front', 'coatShade', [[0.0025, 1.3], [0.0025, 0.95], [0.0025, 0.602]], [[-0.0025, 1.3], [-0.0025, 0.95], [-0.0025, 0.602]], 0.003);
  for (const yM of [1.25, 1.12, 0.99, 0.86]) {
    body.sheet(1, 1, 'coatInside', (s, t) => onCoat('front', -0.018 + lerp(0.007, -0.007, s), yM + lerp(-0.007, 0.007, t), 0.0045));
  }
}

function pocket(body: BodyBuilder, xM: number, yM: number, halfM: number, downM: number): void {
  const line = (from: Flat, to: Flat, across: Flat): void =>
    strip(body, 'front', 'coatShade', [[from[0] + across[0], from[1] + across[1]], [to[0] + across[0], to[1] + across[1]]], [[from[0] - across[0], from[1] - across[1]], [to[0] - across[0], to[1] - across[1]]], 0.0035);
  line([xM + halfM, yM - downM], [xM + halfM, yM + 0.004], [0.0022, 0]);
  line([xM - halfM, yM - downM], [xM - halfM, yM + 0.004], [0.0022, 0]);
  line([xM - halfM, yM], [xM + halfM, yM], [0, 0.005]);
  line([xM - halfM, yM - downM], [xM + halfM, yM - downM], [0, 0.0022]);
}

/** "QA" across the shoulders, in the app's accent: strokes laid on the cloth, so it bends with the back. */
function letters(body: BodyBuilder): void {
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

type Side = -1 | 1;
const joint = (name: 'arm' | 'fore' | 'hand' | 'grip' | 'thigh' | 'shin' | 'foot' | 'toe', side: Side): JointName => `${name}${side < 0 ? 'L' : 'R'}`;

function sleeve(body: BodyBuilder, side: Side): void {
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
  const rings = rows.map(([yM, rxM, rzM, dxM = 0]) => level(yM, rxM, rzM, 'coat', skin(yM), { xM: shoulderX + side * dxM, zM: shoulderZ }));
  rings.push(level(0.888, 0.036, 0.0375, 'coatShade', only(fore), { xM: shoulderX, zM: shoulderZ }));
  rings.push(level(0.93, 0.032, 0.034, 'coatInside', only(fore), { xM: shoulderX, zM: shoulderZ }));
  body.loft(rings, { segments: 14, capStart: true });
}

/** A gloved hand, the palm toward the thigh and the thumb in front. */
function hand(body: BodyBuilder, side: Side): void {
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

function leg(body: BodyBuilder, side: Side): void {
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
  const rings = rows.map(([yM, rxM, rzM, zM]) => level(yM, rxM, rzM, 'trousers', skin(yM), { xM, zM }));
  rings.push(level(0.1, 0.046, 0.054, 'dark', skin(0.1), { xM, zM: 0 }));
  body.loft(rings, { segments: 14 });
}

/** A white safety shoe with a cap over the toes, on a dark sole; the toes bend at the ball. */
function shoe(body: BodyBuilder, side: Side): void {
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

function head(body: BodyBuilder): void {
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

function tablet(body: BodyBuilder): void {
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
