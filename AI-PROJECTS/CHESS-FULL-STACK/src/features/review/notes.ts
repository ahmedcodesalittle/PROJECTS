import { Chess, type Move } from 'chess.js';
import { toUci } from '@/features/bots/choose';
import { opponent } from '@/features/game/result';
import { PIECE_NAMES } from '@/features/game/wording';
import { MATE } from '@/lib/engine';
import { type Reading, follow, mateIn, winChance } from './reading';
import { goodTargets, reasonFor, winsOn } from './reasons';
import { keptThings } from './story';
import { type Voice, list, sentence } from './voice';

export type Verdict = 'best' | 'good' | 'inaccurate' | 'mistake' | 'blunder';

/** What a move did, in a line or two, and whether it was any good. */
export type Note = { did: string; verdict: Verdict | null; why: string };

export const VERDICTS: Record<Verdict, string> = {
  best: 'Best move',
  good: 'Good move',
  inaccurate: 'Not the best',
  mistake: 'Mistake',
  blunder: 'Blunder',
};

/** How much of a winning chance, out of 100, each kind of slip costs at least. */
const COSTS: [Verdict, number][] = [
  ['blunder', 20],
  ['mistake', 10],
  ['inaccurate', 5],
];

const HOME_RANK = { w: '1', b: '8' };
const CENTRE = ['d4', 'e4', 'd5', 'e5'];

type Played = { move: Move; mover: Voice; other: Voice };

function action({ move, mover }: Played): string {
  const piece = PIECE_NAMES[move.piece];
  if (move.isKingsideCastle()) return `${mover.subject} castled on the king's side`;
  if (move.isQueensideCastle()) return `${mover.subject} castled on the queen's side`;
  const promoted = move.promotion ? ` and made it a ${PIECE_NAMES[move.promotion]}` : '';
  if (!move.captured) return `${mover.subject} moved the ${piece} from ${move.from} to ${move.to}${promoted}`;
  if (move.isEnPassant()) return `${mover.subject} took the pawn beside it en passant, landing on ${move.to}`;
  return `${mover.subject} took the ${PIECE_NAMES[move.captured]} on ${move.to} with the ${piece}${promoted}`;
}

/** Whether the other side could have won this piece had it stayed where it was. */
function wasInDanger(move: Move): boolean {
  const parts = move.before.split(' ');
  const chess = new Chess(move.before);
  if (chess.isCheck()) return false;
  parts[1] = opponent(move.color);
  parts[3] = '-';
  return winsOn(new Chess(parts.join(' ')), move.from) >= 2;
}

/** The plainest true thing to say about what a move is for. Often there is nothing, and that is fine. */
function purpose({ move, other }: Played): string {
  const after = new Chess(move.after);
  if (after.isCheckmate()) return 'Checkmate.';
  if (after.isStalemate()) return `${sentence(`that left ${other.object} with no legal move`)} Stalemate.`;
  if (after.isCheck()) return 'Check.';

  const known = goodTargets(new Chess(move.before), move.from, opponent(move.color)).map(({ square }) => square);
  const safe = winsOn(new Chess(move.after), move.to) === 0;
  const targets = safe
    ? goodTargets(after, move.to, opponent(move.color)).filter(({ square }) => !known.includes(square))
    : [];
  if (targets.length > 0) {
    return sentence(`it attacks ${list(targets.map(({ type, square }) => `the ${PIECE_NAMES[type]} on ${square}`))}`);
  }
  if (move.captured) return '';
  if (move.isKingsideCastle() || move.isQueensideCastle()) return 'The king is out of the middle and a rook is in play.';
  if (move.piece !== 'p' && move.piece !== 'k' && safe && wasInDanger(move)) return 'That got it out of danger.';
  const fromHome = move.from[1] === HOME_RANK[move.color];
  if (fromHome && (move.piece === 'n' || move.piece === 'b')) return 'That brings a new piece into the game.';
  if (move.piece === 'p' && CENTRE.includes(move.to)) return 'That claims space in the centre.';
  return '';
}

function judge(move: Move, before: Reading, after: Reading): Verdict {
  if (after.score === -MATE || before.line[0] === toUci(move)) return 'best';
  const lost = winChance(before.score) - (100 - winChance(after.score));
  return COSTS.find(([, least]) => lost >= least)?.[0] ?? 'good';
}

const is = ({ subject }: Voice) => `${subject} ${subject === 'you' ? 'are' : 'is'}`;

/** Where the game stands after a move, told from whoever is better off. */
function standing(after: Reading, mover: Voice, other: Voice): string {
  const moversMate = mateIn(-after.score);
  if (moversMate) return sentence(`${mover.subject} can now force mate in ${moversMate}`);
  const othersMate = mateIn(after.score);
  if (othersMate) return sentence(`${other.subject} can still force mate in ${othersMate}`);
  const chance = 100 - winChance(after.score);
  const [ahead, share] = chance >= 50 ? [mover, chance] : [other, 100 - chance];
  if (share >= 75) return sentence(`${is(ahead)} well ahead`);
  if (share >= 57) return sentence(`${is(ahead)} a little ahead`);
  return 'The game is about level.';
}

function explain(verdict: Verdict, played: Played, before: Reading, after: Reading): string {
  const { move, mover, other } = played;
  if (new Chess(move.after).isGameOver() && (verdict === 'best' || verdict === 'good')) return '';
  if (verdict === 'best' || verdict === 'good') return standing(after, mover, other);

  const [best] = follow(move.before, before.line, 1);
  const chance = winChance(before.score);
  if (verdict === 'inaccurate') return best ? `${best.san} was a little better.` : '';
  const reason = reasonFor({ move, before, after, mover, other });
  const named = reason?.name === 'missedMate' || reason?.name === 'missesMaterial';
  const fell = `${mover.possessive} chances fell from ${Math.round(chance)}% to ${Math.round(100 - winChance(after.score))}%`;
  return [reason?.text ?? sentence(fell), best && !named ? `${best.san} ${keptThings(chance, mover.object)}.` : '']
    .filter(Boolean)
    .join(' ');
}

/** The first half needs no engine, so it can be shown the moment a move is made. The verdict follows. */
export function noteFor(played: Played, before?: Reading, after?: Reading): Note {
  const did = [sentence(action(played)), purpose(played)].filter(Boolean).join(' ');
  if (!before || !after) return { did, verdict: null, why: '' };
  const verdict = judge(played.move, before, after);
  return { did, verdict, why: explain(verdict, played, before, after) };
}
