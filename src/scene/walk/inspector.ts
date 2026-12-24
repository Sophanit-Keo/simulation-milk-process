// The QA inspector in the plant (phase 33, D39): the body on its skeleton, moved by pose.ts, and what the right hand holds.
import * as THREE from 'three';
import type { WalkSample } from '../../contracts';
import { buildBody } from './bodyMesh';
import { createPose, type HandsAt } from './pose';
import { buildSample } from './samples';
import { EYE_M, JOINT_NAMES, JOINTS, type JointName } from './skeleton';

export interface InspectorInput {
  xM: number;
  zM: number;
  /** Clockwise from north (−z), as the map. */
  headingRad: number;
  speedMps: number;
  /** Where the eyes go, from the way they face: right (+) and up (+). */
  lookYawRad: number;
  lookPitchRad: number;
  hands: HandsAt;
  sample: WalkSample | null;
}

export interface Inspector {
  readonly object: THREE.Object3D;
  update(dtS: number, input: InspectorInput): void;
  /** Where their eyes are now, for the first-person camera: inside the head, whose faces turn their backs on it. */
  eyeM(out: THREE.Vector3): THREE.Vector3;
  debugState(): { phase: number; strideFrac: number; sample: WalkSample | null };
  dispose(): void;
}

export function createInspector(): Inspector {
  const object = new THREE.Group();
  object.name = 'inspector';
  const geometry = buildBody();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  material.name = 'inspector';
  const mesh = new THREE.SkinnedMesh(geometry, material);
  mesh.name = 'inspector-body';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  // The camera follows them, so they are always in view; their bounds in the modelling stance would say otherwise at times.
  mesh.frustumCulled = false;
  mesh.raycast = () => {};

  const bones = Object.fromEntries(JOINT_NAMES.map((name) => [name, new THREE.Bone()])) as Record<JointName, THREE.Bone>;
  const from = new THREE.Vector3();
  for (const name of JOINT_NAMES) {
    const parent: JointName | null = JOINTS[name].parent;
    bones[name].name = name;
    bones[name].position.fromArray(JOINTS[name].atM);
    if (!parent) continue;
    bones[name].position.sub(from.fromArray(JOINTS[parent].atM));
    bones[parent].add(bones[name]);
  }
  mesh.add(bones.hips);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(JOINT_NAMES.map((name) => bones[name])));
  object.add(mesh);

  const pose = createPose();
  const samples = new Map<WalkSample, THREE.Mesh>();
  let held: THREE.Mesh | null = null;
  let heldKind: WalkSample | null = null;
  const hold = (kind: WalkSample | null): void => {
    if (kind === heldKind) return;
    heldKind = kind;
    if (held) held.visible = false;
    held = null;
    if (!kind) return;
    held = samples.get(kind) ?? null;
    if (!held) {
      held = buildSample(kind);
      // By its lower half, against the palm: its axis from the little finger to the thumb, which is up when the hand is out.
      held.position.set(-0.05, -0.085, -0.04);
      held.rotation.x = -Math.PI / 2;
      bones.handR.add(held);
      samples.set(kind, held);
    }
    held.visible = true;
  };

  let headingRad: number | null = null;
  return {
    object,
    update(dtS, input) {
      const turned = headingRad === null ? 0 : input.headingRad - headingRad;
      headingRad = input.headingRad;
      const turnRad = turned - 2 * Math.PI * Math.round(turned / (2 * Math.PI));
      object.position.set(input.xM, FLOOR_TOP_M, input.zM);
      object.rotation.y = -input.headingRad;
      pose.update(dtS, {
        speedMps: input.speedMps,
        turnRadPerS: dtS > 0 ? turnRad / dtS : 0,
        hands: input.hands,
        lookYawRad: input.lookYawRad,
        lookPitchRad: input.lookPitchRad,
      });
      for (const name of JOINT_NAMES) bones[name].quaternion.copy(pose.turns[name]);
      bones.hips.position.copy(pose.hipsM);
      hold(input.sample);
    },
    eyeM(out) {
      bones.head.updateWorldMatrix(true, false);
      return out.copy(EYES_FROM_HEAD).applyMatrix4(bones.head.matrixWorld);
    },
    debugState: () => ({ phase: pose.phase, strideFrac: pose.strideFrac, sample: heldKind }),
    dispose() {
      object.removeFromParent();
      geometry.dispose();
      material.dispose();
      mesh.skeleton.dispose();
      for (const sample of samples.values()) {
        sample.geometry.dispose();
        for (const one of [sample.material].flat()) one.dispose();
      }
    },
  };
}

/**
 * The halls' floor lies on slabs this high (zones.ts). In the walkways between them the soles are that much over the
 * floor, which their shadow does not give away.
 */
const FLOOR_TOP_M = 0.04;
/**
 * The eyes in the head's axes, 4 cm behind the glasses: everything of the face lies within the camera's near plane
 * (0.1 m) from there, so the body can stay in the picture, and the hands with what they hold.
 */
const EYES_FROM_HEAD = new THREE.Vector3(0, EYE_M - JOINTS.head.atM[1], -0.045 - JOINTS.head.atM[2]);
