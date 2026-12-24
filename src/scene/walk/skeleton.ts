// The QA inspector's skeleton (phase 33, D39): where each joint stands when the body is modelled, arms down and feet
// together, facing north (−z). Their right is +x. Every joint's axes are the world's in that stance, so a turn about x
// swings a limb forward (+) or back (−), about y it turns, about z it leans.
import type { PointM } from '../layout';

/** 1.72 m in their shoes and without the hair net, with an adult's proportions (hip at 0.53 of the height, knee at 0.28). */
export const JOINTS = {
  hips: { parent: null, atM: [0, 0.93, 0] },
  spine: { parent: 'hips', atM: [0, 1.04, 0] },
  chest: { parent: 'spine', atM: [0, 1.2, 0] },
  neck: { parent: 'chest', atM: [0, 1.46, 0.012] },
  head: { parent: 'neck', atM: [0, 1.525, 0.004] },
  armL: { parent: 'chest', atM: [-0.182, 1.392, 0.006] },
  foreL: { parent: 'armL', atM: [-0.182, 1.122, 0.006] },
  handL: { parent: 'foreL', atM: [-0.182, 0.872, 0.006] },
  gripL: { parent: 'handL', atM: [-0.182, 0.79, 0.006] },
  armR: { parent: 'chest', atM: [0.182, 1.392, 0.006] },
  foreR: { parent: 'armR', atM: [0.182, 1.122, 0.006] },
  handR: { parent: 'foreR', atM: [0.182, 0.872, 0.006] },
  gripR: { parent: 'handR', atM: [0.182, 0.79, 0.006] },
  thighL: { parent: 'hips', atM: [-0.092, 0.9, 0] },
  shinL: { parent: 'thighL', atM: [-0.092, 0.488, 0] },
  footL: { parent: 'shinL', atM: [-0.092, 0.085, 0] },
  toeL: { parent: 'footL', atM: [-0.092, 0.02, -0.118] },
  thighR: { parent: 'hips', atM: [0.092, 0.9, 0] },
  shinR: { parent: 'thighR', atM: [0.092, 0.488, 0] },
  footR: { parent: 'shinR', atM: [0.092, 0.085, 0] },
  toeR: { parent: 'footR', atM: [0.092, 0.02, -0.118] },
  // The coat's skirt, a panel in front of and behind each leg: a leg pushes the panel it swings toward and leaves the other.
  skirtFL: { parent: 'hips', atM: [-0.092, 0.94, -0.03] },
  skirtFR: { parent: 'hips', atM: [0.092, 0.94, -0.03] },
  skirtBL: { parent: 'hips', atM: [-0.092, 0.94, 0.03] },
  skirtBR: { parent: 'hips', atM: [0.092, 0.94, 0.03] },
} as const satisfies Record<string, { parent: string | null; atM: PointM }>;

export type JointName = keyof typeof JOINTS;
export const JOINT_NAMES = Object.keys(JOINTS) as JointName[];

/** Bone lengths, from one joint to the next. */
export const THIGH_M = JOINTS.thighL.atM[1] - JOINTS.shinL.atM[1];
export const SHIN_M = JOINTS.shinL.atM[1] - JOINTS.footL.atM[1];
export const UPPER_ARM_M = JOINTS.armL.atM[1] - JOINTS.foreL.atM[1];
export const FOREARM_M = JOINTS.foreL.atM[1] - JOINTS.handL.atM[1];
/** The ankle's height, and how far the heel's and the ball's contact with the floor lie behind and before it. */
export const ANKLE_M = JOINTS.footL.atM[1];
export const HEEL_BACK_M = 0.055;
export const BALL_AHEAD_M = -JOINTS.toeL.atM[2];
/** Their eyes' height: where the first-person camera stands. */
export const EYE_M = 1.615;
