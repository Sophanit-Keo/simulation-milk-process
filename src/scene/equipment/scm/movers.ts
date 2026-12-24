// What moves in the condensed milk hall (phase 32) is drawn afresh each frame into one InstancedMesh: cans, pistons,
// trays, pallets, the crane, the truck, lamps and gauges alike. The overview stands at its budget of draw calls (phase
// 20), and this takes one of them, with no shadow.
//
// One shape does for boxes and for cylinders: a twelve-sided prism whose corners the shader moves onto a square's, and
// whose normals it swaps for a box's, where the instance says box. Each instance has its colour, a glow (0 is lit by the
// plant's lights, more gives off its own colour, so a lamp needs no mesh of its own), and a cylinder a second colour for
// the disc inside its rim, so a can takes one instance: its wall, and the milk or the lid seen in its top.
import * as THREE from 'three';
import { DARK_LAMP_GLOW } from '../../lamps';

/** Twelve corners, the first at 15°, so that every third one lies on a square's corner and each side on one of its faces. */
const SIDES = 12;
/** The disc inside the rim, as a share of the radius. */
const INNER_FRAC = 0.86;
/** Room for the busiest frame: every belt full of cans, a full store and a truck at its dock (tests/scene/scmLine.test.ts). */
const ROOM = 1_250;
/** A sphere round the whole row and the truck's road out of it: an instance may stand anywhere in it. */
const ROW_SPHERE = new THREE.Sphere(new THREE.Vector3(30, 2, 30), 45);

export interface Movers {
  readonly mesh: THREE.InstancedMesh;
  /** Takes everything off the page before a frame's drawing, and `end` sends the frame's drawing to the GPU. */
  begin(): void;
  end(): void;
  /** A box: its centre and size in world metres, and the colour of the square inside its top's edge, its own if left out. */
  box(xM: number, yM: number, zM: number, sxM: number, syM: number, szM: number, color: THREE.Color, glow?: number, top?: THREE.Color): void;
  /** A box turned about the vertical (three.js's sense: from +x toward −z). */
  boxTurned(xM: number, yM: number, zM: number, sxM: number, syM: number, szM: number, yawRad: number, color: THREE.Color, glow?: number): void;
  /** An upright cylinder: its centre, radius and height, and the colour of the disc inside its rim, its own if left out. */
  rod(xM: number, yM: number, zM: number, radiusM: number, heightM: number, color: THREE.Color, glow?: number, top?: THREE.Color): void;
  /** A box 1 m each way, or a cylinder 1 m in radius and 1 m tall, put where `matrix` says. */
  place(kind: 'box' | 'rod', matrix: THREE.Matrix4, color: THREE.Color, glow?: number): void;
  /** A lit lamp's glow in the theme shown: 1 in the light one, as hot as the other lines' lamps in the dark one. */
  readonly lampGlow: number;
  applyTheme(dark: boolean): void;
  /** Instances drawn in the last frame, and how many more there was no room for (0 unless ROOM is too small). */
  state(): { drawn: number; dropped: number };
  dispose(): void;
}

export function createMovers(name: string): Movers {
  const geometry = moverGeometry();
  const looks = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 2), 2);
  const tops = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * 3), 3);
  geometry.setAttribute('look', looks);
  geometry.setAttribute('topColor', tops);
  const material = moverMaterial();
  const mesh = new THREE.InstancedMesh(geometry, material, ROOM);
  mesh.name = name;
  mesh.setColorAt(0, new THREE.Color(0xffffff)); // allocates instanceColor
  mesh.count = 0;
  mesh.receiveShadow = true;
  mesh.boundingSphere = ROW_SPHERE.clone();
  // A click goes through to the machine under it: a moving can never steals it.
  mesh.raycast = () => {};
  const matrices = mesh.instanceMatrix;
  const colors = mesh.instanceColor as THREE.InstancedBufferAttribute;
  const attributes = [matrices, colors, looks, tops];
  for (const attribute of attributes) attribute.setUsage(THREE.DynamicDrawUsage);
  const m = matrices.array as Float32Array;
  const c = colors.array as Float32Array;
  const l = looks.array as Float32Array;
  const t = tops.array as Float32Array;

  let used = 0;
  let dropped = 0;
  let lampGlow = 1;

  /** The next instance's index, its colours and its look written, or −1 when the mesh is full. */
  const next = (square: number, color: THREE.Color, glow: number, top: THREE.Color): number => {
    if (used >= ROOM) {
      dropped += 1;
      return -1;
    }
    const i = used++;
    c[i * 3] = color.r;
    c[i * 3 + 1] = color.g;
    c[i * 3 + 2] = color.b;
    l[i * 2] = square;
    l[i * 2 + 1] = glow;
    t[i * 3] = top.r;
    t[i * 3 + 1] = top.g;
    t[i * 3 + 2] = top.b;
    return i;
  };
  /** Its matrix, scaled and turned about the vertical, written straight into the buffer. */
  const pose = (i: number, xM: number, yM: number, zM: number, sx: number, sy: number, sz: number, cos: number, sin: number): void => {
    const o = i * 16;
    m[o] = cos * sx;
    m[o + 1] = 0;
    m[o + 2] = -sin * sx;
    m[o + 3] = 0;
    m[o + 4] = 0;
    m[o + 5] = sy;
    m[o + 6] = 0;
    m[o + 7] = 0;
    m[o + 8] = sin * sz;
    m[o + 9] = 0;
    m[o + 10] = cos * sz;
    m[o + 11] = 0;
    m[o + 12] = xM;
    m[o + 13] = yM;
    m[o + 14] = zM;
    m[o + 15] = 1;
  };

  return {
    mesh,
    begin() {
      used = 0;
      dropped = 0;
    },
    end() {
      mesh.count = used;
      for (const attribute of attributes) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, used * attribute.itemSize);
        attribute.needsUpdate = true;
      }
    },
    box(xM, yM, zM, sxM, syM, szM, color, glow = 0, top = color) {
      const i = next(1, color, glow, top);
      if (i >= 0) pose(i, xM, yM, zM, sxM, syM, szM, 1, 0);
    },
    boxTurned(xM, yM, zM, sxM, syM, szM, yawRad, color, glow = 0) {
      const i = next(1, color, glow, color);
      if (i >= 0) pose(i, xM, yM, zM, sxM, syM, szM, Math.cos(yawRad), Math.sin(yawRad));
    },
    rod(xM, yM, zM, radiusM, heightM, color, glow = 0, top = color) {
      const i = next(0, color, glow, top);
      if (i >= 0) pose(i, xM, yM, zM, radiusM, heightM, radiusM, 1, 0);
    },
    place(kind, matrix, color, glow = 0) {
      const i = next(kind === 'box' ? 1 : 0, color, glow, color);
      if (i >= 0) matrix.toArray(m, i * 16);
    },
    get lampGlow() {
      return lampGlow;
    },
    applyTheme(dark) {
      lampGlow = dark ? DARK_LAMP_GLOW : 1;
    },
    state: () => ({ drawn: mesh.count, dropped }),
    dispose() {
      mesh.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}

/**
 * How much of its shape's half-width an instance of any mesh takes: all of it, but for a box among the movers, 0.5 m where
 * the prism reaches cos 15° = 0.97 m. For whoever needs an instance's size without the shader (the QA walk's map, phase 33).
 */
export function instanceHalfWidth(mesh: THREE.InstancedMesh, i: number): number {
  const look = mesh.geometry.getAttribute('look');
  return look && look.getX(i) === 1 ? 0.5 / Math.cos(Math.PI / SIDES) : 1;
}

/**
 * The prism, 1 m in radius and 1 m tall, centred: its sides, its rim, the disc inside it and its bottom, 68 triangles.
 * `squarePosition` and `squareNormal` are each corner's x and z on a box 1 m across, and `inner` marks the disc.
 */
export function moverGeometry(): THREE.BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const squarePosition: number[] = [];
  const squareNormal: number[] = [];
  const inner: number[] = [];
  const index: number[] = [];
  const corner = (i: number): { x: number; z: number; sx: number; sz: number } => {
    const rad = (((i % SIDES) + 0.5) / SIDES) * Math.PI * 2;
    const x = Math.cos(rad);
    const z = Math.sin(rad);
    const reach = 0.5 / Math.max(Math.abs(x), Math.abs(z));
    return { x, z, sx: x * reach, sz: z * reach };
  };
  const push = (i: number, yM: number, frac: number, n: readonly [number, number, number], boxN: readonly [number, number], disc: number): number => {
    const at = corner(i);
    position.push(at.x * frac, yM, at.z * frac);
    normal.push(...n);
    squarePosition.push(at.sx * frac, at.sz * frac);
    squareNormal.push(...boxN);
    inner.push(disc);
    return position.length / 3 - 1;
  };
  for (let i = 0; i < SIDES; i++) {
    // The side from corner i to the next faces the middle of the two, which lies on one face of the box.
    const midRad = ((i + 1) / SIDES) * Math.PI * 2;
    const x = Math.cos(midRad);
    const z = Math.sin(midRad);
    const face: readonly [number, number] = Math.abs(x) > Math.abs(z) ? [Math.sign(x), 0] : [0, Math.sign(z)];
    const a = corner(i);
    const b = corner(i + 1);
    const a0 = push(i, -0.5, 1, [a.x, 0, a.z], face, 0);
    const a1 = push(i, 0.5, 1, [a.x, 0, a.z], face, 0);
    const b0 = push(i + 1, -0.5, 1, [b.x, 0, b.z], face, 0);
    const b1 = push(i + 1, 0.5, 1, [b.x, 0, b.z], face, 0);
    index.push(a0, a1, b0, b0, a1, b1);
  }
  const up: readonly [number, number, number] = [0, 1, 0];
  const ring = (yM: number, frac: number, n: readonly [number, number, number], disc: number): number[] => Array.from({ length: SIDES }, (_, i) => push(i, yM, frac, n, [0, 0], disc));
  const outer = ring(0.5, 1, up, 0);
  const rim = ring(0.5, INNER_FRAC, up, 0);
  for (let i = 0; i < SIDES; i++) {
    const j = (i + 1) % SIDES;
    index.push(outer[i], rim[i], outer[j], outer[j], rim[i], rim[j]);
  }
  const disc = ring(0.5, INNER_FRAC, up, 1);
  const bottom = ring(-0.5, 1, [0, -1, 0], 0);
  for (let i = 1; i < SIDES - 1; i++) {
    index.push(disc[0], disc[i + 1], disc[i]);
    index.push(bottom[0], bottom[i], bottom[i + 1]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('squarePosition', new THREE.Float32BufferAttribute(squarePosition, 2));
  geometry.setAttribute('squareNormal', new THREE.Float32BufferAttribute(squareNormal, 2));
  geometry.setAttribute('inner', new THREE.Float32BufferAttribute(inner, 1));
  geometry.setIndex(index);
  return geometry;
}

/**
 * A standard material whose instances may be boxes, and may give off their own colour. At a glow of 1 a part shows its
 * colour as it is, in any light, as the lamps of the other lines do; over 1 it is as hot as the dark theme's (lamps.ts).
 */
function moverMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.15 });
  material.name = 'scm-movers';
  material.customProgramCacheKey = () => 'scm-movers';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec2 squarePosition;\nattribute vec2 squareNormal;\nattribute float inner;\nattribute vec2 look;\nattribute vec3 topColor;\nvarying float vGlow;',
      )
      .replace('#include <color_vertex>', '#include <color_vertex>\n\tvColor.rgb = mix( vColor.rgb, topColor, inner );')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n\tobjectNormal.xz = mix( objectNormal.xz, squareNormal, look.x );')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\ttransformed.xz = mix( transformed.xz, squarePosition, look.x );\n\tvGlow = look.y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n\tvec3 ownColor = diffuseColor.rgb;\n\tdiffuseColor.rgb *= 1.0 - min( vGlow, 1.0 );')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += ownColor * vGlow;');
  };
  return material;
}
