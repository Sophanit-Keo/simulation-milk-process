// The room that the plant's steel mirrors (phase 37, D53): a hall of plain boxes round a point at eye height, closed on all
// sides, with its light from above.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { buildMirrorRoom, ROOM_LIGHT } from '../../../src/scene/hall/mirrorRoom';

describe('the room that the steel mirrors', () => {
  const room = buildMirrorRoom();
  room.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  /** What stands in a direction from the eye: how bright it is, and how far off. */
  const seen = (x: number, y: number, z: number): { shine: number; distance: number } => {
    ray.set(new THREE.Vector3(), new THREE.Vector3(x, y, z).normalize());
    const hit = ray.intersectObjects(room.children)[0];
    if (!hit) return { shine: NaN, distance: NaN };
    const { r, g, b } = ((hit.object as THREE.Mesh).material as THREE.MeshBasicMaterial).color;
    return { shine: (r + g + b) / 3, distance: hit.distance };
  };

  it('is closed on all sides, and within what the picture of it reaches', () => {
    for (let up = -80; up <= 80; up += 20) {
      for (let round = 0; round < 360; round += 15) {
        const [upRad, roundRad] = [THREE.MathUtils.degToRad(up), THREE.MathUtils.degToRad(round)];
        const { distance } = seen(Math.cos(upRad) * Math.sin(roundRad), Math.sin(upRad), Math.cos(upRad) * Math.cos(roundRad));
        expect(distance, `${up}° up, ${round}° round`).toBeLessThan(100);
        expect(distance).toBeGreaterThan(1);
      }
    }
  });

  it('has its light from the lamps and the high windows, over darker walls and a floor', () => {
    const overhead = Array.from({ length: 60 }, (_, i) => seen(Math.sin(i), 2, Math.cos(i * 1.7)).shine);
    const lamps = Math.max(...overhead);
    const floor = seen(0.1, -1, 0.1).shine;
    expect(lamps).toBeGreaterThan(10);
    expect(floor).toBeLessThan(0.6);
    const brightest = Math.max(...Array.from({ length: 90 }, (_, i) => seen(Math.sin(i / 14), 0.33, Math.cos(i / 14)).shine));
    expect(brightest).toBeGreaterThan(3); // a window
  });

  it('gives a matte surface the light of the formula that stands in for it (light.ts)', () => {
    // What a surface that faces this way gets: from every direction, the more the straighter it comes.
    const lightOn = (facing: THREE.Vector3): number => {
      let sum = 0;
      let weights = 0;
      let nothing = 0; // where two walls meet a look may slip through
      const looks = 4_000;
      for (let i = 0; i < looks; i++) {
        const y = 1 - (2 * i + 1) / looks;
        const round = i * 2.399963;
        const [x, z] = [Math.sqrt(1 - y * y) * Math.cos(round), Math.sqrt(1 - y * y) * Math.sin(round)];
        const straight = x * facing.x + y * facing.y + z * facing.z;
        if (straight <= 0) continue;
        const { shine } = seen(x, y, z);
        if (Number.isNaN(shine)) {
          nothing += 1;
          continue;
        }
        sum += straight * shine;
        weights += straight;
      }
      expect(nothing / looks, 'the room is closed').toBeLessThan(0.0005);
      return sum / weights;
    };
    const mean = (rgb: readonly number[]): number => rgb.reduce((sum, each) => sum + each, 0) / 3;
    for (const [x, y, z] of [[0, 1, 0], [1, 0, 0], [0, 0, 1], [0.7, 0.7, 0], [0, -0.7, 0.7], [0, -1, 0]]) {
      const facing = new THREE.Vector3(x, y, z).normalize();
      const formula = mean(ROOM_LIGHT.even) + facing.y * mean(ROOM_LIGHT.up) + facing.y ** 2 * mean(ROOM_LIGHT.round);
      const real = lightOn(facing);
      expect(Math.abs(formula - real) / real, `facing ${[x, y, z].join(' ')}: ${real.toFixed(2)}, by the formula ${formula.toFixed(2)}`).toBeLessThan(0.15);
    }
  });
});
