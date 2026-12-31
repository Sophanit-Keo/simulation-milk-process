// The words that stand in index.html itself (phase 34, D43): the title, the headings, the KPI cards' names, the hints. The
// page is in English there; this puts them in the viewer's language, and back.
import { tr } from '../i18n';

/** What each text node and attribute said in English, from the first time it was read. */
const english = new WeakMap<Node, Map<string, string>>();

function original(node: Node, name: string, now: string): string {
  let kept = english.get(node);
  if (!kept) english.set(node, (kept = new Map()));
  const text = kept.get(name) ?? now;
  kept.set(name, text);
  return text;
}

/** Attributes that a viewer sees or hears. */
const SPOKEN = ['aria-label', 'title'] as const;

/** Two letters: words. Not "—" or "4 °C". */
const WORDS = /[A-Za-z]{2}/;

/** Keeps the spaces around a text where the page has them, for "OEE <span>fillers</span>". */
const translated = (text: string): string => text.replace(/\S(?:[\s\S]*\S)?/, (words) => tr(words.replace(/\s+/g, ' ')));

/** Puts the page's title in the viewer's language. */
export function translateTitle(doc: Document): void {
  doc.title = tr(original(doc, 'title', doc.title));
}

/** Puts every text under `root` in the viewer's language, as index.html wrote it: call it before the HUD fills the page. */
export function translatePage(root: HTMLElement): void {
  const doc = root.ownerDocument;
  doc.documentElement.dataset.texts = 'ready'; // styles/khmer.css hides the page's words until then
  translateTitle(doc);
  const nodes = doc.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, (node) =>
    // A text that names its language is there in both already (the loading note). What stands in the 3D view, the names of
    // the halls and machines, is not index.html's: the view itself writes it in the viewer's language.
    node instanceof Element && (node.tagName === 'NOSCRIPT' || node.id === 'viewport' || node.hasAttribute('lang')) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  );
  for (let node: Node | null = root; node; node = nodes.nextNode()) {
    if (node instanceof Text) {
      const text = original(node, 'text', node.data);
      if (WORDS.test(text)) node.data = translated(text);
    } else if (node instanceof Element) {
      for (const name of SPOKEN) {
        const now = node.getAttribute(name);
        if (now !== null) node.setAttribute(name, translated(original(node, name, now)));
      }
    }
  }
}
