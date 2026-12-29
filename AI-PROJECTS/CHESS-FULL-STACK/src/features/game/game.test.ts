import { Chess, type Square } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { finaleFor } from './finale';
import { type Game, type Position, type Turn, agreeDraw, checkFlag, newGame, play, positionOf, resign } from './game';
import { couldEverMate, resultOnTime } from './result';
import { sayMove } from './wording';

const START = 1_000_000;

function table(minutes: Game['minutes'] = null) {
  const game = newGame({ names: { w: 'Asha', b: 'Ben' }, minutes, turnBoard: true, bot: null }, 'test', START);
  return { game, position: positionOf(game) };
}

function turn(text: string): Turn {
  return {
    from: text.slice(0, 2) as Square,
    to: text.slice(2, 4) as Square,
    ...(text[4] && { promotion: text[4] as Turn['promotion'] }),
  };
}

function playAll(moves: string, minutes: Game['minutes'] = null): { game: Game; position: Position } {
  return moves.split(' ').reduce((state, text, index) => {
    const next = play(state.game, state.position, turn(text), START + index * 1000);
    if (!next) throw new Error(`${text} was refused`);
    return next;
  }, table(minutes));
}

/** Tracked pieces must always agree with the rules engine about what stands where. */
function expectTracked({ position }: { position: Position }) {
  const tracked = position.pieces.map((piece) => `${piece.color}${piece.type}${piece.square}`).sort();
  const actual = position.chess
    .board()
    .flat()
    .flatMap((piece) => (piece ? [`${piece.color}${piece.type}${piece.square}`] : []))
    .sort();
  expect(tracked).toEqual(actual);
}

const idOn = (position: Position, square: string) => position.pieces.find((piece) => piece.square === square)?.id;

describe('playing', () => {
  it('refuses illegal moves and leaves the game alone', () => {
    const { game, position } = table();
    expect(play(game, position, turn('e2e5'), START)).toBeNull();
    expect(play(game, position, turn('e7e5'), START)).toBeNull();
    expect(position.chess.turn()).toBe('w');
  });

  it('ends in checkmate and stops the clock', () => {
    const { game } = playAll('f2f3 e7e5 g2g4 d8h4', 5);
    expect(game.result).toEqual({ winner: 'b', ending: 'checkmate' });
    expect(game.clock?.running).toBeNull();
  });

  it('moves both pieces when castling', () => {
    const state = playAll('e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 e1g1');
    expect(idOn(state.position, 'g1')).toBe('w-e1');
    expect(idOn(state.position, 'f1')).toBe('w-h1');
    expectTracked(state);
  });

  it('removes the right pawn en passant', () => {
    const state = playAll('e2e4 a7a6 e4e5 d7d5 e5d6');
    expect(state.position.justTaken?.id).toBe('b-d7');
    expect(state.position.taken).toHaveLength(1);
    expectTracked(state);
  });

  it('keeps a pawn’s identity when it promotes', () => {
    const state = playAll('a2a4 b7b5 a4b5 a7a6 b5a6 c8b7 a6b7 h7h6 b7a8n');
    expect(state.position.pieces.find((piece) => piece.square === 'a8')).toMatchObject({ id: 'w-a2', type: 'n' });
    expectTracked(state);
  });

  it('draws by repetition', () => {
    const { game } = playAll('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8');
    expect(game.result).toEqual({ winner: null, ending: 'repetition' });
  });

  it('draws by stalemate', () => {
    const { game } = playAll(
      'e2e3 a7a5 d1h5 a8a6 h5a5 h7h5 h2h4 a6h6 a5c7 f7f6 c7d7 e8f7 d7b7 d8d3 b7b8 d3h7 b8c8 f7g6 c8e6',
    );
    expect(game.result).toEqual({ winner: null, ending: 'stalemate' });
  });

  it('tracks pieces correctly through random games', () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let round = 0; round < 6; round++) {
      let state = table();
      while (!state.game.result) {
        const options = state.position.chess.moves({ verbose: true });
        const { from, to, promotion } = options[Math.floor(random() * options.length)];
        const next = play(state.game, state.position, { from, to, promotion }, START);
        if (!next) throw new Error('a legal move was refused');
        state = next;
      }
      expectTracked(state);
      expect(positionOf(state.game).chess.fen()).toBe(state.position.chess.fen());
      expect(play(state.game, state.position, { from: 'e2', to: 'e4' }, START)).toBeNull();
    }
  }, 30_000);
});

describe('ending without a move', () => {
  it('gives the game to the other side on resignation', () => {
    expect(resign(table().game, 'w', START).result).toEqual({ winner: 'b', ending: 'resignation' });
  });

  it('records an agreed draw', () => {
    expect(agreeDraw(table().game, START).result).toEqual({ winner: null, ending: 'agreement' });
  });

  it('calls time, and refuses a move made after the flag fell', () => {
    const { game, position } = playAll('e2e4', 5);
    const late = START + 5 * 60_000 + 1;
    expect(play(game, position, turn('e7e5'), late)).toBeNull();
    expect(checkFlag(game, position, late).result).toEqual({ winner: 'w', ending: 'time' });
  });
});

describe('running out of time', () => {
  const canMate = (fen: string) => couldEverMate(new Chess(fen), 'w');

  it.each([
    ['a lone king cannot win', '4k3/8/8/8/8/8/8/4K3 b - - 0 1', false],
    ['a pawn can', '4k3/8/8/8/8/8/P7/4K3 b - - 0 1', true],
    ['a knight cannot beat a bare king', '4k3/8/8/8/8/8/8/N3K3 b - - 0 1', false],
    ['a knight can when a pawn blocks the king in', '4k3/p7/8/8/8/8/8/N3K3 b - - 0 1', true],
    ['a bishop cannot beat a king and rook', '4k2r/8/8/8/8/8/8/B3K3 b - - 0 1', false],
    ['a bishop can when a bishop of the other colour is there', '4k1b1/8/8/8/8/8/8/B3K3 b - - 0 1', true],
    ['two bishops of different colours can', '4k3/8/8/8/8/8/8/BB2K3 b - - 0 1', true],
  ])('%s', (_, fen, expected) => expect(canMate(fen)).toBe(expected));

  it('is a draw when the other side could never mate', () => {
    const chess = new Chess('4k3/8/8/8/8/8/8/Q3K3 w - - 0 1');
    expect(resultOnTime(chess, 'w')).toEqual({ winner: null, ending: 'time-without-material' });
  });
});

describe('spoken moves', () => {
  const last = (moves: string) => {
    const { game, position } = playAll(moves);
    return sayMove(position.moves[position.moves.length - 1], { check: position.chess.isCheck(), result: game.result });
  };

  it('describes ordinary moves, captures and checks', () => {
    expect(last('g1f3')).toBe('White knight to f3.');
    expect(last('e2e4 d7d5 e4d5')).toBe('White pawn takes pawn on d5.');
    expect(last('e2e4 f7f5 d1h5')).toBe('White queen to h5. Check.');
  });
});

describe('the finale', () => {
  const bot = { id: 'viktor', strength: 'normal', side: 'b' } as const;
  const won = (winner: 'w' | 'b' | null) => ({ winner, ending: 'checkmate' }) as const;

  it('celebrates either winner when two people play', () => {
    for (const winner of ['w', 'b'] as const) {
      expect(finaleFor({ result: won(winner), bot: null })).toEqual({ sound: 'win', confetti: true });
    }
  });

  it('celebrates the player beating a bot, and commiserates otherwise', () => {
    expect(finaleFor({ result: won('w'), bot })).toEqual({ sound: 'win', confetti: true });
    expect(finaleFor({ result: won('b'), bot })).toEqual({ sound: 'lose', confetti: false });
  });

  it('is quiet for draws and unfinished games', () => {
    expect(finaleFor({ result: won(null), bot })).toEqual({ sound: null, confetti: false });
    expect(finaleFor({ result: null, bot: null })).toEqual({ sound: null, confetti: false });
  });
});
