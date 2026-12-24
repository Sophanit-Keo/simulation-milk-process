import { liquidLine } from './liquidLine';
import { packsLine } from './packsLine';
import { scmLine } from './scmLine';
import type { EquipmentFactory } from './types';
import { utilities } from './utilities';
import { yogurtLine } from './yogurtLine';

/**
 * Every machine in the plant: the liquid line (stages 1–6), packs to trucks (stages 7–10), the utilities, the yogurt wing
 * (11–16) and the condensed milk line (17–22).
 */
export const EQUIPMENT_FACTORIES: readonly EquipmentFactory[] = [liquidLine, packsLine, utilities, yogurtLine, scmLine];

export type { Equipment, EquipmentContext, EquipmentFactory, MaterialName } from './types';
