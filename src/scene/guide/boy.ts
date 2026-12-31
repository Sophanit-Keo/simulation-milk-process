// Dara in the plant (phase 35, D45): his body on its skeleton, moved by boyPose.ts.
import * as THREE from 'three';
import { rig } from '../walk/bodyBuilder';
import { FLOOR_TOP_M } from '../walk/inspector';
import { buildBoy } from './boyMesh';
import { createBoyPose, type Gesture } from './boyPose';
import { BOY_EYES_M, BOY_JOINT_NAMES, BOY_JOINTS, FACE_JOINTS, type BoyJoint } from './boySkeleton';

export interface BoyInput {
  xM: number;
  zM: number;
  /** Clockwise from north (−z), as the inspector's. */
  headingRad: number;
  speedMps: number;
  gesture: Gesture;
  /** What he shows, and what he looks at; null looks straight ahead. */
  showM: THREE.Vector3 | null;
  lookM: THREE.Vector3 | null;
  mouth: number;
}

export interface Boy {
  readonly object: THREE.Object3D;
  update(dtS: number, input: BoyInput): void;
  dispose(): void;
}

const wrapRad = (rad: number): number => rad - 2 * Math.PI * Math.round(rad / (2 * Math.PI));
/** The share of his colours that he shows in the dark. */
const OWN_LIGHT = 0.22;

export function createBoy(): Boy {
  const object = new THREE.Group();
  object.name = 'guide';
  const geometry = buildBoy();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 });
  material.name = 'guide';
  // A little light of his own, in his own colours: the plant's one sun stands behind the camera or beside it, and a face
  // half in the dark is no friendly one.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * OWN_LIGHT;');
    shader.defines = { ...shader.defines, OWN_LIGHT: OWN_LIGHT.toFixed(2) };
  };
  const { mesh, bones } = rig<BoyJoint>(geometry, material, BOY_JOINTS, BOY_JOINT_NAMES);
  mesh.name = 'guide-body';
  // The plant's one shadow map is 8 cm a point: his cap's shadow on his face would be a row of squares.
  mesh.receiveShadow = false;
  object.add(mesh);
  const pose = createBoyPose();
  const faceM = Object.fromEntries(FACE_JOINTS.map((name) => [name, bones[name].position.clone()]));

  let headingRad: number | null = null;
  const toward = { yawRad: 0, pitchRad: 0 };
  /** The way to a point from his eyes, from the way he faces. */
  const wayTo = (pointM: THREE.Vector3, input: BoyInput, fromUpM: number): { yawRad: number; pitchRad: number } => {
    const dxM = pointM.x - input.xM;
    const dzM = pointM.z - input.zM;
    toward.yawRad = wrapRad(Math.atan2(dxM, -dzM) - input.headingRad);
    toward.pitchRad = Math.atan2(pointM.y - FLOOR_TOP_M - fromUpM, Math.hypot(dxM, dzM));
    return toward;
  };
  const poseInput = { speedMps: 0, turnRadPerS: 0, gesture: 'rest' as Gesture, showYawRad: 0, showPitchRad: 0, lookYawRad: 0, lookPitchRad: 0, mouth: 0 };
  return {
    object,
    update(dtS, input) {
      const turnRad = headingRad === null ? 0 : wrapRad(input.headingRad - headingRad);
      headingRad = input.headingRad;
      object.position.set(input.xM, FLOOR_TOP_M, input.zM);
      object.rotation.y = -input.headingRad;
      poseInput.speedMps = input.speedMps;
      poseInput.turnRadPerS = dtS > 0 ? turnRad / dtS : 0;
      poseInput.gesture = input.gesture;
      poseInput.mouth = input.mouth;
      if (input.showM) {
        const { yawRad, pitchRad } = wayTo(input.showM, input, BOY_JOINTS.armR.atM[1]);
        poseInput.showYawRad = yawRad;
        poseInput.showPitchRad = pitchRad;
      }
      poseInput.lookYawRad = 0;
      poseInput.lookPitchRad = 0;
      if (input.lookM) {
        const { yawRad, pitchRad } = wayTo(input.lookM, input, BOY_EYES_M[1]);
        poseInput.lookYawRad = yawRad; // his neck turns as far as it goes (walk/pose.ts)
        poseInput.lookPitchRad = pitchRad;
      }
      pose.update(dtS, poseInput);
      for (const name of BOY_JOINT_NAMES) bones[name].quaternion.copy(pose.turns[name]);
      bones.hips.position.copy(pose.hipsM);
      for (const name of FACE_JOINTS) bones[name].position.copy(faceM[name]).add(pose.slidesM[name]);
    },
    dispose() {
      object.removeFromParent();
      geometry.dispose();
      material.dispose();
      mesh.skeleton.dispose();
    },
  };
}
