import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import { WORTH } from '@/features/game/pieces';
import { opponent } from '@/features/game/result';
import { PIECE_NAMES } from '@/features/game/wording';
import { type Reading, follow, mateIn } from './reading';
import { type Voice, list, sentence, times } from './voice';

/** Everything known about a move that went wrong. Each reason below must prove itself from this. */
export type Facts = {
  move: Move;
  before: Reading;
  after: Reading;
  mover: Voice;
  other: Voice;
};

type Reason = (facts: Facts) => string | null;

const LINE = 8;
const PIECE = 3;

/** What the side to move wins by capturing on a square, if both sides then trade there sensibly. */
export function winsOn(chess: Chess, square: Square): number {
  const [cheapest] = chess
    .moves({ verbose: true })
    .filter((move) => move.to === square && move.captured && !move.isEnPassant())
    .sort((a, b) => (WORTH[a.piece] || 100) - (WORTH[b.piece] || 100));
  if (!cheapest?.captured) return 0;
  chess.move(cheapest);
  const reply = winsOn(chess, square);
  chess.undo();
  return Math.max(0, WORTH[cheapest.captured] - reply);
}

/** Material the side makes over a line, counted where the captures have settled, or null if they never do. */
function materialWon(moves: Move[], side: Color): { worth: number; lastGain: number } | null {
  let balance = 0;
  let lastGain = 0;
  let settled: { worth: number; lastGain: number } | null = null;
  moves.forEach((move, index) => {
    const gain = (move.captured ? WORTH[move.captured] : 0) + (move.promotion ? WORTH[move.promotion] - 1 : 0);
    balance += move.color === side ? gain : -gain;
    if (gain) lastGain = index;
    const next = moves[index + 1];
    if (next && !next.captured && !next.promotion && !next.san.includes('+')) settled = { worth: balance, lastGain };
  });
  return settled;
}

function worthOf(points: number): string {
  if (points >= 9) return 'a queen';
  if (points >= 5) return 'a rook';
  if (points >= 3) return 'a piece';
  return 'two pawns';
}

const endsInMate = (moves: Move[]) => moves.at(-1)?.san.endsWith('#') ?? false;

const missedMate: Reason = ({ move, before, after, mover }) => {
  const distance = mateIn(before.score);
  if (distance === null || mateIn(-after.score) !== null) return null;
  const line = follow(move.before, before.line, distance * 2);
  if (!endsInMate(line)) return null;
  return distance === 1
    ? sentence(`${mover.subject} missed mate in one, ${line[0].san}`)
    : `There was a forced mate in ${distance}, starting with ${line[0].san}.`;
};

const allowsMate: Reason = ({ move, before, after, other }) => {
  const distance = mateIn(after.score);
  if (distance === null || mateIn(-before.score) !== null) return null;
  const line = follow(move.after, after.line, distance * 2);
  if (!endsInMate(line)) return null;
  return distance === 1
    ? `It allowed mate in one, ${line[0].san}.`
    : `It let ${other.object} force mate in ${distance}, starting with ${line[0].san}.`;
};

const leavesPiece: Reason = ({ move, after, mover }) => {
  const [reply] = follow(move.after, after.line, 1);
  if (!reply?.captured || WORTH[reply.captured] < PIECE || reply.isEnPassant()) return null;
  const chess = new Chess(move.after);
  if (winsOn(chess, reply.to) < 2) return null;

  const attackers = chess.attackers(reply.to, opponent(move.color)).length;
  const defenders = chess.attackers(reply.to, move.color).length;
  const piece = PIECE_NAMES[reply.captured];
  const placed = move.to === reply.to;
  const opening = placed ? `${mover.possessive} ${piece} landed on ${reply.to}, where` : `${mover.possessive} ${piece} on ${reply.to}`;

  if (defenders === 0) return sentence(`${opening} ${placed ? 'nothing defended it' : 'had nothing defending it'}`);
  if (attackers > defenders) {
    return sentence(`${opening} ${placed ? 'it ' : ''}was attacked ${times(attackers)} and defended ${times(defenders)}`);
  }
  return sentence(`${opening} ${placed ? 'it ' : ''}could be taken by a ${PIECE_NAMES[reply.piece]}`);
};

type Hit = { type: PieceSymbol; square: Square };

/** Pieces of `side` that the piece on `from` attacks and would be glad to take. */
export function goodTargets(chess: Chess, from: Square, side: Color): Hit[] {
  const attacker = chess.get(from);
  if (!attacker) return [];
  return chess
    .board()
    .flat()
    .filter((piece) => piece !== null && piece.color === side)
    .flatMap((piece) => {
      if (!piece || !chess.attackers(piece.square, attacker.color).includes(from)) return [];
      const undefended = chess.attackers(piece.square, side).length === 0;
      const tempting =
        piece.type === 'k' ||
        WORTH[piece.type] > WORTH[attacker.type] ||
        (undefended && WORTH[piece.type] >= PIECE);
      return tempting ? [{ type: piece.type, square: piece.square }] : [];
    });
}

const costsMaterial = ({ move, after }: Facts, least: number) => {
  const won = materialWon(follow(move.after, after.line, LINE), opponent(move.color));
  return won !== null && won.worth >= least;
};

const allowsFork: Reason = (facts) => {
  const { move, after, mover } = facts;
  const [reply] = follow(move.after, after.line, 1);
  if (!reply || !costsMaterial(facts, 2)) return null;
  const chess = new Chess(reply.after);
  if (winsOn(chess, reply.to) > 0) return null;

  const targets = goodTargets(chess, reply.to, move.color).sort((a, b) => (WORTH[b.type] || 100) - (WORTH[a.type] || 100));
  if (targets.length < 2) return null;
  const hits = targets.map(({ type, square }) => (type === 'k' ? 'king' : `${PIECE_NAMES[type]} on ${square}`));
  return `It allowed ${reply.san}, a fork that hits ${mover.possessive} ${list(hits)}.`;
};

const allowsPin: Reason = (facts) => {
  const { move, after, mover } = facts;
  const [reply] = follow(move.after, after.line, 1);
  if (!reply || !'brq'.includes(reply.piece) || !costsMaterial(facts, 2)) return null;
  const chess = new Chess(reply.after);
  if (chess.isCheck()) return null;
  const [king] = chess.findPiece({ type: 'k', color: move.color });

  for (const { type, square } of chess.board().flat().filter((piece) => piece !== null)) {
    const piece = chess.get(square);
    if (piece?.color !== move.color || WORTH[type] < PIECE) continue;
    if (!chess.attackers(square, reply.color).includes(reply.to)) continue;
    chess.remove(square);
    const exposed = chess.attackers(king, reply.color).includes(reply.to);
    chess.put(piece, square);
    if (exposed) return `It allowed ${reply.san}, which pins ${mover.possessive} ${PIECE_NAMES[type]} on ${square} to the king.`;
  }
  return null;
};

const allowsPromotion: Reason = ({ move, before, after, other }) => {
  const promotes = (moves: Move[]) => moves.find((next) => next.promotion && next.color !== move.color);
  const pawn = promotes(follow(move.after, after.line, 6));
  if (!pawn || promotes(follow(move.before, before.line, 7))) return null;
  return sentence(`it let ${other.possessive} pawn through to promote on ${pawn.to}`);
};

const losesMaterial: Reason = ({ move, after, other }) => {
  const line = follow(move.after, after.line, LINE);
  const won = materialWon(line, opponent(move.color));
  if (!won || won.worth < 2) return null;
  const run = line.slice(0, won.lastGain + 1).map(({ san }) => san);
  return `${run.join(' ')} wins ${other.object} material worth ${worthOf(won.worth)}.`;
};

const missesMaterial: Reason = ({ move, before }) => {
  const line = follow(move.before, before.line, LINE);
  const won = materialWon(line, move.color);
  if (!won || won.worth < 2) return null;
  const already = move.captured ? WORTH[move.captured] : 0;
  if (won.worth - already < 2) return null;
  return `${line[0].san} would have won material worth ${worthOf(won.worth)}.`;
};

export const REASONS = {
  missedMate,
  allowsMate,
  leavesPiece,
  allowsFork,
  allowsPin,
  allowsPromotion,
  losesMaterial,
  missesMaterial,
} satisfies Record<string, Reason>;

export type ReasonName = keyof typeof REASONS;

/** The first reason that holds up, or null. Silence is better than a guess. */
export function reasonFor(facts: Facts): { name: ReasonName; text: string } | null {
  for (const name of Object.keys(REASONS) as ReasonName[]) {
    const text = REASONS[name](facts);
    if (text) return { name, text };
  }
  return null;
}
