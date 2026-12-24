// Reads the plant's meshes into the walk grid (phase 33, D40), so the inspector walks round what the 3D view shows: no
// second table of footprints to keep in step with the machines. Triangles are sampled more closely than a cell is wide.
// What moves (the vehicles, and whatever is drawn as instances: packs, pallets, cups, cans, cranes) is read again twice a
// second as boxes, which costs a few milliseconds. Instances that never move, belts and racks, are read once with the rest
// (equipment/still.ts): taken for something that moves, a belt would seem to leave a way through where there never is one.
import * as THREE from 'three';
import type { Equipment } from '../equipment';
import { SCM_CANS_ID } from '../equipment/scmLine';
import { instanceHalfWidth } from '../equipment/scm/movers';
import { neverMoves } from '../equipment/still';
import { FLOOR_M, GRID_TOP_M, MAX_OWNERS, NO_OWNER, type Layer, type WalkGrid } from './walkGrid';

/** Triangles are sampled at least this often: closer than a cell, so a wall has no holes. */
const SAMPLE_M = 0.15;
/**
 * A machine with no cell of its own this near its label is a tag on boxes that another module draws
 * (yogurt/cupRoomTags.ts), or stands over the walkers' heads, as the divert valve does: the cells by its label are its own.
 */
const OWN_CELL_WITHIN_M = 6;
const TAG_REACH_M = 0.5;

/**
 * The streams of cups, pallets and cans, which are drawn all along a line: they stop a walker, but nobody walks up to
 * "the cups", so their cells belong to no machine.
 */
export const STREAM_IDS: readonly string[] = ['p8-cups', 'yogurt-pallets', SCM_CANS_ID];

/** A forklift or a truck: it is read as something that moves, and nobody inspects it. */
export const drives = (item: Equipment): boolean => item.labelAnchorNowM !== undefined || item.id === 'truck';

export interface PlantCells {
  /** The machine with a number, for WalkGrid.ownersNear; undefined for NO_OWNER. */
  machineOf(owner: number): Equipment | undefined;
  /** Reads what stands still: when a walk begins, and again once more models have loaded. */
  readStill(): void;
  /** Reads what moves. */
  readMoving(): void;
}

/** `fixtures`: what else stands in the way, the pipes and the building. */
export function createPlantCells(grid: WalkGrid, equipment: readonly Equipment[], fixtures: readonly THREE.Object3D[]): PlantCells {
  if (equipment.length >= MAX_OWNERS) throw new Error(`plantCells: ${equipment.length} machines, and a cell's owner is a byte`);
  const ownerOf = (item: Equipment, i: number): number => (STREAM_IDS.includes(item.id) ? NO_OWNER : i + 1);

  /** The meshes of one object that show, or that a click finds though another mesh draws them (scm/hall.ts). */
  const eachMesh = (object: THREE.Object3D, visit: (mesh: THREE.Mesh) => void): void => {
    if (!object.visible) return;
    if (object instanceof THREE.Mesh) visit(object);
    for (const child of object.children) eachMesh(child, visit);
  };

  return {
    machineOf: (owner) => (owner === NO_OWNER ? undefined : equipment[owner - 1]),
    readStill() {
      grid.clear('still');
      for (const fixture of fixtures) {
        fixture.updateWorldMatrix(true, true);
        eachMesh(fixture, (mesh) => markTriangles(grid, mesh, NO_OWNER));
      }
      equipment.forEach((item, i) => {
        if (drives(item)) return;
        item.object.updateWorldMatrix(true, true);
        const owner = ownerOf(item, i);
        eachMesh(item.object, (mesh) => {
          if (!(mesh instanceof THREE.InstancedMesh)) markTriangles(grid, mesh, owner);
          else if (neverMoves(mesh)) markInstances(grid, 'still', mesh, owner);
        });
      });
      equipment.forEach((item, i) => {
        const owner = ownerOf(item, i);
        if (owner === NO_OWNER || drives(item)) return;
        const [xM, , zM] = item.labelAnchorM;
        let found = false;
        grid.ownersNear(xM, zM, OWN_CELL_WITHIN_M, (near) => {
          if (near === owner) found = true;
        });
        for (let dxM = -TAG_REACH_M; !found && dxM <= TAG_REACH_M; dxM += SAMPLE_M) {
          for (let dzM = -TAG_REACH_M; dzM <= TAG_REACH_M; dzM += SAMPLE_M) grid.own(xM + dxM, zM + dzM, owner);
        }
      });
    },
    readMoving() {
      grid.clear('moving');
      equipment.forEach((item, i) => {
        const owner = ownerOf(item, i);
        const vehicle = drives(item);
        // The frame's own render brings the matrices up to date; a vehicle hidden until now has none yet.
        if (vehicle) item.object.updateWorldMatrix(true, true);
        eachMesh(item.object, (mesh) => {
          if (mesh instanceof THREE.InstancedMesh) {
            if (!neverMoves(mesh)) markInstances(grid, 'moving', mesh, owner);
          } else if (vehicle) markPosed(grid, 'moving', boundsOf(mesh), 1, mesh.matrixWorld, owner);
        });
      });
    },
  };
}

function boundsOf(mesh: THREE.Mesh): THREE.Box3 {
  const { geometry } = mesh;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  return geometry.boundingBox as THREE.Box3;
}

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _matrix = new THREE.Matrix4();

/** Marks the still cells a mesh's triangles pass through. */
function markTriangles(grid: WalkGrid, mesh: THREE.Mesh, owner: number): void {
  const { index, drawRange } = mesh.geometry;
  const position = mesh.geometry.getAttribute('position');
  const end = Math.min(index ? index.count : position.count, drawRange.start + drawRange.count);
  for (let i = drawRange.start; i + 2 < end; i += 3) {
    _a.fromBufferAttribute(position, index ? index.getX(i) : i).applyMatrix4(mesh.matrixWorld);
    _b.fromBufferAttribute(position, index ? index.getX(i + 1) : i + 1).applyMatrix4(mesh.matrixWorld);
    _c.fromBufferAttribute(position, index ? index.getX(i + 2) : i + 2).applyMatrix4(mesh.matrixWorld);
    if (Math.max(_a.y, _b.y, _c.y) < FLOOR_M || Math.min(_a.y, _b.y, _c.y) > GRID_TOP_M) continue;
    // Rows from the corner that faces the shortest side, so a pipe's long thin triangles take few points.
    const ab = _a.distanceToSquared(_b);
    const bc = _b.distanceToSquared(_c);
    const ca = _c.distanceToSquared(_a);
    if (ab <= bc && ab <= ca) markRows(grid, _c, _a, _b, owner);
    else if (bc <= ca) markRows(grid, _a, _b, _c, owner);
    else markRows(grid, _b, _c, _a, owner);
  }
}

function markRows(grid: WalkGrid, tip: THREE.Vector3, p: THREE.Vector3, q: THREE.Vector3, owner: number): void {
  const rows = Math.max(1, Math.ceil(Math.max(tip.distanceTo(p), tip.distanceTo(q)) / SAMPLE_M));
  const baseM = p.distanceTo(q);
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const points = Math.ceil((baseM * t) / SAMPLE_M);
    for (let k = 0; k <= points; k++) {
      const u = points === 0 ? 0 : (t * k) / points;
      grid.markPoint(
        'still',
        tip.x + t * (p.x - tip.x) + u * (q.x - p.x),
        tip.y + t * (p.y - tip.y) + u * (q.y - p.y),
        tip.z + t * (p.z - tip.z) + u * (q.z - p.z),
        owner,
      );
    }
  }
}

function markInstances(grid: WalkGrid, layer: Layer, mesh: THREE.InstancedMesh, owner: number): void {
  const bounds = boundsOf(mesh);
  // The curtains of the rapid doors (yogurt/dispatchBoxes.ts) are up by the time anybody gets to them.
  const opens = mesh.userData.opensForWalkers as ReadonlySet<number> | undefined;
  for (let i = 0; i < mesh.count; i++) {
    if (opens?.has(i)) continue;
    mesh.getMatrixAt(i, _matrix);
    _matrix.premultiply(mesh.matrixWorld);
    markPosed(grid, layer, bounds, instanceHalfWidth(mesh, i), _matrix, owner);
  }
}

/** Marks a box put somewhere by `matrix`, `widthShare` of it from its middle out along x and z; standing upright, turned or not. */
function markPosed(grid: WalkGrid, layer: Layer, box: THREE.Box3, widthShare: number, matrix: THREE.Matrix4, owner: number): void {
  const e = matrix.elements;
  const halfX = ((box.max.x - box.min.x) / 2) * widthShare;
  const halfY = (box.max.y - box.min.y) / 2;
  const halfZ = ((box.max.z - box.min.z) / 2) * widthShare;
  _a.set((box.min.x + box.max.x) / 2, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2).applyMatrix4(matrix);
  const spanYM = Math.abs(e[1]) * halfX + Math.abs(e[5]) * halfY + Math.abs(e[9]) * halfZ;
  const spanXM = Math.abs(e[0]) * halfX + Math.abs(e[4]) * halfY + Math.abs(e[8]) * halfZ;
  const spanZM = Math.abs(e[2]) * halfX + Math.abs(e[6]) * halfY + Math.abs(e[10]) * halfZ;
  // An instance not in use is drawn with no size.
  if (spanXM + spanZM < 1e-4 || _a.y + spanYM < FLOOR_M) return;
  const turned = Math.min(Math.abs(e[0]), Math.abs(e[2])) * halfX > SAMPLE_M / 2 || Math.min(Math.abs(e[8]), Math.abs(e[10])) * halfZ > SAMPLE_M / 2;
  if (!turned) {
    grid.markBox(layer, _a.x - spanXM, _a.x + spanXM, _a.y - spanYM, _a.y + spanYM, _a.z - spanZM, _a.z + spanZM, owner);
    return;
  }
  const alongX = Math.max(1, Math.ceil((2 * halfX * Math.hypot(e[0], e[2])) / SAMPLE_M));
  const alongZ = Math.max(1, Math.ceil((2 * halfZ * Math.hypot(e[8], e[10])) / SAMPLE_M));
  for (let i = 0; i <= alongX; i++) {
    const u = halfX * ((2 * i) / alongX - 1);
    for (let k = 0; k <= alongZ; k++) {
      const w = halfZ * ((2 * k) / alongZ - 1);
      const xM = _a.x + e[0] * u + e[8] * w;
      const zM = _a.z + e[2] * u + e[10] * w;
      grid.markBox(layer, xM, xM, _a.y - spanYM, _a.y + spanYM, zM, zM, owner);
    }
  }
}
