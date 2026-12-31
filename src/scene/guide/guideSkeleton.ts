// The guides' skeleton (phase 35, D45): a child of about ten, 1.38 m tall. Vina and Dara share it (phase 36, D49), so each
// stands and is seen where the other is. From the neck down it is the QA inspector's (../walk/skeleton.ts) at a child's
// size; the head is their own, bigger for the body as a child's is, with joints that only slide: the jaw, the eyelids, the
// eyes and the brows.
import type { PointM } from '../layout';
import { JOINTS, type JointName } from '../walk/skeleton';

/** Their size against a grown-up's, from the neck down. */
export const GUIDE_SCALE = 0.75;
/** The head is modelled at a grown-up's size and drawn this much bigger: a child's, and drawn a little larger than life. */
export const HEAD_SCALE = 1.1;

/** The chin over the floor: the face is measured from here (guideMesh.ts). */
export const CHIN_M = 1.122;
/** The top of the cap over the floor they stand on. */
export const CAP_TOP_M = 1.42;
/** Where the eyes are: they look from here, and the camera at them. */
export const GUIDE_EYES_M: PointM = [0, CHIN_M + 0.12 * HEAD_SCALE, -0.085 * HEAD_SCALE];

export const FACE_JOINTS = ['jaw', 'lids', 'eyes', 'brows'] as const;
export type FaceJoint = (typeof FACE_JOINTS)[number];
export type GuideJoint = JointName | FaceJoint;

const small = ([xM, yM, zM]: PointM): PointM => [xM * GUIDE_SCALE, yM * GUIDE_SCALE, zM * GUIDE_SCALE];

/** Each joint's parent, and where it stands while the body is modelled: arms down, feet together, facing north (−z). */
export const GUIDE_JOINTS: Readonly<Record<GuideJoint, { parent: GuideJoint | null; atM: PointM }>> = {
  ...(Object.fromEntries(Object.entries(JOINTS).map(([name, { parent, atM }]) => [name, { parent, atM: small(atM as unknown as PointM) }])) as unknown as Record<JointName, { parent: JointName | null; atM: PointM }>),
  jaw: { parent: 'head', atM: [0, CHIN_M + 0.05 * HEAD_SCALE, -0.08 * HEAD_SCALE] },
  lids: { parent: 'head', atM: GUIDE_EYES_M },
  eyes: { parent: 'head', atM: GUIDE_EYES_M },
  brows: { parent: 'head', atM: [0, CHIN_M + 0.155 * HEAD_SCALE, -0.09 * HEAD_SCALE] },
};
export const GUIDE_JOINT_NAMES = Object.keys(GUIDE_JOINTS) as GuideJoint[];

/**
 * How far the face moves, in the metres of the head as modelled (HEAD_SCALE). It is modelled with the mouth wide open and
 * the eyes shut, so the lips' and the lids' skin is there to be drawn together: the jaw slides up by all of MOUTH_OPEN_M to
 * close, the lids by LID_M to open.
 */
export const MOUTH_OPEN_M = 0.023;
export const LID_M = 0.036;
