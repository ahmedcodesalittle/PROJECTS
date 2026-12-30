import type { PieceSymbol } from 'chess.js';
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { OUTLINES } from './outlines';

const THICKNESS = 7;
const FOOT_LINE = 92.5;

/** How large each cut-out stands, compared with its drawing on a flat board. */
const SIZE: Record<PieceSymbol, number> = { p: 0.0088, n: 0.0099, b: 0.0101, r: 0.0094, q: 0.0104, k: 0.0107 };

/** Corner of the artwork left as bare card, and a point well inside every piece. */
const BARE_EDGE = [0.01, 0.99] as const;
const PRINTED = [0.5, 0.13] as const;

/** Thick card, cut out around the drawn piece and slotted into two small feet. */
export function makeCard(type: PieceSymbol): THREE.BufferGeometry {
  const svg = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg">${OUTLINES[type]}</svg>`);
  const shapes = svg.paths.flatMap((path) => SVGLoader.createShapes(path));
  const card = new THREE.ExtrudeGeometry(
    shapes.map((shape) => new THREE.Shape(shape.getPoints(10).map(({ x, y }) => new THREE.Vector2(x, 100 - y)))),
    { depth: THICKNESS - 1, bevelSize: 1.5, bevelThickness: 0.5, bevelSegments: 1 },
  );
  const { position, normal, uv } = card.attributes;
  for (let vertex = 0; vertex < uv.count; vertex++) {
    const onFace = Math.abs(normal.getZ(vertex)) > 0.6;
    if (onFace) uv.setXY(vertex, position.getX(vertex) / 100, position.getY(vertex) / 100);
    else uv.setXY(vertex, ...BARE_EDGE);
  }
  card.translate(-50, FOOT_LINE - 100 + 1.5, -(THICKNESS - 1) / 2);

  const feet = [-17, 17].map((x) => {
    const side = new THREE.Shape();
    side.moveTo(-17, 0).lineTo(17, 0).lineTo(12, 9).lineTo(-12, 9).closePath();
    const foot = new THREE.ExtrudeGeometry(side, { depth: 5, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x - 2.5, 0, 0);
    const footUv = foot.attributes.uv;
    for (let vertex = 0; vertex < footUv.count; vertex++) footUv.setXY(vertex, ...PRINTED);
    return foot;
  });

  const joined = mergeGeometries([card, ...feet]);
  [card, ...feet].forEach((part) => part.dispose());
  return joined.scale(SIZE[type], SIZE[type], SIZE[type]);
}
