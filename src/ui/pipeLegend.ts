// The pipe legend over the 3D view (index.html): the milk temperatures the pipes show, and, while the UHT
// plant runs a cleaning programme (phase 7), the three cleaning fluids, the one the circuit carries marked.
import { CLEANING_FLUIDS, type CleaningFluid, type Snapshot } from '../contracts';
import { msg, t, tr } from '../i18n';
import { el, setAttr } from './dom';

/** The legend's label for screen readers while the pipes carry milk; index.html starts with it. */
export const MILK_LEGEND_LABEL = msg('Pipe colour shows milk temperature: blue 4 °C, teal 20 °C, amber 60 °C, orange 80 °C, red 140 °C');

/** Each fluid as the legend and the panel name it. */
export const FLUID_TEXT: Readonly<Record<CleaningFluid, string>> = { water: msg('water'), lye: msg('lye'), acid: msg('acid') };

/** Each fluid's colour in words (the --clean-* tokens), so the colour is never the only cue. */
export const FLUID_COLOUR_TEXT: Readonly<Record<CleaningFluid, string>> = {
  water: msg('pale blue'),
  lye: msg('violet'),
  acid: msg('magenta'),
};

/**
 * The legend's label: the milk temperatures, and while a programme runs, the fluids' colours and the one in
 * the circuit now, e.g. "… Cleaning, lye now: pale blue water, violet lye, magenta acid".
 */
export function legendLabel(fluid: CleaningFluid | null): string {
  if (!fluid) return tr(MILK_LEGEND_LABEL);
  const colours = CLEANING_FLUIDS.map((each) => t`${tr(FLUID_COLOUR_TEXT[each])} ${tr(FLUID_TEXT[each])}`).join(', ');
  return t`${tr(MILK_LEGEND_LABEL)}. Cleaning, ${tr(FLUID_TEXT[fluid])} now: ${colours}`;
}

/** The fluid in the UHT circuit, or null while it carries milk (or the snapshot predates contracts v5). */
export function circuitFluid(snapshot: Pick<Snapshot, 'liquid'>): CleaningFluid | null {
  return snapshot.liquid?.cleaning?.fluid ?? null;
}

export interface PipeLegend {
  update(snapshot: Snapshot): void;
  dispose(): void;
}

/** Adds the cleaning fluids to the legend inside `view`, shown only while a programme runs. */
export function createPipeLegend(view: HTMLElement): PipeLegend {
  const legend = view.querySelector<HTMLElement>('.overlay-legend');
  const group = el('span', 'legend-clean');
  group.dataset.testid = 'legend-cleaning';
  group.hidden = true;
  group.append(el('span', 'legend-clean-title', tr('Cleaning:')));
  const items = {} as Record<CleaningFluid, HTMLSpanElement>;
  for (const fluid of CLEANING_FLUIDS) {
    const item = el('span', 'legend-fluid');
    item.dataset.fluid = fluid;
    item.append(el('i', `swatch clean-${fluid}`), tr(FLUID_TEXT[fluid]));
    items[fluid] = item;
    group.append(item);
  }
  legend?.append(group);

  let shown: CleaningFluid | null = null;
  return {
    update(snapshot) {
      const fluid = circuitFluid(snapshot);
      if (fluid === shown) return;
      shown = fluid;
      group.hidden = fluid === null;
      for (const each of CLEANING_FLUIDS) items[each].classList.toggle('active', each === fluid);
      if (legend) setAttr(legend, 'aria-label', legendLabel(fluid));
    },
    dispose() {
      group.remove();
      // As index.html has it, in English: that is what pageText.ts reads and translates when the language changes.
      if (legend) setAttr(legend, 'aria-label', MILK_LEGEND_LABEL);
    },
  };
}
