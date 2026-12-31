// The Khmer texts (phase 34, D42): a chunk of its own, loaded when a viewer first asks for Khmer. One file for each part
// of the screen; plan/khmer-glossary.md has the words they share.
import type { LangTexts, Texts } from '..';
import aboutKhmer from './about.md?raw';
import common from './common.json';
import factory from './factory.json';
import flow from './flow.json';
import guide from './guide.json';
import notes from './notes.json';
import panel from './panel.json';
import scenarios from './scenarios.json';
import scene from './scene.json';
import scm from './scm.json';
import screen from './screen.json';
import sim from './sim.json';
import stages from './stages.json';
import start from './start.json';
import walk from './walk.json';
import yogurt from './yogurt.json';

export const texts: Texts = {
  ...common,
  ...screen,
  ...start,
  ...panel,
  ...yogurt,
  ...scm,
  ...stages,
  ...flow,
  ...notes,
  ...scenarios,
  ...scene,
  ...walk,
  ...guide,
  ...factory,
};
/** What the model writes in its log, as patterns (simText.ts). */
export const simTexts: Texts = sim;
export const about: LangTexts['about'] = aboutKhmer;
