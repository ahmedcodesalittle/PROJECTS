import { expect, it } from 'vitest';
import type { Game } from '@/features/game/game';
import type { Ending } from '@/features/game/result';
import { opponentOf, recordAgainst, resultLine } from './summary';

const names = { w: 'You', b: 'Viktor' };

function game(winner: 'w' | 'b' | null, ending: Ending = 'checkmate', against: 'viktor' | 'ines' | null = 'viktor') {
  const bot = against && { id: against, strength: 'normal', side: 'b' };
  return { names: bot ? names : { w: 'Asha', b: 'Ben' }, bot, result: { winner, ending } } as Game;
}

it('counts only finished games against that bot', () => {
  const unfinished = { ...game('w'), result: null };
  const games = [game('w'), game('w'), game('b'), game(null, 'stalemate'), game('b', 'time', 'ines'), game('w', 'time', null), unfinished];
  expect(recordAgainst('viktor', games)).toEqual({ bot: 'viktor', won: 2, lost: 1, drawn: 1 });
});

it('describes a result from the player’s side, or by name when two people played', () => {
  expect(resultLine(game('w'))).toBe('Won by checkmate');
  expect(resultLine(game('b', 'time'))).toBe('Lost on time');
  expect(resultLine(game(null, 'agreement'))).toBe('Drawn');
  expect(resultLine(game('b', 'resignation', null))).toBe('Ben won by resignation');
  expect(opponentOf(game('b', 'resignation', null))).toBe('Asha and Ben');
});
