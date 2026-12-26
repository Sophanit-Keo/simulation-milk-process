// The Khmer texts (phase 34, D42): a chunk of its own, loaded when a viewer first asks for Khmer. One file for each part
// of the screen; plan/khmer-glossary.md has the words they share.
import type { LangTexts, Texts } from '..';
import aboutKhmer from './about.md?raw';
import common from './common.json';
import screen from './screen.json';
import sim from './sim.json';

export const texts: Texts = { ...common, ...screen };
export const simTexts: Texts = sim;
export const about: LangTexts['about'] = aboutKhmer;
