// How a tour guide moves (phase 35, D45), Vina and Dara alike. The legs, hips and back are the inspector's walk
// (../walk/pose.ts) at a child's size; the arms, the head and the face are the guide's own: a sampeah to greet with, the
// Cambodian greeting with the palms together and a small bow, an open hand to show a machine with, hands that move with the
// talk, eyes that blink, and a mouth that opens as loud as the voice is.
import * as THREE from 'three';
import type { GuideDoing } from '../../contracts';
import { handTurn, reachTo, type ArmTurns } from '../walk/limbs';
import { createPose } from '../walk/pose';
import { FOREARM_M, JOINT_NAMES, UPPER_ARM_M } from '../walk/skeleton';
import { GUIDE_JOINTS, GUIDE_JOINT_NAMES, GUIDE_SCALE, HEAD_SCALE, LID_M, MOUTH_OPEN_M, type GuideJoint } from './guideSkeleton';

const DEG = Math.PI / 180;
const TAU = 2 * Math.PI;

/** What the guide's hands do. */
export type Gesture = GuideDoing | 'show';

export interface GuidePoseInput {
  speedMps: number;
  turnRadPerS: number;
  gesture: Gesture;
  /** Where the guide shows, from the way they face: to their right (+), and up (+). */
  showYawRad: number;
  showPitchRad: number;
  /** Where the guide looks, from the way they face: to their right (+), and up (+). */
  lookYawRad: number;
  lookPitchRad: number;
  /** How far the mouth is open: 0 shut, 1 wide open. */
  mouth: number;
}

export interface GuidePose {
  readonly turns: Readonly<Record<GuideJoint, THREE.Quaternion>>;
  readonly hipsM: THREE.Vector3;
  /** How far the joints of the face have slid from where they are modelled. */
  readonly slidesM: Readonly<Record<'jaw' | 'lids' | 'eyes' | 'brows', THREE.Vector3>>;
  readonly strideFrac: number;
  update(dtS: number, input: GuidePoseInput): void;
}

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (from: number, to: number, value: number): number => {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};
/** Between two and a half and six seconds from one blink to the next, never the same twice in a row. */
const blinkGapS = (n: number): number => 2.5 + 3.5 * ((n * 0.618034) % 1);
const BLINK_S = 0.17;
const [UPPER_M, FORE_M] = [UPPER_ARM_M * GUIDE_SCALE, FOREARM_M * GUIDE_SCALE];

type ArmSide = 'L' | 'R';

export function createGuidePose(): GuidePose {
  const walk = createPose();
  const turns = Object.fromEntries(GUIDE_JOINT_NAMES.map((name) => [name, new THREE.Quaternion()])) as Record<GuideJoint, THREE.Quaternion>;
  const hipsM = new THREE.Vector3(...GUIDE_JOINTS.hips.atM);
  const slidesM = { jaw: new THREE.Vector3(), lids: new THREE.Vector3(), eyes: new THREE.Vector3(), brows: new THREE.Vector3() };
  const arms: Record<ArmSide, ArmTurns> = { L: { arm: turns.armL, fore: turns.foreL, hand: turns.handL }, R: { arm: turns.armR, fore: turns.foreR, hand: turns.handR } };

  let clockS = 0;
  let blinks = 0;
  let nextBlinkS = 1.4;
  /** How much of each thing the hands do shows, for each hand where they part. */
  let greet = 0;
  let bow = 0;
  let talk = 0;
  const show: Record<ArmSide, number> = { L: 0, R: 0 };
  let showYaw = 0;
  let showPitch = 0;
  let voice = 0;
  let mouth = 0;

  const euler = new THREE.Euler();
  const more = new THREE.Quaternion();
  const end = new THREE.Vector3();
  const pole = new THREE.Vector3();
  const fingers = new THREE.Vector3();
  const side = new THREE.Vector3();
  const hand = new THREE.Quaternion();
  const turn = (name: GuideJoint, xRad: number, yRad: number, zRad: number): void => void turns[name].setFromEuler(euler.set(xRad, yRad, zRad, 'YXZ'));
  const add = (name: GuideJoint, xRad: number, yRad: number, zRad: number): void => void turns[name].multiply(more.setFromEuler(euler.set(xRad, yRad, zRad, 'YXZ')));
  const reach = (which: ArmSide, share: number): void => reachTo(arms[which], share, end, pole, handTurn(fingers.normalize(), side, hand), UPPER_M, FORE_M);

  return {
    turns,
    hipsM,
    slidesM,
    get strideFrac() {
      return walk.strideFrac;
    },
    update(dtS, input) {
      const ease = (rate: number): number => 1 - Math.exp(-rate * dtS);
      clockS += dtS;
      walk.update(dtS, { speedMps: input.speedMps / GUIDE_SCALE, turnRadPerS: input.turnRadPerS, hands: 'rest', lookYawRad: input.lookYawRad, lookPitchRad: input.lookPitchRad });
      for (const name of JOINT_NAMES) turns[name].copy(walk.turns[name]);
      hipsM.copy(walk.hipsM).multiplyScalar(GUIDE_SCALE);

      const showing = input.gesture === 'show';
      const right = input.showYawRad >= 0;
      greet += ((input.gesture === 'greet' ? 1 : 0) - greet) * ease(7);
      bow += (smooth(0.75, 1, greet) - bow) * ease(4.5);
      talk += ((input.gesture === 'talk' || showing ? 1 : 0) - talk) * ease(5);
      show.L += ((showing && !right ? 1 : 0) - show.L) * ease(5.5);
      show.R += ((showing && right ? 1 : 0) - show.R) * ease(5.5);
      showYaw += (input.showYawRad - showYaw) * ease(show.L + show.R < 0.1 ? 60 : 7);
      showPitch += (input.showPitchRad - showPitch) * ease(show.L + show.R < 0.1 ? 60 : 7);
      mouth += (input.mouth - mouth) * ease(26);
      voice += (input.mouth - voice) * ease(input.mouth > voice ? 6 : 1.6);

      // The arms at the sides: they swing against the legs in walking.
      const stride = walk.strideFrac;
      const swing = Math.cos(TAU * walk.phase - 0.18);
      const loose = 0.5 * Math.sin(clockS * 0.7) * (1 - stride);
      turn('armR', 24 * DEG * stride * swing + 0.03 * loose, 0, 9 * DEG);
      turn('foreR', (12 + 12 * stride) * DEG + stride * 9 * DEG * swing, 0, 0);
      turn('handR', 0, 0.12, -0.04);
      turn('armL', -24 * DEG * stride * swing - 0.03 * loose, 0, -9 * DEG);
      turn('foreL', (12 + 12 * stride) * DEG - stride * 9 * DEG * swing, 0, 0);
      turn('handL', 0, -0.12, 0.04);
      const curl = { L: 0.22, R: 0.22 };

      // Talking: the forearms up in front, the palms half up; each hand beats to the voice, and rests at times.
      const life = 0.35 + 0.65 * Math.min(1, voice * 1.7);
      for (const which of ['L', 'R'] as const) {
        const out = which === 'R' ? 1 : -1;
        const at = clockS + (which === 'R' ? 0 : 1.9);
        const active = smooth(-0.55, 0.25, Math.sin(at * 0.62) + (which === 'R' ? 0.45 : 0));
        const beat = Math.sin(at * 3.3) * 0.6 + Math.sin(at * 5.1 + 1) * 0.4;
        end.set(out * (-0.012 + 0.03 * Math.sin(at * 1.27)), -0.212 + 0.034 * beat * life + 0.03 * active, -0.158 - 0.028 * Math.sin(at * 1.9) * life);
        pole.set(out * 0.55, -1, 0.42).normalize();
        fingers.set(out * -0.42, 0.34 + 0.2 * beat * life, -1);
        side.set(0.62, out * -0.78, 0);
        reach(which, talk * active * (1 - show[which]));
        curl[which] = lerp(curl[which], 0.12, talk * active);
      }
      // Showing a machine: that side's arm out toward it, the open palm turned up, as is polite; never a finger.
      for (const which of ['L', 'R'] as const) {
        if (show[which] < 0.001) continue;
        const out = which === 'R' ? 1 : -1;
        const yaw = out * clamp(out * showYaw, 8 * DEG, 112 * DEG);
        const up = clamp(showPitch, -0.35, 0.75) + 0.03 * Math.sin(clockS * 1.6);
        const flat = Math.cos(up);
        fingers.set(Math.sin(yaw) * flat, Math.sin(up), -Math.cos(yaw) * flat);
        end.copy(fingers).multiplyScalar((UPPER_M + FORE_M) * 0.975);
        end.y -= 0.02;
        pole.set(out * 0.35, -1, 0.35).normalize();
        fingers.y += 0.12;
        side.set(Math.cos(yaw) * 0.35, out * -1, Math.sin(yaw) * 0.35);
        reach(which, show[which]);
        curl[which] = lerp(curl[which], 0.03, show[which]);
      }
      // The sampeah: palms together before the chest, the fingertips up at the chin, then the bow.
      if (greet > 0.001) {
        for (const which of ['L', 'R'] as const) {
          const out = which === 'R' ? 1 : -1;
          const shoulderM = GUIDE_JOINTS.armR.atM[0];
          end.set(out * (0.0145 - shoulderM), -0.062, -0.165);
          pole.set(out * 0.9, -1, 0.1).normalize();
          fingers.set(out * -0.02, 1, -0.2);
          side.set(1, 0, 0);
          reach(which, greet);
          curl[which] = lerp(curl[which], -0.04, greet);
        }
      }
      turn('gripR', 0, 0, -curl.R);
      turn('gripL', 0, 0, curl.L);

      // The bow bends the body from the hips up; the talk has the head nod with the voice, and tilt a little.
      add('spine', -7 * DEG * bow, 0, 0);
      add('chest', -5 * DEG * bow, 0, 0);
      const still = 1 - stride;
      add('head', -9 * DEG * bow - 2.2 * DEG * talk * voice * Math.sin(clockS * 4.1) - 1 * DEG * voice, 1.6 * DEG * talk * still * Math.sin(clockS * 1.13), 3.4 * DEG * talk * still * Math.sin(clockS * 0.83 + 0.6));

      // The face.
      if (clockS > nextBlinkS + BLINK_S) {
        blinks += 1;
        nextBlinkS = clockS + blinkGapS(blinks);
      }
      const shut = clockS < nextBlinkS ? 0 : Math.sin((Math.PI * (clockS - nextBlinkS)) / BLINK_S);
      const lifted = 0.45 * greet + 0.35 * Math.max(show.L, show.R) + 0.5 * talk * smooth(0.45, 0.8, voice) * (0.5 + 0.5 * Math.sin(clockS * 1.9));
      slidesM.lids.set(0, LID_M * HEAD_SCALE * (1 - shut) * (0.8 + 0.09 * lifted) * (1 - 0.97 * bow), 0);
      slidesM.jaw.set(0, MOUTH_OPEN_M * HEAD_SCALE * (1 - clamp(mouth, 0, 1)), 0);
      slidesM.eyes.set(0.0016 * Math.sin(clockS * 0.9) * Math.sin(clockS * 0.37), 0.0008 * Math.sin(clockS * 0.61), 0);
      slidesM.brows.set(0, 0.0045 * lifted, 0);
    },
  };
}
