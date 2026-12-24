// Shifts and the batch codes named after them: the yogurt line's cups (phase 18, D28) and the condensed milk line's cans
// (phase 32, D37) each start a batch a shift, on the plant's grid of firstShiftStartS + n × batchS (D1).
import { dayToS, sToDay } from '../contracts';

/** Times this close count as the same. */
const EPS = 1e-9;

/** When the shift running at timeS started. */
export const shiftStartS = (timeS: number, firstShiftStartS: number, batchS: number): number =>
  firstShiftStartS + Math.floor((timeS - firstShiftStartS + EPS) / batchS) * batchS;

/** A line's batch code for the shift that started at startS: "P8-008-1", its day and its number from the first shift. */
export function shiftCode(line: string, startS: number, firstShiftStartS: number, batchS: number): string {
  const day = Math.floor(sToDay(startS)) + 1;
  const perDay = Math.round(dayToS(1) / batchS);
  const index = Math.round((startS - firstShiftStartS) / batchS);
  const number = (((index % perDay) + perDay) % perDay) + 1;
  return `${line}-${String(day).padStart(3, '0')}-${number}`;
}
