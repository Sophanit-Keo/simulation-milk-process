// The fill-weight histogram of the two lines that fill by weight: Line P8's cups in stage 15 (phase 18) and the Elmar
// filler's cans in stage 21 (phase 32). The current batch's cups or cans by fill weight, in the snapshot's bins, with
// the checkweigher's limits and the target marked. Bars are plain elements, sized by the tallest bin, so the theme's
// tokens colour them; the figure says the same in words for a screen reader.
import type { P8Snapshot, PlantConfig, ScmCanningSnapshot, Snapshot, StageId } from '../contracts';
import plantJson from '../data/plant.json';
import { msg, t, tr } from '../i18n';
import { el, setAttr, setText } from './dom';
import { formatNumber } from './format';
import { p8Of } from './p8Rows';
import { scmOf } from './scmRows';
import type { PanelPart } from './stagePanel';

const PLANT: PlantConfig = plantJson;

/** What a filling machine puts in, and what its checkweigher lets through, in grams. */
interface FillLimits {
  /** "cups" or "cans", for the words. */
  noun: string;
  targetG: number;
  underBelowG: number;
  overAboveG: number;
  /** Decimals the under limit is written with. */
  underDecimals: number;
}

const CUPS: FillLimits = { noun: msg('cups'), underDecimals: 1, ...PLANT.yogurt.p8.fill };
const CANS: FillLimits = { noun: msg('cans'), underDecimals: 0, ...PLANT.scm.filler.fill };

/** One batch's weights: counts[i] cups or cans from fromG + i × binG. */
interface FillWeights {
  batch: string | undefined;
  histogram: { fromG: number; binG: number; counts: readonly number[] };
}

const weightsOf = (part: Pick<P8Snapshot | ScmCanningSnapshot, 'fillHistogram' | 'currentBatch'> | undefined): FillWeights | undefined =>
  part?.fillHistogram ? { batch: part.currentBatch?.code, histogram: part.fillHistogram } : undefined;

function summarize(limits: FillLimits, weights: FillWeights | undefined): string {
  if (!weights) return tr('No fill weights yet');
  const { fromG, binG, counts } = weights.histogram;
  const weighed = counts.reduce((sum, count) => sum + count, 0);
  const batch = weights.batch ?? tr('this batch');
  if (weighed === 0) return t`${batch}: no ${tr(limits.noun)} weighed yet`;
  const meanG = counts.reduce((sum, count, i) => sum + count * (fromG + (i + 0.5) * binG), 0) / weighed;
  const outside = counts.reduce((sum, count, i) => {
    const lowG = fromG + i * binG;
    return sum + (lowG + binG <= limits.underBelowG || lowG >= limits.overAboveG ? count : 0);
  }, 0);
  const range = `${formatNumber(limits.underBelowG, limits.underDecimals)}–${formatNumber(limits.overAboveG)} g`;
  return t`${batch}: ${formatNumber(weighed)} ${tr(limits.noun)}, mean ${formatNumber(meanG, 1)} g, ${outside === 0 ? tr('none') : formatNumber(outside)} outside ${range}`;
}

/** The cups' weights in words: "P8-008-1: 21,600 cups, mean 127.0 g, none outside 120.5–135 g". */
export const histogramSummary = (p8: P8Snapshot | undefined): string => summarize(CUPS, weightsOf(p8));

/** The cans' weights in words: "SCM-008-1: 12,600 cans, mean 398.0 g, 6 outside 385–411 g". */
export const canHistogramSummary = (canning: ScmCanningSnapshot | undefined): string => summarize(CANS, weightsOf(canning));

export interface FillSource {
  limits: FillLimits;
  read(snapshot: Snapshot): FillWeights | undefined;
}

/** The stages whose panel shows a fill-weight histogram, and where each reads its weights. */
export const FILL_SOURCES: Readonly<Partial<Record<StageId, FillSource>>> = {
  15: { limits: CUPS, read: (snapshot) => weightsOf(p8Of(snapshot)) },
  21: { limits: CANS, read: (snapshot) => weightsOf(scmOf(snapshot)?.canning) },
};

export function createFillHistogram(host: HTMLElement, source: FillSource): PanelPart {
  const { limits } = source;
  const underText = formatNumber(limits.underBelowG, limits.underDecimals);
  const figure = el('figure', 'trend fill-hist');
  figure.dataset.testid = 'fill-histogram';
  const caption = el('figcaption', 'trend-head');
  caption.append(el('span', 'eyebrow', tr('Fill weights · this batch')));
  const summary = el('span', 'trend-key');
  summary.dataset.testid = 'fill-histogram-summary';
  caption.append(summary);
  const plot = el('div', 'fill-hist-plot');
  plot.setAttribute('role', 'img');
  const bars = el('div', 'fill-hist-bars');
  plot.append(bars);
  const ends = el('div', 'fill-hist-ends');
  ends.setAttribute('aria-hidden', 'true');
  figure.append(caption, plot, ends);
  host.append(figure);

  let shownBins = -1;
  let barNodes: HTMLElement[] = [];
  let shownRange = '';

  /** Lays out the bars and the marks for a histogram's bins, once per shape. */
  function layout(fromG: number, binG: number, bins: number): void {
    const range = `${fromG}|${binG}|${bins}`;
    if (range === shownRange) return;
    shownRange = range;
    shownBins = bins;
    barNodes = Array.from({ length: bins }, () => el('span', 'fill-hist-bar'));
    bars.replaceChildren(...barNodes);
    const spanG = binG * bins;
    const at = (g: number): string => `${(100 * (g - fromG)) / spanG}%`;
    for (const [g, tone, label] of [
      [limits.underBelowG, 'bad', `${underText} g`],
      [limits.targetG, 'target', `${formatNumber(limits.targetG)} g`],
      [limits.overAboveG, 'bad', `${formatNumber(limits.overAboveG)} g`],
    ] as const) {
      const mark = el('span', 'fill-hist-mark');
      mark.dataset.tone = tone;
      mark.style.left = at(g);
      mark.title = label;
      bars.append(mark);
    }
    ends.replaceChildren(
      el('span', '', `${formatNumber(fromG)} g`),
      el('span', '', t`target ${formatNumber(limits.targetG)} g · limits ${underText}, ${formatNumber(limits.overAboveG)} g`),
      el('span', '', `${formatNumber(fromG + spanG)} g`),
    );
  }

  return {
    update(snapshot: Snapshot) {
      const weights = source.read(snapshot);
      const text = summarize(limits, weights);
      setText(summary, text);
      setAttr(plot, 'aria-label', t`Fill weights of the current batch: ${text}`);
      if (!weights) return;
      const { fromG, binG, counts } = weights.histogram;
      layout(fromG, binG, counts.length);
      const tallest = Math.max(1, ...counts);
      for (let i = 0; i < shownBins; i++) {
        const height = `${(100 * (counts[i] ?? 0)) / tallest}%`;
        if (barNodes[i].style.height !== height) barNodes[i].style.height = height;
      }
    },
    dispose() {
      figure.remove();
    },
  };
}
