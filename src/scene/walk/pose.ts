// How the inspector moves (phase 33, D39), worked out rather than recorded: the stride runs on the metres walked, so a foot
// on the floor stays where it is; the legs are solved from the hips to the feet, the arms from the shoulders to what the
// hands hold. The body faces −z here, its right is +x, and the root turns and carries the whole of it (inspector.ts).
//
// Angles about x swing forward and up (+) or back and down (−), as in skeleton.ts. A stride is two steps, and its phase
// runs from 0 to 1 with the left heel's landing at 0 and the right's at a half.
import * as THREE from 'three';
import { ANKLE_M, BALL_AHEAD_M, FOREARM_M, HEEL_BACK_M, JOINT_NAMES, JOINTS, SHIN_M, THIGH_M, UPPER_ARM_M, type JointName } from './skeleton';

const DEG = Math.PI / 180;
const TAU = 2 * Math.PI;

/** What the hands are at: nothing, writing on the tablet, or holding a sample up to look at it. */
export type HandsAt = 'rest' | 'tablet' | 'sample';

export interface PoseInput {
  /** How fast the inspector goes, below 0 backward (at their own eyes the viewer can step back), and turns on the spot. */
  speedMps: number;
  turnRadPerS: number;
  hands: HandsAt;
  /** Where the eyes go, from straight ahead: to the right (+) and up (+). */
  lookYawRad: number;
  lookPitchRad: number;
}

/** Each joint's turn from its parent, and where the hips are; written afresh by update. */
export interface Pose {
  readonly turns: Readonly<Record<JointName, THREE.Quaternion>>;
  readonly hipsM: THREE.Vector3;
  /** The stride's phase, and how much of the walk shows (0 standing): for the tests and the debug hook. */
  readonly phase: number;
  readonly strideFrac: number;
  update(dtS: number, input: PoseInput): void;
}

const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (from: number, to: number, value: number): number => {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * The metres a stride covers. A walk at 1.5 m/s takes about 1.5 m with some 1 stride a second, a jog at 3.8 m/s about 2.5 m
 * with 1.5 (a person of 1.72 m; sim assumptions within the usual 100 to 120 steps a minute walking and 160 to 190 running).
 */
export function strideM(speedMps: number): number {
  return speedMps <= 1.5 ? 0.75 + 0.5 * speedMps : 1.5 + 0.44 * (speedMps - 1.5);
}
/** 0 for a walk, 1 for a run, and between them where one goes over into the other (about 2 m/s). */
export const runShare = (speedMps: number): number => smooth(1.75, 2.7, speedMps);

/** Where a foot is, from the hips' plumb line: forward, the ankle's height, the sole's slope (+ toes up) and the toes' bend. */
export interface FootAt {
  aheadM: number;
  ankleM: number;
  slopeRad: number;
  toeRad: number;
  /** On the floor, by the heel, the sole or the ball. */
  down: boolean;
}

const TOE_JOINT_M = JOINTS.toeL.atM[1];
/** The share of a stride a foot is on the floor: walking, both are at times; running, neither is. */
export const stanceShare = (run: number): number => lerp(0.62, 0.38, run);

/** One foot's way through a stride of `lengthM` at `phase`, 0 when its heel lands. Writes into `out`. */
export function footAt(phase: number, lengthM: number, run: number, out: FootAt): FootAt {
  const stance = stanceShare(run);
  const heelRad = lerp(19, 6, run) * DEG;
  const pushRad = lerp(50, 58, run) * DEG;
  // The flat foot's ankle: ahead of the hips as it lands, then left behind as they go on over it.
  const landsM = (stance * lengthM) / 2 - 0.085 * Math.min(1, lengthM / 1.4);
  const onFloor = (t: number, slope: number): void => {
    const flatM = landsM - lengthM * stance * t;
    const cos = Math.cos(slope);
    const sin = Math.sin(slope);
    if (slope >= 0) {
      // Rolling over the heel.
      out.aheadM = flatM - HEEL_BACK_M + HEEL_BACK_M * cos - ANKLE_M * sin;
      out.ankleM = HEEL_BACK_M * sin + ANKLE_M * cos;
    } else {
      // Rolling over the ball, the toes flat.
      const upM = ANKLE_M - TOE_JOINT_M;
      out.aheadM = flatM + BALL_AHEAD_M - BALL_AHEAD_M * cos - upM * sin;
      out.ankleM = TOE_JOINT_M - BALL_AHEAD_M * sin + upM * cos;
    }
    out.slopeRad = slope;
    out.toeRad = slope < 0 ? Math.min(-slope, 42 * DEG) : 0;
  };
  out.down = phase < stance;
  if (out.down) {
    const t = phase / stance;
    const slope = t < 0.14 ? heelRad * (1 - t / 0.14) : t > 0.52 ? -pushRad * ((t - 0.52) / 0.48) ** 1.7 : 0;
    onFloor(t, slope);
    return out;
  }
  const t = (phase - stance) / (1 - stance);
  onFloor(1, -pushRad);
  const fromAheadM = out.aheadM;
  const fromAnkleM = out.ankleM;
  onFloor(0, heelRad);
  const toAheadM = out.aheadM;
  const toAnkleM = out.ankleM;
  // Off and on again at some of the floor's speed, so the foot neither kicks off nor lands with a jerk.
  const pull = -0.45 * lengthM * (1 - stance);
  const t2 = t * t;
  const t3 = t2 * t;
  out.aheadM = (2 * t3 - 3 * t2 + 1) * fromAheadM + (t3 - 2 * t2 + t) * pull + (3 * t2 - 2 * t3) * toAheadM + (t3 - t2) * pull;
  const liftM = lerp(0.045 * Math.min(1, lengthM / 1.2), 0.23, run);
  // Highest early in the swing (running, a third of the way), and off the floor at a runner's 3 to 4 m/s, not in one frame.
  const early = lerp(0.38, 1.17, run);
  out.ankleM = lerp(fromAnkleM, toAnkleM, smooth(0, 1, t)) + liftM * Math.sin((Math.PI * t * (1 + early)) / (1 + early * t));
  out.slopeRad = lerp(-pushRad, heelRad, smooth(0.05, 0.88, t)) - lerp(0.05, 0.62, run) * Math.sin(Math.PI * Math.min(1, t * 1.35));
  out.toeRad = lerp(42 * DEG, 0, smooth(0, 0.3, t));
  return out;
}

const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _basis = new THREE.Matrix4();

/** The turn that points a limb (modelled hanging down, −y) along `along`, with its front (−z) toward `front`. */
function limbTurn(along: THREE.Vector3, front: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  _y.copy(along).negate();
  _z.copy(front).negate().addScaledVector(_y, front.dot(_y)).normalize();
  _x.crossVectors(_y, _z);
  return out.setFromRotationMatrix(_basis.makeBasis(_x, _y, _z));
}

/** The turn that lays a hand (modelled hanging, fingers −y) along `fingers`, its own +x toward `side`. */
function handTurn(fingers: THREE.Vector3, side: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  _y.copy(fingers).negate();
  _x.copy(side).addScaledVector(_y, -side.dot(_y)).normalize();
  _z.crossVectors(_x, _y);
  return out.setFromRotationMatrix(_basis.makeBasis(_x, _y, _z));
}

const _to = new THREE.Vector3();
const _bend = new THREE.Vector3();
const _mid = new THREE.Vector3();

/**
 * A limb of two bones from `root` to `end`, its middle joint bent toward `pole`: writes both bones' directions.
 * Out of reach, it points there stretched out.
 */
function solveLimb(root: THREE.Vector3, end: THREE.Vector3, pole: THREE.Vector3, firstM: number, secondM: number, first: THREE.Vector3, second: THREE.Vector3): void {
  _to.subVectors(end, root);
  const reachM = clamp(_to.length(), Math.abs(firstM - secondM) + 0.01, (firstM + secondM) * 0.9992);
  _to.normalize();
  _bend.copy(pole).addScaledVector(_to, -pole.dot(_to)).normalize();
  const cos = clamp((firstM * firstM + reachM * reachM - secondM * secondM) / (2 * firstM * reachM), -1, 1);
  first.copy(_to).multiplyScalar(cos).addScaledVector(_bend, Math.sqrt(1 - cos * cos));
  _mid.copy(first).multiplyScalar(firstM);
  second.copy(_to).multiplyScalar(reachM).sub(_mid).normalize();
}

const offset = (child: JointName, parent: JointName): THREE.Vector3 =>
  new THREE.Vector3(...JOINTS[child].atM).sub(new THREE.Vector3(...JOINTS[parent].atM));

export function createPose(): Pose {
  const turns = Object.fromEntries(JOINT_NAMES.map((name) => [name, new THREE.Quaternion()])) as Record<JointName, THREE.Quaternion>;
  const hipsM = new THREE.Vector3(...JOINTS.hips.atM);
  const hipOffset = { L: offset('thighL', 'hips'), R: offset('thighR', 'hips') };

  let phase = 0;
  let clockS = 0;
  /** How much of the walk shows, of the steps on the spot while turning, and of each thing the hands do. */
  let stride = 0;
  let steps = 0;
  let tablet = 0;
  let sample = 0;
  let speed = 0;
  let lookYaw = 0;
  let lookPitch = 0;

  const foot: FootAt = { aheadM: 0, ankleM: 0, slopeRad: 0, toeRad: 0, down: true };
  const euler = new THREE.Euler();
  const hipsTurn = new THREE.Quaternion();
  const chestTurn = new THREE.Quaternion();
  const bone = new THREE.Quaternion();
  const other = new THREE.Quaternion();
  const inverse = new THREE.Quaternion();
  const root = new THREE.Vector3();
  const end = new THREE.Vector3();
  const pole = new THREE.Vector3();
  const upper = new THREE.Vector3();
  const lower = new THREE.Vector3();
  const spare = new THREE.Vector3();

  const turn = (name: JointName, xRad: number, yRad: number, zRad: number): THREE.Quaternion => turns[name].setFromEuler(euler.set(xRad, yRad, zRad, 'YXZ'));

  const leg = (side: 'L' | 'R', sign: -1 | 1, legPhase: number, run: number, lengthM: number): void => {
    // Standing: feet a little apart and turned out. Walking, they come in toward the middle line.
    footAt(legPhase, lengthM, run, foot);
    const stepUpM = steps * 0.05 * Math.max(0, Math.sin(TAU * legPhase));
    const aheadM = stride * foot.aheadM - (1 - stride) * sign * 0.012;
    const ankleM = lerp(ANKLE_M, foot.ankleM, stride) + stepUpM;
    const slopeRad = stride * foot.slopeRad - stepUpM * 3;
    const asideM = lerp(lerp(0.105, 0.075, stride), 0.045, run * stride);
    const outRad = sign * -lerp(9, 4, stride) * DEG;
    end.set(sign * asideM, ankleM, -aheadM);
    root.copy(hipOffset[side]).applyQuaternion(hipsTurn).add(hipsM);
    pole.set(sign * 0.12, 0, -1).normalize();
    solveLimb(root, end, pole, THIGH_M, SHIN_M, upper, lower);
    // Each bone's turn from its parent is the parent's undone, then its own.
    limbTurn(upper, pole, bone);
    turns[`thigh${side}`].copy(inverse.copy(hipsTurn).invert()).multiply(bone);
    const thighRad = Math.atan2(-upper.z, -upper.y);
    limbTurn(lower, pole, other);
    turns[`shin${side}`].copy(inverse.copy(bone).invert()).multiply(other);
    bone.setFromEuler(euler.set(slopeRad, outRad, 0, 'YXZ'));
    turns[`foot${side}`].copy(inverse.copy(other).invert()).multiply(bone);
    turn(`toe${side}`, stride * foot.toeRad, 0, 0);
    // The skirt gives way to the thigh on the side it swings to, and hangs on the other.
    turn(`skirtF${side}`, Math.max(0, thighRad), 0, 0);
    turn(`skirtB${side}`, Math.min(0, thighRad) * 0.95 - Math.max(0, thighRad) * 0.06, 0, 0);
  };

  /** Puts a wrist at `end` (in the chest's axes, from its shoulder) with the hand turned as `hand` says, and blends it in. */
  const reach = (side: 'L' | 'R', share: number, hand: THREE.Quaternion): void => {
    if (share <= 0) return;
    solveLimb(root.set(0, 0, 0), end, pole, UPPER_ARM_M, FOREARM_M, upper, lower);
    spare.copy(pole).negate();
    limbTurn(upper, spare, bone);
    limbTurn(lower, spare, other);
    // The wrist's turn is shared out along the forearm, as the two bones in it do.
    inverse.copy(other).invert().multiply(hand);
    const twist = 2 * Math.atan2(inverse.y, inverse.w);
    other.multiply(_twist.setFromAxisAngle(_up, (twist - TAU * Math.round(twist / TAU)) / 2));
    const arm = turns[`arm${side}`];
    const fore = turns[`fore${side}`];
    const wrist = turns[`hand${side}`];
    inverse.copy(bone).invert().multiply(other);
    arm.slerp(bone, share);
    fore.slerp(inverse, share);
    wrist.slerp(inverse.copy(other).invert().multiply(hand), share);
  };

  return {
    turns,
    hipsM,
    get phase() {
      return phase;
    },
    get strideFrac() {
      return stride;
    },
    update(dtS, input) {
      const ease = (rate: number): number => 1 - Math.exp(-rate * dtS);
      clockS += dtS;
      const goesMps = Math.abs(input.speedMps);
      speed += (goesMps - speed) * ease(12);
      if (goesMps === 0 && speed < 0.02) speed = 0;
      stride += (smooth(0.05, 0.7, goesMps) - stride) * ease(10);
      steps += ((1 - stride) * smooth(0.5, 2.2, Math.abs(input.turnRadPerS)) - steps) * ease(9);
      tablet += ((input.hands === 'tablet' ? 1 : 0) - tablet) * ease(6);
      sample += ((input.hands === 'sample' ? 1 : 0) - sample) * ease(6);
      const lengthM = strideM(speed);
      phase += (input.speedMps * dtS) / lengthM + steps * 1.5 * dtS;
      phase -= Math.floor(phase);
      const run = runShare(speed);
      // What the hands hold steadies the body as well: no more swinging about it.
      const idle = 1 - stride;
      const busy = Math.max(tablet, sample);
      const breath = Math.sin(clockS * TAU * 0.24);
      const drift = Math.sin(clockS * TAU * 0.071 + 0.8);
      const round = TAU * phase;

      // Hips: lowest as a heel lands and highest over the standing leg; running, the other way about.
      const walkBobM = -0.017 * Math.cos(2 * (round - 0.38));
      const runBobM = -0.042 * Math.cos(2 * (round - 1.07));
      const swayM = -0.02 * Math.sin(round - 0.3);
      hipsM.set(
        stride * swayM * (1 - 0.6 * run) + idle * 0.012 * drift,
        JOINTS.hips.atM[1] - lerp(0.006, lerp(0.027, 0.05, run), stride) + stride * lerp(walkBobM, runBobM, run) - 0.008 * steps,
        0,
      );
      const hipYaw = -stride * lerp(5, 8, run) * DEG * Math.cos(round);
      const hipRoll = -stride * 3.2 * DEG * Math.sin(round - 0.3) - idle * 0.9 * DEG * drift;
      const lean = -stride * lerp(2.4, 9, run) * DEG;
      hipsTurn.copy(turn('hips', lean * 0.55, hipYaw, hipRoll));

      leg('L', -1, phase, run, lengthM);
      leg('R', 1, (phase + 0.5) % 1, run, lengthM);

      // The back: the shoulders turn against the hips, and stay level over them.
      const stoop = -4 * DEG * tablet;
      turn('spine', lean * 0.3 + stoop * 0.5, -hipYaw * 0.7, -hipRoll * 0.75);
      turn('chest', lean * 0.15 + stoop * 0.5 + 0.7 * DEG * breath * idle, -hipYaw * lerp(1.1, 1.5, run), -hipRoll * 0.35);
      chestTurn.copy(hipsTurn).multiply(turns.spine).multiply(turns.chest);

      // The arms swing against the legs: the right one goes forward with the left foot. The left hand has the tablet, so it
      // swings less; running, both elbows bend.
      const swing = Math.cos(round - 0.18);
      const armRad = lerp(21, 34, run) * DEG * stride;
      const bendRad = lerp(lerp(13, 24, stride), 92, run * stride) * DEG;
      const openRad = lerp(10, 8, stride) * DEG;
      turn('armR', armRad * swing + lerp(0.02, -0.1, run * stride), 0, openRad);
      turn('foreR', bendRad + stride * 9 * DEG * swing, 0, 0);
      turn('handR', 0, 0.12, -0.04);
      turn('armL', -armRad * lerp(0.55, 0.5, run) * swing + lerp(0.02, -0.12, run * stride), 0, -(openRad + 4 * DEG));
      turn('foreL', bendRad * lerp(0.75, 1, run) - stride * 5 * DEG * swing, 0, 0);
      turn('handL', 0, 0, 0.03);
      turn('gripR', 0, 0, -0.12 - 0.5 * run * stride - 0.62 * sample);
      turn('gripL', 0, 0, 0.1);

      if (busy > 0.001) {
        // The tablet, on the left palm in front of the chest, its screen turned up to the face; lower while a sample is up.
        const lowM = 0.09 * smooth(0, 1, sample);
        end.set(0.075, -0.185 - lowM, -0.235);
        pole.set(-0.55, -1, 0.35).normalize();
        handTurn(_fingers.set(0.28, 0.12, -1).normalize(), _side.set(0.12, 0.9, 0.52), _hand);
        reach('L', Math.min(1, tablet + sample), _hand);
      }
      if (tablet > 0.001) {
        // The right hand's finger over the screen: three taps, then a rest.
        const beat = (clockS * 0.62) % 1;
        const tap = beat < 0.6 ? Math.max(0, Math.sin((beat / 0.2) * TAU)) : 0;
        const along = Math.floor(clockS * 0.62) % 3;
        end.set(-0.085, -0.045 - 0.022 * tap, -0.3 - 0.022 * along);
        pole.set(0.75, -1, 0.3).normalize();
        handTurn(_fingers.set(-0.55, -0.62, -0.55).normalize(), _side.set(0.35, 0.75, -0.2), _hand);
        reach('R', tablet, _hand);
      }
      if (sample > 0.001) {
        // The sample up beside the face, where the camera behind them sees it too, turned to and fro to see what is in it.
        const tilt = 0.26 * Math.sin(clockS * 1.7);
        end.set(0.1, 0.155 + 0.008 * Math.sin(clockS * 1.1), -0.32);
        pole.set(0.9, -1, 0.1).normalize();
        handTurn(_fingers.set(-0.22, 0.12, -1).normalize(), _side.set(1, 0.12 + tilt, 0), _hand);
        reach('R', sample, _hand);
      }

      // The head keeps level and looks where it is told; what the shoulders do under it does not show.
      const down = 27 * DEG * tablet * (1 - 0.35 * smooth(-0.2, 0.9, Math.sin(clockS * 0.9)));
      const wantYaw = clamp(lerp(lerp(input.lookYawRad, -0.06, tablet * 0.7), SAMPLE_YAW_RAD, sample) + idle * (1 - busy) * 0.1 * Math.sin(clockS * 0.43), -1.15, 1.15);
      const wantPitch = clamp(lerp(input.lookPitchRad, 0.0, sample) - down + idle * (1 - busy) * 0.03 * Math.sin(clockS * 0.31 + 1), -0.75, 0.6);
      lookYaw += (wantYaw - lookYaw) * ease(7);
      lookPitch += (wantPitch - lookPitch) * ease(7);
      bone.setFromEuler(euler.set(lookPitch, -lookYaw, 0, 'YXZ'));
      bone.premultiply(inverse.copy(chestTurn).invert());
      turns.neck.identity().slerp(bone, 0.4);
      turns.head.copy(inverse.copy(turns.neck).invert()).multiply(bone);
    },
  };
}

/** The sample is held this far round to the right: where the eyes follow it. */
const SAMPLE_YAW_RAD = 0.6;

const _up = new THREE.Vector3(0, 1, 0);
const _twist = new THREE.Quaternion();
const _fingers = new THREE.Vector3();
const _side = new THREE.Vector3();
const _hand = new THREE.Quaternion();
