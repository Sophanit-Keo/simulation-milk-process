// Stage 22's batch list (phase 32), as the yogurt's in stage 16: each condensed milk batch in the can store, oldest
// first, with its cans, its pallets and where it stands: still being filled, on hold until its yeast and mould plates
// are read, or released to ship. A batch whose pallets have all left by truck drops off the list.
import type { ScmStoreBatch, Snapshot } from '../contracts';
import { msg, t, tr } from '../i18n';
import { el, setText } from './dom';
import { formatLongDuration, formatNumber } from './format';
import { count, scmOf } from './scmRows';
import type { PanelPart } from './stagePanel';

/** Batches on hold the list names one by one; the rest of them are summed up in a last line. */
const HOLD_ROWS = 4;

/** Where a batch stands: "released to ship", "plates read in 8 h 00 min", "being filled". */
export function scmBatchStateText(batch: ScmStoreBatch, timeS: number): string {
  if (batch.state === 'released') return tr('released to ship');
  if (batch.state === 'open') return tr('being filled');
  return batch.releaseS === null ? tr('on hold') : t`on hold, plates read in ${formatLongDuration(Math.max(0, batch.releaseS - timeS))}`;
}

export interface ScmBatchLine {
  /** The batch's code, or "more" for the line that sums up the rest. */
  code: string;
  head: string;
  detail: string;
}

/**
 * The store's batches as the list's lines, oldest first: every released one, the next few whose plates are read, one
 * line for the others on hold, and the one being filled. Five days on hold are some 15 batches, too many to read.
 */
export function scmBatchLines(batches: readonly ScmStoreBatch[], timeS: number): ScmBatchLine[] {
  const line = (batch: ScmStoreBatch): ScmBatchLine => ({
    code: batch.code,
    head: `${batch.code} · ${count(batch.cans, msg('can'))}`,
    detail: `${count(batch.pallets, msg('pallet'))} · ${scmBatchStateText(batch, timeS)}`,
  });
  const held = batches.filter((batch) => batch.state === 'hold');
  const rest = held.slice(HOLD_ROWS);
  const more: ScmBatchLine[] = rest.length === 0 ? [] : [
    {
      code: 'more',
      head: t`${formatNumber(rest.length)} more on hold · ${count(rest.reduce((sum, batch) => sum + batch.cans, 0), msg('can'))}`,
      detail: `${count(rest.reduce((sum, batch) => sum + batch.pallets, 0), msg('pallet'))} · ${rest[0].code}${rest.length > 1 ? t` to ${rest[rest.length - 1].code}` : ''}`,
    },
  ];
  return [
    ...batches.filter((batch) => batch.state === 'released').map(line),
    ...held.slice(0, HOLD_ROWS).map(line),
    ...more,
    ...batches.filter((batch) => batch.state === 'open').map(line),
  ];
}

export function createScmBatchList(host: HTMLElement): PanelPart {
  const box = el('section', 'batches yogurt-batches');
  box.dataset.testid = 'scm-batch-list';
  const title = el('h3', 'eyebrow', tr('Batches in the can store'));
  title.id = 'scm-batch-list-title';
  const list = el('ul', 'batch-rows');
  list.setAttribute('aria-labelledby', title.id);
  box.append(title, list);
  host.append(box);
  let shown = '';
  return {
    update(snapshot: Snapshot) {
      const lines = scmBatchLines(scmOf(snapshot)?.store.batches ?? [], snapshot.timeS);
      const key = JSON.stringify(lines);
      if (key === shown) return;
      shown = key;
      if (lines.length === 0) {
        list.replaceChildren(el('li', 'batch-hint', tr('No condensed milk in the store')));
        return;
      }
      list.replaceChildren(
        ...lines.map((line) => {
          const item = el('li', 'yogurt-batch');
          item.dataset.batch = line.code;
          const head = el('span', 'yogurt-batch-head');
          setText(head, line.head);
          const detail = el('span', 'batch-hint');
          setText(detail, line.detail);
          item.append(head, detail);
          return item;
        }),
      );
    },
    dispose() {
      box.remove();
    },
  };
}
