import type { Square } from 'chess.js';
import * as THREE from 'three';
import type { TrackedPiece } from '@/features/game/pieces';
import { squareAtSeat } from '../board/squares';
import type { Stage } from './stage';

export type Hit = { square: Square; at: THREE.Vector3 };

export const squareBeneath = ({ x, z }: { x: number; z: number }) =>
  squareAtSeat({ x: Math.floor(x + 4), y: Math.floor(z + 4) });

/** Where a ray meets a level plane above the board. */
export function onLevel({ ray }: THREE.Raycaster, height: number): THREE.Vector3 | null {
  return ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -height), new THREE.Vector3());
}

/** Everything under the pointer, nearest first: the pieces it touches, then the square it reaches. */
export function hitsAlong(caster: THREE.Raycaster, pieces: TrackedPiece[], cast: Stage['cast']): Hit[] {
  const hits = pieces
    .flatMap(({ id, square }) => {
      const mesh = cast.get(id)?.mesh;
      const [first] = mesh ? caster.intersectObject(mesh, false) : [];
      return first ? [{ square, at: first.point, distance: first.distance }] : [];
    })
    .sort((a, b) => a.distance - b.distance);

  const ground = onLevel(caster, 0);
  const square = ground && squareBeneath(ground);
  return ground && square ? [...hits, { square, at: ground }] : hits;
}
