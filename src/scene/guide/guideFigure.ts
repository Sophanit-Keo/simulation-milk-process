// A tour guide in the plant (phase 35, D45), Vina or Dara (phase 36, D49): the body on its skeleton, moved by guidePose.ts.
import * as THREE from 'three';
import type { GuideId } from '../../contracts';
import { rig } from '../walk/bodyBuilder';
import { FLOOR_TOP_M } from '../walk/inspector';
import { buildGuide } from './guideMesh';
import { createGuidePose, type Gesture } from './guidePose';
import { GUIDE_EYES_M, GUIDE_JOINT_NAMES, GUIDE_JOINTS, FACE_JOINTS, type GuideJoint } from './guideSkeleton';

export interface FigureInput {
  xM: number;
  zM: number;
  /** Clockwise from north (−z), as the inspector's. */
  headingRad: number;
  speedMps: number;
  gesture: Gesture;
  /** What they show, and what they look at; null looks straight ahead. */
  showM: THREE.Vector3 | null;
  lookM: THREE.Vector3 | null;
  mouth: number;
}

export interface GuideFigure {
  readonly object: THREE.Object3D;
  update(dtS: number, input: FigureInput): void;
  dispose(): void;
}

const wrapRad = (rad: number): number => rad - 2 * Math.PI * Math.round(rad / (2 * Math.PI));
/** The share of their colours that they show in the dark. */
const OWN_LIGHT = 0.22;

export function createGuideFigure(who: GuideId): GuideFigure {
  const object = new THREE.Group();
  object.name = 'guide';
  const geometry = buildGuide(who);
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74 });
  material.name = 'guide';
  // A little light of their own, in their own colours: the plant's one sun stands behind the camera or beside it, and a face
  // half in the dark is no friendly one.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * OWN_LIGHT;');
    shader.defines = { ...shader.defines, OWN_LIGHT: OWN_LIGHT.toFixed(2) };
  };
  const { mesh, bones } = rig<GuideJoint>(geometry, material, GUIDE_JOINTS, GUIDE_JOINT_NAMES);
  mesh.name = 'guide-body';
  // The plant's one shadow map is 8 cm a point: the cap's shadow on the face would be a row of squares.
  mesh.receiveShadow = false;
  object.add(mesh);
  const pose = createGuidePose();
  const faceM = Object.fromEntries(FACE_JOINTS.map((name) => [name, bones[name].position.clone()]));

  let headingRad: number | null = null;
  const toward = { yawRad: 0, pitchRad: 0 };
  /** The way to a point from a height of theirs, from the way they face. */
  const wayTo = (pointM: THREE.Vector3, input: FigureInput, fromUpM: number): { yawRad: number; pitchRad: number } => {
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
        const { yawRad, pitchRad } = wayTo(input.showM, input, GUIDE_JOINTS.armR.atM[1]);
        poseInput.showYawRad = yawRad;
        poseInput.showPitchRad = pitchRad;
      }
      poseInput.lookYawRad = 0;
      poseInput.lookPitchRad = 0;
      if (input.lookM) {
        const { yawRad, pitchRad } = wayTo(input.lookM, input, GUIDE_EYES_M[1]);
        poseInput.lookYawRad = yawRad; // the neck turns as far as it goes (walk/pose.ts)
        poseInput.lookPitchRad = pitchRad;
      }
      pose.update(dtS, poseInput);
      for (const name of GUIDE_JOINT_NAMES) bones[name].quaternion.copy(pose.turns[name]);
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
