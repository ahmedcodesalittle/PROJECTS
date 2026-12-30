import type { Traits } from './traits';

export type BotId = 'viktor' | 'ines' | 'adeyemi' | 'dev' | 'marguerite' | 'biscuit';
export type Strength = 'relaxed' | 'normal' | 'serious';

/** What a bot can see about the state of the game when it decides how careful to be. */
export type Mood = {
  /** Full moves played so far. */
  move: number;
  piecesLeft: number;
  /** Share of its time still on the clock, or null without one. */
  timeLeft: number | null;
  /** Moves since the opening book ran out, or null while still in it. */
  outOfBook: number | null;
  /** The best score on offer, in centipawns. */
  best: number;
};

export type Bot = {
  id: BotId;
  name: string;
  tagline: string;
  /** Centipawns a move gains in the bot's eyes for each trait. */
  taste: Partial<Record<keyof Traits, number>>;
  /** Multiplies how much the bot is willing to give away. Above 1, the weakness is showing. */
  carelessness: (mood: Mood) => number;
};

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export const BOTS: Record<Exclude<BotId, 'biscuit'>, Bot> = {
  viktor: {
    id: 'viktor',
    name: 'Viktor',
    tagline: 'Attacks first, thinks later',
    taste: { check: 45, sacrifice: 40, capture: 8, nearsKing: 16, pawnAdvance: 8, castles: -25, loosensKing: 18, retreat: -25 },
    carelessness: () => 1.15,
  },
  ines: {
    id: 'ines',
    name: 'Ines',
    tagline: 'Would like to trade queens',
    taste: { trade: 45, queenTrade: 40, retreat: 6, castles: 12, sacrifice: -40, nearsKing: -4, loosensKing: -10 },
    // Uncomfortable on a crowded board, and at home once it empties.
    carelessness: ({ piecesLeft }) => (piecesLeft > 24 ? 1.5 : piecesLeft > 14 ? 1 : 0.6),
  },
  adeyemi: {
    id: 'adeyemi',
    name: 'Professor Adeyemi',
    tagline: 'Has read all the opening books',
    taste: { develops: 24, castles: 22, trade: 4, loosensKing: -12, retreat: -8 },
    carelessness: ({ outOfBook }) => (outOfBook === null ? 0.7 : outOfBook < 8 ? 1.7 : 1.05),
  },
  dev: {
    id: 'dev',
    name: 'Dev',
    tagline: 'Brilliant until the clock runs low',
    taste: { check: 12, nearsKing: 8, develops: 14, pawnAdvance: 5, capture: 5 },
    carelessness({ timeLeft, move }) {
      if (timeLeft === null) return clamp(0.6 + Math.max(0, move - 25) * 0.09, 0.6, 2.8);
      return 0.6 + 2.6 * (1 - clamp(timeLeft, 0, 1)) ** 1.6;
    },
  },
  marguerite: {
    id: 'marguerite',
    name: 'Marguerite',
    tagline: 'Waits for you to overreach',
    taste: { castles: 28, closesPosition: 22, loosensKing: -28, sacrifice: -45, retreat: 6, check: -10, nearsKing: -8 },
    // Solid when level, and slow to finish the job when ahead.
    carelessness: ({ best }) => (best > 180 && best < 900 ? 1.7 : 0.85),
  },
};

export const BISCUIT = { id: 'biscuit', name: 'Biscuit', tagline: 'Rated 100' } as const;

export const ROSTER = Object.values(BOTS);

/** With the one who only plays people with an account. */
export const FULL_ROSTER = [...ROSTER, BISCUIT];

export const botName = (id: BotId) => (id === 'biscuit' ? BISCUIT.name : BOTS[id].name);

export const STRENGTHS: { id: Strength; label: string }[] = [
  { id: 'relaxed', label: 'Relaxed' },
  { id: 'normal', label: 'Normal' },
  { id: 'serious', label: 'Serious' },
];
