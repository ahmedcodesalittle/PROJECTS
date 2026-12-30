import * as THREE from 'three';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';

type Sorter = (middle: THREE.Vector3) => number;

/** Sorts a shape's triangles into groups. The breaks follow the triangles, so they come out a little ragged. */
function separate(geometry: THREE.BufferGeometry, groups: number, groupOf: Sorter): THREE.BufferGeometry[] {
  const source = geometry.index ? geometry.toNonIndexed() : geometry;
  const { position, normal, uv } = source.attributes;
  const sorted = Array.from({ length: groups }, () => ({ position: [] as number[], normal: [] as number[], uv: [] as number[] }));
  const middle = new THREE.Vector3();
  const corner = new THREE.Vector3();

  for (let first = 0; first < position.count; first += 3) {
    middle.set(0, 0, 0);
    for (let at = first; at < first + 3; at++) middle.add(corner.fromBufferAttribute(position, at));
    const group = sorted[groupOf(middle.divideScalar(3))];
    for (let at = first; at < first + 3; at++) {
      group.position.push(position.getX(at), position.getY(at), position.getZ(at));
      group.normal.push(normal.getX(at), normal.getY(at), normal.getZ(at));
      group.uv.push(uv.getX(at), uv.getY(at));
    }
  }

  return sorted.map((group) => {
    const part = new THREE.BufferGeometry();
    part.setAttribute('position', new THREE.Float32BufferAttribute(group.position, 3));
    part.setAttribute('normal', new THREE.Float32BufferAttribute(group.normal, 3));
    part.setAttribute('uv', new THREE.Float32BufferAttribute(group.uv, 2));
    return part;
  });
}

/** Two halves of the foot, then three of whatever stood on it. */
export function shatter(geometry: THREE.BufferGeometry): THREE.BufferGeometry[] {
  geometry.computeBoundingBox();
  const waist = (geometry.boundingBox?.max.y ?? 1) * 0.42;
  return separate(geometry, 5, ({ x, y, z }) => {
    if (y < waist + x * 0.3) return z + x * 0.4 > 0 ? 0 : 1;
    const turn = (Math.atan2(z, x) / (Math.PI * 2) + 1.12) % 1;
    return 2 + Math.floor(turn * 3);
  });
}

export const splitInTwo = (geometry: THREE.BufferGeometry) => separate(geometry, 2, ({ x }) => (x < 0 ? 0 : 1));

/** Wanders either side of the middle, as a tear does, but less where the card narrows to the cross. */
const tearAt = (height: number) =>
  (height > 0.7 ? 0.3 : 1) * (0.028 * Math.sin(height * 21) + 0.017 * Math.sin(height * 53 + 1));

export function tearInTwo(geometry: THREE.BufferGeometry) {
  const fine = new TessellateModifier(0.045, 10).modify(geometry.clone());
  return separate(fine, 2, ({ x, y }) => (x < tearAt(y) ? 0 : 1));
}
