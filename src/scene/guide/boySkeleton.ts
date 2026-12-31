// Dara's skeleton (phase 35, D45): a boy of about ten, 1.38 m tall. From the neck down it is the QA inspector's
// (../walk/skeleton.ts) at boy's size, so he walks with the same legs; the head is his own, bigger for his body as a
// child's is, with joints that only slide: the jaw, the eyelids, the eyes and the brows.
import type { PointM } from '../layout';
import { JOINTS, type JointName } from '../walk/skeleton';

/** His size against a grown-up's, from the neck down. */
export const BOY_SCALE = 0.75;
/** The head is modelled at a grown-up's size and drawn this much bigger: a child's, and drawn a little larger than life. */
export const HEAD_SCALE = 1.1;

/** His chin over the floor: the face is measured from here (boyMesh.ts). */
export const CHIN_M = 1.122;
/** The top of his cap over the floor he stands on. */
export const CAP_TOP_M = 1.42;
/** Where his eyes are: he looks from here, and the camera at him. */
export const BOY_EYES_M: PointM = [0, CHIN_M + 0.12 * HEAD_SCALE, -0.085 * HEAD_SCALE];

export const FACE_JOINTS = ['jaw', 'lids', 'eyes', 'brows'] as const;
export type FaceJoint = (typeof FACE_JOINTS)[number];
export type BoyJoint = JointName | FaceJoint;

const small = ([xM, yM, zM]: PointM): PointM => [xM * BOY_SCALE, yM * BOY_SCALE, zM * BOY_SCALE];

/** Each joint's parent, and where it stands while he is modelled: arms down, feet together, facing north (−z). */
export const BOY_JOINTS: Readonly<Record<BoyJoint, { parent: BoyJoint | null; atM: PointM }>> = {
  ...(Object.fromEntries(Object.entries(JOINTS).map(([name, { parent, atM }]) => [name, { parent, atM: small(atM as unknown as PointM) }])) as unknown as Record<JointName, { parent: JointName | null; atM: PointM }>),
  jaw: { parent: 'head', atM: [0, CHIN_M + 0.05 * HEAD_SCALE, -0.08 * HEAD_SCALE] },
  lids: { parent: 'head', atM: BOY_EYES_M },
  eyes: { parent: 'head', atM: BOY_EYES_M },
  brows: { parent: 'head', atM: [0, CHIN_M + 0.155 * HEAD_SCALE, -0.09 * HEAD_SCALE] },
};
export const BOY_JOINT_NAMES = Object.keys(BOY_JOINTS) as BoyJoint[];

/**
 * How far his face moves, in the metres of the head as modelled (HEAD_SCALE). He is modelled with his mouth wide open and
 * his eyes shut, so the lips' and the lids' skin is there to be drawn together: the jaw slides up by all of MOUTH_OPEN_M to
 * close, the lids by LID_M to open.
 */
export const MOUTH_OPEN_M = 0.023;
export const LID_M = 0.036;
