// Line drawings for buttons (phase 33): own work, 20 × 20, drawn in the text's colour (styles/app.css .icon). Each part of
// the screen names its own: walk/icons.ts, guide/icons.ts.
const SVG = 'http://www.w3.org/2000/svg';

export function drawIcon(id: string, path: string): SVGSVGElement {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('class', `icon icon-${id}`);
  svg.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS(SVG, 'path');
  line.setAttribute('d', path);
  svg.append(line);
  return svg;
}

/** Draws another icon in the same place; touches the DOM only on a change. */
export function redrawIcon(svg: SVGSVGElement, id: string, path: string): void {
  if (svg.classList.contains(`icon-${id}`)) return;
  svg.setAttribute('class', `icon icon-${id}`);
  svg.firstElementChild?.setAttribute('d', path);
}
