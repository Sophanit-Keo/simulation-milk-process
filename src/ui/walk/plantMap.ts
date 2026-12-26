// The plant from above (phase 33, D40): the halls, the round's checks in the colour of what was found, the machine to go
// to and the inspector. North is up. Small in the corner it stays round the inspector; large on the board it shows all.
import { ZONE_NAMES, type WalkHall, type WalkMachine, type WalkState } from '../../contracts';
import { tr } from '../../i18n';
import { setAttr } from '../dom';
import { CHECKS, type Verdict } from './checks';

const SVG = 'http://www.w3.org/2000/svg';
/** The small map shows this much of the plant round the inspector. */
const NEAR_X_M = 60;
const NEAR_Z_M = 41;
/** Room round the halls on the large one, and for the names over the first row. */
const MARGIN_M = 1.5;
const NAME_M = 3.2;
/** A check's numbered mark on the large map, and how far two of them stand apart. */
const MARK_M = 1.9;
const APART_M = 4.1;

export interface MapPoint {
  x: number;
  z: number;
}

/**
 * Moves marks that would cover each other apart, each pair by the same way, until they are `apartM` from one another; a
 * few rounds are enough for a hall's three or four. Marks that stand free stay where they are.
 */
export function spread(points: readonly MapPoint[], apartM: number): MapPoint[] {
  const moved = points.map((point) => ({ ...point }));
  for (let turn = 0; turn < 60; turn++) {
    let touched = false;
    for (let i = 0; i < moved.length; i++) {
      for (let j = i + 1; j < moved.length; j++) {
        const a = moved[i];
        const b = moved[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const distance = Math.hypot(dx, dz);
        if (distance >= apartM - 1e-3) continue;
        touched = true;
        const push = (apartM - distance) / 2;
        // Two on the same spot part along x.
        const ux = distance > 0 ? dx / distance : 1;
        const uz = distance > 0 ? dz / distance : 0;
        a.x -= ux * push;
        a.z -= uz * push;
        b.x += ux * push;
        b.z += uz * push;
      }
    }
    if (!touched) break;
  }
  return moved;
}

const shape = <K extends keyof SVGElementTagNameMap>(name: K, className: string, attributes: Readonly<Record<string, string | number>> = {}): SVGElementTagNameMap[K] => {
  const node = document.createElementNS(SVG, name);
  node.setAttribute('class', className);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
};

export interface PlantMap {
  readonly root: SVGSVGElement;
  /** The halls and machines, once the 3D view has told them. */
  build(halls: readonly WalkHall[], machines: readonly WalkMachine[]): void;
  /** What the round found, and the machine to go to. */
  mark(found: (checkId: string) => Verdict | undefined, goalId: string | null): void;
  /** Where the inspector is; every frame. */
  follow(state: Pick<WalkState, 'xM' | 'zM' | 'headingRad' | 'viewRad'>): void;
}

export function createPlantMap(size: 'small' | 'large'): PlantMap {
  const root = shape('svg', `plant-map plant-map-${size}`, { preserveAspectRatio: 'xMidYMid meet' });
  root.setAttribute('aria-hidden', 'true'); // the objective, and the round's list, say the same in words
  const floor = shape('g', '');
  const dots = shape('g', '');
  const goalMark = shape('g', 'map-goal');
  goalMark.append(shape('circle', 'map-goal-ring', { r: size === 'small' ? 2.2 : MARK_M + 1 }));
  goalMark.style.display = 'none';
  const me = shape('g', 'map-me');
  const cone = shape('path', 'map-cone', { d: size === 'small' ? 'M0 0 L-5 -10 A11.2 11.2 0 0 1 5 -10 Z' : 'M0 0 L-6 -12 A13.4 13.4 0 0 1 6 -12 Z' });
  const arrow = shape('path', 'map-arrow', { d: size === 'small' ? 'M0 -1.9 L1.4 1.5 L0 0.7 L-1.4 1.5 Z' : 'M0 -2.7 L2 2.1 L0 1 L-2 2.1 Z' });
  me.append(cone, arrow);
  root.append(floor, dots, goalMark, me);

  const marks = new Map<string, SVGGElement>();
  const places = new Map<string, MapPoint>();
  let goalId: string | null = null;

  return {
    root,
    build(halls, machines) {
      floor.replaceChildren();
      dots.replaceChildren();
      marks.clear();
      places.clear();
      const west = Math.min(...halls.map((hall) => hall.xMinM));
      const east = Math.max(...halls.map((hall) => hall.xMaxM));
      const north = Math.min(...halls.map((hall) => hall.zMinM));
      const south = Math.max(...halls.map((hall) => hall.zMaxM));
      if (size === 'large') root.setAttribute('viewBox', `${west - MARGIN_M} ${north - NAME_M} ${east - west + 2 * MARGIN_M} ${south - north + NAME_M + MARGIN_M}`);
      for (const hall of halls) {
        floor.append(shape('rect', 'map-hall', { x: hall.xMinM, y: hall.zMinM, width: hall.xMaxM - hall.xMinM, height: hall.zMaxM - hall.zMinM, rx: 0.8 }));
        if (size === 'small') continue;
        const name = shape('text', 'map-name', { x: hall.xMinM + 0.2, y: hall.zMinM - 0.8 }); // over its hall: the marks lie in it
        name.textContent = tr(ZONE_NAMES[hall.zone]).replace(/ \(.*\)$/, '');
        floor.append(name);
      }
      const checked = CHECKS.map((check, i) => ({ check, i, machine: machines.find((one) => one.id === check.machine) })).filter(({ machine }) => machine);
      for (const { id, xM, zM } of machines) {
        places.set(id, { x: xM, z: zM });
        dots.append(shape('circle', 'map-machine', { cx: xM, cy: zM, r: 0.6 }));
      }
      const spots = checked.map(({ machine }) => ({ x: machine?.xM ?? 0, z: machine?.zM ?? 0 }));
      const apart = size === 'large' ? spread(spots, APART_M) : spots;
      checked.forEach(({ check, i }, n) => {
        places.set(check.machine, apart[n]);
        const mark = shape('g', 'map-check', { transform: `translate(${apart[n].x.toFixed(2)} ${apart[n].z.toFixed(2)})` });
        mark.append(shape('circle', '', { r: size === 'large' ? MARK_M : 1.25 }));
        if (size === 'large') {
          const number = shape('text', '', { y: 0.68 });
          number.textContent = String(i + 1);
          mark.append(number);
        }
        marks.set(check.id, mark);
        dots.append(mark);
      });
      goalId = null;
    },
    mark(found, goal) {
      for (const [id, mark] of marks) setAttr(mark, 'data-verdict', found(id) ?? 'open');
      if (goal === goalId) return;
      goalId = goal;
      const at = goal === null ? undefined : places.get(goal);
      goalMark.style.display = at ? '' : 'none';
      if (at) goalMark.setAttribute('transform', `translate(${at.x.toFixed(2)} ${at.z.toFixed(2)})`);
    },
    follow({ xM, zM, headingRad, viewRad }) {
      const x = xM.toFixed(2);
      const z = zM.toFixed(2);
      setAttr(me, 'transform', `translate(${x} ${z})`);
      setAttr(arrow, 'transform', `rotate(${((headingRad * 180) / Math.PI).toFixed(0)})`);
      setAttr(cone, 'transform', `rotate(${((viewRad * 180) / Math.PI).toFixed(0)})`);
      if (size === 'small') setAttr(root, 'viewBox', `${(xM - NEAR_X_M / 2).toFixed(2)} ${(zM - NEAR_Z_M / 2).toFixed(2)} ${NEAR_X_M} ${NEAR_Z_M}`);
    },
  };
}
