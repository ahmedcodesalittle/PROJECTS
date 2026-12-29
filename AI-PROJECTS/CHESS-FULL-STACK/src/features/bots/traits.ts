import { Chess, type Color, type Square } from 'chess.js';
import type { Turn } from '@/features/game/game';
import { WORTH } from '@/features/game/pieces';

/** How strongly a move shows each habit, mostly 0 or 1. These are taste, not judgement: the engine has already judged. */
export type Traits = {
  check: number;
  capture: number;
  sacrifice: number;
  trade: number;
  queenTrade: number;
  /** Squares gained towards the enemy king. */
  nearsKing: number;
  pawnAdvance: number;
  retreat: number;
  castles: number;
  develops: number;
  /** Moves a pawn from in front of its own castled king. */
  loosensKing: number;
  /** Blocks a pawn against an enemy pawn. */
  closesPosition: number;
  /** A knight sent to the edge, or a knight or bishop sent back where it started. */
  awkward: number;
};

const file = (square: Square) => square.charCodeAt(0);
const rank = (square: Square) => Number(square[1]);
const distance = (a: Square, b: Square) => Math.max(Math.abs(file(a) - file(b)), Math.abs(rank(a) - rank(b)));

export function traitsOf(fen: string, turn: Turn): Traits {
  const chess = new Chess(fen);
  const side: Color = chess.turn();
  const other: Color = side === 'w' ? 'b' : 'w';
  const [ownKing] = chess.findPiece({ type: 'k', color: side });
  const [enemyKing] = chess.findPiece({ type: 'k', color: other });
  const move = chess.move(turn);

  const forward = (rank(move.to) - rank(move.from)) * (side === 'w' ? 1 : -1);
  const gained = move.captured ? WORTH[move.captured] : 0;
  const risked = WORTH[move.promotion ?? move.piece];
  const canBeTaken = move.piece !== 'k' && chess.attackers(move.to, other).length > 0;
  const givesUp = canBeTaken ? risked - gained : 0;
  const evenTrade = Boolean(move.captured) && canBeTaken && gained === risked;
  const ahead = `${move.to[0]}${rank(move.to) + (side === 'w' ? 1 : -1)}` as Square;
  const blocker = move.piece === 'p' ? chess.get(ahead) : undefined;
  const homeRank = side === 'w' ? 1 : 8;
  const minor = move.piece === 'n' || move.piece === 'b';
  const toTheEdge = move.piece === 'n' && 'ah'.includes(move.to[0]);

  return {
    check: chess.isCheck() ? 1 : 0,
    capture: move.captured ? 1 : 0,
    sacrifice: givesUp >= 2 ? 1 : 0,
    trade: evenTrade ? 1 : 0,
    queenTrade: evenTrade && move.piece === 'q' ? 1 : 0,
    nearsKing: move.piece === 'k' ? 0 : Math.max(-2, Math.min(3, distance(move.from, enemyKing) - distance(move.to, enemyKing))),
    pawnAdvance: move.piece === 'p' ? forward : 0,
    retreat: move.piece !== 'p' && move.piece !== 'k' && forward < 0 && !move.captured ? 1 : 0,
    castles: move.isKingsideCastle() || move.isQueensideCastle() ? 1 : 0,
    develops: minor && rank(move.from) === homeRank && forward > 0 ? 1 : 0,
    loosensKing: move.piece === 'p' && rank(ownKing) === homeRank && distance(move.from, ownKing) <= 1 ? 1 : 0,
    closesPosition: blocker?.type === 'p' && blocker.color === other ? 1 : 0,
    awkward: !move.captured && (toTheEdge || (minor && rank(move.to) === homeRank)) ? 1 : 0,
  };
}
