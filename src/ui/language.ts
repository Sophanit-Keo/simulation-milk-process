// The language of the page (phase 34, D43): English, or Khmer. Each page sets <html lang> in an inline script before any
// text shows: the language its address names (?lang=km, ?lang=en), else the viewer's choice in this browser, else Khmer
// where the browser itself is in Khmer, else English. This module shows it, and changes it afterwards; the texts are
// src/i18n's.
import { currentLang, setLang, watchLang, type Lang, type LoadTexts } from '../i18n';
import { el, onPress } from './dom';

/** Where the choice is kept; the pages' inline scripts read the same key. */
export const LANG_KEY = 'simulation-milk-process:lang';

/** The Khmer texts are a chunk of their own: an English page never loads them. */
const loadKhmer: LoadTexts = () => import('../i18n/km');

// Before anyone else hears of the change: what they build next is laid out by the page's language (styles/khmer.css).
watchLang(() => {
  document.documentElement.lang = currentLang();
});

/** The language the page's inline script chose. */
export function openingLang(): Lang {
  return document.documentElement.lang === 'km' ? 'km' : 'en';
}

/** Shows `lang`. If its texts cannot be had, the page stays in the language it has them for, and the console says so. */
export async function showLang(lang: Lang): Promise<boolean> {
  try {
    await setLang(lang, loadKhmer);
  } catch (error) {
    console.error(`The texts for "${lang}" could not load:`, error);
  }
  document.documentElement.lang = currentLang();
  return currentLang() === lang;
}

/** Shows the language that the viewer has chosen, and keeps the choice. False if its texts cannot be had. */
export async function chooseLang(lang: Lang): Promise<boolean> {
  const shown = await showLang(lang);
  if (shown) keepLang(lang);
  return shown;
}

/** Keeps the choice for next time (when storage can be used), and in the address if that names a language. */
function keepLang(lang: Lang): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Storage blocked: the choice lasts until the page closes.
  }
  const url = new URL(location.href);
  if (!url.searchParams.has('lang')) return;
  url.searchParams.set('lang', lang);
  history.replaceState(history.state, '', url);
}

/** The address of the app's other page. If this page's address names a language, as a shared link does, that one's does too. */
export function pageLink(path: string): string {
  if (!new URLSearchParams(location.search).has('lang')) return path;
  return `${path}${path.includes('?') ? '&' : '?'}lang=${currentLang()}`;
}

/** Each language by its own name. */
export const LANG_NAMES: Readonly<Record<Lang, string>> = { en: 'English', km: 'ខ្មែរ' };
/** What a language's button does, in both: a viewer who reads only one must find it. */
const LANG_TITLES: Readonly<Record<Lang, string>> = {
  en: 'Show in English · បង្ហាញជាភាសាអង់គ្លេស',
  km: 'បង្ហាញជាភាសាខ្មែរ · Show in Khmer',
};

/**
 * A button that switches between English and Khmer. It names the language it switches to, in that language. The plant
 * runs on: main.ts builds the HUD anew in the other language, and this button with it, so the focus goes to the new one.
 */
export function createLangToggle(signal: AbortSignal, testId = 'lang-toggle'): HTMLButtonElement {
  const next: Lang = currentLang() === 'km' ? 'en' : 'km';
  const button = el('button', 'link lang-toggle', LANG_NAMES[next]);
  button.type = 'button';
  button.lang = next;
  button.title = LANG_TITLES[next];
  button.dataset.testid = testId;
  onPress(
    button,
    () => {
      const byKeyboard = button.matches(':focus-visible');
      button.disabled = true;
      void chooseLang(next).then(() => {
        button.disabled = false;
        const now = document.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`);
        if (byKeyboard) now?.focus();
      });
    },
    signal,
  );
  return button;
}
