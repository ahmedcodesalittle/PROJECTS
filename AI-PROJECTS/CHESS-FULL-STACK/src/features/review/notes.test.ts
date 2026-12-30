import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { fromUci } from '@/features/bots/choose';
import { MATE } from '@/lib/engine';
import { noteFor } from './notes';
import type { Reading } from './reading';
import { voiceOf } from './voice';

const you = voiceOf('You');
const viktor = voiceOf('Viktor');
const reading = (score: number, line = ''): Reading => ({ score, line: line.split(' ').filter(Boolean), second: null });

/** Plays the last move given and writes about it. */
function note(sans: string, before?: Reading, after?: Reading) {
  const chess = new Chess();
  const move = sans.split(' ').map((san) => chess.move(san)).at(-1);
  if (!move) throw new Error('No moves');
  const [mover, other] = move.color === 'w' ? [you, viktor] : [viktor, you];
  return noteFor({ move, mover, other }, before, after);
}

function noteFrom(fen: string, uci: string) {
  return noteFor({ move: new Chess(fen).move(fromUci(uci)), mover: you, other: viktor }).did;
}

describe('what a move did', () => {
  it.each([
    ['e4', 'You moved the pawn from e2 to e4. That claims space in the centre.'],
    ['e4 e5 Nf3', 'You moved the knight from g1 to f3. That brings a new piece into the game.'],
    ['e4 e5 Nf3 Nf6 Nxe5', 'You took the pawn on e5 with the knight.'],
    ['e4 e5 Bc4 Nc6 Qh5 Nf6', 'Viktor moved the knight from g8 to f6. It attacks the queen on h5.'],
    ['e4 e5 Bc4 Nc6 Qh5 g6 Qf3', 'You moved the queen from h5 to f3. That got it out of danger.'],
    ['e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#', 'You took the pawn on f7 with the queen. Checkmate.'],
    ['e4 e5 Nf3 Nc6 Bc4 Bc5 O-O', "You castled on the king's side. The king is out of the middle and a rook is in play."],
    ['e4 a6 e5 d5 exd6', 'You took the pawn beside it en passant, landing on d6.'],
    ['e4 d5 Bb5+', 'You moved the bishop from f1 to b5. Check.'],
  ])('%s', (sans, did) => expect(note(sans).did).toBe(did));

  it('names the new piece when a pawn promotes', () => {
    expect(noteFrom('8/P7/8/8/8/8/k7/7K w - - 0 1', 'a7a8q')).toBe('You moved the pawn from a7 to a8 and made it a queen. Check.');
  });

  it('does not boast of an attack by a piece that can simply be taken', () => {
    expect(noteFrom('3rk3/8/8/8/8/8/8/3QK3 w - - 0 1', 'd1d7')).not.toContain('attacks');
  });
});

describe('whether it was any good', () => {
  it('says nothing until both positions have been read', () => {
    expect(note('e4', reading(30))).toMatchObject({ verdict: null, why: '' });
  });

  it('calls the engine’s own choice the best move, whatever the numbers do', () => {
    expect(note('e4', reading(30, 'e2e4'), reading(300))).toMatchObject({ verdict: 'best' });
  });

  it.each([
    [0, 'good'],
    [80, 'inaccurate'],
    [160, 'mistake'],
    [400, 'blunder'],
  ] as const)('a move that leaves the other side %i ahead of level is %s', (score, verdict) => {
    expect(note('a3', reading(0, 'e2e4'), reading(score, 'e7e5')).verdict).toBe(verdict);
  });

  it('says who stands better after a good move, from either side', () => {
    expect(note('e4', reading(500), reading(-500)).why).toBe('You are well ahead.');
    expect(note('e4 e5', reading(500), reading(-500)).why).toBe('Viktor is well ahead.');
    expect(note('e4', reading(-150), reading(150)).why).toBe('Viktor is a little ahead.');
    expect(note('e4', reading(20), reading(-20)).why).toBe('The game is about level.');
  });

  it('explains a mistake and names the better move once', () => {
    const missed = note('e4 e5 Bc4 Nc6 Qh5 Nf6 d3', reading(MATE - 1, 'h5f7'), reading(300, 'f6h5'));
    expect(missed.verdict).toBe('blunder');
    expect(missed.why).toBe('You missed mate in one, Qxf7#.');
    const passive = note('a3', reading(150, 'e2e4'), reading(100, 'e7e5'));
    expect(passive.why).toBe('Your chances fell from 63% to 41%. e4 kept you ahead.');
  });

  it('mentions a forced mate, and has nothing to add after the mate itself', () => {
    expect(note('e4', reading(MATE - 3), reading(-(MATE - 2))).why).toBe('You can now force mate in 2.');
    expect(note('e4 e5 Bc4 Nc6 Qh5 Nf6 Qxf7#', reading(MATE - 1, 'h5f7'), reading(-MATE))).toMatchObject({ verdict: 'best', why: '' });
  });
});
