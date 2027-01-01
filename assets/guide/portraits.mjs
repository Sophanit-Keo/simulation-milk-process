// Makes the guides' pictures on the start screen (phase 36, D50) from their 3D figures: a portrait of each, and Vina as she
// says hello with the sampeah. Run it again when a guide's look changes (src/scene/guide/guideLooks.ts, guideMesh.ts):
//
//     node assets/guide/portraits.mjs
//
// It opens a page of its own in Playwright's Chromium (or in the one that CHROMIUM names), on a Vite server that is there
// for no longer than that, and writes WebP files with a clear background to public/images/guide/.
import { Buffer } from 'node:buffer';
import { mkdirSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const OUT = new URL('../../public/images/guide/', import.meta.url);

/** The camera and what it looks at, in metres from between the guide's feet; −z is the way they face. */
const PICTURES = {
  vina: { who: 'vina', width: 288, height: 288, fovDeg: 24, cameraM: [-0.35, 1.29, -1.11], targetM: [0, 1.245, 0], turnDeg: 8, gesture: 'rest', mouth: 0.42 },
  dara: { who: 'dara', width: 288, height: 288, fovDeg: 24, cameraM: [0.35, 1.29, -1.11], targetM: [0, 1.245, 0], turnDeg: -8, gesture: 'rest', mouth: 0.42 },
  'vina-hello': { who: 'vina', width: 600, height: 720, fovDeg: 24, cameraM: [-0.4, 1.22, -1.86], targetM: [0, 1.095, 0], turnDeg: 6, gesture: 'greet', mouth: 0 },
};

/** The page's own script: it stands the figure up, lets it move for a while, and hands the picture over. */
const PAGE = `
import * as THREE from 'three';
import { createGuideFigure } from '/src/scene/guide/guideFigure.ts';
import { HEAD_SCALE, LID_M } from '/src/scene/guide/guideSkeleton.ts';

const STEP_S = 1 / 60;
const HEAD_UP_DEG = 13;
window.take = async ({ who, width, height, fovDeg, cameraM, targetM, turnDeg, gesture, mouth }) => {
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  // Drawn at three times the size, for clean edges.
  renderer.setSize(width * 3, height * 3, false);
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xffffff, 1.9);
  sun.position.set(-2.2, 3.4, -4);
  const rim = new THREE.DirectionalLight(0xbfdcff, 0.9);
  rim.position.set(3, 2, 2.5);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa7b4, 1.7), sun, rim);
  const camera = new THREE.PerspectiveCamera(fovDeg, width / height, 0.05, 20);
  camera.position.set(...cameraM);
  camera.lookAt(...targetM);
  const figure = createGuideFigure(who);
  scene.add(figure.object);
  const input = { xM: 0, zM: 0, headingRad: THREE.MathUtils.degToRad(-turnDeg), speedMps: 0, gesture, showM: null, lookM: camera.position.clone(), mouth };
  for (let s = 0; s < 1.4; s += STEP_S) figure.update(STEP_S, input);
  if (gesture === 'greet') {
    // In the bow the eyes are shut and look down; for the picture they are open again, and on the viewer.
    const joint = (name) => figure.object.getObjectByName(name);
    joint('lids').position.y += 0.82 * LID_M * HEAD_SCALE;
    joint('head').rotateX(THREE.MathUtils.degToRad(HEAD_UP_DEG));
  }
  renderer.render(scene, camera);
  const small = document.createElement('canvas');
  small.width = width;
  small.height = height;
  const context = small.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(canvas, 0, 0, width, height);
  return small.toDataURL('image/webp', 0.9);
};
window.ready = true;
`;

const server = await createServer({
  root: ROOT,
  configFile: false,
  logLevel: 'error',
  cacheDir: '.cache/portraits',
  server: { port: 5597, strictPort: true, hmr: false, watch: null },
  plugins: [
    {
      name: 'portraits',
      resolveId: (id) => (id === '/portraits.js' ? id : null),
      load: (id) => (id === '/portraits.js' ? PAGE : null),
      configureServer: (made) => {
        made.middlewares.use('/portraits.html', (_request, response) => {
          response.setHeader('content-type', 'text/html');
          response.end('<!doctype html><script type="module" src="/portraits.js"></script>');
        });
      },
    },
  ],
});
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM, args: ['--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (error) => console.error(error));
  await page.goto('http://localhost:5597/portraits.html');
  await page.waitForFunction(() => window.ready === true);
  mkdirSync(OUT, { recursive: true });
  for (const [name, picture] of Object.entries(PICTURES)) {
    const data = await page.evaluate((wanted) => window.take(wanted), picture);
    const bytes = Buffer.from(data.slice(data.indexOf(',') + 1), 'base64');
    writeFileSync(new URL(`${name}.webp`, OUT), bytes);
    console.log(`${name}.webp  ${picture.width} × ${picture.height}  ${(bytes.length / 1000).toFixed(1)} kB`);
  }
} finally {
  await browser.close();
  await server.close();
}
