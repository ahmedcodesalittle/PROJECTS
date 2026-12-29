/** Felt, cherry, brass, maple and walnut: cut from the same things as the board. */
const COLOURS = ['#1f5b3f', '#2f7d58', '#a3262a', '#d9a441', '#f3d28b', '#f5ebda', '#7a4a2a'];
const PIECES = 230;
const LASTS = 4200;
const GRAVITY = 1150;
const DRAG = 1.55;

type Scrap = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
  height: number;
  colour: string;
  angle: number;
  spin: number;
  flutter: number;
  tumble: number;
  /** Long scraps curl like wood shavings. The rest lie flat. */
  curled: boolean;
};

const between = (low: number, high: number) => low + Math.random() * (high - low);

function scrap(side: -1 | 1, box: DOMRect): Scrap {
  const lean = between(0.12, 0.62);
  const power = between(0.75, 1.35) * Math.max(900, box.height * 2);
  const curled = Math.random() < 0.28;
  return {
    x: side < 0 ? box.left : box.right,
    y: box.bottom,
    vx: -side * Math.sin(lean) * power,
    vy: -Math.cos(lean) * power,
    width: curled ? between(18, 30) : between(9, 15),
    height: curled ? between(4, 6) : between(6, 11),
    colour: COLOURS[Math.floor(Math.random() * COLOURS.length)],
    angle: between(0, Math.PI * 2),
    spin: between(-5, 5),
    flutter: between(0, Math.PI * 2),
    tumble: between(5, 12),
    curled,
  };
}

/** Fires from both lower corners of the board, over everything and in the way of nothing. Returns a way to stop early. */
export function throwConfetti(board: Element): () => void {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};

  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d');
  if (!pen) return () => {};

  const sharpness = Math.min(window.devicePixelRatio, 2);
  canvas.className = 'confetti';
  canvas.width = window.innerWidth * sharpness;
  canvas.height = window.innerHeight * sharpness;
  document.body.append(canvas);

  const box = board.getBoundingClientRect();
  const scraps = Array.from({ length: PIECES }, (_, index) => scrap(index % 2 ? 1 : -1, box));
  const started = performance.now();
  let before = started;
  let frame = 0;

  function draw(now: number) {
    if (!pen) return;
    const step = Math.min(0.032, (now - before) / 1000);
    before = now;
    pen.setTransform(sharpness, 0, 0, sharpness, 0, 0);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.globalAlpha = Math.min(1, (LASTS - (now - started)) / 700);

    for (const piece of scraps) {
      const slowing = Math.exp(-DRAG * step);
      piece.vx = piece.vx * slowing + Math.sin(piece.flutter) * 60 * step;
      piece.vy = piece.vy * slowing + GRAVITY * step * (piece.vy > 0 ? 0.45 : 1);
      piece.x += piece.vx * step;
      piece.y += piece.vy * step;
      piece.angle += piece.spin * step;
      piece.flutter += piece.tumble * step;

      pen.save();
      pen.translate(piece.x, piece.y);
      pen.rotate(piece.angle);
      pen.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(piece.flutter)));
      if (piece.curled) {
        pen.strokeStyle = piece.colour;
        pen.lineWidth = piece.height;
        pen.beginPath();
        pen.arc(0, 0, piece.width / 2, 0.3, Math.PI * 1.35);
        pen.stroke();
      } else {
        pen.fillStyle = piece.colour;
        pen.fillRect(-piece.width / 2, -piece.height / 2, piece.width, piece.height);
      }
      pen.restore();
    }

    if (now - started < LASTS) frame = requestAnimationFrame(draw);
    else canvas.remove();
  }
  frame = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(frame);
    canvas.remove();
  };
}
