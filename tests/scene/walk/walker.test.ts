import { describe, expect, it } from 'vitest';
import { createWalker, headingOf, RUN_MPS, WALK_MPS, wrapRad, type RouteEnd } from '../../../src/scene/walk/walker';
import { findRoute } from '../../../src/scene/walk/route';
import { BODY_RADIUS_M, createWalkGrid, NO_OWNER } from '../../../src/scene/walk/walkGrid';

// How the inspector gets about (phase 33): the keys' velocity, the turning, the walls and the routes they follow alone.

const DT_S = 1 / 60;
const grid = () => createWalkGrid({ xMinM: -20, xMaxM: 20, zMinM: -20, zMaxM: 20 });

describe('headings', () => {
  it('count clockwise from north (−z), as on the map', () => {
    expect(headingOf(0, -1)).toBeCloseTo(0);
    expect(headingOf(1, 0)).toBeCloseTo(Math.PI / 2);
    expect(Math.abs(headingOf(0, 1))).toBeCloseTo(Math.PI);
    expect(headingOf(-1, 0)).toBeCloseTo(-Math.PI / 2);
    expect(wrapRad(1.5 * Math.PI)).toBeCloseTo(-Math.PI / 2);
  });
});

describe('the walker', () => {
  it('gets up to a walk, covers its metres and turns the way it goes', () => {
    const walker = createWalker(grid());
    walker.place(0, 0, 0);
    for (let i = 0; i < 120; i++) walker.update(DT_S, WALK_MPS, 0, null);
    expect(walker.speedMps).toBeCloseTo(WALK_MPS, 3);
    // Two seconds at 1.5 m/s, less what getting up to speed cost: v² ÷ 2a = 0.14 m.
    expect(walker.at.xM).toBeCloseTo(2 * WALK_MPS - WALK_MPS ** 2 / 16, 1);
    expect(walker.walkedM).toBeCloseTo(walker.at.xM, 3);
    expect(walker.headingRad).toBeCloseTo(Math.PI / 2, 2);
  });

  it('stops within a stride when the key is let go, and then turns to what it should face', () => {
    const walker = createWalker(grid());
    walker.place(0, 0, 0);
    for (let i = 0; i < 60; i++) walker.update(DT_S, 0, -RUN_MPS, null);
    const fromZM = walker.at.zM;
    for (let i = 0; i < 60; i++) walker.update(DT_S, 0, 0, Math.PI);
    expect(fromZM - walker.at.zM).toBeLessThan(0.8);
    expect(walker.speedMps).toBe(0);
    expect(Math.abs(walker.headingRad)).toBeCloseTo(Math.PI, 1);
  });

  it('does not run on the spot against a wall', () => {
    const floor = grid();
    floor.markBox('still', 2, 2.4, 0, 3, -20, 20, NO_OWNER);
    const walker = createWalker(floor);
    walker.place(0, 0, 0);
    for (let i = 0; i < 180; i++) walker.update(DT_S, RUN_MPS, 0, null);
    expect(walker.at.xM).toBeCloseTo(2 - BODY_RADIUS_M, 2);
    expect(walker.speedMps).toBeLessThan(0.2);
  });

  it('slips round a tank met almost head-on, and stops at a machine too wide for that', () => {
    const round = grid();
    for (let i = 0; i < 720; i++) round.markPoint('still', 1.4 * Math.cos((i * Math.PI) / 360), 1, 1.4 * Math.sin((i * Math.PI) / 360), NO_OWNER);
    const walker = createWalker(round);
    walker.place(-4, 0.3, 0);
    for (let i = 0; i < 480 && walker.at.xM < 3; i++) walker.update(DT_S, WALK_MPS, 0, null);
    expect(walker.at.xM).toBeGreaterThan(2.9);

    const wide = grid();
    wide.markBox('still', 0, 1, 0, 2, -4, 4, NO_OWNER);
    const other = createWalker(wide);
    other.place(-4, 0.3, 0);
    for (let i = 0; i < 480; i++) other.update(DT_S, WALK_MPS, 0, null);
    expect(other.at.xM).toBeLessThan(0);
    expect(other.at.zM).toBeCloseTo(0.3, 1);
  });

  it('follows a route to its end, at a jog while it is far, on any frame rate', () => {
    for (const dtS of [1 / 60, 0.1]) {
      const floor = grid();
      floor.markBox('still', -0.2, 0.2, 0, 3, -20, 8, NO_OWNER);
      const walker = createWalker(floor);
      walker.place(-10, -5, 0);
      const to = { xM: 10, zM: -5 };
      walker.follow(findRoute(floor, walker.at, [to]));
      let ended: RouteEnd | null = null;
      let fastest = 0;
      let frames = 0;
      while (ended === null && frames < 60 / dtS) {
        ended = walker.update(dtS, 0, 0, null);
        fastest = Math.max(fastest, walker.speedMps);
        frames++;
      }
      expect(ended).toBe('arrived');
      expect(Math.hypot(walker.at.xM - to.xM, walker.at.zM - to.zM)).toBeLessThan(0.1);
      expect(fastest).toBeCloseTo(RUN_MPS, 1);
      expect(walker.route).toBeNull();
      expect(walker.leftM()).toBe(0);
    }
  });

  it('gives up the route as soon as a key is pressed', () => {
    const walker = createWalker(grid());
    walker.place(0, 0, 0);
    walker.follow([{ xM: 10, zM: 0 }]);
    expect(walker.update(DT_S, 0, 0, null)).toBeNull();
    expect(walker.route).not.toBeNull();
    walker.update(DT_S, 0, -WALK_MPS, null);
    expect(walker.route).toBeNull();
  });

  it('says when something has shut its way', () => {
    const floor = grid();
    const walker = createWalker(floor);
    walker.place(0, 0, 0);
    walker.follow([{ xM: 10, zM: 0 }]);
    floor.markBox('moving', 3, 4, 0, 2, -20, 20, NO_OWNER);
    let ended: RouteEnd | null = null;
    for (let i = 0; i < 600 && ended === null; i++) ended = walker.update(DT_S, 0, 0, null);
    expect(ended).toBe('stuck');
    expect(walker.at.xM).toBeLessThan(3);
  });

  it('faces the way the camera looks while it sidesteps', () => {
    const walker = createWalker(grid());
    walker.place(0, 0, 0);
    for (let i = 0; i < 60; i++) walker.update(DT_S, WALK_MPS, 0, 0, true);
    expect(walker.at.xM).toBeGreaterThan(1);
    expect(walker.headingRad).toBeCloseTo(0, 2);
  });
});
