import * as THREE from 'three';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SCM_STAGE_IDS, type ScmStageId, type Snapshot } from '../../src/contracts';
import type { Equipment, EquipmentContext, MaterialName } from '../../src/scene/equipment';
import * as at from '../../src/scene/equipment/scm/layout';
import { moverGeometry } from '../../src/scene/equipment/scm/movers';
import { SCM_CANS_ID, scmLine } from '../../src/scene/equipment/scmLine';
import { STAGE_VIEWS, ZONES, type RectM } from '../../src/scene/layout';
import { SCM_RUNS } from '../../src/scene/scmPipes';
import { createMockSim } from '../../src/sim/mock';
import { plantConfig } from '../helpers/plantConfig';
import { stubTheme } from './browserStubs';

// The condensed milk line's machines (phase 32, plan 13): each stands in its stage's zone and clear of the others, a click
// finds it although the whole hall is one mesh, and its labels and gauges follow the snapshot. What moves is in
// scmMotion.test.ts.

afterEach(() => vi.unstubAllGlobals());

function makeContext(): EquipmentContext {
  const names: MaterialName[] = ['steel', 'steelDark', 'milk', 'glass', 'rubber', 'concrete', 'wood', 'carton', 'rack', 'paint', 'gauge'];
  return {
    materials: Object.fromEntries(names.map((name) => [name, new THREE.MeshStandardMaterial()])) as unknown as Record<MaterialName, THREE.Material>,
    loadModel: () => Promise.reject(new Error('no models in unit tests')),
  };
}

const boxOf = (item: Equipment): THREE.Box3 => new THREE.Box3().setFromObject(item.object);
const inside = (box: THREE.Box3, rect: RectM, marginM = 1e-4): boolean =>
  box.min.x >= rect.xMinM - marginM && box.max.x <= rect.xMaxM + marginM && box.min.z >= rect.zMinM - marginM && box.max.z <= rect.zMaxM + marginM;
/** The machine a hit belongs to, as picking.ts finds it. */
const ownerOf = (object: THREE.Object3D): string | undefined => {
  let node: THREE.Object3D | null = object;
  while (node && node.userData.equipmentId === undefined) node = node.parent;
  return node?.userData.equipmentId as string | undefined;
};

/** Plan 13's machines, by stage. */
const EXPECTED: Readonly<Record<ScmStageId, readonly string[]>> = {
  17: ['scm-milk-silo', 'scm-separator', 'scm-milk-tank', 'scm-sugar-silo', 'scm-syrup-tank'],
  18: ['scm-forewarmer', 'scm-evaporator', 'scm-density-meter'],
  19: ['scm-flash-cooler', 'scm-seed-doser'],
  20: ['scm-tank-1', 'scm-tank-2', 'scm-tank-3', 'scm-tank-4'],
  21: [
    'scm-depalletizer', 'scm-can-sterilizer', 'scm-can-conveyors', 'scm-filler', 'scm-seamer', 'scm-checkweigher', 'scm-reject-bin', 'scm-labeller',
    'scm-seam-bench', 'scm-lid-supply', SCM_CANS_ID,
  ],
  22: ['scm-tray-packer', 'scm-palletizer', 'scm-pallet-conveyor', 'scm-can-rack', 'scm-release-bench', 'scm-dock'],
};

describe('the condensed milk hall', () => {
  stubTheme();
  const everything = scmLine(makeContext());
  const machines = everything.filter((item) => item.id !== SCM_CANS_ID);
  const machine = (id: string): Equipment => {
    const item = everything.find((candidate) => candidate.id === id);
    if (!item) expect.fail(`no ${id}`);
    return item;
  };

  it('has every machine of plan 13, each tagged with its stage', () => {
    for (const stage of SCM_STAGE_IDS) expect(everything.filter((item) => item.stage === stage).map((item) => item.id), `stage ${stage}`).toEqual(EXPECTED[stage]);
    for (const item of everything) expect(item.object.userData, item.id).toMatchObject({ equipmentId: item.id, stage: item.stage });
    expect(machine('scm-filler').label).toBe('Elmar piston filler');
    expect(machine('scm-seamer').label).toBe('Angelus seamer');
  });

  it('stands every machine inside the zone of its stage, but for the belt into the tray packer and the dock\'s leveller', () => {
    for (const item of machines) {
      const zone = ZONES.find((candidate) => candidate.stages.includes(item.stage));
      if (!zone) expect.fail(`${item.id}: no zone has stage ${item.stage}`);
      let rect = zone.rect;
      if (item.id === 'scm-can-conveyors') rect = { ...rect, xMaxM: at.BELT_END_X_M };
      if (item.id === 'scm-dock') rect = { ...rect, xMaxM: at.TRUCK_TAIL_X_M + 0.1 };
      const box = boxOf(item);
      expect(inside(box, rect), `${item.id} in ${zone.id}: ${JSON.stringify(box)}`).toBe(true);
      expect(box.min.y, `${item.id} on the floor`).toBeGreaterThan(-0.01);
      const [fx, , fz] = STAGE_VIEWS[item.stage].focusM;
      expect(fx >= zone.rect.xMinM && fx <= zone.rect.xMaxM && fz >= zone.rect.zMinM && fz <= zone.rect.zMaxM, `stage ${item.stage} focus`).toBe(true);
    }
  });

  it('keeps every machine clear of every other but the belts, which run through the ones on the canning line', () => {
    const boxes = machines.filter((item) => item.id !== 'scm-can-conveyors').map((item) => ({ id: item.id, box: boxOf(item).expandByScalar(-0.02) }));
    const crossing = boxes.flatMap((a, i) => boxes.slice(i + 1).flatMap((b) => (a.box.intersectsBox(b.box) ? [`${a.id} and ${b.id}`] : [])));
    // The crane's rails run on between the pallet conveyor's two roller beds, half a metre and more from either.
    expect(crossing).toEqual(['scm-pallet-conveyor and scm-can-rack']);
    const partsNear = (id: string, fromZM: number): number[] => {
      const { geometry } = machine(id).object.children[0] as THREE.Mesh;
      const { start, count } = geometry.drawRange;
      const position = geometry.getAttribute('position');
      const index = geometry.index;
      if (!index) expect.fail(`${id} has no index`);
      return Array.from({ length: count }, (_, i) => index.getX(start + i)).flatMap((v) => (position.getZ(v) > fromZM ? [Math.abs(position.getX(v) - at.RACK.aisleXM)] : []));
    };
    expect(Math.max(...partsNear('scm-can-rack', at.RACK.zMaxM + 0.01))).toBeLessThan(0.1);
    expect(Math.min(...partsNear('scm-pallet-conveyor', at.RACK.zMaxM + 0.01))).toBeGreaterThan(0.6);
  });

  it('draws the whole line in two meshes, one of them with a shadow, however many machines it has', () => {
    const drawn: THREE.Mesh[] = [];
    let hidden = 0;
    for (const item of everything) {
      item.object.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        if ((node.material as THREE.Material).visible) drawn.push(node);
        else hidden += 1;
      });
    }
    expect(drawn.map((mesh) => [mesh.name, mesh.castShadow])).toEqual([['scm-hall', true], ['scm-movers', false]]);
    // Each machine has one invisible mesh, its own stretch of the hall, for clicks.
    expect(hidden).toBe(machines.length);
  });

  it('gives a click on any machine that machine, and never a can', () => {
    const scene = new THREE.Scene();
    for (const item of everything) scene.add(item.object);
    const snapshot = createMockSim(plantConfig).snapshot();
    for (const item of everything) item.update(snapshot, 0.016);
    scene.updateMatrixWorld(true);
    const raycaster = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const found = new Set<string>();
    for (const item of machines) {
      const box = boxOf(item);
      for (let i = 0; i < 100; i++) {
        const from = new THREE.Vector3(THREE.MathUtils.lerp(box.min.x, box.max.x, ((i % 10) + 0.5) / 10), 20, THREE.MathUtils.lerp(box.min.z, box.max.z, (Math.floor(i / 10) + 0.5) / 10));
        raycaster.set(from, down);
        const [hit] = raycaster.intersectObject(scene, true);
        if (hit) found.add(ownerOf(hit.object) ?? 'nothing');
      }
      expect([...found], item.id).toContain(item.id);
    }
    expect([...found].filter((id) => !machines.some((item) => item.id === id))).toEqual([]);
    for (const item of everything) scene.remove(item.object);
  });

  it('faces every triangle outward, in the hall\'s mesh and in the shape its moving parts share', () => {
    const facesOut = (geometry: THREE.BufferGeometry, name: string, normalName = 'normal', place: (v: number, out: THREE.Vector3) => void = (v, out) => out.fromBufferAttribute(geometry.getAttribute('position'), v)): void => {
      const normals = geometry.getAttribute(normalName);
      const index = geometry.index;
      if (!index) expect.fail(`${name} has no index`);
      const [a, b, c, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
      let wrong = 0;
      for (let i = 0; i < index.count; i += 3) {
        place(index.getX(i), a);
        place(index.getX(i + 1), b);
        place(index.getX(i + 2), c);
        const face = b.clone().sub(a).cross(c.clone().sub(a));
        if (face.lengthSq() < 1e-16) continue; // a sliver: a cone's tip, or two of a box's corners that fall together
        n.set(0, 0, 0);
        for (let v = 0; v < 3; v++) {
          const at = index.getX(i + v);
          n.x += normals.getX(at);
          n.y += normals.getY(at);
          n.z += normals.getZ(at);
        }
        if (face.dot(n) <= 0) wrong += 1;
      }
      expect(wrong, `${name}: triangles that face in`).toBe(0);
    };
    const hall = machine(SCM_CANS_ID).object.children[0] as THREE.Mesh;
    facesOut(hall.geometry, 'the hall');
    const mover = moverGeometry();
    facesOut(mover, 'a cylinder');
    // As the shader makes a box of it: the corners on a square, the normals across its faces.
    const position = mover.getAttribute('position');
    const normal = mover.getAttribute('normal');
    const squarePosition = mover.getAttribute('squarePosition');
    const squareNormal = mover.getAttribute('squareNormal');
    const boxNormals = new Float32Array(position.count * 3);
    for (let v = 0; v < position.count; v++) boxNormals.set([squareNormal.getX(v), normal.getY(v), squareNormal.getY(v)], v * 3);
    mover.setAttribute('boxNormal', new THREE.BufferAttribute(boxNormals, 3));
    facesOut(mover, 'a box', 'boxNormal', (v, out) => out.set(squarePosition.getX(v), position.getY(v), squarePosition.getY(v)));
    mover.dispose();
  });

  it('writes the labels and fills the gauges from the snapshot', () => {
    const snapshot: Snapshot = createMockSim(plantConfig).snapshot();
    const { scm } = snapshot;
    for (const item of everything) item.update(snapshot, 0.016);
    const label = (id: string): string => machine(id).labelText(snapshot);
    expect(label('scm-separator')).toBe('3.51 % fat');
    expect(label('scm-syrup-tank')).toBe('65 % · 85 °C');
    expect(label('scm-forewarmer')).toBe('115 °C · 90 s');
    expect(label('scm-evaporator')).toMatch(/^7\d\.\d % solids$/);
    expect(label('scm-density-meter')).toMatch(/^6\d\.\d % sugar in water$/);
    expect(label('scm-flash-cooler')).toBe('30 °C');
    expect(label('scm-filler')).toBe('12,600 cans/h');
    expect(label('scm-seamer')).toBe('35 rpm');
    expect(label('scm-seam-bench')).toMatch(/^\d\d % overlap$/);
    expect(label('scm-labeller')).toBe(scm.canning.currentBatch?.code ?? '');
    expect(label('scm-dock')).toMatch(/truck|pallets/);
    for (const item of everything) expect(item.labelText(snapshot), item.id).not.toMatch(/NaN|undefined|Infinity/);
    expect(machine('scm-milk-silo').debugState?.().fillFrac).toBeCloseTo(scm.milk.silo.levelL / scm.milk.silo.capacityL, 9);
    expect(machine('scm-sugar-silo').debugState?.().fillFrac).toBeCloseTo(scm.sugar.silo.levelKg / scm.sugar.silo.capacityKg, 9);
    for (const [i, tank] of scm.tanks.entries()) {
      const item = machine(`scm-tank-${i + 1}`);
      expect(item.debugState?.().fillFrac, item.id).toBeCloseTo(tank.levelKg / tank.capacityKg, 9);
      // Only the crystallizing tanks have a ring: how far the lactose has crystallized.
      if (tank.levelKg > 0) expect(item.labelRing?.(snapshot), item.id).toBeCloseTo(tank.crystallizedPct / 100, 9);
      else expect(item.labelRing?.(snapshot), item.id).toBeNull();
    }
    expect(everything.filter((item) => item.labelRing).map((item) => item.id)).toEqual(EXPECTED[20]);
  });

  it('stands still, its labels blank, on a snapshot from before the line', () => {
    const older: Snapshot = { ...createMockSim(plantConfig).snapshot() };
    delete (older as Partial<Snapshot>).scm;
    for (const item of everything) {
      expect(() => item.update(older, 0.016), item.id).not.toThrow();
      expect(item.labelText(older), item.id).toBe('');
    }
  });
});

describe('the condensed milk line\'s pipes', () => {
  stubTheme();

  it('run inside the process hall, but for the one over to the Elmar\'s bowl', () => {
    const hall = ZONES.find((zone) => zone.id === 'scmProcess')?.rect;
    if (!hall) expect.fail('no process hall');
    for (const run of SCM_RUNS) {
      for (const { vertices } of run.paths) {
        const last = vertices[vertices.length - 1];
        const toFiller = last[0] === at.FILLER.xM && last[2] === at.FILLER.zM;
        for (const [xM, yM, zM] of vertices) {
          expect(xM >= hall.xMinM && xM <= (toFiller ? at.FILLER.xM : hall.xMaxM) && zM >= hall.zMinM && zM <= hall.zMaxM, `${run.id} at ${xM}, ${zM}`).toBe(true);
          expect(yM > 0.1 && yM < 9, `${run.id} at height ${yM}`).toBe(true);
        }
      }
    }
  });

  it('keep clear of every machine but where they meet a port', () => {
    // As for the yogurt wing's: a ray along each segment's centre line against the machines' own triangles.
    const items = scmLine(makeContext()).filter((item) => item.id !== SCM_CANS_ID);
    const scene = new THREE.Scene();
    for (const item of items) scene.add(item.object);
    scene.updateMatrixWorld(true);
    const PORT_M = 0.35;
    const raycaster = new THREE.Raycaster();
    const met: string[] = [];
    for (const run of SCM_RUNS) {
      for (const { vertices } of run.paths) {
        const points = vertices.map(([xM, yM, zM]) => new THREE.Vector3(xM, yM, zM));
        const lengthM = points.slice(1).reduce((sum, v, i) => sum + v.distanceTo(points[i]), 0);
        let walkedM = 0;
        for (let i = 1; i < points.length; i++) {
          const segmentM = points[i - 1].distanceTo(points[i]);
          raycaster.set(points[i - 1], points[i].clone().sub(points[i - 1]).normalize());
          raycaster.far = segmentM;
          for (const hit of raycaster.intersectObject(scene, true)) {
            const alongM = walkedM + hit.distance;
            if (alongM < PORT_M || alongM > lengthM - PORT_M) continue;
            met.push(`${run.id} meets ${String(ownerOf(hit.object))} at ${hit.point.toArray().map((n) => n.toFixed(2)).join(', ')}, ${alongM.toFixed(2)} of ${lengthM.toFixed(2)} m along`);
          }
          walkedM += segmentM;
        }
      }
    }
    expect(met).toEqual([]);
  });
});
