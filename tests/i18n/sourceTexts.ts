// Every text the app shows, in English, read from where it is written (phase 34, D42): the marked words in the code
// (t`…`, tr('…'), msg('…') and the units and nouns given to the format helpers), the lines of src/data, the names in the
// contracts, the machines of the 3D plant and the words of index.html. tests/i18n/khmer.test.ts holds the Khmer to it.
import { readdirSync, readFileSync } from 'node:fs';
import * as THREE from 'three';
import ts from 'typescript';
import { LINE_NAMES, ZONE_NAMES } from '../../src/contracts';
import guide from '../../src/data/guide.json';
import machineNotes from '../../src/data/machineNotes.json';
import plant from '../../src/data/plant.json';
import scenarios from '../../src/data/scenarios.json';
import scmFlow from '../../src/data/scmFlow.json';
import stages from '../../src/data/stages.json';
import walkMachines from '../../src/data/walkMachines.json';
import yogurtFlow from '../../src/data/yogurtFlow.json';
import { createEquipmentHost } from '../../src/scene/equipmentHost';
import { NOTE_FACTS } from '../../src/ui/machineNotes';
import { PANEL_STATE_ROWS } from '../../src/ui/panelRows';
import { shortName } from '../../src/ui/productPicker';

export interface SourceText {
  text: string;
  /** The file it stands in, with its line in the code. */
  at: string;
}

const ROOT = new URL('../../', import.meta.url);
const read = (path: string): string => readFileSync(new URL(path, ROOT), 'utf8');

/** Every .ts file under `folder`. */
export function filesUnder(folder: string): string[] {
  return readdirSync(new URL(`${folder}/`, ROOT), { withFileTypes: true }).flatMap((entry) => {
    const path = `${folder}/${entry.name}`;
    return entry.isDirectory() ? filesUnder(path) : path.endsWith('.ts') ? [path] : [];
  });
}

/** Two small letters in a row: words, which a viewer reads. */
export const hasWords = (text: string): boolean => /[a-z]{2}/.test(text);

/** The functions that take a text to show, and where in their arguments it stands. */
const TAKERS: Readonly<Record<string, readonly number[]>> = {
  tr: [0],
  msg: [0],
  withUnit: [1],
  kpiNumber: [1],
  labelValue: [2],
  count: [1, 2],
  counted: [1, 2],
};

const COUNTS: ReadonlySet<string> = new Set(['count', 'counted']);

/** `Batch ${id} released` as its key: "Batch {0} released". */
export function templateKey(template: ts.TemplateLiteral): string {
  if (ts.isNoSubstitutionTemplateLiteral(template)) return template.text;
  return template.templateSpans.reduce((text, span, i) => `${text}{${i}}${span.literal.text}`, template.head.text);
}

/** The strings an expression may come to: itself, marked with msg() or not, or either branch of a choice. */
function stringsOf(node: ts.Expression): ts.StringLiteralLike[] {
  if (ts.isStringLiteralLike(node)) return [node];
  if (ts.isCallExpression(node) && node.expression.getText() === 'msg') return node.arguments.flatMap(stringsOf);
  if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node)) return stringsOf(node.expression);
  if (ts.isConditionalExpression(node)) return [...stringsOf(node.whenTrue), ...stringsOf(node.whenFalse)];
  if (ts.isBinaryExpression(node)) return [...stringsOf(node.left), ...stringsOf(node.right)];
  return [];
}

export function parse(path: string): ts.SourceFile {
  return ts.createSourceFile(path, read(path), ts.ScriptTarget.Latest, true);
}

/** The marked texts of one file. */
export function textsInCode(path: string): SourceText[] {
  const source = parse(path);
  const found: SourceText[] = [];
  const add = (node: ts.Node, text: string): void => {
    if (text !== '') found.push({ text, at: `${path}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}` });
  };
  const visit = (node: ts.Node): void => {
    if (ts.isTaggedTemplateExpression(node) && ts.isIdentifier(node.tag) && node.tag.text === 't') add(node, templateKey(node.template));
    else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      const name = node.expression.text;
      const places = Object.hasOwn(TAKERS, name) ? TAKERS[name] : [];
      for (const place of places) for (const each of stringsOf(node.arguments[place] ?? node)) add(each, each.text);
      // A count of one noun makes its plural with an s: "1 pack", "12 packs".
      if (COUNTS.has(name) && node.arguments.length === 2) for (const each of stringsOf(node.arguments[1])) add(node, `${each.text}s`);
    } else if (ts.isPropertyAssignment(node) && node.name.getText() === 'unit') {
      for (const each of stringsOf(node.initializer)) add(each, each.text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

/** The words of a page's HTML: its text, and the attributes a viewer sees or hears. */
export function textsInPage(path: string): SourceText[] {
  const html = read(path).replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|noscript|style)\b[\s\S]*?<\/\1>/g, '');
  const body = html.slice(html.indexOf('<title>'));
  const texts = [...body.matchAll(/\b(?:aria-label|title)="([^"]*)"|<(?:span|p)[^>]* lang="[a-z]+"[^>]*>[^<]*<|>([^<]*)</g)].map(([, spoken, shown]) => spoken ?? shown ?? '');
  const plain = (text: string): string => text.replace(/&amp;/g, '&').replace(/&nbsp;/g, '\u00a0').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/[ \n\r\t]+/g, ' ').trim();
  return texts.map(plain).filter((text) => /[A-Za-z]{2}/.test(text)).map((text) => ({ text, at: path }));
}

const fromFile = (at: string, texts: readonly (string | undefined)[]): SourceText[] => texts.filter((text): text is string => Boolean(text)).map((text) => ({ text, at }));

/** The lines of src/data and of the contracts that the screen shows. */
export function textsInData(): SourceText[] {
  const flow = ({ stages }: { stages: readonly { steps: readonly { name: string; does: string }[] }[] }): string[] => stages.flatMap(({ steps }) => steps.flatMap(({ name, does }) => [name, does]));
  const products = plant.yogurt.products.map(({ name }) => name);
  return [
    ...fromFile('src/contracts', [...Object.values(LINE_NAMES), ...Object.values(ZONE_NAMES)]),
    ...fromFile('src/data/plant.json', [...products, ...products.map(shortName)]),
    ...fromFile('src/data/stages.json', stages.flatMap(({ name, shortName: short, description, values, tourCaption }) => [name, short, description, ...values.flatMap(({ label, unit }) => [label, unit]), ...tourCaption])),
    ...fromFile('src/data/yogurtFlow.json', flow(yogurtFlow)),
    ...fromFile('src/data/scmFlow.json', flow(scmFlow)),
    ...fromFile('src/data/scenarios.json', scenarios.scenarios.flatMap(({ name, description }) => [name, description])),
    ...fromFile('src/data/machineNotes.json', machineNotes.notes.flatMap(({ title, summary, sections }) => [title, summary, ...sections.flatMap(({ heading, text }) => [heading, text])])),
    ...fromFile('src/data/walkMachines.json', walkMachines.machines.map((machine) => ('text' in machine ? machine.text : undefined))),
    ...fromFile('src/data/guide.json', Object.values(guide.talks).flatMap((lines) => lines.map(({ text }) => text))),
  ];
}

/** The names made at run time: the panel's rows ("Filler A"), a machine note's readings, the 3D plant's machines. */
export function textsMade(): SourceText[] {
  const host = createEquipmentHost(new THREE.Scene(), undefined, { heroModels: false });
  const machines = host.equipment.map(({ label }) => label);
  host.dispose();
  return [
    ...fromFile('src/ui/panelRows.ts', Object.values(PANEL_STATE_ROWS).flatMap((rows) => rows.map(({ label }) => label))),
    ...fromFile('src/ui/machineNotes.ts', Object.values(NOTE_FACTS).flatMap((facts) => Object.keys(facts))),
    ...fromFile('src/scene/equipment', machines),
  ];
}

/** Every text on screen but the model's own messages (tests/i18n/simTexts.ts) and the About page. */
export function allTexts(): SourceText[] {
  return [
    ...[...filesUnder('src/ui'), ...filesUnder('src/scene'), ...filesUnder('src/factory')].flatMap(textsInCode),
    ...textsInPage('index.html'),
    ...textsInPage('factory.html'),
    ...textsInData(),
    ...textsMade(),
  ];
}
