import type { Color } from 'chess.js';
import { create } from 'zustand';
import { resumeAfterAbsence } from './clock';
import {
  type Game,
  type GameOptions,
  type Position,
  type Turn,
  agreeDraw,
  checkFlag,
  newGame,
  play,
  positionOf,
  resign,
} from './game';
import { lastSeen, loadGame, saveGame } from './savedGames';

type GameStore = {
  game: Game | null;
  position: Position | null;
  missing: boolean;
  saveFailed: boolean;
  begin: (options: GameOptions) => string;
  open: (id: string) => Promise<void>;
  move: (turn: Turn) => boolean;
  resign: (side: Color) => void;
  agreeDraw: () => void;
  offerDraw: () => void;
  declineDraw: () => void;
  say: (text: string) => void;
  checkFlag: () => void;
};

export const useGame = create<GameStore>((set, get) => {
  const keep = (game: Game, position = get().position) => {
    set({ game, position, missing: false });
    saveGame(game).then(
      () => get().saveFailed && set({ saveFailed: false }),
      () => set({ saveFailed: true }),
    );
  };

  return {
    game: null,
    position: null,
    missing: false,
    saveFailed: false,

    begin(options) {
      const game = newGame(options, crypto.randomUUID().slice(0, 8), Date.now());
      keep(game, positionOf(game));
      return game.id;
    },

    async open(id) {
      if (get().game?.id === id) return;
      set({ game: null, position: null, missing: false });

      const saved = await loadGame(id).catch(() => undefined);
      if (!saved) {
        set({ missing: true });
        return;
      }
      const now = Date.now();
      const clock = saved.clock && resumeAfterAbsence(saved.clock, lastSeen(id) ?? now, now);
      const position = positionOf(saved);
      keep(checkFlag({ ...saved, clock }, position, now), position);
    },

    move(turn) {
      const { game, position } = get();
      const next = game && position && play(game, position, turn, Date.now());
      if (!next) return false;
      keep(next.game, next.position);
      return true;
    },

    resign(side) {
      const { game } = get();
      if (game && !game.result) keep(resign(game, side, Date.now()));
    },

    agreeDraw() {
      const { game } = get();
      if (game && !game.result) keep(agreeDraw(game, Date.now()));
    },

    offerDraw() {
      const { game } = get();
      if (game && !game.result) keep({ ...game, drawOffered: true });
    },

    declineDraw() {
      const { game } = get();
      if (game) keep({ ...game, drawOffered: false });
    },

    say(text) {
      const { game } = get();
      if (game) keep({ ...game, said: [...game.said, { ply: game.moves.length, text }] });
    },

    checkFlag() {
      const { game, position } = get();
      if (!game || !position) return;
      const checked = checkFlag(game, position, Date.now());
      if (checked !== game) keep(checked);
    },
  };
});
