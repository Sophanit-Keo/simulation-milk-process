// A soft change from one picture of the 3D view to the next (phase 37, D54): a copy of the picture that stood lies over the
// view and fades, while the next one is already drawn under it. A guided tour cuts so between the guide and the close-ups,
// and from the dark theme's room to the day in the hall. With motion reduced the picture changes at once.

const FADE_MS = 420;

export interface PictureFade {
  /** Call before the scene or the camera changes; `draw` draws the picture that stands. */
  from(draw: () => void): void;
  dispose(): void;
}

export function createPictureFade(canvas: HTMLCanvasElement): PictureFade {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  /** Made with the first fade: most visits have none. */
  let copy: HTMLCanvasElement | null = null;
  let fading: Animation | null = null;
  return {
    from(draw) {
      const { clientWidth: widthPx, clientHeight: heightPx } = canvas;
      if (reducedMotion.matches || !widthPx || !heightPx) return;
      if (!copy) {
        copy = document.createElement('canvas');
        copy.className = 'scene-fade';
        copy.setAttribute('aria-hidden', 'true');
        canvas.after(copy);
      }
      const pen = copy.getContext('2d');
      if (!pen) return;
      // In CSS pixels, not the screen's finer ones: nobody sees that in a picture that is going.
      copy.width = widthPx;
      copy.height = heightPx;
      // Drawn anew, and copied in the same breath: WebGL keeps no picture once the browser has shown it.
      draw();
      pen.drawImage(canvas, 0, 0, widthPx, heightPx);
      fading?.cancel();
      copy.hidden = false;
      const shown = copy;
      fading = copy.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: 'ease-in-out' });
      fading.onfinish = () => {
        shown.hidden = true;
      };
    },
    dispose() {
      fading?.cancel();
      copy?.remove();
    },
  };
}
