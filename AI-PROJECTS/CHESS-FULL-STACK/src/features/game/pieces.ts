import type { Color, Move, PieceSymbol, Square } from 'chess.js';

/** A piece with an identity that survives moves, so the board can animate it and the game can trace its path. */
export type TrackedPiece = {
  id: string;
  color: Color;
  type: PieceSymbol;
  square: Square;
};

export const WORTH: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

const BACK_RANK: PieceSymbol[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
const FILES = 'abcdefgh';

export function startingPieces(): TrackedPiece[] {
  const pieces: TrackedPiece[] = [];
  for (const [index, file] of [...FILES].entries()) {
    const place = (color: Color, type: PieceSymbol, rank: number) => {
      const square = `${file}${rank}` as Square;
      pieces.push({ id: `${color}-${square}`, color, type, square });
    };
    place('b', BACK_RANK[index], 8);
    place('b', 'p', 7);
    place('w', 'p', 2);
    place('w', BACK_RANK[index], 1);
  }
  return pieces;
}

export function capturedSquare(move: Move): Square | null {
  if (!move.captured) return null;
  // En passant is the only capture where the victim is not on the destination square.
  return move.isEnPassant() ? (`${move.to[0]}${move.from[1]}` as Square) : move.to;
}

export function castlingRook(move: Move): { from: Square; to: Square } | null {
  const rank = move.from[1];
  if (move.isKingsideCastle()) return { from: `h${rank}` as Square, to: `f${rank}` as Square };
  if (move.isQueensideCastle()) return { from: `a${rank}` as Square, to: `d${rank}` as Square };
  return null;
}

export function afterMove(pieces: TrackedPiece[], move: Move): { pieces: TrackedPiece[]; taken: TrackedPiece | null } {
  const victimSquare = capturedSquare(move);
  const taken = pieces.find((piece) => piece.square === victimSquare) ?? null;
  const rook = castlingRook(move);

  const moved = pieces
    .filter((piece) => piece !== taken)
    .map((piece) => {
      if (piece.square === move.from) return { ...piece, square: move.to, type: move.promotion ?? piece.type };
      if (rook && piece.square === rook.from) return { ...piece, square: rook.to };
      return piece;
    });

  return { pieces: moved, taken };
}
