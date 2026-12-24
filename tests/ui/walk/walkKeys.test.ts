// The walk's controls without a page (phase 33, D40): which key does what, and what the 3D view gets to read of them. The
// drag, the wheel and the stick's thumb are the browser tests' (e2e/walk.spec.ts).
import { describe, expect, it } from 'vitest';
import { createWalkLink } from '../../../src/contracts';
import { commandOf, createSteering, isMoveKey, stickPush } from '../../../src/ui/walk/walkKeys';

const setUp = () => {
  const { input } = createWalkLink();
  return { input, steering: createSteering(input) };
};

describe('the keys', () => {
  it('that do something once go by their letter, in either case', () => {
    expect(['e', 'E', 'Enter', 'Escape', 'g', 'M', 'v', 'h', '?', 'f', 'l'].map(commandOf)).toEqual(['act', 'act', 'act', 'back', 'go', 'board', 'camera', 'hints', 'hints', 'screen', 'look']);
  });

  it('leave the clock its own: Space and the digits are no keys of the walk', () => {
    for (const key of [' ', '1', '2', '3', '4', '5', 'Tab', 'w']) expect(commandOf(key), key).toBeNull();
    for (const code of ['Space', 'Digit1', 'KeyE', 'Tab']) expect(isMoveKey(code), code).toBe(false);
  });
});

describe('leading the inspector', () => {
  it('goes by the keys\' places, letters and arrows alike', () => {
    const { input, steering } = setUp();
    steering.hold('KeyW');
    expect([input.forwardFrac, input.rightFrac, input.run]).toEqual([1, 0, false]);
    steering.hold('ArrowUp'); // both hands: no faster
    expect(input.forwardFrac).toBe(1);
    steering.release('KeyW');
    expect(input.forwardFrac).toBe(1);
    steering.release('ArrowUp');
    expect(input.forwardFrac).toBe(0);
    steering.hold('ArrowDown');
    steering.hold('ShiftLeft');
    expect([input.forwardFrac, input.run]).toEqual([-1, true]);
  });

  it('is no faster on a slant than straight ahead', () => {
    const { input, steering } = setUp();
    steering.hold('KeyW');
    steering.hold('KeyD');
    expect(Math.hypot(input.forwardFrac, input.rightFrac)).toBeCloseTo(1);
    expect(input.forwardFrac).toBeCloseTo(input.rightFrac);
  });

  it('stands still between two opposite keys', () => {
    const { input, steering } = setUp();
    for (const code of ['KeyA', 'KeyD', 'ArrowUp', 'KeyS', 'ArrowLeft', 'ArrowRight']) steering.hold(code);
    expect([input.forwardFrac, input.rightFrac, input.turnFrac]).toEqual([0, 0, 0]);
    steering.release('ArrowLeft');
    expect(input.turnFrac).toBe(1);
  });

  it('takes no notice of any other key, held or let go', () => {
    const { input, steering } = setUp();
    steering.hold('KeyQ');
    steering.release('KeyW');
    expect(input).toEqual(createWalkLink().input);
  });

  it('lets go of everything at once, a drag not yet read included', () => {
    const { input, steering } = setUp();
    steering.hold('KeyW');
    steering.stick({ rightFrac: 0.4, forwardFrac: 0, run: true });
    input.lookYawRad = 0.3;
    input.zoomSteps = 2;
    steering.letGo();
    expect(input).toEqual(createWalkLink().input);
    steering.release('KeyW'); // the key comes up later
    steering.hold('KeyD');
    expect([input.forwardFrac, input.rightFrac]).toEqual([0, 1]);
  });
});

describe('the stick', () => {
  it('is pushed by its share of the way to the rim, up for forward', () => {
    expect(stickPush(0, -30, 60)).toEqual({ rightFrac: 0, forwardFrac: 0.5, run: false });
    expect(stickPush(15, 0, 60)).toEqual({ rightFrac: 0.25, forwardFrac: 0, run: false });
  });

  it('is full out at the rim, and well beyond it runs', () => {
    const rim = stickPush(48, -36, 60);
    expect(Math.hypot(rim.rightFrac, rim.forwardFrac)).toBeCloseTo(1);
    expect(rim.run).toBe(false);
    const beyond = stickPush(96, -72, 60);
    expect(beyond.rightFrac).toBeCloseTo(0.8);
    expect(beyond.forwardFrac).toBeCloseTo(0.6);
    expect(beyond.run).toBe(true);
  });

  it('gives a slow walk that a key makes a full one', () => {
    const { input, steering } = setUp();
    steering.stick(stickPush(0, -18, 60));
    expect(input.forwardFrac).toBeCloseTo(0.3);
    steering.hold('KeyW');
    expect(input.forwardFrac).toBe(1);
    steering.stick(null);
    steering.release('KeyW');
    expect(input.forwardFrac).toBe(0);
  });
});
