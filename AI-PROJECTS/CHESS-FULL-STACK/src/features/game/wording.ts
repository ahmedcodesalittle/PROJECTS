import type { Color, Move, PieceSymbol } from 'chess.js';
import type { Ending, Result } from './result';

export const PIECE_NAMES: Record<PieceSymbol, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

export const SIDE_NAMES: Record<Color, string> = { w: 'White', b: 'Black' };

/** What a screen reader hears after a move. */
export function sayMove(move: Move, position: { check: boolean; result: Result | null }): string {
  const side = SIDE_NAMES[move.color];
  let sentence: string;

  if (move.isKingsideCastle()) sentence = `${side} castles kingside`;
  else if (move.isQueensideCastle()) sentence = `${side} castles queenside`;
  else {
    const action = move.captured ? `takes ${PIECE_NAMES[move.captured]} on` : 'to';
    sentence = `${side} ${PIECE_NAMES[move.piece]} ${action} ${move.to}`;
    if (move.isEnPassant()) sentence += ' en passant';
    if (move.promotion) sentence += `, becomes a ${PIECE_NAMES[move.promotion]}`;
  }

  if (position.result) return `${sentence}.`;
  return position.check ? `${sentence}. Check.` : `${sentence}.`;
}

/** Against a bot the player reads "Your chances". Two people get the name of whoever plays White. */
export const chancesOf = (name: string) => (name === 'You' ? 'Your chances' : `${name}'s chances`);

const DRAWN: Partial<Record<Ending, string>> = {
  stalemate: 'Stalemate. No legal moves, and no check.',
  repetition: 'The same position came up three times.',
  'fifty-moves': 'Fifty moves without a capture or a pawn move.',
  material: 'Neither side has enough left to give mate.',
  'time-without-material': 'Time ran out, but the other side could not give mate.',
  agreement: 'Both sides agreed.',
};

export function sayResult(result: Result, names: Record<Color, string>): { headline: string; detail: string } {
  if (!result.winner) return { headline: 'Draw', detail: DRAWN[result.ending] ?? '' };

  const winner = names[result.winner];
  const loser = names[result.winner === 'w' ? 'b' : 'w'];
  const detail =
    result.ending === 'checkmate'
      ? 'Checkmate.'
      : result.ending === 'time'
        ? `${loser} ran out of time.`
        : `${loser} resigned.`;
  return { headline: winner === 'You' ? 'You win' : `${winner} wins`, detail };
}
