// What the main bundle carries: lil-gui only behind ?debug (a dynamic import), and Chart.js not at all: it
// comes in a chunk of its own when a trend chart is first shown, with only the parts the trends register. The QA walk
// (phase 33) comes in two chunks when the viewer first goes in: its 3D side and its screen. The Khmer texts (phase 34) come
// in one when Khmer is first shown. The tour guides, Vina and Dara (phases 35 and 36), come in two when a tour first starts:
// their bodies and their words; the voice is a sound file for each stage, fetched as the guide gets there.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const sources = readdirSync(join(ROOT, 'src'), { recursive: true, encoding: 'utf8' })
  .filter((path) => /\.ts$/.test(path))
  .map((path) => ({ path: join('src', path), text: readFileSync(join(ROOT, 'src', path), 'utf8') }));

/** Static import and export-from specifiers (not `import type`, which leaves nothing in the bundle). */
function staticImports(text: string): string[] {
  return [...text.matchAll(/^\s*(?:import|export)\s+(?!type\b)[^'"]*?from\s*['"]([^'"]+)['"]|^\s*import\s*['"]([^'"]+)['"]/gm)].map(
    (match) => match[1] ?? match[2],
  );
}

describe('the main bundle', () => {
  it('finds the sources to scan', () => {
    expect(sources.some((file) => file.path === join('src', 'main.ts'))).toBe(true);
  });

  it('imports lil-gui statically only in the debug panel, and the debug panel only with import()', () => {
    const lilGui = sources.filter((file) => staticImports(file.text).includes('lil-gui')).map((file) => file.path);
    expect(lilGui).toEqual([join('src', 'ui', 'debugPanel.ts')]);
    const debugPanel = sources.filter((file) => staticImports(file.text).some((spec) => /debugPanel$/.test(spec)));
    expect(debugPanel.map((file) => file.path)).toEqual([]);
    const main = sources.find((file) => file.path === join('src', 'main.ts'));
    expect(main?.text).toMatch(/import\(\s*['"]\.\/ui\/debugPanel['"]\s*\)/);
  });

  it('loads the debug panel only when the URL asks for ?debug', () => {
    const main = sources.find((file) => file.path === join('src', 'main.ts'))?.text ?? '';
    expect(main).toMatch(/if \(params\.has\('debug'\)\) \{\s*void import\('\.\/ui\/debugPanel'\)/);
  });

  it('takes Chart.js as named parts it registers, never chart.js/auto, in a chunk loaded with import()', () => {
    const specs = sources.flatMap((file) => staticImports(file.text).map((spec) => ({ path: file.path, spec })));
    expect(specs.filter(({ spec }) => spec.startsWith('chart.js/auto'))).toEqual([]);
    const users = specs.filter(({ spec }) => spec === 'chart.js').map(({ path }) => path);
    expect(users).toEqual([join('src', 'ui', 'trendCanvas.ts')]);
    const canvas = sources.find((file) => file.path === join('src', 'ui', 'trendCanvas.ts'))?.text ?? '';
    expect(canvas).toMatch(/Chart\.register\(LineController, LineElement, PointElement, LinearScale\)/);
    expect(specs.filter(({ spec }) => /trendCanvas$/.test(spec))).toEqual([]);
    const chart = sources.find((file) => file.path === join('src', 'ui', 'trendChart.ts'))?.text ?? '';
    expect(chart).toMatch(/import\('\.\/trendCanvas'\)/);
  });

  /** What a part's own files are, and every static import of them from anywhere else but `lazy`, its own part or another lazy one. */
  const namedFrom = (part: string, lazy: RegExp): string[] =>
    sources.filter(({ path }) => !lazy.test(path)).flatMap((file) => staticImports(file.text).filter((spec) => spec.includes(`/${part}/`)).map((spec) => `${file.path} ${spec}`));

  it('leaves the QA walk out: only its own parts, the guides’ bodies and two import() calls name them', () => {
    // What the start page needs of the walk: the link, the machines' ids in it, nothing of src/{scene,ui}/walk. The
    // guides' bodies are made as the inspector's is, so they take the shared parts along, in chunks as lazy as their own.
    expect(namedFrom('walk', /^src[\\/](?:(?:scene|ui)[\\/]walk|scene[\\/]guide)[\\/]/)).toEqual([]);
    expect(sources.find((file) => file.path === join('src', 'scene', 'world.ts'))?.text).toMatch(/import\('\.\/walk\/walkMode'\)/);
    expect(sources.find((file) => file.path === join('src', 'ui', 'viewTools.ts'))?.text).toMatch(/import\('\.\/walk\/walkHud'\)/);
  });

  it('leaves the tour guides out: only their own parts and two import() calls name them', () => {
    expect(namedFrom('guide', /^src[\\/](?:scene|ui)[\\/]guide[\\/]/)).toEqual([]);
    expect(sources.find((file) => file.path === join('src', 'scene', 'world.ts'))?.text).toMatch(/import\('\.\/guide\/guideMode'\)/);
    expect(sources.find((file) => file.path === join('src', 'ui', 'tours.ts'))?.text).toMatch(/import\('\.\/guide\/guideTour'\)/);
    // Their script and what is known of its recordings are in their chunk too, not in the start page's.
    const users = sources.filter((file) => staticImports(file.text).some((spec) => /\/guide(?:Voice)?\.json$/.test(spec))).map((file) => file.path);
    expect(users).toEqual([join('src', 'i18n', 'km', 'index.ts'), join('src', 'ui', 'guide', 'talks.ts')]);
  });

  it('leaves the Khmer texts out: one import() names them', () => {
    const khmer = /i18n\/km(?:\/|$)|^\.\/km(?:\/|$)/;
    const named = sources.filter(({ path }) => path !== join('src', 'i18n', 'km', 'index.ts')).flatMap((file) => staticImports(file.text).filter((spec) => khmer.test(spec)).map((spec) => `${file.path} ${spec}`));
    expect(named).toEqual([]);
    const loads = sources.filter((file) => /import\(\s*['"][^'"]*i18n\/km['"]\s*\)/.test(file.text)).map((file) => file.path);
    expect(loads).toEqual([join('src', 'ui', 'language.ts')]);
  });
});
