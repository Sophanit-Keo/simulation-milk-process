// What the plant's steel mirrors (phase 37, D53). Stainless steel has hardly a colour of its own: it shows the room it stands
// in, and in an empty scene it is a grey plastic. So a hall of plain boxes is drawn once into a small picture of all sides,
// and every material of the 3D view takes its reflections and its soft light from that: long lamps under the roof, windows
// high in the walls, and some dark bulks at eye level, as machines stand round. It is made here, so the app loads no file.
import * as THREE from 'three';

/** The room, seen from a point at a person's eye height in the middle of it. */
const [LONG_M, WIDE_M, HIGH_M, EYE_M] = [60, 40, 11, 1.6];
/** How brightly each part shines; over 1 it gives light. */
const FLOOR = [0.42, 0.44, 0.46] as const;
const ROOF = [0.3, 0.32, 0.34] as const;
const WALL = [0.7, 0.73, 0.76] as const;
const EAVES = [0.5, 0.5, 0.5] as const;
const WINDOW = [3.2, 3.5, 3.9] as const;
const LAMP = [16, 16, 15.5] as const;
const BULK = [0.2, 0.22, 0.25] as const;
const BULKS_M: readonly (readonly [xM: number, zM: number, highM: number])[] = [[-14, -9, 5], [-7, -12, 3], [6, -11, 6], [15, -8, 4], [-12, 10, 4], [4, 12, 5], [14, 11, 3]];

type Rgb = readonly [r: number, g: number, b: number];

/**
 * The room's light as a matte surface gets it, by how far up it faces (y: −1 down, 1 up): even + up·y + round·y². It was fitted
 * to the room below as three.js blurs it, to within 5%, so that only what shines has to look the room itself up (light.ts):
 * a floor, a wall or a carton would cost four looks at a picture for every pixel, and show the same.
 */
export const ROOM_LIGHT = { even: [0.748, 0.782, 0.815], up: [0.276, 0.28, 0.277], round: [-0.04, -0.049, -0.065] } as const satisfies Record<string, Rgb>;

/** The room's parts as one mesh a colour; the camera stands at the origin. */
export function buildMirrorRoom(): THREE.Scene {
  const room = new THREE.Scene();
  const box = (rgb: Rgb, [xM, yM, zM]: readonly [number, number, number], [wM, hM, dM]: readonly [number, number, number]): void => {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(...rgb), side: THREE.DoubleSide, toneMapped: false });
    const part = new THREE.Mesh(new THREE.BoxGeometry(wM, hM, dM), material);
    part.position.set(xM, yM - EYE_M, zM);
    room.add(part);
  };
  box(FLOOR, [0, 0, 0], [LONG_M, 0.1, WIDE_M]);
  box(ROOF, [0, HIGH_M, 0], [LONG_M, 0.1, WIDE_M]);
  for (const side of [-1, 1]) {
    for (const [rgb, yM, hM] of [[WALL, 3.3, 6.6], [WINDOW, 7.8, 2.4], [EAVES, 10, 2]] as const) {
      box(rgb, [0, yM, (side * WIDE_M) / 2], [LONG_M, hM, 0.1]);
      box(rgb, [(side * LONG_M) / 2, yM, 0], [0.1, hM, WIDE_M]);
    }
  }
  for (let zM = -15; zM <= 15; zM += 7.5) for (let xM = -24; xM <= 24; xM += 8) box(LAMP, [xM, HIGH_M - 1.4, zM], [4.4, 0.1, 0.5]);
  for (const [xM, zM, highM] of BULKS_M) box(BULK, [xM, highM / 2, zM], [3, highM, 2]);
  return room;
}

/** Draws the room once, blurred for every roughness a material may have. Whoever asks for it frees it (`dispose`). */
export function drawMirrorRoom(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const room = buildMirrorRoom();
  const maker = new THREE.PMREMGenerator(renderer);
  const drawn = maker.fromScene(room, 0.01, 0.1, 100);
  maker.dispose();
  room.traverse((part) => {
    if (!(part instanceof THREE.Mesh)) return;
    part.geometry.dispose();
    (part.material as THREE.Material).dispose();
  });
  return drawn;
}
