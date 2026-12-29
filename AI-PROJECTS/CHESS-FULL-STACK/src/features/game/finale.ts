import type { Game } from './game';

export type Finale = { sound: 'win' | 'lose' | null; confetti: boolean };

/** Two people sharing a board celebrate whoever wins. Against a bot, only the player's own win is worth confetti. */
export function finaleFor({ result, bot }: Pick<Game, 'result' | 'bot'>): Finale {
  if (!result?.winner) return { sound: null, confetti: false };
  if (bot && result.winner === bot.side) return { sound: 'lose', confetti: false };
  return { sound: 'win', confetti: true };
}
