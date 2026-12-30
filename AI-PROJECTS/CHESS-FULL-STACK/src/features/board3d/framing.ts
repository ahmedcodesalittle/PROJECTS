import type { Color } from 'chess.js';
import * as THREE from 'three';

export const FIELD_OF_VIEW = 24;

/** Far enough over to see the pieces from the side, not so far that the back row hides behind the front. */
const HOME_TILT = 0.64;

/** Where the camera is: how far it leans from straight above, which way round the board, how far off, and at what. */
export type View = { tilt: number; turn: number; distance: number; target: THREE.Vector3 };

type Seat = { aspect: number; halfWidth: number; facing: Color };

/** Straight down, framed like the flat board so that one can take over from the other. */
export const overheadView = (seat: Seat) => fit(seat, 0.0004, [{ half: seat.halfWidth, height: 0 }], 1);

export const homeView = (seat: Seat) =>
  fit(seat, HOME_TILT, [{ half: seat.halfWidth, height: -0.3 }, { half: 3.9, height: 1.2 }], 0.95);

/** Steps back until every corner is in view, then centres what it sees. */
function fit({ aspect, facing }: Seat, tilt: number, levels: { half: number; height: number }[], margin: number): View {
  const turn = facing === 'w' ? 0 : Math.PI;
  const corners = levels.flatMap(({ half, height }) =>
    [-1, 1].flatMap((x) => [-1, 1].map((z) => new THREE.Vector3(x * half, height, z * half))),
  );
  const back = new THREE.Vector3().setFromSphericalCoords(1, tilt, turn);
  const right = new THREE.Vector3(Math.cos(turn), 0, -Math.sin(turn));
  const up = back.clone().cross(right);
  const tall = Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2)) * margin;
  const wide = tall * aspect;
  const target = new THREE.Vector3();
  let distance = 0;

  for (let round = 0; round < 8; round++) {
    const seen = corners.map((corner) => {
      const from = corner.clone().sub(target);
      return { x: Math.abs(from.dot(right)), y: from.dot(up), near: from.dot(back) };
    });
    distance = Math.max(...seen.map(({ x, y, near }) => Math.max(x / wide, Math.abs(y) / tall) + near));
    const heights = seen.map(({ y, near }) => y / (distance - near));
    const middle = (Math.max(...heights) + Math.min(...heights)) / 2;
    target.addScaledVector(up, middle * distance);
  }
  return { tilt, turn, distance, target };
}

export function placeCamera(camera: THREE.PerspectiveCamera, { tilt, turn, distance, target }: View) {
  camera.position.setFromSphericalCoords(distance, tilt, turn).add(target);
  camera.lookAt(target);
  camera.updateMatrixWorld();
}
