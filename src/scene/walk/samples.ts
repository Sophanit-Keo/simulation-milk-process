// What the inspector takes in the hand for a check on a product (phase 33): a sample bottle of milk, a 1 L pack, a yogurt
// cup and a can of condensed milk, at their real sizes. Each is one small mesh with a colour a vertex.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { WalkSample } from '../../contracts';

interface Part {
  geometry: THREE.BufferGeometry;
  hex: number;
}

const tin = 0xc8cfd4;

/** Upright on y, its middle at the origin. */
const PARTS: Readonly<Record<WalkSample, () => Part[]>> = {
  // A 250 mL sample bottle: 64 mm across and 130 mm tall, filled to the shoulder.
  bottle: () => [
    { geometry: lathe([[0, -0.06], [0.03, -0.06], [0.032, -0.055], [0.032, 0.02], [0.029, 0.034], [0.018, 0.045], [0.018, 0.048]]), hex: 0xf4f1e6 },
    { geometry: lathe([[0.021, 0.046], [0.021, 0.066], [0.019, 0.069], [0, 0.069]]), hex: 0x2f7fd2 },
    { geometry: lathe([[0.0325, -0.03], [0.0325, 0.006]]), hex: 0xffffff },
    { geometry: lathe([[0.0327, -0.004], [0.0327, 0.002]]), hex: 0x1767b0 },
  ],
  // A 1 L carton (95 × 63 × 165 mm; the plant's, plan 06), with its cap.
  pack: () => [
    { geometry: new THREE.BoxGeometry(0.063, 0.165, 0.095), hex: 0xf7f7f2 },
    { geometry: new THREE.BoxGeometry(0.0636, 0.05, 0.0956).translate(0, 0.02, 0), hex: 0x1767b0 },
    { geometry: new THREE.BoxGeometry(0.0634, 0.012, 0.0954).translate(0, -0.06, 0), hex: 0x7fb2dc },
    { geometry: new THREE.CylinderGeometry(0.014, 0.014, 0.012, 16).translate(0, 0.088, 0.02), hex: 0x1767b0 },
  ],
  // A 125 g cup: 75 mm across the rim and 70 mm tall, with its foil.
  cup: () => [
    { geometry: lathe([[0, -0.035], [0.024, -0.035], [0.034, 0.031]]), hex: 0xf7f4ee },
    { geometry: lathe([[0.0292, -0.004], [0.0322, 0.018]]), hex: 0x8d5bb0 },
    { geometry: lathe([[0.034, 0.031], [0.0375, 0.0312], [0.0375, 0.034], [0, 0.0345]]), hex: 0xd9dee2 },
  ],
  // A 397 g can: 75 mm across and 83 mm tall (plan 13), its seams standing proud and a paper label between them.
  can: () => [
    { geometry: lathe([[0, -0.0395], [0.034, -0.0395], [0.0355, -0.0415], [0.0375, -0.0405], [0.0375, -0.037], [0.0362, -0.036], [0.0362, 0.036], [0.0375, 0.037], [0.0375, 0.0405], [0.0355, 0.0415], [0.034, 0.0395], [0, 0.0395]]), hex: tin },
    { geometry: lathe([[0.0365, -0.033], [0.0365, 0.033]]), hex: 0xf3e6c4 },
    { geometry: lathe([[0.0367, -0.012], [0.0367, 0.014]]), hex: 0xb4452f },
  ],
};

function lathe(points: readonly (readonly [radiusM: number, yM: number])[]): THREE.BufferGeometry {
  return new THREE.LatheGeometry(points.map(([radiusM, yM]) => new THREE.Vector2(radiusM, yM)), 24);
}

export function buildSample(kind: WalkSample): THREE.Mesh {
  const color = new THREE.Color();
  const parts = PARTS[kind]().map(({ geometry, hex }) => {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    flat.deleteAttribute('uv');
    const count = flat.getAttribute('position').count;
    const colors = new Float32Array(count * 3);
    color.set(hex);
    for (let i = 0; i < count; i++) color.toArray(colors, i * 3);
    flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return flat;
  });
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'can' ? 0.35 : 0.5, metalness: kind === 'can' ? 0.4 : 0, side: THREE.DoubleSide }));
  mesh.name = `sample-${kind}`;
  mesh.castShadow = true;
  mesh.raycast = () => {};
  return mesh;
}
