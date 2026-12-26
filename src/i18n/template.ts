// A text with places for values: "Batch {0} released" (phase 34, D42).

/** A piece of a text: words, or the number of the value that goes there. */
export type Piece = string | number;

const PLACE = /\{(\d+)\}/;

/** "Batch {0} released" → ['Batch ', 0, ' released']. */
export function parsePieces(text: string): readonly Piece[] {
  // split() with a group gives the words and the numbers in turn.
  return text.split(PLACE).flatMap((part, i): Piece[] => (i % 2 === 1 ? [Number(part)] : part === '' ? [] : [part]));
}

export function fill(pieces: readonly Piece[], values: readonly (string | number)[]): string {
  let text = '';
  for (const piece of pieces) text += typeof piece === 'number' ? String(values[piece] ?? '') : piece;
  return text;
}

/** The numbers of a text's places, in order, each once. */
export function placesOf(text: string): number[] {
  const places = parsePieces(text).filter((piece): piece is number => typeof piece === 'number');
  return [...new Set(places)].sort((a, b) => a - b);
}
