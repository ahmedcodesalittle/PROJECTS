import type { PieceSymbol } from 'chess.js';
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { KNIGHT_EYE, KNIGHT_FOOT, KNIGHT_HEAD, KNIGHT_MANE, PROFILES } from './outlines';

/** Even, so that a king splits cleanly along a seam. */
const AROUND = 40;
const CURVE = 7;

export function pathPoints(d: string, detail = CURVE): THREE.Vector2[] {
  const [path] = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`).paths;
  return path.subPaths[0].getPoints(detail);
}

const profile = (d: string) => pathPoints(d).map(({ x, y }) => new THREE.Vector2(Math.max(0, x) / 100, y / 100));

/** Lays the texture through a shape as grain runs through a block, so flat tops and steep sides both look cut from it. */
function withGrain(geometry: THREE.BufferGeometry) {
  const { position, uv } = geometry.attributes;
  for (let vertex = 0; vertex < uv.count; vertex++) {
    const [x, y, z] = [position.getX(vertex), position.getY(vertex), position.getZ(vertex)];
    uv.setXY(vertex, (x + z * 0.35) * 1.15 + 0.5, (y + z * 0.8) * 1.05);
  }
  return geometry;
}

const turn = (d: string) => new THREE.LatheGeometry(profile(d), AROUND);

function join(parts: THREE.BufferGeometry[]) {
  const flat = parts.map((part) => (part.index ? part.toNonIndexed() : part));
  const joined = withGrain(mergeVertices(mergeGeometries(flat), 1e-4));
  parts.forEach((part) => part.dispose());
  return joined;
}

/** A block with softened edges, for the cross. */
function block(width: number, height: number, depth: number, y: number) {
  const shape = new THREE.Shape();
  const [w, h] = [width / 2, height / 2];
  shape.moveTo(-w, -h).lineTo(0, -h).lineTo(w, -h).lineTo(w, h).lineTo(0, h).lineTo(-w, h).closePath();
  const soft = 0.008;
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: depth - soft * 2,
    bevelSize: soft,
    bevelThickness: soft,
    bevelOffset: -soft,
    bevelSegments: 1,
  });
  return geometry.translate(0, y, -depth / 2 + soft);
}

function battlements(): THREE.BufferGeometry[] {
  const count = 6;
  const gap = 0.36;
  return Array.from({ length: count }, (_, index) => {
    const start = (index / count) * Math.PI * 2 + gap / 2;
    const end = ((index + 1) / count) * Math.PI * 2 - gap / 2;
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 0.262, start, end, false);
    shape.absarc(0, 0, 0.192, end, start, true);
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: 0.095,
      bevelSize: 0.008,
      bevelThickness: 0.008,
      bevelSegments: 1,
      curveSegments: 6,
    });
    return geometry.rotateX(-Math.PI / 2).translate(0, 0.77, 0);
  });
}

function crownPoints(): THREE.BufferGeometry[] {
  const count = 8;
  const points = Array.from({ length: count }, (_, index) => {
    const point = new THREE.ConeGeometry(0.045, 0.13, 10).translate(0, 0.05, 0);
    const ball = new THREE.SphereGeometry(0.034, 12, 8).translate(0, 0.115, 0);
    // Half a step round, so the queen shows two points to the front rather than one.
    const angle = ((index + 0.5) / count) * Math.PI * 2;
    return [point, ball].map((part) => part.rotateX(0.24).translate(0, 1.115, 0.228).rotateY(angle));
  });
  const dome = new THREE.SphereGeometry(0.052, 16, 10).translate(0, 1.09, 0);
  return [...points.flat(), dome];
}

const cross = () => [block(0.07, 0.32, 0.07, 1.41), block(0.23, 0.07, 0.07, 1.46)];

/** The bishop's cross stands proud of the front and back, where the drawn one is engraved. */
const bishopCross = () => [block(0.032, 0.2, 0.386, 0.81), block(0.17, 0.032, 0.372, 0.835)];

const within = (point: THREE.Vector2, outline: THREE.Vector2[]) => {
  let inside = false;
  outline.forEach((a, index) => {
    const b = outline[(index + 1) % outline.length];
    if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  });
  return inside;
};

function distanceTo(point: THREE.Vector2, outline: THREE.Vector2[]): number {
  let nearest = Infinity;
  const along = new THREE.Vector2();
  const from = new THREE.Vector2();
  outline.forEach((a, index) => {
    along.copy(outline[(index + 1) % outline.length]).sub(a);
    from.copy(point).sub(a);
    const t = THREE.MathUtils.clamp(from.dot(along) / (along.lengthSq() || 1), 0, 1);
    nearest = Math.min(nearest, from.addScaledVector(along, -t).length());
  });
  return nearest;
}

/**
 * The knight cannot be turned on a lathe. Its outline is filled with small triangles, and each corner is raised by
 * how deep inside the outline it lies, so the head comes out rounded like a carving rather than cut from a plank.
 */
function carveHead(): THREE.BufferGeometry {
  const place = ({ x, y }: { x: number; y: number }) => new THREE.Vector2((x - 52) * 0.0097, (92 - y) * 0.0121 + 0.075);
  const outline = pathPoints(KNIGHT_HEAD, 12).map(place);
  const mane = pathPoints(KNIGHT_MANE, 12).map(place);

  const front = mergeVertices(new TessellateModifier(0.034, 12).modify(new THREE.ShapeGeometry(new THREE.Shape(outline))), 1e-4);
  const { position } = front.attributes;
  const point = new THREE.Vector2();
  for (let vertex = 0; vertex < position.count; vertex++) {
    point.set(position.getX(vertex), position.getY(vertex));
    const depth = distanceTo(point, outline);
    const roundness = Math.sqrt(1 - (1 - Math.min(1, depth / 0.12)) ** 2);
    const taper = THREE.MathUtils.mapLinear(point.y, 0.1, 1.05, 1, 0.62);
    const muzzle = 1 - 0.3 * THREE.MathUtils.smoothstep(-point.x, 0.08, 0.36);
    const ridge = within(point, mane) ? 0.028 * THREE.MathUtils.smoothstep(distanceTo(point, mane), 0, 0.03) : 0;
    position.setZ(vertex, roundness * (0.165 * taper * muzzle + ridge));
  }

  const back = front.clone().scale(1, 1, -1);
  const corners = back.index;
  if (corners) {
    for (let corner = 0; corner < corners.count; corner += 3) {
      const first = corners.getX(corner);
      corners.setX(corner, corners.getX(corner + 1));
      corners.setX(corner + 1, first);
    }
  }
  const whole = mergeVertices(mergeGeometries([front, back]), 1e-4);
  whole.computeVertexNormals();
  return whole;
}

function knightEyes() {
  const { x, y } = KNIGHT_EYE;
  return [1, -1].map((side) => {
    const eye = new THREE.SphereGeometry(0.036, 14, 10).scale(1.15, 0.72, 0.8).rotateZ(0.5);
    return eye.translate((x - 52) * 0.0097, (92 - y) * 0.0121 + 0.075, 0.098 * side);
  });
}

const MAKERS: Record<PieceSymbol, () => THREE.BufferGeometry[]> = {
  p: () => [turn(PROFILES.p)],
  r: () => [turn(PROFILES.r), ...battlements()],
  n: () => [turn(KNIGHT_FOOT), carveHead(), ...knightEyes()],
  b: () => [turn(PROFILES.b), ...bishopCross()],
  q: () => [turn(PROFILES.q), ...crownPoints()],
  k: () => [turn(PROFILES.k), ...cross()],
};

/** Wood and stone share these shapes. */
export const makeTurned = (type: PieceSymbol): THREE.BufferGeometry => join(MAKERS[type]());

/** The flat faces left when a turned king splits down the middle. */
export function makeKingSection(): THREE.BufferGeometry {
  const half = profile(PROFILES.k);
  const outline = [...half, ...half.toReversed().map(({ x, y }) => new THREE.Vector2(-x, y))];
  const body = new THREE.ShapeGeometry(new THREE.Shape(outline));
  const upright = new THREE.PlaneGeometry(0.07, 0.32).translate(0, 1.41, 0);
  return join([body, upright]);
}
