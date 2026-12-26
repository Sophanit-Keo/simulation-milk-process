// What a fault scenario did, and why (plan 08's scenario mode; phase 5). A banner over the 3D view names the
// newest scenario, says what it is doing now and its latest step; it stays until that scenario has played
// out, or until it is hidden. Its button opens a dialog with every scenario's log, oldest step first, each
// with the reason behind it: the scenario's own steps and the plant's reactions to it. The banner and each
// scenario in the dialog link to Let Report, which opens its new-report form filled in for that fault (D18).
import { isYogurtScenario, type LogEntry, type ScenarioRunSnapshot, type Snapshot } from '../contracts';
import { t, tr, trSim } from '../i18n';
import { createLamp, el, onPress, setAttr, setLamp, setText } from './dom';
import { LOG_KIND_TEXT, LOG_LAMP } from './eventLog';
import { formatSimTime } from './format';
import { letReportHref } from './letReport';
import { scenarioName } from './scenarioMenu';

/** Real seconds the banner stays up after its scenario has played out, showing "Over: …". */
export const BANNER_AFTER_S = 15;

/**
 * The run the banner shows: the newest, while it follows its consequences and for BANNER_AFTER_S after
 * (`overForS`, real time since it was first seen over), unless the viewer hid it.
 */
export function bannerRun(runs: readonly ScenarioRunSnapshot[], hiddenRun: number | null, overForS: number): ScenarioRunSnapshot | null {
  const newest = runs[0];
  if (!newest || newest.run === hiddenRun) return null;
  return newest.following || overForS < BANNER_AFTER_S ? newest : null;
}

/** "Started day 8 · 06:00 · over day 8 · 07:53", or "· running" while it still acts on the plant. */
export function runTimes(run: Pick<ScenarioRunSnapshot, 'startedS' | 'endedS'>): string {
  return t`Started ${formatSimTime(run.startedS)} · ${run.endedS === null ? tr('acting now') : t`stopped acting ${formatSimTime(run.endedS)}`}`;
}

/** What decides whether the banner shows. */
export interface BannerMemory {
  /** The run the viewer hid. */
  hiddenRun: number | null;
  /** The run seen over last, and when (real time). */
  over: { run: number; atMs: number } | null;
}

export interface ScenarioLog {
  update(snapshot: Snapshot): void;
  /** Opens the dialog with every scenario's log. */
  open(): void;
  /** For the log that takes over from this one in the other language (phase 34). */
  banner(): BannerMemory;
  dispose(): void;
}

function entryItem(entry: LogEntry): HTMLLIElement {
  const li = el('li', 'sc-entry');
  li.dataset.kind = entry.kind;
  const lamp = el('span', 'lamp');
  lamp.dataset.status = LOG_LAMP[entry.kind];
  lamp.setAttribute('role', 'img');
  lamp.setAttribute('aria-label', tr(LOG_KIND_TEXT[entry.kind]));
  const time = el('time', '', formatSimTime(entry.timeS));
  time.dateTime = `PT${Math.floor(Math.max(0, entry.timeS))}S`;
  li.append(lamp, ' ', time, ' ', el('span', 'sc-what', trSim(entry.message)));
  if (entry.why) li.append(' ', el('span', 'sc-why', trSim(entry.why)));
  return li;
}

/** "Report in Let Report": a link that opens Let Report in a new tab, its href set by whoever shows it. */
function reportLink(): HTMLAnchorElement {
  const link = el('a', 'link sc-report', tr('Report in Let Report'));
  link.target = '_blank';
  link.rel = 'noopener';
  link.title = tr('Open Let Report in a new tab, with this fault filled in as a trouble report');
  link.dataset.testid = 'scenario-report';
  return link;
}

export function createScenarioLog(view: HTMLElement, signal: AbortSignal, from: BannerMemory = { hiddenRun: null, over: null }): ScenarioLog {
  const banner = el('section', 'overlay overlay-scenario');
  banner.dataset.testid = 'scenario-banner';
  banner.setAttribute('aria-live', 'polite');
  banner.setAttribute('aria-label', tr('Fault scenario'));
  banner.hidden = true;
  const lamp = createLamp('warn');
  const name = el('strong', 'sc-name');
  const summary = el('span', 'sc-summary');
  const hide = el('button', 'sc-hide', '×');
  hide.type = 'button';
  hide.title = tr('Hide until the next scenario');
  hide.setAttribute('aria-label', tr('Hide the scenario banner'));
  const head = el('div', 'sc-head');
  head.append(lamp, name, summary, hide);
  const last = el('p', 'sc-last');
  const openLog = el('button', 'link sc-open', tr('What happened and why'));
  openLog.type = 'button';
  openLog.dataset.testid = 'scenario-log-open';
  const report = reportLink();
  report.hidden = true;
  const links = el('div', 'sc-links');
  links.append(openLog, report);
  banner.append(head, last, links);
  view.append(banner);

  const dialog = el('dialog', 'about card scenario-log');
  dialog.dataset.testid = 'scenario-log';
  dialog.setAttribute('aria-labelledby', 'scenario-log-title');
  const body = el('div', 'about-body');
  const title = el('h2', '', tr('What happened and why'));
  title.id = 'scenario-log-title';
  const runsBox = el('div', 'sc-runs');
  body.append(title, runsBox);
  const close = el('button', 'btn', tr('Close'));
  close.type = 'button';
  close.dataset.testid = 'scenario-log-close';
  const foot = el('div', 'about-foot');
  foot.append(close);
  dialog.append(body, foot);
  document.body.append(dialog);

  let { hiddenRun, over } = from;
  let shownRun: number | null = null;
  /** What the dialog last drew; null until it first draws, so an empty log draws its "none yet" line too. */
  let runsKey: string | null = null;
  let lastSnapshot: Snapshot | null = null;

  function renderRuns(runs: readonly ScenarioRunSnapshot[]): void {
    const key = runs.map((run) => `${run.run}:${run.log.length}:${run.summary}:${run.endedS}`).join('|');
    if (key === runsKey) return;
    runsKey = key;
    if (runs.length === 0) {
      runsBox.replaceChildren(el('p', 'sc-none', tr('No scenario has run yet. Pick one from the Scenarios menu in the top bar.')));
      return;
    }
    runsBox.replaceChildren(
      ...runs.map((run) => {
        const section = el('section', 'sc-run');
        section.dataset.run = String(run.run);
        const heading = el('h3', '', tr(scenarioName(run.id, run.variant)));
        // The yogurt line's runs say so (phase 20); the UHT line's read as they did.
        const meta = el('p', 'sc-meta', `${isYogurtScenario(run.id) ? `${tr('Yogurt line')} · ` : ''}${runTimes(run)} · ${trSim(run.summary)}`);
        const href = letReportHref(run);
        if (href) {
          const link = reportLink();
          link.href = href;
          meta.append(' · ', link);
        }
        const list = el('ol', 'sc-entries');
        list.append(...run.log.map(entryItem));
        section.append(heading, meta, list);
        return section;
      }),
    );
  }

  hide.addEventListener(
    'click',
    () => {
      hiddenRun = shownRun;
      banner.hidden = true;
    },
    { signal },
  );
  const openDialog = (): void => {
    if (lastSnapshot) renderRuns(lastSnapshot.scenarios.runs);
    else renderRuns([]);
    if (!dialog.open) dialog.showModal();
  };
  onPress(openLog, openDialog, signal);
  close.addEventListener('click', () => dialog.close(), { signal });

  return {
    update(snapshot) {
      lastSnapshot = snapshot;
      const newest = snapshot.scenarios.runs[0];
      const nowMs = performance.now();
      if (newest && !newest.following && over?.run !== newest.run) over = { run: newest.run, atMs: nowMs };
      const overForS = newest && !newest.following && over ? (nowMs - over.atMs) / 1_000 : 0;
      const run = bannerRun(snapshot.scenarios.runs, hiddenRun, overForS);
      banner.hidden = run === null;
      if (run) {
        shownRun = run.run;
        setText(name, tr(scenarioName(run.id, run.variant)));
        setText(summary, trSim(run.summary));
        const latest = run.log.at(-1);
        setText(last, latest ? `${formatSimTime(latest.timeS)} · ${trSim(latest.message)}` : '');
        setLamp(lamp, latest ? LOG_LAMP[latest.kind] : 'warn');
        const href = letReportHref(run);
        setAttr(report, 'href', href);
        report.hidden = href === null;
      }
      if (dialog.open) renderRuns(snapshot.scenarios.runs);
    },
    open: openDialog,
    banner: () => ({ hiddenRun, over }),
    dispose() {
      if (dialog.open) dialog.close();
      dialog.remove();
      banner.remove();
    },
  };
}
