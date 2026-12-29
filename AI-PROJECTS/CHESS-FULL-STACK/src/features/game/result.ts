import { Chess, type Color, type PieceSymbol, SQUARES, type Square } from 'chess.js';

export type Ending =
  | 'checkmate'
  | 'resignation'
  | 'time'
  | 'stalemate'
  | 'repetition'
  | 'fifty-moves'
  | 'material'
  | 'time-without-material'
  | 'agreement';

export type Result = { winner: Color | null; ending: Ending };

export const opponent = (side: Color): Color => (side === 'w' ? 'b' : 'w');

export function resultOnBoard(chess: Chess): Result | null {
  if (chess.isCheckmate()) return { winner: opponent(chess.turn()), ending: 'checkmate' };
  if (chess.isStalemate()) return { winner: null, ending: 'stalemate' };
  if (chess.isInsufficientMaterial()) return { winner: null, ending: 'material' };
  if (chess.isThreefoldRepetition()) return { winner: null, ending: 'repetition' };
  if (chess.isDrawByFiftyMoves()) return { winner: null, ending: 'fifty-moves' };
  return null;
}

export function resultOnTime(chess: Chess, flagged: Color): Result {
  const other = opponent(flagged);
  return couldEverMate(chess, other)
    ? { winner: other, ending: 'time' }
    : { winner: null, ending: 'time-without-material' };
}

type Placed = { type: PieceSymbol; square: Square };

function army(chess: Chess, side: Color): Placed[] {
  return SQUARES.flatMap((square) => {
    const piece = chess.get(square);
    return piece && piece.color === side && piece.type !== 'k' ? [{ type: piece.type, square }] : [];
  });
}

const isLight = (square: Square) => (square.charCodeAt(0) + Number(square[1])) % 2 === 1;

/**
 * Whether any sequence of legal moves could let `side` give mate, judged on material.
 * A lone minor piece can only mate when the other side's own pieces block the king in.
 */
export function couldEverMate(chess: Chess, side: Color): boolean {
  const own = army(chess, side);
  const theirs = army(chess, opponent(side));

  if (own.length === 0) return false;
  if (own.length === 1 && own[0].type === 'n') return theirs.some((piece) => piece.type !== 'q');
  if (own.every((piece) => piece.type === 'b')) {
    const light = isLight(own[0].square);
    if (own.some((bishop) => isLight(bishop.square) !== light)) return true;
    return theirs.some(
      (piece) => piece.type === 'p' || piece.type === 'n' || (piece.type === 'b' && isLight(piece.square) !== light),
    );
  }
  return true;
}
