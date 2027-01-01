// The soft change from one picture of the 3D view to the next (phase 37, D54): the picture that stood is copied before the
// next is drawn, lies over the view for less than half a second, and is out of the way afterwards. With motion reduced
// there is none. What a browser makes of it is the browser tests'.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPictureFade, type PictureFade } from '../../src/scene/fade';
import { stubMatchMedia } from './browserStubs';

interface FakeFading {
  cancel: ReturnType<typeof vi.fn>;
  onfinish: (() => void) | null;
}
const log: string[] = [];
let fadings: FakeFading[];
let copies: { hidden: boolean; className: string; width: number; height: number; removed: boolean }[];
let shown: { widthPx: number; heightPx: number };
let fade: PictureFade;

const open = (lessMotion = false): void => {
  log.length = 0;
  fadings = [];
  copies = [];
  shown = { widthPx: 800, heightPx: 450 };
  stubMatchMedia((query) => lessMotion && query.includes('reduced-motion'));
  vi.stubGlobal('document', {
    createElement: () => {
      const copy = {
        hidden: false,
        className: '',
        width: 0,
        height: 0,
        removed: false,
        setAttribute: () => {},
        getContext: () => ({ drawImage: (_: unknown, ...at: number[]) => log.push(`copy ${at.join(' ')}`) }),
        animate: (frames: { opacity: number }[], { duration }: { duration: number }) => {
          log.push(`fade ${frames.map(({ opacity }) => opacity).join(' to ')}`);
          expect(duration).toBeLessThan(500);
          const fading: FakeFading = { cancel: vi.fn(), onfinish: null };
          fadings.push(fading);
          return fading;
        },
        remove: () => {
          copy.removed = true;
        },
      };
      copies.push(copy);
      return copy;
    },
  });
  const canvas = {
    get clientWidth() {
      return shown.widthPx;
    },
    get clientHeight() {
      return shown.heightPx;
    },
    after: () => log.push('laid over'),
  };
  fade = createPictureFade(canvas as unknown as HTMLCanvasElement);
};
beforeEach(() => open());
afterEach(() => vi.unstubAllGlobals());
const cut = (): void => fade.from(() => log.push('draw'));

describe('the fade between two pictures', () => {
  it('copies the picture that stands, right after drawing it, and lets the copy fade', () => {
    expect(copies).toEqual([]); // nothing is made before it is needed
    cut();
    expect(log).toEqual(['laid over', 'draw', 'copy 0 0 800 450', 'fade 1 to 0']);
    expect(copies).toMatchObject([{ className: 'scene-fade', width: 800, height: 450, hidden: false }]);
    fadings[0]?.onfinish?.();
    expect(copies[0]?.hidden).toBe(true);
  });

  it('takes one copy for all, at the size the view has then, and lets the last cut win', () => {
    cut();
    shown = { widthPx: 1280, heightPx: 720 };
    cut();
    expect(copies).toMatchObject([{ width: 1280, height: 720, hidden: false }]);
    expect(fadings[0]?.cancel).toHaveBeenCalledTimes(1);
    expect(fadings[1]?.cancel).not.toHaveBeenCalled();
  });

  it('does nothing where motion is to be less, or where nothing is shown', () => {
    shown = { widthPx: 0, heightPx: 0 };
    cut();
    open(true);
    cut();
    expect(log).toEqual([]);
    fade.dispose();
  });

  it('leaves nothing behind', () => {
    cut();
    fade.dispose();
    expect(fadings[0]?.cancel).toHaveBeenCalledTimes(1);
    expect(copies[0]?.removed).toBe(true);
  });
});
