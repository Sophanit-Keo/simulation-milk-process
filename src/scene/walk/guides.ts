// What shows the inspector the way (phase 33, D40): arrows on the floor along the route to the next check, a light over the
// machine it leads to, and a ring where the viewer clicked on the floor. Three draw calls at the most, all in the accent.
import * as THREE from 'three';
import { readSceneColor } from '../theme';
import type { PointXZ } from './walkGrid';

const ARROW_EVERY_M = 1.15;
/** The way's first stretch: enough to see where it turns, and no more on the floor than that. */
const ARROWS = 42;
const ARROW_SPEED_MPS = 0.9;
const ON_FLOOR_M = 0.062;
const BEAM_M = 5.2;
/** The light marks the place from afar; near by it would only stand in the view, so it goes out between these two. */
const BEAM_OUT_M = 2.5;
const BEAM_FULL_M = 7;

export interface Guides {
  readonly object: THREE.Object3D;
  /** The way to go, from the inspector's feet on, or null for none. */
  showRoute(from: Readonly<PointXZ>, route: readonly PointXZ[] | null, fromIndex?: number): void;
  /** Lights up the place to stand at, or nothing. */
  showGoal(at: Readonly<PointXZ> | null): void;
  /** Rings the point the viewer sent the inspector to; it goes when they are there. */
  showPoint(at: Readonly<PointXZ> | null): void;
  /** `from`: where the inspector stands. `still`: no motion (prefers-reduced-motion). */
  update(dtS: number, from: Readonly<PointXZ>, still: boolean): void;
  applyTheme(): void;
  dispose(): void;
}

export function createGuides(): Guides {
  const object = new THREE.Group();
  object.name = 'walk-guides';

  // A chevron pointing along −z, flat on the floor.
  const chevron = new THREE.BufferGeometry();
  chevron.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.17, 0.2, 0, 0.05, 0.2, 0, 0.17, 0, 0, -0.05, -0.2, 0, 0.17, -0.2, 0, 0.05], 3));
  chevron.setIndex([0, 3, 1, 1, 3, 2, 0, 5, 3, 5, 4, 3]);
  const arrowMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  const arrows = new THREE.InstancedMesh(chevron, arrowMaterial, ARROWS);
  arrows.name = 'walk-arrows';
  arrows.count = 0;
  arrows.frustumCulled = false;
  arrows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  // A ring on the floor, and over the goal a shaft of light that thins out upward.
  const ringMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false });
  const ringGeometry = new THREE.RingGeometry(0.34, 0.42, 40).rotateX(-Math.PI / 2);
  const goalRing = new THREE.Mesh(ringGeometry, ringMaterial);
  goalRing.name = 'walk-goal';
  const pointRing = new THREE.Mesh(ringGeometry, ringMaterial);
  pointRing.name = 'walk-point';
  pointRing.scale.setScalar(0.62);
  const beamGeometry = new THREE.CylinderGeometry(0.36, 0.36, BEAM_M, 24, 1, true).translate(0, BEAM_M / 2, 0);
  const shade = new Float32Array(beamGeometry.getAttribute('position').count * 4);
  const beamMaterial = new THREE.MeshBasicMaterial({ transparent: true, vertexColors: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
  beamGeometry.setAttribute('color', new THREE.BufferAttribute(shade, 4));
  const beam = new THREE.Mesh(beamGeometry, beamMaterial);
  beam.name = 'walk-beam';
  goalRing.add(beam);
  for (const mesh of [arrows, goalRing, pointRing, beam]) mesh.raycast = () => {};
  goalRing.visible = pointRing.visible = false;
  goalRing.position.y = pointRing.position.y = ON_FLOOR_M;
  object.add(arrows, goalRing, pointRing);

  const matrix = new THREE.Matrix4();
  const turn = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const at = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  let offsetM = 0;
  let clockS = 0;

  return {
    object,
    showRoute(from, route, fromIndex = 0) {
      let count = 0;
      if (route) {
        let xM = from.xM;
        let zM = from.zM;
        // The first arrow a stride ahead, and all of them moving on along the way.
        let untilM = 0.7 + offsetM;
        for (let i = fromIndex; i < route.length && count < ARROWS; i++) {
          const lengthM = Math.hypot(route[i].xM - xM, route[i].zM - zM);
          turn.setFromAxisAngle(up, -Math.atan2(route[i].xM - xM, -(route[i].zM - zM)));
          let sM = untilM;
          for (; sM < lengthM && count < ARROWS; sM += ARROW_EVERY_M) {
            at.set(xM + ((route[i].xM - xM) * sM) / lengthM, ON_FLOOR_M, zM + ((route[i].zM - zM) * sM) / lengthM);
            arrows.setMatrixAt(count++, matrix.compose(at, turn, one));
          }
          untilM = sM - lengthM;
          xM = route[i].xM;
          zM = route[i].zM;
        }
      }
      arrows.count = count;
      arrows.visible = count > 0;
      arrows.instanceMatrix.needsUpdate = true;
    },
    showGoal(goal) {
      goalRing.visible = goal !== null;
      if (goal) goalRing.position.set(goal.xM, ON_FLOOR_M, goal.zM);
    },
    showPoint(point) {
      pointRing.visible = point !== null;
      if (point) pointRing.position.set(point.xM, ON_FLOOR_M, point.zM);
    },
    update(dtS, from, still) {
      clockS += dtS;
      const awayM = Math.hypot(goalRing.position.x - from.xM, goalRing.position.z - from.zM);
      beamMaterial.opacity = Math.min(1, Math.max(0, (awayM - BEAM_OUT_M) / (BEAM_FULL_M - BEAM_OUT_M)));
      beam.visible = beamMaterial.opacity > 0;
      offsetM = still ? 0 : (offsetM + ARROW_SPEED_MPS * dtS) % ARROW_EVERY_M;
      goalRing.scale.setScalar(still ? 1 : 1 + 0.07 * Math.sin(clockS * 3.2));
    },
    applyTheme() {
      const accent = new THREE.Color(readSceneColor('--accent'));
      arrowMaterial.color.copy(accent);
      ringMaterial.color.copy(accent);
      const position = beamGeometry.getAttribute('position');
      for (let i = 0; i < position.count; i++) {
        const share = 1 - position.getY(i) / BEAM_M;
        shade.set([accent.r, accent.g, accent.b, 0.42 * share * share], i * 4);
      }
      beamGeometry.getAttribute('color').needsUpdate = true;
    },
    dispose() {
      object.removeFromParent();
      chevron.dispose();
      arrows.dispose();
      ringGeometry.dispose();
      beamGeometry.dispose();
      arrowMaterial.dispose();
      ringMaterial.dispose();
      beamMaterial.dispose();
    },
  };
}
