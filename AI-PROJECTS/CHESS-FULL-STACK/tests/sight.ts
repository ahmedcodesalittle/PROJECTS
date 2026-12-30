import type { Color } from 'chess.js';
import * as THREE from 'three';
import { FIELD_OF_VIEW, homeView, placeCamera } from '../src/features/board3d/framing';

type Box = { x: number; y: number; width: number; height: number };

/**
 * Where a point on a square appears on the page when the 3D camera is in its seat. Height is above the board.
 * The narrow frame is the one used on boards under 560 pixels wide.
 */
export function seenAt(square: string, box: Box, { height = 0, facing = 'w' as Color, halfWidth = 4.2 } = {}) {
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 1, 80);
  placeCamera(camera, homeView({ aspect: 1, halfWidth, facing }));
  const point = new THREE.Vector3(square.charCodeAt(0) - 100.5, height, 4.5 - Number(square[1])).project(camera);
  return { x: box.x + ((point.x + 1) / 2) * box.width, y: box.y + ((1 - point.y) / 2) * box.height };
}
