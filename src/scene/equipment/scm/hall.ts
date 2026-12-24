// The condensed milk hall's static parts in one mesh (phase 32). The overview stands at its budget of draw calls (phase
// 20), and this line has some twenty machines, so they are not built one mesh a material as the others are: every
// machine's parts go into one geometry with a colour and a finish a vertex, which is one draw call and one more for its
// shadow. The finish, a roughness and a metalness, stands in for the materials, so stainless steel shines here as it does
// on the other lines, and its colour follows the theme.
//
// A click must still find the machine under it, so each machine keeps an object of its own: a mesh over its own stretch
// of the hall's triangles whose material is invisible. three.js draws no invisible material and gives it no shadow, but
// the ray that a click casts still hits its triangles (tests/scene/scmLine.test.ts holds it to that).
import * as THREE from 'three';
import type { StageId } from '../../../contracts';
import type { PointM } from '../../layout';
import type { SizeM } from '../liquid/builder';
import type { Kit, Shape } from '../liquid/kit';
import type { EquipmentContext, MaterialName } from '../types';

/** Paints of this hall's own, beside the plant's shared materials. */
const OWN_FINISHES = {
  /** The sugar silo and the evaporator's cladding: painted sheet. */
  sheet: { hex: 0xdfe5e8, metalness: 0.15, roughness: 0.55 },
  /** The Angelus seamer's castings. */
  casting: { hex: 0x7f9a92, metalness: 0.3, roughness: 0.5 },
  /** Guard rails and safety posts. */
  safety: { hex: 0xe0b43a, metalness: 0.1, roughness: 0.6 },
  /** Panels, screens' frames and the magnet head. */
  dark: { hex: 0x2b3238, metalness: 0.2, roughness: 0.6 },
} as const;

export type Finish = Exclude<MaterialName, 'glass'> | keyof typeof OWN_FINISHES;
/** The kit's unit shapes, and a ring lying flat: 1 m in radius, a twentieth of that thick. */
export type HallShape = Shape | 'ring';

export interface PartTurn {
  /** Euler angles in three.js's XYZ order, as the other builder's. */
  rotationRad?: readonly [xRad: number, yRad: number, zRad: number];
}

/** What draws one machine: parts in world metres, sizes as the machine builder's (a cylinder's are radius, height, radius). */
export interface Parts {
  part(shape: HallShape, finish: Finish, atM: PointM, sizeM: SizeM, turn?: PartTurn): void;
  box(finish: Finish, atM: PointM, sizeM: SizeM, turn?: PartTurn): void;
  /** Round legs under a vessel, on a circle, the first at 0.4 rad. */
  legs(centreM: readonly [xM: number, zM: number], circleRadiusM: number, heightM: number, count: number, legRadiusM: number): void;
  /** A straight round bar or tube from one point to another. */
  tube(finish: Finish, fromM: PointM, toM: PointM, radiusM: number): void;
}

export interface HallBuild {
  /** Every static part of the line; it takes no clicks. */
  readonly mesh: THREE.Mesh;
  /** Re-reads the shared materials' colours, which the host has just themed. */
  applyTheme(): void;
  dispose(): void;
}

const _matrix = new THREE.Matrix4();
const _normalMatrix = new THREE.Matrix3();
const _position = new THREE.Vector3();
const _quaternion = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _from = new THREE.Vector3();
const _to = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);

interface Stretch {
  group: THREE.Group;
  /** Its triangles in the hall's index, and its corners. */
  firstIndex: number;
  endIndex: number;
  box: THREE.Box3;
}

export class HallBuilder {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly indices: number[] = [];
  /** Each part's vertices and finish, in order. */
  private readonly runs: { count: number; finish: Finish }[] = [];
  private readonly stretches: Stretch[] = [];
  private readonly shapes = new Map<HallShape, THREE.BufferGeometry>();
  private open: Stretch | null = null;

  constructor(
    private readonly ctx: EquipmentContext,
    private readonly kit: Kit,
  ) {}

  /** Machine `id`: `draw` adds its parts, and a click on any of them finds the object returned. */
  machine(id: string, stage: StageId, draw: (m: Parts) => void): THREE.Group {
    if (this.open) throw new Error(`${id}: one machine at a time`);
    const group = new THREE.Group();
    group.name = id;
    group.userData = { equipmentId: id, stage };
    this.open = { group, firstIndex: this.indices.length, endIndex: this.indices.length, box: new THREE.Box3() };
    draw(this.parts);
    this.open.endIndex = this.indices.length;
    if (this.open.endIndex === this.open.firstIndex) throw new Error(`${id}: a machine needs a part to click on`);
    this.stretches.push(this.open);
    this.open = null;
    return group;
  }

  /** Parts of the hall that belong to no machine. */
  scenery(draw: (m: Parts) => void): void {
    if (this.open) throw new Error('scenery: a machine is still open');
    draw(this.parts);
  }

  private readonly parts: Parts = {
    part: (shape, finish, atM, sizeM, turn) => {
      _quaternion.setFromEuler(_euler.set(...(turn?.rotationRad ?? [0, 0, 0])));
      this.add(shape, finish, _matrix.compose(_position.set(...atM), _quaternion, _scale.set(...sizeM)));
    },
    box: (finish, atM, sizeM, turn) => this.parts.part('box', finish, atM, sizeM, turn),
    legs: ([xM, zM], circleRadiusM, heightM, count, legRadiusM) => {
      for (let i = 0; i < count; i++) {
        const angleRad = (i / count) * Math.PI * 2 + 0.4;
        this.parts.part('cyl8', 'steelDark', [xM + circleRadiusM * Math.cos(angleRad), heightM / 2, zM + circleRadiusM * Math.sin(angleRad)], [legRadiusM, heightM, legRadiusM]);
      }
    },
    tube: (finish, fromM, toM, radiusM) => {
      _from.set(...fromM);
      _to.set(...toM);
      const lengthM = _from.distanceTo(_to);
      _position.addVectors(_from, _to).multiplyScalar(0.5);
      _quaternion.setFromUnitVectors(_up, _to.sub(_from).normalize());
      this.add('cylLo', finish, _matrix.compose(_position, _quaternion, _scale.set(radiusM, lengthM, radiusM)));
    },
  };

  private shape(shape: HallShape): THREE.BufferGeometry {
    if (shape !== 'ring') return this.kit.shape(shape);
    let ring = this.shapes.get(shape);
    if (!ring) {
      ring = new THREE.TorusGeometry(1, 0.05, 6, 32).rotateX(Math.PI / 2);
      this.shapes.set(shape, ring);
    }
    return ring;
  }

  private add(shape: HallShape, finish: Finish, matrix: THREE.Matrix4): void {
    const unit = this.shape(shape);
    const position = unit.getAttribute('position');
    const normal = unit.getAttribute('normal');
    const index = unit.index;
    if (!index) throw new Error(`hall: the ${shape} has no index`);
    const first = this.positions.length / 3;
    _normalMatrix.getNormalMatrix(matrix);
    for (let v = 0; v < position.count; v++) {
      _position.fromBufferAttribute(position, v).applyMatrix4(matrix);
      this.positions.push(_position.x, _position.y, _position.z);
      this.open?.box.expandByPoint(_position);
      _position.fromBufferAttribute(normal, v).applyMatrix3(_normalMatrix).normalize();
      this.normals.push(_position.x, _position.y, _position.z);
    }
    for (let i = 0; i < index.count; i++) this.indices.push(first + index.getX(i));
    this.runs.push({ count: position.count, finish });
  }

  private finishOf(finish: Finish): { color: THREE.Color; roughness: number; metalness: number } {
    if (finish in OWN_FINISHES) {
      const { hex, roughness, metalness } = OWN_FINISHES[finish as keyof typeof OWN_FINISHES];
      return { color: new THREE.Color(hex), roughness, metalness };
    }
    const shared = this.ctx.materials[finish as MaterialName] as THREE.MeshStandardMaterial;
    return { color: shared.color, roughness: shared.roughness, metalness: shared.metalness };
  }

  /** The hall's one mesh, and each machine's own stretch of it to click on. */
  build(name: string): HallBuild {
    const count = this.positions.length / 3;
    const position = new THREE.Float32BufferAttribute(this.positions, 3);
    const normal = new THREE.Float32BufferAttribute(this.normals, 3);
    const index = count > 65_535 ? new THREE.Uint32BufferAttribute(this.indices, 1) : new THREE.Uint16BufferAttribute(this.indices, 1);
    const color = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
    const finish = new THREE.BufferAttribute(new Float32Array(count * 2), 2);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', position);
    geometry.setAttribute('normal', normal);
    geometry.setAttribute('color', color);
    geometry.setAttribute('finish', finish);
    geometry.setIndex(index);

    const paint = (): void => {
      let v = 0;
      for (const run of this.runs) {
        const look = this.finishOf(run.finish);
        for (const end = v + run.count; v < end; v++) {
          color.setXYZ(v, look.color.r, look.color.g, look.color.b);
          finish.setXY(v, look.roughness, look.metalness);
        }
      }
      color.needsUpdate = true;
      finish.needsUpdate = true;
    };
    paint();

    const material = finishMaterial();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    // A click goes to the machines' own stretches below.
    mesh.raycast = () => {};

    const pickMaterial = new THREE.MeshBasicMaterial({ visible: false });
    pickMaterial.name = 'scm-pick';
    const picks = this.stretches.map(({ group, firstIndex, endIndex, box }) => {
      const stretch = new THREE.BufferGeometry();
      stretch.setAttribute('position', position);
      stretch.setIndex(index);
      stretch.setDrawRange(firstIndex, endIndex - firstIndex);
      // By hand: worked out from the attributes, they would be the whole hall's.
      stretch.boundingBox = box;
      stretch.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const pick = new THREE.Mesh(stretch, pickMaterial);
      pick.name = `${group.name}-pick`;
      group.add(pick);
      return stretch;
    });

    return {
      mesh,
      applyTheme: paint,
      dispose: () => {
        geometry.dispose();
        for (const stretch of picks) stretch.dispose();
        for (const shape of this.shapes.values()) shape.dispose();
        this.shapes.clear();
        material.dispose();
        pickMaterial.dispose();
      },
    };
  }
}

/** A standard material that takes its roughness and its metalness from each vertex's `finish`. */
function finishMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true });
  material.name = 'scm-hall';
  material.customProgramCacheKey = () => 'scm-hall-finish';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 finish;\nvarying vec2 vFinish;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvFinish = finish;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFinish;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n\troughnessFactor = vFinish.x;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n\tmetalnessFactor = vFinish.y;');
  };
  return material;
}
