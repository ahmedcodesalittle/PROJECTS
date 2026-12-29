import { createScene, prefersReducedMotion } from '@/lib/animation';

const ARRIVED = 'sideline:arrived';
const SHORTEST = 1100;
const TILT = 620;

/** Runs in the document head, before first paint, so a returning visitor never sees a flicker of the loader. */
export const CHOOSE_FIRST_SCENE = `try{if(!sessionStorage.getItem('${ARRIVED}'))document.documentElement.dataset.scene='loading'}catch{}`;

let underway = false;

/** Ends the loader and brings the pieces on. Safe to call from every page: it runs once per visit. */
export async function arrive(): Promise<void> {
  const page = document.documentElement;
  if (underway || page.dataset.scene !== 'loading') return;
  underway = true;

  const scene = createScene();
  let skipped = false;
  const skip = new Promise<void>((resolve) => {
    const stop = () => {
      skipped = true;
      scene.finish();
      resolve();
    };
    window.addEventListener('pointerdown', stop, { once: true });
    window.addEventListener('keydown', stop, { once: true });
  });

  const firstPaint = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0;
  const minimum = new Promise<void>((resolve) => {
    window.setTimeout(resolve, firstPaint + SHORTEST - performance.now());
  });
  await Promise.race([skip, Promise.all([minimum, artworkReady()])]);

  try {
    sessionStorage.setItem(ARRIVED, '1');
  } catch {
    // Without session storage the loader simply plays again next time.
  }

  const frame = document.querySelector<HTMLElement>('.board-frame');
  if (skipped || !frame) {
    delete page.dataset.scene;
    return;
  }

  if (prefersReducedMotion()) {
    delete page.dataset.scene;
    scene.animate(frame, [{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
    return;
  }

  await tiltIntoPlace(scene, frame);
  delete page.dataset.scene;
  if (!skipped) bringOnPieces(scene, frame);
}

function artworkReady(): Promise<unknown> {
  const images = [...document.querySelectorAll<HTMLImageElement>('.pieces img')];
  const board = new Image();
  board.src = '/boards/wood.webp';
  return Promise.allSettled([board, ...images].map((image) => image.decode()));
}

const firstMover = (frame: HTMLElement) =>
  frame.querySelector<HTMLElement>('[data-piece="w-e2"][data-square="e2"] .piece-upright');

async function tiltIntoPlace(scene: ReturnType<typeof createScene>, frame: HTMLElement) {
  const find = (selector: string) => frame.querySelector(selector);
  const easing = 'cubic-bezier(.6, 0, .15, 1)';
  const hold: KeyframeAnimationOptions = { duration: TILT, easing, fill: 'both' };

  const pawn = find('.loader-pawn');
  const body = find('.loader-pawn-body');
  const target = firstMover(frame);
  body?.getAnimations().forEach((animation) => animation.finish());

  if (pawn && target) {
    const from = pawn.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const x = to.left - from.left;
    const y = to.top - from.top;
    const scale = to.width / from.width;
    scene.animate(
      pawn,
      [
        { transform: 'none' },
        { transform: `translate(${x * 0.45}px, ${y * 0.45 - 40}px) scale(${1 + (scale - 1) * 0.45})`, offset: 0.45 },
        { transform: `translate(${x}px, ${y}px) scale(${scale})` },
      ],
      hold,
    );
  } else {
    scene.animate(pawn, [{ opacity: 1 }, { opacity: 0 }], hold);
  }

  const floor = find('.loader-floor');
  find('.loader-rings')
    ?.querySelectorAll('path')
    .forEach((ring) => {
      const dimness = getComputedStyle(ring).opacity;
      ring.getAnimations().forEach((animation) => animation.cancel());
      scene.animate(ring, [{ opacity: dimness }, { opacity: 0 }], { duration: 200, fill: 'both' });
    });
  scene.animate(find('.loader-edge'), [{ opacity: 1 }, { opacity: 0 }], { ...hold, easing: 'ease-in' });
  scene.animate(document.querySelector('.curtain'), [{ opacity: 1 }, { opacity: 0 }], { ...hold, easing: 'ease-in' });
  // Same list of functions as the tilt in the stylesheet, so the browser eases each one separately.
  const upright = 'perspective(1100px) rotateX(0deg) rotateZ(0deg) scale(1)';
  await scene.animate(floor, [{ transform: upright }], hold)?.finished;
}

/** Each side arrives back rank first, from the middle files outward. */
function bringOnPieces(scene: ReturnType<typeof createScene>, frame: HTMLElement) {
  const alreadyThere = firstMover(frame)?.closest('[data-piece]');

  for (const color of ['w', 'b']) {
    [...frame.querySelectorAll<HTMLElement>(`[data-piece^="${color}-"]:not([data-taken])`)]
      .filter((piece) => piece !== alreadyThere)
      .map((piece) => {
        const [file, rank] = piece.dataset.square ?? 'a1';
        const fromEdge = color === 'w' ? Number(rank) - 1 : 8 - Number(rank);
        const fromMiddle = Math.abs(file.charCodeAt(0) - 100.5);
        return { piece, order: fromEdge * 10 + fromMiddle };
      })
      .sort((a, b) => a.order - b.order)
      .forEach(({ piece }, index) => {
        const timing = { delay: index * 35, duration: 340 };
        scene.animate(
          piece.querySelector('[data-part="body"]'),
          [
            { transform: 'translateY(-46%) scale(1.08)', opacity: 0, easing: 'cubic-bezier(.5, 0, .9, .7)' },
            { opacity: 1, offset: 0.4 },
            { transform: 'none', opacity: 1 },
          ],
          timing,
        );
        scene.animate(piece.querySelector('[data-part="shadow"]'), [{ opacity: 0 }, { opacity: 1 }], timing);
      });
  }
}
