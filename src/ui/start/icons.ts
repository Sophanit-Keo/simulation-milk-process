// What each line fills, in line drawings (phase 36): the milk's brick pack, the yogurt's cup, the condensed milk's can.
import type { LineId } from '../../contracts';
import { drawIcon } from '../icons';

const PATHS: Readonly<Record<LineId, string>> = {
  uht: 'M4 6.5 H12.5 V17.5 H4 Z M4 6.5 L7 3 H15.5 L12.5 6.5 M15.5 3 V14 L12.5 17.5 M4 10.5 H12.5',
  yogurt: 'M4.5 6 L6 17 H14 L15.5 6 M3.5 3.5 H16.5 V6 H3.5 Z M5 9.5 H15 M5.6 13.5 H14.4',
  scm: 'M4 5 C4 2.4 16 2.4 16 5 V15 C16 17.6 4 17.6 4 15 Z M4 5 C4 7.6 16 7.6 16 5 M4 8.2 C4 10.8 16 10.8 16 8.2 M4 12.4 C4 15 16 15 16 12.4',
};

export const createLineIcon = (line: LineId): SVGSVGElement => drawIcon(`line-${line}`, PATHS[line]);
