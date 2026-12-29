import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import type { BotId, Strength } from '@/features/bots/roster';
import { type Clock, type Minutes, flagFall, newClock, pressClock, stopClock } from './clock';
import { type TrackedPiece, afterMove, startingPieces } from './pieces';
import { type Result, opponent, resultOnBoard, resultOnTime } from './result';

export type Turn = { from: Square; to: Square; promotion?: PieceSymbol };

export type BotOpponent = { id: BotId; strength: Strength; side: Color };

export type Spoken = { ply: number; text: string };

/** Everything that is saved. The position is always rebuilt from the moves. */
export type Game = {
  id: string;
  startedAt: number;
  names: Record<Color, string>;
  minutes: Minutes | null;
  turnBoard: boolean;
  bot: BotOpponent | null;
  /** What the bot has said so far, so it never repeats itself. */
  said: Spoken[];
  /** The bot is waiting for an answer to its draw offer. */
  drawOffered: boolean;
  moves: Turn[];
  clock: Clock | null;
  result: Result | null;
};

export type Position = {
  chess: Chess;
  moves: Move[];
  pieces: TrackedPiece[];
  /** Captured pieces in the order they fell. */
  taken: TrackedPiece[];
  /** The piece captured by the most recent move, if it was a capture. */
  justTaken: TrackedPiece | null;
};

export type GameOptions = Pick<Game, 'names' | 'minutes' | 'turnBoard' | 'bot'>;

export function newGame(options: GameOptions, id: string, now: number): Game {
  return {
    ...options,
    id,
    startedAt: now,
    said: [],
    drawOffered: false,
    moves: [],
    clock: options.minutes ? newClock(options.minutes) : null,
    result: null,
  };
}

export function openingPosition(): Position {
  return { chess: new Chess(), moves: [], pieces: startingPieces(), taken: [], justTaken: null };
}

function advance(position: Position, turn: Turn): Position | null {
  let move: Move;
  try {
    move = position.chess.move(turn);
  } catch {
    return null;
  }
  const { pieces, taken } = afterMove(position.pieces, move);
  return {
    chess: position.chess,
    moves: [...position.moves, move],
    pieces,
    taken: taken ? [...position.taken, taken] : position.taken,
    justTaken: taken,
  };
}

export function positionAfter(turns: Turn[]): Position {
  return turns.reduce((position, turn) => advance(position, turn) ?? position, openingPosition());
}

export const positionOf = (game: Game): Position => positionAfter(game.moves);

export function play(game: Game, position: Position, turn: Turn, now: number): { game: Game; position: Position } | null {
  if (game.result) return null;
  if (game.clock && flagFall(game.clock, now)) return null;

  const mover = position.chess.turn();
  const next = advance(position, turn);
  if (!next) return null;

  const result = resultOnBoard(next.chess);
  const pressed = game.clock && pressClock(game.clock, mover, now);
  return {
    position: next,
    game: {
      ...game,
      moves: [...game.moves, turn],
      // Playing on is an answer to a draw offer.
      drawOffered: false,
      clock: pressed && result ? stopClock(pressed, now) : pressed,
      result,
    },
  };
}

function finish(game: Game, result: Result, now: number): Game {
  return { ...game, result, drawOffered: false, clock: game.clock && stopClock(game.clock, now) };
}

export const resign = (game: Game, side: Color, now: number): Game =>
  finish(game, { winner: opponent(side), ending: 'resignation' }, now);

export const agreeDraw = (game: Game, now: number): Game => finish(game, { winner: null, ending: 'agreement' }, now);

export function checkFlag(game: Game, position: Position, now: number): Game {
  const flagged = !game.result && game.clock ? flagFall(game.clock, now) : null;
  return flagged ? finish(game, resultOnTime(position.chess, flagged), now) : game;
}
