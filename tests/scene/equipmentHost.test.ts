import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EquipmentContext } from '../../src/scene/equipment';
import { createEquipmentHost, type EquipmentHostOptions } from '../../src/scene/equipmentHost';
import { stubTheme } from './browserStubs';

// The host owns what it loads for the equipment: each GLB's scene (whose clones share its geometries,
// materials and textures) and the token prints. Its dispose() must free them before it returns, because
// world.ts disposes the renderer straight after, and a free that comes later never reaches the GPU.

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** A loaded GLB as GLTFLoader gives it: a scene with a textured mesh in a group, and the parts to watch. */
function gltfScene() {
  const geometry = new THREE.BoxGeometry();
  const map = new THREE.Texture();
  const material = new THREE.MeshStandardMaterial({ map });
  const scene = new THREE.Group();
  scene.add(new THREE.Group().add(new THREE.Mesh(geometry, material)));
  return { scene, parts: [geometry, material, map] };
}

/** Records which of `parts` have fired 'dispose'. */
function watchDisposal(parts: readonly THREE.EventDispatcher<{ dispose: object }>[]): Set<unknown> {
  const disposed = new Set<unknown>();
  for (const part of parts) part.addEventListener('dispose', () => disposed.add(part));
  return disposed;
}

/** A host whose one module asks for what `use` asks for; `ready` settles once every load has. */
function hostUsing(use: (ctx: EquipmentContext) => Promise<unknown>[], options: EquipmentHostOptions = {}) {
  stubTheme();
  let ready: Promise<unknown> = Promise.resolve();
  const host = createEquipmentHost(new THREE.Scene(), [
    (ctx) => {
      ready = Promise.allSettled(use(ctx));
      return [];
    },
  ], options);
  return { host, ready: () => ready };
}

describe('equipmentHost.dispose', () => {
  it('frees every loaded model and token print before it returns', async () => {
    const truck = gltfScene();
    const forklift = gltfScene();
    const print = new THREE.Texture<HTMLImageElement>();
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async (url) => {
      const { scene } = url.endsWith('truck.glb') ? truck : forklift;
      return { scene } as unknown as GLTF;
    });
    vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockResolvedValue(print);
    const { host, ready } = hostUsing((ctx) => [
      ctx.loadModel('vehicles/truck.glb'),
      ctx.loadModel('vehicles/truck.glb'),
      ctx.loadModel('vehicles/forklift.glb'),
      ctx.loadTexture?.('carton.png') ?? Promise.reject(new Error('the host loads no textures')),
    ]);
    await ready();
    const parts = [...truck.parts, ...forklift.parts, print];
    const disposed = watchDisposal(parts);

    host.dispose(); // no await: everything is freed by the time it returns
    expect(parts.filter((part) => !disposed.has(part)).map((part) => part.constructor.name), 'not freed').toEqual([]);
  });

  it('frees a model or print that arrives after dispose', async () => {
    const late = gltfScene();
    const print = new THREE.Texture<HTMLImageElement>();
    let arrive = (): void => {};
    const arrived = new Promise<void>((resolve) => (arrive = resolve));
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async () => {
      await arrived;
      return { scene: late.scene } as unknown as GLTF;
    });
    vi.spyOn(THREE.TextureLoader.prototype, 'loadAsync').mockImplementation(async () => {
      await arrived;
      return print;
    });
    const { host, ready } = hostUsing((ctx) => [
      ctx.loadModel('vehicles/truck.glb'),
      ctx.loadTexture?.('pallet.png') ?? Promise.reject(new Error('the host loads no textures')),
    ]);
    const parts = [...late.parts, print];
    const disposed = watchDisposal(parts);

    host.dispose();
    arrive();
    await ready();
    expect(parts.filter((part) => !disposed.has(part)).map((part) => part.constructor.name), 'not freed').toEqual([]);
  });
});

describe('the steel, for a scene that has a room for it to mirror (phase 37, D53)', () => {
  /** What three.js would compile a material to: its own shader, as the material's hook leaves it. */
  const fragmentOf = (material: THREE.Material): string => {
    const shader = { uniforms: {}, vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader };
    material.onBeforeCompile(shader as unknown as Parameters<THREE.Material['onBeforeCompile']>[0], null as unknown as THREE.WebGLRenderer);
    return shader.fragmentShader;
  };
  const painted = (name: string): THREE.MeshStandardMaterial => Object.assign(new THREE.MeshStandardMaterial(), { name });
  const load = async (options: EquipmentHostOptions, paths: Record<string, THREE.MeshStandardMaterial[]>) => {
    vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockImplementation(async (url) => {
      const scene = new THREE.Group();
      const path = Object.keys(paths).find((each) => url.endsWith(each)) ?? '';
      for (const material of paths[path] ?? []) scene.add(new THREE.Mesh(new THREE.BoxGeometry(), material));
      return { scene } as unknown as GLTF;
    });
    const { host, ready } = hostUsing((ctx) => Object.keys(paths).map((path) => ctx.loadModel(path)), options);
    expect(host.modelsLoaded).toBe(0);
    await ready();
    expect(host.modelsLoaded).toBe(Object.keys(paths).length);
    return host;
  };

  it('shines, and stays the plainer steel where there is none, as on the Factory board’s floor', async () => {
    const [shining, plain] = [await load({ mirrors: true }, {}), await load({}, {})];
    const { steel, steelDark, paint } = shining.materials as Record<string, THREE.MeshStandardMaterial>;
    const { steel: plainSteel, steelDark: plainDark, paint: plainPaint } = plain.materials as Record<string, THREE.MeshStandardMaterial>;
    expect(steel?.metalness).toBeGreaterThan(0.8);
    expect(steelDark?.metalness).toBeGreaterThan(0.7);
    expect(plainSteel?.metalness).toBeLessThan(0.6); // black without a room
    expect(plainDark?.metalness).toBeLessThan(0.6);
    expect(paint?.metalness).toBe(plainPaint?.metalness);
    for (const host of [shining, plain]) host.dispose();
  });

  it('is in the machines’ models where they are grey, and in the conveyors; the trucks and forklifts are painted', async () => {
    const [tank, glass, belt, cab, shell] = [painted('aseptic_paint'), painted('aseptic_glass'), painted('conveyor'), painted('truck_paint'), painted('truck_paint')];
    const host = await load({ mirrors: true }, { 'hero/aseptic-tank.glb': [tank, glass], 'kenney/conveyor-stripe.glb': [belt], 'vehicles/truck.glb': [cab] });
    const before = THREE.ShaderLib.physical.fragmentShader;
    expect(before).toContain('#include <metalnessmap_fragment>'); // where steel.ts puts its lines
    expect(fragmentOf(tank)).toContain('bareSteel');
    expect(fragmentOf(belt)).toContain('kitSteel');
    // Not one program for both, which three.js would take them for.
    expect(new Set([tank, belt, cab].map((material) => material.customProgramCacheKey())).size).toBe(3);
    for (const material of [glass, cab]) expect(fragmentOf(material)).toBe(before);
    host.dispose();
    const plain = await load({}, { 'hero/aseptic-tank.glb': [shell] });
    expect(fragmentOf(shell)).toBe(before);
    plain.dispose();
  });
});
