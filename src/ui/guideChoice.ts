// Whom the viewer wants the tours led by (phases 35 and 36): a guide or, for whoever would rather read, the captions; and
// which guide, Vina or Dara. Both are kept in this browser. Without a choice it is Vina.
import { GUIDE_IDS, type GuideId } from '../contracts';
import { msg } from '../i18n';

/** Where the choice between a guide ('on') and the captions ('off') is kept. */
export const GUIDE_KEY = 'simulation-milk-process:guide';
/** And which guide. */
export const GUIDE_NAME_KEY = 'simulation-milk-process:guide-name';

/** Their names, in English: tr() shows them. */
export const GUIDE_NAMES: Readonly<Record<GuideId, string>> = { vina: msg('Vina'), dara: msg('Dara') };

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function keep(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Storage blocked: the choice lasts for this tour.
  }
}

export const wantsGuide = (): boolean => read(GUIDE_KEY) !== 'off';
export const keepWantsGuide = (wants: boolean): void => keep(GUIDE_KEY, wants ? 'on' : 'off');

export function chosenGuide(): GuideId {
  const kept = read(GUIDE_NAME_KEY);
  return GUIDE_IDS.find((id) => id === kept) ?? GUIDE_IDS[0];
}
export const keepChosenGuide = (guide: GuideId): void => keep(GUIDE_NAME_KEY, guide);
