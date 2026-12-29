import { useEffect, useRef } from 'react';
import { timeLeft } from '@/features/game/clock';
import type { Game, Position } from '@/features/game/game';
import { useGame } from '@/features/game/gameStore';
import { type Engine, browserEngine } from '@/lib/engine';
import { seededRandom } from '@/lib/random';
import { anyLegalMove } from './choose';
import { type Decision, decide, movesOutOfBook } from './decide';
import { type Remark, lineFor, remarkOnMove, remarkOnSwing, willAcceptDraw } from './speech';

/** The player's piece should land before the bot answers. */
const SHORTEST_PAUSE = 450;
const LEVEL_MOVES_BEFORE_DRAW = 6;

/** Plays and speaks for the bot. Does nothing in a game between two people. */
export function useBotOpponent(game: Game, position: Position) {
  const engine = useRef<Engine | null>(null);
  const expected = useRef<number | null>(null);
  const levelFor = useRef(0);
  const ply = game.moves.length;

  useEffect(() => () => {
    engine.current?.close();
    engine.current = null;
  }, []);

  function speak(remark: Remark | null): boolean {
    const { game: now, say } = useGame.getState();
    if (!remark || !now?.bot) return false;
    const line = lineFor(now.bot.id, remark, now.said, now.moves.length, seededRandom(`${now.id}:${now.moves.length}:speech`));
    if (line) say(line);
    return Boolean(line);
  }

  useEffect(() => {
    const { bot } = game;
    if (!bot) return;
    let current = true;
    let timer = 0;

    const { chess, moves } = position;
    const clockNow = () => game.clock && timeLeft(game.clock, bot.side, Date.now());
    const alreadySpoke = game.said.at(-1)?.ply === ply;
    if (!alreadySpoke || game.result) {
      const remark = remarkOnMove({ moves, bot: bot.side, inCheck: chess.isCheck(), result: game.result, timeLeft: clockNow() });
      // The Professor only admires openings he has actually read.
      const unread = bot.id === 'adeyemi' && remark?.moment === 'opening' && movesOutOfBook(game.moves, bot.side) !== null;
      if (!unread) speak(remark);
    }
    if (game.result || chess.turn() !== bot.side) return;

    const asked = Date.now();
    const random = seededRandom(`${game.id}:${ply}`);

    async function think(side: NonNullable<typeof bot>): Promise<Decision> {
      try {
        engine.current ??= browserEngine();
        const left = clockNow();
        return await decide(engine.current, {
          bot: side.id,
          strength: side.strength,
          chess,
          turns: game.moves,
          clock: left !== null && game.minutes ? { left, total: game.minutes * 60_000 } : null,
          random,
        });
      } catch {
        // Better a poor move than a stuck game. The next move starts a fresh engine.
        engine.current?.close();
        engine.current = null;
        return { turn: anyLegalMove(chess, random), score: null, pause: 0 };
      }
    }

    think(bot).then((decision) => {
      if (!current) return;
      if (expected.current !== null && decision.score !== null && useGame.getState().game?.said.at(-1)?.ply !== ply) {
        speak(remarkOnSwing(expected.current, decision.score, bot.strength));
      }
      expected.current = decision.score;
      levelFor.current = decision.score !== null && Math.abs(decision.score) < 20 ? levelFor.current + 1 : 0;

      const wait = Math.max(SHORTEST_PAUSE, decision.pause) - (Date.now() - asked);
      timer = window.setTimeout(() => {
        const { move, offerDraw } = useGame.getState();
        if (!move(decision.turn)) return;
        if (levelFor.current >= LEVEL_MOVES_BEFORE_DRAW && ply > 80) {
          levelFor.current = -20;
          offerDraw();
          speak({ moment: 'offersDraw', big: true });
        }
      }, Math.max(0, wait));
    });

    return () => {
      current = false;
      window.clearTimeout(timer);
    };
    // One turn per position. Speech and clock updates change the game object but must not make the bot think again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.id, ply, Boolean(game.result)]);

  function answerDrawOffer() {
    const accepted = willAcceptDraw(expected.current, Math.ceil(ply / 2));
    speak({ moment: accepted ? 'acceptsDraw' : 'refusesDraw', big: true });
    if (accepted) useGame.getState().agreeDraw();
  }

  return { answerDrawOffer };
}
