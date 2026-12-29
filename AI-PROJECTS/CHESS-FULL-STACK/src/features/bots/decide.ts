import { Chess, type Color } from 'chess.js';
import type { Turn } from '@/features/game/game';
import type { Engine } from '@/lib/engine';
import type { Random } from '@/lib/random';
import { anyLegalMove, bookMove, chooseForBiscuit, chooseMove, fromUci, searchFor, thinkingTime } from './choose';
import { bookMoves } from './openingBook';
import { BOTS, type BotId, type Strength } from './roster';

export type Situation = {
  bot: BotId;
  strength: Strength;
  chess: Chess;
  turns: Turn[];
  /** Milliseconds left and the time it started with, or null without a clock. */
  clock: { left: number; total: number } | null;
  random: Random;
};

export type Decision = {
  turn: Turn;
  /** How the bot rates its position after this move, in centipawns. Null when it did not need to look. */
  score: number | null;
  /** How long it should appear to think. */
  pause: number;
};

/** The bot's own moves since the opening book ran out, or null if it is still in the book. */
export function movesOutOfBook(turns: Turn[], side: Color): number | null {
  const chess = new Chess();
  let since: number | null = null;
  for (const turn of turns) {
    if (chess.turn() === side) {
      if (since !== null) since += 1;
      else if (bookMoves(chess.fen()).length === 0) since = 1;
    }
    chess.move(turn);
  }
  if (since === null) return bookMoves(chess.fen()).length > 0 ? null : 0;
  return since;
}

export async function decide(engine: Engine, situation: Situation): Promise<Decision> {
  const { bot, strength, chess, turns, clock, random } = situation;
  const timeLeft = clock?.left ?? null;

  if (bot === 'adeyemi') {
    const known = bookMove(chess, random);
    if (known) return { turn: known, score: null, pause: thinkingTime([], timeLeft, random) };
  }

  const candidates = await engine.search(searchFor(bot, strength, chess, turns));
  if (candidates.length === 0) return { turn: anyLegalMove(chess, random), score: null, pause: 0 };

  const move = Math.floor(turns.length / 2) + 1;
  const chosen =
    bot === 'biscuit'
      ? chooseForBiscuit(move, candidates, random)
      : chooseMove(
          BOTS[bot],
          strength,
          chess,
          candidates,
          {
            move,
            piecesLeft: chess.board().flat().filter(Boolean).length,
            timeLeft: clock && clock.left / clock.total,
            outOfBook: bot === 'adeyemi' ? movesOutOfBook(turns, chess.turn()) : null,
            best: candidates[0].score,
          },
          random,
        );
  return { turn: fromUci(chosen.move), score: chosen.score, pause: thinkingTime(candidates, timeLeft, random) };
}
