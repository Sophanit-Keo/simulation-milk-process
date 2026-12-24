// The condensed milk line in 3D (phase 32): stages 17–22 in the row south of the quarantine and the packaging hall, from
// the line's own milk silo to its can store and dock. Every machine's static parts stand in one mesh (scm/hall.ts), and
// everything that moves is drawn into a second (scm/movers.ts), so the whole line costs the overview three draw calls:
// the two meshes and the hall's shadow. Its pipes are drawn with the plant's (scmPipes.ts).
//
// The machines are listed in scm/machines.ts and stand where scm/layout.ts puts them; they move from the snapshot's `scm`
// (contracts v13): scm/processMotion.ts, scm/canLine.ts and scm/storeMotion.ts, a hall each.
import * as THREE from 'three';
import type { Snapshot } from '../../contracts';
import { motionDtS } from '../motion';
import { createKit } from './liquid/kit';
import { labelValue } from './liquid/readings';
import { createCanLine } from './scm/canLine';
import { HallBuilder } from './scm/hall';
import * as at from './scm/layout';
import { createLamps } from './scm/look';
import { drawBetween, MACHINES } from './scm/machines';
import { createMovers } from './scm/movers';
import { createProcessMotion } from './scm/processMotion';
import { scmOf } from './scm/readings';
import { createStoreMotion } from './scm/storeMotion';
import type { Equipment, EquipmentFactory } from './types';

/** The token that holds the two meshes: the cans, and everything else that moves. */
export const SCM_CANS_ID = 'scm-cans';

export const scmLine: EquipmentFactory = (ctx) => {
  const kit = createKit(ctx);
  const letGo = kit.hold();
  const builder = new HallBuilder(ctx, kit);
  const objects = MACHINES.map((spec) => builder.machine(spec.id, spec.stage, spec.draw));
  builder.scenery(drawBetween);
  const hall = builder.build('scm-hall');

  const movers = createMovers('scm-movers');
  const lamps = createLamps(movers);
  const canLine = createCanLine(movers, lamps);
  const motions = [createProcessMotion(movers, lamps), canLine, createStoreMotion(movers, lamps, canLine)];
  let last: Snapshot | null = null;
  /** Moves the hall on, once a snapshot: any of its machines may call it, a second call does nothing. */
  const advance = (snapshot: Snapshot, realDtS: number): void => {
    if (snapshot === last) return;
    last = snapshot;
    const scm = scmOf(snapshot);
    if (!scm) return;
    const motionS = motionDtS(snapshot, realDtS);
    movers.begin();
    for (const motion of motions) {
      motion.advance(scm, snapshot, motionS);
      motion.draw(scm, snapshot);
    }
    movers.end();
  };

  const machines = MACHINES.map(
    (spec, i): Equipment => ({
      id: spec.id,
      stage: spec.stage,
      label: spec.label,
      object: objects[i],
      labelAnchorM: spec.labelAnchorM,
      labelText(snapshot) {
        const scm = scmOf(snapshot);
        return scm ? spec.labelText(scm, snapshot) : '';
      },
      ...(spec.labelRing && {
        labelRing(snapshot: Snapshot) {
          const scm = scmOf(snapshot);
          return scm ? (spec.labelRing?.(scm) ?? null) : null;
        },
      }),
      update: advance,
      debugState: () => Object.assign({}, ...motions.map((motion) => motion.state(spec.id))),
      // Its parts are the hall's, which the token below disposes.
      dispose: () => {},
    }),
  );

  const root = new THREE.Group();
  root.name = SCM_CANS_ID;
  // Tokens, not a machine: they ride through every machine of the row (tests skip them as a machine).
  root.userData = { equipmentId: SCM_CANS_ID, stage: 21, tokens: true };
  root.add(hall.mesh, movers.mesh);
  const cans: Equipment = {
    id: SCM_CANS_ID,
    stage: 21,
    label: 'Cans',
    object: root,
    labelAnchorM: [at.TRAY_PACKER.xM - 1.4, 1.35, at.LINE_Z_M],
    labelText(snapshot) {
      const batch = scmOf(snapshot)?.canning.currentBatch;
      return batch ? `${batch.code} · ${labelValue(batch.cans, 0, 'cans')}` : '';
    },
    update: advance,
    debugState: () => ({ ...canLine.state('scm-can-conveyors'), ...movers.state() }),
    applyTheme() {
      hall.applyTheme();
      lamps.applyTheme();
    },
    dispose() {
      hall.dispose();
      movers.dispose();
      letGo();
    },
  };
  return [...machines, cans];
};
