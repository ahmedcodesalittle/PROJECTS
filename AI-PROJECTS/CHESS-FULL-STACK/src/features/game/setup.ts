import type { Color } from 'chess.js';
import { type BotId, type Strength, botName } from '@/features/bots/roster';
import type { Minutes } from './clock';
import type { GameOptions } from './game';

/** Everything on the setup panel, kept when switching between a character and a friend. */
export type Setup = {
  against: 'character' | 'person';
  bot: BotId;
  strength: Strength;
  side: Color | 'either';
  names: Record<Color, string>;
  minutes: Minutes | null;
  turnBoard: boolean;
};

export const FIRST_SETUP: Setup = {
  against: 'character',
  bot: 'viktor',
  strength: 'normal',
  side: 'w',
  names: { w: '', b: '' },
  minutes: 10,
  turnBoard: true,
};

/** Biscuit can be left chosen by somebody who has since signed out. */
export const allowed = (setup: Setup, member: boolean): Setup =>
  setup.bot === 'biscuit' && !member ? { ...setup, bot: FIRST_SETUP.bot } : setup;

export function optionsFrom(setup: Setup, coin: () => number, ownName = ''): GameOptions {
  const { minutes } = setup;
  if (setup.against === 'person') {
    return {
      minutes,
      names: { w: setup.names.w.trim() || ownName || 'White', b: setup.names.b.trim() || 'Black' },
      turnBoard: setup.turnBoard,
      bot: null,
    };
  }
  const player: Color = setup.side === 'either' ? (coin() < 0.5 ? 'w' : 'b') : setup.side;
  const bot = { id: setup.bot, strength: setup.strength, side: player === 'w' ? ('b' as const) : ('w' as const) };
  const name = botName(setup.bot);
  return { minutes, names: player === 'w' ? { w: 'You', b: name } : { w: name, b: 'You' }, turnBoard: false, bot };
}
