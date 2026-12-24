// The viewer's eyes on the QA walk (phase 33, D40): behind the inspector's shoulder or in their head, never beyond a wall.
import * as THREE from 'three';
import { beforeEach, describe, expect, it } from 'vitest';
import { createWalkEyes, FOLLOW_M, type WalkEyes, type WalkSubject } from '../../../src/scene/walk/cameras';
import { createWalkGrid, NO_OWNER, type WalkGrid } from '../../../src/scene/walk/walkGrid';

const DT_S = 1 / 30;
let grid: WalkGrid;
let camera: THREE.PerspectiveCamera;
let eyes: WalkEyes;
let subject: WalkSubject;

const wall = (xMinM: number, xMaxM: number, zMinM: number, zMaxM: number, topM = 3): void => grid.markBox('still', xMinM, xMaxM, 0, topM, zMinM, zMaxM, NO_OWNER);
const see = (seconds: number, still = false): void => {
  for (let i = 0; i < Math.round(seconds / DT_S); i++) eyes.update(DT_S, subject, still);
};
const { hypot } = Math;
/** How far the camera is from them on the floor plan. */
const offM = (): number => hypot(camera.position.x - subject.at.xM, camera.position.z - subject.at.zM);
/** Where the camera looks: clockwise from north. */
const looksRad = (): number => {
  const to = camera.getWorldDirection(new THREE.Vector3());
  return Math.atan2(to.x, -to.z);
};

beforeEach(() => {
  grid = createWalkGrid({ xMinM: -15, xMaxM: 15, zMinM: -15, zMaxM: 15 });
  camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 400);
  camera.position.set(0, 50, 60);
  eyes = createWalkEyes(camera, grid);
  subject = { at: { xM: 0, zM: 0 }, headingRad: 0, eyeM: new THREE.Vector3(0, 1.6, 0), swingPerS: 0, inspecting: false };
});

describe('the camera behind them', () => {
  it('stands a few steps back, above their shoulder, and looks the way it is turned', () => {
    eyes.begin(0, true);
    see(1);
    expect(camera.position.z).toBeGreaterThan(FOLLOW_M * 0.85);
    expect(camera.position.y).toBeGreaterThan(1.7);
    expect(camera.position.y).toBeLessThan(3);
    expect(looksRad()).toBeCloseTo(0, 2);
    eyes.turn(Math.PI / 2, 0, 0);
    see(1);
    // Looking east, it stands west of them.
    expect(camera.position.x).toBeLessThan(-FOLLOW_M * 0.85);
    expect(looksRad()).toBeCloseTo(Math.PI / 2, 2);
  });

  it('comes closer rather than stand in a wall or beyond it, and goes back when there is room again', () => {
    eyes.begin(0, true);
    see(1);
    const freeM = offM();
    wall(-3, 3, 1.6, 1.9);
    see(DT_S);
    expect(camera.position.z).toBeLessThan(1.6);
    grid.clear('still');
    see(2);
    expect(offM()).toBeCloseTo(freeM, 1);
  });

  it('looks over what is low', () => {
    eyes.begin(0, true);
    see(1);
    const freeM = offM();
    wall(-3, 3, 1.6, 1.9, 1);
    see(1);
    expect(offM()).toBeCloseTo(freeM, 1);
  });

  it('is moved out and in by the wheel, within limits', () => {
    eyes.begin(0, true);
    see(1);
    const middleM = offM();
    eyes.turn(0, 0, 30);
    see(2);
    const farM = offM();
    eyes.turn(0, 0, -60);
    see(2);
    const nearM = offM();
    expect(farM).toBeGreaterThan(middleM + 2);
    expect(farM).toBeLessThan(7.5);
    expect(nearM).toBeLessThan(middleM - 1);
    expect(nearM).toBeGreaterThan(1.3);
  });

  it('swings round behind them, but not while the viewer looks about', () => {
    eyes.begin(0, true);
    subject.headingRad = 1;
    subject.swingPerS = 2;
    eyes.turn(0.0001, 0, 0);
    see(0.5);
    expect(eyes.viewRad).toBeCloseTo(0, 2);
    see(5);
    expect(eyes.viewRad).toBeCloseTo(1, 1);
  });

  it('hides them only when it is pushed up against them', () => {
    eyes.begin(0, true);
    see(1);
    expect(eyes.tooClose).toBe(false);
    wall(-3, 3, 0.4, 0.7);
    see(1);
    expect(eyes.tooClose).toBe(true);
  });
});

describe('beside a machine they inspect', () => {
  beforeEach(() => {
    subject.inspecting = true;
    subject.swingPerS = 2.2;
  });

  it('it stays behind them where there is room', () => {
    eyes.begin(0, true);
    see(3);
    expect(looksRad()).toBeCloseTo(0, 1);
  });

  it('it goes round to a side with room where a wall is close behind, and sees them', () => {
    // They stand in a lane 1.2 m wide, facing one side of it.
    wall(-8, 8, 0.7, 1);
    wall(-8, 8, -1.2, -0.9);
    eyes.begin(0, true);
    see(3);
    expect(Math.abs(looksRad())).toBeGreaterThan(0.7);
    expect(offM()).toBeGreaterThan(1.2);
    expect(eyes.tooClose).toBe(false);
    // The card closed, it goes back behind them.
    subject.inspecting = false;
    see(4);
    expect(looksRad()).toBeCloseTo(0, 1);
  });

  it('it makes the best of a corner with no room at all', () => {
    for (const [x0, x1, z0, z1] of [[-3, 3, 0.7, 1], [-3, 3, -1.2, -0.9], [0.7, 1, -3, 3], [-1, -0.7, -3, 3]]) wall(x0, x1, z0, z1);
    eyes.begin(0, true);
    see(3);
    expect(Math.abs(camera.position.x)).toBeLessThan(0.7);
    expect(camera.position.z).toBeLessThan(0.7);
  });
});

describe('through their own eyes', () => {
  it('it is where their eyes are, and may look further up and down', () => {
    eyes.begin(0, true);
    see(0.5);
    eyes.show('first', true);
    see(0.5);
    expect(eyes.camera).toBe('first');
    expect(camera.position.x).toBeCloseTo(0);
    expect(camera.position.y).toBeCloseTo(1.6);
    expect(camera.position.z).toBeCloseTo(0);
    eyes.turn(0, 3, 0);
    see(DT_S);
    const upRad = eyes.pitchRad;
    eyes.show('follow', true);
    eyes.turn(0, 3, 0);
    expect(eyes.pitchRad).toBeLessThan(upRad);
    // It backs out of their head: they are hidden until it has.
    expect(eyes.tooClose).toBe(true);
    see(1.5);
    expect(eyes.tooClose).toBe(false);
  });

  it('it does not bob with the steps for a viewer who asked for less motion', () => {
    eyes.begin(0, true);
    eyes.show('first', true);
    see(0.5, true);
    const heights: number[] = [];
    for (let i = 0; i < 60; i++) {
      subject.eyeM = new THREE.Vector3(0, 1.6 + 0.03 * Math.sin(i), 0);
      eyes.update(DT_S, subject, true);
      heights.push(camera.position.y);
    }
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.01);
  });
});

describe('the change from one to the other', () => {
  it('takes a moment, without a jump, unless less motion is asked for', () => {
    eyes.begin(0, false);
    const before = camera.position.clone();
    see(DT_S);
    expect(camera.position.distanceTo(before)).toBeLessThan(1);
    see(3);
    expect(offM()).toBeLessThan(4);
    const behind = camera.position.clone();
    eyes.show('first', false);
    see(DT_S);
    expect(camera.position.distanceTo(behind)).toBeLessThan(0.5);
    see(1);
    expect(camera.position.z).toBeCloseTo(0, 2);
    eyes.show('follow', true);
    see(DT_S);
    expect(camera.position.z).toBeGreaterThan(0.3);
  });

  it('keeps enough of the plant in view on an upright phone', () => {
    camera.aspect = 9 / 19;
    eyes.begin(0, true);
    see(0.1);
    const uprightDeg = camera.fov;
    camera.aspect = 16 / 9;
    see(0.1);
    expect(uprightDeg).toBeGreaterThan(camera.fov);
  });
});
