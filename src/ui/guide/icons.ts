// The guide's buttons in line drawings (phase 35).
import { drawIcon, redrawIcon } from '../icons';

const PATHS = {
  back: 'M5 4.5 V15.5 M15.5 4.5 L8 10 L15.5 15.5 Z',
  next: 'M15 4.5 V15.5 M4.5 4.5 L12 10 L4.5 15.5 Z',
  pause: 'M7 4.5 V15.5 M13 4.5 V15.5',
  play: 'M6 4 L15.5 10 L6 16 Z',
  sound: 'M3 7.6 H6 L10 4.2 V15.8 L6 12.4 H3 Z M12.6 7.4 A3.7 3.7 0 0 1 12.6 12.6 M14.9 5.2 A6.8 6.8 0 0 1 14.9 14.8',
  silent: 'M3 7.6 H6 L10 4.2 V15.8 L6 12.4 H3 Z M13 7.8 L17.4 12.2 M17.4 7.8 L13 12.2',
} as const;

export type GuideIcon = keyof typeof PATHS;

export const createIcon = (id: GuideIcon): SVGSVGElement => drawIcon(id, PATHS[id]);
export const setIcon = (svg: SVGSVGElement, id: GuideIcon): void => redrawIcon(svg, id, PATHS[id]);
