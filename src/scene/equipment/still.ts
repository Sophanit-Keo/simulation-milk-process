// Copies that never move (phase 33): belts, rack frames, the heat exchanger's plates. Whatever else is drawn as copies comes
// and goes: packs, pallets, cups, cans, cranes.
import type { InstancedMesh } from 'three';

/** Says that these copies stay where they were placed: on the QA walk they stand in the way for good, as a wall does (walk/plantCells.ts). */
export function standsStill(mesh: InstancedMesh): InstancedMesh {
  mesh.userData.standsStill = true;
  return mesh;
}

export const neverMoves = (mesh: InstancedMesh): boolean => mesh.userData.standsStill === true;
