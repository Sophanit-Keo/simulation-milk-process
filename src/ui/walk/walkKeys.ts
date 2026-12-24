// How the viewer leads the inspector (phase 33, D40): keys, a drag or the mouse to look round, the wheel for the
// camera's distance, and on a touch screen a stick. Every one of them ends in the link's WalkInput, which the 3D view
// reads each frame; the keys that do something once (E, G, M …) are handed to the HUD.
import type { WalkInput } from '../../contracts';
import { releaseWalkInput } from '../../contracts';
import { el } from '../dom';

export type WalkCommandId = 'act' | 'back' | 'go' | 'board' | 'camera' | 'hints' | 'screen' | 'look';

/** By the letter on the key, whatever the layout. */
const COMMAND_KEYS: Readonly<Record<string, WalkCommandId>> = {
  e: 'act',
  enter: 'act',
  escape: 'back',
  g: 'go',
  m: 'board',
  v: 'camera',
  h: 'hints',
  '?': 'hints',
  f: 'screen',
  l: 'look',
};
export const commandOf = (key: string): WalkCommandId | null => COMMAND_KEYS[key.toLowerCase()] ?? null;

type Move = 'forward' | 'back' | 'left' | 'right' | 'turnLeft' | 'turnRight' | 'run';
/** By the key's place, so that W A S D lie under the left hand on every layout (Z Q S D in French). */
const MOVE_KEYS: Readonly<Record<string, Move>> = {
  KeyW: 'forward',
  ArrowUp: 'forward',
  KeyS: 'back',
  ArrowDown: 'back',
  KeyA: 'left',
  KeyD: 'right',
  ArrowLeft: 'turnLeft',
  ArrowRight: 'turnRight',
  ShiftLeft: 'run',
  ShiftRight: 'run',
};
export const isMoveKey = (code: string): boolean => code in MOVE_KEYS;

/** The stick's push from its middle, in its radii: full out at the rim, and beyond it a run. */
export function stickPush(dxPx: number, dyPx: number, radiusPx: number): { rightFrac: number; forwardFrac: number; run: boolean } {
  const pushed = Math.hypot(dxPx, dyPx) / radiusPx;
  const scale = pushed > 1 ? 1 / (pushed * radiusPx) : 1 / radiusPx;
  return { rightFrac: dxPx * scale, forwardFrac: -dyPx * scale + 0, run: pushed > RUN_BEYOND };
}
const RUN_BEYOND = 1.15;

export interface Steering {
  hold(code: string): void;
  release(code: string): void;
  stick(push: { rightFrac: number; forwardFrac: number; run: boolean } | null): void;
  /** Lets go of everything, the drag and the wheel included. */
  letGo(): void;
}

/** Turns held keys and the stick into WalkInput. Opposite keys cancel, and a slanted way is no faster than a straight one. */
export function createSteering(input: WalkInput): Steering {
  const held = new Set<string>();
  let push: { rightFrac: number; forwardFrac: number; run: boolean } | null = null;
  const has = (move: Move): number => ([...held].some((code) => MOVE_KEYS[code] === move) ? 1 : 0);
  const write = (): void => {
    const right = has('right') - has('left') + (push?.rightFrac ?? 0);
    const forward = has('forward') - has('back') + (push?.forwardFrac ?? 0);
    const length = Math.max(1, Math.hypot(right, forward));
    input.rightFrac = right / length;
    input.forwardFrac = forward / length;
    input.turnFrac = has('turnRight') - has('turnLeft');
    input.run = has('run') === 1 || (push?.run ?? false);
  };
  return {
    hold(code) {
      if (!isMoveKey(code) || held.has(code)) return;
      held.add(code);
      write();
    },
    release(code) {
      if (held.delete(code)) write();
    },
    stick(next) {
      push = next;
      write();
    },
    letGo() {
      held.clear();
      push = null;
      releaseWalkInput(input);
    },
  };
}

/** A drag across a 1,280 px window turns the view all but once round. */
const LOOK_RAD_PER_PX = 0.0045;
/** A mouse wheel's notch is 100 px in most browsers, 3 lines in the rest. */
const WHEEL_PX = 100;
const LINE_PX = 100 / 3;
/** Focus in one of these keeps its letters. */
const TEXT_TAKERS = 'input:not([type="range"]), select, textarea, [contenteditable]:not([contenteditable="false"])';
/** What is open over the walk keeps its keys: a dialog, the scenario menu. */
const KEY_KEEPERS = 'dialog[open], [role="menu"]';

export interface WalkKeysOptions {
  input: WalkInput;
  /** The 3D view: a drag on it looks round. */
  viewport: HTMLElement;
  /** The walk has the keys. */
  active(): boolean;
  /** The inspector may be led: no board is open over the plant. */
  leading(): boolean;
  press(command: WalkCommandId): void;
  /** The mouse look has begun or ended. */
  onLook(on: boolean): void;
  signal: AbortSignal;
}

export interface WalkKeys {
  readonly steering: Steering;
  /** The mouse turns the view without a button held (pointer lock), where the browser can. */
  look(on: boolean): void;
  readonly looking: boolean;
}

export function bindWalkKeys({ input, viewport, active, leading, press, onLook, signal }: WalkKeysOptions): WalkKeys {
  const steering = createSteering(input);
  const doc = viewport.ownerDocument;
  const win = doc.defaultView ?? window;
  const looking = (): boolean => doc.pointerLockElement === viewport;

  // First of all listeners (capture, on the window): a key the walk takes is marked, and the HUD leaves it alone.
  win.addEventListener(
    'keydown',
    (event) => {
      if (!active() || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(KEY_KEEPERS) || target?.closest(TEXT_TAKERS)) return;
      if (isMoveKey(event.code)) {
        if (!leading()) return;
        event.preventDefault();
        steering.hold(event.code);
        return;
      }
      const command = commandOf(event.key);
      // Enter on a button presses the button.
      if (!command || (event.key === 'Enter' && target?.closest('button, a, summary'))) return;
      event.preventDefault();
      if (!event.repeat) press(command);
    },
    { capture: true, signal },
  );
  win.addEventListener('keyup', (event) => steering.release(event.code), { capture: true, signal });
  // A key let go of in another window is never heard of here.
  win.addEventListener('blur', () => steering.letGo(), { signal });
  doc.addEventListener('visibilitychange', () => doc.hidden && steering.letGo(), { signal });

  let drag: { id: number; xPx: number; yPx: number } | null = null;
  viewport.addEventListener(
    'pointerdown',
    (event) => {
      if (!active() || !leading() || looking() || drag || (event.pointerType === 'mouse' && event.button !== 0)) return;
      drag = { id: event.pointerId, xPx: event.clientX, yPx: event.clientY };
    },
    { signal },
  );
  win.addEventListener(
    'pointermove',
    (event) => {
      if (!active() || looking() || drag?.id !== event.pointerId) return;
      input.lookYawRad += (event.clientX - drag.xPx) * LOOK_RAD_PER_PX;
      input.lookPitchRad -= (event.clientY - drag.yPx) * LOOK_RAD_PER_PX;
      drag.xPx = event.clientX;
      drag.yPx = event.clientY;
    },
    { signal },
  );
  // A locked mouse has no place, only movements, and a mouse event is where every browser tells them.
  win.addEventListener(
    'mousemove',
    (event) => {
      if (!active() || !looking()) return;
      input.lookYawRad += event.movementX * LOOK_RAD_PER_PX;
      input.lookPitchRad -= event.movementY * LOOK_RAD_PER_PX;
    },
    { signal },
  );
  for (const type of ['pointerup', 'pointercancel'] as const) {
    win.addEventListener(type, (event) => void (drag?.id === event.pointerId && (drag = null)), { signal });
  }
  viewport.addEventListener(
    'wheel',
    (event) => {
      if (!active()) return;
      event.preventDefault(); // no page scroll, nor the page's zoom
      const px = event.deltaMode === WheelEvent.DOM_DELTA_LINE ? event.deltaY * LINE_PX : event.deltaY;
      input.zoomSteps += Math.max(-1, Math.min(1, px / WHEEL_PX));
    },
    { passive: false, signal },
  );

  doc.addEventListener('pointerlockchange', () => onLook(looking()), { signal });
  signal.addEventListener('abort', () => steering.letGo(), { once: true });

  return {
    steering,
    get looking() {
      return looking();
    },
    look(on) {
      if (on === looking()) return;
      if (!on) doc.exitPointerLock();
      else if (typeof viewport.requestPointerLock === 'function') {
        // A promise in newer browsers; refused, the drag still looks round.
        void Promise.resolve(viewport.requestPointerLock()).catch(() => {});
      }
    },
  };
}

/** The stick for a thumb, bottom left on a touch screen. */
export function createStick(steering: Steering, signal: AbortSignal): HTMLElement {
  const root = el('div', 'walk-stick');
  root.dataset.testid = 'walk-stick';
  root.setAttribute('aria-hidden', 'true'); // the keys and "Take me there" do the same
  const knob = el('i', 'walk-knob');
  root.append(knob);
  let thumb: number | null = null;
  const move = (event: PointerEvent): void => {
    const box = root.getBoundingClientRect();
    const radiusPx = box.width / 2;
    const push = stickPush(event.clientX - box.left - radiusPx, event.clientY - box.top - radiusPx, radiusPx);
    steering.stick(push);
    root.dataset.run = String(push.run);
    knob.style.transform = `translate(${(push.rightFrac * radiusPx * 0.6).toFixed(1)}px, ${(-push.forwardFrac * radiusPx * 0.6).toFixed(1)}px)`;
  };
  const letGo = (event: PointerEvent): void => {
    if (event.pointerId !== thumb) return;
    thumb = null;
    steering.stick(null);
    root.dataset.run = 'false';
    knob.style.transform = '';
  };
  root.addEventListener(
    'pointerdown',
    (event) => {
      if (thumb !== null) return;
      event.preventDefault();
      thumb = event.pointerId;
      root.setPointerCapture(thumb);
      move(event);
    },
    { signal },
  );
  root.addEventListener('pointermove', (event) => event.pointerId === thumb && move(event), { signal });
  root.addEventListener('pointerup', letGo, { signal });
  root.addEventListener('pointercancel', letGo, { signal });
  return root;
}
