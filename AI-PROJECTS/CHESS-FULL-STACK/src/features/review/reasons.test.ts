import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { fromUci } from '@/features/bots/choose';
import { MATE } from '@/lib/engine';
import { type Facts, REASONS, type ReasonName, reasonFor, winsOn } from './reasons';
import { voiceOf } from './voice';

type Case = { fen: string; move: string; before?: [number, string]; after?: [number, string] };

/** A move by White, with what the engine would say on either side of it. */
function facts({ fen, move, before = [0, ''], after = [0, ''] }: Case): Facts {
  const reading = ([score, line]: [number, string]) => ({ score, line: line.split(' ').filter(Boolean), second: null });
  return {
    move: new Chess(fen).move(fromUci(move)),
    before: reading(before),
    after: reading(after),
    mover: voiceOf('You'),
    other: voiceOf('Viktor'),
  };
}

const CASES: [ReasonName, { yes: Case; says: string; no: Case; because: string }][] = [
  [
    'missedMate',
    {
      yes: { fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1', move: 'h2h3', before: [MATE - 1, 'a1a8'] },
      says: 'You missed mate in one, Ra8#.',
      because: 'the king has room to step out',
      no: { fen: '6k1/5pp1/7p/8/8/8/5PPP/R5K1 w - - 0 1', move: 'h2h3', before: [MATE - 1, 'a1a8'] },
    },
  ],
  [
    'allowsMate',
    {
      yes: {
        fen: 'rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2',
        move: 'g2g4',
        after: [MATE - 1, 'd8h4'],
      },
      says: 'It allowed mate in one, Qh4#.',
      because: 'the king can run to e2',
      no: {
        fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5P2/PPPP2PP/RNBQKBNR w KQkq - 0 2',
        move: 'g2g4',
        after: [MATE - 1, 'd8h4'],
      },
    },
  ],
  [
    'leavesPiece',
    {
      yes: {
        fen: 'r1bqkb1r/ppp2ppp/2n2n2/4p3/8/1BN5/PPPP1PPP/R1BQK1NR w KQkq - 0 1',
        move: 'c3d5',
        after: [250, 'f6d5'],
      },
      says: 'Your knight landed on d5, where it was attacked twice and defended once.',
      because: 'a second defender makes it a fair trade',
      no: {
        fen: 'r1bqkb1r/ppp2ppp/2n2n2/4p3/4P3/1BN5/PPPP1PPP/R1BQK1NR w KQkq - 0 1',
        move: 'c3d5',
        after: [0, 'f6d5'],
      },
    },
  ],
  [
    'allowsFork',
    {
      yes: {
        fen: '4k3/8/8/8/1n6/8/PP3PPP/R3K2R w - - 0 1',
        move: 'h2h3',
        after: [500, 'b4c2 e1d1 c2a1 d1c1 e8e7'],
      },
      says: 'It allowed Nc2+, a fork that hits your king and rook on a1.',
      because: 'the queen can take the knight',
      no: {
        fen: '4k3/8/8/8/1n6/8/PP3PPP/R2QK2R w - - 0 1',
        move: 'h2h3',
        after: [500, 'b4c2 e1f1 c2a1 d1a1 e8e7'],
      },
    },
  ],
  [
    'allowsPin',
    {
      yes: {
        fen: 'r4rk1/p1p2ppp/1p1b4/8/3Q4/8/PPP3PP/R4RK1 w - - 0 1',
        move: 'a2a3',
        after: [600, 'd6c5 d4c5 b6c5 f1e1 a8d8'],
      },
      says: 'It allowed Bc5, which pins your queen on d4 to the king.',
      because: 'the king is not behind the queen',
      no: {
        fen: 'r4rk1/p1p2ppp/1p1b4/8/3Q4/8/PPP3PP/R4R1K w - - 0 1',
        move: 'a2a3',
        after: [600, 'd6c5 d4c5 b6c5 f1e1 a8d8'],
      },
    },
  ],
  [
    'allowsPromotion',
    {
      yes: {
        fen: '6k1/8/8/8/8/8/1p6/3R2K1 w - - 0 1',
        move: 'd1d7',
        before: [400, 'd1b1 g8f7'],
        after: [900, 'b2b1q'],
      },
      says: "It let Viktor's pawn through to promote on b1.",
      because: 'the pawn could not be stopped anyway',
      no: {
        fen: '6k1/8/8/8/8/2b5/1p6/3R2K1 w - - 0 1',
        move: 'd1d7',
        before: [-400, 'g1f1 b2b1q'],
        after: [900, 'b2b1q'],
      },
    },
  ],
  [
    'losesMaterial',
    {
      yes: {
        fen: '4k3/8/8/8/1n6/8/PP3PPP/R3K2R w - - 0 1',
        move: 'h2h3',
        after: [500, 'b4c2 e1d1 c2a1 d1c1 e8e7'],
      },
      says: 'Nc2+ Kd1 Nxa1 wins Viktor material worth a rook.',
      because: 'the pieces come off evenly',
      no: {
        fen: '3rk3/8/8/8/8/8/PP3PPP/3RK3 w - - 0 1',
        move: 'h2h3',
        after: [0, 'd8d1 e1d1 e8e7 d1e2'],
      },
    },
  ],
  [
    'missesMaterial',
    {
      yes: { fen: '4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', move: 'e1e2', before: [500, 'd1d5 e8e7 d5d1'] },
      says: 'Rxd5 would have won material worth a piece.',
      because: 'the knight is defended',
      no: { fen: '4k3/8/4p3/3n4/8/8/8/3RK3 w - - 0 1', move: 'e1e2', before: [0, 'd1d5 e6d5 e1d2 e8e7'] },
    },
  ],
];

describe.each(CASES)('%s', (name, { yes, says, no, because }) => {
  it(`is given when it is true: ${says}`, () => {
    expect(REASONS[name](facts(yes))).toBe(says);
  });

  it(`is not given when ${because}`, () => {
    expect(REASONS[name](facts(no))).toBeNull();
  });
});

describe('reasons', () => {
  it('stay silent when nothing can be proved', () => {
    const quiet = { fen: '4k3/pppp4/8/8/8/8/PPPP4/4K3 w - - 0 1', move: 'a2a3' };
    expect(reasonFor(facts({ ...quiet, before: [80, 'd2d4 d7d5'], after: [60, 'd7d5 d2d4'] }))).toBeNull();
  });

  it('describe a piece with no defenders differently from an outnumbered one', () => {
    const fen = 'rnbqkbnr/ppp2ppp/8/4p3/8/2N5/PPPPPPPP/R1BQKBNR w KQkq - 0 1';
    expect(reasonFor(facts({ fen, move: 'c3d5', after: [300, 'd8d5'] }))?.text).toBe(
      'Your knight landed on d5, where nothing defended it.',
    );
  });
});

describe('winsOn', () => {
  it.each([
    ['a free rook', '4k3/8/8/3r4/8/8/8/3RK3 w - - 0 1', 5],
    ['a guarded pawn', '4k3/8/4p3/3p4/8/8/8/3RK3 w - - 0 1', 0],
    ['a knight taken by a pawn, then taken back', '4k3/8/4p3/3n4/4P3/8/8/4K3 w - - 0 1', 2],
  ])('counts %s', (_, fen, worth) => expect(winsOn(new Chess(fen), 'd5')).toBe(worth));
});
