import { Chess } from 'chess.js';
import type { Turn } from '@/features/game/game';
import { type Candidate, MATE, type Search } from '@/lib/engine';
import { type Random, oneOf } from '@/lib/random';
import { bookMoves } from './openingBook';
import type { Bot, BotId, Mood, Strength } from './roster';
import { traitsOf } from './traits';

type Skill = {
  candidates: number | 'every';
  nodes: number;
  depth?: number;
  longest: number;
  /** Most it will give away on one move, in centipawns, before carelessness. */
  tolerance: number;
  /** How blurred its judgement is between the moves it is willing to play. */
  blur: number;
  /** How far personality can outweigh the engine's opinion. */
  flair: number;
  /** Beyond this, winning is just winning. A low ceiling lets a bot miss a mate it would never have seen. */
  ceiling: number;
};

const SKILLS: Record<Strength, Skill> = {
  relaxed: { candidates: 'every', nodes: 3000, depth: 3, longest: 400, tolerance: 700, blur: 270, flair: 1.2, ceiling: 1200 },
  normal: { candidates: 14, nodes: 30_000, longest: 700, tolerance: 170, blur: 72, flair: 1, ceiling: MATE },
  serious: { candidates: 5, nodes: 700_000, longest: 1500, tolerance: 16, blur: 4, flair: 0.4, ceiling: MATE },
};

/** Habits everyone picks up early, whatever their style. */
const COMMON_SENSE: Bot['taste'] = { awkward: -70 };

/** Most people know their first few moves better than what follows. */
const OPENING_MOVES = 8;
const OPENING_CARE = 0.5;

const BISCUIT_SEARCH = { nodes: 1_200_000, longest: 1500 };
const ODD_OPENINGS = ['a2a3', 'h2h3', 'e2e3', 'c2c3', 'd2d3', 'a7a6', 'h7h6', 'e7e6', 'c7c6', 'd7d6', 'b7b6', 'b2b3'];

export const toUci = ({ from, to, promotion }: Turn) => `${from}${to}${promotion ?? ''}`;

export function fromUci(move: string): Turn {
  const turn = { from: move.slice(0, 2), to: move.slice(2, 4) } as Turn;
  return move[4] ? { ...turn, promotion: move[4] as Turn['promotion'] } : turn;
}

export function searchFor(bot: BotId, strength: Strength, chess: Chess, turns: Turn[]): Search {
  const moves = turns.map(toUci);
  const legal = chess.moves().length;
  if (bot === 'biscuit') {
    return { moves, ...BISCUIT_SEARCH, candidates: turns.length < 4 ? legal : Math.min(4, legal) };
  }
  const { candidates, nodes, depth, longest } = SKILLS[strength];
  return { moves, nodes, depth, longest, candidates: candidates === 'every' ? legal : Math.min(candidates, legal) };
}

/** Movement of a thumb on the scale: usually small, occasionally large. Adding it to scores gives a softmax choice. */
const wobble = (random: Random) => -Math.log(-Math.log(Math.max(1e-9, random())));

export function chooseMove(bot: Bot, strength: Strength, chess: Chess, candidates: Candidate[], mood: Mood, random: Random): Candidate {
  const skill = SKILLS[strength];
  const worth = (score: number) => Math.max(-skill.ceiling, Math.min(skill.ceiling, score));
  const best = worth(candidates[0].score);
  const care = mood.move <= OPENING_MOVES ? OPENING_CARE : 1;
  const tolerance = skill.tolerance * bot.carelessness(mood) * care;
  const taste = Object.entries({ ...COMMON_SENSE, ...bot.taste });
  const fen = chess.fen();

  const ranked = candidates
    .filter(({ score }) => best - worth(score) <= tolerance)
    .map((candidate) => {
      const traits = traitsOf(fen, fromUci(candidate.move));
      const liking = taste.reduce((sum, [trait, weight]) => sum + weight * traits[trait as keyof typeof traits], 0);
      return { candidate, appeal: worth(candidate.score) + liking * skill.flair + wobble(random) * skill.blur * care };
    });
  return ranked.reduce((a, b) => (b.appeal > a.appeal ? b : a)).candidate;
}

/** Biscuit opens like someone who found the board in a park, but never so badly that it matters. */
export function chooseForBiscuit(moveNumber: number, candidates: Candidate[], random: Random): Candidate {
  const best = candidates[0];
  if (moveNumber <= 2) {
    const odd = candidates.filter(({ move, score }) => ODD_OPENINGS.includes(move) && best.score - score <= 60);
    if (odd.length > 0) return oneOf(odd, random);
  }
  return oneOf(
    candidates.filter(({ score }) => best.score - score <= 10),
    random,
  );
}

export function bookMove(chess: Chess, random: Random): Turn | null {
  const moves = bookMoves(chess.fen());
  return moves.length > 0 ? fromUci(oneOf(moves, random)) : null;
}

export function anyLegalMove(chess: Chess, random: Random): Turn {
  const { from, to, promotion } = oneOf(chess.moves({ verbose: true }), random);
  return { from, to, promotion };
}

/** Longer when several moves look equally good. Always quick when the clock is short. */
export function thinkingTime(candidates: Candidate[], timeLeft: number | null, random: Random): number {
  const rivals = candidates.filter(({ score }) => candidates[0].score - score <= 30).length;
  const wanted = 500 + Math.min(rivals, 5) * 260 + random() * 700;
  return timeLeft === null ? wanted : Math.min(wanted, timeLeft / 30);
}
