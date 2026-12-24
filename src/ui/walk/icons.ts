// The walk's toolbar in line drawings (phase 33): own work, 20 × 20, drawn in the text's colour.
const PATHS = {
  map: 'M2.5 5 L7.5 3 L12.5 5 L17.5 3 V15 L12.5 17 L7.5 15 L2.5 17 Z M7.5 3 V15 M12.5 5 V17',
  eye: 'M1.8 10 C4.4 5.8 7 4.4 10 4.4 S15.6 5.8 18.2 10 C15.6 14.2 13 15.6 10 15.6 S4.4 14.2 1.8 10 Z M10 7.4 A2.6 2.6 0 1 0 10 12.6 A2.6 2.6 0 1 0 10 7.4',
  behind: 'M10 3 A2.4 2.4 0 1 0 10 7.8 A2.4 2.4 0 1 0 10 3 M5.4 16.8 V13.6 A3.6 3.6 0 0 1 9 10 H11 A3.6 3.6 0 0 1 14.6 13.6 V16.8',
  screen: 'M3 7.4 V3 H7.4 M12.6 3 H17 V7.4 M17 12.6 V17 H12.6 M7.4 17 H3 V12.6',
  keys: 'M2.5 5.5 H17.5 V14.5 H2.5 Z M5.4 8.4 H5.6 M8.4 8.4 H8.6 M11.4 8.4 H11.6 M14.4 8.4 H14.6 M6 11.8 H14',
  leave: 'M11.5 3 H4 V17 H11.5 M8.4 10 H17 M13.8 6.8 L17 10 L13.8 13.2',
  arrow: 'M10 2.4 L16 16.6 L10 13.4 L4 16.6 Z',
} as const;

export type IconId = keyof typeof PATHS;

export function createIcon(id: IconId): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('class', `icon icon-${id}`);
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', PATHS[id]);
  svg.append(path);
  return svg;
}

export function setIcon(svg: SVGSVGElement, id: IconId): void {
  if (svg.classList.contains(`icon-${id}`)) return;
  svg.setAttribute('class', `icon icon-${id}`);
  svg.firstElementChild?.setAttribute('d', PATHS[id]);
}
