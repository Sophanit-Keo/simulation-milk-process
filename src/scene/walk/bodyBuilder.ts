// Builds a figure's body as one skinned mesh, coloured by vertex (phase 33, D39): rings of points drawn along each limb,
// sheets, boxes and bars, each point carried by the joints of a skeleton. The QA inspector (bodyMesh.ts) and the tour guides
// (../guide/guideMesh.ts, phase 35) are made with it.
import * as THREE from 'three';
import type { PointM } from '../layout';

/** Which joints carry a point, and how much of it each: up to four, their shares adding up to 1. */
export type Skin<J extends string> = readonly (readonly [joint: J, weight: number])[];

/** One ring of a loft: an ellipse round `c` spanned by the half-axes `u` and `v`; `square` over 2 draws it toward a rectangle. */
export interface Ring<C extends string, J extends string> {
  c: PointM;
  u: PointM;
  v: PointM;
  color: C;
  skin: Skin<J> | ((xM: number, yM: number, zM: number) => Skin<J>);
  square?: number;
  /** Waves round the ring, as a gathered cap has: how many, and how deep as a share of the radius. */
  pleats?: readonly [count: number, depthFrac: number];
}

export interface LoftOptions {
  segments: number;
  /** Part of the way round, in radians from `u` toward `v`; all of it if left out. */
  arc?: readonly [fromRad: number, toRad: number];
  capStart?: boolean;
  capEnd?: boolean;
}

export const only = <J extends string>(joint: J): Skin<J> => [[joint, 1]];
export const mix = <J extends string>(a: J, b: J, share: number): Skin<J> => (share <= 0 ? only(a) : share >= 1 ? only(b) : [[a, 1 - share], [b, share]]);
export const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));
export const smooth = (from: number, to: number, value: number): number => {
  const t = clamp01((value - from) / (to - from));
  return t * t * (3 - 2 * t);
};
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

const _cross = new THREE.Vector3();
const _u = new THREE.Vector3();
const _v = new THREE.Vector3();
const _along = new THREE.Vector3();

export class BodyBuilder<C extends string, J extends string> {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly skinIndices: number[] = [];
  private readonly skinWeights: number[] = [];
  private readonly normals: number[] = [];
  private readonly indices: number[] = [];
  private readonly palette: ReadonlyMap<string, THREE.Color>;
  private readonly bones: ReadonlyMap<string, number>;
  private partStart = 0;
  private partIndexStart = 0;
  /** What the parts from now on are drawn at: a child's coat is a grown-up's, made smaller. */
  scale = 1;

  /** The colours by name, and the joints in the order of the skeleton's bones. */
  constructor(colorsHex: Readonly<Record<C, number>>, joints: readonly J[]) {
    this.palette = new Map(Object.entries<number>(colorsHex).map(([name, hex]) => [name, new THREE.Color(hex)]));
    this.bones = new Map(joints.map((name, i) => [name, i]));
  }

  private vertex(xM: number, yM: number, zM: number, colorName: C, skin: Skin<J>): number {
    this.positions.push(xM * this.scale, yM * this.scale, zM * this.scale);
    const color = this.palette.get(colorName);
    if (!color) throw new Error(`bodyBuilder: no colour "${colorName}"`);
    this.colors.push(color.r, color.g, color.b);
    for (let i = 0; i < 4; i++) {
      const bone = i < skin.length ? this.bones.get(skin[i][0]) : 0;
      if (bone === undefined) throw new Error(`bodyBuilder: no joint "${skin[i][0]}"`);
      this.skinIndices.push(bone);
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
  loft(rings: readonly Ring<C, J>[], { segments, arc, capStart = false, capEnd = false }: LoftOptions): void {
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
    const cap = (ring: Ring<C, J>, start: number, end: boolean): void => {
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

  /** A sheet of quads: `at(s, t)` for s and t from 0 to 1, its front where s runs right and t runs up; in one colour, or one a point. */
  sheet(columns: number, rows: number, color: C | ((s: number, t: number) => C), at: (s: number, t: number) => { p: PointM; skin: Skin<J> }): void {
    const first = this.positions.length / 3;
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= columns; c++) {
        const { p, skin } = at(c / columns, r / rows);
        this.vertex(...p, typeof color === 'function' ? color(c / columns, r / rows) : color, skin);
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
  box(centre: PointM, half: PointM, color: C, skin: Skin<J>, turn?: THREE.Euler): void {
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
  bar(points: readonly PointM[], radii: readonly number[], color: C, skin: Skin<J>, segments = 6): void {
    const rings = points.map((point, i): Ring<C, J> => {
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
export const level = <C extends string, J extends string>(yM: number, rxM: number, rzM: number, color: C, skin: Ring<C, J>['skin'], more: { zM?: number; xM?: number; tilt?: number; square?: number; pleats?: Ring<C, J>['pleats'] } = {}): Ring<C, J> => ({
  c: [more.xM ?? 0, yM, more.zM ?? 0],
  u: [rxM, 0, 0],
  v: [0, -(more.tilt ?? 0), rzM],
  color,
  skin,
  square: more.square,
  pleats: more.pleats,
});

/** A figure ready to move: its body on a skeleton of bones, in the order of `names`, each bone turned and moved from its parent's place. */
export function rig<J extends string>(geometry: THREE.BufferGeometry, material: THREE.Material, joints: Readonly<Record<J, { parent: J | null; atM: PointM }>>, names: readonly J[]): { mesh: THREE.SkinnedMesh; bones: Readonly<Record<J, THREE.Bone>> } {
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  // The camera follows them, so they are always in view; their bounds in the modelling stance would say otherwise at times.
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  const bones = Object.fromEntries(names.map((name) => [name, new THREE.Bone()])) as Record<J, THREE.Bone>;
  const from = new THREE.Vector3();
  for (const name of names) {
    const { parent, atM } = joints[name];
    bones[name].name = name;
    bones[name].position.set(...atM);
    if (!parent) {
      mesh.add(bones[name]);
      continue;
    }
    bones[name].position.sub(from.set(...joints[parent].atM));
    bones[parent].add(bones[name]);
  }
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(names.map((name) => bones[name])));
  return { mesh, bones };
}
