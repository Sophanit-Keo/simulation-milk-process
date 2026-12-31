// What the model writes for people to read (phase 34, D42): the event log, the scenarios' logs and the reasons why one
// cannot start. src/sim stays in English; its strings are read here, as patterns with a place for each value.
import ts from 'typescript';
import { filesUnder, hasWords, parse, templateKey, type SourceText } from './sourceTexts';

/** The mock sims write for tests only. */
const MOCK = /\/mock\w*\.ts$/;

/** Words with a space between them, or one that starts with a capital: 'heatDivert' and 'spoil' are names in the code. */
const forPeople = (text: string): boolean => hasWords(text) && (/\s/.test(text) || /^[A-Z]/.test(text));

/** Every string of the model that a person may read: "Filler {0} stopped: {1}". Not its errors, which stop the app. */
export function modelTexts(): SourceText[] {
  return filesUnder('src/sim')
    .filter((path) => !MOCK.test(path))
    .flatMap((path) => {
      const source = parse(path);
      const found: SourceText[] = [];
      const visit = (node: ts.Node): void => {
        if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isTypeNode(node) || ts.isThrowStatement(node)) return;
        const text = ts.isStringLiteral(node) || ts.isTemplateExpression(node) || ts.isNoSubstitutionTemplateLiteral(node) ? (ts.isStringLiteral(node) ? node.text : templateKey(node)) : '';
        if (forPeople(text)) found.push({ text, at: `${path}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}` });
        ts.forEachChild(node, visit);
      };
      visit(source);
      return found;
    });
}

/**
 * What modelTexts() cannot tell from a name in the code, or finds only in pieces: single words that go into a message
 * ("12 pallets", "The UHT plant is diverting"), and messages that are put together from several strings.
 */
export const MADE_TEXTS: readonly string[] = [
  ...['batch', 'batches', 'pallet', 'pallets', 'cup', 'foil', 'lids', 'outlet', 'reading'],
  ...['docked', 'blocked', 'released', 'destroyed', 'late', 'extra', 'none', 'pass', 'fail'],
  ...['idle', 'diverting', 'cleaning', 'filling', 're-sterilizing'],
  ...['packs/h', 'cups/h', 'cans/h', 'bar', '{0} h', 'day {0}'],
  ...['plain stirred yogurt', 'strawberry stirred yogurt', 'plain set yogurt'],
  'Batch {0} failed incubation: a blown pack at the incubator check: {1} blocked',
  'UHT set point {0} °C gives B* {1}, below 1: diverting to the reject tank',
  'Batch {0} failed the sensory check: a cream layer (creaming risk {1}%): {2} blocked',
  'Batch {0} under investigation{1}',
  'Batches {0} under investigation{1}',
  'Batch {0} awaiting the sensory check{1}',
  'Batches {0} awaiting the sensory check{1}',
  'head {0} {1}, {2}',
];
