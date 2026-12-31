// The building round the plant (phase 33, D39): walls, columns, roof beams and lamps, there only while the inspector
// walks or a guide leads a tour (phase 37, D52). The whole-plant view looks down into the halls, which a roof would close;
// at eye level the halls without walls end in the page's background. The walls face inward only, so the camera flying in
// from outside looks through them, and nothing of the building casts a shadow: the plant's one sun goes on lighting it.
// From above the roof the beams and lamps are left out too. Three draw calls, and one from above.
import * as THREE from 'three';
import { DOOR_X_M } from '../equipment/packs/layout';
import { DOCK } from '../equipment/scm/layout';
import type { PointM, RectM } from '../layout';
import { readSceneColor, sceneIsDark } from '../theme';

/** Clear of the tallest machine, the raw milk silos' 11.4 m. */
export const ROOF_M = 12.6;

/** An opening in a wall for a truck's dock: where its middle is along the wall, and its size. */
interface Opening {
  atM: number;
  widthM: number;
  heightM: number;
}
/** A wall from one corner to the next, the hall on its right hand. */
interface Wall {
  from: readonly [xM: number, zM: number];
  to: readonly [xM: number, zM: number];
  openings?: readonly Opening[];
}

/** The hall over the milk row, the pallet row and the yogurt wing, and the condensed milk row built on to its south. */
const [WEST_M, EAST_M, NORTH_M, SOUTH_M] = [-65, 41.4, -56.3, 19.95];
const [ROW_WEST_M, ROW_EAST_M, ROW_NORTH_M, ROW_SOUTH_M] = [-13, 32.35, 20.6, 38.6];
const WALLS: readonly Wall[] = [
  { from: [WEST_M, NORTH_M], to: [EAST_M, NORTH_M] },
  { from: [EAST_M, NORTH_M], to: [EAST_M, ROW_NORTH_M] },
  { from: [EAST_M, ROW_NORTH_M], to: [ROW_EAST_M, ROW_NORTH_M] },
  { from: [ROW_EAST_M, ROW_NORTH_M], to: [ROW_EAST_M, ROW_SOUTH_M], openings: [{ atM: DOCK.zM, widthM: DOCK.doorWidthM + 0.5, heightM: DOCK.doorHeightM + 0.4 }] },
  { from: [ROW_EAST_M, ROW_SOUTH_M], to: [ROW_WEST_M, ROW_SOUTH_M] },
  { from: [ROW_WEST_M, ROW_SOUTH_M], to: [ROW_WEST_M, SOUTH_M] },
  { from: [ROW_WEST_M, SOUTH_M], to: [WEST_M, SOUTH_M], openings: DOOR_X_M.map((atM) => ({ atM, widthM: 3.4, heightM: 3.6 })) },
  { from: [WEST_M, SOUTH_M], to: [WEST_M, NORTH_M] },
];
/** Everything the inspector can get to lies in here: the walk grid's bounds. */
export const BUILDING_BOUNDS: RectM = { xMinM: WEST_M - 0.6, xMaxM: EAST_M + 0.6, zMinM: NORTH_M - 0.6, zMaxM: ROW_SOUTH_M + 0.6 };

/** Columns in the two long aisles between the rows, and the beams over them. */
const COLUMN_ROWS_ZM = [-27.5, -1.6];
const COLUMN_XM = [-57, -44.5, -32, -19.5, -7, 5.5, 18, 30.5];
const COLUMN_M = 0.32;
/** Painted lanes for people along the aisles and between the halls: x or z of the middle, from where to where. */
const LANES: readonly { along: 'x' | 'z'; atM: number; fromM: number; toM: number }[] = [
  { along: 'x', atM: -29.6, fromM: -63.5, toM: 40 },
  { along: 'x', atM: -3.4, fromM: -63.5, toM: 40 },
  { along: 'z', atM: -36.5, fromM: -28.7, toM: -4.3 },
  { along: 'z', atM: -4.5, fromM: -28.7, toM: -4.3 },
  { along: 'z', atM: 12.5, fromM: -28.7, toM: -4.3 },
  { along: 'z', atM: 12.5, fromM: -2.5, toM: 20.4 },
  { along: 'z', atM: -12.5, fromM: -2.5, toM: 19.4 },
];
const LANE_M = 1.8;
/** People's doors in the walls, with a green sign over each: x, z and the wall they are in. */
const EXITS: readonly { wall: number; atM: number }[] = [
  { wall: 0, atM: -45 },
  { wall: 0, atM: -1.5 },
  { wall: 1, atM: -27.5 },
  { wall: 1, atM: -1.6 },
  { wall: 7, atM: -27.5 },
  { wall: 7, atM: -1.6 },
  { wall: 6, atM: -16 },
  { wall: 4, atM: 12 },
];

type Role = 'wall' | 'wallHigh' | 'joint' | 'kerb' | 'stripe' | 'window' | 'column' | 'guard' | 'beam' | 'roof' | 'lane' | 'door' | 'sign';

export interface Shell {
  readonly object: THREE.Object3D;
  /** What a walker and the camera cannot pass: the walls and the columns. */
  readonly solid: THREE.Object3D;
  /** Shows the beams, the roof and the lamps to a camera under them, and leaves them out for one over them. */
  seenFrom(cameraYM: number): void;
  applyTheme(): void;
  dispose(): void;
}

class Quads {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly indices: number[] = [];
  readonly runs: { role: Role; count: number }[] = [];

  /** Four corners, counter-clockwise as seen from the side that shows. */
  quad(role: Role, a: PointM, b: PointM, c: PointM, d: PointM): void {
    const first = this.positions.length / 3;
    this.positions.push(...a, ...b, ...c, ...d);
    const normal = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize();
    for (let i = 0; i < 4; i++) this.normals.push(normal.x, normal.y, normal.z);
    this.indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
    this.runs.push({ role, count: 4 });
  }

  /** A box by its corners; `sides` alone leaves out its top and bottom. */
  box(role: Role, [x0, y0, z0]: PointM, [x1, y1, z1]: PointM, sides = false): void {
    this.quad(role, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    this.quad(role, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    this.quad(role, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    this.quad(role, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    if (sides) return;
    this.quad(role, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    this.quad(role, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
  }

  geometry(): THREE.BufferGeometry {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(this.positions.length), 3));
    geometry.setIndex(this.indices);
    return geometry;
  }
}

/** Draws on a wall's inside: s runs along it from its start, y up, `offM` into the hall. */
function onWall({ from, to }: Wall): { lengthM: number; at(sM: number, yM: number, offM?: number): PointM } {
  const lengthM = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [dx, dz] = [(to[0] - from[0]) / lengthM, (to[1] - from[1]) / lengthM];
  // The hall lies to the right of the way from the start: south of a wall that runs east.
  return { lengthM, at: (sM, yM, offM = 0) => [from[0] + dx * sM - dz * offM, yM, from[1] + dz * sM + dx * offM] };
}

const KERB_M = 1.1;
const PANEL_M = 3.6;
const WINDOW_LOW_M = 8.4;
const WINDOW_HIGH_M = 10.4;

function walls(quads: Quads): void {
  WALLS.forEach((wall, index) => {
    const { lengthM, at } = onWall(wall);
    const alongX = wall.from[1] === wall.to[1];
    const startM = alongX ? wall.from[0] : wall.from[1];
    const sign = Math.sign((alongX ? wall.to[0] : wall.to[1]) - startM);
    const alongOf = (worldM: number): number => (worldM - startM) * sign;
    const panel = (role: Role, s0: number, s1: number, y0: number, y1: number, offM = 0): void => {
      // Seen from the hall, a wall that runs with the hall on its right goes from left to right.
      quads.quad(role, at(s0, y0, offM), at(s1, y0, offM), at(s1, y1, offM), at(s0, y1, offM));
    };
    const gaps = (wall.openings ?? []).map(({ atM, widthM, heightM }) => ({ s0: alongOf(atM) - widthM / 2, s1: alongOf(atM) + widthM / 2, heightM })).sort((a, b) => a.s0 - b.s0);
    const low = (s0: number, s1: number): void => {
      panel('kerb', s0, s1, 0, KERB_M);
      panel('stripe', s0, s1, KERB_M, KERB_M + 0.07);
      panel('wall', s0, s1, KERB_M + 0.07, 4.2);
    };
    let sM = 0;
    for (const gap of gaps) {
      low(sM, gap.s0);
      panel('wall', gap.s0, gap.s1, gap.heightM, 4.2);
      sM = gap.s1;
    }
    low(sM, lengthM);
    panel('wallHigh', 0, lengthM, 4.2, WINDOW_LOW_M);
    panel('wallHigh', 0, lengthM, WINDOW_HIGH_M, ROOF_M);
    panel('window', 0, lengthM, WINDOW_LOW_M, WINDOW_HIGH_M);
    const free = (s: number): boolean => gaps.every((gap) => s < gap.s0 - 0.1 || s > gap.s1 + 0.1);
    const panels = Math.round(lengthM / PANEL_M);
    for (let i = 0; i <= panels; i++) {
      const s = Math.min(lengthM - 0.03, Math.max(0.03, (i / panels) * lengthM));
      if (free(s)) panel('joint', s - 0.02, s + 0.02, KERB_M + 0.07, 4.2, 0.012);
      panel('joint', s - 0.02, s + 0.02, 4.2, WINDOW_LOW_M, 0.012);
      panel('beam', s - 0.05, s + 0.05, WINDOW_LOW_M, WINDOW_HIGH_M, 0.02);
      // Every other joint carries a column, which holds the roof.
      if (i % 2 === 0 && free(s)) {
        for (const [offFrom, offTo, half] of [[0, 0.26, 0.13]]) {
          panel('column', Math.max(0, s - half), Math.min(lengthM, s + half), 0, ROOF_M, offTo);
          quads.quad('column', at(Math.max(0, s - half), 0, offFrom), at(Math.max(0, s - half), 0, offTo), at(Math.max(0, s - half), ROOF_M, offTo), at(Math.max(0, s - half), ROOF_M, offFrom));
          quads.quad('column', at(Math.min(lengthM, s + half), 0, offTo), at(Math.min(lengthM, s + half), 0, offFrom), at(Math.min(lengthM, s + half), ROOF_M, offFrom), at(Math.min(lengthM, s + half), ROOF_M, offTo));
        }
      }
    }
    for (const exit of EXITS) {
      if (exit.wall !== index) continue;
      const s = alongOf(exit.atM);
      panel('beam', s - 0.62, s + 0.62, 0, 2.24, 0.02);
      panel('door', s - 0.52, s + 0.52, 0.02, 2.14, 0.035);
      panel('window', s - 0.2, s + 0.2, 1.3, 1.85, 0.045);
      panel('sign', s - 0.42, s + 0.42, 2.42, 2.76, 0.05);
      // The arrow and the figure on it, as two light marks.
      panel('wallHigh', s - 0.3, s - 0.04, 2.55, 2.62, 0.06);
      panel('wallHigh', s + 0.1, s + 0.2, 2.49, 2.69, 0.06);
    }
  });
}

/** Lower than this a camera is under the beams. */
const UNDER_M = ROOF_M - 1.2;

function columns(quads: Quads): void {
  const half = COLUMN_M / 2;
  for (const zM of COLUMN_ROWS_ZM) {
    for (const xM of COLUMN_XM) {
      quads.box('column', [xM - half, 0, zM - half], [xM + half, ROOF_M, zM + half], true);
      // Yellow and dark bands to forklift height.
      quads.box('guard', [xM - half - 0.03, 0.02, zM - half - 0.03], [xM + half + 0.03, 1.2, zM + half + 0.03]);
      for (const yM of [0.3, 0.75]) quads.box('kerb', [xM - half - 0.034, yM, zM - half - 0.034], [xM + half + 0.034, yM + 0.2, zM + half + 0.034], true);
    }
  }
}

function roofAndBeams(quads: Quads): void {
  for (const zM of COLUMN_ROWS_ZM) quads.box('beam', [WEST_M, ROOF_M - 1.0, zM - 0.14], [EAST_M, ROOF_M - 0.2, zM + 0.14]);
  for (const xM of COLUMN_XM) quads.box('beam', [xM - 0.12, ROOF_M - 0.9, NORTH_M], [xM + 0.12, ROOF_M - 0.2, xM > ROW_WEST_M && xM < ROW_EAST_M ? ROW_SOUTH_M : SOUTH_M]);
  // The roof over the hall and over the row built on to it, seen from below.
  const roof = (x0: number, x1: number, z0: number, z1: number): void => quads.quad('roof', [x0, ROOF_M, z0], [x1, ROOF_M, z0], [x1, ROOF_M, z1], [x0, ROOF_M, z1]);
  roof(WEST_M, EAST_M, NORTH_M, SOUTH_M);
  roof(ROW_WEST_M, ROW_EAST_M, SOUTH_M, ROW_SOUTH_M);
  roof(ROW_EAST_M, EAST_M, SOUTH_M, ROW_NORTH_M);
}

function lanes(quads: Quads): void {
  const yM = 0.052;
  const line = (x0: number, x1: number, z0: number, z1: number): void => quads.quad('lane', [x0, yM, z1], [x1, yM, z1], [x1, yM, z0], [x0, yM, z0]);
  for (const { along, atM, fromM, toM } of LANES) {
    for (const edge of [-1, 1]) {
      const sideM = atM + (edge * LANE_M) / 2;
      // Broken where another lane or a vehicle's way crosses it: 1.6 m of line, 0.8 m of gap.
      for (let sM = fromM; sM + 1.6 <= toM; sM += 2.4) {
        if (along === 'x') line(sM, sM + 1.6, sideM - 0.05, sideM + 0.05);
        else line(sideM - 0.05, sideM + 0.05, sM, sM + 1.6);
      }
    }
  }
}

/** Brighter than white: the screen's curve (light.ts) then shows it as white. */
const LAMP_SHINE = 2.5;
/** Lamp strips under the roof, in rows along the halls. */
function lampGeometry(): THREE.BufferGeometry {
  const quads = new Quads();
  const yM = ROOF_M - 1.35;
  const strip = (xM: number, zM: number): void => quads.box('sign', [xM - 1.5, yM, zM - 0.11], [xM + 1.5, yM + 0.08, zM + 0.11]);
  for (const zM of [-51, -44, -34.5, -22, -14, -7.5, 5, 12.5]) for (let xM = -58; xM <= 38; xM += 8) strip(xM, zM);
  for (const zM of [24.5, 31, 36]) for (let xM = -8; xM <= 30; xM += 7.6) strip(xM, zM);
  return quads.geometry();
}

export function createShell(): Shell {
  const object = new THREE.Group();
  object.name = 'building';
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  material.name = 'building';
  const part = (name: string, ...draw: readonly ((quads: Quads) => void)[]): { mesh: THREE.Mesh; runs: Quads['runs'] } => {
    const quads = new Quads();
    for (const each of draw) each(quads);
    const mesh = new THREE.Mesh(quads.geometry(), material);
    mesh.name = name;
    mesh.receiveShadow = true;
    mesh.raycast = () => {};
    return { mesh, runs: quads.runs };
  };
  const standing = part('building-shell', walls, columns, lanes);
  const over = part('building-roof', roofAndBeams);
  const lamps = new THREE.Mesh(lampGeometry(), new THREE.MeshBasicMaterial());
  lamps.name = 'building-lamps';
  lamps.raycast = () => {};
  object.add(standing.mesh, over.mesh, lamps);

  const mix = (a: string, b: string, share: number): THREE.Color => new THREE.Color(a).lerp(new THREE.Color(b), share);
  return {
    object,
    solid: standing.mesh,
    seenFrom(cameraYM) {
      const under = cameraYM < UNDER_M;
      over.mesh.visible = under;
      lamps.visible = under;
    },
    applyTheme() {
      const dark = sceneIsDark();
      const floor = readSceneColor('--floor');
      const steel = readSceneColor('--steel');
      const steelDark = readSceneColor('--steel-dark');
      const white = '#ffffff';
      const black = '#000000';
      const roles: Record<Role, THREE.Color> = {
        wall: dark ? mix(floor, steel, 0.34) : mix(floor, white, 0.55),
        wallHigh: dark ? mix(floor, steel, 0.25) : mix(floor, white, 0.42),
        joint: dark ? mix(floor, black, 0.25) : mix(floor, steelDark, 0.35),
        kerb: dark ? mix(steelDark, black, 0.45) : mix(steelDark, black, 0.1),
        stripe: new THREE.Color(readSceneColor('--accent')),
        window: dark ? mix(readSceneColor('--accent'), black, 0.72) : mix(readSceneColor('--scene-bg'), white, 0.7),
        column: dark ? mix(steelDark, floor, 0.35) : mix(steel, white, 0.2),
        guard: new THREE.Color(readSceneColor('--t60')),
        beam: dark ? mix(steelDark, floor, 0.1) : mix(steelDark, white, 0.15),
        roof: dark ? mix(floor, steel, 0.12) : mix(floor, white, 0.3),
        lane: dark ? mix(readSceneColor('--t60'), floor, 0.45) : mix(readSceneColor('--t60'), floor, 0.15),
        door: dark ? mix(steelDark, floor, 0.2) : mix(steelDark, white, 0.35),
        sign: new THREE.Color(readSceneColor('--ok')),
      };
      for (const { mesh, runs } of [standing, over]) {
        const colors = mesh.geometry.getAttribute('color') as THREE.BufferAttribute;
        let i = 0;
        for (const { role, count } of runs) {
          const { r, g, b } = roles[role];
          for (const end = i + count; i < end; i++) colors.setXYZ(i, r, g, b);
        }
        colors.needsUpdate = true;
      }
      lamps.material.color.set(dark ? '#e9f3ff' : '#ffffff').multiplyScalar(LAMP_SHINE);
    },
    dispose() {
      object.removeFromParent();
      standing.mesh.geometry.dispose();
      over.mesh.geometry.dispose();
      material.dispose();
      lamps.geometry.dispose();
      lamps.material.dispose();
    },
  };
}
