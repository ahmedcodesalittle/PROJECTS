import type { Color, Square } from 'chess.js';

/** Column and row on the board image, counted from a8. */
export type Seat = { x: number; y: number };

export const seatOf = (square: Square): Seat => ({
  x: square.charCodeAt(0) - 97,
  y: 8 - Number(square[1]),
});

export function squareAtSeat({ x, y }: Seat): Square | null {
  if (x < 0 || x > 7 || y < 0 || y > 7) return null;
  return `${String.fromCharCode(97 + x)}${8 - y}` as Square;
}

/** The square under a point, given as fractions of the board's width and height on screen. */
export function squareAtPoint(across: number, down: number, facing: Color): Square | null {
  const x = Math.floor(across * 8);
  const y = Math.floor(down * 8);
  return squareAtSeat(facing === 'w' ? { x, y } : { x: 7 - x, y: 7 - y });
}

export const seatTransform = ({ x, y }: Seat) => `translate(${x * 100}%, ${y * 100}%)`;

export function neighbour(square: Square, key: string, facing: Color): Square | null {
  const steps: Record<string, Seat> = {
    ArrowLeft: { x: -1, y: 0 },
    ArrowRight: { x: 1, y: 0 },
    ArrowUp: { x: 0, y: -1 },
    ArrowDown: { x: 0, y: 1 },
  };
  const step = steps[key];
  if (!step) return null;
  const direction = facing === 'w' ? 1 : -1;
  const { x, y } = seatOf(square);
  return squareAtSeat({ x: x + step.x * direction, y: y + step.y * direction }) ?? square;
}
