import type { BotId } from '@/features/bots/roster';
import type { Game } from '@/features/game/game';
import type { Ending } from '@/features/game/result';

export type Outcome = 'won' | 'lost' | 'drawn' | 'unfinished';

const BY: Partial<Record<Ending, string>> = {
  checkmate: 'by checkmate',
  resignation: 'by resignation',
  time: 'on time',
};

/** Won and lost are the player's, so they only mean something against a character. */
export function outcomeOf({ bot, result }: Game): Outcome | null {
  if (!result) return 'unfinished';
  if (!result.winner) return 'drawn';
  if (!bot) return null;
  return result.winner === bot.side ? 'lost' : 'won';
}

export const opponentOf = ({ bot, names }: Game) => (bot ? names[bot.side] : `${names.w} and ${names.b}`);

export function resultLine(game: Game): string {
  const { result, names } = game;
  if (!result) return 'Not finished';
  if (!result.winner) return 'Drawn';
  const how = BY[result.ending] ?? '';
  const outcome = outcomeOf(game);
  return `${outcome === 'won' ? 'Won' : outcome === 'lost' ? 'Lost' : `${names[result.winner]} won`} ${how}`.trim();
}

export type BotRecord = { bot: BotId; won: number; lost: number; drawn: number };

export function recordAgainst(bot: BotId, games: Game[]): BotRecord {
  const outcomes = games.filter((game) => game.bot?.id === bot).map(outcomeOf);
  const count = (outcome: Outcome) => outcomes.filter((each) => each === outcome).length;
  return { bot, won: count('won'), lost: count('lost'), drawn: count('drawn') };
}
