// The one sound element of the page, with which the tour guide speaks (phase 35, D47). A browser lets a page make a sound
// only once the viewer has pressed something, and an iPhone's only from an element that was played in that very press. The
// guide's own part of the program and the first recording come a moment later, so the press itself plays a tenth of a
// second of silence on the element that the guide then speaks with.
const SILENCE = `data:audio/wav;base64,UklGRkMDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YR8DAACA${'gICA'.repeat(266)}`;

let player: HTMLAudioElement | null = null;

/** The element: made once and kept, whatever HUD is built around it. */
export function voicePlayer(): HTMLAudioElement {
  player ??= new Audio();
  return player;
}

/** To be called while the browser still counts the moment as the viewer's press. */
export function wakePlayer(): void {
  const own = voicePlayer();
  if (!own.paused) return;
  own.src = SILENCE;
  own.play().catch(() => {}); // refused: the guide's voice finds that out when it is to be heard (guide/voice.ts)
}
