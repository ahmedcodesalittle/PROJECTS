import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { shatter, splitInTwo, tearInTwo } from './fragments';
import { FIELD_OF_VIEW, homeView, overheadView, placeCamera } from './framing';
import { Timeline, curve } from './timeline';

describe('the camera', () => {
  const seats = [0.7, 1, 1.6].flatMap((aspect) =>
    (['w', 'b'] as const).flatMap((facing) => [4.2, 4.45].map((halfWidth) => ({ aspect, facing, halfWidth }))),
  );

  function onScreen(view: ReturnType<typeof homeView>, aspect: number, point: THREE.Vector3) {
    const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, aspect, 1, 80);
    placeCamera(camera, view);
    return point.project(camera);
  }

  it.each(seats)('keeps the whole board in view: $facing, $aspect, $halfWidth', (seat) => {
    for (const view of [homeView(seat), overheadView(seat)]) {
      for (const x of [-1, 1]) {
        for (const z of [-1, 1]) {
          const corner = onScreen(view, seat.aspect, new THREE.Vector3(x * seat.halfWidth, 0, z * seat.halfWidth));
          expect(Math.max(Math.abs(corner.x), Math.abs(corner.y))).toBeLessThanOrEqual(1.001);
        }
      }
    }
  });

  it('puts the player’s own pieces nearest', () => {
    const rank1 = new THREE.Vector3(0, 0, 3.5);
    const seat = { aspect: 1, halfWidth: 4.2 };
    expect(onScreen(homeView({ ...seat, facing: 'w' }), 1, rank1.clone()).y).toBeLessThan(0);
    expect(onScreen(homeView({ ...seat, facing: 'b' }), 1, rank1.clone()).y).toBeGreaterThan(0);
  });
});

describe('the timeline', () => {
  it('follows the same curves as the stylesheet', () => {
    expect(curve()(0.3)).toBe(0.3);
    const ease = curve('cubic-bezier(.25, .1, .25, 1)');
    expect(ease(0)).toBe(0);
    expect(ease(0.5)).toBeCloseTo(0.8024, 3);
    expect(ease(1)).toBe(1);
  });

  it('waits out a delay, and always ends exactly at the end', () => {
    const seen: number[] = [];
    const timeline = new Timeline(() => {});
    timeline.play({ delay: 100, duration: 100, step: (progress) => seen.push(progress) });
    [1000, 1050, 1150, 1230].forEach((now) => timeline.tick(now));
    expect(seen).toEqual([0, 0.5, 1]);
    expect(timeline.busy).toBe(false);
  });

  it('can be brought to its end early, then put back', () => {
    let at = 0;
    const timeline = new Timeline(() => {});
    timeline.play({ duration: 500, step: (progress) => (at = progress) });
    timeline.onRelease(() => (at = -1));
    timeline.finish();
    expect(at).toBe(1);
    timeline.release();
    expect(at).toBe(-1);
  });
});

describe('breaking a piece', () => {
  const triangles = (shape: THREE.BufferGeometry) => (shape.index ?? shape.attributes.position).count / 3;
  const total = (parts: THREE.BufferGeometry[]) => parts.reduce((sum, part) => sum + triangles(part), 0);
  const post = () => new THREE.LatheGeometry([new THREE.Vector2(0.3, 0), new THREE.Vector2(0.2, 0.5), new THREE.Vector2(0.1, 1)], 40);

  it('loses nothing, and leaves no shard empty', () => {
    const shards = shatter(post());
    expect(shards).toHaveLength(5);
    expect(total(shards)).toBe(triangles(post()));
    shards.forEach((shard) => expect(triangles(shard)).toBeGreaterThan(0));
  });

  it('splits stone down the middle and tears card near it', () => {
    const reach = (part: THREE.BufferGeometry) => {
      part.computeBoundingBox();
      return part.boundingBox ?? new THREE.Box3();
    };
    const [left, right] = splitInTwo(post()).map(reach);
    expect(left.max.x).toBeCloseTo(0);
    expect(right.min.x).toBeCloseTo(0);

    const [torn, rest] = tearInTwo(new THREE.BoxGeometry(0.8, 1, 0.07).translate(0, 0.5, 0)).map(reach);
    expect(torn.max.x).toBeLessThan(0.12);
    expect(rest.min.x).toBeGreaterThan(-0.12);
  });
});
