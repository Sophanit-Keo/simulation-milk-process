// The light of the 3D view (phase 37, D52 and D53): a model on a table seen from above, a hall for whoever stands in it. What
// it looks like was judged by eye; this holds what the rest counts on: the lamps come up and go down, the haze and the floor
// with them, the shadows stay with whoever is there, and the screen's curve is really in three.js's shader.
import * as THREE from 'three';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { PLANT_BOUNDS, PLANT_HEIGHT_M } from '../../src/scene/layout';
import { createPlantLight, type PlantLight } from '../../src/scene/light';
import { DAY_COLORS } from '../../src/scene/theme';
import { stubMatchMedia, stubTheme } from './browserStubs';

const mocks = vi.hoisted(() => ({ roomDisposed: vi.fn() }));
vi.mock('../../src/scene/hall/mirrorRoom', async (importOriginal) => {
  const { Texture } = await import('three');
  const { ROOM_LIGHT } = await importOriginal<typeof import('../../src/scene/hall/mirrorRoom')>();
  return { ROOM_LIGHT, drawMirrorRoom: () => ({ texture: Object.assign(new Texture(), { name: 'room' }), dispose: mocks.roomDisposed }) };
});

let page: Record<string, string>;
let scene: THREE.Scene;
let renderer: { toneMapping: THREE.ToneMapping };
let floor: { setFinish: Mock<(shade: number, rough: number) => void> };
let light: PlantLight;
const open = (lessMotion = false): void => {
  stubMatchMedia((query) => lessMotion && query.includes('reduced-motion'));
  scene = new THREE.Scene();
  renderer = { toneMapping: THREE.NoToneMapping };
  floor = { setFinish: vi.fn() };
  light = createPlantLight(scene, renderer as unknown as THREE.WebGLRenderer, floor);
  light.applyTheme();
};
beforeEach(() => {
  page = stubTheme();
  mocks.roomDisposed.mockClear();
  open();
});
afterEach(() => vi.unstubAllGlobals());

const sun = (): THREE.DirectionalLight => scene.children.find((child) => child instanceof THREE.DirectionalLight) as THREE.DirectionalLight;
const sky = (): THREE.HemisphereLight => scene.children.find((child) => child instanceof THREE.HemisphereLight) as THREE.HemisphereLight;
const haze = (): THREE.Fog => scene.fog as THREE.Fog;
const look = () => ({ sun: sun().intensity, sky: sky().intensity, mirror: scene.environmentIntensity, haze: haze().far, floor: floor.setFinish.mock.lastCall as [shade: number, rough: number] });

describe('the light of the 3D view', () => {
  it('has the steel mirror a room, and the background and the haze in the theme’s colour', () => {
    expect(scene.environment?.name).toBe('room');
    const day = new THREE.Color(DAY_COLORS['--scene-bg']).getHex();
    expect((scene.background as THREE.Color).getHex()).toBe(day);
    expect(haze().color.getHex()).toBe(day);
    page['--scene-bg'] = '#090e12';
    light.applyTheme();
    expect((scene.background as THREE.Color).getHex()).toBe(0x090e12);
    expect(haze().color.getHex()).toBe(0x090e12);
  });

  it('is dimmer and cooler in the dark theme', () => {
    const day = look();
    page['--scene-bg'] = '#090e12';
    light.applyTheme();
    expect(look().sun).toBeLessThan(day.sun);
    expect(look().mirror).toBeLessThan(day.mirror);
    expect(sun().color.b).toBeGreaterThan(sun().color.r);
  });

  it('has no haze over the plant, whose far end it would hide', () => {
    const farthestM = Math.hypot(PLANT_BOUNDS.xMaxM - PLANT_BOUNDS.xMinM, PLANT_BOUNDS.zMaxM - PLANT_BOUNDS.zMinM, PLANT_HEIGHT_M) + 390;
    expect(haze().near).toBeGreaterThan(farthestM);
  });

  it.each(['#dde5ea', '#090e12'])('brings the lamps of the hall up for whoever comes in, and down again after them (background %s)', (background) => {
    page['--scene-bg'] = background;
    light.applyTheme();
    const over = look();
    const seen: ReturnType<typeof look>[] = [];
    for (let i = 0; i < 100; i++) {
      light.dim(true, 1 / 30);
      seen.push(look());
    }
    const within = look();
    expect(within.haze).toBeLessThan(150);
    expect(within.floor[1]).toBeLessThan(0.5); // polished
    expect(over.floor[1]).toBeGreaterThan(0.9); // plain from above
    // Little by little, and all together.
    const steps = seen.map(({ sun: strength, floor: [, rough] }) => [strength, rough]);
    expect(Math.max(...steps.slice(1).map(([strength], i) => Math.abs(strength - steps[i][0])))).toBeLessThan(0.05);
    expect(steps[0][1]).toBeGreaterThan(0.85);
    // At rest nothing is worked out any more.
    const calls = floor.setFinish.mock.calls.length;
    light.dim(true, 1 / 30);
    expect(floor.setFinish.mock.calls.length).toBe(calls);
    for (let i = 0; i < 100; i++) light.dim(false, 1 / 30);
    expect(look()).toEqual(over);
  });

  it('is there at once where that is asked for, and for less motion', () => {
    light.dim(true, Infinity);
    const within = look();
    open(true);
    light.dim(true, 1 / 30);
    expect(look()).toEqual(within);
  });

  it('casts its shadows over the whole plant, or sharper round whoever stands in it, in steps', () => {
    const wide = sun().shadow.camera.right;
    const at = (): [number, number] => [sun().target.position.x, sun().target.position.z];
    const middle = at();
    light.follow({ xM: 20, zM: -13 });
    expect(sun().shadow.camera.right).toBeLessThan(wide / 2);
    expect(Math.hypot(at()[0] - 20, at()[1] + 13)).toBeLessThan(5);
    const there = at();
    light.follow({ xM: 20.5, zM: -13 }); // a step on, and the shadows' edges stand still
    expect(at()).toEqual(there);
    light.follow({ xM: 27, zM: -13 });
    expect(at()).not.toEqual(there);
    light.follow(null);
    expect(at()).toEqual(middle);
    expect(sun().shadow.camera.right).toBe(wide);
  });

  it('bends in what is brighter than the screen, and shows the room brighter in steel than as a light', () => {
    expect(renderer.toneMapping).toBe(THREE.CustomToneMapping);
    // three.js's own text of the curve, and of the look into the mirrored room, must still be where light.ts puts ours.
    expect(THREE.ShaderChunk.tonemapping_pars_fragment).toContain('float bent = 1.0 - room * room / ( peak + room - from );');
    expect(THREE.ShaderChunk.tonemapping_pars_fragment).not.toContain('vec3 CustomToneMapping( vec3 color ) { return color; }');
    const room = THREE.ShaderChunk.envmap_physical_pars_fragment;
    expect(room).toContain('return PI * roomLight( worldNormal.y ) * envMapIntensity;');
    expect(room).toContain('return 2.2 * roomLight( reflectVec.y ) * envMapIntensity;');
    expect(room).toContain('return 2.2 * textureCubeUV( envMap, envMapRotation * reflectVec, roughness ).rgb * envMapIntensity;');
    expect(room.indexOf('vec3 roomLight( const in float up )')).toBeLessThan(room.indexOf('vec3 getIBLIrradiance('));
  });

  it('frees the room', () => {
    light.dispose();
    expect(mocks.roomDisposed).toHaveBeenCalledTimes(1);
    expect(scene.environment).toBeNull();
  });
});
