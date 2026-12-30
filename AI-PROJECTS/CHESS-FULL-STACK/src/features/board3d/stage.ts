import type { Square } from 'chess.js';
import type * as THREE from 'three';
import { seatOf } from '../board/squares';
import type { Kit } from './kit';
import type { Timeline } from './timeline';

/** One piece on the board: where it stands, how it leans, and what is drawn. */
export type Actor = { seat: THREE.Group; body: THREE.Group; mesh: THREE.Mesh };

/** What the choreography needs to act on. */
export type Stage = {
  timeline: Timeline;
  cast: Map<string, Actor>;
  kit: Kit;
  surface: { current: THREE.MeshStandardMaterial | null };
};

export type Spot = { x: number; z: number };

/** The middle of a square, with one unit to a square and White nearest on the z axis. */
export function spotOf(square: Square): Spot {
  const seat = seatOf(square);
  return { x: seat.x - 3.5, z: seat.y - 3.5 };
}

/**
 * Lets one piece fade while the others that share its material stay solid. Everything goes back when the scene is
 * released.
 */
export function veil({ timeline }: Stage, mesh: THREE.Mesh): THREE.MeshStandardMaterial {
  const solid = mesh.material as THREE.MeshStandardMaterial;
  const sheer = solid.clone();
  sheer.transparent = true;
  mesh.material = sheer;
  timeline.onRelease(() => {
    mesh.material = solid;
    sheer.dispose();
  });
  return sheer;
}
